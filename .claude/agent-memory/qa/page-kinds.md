# Page kinds

Source: `renderPage()` (index.html ~2652), the `+ new page` popover (~2495),
`normalize()` page branch (~859). Sidebar icons when no icon is set:
tracker `#`, finance `$`, planner `▦`, game `★`, vault `§`, journal `✎`, doc `·`.
In focus mode, open `more ▾` first to see `+ new page`.

| Kind | Make a fresh one | Core workflow to exercise | Doc |
|---|---|---|---|
| home tracker | always exists (state root) | focus mode: pick skill, start/stop timer, `+ log time`; with `show days`: click a box (selects), double-click (ticks), Day card text, `+ add note` | tracker.md, focus.md |
| tracker | `+ new page` → preset 7/21/30/66/75/100/365 or custom (1..1000) | tick days, set `start` and `days` (hover row), `mountain` toggle (saves `peak:false`), note cards (pin, `⋯` cross-off, delete) | tracker.md |
| doc | `+ new page` → document | title → Enter → subtitle → body; `/` slash menu, `[]` checklist, Backspace on empty line, `Aa` font/size, click under the page continues it | pages.md, storage.md (blocks) |
| finance | `+ new page` → finance (title "money") | `+ income` / `+ expense`, month switcher, 5 tabs (overview, transactions, budgets, analytics, settings); amounts must be > 0, minus rejected | finance.md |
| journal | `+ new page` → journal | today tab 2-minute check-in, "full reflection", tags, week/month reviews, insights, goals, timeline, `hide` blur. No xp anywhere | journal.md |
| vault | `+ new page` → cwes notes | ten tabs; seed entries appear (guide, SQLi chain, lab, captured request, 5 methods, 8 payloads incl. XSS strings); `+ note`, `[[link]]`, `+ connect`, flashcards `front :: back`, review, http tab parse, Ctrl+K, Alt+C capture from any page | vault.md |
| planner | `+ new page` → command center | quick log line (`gym 1h`, `cwes lab 18:00-19:30`), `+ add`, plan day, timer, day/week tabs, keys `q n p d w a g s [ ] t ?` | planner.md |
| game | made with the first command center (or `+ new page` → game when none exists) | hero, quests, rewards, badges, heatmap, game settings. With no planner it shows a "+ command center" empty state | planner.md |

## Notes per kind
- Making a planner adds two sidebar pages (planner + game, once: `game.pageMade`).
- Vault turns on `body.vt-wide` (1240px column); check layout at 900px and below.
- The vault's seed XSS payloads are a free render test: they must show as text.
- Finance, planner, vault, journal pages reuse the doc title block (`docHead`) but
  hide the `Aa` button (`docFontBtn.hidden = tk || special`).
- Unknown kind (e.g. its script blocked): `plView` shows "this page's code didn't load,
  so it is kept exactly as saved. refresh the page to open it." Test by blocking one
  script in an isolated browser, then confirm export still has that page's object.
- A page with no `kind` (very old saves) loads as a doc.
- Every page has: `+ add icon`, `+ add cover`, `+ add subtitle` (hover above title),
  the fixed `+` page-item button bottom right, and `/` outside text fields for the
  page-item menu.

## Empty states to eyeball
fresh home (focus panel), new tracker (empty grid, mountain at base), new doc (one
empty line, "untitled"), new finance (no transactions this month), new journal
(today, nothing filled), new vault (seeds, not empty), new planner (empty day),
game with no planner (empty notice + button).
