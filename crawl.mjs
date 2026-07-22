#!/usr/bin/env node
// Crawls patch-library.net for behringer-crave patches and writes
// data/patches.json. See CLAUDE.md for the data model and source-site notes.

import https from 'node:https';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const HOST = 'patch-library.net';
const DEVICE = 'behringer-crave';
const OUT_FILE = path.join(import.meta.dirname, 'data', 'patches.json');
const THROTTLE_MS = 300;
const REFRESH = process.argv.includes('--refresh');

// The source site's TLS cert is currently expired (see CLAUDE.md). This
// agent is scoped to this one crawler script, not a global override.
const insecureAgent = new https.Agent({ rejectUnauthorized: false });

function fetchHtml(urlPath) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      { host: HOST, path: urlPath, agent: insecureAgent, headers: { 'User-Agent': 'crave-patches-crawler/1.0 (+github.com; personal archive script)' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          fetchHtml(res.headers.location).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`GET ${urlPath} -> ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve(body));
      }
    );
    req.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeEntities(str) {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseListPage(html) {
  const totalPagesMatch = html.match(/on page \d+ \/ (\d+)/);
  const totalPages = totalPagesMatch ? Number(totalPagesMatch[1]) : null;

  const tiles = html.split('<div class="patch-tile"').slice(1);
  const patches = tiles.map((chunk) => {
    const id = chunk.match(/data-url="\/patches\/([0-9a-f-]+)"/)?.[1];
    const title = decodeEntities(chunk.match(/<strong>\s*([\s\S]*?)\s*<\/strong>/)?.[1] ?? '').trim();
    const author = decodeEntities(chunk.match(/<span class="float-right">([\s\S]*?)<\/span>/)?.[1] ?? '').trim();
    const notes = decodeEntities(chunk.match(/<div class="patch-notes">([\s\S]*?)<\/div>/)?.[1] ?? '').trim();
    const tags = [...chunk.matchAll(/<span class="tag">([\s\S]*?)<\/span>/g)].map((m) => decodeEntities(m[1]).trim());
    const hasAudio = /<span class="audio-file">/.test(chunk);
    return { id, title, author, notes, tags, hasAudio };
  });
  return { patches, totalPages };
}

function parseDetailPage(html) {
  const rawPatchData = html.match(/id="patch_data" type="hidden" value="([^"]*)"/)?.[1];
  let patchData = null;
  if (rawPatchData) {
    try {
      patchData = JSON.parse(decodeEntities(rawPatchData));
    } catch (err) {
      console.warn(`  ! failed to parse patch_data: ${err.message}`);
    }
  }
  const audioUrl = html.match(/<audio[^>]*\ssrc="([^"]+)"/)?.[1] ?? null;
  return { patchData, audioUrl };
}

async function loadExisting() {
  try {
    const raw = await readFile(OUT_FILE, 'utf8');
    const arr = JSON.parse(raw);
    return new Map(arr.map((p) => [p.id, p]));
  } catch {
    return new Map();
  }
}

async function main() {
  const existing = REFRESH ? new Map() : await loadExisting();

  console.log('Fetching page 1 to determine total page count...');
  const firstPageHtml = await fetchHtml(`/patches?device=${DEVICE}&page=1`);
  const { patches: firstPagePatches, totalPages } = parseListPage(firstPageHtml);
  if (!totalPages) throw new Error('Could not determine total page count from list page');
  console.log(`Source reports ${totalPages} pages.`);

  const allListPatches = [...firstPagePatches];
  for (let page = 2; page <= totalPages; page++) {
    await sleep(THROTTLE_MS);
    console.log(`Fetching list page ${page}/${totalPages}...`);
    const html = await fetchHtml(`/patches?device=${DEVICE}&page=${page}`);
    allListPatches.push(...parseListPage(html).patches);
  }
  console.log(`Found ${allListPatches.length} patches in listing.`);

  let fetched = 0;
  let cached = 0;
  let failed = 0;
  const results = [];

  for (const listEntry of allListPatches) {
    if (!listEntry.id) {
      console.warn('  ! skipping tile with no id:', listEntry.title);
      failed++;
      continue;
    }
    const prior = existing.get(listEntry.id);
    if (prior && prior.patchData) {
      results.push({ ...prior, ...listEntry, device: DEVICE });
      cached++;
      continue;
    }
    await sleep(THROTTLE_MS);
    try {
      const html = await fetchHtml(`/patches/${listEntry.id}`);
      const { patchData, audioUrl } = parseDetailPage(html);
      results.push({ ...listEntry, device: DEVICE, patchData, audioUrl });
      fetched++;
      console.log(`  fetched detail for "${listEntry.title}" (${fetched} new so far)`);
    } catch (err) {
      console.warn(`  ! failed detail fetch for ${listEntry.id}: ${err.message}`);
      results.push({ ...listEntry, device: DEVICE, patchData: null, audioUrl: null });
      failed++;
    }
  }

  results.sort((a, b) => a.title.localeCompare(b.title));

  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(results, null, 2) + '\n');

  console.log(`\nDone. ${results.length} total patches -> ${OUT_FILE}`);
  console.log(`  fetched: ${fetched}, cached: ${cached}, failed: ${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
