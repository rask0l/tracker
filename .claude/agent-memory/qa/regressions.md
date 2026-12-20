# Regressions and destructive actions

## Bugs from git history that QA should have caught (re-check when the area changes)
- **Deleted `.bar` rule** (fixed by 66585c0 keeping it; QA rule added 6fc0a16): planner
  and vault progress bars vanished with no console error. `.bar` lives at index.html
  ~53. Users: home `#bar` (only shown with `peak:false`), planner.js `.pl-lvl .bar`
  (level XP bar), vault.js ~2182 (home coverage), ~2332 (review), ~2367 (revision
  session), ~2441 (roadmap). Check computed `height` (10px) and `border` (2px), and
  that the `<i>` fill has a width, by screenshot.
- **Data lost on refresh** (34a255b): localStorage filled up (~5M per origin) with
  photos, saves failed, refresh showed old or default data. Re-check: add a cover or
  photo item, edit, wait 1s, reload. Confirm `hundred-v1` in IndexedDB updated.
- **Unreadable state overwritten** (34a255b): a failed load started a blank tracker
  and the next save wiped the data. Now `storageLocked` + `unreadable-<time>` copy +
  toast. Only testable on a throwaway origin with a hand-corrupted value; never
  write into IndexedDB on an origin that might hold real data.
- **Cover deleted by double-clicking `done`** (3c1581b): after reposition, `remove`
  slid under the pointer. Re-check: reposition, double-click `done`, cover stays;
  `remove` needs arm + confirm within 3s.
- **Page item controls off screen** (1865fb7): an item past the window edge could not
  be moved or deleted. Re-check: drag an item past the right edge, hover, grip and
  delete slide back on screen.
- **Quest XP disappearing / quests swapping** (3823f4c): history trimming and unsaved
  picks. Re-check after planner or game changes: XP and coins in the sidebar card
  don't drop after a reload or an unrelated save.
- **Shortcut and undo bugs** (16d98de): planner keys fired while the `/` menu was open
  (filter letters switched tabs); Ctrl+Z in unsaved forms undid the last saved change
  instead of the typing; one photo zoom made many undo steps; per-save quest check
  scored the whole game on every keystroke (typing lag).
- **Pages build broke on Ruby 3.4** (0735fdc, missing bigdecimal). Deploy-only; not
  visible in a local static server. Mention if a Gemfile change is in the diff.
- **Newest, least tested**: focus mode (e13ce0c) and the ink mountain default
  (f66847a). Check: focus timer survives reload, `focusTicks()` ticks home when the
  goal is met and never unticks, `new skill` moves ticks/notes to a new tracker page
  (one Ctrl+Z undoes all of it), sidebar `more ▾` hides and shows the right items,
  the mountain redraws on tick, reset, tracker switch and resize, and the bar shows
  if `peak.js` fails.

## Standing checks from the project rules
- XSS as text: doc blocks, page titles, sidebar names, note cards, vault markdown,
  finance descriptions, planner titles, journal fields. `<img src=x onerror=alert(1)>`.
- Block rows use `bt-<type>` classes; `.blk-text` is the input. A `blk-<type>` class
  in a diff is a bug.
- `[hidden]` must stay `display:none !important`; an element that ignores `hidden`
  usually means this rule was touched.
- Journal must show no xp, points, badges or streaks.

## Destructive actions: never on real data, and say so in the report
| Action | Where | Guard |
|---|---|---|
| `import` | sidebar | NONE after picking the file: replaces the whole state, no safety copy, reloads |
| `reset all` | home/tracker footer | 2 clicks within 3s; clears ticks and day notes of the open tracker |
| `×` delete page | sidebar row | 2 clicks |
| safety copy restore | sidebar `safety copies (N)` | 2 clicks, keeps `before-restore` copy |
| `sync`, "use the cloud copy", "upload this browser's copy" | sidebar | replaces local or cloud data |
| `new skill` | focus panel | moves home data to a new page; big change |
| timer `discard` | focus panel, planner | 2 clicks |
| `start a new game`, prestige | game page | 2 clicks ("sure? ...") |
| claim reward | game page | 1 click, spends coins; Ctrl+Z gives them back |
| carry unfinished, delete series | planner | 2 clicks / form |
| `clear this day`, clear review, expressive writing "let it go" | journal | 2 clicks; "let it go" erases text by design |
| evidence `×`, delete entry | vault | 2 clicks |
| delete category | finance settings | asks where transactions move |
| cover `remove` | cover hover bar | 2 clicks within 3s |
| Backspace in an empty page text box | page items | deletes the item, no confirm |
| clear site data, `deleteDatabase`, `localStorage.clear` | browser | blocked by the guard hook |

Two-click pattern in code: `armed(btn, label, act)` in planner.js ~502 and vault.js
~888 (first click relabels to "sure?"/"confirm?", resets after 3s). Grep `armed(`
to find every guarded control; a new delete/clear button not wrapped in it is suspect.

A destructive control with a single click and no confirm (other than import and the
Backspace delete, which are by design) is a finding.
