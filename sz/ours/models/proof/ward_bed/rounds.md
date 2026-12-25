# ward_bed: rounds

## The type
An Indian government-hospital semi-Fowler ward bed, about 1990 to 2005: cream-white enamelled tube, a back rest raised by a screw crank at the foot, green rexine mattress, white sheet, folded ward blanket, chart on the foot rail. No hospital's or maker's name is drawn.

## Facts and sources
- Indian listings for semi-Fowler beds: overall 2060 x 910 x 600 mm (a GeM listing, read as a search summary only), back rest lifting to between 40 and 80 degrees; a 0 to 70 degree range in another maker's catalogue (search summary only).
  [GeM](https://org.gem.gov.in/cart/cart_global/directBuy/811846), [TradeIndia](https://www.tradeindia.com/products/semi-fowler-bed-c3069337.html)
- Ours: measured box in entry.json; mattress top .62 m, back rest 0 to 65 degrees.

## [A] assumed
The crank's six turns, the screw, nut and link under the bed, the chart board swinging 35 degrees, every tube size, the woven flat-strip base, the chips and grime, the sheet, pillow and blanket colours.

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

## Open, waits for the PC
The blanket's thick edge smears one line of its picture across the thickness (streaks in the foot-rail macro, lower left). The script is repaired (ward_parts.surface rim, used by the blanket); the mesh is NOT rebuilt yet.
When Blender may run: `bash sz/ours/blender/run.sh ward_bed "$(pwd -W)/sz/ours/lib/hi/props"`, then `bash sz/ours/ci/sheets.sh ward "ward_bed props/ward_bed 0,1,2,3,4 .7 check"`, commit the mesh.
