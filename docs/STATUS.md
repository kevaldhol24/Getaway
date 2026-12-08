# Status

**Updated:** 8 Dec 2026

| Item | State |
| --- | --- |
| Stage | Kill gate passed (7 Dec). Phase 2: v1 content for Chase mode. Waiting for Keval's playtest of v0.13.2 (dev cash: `?dev`) |
| Live build | https://kevaldhol24.github.io/Getaway/ (add `?stats` for fps) |
| Engine | Three.js + TypeScript + Vite |
| Version | 0.13.2 |
| Kill gate | Passed 7 Dec 2026 ("it is fun", 90 fps on his phone) |

## Chase mode now (the default)

- Quiet start; wanted from the first checkpoint touched or police rammed. Stars climb with time and checkpoints.
- Escalation: 3 stars interceptors + spike strips, 4 armoured vans + roadblocks, 5 a helicopter with marked bombs.
- Checkpoint kinds: park, drift zone, smash crates, timed cash grab.
- Real crash physics; police that avoid rocks and each other; only your takedowns pay.
- Garage: 3 missions (cash rewards, harder every 3 done), 5 cars (Getaway, Zippy $400, Brute $900, Bolt $1800,
  Rhino $3000), upgrades. Settings → Progress: reset purchases / start over.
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
- Drift steering: on (default). Rocks and trees: on (default). Roof gun: off (default, hidden in the garage).

## Next steps

1. Keval plays v0.13.0: escalation, checkpoint kinds, missions, cars. Tune difficulty and prices from his feedback.
2. Then (ROADMAP Phase 2): pickups (repair, turbo), sounds, more variety in the world (zones).

## Known gaps / risks

- Bot runs (they rob back-to-back and never lie low) last ~1.2 min with no gear, ~1.4 min with mid gear. A human who
  paces heists should last longer; check against Keval's runs.
- Progression is fast on purpose (all weapons unlocked in ~5 runs) so the prototype shows the garage quickly.
- No sound, no art pass, no cloud save.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026. Keeps its own look.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
