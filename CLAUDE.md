# Hightail (repo name: Getaway)

Solo top-down police-chase game. **Chase mode** is the game: drive to checkpoints (park, drift, smash, grab) while a
pursuit that only grows (patrols, interceptors and spikes, vans and roadblocks, a helicopter) hunts you; police drift
like you; impact damage; turbo; cars, upgrades and missions in a garage between runs. The spec is `docs/CONCEPT.md`
(rewritten around Chase on 8 Dec 2026). The older Heist mode and garage weapons are still in the code behind Settings →
Experiments, kept but not developed. Built for Google Play (Android) and the web portals (CrazyGames, Playgama, Poki)
by KDIT Labs.

**Who does what:** Keval (the owner) decides and playtests on his phone. He does not write game code and cannot
install anything on his machine (no Node, no editors, no Android Studio). Claude builds, tests and ships everything
from the cloud. So every change must end in something Keval can open from a link or install from a GitHub Release.

## Start of every session (do this first)

1. Read `docs/STATUS.md` (where the game stands, what's next).
2. Skim the newest entry in `docs/SESSION_LOG.md` and any decision in `docs/DECISIONS.md` newer than you know.
3. Read the part of `docs/CONCEPT.md` the task touches. The concept is the spec: follow it, or change it with Keval's
   agreement and record the change in `docs/DECISIONS.md`.
4. Check `docs/ROADMAP.md` for the current phase and tick items as they're done.

Use the `session-start` skill for this.

## End of every session (never skip)

Before the final reply of a session that changed anything:

1. Add an entry to the top of `docs/SESSION_LOG.md`: date, what was done, what was decided, what's broken or
   unfinished, where to pick up.
2. Update `docs/STATUS.md` (stage, last build + link, next steps).
3. Add every decision taken to `docs/DECISIONS.md` (newest first, with the why).
4. Tick `docs/ROADMAP.md`.
5. Commit and push (see Git below).

Use the `session-end` skill for this. A session that doesn't update the docs leaves the next one blind.

## Studio rules (agreed 6 Dec 2026)

1. **One game at a time.** No new game or repo until this one ships or is killed.
2. **Day-3 kill gate.** The prototype must pass `docs/ROADMAP.md` → Kill gate on Keval's phone. If it isn't fun after
   a day of tuning, it's killed with no regrets. Use the `kill-gate` skill.
3. **Concept and content first, polish later, sound last** (Keval, 8 Dec 2026). Work through `docs/ROADMAP.md`
   Phase 2 one step at a time.
4. **Game-centric assets.** Code-made models or free CC0 packs (Kenney) first; Synty (repo
   `kevaldhol24/Game-assets`, private, licence forbids redistribution) only when the game needs it. Mixed sources are
   fine if they read well together.
5. **About 3 weeks from passing the gate to the store.** Polish comes through updates.
6. **Ship to Play and the web portals together** from one codebase.
7. **No scope creep.** Anything not in `docs/CONCEPT.md` → Scope → v1 goes to "Later" unless Keval agrees.

## Locked decisions (details and reasons in docs/DECISIONS.md)

- Three.js + TypeScript + Vite; Capacitor for Android. No engine switch mid-project.
- Solo only. One mode in v1: Chase (checkpoints + growing pursuit) + garage between runs.
- Nothing to pick during a run (no pause, no cards); every upgrade lives in the garage between runs. Power-ups you
  drive through and that work at once are fine (8 Dec 2026).
- **Experiments are switches, not deletions.** Keval tries ideas he may revert: build them behind a Settings →
  Experiments switch (`src/core/Settings.ts`, passed into the run as `RunOptions`) so reverting is one tap or one
  default change. **Locked for release (10 Dec 2026):** chase, drift on, rocks and trees on, lakes on, pebbles on, new
  car models, roof gun off, trial worlds off (none on trial since v0.42.0), handbrake off (`LOCKED` in `src/core/Settings.ts`); the Experiments tab only shows with `?exp` in the URL,
  which also lets saved switches through. A new experiment goes there and is tried with `?exp`.
- **Clone the feel, never the look:** match other games' mechanics only, never their name, art, levels or music.
- Your own mines and oil hurt you too.
- Camera default: turns with the car, 45° tilt, far zoom, landscape (Keval's pick at the kill gate).
- Not isometric, not voxel (that's Smashy Road).
- Player weapons are cartoony and non-lethal (oil, spikes, goo, EMP); police vehicles spin out and pop into scrap; no
  people shown or hurt. Keeps an Everyone rating and portal-friendly.
- **No ads during a run, ever.** Rewarded revive / double cash; interstitials only between runs, never before the
  session's first run.
- **No instant deaths:** every shot is marked on the ground first; nothing kills from full health in one hit
  (lakes are the one exception, Keval's call: driving into water drowns you).
- Police never spawn on screen; police off screen light the screen edge red/blue, pickups get edge arrows. Keep the
  top and bottom middle of the screen free of HUD (that's where you look); the one exception is the BUSTING meter, top
  middle (Keval, 10 Dec 2026).
- UI look: Night Shift (charcoal, one yellow, parallelograms, Saira Condensed). Screens are drawn for 844 x 390 and
  scaled with `--fit` (`src/core/fit.ts`); use `.fit` or `calc(var(--fit) * Npx)` for anything new.

## Code rules

- **Sim apart from view.** Game rules live in plain TypeScript (`src/sim/`) stepped at a fixed 60 Hz, with no Three.js
  or DOM, so they run in Node for bot balancing. Views (`src/world/`, `src/ui/`) only read sim state.
- **Sim layout:** `step.ts` only calls the parts in order. One file per part: `car.ts` (your car), `police/` (spawn,
  drive, steer), `crashes.ts`, `checkpoints.ts`, `powerups.ts`, `ramps.ts`, `air.ts`, `heat.ts`, `damage.ts`, `hazards.ts`, `helicopter.ts`, `heist.ts`,
  `weapons.ts`; shared maths in `motion.ts`, shared rules in `common.ts`, hit shapes in `collide.ts`. A new mechanic
  gets its own file and one line in `step.ts`.
- **Seeded randomness only** (`src/util/rng.ts`), so a run can be replayed from its seed.
- **Tunables in one place** (`src/sim/Tuning.ts`): speeds, damage, wanted-level timings, upgrade values, prices. No
  magic numbers scattered in the code.
- **Phones first.** Instanced meshes for repeated things, no real-time shadows (blob shadows), matte (Lambert)
  materials, no post-processing. Budget in `docs/CONCEPT.md` → Tech plan. Measure with `?stats`, don't guess.
- **Phones:** full screen + landscape lock on the first tap (`src/core/fullscreen.ts`), a rotate cover when upright;
  never force full screen on desktop.
- **Controls:** keys by physical position (`KeyboardEvent.code`); never bind Escape (CrazyGames rule); touch = hold
  left or right half of the screen.
- No UI frameworks: vanilla TS + CSS over the canvas. Keep Vite `base: './'`.
- New CC0 packs: add them to `.github/workflows/fetch-assets.yml` and push the `fetch-assets` branch (cloud sessions
  can't reach kenney.nl); copy only the files used into `public/models/`.
- Every runtime asset loads by relative path (portals need it). Every third-party asset or sound gets a line in
  `public/CREDITS.txt` with its licence.
- Keep the code a newcomer session can read: small files, named constants, a comment where a rule isn't obvious.

## Reusing Fart Rafting

Proven pieces (Android CI, portal layer, save, telemetry, touch controls, economy sim) come from the Fart Rafting repo
`kevaldhol24/TootRapids` (private). They are **copied and adapted, not shared**. What to take and from where:
`docs/REUSE.md`.

## Testing and builds

- **No unit tests** (Keval, 8 Dec 2026): he tests every build on his phone and PC and gives feedback; that loop is how
  the game gets polished. Don't add test suites.
- `npm run fingerprint` (`tools/fingerprint.ts`): one hash of 72 seeded runs. Run it before and after a refactor;
  the same hash means the game plays exactly the same.
- `npm run sim -- [runs] [skill]` (`tools/run-sim.ts`): bot runs in Node with the real sim; prints run length, stars,
  takedowns, cash, damage by source and how each run ended (damage or cornered). Use it whenever enemies, weapons or tuning change. `MAX_MIN=8` caps a run.
  `MODE=chase|heist`, `WORLD=moon` etc. (prints air time), `EVADE=1` (bot only runs from police). `LEVEL=n` sets the player level (police skill). Baselines (v0.17.0,
  8 Dec 2026): chase going for checkpoints ~3.0 min at level 1, ~1.9 at level 12; only evading ~5.0 / ~3.1 min. EVADE starts the run wanted (it never goes for a checkpoint).
  `?dev` in the URL exposes `window.__run()` for headless checks (e.g. teleport the car next to a treasure).
- `npm run economy -- [careers] [runs]` (`tools/economy-sim.ts`): whole careers with the real sim and garage (the
  bot from `tools/bot.ts` drives, banks, levels up and buys). Prints when each car is bought and runs between
  purchases. Run it whenever prices, cash, missions or XP change. `SAVE=n`: the bot saves for the next car once it
  costs <= n cheapest upgrades (default 8); it buys each world as soon as it's reached and cars once their level is.
  v0.47.0 (target 7-8 h for every car and world): Cabbie ~3, Zippy ~10, Mule ~24, Brute ~45, Hauler ~73, Bolt ~90,
  Rhino ~121, Comet ~155; all cars and worlds after ~7.7 h of play.
- `npx tsx tools/drift-test.ts` (`DRIFT=0` for the old steering): slide angle, speed kept and recovery time of the
  drift. Run it whenever DRIFT or CAR changes. Keval's targets (v0.8.2): a full loop in 3-4 s, a wide circle, keeps
  enough speed to feel good (60% loss felt bad). v0.8.2: loop 3.5 s, ~20 m circle, drift speed ~19 of 24 m/s.
- `npm run audio` (`tools/make-audio.ts`, needs ffmpeg): remakes every sound and music file in `public/audio/` from
  code (`tools/audio/`). Add names to remake only some (`npm run audio -- crash garage`). Playback levels live in
  `src/audio/music.ts` (MUSIC) and `src/audio/runSounds.ts` (SFX).
- Visual checks: headless Chrome via puppeteer-core with `--use-angle=swiftshader --enable-unsafe-swiftshader`;
  screenshot the game (`tools/screens.cjs`, needs `npx vite preview --port 4180` running). Swiftshader is far too slow
  for timing; frame rate is measured on Keval's phone (`?stats`).
- Keval plays the **live build on GitHub Pages: https://kevaldhol24.github.io/Getaway/**, deployed by
  `.github/workflows/pages.yml` on every push to `main` (about a minute). So `main` must always build and run. Later,
  **Android builds** come from GitHub Actions. Use the `playtest-build` skill to hand him a build. Never tell him to run a command.

## Live-ops (v0.29.0)

- `server/` is the ops Worker (`getaway-ops`, Cloudflare): telemetry in (`/events`), live tuning out (`/config`), the
  admin page (`/admin`, password = ADMIN_KEY secret). Deploy = push to the `deploy/ops` branch. Details: `server/README.md`.
- Live tuning only touches the knobs listed in `src/net/config.ts` (`KNOBS`, with safe ranges) and only between runs.
  A new balance number worth adjusting without a build gets a line there. New events go in `src/net/telemetry.ts`.

## Git

- Repo: https://github.com/kevaldhol24/Getaway, default branch `main`.
- Commit and push at the end of every session (Keval has asked for this so any session can pick up). Small, clear
  commit messages.
- **Never add Claude/AI attribution** (no `Co-Authored-By`, no "Generated with Claude Code") to commits, PRs or files.
- Android builds only from the `release` branch (Actions minutes cost money on private repos).
- Never commit secrets, keystores or `.env` files with keys.

## Docs map

| File | What |
| --- | --- |
| `docs/STATUS.md` | Where the game stands right now, next steps |
| `docs/SESSION_LOG.md` | Every session, newest first |
| `docs/DECISIONS.md` | Every decision with its reason, newest first |
| `docs/CONCEPT.md` | The game design (the spec) |
| `docs/ROADMAP.md` | Phases with tick boxes: prototype, kill gate, v1, launch |
| `docs/REUSE.md` | What to copy from Fart Rafting and how |
| `docs/ANDROID.md` | Android app: build, version, signing secrets |
