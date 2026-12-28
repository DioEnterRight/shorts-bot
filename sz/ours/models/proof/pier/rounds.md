# pier: rounds

## Brief
- Story use: the seaside amusement pier of about 1905 (old place `pier`): people walk on it, buy at the ticket booth, look over the rail, climb down to a boat. The two roller coasters of the old place are not in this model.
- Type: one section, 12.80 x 6.1 m, of an American timber pleasure pier; sections go on end to end.
- Read on 28 December 2026 (search summaries, no measured drawing found): round timber piles 12 to 14 in thick, bents about 14 ft apart, three piles in a bent (environmental review of the Frisco Pier, North Carolina, a pier of 1962); piles 13 ft apart at the pier of South Haven, Michigan, 1904-05; a row of piles is called a bent, Douglas fir piles, a deck 22 ft over the water (Santa Cruz wharf); a wooden ticket booth with a worn hollow in the shelf under its window (Heinz History Center). Page opened: US patent 632,070 (filed 1898, granted 29 August 1899), a ticket holder with a place for each roll and a cash drawer under it.
- Ours: piles 12 to 13 in, bents 14 ft (4.267 m) apart, three piles in each [the count and the distance from the 1962 pier]. [A]: deck 3.20 m over half tide and 5.50 m over the bed, width 20 ft, caps 12 x 12, stringers 4 x 12, planks 3 x 10, braces 3 x 9, rail 1.09 m high, booth 8 x 8 ft with a room 2.35 m high, all other measures, colours, prices and every travel.
- Moves: gate over the ladder (its hook goes up first), lower sash of the ticket window, booth door, cash drawer, three ticket rolls.
- Copies: planks, piles, beams, braces, straps, rail posts, shingles, barnacles and weed are one shape each, drawn as copies; the triangle count of the entry counts a shape once.

## The new film place: tests/lib_test/sets/shore.js
Its water is no solid thing: in the place check alone (?place=1) the sea's materials get depthWrite off, the sign by which film.js leaves out what is not solid. Three runs of the check on 28 December 2026 prove that it still sees real faults:
- as it stands (at 0, 0, 0): ok.
- the pier moved 12 m into the old jetty (at 0, 0, 12): "the model is sunk 12 cm into what is below it" (there the beach begins) and "jetty stringers stands inside the model".
- the pier put 3.2 m deep (at 0, -3.2, 0), so that the last leg of the walk runs under water: "the camera touches the set at 42 moments: 34.45 s under the ground; 34.50 s under the ground; ...".
The film block in the index was not changed for these runs; the changed one lived only in the runs.

## r1
- defects: the letters TICKETS lie in the shadow of the eaves; everything away from the sun is nearly black (door side, benches, under the deck); beams, braces and piles too light and orange, slime and weed hardly to be seen; the clapboards do not read as boards; the room is wild with knots and dark; the broom looks like a box and stands before the calendar. Checks: the door's hinge ran through its casing, screw slots counted as flat planes, the walk ended before a bare wall.
- changed after it: the sign stands on the front eave on two posts; soft fill as in the film; darker tar, greener slime, weed higher up; thicker, steeper clapboards; painted boards in the room, stronger lamp; broom of straw bunches in the corner; wider door casing, screws with a real slot, the walk looks at the shelf and the back wall.

Pictures of r1 seen: all twelve, and five moments of the film place: the section joins the old jetty, planks, piles, ladder, open gate, drawer, rolls and the joined second section stand right.

## r2
- defects: the gilt letters of the sign are dark on the red; on the price sheet the words run into the prices; slime and weed are a loud yellow green; the paint in the room has grey clouds; one looks past the notes and coins in the cash drawer.
- changed after it: cream letters, smaller words on the sheet, dark olive slime and weed, calm paint in the room, a steeper view into the drawer.

Pictures of r2 seen: all twelve, and three pieces near (ladder and piles, drawer, front of the booth). Good: gate with its hook up, door side lit, second section goes on without a step, planks, benches, back wall with hat, calendar, bucket and broom.

## r3
- defects: in the film place the room is still blue and dark with grey clouds on the painted boards; the drawer's front hides its coins there; the ticket window shows no rolls and its upper pane is milky; a dashed light line along the window's lower edge (two faces in one plane); the braces under the wall shelf lean the wrong way.
- changed after it: stronger lamp and fill inside, calm paint set on the finished boards, higher camera at the drawer, another place at the ticket window, clearer glass, jambs end at the wall's face, braces turned.

Pictures of r3 seen: all twelve, and nine moments of the film place. Good: cream letters, dark olive slime with barnacles over it, coins and notes from above, gate, ladder, joined section.

## r4
- defects: none that needs a change. Small and left: at the ticket window only the edge of one roll shows from outside; two sections joined show the same tones of planks again.

Pictures of r4 seen: all twelve, and six moments of the film place (ticket window, door, drawer, rolls, shelf, back wall). The room is light, its boards are calm, coins and notes lie in the drawer, the braces carry the shelf.

Measured on this module: 128,314 triangles (every shape counted once), opencheck pass, walkcheck pass (7 of 7 parts work in the picture, 36.5 s), place check "pier: ok". Lights: booth .43 m from the nearest part (its bulb), deck lamps .43 m (their posts), measured on the mesh with door, gate, window and drawer shut and open; copies (planks, shingles, posts) not measured, they are further off than the plates in front of them.

## Handover
- Done: model, mesh, index entry, film place, four rounds, all checks named above on the same module.
- Fails: nothing.
- Not done here (the lead's part): films, judges, glb, save. Next: `bash <scratchpad>/turn_last.sh python sz/ours/tools/model_lib.py door pier rough`, then mid, final, `model_lib.py save pier`.
- Build again: `bash sz/ours/blender/run.sh pier`; checks: `python sz/ours/tools/model_lib.py open pier`, `... walk pier`, `turn_last.sh python sz/ours/tools/place_check.py pier`.
