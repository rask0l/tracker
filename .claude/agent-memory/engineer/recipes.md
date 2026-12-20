# Recipes: adding things end to end

Every place that must change, in order. Line numbers approximate; see
`code-map.md`. Check the feature freeze in `CLAUDE.md` first.

## New page kind (like finance, vault, journal)

1. New `<kind>.js`: IIFE, `"use strict"`, ends with
   `window.Name = { normalize, fresh, hasData, mount }`.
   - `normalize(x)` must accept `undefined` or garbage and return a valid
     object; carry a `v` number for later migrations; drop duplicate ids.
   - `mount(ctx)` builds into `ctx.root`; every change mutates `ctx.page.<kind>`
     then calls `ctx.save()`. Never write storage directly.
   - Inputs whose typing isn't saved yet get `data-native-undo`.
2. `index.html` script tag `<kind>.js?v=1` beside the others (~666-671),
   before the inline app script.
3. Markup: `<div class="xx" id="xxView" hidden></div>` beside `finView`... (~657-660),
   and `var xxView = document.getElementById("xxView")` (~2050).
4. `normPages()` (~860): add `else if(p.kind === "<kind>" && window.Name)`
   ABOVE the generic `else if(p.kind && p.kind !== "doc")` keep-as-saved
   branch. Pattern: `o = normFont({ kind, title, label }, p); o.<kind> = Name.normalize(p.<kind>);`
5. `renderPage()` (~2652): add `var xx = special && p.kind === "<kind>" && !!window.Name;`,
   add `&& !xx` to `pl`, set `xxView.hidden = !xx`, and mount in the else
   chain. If you forget `!xx` in `pl`, the page falls into the planner
   branch and shows the "code didn't load" notice.
6. `hasData()` (~1990): one line for the kind.
7. `renderSidebar()` (~2399): fallback glyph in the icon chain.
8. New page: `newXx()` using `addNewPage({ kind, id:uid(), title, label:"", icon:null, cover:null, items:[], <kind>:Name.fresh() })`
   (~2451), plus a guarded `if(window.Name)` button in the `sbNew` popup (~2495).
9. Decide: focus mode hides every non-home, non-vault page behind "more"
   (`renderSidebar`, `more = fx && !home && p.kind !== "vault"`).
10. Decide: game XP through `gameSources()` (~2212) and planner.js `score()`.
    Never for journal-like pages.
11. If its unsaved forms use a class instead of `data-native-undo`, add it to
    the Ctrl+Z `closest()` list (~3216).
12. Wide layout? See `body.vt-wide` in `renderPage`.
13. Docs: new `docs/<kind>.md`, a row in the CLAUDE.md table, the kinds list
    in `docs/pages.md`, the saved shape and "Data" list in `docs/storage.md`.
14. Check: block the script (devtools) and reload: the page must be kept
    as saved with the `kind-missing` notice, and a save must not change it.

## New block type (lines inside docs, day notes, note cards, checklist items)

1. `BLOCK_TYPES` (~755). TRAP: `normType()` turns unknown types into
   `text`, so an older cached copy of the site downgrades the new type on
   load and saves it. No version bump prevents that; mention it to the owner
   if the type matters.
2. `normBlocks()` (~762) keeps only `id, type, text, done` (+`src` for
   image). Any new field is silently dropped unless added and validated here.
3. `hasText()` if it carries no text (then `convertTo` adds a text line after it).
4. `SLASH` (~1325): `{ type, label, hint, keys }`.
5. `PLACEHOLDER` (~1459).
6. `addBlockRow()` (~1473): render it. The row class is `blk bt-<type>`
   automatically. Never name a class `blk-<type>` (`.blk-text` is the input).
7. CSS `.bt-<type>` in the `<head>` style, using variables only.
8. `blockHasContent()` / `isBlank()` (~772, ~1274) if it counts as content;
   `todoProgress()` (~1283) only counts `todo`.
9. Docs: block list in `docs/storage.md`.

## New page item type (the floating `+` / `/` menu)

`ITEM_TYPES` (~800) and `normItems()` (~814, drops anything malformed and
any unknown field), `PAGE_TYPES` (~3291, with default width), `PAGE_PH`,
`buildPageItem()` (~3311), `addPageItem()` (~3576) for initial fields.
Docs: `docs/pages.md`.

## New field on the saved state

Add it in the normalizer that owns it (`normalize`, `normTracker`, a
script's `normalize`), or it vanishes on the next load. If a script owns
it and might not load, keep the raw value as saved (see `game` and `focus`
in `normalize()`). `normTracker` keeps `peak` only when it is `false`:
copy that style for opt-out flags. Update the shape line in `docs/storage.md`.
