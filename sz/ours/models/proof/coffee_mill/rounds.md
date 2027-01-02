# coffee_mill: rounds

## The type
A shop's double-wheel cast-iron counter mill of about 1900 (the American store-mill type), red with gilt striping. Not one maker's model; no name, eagle or stencil is drawn.

## Measurements and sources (sale listings and search summaries, no museum drawing)
- bargainjohn.com listing, "No 6" double wheel mill (page read): 24 in (61 cm) high, wheels 17 in (43 cm); hinged cast hopper, wooden drawer, porcelain knob, pinstriping.
- Collectors Weekly show-and-tell, a "No. 7" (search summary only): 24.6 in (62.5 cm) high.
- theoldgrainery.com listing (search summary only): wheels 24 in (61 cm), 32 in (81 cm) high: a bigger size.
- Ours: wheels 48 cm (the size the brief asks for; it lies between the 43 and 61 cm of the sources), 65 cm high, 47 cm wide with the handle, 48 cm deep (the wheels; the open drawer adds 15 cm). 4 to 5 cm larger wheels than the "No 6" on almost the same height.

## [A] assumed
The 48 cm wheels (the brief's size; the listed mills of this height have 43 cm). Drawer run 15 cm, lid swing 115 degrees, six spokes with their curve, the grind screw on the drum's front, the medallion, the striping pattern, the drawer's scoop, every small size.

## What makes it
Silhouette: two big open wheels, the brass hopper between them, the waisted pedestal on the moulded foot. Richest details: curved tapering spokes with a rolled rim and gilt lines; the hopper of beans under its lid; the drawer of ground coffee with a scoop. Wear: rims, hub, mouldings; grime: round bolts, under mouldings, in the drawer.

## Keywords this model needs, and where
- procedural modeling: every part, sz/ours/blender/coffee_mill.py (lofted castings, turned rims, swept oval spokes, beans, coffee heap).
- PBR materials: lib/aged.js red paint, brass, steel, oak, walnut, pine, enamel; beans and grounds in the module.
- clearcoat: the red paint and the beans.
- weathering: aged.js wear on edges and grime from the baked numbers; gilt lines of uneven width with gaps.
- ambient occlusion: baked per vertex in Blender.
- shadow mapping, contact shadows, soft shadows, depth of field: the stage's own light and lens.

## Rounds
1. First packs: 81,322 triangles 3.71 MB, then 57,954 and 2.68 MB, then 47,304 and 2.24 MB (brief: about 45,000 and 2 MB).
2. Sheet run 1 (51782137659): opencheck failed (lid through hinge leaf, 1 ray through the shut drawer, flat drawer front), walkcheck passed. Seen: beans like cut stones, framing tight.
3. Sheet run 2 (51783998804): drawer front through the foot moulding (19 points). Repaired: the front sits between the two mouldings.
4. Review by the lane's caller: straight facets on rims, spokes and hopper; plain scoop handle. Repaired: more segments, turned handle, beans smooth with a crease (the 40 degree crease rule lifted for them in coffee_mill.py).
5. Sheet run 3 (51789636644): OPENCHECK pass, WALKCHECK pass, 4 of 4 parts.
   Triangles 53,780, pack 2.33 MB: over the brief's "about 45,000 and 2 MB", spent on the round wheels, spokes and beans.

6. Own faults closed (local checks and stills, no GitHub run): spoke ends run on to radius .222, hub flange thicker; flank ribs rooted under the ledge, tapered out under the drum; dims = measured box. OPENCHECK pass, WALKCHECK pass 4 of 4. Triangles 53,924, pack 2.34 MB. The ribs meet the ledge at a slant and show a sharp corner there.

## Still below the register
The lid's underside is one broad dome with a few odd streaks. The red is flat and streaky in full sun, wear shows little on it. The gilt lines on the foot and pedestal are faint. In the three-quarter view the two wheels cross and read busy. The beans' crease hardly shows.
7. 25 and 26 December: 53,924 down to 45,244 triangles (budget about 45,000), pack 2.03 MB. The check then found the lid's rim inside its hinge knuckles (.4 mm, hidden before by the coarser sample): hinge axis 2 mm further back. opencheck and walkcheck pass.

## r1
- defects: measured with its drawer out (55.6 cm deep): the first picture must show it shut. The lid's inner side shows sharp creases like cracks: the dents of the common brass, far too big on a spun lid.

## r2
- defects: none new: the lid is a smooth spun dome with fine marks. Left: the red is a little streaky in full sun, the medallion is small.

## r3
- defects: none new. Left: pale rubbed paint along the pedestal's flank looks a little like brushed paint.
