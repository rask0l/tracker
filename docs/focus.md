# Focus mode (focus.js)

One skill to master, tracked by study time. Read before changing `focus.js`, `focusTicks()`, `startSkill()`, `paintFocus()` or the sidebar's "more".

- Why: the owner wants the site to serve one goal at a time (CWES now,
  maybe programming later) instead of asking for many things. Focus mode
  is on by default and keeps the rest of the site one click away, never
  deleted.
- `state.focus` (root, next to `game`) is
  `{ on, set, goal, timer, log, past }`:
  - `on`: focus mode shown. `focus off` in the panel turns it off; the
    hover-only `focus` button next to `mountain` turns it back on.
  - `set`: a skill was chosen. Until then the panel asks "what one skill
    are you mastering?" with a daily goal (30m to 4h).
  - The skill's name is the home tracker's `title`; there is no separate
    field, so renaming the title renames the skill.
  - `goal`: minutes that make a day count (default 120).
  - `timer`: `{ at }` while a session runs, so it survives a refresh and
    syncs. Stopping adds the real minutes to `log`, split at local
    midnight. `discard` takes two clicks.
  - `log`: `{ "YYYY-MM-DD": minutes }` for the current skill. `+ log time`
    adds minutes to today by hand (`45m`, `1h30`, `1.5h`).
  - `past`: earlier skills, each `{ skill, goal, to, log }`.
  `Focus.normalize()` fills a fresh, switched-on record when none is saved;
  if `focus.js` didn't load, the saved object is kept exactly as it was.
  A first visit skips `normalize()`, so `app()` adds `Focus.fresh()` right
  after `load()` (not counted as a change).
- The panel sits at the top of the home tracker (`#focusView`): one big
  `▶ start studying` / `■ stop · 00:42:13` button, today against the goal
  (a bar that turns red once met), this week (from Monday) and the streak
  (days in a row that met the goal; today only counts once met). The tab
  title shows the running clock. The footer holds `+ log time`, the goal
  (click to cycle), `show days`, `notes →` (the first CWES notes page, if
  any), `new skill` and `focus off`.
- In focus mode the home tracker's count row, grid, note cards and footer
  are hidden (`show days` brings the grid back for the session); the
  mountain stays and is the progress. `focusTicks()` runs on every focus
  save and ticks the home box of each day whose minutes reach the goal; it
  never unticks, and gives home a start date of today if it had none.
- `new skill` (and the first start) is `startSkill()`, one save so one
  Ctrl+Z takes it back: if home has ticks, day notes or note cards they
  move to a new tracker page at the top of the sidebar (a Command Center
  that kept the home streak follows them there); the old log goes to
  `past`; home gets the new title, a cleared grid and today as its start.
  Nothing is deleted.
- Sidebar: home and CWES notes pages stay; every other page, the game card
  and `+ new page` sit behind `more (N) ▾` (open only for this session).
  The open page is always shown.
- `hasData()` counts logged time, a running timer and past skills.

## Planned next (owner's request, 2026-12-21)

- The Command Center is too complicated: cut it down to what helps the
  one skill. Ask the owner what to keep before removing anything.
- Rework the game and its achievements to fit focus mode (study time and
  goal days), or drop them. Ask first.
- A feature freeze runs through 2027-01-08 (see `CLAUDE.md`); the owner
  chose to build focus mode anyway.
