# Old models to redo at the grocery's level

Prepared 26 December 2026 (night order, job 5). Nothing here is built yet; the table is in the order of how often our scripts used them; the working order stands above it.

Every one gets these keywords: PBR materials, weathering, ambient occlusion, real size, whole inside, all parts that move, every loose thing its own spare. The table names only what it needs beyond that.

## Working order (sorted 26 December 2026; start 27 December, 19:30)

Work package by package, top to bottom. Fast and worst first, big and slow last. Numbers are the rows of the table below.

- **Worst** is measured, not looked at: how many plain shapes or triangles, pictures on the surface or not. The `made/` things are 3 to 5 plain coloured shapes; `graveyard/` and `pirate/` are toys of 158 to 252 triangles; every `blend/` model has flat colours without one texture.
- **Needed next**: no list of coming videos exists (all 134 ideas are used). Taken instead: the ten test stories in `sz/ours/tests/variety_live/stories.json` (branch wip/film-maker). The two test videos (flour dress, bazaar) need nothing from here.
- **GitHub**: rounds, checks, rough and mid of every one of them go there (4 at a time; 13 minutes for the scale, 32 for the shop). The final film has only been drawn on this PC's card; the GitHub helper takes no `final` line. So no model is free of the card, but only its last film needs it.
- **B** = the shape should come from Blender on this PC first (a guess made before building). No mark = code only.

| Package | Models (row) | Why here | Needed by |
|---|---|---|---|
| 1. Small hand things | thumb_ruler (41), wallet_card (44), toaster (42), hook_wall (33), stone_disc (40), house_on_silver (34), one domino with three prints (56 to 58) | worst, smallest, fastest | none of the ten |
| 2. Begun already | barbed_wire_fence (1), park_bench (2, 52), czech_hedgehog (3), schoolhouse_clock, mail_van | module stands, only rounds and films | mailed-bank (van) |
| 3. Bank and post | mailbox_red (19), then bank (5) | bank is big: split it like the grocery | mailed-bank, typist-paint, grass-shop |
| 4. Watches and clocks | watch_home with two dials (45, 60), h4_watch_cushion (38), auction_clock (31) | one set of works for all | none of the ten |
| 5. Stone, wood, earth | cross (30), crypt (37), cannon (47), raft_logs (39), pots (36), mound_dirt (20) | toys of a few hundred triangles or fewer; the last two small | dead-major (his grave) |
| 6. Cloth and fur | flag (16, 53), umbrella B (43), striped_scarf B (35), deer_head B (32) | cloth and fur solved once | none of the ten |
| 7. Sea | boat_row_white B (8), buoy_red (10), boat_fishing_blue B (7), pier (46) | one water line for all | dead-major (a fisherman found him) |
| 8. Border and camp | border_barrier (9), sentry_box (25), watchtower (29), barracks (6, 51) | same wood, paint and stripes | none of the ten |
| 9. Rail | rail_signal (23), coach_wood_red (15), station_wood_blue (27) | small to big | none (train-for-a-farmer is Indian: Hindi library) |
| 10. Road | shopping_cart (26), car_hatch B (14), bus_red B (11) | one paint and glass for all | none of the ten |
| 11. Air | biplane B (21), triplane B (22), helicopter B (18), hangar (17) | the two planes share most parts | none of the ten |
| 12. Space | rocket (24), capsule B (13) | few stories | none of the ten |
| 13. Big rooms | cabin (12), workshop (4), town_hall (28) | slowest; split like the grocery | none of the ten |

Last, only a label or a combination: tin_sauce (50), basket of fruit (55), big wall clock (54).

Every model: at least 3 measured rounds, open and walk check, rough and mid on GitHub, then one final on the card in our turn, judge, save. Write STATE_NOW.md after every saved one.

## The table

| # | Old model | Used | Extra keywords | Whole means |
|---|---|---|---|---|
| 1 | `blend/fence_barbed` | 16 | instancing, normal mapping | posts, staples, twisted wire; begun: barbed_wire_fence |
| 2 | `blend/bench_wood` | 4 | normal mapping | slats, bolts, cast legs; begun: park_bench |
| 3 | `blend/czech_hedgehog` | 4 | decals (rust, stencil) | riveted beams; begun: czech_hedgehog |
| 4 | `workshop` | 4 | global illumination, volumetric light, soft shadows | every tool its own spare, drawers open |
| 5 | `bank` | 3 | global illumination, reflections (marble), glass refraction | counter, grille, vault room; vault_door is in the pack |
| 6 | `blend/barracks_wood` | 2 | normal mapping, soft shadows | bunks, stove, doors, windows |
| 7 | `blend/boat_fishing_blue` | 2 | water interaction, glass | wheelhouse, winch, nets, hold |
| 8 | `blend/boat_row_white` | 2 | water interaction | oars in locks, thwarts, bilge |
| 9 | `blend/border_barrier_red` | 2 | decals (stripes) | boom lifts, counterweight, lock |
| 10 | `blend/buoy_red` | 2 | water interaction, emissive lighting | lamp cage, bell swings, algae line |
| 11 | `blend/bus_red` | 2 | clearcoat paint, reflections, glass | two decks, stairs, seats, doors, wheels |
| 12 | `blend/cabin_log_snow_lit` | 2 | subsurface scattering (snow), emissive lighting | stove, bed, door and shutters |
| 13 | `blend/capsule_vostok` | 2 | anisotropic metal, emissive lighting | hatch, seat, panel inside |
| 14 | `blend/car_hatch_red` | 2 | clearcoat paint, reflections, glass | seats, dash, 5 doors, bonnet, wheels steer |
| 15 | `blend/coach_wood_red` | 2 | glass, emissive lighting | compartments, doors, bogies, lamps; pack coach is a panel only |
| 16 | `blend/flag_czech` | 2 | cloth simulation | pole, rope, cleat; wind as a setting |
| 17 | `blend/hangar_grey` | 2 | volumetric light, normal mapping | sliding doors, trusses, workshop side |
| 18 | `blend/heli_red_white` | 2 | glass refraction, motion blur | cabin, doors, both rotors |
| 19 | `blend/mailbox_red` | 2 | clearcoat paint, decals | flap, door, sack inside |
| 20 | `blend/mound_dirt` | 2 | displacement, instancing (stones, grass) | no opening; joins any ground |
| 21 | `blend/plane_biplane_green` | 2 | cloth (doped fabric), motion blur | cockpit, wires, prop, ailerons |
| 22 | `blend/plane_triplane_red` | 2 | cloth (doped fabric), motion blur | cockpit, prop, rudders and ailerons move |
| 23 | `blend/rail_signal` | 2 | emissive lighting, glass | arm drops, lamp, wires, ladder |
| 24 | `blend/rocket_white_red` | 2 | decals, particle exhaust, volumetrics | stages part, fins, nozzles |
| 25 | `blend/sentry_box_czech` | 2 | decals (stripes) | door, shelf, stove pipe |
| 26 | `blend/shopping_cart__steel` | 2 | metal reflections, instancing (wires) | castors turn, child seat, flap |
| 27 | `blend/station_wood_blue` | 2 | glass, emissive lighting | ticket room, waiting room, clock, signal |
| 28 | `blend/town_hall_brick` | 2 | parallax or relief brick, glass, soft shadows | hall inside, doors, clock runs |
| 29 | `blend/watchtower_wood` | 2 | normal mapping, emissive lighting | ladder, cabin, searchlight turns |
| 30 | `graveyard/cross` | 2 | displacement (stone), moss | lettering cut in |
| 31 | `made/auction_clock` | 2 | decals (dial) | hand runs, case, works behind |
| 32 | `made/deer_head` | 2 | fur, subsurface scattering | board, glass eyes |
| 33 | `made/hook_wall` | 2 | metal reflections | hook, plate, screws |
| 34 | `made/house_on_silver` | 2 | metal reflections | tray and small house, separate |
| 35 | `made/striped_scarf` | 2 | cloth simulation, fuzz | fringe, folds, worn or hung |
| 36 | `blend/pots__clay` | 1 | micro relief | lids off, stack; ward_water has the clay |
| 37 | `graveyard/crypt` | 1 | displacement (stone), volumetrics | door, stair, shelves inside |
| 38 | `made/h4_watch_cushion` | 1 | glass, metal reflections, cloth | works run, hands, case opens |
| 39 | `made/raft_logs` | 1 | water interaction, normal mapping (bark) | ropes, loose log |
| 40 | `made/stone_disc` | 1 | displacement (stone) | chips, tool marks |
| 41 | `made/thumb_ruler` | 1 | decals (scale) | slide moves |
| 42 | `made/toaster` | 1 | metal reflections (chrome), emissive lighting | lever, bread rises, glowing wires |
| 43 | `made/umbrella` | 1 | cloth simulation, translucency | ribs fold, runner slides |
| 44 | `made/wallet_card` | 1 | subsurface scattering (leather), decals | folds open, notes, card slides |
| 45 | `made/watch_home` | 1 | glass, metal reflections | one watch, two dials as a setting; works run |
| 46 | `pier` | 1 | water interaction, volumetrics (fog), instancing | planks, piles, lamp, hut inside |
| 47 | `pirate/cannon` | 1 | metal reflections, particles (smoke) | carriage wheels, elevation, ropes |
| 48 | `grocery_inside` | 6 | none | DONE: corner_grocery (inside) |
| 49 | `grocery_front` | 5 | none | DONE: corner_grocery (outside) |
| 50 | `made/tin_sauce` | 3 | decals (label) | exists as grocery_tin_of_*: only a new label |
| 51 | `blend/barracks_grey` | 2 | none | same model as barracks_wood, grey paint as a setting |
| 52 | `blend/bench_green` | 2 | none | done 27 December: `park_bench` with `colour: 'green'` (its default); still in `proof/park_bench/side_by_side.jpg` |
| 53 | `blend/flag_tricolour_v` | 2 | none | same flag, another picture |
| 54 | `made/wall_clock_big` | 2 | none | bigger size of the same clock |
| 55 | `blend/basket__fruit` | 1 | subsurface scattering (fruit) | exists as grocery_basket and grocery fruit: only combine |
| 56 | `made/domino_broker` | 1 | none | one domino, three prints as a setting |
| 57 | `made/domino_lender` | 1 | none | see domino_broker |
| 58 | `made/domino_tank` | 1 | none | see domino_broker |
| 59 | `made/wall_clock` | 1 | none | DONE: ward_clock (Indian office); a wooden one: schoolhouse_clock |
| 60 | `made/watch_local` | 1 | none | see watch_home |

## Our own, begun in the old look (clock, fence, hedgehog, bench, van)

| Model | Extra keywords | Needed |
|---|---|---|
| `mail_van` | clearcoat paint, glass, reflections | cab and load space whole, doors, wheels, lamps |
| `barbed_wire_fence` | instancing | look round against the grocery; not committed in INDEX.json |
| `czech_hedgehog` | decals (rust) | the same |
| `park_bench` | normal mapping | the same |
| `schoolhouse_clock` | glass, metal reflections | the same; pendulum and hands run |

## Counted down

Real new builds: 48 of 60. The others are done, a colour or a print of another one, or made of spares we have.

Hindi side: 139 old Indian things are a checklist only (`sz/ours/lib/hi/INDEX.json`); new ones are built when a story asks for them.
