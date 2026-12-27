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
