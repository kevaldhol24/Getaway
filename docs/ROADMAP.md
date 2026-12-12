# Roadmap

Tick items (`[x]`) as they're done. Don't start a phase before the one above it is finished, except where noted.

## Phase 0: Set-up

- [x] Repo with CLAUDE.md, docs and session skills
- [x] Vite + TypeScript + Three.js scaffold, folder layout (`src/sim`, `src/world`, `src/ui`, `src/core`, `src/util`)
- [x] `src/util/rng.ts` (seeded RNG) and `src/sim/Tuning.ts` (all tunables)
- [x] Deploy workflow → GitHub Pages on every push to `main`
- [x] `?stats` overlay (fps, draw calls, triangles)

## Phase 1: Prototype (target: 3 days)

Box cars, no art, no sound. Answers: is steering while your build grows fun for 3 minutes?

- [x] Endless grassland in seeded chunks with rocks and trees
- [x] Auto-drive car; steer by holding left/right half of the screen, A/D or arrows
- [x] Camera: ~60° tilt, north-up, look-ahead; toggles for tilt 90/60/45, rotate-with-car, zoom
- [x] Patrol cars and interceptors that chase and ram; spawn off screen with edge arrows
- [x] Wanted levels 1–3 over time; spike strips at 2 stars, roadblocks at 3
- [x] Health, damage, busted at 0
- [x] Coin bags, XP bar, level-up pauses with 3 cards
- [x] Weapons: roof gun, oil slick, mines, EMP; boosts: armour, magnet, turbo
- [x] Takedowns on obstacles and by weapons; combo multiplier
- [x] Busted screen: time, takedowns, score, best; instant restart
- [x] Hit feedback: shake, flash, scrap pop
- [x] `tools/run-sim.ts`: bot runs in Node (run length, damage by source, stars reached)
- [x] Live link to Keval
- [x] Tuning from Keval's first playtest → concept revision 2
- [x] Revision 2: heat 0-5 stars, guarded cash vans, crates with run-only boosts, tougher police per star, own oil and mines hurt you
- [x] Revision 2: garage with level unlocks, buy/upgrade weapons, 2 slots, car upgrades, saved in the browser
- [x] Second playtest → revision 3: no in-run picks, boxed-in bust meter, physical rams, loyal guards, gold crates
- [x] Experiments: gun off, drift steering, obstacles switch (Settings → Experiments)
- [x] Chase mode: checkpoints, endless pursuit, drifting police, impact damage, turbo, car-only garage
- [x] Playtest Chase mode, then add our own elements on top

## Kill gate (after Keval plays 5+ runs on his phone)

**Passed 7 Dec 2026** (Chase mode): Keval: "Yeah it is fun", 90 fps on his phone.

- [x] After a bust, he wants another run straight away
- [x] Level-up picks feel like real choices (dropped: upgrades live in the garage only, see DECISIONS)
- [x] Steering feels good (drift steering)
- [x] Smooth on his phone (90 fps)
- [x] Camera setting chosen: turns with the car, 45° tilt, far zoom (now the default); landscape

All yes → Phase 2. Any no that a day of tuning can't fix → kill the game, record why in `DECISIONS.md`.

## Phase 2: v1 content (Chase mode)

Done 7 Dec 2026: [x] escalation by stars (vans, helicopter, spikes, roadblocks) [x] checkpoint kinds [x] missions
[x] buyable cars.

Keval's plan (8 Dec 2026), one step at a time, in this order unless he says otherwise. Concept and content first;
sound last. Details in `CONCEPT.md` → Planned.

- [x] Refactor: split the sim into small files, tidy main.ts; same gameplay (sim fingerprint unchanged) (v0.13.3)
- [x] Concept doc rewritten around Chase mode
- [x] Checkpoint areas clear of rocks and trees (v0.13.4)
- [x] Smash checkpoints: one big crate pile; a hard hit collapses it, 2-3 weak hits do too (v0.14.0)
- [x] In-run power-ups: repair, boost, shield, wanted-level reducer (-1 star) (v0.15.0)
- [x] (v0.16.0) XP and levels: every run fills a level bar; player level sets how smart the police are (learners get clumsy
      police, high levels a real fight); stars still bring more police at any level
- [x] (v0.17.0) Longer runs (target 3-6 min; bots and Keval last ~1-2): tune with the power-ups and the level-based police.
      Bot now ~3 min at level 1, ~1.9 at level 12; check against Keval's runs
- [x] (v0.18.0) Economy: prices against earnings (`npm run economy`)
- [x] (v0.47.0) Economy pass for a real progression: cars unlock by level, level bonus and level-up cash, prices for
      7-8 hours to unlock every car and world
- [ ] UI overhaul, mobile-first, landscape (Keval, 8 Dec 2026), three steps:
  - [x] (v0.19.0) Step 1: game look and the in-run HUD; (v0.19.1) restyled to Neon Street, Keval's pick of 3 mockups
  - [x] (v0.20.0) Step 2: garage with the car on a rotating turntable, swipe between cars, stat bars, upgrade cards, missions
  - [x] (v0.21.0) Step 3: results (count-up, XP bar, level-up badge) and pause/settings screens; the garage is the home screen
- [x] (v0.20.0) Garage screen: the car on a rotating turntable, pick and upgrade cars there (= UI step 2)
- [x] (v0.32.0) Night Shift look on every screen (replaces Neon Street), fits every screen size
- [x] (v0.30.0) Garage in three steps (Car, Tune-up, World carousels), new garage backdrop (Keval's option C)
- [ ] Graphics pass: lighting, shadows, car models (within the phone budget, measured with `?stats`)
  - [x] (v0.22.0) Kenney Car Kit cars, police, vans and crates (repainted), switch in Experiments
  - [x] (v0.23.0) Crash debris from the kit when police pop (6 parts, tumble, bounce, lie 4 s); cones on roadblocks
  - [x] (v0.24.0) Kenney Nature Kit trees and boulders, ground plants and dirt patches, warmer light
  - [x] Effects (dust, skid marks, turbo exhaust; Graphics High/Low), v0.29.0. Phone frame rate still to measure
  - [x] (v0.33.0) Drift smoke and turbo flame back as soft camera-facing sprites (one draw call each); Keval: ~60 fps on high
  - [x] (v0.45.0) Missions claimed in the garage (Claim button), not on the results screen
  - [x] (v0.43.0) Buy worlds after reaching their level; ramp crashes; air bonus; arrow shows checkpoint kind; screen awake; speedo tidy
  - [x] (v0.42.0) Nine worlds final, a new one every ~2 levels up to Volcano at 16
  - [x] (v0.41.0) Handbrake experiment (hold both sides), behind `?exp`
  - [x] (v0.40.0) Trial worlds Sunny Beach and Junkyard (jump ramps), behind `?exp`
  - [x] (v0.39.1) Frozen Lake really slides; arrow visible on ice and snow
  - [x] (v0.39.0) Trial worlds: Frozen Lake (ice) and Volcano (lava), behind `?exp`
  - [x] (v0.38.0) Camera holds during spins and flights; the Moon becomes world 5 (level 14)
  - [x] (v0.37.0) Experiment: Moon world (low gravity, craters, police lander), behind `?exp`
  - [x] (v0.36.0) Upgrades per car, priced by the car's tune factor
  - [x] (v0.35.0) Four new cars: Cabbie, Mule, Hauler, Comet (nine in all)
  - [x] (v0.34.0) Shield as an energy dome (clear middle, cyan rim, lattice, ground ring, flare on a blocked hit)
  - [x] (v0.33.0) Experiments locked at Keval's picks; tab hidden (`?exp` brings it back)
- [x] (v0.31.0) Pebble bumps: small stones jolt the car without damage, so solid vs drive-through is clear
- [x] (v0.28.0) Worlds: Green Hills, Autumn Woods, Red Desert, Snow Peaks, unlocked by level (own ground, obstacles, feel)
- [x] (v0.26.0) Experiment: hills with jumps and lakes. Hills dropped (v0.27.0)
- [x] (v0.27.0) Lakes that drown you (and police); nothing spawns in water. Waiting for Keval's verdict
- [x] (v0.25.0) Slow motion when busted (grey, zoom in, WRECKED/BUSTED, then the score card)
- [x] (v0.25.0) HUD clear in the middle, two turbo buttons, siren edge glow for police
- [ ] Menus polish: title, settings (sound, shake, quality), pause, results (loading screen and quality setting done v0.29.0)
- [ ] Save (and cloud backup) from Fart Rafting's kit
- [x] Telemetry: run length, bust cause, stars, checkpoint kinds (v0.29.0), plus an admin page with live tuning (`server/`). Deploy needs the Cloudflare secrets
- [x] (v0.50.0) First-run controls tutorial (slow motion, thumb hints for right, left, turbo) and Settings → Credits
- [ ] Audio pass (last): engine, sirens, crashes, chase music, garage music; `public/CREDITS.txt` (first pass v0.44.0, all made in code; waiting on Keval's ears)

## Phase 3: Launch (~1 week)

- [ ] Ads: rewarded revive, double cash, between-run interstitials (portal layer)
- [ ] Android: Capacitor, release workflow, signing, icons; internal test on Keval's phone (Capacitor + signed APK/AAB workflow done 11 Dec, `docs/ANDROID.md`; Hightail icon done 11 Dec; phone test to do)
- [ ] CrazyGames and Playgama builds, their QA tools
- [ ] Store listing: ~~name check~~ (Hightail, 11 Dec), ~~icon~~ (11 Dec), screenshots, video, description
- [x] Privacy policy page (v0.46.0: Settings → Privacy + public privacy.html; contact email still to fill in, until then it points to the store page)
- [ ] Release

## Later (only if v1 does well)

Daily challenge, more worlds and cars, achievements, Play Games leaderboards; Heist mode and weapons if Keval wants them back.
