---
name: session-start
description: Run at the start of every work session on Getaway, before any code or design work, to load where the game stands and what's next.
---

# Session start

1. Read `docs/STATUS.md` in full.
2. Read the newest entry (top) of `docs/SESSION_LOG.md`; if the last session left "Unfinished / broken" items, those
   come before new work unless Keval says otherwise.
3. Read the rows of `docs/DECISIONS.md` dated after the last session you know about.
4. Open `docs/ROADMAP.md`, find the current phase (the first one with unticked items) and its next unticked item.
5. Read only the parts of `docs/CONCEPT.md` the task touches.
6. Check the repo state: `git status`, `git log --oneline -5`, current branch. Pull before working.
7. If a build or preview link is listed in STATUS, note it.

Then tell Keval in 2–4 short lines: where the game stands, what you'll do this session, and anything you need from
him. If his request conflicts with a decision or the current phase (e.g. adding art before the kill gate), say so
plainly and ask before going ahead.

Studio rules to keep in mind: one game at a time, hook first, no scope creep beyond `CONCEPT.md` → Scope → v1.
