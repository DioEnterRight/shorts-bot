# ward_tea: rounds

## The type
The small fluted "cutting chai" glass of Indian tea stalls and wards: thick pressed glass, flutes on the lower two thirds, smooth band and rounded lip, heavy base.

## [A] assumed
Twelve flutes, .055 across the lip, .085 high, wall 2.8 mm, base 9.6 mm (brief's size; no measured source was read). The drop's jet and beads are drawn larger than life so that the plop reads.

## What makes it
Silhouette: the slight taper and the fluted waist. Richest details: the flutes, the foam line with its bubbles, the tea's skin. Wear: none on the glass.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ward_tea.py (flutes); the tea and its wave in the module.
- PBR materials, clearcoat: glass and tea.
- translucency: the glass is nearly clear face on and solid where it turns away (a fresnel change to the shader), its reflections added on top.
- instancing: the bubbles.
- particle systems: the beads thrown up by the drop, a pure function of `ripple`.
- shadow mapping, soft shadows, contact shadows, depth of field: the stage.

## Rounds
1. Sheet run 51823141713: opencheck and walkcheck passed. Seen at full size: glass, flutes, wave and jet read well; the tea looked like orange juice. Repaired: duller milky brown, skin and foam to match, thinner foam line.
2. Sheet run 51826699773: opencheck pass, walkcheck pass. The tea now measures about #ae7a48 on its lit middle. Judge (pipeline.judge_quality prop, three stills): ok, ours 3.43 (stills 3.3, 4.0, 3.0), the pack's references 3.35; its furthest measures: detail, design, light.
   Still weak: the thinnest pass of the four; the lit side of the glass washes to cream, the thrown beads are plain balls, the last still (rings) is the weakest.

Triangles: drawn about 40,400 with the module's own parts; over the 25,000 line of a held prop if it is counted as one (entry.json).
