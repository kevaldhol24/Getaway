# Getaway (working title): Game Concept

This is the spec. Change it only with Keval's agreement, and record each change in `DECISIONS.md`.

Rewritten around **Chase mode** on 8 Dec 2026 (v0.13.2). The earlier survivor-style concept and the Heist mode
(revisions 2 and 3) are in git history (commit `96f8952`, `docs/CONCEPT.md`). Heist mode and the garage weapons are
still in the code behind Settings → Experiments, but they are not part of the game we're building unless Keval brings
them back.

Every number below lives in `src/sim/Tuning.ts` (`CHASE`, `ESCALATION`, `KIND_CHASE`, `HELI`, `TURBO`, `DRIFT`,
`CARS`, `GARAGE`, `MISSIONS`). This doc says what the game does and why; Tuning says by how much.

## Pitch

A top-down police chase for phones and web portals. You steer left and right, drift, and use turbo while your car
races from checkpoint to checkpoint. Every checkpoint makes the police angrier, and the chase only ever grows: patrol
cars, then interceptors and spike strips, armoured vans and roadblocks, and finally a helicopter. Cash from each run
buys new cars and upgrades in the garage. A run lasts a few minutes; you always want one more.

**Where it comes from:** Keval started from how *Super Retro Chase* (CrazyGames) plays: checkpoints you hold, police
with your own drift physics, impact damage, turbo. We copy its mechanics only, never its name, retro look, cars or
music, and add our own ideas on top (checkpoint kinds, escalation, missions, cars, and the plans below).

**Kill gate passed** 7 Dec 2026 on Keval's phone: "it is fun", 90 fps.

## The run

### Start

- The car starts still in open grassland. Nobody is after you yet (**quiet start**).
- You become wanted (1 star) the first time you drive into a checkpoint or ram a police car. From then on, heat rises
  by itself every second and with every checkpoint, so the pursuit never cools down.

### Checkpoints

- One at a time, 100–170 m away, with a light beam, a white arrow on the ground beside your car, the distance in the
  HUD, and a green arrow at the screen edge when it's off screen.
- The first is always **park**. After that a random kind, never the same twice running. The top line and a toast say
  what the next one wants.

| Kind | Colour | What you do |
| --- | --- | --- |
| Park | Green, 16 m | Stay inside until the bar fills (1.8 s); it drains slowly when you leave |
| Drift zone | Pink, 22 m | The bar fills only while you slide inside it |
| Smash | Orange | Ram the big crate pile in the middle: a hard hit (~90 km/h and up) collapses it at once, slower hits knock part of it off (2-3 weak hits). You bounce off it, without damage, until it falls |
| Grab | Gold | Touch the cash bag before its timer runs out (x1.5 cash); miss it and it's gone |

- A full checkpoint pays cash ($25, +$5 for each one before it this run), XP, and heat.
- **Clear areas (8 Dec 2026, v0.13.4):** no rocks or trees inside a checkpoint's circle or within 4 m of its edge
  (`CHASE.clearMargin`).

### The police

- **They drive like you:** the same drift physics, with tyre marks. 12% faster on a straight, but wider turns and
  looser slides, so a good drift shakes them off and they overshoot into rocks and each other.
- **Each car has a job** (by its id): ram you, cut you off where you'll be, or come up one side and turn in.
- **They see:** they look about 1 s ahead for rocks and take the nearest clear way, grip and brake when a rock is
  close, steer round each other, slow down to turn when you're behind them, and ease off for 0.7 s after a hit
  instead of pushing into you.
- **They come from off screen**, mostly from behind and the sides.

### Power-ups (v0.15.0)

Once you're wanted, a power-up appears about every 10 s (two out at most), 60–110 m ahead on open ground, floating
over a ring and a beam in its colour, with an edge arrow when off screen. Drive through it: it works at once, nothing
pauses. Left behind (160 m), it's gone.

| Power-up | Look | What it does |
| --- | --- | --- |
| Repair | Green kit, white cross | 35% of your health back. More likely when you're under half health; never at full |
| Boost | Blue canister | Turbo meter full, and 3 s of turbo on its own without draining it |
| Shield | Cyan gem; a bubble round the car | No damage for 5 s (blinks in the last 1.5 s) |
| Star drop | Gold star, red bar | One star less (heat back to that star's start); far-off chasers over the new limit give up. From 2 stars, rarest |

The HUD shows SHIELD / BOOST with seconds left above the turbo button.

### Escalation by stars

| Stars | Reached at (≈) | New | Police at once |
| --- | --- | --- | --- |
| 1 | First checkpoint touched | Patrol cars | 2 |
| 2 | ~50 s | More patrols | 3 |
| 3 | ~2 min | Interceptors (faster); spike strips ahead of you | 4 |
| 4 | ~3.3 min | Armoured vans (x2.4 weight, x1.4 damage, slower); roadblocks with a gap | 6 |
| 5 | ~4.8 min | A helicopter: marks a red ring where you're heading, a bomb 1.7 s later | 8 |

Rams hurt more as the stars climb: x0.3 of their damage at 1 star, 0.4, 0.55, 0.75, x1 at 5 stars (`CHASE.ramDamage`),
so a run builds from calm to chaos. Rocks and trees do half damage (`CHASE.rockDamage`).

A toast names what each new star brings.

### Damage and crashes

- Damage scales with how hard you hit (rocks, trees, police), from 3 to 18 per hit; vans hit harder. Spikes and
  roadblocks hurt too. At 0 health you're **wrecked** and the run ends.
- Cars are capsules the size of their bodies; hits are rigid-body impulses by mass with bounce. An off-centre hit spins
  a car; a hard one throws it into the air.
- **Your car never stops on a hit:** the engine keeps driving through the spin (Keval: a car stopping on a hit felt bad).
- **Only your takedowns pay:** a police wreck gives cash, combo, XP and heat only if you caused it (you hit it in the
  last 3 s, or a car you'd just hit hit it). Police crashing on their own just wreck.
- Takedowns within 3 s build a combo (more cash each).

### Driving

- **Steering:** hold the left or right half of the screen, or A/D / arrows. The car always drives forward; no brake.
- **Drift:** holding a side breaks traction; the tail slides out and the car turns a full loop in ~3.5 s on a ~20 m
  circle, losing ~20% speed (24 → ~19 m/s). Let go and it straightens in ~0.2 s. Sliding refills turbo faster.
- **Turbo:** hold X / Space or the TURBO button; a meter drains while held and refills after.
- **Speed:** top speed 24 m/s, shown as ~125 km/h on the arcade speedometer (turbo ~180).

### Camera

- Turns with the car, 45° tilt, far zoom, landscape (Keval's pick at the kill gate; landscape only, locked 8 Dec 2026). Zoom eases in when slow and out
  at speed and with turbo. Tilt, rotation and zoom stay in Settings.

## Between runs: the garage

- **Results screen:** time, checkpoints, police wrecked, most wanted, best combo, cash banked, score, missions done.
- **Missions:** three at a time (wreck N police, clear N checkpoints / drift zones / smash / grabs, reach N stars,
  survive N s, xN combo, bank $N in a run). Done ones pay and are replaced; harder every three done.
- **Cars** (11 Dec 2026: unlock at a player level, then bought): Getaway (start), Cabbie L2 $650, Zippy L4 $1,450,
  Mule L7 $2,550, Brute L11 $4,000, Hauler L15 $5,600, Bolt L19 $8,000, Rhino L25 $11,200, Comet L30 $15,200, each
  with its own speed, acceleration, turning, health and weight.
- **Worlds:** unlock at a level, then bought: Autumn L3 $400, Beach L4 $800, Desert L6 $1,300, Junkyard L8 $1,750,
  Snow L10 $2,400, Frozen Lake L12 $3,050, Moon L14 $3,850, Volcano L16 $4,800.
- **Upgrades** (per car, 5 levels each): engine, tyres, turbo refill, max health, armour.
- **Level rewards (11 Dec 2026):** each level above 1 adds 5% to a run's cash (shown on the results), and every
  level-up pays $100 + $25 x the new level, so levels keep paying after the last world. Missions pay $90-135 x tier.
- **Player level and XP (v0.16.0):** every run fills the level bar: 10 XP a checkpoint (+2 per star you have), 4 a
  takedown, 2 per 10 s survived, 5 per new star reached. Level 2 at 60 XP, each next level 75 more (police Elite
  around run 40). The results show the XP earned.
- **Police skill follows your level:** from level 1 (Rookie) to level 12 (Elite, the police as tuned before) they get
  faster (x0.9 → x1), turn better (x0.82 → x1), aim further ahead to cut you off (x0.35 → x1) and ram harder
  (x0.6 → x1 damage). Ranks: Rookie (levels 1–3), Trained (4–6), Veteran (7–9), Elite (10+), shown beside the level
  in the garage, and on the results when they go up. Stars still bring more police at every level.
- Settings → Progress: reset purchases (full refund) or start over.
- **Pace (v0.47.0, Keval 11 Dec 2026: 7-8 hours at a smooth pace; set with `npm run economy`):** all cars and worlds
  after ~7.5-8 h of play (~155 runs of ~2.7 min); every upgrade on every car too ~9 h. Something new every 1-3 runs
  at first, every 5-10 mid-game, ~20-30 runs for the last cars (Rhino ~run 120, Comet ~155). A run earns ~$250 at
  first, ~$400-500 late (level bonus), plus missions.

## Planned (Keval, 8 Dec 2026)

Ideas agreed in direction, to build one at a time after the refactor. Order and details are in `ROADMAP.md`; each
gets its own decision row when it's built.

- **A real garage:** the car standing on a turntable, rotating; pick a car and upgrade it there, instead of the
  current list.
- **Graphics pass:** proper lighting, shadows, better car models.
- **Worlds:** snowy, desert and more, each with its own ground, obstacles and feel.
- **Slow motion when busted.**
- **Sound, last:** only once the concept and content are right.

## Fairness rules

- Every helicopter bomb is marked on the ground before it lands; nothing unmarked hits you.
- Nothing kills from full health in one hit.
- Police never spawn on screen; checkpoints and nearby chasers off screen get edge arrows.
- No ads during a run, ever.

## Art, audio and feel

- **Now:** code-made chunky low-poly cars, rocks and trees; flat bright colours; blob shadows; one grassland.
- **Direction:** readability first: cars, police kinds, checkpoints and warning rings must read at a glance on a small
  screen. One warning colour (red) for things that will hurt you. Cartoony crashes; police cars spin out and pop into
  scrap; no people shown or hurt (Everyone rating, portal-friendly).
- **Sources:** code-made models or CC0 packs (Kenney) first; Synty (`kevaldhol24/Game-assets`, licence forbids
  redistribution) only when the game needs it.
- **Not** voxel or isometric (that's Smashy Road's look).
- **Feel today:** screen shake (can be turned off), sparks on big hits, tyre marks and smoke, speed-following zoom.
- **Audio (last):** engine rising with speed, tyre squeal, sirens louder with stars, crashes, helicopter rotor, a chase
  track that intensifies with stars, a calmer garage theme. All CC0 or licensed, listed in `public/CREDITS.txt` and
  in the game under Settings → Credits.
- **First run (v0.50.0):** the very first run teaches the controls on an empty field: the world slows and a thumb
  shows where to press (right half, then left half, then both halves together); each press brings full speed back, 2 s apart. Then
  the checkpoints, rocks and trees start in the same run. Shown once; Settings → Game → Controls tutorial replays it.

## Platforms and money

- Google Play (Android, via Capacitor) and the web portals (CrazyGames, Playgama, Poki) from one codebase.
- Free with ads: rewarded revive (once a run) and double cash on the results screen; interstitials only between runs,
  never before the session's first run; the portal or Play SDK paces them. No ads during a run.
- Everything can be earned by playing. Cash is the only currency. No in-app purchases in v1.

## Tech plan

Three.js + TypeScript + Vite, reusing Fart Rafting's proven pieces (see `REUSE.md`).

- **Sim apart from view:** game rules in plain TypeScript (`src/sim/`) at a fixed 60 steps/s, seeded, no Three.js or
  DOM, so they run in Node for bot runs. Views (`src/world/`, `src/ui/`) only read sim state.
- **Rendering:** instanced meshes for repeated things, matte materials, no post-processing. The graphics pass may add
  real lighting and shadows only within the budget below, measured on Keval's phone with `?stats`.
- **World:** 60 × 60 m chunks generated from the seed around the car.
- **Testing:** Keval plays every build on his phone and PC and gives feedback; that loop is how the game gets polished.
  No unit tests. Bot runs (`npm run sim`) and the sim fingerprint (`npm run fingerprint`) are tools for tuning and
  for safe refactors.

Performance budget (mid-range Android phone):

| Measure | Target |
| --- | --- |
| Frame rate | 60 fps, never under 45 at 5 stars |
| Draw calls | Under 100 |
| First load (web) | Under 10 MB zipped |
| Run start | Under 2 s from tapping Drive |

## Scope

### v1 (store release)

- Chase mode with the four checkpoint kinds, escalation to 5 stars, missions, 5+ cars and upgrades.
- The Planned list above, except anything Keval moves to Later.
- Rewarded ads and between-run interstitials; Play Store, CrazyGames and Playgama builds.

### Later (only if v1 does well)

Daily challenge (same seed for everyone, leaderboard), more worlds and cars through updates, achievements, Play Games
leaderboards. Heist mode and weapons, if Keval wants them back.

### Cut

Online multiplayer; roads, cities and traffic; premium currency, loot boxes, gacha; realistic damage models.

## Open questions

- ~~Final name~~ Hightail (11 Dec 2026, store title "Hightail: Police Chase").
