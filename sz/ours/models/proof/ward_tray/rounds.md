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

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the cotton balls are jagged like broken stone with long stiff hairs, and a tuft of hairs shows outside the dish (one ball goes through the wall); the brown bottles break into triangles of light and dark at the shoulder and neck; the syringe's barrel looks like yellow plastic; the labels' words run out of sight round the bottles; the tray floor is one flat grey; the floor's bead reads as a loose wire.
- repaired: softer balls, heaped clear of the walls, with shorter curled fine hairs; the brown glass solid (nothing to sort); the barrel's reflections weaker and colourless; narrower print turned to the front left; water marks, dull patches and scouring on the floor; the bead sunk to a low ridge.

## r2
- defects: the floor's scouring reads as dark curly hairs lying on the tray; the cotton balls are now smooth, like eggs or dough; the labels still lose their last letter; the barrel is still amber. The bottles are whole, the floor's bead reads as a ridge.
- repaired: the floor has water marks and dull patches only, the scratches fine, faint and in the reflections; cotton balls with more small lumps and a soft halo of hairs; labels turned further to the front left; the barrel's added shine weaker.

## r3
- defects: the floor's water marks are even round grey dots; the cotton balls are cut into flat facets; the barrel is clear now and the labels whole.
- repaired: water marks as broken arcs, no filled dots; the balls built from two low waves with smooth normals.

## r4
- defects: the cotton balls still have flat sides and corners, and their hairs read as white wire squiggles. The floor's water marks are quiet now.
- repaired: the balls puffed out in rounded lobes with creases between them; hairs thinner and less bright.

## r5
- defects: none new: the cotton reads as soft wadding, the floor is quiet steel with water marks, the labels are whole in the two near views.
- repaired: nothing; the module stays as this round measured it.
- still weak: from the far right view the labels' first letters are round the bottle; the cotton's hairs are fine lines under 20 cm; the tray floor stays a plain surface (marks show only in a low light).

## r6
- defects: the door-open check failed on the round 5 build: one point of the dish's cotton went through the tray's floor when the dish was lifted (the puffed balls reach lower than the old ones).
- repaired: each ball is flattened where it rests on the dish; no hairs on a ball's underside.

## r7
- defects: the door-open check still failed on round 6 with the same one point, so round 6's reason was wrong: the check reads the single hair's own shape without its instance's scale, and that shape was about a metre large.
- repaired: the hair is modelled at its real size (3 mm) and scaled to each place; the picture is the same. The flat underside of the balls from round 6 stays.
- still weak: from the far right view the labels' first letters are round the bottle; the cotton's hairs are fine lines under 20 cm; the tray floor stays a plain surface (marks show only in a low light).

The director's model pass on r7 (26 December) refused the white cap: open, it hung in the air over its bottle. Repaired: a cap is taken off, carried over the shoulder and laid on the tray beside its bottle; the third view no longer shows the kidney dish half lifted.

## r8
- defects: none new; an opened cap lies on the tray. Left: the far view cuts the labels, the floor of the tray is plain.
