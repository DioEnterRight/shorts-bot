# hospital_ward

Keywords: procedural architecture, PBR materials, weathering, ambient occlusion, emissive lighting (tube), shadow mapping, soft shadows, cloth (curtains), depth of field.

Round 1. defects: brown ceiling, sun leaks past the shadow map's edge, tube light burns out the wall, curtains like corrugated tin.
Round 2. repaired. Judge 2.62 (needs 2.6 in every picture, one had 1.92): empty room.
Round 3. door moved to the right wall for the film, furnished: beds, lockers, table with the board, stool, screen, drip, fan, clock, water pot, bin.

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the whitewashed ceiling reads pink brown; the steel push and kick plates of the door read as brown boards; the lower door panels are blotched (too few shading rays); the sun leaks into the corridor (a hard bright edge on its wall and floor); the sheet with the trees outside counted as part of the room (13 m wide), so the size row failed.
- repaired: cooler whitewash, lighter satin steel, three times the shading rays and the grain along the panels, the shadow map covers the corridor too, the trees stand beside the room in a group of their own. The entry's size now is the whole building part with its corridor.

## r2
- defects: the lower door panels are still blotched (it is the grime mask: a let-in panel counts as a dirty corner all over); the wall socket has no holes. Ceiling, plates, corridor and size are right now.
- repaired: the panels have their own paint with little grime; three holes with brass sleeves in the socket.

## r3
- defects: none that a film picture shows. Weak, left: the window's picture of trees is a soft sheet (no depth if the camera walks along it); the curtains hang in even folds; the corridor is bare.

Rough stage of the film (26 December): the director refused the curtains: jagged hems (the folds were cut too coarsely), and an open window leaf stood right before the gathered curtain, so that one seemed to pass through the other. Repaired: finer folds, a level heavy hem, the curtains hang 18 cm clear of the open leaves; bed number 8 no longer hides behind one. The meadow was the wrong place too (open sun through the wall behind the camera, grass through the floor): the ward now stands in a courtyard with indoor light (tests/lib_test/sets/courtyard.js).

## r4
- defects: none new; the curtains hang level and clear of the leaves. Left: the trees outside are a soft picture, the corridor is bare.
