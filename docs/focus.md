# Focus mode (focus.js)

Master one thing. The home tracker is the one skill you are working on,
tracked by practice time. Read this before changing `focus.js`,
`focusTicks()`, `startSkill()`, `focusNotes()`, `paintFocus()` or the
sidebar's "more".

- Why: the owner wants the site to serve one skill at a time, whatever it
  is. It is not a CWES study site. Focus mode is on by default, and
  everything else stays one click away behind "more", never deleted. The
  wording stays generic: "session" and "practise", no subject names.
- `state.focus` sits at the root, next to `game`. Its shape is
  `{ on, set, goal, timer, log, sessions, next, page, past }`:
  - `on`: focus mode is shown. `focus off` in the panel turns it off. The
    hover-only `focus` button next to `mountain` turns it back on.
  - `set`: a skill was chosen. Until then the panel asks "what one skill
    are you mastering?" with an empty field and examples as the
    placeholder, then a daily goal from 30m to 4h. `focus off` sits under
    it so the tracker can stay as it is. The name field does not take the
    focus on its own there, because a focused `data-native-undo` field
    would keep Ctrl+Shift+Z after a Ctrl+Z of the start. It does take the
    focus for `new skill`.
  - The skill's name is the home tracker's `title`. There is no separate
    field, so renaming the title renames the skill.
  - `goal`: the minutes that make a day count. The default is 120.
  - `timer`: `{ at }` while a session runs, so it survives a refresh and
    syncs. `normalize()` keeps an `at` up to 24h in the future, so a
    device with a fast clock doesn't lose its running session on sync.
    Stopping adds the real minutes to `log`, split at local midnight, and
    adds a session. `discard` takes two clicks.
  - A session over 12h was probably left running, so stop does not log it.
    The panel asks "this ran 3d 4h. how long did you really practise?" and
    shows a field that reads the same formats as `+ log time`. The choices
    are `log it`, `log all` and `discard`. `log it` logs that much time,
    ending when stop was pressed, split at midnight. `discard` takes two
    clicks. The timer stays running in the saved state until one is chosen,
    and either log makes one session. While the question is open, the
    clock stands still at the stop press, the button goes back to its
    outline, and the unanswered time counts nowhere: not today, the week,
    the total or the milestones.
  - `log`: `{ "YYYY-MM-DD": minutes }` for the current skill. It is the
    source for today, the week, the streak, the total and the ticks. Dates
    are checked by a round trip through the date parser, so `2026-02-30`
    is dropped. A day holds at most 1440 minutes.
  - `sessions`: `[{ id, date, min, text }]`, one per stopped timer or
    `+ log time` entry. The number of sessions has no cap. `min` goes up
    to 14 days (20160), so a `log all` row matches the log for runs up to
    14 days. A longer run is capped in the row, while the log keeps every
    day. Right after a session, the panel asks "what did you work on?",
    prefilled with the plan. You can `save` or `skip`, and the question is
    kept only for that page view. Neither that field nor the long-session
    field takes the focus on its own, so the first Ctrl+Z after a stop
    still undoes the session. The last 5 sessions show under the stats,
    `all N sessions` shows the rest, and each line stays editable.
  - `next`: the plan for the next session, typed under the button. It
    shows as "working on" while the timer runs. Saving a session line
    equal to the plan clears it, ready for the next one.
  - `page`: the id of the skill's notes page. It is a plain `kind:"doc"`
    page, made by `focusNotes()` the first time `notes →` is clicked and
    titled "<skill> notes".
  - `past`: earlier skills, each `{ skill, goal, to, log, sessions }`.

  `Focus.normalize()` fills a fresh, switched-on record when none is
  saved. If `focus.js` didn't load, the saved object is kept exactly as it
  was. A first visit skips `normalize()`, so `app()` adds `Focus.fresh()`
  right after `load()`, and that does not count as a change.
- The panel sits at the top of the home tracker, in `#focusView`. It has,
  in order:
  - the big `▶ start session` / `■ stop · 00:42:13` button, an outline when
    idle and solid red while running;
  - the next-session line;
  - today against the goal, in a bar that turns red once the goal is met;
  - this week, counted from Monday;
  - the streak, meaning days in a row that met the goal. Today counts only
    once it is met;
  - the total with hour milestones, from `Focus.MILES`: 10, 50, 100, 500
    and 1000. Passing one shows a line once, and an undo that takes the
    total back under it removes the line;
  - the sessions;
  - `+ log time`, `notes →` and `⋯`. The `⋯` opens the goal (click to
    cycle), `show days`, `mountain on/off`, `new skill` and `focus off`,
    and stays open for the session only.

  A running session adds to today only its part since local midnight, and
  to this week only its part since Monday 00:00. The total gets all of it.
  The panel draws itself again at local midnight while it is on screen,
  and a minute later if you are typing in it. The tab title shows the
  running clock.

  Milestones replace the game here, so focus time earns no xp, coins or
  quests. Once a skill is set, `gameSources()` leaves home out of the
  game's trackers while focus mode is on, so the days the practice ticks
  earn no xp. Before a skill is chosen, home still counts. Turning focus
  off with a skill set brings home's tick xp back into the game, and
  turning it on again takes it out. The xp is derived, so nothing is lost.
- In focus mode the home tracker's count row, grid, note cards and footer
  are hidden. `show days` brings the grid back for the session. The
  mountain is the progress unless you switch it off with `mountain off` in
  the `⋯` row. That is the same `peak:false` setting as the hover button,
  and the plain bar shows instead. `focusTicks()` runs on every focus save
  and ticks the home box of each day whose minutes reach the goal. It
  never unticks, and it gives home a start date of today if it had none.
- `new skill` while a session runs stops it the same way as the stop
  button. That makes a session row, or asks the long-session question if
  the run is over 12h. Then it shows the new skill form. `cancel` goes back
  to the panel, which asks what you worked on.
- `new skill` and the first start both call `startSkill()`. It makes one
  save, so one Ctrl+Z takes it back. If home has ticks, a subtitle, day
  notes or note cards, they move to a new tracker page at the top of the
  sidebar. A Command Center that kept the home streak follows them there.
  With nothing to move, its streak is unlinked with `streak.page = ""`, so
  it never ticks the new skill's days. A note card counts only if it has a
  title, is done or pinned, or has writing. The blank card `load()` gives
  a new profile does not create an empty old tracker page. The old log and
  sessions go to `past`. The next plan and the notes page link reset, and
  the old notes page stays under "more". Home gets the new title, a
  cleared grid and today as its start. Nothing is deleted.
- Sidebar: home and the skill's notes page stay. Every other page sits
  behind `more (N) ▾`, and so do the game card and `+ new page`. That
  covers the Command Center, the game, CWES notes, finance, the journal
  and old trackers. The group is open only for this session. The open page
  is always shown.
- `hasData()` counts logged time, sessions, a running timer and past
  skills.
- The Command Center opens in its simple view. See `docs/planner.md`.

## Planned next

- The game page still exists behind "more" with its CWES quests and
  badges. The owner asked to rework the achievements, and hour milestones
  are the first step. Ask before changing or removing the game itself.
- A feature freeze runs through 2027-01-08, set in `CLAUDE.md`. The owner
  chose to build focus mode anyway.
