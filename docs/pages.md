# Pages and page UI

Page kinds, the URL hash, icons, covers, free-floating page items, undo/redo and reset. Read before changing `renderPage()`, page chrome or undo.

- Pages: the home tracker keeps its own `cover`, `icon` and `items` on the
  state itself. Every other page in `pages` has `{ id, kind, icon, cover,
  items }` plus either document fields (`kind:"doc"`, `title`, `label` (the
  subtitle under the title, same style as a tracker's), `blocks`, using the
  same block editor and slash menu as notes) or the tracker fields
  above (`kind:"tracker"`), or `kind:"finance"` with a `finance` object, or
  `kind:"planner"` with a `planner` object, or `kind:"vault"` with a `vault`
  object, or `kind:"journal"` with a `journal` object.
  A `kind:"game"` page is left from the removed game (`docs/planner.md`).
  Pages saved before trackers existed have no `kind` and load as documents.
  A page whose kind this copy can't read (an older copy of the site, or its
  script failed to load) is kept exactly as saved and shows a "refresh"
  notice; it must never be turned into a document, or the next save would
  wipe its data.
  The open page lives in the URL hash (`#p/<id>`, none for home) so back and
  forward work; `cur()` returns the open page (the state object for home) and
  `renderPage()` shows `#homeView` (any tracker) or `#docView`, calls
  `loadTracker()` when the tracker changes, and redraws cover, icon, page
  items and sidebar. Clicking the empty space under a document continues it.
  Deleting a page from the sidebar takes two clicks. In focus mode the
  sidebar shows only home and the skill's notes page, the rest behind `more`
  (`docs/focus.md`). The sidebar collapses
  with `«` (remembered as `sidebarHidden`); under 900px it is an overlay
  opened with the fixed `☰` button. Arrow-key day stepping only runs on
  tracker pages.
- Icons: every page can have an icon, `{ emoji }` or `{ src }` (a picture
  shrunk to 256px), plus `bw: true` for black and white (a grayscale filter
  on the page icon and the sidebar; a new icon keeps the setting), picked
  from a popover (emoji grid, type/paste an emoji, upload, b&w, remove). Like Notion, the 110px icon overlaps the bottom edge of the
  cover and the title sits under it; the sidebar shows it small.
  `+ add icon` / `+ add cover` / `+ add subtitle` sit above the title and
  show on hover. An empty subtitle (tracker `label` or document `label`)
  takes no space at all; `+ add subtitle` reveals it, and clearing it then
  clicking away hides it again (`paintSub()`).
- Undo/redo: Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes, anywhere
  on the page (app-level, so the browser's own text undo is replaced, except
  inside the sync/icon/font/new-page popups and in forms whose typing isn't
  saved yet: the finance and planner add/edit forms,
  the finance search, and inputs marked `data-native-undo`
  such as "+ add a category"; there the app's undo would take
  back the last saved change instead of the typing). `save()` compares snapshots
  (`snapOf()`: the state as JSON without `savedAt`, photos swapped for
  `\u0000img:<n>` tokens kept once in `imgById`), which is also how it skips
  no-op saves. Each real change pushes the previous snapshot onto an undo
  stack (max 80, this session only); typing groups into one step until a 1s
  pause, any other change is its own step, and a new change clears redo.
  `restoreSnap()` replaces the state, saves (so it syncs), and rebuilds the
  tracker and page; the text cursor is not kept.
- `[hidden]{display:none !important}` is global on purpose: several elements
  set `display` in CSS, which would otherwise override the `hidden` attribute.
- Page cover, Notion style: `+ add cover` puts a full-width banner
  (`clamp(180px, 30vh, 340px)` tall) above the open page.
  Hovering the cover shows `change`, `reposition` (drag the picture up or
  down, then `done` or Esc), `b&w` and `remove` (two clicks: arm, then
  confirm within 3s). In reposition mode the other buttons are
  `visibility:hidden`, not removed, so `done` stays exactly where
  `reposition` was; when they collapsed, `remove` slid under the pointer and a
  double-click on `done` deleted the cover. It saves as
  `cover: { src, y, bw, h? }` (y is the vertical crop in %, h a dragged
  banner height in px, 120 to 900) or `null`. Dragging the cover's bottom
  edge sets `h` so less of the photo is cropped; double-clicking the edge
  resets it. Covers are stored up to 2400px (`pickPhoto(cb, maxPx)`); other
  photos use the 720px default. `pickPhoto` keeps an already-small JPEG/WebP
  exactly as uploaded (no re-encoding), otherwise halves the image in steps
  with high-quality smoothing before the final resize and saves a JPEG
  (quality 0.86 for covers, 0.8 otherwise). Everything below the cover sits in `.page`
  (`position:relative`), so page items keep their place when a cover is added.
- Free-floating page items: the `+` fixed in the bottom-right corner adds a
  text box, heading, quote box, tip box, checklist, countdown or photo
  straight onto the page (not inside a card). Typing `/` anywhere that isn't
  a text field opens the same menu at the pointer: typing filters it, arrows
  and Enter pick, Backspace on an empty filter or Esc closes, and the new
  item's top-left lands where the pointer was. `/` inside a text line is
  still the block slash menu. A checklist (`type:"note"`)
  has a title in `text` and a body in `blocks` using the note editor (slash
  menu included), shows `done/total`, and gets a red border when every item
  is ticked. A countdown keeps its label in `text` and a `date`; it shows
  days left, `today`, or days ago, and the date picker only appears on hover
  or before a date is set. Each lives in `items` as `{ id, type, text, src?, x, y, w }`
  where `x` is px from the page's centre line (so items stay aligned with the
  centred layout at any width), `y` is px from the top of the page and `w` the
  width. They scroll with the page; hovering shows a grip to drag, a delete,
  and a resize handle on every corner (a left or top corner keeps the
  opposite edge fixed; text items only change width). Text boxes are auto-growing textareas.
  Every text item (text, heading, quote, tip box, checklist, countdown) has
  an `Aa` button in its controls: a menu to pick a font (`font` is `sans` or
  `serif`, absent means mono; stacks are the `--mono`/`--sans`/`--serif`
  variables, all built-in fonts, nothing downloads) and a text size (`size`,
  one of `SIZES` from 0.75 to 3, absent means 1). Text inside page items is
  sized in `em` off the item's own `font-size`, so `applyFont()` scales it
  all; the item's controls stay rem and mono. Document pages get the same
  `Aa` above the title (`font`/`size` on the page): the font covers title,
  subtitle and body, the size only the body.
  If an item hangs past the window edge, `fitCtl()` slides its grip and
  delete back on screen whenever it is hovered or focused, and Backspace in
  an empty text box removes the item.
  Photo items also get a `b&w` toggle (`bw: true`), a CSS grayscale filter,
  so the saved photo keeps its colour. Photos sit in a cropping `.pi-frame`:
  the corner handles set width and frame height (`h`), `crop` enters a mode
  where dragging pans and scrolling zooms (`zoom` 1..4, `px`/`py` 0..1 pan;
  a zoom saves 400ms after the wheel stops, so it is one undo step),
  `fit` drops `h` and the crop to show the photo's own shape, and `done` or
  Esc leaves the mode. `layoutPhoto()` turns those into the img's size and
  offset. Like the cover, a quick second click on `done` is ignored. (The
  page once had two fixed side wallpapers; they were removed once photos could
  be added as page items.)
- `reset all` is a two-click button (arm, then confirm within 3s) so a stray
  tap never clears the grid; it clears the open tracker's ticks and day notes
  but keeps its note cards and page items. If a start date is set, reset moves it to today. No native `confirm()` dialog is used.

