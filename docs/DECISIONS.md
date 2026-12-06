# Decisions

Newest first. Every decision with its reason, so no session re-argues a settled point. To change one, agree it with
Keval and add a new row (don't delete the old one).

| Date | Decision | Why |
| --- | --- | --- |
| 6 Dec 2026 | The player's car keeps driving through a hit (no tyre scrub, the engine stays on; only the nose spins and steering waits) | Keval: the car stopping on a hit felt bad |
| 6 Dec 2026 | Capsule car shapes + rigid-body crash impulses (spin, lift, tyre scrub); police jobs (ram / cut off / flank), police avoid each other, brake to turn, back off after a hit | Keval: crashes were the worst part (cars sank into each other, a head-on ram didn't throw him, police dumb and piling into each other). Bot runs got shorter (checkpoints ~0.9 min, evading ~1.5 min): police are better now; tune after Keval plays |
| 6 Dec 2026 | Drift: fixed 1.8 rad/s turn (loop 3.5 s, ~20 m circle), loses ~20% speed; zoom range widened to 0.6 (stopped) → 1.1 (top) → 1.3 (turbo) | Keval: the 60% loss felt bad; wants a 3-4 s loop and a wide circle, slow speed zoomed in so it still feels fast. A 3-4 s loop on a big circle needs the car to keep speed (circle = speed x loop time / pi), so the loss had to drop |
| 6 Dec 2026 | Drift costs ~60% of speed (slideDrag 0.6 at a 17° slide); turn rate follows speed (radius 14 m, floor 0.7 rad/s) so the slowed drift stays wide (~28 m across); U-turn ~3.9 s | Keval: drift should lose 60%, not 10%, and the circle should be bigger. A slower car on a fixed turn rate would have tightened the circle to ~6 m |
| 6 Dec 2026 | Car top speed 17 → 24 m/s (accel 18), police scaled with it; speedometer x5.2 so top reads ~125; camera zoom range cut to x0.82-0.98; grass tile 24 → 11 m; spawn, checkpoint and loot distances scaled up | Keval: 145 on the speedometer didn't feel like 145; his reference shows 125 and feels faster. The car was only ~5 lengths/s and the camera zoomed out at speed |
| 6 Dec 2026 | Drift: circle ~15 m (turn 0.64), loses speed again (slideDrag 0.35, ~12% in a normal drift), no speed bonus; turbo refill bonus kept | Keval: bigger circle, and drifting should cost speed (reverses the v0.7.0 drift speed bonus) |
| 6 Dec 2026 | Drift circle wider (DRIFT.turn 1.05 → 0.68, ~10 m radius), slide grip 2.8, no slide drag; drifting adds up to +10% top speed and refills turbo +0.25/s | Keval: drift circle too tiny; the car felt like it lost speed while drifting (the sim kept 98%, so it was the feel: tight slow-looking circles and no reward) |
| 6 Dec 2026 | Chase police 12% faster than you, turning x0.8 of your (drift) turn, slide grip 2.2, tyre marks shown | Keval: police faster than him, and drifting too |
| 6 Dec 2026 | Camera zooms with speed (x0.72 slow → x1.12 top, more with turbo); runs start from a standstill; arcade speedometer (m/s x7.2 = km/h) | Keval's asks |
| 6 Dec 2026 | Checkpoints: radius 9 → 16 m, fill 2.2 → 1.8 s, drain 0.6 → 0.35/s | Keval: the area was too small, really hard to collect |
| 6 Dec 2026 | Chase mode (default): a copy of how Super Retro Chase plays (checkpoints you hold, endless growing pursuit, police with the same drift physics, impact-scaled damage, turbo, car-only upgrades), as a Game mode switch beside Heist | Keval: police felt sticky; wants to clone that game's core first, then add our elements |
| 6 Dec 2026 | Chase tuning: police speed x1.0, turn x0.82, slide grip 3, 0.7 s wobble after bumping you; damage 3-18 by impact; heat +0.6/s, +6 per checkpoint; checkpoints 9 m, fill 2.2 s | First values wrecked the bot in 30 s, mostly from repeated rams by police that stuck to the car |
| 6 Dec 2026 | Turbo added (all modes): X / Space or an on-screen button, meter drain 0.55/s, refill 0.1/s (+0.03 per Turbo upgrade level); garage gains a Turbo upgrade | Super Retro Chase's second input |
| 6 Dec 2026 | Drift rebuilt as arcade "easy drift": eased turn rate (`yaw`), velocity direction rotated towards the nose by angle (speed kept), slide grip 4, recover grip 9, turn x1.05. Measured by `tools/drift-test.ts`: 35° slide, 98% speed kept, straight in 0.22 s | Keval: our drift felt bad next to Super Retro Chase. The v0.4.0 drift slid up to 145° (a spin) and lost 42% speed; blending velocity vectors shortened them in a slide |
| 6 Dec 2026 | Match other games' feel, never their name, art or levels | Copying mechanics is fine; Fart Rafting already had an impersonation notice |
| 6 Dec 2026 | Experiments as Settings switches (may be reverted): roof gun off by default (hidden, still owned), drift steering on by default (DRIFT in Tuning.ts), a rocks-and-trees on/off switch | Keval wants the gun gone, drift-only steering and a no-obstacles option, but may revert, so each is one switch |
| 6 Dec 2026 | Revision 3: heist crates (run-only boost picks) removed; all upgrades only in the garage | Second playtest: the pick screen interrupted a good escape |
| 6 Dec 2026 | Busted also when boxed in: bust meter fills with 2+ chasers (or chaser + obstacle) within 3.6 m, x2 when slower than 8 m/s, full at 2 s, empties at 1/s | Keval: police should be able to surround and bust you. A pure "stopped and touching" rule never triggered with auto-drive (bumps knock police off) |
| 6 Dec 2026 | Car-to-car hits use mass and momentum (player 1, police 1.25 + 0.1 per star, bounce 0.35); chasers within 11 m ram straight at you at 1.22x speed | Police felt like you were transparent to them |
| 6 Dec 2026 | Guards stay on their treasure until it's grabbed; treasure is a gold crate instead of a cash van | Keval's call |
| 6 Dec 2026 | Revision 2 tuning: heat rob 15 (+3/star), takedown 2, ram 1.5; stars at 10/35/75/130/200 heat; loot 70-110 m away, respawn 12 s, $40 + $15/star; wreck $3; rams 6/9 (+15%/star); prices and unlock levels in Tuning.ts | First values sent the bot to 5 stars in 40 s with far too much cash |
| 6 Dec 2026 | Weapons only target police that are chasing you or blocking; at 0 stars no police hurts or hunts you | Otherwise the auto-gun started fights on its own and bumping a patrol at 0 stars hurt |
| 6 Dec 2026 | Revision 2 (option B): heists of guarded loot + GTA-style heat (stars 0-5, rise with crimes, cool when lying low); weapons unlocked by player level and bought/upgraded with cash in a garage between runs (2 slots); run-only boosts only from heist crates; no mid-run level-ups; own mines and oil hurt you; no scattered coin bags; police scale with stars. Replaces the survivor-style level-up loop | First playtest: could never get busted, level-ups every 10-15 s felt cheap, no risk. Keval wanted upgrades between runs; B keeps some in-run variety (earned crates) so runs don't all feel the same |
| 6 Dec 2026 | Every level-up heals 4 health; XP needed rises by 10 per level (first 10) | Without healing, bot runs ended at ~1.4 min; a bigger heal (10) snowballed to 8+ min. These values give ~3-3.5 min at stars 1-3 |
| 6 Dec 2026 | Obstacle density 2-5 rocks + 3-7 trees per 60 m chunk; crash damage 9, rams 7 / 10 | Obstacles caused most damage at first; thinner world keeps rocks a tool, not a wall |
| 6 Dec 2026 | Builds deploy to GitHub Pages from `main` (https://kevaldhol24.github.io/Getaway/), not Cloudflare previews | Keval enabled Pages; a public repo needs no secrets; one link to remember |
| 6 Dec 2026 | Docs in this repo are the source of truth for every session; CLAUDE.md rules + session-start / session-end skills keep them current | Any session in any account can pick up without re-explaining |
| 6 Dec 2026 | Next game: solo top-down police chase mixed with a survivor-style build loop (working title Getaway) | Police chase alone is a crowded clone market; no major game pairs it with level-up builds |
| 6 Dec 2026 | Engine for Getaway: Three.js + TypeScript + Vite, Capacitor for Android | Light game; reuses Fart Rafting's proven pipeline |
| 6 Dec 2026 | Studio-wide: engine chosen per game. Babylon.js by default for heavy 3D (physics, many models); Three.js for light games; never switched mid-project | Engine follows the game's needs |
| 6 Dec 2026 | PlayCanvas rejected | Private projects need a $15/month plan; its agent tool needs a local install |
| 6 Dec 2026 | Unity, Unreal, Godot not used for now | Nothing can be installed locally; earlier Godot projects stalled |
| 6 Dec 2026 | Camera: high-angle top-down (~60°), fixed north-up; final pick by playing the prototype's toggles | Readable on all sides; isometric reads as a Smashy Road clone |
| 6 Dec 2026 | Art is game-centric: code-made or CC0 (Kenney) first, Synty only when needed; mixed sources fine | Assets serve the game, not the other way round |
| 6 Dec 2026 | Player weapons cartoony and non-lethal; no people shown | Low age rating, portal-friendly |
| 6 Dec 2026 | No ads during a run; rewarded revive and double cash; interstitials between runs only | Top complaint in competitors' reviews |
| 6 Dec 2026 | No instant deaths; every shot telegraphed | Competitor reviews complain about instant-kill roadblocks |
| 6 Dec 2026 | v1 has one mode: endless survival run + garage | Smallest version that carries the hook |
| 6 Dec 2026 | Studio rules: one game at a time, day-3 kill gate, hook first, ~3 weeks to store, Play + portals together | Six games started since October, none shipped; Fart Rafting shipped by focusing |
| 6 Dec 2026 | Fart Rafting keeps its own look; it is not the studio brand | It just shipped; branding on one first game is too early |
| 6 Dec 2026 | Toot Run, Snow Rush, the jungle demos and Jungle Golf dropped | Toot Run is another lane runner; the others were asset-first |
