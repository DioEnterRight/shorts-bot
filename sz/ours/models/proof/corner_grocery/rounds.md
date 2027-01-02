# corner_grocery: American neighbourhood grocery, 1930s

Brief: replaces the old kit's grocery_inside and grocery_front (named 11 times by scripts): a shop to walk into, buy at the counter, steal from the till, look out of the window.

Facts, with where they were read (23 December 2026):
- About 600 square feet was the typical size of a neighbourhood grocery early in the century; clerks fetched most goods from shelves behind counters (Effting Grocery nomination draft, Sioux Falls, boardsandcommissions.sd.gov). The sales floor here is 7.2 x 7.9 m to the entry, about 612 square feet.
- That store is about 28 by 34 feet, single doors with a large light over a panel. This one is 25 feet wide [A: a 25-foot lot].
- One storey behind a parapet 16 feet high at the front; recessed entrance with a panel and a large light in the door; rear rooms with their own door; a refrigerator from the mid-1930s (Grant Street Grocery and Market nomination, Casper, wyoshpo.wyo.gov). Parapet here 4.88 m.
- Display windows raised on bulkheads, a transom band above, movable canvas awnings lowered in summer and raised in winter (NPS Preservation Brief 11). Prism glass transoms: NPS Tech Note Glass 1.
- A brass cash register, 52 cm high and 51 cm wide (National Museums Scotland). Seen only in a search result, not on the museum's page. The one here is 46 cm wide and 65 cm high with its amount window [A].

Assumed [A]: every other measure, the plan, the ceiling height, checked linoleum and pressed tin, the scale, the coffee mill, the ladder rail, three refrigerator doors, all travels of the moving parts (opens[].source 'A').
Labels and signs are invented; no brand is shown.

Checks before the first picture: opencheck and walkcheck, 4 repair passes (door pins behind the leaf, outside awning brackets, a sleeve for the scale's stem, refrigerator hinges on the outer edge, ladder brackets from below, the camera's way).

## Look 1 (24 December, five views at .6 size, opened and looked at)
Good: shopfront, awning, shelves of goods, tin ceiling, checked floor, light. Defects: flour sacks read as flattened balls; the stock room's back wall is bare; dark blotchy knots repeat over every board; counter and bulkhead panels are blank slabs; the cash register's sides are plain and its keys have no numbers.
Changed: printed pillow-shaped sacks; boarding, a rack with oil cans and cartons, a broom; own board texture without knots; panels in raised mouldings with a brass line; frames and a rosette on the register, numbered keys.

## r1
- defects: 1,024,655 triangles against the library's limit of 150,000 (goods about 600,000, register, scale and mill 162,388, the building and its fittings about 185,000). The export is 64 MB. Not saved for that reason.

## r2
- defects: 139,856 triangles, inside the limit now. The bare refrigerator shows only its shelves behind the doors; the A-board's rear leaf is mostly hidden in the walk; seen through the rear door there is only floor and wall.
What changed since r1: the shop is split like the hospital ward. build() makes the building with its fittings, furnish() (corner_grocery_goods.js) puts goods and machines in at the same places as before; corner_grocery_stocked.js shows the full shop. The two Blender packs were lightened (tools/pack_simplify.mjs, 1 mm): 42,808 to 29,734 and 62,435 to 37,826 triangles, no difference to be seen in the pictures.

## r3
- defects: 141,956 triangles with the refrigerator's new cooling units and drip trays. A bright ragged line runs along the back of the gondola's steps: their hidden edges were drawn as rubbed wood; seen only now that no goods stand before them.

## r4
- defects: none that stops it. 143,540 triangles (limit 150,000). Left as it is: a pale band of reflected sky on the shop windows from outside (4 to 5 s of the film), a pale refrigerator inside, blurred bands in the gondola's wood seen from close by.
What changed since r3: the gondola's hidden edges are plain wood, the refrigerator's shelves are framed wire racks. The film's street shows its sky and is lighter in the shade.
