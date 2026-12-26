# ward_fan: rounds

## The type
An old Indian three-blade ceiling fan, cream-white, 1200 mm sweep: canopy cup, down rod, motor casing that turns with the blades, trim ring. No maker's name.

## [A] assumed
1200 mm sweep (the common Indian size), rod length, casing shape, blade pitch 11 degrees and cup, the dust. No source read.

## What makes it
Silhouette: three broad rounded blades under a round motor on a short rod. Richest details: the brass trim ring and finial, the blade irons with their screws, dust thick at the blade edges.

## Keywords this model needs, and where
procedural modeling (sz/ours/blender/ward_fan.py), PBR materials (aged.js paint, brass, steel), weathering (dust picture, wear), ambient occlusion, shadow mapping, soft shadows, depth of field (stage).

## Rounds
1. Sheet run 51822974767: walkcheck passed, opencheck failed on flat face (screw slots under one mesh name). Seen: blades thin and plain, irons like bent wire.
2. Sheet run 51824023233: opencheck pass, walkcheck pass (pressed irons, pressed line on the blades, screws named one by one).
3. Judge (pipeline.judge_quality prop, three stills, adviser): ok, ours 3.7, references 3.2; t0 3.1, t1 4.5, t2 3.5; below: detail, surface, design.

## Still weak
The wide view reads plain: the dust picture hardly shows from below, the blades are one flat tone.
