# Code map

Line numbers are APPROXIMATE (taken at commit e13ce0c, Dec 2026). Grep the
function name before trusting a number.

## index.html (~3720 lines)

CSS in `<head>`: tokens in `:root` at ~10, `[hidden]` rule at ~20. Body
markup ~573-663. Script tags for page scripts ~666-671 (order: finance,
planner, vault, journal, peak, focus), then one inline `<script>`.

Boot, outside `app()`:
- `STORE` (~679): IndexedDB wrapper `{get, put, keys, del}`, db `hundred`, store `kv`.
- Boot IIFE (~729): reads IndexedDB with a 5s timeout, then calls `app(BOOT)`
  with `{ idb, ls, idbOk }`. Late IndexedDB answer reloads once (`hundred-late`).

Inside `app(BOOT)` (~749 to the end; everything is closure-scoped, nothing on window):
- Blocks: `BLOCK_TYPES` ~755, `normType`, `hasText`, `okSrc`, `mkBlock`, `normBlocks` ~762, `migrateBlocks` ~776
- Dates: `parseDate`, `todayDate`, `iso`, `fmt` ~790
- Page items: `ITEM_TYPES` ~800, `FONTS`, `SIZES`, `normFont` ~803, `safeMap` ~809, `normItems` ~814
- `normCover` ~840, `normIcon` ~852, `normPages` ~860 (the per-kind switch), `normTracker` ~901, `newTracker` ~945
- `normalize(o)` ~950: root validator, used by `load()` and import. Returns null if `o.days` is not an array.
- `makeGamePage` ~971
- Safety copies: `COPY_KINDS` ~990, `listCopies`, `safetyCopy` ~1004; `idbKnown`/`markIdb`
- `load()` ~1019: newest `savedAt` of IndexedDB vs localStorage wins; sets `storageLocked`/`lockWhy`
- `toast`, `saved`, `flushWrite` ~1066 (queued IndexedDB writes)
- `snapOf` / `fromSnap` ~1085 (snapshot JSON, photos tokenised), `recordUndo` ~1105
- Other tabs: `announce`, `otherTab` ~1129 (`staleTab`)
- `save()` ~1142, `lockToday()` ~1169
- `var state = load()` ~1174; `T` (tracker on screen) ~1177
- Tracker: `applyPeakMode` ~1187, `todayIndex`, `dateOf`, `streaks` ~1233, `renderStatus` ~1251, `isBlank` ~1274, `todoProgress` ~1283, `renderGrid` ~1291 (calls `Peak.update`)
- Block slash menu: `SLASH` ~1325, `slashMatches`, `slashUpdate`, `slashKey` ~1336-1404
- `pickPhoto(cb, maxPx)` ~1412
- Block editor: `PLACEHOLDER` ~1459, `addBlockRow(opts, block, afterRow, focus)` ~1473 (with inner `convertTo`), `buildBody` ~1604
- Day card: `buildDayCard` ~1623, `refreshDayHead` ~1670, `selectDay` ~1730
- Note cards: `addStickyDom` ~1754, `renderStickies` ~1903; grid `buildGrid`/`makeCell` ~1856
- `loadTracker(t)` ~1909; reset, title, length, `peakTg`, start date handlers ~1924-1977
- `hasData()` ~1990, `renderBackup` ~2006, export ~2015, import ~2026
- Page view element refs ~2046-2059; `pageById`, `openFinancePage`, `openVaultPage`, `studyTimer`, `openGamePage` ~2061-2091
- `Vault.attach` (Alt+C everywhere) ~2094
- Streak link: `trackerKey`, `trackerByKey`, `trackerList`, `plannerFor`, `linkStreaks` ~2104-2131
- Focus: `focusOn`, `focusTicks`, `homeHasOld`, `startSkill`, `paintFocus` ~2138-2207
- Game: `gameSources` ~2212, `siteScore`, `scheduleProfile`, `renderProfile` ~2231, `streakOf` ~2259
- Routing: `cur()` ~2267, `isHome`, `isTracker`, `go(id)` ~2273 (hash `#p/<id>`)
- Icons ~2285-2380 (`paintIcon`, `openIconPop`)
- `renderSidebar()` ~2383 (kind icon fallback chain ~2399, focus "more" ~2393)
- New page: `addNewPage` ~2444, `newFinance`, `newPlanner`, `newJournal`, `journalWork`, `newVault`, `newDoc`, `newTrackerPage` ~2451-2494, `+ new page` popup ~2495
- Docs: `buildDoc` ~2586, `paintDocFont`, `paintSub` ~2616
- `renderPage()` ~2652
- Sync ~2711-3005 (`push`, `adoptRemote`, `adoptOnce`, `syncCheck`, `dehydrate`/`rehydrate`)
- Safety copies popup ~3009-3085 (`restoreCopy`)
- Cover ~3087-3185
- Undo: `restoreSnap` ~3187, `undo`, `redo`, Ctrl+Z keydown handler with the native-undo `closest()` list ~3207
- Fonts: `applyFont`, `openFontPop` ~3227
- Page items: `PAGE_TYPES` ~3291, `PAGE_PH`, `buildPageItem` ~3311, `addPageItem` ~3576, page `/` menu `openPageMenu` ~3635, `isTyping` ~3661
- Init: `loadTracker(state); renderPage();` ~3699, then `app-ready` event ~3716

## Page scripts

Each is `(function(){ "use strict"; ... window.X = {...}; })();`

- `finance.js` (~1130): `fresh` 63, `normalize` 67, `parseMoney` 148, `convert` 167, `mount` 253. Exports at the end.
- `planner.js` (~3840): `normalize` 113, `formOf` 209, `normGame` 234, `newGame` 279, `mergeGames` 287, `parseQuick` 327, `countDays` 446, `dayItems` 452, `tick` 459, `daySummary` 472, `lockQuests` 528, `needsLock` 554, `mount` 882, `score` 3721, `vaultScore` 3765. `mountGame` is `mount` with `gameOnly`. `Planner._test` exposes pure helpers.
- `vault.js` (~3470): `esc` 81, `fresh` 306, `normalize` 348, `hasData` 393, `scan` 444, `hl` 512, `render` 600, `parseReq` 702, `findings` 748, `nextState` 855, `readImage` 930, `mount` 1015, `attach`/`show` ~2944. `Vault._test.render` lets you test the renderer from the console.
- `journal.js` (~1270): `fresh` 93, `normalize` 143, `hasData` 170, `mount` 241.
- `peak.js` (~860): `progress` 26, `build` 142, `drawRig` 471, `init` 672, `update(el, m)` 722. Exports `{ update, progress, CONFIG }`.
- `focus.js` (~295): `fresh` 33, `normalize` 34, `hasData` 48, `mount(ctx)` 122.

## How index.html calls each script

| Script | load | new page | backup check | draw |
|---|---|---|---|---|
| Finance | `normPages` | `newFinance` | `hasData` (txns) | `renderPage` `Finance.mount({root,page,save})` |
| Planner | `normPages`, `normalize` (game) | `newPlanner` | `hasData` (acts/rules/reflect) | `Planner.mount` / `mountGame` with `save` wrapped as `linkStreaks(); save()` |
| Vault | `normPages` | `newVault` | `Vault.hasData` | `Vault.mount({root,page,save,study})` |
| Journal | `normPages` | `newJournal` | `Journal.hasData` | `Journal.mount({root,page,save,dayWork})` |
| Peak | none | none | none | `renderGrid` calls `Peak.update(#peak, {done,n,sel,key})` |
| Focus | `normalize` root + after `load()` | none | `Focus.hasData` | `paintFocus` from `renderPage` |

Every `mount` gets an emptied root (`innerHTML = ""`) and is re-run on every `renderPage()`.
Module-level state in a script (planner `uiState`, vault `pendingShow`) survives remounts.
