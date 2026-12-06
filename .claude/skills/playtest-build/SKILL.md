---
name: playtest-build
description: Use whenever Keval should try the game on his phone or laptop. Produces a link he can open (web preview) or an installable Android build, checked before it's handed over.
---

# Playtest build

Keval can't install or run anything locally. Every playtest is a link.

## Web build on GitHub Pages (default, every iteration)

The live build is **https://kevaldhol24.github.io/Getaway/** (add `?stats` for the performance read-out). Every push
to `main` redeploys it through `.github/workflows/pages.yml` in about a minute. There is one site, no per-branch
previews, so `main` must always work.

1. `npm run build` must pass (type-check included); `npm run sim` if gameplay changed.
2. Quick look in headless Chrome: run `npx vite preview --port 4180 --host 127.0.0.1` in the background, then
   `node tools/screens.cjs` (screenshots in /tmp/getaway; `SIZE=390x844 TOUCH=1` for a phone). The game loads, a
   run starts, cards appear, no page errors. Look at the screenshots. Swiftshader is slow; don't judge frame rate.
3. Commit and push to `main`; check the run with `gh run list --repo kevaldhol24/Getaway --limit 1` until it says
   `success`.
4. Confirm the page answers (WebFetch the URL) before telling Keval. Phones may cache: tell him to reload if he
   sees the old build.
5. Risky experiments: build them behind a setting or a URL flag (`?exp=name`) rather than breaking `main`.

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
