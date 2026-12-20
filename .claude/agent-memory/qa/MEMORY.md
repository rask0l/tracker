# QA memory: tracker

Starter notes from a read-only learning pass (2026-12-21, no browser run yet).
Details for each area are in `docs/`; these notes only add what QA needs.

## Topic files
- `run-and-safety.md`: run recipe for this Windows machine, safe-origin setup, pre-flight checks
- `page-kinds.md`: every page kind, how to make a fresh one, its core workflow, what to check
- `regressions.md`: bugs from git history to re-check, and the destructive actions to avoid

## Run recipe (short)
- Ruby, `bundle` and Jekyll are NOT installed here. Python 3.13.5, Node 22.17, npx 11.4 are.
- Every asset path in `index.html` is relative and it has no front matter, so a plain
  static server is enough. Serve the parent folder so the path matches production:
  `python -m http.server 8765 --bind 127.0.0.1 --directory "C:/Users/ROG ZEPHYRUS/OneDrive/Desktop/1"`
  then open http://127.0.0.1:8765/tracker/ . Run it with `run_in_background`, stop it by its id.
- After code changes, hard reload (Ctrl+Shift+R); python sends no no-cache headers.

## Safe-test rules (short, full version in run-and-safety.md)
- IndexedDB is per origin. Real data lives on https://rask0l.github.io and maybe
  http://127.0.0.1:4000 (Jekyll's default). Never test on those. Use 127.0.0.1:8765
  or another unused port.
- Claude in Chrome drives the owner's real Chrome profile, so a separate origin is the
  only wall. Chrome DevTools MCP (`.mcp.json`) starts its own Chrome profile: prefer it
  when its tools are loaded.
- Pre-flight on the test origin, before any click: check `indexedDB.databases()`,
  `localStorage.getItem("hundred-v1")` and `localStorage.getItem("hundred-sync")`.
  Anything there that isn't clearly my own `qa-` test data: stop and report.
- Prefix everything I type with `qa-` so test data is recognisable later.
- Need a clean slate? Use a new port. `deleteDatabase` and `localStorage.clear` are
  blocked by `.claude/hooks/guard-destructive.js`, on purpose.

## Data facts
- IndexedDB db `hundred`, store `kv`, key `hundred-v1` (JSON string). localStorage
  `hundred-v1` mirrors states under 2M chars; newest `savedAt` wins on load.
- Safety copies: keys `<kind>-<time>` in the same store (`COPY_KINDS`, 6 per kind).
- Export: `100days-YYYY-MM-DD.json` = `JSON.stringify(state, null, 2)`. Top-level shape
  is in `docs/storage.md` (`n, title, days, ..., pages, game, focus`). Export also sets
  `lastExport` and saves, so exporting is itself a change (and an undo step).
- Other localStorage keys (not in the export): `hundred-sync*` (worker URL and key),
  `hundred-idb`, `hundred-ping`, `vault-layout`, `journal-ui`.
- No native `alert/confirm/prompt` anywhere in the code (grep 2026-12-21). A native
  dialog showing up is a bug, or an XSS firing.

## Fresh-profile first view (focus mode is on by default)
- Home shows the focus panel: "what one skill are you mastering?" with a goal picker.
  Count row, grid, note cards and `reset all` are hidden until `show days` or `focus off`.
- `+ new page`, the game card and non-home pages sit behind `more ▾` in the sidebar.
  Click `more ▾` first to reach `+ new page`.

## Page kinds (detail in page-kinds.md)
home tracker, tracker (`+ new page` → preset or custom days), doc, finance, journal,
vault ("cwes notes"), planner ("command center"; the first one also adds a `game`
page), game. Unknown kinds show a "this page's code didn't load" notice and must
stay untouched in the export.

## Regressions to re-check every run (detail in regressions.md)
1. Shared CSS: `.bar` users (home plain bar, planner `.pl-lvl .bar`, vault home,
   review, revision and roadmap bars). Check computed height/border, not the console.
2. Reload keeps edits (IndexedDB), including a page with a photo or cover.
3. Cover: double-click `done` after reposition must not delete it; `remove` is 2 clicks.
4. Ctrl+Z inside unsaved forms (finance form, quick log, `data-native-undo`) undoes
   only the typing.
5. Planner single-key shortcuts stay quiet while the `/` menu or a popup is open.
6. Vault seed payloads (`<script>`, `<img onerror>`) render as text.

## Destructive actions (never on real data; full list in regressions.md)
`import` (one click after the file picker, replaces everything, no safety copy),
`reset all`, sidebar `×` delete page, safety-copy restore, `sync` and its two
conflict buttons, focus `new skill`, game `start a new game` / prestige,
journal `clear this day`, timer `discard`, vault evidence `×`.

## Traps
- Two tabs on the same origin: the older one stops saving and reloads itself
  (`staleTab`). Expected, not a bug. Keep one test tab.
- Typing groups into one undo step until a 1s pause; wait over 1s between steps
  when testing undo granularity.
- Vault and journal fields use `data-native-undo`: Ctrl+Z there is browser text undo.
- The Day card checkbox and double-click tick the grid; single click only selects.
