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
- [ ] Playtest Chase mode, then add our own elements on top

## Kill gate (after Keval plays 5+ runs on his phone)

**Passed 7 Dec 2026** (Chase mode): Keval: "Yeah it is fun", 90 fps on his phone.

- [x] After a bust, he wants another run straight away
- [x] Level-up picks feel like real choices (dropped: upgrades live in the garage only, see DECISIONS)
- [x] Steering feels good (drift steering)
- [x] Smooth on his phone (90 fps)
- [x] Camera setting chosen: turns with the car, 45° tilt, far zoom (now the default); landscape

All yes → Phase 2. Any no that a day of tuning can't fix → kill the game, record why in `DECISIONS.md`.

## Phase 2: v1 content (~2 weeks)

Chase mode (7 Dec 2026): [x] escalation by stars (vans, helicopter, spikes, roadblocks) [x] checkpoint kinds
[x] missions [x] buyable cars. Still: pickups, sounds, zones.


- [ ] Stars 4–5: SWAT vans, helicopters, tanks with telegraphed shots
- [ ] All 8 weapons, all 7 boosts, card weighting, reroll
- [ ] Zones: desert, jungle, snow (blend, cycle)
- [ ] Pickups: health, crate, nitro
- [ ] Garage: 6 permanent upgrades, 6 cars, prices from an economy sim
- [ ] Art pass: chunky low-poly vehicles (code-made / Kenney CC0), enemy colours, warning colour
- [ ] Audio pass: engine, sirens, crashes, chase music, garage music; `public/CREDITS.txt`
- [ ] Menus: title, garage, settings (sound, shake, quality), pause, results
- [ ] Save (and cloud backup) from Fart Rafting's kit
- [ ] Telemetry: run length, bust cause, stars, upgrade picks

## Phase 3: Launch (~1 week)

- [ ] Ads: rewarded revive, double cash, between-run interstitials (portal layer)
- [ ] Android: Capacitor, release workflow, signing, icons; internal test on Keval's phone
- [ ] CrazyGames and Playgama builds, their QA tools
- [ ] Store listing: name check, icon, screenshots, video, description
- [ ] Privacy policy page
- [ ] Deeper Play Store check for a police + survivor game (open question)
- [ ] Release

## Later (only if v1 does well)

Weapon evolutions, daily challenge, boss escape mode, more zones/cars/weapons, achievements, Play Games leaderboards.
