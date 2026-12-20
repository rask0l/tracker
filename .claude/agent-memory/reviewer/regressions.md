# Past bugs (to e13ce0c), each with its class and how to spot it

1. Data loss, saving over unreadable data (34a255b). A failed load started a fresh tracker and the next save overwrote the real data. Spot: a new path that builds a default state or assigns `state =` without `storageLocked`, or a `normalize()` change that rejects shapes it used to accept.
2. Silent save failure from storage quota (34a255b). Photos filled localStorage's 5M. Spot: images that bypass `pickPhoto`/`readImage`, big localStorage writes, a save error that doesn't call `saved(false)`.
3. One bad record failing the whole load (34a255b). Spot: a new list in normalize without `safeMap()` or try/catch.
4. Tabs or devices overwriting each other (16d98de). Spot: STORE writes outside `save()`, a missing `announce()`, a sync path that replaces data with no safety copy or ignores `sync.base`.
5. Reload loops (16d98de: adoptRemote and late IDB). Spot: `location.reload()` with no sessionStorage guard.
6. App undo eating form typing (16d98de). Spot: an input that isn't saved as you type, with no `data-native-undo` and not in the handler's exclusion list.
7. Undo granularity (16d98de photo zoom; plan day and duplicate are one save each). Spot: save() on every wheel or drag tick; save() called more than once in one action.
8. Costly work in every save (16d98de: needsLock scored the whole game per keystroke). Spot: new work in `save()` or `needsLock()`.
9. Shortcuts firing while a menu or input is open (16d98de). Spot: single-key handlers that don't check popups or focus.
10. Trimmed history took XP away (3823f4c). Spot: pruning `game.quests`/`wquests`/`qwon` or any history.
11. Quests swapping, quest XP gone overnight (3823f4c). Spot: picks computed but not saved through `lockQuests`/`lockToday`.
12. Midnight and today (3823f4c rollover; timer split at midnight). Spot: "today" captured once at mount; minutes not split at local midnight; `toISOString()` (UTC) where local `iso()` is needed; a missing start date.
13. Double click destroying data (3c1581b cover remove, 7c3d455 dock). Spot: buttons that shift under the pointer; destructive actions without the two-click arm.
14. Controls off screen (1865fb7). Spot: positioned controls without `fitCtl()`.
15. Shared CSS removed for one page broke others (6fc0a16: a deleted `.bar` hid planner and vault bars). Spot: changes to the global `.bar`, `.stats`, `.count`, `.cell`; grep every js file for other users.
16. Backup reminder missing data kinds (16d98de). Spot: a new kind or field left out of `hasData()`.
