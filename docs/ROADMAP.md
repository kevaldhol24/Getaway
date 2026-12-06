# Roadmap

Tick items (`[x]`) as they're done. Don't start a phase before the one above it is finished, except where noted.

## Phase 0: Set-up

- [x] Repo with CLAUDE.md, docs and session skills
- [ ] Vite + TypeScript + Three.js scaffold, folder layout (`src/sim`, `src/world`, `src/ui`, `src/core`, `src/util`)
- [ ] `src/util/rng.ts` (seeded RNG) and `src/sim/Tuning.ts` (all tunables)
- [ ] Preview deploy workflow (copied from Fart Rafting) → a link per `preview/**` branch
- [ ] `?stats` overlay (fps, draw calls, triangles)

## Phase 1: Prototype (target: 3 days)

Box cars, no art, no sound. Answers: is steering while your build grows fun for 3 minutes?

- [ ] Endless grassland in seeded chunks with rocks and trees
- [ ] Auto-drive car; steer by holding left/right half of the screen, A/D or arrows
- [ ] Camera: ~60° tilt, north-up, look-ahead; toggles for tilt 90/60/45, rotate-with-car, zoom
- [ ] Patrol cars and interceptors that chase and ram; spawn off screen with edge arrows
- [ ] Wanted levels 1–3 over time; spike strips at 2 stars, roadblocks at 3
- [ ] Health, damage, busted at 0
- [ ] Coin bags, XP bar, level-up pauses with 3 cards
- [ ] Weapons: roof gun, oil slick, mines, EMP; boosts: armour, magnet, turbo
- [ ] Takedowns on obstacles and by weapons; combo multiplier
- [ ] Busted screen: time, takedowns, score, best; instant restart
- [ ] Hit feedback: shake, flash, scrap pop
- [ ] `tools/run-sim.ts`: bot runs in Node (run length, cause of bust, stars reached)
- [ ] Preview link to Keval

## Kill gate (after Keval plays 5+ runs on his phone)

- [ ] After a bust, he wants another run straight away
- [ ] Level-up picks feel like real choices that change how the run plays
- [ ] Steering feels good with one thumb on each side
- [ ] Smooth on his phone with 15+ police on screen
- [ ] Camera setting chosen; portrait vs landscape chosen

All yes → Phase 2. Any no that a day of tuning can't fix → kill the game, record why in `DECISIONS.md`.

## Phase 2: v1 content (~2 weeks)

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
