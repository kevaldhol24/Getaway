# Status

**Updated:** 8 Dec 2026 (refactor)

| Item | State |
| --- | --- |
| Stage | Kill gate passed (7 Dec). Phase 2: v1 content for Chase mode, step by step (ROADMAP). Refactor done |
| Live build | https://kevaldhol24.github.io/Getaway/ (add `?stats` for fps) |
| Engine | Three.js + TypeScript + Vite |
| Version | 0.13.4 (checkpoint areas clear of rocks and trees) |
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

Keval's plan (8 Dec 2026), one at a time (ROADMAP Phase 2). Done: checkpoint areas clear (v0.13.4). Next: simpler smash
checkpoints, in-run power-ups (repair, boost, shield, -1 star), XP levels that set police skill, longer runs; then the
garage turntable, graphics, worlds, slow-mo bust; sound last.

## Known gaps / risks

- Runs are short: bots last ~1.2 min going for checkpoints, ~2.2 min only evading, and Keval's runs are about the
  same (8 Dec). Target 3-6 min.
- Heist mode: your own oil never spins you out (the check `car.spin <= -0.5` can't be true; spin never goes below 0).
  Left alone because Heist isn't being developed.
- Prices vs earnings unbalanced (a bot earns ~$30 a run + missions; Rhino costs $3,000). Later (Keval: "just numbers").
- No sound, no art pass, no cloud save.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026. Keeps its own look.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
