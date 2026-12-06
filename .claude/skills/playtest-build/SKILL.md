---
name: playtest-build
description: Use whenever Keval should try the game on his phone or laptop. Produces a link he can open (web preview) or an installable Android build, checked before it's handed over.
---

# Playtest build

Keval can't install or run anything locally. Every playtest is a link.

## Web preview (default, every prototype iteration)

1. `npm run build` must pass (type-check included).
2. Quick look in headless Chrome (puppeteer-core, `--use-angle=swiftshader --enable-unsafe-swiftshader`): the game
   loads, a run starts, no console errors. Take a screenshot and look at it. Swiftshader is slow; don't judge frame
   rate there.
3. Push to a `preview/<short-name>` branch. The preview-deploy workflow publishes it to
   `https://preview-<short-name>.getaway.pages.dev` (Cloudflare turns `/` into `-`; check the workflow log for the
   exact URL).
4. If the Cloudflare secrets aren't set yet, publish `dist/` as a Claude artifact instead (publish from files; every
   file must be a type the artifact server serves) and give Keval that link.
5. Wait for the workflow to finish and confirm the link opens before sending it.

## Android build (from Phase 3)

1. Merge `main` into `release` and push; `android-release.yml` builds a signed `.aab` + `.apk` as a GitHub Release.
2. For a quick look without a release: push to `check/android`; the debug APK is a workflow artifact.
3. Give Keval the Release (or artifact) link and say which file to install on his phone.

## What to send Keval

- The link, on its own line.
- 2–4 lines: what changed and what to try (e.g. "try the 45° camera in Settings, play 3 runs, tell me if steering
  feels too twitchy").
- Questions you need answered, if any. Never ask him to run a command.

Record the link in `docs/STATUS.md` and the session log.
