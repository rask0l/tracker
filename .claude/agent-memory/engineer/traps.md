# Traps from git history and the code

Each with the commit that taught it. `git show <hash>` for the full story.

## Data loss
- 34a255b: localStorage (~5M chars for the whole origin) filled with photos,
  saves failed, and a refresh loaded old or default data; a failed load then
  saved a blank tracker over real data. Now: IndexedDB, `storageLocked`,
  `unreadable-*` copies, `safeMap()`. Never add a code path that saves after
  a failed `normalize()`, and never call `save()` while `storageLocked`
  (save() already returns early; don't bypass it with `STORE.put`).
- 16d98de: an older tab saving later wiped a newer tab's work, and sync could
  overwrite either side. Now: `staleTab`, sync `base` + 409, safety copies.
- Unknown page kinds are deep-copied as saved in `normPages()`. Any new kind
  branch must check `window.Name` so a failed script falls through to that copy.
- A script-owned root field (`game`, `focus`) is kept raw when the script is
  missing. Do the same for any new one.
- `normBlocks`, `normItems` and the script normalizers drop unknown fields.
  A new field not added there is lost on the next load.
- 3823f4c: trimming quest history after 60 days took XP away. Game numbers
  are derived from history; never trim history.

## Undo
- Typing groups into one undo step only when `save()` runs inside an
  `input` event (`window.event.type`). A save from a timer or a debounced
  handler becomes its own step each time.
- 16d98de: Ctrl+Z in an unsaved form took back the last saved change. Mark
  such inputs `data-native-undo` (or add the form class to the `closest()`
  list in the Ctrl+Z handler).
- `restoreSnap()` rebuilds everything with `loadTracker` + `renderPage`;
  focus and cursor are lost by design.
- Multi-part actions (plan day, duplicate, startSkill) must be ONE `save()`
  so one Ctrl+Z takes them back.

## Performance on every save
- `save()` runs `Planner.needsLock()` every time; 16d98de fixed it scoring the
  whole game on each keystroke. Keep anything called from `save()` cheap.
- The sidebar game card re-scores 600ms after the last save
  (`scheduleProfile`); don't call `siteScore()` synchronously per keystroke.

## UI
- 6fc0a16: deleting a `.bar` CSS rule silently hid the planner and vault
  progress bars (they reuse `.stats`, `.count`, `.bar`, `.cell`). Before
  removing or renaming any class, grep all `.js` files and `index.html`.
- 3c1581b: buttons that collapse in a mode shift under the pointer; a
  double-click then deleted the cover. Hide with `visibility:hidden`, keep
  destructive buttons two-click (arm, confirm within 3s), no `confirm()`.
- 1865fb7: an item wider than the window lost its controls off screen (`fitCtl()`).
- Single-key shortcuts (planner) must pause while any popup or the `/`
  page menu is open, or filter letters fire them.
- `/` outside a text field opens the page-item menu (`isTyping()`); custom
  editable widgets must be INPUT/TEXTAREA/contentEditable or `/` gets eaten.

## Repo and deploy
- 0735fdc: Ruby 3.4 needs `gem "bigdecimal"` in the Gemfile for Jekyll.
- 1f1cf09: a raw NUL character once got written into CLAUDE.md. When writing
  `\u0000` (the snapshot image token) in docs, write it escaped.
- `assets/` (photos) is untracked and NOT in `_config.yml` `exclude`: if it is
  ever committed, every file in it is published on the public Pages site.
  Ask before committing anything there.
- Forgetting the `?v=` bump means the owner's browser keeps the old script.
