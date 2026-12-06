---
name: session-end
description: Run at the end of every Getaway work session that changed anything (code, design, decisions) to update the docs, commit and push, so the next session can pick up.
---

# Session end

Do every step; the next session depends on it.

1. **`docs/SESSION_LOG.md`:** add an entry at the top, using the template in that file:
   - Done: what changed, in plain words (features, fixes, tuning), not a list of files.
   - Decided: every decision taken (and add each to DECISIONS.md).
   - Unfinished / broken: honest. Known bugs, half-done work, things you couldn't test.
   - Build: preview link or release tag, or "none".
   - Pick up here: the exact next step.
2. **`docs/DECISIONS.md`:** a row per decision at the top: date, decision, why. Never delete or rewrite old rows; a
   changed decision gets a new row that says what it replaces.
3. **`docs/STATUS.md`:** update the date, the status table (stage, last build, preview link, kill gate), Next steps
   and Blockers.
4. **`docs/ROADMAP.md`:** tick finished items; add newly found tasks to the right phase (or "Later" if out of v1
   scope).
5. **`docs/CONCEPT.md`:** only if Keval agreed a design change; keep it the spec.
6. **`CLAUDE.md`:** only if a new rule was learned that every future session must follow (e.g. a phone performance
   trap). Keep it short.
7. Make sure the project still builds (`npm run build`) and tests or sims pass, or say in the log that it doesn't.
8. Commit with a clear message (no Claude/AI attribution lines) and push to `main` (or the working branch, and say
   which in the log).

Finish the reply to Keval with: what's done, the build link if any, and what's next. Keep it short.
