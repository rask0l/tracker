# State, storage, backups and sync

How the state is saved (IndexedDB, localStorage mirror, safety copies, other tabs), its saved shape, the block editor, export/import and Cloudflare cloud sync. Read before touching `save()`, `load()`, `normalize()`, `STORE`, sync or anything that changes the saved shape.

- **State is browser-only.** Everything saves to IndexedDB (database
  `hundred`, store `kv`, key `hundred-v1`) as a JSON string; `STORE` wraps it.
  localStorage (same key) only mirrors states under 2M characters, so a
  refresh that lands mid-write still finds the latest copy; on load the copy
  with the newest `savedAt` wins, and data from before IndexedDB moves over on
  the first save. localStorage alone used to be the store, but it gives the
  whole rask0l.github.io origin only about 5M characters: photos filled it,
  saves failed, and refreshing brought back old or default data. The app is
  `app(BOOT)`, started once IndexedDB has been read (it falls back to
  localStorage only if IndexedDB fails or takes over 5s, and then never
  writes to IndexedDB that session); it fires `app-ready` when done. If
  IndexedDB answers after the 5s, the page reloads once to use it (a
  `hundred-late` sessionStorage flag stops a page that is always slow from
  reloading forever). localStorage `hundred-idb` marks a browser where
  IndexedDB has held the data: there, a session that can't open IndexedDB
  is read-only (`storageLocked`, `lockWhy = "idb"`, a toast says to
  reload), because its localStorage copy may be old and saving it would
  replace the real data. `save()`
  queues writes in order and returns a promise (import waits on it before
  reloading). If saved data exists but nothing readable loads, the page
  shows a blank tracker but sets `storageLocked`, never saves over the
  data, keeps an `unreadable-<time>` copy in IndexedDB (only when it differs
  from the last one), and says so in a toast; importing a backup lifts the
  lock. Safety copies are full states kept in IndexedDB as `<kind>-<time>`
  (`before-sync`, `cloud-before-upload`, `before-restore`, `unreadable`,
  see `COPY_KINDS`) by `safetyCopy()`, which keeps only the newest
  `COPY_KEEP` (6) of each kind so they never fill the storage. When any
  exist, the sidebar shows `safety copies (N)`: a list to download one as
  JSON or restore it (two clicks; what is there now becomes a
  `before-restore` copy first).
  Other tabs: each tab holds the whole state, so after every stored save a
  tab announces its `savedAt` (`BroadcastChannel("hundred-tabs")`, or a
  `hundred-ping` localStorage key where that is missing). A tab that hears
  a newer one sets `staleTab`, stops saving and syncing, and reloads (at
  once if on screen, otherwise when you come back to it). `safeMap()` drops a single bad
  page, item or note instead of failing the whole load. The saved shape is
  `{ n, title, days, label, dayNotes, stickies, start, lastExport, items, cover, icon, pages, sidebarHidden, game, focus }`
  (`game` is the removed game's record, kept as saved, see `docs/planner.md`; `focus`
  is focus mode's goal, timer, practice log, sessions, next plan and notes
  page, see `docs/focus.md`).
  The root holds the home tracker's own fields (`normTracker()` validates
  the per-tracker part for home and tracker pages alike); `T` is the tracker
  on screen and all tracker code reads `T.days`, `T.n` and so on, never
  `state.days`. `loadTracker(t)` rebuilds the grid, note cards and fields
  when a different tracker is shown.
  `start` is an optional `YYYY-MM-DD` start date (empty string when unset).
  `peak: false` (absent otherwise) shows that tracker's progress as the plain
  bar instead of the default mountain (`docs/tracker.md`).
  `dayNotes` maps a day index to that day's body (a list of blocks). `stickies`
  is the list of added notes, each `{ id, title, pinned, done, check, blocks }`. A
  block is `{ id, type, text, done }` with type `text`, `todo`, `h` (heading),
  `quote`, `callout` (tip box), `divider` or `image` (which adds `src`, a JPEG
  data URL). iPhone-Notes style: Enter adds a line, Backspace on an empty line
  removes it, and Backspace on an empty styled line first turns it back into
  text. Typing `/` at the start of a line opens a Notion-style slash menu
  (filter by typing, arrows and Enter to pick, Esc to close) that converts the
  line, and typing `[]` at the start of a plain line makes it a checklist
  item. There are no add-line buttons: Enter, `/` and `[]` cover it. Photos
  are shrunk to 720px JPEGs before saving to keep the saved state small; if
  a save ever fails, a red toast says so instead of losing changes silently. Block rows use `bt-<type>` classes;
  never `blk-<type>`, since `.blk-text` is the line's input. The repo holds
  no progress; clearing site data wipes it, so the bottom of the sidebar has
  `export` (downloads the whole state as `100days-<date>.json`) and `import`
  (loads such a file back, validated by the same `normalize()` that `load()`
  uses, then reloads the page). There is deliberately no database: the JSON
  file is the backup. `lastExport` is the date of the last export; under the
  buttons the sidebar shows `last backup N days ago` and turns it red once
  there is data and no export in over 7 days. "Data" (`hasData()`) is any
  tracker tick or day note, written document, transaction, planner activity,
  repeat or reflection, vault note you wrote (not the starter notes), card
  review or module status, or page item; the line refreshes after every save.
- Cloud sync (optional): `sync/` holds a Cloudflare Worker (`worker.js`,
  `wrangler.toml`, setup steps in `sync/README.md`) that stores the state in
  an R2 bucket behind a bearer `SYNC_TOKEN` secret. The site's sidebar `sync`
  button saves the worker address and key in this browser's localStorage
  (`hundred-sync`, never in the state, the export or the repo). Photos are
  uploaded once as `blob:<sha256>` refs (`dehydrate`/`rehydrate`), so the
  synced state stays small; the worker keeps one snapshot per day under
  `history/`. localStorage `hundred-sync-base` is `sync.base`: the cloud's
  `savedAt` this browser's copy last matched (set after an upload, a
  download, or a check that found them equal). On open and whenever the tab
  comes back (`syncCheck`): if only the cloud changed since `base`, the
  cloud copy replaces the local one after a `before-sync` safety copy, then
  reloads; if only this copy changed, it uploads; if both changed, nothing
  is replaced: `sync.conflict` pauses syncing and the status line says so,
  and the sync popover asks which copy stays ("use the cloud copy", or
  "upload this browser's copy", which first keeps the cloud's data as a
  `cloud-before-upload` safety copy and then uploads with `push(true)`).
  Without a `base` (synced before this existed) the newer `savedAt` wins.
  Uploads send `?base=` (a query string, so older workers ignore it and no
  CORS preflight changes); the worker answers 409 if the cloud moved on,
  which also pauses syncing. `adoptRemote()` reloads only once the cloud copy
  is really stored, and `adoptOnce()` never downloads the same cloud copy
  twice in a session (sessionStorage `hundred-adopt`), so a copy too big for
  the storage can't cause a reload loop. Each change uploads
  about 2.5s after editing pauses (`schedulePush`), failures retry every
  30s, and hard limits keep it inside R2's free tier even if a bug loops: at
  most one sync per 10s and 1000 per day per device (`SYNC_GAP`,
  `SYNC_DAILY`, counted in localStorage `hundred-sync-count`), and the
  sidebar shows `synced N ago` instead of the backup reminder. `save()` skips
  writes when nothing changed, so loading the page never counts as an edit.
  `sync/` is excluded from the Jekyll build; local `.dev.vars` is git-ignored.
  `navigator.storage.persist()` is requested so the browser doesn't evict data.
