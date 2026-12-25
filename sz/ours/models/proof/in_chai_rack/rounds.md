# in_chai_rack: rounds

A hand prop of the Indian cast (task 1g4a), judged as a hand prop on the cast fixture, not by the model builder's rounds (sz/ours/models/MODELS.md).
It has no model sheet and no GLB (`glb` null in INDEX.json), so it is not a saved build.

## r1
- What this round is: a measurement only (tools/model_probe.mjs on the bench module props/in_chai_rack, 25 December 2026). No sheet was drawn and no defect list comes from it.
- Probe (r1/probe.json): 0.1641 x 0.3374 x 0.2523 m, 16380 triangles, 30 meshes, the same as size_m and poly in INDEX.json; the bent wire welded to the frame is named handle.
- Judged proof (hand prop): sz/ours/cast/proof/props/chai_rack/. The verdict is in `python sz/ours/tools/cast_round.py status`.
- Opencheck: OPENCHECK FAIL, one row: `FAIL sections -: the model lists no sections (api.sections): what is inside it?`. It is an open wire frame with no room inside; the row is left red, not silenced. Every other row passes. Run on a free runner at commit e359827c (cast/in_props.js, cast/in_kit.js and props/in_chai_rack.js unchanged since);
  log: shorts-bot-local/proof/2026-12-21_cast1g4a/runner2/cast-prop-chai_rack/draw.log on the owner's PC.
