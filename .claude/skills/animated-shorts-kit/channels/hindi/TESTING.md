# Testing — what ran, what did not (2026-11-30, v2)

`python3 tools/test_skill.py` → 22/22 pass (adds: autofix repairs injected free-model mistakes; one-change acting rule).

## Real end-to-end render (this workspace): gold R1 script → Kokoro hm_omega voice → timeline → kit 3D → Roman layer → mix
| | test | Nariyal ref |
|---|---|---|
| story length | 76.1 s (+3 s outro) | 85.2 s |
| words/s | 2.77 | 2.78 |
| shots / median | 21 / 3.63 s | 20 / 3.8 s |
| hard gates (framing, occlusion, camera-in-wall) | PASS after the solver, 0 model calls | — |
| picture | real 3D: Indian places, shared white-ball cast in Indian clothes, props from the beats | 3D bazaar, flat cast |
| render time | ~6 min for 79 s at 540x960 on 2 CPUs | — |
File: `R1_test.mp4` (delivered next to the zip).

## Honest gaps
- **Backgrounds are still sparser than the refs** (refs: shelves packed with goods, crowds, carts in every frame). Mid-ground
  dressing + background people were added; still below the refs' density.
- **Music is a synthesized placeholder.** Pass a real track with `mix.py --bed`. No licensed music source is reachable here.
- **Free models not run.** FreeLLMAPI is unreachable from this workspace. What was proven instead: every packet builds,
  and `autofix.py` turns a fenced/broken/misspelt reply of the gold script into a validator-clean script with no model repair.
- **edge-tts blocked here**; Kokoro word times are used (timeline accepts edge-tts WordBoundary times unchanged).
- Reference measurements were re-checked against the uploaded reels (durations match evidence/*.md to 0.1 s).
