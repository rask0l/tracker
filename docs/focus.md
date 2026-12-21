# Focus mode (focus.js)

Master one thing: the home tracker is the one skill you are working on,
tracked by practice time. Read before changing `focus.js`, `focusTicks()`,
`startSkill()`, `focusNotes()`, `paintFocus()` or the sidebar's "more".

- Why: the owner wants the site to serve one skill at a time, whatever it
  is (not a CWES study site), instead of asking for many things. Focus
  mode is on by default; everything else stays one click away behind
  "more", never deleted. Wording stays generic: "session", "practise",
  no subject names.
- `state.focus` (root, next to `game`) is
  `{ on, set, goal, timer, log, sessions, next, page, past }`:
  - `on`: focus mode shown. `focus off` in the panel turns it off; the
    hover-only `focus` button next to `mountain` turns it back on.
  - `set`: a skill was chosen. Until then the panel asks "what one skill
    are you mastering?" (empty, with examples as placeholder) and a daily
    goal (30m to 4h), with `focus off` under it so the tracker can stay as
    it is. The name field is not focused on its own there (a focused
    `data-native-undo` field would keep Ctrl+Shift+Z after a Ctrl+Z of the
    start); it is focused for `new skill`.
  - The skill's name is the home tracker's `title`; there is no separate
    field, so renaming the title renames the skill.
  - `goal`: minutes that make a day count (default 120).
  - `timer`: `{ at }` while a session runs, so it survives a refresh and
    syncs. `normalize()` keeps an `at` up to 24h in the future, so a
    device whose clock runs fast doesn't lose its running session on sync.
    Stopping adds the real minutes to `log`, split at local midnight, and
    adds a session. `discard` takes two clicks. A session over 12h was
    probably left running, so stop doesn't log it: the panel asks "this ran
    3d 4h. how long did you really practise?" with a field that reads the
    same formats as `+ log time`, `log it` (that much, ending when stop was
    pressed, split at midnight), `log all` and `discard` (two clicks). The
    timer stays running in the saved state until one is chosen, and either
    log makes one session. While the question is open the clock stands
    still at the stop press, the button goes back to its outline, and the
    unanswered time counts nowhere (today, week, total, milestones).
  - `log`: `{ "YYYY-MM-DD": minutes }` for the current skill, the source
    for today, week, streak, total and the ticks. Dates are checked by a
    round trip through the date parser, so `2026-02-30` is dropped. A
    day holds at most 1440 minutes.
  - `sessions`: `[{ id, date, min, text }]`, one per stopped timer or
    `+ log time` entry, never capped in number; `min` goes up to 14 days
    (20160), so a `log all` row matches what was logged up to 14 days; a longer run is capped in the row while the log keeps every day. Right after one,
    the panel asks "what did you work on?" (prefilled with the plan; `save`
    or `skip`, kept only for that page view). Neither that field nor the
    long-session one takes the focus on its own, so the first Ctrl+Z after
    a stop still undoes the session. The last 5 show under the stats, `all N sessions` shows
    the rest, and each line stays editable.
  - `next`: the plan for the next session, typed under the button (shown
    as "working on" while the timer runs). Saving a session line equal to
    the plan clears it, ready for the next one.
  - `page`: id of the skill's notes page (a plain `kind:"doc"` page, made
    by `focusNotes()` the first time `notes →` is clicked, titled
    "<skill> notes").
  - `past`: earlier skills, each `{ skill, goal, to, log, sessions }`.
  `Focus.normalize()` fills a fresh, switched-on record when none is saved;
  if `focus.js` didn't load, the saved object is kept exactly as it was.
  A first visit skips `normalize()`, so `app()` adds `Focus.fresh()` right
  after `load()` (not counted as a change).
- The panel sits at the top of the home tracker (`#focusView`): the big
  `▶ start session` / `■ stop · 00:42:13` button (an outline when idle,
  solid red while running), the next-session line, today against the goal
  (a bar that turns red once met), this week (from Monday), the streak
  (days in a row that met the goal; today only counts once met), the total
  with hour milestones (`Focus.MILES`: 10, 50, 100, 500, 1000; passing one
  shows a line once, gone again if an undo takes the total back under it),
  the sessions, then `+ log time`, `notes →` and `⋯`,
  which opens the goal (click to cycle), `show days`, `mountain on/off`,
  `new skill` and `focus off` (open for the session only). A running session adds to today
  only its part since local midnight, and to this week only its part since
  Monday 00:00; the total gets all of it. The panel draws itself again at
  local midnight while it is on screen (a minute later if you are typing
  in it). The tab title shows the running clock.
  Milestones replace the game here: no xp, coins or quests. Once a skill is
  set, home is left out of the game's trackers while focus mode is on
  (`gameSources()`), so the days the practice ticks earn no xp. Before a
  skill is chosen home still counts. So turning focus off with a skill set
  brings home's tick xp back into the game, and turning it on again takes
  it out (derived, nothing is lost).
- In focus mode the home tracker's count row, grid, note cards and footer
  are hidden (`show days` brings the grid back for the session); the
  mountain is the progress unless it is switched off (`mountain off` in
  the `⋯` row, the same `peak:false` setting as the hover button; the plain
  bar shows instead). `focusTicks()` runs on every focus
  save and ticks the home box of each day whose minutes reach the goal; it
  never unticks, and gives home a start date of today if it had none.
- `new skill` while a session runs stops it the same way as the stop
  button (a session row, the long-session question if over 12h), then
  shows the new skill form; `cancel` goes back to the panel, which asks
  what you worked on.
- `new skill` (and the first start) is `startSkill()`, one save so one
  Ctrl+Z takes it back: if home has ticks, a subtitle, day notes or note
  cards they move to a new tracker page at the top of the sidebar (a Command Center
  that kept the home streak follows them there; with nothing to move, its
  streak is unlinked, `streak.page = ""`, so it never ticks the new
  skill's days). A note card counts only if it has a title, is done or
  pinned, or has writing: the blank card `load()` gives a new profile
  doesn't make an empty old tracker page. The old log and sessions
  go to `past`; the next plan and notes page link reset (the old notes
  page stays, under "more"); home gets the new title, a cleared grid and
  today as its start. Nothing is deleted.
- Sidebar: home and the skill's notes page stay; every other page
  (Command Center, game, CWES notes, finance, journal, old trackers), the
  game card and `+ new page` sit behind `more (N) ▾` (open only for this
  session). The open page is always shown.
- `hasData()` counts logged time, sessions, a running timer and past skills.
- The Command Center opens in its simple view (`docs/planner.md`).

## Planned next

- The game page still exists behind "more" with its CWES quests and
  badges. The owner asked to rework the achievements; hour milestones are
  the first step. Ask before changing or removing the game itself.
- A feature freeze runs through 2027-01-08 (see `CLAUDE.md`); the owner
  chose to build focus mode anyway.
