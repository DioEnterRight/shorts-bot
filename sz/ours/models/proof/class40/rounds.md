# class40 — inspect-fix rounds (sz/ours/models/MODELS.md)

Brief: the 1963 night mail's engine (train-robbery need: locomotive, diesel, 1963, UK). The library had only American
1870-1915 steam engines, so it is a build. Facts: Wikipedia "British Rail Class 40" and "Great Train Robbery (1963)", read
2026-12-14 (see the INDEX entry's `facts`). Spec: 21.18 m long, 2.74 m body width, 3.91 m to the roof; 1Co-Co1, wheels
1.143 m driving / 0.914 m idling, wheelbase 18.67 m; BR green; D325-D344 split headcode boxes either side of the nose doors.
Pre-r1: the first draft (written at medium effort) was checked against the source before any render and rewritten:
its noses were one mirrored extrusion with flipped faces, its wheel sizes and wheelbase were guesses. r1 is the rewrite.

## r1 (t0 three-quarter, t1 side, t2 back three-quarter, t7 nose close-up, t8 cab-door close-up)
- defects: the cab line sits too far out (8.45 m from the centre): short stubby noses; bogie side frames are a thin bar, the
  wheels read as floating under it; the 'D326' plates are unreadable at sheet distance; the nose top is a flat slab with hard
  edges (a box, not a nose); the green is too blue-teal for BR green; the louvre grilles crowd the cab doors.
- changed: cab line 7.85 m (longer noses), BR green #2a5233, grilles and panel seams moved off the cab, bogie frames 0.32 to
  0.50 m deep, a rain strip at the cantrail, number plates 0.62 to 0.80 m.
## r2 (t0, t1, t2, t7)
- defects: the nose still reads as a box in the close-up: hard top edges and corners.
- changed: each nose extruded with a 10 cm bevel set 6 cm in (rounded nose edges, outline kept).
## r3 (t0, t1, t2, t7, t8)
- defects: noses read right now. The first measured spec check (model_probe) found the height 4.001 m against 3.91 m (roof fans
  7.5 cm proud and a 3 cm roof bevel above the curve) and the width 2.94 m over the grab rails (rails 7 cm off the doors).
- changed: roof curve peak plus bevel = 3.91 m; flush fan grilles with slats; grab rails 5 cm off the door.
## r4 (t0, t1, t2, t7, t8)
- defects: none blocking. Measured 21.18 x 3.926 x 2.92 m (the 1.6 cm below y 0 is the wheel flange under the rail top; 2.92 m
  over the grab rails, body 2.74). Still below the reference: the split headcode boxes are blank, the windscreens are flat
  panes on the slope, no cab interior, the louvre and window layout is stylised [A].
## r5 (model_lib.py round: t0, t1, t2, t7, t8 + the spec check)
- defects: none new. Spec check ok: 21.18 x 3.926 x 2.92 m against 21.18 x 3.91 x 2.92 (worst 0.4 %), 71,150 triangles
  (budget 150,000), 8 grip points (the cab grab rails, parts named 'handle cab<1|2> <L|R><a|b>'). Remaining as in r4.
