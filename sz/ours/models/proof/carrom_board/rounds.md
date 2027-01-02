# carrom_board: facts, keywords, rounds

Facts and assumed things: entry.json. Sources: indiancarrom.co.in (How to play carrom), en.wikipedia.org/wiki/Carrom. The two rule PDFs could not be read.

Keywords used (only what it needs): PBR materials (ply, rosewood, brass, lacquered coins), clearcoat (varnish on the ply, striker), weathering (scratches, powder, rubbed edges), ambient occlusion (baked, mitres and grooves), contact shadows, soft shadows, depth of field. Rigid-body motion by plain mathematics: lib/carrom_play.js.

Round 1. defects: a wide groove at the frame's mitres; ply too yellow; powder hardly seen.
Round 2. defects: two ribs at the outer corners (the beams ran straight past the round corner). Judge 4.07 of 5 (pack 2.88); side by side with the approved cash register it prefers the board.
Round 3. beams follow the corner's curve; white coins warmer. defects: none seen that a film shot shows; the inlay flickers a little at half size.

Checks: opencheck 104 rows, walkcheck 20 of 20 pieces. Game: 25 of 25 aimed shots go in, the same shot gives the same end every time, no two coins overlap at rest.

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the varnish on the frame's top ripples like hammered metal in the sun; the two beams lap at each corner and fight for the same surface (upright stripes at the outer corner, two lines on the top); a pale upright band where the round corner begins.
- repaired: the frame is one piece with the grain turning at the diagonals, the joint is the turn of the grain; the grain's relief is .28 of what it was.

## r2
- defects: fine light and dark lines along the outer edge's rounding (four flat strips); still a pale band at the round corner: the wear mask reads a 22 mm corner as a worn edge.
- repaired: ten strips instead of four; wear weaker than .3 counts as none on the frame.

## r3
- defects: the pale band at the round corner is still there: measured, the corner's side strips carry the bevel's wear (.56) at their top and it fades down the whole side. The lines on the outer edge are finer but not gone in a close view.
- repaired: the weak wear is cut before the vertices share it (shapes.py), so the side of the corner carries none.

## r4
- defects: none at the corner any more: the grain runs round it and turns at the joint. Weak, left: very close (under 20 cm) and against the sun the outer edge's rounding still shows hair-fine lines; the grain's relief on the frame's top is a little restless in a glancing sun.

Rough stage of the film, first look (before any judge): the seven inner pieces ended hanging in the air 6 cm over the board, and the board stood in the room's shade. Now they are lifted over the others and set down again; the test place has the table in the sun under the window.

## r5
- defects: none new in the four stills (the pieces' way does not show in them; it was looked at in the rough film: they land, none hangs). Left from r4: hair-fine lines on the outer edge under 20 cm against the sun.
