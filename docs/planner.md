# Command Center and game (planner.js)

The planner, quick log, timer, streak links and the site-wide game (XP, quests, badges, ranks, form, prestige, new game, coins). Read before changing `planner.js`, `linkStreaks()`, `gameSources()`, the game page or the sidebar player card.

- Command Center pages (`planner.js`): a day and week planner around four
  focus areas (work, gym, cwes study, side hustle) plus personal. Its header
  is the tracker's own (it reuses the global `.stats`, `.count`, `.bar` and
  `.cell` classes): today's `done / total`, gym/cwes/side against weekly
  targets and the streak inline, a red bar, the week as seven boxes that
  fill red once a day is done, and what's next. Keep it that plain: one
  red accent for progress and done, area colors only as a thin left edge,
  no tiles, legends or explanatory copy. Rows show only time, title,
  priority and due date; area, type and "repeats" live in the tooltip
  (`tip()`), and week columns leave out flex windows. One toolbar row holds
  the day/week nav, the tabs (day, week, areas, settings) and `+ add`.
  - Simple view (`settings.simple`, on unless saved as `false`; the
    owner found the full one too complicated): the page is just a
    planner. It hides the area targets, streak link, xp and quest rows,
    the quick log (unless a timer is running), the areas and settings
    tabs, keys, plan day, rest day, per-area sums, templates, the
    reflection, free slots, and in the week view the boss, quests, copy
    last week, scorecard and weekly review. With nothing at all planned
    this week the dashboard (count, bar, week boxes, next, and with it the
    overdue count) is hidden too. A day where nothing has a time shows no
    timeline and no timeline/list toggle; a day with no items at all shows
    the "nothing planned" card with a plain `+ add one thing`. The day's
    footer is left out when it has no tools in it. The form drops
    area, type and priority (new items are `personal`). `gameStep` still
    scores and records everything (quests locked, level, badge dates), it
    only skips the xp toasts and celebrations; `noteShown()` runs as in the
    full view. `full view` / `simple view` is a quiet link at the right of
    the tabs and switches it, one save. Nothing is removed from the data.
  `planner` is `{ v:1, areas, settings, acts, rules,
  streak, timer, game, reflect, reviews, rest, templates }`.
  - Dates are local `YYYY-MM-DD` strings and times are minutes from
    midnight (`start`/`end`, both null for a task with no time), so nothing
    shifts with timezones. The week starts on the day picked in settings
    (`settings.weekStart`, 0 = Monday to 6 = Sunday, via `wkStart()`); it
    decides the week view, the dashboard boxes, weekly targets and the
    scorecard. Rule `days` and week templates stay indexed Monday first,
    so they keep their weekdays whatever the start.
  - An activity (`acts`) is `{ id, date, done, createdAt, title, area, sub,
    start, end, prio (0..3), notes, due? }`. `sub` is the type within the
    area (work: core, meeting, flex; cwes: theory, lab, revision; side:
    idea, build, research, marketing, monetize; gym: strength, cardio,
    mobility).
  - The edit form has `duplicate` (`duplicate()`): a one-off copy (never
    part of a series, not done; title, area, type, priority, notes and
    deadline kept) placed right after the original when it fits before
    midnight, otherwise at the same time, then opened as "copy made:
    adjust it". One save, so one Ctrl+Z removes it.
  - All-day items (`allDay: true`, no times, optionally `to`: a last date
    up to 60 days on, e.g. a trip) sit as a bar above the day and on top of
    each week column. Like flex windows they are context, not tasks
    (`notTask()`): no checkbox, never counted as done, overdue or for the
    streak. Dragging one in the week view moves both ends.
  - "plan day" (day view) opens a box for planning a whole day at once: one
    line per activity, read by `parseQuick()` in plan mode (never marked
    done unless the line says `done`; a bare length like `cwes 2h` starts
    where the line before it ended), previewed with clashes in red, added in
    one save so one Ctrl+Z removes the whole plan.
  - Work `flex` blocks are windows "if work allows": drawn hatched behind
    other blocks, never counted as work, as done or as a task, and study or
    side hustle blocks can sit inside them. Work inside work (a meeting
    during core work) is not an overlap; any other overlap is flagged.
  - Repeating activities are stored once in `rules` (`days` is 7 booleans
    from Monday, `from`, optional `until`, `skip` dates) and expanded when
    drawn. Ticking, moving or editing one occurrence saves an activity with
    `ruleId` + `ruleDate` (an override), so finished history never changes
    when the series is edited. "This day only" edits make an override;
    deleting one day adds a `skip`; "delete series from here" sets `until`
    and drops unfinished overrides after it; deleting a rule keeps ticked
    days. `normalize()` drops duplicate ids and duplicate overrides.
  - Actual numbers count only ticked work: hours from finished timed blocks,
    gym as days with a finished session. Filling the calendar earns nothing.
    A target of 0 means none.
  - Quick log: one line on every tab (`parseQuick()`, no AI) turns text
    like `gym 1h`, `cwes lab 18:00-19:30 sqli`, `side 45m landing page`,
    `6-7pm` (1 to 6 without am/pm read as pm) or `email boss` into an
    activity, with a live preview of what will be saved. Area keys (work,
    gym, cwes, side, personal, an area's own name) leave the title; hint
    words (study, run, client...) pick the area but stay in it. A length
    alone means "just did it" (done, ending now); a range that has started
    is a log, a future one a plan, no time a task; `done`/`plan` force it.
    Logging something done ticks an unticked planned block of the same
    area that day (`matchPlanned()`: overlapping when a time was typed)
    instead of adding a copy, so the streak still counts.
  - Timer: `▶ timer` starts `planner.timer` (`{ title, area, sub, at }`, so
    it survives a refresh and syncs); `stop & log` saves the real minutes
    through the same matching, `discard` takes two clicks. A session that
    runs past midnight is saved as two blocks: the part before midnight on
    the day it started, the rest on today.
  - Day view: under the timeline/list toggle, one line per area with time
    planned that day, done / planned (`cwes study 2h / 4h 45m`, `hm2()`
    for exact hours and minutes; `1h ✓` in red once all of it is done;
    flex windows, all-day items and untimed tasks left out). A timeline or list toggle (`settings.dayMode`), tasks without
    a time, a 15 minute snapping timeline (drag a
    block to move it, its bottom edge to resize; on touch only the `≡` grip
    and the edge drag; times typed in the form can be any minute), warnings (over `maxHours`, overlaps), free time,
    overdue one-offs (move to today), deadlines in the next 7 days, carry
    unfinished to tomorrow (two clicks), day templates and an optional
    daily reflection. Week view: 7 columns (drag between days), rest days,
    copy last week's one-off activities (skips ones already there), week
    templates, the weekly scorecard and an optional weekly review.
  - `streak` is `{ page, rule, pct }`: `page` is "home" or a tracker page id.
    On every planner save index.html's `linkStreaks()` ticks that tracker's
    box for each day up to today that counts (`Planner.countDays`: something
    was planned and everything, or `pct`%, of it is done; flex excluded),
    in the same save so undo and sync treat it as one change. It never
    unticks a box. Linking gives a tracker without a start date today's
    date. The tracker's status line says "kept by <page>" and its Day card
    shows `Planner.daySummary()` with an "open in planner" link
    (`Planner.show()`), then that day's plan from `Planner.dayItems()`
    (all-day items first, flex windows left out), each with a checkbox:
    `Planner.tick()` ticks it in the planner (a repeating occurrence is
    saved as its own activity first), then `linkStreaks()` and `save()`.
  - One game for the whole site: the game record lives on the root state
    (`state.game`, cleaned by `Planner.normGame()`; the first time it is
    made, `Planner.mergeGames()` folds together the old per-page records:
    highest level, earliest badge dates, rewards by name, every claim).
    Old `planner.game` copies stay in the pages but are no longer used.
    `Planner.score(gameSources(), state.game)` adds up every planner page
    (the first in the sidebar is the main one: daily quests, the weekly
    boss and the cleared-day streak come from it; the others add XP and
    hours), trackers no planner keeps (+20 xp a ticked, dated box; home
    is left out while focus mode is on with a skill set, `docs/focus.md`),
    Finance pages (+15 xp a day with money logged, a "log today's money"
    quest, and the "money & trackers" badges) and CWES notes pages
    (`vaults`, read by `vaultScore()` in planner.js). The notes feed the
    game outcomes only, never time or typing: a solved lab 40 to 130 xp by
    difficulty (`LAB_XP`, dated by the lab's date), flashcards remembered
    2 xp each up to 60 a day (from `act[date].ok`), a lab written up as a
    technique note +40, a practice finding (#finding, 120+ words) +60, and
    a module done or reviewed with your own notes and a solved lab +100.
    Events are keyed by entry id, so toggling a lab never counts twice, and
    seed entries earn nothing. Solved labs also hit the weekly boss (25
    each, up to 75). Quests from it: daily "solve a lab", "review N
    flashcards", "write up a solved lab"; weekly "solve N labs", "review
    flashcards on N days", "write a practice finding" (all area cwes, so the
    CWES priority draws them; `vtDays` holds the per-day counts like
    `finDays`). Their buttons open the notes on a tab through
    `ctx.openVault()` (index.html `openVaultPage()` → `Vault.show()`).
    Badges (cwes group, ACH_VERSION 6): first flag, 10/50/100 labs,
    write-up habit, report writer, total recall, spaced out, proven, exam
    ready. "▶ study" on a roadmap module starts the main planner's timer
    (`studyTimer()` in index.html) and marks the module learning. It scores other planners by
    mounting them headless (`mount({ page, headless:true, game })` returns
    `{ parts, finish }` before drawing anything). Each planner page gets
    `ctx.game` and `ctx.score`.
  - The game has its own page (`kind:"game"`: title, subtitle, icon,
    cover and items only; the game itself is `state.game`). It is made
    once, right after the first Command Center (`makeGamePage()`, then
    `game.pageMade`, so deleting it sticks; "+ new page" offers it again).
    It draws the main planner in game-only mode
    (`Planner.mountGame({ root, page:mainPlanner, ... })`): a hero (rank
    medallion, level, XP bar, next rank, XP/coins/badges/run/bosses),
    ranks, next badge, this week's boss, today's quests, rewards, badges,
    the 12-month heatmap, recent XP, game settings (on/off, loud/subtle,
    sound) and the icon credit. With no Command Center it offers to make
    one. The planner itself has no game tab: its header keeps the level,
    XP bar and quests, and `g` opens the game page (`ctx.openGame`).
    A player card at the bottom of the sidebar
    (`#sbGame`, `renderProfile()`, refreshed 600ms after the last save) shows
    the rank medallion, level, coins and XP bar, flashes "+N xp" when XP
    goes up, and opens the game page.
  - Game (subtle, switchable in settings as `game.off`): XP, levels, three
    daily quests, a weekly boss and the badges below, all worked out by
    `computeGame()` from what was finished, so undo, sync and backups stay
    consistent and nothing new is logged. XP only for finished work
    (CWES/side hustle 60 an hour, first gym session of a day 50, work 20
    an hour, personal 10, `!!!` +15, about 1 in 7 a ×2 "crit" by a hash
    of the id), +50 a cleared day, +30 a quest, +200 a beaten boss. Level
    L starts at 50*(L-1)*L XP. Quests are picked from the day's own plan
    (seeded by date) and stored in `game.quests[date]` on the first change
    of the day; the boss's HP is 100 per weekly target. `game.level` and
    `game.seen` (badge unlock dates) only decide what to toast, and the
    first change after the game appears records them silently. "run" is
    cleared days in a row; rest days never break it.
  - NOW panel (header): the block happening now in big type with a live
    countdown (refreshed every 30s), a progress bar, `✓ done`, `▶ timer`
    and what's next; with nothing on, it counts down to the next block
    (with its checkbox), or falls back to tomorrow's first items.
  - "suggest" in plan day (`suggest()`): spreads what's left of this
    week's targets over the remaining non-rest days and fits the day's
    share into free time (flex windows count as free), minus what's
    already planned that day, so pressing it twice adds nothing; gym goes
    in the evening, CWES rotates theory/lab/revision, the side hustle gets
    a marketing block if the week has nothing money-facing; it respects
    `maxHours`. Its lines go into the plan box for editing.
  - The game page has a 12-month heatmap of XP per day (absolute steps at
    100, 200 and 350 XP).
  - Single-key shortcuts while the planner is on screen and you aren't
    typing (paused while a big card or any site menu or popup is open,
    including the `/` page menu, whose filter letters would otherwise fire
    them): `q` quick log, `n` new,
    `p` plan day, `d w a g s` tabs, `[ ]` back/forward, `t` today, `?` list.
    The `keys` button next to `+ add` (or `?`) opens the same list as
    tappable buttons, one table (`KEYS`) for both, so it works on touch.
    A leading zero in a typed time means 24-hour (`06:00` is morning);
    without it, 1 to 6 reads as pm.
  - Badges: 104 in nine groups (`ACH_GROUPS`: hardcore, streaks, cwes,
    side hustle, gym, quests & bosses, money & trackers, xp, life), each shown as a hexagon medallion
    (`medalSvg()`/`medal()`): an icon from game-icons.net on a dark plate,
    in the theme's colours only (no emoji). The icons (`GI`, path data only,
    rounded to 1 decimal with a tokeniser so numbers never merge, 512x512)
    are by Lorc, Delapouite and contributors under CC BY 3.0, so the game
    tab carries a credit line with links; keep it. They are copied into
    planner.js, never loaded from another site. `PIX` (8x8 pixel icons) is
    only a fallback. Rarity (`RARE`, default common)
    sets the frame: common one frame, rare a second inner frame, epic a
    heavy frame with white corner studs, legendary spikes from every corner,
    a dashed ring and a white icon. Earned medallions glow red (stronger
    with rarity) and get a light sweep on hover; locked ones are dark
    steel with a progress bar. Ranks are medallions too (`rankRarity()`),
    the current one shown big by the level in the game page; unlock cards
    name the rarity ("legendary badge unlocked"). Each earned badge is worth +25 coins. The
    game page names the closest unearned badge ("next badge"). When badges
    are added, bump `ACH_VERSION`: on the next change, badges already earned
    are recorded quietly (`game.achv`) instead of toasting all at once.
    Ranks (`RANKS`) every few levels from recruit (1) to ascended (100),
    each with a pixel insignia shown by the level in the header; a new rank gets
    its own full-screen card, and so does a badge when nothing bigger
    happened in the same change.
  - Quests are generated (`DT` daily and `WT` weekly templates x amounts x
    40 CWES web topics in `TOPICS`): 126 daily, their 126 elite versions
    and 130 weekly, 382 in all. A seeded draw per date or week
    (`pickGen()`, `rng()`) always gives the same picks; it never repeats a
    template in one draw, leans toward the main planner's
    `settings.focus` (main priority: CWES by default; the first daily
    pick and two weekly picks always come from it; side-hustle quests are
    rare unless it's the priority), and gets harder with level (tiers by
    amount; elite third daily quest from level 10, double xp). Ids hold
    everything needed to check them later (`d:cwesmin:90`,
    `e:early:8`, `w:topicw:xss.3`); `resolveQ()` also still reads the old
    fixed ids. Each quest reports progress `[have, need]` from `dayCtx()`
    or `weekCtx()`. Topic quests count CWES blocks with the topic's word
    in the title or notes. Weekly picks are stored in `game.wquests` by the
    week's first day; finishing all three adds a +100 "weekly sweep" (big
    card) and the weekly badges. The planner header shows today's quests
    with progress and "week n/3", the week view and the game page list the
    weekly ones with progress bars.
  - Quest style (`settings.questStyle`, set next to main priority):
    `flexible` (the default) only asks for outcomes (time, days, early
    starts, cleared days, gym, planning, reflecting) and never says how to
    study; `structured` also draws the templates marked `structured: true`
    (labs, theory/revision blocks, long blocks, topics). In flexible mode,
    today's and this week's stored picks that hold a structured quest are
    drawn again as long as none of them is done (`misfit()`, then `qFresh`
    makes `gameStep` store the new ids); finished history never changes.
  - Quests are never ticked by hand: they tick from finished work. Each
    unfinished quest has a button (`questAction()`): CWES, gym and side
    hustle quests `▶ start` the timer with a fitting title (a topic quest
    names the topic so its keyword counts) and open the planner; plan
    quests open tomorrow with plan day (or a new CWES form); reflection
    quests open and focus today's reflection; money quests open the first
    Finance page (`ctx.openFinance`); anything else opens today. From the
    game page this goes through `ctx.openPlanner(then)`; UI flags live in
    `uiState` by page id, so the planner mount picks them up. Header quest
    chips and whole quest rows do the same. With a timer already running
    in that area the button says "timer on" and only opens the planner.
  - Quest saving: the quests on screen are the ones saved. `noteShown()`
    keeps what was last drawn while today's picks weren't saved yet
    (`SHOWN`, with the quest style and focus as `qSig`), and
    `lockQuests(game, G)` saves those, so a change never swaps the
    quests you were looking at. The planner calls it in `gameStep`; on
    every other real change (a tracker tick, finance, a Day card tick)
    index.html's `save()` calls it (`lockToday()`) when `Planner.needsLock()`
    says today's picks are missing. `needsLock()` runs on every save, so it
    must stay cheap: it only says yes for the first change of the day, never
    for unwon kept quests (that used to score the whole game on every
    keystroke). Kept wins are saved where planner items change: the
    planner's `gameStep` and the Day card's plan ticks (`lockToday()` before
    `save()`). The reflection box saves on each keystroke but runs
    `gameStep` only after a 700ms pause. History is never trimmed: past quest XP
    is worked out from `game.quests`/`game.wquests`, so trimming took XP
    away (it used to cut after 60 days and 30 weeks).
  - Kept quests (`keep: true`: clear the day, every !!/!!! task, clear a
    6h+ day) stay won once won, even if more is added later; the win is
    saved in `game.qwon[date]`, so Ctrl+Z still takes it back. Other
    quests follow the live state.
  - Draws never hold two quests measuring the same thing (`family`: CWES
    time vs focused time vs side time, weekly hours, "on n days"), and a
    weekly "on n days" quest is never drawn when the days left can't make
    it (`perDay`, `daysLeft`). A quest that can't be done any more is
    shown as missed with no button: daily early quests after their hour
    (`late`), weekly per-day quests once the days left fall short.
  - Early means morning: nothing starting before 04:00 (`DAWN`) counts as
    early, for quests and for the early bird and 5am club badges. Early
    quests are only drawn when they fit you: daily ones when the day
    already has a CWES block planned before that hour, weekly ones after
    2+ early CWES mornings in the last four weeks.
  - Outcome-only quests added for variety: beat yesterday's CWES time,
    finish every CWES block you planned, note what you learned in a CWES
    block (a finished block with notes), and weekly: beat last week's
    CWES hours, note what you learned on n days.
  - An open planner or game page redraws when the date changes (checked
    every 30s or 60s, not while you're typing), so quests and "today"
    move on at midnight. Day contexts and finished CWES minutes are cached
    per index (`memo`), so scoring years of quests stays fast.
  - Hardcore layer: a "hardcore" badge group (consistency and intensity:
    no zero days = 1h+ of CWES or side hustle a day, deep work = 4h+ in a
    day, flawless weeks = boss beaten and every day cleared, boss and gym
    runs in a row, raids, a comeback after a broken 7+ run, 5am club, 1,000
    xp days, 500h CWES, 1,000h of focus, level 150...) and a fifth rarity,
    mythic: an inverted medallion (solid red plate, dark icon, twelve
    spikes, white ring). Runs never break on a week or day that isn't over.
    Raid bosses: every 4th week (`isRaid()`, by week number) the boss needs
    150% of every target and pays 500 xp. Elite quests: from level 10 the
    third daily quest is an elite one (`QDEF` entries with `elite`, worth
    60). Ranks go on to immortal (150) and godlike (200).
  - Form and prestige (the honest pair; the owner asked for a rank reset
    after losing streaks, and these were chosen instead of a penalty):
    the level counts everything you've done and never drops, so `formOf()`
    adds how you're doing now: the last 28 days of XP against your own best
    28 days (floor 1,500 xp so a new player isn't "peak"), as peak / sharp
    / steady / slipping / cold, with a 28-day strip, days with nothing
    (today not counted) and the trend on the 4 weeks before. It shows on
    the game page under the hero, as a chip in the planner header, and in
    the sidebar card (red when slipping or cold). Prestige is a choice,
    open from level 20 (`PRESTIGE_AT`), two clicks: `game.prestige` gets
    `{ date, xp }` (lifetime xp then; kept in order, never going back) and
    the shown level and rank count from the last one (`G.level`, `G.base`,
    `G.next` include that offset; `G.life` is the lifetime level). Lifetime
    xp, coins, history and every badge stay: level badges use the lifetime
    level. ★ per prestige by the level; badges "second life" and "eternal
    return" (ACH_VERSION 7). There is deliberately no reset as a penalty:
    losing everything after a slip makes people quit, and broken runs and
    falling form already tell the truth.
  - New game (game settings, "start a new game", two clicks; the owner
    wanted a clean start after days of trying things out): `newGame(g,
    keys)` sets `game.since` to today and `game.skip` to the keys of the
    events already on today's record, and clears quests, wins, badge
    unlock dates, claims, prestige and the seen level. Everything reads
    those: `planParts()` skips activities and cleared days before `since`
    or in `skip`, quest days and weeks before it, reflections and reviews
    before it, and boss weeks only count days from it (`weekStats(mon,
    from)`, also in `weekCtx()`); `score()` drops money days, tracker ticks
    and CWES-notes events (`vaultScore(..., since, skip)`) the same way;
    `finish()` filters any remaining event in `skip`. So XP, levels, ranks,
    badges, coins, runs and form all start from the moment the button was
    pressed, while the planner, notes, money and trackers are never
    touched. Ctrl+Z undoes it like any change.
  - Coins and real rewards: 1 coin per 10 XP plus 25 per badge, minus what
    was spent. The
    reward shop (`game.rewards`, `{ id, name, cost }`, editable, three
    examples on a new page) is for real treats; claiming one adds to
    `game.claims` (`{ id, name, cost, date }`), only when you can afford it,
    and Ctrl+Z gives the coins back.
  - Loud mode (`game.loud`, the default) vs subtle: loud plays tiny
    chiptunes made with the Web Audio API (no sound files; `game.mute`
    silences them, the `♪` button in the header), drops red and white
    squares, and shows a full-screen card for level ups, a beaten boss and
    a claimed reward; subtle uses toasts only. Confetti and the card's
    motion are skipped when the device asks for reduced motion.
  - index.html calls `Planner.normalize()` when loading, `Planner.fresh()` for
    a new page and `Planner.mount({ root, page, save, trackers, streakOf })`
    from `renderPage()`; like finance, everything saves through the app's
    `save()`.
