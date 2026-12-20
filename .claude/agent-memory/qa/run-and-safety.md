# Run and safety

## What is installed (checked 2026-12-21)
- `ruby`, `bundle`: not found, so `bundle exec jekyll serve` can't run here.
- `python` 3.13.5, `node` v22.17.0, `npx` 11.4.2: available.
- The Jekyll build only matters for GitHub Pages deploy (`.github/workflows/pages-deploy.yml`).
  `index.html` has no front matter and is copied verbatim, so a static server shows
  the same site.

## Serving
- All script tags are relative (`finance.js?v=3`, `planner.js?v=31`, `vault.js?v=7`,
  `journal.js?v=4`, `peak.js?v=9`, `focus.js?v=1` as of e13ce0c). No `/tracker`
  absolute path anywhere in the JS or HTML, so any URL path works.
- Production-like path (the repo folder is literally named `tracker`):
  `python -m http.server 8765 --bind 127.0.0.1 --directory "C:/Users/ROG ZEPHYRUS/OneDrive/Desktop/1"`
  → http://127.0.0.1:8765/tracker/
- Simpler, root path: `python -m http.server 8765 --bind 127.0.0.1 --directory "C:/Users/ROG ZEPHYRUS/OneDrive/Desktop/1/tracker"`
  → http://127.0.0.1:8765/
  Pick one and stick with it: both are the same origin, so they share one IndexedDB.
- Prefer python over `npx serve` (its clean-URL redirects add noise; nothing gained).
- Start with `run_in_background`; stop only that task when done.
- If Ruby ever gets installed: `bundle exec jekyll serve` → http://127.0.0.1:4000/tracker/.
  Treat port 4000 as possibly holding owner data if they ever used it.

## Why a separate origin is the safety wall
- Storage is per origin (scheme + host + port). `127.0.0.1:8765` and `localhost:8765`
  are different origins too.
- Owner's real data: https://rask0l.github.io (prod). Possibly http://127.0.0.1:4000.
  Never point a test at either.
- Claude in Chrome acts in the owner's everyday Chrome profile. There, the test
  origin is the only isolation. Don't visit rask0l.github.io at all.
- Chrome DevTools MCP (`.mcp.json`: `npx -y chrome-devtools-mcp@latest`) launches its
  own Chrome with its own user-data dir (an `--isolated` flag gives a throwaway one).
  Use it when its tools are available; it also allows request blocking (useful for
  the "script failed to load" test).

## Pre-flight (run in the page via the JS tool, before clicking anything)
```js
(async () => ({
  dbs: (await indexedDB.databases()).map(d => d.name),
  ls: (localStorage.getItem("hundred-v1") || "").length,
  sync: !!localStorage.getItem("hundred-sync"),
  origin: location.origin
}))()
```
- `sync: true` on a test origin: STOP. Any change would upload to, or a check would
  download from, the owner's real cloud copy.
- `hundred` db present with data I didn't make (no `qa-` titles): stop and report.
- Note the result in the report, so the owner can see the origin was clean.

## Reading state without touching it
```js
new Promise(r => { const q = indexedDB.open("hundred", 1); q.onsuccess = () => {
  const g = q.result.transaction("kv").objectStore("kv").get("hundred-v1");
  g.onsuccess = () => r(JSON.parse(g.result || "null")); }; })
```
Read only. Never `put`, `delete` or `deleteDatabase` from the console: writes skip
`save()`, so undo, the localStorage mirror and the tab broadcast go out of step.

## Export check
- Clicking `export` downloads `100days-<today>.json`. Read the file from the Downloads
  folder with the Read tool, check it parses (`python -c "import json,sys;json.load(open(sys.argv[1],encoding='utf-8'))" <file>`)
  and contains the `qa-` edit. Delete nothing in Downloads that I didn't create.
- Export saves `lastExport`, so the sidebar line turns to "backed up today".

## Clean slate between runs
- Switch port (8766, 8767...) for a guaranteed empty origin. Clearing data by command
  is blocked by the guard hook on purpose; don't work around it.
