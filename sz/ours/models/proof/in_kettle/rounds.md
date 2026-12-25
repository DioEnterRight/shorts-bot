# in_kettle: rounds

A hand prop of the Indian cast (task 1g4a), judged as a hand prop on the cast fixture, not by the model builder's rounds (sz/ours/models/MODELS.md).
It has no model sheet and no GLB (`glb` null in INDEX.json), so it is not a saved build.

## r1
- What this round is: a measurement only (tools/model_probe.mjs on the bench module props/in_kettle, 25 December 2026). No sheet was drawn and no defect list comes from it.
- Probe (r1/probe.json): 0.3986 x 0.4029 x 0.2758 m, 16614 triangles, 29 meshes, the same as size_m and poly in INDEX.json; the bail is a group named handle.
- Judged proof (hand prop): sz/ours/cast/proof/props/kettle/. The verdict is in `python sz/ours/tools/cast_round.py status`.
- Opencheck: OPENCHECK pass (42 ok rows). Run on a free runner at commit e359827c (cast/in_props.js, cast/in_kit.js and props/in_kettle.js unchanged since);
  log: shorts-bot-local/proof/2026-12-21_cast1g4a/runner2/cast-prop-kettle/draw.log on the owner's PC.
