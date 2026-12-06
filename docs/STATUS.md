# Status

**Updated:** 6 Dec 2026

| Item | State |
| --- | --- |
| Stage | Concept approved; prototype not started |
| Code | None yet (repo has docs, CLAUDE.md and skills only) |
| Engine | Three.js + TypeScript + Vite (+ Capacitor for Android) |
| Last build | None |
| Preview link | None yet |
| Kill gate | Not reached |

## Next steps

1. Scaffold the project (Vite + TS + Three.js) with the folder layout in `CLAUDE.md` → Code rules.
2. Copy the preview-deploy workflow from Fart Rafting so every `preview/**` push gives Keval a link
   (see `REUSE.md`; needs the Cloudflare secrets added to this repo).
3. Build the prototype: tasks in `ROADMAP.md` → Phase 1.
4. Hand Keval the preview link; run the kill gate after he plays 5+ runs.

## Blockers / needs from Keval

- Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) added to this repo's GitHub settings for
  preview links (same values as Fart Rafting's). Until then, builds can be published as Claude artifacts instead.

## Other KDIT games (context)

- **Fart Rafting** (repo `kevaldhol24/TootRapids`): live on Google Play since late Nov 2026, ~100 installs in its
  first 10 days. Keeps its own look; not touched by this project.
- Dropped on 6 Dec 2026: Toot Run, Snow Rush, the Babylon jungle demo, Jungle Golf.
