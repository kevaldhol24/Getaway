# Session log

Newest first. One entry per session: what was done, what was decided, what's unfinished, where to pick up.

Template:

```
## YYYY-MM-DD: <short title>
- Done: …
- Decided: … (also added to DECISIONS.md)
- Unfinished / broken: …
- Build: <preview link or release tag, or "none">
- Pick up here: …
```

## 2026-12-06: Revision 2 (heists, heat, garage)

- Done: Keval's first playtest: steering, camera (60°) and smoothness good; he could never get busted (free gun,
  weak police), level-ups every 10-15 s felt cheap, own mines/oil harmless, coin bags risk-free. He picked option B.
  Rewrote the run: heat and stars 0-5, guarded cash vans to rob, crates with run-only boosts, police scaling by
  star, patrols that ignore you until you're wanted, cooling down when no chaser is near, self-damage from your
  own oil and mines. Added the garage (level unlocks, buy/upgrade/equip weapons in 2 slots, car upgrades) saved in
  the browser. Removed XP level-ups and coin bags. New screens: garage, heist crate, results with unlocks.
- Decided: concept revision 2 (DECISIONS.md), plus tuning values and weapon targeting rules.
- Unfinished / broken: not yet played by Keval; bot can't judge pacing (it never lies low); no sound or art.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.2.0)
- Pick up here: Keval's second playtest → tune → kill gate.

## 2026-12-06: Phase 0 + playable prototype

- Done: scaffolded Vite + TypeScript + Three.js. Wrote the sim in plain TypeScript (`src/sim/`): auto-drive car with
  drift-y grip, seeded endless chunks of rocks and trees, police AI (patrol chases, interceptor leads you; both
  dodge obstacles imperfectly), wanted stars 1-3 with spike strips and roadblocks, damage and bust, coin bags, XP,
  level-up cards, 4 weapons and 3 boosts, takedowns with combo. Three.js view with instanced code-made toy cars,
  trees and rocks, flashing light bars, particles, blasts and EMP rings, camera with the tilt / rotate / zoom
  toggles, edge arrows. DOM HUD, start, cards, busted and pause screens. Bot balance tool `npm run sim`.
  Headless screenshots at 1280x720 and 390x844 (phone). Deploy to GitHub Pages on every push to `main`.
- Decided: GitHub Pages instead of Cloudflare previews; level-up heal 4 and XP +10 per level; thinner obstacles and
  softer crash damage (all in DECISIONS.md).
- Unfinished / broken: not yet played on a real phone; no sound; stars 4-5 not in the prototype by design.
- Build: https://kevaldhol24.github.io/Getaway/
- Pick up here: Keval's playtest feedback → tune → kill gate (`kill-gate` skill).

## 2026-12-06: Reset, concept, repo set-up

- Done: reviewed why the previous 24 hours of game attempts felt weak (too many projects at once, asset-first ideas,
  engine hopping). Built a style test comparing the Synty jungle pack as shipped, Synty with Fart Rafting's shading,
  and Fart Rafting's code-made scenery. Compared engines (Three.js, Babylon.js, PlayCanvas, Godot). Researched the
  police-chase market and car survivor games and found the gap. Agreed the concept and wrote it up
  (`CONCEPT.md`; also in Claude Docs). Set up this repo: CLAUDE.md, docs, session skills.
- Decided: see the 6 Dec 2026 rows in `DECISIONS.md` (game, engine, camera, art, ads, scope, studio rules).
- Unfinished: no code yet.
- Build: none.
- Pick up here: `STATUS.md` → Next steps (scaffold, preview workflow, prototype Phase 1).
