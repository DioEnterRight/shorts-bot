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

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the screw thread reads as crossed spikes (8 straight steps a turn dip into the spindle and stick out); the tube legs stop just outside the hub, their cut ends and a gap show; the seat's brushing fans out as rays from the middle; the foot ring carries white-hot spots; the four screws under the seat sit half in the sloped plate with a black gap under them.
- repaired: thread at 24 steps a turn; the legs run into the hub; seat with fine scratches that have no direction; the ring rougher and reflecting less; the plate flat under its screws.

## r2
- defects: the thread is now a true coil and the legs run into the hub. The rays on the seat are still there, so they were never the brushing: the two loose bead rings (56 sides) on the pan (72 sides) bake a star into the corner shade. The foot ring's two hot spots are still white. The screws' slots hang out under their heads as black tags.
- repaired: the two beads are pressed into the pan's own section (one surface, the same 72 sides); the ring rougher and its worn places dull; plain six-sided bolt heads instead of the slotted screws.

## r3
- defects: the rays are gone, the foot ring has no white spots, the bolt heads sit flat. Close up the seat's top is now a bare flat grey, with no sign that anyone ever sat on it.
- repaired: a use picture on the seat: the middle rubbed pale, arcs from turning, dull patches and small dings.

## r4
- defects: none new that a shot would show: the seat now reads as used. Both checks are run on this build.
- repaired: nothing; the module stays as this round measured it.
- still weak: in a low sun the rim's front carries one warm bright spot; the hub's shaded side shades a little wavy; very close, the arcs on the seat are more regular than real ones.

After the rounds (lead, 26 December): the film's stage check took the "screw column" for a loose thing hanging in the air. It is the threaded axle the seat turns on, held by the hub; it is called "screw axle" now. Shapes and motion unchanged.

The film's rough stage (26 December): refused for a glare blob on the seat: the camera looked straight into the sun's mirror image. The stool now stands turned, the window behind the camera (film block, yaw 180); the model is unchanged.

Still weak, seen after r4 and not repaired: fine lines on the underside of the seat's rim (the seat picture smears there); a warm glint on the rim; the arcs on the seat are a little too regular.
