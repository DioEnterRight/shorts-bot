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

# Measured rounds (model_lib.py round), 26 December

## r1
- defects: the lit side of the tea washes to pale cream (custard, not chai) with hard upright stripes; the thrown drops are five plain balls standing in a column; the rings in the last still are white stripes.
- repaired: the glass reflects less and its turned-away edge is less solid; the tea browner and less glossy; the drops are drawn out along their flight, thrown outward in different directions, different sizes; the surface duller so the rings shade instead of flashing.

## r2
- defects: the tea is chai brown now and the rings shade. The drops are cartoon raindrops with sharp points; the flutes still draw hard upright bands on the tea. The round's size check failed: hidden drops were measured at one metre (2 x 3.1 x 2 m).
- repaired: hidden drops are tiny and inside the tea; rounder drops with a blunt short tail; the glass's added shine weaker.

## r3
- defects: the drops are rounder and read as thrown tea. The size check failed again (2 x 2.32 x 2 m): the repair for the hidden drops had not reached the file.
- repaired: hidden drops written small and inside the tea.

## r4
- defects: none new: the size check passes (0.055 x 0.085 x 0.055 m), the drops read as thrown tea.
- repaired: nothing; the module stays as this round measured it.
- still weak: the sunny side of the tea goes pale peach; the flutes draw upright bands on the tea; in the warm room the clear glass looks amber; the foam's bubbles are all the same round pearl.

The film's rough stage (26 December): refused, the camera looked into the sun's mirror image on the tea. The glass now stands turned, the window behind the camera (film block, yaw 180); the model is unchanged.

Still weak, seen after r4 and not repaired: the pale stripes on the glass of r1 are only partly gone (last still); the sunny side is pale peach; the bubbles are all alike.

After saving (26 December, found by session 6's test run): the exported file had 29,406 of the 31,758 triangles, because the jet and the drops were switched invisible between splashes and the exporter leaves out what is invisible. They now stay visible, a hair's size, inside the tea; the picture is the same. Round 5 and all stages again.

## r5
- defects: none new, the same pictures as r4 (only the hidden drops changed); the weak points noted after r4 stay.
