# ward_tray: rounds

## The type
The stainless-steel instrument tray of an Indian government-hospital ward (1990s to 2000s): one pressed sheet with a rolled rim, a kidney dish, an all-glass syringe, artery forceps, cotton balls, two small brown bottles.

## [A] assumed
No measured source was read; sizes are from the brief (tray .36 x .26 m) and common instruments: kidney dish .16 m, syringe 10 ml with a blue glass piston (.16 m), forceps .15 m, bottles 30 ml (.065 m).
Working parts and travels (dish lifts 8 cm, piston 3.4 cm, forceps open 18 degrees, caps 2.2 cm) are assumed. A real screw cap turns as well; only the lift is shown.
Labels are our own ("DISTRICT HOSPITAL", tincture iodine, gentian violet). No maker is named.

## What makes it
Silhouette: a shallow rolled-rim tray with a kidney dish and two bottles standing up out of it. Richest details: the rolled rim, the graduated glass syringe, the ring-handled forceps. Wear: scratched tray floor, grime in the corners.
The front right of the floor is left clear, 10 cm across (anchors.landing), for the carrom striker.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ward_tray.py (rim, kidney outline, syringe, forceps, bottles).
- noise displacement: the cotton balls (ward2_parts.py lump).
- instancing: the loose cotton fibres (module).
- PBR materials: stainless from lib/aged.js steel with its own fine scratches; glass, brown glass, paper.
- clearcoat: glass, bottle labels.
- weathering: aged.js grime and edge wear.
- ambient occlusion: baked per vertex.
- shadow mapping, soft shadows, contact shadows, depth of field: the stage.

## Rounds
1. Sheet run 51823141713: walkcheck passed, opencheck failed (the two forceps arms passed through each other). Seen at full size: coarse brush streaks and dashed lines on the steel, white flash, plain ivory piston, cotton like stones, frames cut the tray off.
   Repaired: arms laid one on the other, smooth used steel with fine scratches, blue glass piston, finer cotton with fibres, darker brown glass, wider cameras.
2. Sheet run 51824311038: opencheck pass, walkcheck pass. Judge (pipeline.judge_quality prop, three stills): ok, ours 4.0 (stills 4.0, 3.9, 4.1), the pack's references 2.92; its furthest measures: design, detail, surface.
   Still weak (seen at full size): the cotton balls are lumpy with stiff hairs, the tray floor is plain.

Triangles: drawn about 42,400 with the module's own parts; over the 25,000 line of a held prop if it is counted as one (entry.json).
