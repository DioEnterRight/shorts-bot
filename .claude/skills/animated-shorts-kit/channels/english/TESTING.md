# Testing — what ran, what did not (2026-11-30, v2)

`python3 tools/test_skill.py` → all pass (adds: autofix repairs injected free-model mistakes; one-change acting rule).

## Real end-to-end render: gold EN1 script → Kokoro am_michael → timeline → kit 3D → caption layer → mix
| | test | coaster ref |
|---|---|---|
| story length | 63.3 s (+3 s outro) | 60.1 s |
| words/s | 3.11 | 3.26 |
| shots / ASL | 16 / 3.97 s | 18 / 3.3 s |
| edits | dissolves (2-frame-accurate, outgoing frame fades) + travel + whips | 4 cut / 4 whip / 9 dissolve |
| costume | lock maker: shared design + cap, apron, moustache (cast.costume) | period costumes |
| hard gates | PASS after the solver | — |
| render time | ~7 min for 66 s at 540x960 (dissolves render 2 layers) | — |
File: `EN1_test.mp4`.

## Honest gaps
- One shot framed a face ECU where the line named an object (prop close-ups need the beat's `props`).
- Music is a synthesized placeholder (`--bed` for a real track). Free models and edge-tts unreachable here (see Hindi TESTING).
- The coaster pier set exists (`pier`: two coasters with lift hills, anti-rollback teeth, moving train) but the gold EN1
  story is the bank time-lock tale, so the pier was only checked in a still.
