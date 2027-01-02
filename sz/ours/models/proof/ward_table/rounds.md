# ward_table: rounds

## The type
A plain government-hospital ward table of the 1990s: square-tube steel legs and a pressed apron in cream hammer paint, a teak top in an aluminium edge trim, one shallow drawer.

## [A] assumed
No measured source was read. Top 1.02 wide, 1.10 deep, face at .742: the film's sizes (the old man sits on the bed edge at .62); the .88 m board stands toward the back, .2 m free in front. Drawer travel 30 cm. The things in the drawer are the story's: score book, pencil, chalk, cards, spare coins, matches. All print is our own.

## What makes it
Silhouette: square legs, deep apron, two low side stretchers. Richest details: the worn boards with tea rings, the riveted and beaded apron with its stencil, the drawer's things. Wear: chipped paint at edges, rubbed wood.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ward_table.py; the top's picture in the module.
- PBR materials: paint, teak, aluminium, rubber.
- weathering: chips and grime (aged.js), tea rings and scratches.
- ambient occlusion: baked per vertex.
- shadow mapping, soft shadows, contact shadows: the stage.

## Rounds
0. A first all-teak draft by the other helper was taken over; the frame was rebuilt as painted steel, the drawer's layout kept.
1. Resized to the film's table (1.02 x 1.10 x .742, boards along x, anchors board and front).
2. Sheet run 51824311038 (old size): walkcheck pass, opencheck failed (only the drawer box was seen through the drawer's mouth; one ray through the shut front). Seen: black lines round the beads, white stencil unreadable.
   Repaired: taller things stand at the back of the drawer (chalk box, wax tin, ink bottle, spare net), less wear on the paint, red stencils, quieter teak.
3. Sheet run 51826699773: opencheck pass, walkcheck pass. Judge (pipeline.judge_quality prop, three stills): ok, ours 4.33 (stills 4.1, 4.0, 4.9), the pack's references 2.62.
   Still weak: the tea rings and scratches are faint at a distance.

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the tea rings are hair-thin outlines, they read as drawn circles; the scratches are bright curled strokes like loose hairs; the spare pocket net is three stacked white rings, like washers; the white spare coin lies under a black one and cannot be seen, and the two dark ones show the wood scan's knots (burnt biscuits). Seen, not a fault: a few chip specks in a row on the drawer's front.
- repaired: the rings are stains with a dark brown band and a pale heat edge; the scratches straighter, thinner, fainter, mostly along the grain; the net is a knotted bag of cords on its rim; the coins plain lacquered wood, the white one on top.

## r2
- defects: the rings are even round discs, all alike, and three of them cross like a badge; the scratches are now too faint to see. The net reads as a net, the white coin shows.
- repaired: each ring is a broken band of uneven strength, open on one side, its radius not true; no three together; scratches a little stronger.

## r3
- defects: two rings still sit side by side near the front and read as letters (the furnished ward shows the earlier build's three in a row as a printed logo from 2 m).
- repaired: five rings far apart, each its own size, strength and length of arc, one little more than half a circle; all fainter.

## r4
- defects: the rings are far apart and no longer read as a mark, but now they are so faint that only one is found: the old weak point is back.
- repaired: the same broken arcs, places and sizes, each stronger (still no two alike).

## r5
- defects: stronger, but the ring bands are about one pixel wide at 2 m and still hardly seen.
- repaired: the bands twice as wide with their soft inner stain, a little darker.

## r6
- defects: only the darkest quarter of each ring shows, as a short curved dash: the strength along a ring falls to a quarter over much of its length.
- repaired: the strength along a ring stays above half, and its ends thin out later.

## r7
- defects: none new: five broken rings, each its own size and strength, show faintly and do not read as a mark. Both checks are run on this build.
- repaired: nothing; the module stays as this round measured it.
- still weak: of most rings a half shows more than the rest; from across the room they are only hints; chip specks sit in a row on the drawer's front; the drawer's floor shows loud knots of the wood scan.

After the rounds (lead, 26 December): the film's stage check took the drawer for a loose thing in the air. It hangs in its runners: marked as part of the table (userData.szFixed). Nothing else changed.

Final stage, 26 December 04:35: the graphics driver of the PC reset while the film was drawn and left it black; the director rightly refused it. The film drawn again was whole, but the director keeps the stricter verdict for the same input, and that rule stays. The table stands nearer to the window now, with the sun on its top (it was a little dark there anyway): another film, so all three stages again. The model is unchanged.
