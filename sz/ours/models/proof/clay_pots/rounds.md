# clay_pots: rounds

## The type
Indian unglazed earthen household pots: globular, round-bottomed, a short neck with a rolled lip. A stack of three, and two water pots side by side, on rings of twisted straw, with one saucer lid that goes from pot to pot.

## Sources (read 2026-12-26)
- Asian Civilisations Museum, pot C-1124, India, 20th century: https://roots.gov.sg/en/collection-landing/listing/1080885 (opened; its photograph seen).
  Says: unglazed earthenware for carrying or storing water; height 18.0 cm, body 22.5 cm across, mouth 13.3 cm; the round base suits carrying on head or hip.

## Target (set before the build)
- the measured pot: 22.5 x 18 cm. [A] the other sizes (1.3 and 0.8 of it) and the group's layout.
- target_m = [0.784, 0.518, 0.293]

## [A] assumed
The other two sizes, the layout, how deep a pot sits in the mouth below it (round base), wall 8 mm, the straw rings, the saucer lid, the water in the two pots.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/clay_pots.py (turned, then pushed by noise: hand-beaten, not true circles).
- micro relief: the clay's grain map. lids off: the lid is pushed across from one water pot to the other. stack: three pots.
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: the clay too orange and shiny, like plastic; the bellies show corners; the water breaks through the two pots' walls as a dark ring; the flat water counts as a flat sheet; the views cut pots off.

## r2
- defects: the clay reads fired and dull now, the bellies round, the lid crosses cleanly; a step in the picture where each pot's turn closes; one flank shows a hard edge; the straw rings bright yellow. Open, walk and spec ok.

## r3
- defects: none that stops it. The picture closes on itself now; one pot's shaded flank still shows a slight flat. Open, walk and spec ok; 77,600 triangles.

Final seen at full size: the lid's knob looks cut with a knife (five straight pieces, noise on its top).

## r4
- defects: (changed for it) the lid's knob is turned on a true curve.

Pictures of r4 seen: the knob is round.
