# Existing exceptions (accepted; flag only new ones)
Line numbers as of commit e13ce0c; re-grep if they drift.

## Shadows (hard offset is house style; these differ)
- index.html:98 .cell.today inset 2px --fg (today marker)
- index.html:430 .sbg-medal drop-shadow rgba(229,72,75,.4) glow
- finance.js:999 4px; planner 3333/3500 4px; vault 3414 8px --line
- planner.js:3531 .pl-hero 8px #2a1013 + radial-gradient
- planner.js:3683 .pl-celecard 10px --accent; vault.js:3355 .vt-pal 8px --accent
- planner badges r4/r5 (3593-3629): radial gradients, drop-shadow glows, inset rgba rings, shine sweep (docs: "medallions glow red")
- vault 3148/3248/3363 inset 3px 0 0 --accent (selected-row edge)

## Gradients
- planner 3325/3380/3392/3439: repeating-linear-gradient hatch for flex/rest (#1b1b1b/#151515)

## Radius: none anywhere (all border-radius are 0). Keep it that way.

## Hard-coded colours
- Raised surfaces, no token: #0b0b0b sidebar; #121212 vault; #141414/#151515/#161616 cards/callouts/hover; #1b1b1b code/hatch
- Heat ramp copied in 3 files: #2a2a2a #3a2020 #5a2021 #9a3133 --accent (journal 1158/1224, vault 3083, planner 3552)
- planner.js:451 + 3212 AREA_COLOR / --ac: work #8a8a8a, gym #e5484b, cwes #4f8fe8 (blue), side #cc6f16 (orange), personal #4a4a4a; used only as left edges/swatches
- vault greys (#444 #555 #bdbdbd #c2c2c2...) for markdown/code text; journal #c2c2c2/#cfcfcf body text
- peak.js: own palette (--paper #ecebe5, --ink #0d0d0d, many off-whites), by design

## Borders not 2px
- 3px left edges: .plan-item, .bt-quote, planner area edges (7x)
- 4px: .pi-quote left, planner .over drag targets, vault/journal left edges
- 5px .panel.pinned left; 6px .pl-now left
- 1px: planner .pl-col .pl-pbar, .pl-wi.allday, .pl-heat squares; vault .vt-ic inline code; journal .jn-ev tag; peak .pk-rows top rule

## Fonts
- journal.js uses var(--sans) for reading/writing text (12 rules); fine since it's a token

## Focus / contrast gaps already present
- .cover-bar shows on :hover only (index.html:316), no :focus-within
- .bdel, .sb-del: opacity 0 until hover, no focus state
- journal.js has no :focus-visible rules
- vault .vt-ta:focus #444, journal .jn-ta:focus #555 (others use --accent)
- --line used as text: .card-hint (131), .pi-countdown.unset number (549), placeholders
- Button hover split: index .btn -> accent; fin/pl/vt/jn -btn -> fg
