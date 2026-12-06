---
name: new-mechanic
description: Use when adding or changing a gameplay mechanic in Getaway (an enemy, weapon, boost, pickup, wanted level, zone or garage upgrade), so it follows the sim/view split, stays tunable and gets balance-checked.
---

# Adding or changing a mechanic

1. **Check scope.** Is it in `docs/CONCEPT.md`? If not, it goes to ROADMAP → Later unless Keval agrees now (then
   record the decision).
2. **Sim first** (`src/sim/`, plain TypeScript, no Three.js or DOM):
   - State as plain data; behaviour in a step function at the fixed 60 Hz tick.
   - Every number (speed, damage, range, cooldown, chance, price) in `src/sim/Tuning.ts`, named and commented.
   - Randomness only through the seeded RNG.
   - Emit events (hit, takedown, pickup, level-up) for views and sound to react to; the sim never draws.
3. **Fairness** (from the concept): anything that damages the player telegraphs first (marker, sound, shadow); no
   one-hit kill from full health; enemies spawn off screen.
4. **View** (`src/world/`): instanced meshes for anything that repeats; its own colour and silhouette; blob shadow.
   Reads sim state, never changes it.
5. **Feel:** hit feedback (shake, flash, pop), sound hook, a HUD or card text if the player must know about it.
6. **Upgrade cards:** a weapon or boost needs its card text (name, one line, what each level adds) and a place in the
   card weighting.
7. **Balance:** run `tools/run-sim.ts` before and after; compare run length, bust causes and stars reached. A change
   that moves median run length outside 3–6 minutes needs retuning.
8. **Phone check:** with many on screen, draw calls stay under 100 (`?stats`).
9. Log it in the session log; tick ROADMAP.
