# Status

**Updated:** 12 Dec 2026 (first-run tutorial, credits, v0.50.0)

| Item | State |
| --- | --- |
| Stage | Kill gate passed (7 Dec). Phase 2: v1 content for Chase mode, step by step (ROADMAP). Refactor done |
| Live build | https://kevaldhol24.github.io/Getaway/ (add `?stats` for fps) |
| Engine | Three.js + TypeScript + Vite |
| Name | **Hightail** (store title "Hightail: Police Chase"); app icon I (night drift hero car) in `tools/android/res/` and `public/icons/` |
| Version | 0.50.2 (tutorial's third step is both sides; smooth tutorial slow motion; first-run controls tutorial with thumb hints and slow motion, Settings → Credits; recorded sounds and music Keval picked on sound boards 2 and 3, garage music Lunar Strings, police radio chatter; Tune-up only for owned cars; name Hightail and app icon; economy pass: cars unlock by level, level bonus and level-up cash, 7-8 h to unlock everything; privacy policy in Settings → Privacy and at https://kevaldhol24.github.io/Getaway/privacy.html, Delete my stats; music and sound effects, all made in code; Night Shift look, scales to any device; experiments locked; drift smoke and turbo flame; shield dome; nine cars, upgrades per car; Moon world at level 14; calm camera on spins; nine worlds (Frozen Lake, Volcano, Beach, Junkyard added); worlds bought after their level; air bonus; missions claimed in the garage; handbrake experiment) |
| Ops / admin | Worker `getaway-ops` in `server/`, admin at https://getaway-ops.keval-dhol08.workers.dev/admin once deployed (needs repo secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, ADMIN_KEY, then a push to `deploy/ops`) |
| Android | Capacitor app `com.kditlabs.hightail` (Hightail), signed APK + AAB from the `release` branch (`docs/ANDROID.md`); needs the 4 signing secrets; Hightail icon |
| Kill gate | Passed 7 Dec 2026 ("it is fun", 90 fps on his phone) |

## Chase mode now (the default)

- Quiet start; wanted from the first checkpoint touched or police rammed. Stars climb with time and checkpoints.
- Escalation: 3 stars interceptors + spike strips, 4 armoured vans + roadblocks, 5 a helicopter with marked bombs.
- Checkpoint kinds: park, drift zone, smash crates, timed cash grab.
- Real crash physics; police that avoid rocks and each other; only your takedowns pay.
- Garage: 3 missions (cash rewards, harder every 3 done), 9 cars unlocked by level then bought (Cabbie L2 $650 ...
  Comet L30 $15,200), 9 worlds the same way, upgrades per car. Level bonus +5% run cash per level, level-up cash.
  All cars + worlds in ~7.5-8 h (bot). Settings → Progress: reset purchases / start over.
- Camera default: turns with the car, 45°, far zoom.

## What the prototype has (revision 3)

- Garage screen (start and between runs): level + XP, cash, 4 weapons (locked by level, buy, upgrade to 5, equip
  in 2 slots), 4 car upgrades (health, armour, engine, tyres). Saved in the browser (`getaway.profile`).
- Run: endless grassland with rocks and trees; auto-drive, hold left/right half to steer.
- 0 stars at the start; patrol cars cruise and ignore you. Gold treasure crates with police guards that never leave
  them; drive into one to grab it (cash, XP, heat, the guards chase). A gold arrow points at each.
- Car-to-car hits push you by physics; close chasers ram straight at you.
- Busted at 0 health, or boxed in: a BUSTING meter fills when 2+ chasers (or a chaser and an obstacle) are close.
- Heat → stars 0-5: more chasers, more health, faster, smarter; spike strips from 2 stars, roadblocks from 3.
  Ramming police and wrecking them add heat. No chaser near for 4 s → heat cools; at 0 stars they give up.
- Your own oil spins you out and your own mines hurt you.
- Busted: results (time, robberies, wrecks, most wanted, cash banked, score), level-ups and unlocks, back to garage.

## Experiments (Settings → Experiments, from the next run)

- Game mode: Chase (default) or Heist.
- Drift steering: on (default). Rocks and trees: on (default). Lakes: on (default, trial; drive in and you drown). Pebble bumps: on (default). Roof gun: off (default, hidden in the garage).

## Next steps

Keval's plan (8 Dec 2026), one at a time (ROADMAP Phase 2). Done: checkpoint areas clear (v0.13.4), crate-pile
smash (v0.14.0), power-ups (v0.15.0), XP levels (v0.16.0), longer runs (v0.17.0),
economy (v0.18.0), UI step 1: game look and HUD (v0.19.0, landscape locked). UI step 2: neon garage with a 3D turntable (v0.20.0).
UI step 3: results and pause, auto full screen + landscape on phones (v0.21.0). Graphics: Kenney cars, debris, cones (v0.22-0.23), Nature Kit world (v0.24.0). Clear HUD, siren glows, two turbos, busted cinematic (v0.25.0). Worlds (v0.28.0). Loading screen, effects, telemetry + admin page with live tuning (v0.29.0). Three-step garage (v0.30.0). Pebble bumps (v0.31.0). Night Shift look for every screen (v0.32.0).
Sound first pass (v0.44.0). First-run tutorial and credits (v0.50.0). Next: Keval tries the tutorial on his phone; Keval listens and gives feedback on music and sounds; deploy the ops Worker when he adds the secrets. Launch phase (icons, screenshots, trailer, Android, portals) waits for his go; cloud save = Play Games after the Play release.

## Known gaps / risks

- Run length (v0.17.0): bot ~3 min at level 1, ~1.9 at level 12 going for checkpoints; check against Keval's runs.
- Heist mode: your own oil never spins you out (the check `car.spin <= -0.5` can't be true; spin never goes below 0).
  Left alone because Heist isn't being developed.
- Economy (v0.47.0) set by the career sim for 7-8 h to own every car and world; check the pace against Keval's play and telemetry.
- Sound: first pass (v0.44.0), not yet heard by Keval. No art pass, no cloud save.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026. Keeps its own look.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
