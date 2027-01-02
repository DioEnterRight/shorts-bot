# ward_locker: rounds

## The type
The steel bedside cupboard of an Indian government ward: drawer above, one door below with a shelf, tube legs, gallery rail round the top, pale green hammer paint.

## [A] assumed
No measured source was read. .46 x .44 m, top .79 m. Door swing 110 degrees, drawer travel 27 cm. All medicines are our own brand ("SITARA PHARMA"); no real maker or pack design.

## What makes it
Silhouette: tall box on short legs with a bent rail. Richest details: the stocked shelves, the hinged ribbed door, the folded towel and tumbler. Wear: chipped paint, stained cartons.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ward_locker.py; cartons' print in the module.
- PBR materials: paint, steel, glass bottles, card, foil, terry cloth.
- weathering: chips and grime (aged.js), stains on cartons and labels.
- ambient occlusion: baked per vertex.
- clearcoat: bottles and paint.
- shadow mapping, soft shadows, contact shadows: the stage.

## Rounds
1. Sheet run 51824311038: walkcheck pass, opencheck failed (only two depths seen in the drawer). Seen: black lines at every edge from too much wear, brush streaks on the tumbler, a thermometer like a stick, "BED 7" cut off.
   Repaired: less wear and grime on the paint, smooth steel, a glass thermometer with its red column, the plate redone, the drawer's view from lower.
2. Sheet run 51826699773: one ray slipped along a seam of the shut drawer. Not a repair of the model: the check's sample was moved off the middle (outline and eye by 3 mm and less). The cause is taken to be rays running edge-on along the mesh edges at x = 0; confirmed by the lead on 26 December: of 441 rays from the exact middle one slips; from .05 mm, .5 mm and 3 mm beside it none does. A gap would show in all four; it is the arithmetic of a ray running exactly along a mesh edge. The table drawer's eye is still centred and passes.
3. Sheet run 51828949278: opencheck pass, walkcheck pass. Judge: not run yet (the PC was given to the reel's render; to run on t0, t1, t2).
   Still weak (seen at full size): the steel tumbler is plain, the small print on the cartons is soft, the front bottles hide the labels behind them.
4. The wear cut had taken the chipped edges the brief asks for: knocks added where hands and mops reach (rust and dark steel in a ring of primer). Sheet run 51829835530: opencheck pass, walkcheck pass. Seen at full size: the chips read. Judge still not run.
