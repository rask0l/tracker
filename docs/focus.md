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
    goal (30m to 4h).
  - The skill's name is the home tracker's `title`; there is no separate
    field, so renaming the title renames the skill.
  - `goal`: minutes that make a day count (default 120).
  - `timer`: `{ at }` while a session runs, so it survives a refresh and
    syncs. Stopping adds the real minutes to `log`, split at local
    midnight, and adds a session. `discard` takes two clicks.
  - `log`: `{ "YYYY-MM-DD": minutes }` for the current skill, the source
    for today, week, streak, total and the ticks.
  - `sessions`: `[{ id, date, min, text }]`, one per stopped timer or
    `+ log time` entry. Right after one, the panel asks "what did you work
    on?" (prefilled with the plan; `save` or `skip`, kept only for that
    page view). The last 5 show under the stats, `all N sessions` shows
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
  `▶ start session` / `■ stop · 00:42:13` button, the next-session line,
  today against the goal (a bar that turns red once met), this week (from
  Monday), the streak (days in a row that met the goal; today only counts
  once met), the total with hour milestones (`Focus.MILES`: 10, 50, 100,
  500, 1000; passing one shows a line once), the sessions, then
  `+ log time`, `notes →`, the goal (click to cycle), `show days`,
  `new skill` and `focus off`. The tab title shows the running clock.
  Milestones replace the game here: no xp, coins or quests.
- In focus mode the home tracker's count row, grid, note cards and footer
  are hidden (`show days` brings the grid back for the session); the
  mountain stays and is the progress. `focusTicks()` runs on every focus
  save and ticks the home box of each day whose minutes reach the goal; it
  never unticks, and gives home a start date of today if it had none.
- `new skill` (and the first start) is `startSkill()`, one save so one
  Ctrl+Z takes it back: if home has ticks, day notes or note cards they
  move to a new tracker page at the top of the sidebar (a Command Center
  that kept the home streak follows them there); the old log and sessions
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
