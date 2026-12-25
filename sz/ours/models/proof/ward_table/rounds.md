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
