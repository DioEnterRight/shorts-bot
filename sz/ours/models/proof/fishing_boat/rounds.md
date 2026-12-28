# fishing_boat: brief and rounds

## Brief
A small wooden motor fishing boat with wheelhouse, painted blue, for stories of the 1930s to the 1950s on a European coast. It replaces `blend/boat_fishing_blue`.
Type: a Danish oak motor cutter with a sharp stern and the wheelhouse aft, about 1932.

### Sources
- oostendevooranker.be/en/ships/vesterhavet-ng63: Baltic cutter of 1932: length 12.20 m, width 4.20 m, depth 1.65 m, Danish oak, first painted all blue, fished in the Great Belt and the Baltic until about 1976. → length, width, colour, wood.
- woodenships.co.uk (converted Danish MFV, Esbjerg 1941, 56 ft): 2.5 in oak planks on heavy sawn oak frames, iron nails; high bulwark on oak stanchions with a heavy cap rail; straight laid pine deck on oak beams; wheelhouse aft; the main boom works as a derrick; engine room aft behind a bulkhead; two-stroke engine right on the shaft, no gear box; two-bladed propeller of variable pitch. → build, layout, drive.
- boatshed (Danish cutter of 1950, text of a search result only, the page refused): two-bladed variable-pitch propeller, direct drive, wheel steering.
- visitdenmark.com, cutter Elisabeth K571, restored to her look of 1941, at sea in October 1943. → the type was at work in 1943.
- oldmarineengine.com (a post on a single-cylinder engine): flywheel about 105 cm across, cylinder 150 cm tall. Hot-bulb engines were started with a blowlamp on the bulb.
- wildmuir.co.uk/fish/fishingports.htm: port letters in use; no port is listed as QX (the table breaks off after RA). → `QX 47` is invented.

### Sizes (metres)
Hull 12.2 over stem and rudder, 4.2 over the rubbing strakes; keel's under side to the water line 1.65 (depth of the source, taken as draught [A]); keel blocks 0.25; with mast, blocks and shores 12.51 x 8.11 x 5.01.
Rooms: after store x -5.0 to -3.55, engine room -3.5 to 0.28, hold 0.33 to 2.65, forecastle 2.70 to 4.95, chain locker before it; wheelhouse x -3.04 to -1.44, 1.60 wide, floor 2.63, ceiling about 4.5 (a man of 1.84 stands in it).
Propeller 0.84 across, shaft 0.75 over the under side of the keel.

### [A] assumed
All else: lines of the hull, room lengths, every engine part and its place, 30 hp engine with a flywheel of 0.67 m (smaller than the one of the source, so that it clears the keelson), pitch gear by lever, rod and crank, dynamo by belt with battery and electric lamps, winch by an upright shaft from the engine's front end, steering by wires to a tiller, hatches, all travels, colours inside, gear on deck, furniture.
It is a boat of the North Sea and the Baltic, not of Brittany, Spain or Portugal: for a story there it is the right size and age, not the local type.

## r1 first whole boat (12 views, 208,882 triangles)
Pictures of r1 seen: small1.jpg, small2.jpg (all 12), and nine of them large.
- defects:
  - a strip of bare oak shows along the deadwood at the stern: the keelson is wider than the hull there.
  - the propeller is nearly black, and the shaded bottom of the hull is too dark.
  - the sky shines through the seams of the bulwark boards.
  - the edges of the hatch holes flicker in a saw-tooth: two faces lie in one plane (hold hatch, engine hatch).
  - hot spots of the forecastle lamp on the rungs of the ladder.
  - the bolts of the cylinder head sink into its slope.
  - no view shows the whole boat; view 8 stands too close to the cylinder.
  - lamp points: 33 cm from the wheel (wheelhouse), 30 cm from the hold bulkhead (second lamp of the engine room); 41 are asked for.
  - walk: the camera goes through the engine cylinder; 11 of 34 working parts are not seen while they move.
  - the bunk drawer goes further out than it is deep.

## r2 the repaired boat (13 views, 209,014 triangles)
Pictures of r2 seen: small1.jpg, small2.jpg, small3.jpg (all 13), and views 0, 1, 8, 9, 10, 12 large. All defects of r1 are gone in the pictures.
- defects:
  - the ends of the last deck beams stick out through the planks under the belt at the stern (small white triangles, view 1).
  - grey clouds of grime on the fish pound boards (view 9), a little on the bunk boards.
  - the bow is cut off in view 0 and view 12.
  - walk: 32 of 34 parts seen at work; the left side window (behind the lifebuoy) and the knife switch (camera arrives too late) not; camera 3.7 cm from the window box at 39 s.

## r3 the final module (13 views, 208,998 triangles, module 3429be77432be971)
Pictures of r3 seen: small1.jpg, small2.jpg, small3.jpg (all 13), views 0, 1, 9, 11, 12 large, the place still in the meadow, and eight stills of the walk film (30, 36, 42, 46, 57, 64, 72, 77 s). All defects of r2 are gone.
- defects: none that needs a change.
  - remark: the lamps of the engine room and the forecastle are rather yellow.
  - remark: one bright spot on the edge of the open cupboard (view 11).
  - remark: view 12 shows the hull as see-through lines, not as a clean cut.
  - remark: the deck in the shade is a little blue in the meadow (light of the sky, outside).

Changed since r2: the deck beams end inside the planks; less grime on the boards; views 0 and 12 stand further off; the sky no longer colours the rooms (own boxes in `indoors()`); the cabin switch turns the lamps over, and the film starts with them off; flywheel and propeller turn 340 degrees in the film, so that the check sees that they are coupled; keys of the walk at the left window, the lantern and the knife switch.

Checks on that module: spec ok; open pass; walk pass, 34 of 34 parts in 78 s; place check ok.

## r4 wheel ratio (6 views: 0, 1, 2, 5, 6, 11; 208,998 triangles, module 68a7e7c034edf021)
Pictures of r4 seen: small.jpg (all 6 views).
- defects: none that needs a change.

Changed since r3: a full rudder (35 degrees) was exactly 2 turns of the wheel, so the wheel looked unmoved and the film stopped at 11.70 s. It is 1.9 turns now (one turn = 18.4 degrees of rudder). Nothing else changed.

Checks on this module: spec ok; open pass; walk pass, 34 of 34 parts in 78 s. Film page drawn at 11.70 s and 0.45 s and 1.0 s after the start of each of the 34 openings (65 moments): no lib_test line; before the change the same page said 'steering wheel' at 11.70 s.
Also drawn 0.15 s after the start of each opening (32 moments, where the old fault showed): no lib_test line.
