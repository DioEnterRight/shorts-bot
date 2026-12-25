# ward_bed: rounds

## The type
An Indian government-hospital semi-Fowler ward bed, about 1990 to 2005: cream-white enamelled tube, a back rest raised by a screw crank at the foot, green rexine mattress, white sheet, folded ward blanket, chart on the foot rail. No hospital's or maker's name is drawn.

## Facts and sources
- Indian listings for semi-Fowler beds: overall 2060 x 910 x 600 mm (a GeM listing, read as a search summary only), back rest lifting to between 40 and 80 degrees; a 0 to 70 degree range in another maker's catalogue (search summary only).
  [GeM](https://org.gem.gov.in/cart/cart_global/directBuy/811846), [TradeIndia](https://www.tradeindia.com/products/semi-fowler-bed-c3069337.html)
- Ours: measured box in entry.json; mattress top .62 m, back rest 0 to 65 degrees.

## [A] assumed
The crank's six turns, the screw, nut and link under the bed, the chart board swinging 35 degrees, every tube size, the woven flat-strip base, the chips and grime, the sheet, pillow and blanket colours, the coil springs and their eyes, the drain-bag hook.

## What makes it
Silhouette: two bent-tube end frames with bars, the raised back, the thin side rails. Richest details: the chipped round side rail (a hand rests on it, seen very close), the crank with screw and link, the mattress that bends with the back rest under its sheet. Wear: joints, rails; grime: joints, rexine piping.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ward_bed.py (bent tubes, lofted mattress, cloth sheets, castors); the bend over the hinge in the module.
- PBR materials: lib/aged.js enamel, steel, iron, rubber, leather as rexine, cotton; canvas pictures for chips, sheet, blanket, chart.
- weathering: aged.js wear and grime from the baked numbers; painted chips with rust halo on the rails.
- ambient occlusion: baked per vertex in Blender.
- sheen: the cotton.
- shadow mapping, contact shadows, soft shadows, depth of field: the stage's own light and lens.

## Rounds
1. First pack 233,308 triangles, 8.42 MB; cut to 93,000 and 3.6, then 73,500 and 2.85 MB (mattress lofted in slices, fewer boolean-subdivided tubes).
2. Sheet run 51821934561: opencheck failed on four no-clip rows (link pin, screw end, chart hooks, castor fork), walkcheck on back rest, crank, castors (camera). Seen: sheet flat and blank, chips like bullet holes. Order of the lead: the side rail must hold up very close: rails became 38 mm round tube with their own chip picture.
3. Sheet run 51822974767: opencheck pass, walkcheck pass. Sheet run 51824023233: the same (deeper creases, posts further out so that the rail stands clear of the sheet).
4. Lead's notes: weave as a coarse grid, hem folds, a macro of the front rail. Repaired: the linen's relief three times closer and faint, no painted threads, softer hem, the end frames' tubes take the chip picture (32 sides at the foot), two macro views (side rail and foot rail, 16 to 19 cm). Sheet run 51824757389: opencheck pass, walkcheck pass, 4 of 4 parts.
5. Judge (pipeline.judge_quality prop, five stills, adviser): ok, ours 3.68, references 2.85; t0 4.55, t1 3.7, t2 4.15, t3 2.65 (side-rail macro, borderline: one plain tube fills it), t4 3.35; below: design, detail, shape.

## Still weak
The side drape of the sheet is smooth with a regular wavy hem, not heavy cloth. The side-rail macro is plain tube. The blanket's folds are flat. Under the raised back the lift link and screw show as simple bars.

## Last round (the lead's list)
- The lift screw, nut and link are listed with the crank (linked), not as fixed. One travel: 6 turns, the nut runs 14 cm towards the head, the link tilts 50 degrees, the back rest rises 65 degrees.
- Blanket edge: the fine noise on the fold is taken out. Sheet hem: folds of unequal depth and spacing.
- Chart: Poppins ExtraBold carried in props/ward_font.js (OFL), the same letters on the runner and the PC.
- Sheet run 51828954535: opencheck pass (24 of 24 rows), walkcheck pass (7 of 7).
- The blanket-edge smear was repaired and the mesh rebuilt (commit 853e21d2).

## r1
Looked at the four full-size stills (sz/ws/qc/ex-models/ward_bed/r1).
- defects: (t0, t1) the side drape of the sheet is a flat smooth band with an almost straight hem, not cloth; (t0) the top is lumpy with dimples instead of creases; (t1) curved grey pen-like strokes on the drape, painted in its picture; (t0) the folded blanket reads as three flat boards; (t0) blue dashes on the sheet beside the pillow: the pillow seam picks up the pillow's blue stripes; (t2) the thin bars of the end frames carry long dark smoky streaks; (t1, t3) under the sheet the flat strips of the woven base end in mid air, with no side bar and nothing that holds them, and read as loose black sticks; (t3) the close view of the side rail is one plain tube and nothing else; (t1, t2) the lift is two thin rods and the screw runs in a plain white ring like a curtain ring.

## r2
Changed: the sheet hangs deeper with pleats as geometry and its creases as a normal map; thick blanket layers with round folds; side bars, coil springs, eyes and a drain-bag hook on the woven base; flat eyed lift links, a square nut and bolted bearings; plain pillow seam; their own enamel for the thin bars.
- defects: (t0, t1) the pleated part reads as a frill sewn on: a flat band and a hard line where it meets the top, with a dark crack along it (t1); the pleats are small and evenly spaced and the hem is scalloped; (t0, t2) the blanket is still three flat boards, its free edges cut square; (t0) the creases where somebody sat make a drawn star; (t1) the sheet stops short of the head end of the mattress; (t3) the sheet hangs so low that it fills the picture behind the rail and hides the springs and the lift, the one spring in view has a square wire, the hook is half out of the frame, and the new scratches on the rail all lie one way like rain.

## r3
Changed: the top's edge and the hanging part are one piece; fewer, broader pleats and a shorter hang, so that the springs show; sheet to the head end; blanket layers with tapered round edges; fewer crease arms; square spring wire rounder, hook further into the frame, scratches in all directions.
- defects: (t2, t0) the blanket is worse close up: sharp shards and wedge-shaped facets, where the upper layers were squeezed into each other at the sides and the wide middle columns cannot carry the narrow ridges; (t3) the wire of the hook ends in an open tube, a hole at its tip; (t1) a strip of the green mattress still shows past the sheet at the head end; (t0, t1) the pleats of the hanging sheet are soft and shallow.

## r4
Changed: blanket layers lie on one another with less taper and less noise (the run before this round still showed torn-looking ends at the foot); broader, lower ridges on its top; end caps on the hook wire and the side bars; sheet 17 mm further to the head; pleats a little deeper. Done on a GitHub runner (run 51840332038), where opencheck and walkcheck also pass.
- defects: (t0, t1) the pleats of the hanging sheet are still soft and shallow and its rolled edge looks grainy at a low angle; (t1) a thin sliver of the green mattress shows past the sheet at the very head; (t2) the blanket reads as folded cloth but its layers are stiff and flat; (t3) the spring wire shows short straight pieces at this distance, and behind the rail the sheet is one plain out-of-focus surface; the rail itself is mostly smooth tube.

The bed is frozen after this round.

After r4 (lead, 26 December): the film's stage check took the "lift link" for a loose thing that moves by itself. It is the push rod between the lift nut and the back rest, moved by the crank; it is called "lift rod" now. Shapes and motion unchanged.

The director's model pass on r4 (26 December) refused the pillow: its flat sides and the seam lying on the sheet read as a slot torn into the back rest.

## r5
- defects: none new. The pillow swells above and below a seam at a quarter of its height, with round corners, and throws a shadow on the sheet. Left: the sheet's rounded edge is a little grainy close up; the blanket's layers are stiff.

The director's model pass on r5 (26 December) refused the under side: the sheet hung so low that it hid the side bar the coil springs hook into, so the springs seemed to end in the air; the close view from above made it worse.
Repaired: the sheet hangs 5 cm instead of 9, the edge of the mattress, the side bar and the hooked springs show; the fourth view looks at them from the side. The drain-bag hook sits 55 cm down the rail now, clear of a sitting leg.

## r6
- defects: none new: every spring is seen hooked between the side bar and the rail, the mattress edge shows under the sheet. Left: the sheet's rounded edge is a little grainy close up; the blanket's layers are stiff.
