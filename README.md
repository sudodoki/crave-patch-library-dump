# crave-patches

A static, client-side archive/viewer of Behringer Crave patches from
[patch-library.net](https://patch-library.net/patches?device=behringer-crave).

## Usage

```sh
node crawl.mjs          # crawl and write data/patches.json (incremental)
node crawl.mjs --refresh # re-fetch every patch from scratch
```

Then open `index.html` via any static file server (it fetches
`data/patches.json` with `fetch`, so `file://` won't work — e.g.
`npx serve .` or `python3 -m http.server`).

The detail view renders an actual front-panel visualization (knobs, toggles,
patch cables) for each patch, not just raw JSON.

See [CLAUDE.md](CLAUDE.md) for the data model, source-site notes (including
a currently-expired TLS cert on the source site), and where the front-panel
artwork/layout data came from.

All patch content (titles, notes, tags, audio, patch data) belongs to its
original authors on patch-library.net, an open-source project by
[zwippie](https://github.com/zwippie/patch-library) (MIT licensed). The
front-panel artwork and layout coordinates used to render patches
(`images/crave/`, `panel.js`) are vendored from that same repo.
