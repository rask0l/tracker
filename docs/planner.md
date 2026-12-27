# Command Center (planner.js)

A plain list for each day and week. Read before changing `planner.js`,
`linkStreaks()` or the Day card's plan.

The owner found the old Command Center too complicated. In December 2026 the
game (xp, coins, quests, bosses, badges), the "full view", focus areas,
targets, templates, the quick log and the timeline were removed. Don't bring
them back unasked.

- The page shows today's `done / total`, any overdue count, the week as seven
  boxes, then the day or the week. This header is left out when the week is
  empty and nothing is overdue. One toolbar row holds the day or week nav,
  the `day` and `week` tabs and `+ add`.
- Day view: all-day items, then one list. Tasks without a time come first,
  then timed ones in order. `carry N to <day>` moves the unfinished one-off
  items of today or a past day. The side column shows `overdue` and `due`
  (the next 7 days) when there is something in them.
- Week view: seven columns. Drag an item to another day.
- An item dated today that is only past its deadline has no `→ today`.
- The form has a title, date, start and end, all day, deadline, repeat and
  notes. Editing keeps an old item's area, type and priority.
- `renderPage()` calls `Planner.unmount()` first, so a planner never draws or
  takes keys while another page is open.
- Shortcuts: `n` new, `d` day, `w` week, `t` today, `[` and `]` to step.
- Saved shape: `{ v, areas, settings, acts, rules, streak, timer, reflect,
  reviews, rest, templates, game? }`. A repeating activity is one entry in
  `rules`. Changing one occurrence saves an override in `acts` with `ruleId`
  and `ruleDate`, so other ticked days stay as they were when the series is edited.
- Data without controls: `areas`, `settings`, `rest`, `templates`,
  `game` and an item's area, type and priority still pass through
  `normalize()`, so older saves lose nothing. Only `settings.weekStart` is
  still read.
- `reflect` and `reviews`: a reflection or weekly review written earlier
  still shows on its own day or week and stays editable. There is no way to
  start a new one.
- `timer` is started by "study" on a CWES notes module (`studyTimer()` in
  `index.html`). The bar shows only while it runs. `stop & log` saves the real
  time, split at midnight, and ticks an overlapping planned item of the same
  area instead of adding a copy.
- `streak.page` can still link a planner to a tracker (`"home"` or a page
  id). `linkStreaks()` ticks that tracker's box for each day that counts, in
  the same save, and never unticks. There is no
  control to make a new link. An existing one shows as a line under the list
  with an `unlink` button.
- A tracker with a linked planner shows that day's plan in its Day card
  (`dayItems()`, `daySummary()`, `tick()`), and `show()` opens the planner on
  that day.

## The removed game's data

- `state.game` is kept exactly as saved and never read. So is the older
  `game` on a planner page.
- A `kind:"game"` page stays in `state.pages`. The sidebar lists it only if it
  has a cover or page items, or while it is open. Opening it shows a notice.
