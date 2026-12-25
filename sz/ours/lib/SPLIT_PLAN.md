# Library split plan (written by `python sz/ours/tools/lib_split.py plan`; do not edit)

Planned at d78675b4; `apply` plans again from the live tree. Helpers in sz/ours/lib/*.js are code, not items, and stay.
sz/ours/models/ (INDEX.json, glb, proof) stays where director.py reads it. Kit and SZ pack files are listed by reference, never moved.

| kind | en (to match) | en ready | hi ready | gap |
|---|---|---|---|---|
| models | 56 | 26 | 0 | 56 |
| props | 44 | 2 | 0 | 44 |
| cast | 72 | 72 | 73 | -1 |
| places | 40 | 30 | 0 | 40 |
| terrain | 38 | 9 | 0 | 38 |

## Blocks `apply`: 0

## Moves (825 files)
- `sz/ours/cast/cast_in.js` -> `sz/ours/lib/hi/cast/cast_in.js`
- `sz/ours/cast/cast_in_demo.js` -> `sz/ours/lib/hi/cast/cast_in_demo.js`
- `sz/ours/cast/in_auto.js` -> `sz/ours/lib/hi/cast/in_auto.js`
- `sz/ours/cast/in_banian_uncle.js` -> `sz/ours/lib/hi/cast/in_banian_uncle.js`
- `sz/ours/cast/in_barber.js` -> `sz/ours/lib/hi/cast/in_barber.js`
- `sz/ours/cast/in_chaiwala.js` -> `sz/ours/lib/hi/cast/in_chaiwala.js`
- `sz/ours/cast/in_collegian.js` -> `sz/ours/lib/hi/cast/in_collegian.js`
- `sz/ours/cast/in_cricket.js` -> `sz/ours/lib/hi/cast/in_cricket.js`
- `sz/ours/cast/in_dhoti.js` -> `sz/ours/lib/hi/cast/in_dhoti.js`
- `sz/ours/cast/in_farmer.js` -> `sz/ours/lib/hi/cast/in_farmer.js`
- `sz/ours/cast/in_ghagra.js` -> `sz/ours/lib/hi/cast/in_ghagra.js`
- `sz/ours/cast/in_halwai.js` -> `sz/ours/lib/hi/cast/in_halwai.js`
- `sz/ours/cast/in_himachali.js` -> `sz/ours/lib/hi/cast/in_himachali.js`
- `sz/ours/cast/in_hoodie_girl.js` -> `sz/ours/lib/hi/cast/in_hoodie_girl.js`
- `sz/ours/cast/in_jugaadu.js` -> `sz/ours/lib/hi/cast/in_jugaadu.js`
- `sz/ours/cast/in_kit.js` -> `sz/ours/lib/hi/cast/in_kit.js`
- `sz/ours/cast/in_kurta.js` -> `sz/ours/lib/hi/cast/in_kurta.js`
- `sz/ours/cast/in_kurti.js` -> `sz/ours/lib/hi/cast/in_kurti.js`
- `sz/ours/cast/in_nightie_aunty.js` -> `sz/ours/lib/hi/cast/in_nightie_aunty.js`
- `sz/ours/cast/in_police.js` -> `sz/ours/lib/hi/cast/in_police.js`
- `sz/ours/cast/in_props.js` -> `sz/ours/lib/hi/cast/in_props.js`
- `sz/ours/cast/in_rider.js` -> `sz/ours/lib/hi/cast/in_rider.js`
- `sz/ours/cast/in_sabzi_didi.js` -> `sz/ours/lib/hi/cast/in_sabzi_didi.js`
- `sz/ours/cast/in_saree.js` -> `sz/ours/lib/hi/cast/in_saree.js`
- `sz/ours/cast/in_sherwani.js` -> `sz/ours/lib/hi/cast/in_sherwani.js`
- `sz/ours/cast/in_topi.js` -> `sz/ours/lib/hi/cast/in_topi.js`
- `sz/ours/cast/in_uncle.js` -> `sz/ours/lib/hi/cast/in_uncle.js`
- `sz/ours/cast/in_ward_boy.js` -> `sz/ours/lib/hi/cast/in_ward_boy.js`
- `sz/ours/cast/in_ward_elder.js` -> `sz/ours/lib/hi/cast/in_ward_elder.js`
- `sz/ours/cast/in_ward_hero.js` -> `sz/ours/lib/hi/cast/in_ward_hero.js`
- `sz/ours/cast/in_ward_nurse.js` -> `sz/ours/lib/hi/cast/in_ward_nurse.js`
- `sz/ours/cast/in_ward_patient.js` -> `sz/ours/lib/hi/cast/in_ward_patient.js`
- `sz/ours/cast/in_ward_patient2.js` -> `sz/ours/lib/hi/cast/in_ward_patient2.js`
- `sz/ours/cast/ward_hands.js` -> `sz/ours/lib/hi/cast/ward_hands.js`
- `sz/ours/cast/ward_kit.js` -> `sz/ours/lib/hi/cast/ward_kit.js`
- `sz/ours/props/barber_comb.js` -> `sz/ours/lib/hi/props/barber_comb.js`
- `sz/ours/props/barber_scissors.js` -> `sz/ours/lib/hi/props/barber_scissors.js`
- `sz/ours/props/bazaar_bits.js` -> `sz/ours/lib/hi/props/bazaar_bits.js`
- `sz/ours/props/br_handlamp.js` -> `sz/ours/lib/en/props/br_handlamp.js`
- `sz/ours/props/chalk_stick.js` -> `sz/ours/lib/hi/props/chalk_stick.js`
- `sz/ours/props/class40.js` -> `sz/ours/lib/en/props/class40.js`
- `sz/ours/props/class40_inside.js` -> `sz/ours/lib/en/props/class40_inside.js`
- `sz/ours/props/class40_walk.js` -> `sz/ours/lib/en/props/class40_walk.js`
- `sz/ours/props/cricket_bat.js` -> `sz/ours/lib/hi/props/cricket_bat.js`
- `sz/ours/props/cricket_bat_play.js` -> `sz/ours/lib/hi/props/cricket_bat_play.js`
- `sz/ours/props/farmer_hat.js` -> `sz/ours/lib/hi/props/farmer_hat.js`
- `sz/ours/props/gpo_mailbag.js` -> `sz/ours/lib/en/props/gpo_mailbag.js`
- `sz/ours/props/himachali_cap.js` -> `sz/ours/lib/hi/props/himachali_cap.js`
- `sz/ours/props/in_bench.js` -> `sz/ours/lib/hi/props/in_bench.js`
- `sz/ours/props/in_chai_rack.js` -> `sz/ours/lib/hi/props/in_chai_rack.js`
- `sz/ours/props/in_hats.js` -> `sz/ours/lib/hi/props/in_hats.js`
- `sz/ours/props/in_jhola.js` -> `sz/ours/lib/hi/props/in_jhola.js`
- `sz/ours/props/in_kettle.js` -> `sz/ours/lib/hi/props/in_kettle.js`
- `sz/ours/props/in_tiffin.js` -> `sz/ours/lib/hi/props/in_tiffin.js`
- `sz/ours/props/juice_glass.js` -> `sz/ours/lib/hi/props/juice_glass.js`
- `sz/ours/props/key_ring.js` -> `sz/ours/lib/hi/props/key_ring.js`
- `sz/ours/props/laundry_tag.js` -> `sz/ours/lib/hi/props/laundry_tag.js`
- `sz/ours/props/macro_hand.js` -> `sz/ours/lib/hi/props/macro_hand.js`
- `sz/ours/props/mail_van.js` -> `sz/ours/lib/en/props/mail_van.js`
- `sz/ours/props/note_fold.js` -> `sz/ours/lib/hi/props/note_fold.js`
- `sz/ours/props/play_note.js` -> `sz/ours/lib/hi/props/play_note.js`
- `sz/ours/props/samosa.js` -> `sz/ours/lib/hi/props/samosa.js`
- `sz/ours/props/samosa_plate.js` -> `sz/ours/lib/hi/props/samosa_plate.js`
- `sz/ours/props/samosa_tongs.js` -> `sz/ours/lib/hi/props/samosa_tongs.js`
- `sz/ours/props/shop_slate.js` -> `sz/ours/lib/hi/props/shop_slate.js`
- `sz/ours/props/steel_tongs.js` -> `sz/ours/lib/hi/props/steel_tongs.js`
- `sz/ours/props/tape_ball.js` -> `sz/ours/lib/hi/props/tape_ball.js`
- `sz/ours/props/topi_cap.js` -> `sz/ours/lib/hi/props/topi_cap.js`
- plus 757 cast proof files, same rule

## References

| file | lines | what apply does |
|---|---|---|
| .claude/skills/animated-shorts-kit/brains/free-en/SKILL.md | 110 | rewrite |
| .claude/skills/animated-shorts-kit/brains/free-hi/SKILL.md | 110 | rewrite |
| .github/workflows/cast-sheets.yml | 3 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/CHARACTER_STANDARD.md | 7, 111, 112, 113, 114, 115, 117 | rewrite |
| sz/ours/CONTINUITY.md | 52 | kept: text/history |
| sz/ours/MODEL_STANDARD.md | 3 | rewrite |
| sz/ours/cast/cast_in.js | 4, 6, 7, 8, 9, 10, 11, 12 … | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/cast_in_demo.js | 7 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_auto.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_banian_uncle.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_barber.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_chaiwala.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_collegian.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_cricket.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_dhoti.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_farmer.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ghagra.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_halwai.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_himachali.js | 1, 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_hoodie_girl.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_jugaadu.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_kurta.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_kurti.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_nightie_aunty.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_police.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_props.js | 1, 13 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_rider.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_sabzi_didi.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_saree.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_sherwani.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_topi.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_uncle.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_boy.js | 4, 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_elder.js | 4, 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_hero.js | 5, 6, 7 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_nurse.js | 4, 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_patient.js | 1, 4, 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/in_ward_patient2.js | 1, 4, 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/ward_hands.js | 1 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/cast/ward_kit.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/models/INDEX.json | 248, 261, 267, 872, 886, 2413, 2427, 2504 … | rewrite |
| sz/ours/models/MODELS.md | 14, 95 | rewrite |
| sz/ours/props/barber_comb.js | 5 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/barber_scissors.js | 8 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/bazaar_bits.js | 31 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/chalk_stick.js | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/class40.js | 34, 35 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/class40_walk.js | 1 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/cricket_bat_play.js | 13 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/farmer_hat.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/himachali_cap.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_bench.js | 5 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_chai_rack.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_hats.js | 218, 224 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_jhola.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_kettle.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/in_tiffin.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/juice_glass.js | 5 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/key_ring.js | 110 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/laundry_tag.js | 5 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/note_fold.js | 7 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/play_note.js | 5, 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/samosa.js | 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/samosa_plate.js | 6, 7 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/samosa_tongs.js | 7, 8 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/shop_slate.js | 8, 9 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/steel_tongs.js | 3, 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/tape_ball.js | 3, 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/props/topi_cap.js | 2 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/bat_fixture/ball.mjs | 6 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/bat_fixture/elbows.mjs | 3, 7, 24 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/bat_fixture/film.js | 13, 14, 15 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/bazaar_fixture/film.js | 11 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/carrom_fixture/film.js | 10, 11, 12, 13, 14 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/carrom_fixture/reach.mjs | 7 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/cast_fixture/film.js | 3, 15, 30 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/door_test/film.js | 28 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/door_test/film_props.js | 15, 16 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/hat_fixture/film.js | 12, 14 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/hat_fixture/topi/film.js | 10, 12 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/look_film/film.js | 22 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tests/stage_fixture/film.js | 50, 84 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tools/add-ours.mjs | 4 | kept: comment, or a hash-bound file whose imports are episode-relative |
| sz/ours/tools/add-ours.mjs | 2, 3, 14 | rewrite |
| sz/ours/tools/cast_lib.py | 3, 31, 202 | rewrite |
| sz/ours/tools/cast_lint.mjs | 2, 18, 29 | rewrite |
| sz/ours/tools/model_lib.py | 20 | rewrite |
| sz/ours/tools/model_probe.mjs | 3 | kept: comment, or a hash-bound file whose imports are episode-relative |
| tests/test_cast_in.py | 23 | rewrite |
| tests/test_cast_round.py | 229, 308 | kept: relative or episode-relative import |
| tests/test_model_library.py | 132, 138 | kept: the test's own made-up tree |
| 63 proof files | | protected: evidence, left as it is |

## Old non-Indian models, props, places, terrain: 110 rebuild, 683 drop
"Uses" counts name mentions in plans, videos, places and episode files (a proxy: posted videos keep no plan).

### Rebuild, most used first

| item | kind | source | uses |
|---|---|---|---|
| blend/fence_barbed | props | kit-blender | 16 |
| sea | places | kit-place | 13 |
| blend/hill_forest_pine | terrain | kit-blender | 12 |
| blend/treeline_pine | terrain | kit-blender | 12 |
| blend/grass_tuft | terrain | kit-blender | 10 |
| blend/house_dutch_brick | models | kit-blender | 10 |
| blend/treeline_green | terrain | kit-blender | 10 |
| blend/hill_forest_green | terrain | kit-blender | 8 |
| blend/house_dutch_cream | models | kit-blender | 8 |
| blend/hill_forest_snow | terrain | kit-blender | 6 |
| blend/house_dutch_brown | models | kit-blender | 6 |
| blend/lamp_post_green | props | kit-blender | 6 |
| blend/pine_snow_mid | terrain | kit-blender | 6 |
| blend/rail_track | props | kit-blender | 6 |
| blend/telegraph_pole | props | kit-blender | 6 |
| blend/tree_oak_green | terrain | kit-blender | 6 |
| grocery_inside | places | kit-spot | 6 |
| grocery_front | places | kit-spot | 5 |
| street | places | kit-spot | 5 |
| blend/bench_wood | props | kit-blender | 4 |
| blend/bush_snow | terrain | kit-blender | 4 |
| blend/cloud_white | terrain | kit-blender | 4 |
| blend/czech_hedgehog | models | kit-blender | 4 |
| blend/fence_rail_wood | props | kit-blender | 4 |
| blend/grass_dry | terrain | kit-blender | 4 |
| blend/grass_flowers | terrain | kit-blender | 4 |
| blend/hill_meadow | terrain | kit-blender | 4 |
| blend/lamp_post_iron | props | kit-blender | 4 |
| blend/pine_mid | terrain | kit-blender | 4 |
| blend/pine_snow_small | terrain | kit-blender | 4 |
| blend/pine_snow_tall | terrain | kit-blender | 4 |
| blend/rock_snow | terrain | kit-blender | 4 |
| blend/tree_oak_dark | terrain | kit-blender | 4 |
| blend/treeline_snow | terrain | kit-blender | 4 |
| workshop | places | kit-spot | 4 |
| blend/tank_panzer_grey | models | kit-blender | 3 |
| kitchen | places | kit-place | 3 |
| bank | places | kit-spot | 3 |
| barber | places | kit-spot | 3 |
| made/tin_sauce | props | made | 3 |
| blend/barracks_grey | models | kit-blender | 2 |
| blend/barracks_wood | models | kit-blender | 2 |
| blend/bench_green | props | kit-blender | 2 |
| blend/bike_basket | models | kit-blender | 2 |
| blend/bike_black | models | kit-blender | 2 |
| blend/boat_fishing_blue | models | kit-blender | 2 |
| blend/boat_row_white | models | kit-blender | 2 |
| blend/border_barrier_red | props | kit-blender | 2 |
| blend/buoy_red | models | kit-blender | 2 |
| blend/bus_red | models | kit-blender | 2 |
| blend/bush_flowers | terrain | kit-blender | 2 |
| blend/bush_green | terrain | kit-blender | 2 |
| blend/cabin_log_snow_lit | models | kit-blender | 2 |
| blend/capsule_vostok | models | kit-blender | 2 |
| blend/car_hatch_red | models | kit-blender | 2 |
| blend/coach_wood_red | models | kit-blender | 2 |
| blend/crates__parcel | props | kit-blender | 2 |
| blend/flag_czech | props | kit-blender | 2 |
| blend/flag_tricolour_v | props | kit-blender | 2 |
| blend/hangar_grey | models | kit-blender | 2 |
| blend/heli_red_white | models | kit-blender | 2 |
| blend/hill_forest_autumn | terrain | kit-blender | 2 |
| blend/loco_440_teal | models | kit-blender | 2 |
| blend/mailbox_red | props | kit-blender | 2 |
| blend/mound_dirt | terrain | kit-blender | 2 |
| blend/mound_snow | terrain | kit-blender | 2 |
| blend/plane_biplane_green | models | kit-blender | 2 |
| blend/plane_triplane_red | models | kit-blender | 2 |
| blend/rail_signal | props | kit-blender | 2 |
| blend/rock_grey | terrain | kit-blender | 2 |
| blend/rock_pile | terrain | kit-blender | 2 |
| blend/rocket_white_red | models | kit-blender | 2 |
| blend/sentry_box_czech | models | kit-blender | 2 |
| blend/shopping_cart__steel | props | kit-blender | 2 |
| blend/station_wood_blue | models | kit-blender | 2 |
| blend/tender_teal | models | kit-blender | 2 |
| blend/town_hall_brick | models | kit-blender | 2 |
| blend/tree_autumn_orange | terrain | kit-blender | 2 |
| blend/tree_autumn_yellow | terrain | kit-blender | 2 |
| blend/tree_birch | terrain | kit-blender | 2 |
| blend/warship_grey | models | kit-blender | 2 |
| blend/watchtower_wood | models | kit-blender | 2 |
| graveyard/cross | props | kit-kaykit | 2 |
| pirate/barrel | props | kit-kaykit | 2 |
| made/auction_clock | props | made | 2 |
| made/deer_head | props | made | 2 |
| made/hook_wall | props | made | 2 |
| made/house_on_silver | props | made | 2 |
| made/striped_scarf | props | made | 2 |
| made/wall_clock_big | props | made | 2 |
| blend/basket__fruit | props | kit-blender | 1 |
| blend/money_bag__jute | props | kit-blender | 1 |
| blend/pots__clay | props | kit-blender | 1 |
| graveyard/crypt | props | kit-kaykit | 1 |
| pirate/cannon | props | kit-kaykit | 1 |
| office | places | kit-place | 1 |
| pier | places | kit-place | 1 |
| made/domino_broker | props | made | 1 |
| made/domino_lender | props | made | 1 |
| made/domino_tank | props | made | 1 |
| made/h4_watch_cushion | props | made | 1 |
| made/raft_logs | props | made | 1 |
| made/stone_disc | props | made | 1 |
| made/thumb_ruler | props | made | 1 |
| made/toaster | props | made | 1 |
| made/umbrella | props | made | 1 |
| made/wall_clock | props | made | 1 |
| made/wallet_card | props | made | 1 |
| made/watch_home | props | made | 1 |
| made/watch_local | props | made | 1 |

### Drop, by reason

**kit-blender props (145): colour variant of another thing, which takes the colour as a setting**

blend/shopping_cart__blue, blend/shopping_cart__red, blend/basket__flowers, blend/basket__veg, blend/money_bag__gold, blend/pots__brass, blend/pots__steel, blend/bank_card__black, blend/bank_card__gold, blend/banknote__blue, blend/banknote__pink, blend/bar_counter__neon, blend/barrel_oil__blue, blend/barrel_oil__green, blend/barrel_oil__rust, blend/bell__iron, blend/blackboard__black, blend/blackboard__blue, blend/board__black, blend/board__green, blend/bolt__brass, blend/bolt__rust, blend/book__blue, blend/book__brown, blend/book__green, blend/bookshelf__white, blend/bricks__grey, blend/bricks__yellow, blend/bucket__blue, blend/bucket__red, blend/bucket__wood, blend/calendar__blue, blend/cash__dollar, blend/cash__gold, blend/ceiling_fan__brown, blend/ceiling_fan__steel, blend/clock__gold, blend/clock__red, blend/clothesline__white, blend/coffin__black, blend/coffin__pine, blend/coin__copper, blend/coin__silver, blend/crates__army, blend/crates__fruit, blend/crates__wood, blend/cubicle__beige, blend/cubicle__blue, blend/deposit_wall__brass, blend/deposit_wall__dark, blend/desk__dark, blend/desk__office, blend/diner_booth__mustard, blend/diner_booth__teal, blend/drum__blue, blend/drum__green, blend/drum__rust, blend/envelope__brown, blend/envelope__red, blend/file_stack__blue, blend/file_stack__red, blend/fridge__red, blend/fridge__steel, blend/fridge__white, blend/gas_stove__black, blend/gas_stove__glass, blend/gift_box__blue, blend/gift_box__gold, blend/gift_box__green, blend/hospital_bed__blue, blend/hospital_bed__green, blend/key__rust, blend/key__steel, blend/kitchen_counter__mint, blend/kitchen_counter__wood, blend/lamp__black, blend/lamp__green, blend/machine__blue, blend/machine__grey, blend/machine__orange, blend/maneki_neko__black, blend/maneki_neko__gold, blend/pachinko__blue, blend/pachinko__gold, blend/packet__blue, blend/packet__yellow, blend/padlock__red, blend/padlock__steel, blend/phone__gold, blend/phone__white, blend/pile__coal, blend/pile__flowers, blend/pile__scrap, blend/plastic_chair__blue, blend/plastic_chair__green, blend/plastic_chair__red, blend/platform_bench__steel, blend/platform_bench__wood, blend/press__green, blend/press__red, blend/rope__blue, blend/rope__red, blend/sacks__flour, blend/sacks__green, blend/sacks__white, blend/safe__black, blend/safe__red, blend/scale__black, blend/scale__steel, blend/school_bench__blue, blend/school_bench__green, blend/shelf__pantry, blend/shelf__steel, blend/sign__blue, blend/sign__green, blend/sign__red, blend/sofa__brown, blend/sofa__green, blend/sofa__red, blend/stall__blue, blend/stall__green, blend/stall__yellow, blend/steel_rack__lab, blend/steel_rack__shop, blend/table__dark, blend/table__light, blend/table__white, blend/tarp__green, blend/tarp__orange, blend/teller_counter__marble, blend/teller_counter__modern, blend/ticket__blue, blend/ticket__yellow, blend/truck__army, blend/truck__blue, blend/truck__red, blend/tv__grey, blend/tv__red, blend/vault_door__dark, blend/vault_door__gold, blend/vending_machine__blue, blend/water_tank__blue, blend/water_tank__white, blend/wheel__iron, blend/wheel__red

**kit-blender models (45): no recorded use (proxy count); build it new if a script needs it**

blend/boat_fishing_green, blend/boat_row_red, blend/bomber_silver, blend/buoy_yellow, blend/bus_blue, blend/cabin_log, blend/capsule_scorched, blend/car_hatch_teal, blend/car_police, blend/car_sedan_blue, blend/car_taxi_yellow, blend/car_vintage_red, blend/coach_night_lit, blend/coach_wood_green, blend/czech_hedgehog_gold, blend/field_gun_grey, blend/field_gun_olive, blend/hangar_green, blend/house_dutch_snow, blend/house_dutch_white_lit, blend/house_red_wood, blend/house_red_wood_snow, blend/house_yellow_wood, blend/loco_440_green, blend/loco_440_red, blend/loco_440_snow, blend/plane_biplane_blue, blend/plane_biplane_tan, blend/sentry_box_red, blend/shop_green_market, blend/shop_night_bar, blend/station_wood_red, blend/station_wood_snow, blend/supermarket_red, blend/tank_light_crate, blend/tank_t34_green, blend/tank_tiger_camo, blend/tender_green, blend/tender_red, blend/tender_snow, blend/town_hall_night, blend/van_white, blend/van_yellow, blend/warship_dark, blend/watchtower_lamp

**kit-blender props (71): no recorded use (proxy count); build it new if a script needs it**

blend/bank_card__blue, blend/banknote__green, blend/bar_counter__wood, blend/barrel_oil__red, blend/bell__brass, blend/blackboard__green, blend/board__white, blend/bolt__iron, blend/book__red, blend/bookshelf__wood, blend/border_barrier_black, blend/bricks__red, blend/bucket__steel, blend/bunting_party, blend/calendar__red, blend/ceiling_fan__white, blend/clock__wood, blend/clothesline__colour, blend/coffin__dark, blend/coin__gold, blend/cubicle__grey, blend/deposit_wall__steel, blend/desk__wood, blend/diner_booth__red, blend/drum__red, blend/envelope__white, blend/fence_picket_white, blend/file_stack__office, blend/flag_tricolour_h, blend/fridge__retro_mint, blend/gas_stove__steel, blend/gift_box__red, blend/hospital_bed__white, blend/hydrant_red, blend/key__gold, blend/kitchen_counter__cream, blend/lamp__brass, blend/machine__green, blend/mailbox_blue, blend/maneki_neko__white, blend/pachinko__pink, blend/packet__red, blend/padlock__brass, blend/phone__black, blend/pile__grain, blend/plastic_chair__white, blend/platform_bench__green, blend/press__cast, blend/rail_track_snow, blend/rope__jute, blend/sacks__jute, blend/safe__green, blend/scale__brass, blend/school_bench__wood, blend/shelf__shop, blend/sign__yellow, blend/sofa__blue, blend/stall__red, blend/steel_rack__kitchen, blend/table__wood, blend/tarp__blue, blend/teller_counter__wood, blend/ticket__pink, blend/traffic_light_green, blend/traffic_light_red, blend/truck__orange, blend/tv__retro, blend/vault_door__steel, blend/vending_machine__red, blend/water_tank__black, blend/wheel__wood

**kit-blender terrain (10): no recorded use (proxy count); build it new if a script needs it**

blend/cloud_pink, blend/cloud_storm, blend/mound_sand, blend/mountain_green, blend/mountain_snowcap, blend/mountain_winter, blend/pine_small, blend/pine_tall, blend/tree_autumn_red, blend/tree_bare_winter

**kit-kaykit models (27): no recorded use (proxy count); build it new if a script needs it**

city/building_A, city/building_A_withoutBase, city/building_B, city/building_B_withoutBase, city/building_C, city/building_C_withoutBase, city/building_D, city/building_D_withoutBase, city/building_E, city/building_E_withoutBase, city/building_F, city/building_F_withoutBase, city/building_G, city/building_G_withoutBase, city/building_H, city/building_H_withoutBase, city/car_hatchback, city/car_police, city/car_sedan, city/car_stationwagon, city/car_taxi, pirate/boat-row-small, pirate/ship-large, pirate/ship-medium, pirate/ship-pirate-large, pirate/ship-small, pirate/ship-wreck

**kit-kaykit props (335): no recorded use (proxy count); build it new if a script needs it**

city/base, city/bench, city/box_A, city/box_B, city/bush, city/dumpster, city/firehydrant, city/road_corner, city/road_corner_curved, city/road_junction, city/road_straight, city/road_straight_crossing, city/road_tsplit, city/streetlight, city/trafficlight_A, city/trafficlight_B, city/trafficlight_C, city/trash_A, city/trash_B, city/watertower, dungeon/banner_blue, dungeon/banner_green, dungeon/banner_red, dungeon/banner_shield_blue, dungeon/banner_shield_red, dungeon/barrel_large, dungeon/barrel_large_decorated, dungeon/barrel_small, dungeon/barrel_small_stack, dungeon/bed_decorated, dungeon/bottle_A_brown, dungeon/bottle_A_green, dungeon/bottle_A_labeled_brown, dungeon/bottle_A_labeled_green, dungeon/bottle_B_brown, dungeon/bottle_B_green, dungeon/bottle_C_brown, dungeon/bottle_C_green, dungeon/box_large, dungeon/box_small, dungeon/box_small_decorated, dungeon/box_stacked, dungeon/candle, dungeon/candle_lit, dungeon/candle_melted, dungeon/candle_thin, dungeon/candle_thin_lit, dungeon/candle_triple, dungeon/chair, dungeon/chest, dungeon/chest_gold, dungeon/coin, dungeon/coin_stack_large, dungeon/coin_stack_medium, dungeon/coin_stack_small, dungeon/crates_stacked, dungeon/keg, dungeon/keg_decorated, dungeon/key, dungeon/keyring, dungeon/keyring_hanging, dungeon/pillar, dungeon/pillar_decorated, dungeon/plate, dungeon/plate_food_A, dungeon/plate_food_B, dungeon/plate_small, dungeon/plate_stack, dungeon/rubble_half, dungeon/rubble_large, dungeon/shelf_large, dungeon/shelf_small, dungeon/shelf_small_candles, dungeon/shelves, dungeon/stairs_wood, dungeon/stairs_wood_decorated, dungeon/stool, dungeon/sword_shield, dungeon/sword_shield_broken, dungeon/sword_shield_gold, dungeon/table_long, dungeon/table_long_broken, dungeon/table_long_decorated_A, dungeon/table_long_decorated_C, dungeon/table_long_tablecloth, dungeon/table_long_tablecloth_decorated_A, dungeon/table_medium, dungeon/table_medium_broken, dungeon/table_medium_decorated_A, dungeon/table_medium_tablecloth, dungeon/table_medium_tablecloth_decorated_B, dungeon/table_small, dungeon/table_small_decorated_A, dungeon/table_small_decorated_B, dungeon/torch, dungeon/torch_lit, dungeon/torch_mounted, dungeon/trunk_large_A, dungeon/trunk_large_B, dungeon/trunk_large_C, dungeon/trunk_medium_A, dungeon/trunk_medium_B, dungeon/trunk_medium_C, dungeon/trunk_small_A, dungeon/trunk_small_B, dungeon/trunk_small_C, furniture/armchair, furniture/armchair_pillows, furniture/bed_double_A, furniture/bed_double_B, furniture/bed_single_A, furniture/bed_single_B, furniture/book_set, furniture/book_single, furniture/cabinet_medium, furniture/cabinet_medium_decorated, furniture/cabinet_small, furniture/cabinet_small_decorated, furniture/cactus_medium_A, furniture/cactus_medium_B, furniture/cactus_small_A, furniture/cactus_small_B, furniture/chair_A, furniture/chair_A_wood, furniture/chair_B, furniture/chair_B_wood, furniture/chair_C, furniture/chair_stool, furniture/chair_stool_wood, furniture/couch, furniture/couch_pillows, furniture/lamp_standing, furniture/lamp_table, furniture/pictureframe_large_A, furniture/pictureframe_large_B, furniture/pictureframe_medium, furniture/pictureframe_small_A, furniture/pictureframe_small_B, furniture/pictureframe_small_C, furniture/pictureframe_standing_A, furniture/pictureframe_standing_B, furniture/pillow_A, furniture/pillow_B, furniture/rug_oval_A, furniture/rug_oval_B, furniture/rug_rectangle_A, furniture/rug_rectangle_B, furniture/rug_rectangle_stripes_A, furniture/rug_rectangle_stripes_B, furniture/shelf_A_big, furniture/shelf_A_small, furniture/shelf_B_large, furniture/shelf_B_large_decorated, furniture/shelf_B_small, furniture/shelf_B_small_decorated, furniture/table_low, furniture/table_medium, furniture/table_medium_long, furniture/table_small, graveyard/coffin, graveyard/coffin-old, graveyard/cross-wood, graveyard/crypt-small, graveyard/grave, graveyard/grave-border, graveyard/gravestone-bevel, graveyard/gravestone-broken, graveyard/gravestone-cross, graveyard/gravestone-cross-large, graveyard/gravestone-decorative, graveyard/gravestone-roof, graveyard/gravestone-round, graveyard/gravestone-wide, graveyard/iron-fence, graveyard/iron-fence-border-gate, graveyard/lantern-candle, graveyard/lightpost-single, graveyard/pillar-obelisk, graveyard/pine-crooked, graveyard/rocks, graveyard/shovel-dirt, graveyard/urn-round, pirate/cannon-ball, pirate/chest, pirate/crate, pirate/flag-pirate, pirate/mast-ropes, pirate/rocks-a, pirate/rocks-b, pirate/structure-platform-dock, pirate/tower-watch, restaurant/bowl, restaurant/bowl_dirty, restaurant/bowl_small, restaurant/chair_A, restaurant/chair_B, restaurant/chair_stool, restaurant/crate, restaurant/crate_buns, restaurant/crate_carrots, restaurant/crate_cheese, restaurant/crate_ham, restaurant/crate_lettuce, restaurant/crate_lid, restaurant/crate_onions, restaurant/crate_potatoes, restaurant/crate_steak, restaurant/crate_tomatoes, restaurant/cuttingboard, restaurant/dishrack, restaurant/dishrack_plates, restaurant/door_A, restaurant/door_B, restaurant/extractorhood, restaurant/floor_kitchen, restaurant/floor_kitchen_small, restaurant/food_burger, restaurant/food_dinner, restaurant/food_ingredient_bun, restaurant/food_ingredient_bun_bottom, restaurant/food_ingredient_bun_top, restaurant/food_ingredient_burger_cooked, restaurant/food_ingredient_burger_trash, restaurant/food_ingredient_burger_uncooked, restaurant/food_ingredient_carrot, restaurant/food_ingredient_carrot_chopped, restaurant/food_ingredient_carrot_pieces, restaurant/food_ingredient_cheese, restaurant/food_ingredient_cheese_chopped, restaurant/food_ingredient_cheese_slice, restaurant/food_ingredient_ham, restaurant/food_ingredient_ham_cooked, restaurant/food_ingredient_ham_trash, restaurant/food_ingredient_lettuce, restaurant/food_ingredient_lettuce_chopped, restaurant/food_ingredient_lettuce_slice, restaurant/food_ingredient_onion, restaurant/food_ingredient_onion_chopped, restaurant/food_ingredient_onion_rings, restaurant/food_ingredient_potato, restaurant/food_ingredient_potato_chopped, restaurant/food_ingredient_potato_mashed, restaurant/food_ingredient_steak, restaurant/food_ingredient_steak_pieces, restaurant/food_ingredient_tomato, restaurant/food_ingredient_tomato_slice, restaurant/food_ingredient_tomato_slices, restaurant/food_ingredient_vegetableburger_cooked, restaurant/food_ingredient_vegetableburger_uncooked, restaurant/food_stew, restaurant/food_vegetableburger, restaurant/fridge_A, restaurant/fridge_A_decorated, restaurant/fridge_B, restaurant/jar_A_large, restaurant/jar_A_medium, restaurant/jar_A_small, restaurant/jar_B_large, restaurant/jar_B_medium, restaurant/jar_B_small, restaurant/jar_C_large, restaurant/jar_C_medium, restaurant/jar_C_small, restaurant/jar_D_large, restaurant/jar_D_medium, restaurant/jar_D_small, restaurant/ketchup, restaurant/kitchencabinet, restaurant/kitchencabinet_corner, restaurant/kitchencabinet_corner_half, restaurant/kitchencabinet_half, restaurant/kitchencounter_innercorner, restaurant/kitchencounter_innercorner_backsplash, restaurant/kitchencounter_outercorner, restaurant/kitchencounter_outercorner_backsplash, restaurant/kitchencounter_sink, restaurant/kitchencounter_sink_backsplash, restaurant/kitchencounter_straight_A, restaurant/kitchencounter_straight_A_backsplash, restaurant/kitchencounter_straight_A_decorated, restaurant/kitchencounter_straight_B, restaurant/kitchencounter_straight_B_backsplash, restaurant/kitchencounter_straight_decorated, restaurant/kitchentable_A, restaurant/kitchentable_A_large, restaurant/kitchentable_A_large_decorated, restaurant/kitchentable_B, restaurant/kitchentable_B_large, restaurant/kitchentable_sink, restaurant/kitchentable_sink_large, restaurant/kitchentable_sink_large_decorated, restaurant/knife, restaurant/lid_A, restaurant/lid_B, restaurant/lid_large, restaurant/menu, restaurant/mustard, restaurant/oven, restaurant/pan_006, restaurant/pan_A, restaurant/pan_B, restaurant/papertowel, restaurant/pillar_A, restaurant/pillar_B, restaurant/plate, restaurant/plate_dirty, restaurant/plate_small, restaurant/pot_A, restaurant/pot_A_stew, restaurant/pot_B, restaurant/pot_B_stew, restaurant/pot_large, restaurant/shelf_papertowel, restaurant/shelf_papertowel_decorated, restaurant/stew_bowl, restaurant/stew_pot, restaurant/stove_multi, restaurant/stove_multi_countertop, restaurant/stove_multi_decorated, restaurant/stove_single, restaurant/stove_single_countertop, restaurant/table_round_A, restaurant/table_round_A_decorated, restaurant/table_round_A_small, restaurant/table_round_A_small_decorated, restaurant/table_round_B, restaurant/towelrail, restaurant/wall, restaurant/wall_decorated, restaurant/wall_doorway, restaurant/wall_half, restaurant/wall_orderwindow, restaurant/wall_orderwindow_decorated, restaurant/wall_window_closed, restaurant/wall_window_open

**kit-place places (29): no recorded use (proxy count); build it new if a script needs it**

alley, bank_lobby, bank_office, bank_vault, bedroom, classroom, courtroom, diner_inside, factory, galley, grave_section, graveyard, hospital_room, house_porch, living_room, neon_street, park, prize_hall, reel_airfield, reel_border_road, reel_dutch_square, reel_harbour, reel_pow_camp, reel_rail_yard, reel_snow_forest, reel_space_launch, rooftop, ship_deck, train_station

**kit-spot places (21): no recorded use (proxy count); build it new if a script needs it**

bakery, books, cafe, cinema, department_store, diner, drugstore, five_and_dime, florist, hardware, hats_shop, insurance, jeweler, laundry, music_shop, newspaper, office_supply, radio_shop, shoe_shop, tailor, toy_shop
