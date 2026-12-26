# czech_hedgehog: rounds

## Brief
- Story use: replaces blend/czech_hedgehog (reel_border_road, dressed with flag_czech and sentry_box_czech).
- Type: Czechoslovak rozsochac of the late 1930s, 1.8 m version.
- Real sizes: 3 x L 140/140/13 mm, 1.8 m each, 198 kg; arms at right angles; gussets, rivets and bolts; third arm bolted with M20; square thick feet (40 mm holes); wire notch at each end.
- Sources: en.wikipedia.org/wiki/Czech_hedgehog, cs.wikipedia.org/wiki/Rozsochac (both read 2026-12-23).
- [A]: foot and gusset sizes, rivet/bolt count and layout, notch shape, colour and rust. Overall box follows from the arms (no source gives it).
- Moves: nothing (one riveted and bolted piece).
- Closest pack module: none is an obstacle; compare by finish with props/war_kit.js. model_lib.py beside not run (no entry for new ids).

## Before r1 (24 December)
- target_m no longer taken from the build. Neither Wikipedia page gives an overall height (cs re-read). Computed apart from the module: arm ends at +-0.9 on three right axes, (1,1,1) turned up, section 140x13, feet 200x200x12 [A] -> box 1.596 x 1.284 x 1.596 m (end heels 1.8/sqrt(3) = 1.039 m apart in height).
- Weight check: L140x140x13 about 27.5 kg/m x 5.4 m = 148 kg; six feet 23 kg; three gussets 27 kg; sum 198 kg = sourced weight. So feet went from 16 to 12 mm and gussets from 12 to 8 mm.

## r1 (sheet r1/sheet.jpg; spec ok, 1.60 x 1.29 x 1.60, 5202 tri)
- good: bolted gussets, feet, notches read well.
- defects: the angles are sharp slabs (no rolled root fillet or rounded toes); rust is big bright orange blotches like camouflage paint; no rivet head in any close view; weld bead too small to see.

## After r1 (changed, never rendered)
Rolled angle section, finer rust, larger rivet heads and weld bead are in the module; no picture of them (round 2 was stopped on the owner's decision to change how surfaces are made). Ray checks on this build: walkcheck pass; opencheck fails only declared and sections; probe 1.60 x 1.29 x 1.60, 6348 tri.
Below the pack as last seen (r1): flat painted-looking rust, no rivet or weld detail visible, thin and plain at a distance.

## r2
- defects: the first view cuts two feet off, the side in the shade is black; else good: rolled angles, bolts, welds, rust with depth.

## r3
- defects: none that stops it.
