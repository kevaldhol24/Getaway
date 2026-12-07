# Getaway (working title): Game Concept

Agreed 6 Dec 2026. This is the spec. Change it only with Keval's agreement, and record each change in
`DECISIONS.md`. (A copy with a diagram lives in Claude Docs: https://claude.ai/artifact/MDksMoYR7xqbvPVHwibuh6 —
this file is the source of truth.)

## Chase mode (6 Dec 2026, v0.6.0): the default for now

Keval wants to start from a copy of how **Super Retro Chase** (CrazyGames, InsertCoin Games) plays, then add our own
ideas on top. Its mechanics only, never its name, retro look, cars or music. What we know about it (from its store pages):
follow an indicator to checkpoints and stay inside the circle to fill a bar that drains when you leave; cash from
checkpoints; police chase you; damage scales with impact between a floor and a cap; a wreck ends the run; inputs are
only left/right and turbo; upgrades include traction and speed; the police cars use the same car physics as the
player. Not known (we chose): timings, how the pursuit grows, upgrade list, prices.

Our Chase mode (all numbers in `CHASE` and `TURBO` in `src/sim/Tuning.ts`):

- **Checkpoints:** one at a time, 70-120 m away, a 16 m green circle with a light beam and a green edge arrow. Inside,
  a bar fills in 1.8 s; outside it drains slowly (0.35/s). A white arrow on the ground beside the car always points at it, the HUD
  shows its distance, and a green arrow sits at the screen edge when it's off screen. Full = cash ($25, +$5 for each earlier one), XP, more heat.
- **Endless pursuit:** police from the start; the heat rises by itself (and with each checkpoint), so there are more
  and better police over time. No cooling down, no patrols, guards, spikes or roadblocks.
- **Police drive like you** (the same drift physics, with tyre marks): 12% faster on a straight, but wider turns and
  looser slides, so a drift shakes them off and they overshoot into rocks and each other. After bumping you they wobble off line for 0.7 s (no sticking).
- **Damage scales with impact** (rams and crashes): 3 to 18 per hit. 0 health = wrecked. No boxed-in bust in this mode.
- **Turbo:** hold X / Space or the on-screen TURBO button; a meter drains while held and refills after.
- **Speed:** top speed 24 m/s (was 17): it has to feel fast, not just read fast.
- **Crashes (v0.9.0, `src/sim/collide.ts`, `CRASH_PHYSICS`):** cars are capsules the size of their bodies (no more
  sinking into each other); hits are rigid-body impulses by mass with bounce; an off-centre hit spins the car; a hard
  one throws it into the air (a head-on police ram: ~1.6 m up, spinning). Your car never stops on a hit: the engine keeps
  driving through the spin (speed dips to ~18 of 24 m/s and is back in ~1 s); police still skid out. Sparks and shake on big hits.
- **Garage: missions and cars (v0.13.0, `MISSIONS`, `CARS`, `src/sim/missions.ts`):** three missions at a time (wreck
  N police, clear N checkpoints / drift zones / smash / grabs, reach N stars, survive N s, xN combo, bank $N in a run);
  done ones pay on the results screen and are replaced, harder every three done. Five cars with their own speed,
  acceleration, turning, health and weight: Getaway (start), Zippy $400, Brute $900, Bolt $1800, Rhino $3000; the car
  upgrades apply to whichever you drive. Reset purchases refunds cars too.
- **Checkpoint kinds (v0.12.0, `CHASE.kinds`):** the first is always **park** (green: stay inside); then random,
  never the same twice running: **drift zone** (pink, 22 m: fills only while you slide inside it), **smash** (orange:
  ram the 4 crates inside), **grab** (gold: touch the cash bag before its timer runs out, x1.5 cash; miss it and it's
  gone). The top line and a toast say what the next one wants.
- **Escalation by stars (v0.11.0, `ESCALATION`, `KIND_CHASE`, `HELI`):** 1-2 stars patrol cars; 3 interceptors and
  spike strips; 4 armoured vans (x2.4 weight, x1.4 damage, slower) and roadblocks; 5 a helicopter that hovers ahead
  of you and marks red rings where you're heading, a bomb 1.7 s later (14 damage, a shove). Chase heat (v0.13.1): 10 per
  checkpoint, 0.4/s, stars at 10/40/80/130/190 (≈3 stars after 3-4 checkpoints, 5 at ~4 min); police at once by stars
  2/3/5/7/9 (`CHASE.maxPolice`). A toast names what each star brings.
- **Quiet start (v0.10.0):** nobody is after you until you first drive into a checkpoint or ram a police car; then 1
  star and the heat rises as before.
- **Only your takedowns count:** a wreck gives cash, combo, XP and heat only if you (or your weapons) touched that car
  in the last 3 s, or it was hit by a car you'd just hit (`blame`). Police that crash on their own just wreck.
- **Police see rocks (`clearWay`):** they look ~1 s ahead, take the nearest clear way, grip and steer harder while
  dodging, and brake hard when a rock is close whichever way (self-crashes went from ~11 a run to ~1).
- **Police brains (`POLICE_AI`):** each police car has a job by its id: ram, cut you off (aim where you'll be), or
  flank one side then turn in; they look ~1 s ahead and steer round each other, slow down to turn when you're behind
  them, and ease off for 0.7 s after hitting you instead of pushing into you.
- **Drift:** a full loop takes ~3.5 s on a ~20 m circle (DRIFT.turn 0.72 = 1.8 rad/s); a drift costs ~20% of speed
  (24 → ~19 m/s). Sliding refills turbo faster.
- **Camera zoom follows speed:** close when slow (x0.6) so low speed still feels quick, far out at top speed (x1.1)
  and further with turbo (x1.3).
- **Camera** zooms a little with speed (x0.82 slow → x0.98 top); zooming far out made speed feel slower. Finer
  grass pattern (11 m) so the ground visibly rushes past.
- **Speedometer** bottom right (arcade km/h: game m/s x5.2, top ~125, turbo ~180).
- **Garage:** no weapons; car upgrades only: engine, tyres (grip and turning), turbo (refill), max health, armour.

## Experiments (6 Dec 2026, may be reverted)

Switches in Settings → Experiments, applied from the next run. Keval may revert any of them, so they're switches, not
deletions.

| Switch | Default | What it does |
| --- | --- | --- |
| Game mode | Chase | Chase (above) or Heist (revisions 2-3 below) |
| Drift steering | On | Arcade "easy drift" (v0.5.0, aiming at the feel of Super Retro Chase on CrazyGames, not its look): the turn eases in and out, the tail slides out ~35° while a side is held, speed is kept through the slide (~98%), and the car straightens in ~0.2 s when you let go; tyre marks and smoke. Off = the old grippy steering |
| Rocks and trees | On | Off = an empty plain (testing the chase on its own) |
| Roof gun | Off | Off = the gun is hidden in the garage and never put on the car (it stays owned) |

## Revision 3 (6 Dec 2026, after the second playtest): read this first

Changes on top of revision 2 (below); where they disagree, this wins.

- **No run-only boosts, no picks during a run at all.** Heist crates were removed: the pick screen broke the flow
  mid-escape. Every upgrade lives in the garage between runs.
- **Busted when boxed in**, not only at 0 health: with 2+ police chasers (or a chaser and an obstacle) close round
  you, a BUSTING meter fills (faster when you're slowed); drive clear and it empties. Full = busted ("Boxed in!").
- **Real car hits:** police rams shove your car by physics (mass and momentum; police get heavier with stars) and can
  knock your nose round. Close chasers stop leading and drive straight into you, faster.
- **Guards never leave their treasure** until it's grabbed (wanted level and bumps don't pull them away).
- **Gold treasure crates** (a chest heaped with gold bars, a gold ring and a light beam) replace the cash vans.

## Revision 2 (6 Dec 2026, after the first playtest)

Keval's first playtest: steering, camera and smoothness passed, but he could never get busted (free gun, police died in
two shots), level-ups every 10-15 s felt cheap, his own mines and oil couldn't hurt him, and coin bags everywhere had no
risk. He chose option B. **Where this section and older sections disagree, this section wins.**

**New hook:** heists and GTA-style heat. You rob guarded loot, the heat rises, the police get more numerous, smarter
and tougher; build your getaway car in the garage between runs, and earn run-only boosts by pulling off heists.

### The run

- **Heat and stars 0-5.** A run starts at 0 stars: police are out on patrol but not chasing you. Crimes add heat:
  robbing loot (a lot), wrecking a police car, ramming one. Heat sets the stars. Lie low (no police chasing you
  nearby) and heat cools down slowly; stars can drop back.
- **Stars scale the police:** more cars at once, more health, faster, smarter (interceptors aim ahead to box you in),
  spike strips from 2 stars, roadblocks from 3, heavier pressure at 4-5 (helicopters and tanks come in Phase 2).
- **Loot is guarded.** No scattered coin bags. A few loot sites (cash vans) sit in the world, each guarded by police
  cars. Drive into one to rob it: cash, a big heat jump, the guards give chase. A gold arrow points to the nearest.
- **Wrecked police drop a little cash.**
- **Run-only boosts from heists:** each robbed loot site drops a crate; picking it up pauses the game and offers 1 of 3
  boosts for this run only (repair, nitro, shield charges, overdrive, armour plating, grip). That's about 3-5 picks a
  run, all earned. No XP bar, no level-ups mid-run.
- **Your own weapons are real:** your mines blow you up too and your oil spins you out too, like the police.
- **Bust:** health 0. You keep the cash you made; it's banked for the garage.

### Between runs: the garage

- **No weapons at the start.** Your car is your only weapon (ram police into things).
- **Player level** rises with XP from heists and wrecks, across runs. Weapons **unlock at a player level** and are
  then **bought with cash**, then **upgraded** (levels 1-5) with cash.
- **2 weapon slots** to start: you choose which owned weapons go on the car for the next run.
- **Car upgrades** bought with cash: max health, armour, engine (speed), grip (turning).

| Weapon | Unlocks at level | Notes |
| --- | --- | --- |
| Oil slick | 2 | Spins out police behind you (and you, if you drive into it) |
| Roof gun | 3 | Slower and weaker than the first prototype; police can take several hits |
| Mines | 4 | Hurt you too |
| EMP pulse | 6 | Stuns police round you |

Exact prices, unlock levels and police stats live in `src/sim/Tuning.ts` and are set with bot runs.

### Changes to scope

- Mid-run level-up cards: **removed** (replaced by heist crates).
- Scattered coin bags: **removed** (replaced by guarded loot + wreck cash).
- Garage moves from Phase 2 into the prototype (it is now part of the core loop).
- Car selection (6 cars) stays in Phase 2.

## Pitch

A solo getaway game for phones and web portals: your car drives itself, you steer left and right, and your weapons
fire on their own while the police throw everything they have at you. Every level-up offers 1 of 3 upgrades, so each
run builds a different getaway car. A run lasts 3 to 6 minutes.

**The hook:** a police chase played like a survivor game (Vampire Survivors style). Police-chase games are a crowded
genre and car survivor games exist, but the two have not been combined in any major game we found.

**One line:** Smashy Road's chase, Vampire Survivors' build-a-run loop, top-down and on a phone.

## Decisions locked

| Area | Decision | Why |
| --- | --- | --- |
| Engine | Three.js + TypeScript + Vite, wrapped for Android with Capacitor | Light game, no heavy physics; reuses the Fart Rafting stack |
| Platforms | Google Play + web portals (Playgama, CrazyGames, Poki) from one build | Same pipeline as Fart Rafting |
| Players | Solo only | Ships much faster than online multiplayer |
| Session | Runs of 3 to 6 minutes | Fits phones and portals |
| Modes (v1) | One: endless survival run + upgrades between runs | Daily challenge and boss escape only after the game proves itself |
| Camera | High-angle top-down (~60° tilt), fixed north-up, zoomed out a little, leading in the driving direction | Readable on all sides, still shows 3D shapes; final pick by feel in the prototype |
| Not isometric | Rejected as the default | Reads as a Smashy Road clone |
| Art | Chunky toy-like low-poly, bright flat colours, readability first | Players must see what hits them in chaos on a small screen |
| Art sources | Code-made + free CC0 packs (Kenney); Synty only if the game needs it | Game-centric: assets serve the game |
| Not voxel | Rejected | That is Smashy Road's look |
| Violence | Cartoony and non-lethal from the player; police vehicles spin out and pop into scrap; no people shown | Everyone rating, portal-friendly |

## Market and why this hook

The police chase alone is a clone market; the survivor build loop is what makes this game worth making. Research done
6 Dec 2026.

| Area | What exists | What it means for us |
| --- | --- | --- |
| Police chase, mobile | [Reckless Getaway 2](https://play.google.com/store/apps/eventdetails/4830047033879822131) (Miniclip, 50M+ downloads, 241K reviews), [Smashy Road: Wanted 2](https://apps.apple.com/app/id1371501878) (open world, 90 vehicles) | Huge audience that knows the fantasy; we cannot win on content volume |
| Police chase, web portals | [Escape Chase](https://www.crazygames.com/game/escape-chase) (CrazyGames, Nov 2026, wanted 1–7 stars, tanks, air strikes), [Escape Road](https://www.drifted.com/escape-road/) | Auto-drive + wanted levels + tanks/helicopters is the standard formula, not a hook |
| Car survivor games | [Driveloop Survivors](https://www.pcgamesn.com/driveloop-survivors/steam-early-access-launch) (Steam, robots), [a zombie car survivor](https://store.steampowered.com/app/4312020) (Steam, coming soon), [Zombie Drive Survivor](https://www.crazygames.com/game/zombie-drive-survivor) (CrazyGames, 9.3 from 1,313 votes) | Players like the formula, on portals too; all are zombies or robots |
| Police chase + survivor build | None found | Our gap. Web search can't cover the whole Play Store; check again before launch |

Lessons from competitors' reviews:

- No ads in the middle of a run (Police Runner players crashed because an ad interrupted).
- No sudden instant deaths (Reckless Getaway 2: military roadblocks kill instantly whatever the car).
- No grind wall on cars (Smashy Road: Wanted 2: "really hard to get a good car").
- Cartoony violence keeps the rating low (Reckless Getaway 2 is rated Everyone, Mild Fantasy Violence).

## Core loop and run structure

Two loops:

- **Inside a run:** Start run → drive and dodge → collect XP and coins → level up, pick 1 of 3 → keep driving,
  weapons stack up → … until health hits 0 → busted.
- **Between runs:** busted → cash and results → garage upgrades → next run, a little stronger.

### A run, minute by minute (targets, tuned in playtests)

| Time | What happens |
| --- | --- |
| 0:00 | Start at 1 star with one starter weapon; a few slow patrol cars |
| 0:30 | First level-up; police start ramming in pairs |
| 1:30 | 2–3 stars: spike strips and roadblocks appear |
| 2:30 | 3–4 stars: SWAT vans, first helicopter |
| 4:00 | 5 stars: tanks, helicopters firing; a strong build is needed to survive |
| 5:00+ | Each extra minute is a score chase; most runs end between 3 and 6 minutes |

### Rules of a run

- **Health:** rams, bullets, spikes and crashes take health; health pickups and some upgrades give it back. 0 = busted.
- **XP:** coin bags and police takedowns drop XP. Each full XP bar = a level-up with a choice of 3 upgrades.
- **Score:** survival time + takedowns + coins, shown on the results screen and saved as a personal best.
- **No sudden instant deaths:** every threat telegraphs itself (warning marker, siren, shadow) before it can hit, and
  nothing kills from full health in one hit.

## Controls and camera

The player only steers; driving and shooting are automatic.

| Input | Phone | Keyboard |
| --- | --- | --- |
| Turn left (anticlockwise) | Hold the left half of the screen | A or Left arrow |
| Turn right (clockwise) | Hold the right half of the screen | D or Right arrow |
| Drive straight | Let go | No key |
| Pick an upgrade | Tap a card | 1, 2, 3 or click |
| Pause | Pause button | P (never Escape: CrazyGames rule) |

- The car always drives forward at its current speed; no brake or reverse in v1.
- Holding a side turns at a steady rate; a short tap is a small correction.
- The game pauses while the 3 upgrade cards are on screen.
- Keys read by physical position, so other keyboard layouts work.

Camera:

- High angle (~60° tilt), fixed north-up, zoomed out enough to see threats on every side.
- Leads a little in the direction the car moves.
- Small shake on hits, bigger on explosions; a setting reduces it.
- Prototype has toggles: tilt 90° / 60° / 45°, rotate-with-car on/off, zoom. Final pick by playing on a phone.

## Wanted levels and enemies

The wanted level rises with time and with takedowns, from 1 to 5 stars; each star adds a new kind of threat, not just
more of the same.

| Stars | Reached at | New threat | Pressure |
| --- | --- | --- | --- |
| 1 | Start | Patrol cars that chase and ram | 3–4 cars at once |
| 2 | ~1:00 | Faster interceptors; spike strips dropped ahead | 6 cars |
| 3 | ~2:00 | SWAT vans (heavy, tough); roadblocks of parked cars | 8–10 vehicles |
| 4 | ~3:00 | Helicopter: circles, then fires bursts at a marked spot | 1 helicopter + 10 vehicles |
| 5 | ~4:00 | Tanks: slow, fire shells at a marked spot; a second helicopter | Survive as long as you can |

Takedowns speed the stars up a little: an aggressive build pays in coins but brings the army sooner.

| Enemy | Look | Behaviour | Counter |
| --- | --- | --- | --- |
| Patrol car | Blue and white, flashing lights | Chases, rams from the side | Outturn it; lead it into rocks |
| Interceptor | Sleek, faster, red-blue lights | Cuts in front, tries to box you in | Shield, oil slick behind |
| Spike strip | Yellow and black strip on the ground | Dropped ahead by interceptors; slows you, costs health | Steer round; armour halves damage |
| SWAT van | Black, bulky | Slow to turn, rams hard, takes many hits | Mines, ram plate |
| Roadblock | Parked cars in a line with a gap | Static wall ahead | Find the gap, or ram plate through |
| Helicopter | Shadow on the ground + red target ring | Marks a spot, fires a burst 1.5 s later | Keep moving; guns can shoot it down |
| Tank | Army green, turret turns | Slow; marks a spot, fires a shell 2 s later | Keep moving; EMP stuns it |

Fairness rules:

- Every shot is marked on the ground before it lands.
- No enemy kills from full health in one hit.
- Police never spawn on screen; they come in from the edges, with an arrow showing their direction.
- Each enemy type gets its own colour and silhouette.

## Weapons and level-up upgrades

Each level-up shows 3 random cards; the player picks 1. A car holds up to 5 weapons and 5 boosts, each up to level 5.

### Weapons (fire on their own)

| Weapon | What it does | Levels improve |
| --- | --- | --- |
| Roof gun (starter) | Fires at the nearest police vehicle | Fire rate, damage, a second barrel |
| Oil slick | Drops oil behind; police that hit it spin out | Slick size, how often it drops |
| Spike drop | Drops spikes behind; police tyres burst, they slow and smoke | Number of spikes, damage |
| Goo bomb | Lobs a goo blob at a chaser; it sticks and slows | Blob size, slow strength |
| Side cannons | Fire left and right at anything alongside | Damage, range |
| Mines | Drops a mine every few seconds; pops police into scrap | Blast size, mines out at once |
| EMP pulse | A ring around the car stuns everything near | Radius, stun time, cooldown |
| Ram plate | Front bumper that knocks police aside instead of hurting you | Knock force, damage dealt |

### Boosts (passive)

| Boost | Effect per level |
| --- | --- |
| Armour | Less damage from rams and spikes |
| Shield bubble | Blocks one hit, recharges after a delay |
| Magnet | Pulls coin bags and XP from further away |
| Turbo | Higher top speed |
| Grip | Turns tighter |
| Repair kit | Slowly regains health |
| Lucky | More coins per bag, better upgrade cards |

### Evolutions (later, if v1 needs more depth)

A weapon at level 5 plus a matching boost evolves once, e.g. Oil slick + Turbo → burning trail, Mines + Magnet →
homing mines. Not in the prototype.

### Rules

- Cards weighted: new weapons often early, upgrades to owned ones later.
- Reroll button on the cards costs in-run coins (later also a rewarded ad).
- Everything cartoony: police vehicles spin, smoke and pop into scrap; no people shown or hurt.

## World, obstacles and pickups

An endless flat world with no roads, built in chunks around the car; the land changes zone as you go.

| Zone | Ground | Obstacles | Feel |
| --- | --- | --- | --- |
| Grassland (start) | Bright green, dirt patches | Rocks, trees, fences, hay bales | Open, easy to read |
| Desert | Sand, cracked earth | Cacti, boulders, canyon walls | Wide gaps, long sightlines |
| Jungle | Dark green, mud | Dense trees, ruins, logs | Tight, more cover to use |
| Snow | White, ice patches | Pines, ice rocks; ice makes the car slide | Slippery, risky turns |

Zones blend over ~100 m and cycle in order; each run starts in grassland. The prototype has grassland only.

Obstacles are weapons:

- Rocks, trees and walls cost health if you hit them, and wreck police that hit them.
- Leading a chaser into an obstacle = a takedown: coins and XP.
- Takedowns within 3 s of each other build a combo multiplier (x2, x3…), so pile-ups pay best.
- Obstacle density rises a little with the wanted level.

| Pickup | Look | Effect |
| --- | --- | --- |
| Coin bag | Gold sack | Coins for the garage + XP |
| Health | Green wrench | Restores part of the health bar |
| Crate | Wooden box, glowing | An instant level-up (rare) |
| Nitro | Blue canister | A few seconds of speed and ram damage |

- Pickups spawn ahead of the car and towards open space, so chasing them is a choice with risk.
- Off-screen pickups and threats get an arrow at the screen edge.

## Meta progression, cars and economy

Cash earned in runs buys small permanent upgrades and new cars; every run moves the player forward, even a bad one.

| Garage upgrade | Effect per level | Levels |
| --- | --- | --- |
| Max health | +10% health | 10 |
| Firepower | +5% damage for every weapon | 10 |
| Armour | −4% damage taken | 10 |
| Magnet | +10% pickup range | 5 |
| Start boost | Start the run with 1, then 2 extra upgrade picks | 2 |
| Cash bonus | +5% coins | 5 |

Costs rise ~1.4x per level. Exact prices set with an economy simulation so a casual player can afford something new
every 2–3 runs.

| Car | Strength | Starting weapon | Unlock |
| --- | --- | --- | --- |
| Hatchback | Balanced | Roof gun | Free |
| Muscle car | Fast, weaker | Side cannons | Cash |
| Pickup truck | Tough, slow to turn | Ram plate | Cash |
| Van | Very tough, slow | Mines | Cash |
| Sports car | Fastest, fragile | Oil slick | Reach 5 stars once |
| Ice-cream truck | Fun pick, balanced | Goo bomb | Survive 8 minutes once |

- Each car's starting weapon changes how runs play, not just its stats.
- Cars unlock with cash or achievements, never only by paying money or by luck.
- **Cash** is the only currency in v1. A premium currency only later, if the game earns enough players.

## Art, audio and game feel

Readability beats detail.

Art:

- Chunky toy-like low-poly vehicles (big wheels, fat bodies); flat bright colours.
- One colour and silhouette per enemy type: police blue/white with lights, SWAT black, army green, helicopters with a
  strong ground shadow.
- Low-contrast ground per zone, so cars, pickups and warning markers pop.
- One shared warning colour for target rings and spike strips, used for nothing else.
- Sources: code-made first, then CC0 packs (Kenney's car and nature kits fit); Synty only if needed.
- Not voxel, not realistic.

Feel:

- Hit stop: a few frames of freeze on big takedowns.
- Screen shake on hits and explosions (reducible in settings).
- Police cars spin, bounce, smoke, then pop into scrap with a burst of parts.
- Coins fly to the counter; the XP bar fills with a pop on level-up.
- Combo counter grows and shakes as the multiplier climbs.
- Sirens louder and lights brighter as the wanted level rises.

Audio:

- Engine hum rising with speed, tyre squeal on sharp turns.
- Sirens per enemy type; helicopter rotor; tank shell whistle before impact (a warning, not just a sound).
- Punchy cartoon crash and pop sounds; coin and level-up chimes.
- An upbeat chase track that intensifies with the wanted level; a calmer garage theme.
- All audio CC0 or licensed, listed in `public/CREDITS.txt`.

## Monetisation and ad rules

Free with ads; ads never interrupt a run.

| Ad | Where | Rule |
| --- | --- | --- |
| Interstitial | Between runs, after the results screen | Never before the session's first run; the portal / Play SDK paces them |
| Rewarded: revive | On being busted | Once per run; continue with half health |
| Rewarded: double cash | On the results screen | Once per run |
| Rewarded: reroll | On the upgrade cards | Optional, alongside the coin reroll |

- No ads during a run, ever.
- Everything can be earned by playing; ads only speed things up.
- No in-app purchases in v1. "Remove ads" on Play is a later option if players ask.

## Tech plan

Three.js + TypeScript + Vite, reusing Fart Rafting's proven pieces (see `REUSE.md`).

- **Rendering:** instanced meshes for repeated cars, obstacles, pickups; blob shadows, no real-time shadows; matte
  materials.
- **Simulation:** plain TypeScript at a fixed 60 steps/s, separate from drawing; runs in Node for tests and bot
  balancing.
- **Collisions:** circles and boxes on a flat plane; no physics engine.
- **World:** chunks of ~60 × 60 m generated from a seed around the car; old chunks recycled.
- **Android:** Capacitor, built only in GitHub Actions from the `release` branch (signed .aab + .apk).
- **Web:** CrazyGames, Playgama and Poki builds through a portal layer; GitHub Pages (https://kevaldhol24.github.io/Getaway/) for testing.

Performance budget (mid-range Android phone):

| Measure | Target |
| --- | --- |
| Frame rate | 60 fps, never under 45 at 5 stars |
| Vehicles on screen | Up to 30 |
| Draw calls | Under 100 |
| First load (web) | Under 10 MB zipped |
| Run start | Under 2 s from tapping Play |

## Scope

### v1 (store release)

- One mode: endless survival run
- 5 wanted levels, 7 enemy types
- 8 weapons, 7 boosts, level-up cards with reroll
- 4 zones
- Garage: 6 permanent upgrades, 6 cars
- Rewarded ads (revive, double cash) and between-run interstitials
- Play Store + CrazyGames + Playgama builds, stats dashboard

### Later (only if v1 does well)

- Weapon evolutions
- Daily challenge (same seed for everyone, leaderboard)
- Boss escape mode
- More zones, cars and weapons through updates
- Achievements, Play Games leaderboards

### Cut

- Online multiplayer
- Roads, cities, traffic
- Story or missions
- Premium currency, loot boxes, gacha
- Realistic physics or damage models

## Prototype and day-3 kill gate

The prototype answers one question: is steering while your build grows fun for 3 minutes? See `ROADMAP.md` for the
task list and the gate checklist.

## Open questions

- Final game name ("Getaway" is a working title); check against store names before launch.
- Final camera tilt and rotate-with-car: decided by playing the prototype.
- Portrait or landscape on phones: landscape suits portals; portrait suits one-handed phone play. Test both.
- Does a police + survivor car game already exist on Play? Deeper store check before launch.
