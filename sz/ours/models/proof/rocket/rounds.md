# rocket: a crewed two-stage launcher, whole

Brief: replaces `blend/rocket_white_red` (cartoon rocket of 11 m: white body, red nose, red bands, checks at the tail, four red fins). Role kept: a white rocket with red parts. Now a real type in real size with its inside.
Type: American **Saturn IB** with crew capsule, flown 1966-1975 (with crew 1968-1975), all-white dress. Invented name METEOR, no flag, no agency.

## Sources
- First stage 24.44 x 6.53 m, fin span 12.02 m, eight fixed fins, nine tanks, eight engines, the four outer ones swing: en.wikipedia.org/wiki/S-IB
- Second stage 17.81 x 6.61 m, instrument unit 0.91 x 6.61 m, total 68.1 m, 43.2 m without the spacecraft: en.wikipedia.org/wiki/Saturn_IB, NASA SP-4012 vol. 3 table 1.23
- First stage engine: 912 kN, chamber of 292 tubes (University of North Dakota engine page)
- Capsule 3.48 m high, 3.91 m at its foot, side hatch 0.74 x 0.86 m, side windows 9 in; service module cylinder 4.52 m, bell 3.88 m long, 2.50 m wide: en.wikipedia.org/wiki/Apollo_command_and_service_module
- Stand: eight hold-down arms spread evenly on a concrete pedestal, held for nearly four seconds: NASA "Moonport"

## Sizes as built
Ground y = 0, stand top 8.23, foot of the rocket 8.85, top 76.95 (rocket 68.10 m).
**Capsule ring: diameter 3.91 m, height 65.06 m over the ground (56.21 m over the rocket's foot).** The node `capsule` (parent `service module`) has its origin there. `set({ capsule: false })` takes capsule and escape tower away and leaves the bare ring; export `CAPSULE_RING = { d: 3.91, y: 65.06 }`.

## [A] assumed
Tank diameters 1.78 and 2.67 m; gimbal angles 8 (first stage) and 7 degrees (upper engine); upper engine 3.38 m long, mouth 2.01 m; pedestal 12.8 m square, 8.23 m high; cone 8.53 m with four leaves that open 45 degrees; places and shapes of all pipes, pumps, bottles, boxes, lamps, baffles, cabin furniture; colours inside; red bands. The two hinged cutaway doors do not exist on a real rocket. The hatch is lower than the real one (0.62 m) so that it clears the cover.
Fins: **fixed, without rudders**. The brief asked for turning rudders; the real type has none and steers with its engines, so they were not invented.

## r1
Pictures of r1 seen: all 17 (grid of whole pictures, t0-t3 also large).
- defects: the look through the first stage cutaway (t4) is black: the opened door shades it and the tank has no lamp
- defects: engines and bells under the tail (t1, t2) and all metal in the engine bay (t3) nearly black
- defects: a rail of the stand runs across the close picture of the engines (t2)
- defects: the side away from the sun is almost black (t9, instrument hatch)
- defects: 240,488 triangles, 488 too many; the first cutaway's inner edge runs through its frame
Done: a lamp of its own in the tank, lighter metals, the soft fill of the film also in the stage pictures, camera inside the rail, frame recessed on the hinge side, 239,126 triangles.

## r2
Pictures of r2 seen: all 17 (grid), t3, t6, t12, t15 and t16 also large.
- defects: the suction lines of the eight engines end in the air 30 cm above their pumps (t3)
- defects: the copper wiring of the second engine runs through the bell (t6)
- defects: copper pipes still read black (t4, t7, t8)
- defects: flames and smoke too weak in daylight (t15)
- defects: through the instrument hatch only the tank roof shows, not the boxes (t9)
Done: lines led into the pump ends, wiring laid over the bell, lighter copper, stronger flame and thicker smoke, camera level with the boxes.

## r3
All 17 views, module of commit 01956906 (236,512 triangles). The full open and walk checks ran on this module.
Pictures of r3 seen: r3/small.jpg, and ten film stills (4, 18, 24, 29, 33, 42, 49, 54, 59, 71 s).
- defects: adapter panels 2 and 4 brush the adapter skin as they swing (4 and 6 points); one ray meets the open rim of the oxygen tank floor; at 52.8-55.6 s the film shows 87 % open air beside the escape tower. All three get a fix in r4.
- better than r2: the pumps, the tank walls and the second engine are no longer black; the suction lines run into the pumps.
- weak, left so: the pump at 24 s is still dark in its middle; the outside wall around the instrument hatch is in shade.

## r4 (last, on the final module 6446a96e2a68f987, 236,644 triangles)
All 19 views, drawn again after the last change (new: t16 without the stand, t17 the bare capsule ring).
Pictures of r4 seen: r4/small.jpg, and nine film stills (47-55 s) of the tower, the hatch and the cabin.
- defects: none left that needs a change.
- fixed since r3: the adapter panels swing clear, the oxygen tank floor is closed, the film stands nearer at the tower. In the film the tower now leaves before the crew hatch opens: before, its cover rose through the open hatch.
- fixed: with `stand: false` the rocket stood 1.10 m deep in the ground; now its bells stand at y = 0 (measured on the mesh).
- the parts carried by the rocket are marked szFixed for the film's stage check.

## Checks on the final module
Open check pass, walk check pass (26 of 26 parts, 73 s), spec ok (13.3 x 77.2 x 13.3 m, 236,644 of 240,000 triangles), place check ok, film registered, the film's stage check pass without findings. Lamps 43 cm or more from everything.

## Handover
- Moves: 8 hold-down arms, tail hatch, 4 outer engines, first stage cutaway, tank cutaway, second engine, instrument hatch, crew hatch, 4 adapter panels, escape tower, service module, interstage ring, second stage.
- Options: `stand: false` hides the stand, `exhaust` 0..1 (0 by default), `capsule: false` leaves the bare ring for space_capsule: diameter 3.91 m, seat at 65.06 m; the rim round it reaches 65.35 m, inside radius 1.46 to 1.955 m at the foot. The open, walk, place and stage checks ran with stand and capsule on; the two options were seen in t16 and t17 only.
- Shut the crew hatch before the escape tower goes, or its cover rises through the open hatch.
- `model_lib.py check rocket` still says FAIL for three rows that belong to the lead: the door-open film, the judge, the save.
- Weak: the type flew 1966-1975, not about 1960. The fins do not turn (the real type has none that do). The stand is the type's own, 8.2 m high, so not low. The outside wall at the instrument hatch lies in shade. The pump picture at 24 s is dark in its middle. The picture of the cover from outside (t14) shows its hatch opening as a dark square.
- Not done here: film, judge, save, replacing the old model.

## r5 (after the mid film's judge)
- defects: the inner sides of the four opened adapter leaves were pale yellow green, the colour of the fields behind them, so a solid leaf looked like glass (mid film, 56 to 58 s). The inside is grey metal now. Colour assumed, not measured; the shape is unchanged.
Pictures of r5 seen: t0.00 and t2.00 (whole rocket, engines); the adapter is not in these four views, the film shows it.

## r6 (after the model judge)
- defects: the clear lacquer on the red paint threw the low sun back as a white spot with a halo on the edge of a fin (r5, 2.00 s). The red outside is matt paint without lacquer now. Shape unchanged.
Pictures of r6 seen: t0.00 and t2.00, the fin enlarged. The spot is gone, the colour is the same red.
