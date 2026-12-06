# Status

**Updated:** 6 Dec 2026

| Item | State |
| --- | --- |
| Stage | Prototype, revision 2 (heists + heat + garage); waiting for Keval's second playtest |
| Live build | https://kevaldhol24.github.io/Getaway/ (add `?stats` for fps) |
| Engine | Three.js + TypeScript + Vite |
| Version | 0.2.0 (prototype) |
| Kill gate | Retry after revision 2 (first playtest: controls, camera, smoothness passed; difficulty and progression failed) |

## What the prototype has (revision 2)

- Garage screen (start and between runs): level + XP, cash, 4 weapons (locked by level, buy, upgrade to 5, equip
  in 2 slots), 4 car upgrades (health, armour, engine, tyres). Saved in the browser (`getaway.profile`).
- Run: endless grassland with rocks and trees; auto-drive, hold left/right half to steer.
- 0 stars at the start; patrol cars cruise and ignore you. Cash vans with police guards; drive into one to rob it
  (cash, XP, heat, guards chase, a crate). A gold arrow points at each van.
- Heat → stars 0-5: more chasers, more health, faster, smarter; spike strips from 2 stars, roadblocks from 3.
  Ramming police and wrecking them add heat. No chaser near for 4 s → heat cools; at 0 stars they give up.
- Heist crate: pick 1 of 3 run-only boosts (repair, nitro, shield, overdrive, plating, grip).
- Your own oil spins you out and your own mines hurt you.
- Busted: results (time, robberies, wrecks, most wanted, cash banked, score), level-ups and unlocks, back to garage.

## Next steps

1. Keval plays several runs (and buys things in the garage) and reports back.
2. Tune from his feedback; then the kill gate (`kill-gate` skill).

## Known gaps / risks

- Bot runs (they rob back-to-back and never lie low) last ~1.2 min with no gear, ~1.4 min with mid gear. A human who
  paces heists should last longer; check against Keval's runs.
- Progression is fast on purpose (all weapons unlocked in ~5 runs) so the prototype shows the garage quickly.
- No sound, no art pass, no cloud save.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026. Keeps its own look.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
