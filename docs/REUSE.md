# Reusing Fart Rafting

Fart Rafting (repo `kevaldhol24/TootRapids`, private) already solved building, shipping and running a Three.js game on
Android and the web portals. Copy those pieces into this repo **when the roadmap needs them**, then adapt them. Never
share code live between the two repos, and never copy Fart Rafting's game code (rafts, water, arenas, multiplayer).

A session needs read access to `kevaldhol24/TootRapids` to copy from it. Read its `CLAUDE.md` first: it explains
every piece listed here.

## What to copy, when

| Piece | Files in TootRapids | Copy at | Adapt |
| --- | --- | --- | --- |
| Preview links | `.github/workflows/preview-deploy.yml` | Phase 0 | Cloudflare Pages project name `getaway` (create it on first deploy); drop the performance branch line. Needs `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` secrets in this repo |
| Renderer basics | `src/core/Renderer.ts` (pixel-ratio cap, adaptive resolution, colour grade) | Phase 0–1 | Keep the adaptive resolution; the colour grade is optional (this game has its own look) |
| Stats overlay | `?stats` handling (search `stats` in `src/core/Game.ts`) | Phase 0 | Fps, draw calls, triangles |
| Touch detection | `src/core/touch.ts`, `src/core/wakeLock.ts` | Phase 1 | Controls themselves are new (hold left/right half), only detection and wake lock are reused |
| Keyboard labels | `src/core/keyboard.ts`, `src/core/Input.ts` | Phase 1 | Physical keys, layout-aware labels |
| Seeded RNG | `src/util/rng.ts` | Phase 0 | As is |
| Economy simulation | `tools/economy-sim.ts`, `src/sim/Economy.ts` patterns | Phase 2 | Rewrite for garage prices and run earnings |
| Save + cloud backup | `src/core/Save.ts`, `src/core/Cloud.ts`, `src/net/backup.ts`, relay `server/` save API | Phase 2 | Strip Fart Rafting's fields (cosmetics, crates, tour); keep versioned saves and save codes |
| Telemetry + admin dashboard | `src/core/Telemetry.ts`, `src/net/telemetry.ts`, relay `server/` (`Ops` Durable Object, `admin.html`) | Phase 2 | New event names: run start/end, bust cause, stars, upgrade picks. A separate Worker for this game |
| Portal layer + ads | `src/portal/` (`Portal`, `LocalPortal`, `CrazyGamesPortal`, `PlaygamaPortal`, `bridgeFirst`), `tools/zip-build.mjs`, `tools/playgama/`, build modes in `vite.config.ts` | Phase 3 | Ads only between runs and rewarded (revive, double cash) |
| Android app | `.github/workflows/android-release.yml`, `android-check.yml`, `capacitor.config.json`, `tools/android/` (`patch.mjs`, `MainActivity.java`, `icons.mjs`, `setup-signing.ps1`), `build:android` mode | Phase 3 | New app id (e.g. `com.kditlabs.getaway`), new icons, new signing key (Keval runs the setup script once on a machine that can; or a CI-generated key) |
| In-app review, Play Games | `src/portal/playReview.ts`, `playGames.ts`, their Java plugins | Later | Only if wanted |
| Capture rig (store art, videos) | `tools/capture/` | Phase 3 | New layouts |

## Rules learned in Fart Rafting (keep them)

- Never bind Escape; read keys by `KeyboardEvent.code`.
- CrazyGames builds are flat (every file at the root): load runtime assets through an `assetUrl()` helper and keep file
  names unique.
- Arrows and Space must not scroll the page; `user-select: none` on `body`.
- Audio starts on the first tap and resumes after a phone interruption.
- Android builds only from the `release` branch (Actions minutes on a private repo).
- Matte materials, no real-time shadows, instanced repeats: that's what kept Fart Rafting smooth on mid-range phones.
