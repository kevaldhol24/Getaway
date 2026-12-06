---
name: kill-gate
description: Use when the prototype is playable and Keval has played it, to run the day-3 kill gate honestly and decide build v1, tune one more day, or kill the game.
---

# Kill gate

The gate protects KDIT from sinking weeks into a game that isn't fun. Be honest, not encouraging.

1. Confirm Keval has played at least 5 runs on his phone (not just a laptop).
2. Ask him the gate questions from `docs/ROADMAP.md` → Kill gate, one at a time or as a short multiple-choice form.
   Ask for his gut answer, not a considered one:
   - After a bust, did you want another run straight away?
   - Did the level-up picks feel like real choices that changed the run?
   - Did steering feel good with one thumb on each side?
   - Was it smooth with lots of police on screen?
   - Which camera setting, and portrait or landscape?
3. Add your own evidence: bot sim results (run length, bust causes, stars reached), frame times if measured,
   anything you saw in screenshots.
4. Decide with him:
   - **All yes →** pass. Tick the gate in ROADMAP, move to Phase 2.
   - **A "no" with a clear cause** (e.g. steering too slow, picks too weak) → one day of tuning on exactly that, then
     ask again. Only one retry.
   - **A "no" without a clear fix, or still no after the retry →** kill. Say so plainly.
5. Record the result in `docs/DECISIONS.md` (with the why) and the session log. If killed: update `docs/STATUS.md`
   to "Killed", write what was learned, and suggest Keval picks the next idea from the studio backlog. Don't start a
   new game in this repo.
