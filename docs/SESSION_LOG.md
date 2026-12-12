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

## 2026-12-12: Tutorial third step = both sides (v0.50.2)

- Keval: "both thumbs" meant the left and right halves together, not the turbo buttons. The third hint now shows a
  thumb on each half ("Hold both sides, to drive straight") and passes on a fresh hold of both. Keval: slow motion fixed.
- Build: PR at Keval's ask to merge.

## 2026-12-12: Smooth tutorial slow motion, turbo step fix (v0.50.1)

- Keval: slow motion looked like lag, and the both-thumbs (turbo) step didn't show. Slow motion now keeps 60 sim
  steps a second, each a shorter slice of game time (`step(run, STEP * scale)` in main.ts) instead of fewer steps.
  Each hint now needs a fresh press (`Tutorial.armed`): a thumb already resting on turbo skipped the turbo step unseen.
- Build: merged to main at Keval's ask.
- Pick up here: Keval tries the tutorial again (Settings → Game → Show again).

## 2026-12-12: First-run tutorial and credits (v0.50.0)

- Done: first-run controls tutorial (`src/sim/tutorial.ts`, view `src/ui/tutorialHint.ts`). The first run starts on
  an empty field; after 1.4 s the world slows to 12% and a thumb pulses on the right half ("Hold right side"); a press
  brings full speed back, 2 s later the left half, 2 s later thumbs on both turbo buttons. Then chunks more than 75 m
  away are made again with rocks, trees, pebbles and ramps (none pop up in view) and the first checkpoint appears.
  No lakes in that run. Saved as `Profile.tutorial` once finished (quitting mid-way shows it again); Settings → Game →
  Controls tutorial "Show again". `run.tutorial.scale` is how fast main.ts steps the sim. Fingerprint unchanged
  (5fe5b1c8...), tutorial is off in the bots.
- Also: Settings → Credits tab with every third-party track, sound, model and font (`src/legal/credits.ts`).
- Decided: "both thumbs" = the two turbo buttons; lakes off in the tutorial run (DECISIONS).
- Unfinished: nobody has tried it on a phone yet. With `?exp` the pause menu has 7 tabs and the last one may sit low.
- Build: PR on branch claude/project-thread-9yf51v.
- Pick up here: Keval tries the first run on his phone (every existing save sees the tutorial once).

## 2026-12-11: Sound board 3 picks and garage music (still v0.49.0)

- Done: sound board 3 (https://claude.ai/artifact/5xYFEgU7EdrvmcfjgPX6j7; script in
  /mnt/project-files/getaway/sound-board-3/) had the remaining code-made sounds, each row starting with the one in
  the game, plus 14 garage tracks. Keval's picks, now in the game: siren "Siren mix C" (Sirens and Alarm Noise, 20-29.5 s,
  looped), crate "Wood crack D", pebble bump "Rock hit", level-up "Glass bell", new checkpoint "Lap" (Stunt Rally,
  CC-BY-SA 3.0, credited), garage music "Lunar Strings" (cut to 4 min, crossfades into its own start; starts on the
  first tap). He kept the code-made spikes, star up/down, busted, jump, shield block and turbo. Second siren now starts
  4.7 s later (half the new loop).
- Also (Keval): Settings → Sound has volume sliders (0-100, 0 = off) instead of Off/Low/Mid/High, with separate
  sliders for music, sound effects, police sirens (own bus) and police radio (own bus; 0 replaces the on/off switch).
  Old saves carry over (Low 40, Mid 75, High 100; radio off = 0). Sliders change the sound while dragged.
- Decided: those picks (DECISIONS).
- Unfinished: nothing known; nobody has heard it in a run yet.
- Build: PR 22 on branch claude/project-thread-2nw4sm, not merged.
- Pick up here: Keval's OK to put v0.49.0 live, then his ears on it.

## 2026-12-11: Recorded sounds and music, police radio (v0.49.0)

- Done: Keval disliked every code-made sound (sound board 1). Allowed kenney.nl, opengameart.org, pixabay.com and
  cdn.pixabay.com in the cloud environment; Kenney and Pixabay still answer bots with 403 (a browser user agent is not
  allowed), so everything comes from OpenGameArt (CC0 or CC-BY). Sound board 2 (https://claude.ai/artifact/14UWQd6dg6HXMCdhnjK5kW;
  build script and source list in /mnt/project-files/getaway/sound-board-2/) and Keval's picks: tap Kenney click 1
  (settings switches UI click 1), buy Coin 3 / upgrade Confirm 1, drift Tyre squeal loop, crash Car crash, hit Metal
  hit, takedown Crash + retro blast, power-up Power up 4 (one sound, pitch per kind), splash Splash 1, engines Racing
  loops 1/2/4 (light, middle, heavy cars), helicopter. Chase music: Chase!, Cyber Runner, Vice Police as a playlist
  (streamed, a different one each run, crossfade), muffled before you're wanted and brighter and louder by stars.
  No garage music (none liked). New: police radio chatter (src/audio/radio.ts, lines made by tools/make-radio.sh with
  eSpeak NG + MBROLA voices through a radio filter) on wanted, each new star, some takedowns, losing you, busted and
  drowned; music ducks under it; Settings → Sound → Police radio. `tools/import-sounds.py` makes the recorded files.
- Decided: recorded sounds from OpenGameArt; playlist instead of stems; garage silent for now; radio chatter (DECISIONS).
- Unfinished: siren, turbo, crates, spikes, stars, busted, bumps, jumps, level-up are still code-made (not on board 2);
  garage music still to find; the radio voice is a computer voice.
- Build: PR on branch claude/project-thread-2nw4sm.
- Pick up here: Keval's ears on v0.49.0; then the rest of the code-made sounds and garage music.

## 2026-12-11: Tune-up only for cars you own (v0.48.1)

- Done: the garage's Tune-up step tuned the car you drive while the turntable still showed the car you were looking
  at, so a car you hadn't bought looked tunable (Keval). Now going to Tune-up or World with an owned car on the
  turntable makes it the car you drive; with a car not bought, the turntable goes back to the car you drive.
- Decided: in DECISIONS.md. Keval also asked what the trophy chip by the cash is: your best score (unchanged).
- Build: v0.48.1 on main.
- Pick up here: Keval's feedback on the v0.47.0 pace.

## 2026-12-11: Name Hightail and app icon (v0.48.0)

- Done: checked store/web clashes for a final name ("Getaway" is crowded: Reckless Getaway 2, Getaway Racer, Highway
  Getaway, Last Getaway on CrazyGames). Shortlist Hightail / Siren Rush / Floor It / Skid & Seek; Keval picked
  **Hightail** (store title "Hightail: Police Chase"). Renamed the page title, loading screen, rotate cover and web
  manifest. Icon: three rounds of concepts (project files `getaway/name-icon/`, A-K); Keval picked **I** (A's night
  drift + E's big hero car): the orange Getaway car (real Kenney model, black outline) front three-quarter on charcoal
  with skid marks and a red and a blue police glow. Built: Android launcher icons in `tools/android/res/` (legacy,
  round, adaptive foreground/background for every density; `tools/android/patch.mjs` copies them in), web icons in
  `public/icons/` (favicon 32, apple-touch 180, 192, 512, maskable 512), manifest and both HTML pages point to them;
  `public/favicon.svg` removed. Play Store 512 and a 1024 master in project files `getaway/name-icon/final/`.
- Decided: name Hightail; icon I (in DECISIONS.md). The starter car keeps the name "Getaway"; repo name stays.
- Unfinished / broken: icon sources are made by a scratch page (render the Kenney car with three.js, compose in
  HTML, screenshot); not committed. Not yet seen in an Android build.
- Build: PR on branch claude/project-thread-jjl2ku, live once merged.
- Pick up here: check the icon on the first Android release build.

## 2026-12-11: Economy and progression pass (v0.47.0)

- Done: reviewed the economy with bot careers (4 x 150 runs): flat income, worlds and cars on one wallet, Brute ~run 98,
  Rhino and Comet never in 150 runs (~9 h for all cars + worlds), levels pointless after 16. New: `LEVEL_REWARD` in
  Tuning (+5% run cash per level, level-up $100 + $25 x level, banked in `bankRun`); `CARS[].level` (unlock then buy,
  `carReached`, `pickCar` refuses below it; owned cars stay); new car and world prices; missions x1.5. Garage shows a
  locked car's level (tag + "Level N · $price"); results show "Level N bonus +$X · Level-up +$Y" and one "New to buy"
  line for cars and worlds; cash banked includes both. Telemetry `earn` k=level. Admin knobs: LEVEL_REWARD, car levels,
  world prices. `npm run economy` now buys worlds as they open, respects car levels and prints hours to own everything.
- Decided: 7-8 hours for every car and world, smooth pace (Keval). In DECISIONS.md.
- Unfinished / broken: the new admin knobs show once the ops Worker is redeployed (push main to `deploy/ops`).
  Pace is the bot's; check it against Keval's own play and telemetry (`earn`, `level_up`).
- Build: v0.47.0 on main (GitHub Pages). Screens: /mnt/project-files/getaway/v0.47/.
- Pick up here: Keval's feedback on the pace; sound is the next step after the launch items.

## 2026-12-11: Privacy policy in game and on the web (v0.46.0)

- Done: privacy policy for the store and portals. Text in `src/legal/privacy.ts` (true to what the game does:
  local saves, anonymous stats with the exact fields, 120-day keep, Cloudflare + GitHub Pages see IPs but we don't
  keep them, no ads or purchases yet, game sites' own policies, children, contact). Shown in Settings → Privacy (new
  tab, with the stats ID and a two-tap Delete my stats) and at `privacy.html`, a second Vite page filled in at build
  time (`vite.config.ts`), so it's plain HTML. Ops Worker: `POST /forget` deletes one install's events if the key
  matches; `Telemetry.forget()` calls it and drops the local id. Name, studio, contact email in `src/core/brand.ts`.
- Decided: one policy text for game and page; players can delete their stats (in DECISIONS.md).
- Unfinished / broken: `CONTACT_EMAIL` in brand.ts is empty until Keval gives the address (the policy then says to write through the store page or game site). Name set to Hightail. The Worker needs a
  push to `deploy/ops` for Delete my stats to work (until then it says "No connection: try later"). Not checked
  against the live Worker (this cloud session can't reach it).
- Build: PR on branch claude/project-thread-w0n1qq, live once merged.
- Pick up here: contact email, then deploy/ops; when ads come, update the policy first.
## 2026-12-11: Signed Android release pipeline (Capacitor)

- Done: Capacitor 9 Android app, made fresh in CI (`android/` git-ignored; settings in `capacitor.config.json` and
  `tools/android/patch.mjs`): app id `com.kditlabs.hightail`, name Hightail, landscape lock (sensorLandscape), full
  screen with bars hidden, under the notch, screen awake, charcoal launch screen, versionCode from the version
  (0.45.0 → 4500). `.github/workflows/android-release.yml`: push to `release` (or run by hand) → signed APK + AAB, a
  GitHub Release "Android vX.Y.Z"; without the secrets a debug APK + unsigned AAB. The web build skips its own
  full-screen request inside the app. Checked in CI with a throwaway key: signed build OK in ~4 min, APK 3.9 MB,
  AAB 4.2 MB. Upload key made (PKCS12, alias `upload`) and handed to Keval privately to paste as 4 repo secrets.
  How-to: `docs/ANDROID.md`.
- Decided: app id `com.kditlabs.hightail` (name Hightail); Claude made the upload key, Keval pastes the secrets
  (in DECISIONS.md).
- Unfinished / broken: not yet installed on a phone; app icon is Capacitor's default until `tools/android/res/`
  gets the icon; the web title/manifest still say Getaway (name thread).
- Build: none yet; first one after the PR merges, Keval adds the secrets and `main` is pushed to `release`.
- Pick up here: after the secrets are in, push `main` to `release`, give Keval the Release link, he installs the APK.

## 2026-12-10: Claim missions in the garage (v0.45.0)

- Done: Keval: mission completion shouldn't show on the results screen; show it in the missions panel with a Claim
  button. A finished mission now stays on the list (it stops counting), shows "Claim $N", and only pays when claimed
  (`claimMission` in garage.ts); a new mission of another kind takes its slot. The Missions badge counts missions
  ready to claim (no badge when none). Results screen no longer lists missions. Economy bot claims after every run
  (SAVE=8: Bolt ~run 57, as before). Fingerprint unchanged.
- Decided: missions pay on Claim in the garage (in DECISIONS.md).
- Unfinished / broken: nothing known.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's next list.
## 2026-12-10: Sound board with variants (no game change)

- Done: Keval likes the sounds but wants to hear everything without playing, and to refine the UI taps, drift squeal,
  crashes and hits, power-ups and the garage music, plus more run music variants. New `tools/make-board.ts` builds a
  sound board page (`tools/board.html`) with every sound and track in the game and new variants made in
  `tools/audio/sfxVariants.ts` and `tools/audio/musicVariants.ts`: chase B "Night run" (140 bpm, D minor) and C
  "Breakout" (112 bpm breakbeat, E minor), both in the same 4 stems; garage B "Lo-fi" and C "Night garage"; 3-4
  variants each for tap, buy, drift squeal, crash, hit, takedown and the four power-ups. Picks are saved on the page and
  copied as text. Published as an artifact: https://claude.ai/artifact/6uq3P5L8FJtMh2g1m2uXMn
- Unfinished: Keval's picks; then wire the chosen ones into tools/audio/sfx.ts / music.ts and `npm run audio`.
- Build: none (game unchanged).
- Pick up here: Keval's picks from the board.

## 2026-12-10: Music and sound effects, first pass (v0.44.0)

- Done: Keval asked for music; started the audio pass. Tried fetching Kenney's CC0 sound packs through the
  fetch-assets workflow: kenney.nl now answers the runner with 403, so the workflow was put back as it was and
  everything is made in code instead. `tools/make-audio.ts` (`npm run audio`, needs ffmpeg) with `tools/audio/`
  (dsp, instruments, music, sfx) writes 25 one-shots, 5 loops and the music into `public/audio/` (~1.9 MB MP3) plus
  `audio.json` (loop lengths; loops carry 0.25 s extra so they loop exactly whether or not the browser trims the MP3
  lead-in; Chrome trims). Game side `src/audio/`: `Sound.ts` (one AudioContext, music and sound buses, limiter,
  unlock on first tap, suspend when hidden, loads after the garage shows), `music.ts` (garage track; chase track in 4
  stems by stars, muffled before you're wanted and when paused), `runSounds.ts` (engine with pretend gears, tyre
  squeal by slide, turbo, the two nearest sirens louder as they close, helicopter rotor, one-shots for sim events,
  panned by screen side). Button taps, buy and level-up sounds. Settings → Sound: Music and Sound effects
  Off/Low/Mid/High (defaults Mid/High).
- Decided: audio made in code, stems by stars (in DECISIONS.md).
- Unfinished / broken: nobody has listened yet (no speakers in the cloud); levels and the sounds themselves need
  Keval's ears. No sound for lava vs water (both splash).
- Build: PR on branch claude/project-thread-2nw4sm, live once merged.
- Pick up here: Keval's verdict on the music and each sound; tune levels in `src/audio/music.ts` (MUSIC) and
  `src/audio/runSounds.ts` (SFX), or the sounds in `tools/audio/` then `npm run audio`.
## 2026-12-10: Ramp crashes, air bonus, buy worlds, HUD tidy, screen awake (v0.43.0)

- Done (Keval's list):
  - Ramps are solid when you don't drive up them (from the back, the side, or bounced backwards): two circles along
    the raised part, hurt like a rock; police wreck on them. A slow car going up the slope only bumps. Taking off
    also needs the car facing up the ramp.
  - Air bonus (`src/sim/air.ts`, AIR in Tuning): every flight of 0.6 s+ pays $6 a second, max $12, on landing,
    counted at world gravity (the Moon pays per Earth second). Flights from hitting a rock, tree or ramp wall pay
    nothing (`Run.airVoid`). Toast "Big air! +$N" / "Huge air!". A full-speed ramp jump pays ~$4.
  - The arrow by the car says what the checkpoint is: "PARK · 87 m".
  - Screen stays awake (`src/core/wakeLock.ts`, Screen Wake Lock API, asked again on every tap and when the page
    comes back).
  - Speed: no bar, KM/H on the same line as the number.
  - Worlds: reach the level, then buy (WORLDS.price: Autumn 300, Beach 600, Desert 1000, Junkyard 1500, Snow 2200,
    Frozen Lake 3000, Moon 4000, Volcano 5000; Green Hills free). `Profile.worlds`, `worldReached`, `buyWorld`;
    Buy in the bottom bar on the World step; the card shows the price once reached. Old saves keep every world
    they had reached. Refund sells worlds back too.
- Sim (30 runs): grass 3.0 min $183, Junkyard 3.2 min, Moon 3.8 min $196 (was $328 before gravity scaling).
  Fingerprint changed (air bonus adds cash): new hash 5fe5b1c8.
- Unfinished / broken: the economy bot doesn't buy worlds, so world prices aren't in its timeline; wake lock is not
  in every browser (older iPhones).
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's check of world prices (whether they feel "a little hard").

## 2026-12-10: All nine worlds final (v0.42.0)

- Done: Keval: "all worlds are final, move them off the experiment". Frozen Lake, Volcano, Sunny Beach and Junkyard
  are regular worlds, slotted between the existing ones so earlier unlocks don't move: Green Hills 1, Autumn 3,
  Beach 4, Desert 6, Junkyard 8, Snow 10, Frozen Lake 12, Moon 14, Volcano 16. EXPERIMENT_WORLDS is empty; the
  Trial worlds switch stays for future trials. Grass fingerprint unchanged.
- Decided: the four trial worlds are kept, with those levels (in DECISIONS.md).
- Unfinished / broken: levels 4-16 come every 2 levels; check with Keval that Volcano at 16 isn't too far off.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's call on the handbrake; then jump rewards, Android pipeline or ads (offered 10 Dec).

## 2026-12-10: Handbrake experiment (v0.41.0)

- Done: Keval asked about a brake. Agreed a handbrake that never stops the car: hold both sides of the screen (or
  both steering keys, or S / down) and the car slows to half its top speed (HANDBRAKE.speed 0.5) at the engine's
  braking rate (24 to 12 m/s in 0.5 s, back to full in ~0.6 s); no turbo while held. Experiment, off for players:
  Settings → Experiments → Handbrake (`?exp`), `RunOptions.handbrake`, `Run.brake`, `Input.brake()`. Before, both
  sides held just drove straight. Bot doesn't brake; grass fingerprint unchanged.
- Decided: a handbrake (slow down, never stop) as an experiment, not a full brake (in DECISIONS.md).
- Unfinished / broken: no brake lights or skid marks while braking yet; with touch you can't steer while braking
  (both thumbs are down), so it's for straight-line slowing.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's feel check; keep or drop, maybe brake lights. Still waiting: his pick of trial worlds.

## 2026-12-10: Beach and Junkyard on trial, jump ramps (v0.40.0)

- Done: Keval: "lets do next worlds". Two more trial worlds behind Experiments → Trial worlds (`?exp`, level 1 while
  on trial). Sunny Beach: pale sand, palms, bleached rocks, much more water (new `WORLDS.lakes`: lake noise level,
  0.6 vs 0.74, so the sea is everywhere; `lakeBed` takes it). Junkyard: dull dirt, piles of crushed rusty cars and
  tyre stacks built from Car Kit models (`junk:` names in worlds.ts, `junkModel` in kenney.ts), no water, and jump
  ramps: new mechanic `src/sim/ramps.ts` (RAMPS in Tuning, `WORLDS.ramps` per chunk, own seed). Drive up a ramp
  faster than 8 m/s and the car rides it and leaves the lip flying (0.32 x speed up, max 10 m/s: ~15 m at full
  speed); police fly off them too; slow, sideways or backwards you just roll over. "Big air!" toast. Card pictures
  in public/worlds/. Sim (30 runs): Beach 3.4 min (bot sim has no lakes), Junkyard 3.1 min with 5-10 s air per run.
  Grass fingerprint unchanged.
- Decided: Beach and Junkyard as trial worlds; ramps as a world feature (in DECISIONS.md).
- Unfinished / broken: no reward for jumps yet (toast only); real unlock levels for the four trial worlds.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on Beach and Junkyard; then unlock levels for the kept trial worlds.

## 2026-12-10: Frozen Lake slides; checkpoint arrow shows on ice and snow (v0.39.1)

- Done: Keval tried the trial worlds: Volcano is good; on Frozen Lake the checkpoint arrow was invisible and the ice
  didn't feel slippery. Found that world grip scaled the turn rate as well as the sideways grip, so lower grip made
  steering weak rather than slidey. New `WORLDS.slide` (default 1) cuts only the sideways grip; ice is now grip 0.9
  (turns nearly normally) and slide 0.45 (sideways grip ~0.4 of normal, was 0.65). Police on ice get the square root
  of it (~0.67). The arrow takes a per-world colour (`WorldLook.pointer`): charcoal on snow and ice, white elsewhere.
  Sim (30 runs): slide 0.3 left the bot unable to park; 0.45 median 4.1 min, 3 checkpoints. Grass fingerprint unchanged.
- Decided: ice slides through a separate sideways-grip factor, not lower world grip (in DECISIONS.md).
- Unfinished / broken: unlock levels for Frozen Lake and Volcano still to set once Keval keeps them.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's feel check of the ice; then unlock levels and the next world.

## 2026-12-10: Frozen Lake and Volcano on trial (v0.39.0)

- Done: Keval: "lets build new worlds". Two trial worlds behind Settings → Experiments → Trial worlds (`?exp`; off and
  locked for players; open from level 1 while on trial). Frozen Lake: all ice (grip 0.65; 0.55 left the bot unable to
  reach any checkpoint), snow drifts as patches, icy boulders, snowy pines, no lakes. Volcano: dark basalt with ember
  spots, lava lakes (WORLDS.lava: same rule as water, glowing orange surface, fiery splash, "Burned" / "Drove into
  lava"), burnt stumps (Nature Kit stump_old / stump_oldTall added), dark rocks, ash dust. Card pictures in
  public/worlds/. `?dev` gained `__inWater(x, z)`. Sim (30 runs, no lakes in the bot sim): Frozen Lake median 4.5
  min with more self-wrecks; Volcano 3.0 min (same as grass). Grass fingerprint unchanged.
- Unfinished / broken: real unlock levels for both once Keval keeps them; snow and ice feel close (0.75 vs 0.65 grip).
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the two; next world ideas: beach, night city (needs a city kit), junkyard (ramps).

## 2026-12-10: Calm camera on spins; the Moon is a real world (v0.38.0)

- Done: Keval: the turning camera whirled with the car when a hit spun it. Now the camera holds its angle while your
  car is spun out or in the air, then swings back gently (at most 1.6 rad/s for 1.2 s; `CAM` in View.ts). Keval kept
  the Moon ("we'll move forward with this"): it's world 5 for everyone, unlocking at level 14; its Experiments switch
  is gone (`EXPERIMENT_WORLDS` is empty, the mechanism stays for the next one). Fingerprint unchanged.
- Decided: Moon kept, level 14; camera holds during spins and flights (DECISIONS).
- Unfinished / broken: the camera feel is only checked in screenshots; craters still only looks.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the camera; ops Worker when the secrets arrive.

## 2026-12-10: Moon world experiment (v0.37.0)

- Done: Keval's idea: a Moon world with low gravity. Behind Settings → Experiments → Moon world (`?exp`; off and locked
  for players). Worlds now have `gravity`, `lift` and `water` (Tuning WORLDS); the crash code reads them per step
  (`worldPhysics` in collide.ts), so you and police float after hard hits (gravity x0.3, lift x1.5). Moon look: grey
  dust, grey boulders, craters for ground patches (`craterGeometry`), black sky, no trees, plants or lakes; grip 0.85.
  The helicopter is a police lander there (`landerGeometry`, thruster flame, "Lander!" toast); same behaviour. Garage
  card picture `public/worlds/moon.jpg` (game capture). Open from level 1 while on trial. `npm run sim` gained `WORLD=`
  and prints air time. Sim (30 runs): grass unchanged (fingerprint same); moon median 3.8 min, ~40 s of your car in the
  air per run, police ~20 s.
- Unfinished / broken: craters are only looks (no slowdown); no Earth in the sky (the camera barely sees the sky).
  Floating may be too frequent (lift 1.5): tune `WORLDS.moon.lift` / `gravity` after Keval plays.
- Build: PR on branch claude/project-thread-9j3x02, live once merged; Keval opens the game with `?exp` and turns Moon on.
- Pick up here: Keval's verdict on the Moon (keep, tune, or drop); then a late unlock level if it stays.

## 2026-12-10: Upgrades per car (v0.36.0)

- Done: Keval: upgrades were shared by every car; now each car keeps its own levels (`Profile.upgrades`, `partsOf`).
  Upgrade prices are the old ones times the car's `tune` factor (Getaway 0.35 ... Comet 0.8), so cheap cars are cheap
  to tune. Old saves: every owned car gets the levels you had. Tune-up names the car ("ZIPPY · ENGINE · LV 2/5").
  Economy sim, 4 careers x 130 runs: something to buy every ~1.1-2 runs throughout. A bot that maxes each car before
  the next: Cabbie ~4, Zippy ~10, Mule ~22, Brute ~39, Hauler ~66, Bolt ~91, Rhino/Comet after 130. A bot that buys the
  next car sooner (`SAVE=8`): Cabbie ~2, Zippy ~6, Mule ~11, Brute ~21, Hauler ~40, Bolt ~61, Rhino ~101, Comet ~127.
  `tools/economy-sim.ts` gained `SAVE=n`. Sim untouched (fingerprint unaffected).
- Decided: per-car upgrades with price factors (DECISIONS).
- Unfinished / broken: Rhino and Comet now come late (~100+ runs); lower their prices if that feels too slow.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the pace; ops Worker when the secrets arrive.

## 2026-12-10: Four new cars (v0.35.0)

- Done: Keval asked for more Kenney cars ("based on your thoughts"). Added four from the Car Kit we already had
  (models copied to public/models/car-kit): Cabbie (taxi, $450, a touch quicker than the Getaway), Mule (pickup,
  $1,300, tough and heavy), Hauler (delivery truck, $3,000, slow and very tough), Comet (open-wheel racer, $9,000, the
  fastest and sharpest, fragile). Nine cars now, in price order. Economy sim (6 careers x 90 runs): Cabbie ~run 4,
  Zippy ~10, Mule ~15, Brute ~24, Hauler ~42, Bolt ~58, Rhino ~70, Comet ~82; a purchase every ~1.6 runs early,
  ~3 runs mid-career. Median run 2.9 min.
- Decided: the four cars and prices (DECISIONS).
- Unfinished / broken: other unused kit vehicles (suv, truck-flat, delivery-flat, ambulance, firetruck, garbage truck,
  tractors, karts) left out; the driving feel of the new cars is untested on a phone.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the new cars; ops Worker when the secrets arrive.

## 2026-12-10: Shield dome (v0.34.0)

- Done: Keval: v0.33.0 holds a steady 60 fps with the new smoke and flame; asked to redesign the shield bubble. It was a
  flat additive cyan sphere that washed the car out. Now an energy dome (`src/world/shield.ts`): clear in the middle so
  the car reads, a cyan rim on the outline, a faint turning lattice, a band of light sweeping up, a ring on the ground.
  A blocked hit makes it flare and swell; in the last 1.5 s it flickers out instead of blinking. View only.
- Unfinished / broken: checked in headless screenshots only; the hit flare not seen in a screenshot.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the shield; ops Worker when the secrets arrive.

## 2026-12-10: Experiments locked, drift smoke and turbo flame (v0.33.0)

- Done: Keval locked the experiments: Chase, drift steering on, lakes on, pebbles on, new car models, roof gun off.
  These now always apply and the Experiments tab is gone from Settings (`?exp` in the URL brings it back and lets the
  saved switches through; no code removed, so Heist and garage weapons are simply unreachable). Effects reworked: drift
  smoke from the rear wheels while sliding (a pale tint of the world's dust) and a yellow-orange turbo flame from the
  exhaust, both as soft round sprites that face the camera, drawn from fixed buffers in one draw call each (the old
  ones were up to 400 lit cubes). Low graphics halves them. Keval reported a steady ~60 fps on High before this.
- Decided: experiments locked; cloud save will be Google Play Games services, after the Play release; the launch phase
  (icons, screenshots, trailer) waits; ops secrets come from Keval (all in DECISIONS).
- Unfinished / broken: effects checked only in headless screenshots; frame rate with them needs Keval's `?stats` check.
- Build: PR on branch claude/project-thread-9j3x02, live once merged.
- Pick up here: Keval's verdict on the smoke and flame (size, strength, fps); ops Worker when the secrets arrive.

## 2026-12-10: Pebbles retuned, garage car centred (v0.32.2)

- Done: Keval: pebbles were oversized (drawn ~1.5-2.6 m wide while the hit circle was ~0.5 m, so the car looked like
  it drove through them), too many, and the bump did almost nothing (only the nose turned; the drift kept the car's
  travel). Now 4-7 per chunk (was 10-16), drawn 0.5-0.8 m with a hit circle that matches, and a bump turns the car's
  nose and travel together up to ~4 degrees and loses 3% speed. Garage car step: the car now sits centred between the
  prev and next arrows. Sim: median chase run 3.02 min (baseline 3.0), so balance is unchanged. Fingerprint changes
  (pebbles are on by default).
- Decided: pebble tuning above (DECISIONS).
- Unfinished / broken: the pebble feel is only checked by numbers; Keval to judge it on his phone.
- Build: PR on branch claude/project-thread-9j3x02 (with v0.32.1), live once merged.
- Pick up here: Keval's verdict on the pebbles; then the next ROADMAP item.

## 2026-12-10: Buy button off the stats (v0.32.1)

- Done: Keval: in the garage the Buy button (under the car's stats) overlapped Missions. Buy / Select now sits in the
  bottom bar next to Missions. Checked at 844x390, 740x360, 1024x768. Everything else in v0.32.0 he called perfect.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.32.1)
- Pick up here: next ROADMAP item (deploy the ops Worker, frame rate check, privacy policy, Android build).

## 2026-12-10: Night Shift look for every screen (v0.32.0)

- Done: Keval found the Neon Street look "AI slop", not professional. Three restrained directions went on a design
  canvas (light Pit Board, dark Night Shift, cartoon Toy Box); he picked Night Shift and asked to see every screen "like
  a game, not a website". Mock-ups of all screens with real game captures behind them, his comments applied, then built:
  charcoal plates, one police-tape yellow, white values, grey labels, parallelogram chips and buttons with a press edge,
  Saira Condensed (bundled, OFL) instead of Russo One, no glows. Garage: new dark showroom scene (grey turntable, light
  pool painted into the floor, slatted wall); Car step = name, class, stats with the number right by its bar, Buy/Select,
  arrows either side of the car (car smaller and right of middle); Tune-up = parts list, the picked part's now → next
  and Upgrade, the car slides to the right; World = picture carousel; Missions = a sheet from the right. HUD: dark plates
  in the corners, BUSTING moved to the top middle (Keval), speedometer moved under the goal chip, turbo rings yellow.
  Results: cause chip + title + tiles left, cash / score / XP right. Pause: tabs (Camera, Game, Experiments, Progress).
  Loading and rotate screens restyled. Every screen scales with the device: `--fit` (src/core/fit.ts) = min(h/390,
  w/844) clamped 0.8-2.2, applied with CSS `zoom` on `.fit` parts; middle content re-centres on taller screens.
- Checked: screenshots at 844x390, 740x360, 1024x768 and 1366x768 (garage steps, HUD calm and wanted, results, pause).
  `npm run build` OK. Sim untouched.
- Decided: Night Shift look; BUSTING in the top middle; speedo top right; fit scaling (DECISIONS).
- Unfinished: "Double cash" on results was in the mock-up only (ads aren't built). Heist weapon rows in Tune-up not
  checked by eye. CSS `zoom` needs Firefox 126+ (all current phones are fine).
- Build: branch `claude/project-thread-9j3x02` (live on Pages once merged to main). Screenshots in project files
  `getaway/v0.32/`. Design canvas: https://claude.ai/artifact/KScP5EVkNYPYBCsEMw7g1c
- Pick up here: Keval's verdict on his phone; small tuning of sizes per his comments.

## 2026-12-09: Pebble bumps (v0.31.0)

- Done: Keval found it hard to tell which things on the map hit the car and which you drive through. Now every world
  has three clear kinds: big rocks and trees are solid (crash, damage), small pebbles bump the car without hurting it
  (a jolt to the heading, a small loss of speed by how fast you hit them, a hop and rock of the car, a light shake),
  grass and bushes are soft. The small stones that used to be pass-through scenery are now the pebbles (drawn small
  in every world, `pebbleScale`), and the desert's short cactus decoration is gone (cacti are solid only). Sim:
  `src/sim/pebbles.ts` (own seed, kept off the start, rocks, water and the current checkpoint), `PEBBLES` in Tuning,
  event `bump`. Switch: Settings → Experiments → Pebble bumps (on). `PEBBLES=1 npm run sim` plays them.
- Checked: fingerprint unchanged (pebbles off in the sim's default options). Bots with pebbles: median run 3.26 min vs
  3.02, same self-wrecks, so no balance change. Screenshots of all four worlds.
- Decided: solid / bump / soft split for map things (DECISIONS).
- Unfinished: hit strength is a first guess (`PEBBLES.slow` 0.06, `kick` 0.1); tune by Keval's feel. Police ignore
  pebbles.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.31.0)
- Pick up here: Keval's verdict on pebble feel and density.

## 2026-12-09: No box puffs behind cars (v0.30.1)

- Done: removed the square particle trails behind cars: wheel dust at speed, turbo exhaust and drift smoke (Keval:
  "remove the boxes effect when car run or boost"). Skid marks stay. Sparks and debris on hits stay.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.30.1)
- Pick up here: if Keval wants dust back, it needs a round soft sprite, not cubes.

## 2026-12-09: Three-step garage, new garage backdrop (v0.30.0)

- Done: the garage is now three steps (Keval picked option C of three mock-ups, "like a hill-climb game's garage in
  our theme"): 1 Car, 2 Tune-up, 3 World. Each step is a carousel: one big card in the middle, its neighbours either
  side (tap them, the arrows, swipe, or arrow keys). Car: the live 3D car shows through the big card's clear middle;
  side cards use car pictures rendered once by the Showroom; stats; Driving this / Select / Buy. Tune-up: one part
  per card with its level, what the next level gives ("+8% top speed → +12%") and Upgrade (Heist weapons join the
  list in Heist mode). World: picture cards (`public/worlds/*.jpg`, clean in-game shots); the world in the middle is
  the one you drive in once unlocked, else "Unlocks at level N". Drive is on every step, Next walks you on, Missions
  is a panel from the Car step. Card buttons now slant with the card so their sides run along its border (Keval: the
  buttons weren't aligned with the border). The garage layout is drawn for 844 × 390 and zooms up on bigger screens.
  Backdrop: the grid is gone (Keval didn't like it): a garage back wall with a roller door and a light strip, a cyan
  and a pink neon tube, and a dark polished floor with a pool of light and the tubes' glow streaking across it.
- Decided: option C garage; no grid (see DECISIONS).
- Unfinished: the car step's big card is a fixed window: on very tall or narrow screens the 3D car may sit a little
  off it. World pictures need retaking when a world's look changes.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.30.0)
- Pick up here: Keval's verdict on the garage; ops Worker still waits on the Cloudflare secrets.

## 2026-12-09: Loading screen, effects, telemetry and the admin page (v0.29.0)

- Done: a loading screen (title, siren bar, progress while the models load, a random tip). Police now steer round
  lakes (water ahead counts like a rock: bot police splashes ~50 → 1) and slide on snow and sand like you (police
  grip x the world's grip). Effects: wheel dust at speed in the world's colour, turbo exhaust puffs, drift smoke and
  skid marks coloured per world. Settings → Graphics High/Low (Low: lower resolution, half the plants).
  Telemetry (copied and adapted from Fart Rafting): anonymous events queue on the device and go in batches to a new
  Cloudflare Worker `getaway-ops` (`server/`): sessions, load time, runs (world, car, level, how it ended, length,
  checkpoints, stars, takedowns, cash), checkpoints by kind, power-ups, cash earned and spent, level-ups, world picks,
  frame rate per run, setting changes, script errors. Settings → "Share anonymous play stats" turns it off.
  Admin page at `/admin` on the Worker (password = ADMIN_KEY secret): Overview (players, new players, runs, first-run
  funnel, return rate, versions, free-plan budget), Runs (endings, lengths, by world / level / car, stars,
  checkpoints, power-ups), Economy (earned, spent, cars bought and runs before, wallets, levels, worlds), Tech
  (frame rate by quality and chip, load times, settings, errors), Tuning (71 live knobs: chase, power-ups, turbo, XP,
  missions, prices, worlds, lakes; check and publish) and History (roll back to any version or to built-in).
  The game fetches the live tuning at start and every 15 min and applies it only between runs (`src/net/config.ts`,
  `src/core/LiveConfig.ts`). Fingerprint unchanged.
- Checked: the Worker under `wrangler dev` with fake players (all four stats tabs, publish, refusing a bad value,
  wrong key), every admin tab screenshotted, and the built game against it (config fetched and stored, events sent).
- Decided: telemetry and live tuning on by default with an off switch; live tuning only between runs; tunables
  listed with safe ranges (see DECISIONS).
- Unfinished: the Worker isn't deployed: it needs the repository secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
  and ADMIN_KEY, then a push to `deploy/ops`. Until then the game's requests fail quietly. No privacy policy page yet
  (needed before the store). Dust and frame rate not measured on the phone.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.29.0)
- Pick up here: once Keval adds the secrets, push to `deploy/ops`, check https://getaway-ops.keval-dhol08.workers.dev/admin.

## 2026-12-08: Four worlds, unlocked by level (v0.28.0)

- Done: worlds picked in the garage (a World button above Drive cycles the unlocked ones; it shows the next locked
  one and its level). Green Hills (level 1, as before), Autumn Woods (level 3: orange birch woods, more trees, fewer
  rocks), Red Desert (level 6: sand, cacti and palms, tall red rocks, more rocks, grip x0.92), Snow Peaks (level 10:
  snow, pines and rocks with snow on top, grip x0.75 so drifts go wide). Each has its own sky, light, ground
  texture, patches, lake and shore colours, Nature Kit models (repainted per world; snow whitens faces that look
  up) and plants. The results screen says when a level-up unlocks a world. Sim: `WORLDS` in Tuning.ts (level, grip,
  rocks and trees per chunk), `RunOptions.world`, `Profile.world`. View: `src/world/worlds.ts` (looks), tree/stone/
  plant pools are now slots filled per world. Fingerprint unchanged (default world is Green Hills).
- Checked: screenshots of the three new worlds and the garage button.
- Unfinished: police grip doesn't change on snow (only yours); no cash bonus for harder worlds; the garage
  turntable doesn't show the world; frame rate not measured on the phone (more models loaded at start, ~480 KB).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.28.0)
- Pick up here: Keval's verdict on the worlds and unlock levels.

## 2026-12-08: Police glow as a thin border strip; safer start (v0.27.1)

- Done: the police siren glow is now a thin strip of light hugging the screen border (a flat ellipse, ~18 px deep,
  220 px long, turned upright on the side edges) instead of a big half circle (Keval). No lakes within 60 m of the
  start (fading in by 100 m): a car going straight could drown in its first 2 seconds.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.27.1)
- Pick up here: Keval's verdict on lakes and the glow.

## 2026-12-08: Lakes that drown you; hills removed (v0.27.0)

- Done (Keval after trying v0.26.0): the hills are gone (flat land again); the lakes stay and now drown you. Drive in
  and the car slows, sinks for 0.9 s and the run ends with DROWNED (blue) in the cinematic and on the score card.
  Police that drive into a lake drown at once (it counts as your takedown only if you hit them just before, like any
  wreck). Nothing is ever placed in water or within 3 m of it: checkpoints (whole area, 20 tries), power-ups,
  police spawns, roadblocks, rocks, trees, plants and ground patches. `src/sim/lakes.ts` (one line in step.ts),
  `LAKES` in Tuning.ts, `src/world/lakeMesh.ts` (grass grid dipping into lake beds, sandy shore, water surface).
  Settings → Experiments → Lakes (on by default; the sim default is off, fingerprint unchanged). About 11% of the
  map is water, none within ~25 m of the start.
- Checked: 30 bot runs: 30 checkpoints and 94 power-ups, none in water. Screenshot of a drowning.
- Unfinished: police don't steer round lakes (they drive in and drown, which may be too easy a takedown trick).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.27.0)
- Pick up here: Keval's verdict on lakes; if police drown too often, teach them to steer round water.

## 2026-12-08: Experiment, hills and lakes (v0.26.0)

- Done: Keval's experiment, behind Settings → Experiments → Hills and lakes (on by default so he can try it; the
  sim default `RunOptions.terrain` is off, so the fingerprint is unchanged). `src/sim/terrain.ts`: ground height
  from seeded smooth noise (hills ±3 m about 34 m across, small bumps, flat round the start), lakes where a
  large-scale noise dips the ground below the water line. The car follows slopes and takes off where a crest drops
  away faster than gravity (about 2 jumps a minute at top speed, 9 with turbo, up to ~6 m high); in the air it
  flies over rocks. Lakes (about 11% of the land): cars float on top but slow to 40% speed; no rocks, trees, plants
  or checkpoints in them. View: `src/world/terrainMesh.ts` (a 300 m grid round the camera, rebuilt each 3 m,
  sun-side shading, sandy shores, a water plane); everything drawn sits on the ground; the car tilts with slopes;
  flat marks (rings, skids) draw over the ground; no tree shadows or ground patches with hills.
- Tuning: `TERRAIN` in Tuning.ts.
- Unfinished: police don't tilt on slopes (they clip a little) and never jump; bot balance not run with hills;
  not measured on the phone (the grid rebuild is ~10k height samples every 3 m driven).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.26.0)
- Pick up here: Keval's verdict: keep (then police tilt, balance), tune, or switch off.

## 2026-12-08: Clear HUD, siren glows, two turbos, busted cinematic (v0.25.0)

- Done (Keval's playtest notes): the top and bottom middle of the screen are now clear. Health, stars and cash sit
  top left; the clock, pause, goal chip and checkpoint/busting bars sit top right. There's a turbo button in each
  bottom corner (boost with one thumb, steer with the other), with the speedometer above the right one and power-ups
  above the left one. Police off screen no longer get arrows: the screen edge glows red and blue on their side, and
  brighter when they're close. The checkpoint's edge arrow is gone; its distance floats by the arrow on the ground
  beside the car. Toasts moved to the lower middle. When busted: the run is banked at once, the world turns grey,
  slows to 30% and the camera closes in and circles for 2.8 s (a tap skips after 0.9 s) under a big slanted
  WRECKED (red) or BUSTED (blue, when cornered); then the score card shows over the grey close-up.
- Checked: screenshots of a 4-star chase, the cinematic and the score card.
- Unfinished: CSS grayscale on the canvas during the cinematic is untested for frame rate on a phone (it lasts only
  until the next run).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.25.0)
- Pick up here: Keval's verdict on the layout; then worlds.

## 2026-12-08: Kenney Nature Kit world (v0.24.0)

- Done: the world now uses Kenney Nature Kit (CC0, fetched by the workflow): 5 kinds of tree and 4 boulders in place
  of the code-made rocks and trees (picked by a position hash, sized to the same hit shapes), and about 34 ground
  plants a chunk (grass tufts, bushes, flowers, mushrooms, pebbles) plus 4 flat ground patches (lighter grass, bare
  dirt). All view-only (`src/world/nature.ts`, own seed), so the sim fingerprint is unchanged. Kit colours repainted
  by material name to fit our green (`NATURE_PAINT` in kenney.ts). Warmer sun. Only with Car models: New.
- Checked: screenshots of a 4-star chase with a roadblock.
- Unfinished: not measured on Keval's phone (~200 extra small instanced meshes on screen; check `?stats`). No
  shadows under the new trees beyond the old blob.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.24.0)
- Pick up here: Keval's verdict and frame rate; then worlds (snow, desert: the kit has pines, cacti, palms).

## 2026-12-08: Takedown debris and roadblock cones (v0.23.0)

- Done: a takedown or wreck throws 6 Kit parts (door, bumper, tyre, plate, spoiler) that tumble, bounce and lie for
  4 s, then sink (`View.scrap`/`drawDebris`, `DEBRIS` in View.ts; view-only, sim untouched). Roadblock cars get two
  traffic cones each on the side facing you (`CONE`). Both only with Car models: New.
- Checked: screenshots of a roadblock and two takedowns.
- Unfinished: cones are decoration (no collision). Racing Kit barriers not used (the cones read well enough).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.23.0)
- Pick up here: graphics pass, lighting and ground variety (ROADMAP Phase 2).

## 2026-12-08: Kenney car models (v0.22.0)

- Done: checked free CC0 sources (Kenney Car Kit best: cars, police, van, debris; Racing Kit props; Quaternius as
  backup). A workflow (`.github/workflows/fetch-assets.yml`) fetched Car Kit 3.1 and Racing Kit 1.2 from the
  OpenGameArt mirrors onto the `fetch-assets` branch (`assets-src/`). `src/world/kenney.ts` loads the GLBs at start,
  merges each into one geometry with palette colours baked into the vertices, faces +x, repaints the body.
  `src/world/vehicles.ts` picks Kenney or the old toy models per vehicle (Settings → Experiments → Car models).
  Showroom and View use it; light bars moved to the new roofs.
- Checked: screenshots of the garage (all five cars) and a chase with 10 police.
- Unfinished: debris pieces copied but not used yet; Racing Kit is glTF only (needs its .bin files copied); not
  measured on Keval's phone (~2.3k triangles a car, ~25k for a full chase).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.22.0)
- Pick up here: Keval's verdict on the models; then debris on takedowns, roadblock props, lighting.

## 2026-12-08: UI step 3 and auto full screen (v0.21.0)

- Done: `src/core/fullscreen.ts`: on phones (coarse pointer) the first tap and every Drive ask for full screen, then
  lock landscape (Android Chrome). Upright phone: a "Turn your phone sideways" cover (`#rotate`), and a run pauses.
  `public/manifest.webmanifest` (fullscreen, landscape) + mobile web-app meta tags.
- Results screen (`src/ui/resultsScreen.ts`, moved out of Hud.ts; `src/ui/screens.css`): WRECKED title, five stat
  tiles (time, checkpoints, wrecks, combo, most-wanted stars), cash and score counting up, NEW BEST tag, XP bar
  filling to the new value with a LEVEL UP badge, missions done, Garage / Drive again side by side.
- Pause/settings: wide glass panel, switches in two columns so it fits a 360 px tall phone, slanted neon switches,
  End run / Resume side by side.
- Checked: screenshots at 844x390 and 740x360; full screen comes on in an emulated phone.
- Unfinished: full screen can't be tested on a real iPhone/Android from here (Keval to check). Settings from the
  garage (with the Progress rows) scrolls on short phones.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.21.0)
- Pick up here: ROADMAP Phase 2, graphics pass (lighting, car models) or Keval's UI feedback first.

## 2026-12-08: UI step 2, neon garage (v0.20.0)

- Done: new garage, laid out like the Option B mockup. `src/world/Showroom.ts`: a separate small scene drawn instead
  of the world while in the garage (dark room, fading cyan grid floor, turntable with a glowing rim, cyan/pink rim
  lights, the real car model dropping in when you switch). Drag spins it, a quick flick or the arrows (or arrow keys)
  switch car. `src/ui/garageScreen.ts` (moved out of Hud.ts) + `src/ui/garage.css`: level diamond + XP bar, best,
  cash, settings gear; missions left, stats right; Select / Buy $ / Driving under the car with owned-car dots;
  upgrade cards along the bottom (whole card buys, pips, MAX); big slanted Drive. First-run tip above the cards.
- Checked: screenshots at 844x390, 740x360, 1280x720; a scripted flow (buy Zippy, select, upgrade, drive, bust,
  back to the garage, settings) works.
- Unfinished: results and pause/settings only have the new colours (UI step 3). Heist weapons as cards not
  screenshot-checked (Heist is an experiment).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.20.0)
- Pick up here: UI step 3, results (count-up, XP bar, level-up badge), pause and settings in the neon style.

## 2026-12-08: Neon Street look (v0.19.1)

- Done: three UI mockups shown to Keval (Cartoon Arcade, Neon Street, Police Tape; garage + HUD each). He picked
  Neon Street. The live HUD, buttons, panels and titles restyled to it: Russo One font (replaces Lilita One), glass
  plates with cyan rims, slanted shapes, pink stars and Drive button, neon green health and checkpoint bars, neon
  Turbo ring and speed gauge, glowing toasts and edge arrows. Same layout as v0.19.0.
- Decided: the Neon Street look (DECISIONS).
- Unfinished: the garage, results and pause layouts (UI steps 2 and 3) follow the Option B mockup.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.19.1)
- Pick up here: UI step 2, the garage as in the Option B mockup (car on a turntable, missions left, stats right,
  upgrade cards along the bottom, big slanted Drive button bottom right).

## 2026-12-08: UI step 1, game look and HUD (v0.19.0)

- Done: a game look for the whole UI: Lilita One font (bundled), outlined chunky text, raised buttons with a lip, SVG
  icons (`src/ui/icons.ts`). New in-run HUD (`src/ui/hud.css`, markup in `index.html`): heart + thick segmented
  health bar, cash and wrecks pills (cash bounces when it goes up), stars on a plate (bump on a new star), a goal
  chip (checkpoint kind icon and colour, distance, number) replacing the text line, chunky checkpoint/busting bars,
  timer pill and round pause button, a big round Turbo button whose ring is the meter (grey when empty, glows when
  on), shield/boost timers left of Turbo, a gauge speedometer, outlined toasts and combo, chevron edge arrows that
  keep clear of the top band and the Turbo button.
- Checked with screenshots at 844x390, 740x360 (phone landscape) and 1280x720. Gameplay untouched (UI only).
- Decided: landscape only; UI overhaul in 3 steps; the look above (DECISIONS).
- Unfinished: garage, results and pause screens only got the new font and buttons; their layout is steps 2 and 3.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.19.0)
- Pick up here: UI step 2, garage with the car on a turntable (ROADMAP Phase 2).

## 2026-12-08: Economy (v0.18.0)

- Done: `tools/bot.ts` (the bot, shared), `tools/economy-sim.ts` (`npm run economy`): careers with the real sim and
  garage; the bot buyer takes the cheapest upgrade, or saves for the next car once it costs <= 3 cheapest upgrades.
  run-sim output unchanged by the bot move (checked byte for byte).
- Old prices with v0.17 runs: everything by run ~24, Elite police by run ~10. New prices and XP curve (DECISIONS):
  purchases every 1.5 / 2.6 / 6.7 runs in runs 1-20 / 21-40 / 41-60; Zippy ~8, Brute ~21, Bolt ~50, Rhino ~64;
  everything ~60-70 runs; level 12 (Elite) ~run 40.
- Note: Keval's save keeps what he owns; `?dev` still gives unlimited cash.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.18.0)
- Pick up here: ROADMAP Phase 2, garage screen with the car on a turntable.

## 2026-12-08: Longer runs (v0.17.0)

- Measured: damage per run ~45% rocks, ~55% rams (level 1); a ram every ~5 s at ~8 damage (level 12). Cutting damage
  alone added little: as stars climb, more police end the run anyway. So: `CHASE.rockDamage` 0.5, `CHASE.ramDamage`
  by stars (x0.3 at 1 star up to x1 at 5), heat 0.3/s, fewer police at 3-5 stars. Police backoff 1.4 s tried: no
  effect, left at 0.7.
- Bot (60 runs, checkpoints): level 1 3.02 min, 4 2.70, 8 2.21, 12 1.88. Evading: level 1 5.05, level 12 3.08.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.17.0)
- Pick up here: Keval's playtest of run length; then economy (prices vs earnings).

## 2026-12-08: XP levels set the police skill (v0.16.0)

- Done: more XP per run (`XP`); `POLICE_SKILL` + `run.skill` (from `loadout.level`, via `policeSkill`) scale chase
  police speed, turn, aim and ram damage (`skilled` in common.ts). Garage shows "Level N · Police: Rookie"; results
  show XP earned and "The police are getting smarter" on a rank-up. run-sim takes `LEVEL=n` (default 1).
- Bot (60 runs): level 1 1.91 min, 4 1.76, 8 1.24, 12 1.03; evading: level 1 2.97, level 12 2.06.
- Note: Keval's save keeps its level, so he may not start at Rookie. Fresh start (Settings → Progress) to try level 1.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.16.0)
- Pick up here: ROADMAP Phase 2, longer runs (tune damage and police pressure; level 1 is now ~2 min for the bot).

## 2026-12-08: In-run power-ups (v0.15.0)

- Done: `src/sim/powerups.ts` + `POWERUPS` in Tuning: repair, boost, shield, star drop (see CONCEPT → Power-ups).
  Shield blocks in `hurt` (a `blocked` event); boost is `run.freeTurbo` in `car.ts`. Models (code-made), coloured
  ring and beam, shield bubble, SHIELD/BOOST tags in the HUD, toasts, edge arrows. Bot grabs power-ups ahead within
  45 m; run-sim prints power-ups taken.
- Bot (80 runs): median ~1.1 min with or without power-ups (1.18 without, 1.04-1.12 with): too few appear in a 1-min
  run to matter, and the forced turbo may hurt a clumsy bot. Run length is the next tuning job (damage, police).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.15.0)
- Pick up here: ROADMAP Phase 2, XP levels that set police skill.

## 2026-12-08: Crate-pile smash checkpoints (v0.14.0)

- Done: smash is now one pile of 14 crates (3x3, 2x2, 1) in the middle of the circle (`pile`, `smashPile` in
  checkpoints.ts; `CHASE.pile*`). Measured: 7 m/s 3 hits, 10-14 m/s 2 hits, 18+ m/s 1 hit; no damage to the car.
  Boxes come off top-down as it takes damage; the bar shows how close it is. Bot rams the pile centre now.
- Bot (20 runs): median 1.28 min (was 1.10), 2 checkpoints, cash 70.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.14.0)
- Pick up here: ROADMAP Phase 2, in-run power-ups.

## 2026-12-08: Clear checkpoint areas (v0.13.4)

- Done: no rocks or trees inside a checkpoint or within 4 m of it. Cause: checkpoints are placed 100-170 m away, often
  in chunks not generated yet, so the empty-spot check saw nothing and rocks appeared when the chunk was made (66 of
  83 reached checkpoints had rocks). Now the area is cleared in made chunks (`clearCheckpoint`) and left out of chunks
  made later (`updateChunks`); placement no longer hunts for an empty spot. 0 of 103 now.
- Bot (20 runs): median 1.10 min (was 1.11), cash 49 (was 37).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.13.4)
- Pick up here: ROADMAP Phase 2, "Smash checkpoints: simpler". Ask Keval what felt fiddly first.

## 2026-12-08: Refactor, concept around Chase, Keval's plan (v0.13.3)

- Done: sim split from one 967-line `step.ts` into one file per part (see CLAUDE.md → Sim layout); main.ts split
  (`ui/settingsMenu.ts`, `ui/news.ts`, `ui/edgeArrows.ts`); run-sim loadouts fixed (they had no car, so
  `LOADOUT=oil|gun|mid|max` crashed); `npm run fingerprint` added. CONCEPT.md rewritten around Chase; ROADMAP Phase 2
  replaced with Keval's plan; CLAUDE.md and README brought up to date.
- Checked: fingerprint hash identical before and after (72 seeded runs), run-sim and drift-test output byte-identical
  in every mode, build passes, garage → run → pause → resume → end run → results → settings clicked through in
  headless Chrome with no errors.
- Keval (8 Dec): his runs also last 1-2 min; prices later; concept around Chase only; Heist and weapons kept in code;
  sound last; no unit tests. Feedback: checkpoint areas must be free of rocks; smash crates feel fiddly. Ideas:
  power-ups (repair, boost, shield, -1 star), XP levels that set police skill, turntable garage, graphics, worlds,
  slow-mo bust.
- Unfinished / broken: Heist own-oil bug (STATUS → Known gaps). `View.ts` (508 lines) not split: the graphics pass will
  rework it.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.13.3)
- Pick up here: ROADMAP Phase 2, "Checkpoint areas clear of rocks and trees", once Keval says go.

## 2026-12-07: Dev cash (v0.13.2)

- Done: `?dev` → own save (`getaway.profile.dev`) topped up to $1,000,000 every time the garage shows.
- Link for Keval: https://kevaldhol24.github.io/Getaway/?dev

## 2026-12-07: Slower stars, fewer early police (v0.13.1)

- Keval: 3 stars after 2 checkpoints + 2 wrecks too fast; too many police at first. Retuned (see DECISIONS).
- Bot: checkpoint runs ~1.3 min (max 2 stars), evading ~2.2 min.

## 2026-12-07: Missions and cars (v0.13.0)

- Done: `src/sim/missions.ts` (9 kinds, tiers, seeded), Profile `missions` / `missionsDone` / `cars` / `carId`,
  `CARS` with per-car speed/accel/turn/hp/mass and look (model and hit shape follow it), garage Missions and Cars
  sections, mission results on the busted screen. Old saves get defaults.
- Whole push today: kill gate passed → escalation (v0.11) → checkpoint kinds (v0.12) → missions + cars (v0.13).
- Unfinished: balance of prices vs earnings (~$50-130 a run + missions $60-90) unchecked by a human; no sounds yet.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.13.0)
- Pick up here: Keval's playtest feedback.

## 2026-12-07: Checkpoint kinds (v0.12.0)

- Done: `Checkpoint.kind` park / drift / smash / grab (`newCheckpoint`, `checkpoints` in step.ts), colours per kind,
  crates and cash bag models, top-line label (grab shows seconds), toasts queue so "Checkpoint!" and "Next: ..." both
  show. run-sim bot aims at crates.
- Next: missions + unlockable cars.

## 2026-12-07: Kill gate passed; police escalation by stars (v0.11.0)

- Keval: fun, 90 fps → kill gate passed. Camera default now turns with car, 45°, far zoom.
- Done: chase escalation (interceptors + spikes at 3, vans + roadblocks at 4, helicopter with marked bombs at 5),
  van and helicopter models, red drop rings, star toasts; chase-only star thresholds and more heat per checkpoint.
- Bot: checkpoint runs ~0.8 min reaching 4 stars; 5-star evade ~0.4 min (rams dominate). Tune after Keval plays.
- Next in this push: checkpoint types, then missions + unlockable cars.

## 2026-12-07: Police steer round rocks, fair takedowns, quiet start (v0.10.0)

- Done: `clearWay` (police search 17 headings for a clear strip, grip/steer harder while dodging, brake hard near a
  rock); `blame` on police (player hits, weapons, chain hits) gates takedown rewards, other wrecks are a `wreck` event;
  chase runs start at 0 stars until `alert` (checkpoint entered or police rammed). run-sim prints self-wrecks.
- Numbers: police crashing on their own ~90 → ~6 per 8 bot runs; bot checkpoint runs ~0.8 min, evading ~1.4 min.
- Unfinished: difficulty may now be high (police survive); tune after Keval plays.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.10.0)

## 2026-12-06: Reset purchases (v0.9.2)

- Done: Settings opened from the garage has Progress → Reset purchases (`refundAll` in `sim/garage.ts`, full cash
  back) and Start over (fresh profile). Two taps to confirm.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.9.2)

## 2026-12-06: Car keeps running through hits (v0.9.1)

- Done: Keval didn't like the car stopping on a hit. The player's car now keeps its engine on while spun (no scrub);
  head-on: speed dips to ~18 m/s and is back to ~23 in ~1 s. Police still scrub and stop.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.9.1)

## 2026-12-06: Real crashes, smarter police (v0.9.0)

- Done: new `src/sim/collide.ts`: capsule collisions for cars (vs cars and rocks/trees), impulse physics with mass,
  bounce, torque spin, lift into the air, tyre scrub while out of control. Police chase AI rewritten (`chaseDrive`,
  `avoidPolice`, `POLICE_AI`). Sparks + shake on big hits. Old circle collisions, bumpWobble and bounce tunables gone.
- Bot: chase ~0.9 min (was 1.5), evading ~1.5 min: harder now. Head-on ram = 18 damage (the cap), 1.6 m up.
- Unfinished: tune difficulty after Keval plays (damage cap, police speed, lift).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.9.0)

## 2026-12-06: Drift loop 3.5 s, wide speed zoom (v0.8.2)

- Done: Keval found the 60% drift loss bad. Drift now loops in 3.5 s on a ~20 m circle, keeping ~80% speed.
  Camera zooms in when slow (x0.6) and well out at speed (x1.1, turbo x1.3). Bot ~1.5 min, 33 wrecked.
- Unfinished: check on Keval's phone that x0.6 isn't too close at the start.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.8.2)

## 2026-12-06: Drift costs 60%, circle kept wide (v0.8.1)

- Done: drift now drops speed to ~45% (Keval asked for 60% loss); turn rate tied to speed so the circle stays ~28 m
  across; U-turn ~3.9 s; speed back in ~0.8 s. Bot (checkpoints) ~1.9 min, 44 police wrecked.
- Unfinished: a U-turn now takes ~4 s; if that feels sluggish, raise DRIFT.minTurn (tighter, faster) or lower
  slideDrag.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.8.1)
- Pick up here: Keval's playtest.

## 2026-12-06: Real speed, bigger drift, drift costs speed (v0.8.0)

- Done: top speed 24 m/s (from 17) with police, spawns, checkpoints and loot scaled; speedometer rescaled (top ~125);
  camera zooms out much less with speed; finer grass texture. Drift circle ~15 m; drifting loses ~12% speed again;
  turbo refill while drifting kept.
- Decided: see DECISIONS.md.
- Unfinished: higher speed means more obstacle crashes (bot evading ~1.75 min, was ~2.2); judge on Keval's phone.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.8.0)
- Pick up here: Keval's playtest.

## 2026-12-06: Wide drift, faster drifting police, speed camera, speedometer (v0.7.0)

- Done: drift circle widened to ~10 m; drifting keeps 100% speed and gives a small speed and turbo bonus (Keval felt
  speed loss; the sim showed 98% kept, so this fixes the feel). Chase police 12% faster, wider turns, looser slides,
  their own tyre marks and smoke. Camera zooms with speed; runs start from a standstill. Speedometer bottom right.
- Decided: see DECISIONS.md.
- Unfinished: frame cost of police tyre marks on phones unmeasured (600-mark pool, police within 45 m only).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.7.0)
- Pick up here: Keval's playtest.

## 2026-12-06: Bigger checkpoints (v0.6.2)

- Done: checkpoints were too hard to collect. Radius 16 m (was 9), fill 1.8 s (was 2.2), drain 0.35/s (was 0.6).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.6.2)
- Pick up here: Keval's Chase playtest.

## 2026-12-06: Checkpoint indicator fix (v0.6.1)

- Done: Keval saw no indication of the next checkpoint. Cause: the edge arrow had class `cp`, which is also the
  checkpoint fill bar's class (hidden until you're inside), so the arrow was hidden too. Renamed to `goal`; made it
  bigger and brighter. Added a white ground arrow beside the car that always points at the checkpoint, and the
  distance in the HUD.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.6.1)
- Pick up here: Keval's Chase playtest.

## 2026-12-06: Chase mode, the Super Retro Chase-style core (v0.6.0)

- Done: Keval liked the new drift but the police "stuck" to him, and asked to clone Super Retro Chase first and add
  our elements on top. Researched its store and itch pages (checkpoints held to fill, impact-scaled damage, wreck ends
  the run, left/right + turbo, traction/speed upgrades, police use the player's car physics). Built Chase mode as the
  default Game mode (Heist kept): checkpoints with fill bar and green arrow, endless heat, police on the same drift
  physics with a wobble after bumping you, impact damage, turbo (button, X, Space) with a meter, garage Turbo upgrade,
  weapons hidden in Chase. Bot: `MODE`, `EVADE=1`.
- Decided: see DECISIONS.md (Chase mode, tuning, turbo).
- Unfinished: bot going for checkpoints lasts ~0.7 min; evading only ~2.8 min, so checkpoints are the risk; a human
  should balance both. No box towers or other props yet (the original has destructible stacks).
- Build: https://kevaldhol24.github.io/Getaway/ (v0.6.0)
- Pick up here: Keval's Chase playtest → tune → then add our own elements (his list) on top.

## 2026-12-06: Arcade drift rebuilt (v0.5.0)

- Done: Keval said our drift wasn't good next to Super Retro Chase (CrazyGames, InsertCoin Games, Unity; its page
  only says "super easy drifting"). Measured ours with the new `tools/drift-test.ts`: v0.4.0 slid up to 145° and lost
  42% speed. Rebuilt: eased turn rate, velocity rotated by angle (speed kept), quick grip recovery. Now 35° slide,
  98% speed, straight in 0.22 s. Tyre marks now continuous along the path, plus smoke puffs in hard slides.
- Decided: see DECISIONS.md.
- Unfinished: feel can only be judged on Keval's phone; values are in DRIFT (Tuning.ts) for quick tweaks.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.5.0)
- Pick up here: Keval's verdict on the drift → tweak DRIFT (more slide = lower `grip`, faster turn = higher `turn`).

## 2026-12-06: Experiments (no gun, drift steering, obstacles switch)

- Done: Keval asked to remove the gun, add a switch to turn off all obstacles, and make steering drift-only, as an
  experiment he may revert. All three are Settings → Experiments switches (apply from the next run): drift steering
  (DRIFT in Tuning.ts: low grip while steering, grip back when straight, sliding bleeds speed; tyre marks in the
  view), rocks and trees on/off (empty chunks), roof gun off (hidden in the garage, freed from its slot, stays owned).
  Bot sim takes `DRIFT=0` and `OBSTACLES=0`. Garage `mid`/`max` bot loadouts no longer use the gun.
- Decided: see DECISIONS.md (experiments as switches).
- Unfinished: playtest pending; if Keval keeps them, remove the switches later and simplify.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.4.0)
- Pick up here: Keval's playtest of drift + no gun → keep or revert → kill gate.

## 2026-12-06: Revision 3 (boxed-in busts, physical rams, no in-run picks)

- Done: second playtest feedback: only busted at 0 health; police felt like the player was transparent to them; the
  crate pick broke the flow; guards left their treasure; wanted something other than a van. Removed heist crates and
  all run-only boosts; added the boxed-in bust meter (HUD "BUSTING" bar, results title "Boxed in!"); mass-and-momentum
  car hits with a nose knock; close chasers ram straight at you, faster; guards stay put until the treasure is
  grabbed; gold treasure crate model. `?dev` exposes `window.__run()` for headless checks.
- Decided: revision 3 (DECISIONS.md).
- Unfinished / broken: bot runs (~1 min, no gear) still die mostly to damage because the bot never lies low;
  boxed-in busts happen but rarely for the bot. Judge on Keval's phone.
- Build: https://kevaldhol24.github.io/Getaway/ (v0.3.0)
- Pick up here: Keval's third playtest → tune → kill gate.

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
