# Status

**Updated:** 6 Dec 2026

| Item | State |
| --- | --- |
| Stage | Prototype playable; waiting for Keval's playtest and the kill gate |
| Live build | https://kevaldhol24.github.io/Getaway/ (add `?stats` for fps) |
| Engine | Three.js + TypeScript + Vite |
| Version | 0.1.0 (prototype) |
| Kill gate | Not reached: needs 5+ runs on Keval's phone |

## What the prototype has

- Endless grassland (seeded chunks) with rocks and trees; box-style toy cars, no sound.
- Auto-drive; steer by holding the left/right half of the screen, A/D or arrows.
- Patrol cars and interceptors that chase and ram; wanted 1-3 stars over time; spike strips at 2 stars,
  roadblocks at 3.
- Health; busted at 0. Coin bags, XP bar, level-up with 3 cards (game pauses). Each level-up heals 4.
- Weapons: roof gun (starter), oil slick, mines, EMP. Boosts: armour, magnet, turbo. Up to level 5 each.
- Takedowns: police crashing into obstacles, each other, roadblocks, or destroyed by weapons; combo multiplier.
- Busted screen with time, takedowns, best combo, score, best score.
- Pause screen with the camera toggles (tilt top/60/45, turn-with-car, zoom), shake and stats.
- Edge arrows for off-screen police (red) and the nearest 3 coin bags (yellow).

## Next steps

1. Keval plays 5+ runs on his phone and reports back (kill-gate questions in `ROADMAP.md`).
2. Tune from his feedback (steering feel, difficulty, which camera setting).
3. Run the kill gate (`kill-gate` skill). Pass → Phase 2.

## Known gaps / risks

- Bot runs only test stars 1-3; runs end around 3-3.5 min. Stars 4-5 (helicopters, tanks) come in Phase 2.
- Frame rate not yet measured on a real phone (60 fps / 13 draw calls in headless Chrome at phone size).
- No sound, no art pass, no save beyond the best score.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026, ~100 installs in its
  first 10 days. Keeps its own look; not touched by this project.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
