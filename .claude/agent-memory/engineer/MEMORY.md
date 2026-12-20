# Engineer memory (index)

Written during a learning pass, 2026-12-21, at commit e13ce0c. Line numbers
anywhere in these notes are approximate: grep the function name first.

## Topic files
- `code-map.md`: where every key function lives (index.html and each page
  script), and how index.html calls each script.
- `recipes.md`: every place to change for a new page kind, block type, page
  item type or saved field.
- `traps.md`: mistakes from git history and code traps (data loss, undo,
  per-save cost, shared CSS, deploy).

## Before any change
- `CLAUDE.md` on disk has a **feature freeze through 2027-01-08**: only bug
  and data-safety fixes. For a feature request, say it is frozen and ask how
  many CWES study sessions were done this week first. (The CLAUDE.md copy
  pasted into an agent prompt may be older and miss this; read the file.)
  The owner overrode it once, for focus mode (`docs/focus.md`).
- Docs table in CLAUDE.md: `docs/focus.md` covers `focus.js` and the
  sidebar's "more". `peak.js` is in `docs/tracker.md`.
- Owner prefers one-click defaults and hidden advanced options (graph and
  connecting were too complicated). Ask before removing features.
- `docs/focus.md` "Planned next": cutting down the Command Center and
  reworking the game. Both say ask the owner first.

## Architecture in five lines
- `index.html`: CSS in head, markup ~573-663, page script tags ~666-671,
  then one inline script. `STORE` + boot IIFE read IndexedDB, then `app(BOOT)`
  runs everything in one closure (nothing exported to window).
- `state` is the root (home tracker fields + `pages`, `game`, `focus`);
  `T` is the tracker on screen; `cur()` is the open page from `#p/<id>`.
- Page scripts are IIFEs exporting `window.Finance|Planner|Vault|Journal|Peak|Focus`.
  index.html calls `normalize` (load), `fresh` (new page), `hasData`
  (backup reminder), `mount({root,page,save,...})` (from `renderPage`).
- One write path: mutate `state`, call `save()`. It snapshots (`snapOf`),
  skips no-ops, records undo, queues the IndexedDB write, mirrors small
  states to localStorage, schedules sync and the sidebar game card.
- Load path: `load()` -> `normalize()` -> `normTracker()` / `normPages()` /
  script normalizers. Import uses the same `normalize()`.

## Key entry points (approximate lines in index.html)
`normalize` ~950, `load` ~1019, `save` ~1142, `safeMap` ~809,
`normPages` ~860, `normTracker` ~901, `hasData` ~1990, `renderPage` ~2652,
`renderSidebar` ~2383, `addBlockRow` ~1473, `SLASH` ~1325, `PAGE_TYPES` ~3291,
`undo`/`redo` ~3197, Ctrl+Z handler ~3207, export/import ~2015.

## Serving locally
- No Ruby/Jekyll on this machine (checked 2026-12-21). Python 3.13 and Node are.
- `python -m http.server 8000` from the repo root, open
  `http://localhost:8000/`. Script paths are relative, so no `/tracker` prefix.
- `bundle exec jekyll serve` (CLAUDE.md) only works where Ruby is installed.
- localhost has its own IndexedDB, separate from the live site: test data
  there never touches the owner's real data. Use export/import to move a
  test state in.
- Console helpers: `Vault._test.render(md)`, `Planner._test.parseQuick(...)`.
  The app's own functions are closure-private; drive the UI instead.

## Checks I should run myself before handing off
- Grep every `.js` and `index.html` for any CSS class I rename or remove.
- Reload after a change: the data must survive, and a kind whose script is
  blocked must show the `kind-missing` notice and keep its data.
- Bumped `?v=` for every changed script? Updated the matching `docs/` file?

## Stale or missing docs noticed (not fixed: learning pass only)
- `README.md` still says localStorage and a 10x10 grid.
- `docs/pages.md` kinds list omits `kind:"game"` (it is in `docs/planner.md`).
- `docs/tracker.md` opening paragraph lists only four page scripts.
- `docs/vault.md` says `Vault.mount({ root, page, save })`; index.html also
  passes `study:studyTimer`. `docs/planner.md` mount signature is also partial.
- `.claude/agents/engineer.md` description lists only four page scripts.
