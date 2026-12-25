# coffee_mill: rounds

## The type
A shop's double-wheel cast-iron counter mill of about 1900 (the American store-mill type), red with gilt striping. Not one maker's model; no name, eagle or stencil is drawn.

## Measurements and sources (sale listings and search summaries, no museum drawing)
- bargainjohn.com listing, "No 6" double wheel mill (page read): 24 in (61 cm) high, wheels 17 in (43 cm); hinged cast hopper, wooden drawer, porcelain knob, pinstriping.
- Collectors Weekly show-and-tell, a "No. 7" (search summary only): 24.6 in (62.5 cm) high.
- theoldgrainery.com listing (search summary only): wheels 24 in (61 cm), 32 in (81 cm) high: a bigger size.
- Ours: wheels 48 cm (the size the brief asks for; it lies between the 43 and 61 cm of the sources), 65 cm high, 40 cm wide with the handle, 27 cm deep. 4 to 5 cm larger wheels than the "No 6" on almost the same height.

## [A] assumed
Drawer run 15 cm, lid swing 115 degrees, six spokes with their curve, the grind screw on the drum's front, the medallion, the striping pattern, the drawer's scoop, every small size.

## What makes it
Silhouette: two big open wheels, the brass hopper between them, the waisted pedestal on the moulded foot. Richest details: curved tapering spokes with a rolled rim and gilt lines; the hopper of beans under its lid; the drawer of ground coffee with a scoop. Wear: rims, hub, mouldings; grime: round bolts, under mouldings, in the drawer.

## Keywords this model needs, and where
- procedural modeling: every part, sz/ours/blender/coffee_mill.py (lofted castings, turned rims, swept oval spokes, beans, coffee heap).
- PBR materials: lib/aged.js red paint, brass, steel, oak, walnut, pine, enamel; beans and grounds in the module.
- clearcoat: the red paint and the beans.
- weathering: aged.js wear on edges and grime from the baked numbers; gilt lines of uneven width with gaps.
- ambient occlusion: baked per vertex in Blender.
- shadow mapping, contact shadows, soft shadows, depth of field: the stage's own light and lens.
- instancing: not used as GPU instancing; the beans are one merged mesh (one draw call each tone).

## Rounds
1. First packs: 81,322 triangles 3.71 MB, then 57,954 and 2.68 MB, then 47,304 and 2.24 MB (brief: about 45,000 and 2 MB).
