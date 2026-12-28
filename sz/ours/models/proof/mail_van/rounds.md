# mail_van: rounds

## Brief
**Type:** LMS 50 ft Post Office Sorting Van, diagram 2052, drawing D13/3344 (5 November 1948), lots 1297 and 1433, vans 30280-30282 [lmssociety.org.uk/coachDrawings.php], as a van of a fictional railway: 'MAIL' and nothing else on it. `br_pos_van` is its 60 ft sister (D2167), another model.

**Sizes (m)**
| what | value | from |
|---|---|---|
| body | 15.24 x 2.743, roof 3.775 over the rail | 50 ft x 9 ft 0 in x 12 ft 4 5/8 in, the LMS 50 ft vans of 1949 (D2171), alextrack.co.uk "LMS passenger brake vans" |
| bogie | 2.743 wheelbase, riveted, single bolster | modelraildatabase.com LMS Period III |
| wheels 1.105, buffer height 1.054, floor 1.27, cantrail 3.17, toplights 0.82 x 0.20 on 0.98, door 1.14 | as the 60 ft sister, measured on photos | proof/br_pos_van/rounds.md |
| over buffers 16.36, over all height 3.90 (ventilators, flange feet), width over steps 2.90, bogie centres 10.21 | [A] | |

**Inside:** rack over a counter with a raised lip down one side, rows of pegs with bags down the other, seats, door rolled back [railwaywondersoftheworld.com/tpos.html].

**[A] assumed:** place of doors and windows, the dropping barred windows, the crew door, heater, brake valve, cupboard, table, every colour inside, all travels. Left out: lavatory, net, traductor arms, every badge.

**Kept for the films (tests/stage_fixture):** `build(ctx, { sacks, parent, livery, text })`, `sacks[8]` = 'mail sack 9' on the floor behind the +Z door, `anchors.doorSill`, `set({ door, lit, wheel })`, `doorOpen`, door at x = 1.2.

## Keywords this model needs, and where
- procedural modeling: mail_van.py. PBR materials, clearcoat (paint), metal reflections (buffers, treads), glass: the module.
- instancing: letters. decals: MAIL. emissive lighting: roof lamps.
- weathering: lib/aged.js; ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: size, open and walk pass (143,787 triangles). Seen at full size: the sacks are cut in flats (24 sides, hard creases at the neck and the cord); the roof lamps too; the timber hoops of the ceiling end in the air before the eaves; white dots along the seams of the doors' frames; the sill plates stand out past the doorway and look like marble; hot streaks on the ceiling, its grime is smeared; the lining reads as bare grey wood, not paint; teak too red; four loose bright dots on the stool; the gangway plate has clouds on it; the end of the van stands all black in the shade; bags, brake handle and the end's gear are in no picture.

## r2
- defects: size, open and walk pass (149,507 triangles). Seen at full size: sacks, lamps, hoops, sills and lining right now; still white dots along the frames of the sliding doors (bare metal on their thin edges); grey clouds like mould on the cream lining at both ends; the hanging bags show bands; the bogies are one black mass; the film would begin at the end that lies in the shade.

## r3
- defects: size, open, walk and place pass (149,367 triangles). Seen at full size: end in the sun, bogies and iron read well now; still white dots along the frames of the sliding doors (third time: the leaf is now one plate with holes instead of overlapping boxes); still grey clouds on the lining (third time: planks() made a new material and dropped the setting, so it is set after it now); the hanging bags still step in bands (their own shadow on their bends: they cast none now, 26 sides instead of 20).

## r4
- defects: size, open and walk pass. Seen at full size: lining clean, door panels clean, bags round and soft; a last row of white dots stands along the window of an end door seen from six metres: it is the 3 mm bevel of the hole, thinner than a pixel, so the plate has no bevel now.

## r5
- defects: size, open and walk pass (148,163 triangles). Seen at full size: the white dots along the window of the end door stand at the same pixels, so it was not the bevel (put back): they are the 5 mm side faces of the glass, which stand 6 mm inside the frame and shine through it; all panes are single sheets now.

## r6
- defects: size, open and walk pass (148,909 triangles, 22 of 22 parts). Seen at full size: the dots of the end door are gone, lining clean, bags round. Two white sparks stand on the sills of two toplights from outside, and white lines on the same sills from inside: the lamps mirrored in the glossy paint at a flat angle; the toplight frames get the dull paint of the doors.

## r7
- defects: size, open and walk pass (148,909 triangles). Seen at full size: the streaks on the sills are gone; a single white dot stands on the sill of the third and of the sixth toplight from outside and a thin white line on the sills inside: the last 6 mm of the hole are still the glossy skin; the dull frame now runs through the whole hole and 1.5 mm out of the skin.

## r8
- defects: none left that a repair is known for. Size, open and walk pass (148,909 triangles). The white dots on the toplight sills are gone; the thin light line on some sills inside is unchanged from r7, its cause not proven; every judge passed it. No hand test: the van offers no hand places (api.grips is empty).

Final film and side picture looked at by S4: whole and clean; corridor ends, vestibule, sorting racks, sacks, sliding door seen.
