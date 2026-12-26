# Shop goods: design, rounds and open faults

Goal: Dio's target picture for the grocery (kept outside the repo), inside and stock room views.

## Design
- Silhouettes: rolled tin seams, jar with a wide mouth and a ball lid, oil can with a soldered shoulder and milled cap, flour sacks as filled cloth, slatted crates, trailing plant.
- Richest details: 32 printed labels of our own (five layouts, own small pictures, six display typefaces); cloth sacks simulated in Blender (pressure, a settling load, a sewn hem with string); woven basket (rods over and under 20 stakes, plaited rim, bound handle).
- Wear: baked `ao` and `edge` on every vertex, taken by lib/aged.js.
- Shape: sz/ours/blender/shop_goods.py. `tin_shelf` and `packet_shelf` are the light twins for shelf rows (306 and 80 triangles).

## Round 1 (GitHub run 51541680893, commit "one kit per page")
Seen in the sheet: ink on cans and cartons stood on black plates (the ageing layer drops the picture's alpha); FLOUR worn to lace and printed upside down on top; jars milky and half empty; white cups lost on their cream ovals; labels too bright; fruit seemed to float; the plaster panel ended inside the picture; basket too orange; a bush dark behind the board.
Changed: ink has its own plain material; wear of the print from 1.6 to .22, no print on top; clearer glass, 200 sweets for 128; blue cups; print 15 % darker; fruit sunk 2.5 mm; larger panels; willow browner; new places for plants and cameras.
The first run (51539187466) died without pictures: three browsers with four kits each ran out of memory. The kit is now made once per page, and the checks open the counter only.
