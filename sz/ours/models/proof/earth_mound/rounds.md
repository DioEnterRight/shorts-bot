# earth_mound: rounds

## The type
The spoil heap of one hand-dug grave: loose loam thrown up beside the hole, lying at its angle of repose, with clods, stones, a few cut turves and grass at its foot. It joins any ground.

## Sources (read 2026-12-26)
- Wikipedia, "Angle of repose": https://en.wikipedia.org/wiki/Angle_of_repose (opened): soil 30 to 45 degrees; a cone's angle is the inverse tangent of height over half its width.
- Search results only, not opened pages: a grave space up to 2.44 x 0.91 m (a parish council's rule), loam swells 25 to 30 % when dug.

- Photograph, opened and seen 2026-12-27: https://en.wikipedia.org/wiki/File:012_Freshly_dug_grave_in_a_cemetery_in_Poland.jpg (CC BY 3.0, not copied into the repo). Seen: the soil lies beside a boarded grave as a low, ragged spread of clods
  and stones that thins out into the ground, grass beyond. Differs: theirs is pale stony fill, lower and wider; ours is dark loam heaped high [A].
- Wikipedia, "Grave": https://en.wikipedia.org/wiki/Grave (opened): the dug soil is piled near the grave for backfilling; graves about 1.2 to 1.8 m deep.

## Target (set before the build)
- 35 degrees. [A] one grave 2.44 x 0.91 x 1.35 m, swelling a quarter: 3.7 cubic metres. A long heap 2.70 wide: 0.95 high, 4.20 long.
- target_m = [4.200, 0.950, 2.700]

## [A] assumed
The grave's depth, the heap's outline, the clods, stones, turves and grass. The slope was raised to 38 degrees in r4 (still within 30 to 45) to keep the set height with a narrower foot.

## Keywords this model needs, and where
- procedural modeling, displacement: sz/ours/blender/earth_mound.py (a height field with noise).
- instancing (stones, grass): the module sets clods, stones and grass blades many times.
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: size 6.7 % over (grass and clods stand out past the heap); the turves are flat green boxes; the stones chalk white; the soil too orange. The heap, its humps and clods read as dug earth; open and walk pass.

## r2
- defects: height 4 % over; the clods sunk so deep that the flanks read as printed; the foot's edge in grid stairs; the turves' sides zigzag. Stones and turf colours good now. Open and walk pass.

## r3
- defects: none that stops it. The foot is the heap's own line now, clods stand on the flanks; the cut turves' sides are smoother than torn sod would be; the pale root flecks in the soil's picture are even. Open, walk and spec ok;
  50,692 triangles.

## r4
- defects: the foot runs into the ground now and the pale dots are gone; the turves' tops striped like marble (their picture was laid by the side's rule); roots hardly seen; height 7 % over (roots far under the ground).

## r5
- defects: turves and foot read right now (grass mats, earth sides, roots); height still 7 % over: big clods at the foot reached 7 cm under the ground (now lifted to the rim's depth). Open and walk pass.

## r6
- defects: height 3.1 % over (3 allowed): the clods on the crest; the heap lowered by 3 %. Open and walk pass.

## r7
- defects: asked "what carries what": a dark hollow under one turf's edge (it rested on its middle only). Each turf is now let down until no part of its underside is clear of the soil. Size, open and walk pass.

## r8
- defects: none that stops it. The turves are seated on the heap; their cut sides are smoother than torn sod would be. Open, walk and spec ok; 61,848 triangles.

## Final seen at full size (r8 module), not saved
- defects: the crumbs round the foot sat within a hand of the edge and half under the ground: the heap ended in a hard line with nothing lying round it. Spread to 36 cm (inside the target's box) and raised.

## r9
- defects: none that stops it. Crumbs lie round the foot; the turves' outlines are still a little pointed and they read flat from above; a few crumbs at the rim speckle dark against the ground. Open, walk and spec ok
  (size 4.26 x 0.95 x 2.73 m, 1.5 %); 61,848 triangles.

## Open at the 95 % stop (28 December)
- defects: not saved. Rough and mid pass on the r9 module; the final is queued on the card (/tmp/both_earth_mound.log ends with "earth_mound: ready to look" when all pass; judges wait while /tmp/claude_stop stands). Then: look at every final at full size, save.
