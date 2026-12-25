# ward_stool: rounds

## The type
A revolving patient stool of an Indian hospital: round steel seat on a screw spindle, four tube legs with a foot ring. No name drawn.

## Facts and sources
Indian listings (search summaries only): seat 300 to 330 mm, height 450 to 650 or 700 mm by a machine screw, four legs with PVC shoes, some with a foot ring.
[Surgitech](https://surgitechindia.tradeindia.com/patient-revolving-stool-2001850.html), [Height adjustable](https://surgitechindia.tradeindia.com/height-adjustable-revolving-stool-2001851.html)
Ours: seat .34 across, .45 high (the film's order), rising .12.

## [A] assumed
The thread's 12 mm per turn, leg bend, colours, wear.

## What makes it
Silhouette: splayed bent legs, ring, thick round seat. Richest details: the threaded spindle in its bored hub, the dished rolled-rim seat, chipped joints.

## Keywords this model needs, and where
procedural modeling (sz/ours/blender/ward_stool.py), PBR materials (aged.js enamel, satin and nickel steel, rubber), weathering, ambient occlusion, shadow mapping, contact shadows, soft shadows, depth of field (stage).

## Rounds
1. Sheet run 51822974767: walkcheck passed, opencheck failed (spindle collar through the hub, screw slots as a flat sheet).
2. Sheet run 51824023233: opencheck pass, walkcheck pass. Lead's note: long dark streaks on the legs.
3. Legs painted with small chips instead of the wear layer. Sheet run 51824757389: opencheck pass, walkcheck pass, 2 of 2 parts.
4. Judge (pipeline.judge_quality prop, three stills, adviser): ok, ours 4.13, references 2.73; t0 4.3, t1 3.6, t2 4.5; below: detail, surface, design.

## Still weak
The seat's brushing reads as rays from the middle. The hot spots on the chrome ring are bright.

## Last round (the lead's list)
- Turning `seat` now lifts it 12 mm a turn (the part is the screw's axis, `seat swivel`, which stays put; the spindle and seat climb on it). The thread is drawn right-handed with that lead (two starts).
- Sheet run 51828954535: opencheck pass (14 of 14 rows), walkcheck pass (5 of 5). `set({ turn })` still spins the seat without lifting it; only the opening `seat` climbs.
