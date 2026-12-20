# Tracker pages

The day-tracker grid, note cards, start dates and streaks (home and every `kind:"tracker"` page). Read before changing tracker code in `index.html`.

- `index.html` is the site: a static page with inline CSS and JS, no
  framework, no Jekyll layout. The Finance page type lives in `finance.js`,
  the Command Center (planner) in `planner.js`, the CWES notes vault in
  `vault.js` and the journal in `journal.js`, each loaded by a plain
  script tag before the app; bump its `?v=` when it changes so browsers
  don't keep an old copy. It works like a small Notion: a
  left sidebar lists pages, the first being the home tracker, and
  `+ new page` adds either a document page or a day tracker of any length
  (presets 7 to 365, or a custom number up to 1000). A tracker is a grid of
  `n` day buttons (10 wide up to 100 days, 14 up to 196, then 20) plus a side
  column of note cards, under an editable title (`title`, shown in the
  sidebar) and a subtitle (`label`). A `days` field next to `start` changes
  the length; both fields are invisible until you hover their row or edit
  them (class `len-field`). Shrinking only hides days (the `days` array keeps
  them). Clicking a box opens that day in the Day card;
  double-clicking a box (or the Day card's checkbox) ticks it. Left/right
  arrow keys, or the `‹ ›` buttons on the Day card, step between days (the
  keys are ignored while typing in an input). On touch screens a long-press
  (450ms) on a box ticks it, and below 640px the Day card moves above the grid
  (the side column is `display:contents` so its cards can be reordered).
- Note cards (the Day card and every added note) sit in the tracker's side
  column and share one look: a checkbox to cross it off (the Day card's
  checkbox also ticks that grid day), a title, and the block body. They do
  not drag or float; the old grip and saved `pos` were removed once floating
  checklist page items existed. On added notes the cross-off checkbox is
  opt-in per note (`check`, off for new notes), switched from the note's `⋯`
  menu; removing it also clears the cross-off. Added notes also have a pin
  (pinned notes sort to the top, marked with a red left edge) and a delete.
- Ticking the last checklist item in a day's note ticks the day itself, but
  unchecking an item never unticks it. The Day card header shows checklist
  progress like `2/3`. (A daily template card that pre-filled every day was
  tried and removed at the owner's request; don't bring it back unasked.)
- With a start date set, box `i` is the date `start + i`: today's box is the
  one for today's calendar date, each box shows its date on hover, the Day
  card shows `SAT 21 NOV` under its title, and a status line says `day n of 100`
  plus how many past days were missed. Without a start date, the first
  unticked box is "today" and the status line stays empty. Either way
  "today" gets an inset border.
- Progress shows as a mountain by default, from day 0. Each tracker can
  switch to the plain red `.bar` instead with the `mountain` button in the
  hover-only row next to `start` and `days` (one click, saved as
  `peak: false` on that tracker; absent means the mountain, and
  `normTracker()` keeps it only when it is `false`, so an older `peak: true`
  is simply dropped and still shows the mountain).
  The mountain lives in `peak.js` (`window.Peak`); `renderGrid()` calls
  `Peak.update(#peak, { done, n, sel, key })` with the ticked count, the
  length, the selected day and which tracker it is, so ticking, unticking,
  selecting, reset, import and switching trackers all reach it through the
  one existing redraw, and it keeps no progress of its own. If `peak.js`
  fails to load, the tracker shows the bar.
  `Peak.progress(done, n)` is the plain maths: share climbed, elevation
  (share times `Peak.CONFIG.height`, 8,848 m by default), remaining metres,
  and checkpoints at the shares in `CONFIG.camps` (20, 40, 60, 80%: day
  `round(share * n)`). The picture is one svg drawn at the box's real pixel
  size (460px tall, 340px on phones; wider than the text column, it fills
  the main area up to 1400px; redrawn by a `ResizeObserver`). A wide box
  keeps the massif in proportion (stretched to 2.2:1 at most) and opens up
  foothills on both sides (`RIDGE` and the ranges run from `U0` to `U1`,
  past 0..1); a box under 600px wide zooms in on the route. It is drawn
  like an ink manga page: paper (`--paper`), black ink (`--ink`), pen
  hatching (`pkHatch`, `pkHatchX`), a scratched white hatch on the black
  face (`pkHatchW`) and screentone dots (`pkDots`), faded in and out with
  luminance masks (`mask()`); red stays the only colour and means progress.
  The hatch tiles come from `hatchTile()`: every line slightly off its place,
  of its own weight and broken where the pen lifted, so it reads as drawn.
  Clouds (`cloud()`) are long, thin streaks of soft white mist with no
  outline; inked billows looked cartoonish and were dropped. Tips use the same
  paper-and-ink caption style as the panel.
  Paper sky with screentone at the top, ranges with fog bands and drifting
  cloud, a massif with a white, hatched west face and a solid black east
  face, rock strokes and hatched ribs, a white snow cap with gullies (the
  shadowed side in screentone), and a long switchback route (`ROUTE`, 17 legs; every turn must
  sit below the ridge and west of the crest). The climber stands at
  `share * route length` along that path (`getPointAtLength`), faces the way
  the route runs, and walks there over about a second when progress changes
  (a tracker switch or a resize jumps). The route's last point sits just
  under the summit so the figure has headroom at the top.
  Depth, back to front: focus lines aimed at the summit (manga style, only
  shown at 100%), a pale distant range with snow on its peaks, two nearer
  ranges (the nearest hatched), white fog bands, the massif (rock grain,
  hatching heavier toward its foot, cross-hatching pooling at the bottom,
  fall-line pen strokes, white snow on ledges that gets thicker higher up),
  white valley fog, the ground and solid black foreground rocks in the bottom
  corners. Snowfall is a second svg on top (`.pk-snowfx`, no pointer events)
  so the falling flakes don't repaint the inked scene. Ranges and the drawn ridge pass
  through `rough()`, which cuts lines into short pieces and nudges them so
  edges read as broken rock; `ridgeV()` and the route keep the clean
  `RIDGE`. Height changes the mood through the `--alt` variable (0..1) on
  `.peak`, all in css: screentone closing in at the edges fades as he
  climbs, light washes the upper face, a sea of white cloud gathers below him
  past about a third of the way, snowfall thickens, ink wind streams off the
  top past 60% (`.high`), and at 100% the focus lines fade in around the
  summit (`.won`, with the waving pennant). The panel (`.pk-hud`) is a manga
  caption box (paper, 2px ink border): a label, the big elevation number, a thin altimeter (red to
  the current share, a tick per camp that turns black once reached,
  `day n · %` on the left and the last day on the right under it), then
  aligned rows for the summit (height and its day), remaining (metres and
  days left) and the next checkpoint with its day (red). The summit label
  on the picture also carries the last day. On phones it shrinks to the
  number, the altimeter and the next checkpoint so it doesn't cover the
  route. The altimeter and the number follow the climber while he walks.
  The climber is a jointed svg mountaineer (`CLIMBER`, about 62 units tall,
  scaled to roughly 36px): helmet and goggles, a puffy jacket with folds, a
  pack with a red lid, a rope coil and a sleeping mat, a harness with
  carabiners and a rope, gloves, gaitered boots with crampons and an ice axe.
  Each limb is a nested group turned at its joint, so a pose is a set of
  angles (`poseSet()`): trekking (axe used as a walking stick, its spike
  reaching for the ground), climbing (leaning in, high steps, axe swung pick
  first) and the summit (upright, axe raised). `drawRig()` blends them by how
  hard the ground is (`terrain()`: the route's own steepness, plus snow and
  ice above about 40% of the box height) and by whether he stands on top,
  then works out where both boots land and stands the lower one on the route.
  The stride advances with the distance walked (capped so a long jump doesn't
  blur the legs) and settles with both feet planted when he stops;
  `kickPose()` is one small rAF loop that eases these changes. He is inked
  like the scene: white shell and helmet, black trousers, boots and pack,
  far-side limbs darker, all with a hard ink outline so he reads on paper,
  snow and the black face. The climbed route is red, the
  selected day's stretch of route is highlighted with a `DAY n` label, and
  camp flags turn red once reached. A HUD shows current elevation, summit
  height, remaining metres and the next checkpoint. Hovering a camp, base
  camp, the summit or the climber shows a tip; clicking or Enter on a camp
  or the summit pins a fuller note (days to go, share of the climb); Esc or a
  click elsewhere closes it. Passing a camp, or the summit, in this session
  flashes its flag and a short line; at 100% the summit pennant waves.
  Snowfall gets thicker and wind streams off the summit as you climb. Every
  animation stops under `prefers-reduced-motion` (the climber then jumps
  straight into the pose for where he stands).
  Only numbers and fixed labels go into its markup. The mood is inspired by
  the manga The Climber; every shape is original. Both views and the
  `N / 100` count derive from how many boxes are ticked.
  `streak` is the run of ticked boxes ending at today (an unticked today does
  not break it; undated, it ends at the last ticked box) and `best` is the
  longest run anywhere. A day with any note text shows a small red dot on its
  box.
