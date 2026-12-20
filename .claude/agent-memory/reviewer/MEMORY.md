# reviewer memory (tracker)

Learned 2026-12-21 at e13ce0c. Line numbers are approximate; re-grep before citing.
The CLAUDE.md on disk has a feature freeze (through 2027-01-08) and a focus.js row.
If the copy injected into your prompt is shorter, trust `git show HEAD:CLAUDE.md`.
Past bugs and how to spot them: `regressions.md`.

## Add-together checklist
New page kind X:
1. `normPages()` ~860: add a `p.kind==="X" && window.X` branch before the unknown-kind fallback (~882). The window.X guard is what keeps the page intact when its script fails to load.
2. `renderPage()` ~2652: add a view flag and `xView.hidden`. `pl = special && !fin && !vt && !jn` sends every other kind to plView, so add X to that exclusion too.
3. `#xView` div ~657 and `var xView` ~2050.
4. `hasData()` ~1990.
5. `renderSidebar()`: icon ternary ~2399 and the focus-mode `more` rule ~2393.
6. `+ new page` popover ~2495 and `newX()` through `addNewPage()` ~2444.
7. `gameSources()` ~2212, only if X should score. The journal must not.
8. Script tag ~666 with `?v=`, the kind list in docs/pages.md, the CLAUDE.md table and a docs file.
New block type: `BLOCK_TYPES` ~755, `hasText()`/`blockHasContent()` ~757/772, `normBlocks()` ~762 (extra fields like `src` are dropped unless copied explicitly), `SLASH` ~1325, `addBlockRow()` ~1476 (`bt-<type>` class), CSS `.bt-<type>` ~183, `todoProgress()` ~1283 if it can be ticked, the block list in docs/storage.md.
New page item type: `ITEM_TYPES` ~800, `normItems()` ~814 (per-type fields), item menu ~3290, builder ~3386, defaults ~3582, `renderItems()` ~3693, `normFont` (skips image).
New root field: `normalize()` ~950 (keep it as saved when its script is missing, like `game`/`focus` ~962/967), `load()` blank state ~1046, first-visit fill ~1175 (before `curSnap`, so it is not an edit), `hasData()`, the saved-shape line in docs/storage.md. Export, sync and undo need nothing because they serialize the whole `state`.
New tracker field: `normTracker()` ~901 (it rebuilds from a whitelist, so unknown keys are dropped; see `peak`), `newTracker()` ~945, the `startSkill()` copy ~2161, `loadTracker()` ~1909.
New field inside a page script's object: that script's `normalize()`. All of them rebuild from a whitelist (finance.js ~67, planner.js ~113, vault.js ~348, journal.js ~143, focus.js ~34). Finance passes `goals/recurring/accounts` through untouched.

## Risky spots
- `load()` ~1019: takes the newest readable copy of IDB or localStorage. If IDB is unreadable but the localStorage mirror reads, it starts on that copy without a lock and the next save writes over IDB. Only the `unreadable-*` safety copy is left.
- `save()` ~1142: returns false early when `storageLocked || staleTab`, and returns early when the snapshot is unchanged. `lockToday()` runs inside it, before the second `snapOf`.
- `normalize()` ~950: returns null unless `o.days` is an array. Import (~2026), restore (~3024) and `adoptRemote()` (~2852) all depend on it.
- Import ~2026: replaces state with no `before-restore` safety copy. `restoreCopy()` does take one.
- `restoreSnap()` ~3187: no normalize. The `restoring` flag skips the undo record and `lockToday`.
- `recordUndo()` ~1105: a save counts as typing only inside an `input` event (`window.event`).
- Undo key handler ~3207: list of excluded selectors plus `[data-native-undo]`. Every new form that isn't saved as you type must be covered.
- Sync: `push()` ~2793 (`?base=`, 409 means conflict), `syncCheck()` ~2887, `adoptRemote()` ~2852 (locks while storing; reload is guarded by sessionStorage `hundred-adopt`), `dehydrate`/`rehydrate` ~2749.
- `linkStreaks()` ~2119 and `focusTicks()` ~2139: give the tracker today's start date when it has none; day index is `Math.round((d-s)/864e5)`; never untick. `streaks()` ~1233 and `todayIndex()` ~1213 read `T`, not `state`.
- `startSkill()` ~2157: moves home's data to a new tracker page and repoints a planner streak on "home".
- Vault XSS surface: `esc()` vault.js ~81, `hl()` ~512, `inline()` ~551, `render()` ~600. `h(...,{html:})` ~878 is the innerHTML sink; search `snippet()` ~2763 escapes. In other scripts innerHTML only takes static or numeric svg (planner medals, journal chart ~717, peak.js).
- `Planner.needsLock()` (planner.js ~554) runs on every save and must stay cheap.
- `addBtn` ~1924 pushes a new note card without calling save(). It is persisted with the next save.

## Owner preferences
- Simple UI: one-click defaults, advanced options hidden.
- Journal: no xp, badges or streaks; patterns are worded as things seen together, never as cause.
- Removed, don't revive: the daily template card, a rank reset as a penalty, side wallpapers, note-card drag `pos`.
- Feature freeze until 2027-01-08: in a diff, flag a new feature as out of scope unless the request says the owner chose it.
- Never store app content (journal, money, note text) in memory.
