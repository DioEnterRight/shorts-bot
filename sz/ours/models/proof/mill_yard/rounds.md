# mill_yard: American flour mill with its loading yard, 1920-1950

Brief: the first English test film (flour-dress) goes back to the mill: the printer's table stands in the yard, a girl walks through the gap in the fence, the camera flies over the lane.

Facts, with where they were read (26 December 2026):
- Minden Flour Milling Company, Nevada (National Register form 78001721, shpo.nv.gov): red brick, three storeys with basement and attic, 32 x 48 ft; end walls rise above the roof as parapets; four steel silos 45 ft high and 23 ft across under a sheet-metal roof, joined to the mill by corrugated iron; a one-storey covered loading dock; 2-inch floors on 3 x 12 joists, heavy timber posts.
- Eureka Flour Mill, Maryland (Maryland Historical Trust, NRID 496): brick, 3 1/2 storeys, loading doors on every floor of the middle bay with a hoist under a hood, the mill's name in the brickwork.
- Spokane Flour Mill, Washington: four storeys to the street, a shed for loading in all weather, concrete grain bins added in 1939 (search result only, page not read).

Assumed [A]: four storeys (14 x 10 m), arched window heads, silos of concrete 5.8 m across and 16.4 m high, floor heights, the plan of the yard, the painted name (TALLGRASS FLOUR, invented), every travel of the moving parts.
Taken from the library: pallet and crate (shop_goods.js), barrel and hand truck (corner_grocery_inside_mesh.js).
Budget: 150,000 triangles for mill and yard; ground, trees and hills are a group of their own (land) and stay outside the measured model.

Before round 1 one look at the blockout (six views, 540 x 960): brick too orange, flour dust read as paint drips, sack print broken over the edges, ruts invisible, far trees faceted, puddles deep blue. Changed: calmer brick, faint dust, print laid by the girth of the sack, ruts as pressed strips with ridges, smooth trees, paler earth.

## r1
Looked at: six views (front, right, eye level at the dock, from above, fence, stock room).
defects: the fence is near black on its shade side; far woods are single balls; puddles still too blue; the stock room's sacks have pointed ends; the brick has no soot or rain marks; the yard floor is bare.
Changed: paler fence boards, woods in belts, browner water, rounder sack ends, soot under the cornice and the stone band, straw round the loading place, own skids under both stacks. Opencheck: the panes were not declared (now fixed, with the reason); the other failed rows were overlooked here and are listed under r2. Walkcheck: the hoist wheel and the hand truck were out of the picture; the walk now looks up at the wheel and passes the truck.

## r2
Looked at: the same six views. Good: brick with rain marks, sacks and their print, dock, door, canopy, ruts. Walkcheck passes.
defects: opencheck fails 8 rows (loft leaves: gaps between boards, they cut into their frame and the brick; dock door: gaps between boards, wheels touch the rail's brackets; the rope runs into the hook's ring and the wheel's spokes into the axle); the fence is blue-black in the shade; the lawn is one flat green; single far trees stand on each other.
Changed: boards meet without a gap, the loft leaves hang before the wall's face, shorter brackets, rope and hook are one part that hangs from the wheel, the axle turns with the wheel; warmer fence, mottled lawn, lower far trees. View 5 now looks from the garden side (the fence in the sun).

## r3
Looked at: front, right, eye level at the dock, from above, from the garden behind the fence, stock room. Opencheck and walkcheck pass on this build.
defects: the old name on the side wall is cut by the brick piers; tufts of grass are dark specks on the lawn (their back faces are lit from below) and too few; far trees stay simple round shapes (kept: they stand 60 m and more away).
Changed: the side name is gone; blades are lit alike on both faces, a third more of them.

## r4
The picture of the repairs of r3 (opencheck and walkcheck pass on this build; mill and yard 146,891 triangles, land 142,288). Looked at: front and garden view, and the row of single things (only the silo stood in that picture).
defects: grass on the lawn stays thin; far trees are simple. 
Director on r4: the judge's own word is pass; two rows keep it at fix: the door test film (below) and sacks of two stacks that cut into each other (t5). Notes: the footing under the dock is flat blue-grey, the lamp is not in the list of things, silos are concrete where the sources name steel ([A], kept: Spokane had concrete bins).
Changed: sacks stand 60 x 42 cm apart, a dark stone footing, the lamp is a thing of its own.
Not done: the door test film (rough, mid, final) that `save` asks for needs rendered films; this job allowed stills only. The model is in the library, not saved.

## r5
The picture of the repairs asked for by the director (same six views).
defects: thin grass on the lawn and simple far trees, as in r4.

Director on r5: fix, for one blocking reason only: the door test film (rough, mid, final) does not exist, because this job allowed no rendered films. No picture has a gap or a clip any more. Notes left as they are: no hood over the hoist beam, roller stands stand on the upper floors and are hardly seen, wires cross the front.
Tools used: model_lib.py (round, open, walk), opencheck, walkcheck, spares.mjs, spares_index.py (mill_yard added to its table of years), pipeline.director. The entry itself was written into INDEX.json by a small script, since model_lib.py has no command for a new entry.
