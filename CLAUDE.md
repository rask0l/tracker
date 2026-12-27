# tracker

A single-page, Notion-style **day tracker**: tick-box grids of any length
plus document pages. It started as one 100-day tracker and replaced an older
multi-page progress dashboard (study/gym/notes/blog); that history was
intentionally wiped. Everything here is for the owner only. The site is `noindex` and is not
linked from anywhere.

## Feature freeze (through 2027-01-08)

The owner chose a 30-day freeze so study time goes to CWES, not to this
site. Until 2027-01-08 only fix bugs and data-safety problems here. If asked
to build or extend a feature, say it is frozen and first ask how many CWES
study sessions were done this week; build it only if the owner still wants
it after that. Switching existing settings is fine.

## Layout

- `index.html` is the site: a static page with inline CSS and JS, no
  framework, no Jekyll layout. Page types live in their own scripts:
  `finance.js`, `planner.js` (Command Center, a plain planner), `vault.js`
  (CWES notes), `journal.js`, `peak.js` (the default mountain view of a
  tracker's progress) and `focus.js` (focus mode, the default: master one
  skill, tracked by practice time on the home tracker), each loaded by a plain script tag before
  the app; bump its `?v=` when it changes so browsers don't keep an old copy.
- State is browser-only (IndexedDB, optional Cloudflare sync in `sync/`).
  The JSON export is the backup; there is deliberately no database.

## Read before editing

The full notes are in `docs/`. Read only the file for the area you touch;
if a change crosses areas, read each one.

| Touching | Read |
|---|---|
| tracker grid, note cards, Day card, streaks, start date, `peak.js` | `docs/tracker.md` |
| `save()`, `load()`, `normalize()`, saved shape, blocks, export/import, safety copies, tabs, `sync/` | `docs/storage.md` |
| `renderPage()`, page kinds, sidebar, icons, covers, page items, undo/redo, reset | `docs/pages.md` |
| `finance.js` | `docs/finance.md` |
| `planner.js`, `linkStreaks()`, the removed game's data | `docs/planner.md` |
| `vault.js` | `docs/vault.md` |
| `journal.js` | `docs/journal.md` |
| `focus.js`, focus mode, the sidebar's "more" | `docs/focus.md` |

When behaviour changes, update the matching `docs/` file in the same commit.

## Rules that apply everywhere

- Never lose data: a state that can't be read is never saved over, and a
  page whose kind this copy can't read is kept exactly as saved, never
  turned into a document (`docs/storage.md`, `docs/pages.md`).
- Every change saves through the app's `save()`, so IndexedDB, sync,
  export/import and undo cover it. Forms whose typing isn't saved yet use
  `data-native-undo` (`docs/pages.md`).
- The vault's markdown `render()` escapes everything and only emits tags it
  builds itself; notes hold XSS payloads that must show as text
  (`docs/vault.md`).
- Block rows use `bt-<type>` classes, never `blk-<type>` (`.blk-text` is the
  line's input).
- `[hidden]{display:none !important}` is global on purpose.
- The journal deliberately has no scoring: no xp, points, badges
  or streaks (`docs/journal.md`).
- Don't bring back removed features unasked (the game, the planner's full
  view, the daily template card, new finance or journal pages).

## Deploy

Built with plain Jekyll purely so GitHub Pages serves it at
`rask0l.github.io/tracker`. `index.html` has no front matter, so Jekyll copies
it verbatim as a static file. `_config.yml` sets `baseurl: /tracker` and
`noindex`. The Actions workflow in `.github/workflows/` builds and deploys on
push to `main`.

```bash
bundle exec jekyll serve
# http://127.0.0.1:4000/tracker/
```

## Conventions

- Visual language is brutalist mono: flat, hard 2px borders, no rounded
  corners, monospace, one red accent (`--accent: #e5484b`) on a dark
  background. All tokens are CSS variables at the top of `index.html`.
- Prose in docs avoids dashes as sentence separators; only use a dash where
  grammar needs it.
- Keep the page `noindex`. This site is not meant to be discovered.
