# cricket_bat: rounds

A hand prop or spare thing of the Indian cast (task 1g4a), not judged by the model builder's rounds (sz/ours/models/MODELS.md).
It has no model sheet and no GLB (`glb` null in INDEX.json), so it is not a saved build.

## r1
- What this round is: a measurement only (tools/model_probe.mjs, 25 December 2026). No defect list comes from it.
- Probe (r1/probe.json): 0.1236 x 0.6615 x 0.0618 m, 21580 triangles, 9 meshes.
- Pictures: sz/ours/cast/proof/props/cricket_bat/; the verdict is in director_mid.json there.
- Opencheck: not run (nothing on it opens).
- Judge (cast_round.py bat-judge): not passed, 5 of 5 fix rounds used on 25 December 2026. r2 and r3: the back boot stood open (its foot stays flat now); r4: the blade ran through the ball (true: the swing is
  smoother and the ball faster now, tests/bat_fixture/ball.mjs); r5: the ball "changes place" and "is never met". The strip shows frames 141, 142 and 143 of its flight: coming, on the face, leaving.
  My reading: three neighbouring frames of a flying ball were taken for a ball lying still. No sixth round was asked. What would help: a ball trail or a slower ball, and a close-up of the contact.
- Second try, 26 December 2026 (cast_round.py bat-judge): passed the strict judge, 1 of 5 fix rounds used. The first verdict was right about the lower fist at the finish: the handle lay in front of its fingers,
  because the rig gives a later drawn arm's depth to the fist it crosses. New backlift and finish poses, and tests/bat_fixture/sight.mjs, which finds this without a render. The ball drags a trail and leaves slower.
  The first try's rounds are kept in sz/ours/cast/proof/props/cricket_bat/rounds_try1.json.
