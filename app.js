(async function () {
  const listEl = document.getElementById('patch-list');
  const detailEl = document.getElementById('patch-detail');
  const searchEl = document.getElementById('search');
  const tagFilterEl = document.getElementById('tag-filter');
  const countEl = document.getElementById('count');

  let patches = [];
  let activeId = null;

  try {
    const res = await fetch('data/patches.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    patches = await res.json();
  } catch (err) {
    listEl.innerHTML = '';
    detailEl.innerHTML = `<p class="empty-state">Failed to load data/patches.json: ${escapeHtml(err.message)}. Run <code>node crawl.mjs</code> first.</p>`;
    return;
  }

  populateTagFilter(patches);
  render();

  searchEl.addEventListener('input', render);
  tagFilterEl.addEventListener('change', render);

  function populateTagFilter(all) {
    const tags = new Set();
    for (const p of all) for (const t of p.tags || []) tags.add(t);
    for (const tag of [...tags].sort((a, b) => a.localeCompare(b))) {
      const opt = document.createElement('option');
      opt.value = tag;
      opt.textContent = tag;
      tagFilterEl.appendChild(opt);
    }
  }

  function filtered() {
    const q = searchEl.value.trim().toLowerCase();
    const tag = tagFilterEl.value;
    return patches.filter((p) => {
      if (tag && !(p.tags || []).includes(tag)) return false;
      if (!q) return true;
      const haystack = [p.title, p.author, p.notes, ...(p.tags || [])].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }

  function render() {
    const items = filtered();
    countEl.textContent = `${items.length} / ${patches.length} patches`;

    listEl.innerHTML = '';
    for (const p of items) {
      const li = document.createElement('li');
      li.dataset.id = p.id;
      if (p.id === activeId) li.classList.add('active');
      li.innerHTML = `
        <span class="author">${escapeHtml(p.author || '')}</span>
        <div class="title">${p.hasAudio ? '\u{1F50A} ' : ''}${escapeHtml(p.title || '(untitled)')}</div>
        <div class="tags">${(p.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
      `;
      li.addEventListener('click', () => {
        activeId = p.id;
        renderDetail(p);
        for (const el of listEl.children) el.classList.toggle('active', el.dataset.id === p.id);
      });
      listEl.appendChild(li);
    }

    if (activeId && !items.some((p) => p.id === activeId)) {
      activeId = null;
      detailEl.innerHTML = '<p class="empty-state">Select a patch to see its details.</p>';
    }
  }

  function renderDetail(p) {
    const audio = p.audioUrl
      ? `<audio controls preload="none" src="${escapeAttr(p.audioUrl)}"></audio>`
      : '';
    const notes = p.notes ? `<p class="notes">${escapeHtml(p.notes)}</p>` : '';
    const tags = (p.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('');
    const patchDataJson = p.patchData ? JSON.stringify(p.patchData, null, 2) : 'No patch data captured.';
    const canDrawPanel = p.patchData && window.CravePanel;
    const panel = canDrawPanel
      ? `<canvas class="front-panel" width="${window.CravePanel.CANVAS_WIDTH}" height="${window.CravePanel.CANVAS_HEIGHT}"></canvas>`
      : '';

    detailEl.innerHTML = `
      <h2>${escapeHtml(p.title || '(untitled)')} <span class="by">by ${escapeHtml(p.author || 'unknown')}</span></h2>
      <div class="tags">${tags}</div>
      ${panel}
      ${notes}
      ${audio}
      <details>
        <summary>Raw patch data (knobs, toggles, connections)</summary>
        <pre>${escapeHtml(patchDataJson)}</pre>
      </details>
      <a class="source-link" href="https://patch-library.net/patches/${encodeURIComponent(p.id)}" target="_blank" rel="noopener">View original on patch-library.net &rarr;</a>
    `;

    if (canDrawPanel) {
      window.CravePanel.render(detailEl.querySelector('canvas.front-panel'), p.patchData);
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }
})();
