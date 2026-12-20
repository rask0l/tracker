# Designer memory (visual language of tracker)

Rules live in CLAUDE.md (Conventions) and the owner's auto-memory
`prefers-simple-ui.md`; don't restate them, check against them.
Known pre-existing exceptions: [exceptions.md](exceptions.md). Flag only NEW ones.

## Status to remember
- Feature freeze through 2027-01-08 (on-disk CLAUDE.md): any new control,
  mode or menu in a diff is a feature; flag it as frozen.

## Tokens (index.html :root, lines 10-17)
- --bg #0f0f0f: page and popup background
- --fg #e7e7e7: text, strong 2px borders (header rule, popups, .bar, .peak, focus outlines)
- --muted #8f8f8f: secondary text, idle buttons, labels
- --line #2d2d2d: default 2px border, dividers, placeholders, popup shadow colour
- --accent #e5484b: the one red: progress, done, armed/destructive, focus border on inputs, hover on index .btn
- --accent-ink #0f0f0f: text on red fills
- --mono (body default), --sans, --serif: built-in stacks only, switched by Aa menu (pi-aa/font-pop)
No tokens exist for: raised surfaces, heat ramp, spacing, type scale. Common
sizes: labels .6-.72rem uppercase, letter-spacing .08-.14em; titles 2rem/700.

## House patterns
- Border: 2px solid var(--line); hover -> var(--fg) or var(--accent).
- Add/new buttons: 2px DASHED var(--line) (.addnote, .sb-new, .game-empty).
- Popover/menu: bg, 2px solid var(--fg), box-shadow:6px 6px 0 var(--line)
  (.slash, .sync-pop, .new-pop, .icon-pop, .font-pop, .vt-ac/.vt-menu, planner).
- Active/on: red fill + --accent-ink, or red border.
- Two-click destructive: class .armed, 3s timeout (reset, sb-del, cover remove,
  planner armed()). Never native confirm().
- Inputs: transparent/bg, 2px --line, outline:none, :focus border --accent,
  border-radius:0, color-scheme:dark.
- Left edge marks: 3px (plan items, quotes, area colour), 5px pinned note.
- Hover-only reveal must have a :focus-within and a @media(hover:none) fallback
  (see .len-field, .head-actions, .pi-ctl).

## Shared classes -> users
- index.html only: .panel/.ck/.ttl-input/.pin/.del/.nmore (note cards), .blk/.bt-* (blocks),
  .slash/.slash-item (slash + "/" page menu), .pitem/.pi-* (page items), .cover*,
  .sidebar/.sb-*, .sync-pop/.copies-pop, .new-pop/.np-*, .icon-pop, .font-pop, .toast.
- .stats .count .bar(+i) : tracker header, planner.js (pl-stats, pl-dbar, pl-herobar), vault.js (vt-stats, coverage bars)
- .cell (+done/today/sel): tracker grid, planner.js (pl-wkc week boxes, pl-badge)
- .btn: index sidebar tools/reset only; page kinds use their own copies:
  fin-/pl-/vt-/jn- + btn, in, tab(s), sec, table, hint, pbar (finance/planner/vault)
- .peak (peak.js), .fx (focus.js, home study panel), body.fx-* hide sidebar items behind .sb-more
- planner.js checks `.page-menu, .slash, .new-pop, .icon-pop, .sync-pop, .font-pop`
  to pause shortcuts: renaming those breaks it.

## Layout and breakpoints
- Desktop: .sidebar fixed 240px (#0b0b0b), .main margin-left 240px, .wrap max 840px
  centred; vault widens .wrap to 1240px (body.vt-wide) / 1500px (vt-focus);
  .peak bleeds to min(1400px, 100vw - 240px - 4rem).
- <=900px: .main margin 0, fixed ☰ .sb-open top-left, sidebar hidden unless
  body.sb-shown, then an overlay with box-shadow 6px 0 0 --line; .peak width auto;
  finance tiles 2-col; vault two-column panes stack.
- Others: 1100 (planner day/week grid, vault modules), 800 (vault list OR editor),
  700 (journal stacks), 640 (tracker .layout stacks, .side display:contents with
  Day card first, grid gap 4px, peak 340px tall, finance/planner/focus compact).
- Fixed widths that are fine: popups 228-300px, slash min 220px, icon 110px.

## Owner's taste (see git log; e92f58e, 5a1b9db, b9d7ce6, 085563c, e13ce0c)
- One obvious click; advanced stuff behind hover, a ⋯ menu, a label click or "more".
- Kept removing: "+ line/+ checklist" row, dragging note cards, daily template card,
  side wallpapers, explanatory copy/legends/tiles in planner ("plainer look").
- Rarely-used fields hide until hover (start, days, mountain toggle, head-actions).
- Empty things take no space (empty subtitle, countdown date picker).
- Red means progress/done only. Area colours only as a thin left edge.
- Peak mountain is a deliberate light "manga ink" island; journal deliberately reads in --sans.
- Liked: vault "+ connect" single search, one graph row + "more filters".
