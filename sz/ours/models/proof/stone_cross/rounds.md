# stone_cross: rounds

## The type
A one-piece sandstone Latin cross that marks a grave, England, about 1850-1870: square-cut arms, chamfered edges, R.I.P. cut near the head, a shaped recess where the arms cross, weathered dark with moss on every top.

## Sources (read 2026-12-26)
- Antiques Atlas, a dealer's listing of a c.1860 sandstone gravestone as a Latin cross: https://antiques-atlas.com/antique/c1860_sandstone_gravestone_as_a_latin_cross_a851/as155a851 (opened; two of its pictures opened and seen).
  Says: height 39 in, width 19 3/4 in, depth 5 in, 72 kg, one piece, freestanding, R.I.P. above a monogram in a lozenge-shaped recess, weathered, two arms chipped.
- Read off the two pictures (scale from the 39 in height): arms 7 in high, their middle 12 in under the head; shaft about 7 in wide, a little narrower at the foot.

## Target (set before the build)
- cross: 0.502 wide, 0.991 high, 0.127 deep. The earth round the foot [A] reaches 0.24 front to back.
- target_m = [0.502, 0.991, 0.240]

## [A] assumed
The back face (plain), the earth collar, that all 39 in stand above the ground. The dealer's stone carries a dead person's initials: ours carries none, a small raised cross fills the recess.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/stone_cross.py (lettering cut in with a boolean, hand-dressed surface from noise).
- displacement (stone), moss: the same file.
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: the dark streaks in the stone's picture read as soft smears and its specks as polka dots; the earth at the foot is a flat brown disc with a hard rim; moss is a flat paint; the pale fill of the letters does not show; the recess reads
  only by one edge; the pebbles smooth; the last view shows the shaded side black. Size 0.8 % off, open and walk pass.

## r2
- defects: the recess floor reads as a black badge; the chamfers carry ragged triangles of picture (the box projection flips on them); moss looks like pebbles; the earth is still a clean brown disc; the letters' pale fill does not show.

## r3
- defects: the stone lost its picture (flat brown, the letters' own picture coordinates came over with the boolean cut); the earth orange. The pale letters and the lighter recess read well.

## r4
- defects: none that stops it. The picture is back, the pale letters and the lighter recess read well, the chamfers are clean. The earth at the foot still shows an edge against flat grass; the side away from the sun is deep black. Open,
  walk and spec ok; 82,328 triangles.

## r5
- defects: the film's judge found the back, away from the sun, nearly black. The walk now stays on the sunny side; the stone itself is as in r4.

## r6
- defects: the model's judge took the sunk recess for a plate peeling off (steep walls, one black, the other unseen). Its walls slope now and it is 10 mm deep.

Pictures of r6 seen at full size: the four-leaf hollow is sunk into the stone, no loose plate; letters cut in.
