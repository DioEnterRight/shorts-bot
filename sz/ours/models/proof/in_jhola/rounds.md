# in_jhola: rounds

A hand prop of the Indian cast (task 1g4a), judged as a hand prop on the cast fixture, not by the model builder's rounds (sz/ours/models/MODELS.md).
It has no model sheet and no GLB (`glb` null in INDEX.json), so it is not a saved build.

## r1
- What this round is: a measurement only (tools/model_probe.mjs on the bench module props/in_jhola, 25 December 2026). No sheet was drawn and no defect list comes from it.
- Probe (r1/probe.json): 0.2047 x 0.54 x 0.336 m, 12612 triangles, 23 meshes, the same as size_m and poly in INDEX.json; the strap is named handle.
- Judged proof (hand prop): sz/ours/cast/proof/props/jhola/. The verdict is in `python sz/ours/tools/cast_round.py status`.
- Opencheck: OPENCHECK pass (41 ok rows). Run on a free runner at commit e359827c (cast/in_props.js, cast/in_kit.js and props/in_jhola.js unchanged since);
  log: shorts-bot-local/proof/2026-12-21_cast1g4a/runner2/cast-prop-jhola/draw.log on the owner's PC.
