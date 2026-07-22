# crave-patches

A crawler + static client-side viewer for Behringer Crave patches published on
[patch-library.net](https://patch-library.net/patches?device=behringer-crave).
The crawler runs once (or on demand) to scrape all patches for this device,
flattens them into a single JSON file, and commits it to the repo. The site
itself is a static HTML/JS page that reads that JSON and renders the patch
list client-side — no backend, no build step, deployable as-is (e.g. GitHub
Pages).

## Source site notes

- List URL: `https://patch-library.net/patches?device=behringer-crave&page=N`
  for `N` in `1..18`. Page 1 currently shows "Showing patches 1 - 60 of 1048
  on page 1 / 18" — **re-check the total page count at crawl time**, it will
  drift as new patches are added; don't hardcode 18 without verifying.
- Detail URL: `https://patch-library.net/patches/<uuid>` (the uuid is in each
  list tile's `data-url` attribute / anchor href).
- **The site's TLS certificate is currently expired.** Plain `fetch`/`https`
  requests will fail cert validation. The crawler will need to either use a
  runtime that tolerates this deliberately (e.g. Node with
  `rejectUnauthorized: false` scoped to only this host) or the user should
  re-check whether the cert has been renewed before assuming this workaround
  is still needed. Do not disable TLS verification globally.
- Be a polite crawler: this is someone's small side project (source at
  [zwippie/patch-library](https://github.com/zwippie/patch-library)), not a
  commercial API. Throttle requests (e.g. a few hundred ms between fetches),
  identify with a normal UA, and cache results so re-runs don't re-fetch
  unchanged patches.

## Data model

Each patch list tile (`div.patch-tile`) gives:
- `id` — uuid, from `data-url="/patches/<uuid>"`
- `title` — `.patch-title strong`
- `author` — `.patch-title .float-right`
- `notes` — `.patch-notes` (often empty)
- `tags` — `.tags-input .tag` (list, can be empty)
- `hasAudio` — presence of the 🔊 speaker span

Each patch detail page (`/patches/<uuid>`) additionally gives:
- `patchData` — JSON blob in `input#patch_data[value]` (HTML-entity encoded),
  shape: `{ connections: [{from, to, color}], knobValues: [...], buttonValues: [...], toggleValues: [...], lightValues: {...} }`.
  The `from`/`to` values are jack indices specific to the `behringer-crave`
  front panel layout (rendered client-side on the source site via
  `<canvas data-device="behringer-crave">` + their app.js — we are not
  reimplementing that canvas renderer initially, just preserving the raw
  data).
- `audioUrl` — `audio[src]`, an S3 URL, when present.
- `device` — always `behringer-crave` for this crawl, kept as a field in
  case other devices are added later.

Target output: a single `data/patches.json` — an array of the merged
list+detail records above, keyed by `id`. This is the one file the static
page depends on at runtime.

## Repo layout

```
crave-patches/
  CLAUDE.md
  crawl.mjs          # Node script: paginates the list, fetches each detail
                      # page, writes data/patches.json
  data/
    patches.json      # generated — the single source of truth for the UI
  index.html          # static viewer, loads data/patches.json client-side
  app.js              # list/search/filter/detail logic for index.html
  panel.js            # read-only front-panel visualizer (see below)
  images/crave/       # vendored front-panel artwork (see below)
  style.css
```

No frontend framework/build step — plain HTML/CSS/JS is sufficient for a
list + detail view over a static JSON file, and it keeps the page
self-hostable by just serving the directory.

## Crawler behavior

1. Fetch each list page 1..N, parse tiles for id/title/author/notes/tags.
2. For each id not already in `data/patches.json` (or when `--refresh` is
   passed), fetch the detail page and parse `patchData`/`audioUrl`.
3. Merge and write `data/patches.json`, sorted by title (or id) for stable
   diffs.
4. Print a summary (fetched vs. cached vs. failed) so re-runs are legible in
   commit history.

## Viewer behavior

- Fetches `data/patches.json` on load, renders a searchable/filterable list
  (by title, author, tag).
- Detail view shows notes, tags, audio player (if `audioUrl` present), a
  rendered front-panel visualization (see below), and the raw knob/toggle/
  connection JSON in a `<details>`.
- Everything client-side; the page must work when opened via a plain static
  file server (no server-side routing). `fetch('data/patches.json')` means
  `file://` won't work — serve the directory (e.g. `npx serve .`).

## Front-panel visualizer (`panel.js`)

Renders the actual Crave front panel on a `<canvas>`, with knobs rotated to
their captured values, toggles flipped, and patch cables drawn between jacks
— a read-only reproduction of what the source site's editable simulator
looks like.

This is vendored from [zwippie/patch-library](https://github.com/zwippie/patch-library)
(MIT licensed):
- `images/crave/*.png` — the front-panel/knob/toggle artwork, copied as-is
  from that repo's `images/crave/`.
- Connector/knob/toggle coordinates in `panel.js` are copied from that
  repo's `js/behringer-crave.js`.
- The rotate-knob-by-angle and quadratic-curve cable drawing approach in
  `panel.js` mirrors that repo's `js/front-panel.js`.

Deliberately **not** vendored: the original `FrontPanel` class is a full
editable simulator (drag cables, turn knobs, touch support, save-to-server).
`panel.js` only reimplements the read-only draw path since this viewer just
displays already-captured patch data — it does not need editing.

If other devices are added later, follow the same pattern: copy that
device's image folder + connector/knob/toggle arrays from the corresponding
`js/<device>.js` file in patch-library, add a `render<Device>Panel` function
mirroring `renderCravePanel`.

## Attribution

Patch content (titles, notes, tags, audio, patch data) originates from
patch-library.net, an open-source project by zwippie
(github.com/zwippie/patch-library). Keep a visible credit/link back to the
source site and original authors in the viewer.
