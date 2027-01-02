# LOOK LIBRARY: every film gets its own look

<!-- written by sz/ours/tools/look_film.py record from look_library.json; do not edit by hand -->

Free-model films read alike because each of them is filmed the safe way. Measured on the films of 1-8 December 2026 (1f4 report): the camera stands square in front in 36 % of
the free films' shots against 8 % of Claude's, holds or barely drifts 63 % of the time against 48 %, with 18 camera keys a film against 27; nine moves in ten are the same arc.
(Their spread from film to film is NOT smaller than Claude's: the sameness is the default inside every film.) The cure is choice, not looser rules: every option here passed
`stagecheck --strict` (the hand and staging rules of free work), `framecheck` and `render --camcheck --strict` (heads at most 18 %, nobody seen from behind, no locked-off second, a push
in the first second) on the look film, so a model may take any of them without risking the hands. Every light also passed the pack's `lookcheck`.

## How a film gets its look

1. **LOOK PLAN** (`python -m pipeline.look plan <episode>`; `director.run_step` does it by itself for free work): code reads the script's `mood` and `niche`, ranks the options,
   leaves out what the last 10 films used (`sz/ours/look_history.json`) and writes three looks. A model may choose one of the three by number; it never invents a number.
   The plan is `<episode>/look/plan.json`. A free film shares at most 2 of the 5 axes with any of the last 10, a Claude film at most 3, and no film repeats a whole combination.
   A light (with its place) rests for three films, a camera move for two.
   Its **staging** (who stands where, who moves, what the hands do: `sz/ours/lib/stagings.js`) comes from the script's own words: an option is offered only when the script says
   everything it needs, and it rests for three films. When nothing else tells the story, the plan says so (`only`) and the staging may come again.
   Its style anchor is the proven look frame of that light and camera height: `sz_rules.py <episode> look-auto --anchor look_frames/<light>.<high|level|low>.jpg`.
2. **Film it** with `sz/ours/lib/look.js`: `place(ctx, light)`, `camera(plan, place, …)`, `body(plan)`, `clock(plan, dur, beats)`. The look film
   (`sz/ours/tests/look_film/film.js`) is the worked use of all four.
3. **NOVELTY GATE** (`director.look_evidence`): at the look step the plan, at the rough step the measured film (camera path, light, motion, framing, pacing) is compared with the
   last 10 films. Too close = a fix that names the axes to change (`plan --again`). It never loosens a hand, staging or quality rule. Free work must stay further apart.
   The staging is measured as well (people, animals, how far apart, how high, how far they go, how often the thing changes hands) and is a rule of its own: it is not part of the
   distance of the other axes, so a new staging never makes up for a light or a camera that is too close.
4. A final that passes goes into the history.

## What each category may take

| category | camera | framing | light | motion | pacing |
|---|---|---|---|---|---|
| heist | push_in, dolly_zoom, arc_left, track_side, pull_reveal, crane_down, glide_past, whip_land | eye_normal, high_view, long_lens, low_hero | candle_evening, lantern_night, grey_harbour, work_lamp, desert_dusk, low_snow_sun, gold_square, spring_yard, violet_evening | nervous_sly, calm_sure, stiff_proud, wide_eyed, weary_heavy | slow_burn, hold_then_go, quick_start, steady |
| scam | arc_left, pull_reveal, push_in, dolly_zoom, track_side, crane_up, glide_past, whip_land | eye_normal, high_view, wide_close, long_lens | candle_evening, gold_square, desert_dusk, grey_harbour, day_kitchen, lantern_night, spring_yard, violet_evening | nervous_sly, stiff_proud, merry_bouncy, calm_sure, wide_eyed | hold_then_go, steady, quick_start, slow_burn |
| loophole | arc_right, track_side, push_in, arc_left, crane_up, pull_reveal, sky_fall | eye_normal, wide_close, high_view, low_hero | day_kitchen, work_lamp, spring_yard, country_day, gold_square, sea_morning, amber_dawn, sun_shafts | wide_eyed, nervous_sly, merry_bouncy, calm_sure, weary_heavy | quick_start, steady, hold_then_go, slow_burn |
| business | track_side, arc_right, push_in, crane_down, crane_up, pull_reveal, sky_fall | eye_normal, wide_close, low_hero, long_lens | spring_yard, day_kitchen, sea_morning, gold_square, work_lamp, low_snow_sun, grey_harbour, sun_shafts, violet_evening | weary_heavy, calm_sure, stiff_proud, wide_eyed, merry_bouncy | quick_start, steady, slow_burn, hold_then_go |
| invention | arc_right, push_in, crane_up, arc_left, dolly_zoom, track_side, glide_past | eye_normal, low_hero, wide_close, high_view | work_lamp, country_day, amber_dawn, spring_yard, day_kitchen, low_snow_sun, sea_morning, sun_shafts | wide_eyed, calm_sure, merry_bouncy, weary_heavy, stiff_proud | steady, quick_start, slow_burn, hold_then_go |
| trick | arc_left, crane_up, pull_reveal, track_side, arc_right, crane_down, whip_land, sky_fall | wide_close, low_hero, eye_normal, high_view | country_day, gold_square, day_kitchen, desert_dusk, amber_dawn, lantern_night, sea_morning, violet_evening | merry_bouncy, wide_eyed, nervous_sly, stiff_proud, calm_sure | quick_start, hold_then_go, steady, slow_burn |

Never together: framing long_lens/low_hero with light day_kitchen/candle_evening/work_lamp/sun_shafts; camera crane_up/crane_down with framing low_hero; framing eye_normal/long_lens/low_hero with light grey_harbour; framing low_hero with light desert_dusk/lantern_night; staging climb/file with light day_kitchen/candle_evening/work_lamp/desert_dusk/lantern_night/amber_dawn/sun_shafts; staging finds_first with light day_kitchen/candle_evening/work_lamp/desert_dusk/lantern_night/amber_dawn/low_snow_sun/sea_morning/grey_harbour/sun_shafts (no room for that camera indoors; a low camera that cranes is no low camera).

## Camera moves

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `push_in` | pushes in on the hands through the whole film | pack camera.md: the push-in; Claude's green film | tense, intimate, serious | camera=push_in |
| `arc_right` | circles to the right around the two people | pack camera.md: the slow arc; Claude's green film | curious, grand, serious | the base look |
| `arc_left` | circles to the left around the two people | pack camera.md: the slow arc, the other way round | sly, curious, playful | camera=arc_left |
| `crane_down` | comes down from above to the eyes | pack example golden-spike: the opening crane | grand, serious, sad | camera=crane_down, framing=eye_normal |
| `crane_up` | starts low and rises over the scene | pack example town-square: the rise over the square | grand, hopeful, playful | camera=crane_up, framing=eye_normal |
| `pull_reveal` | in on the hands, then back until the whole place shows | pack camera.md: the pull-back reveal; Claude's train-robbery film | sly, grand, funny | camera=pull_reveal |
| `track_side` | slides sideways with the object from one person to the other | pack camera.md: the tracking shot beside the train | busy, playful, curious | camera=track_side |
| `dolly_zoom` | drives back while the lens closes in: the people stay, the place rushes up behind them | pack camera.md: lens changes on one idea | tense, shock, sly | camera=dolly_zoom |
| `sky_fall` | starts high over the roofs with the evening sky on top and the people small below, falls to them in one curve | measured on Dio's Hindi reference video of 24 Dec 2026, own numbers | grand, hopeful, curious, playful | camera=sky_fall |
| `whip_land` | begins in a fast turn with real motion blur, the people at the edge of the first picture, lands on them and pushes in | measured on Dio's Hindi reference video of 24 Dec 2026, own numbers | funny, shock, playful, tense | camera=whip_land |
| `glide_past` | slides past a dark object close to the lens, then pushes in | measured on Dio's Hindi reference video of 24 Dec 2026, own numbers | sly, intimate, serious, curious | camera=glide_past |

## Lens and framing

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `eye_normal` | eye height, normal lens | pack camera.md; Claude's green film | calm, serious, busy, curious, intimate | framing=eye_normal |
| `high_view` | from above the heads, looking down on the table and the hands | stage fixture lamp camera | sly, serious, curious, sad | the base look |
| `long_lens` | far away with a long lens: flat, close background, calm | pack camera.md: long lens for portraits | grand, sad, intimate, tense | framing=long_lens, light=country_day |
| `wide_close` | near with a wide lens: the front grows, lines run | pack camera.md: the wide lens on the hook | funny, playful, busy, shock | framing=wide_close |
| `low_hero` | from waist height looking up: people stand tall against the sky or the roof | pack example town-square: the hero view | grand, hopeful, tense, funny | framing=low_hero, light=country_day |

## Light and place

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `day_kitchen` | bright clean day through a window | pack state kitchen (sets/kitchen) | calm, funny, playful, curious | the base look |
| `candle_evening` | candles in a stone room, dusk in the window | pack state fort_office (sets/fort_office) | sly, tense, serious, intimate | light=candle_evening |
| `work_lamp` | one warm work lamp in a wooden hut | pack state lab (sets/lab) | curious, serious, intimate, tense | light=work_lamp |
| `country_day` | blue sky, green yard, clear sun from the side | pack state fort_barn (sets/barn) | playful, calm, hopeful, funny | light=country_day |
| `low_snow_sun` | low winter sun against the lens, long blue shadows on snow | pack state winter_farm (sets/winter_farm) | sad, grand, serious, hopeful | light=low_snow_sun |
| `spring_yard` | spring morning in a brick yard, warm side light | pack state yard_spring (sets/factory_yard) | busy, hopeful, calm, curious | light=spring_yard |
| `sea_morning` | harbour morning, light water, wide sky | pack state sea_day (sets/harbour) | grand, busy, calm, hopeful | light=sea_morning |
| `grey_harbour` | flat grey day over the water | pack state sea_grey (sets/harbour) | serious, sad, sly | light=grey_harbour |
| `desert_dusk` | purple dusk with an orange edge, one lantern | pack state desert_cave_dusk (sets/desert_cave) | sly, grand, tense, curious | light=desert_dusk |
| `gold_square` | golden late afternoon in a town square | pack state town_gold (example town-square) | hopeful, funny, playful, grand | light=gold_square |
| `lantern_night` | night in the desert, stars, one lantern by the hut | pack state desert_cave_night (sets/desert_cave) | tense, sly, shock, intimate | light=lantern_night |
| `amber_dawn` | first sun over the desert, long shadows, clear air | pack state desert_cave_dawn (sets/desert_cave) | hopeful, grand, calm, sad | light=amber_dawn |
| `violet_evening` | blue-violet evening in a town square, pink horizon, warm lamps, birds | measured on Dio's Hindi reference video of 24 Dec 2026, own numbers; pack set town_square, sky city_evening | hopeful, intimate, playful, grand | light=violet_evening |
| `sun_shafts` | kitchen in the morning, sun beams through the window, dust in the light | measured on Dio's Hindi reference video of 24 Dec 2026, own numbers; pack set kitchen | calm, intimate, curious, hopeful | light=sun_shafts |

## How people move

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `calm_sure` | quiet stance, a nod when it is done | pack acting.md: nod; Claude's green film | calm, serious, hopeful, intimate | the base look |
| `nervous_sly` | bent knees, leaning in, eyes around, the free hand in the pocket | pack acting.md: pocket, worry, gulp | sly, tense, shock | motion=nervous_sly |
| `merry_bouncy` | springs on the knees, points at the thing, holds the belly laughing at the end | pack acting.md: wave, cheer, laugh | playful, funny, hopeful | motion=merry_bouncy |
| `stiff_proud` | straight back, chin up, hands on the hips, a tip of the hat | pack acting.md: hips, tipHat, proud | grand, serious, funny | motion=stiff_proud |
| `weary_heavy` | low shoulders, slow sway, a tired look, a hand in the pocket, hands on the hips to rest | pack acting.md: tired, puff, hips | sad, serious, busy | motion=weary_heavy |
| `wide_eyed` | points at the thing, a hand at the chest, gasps at the end | pack acting.md: point, gasp, armsUp, surprise | shock, curious, funny, busy | motion=wide_eyed |

## Pacing

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `steady` | even beats, the camera at one speed | Claude's green film | calm, serious, curious, hopeful | the base look |
| `slow_burn` | a long look before the first move; the camera gathers speed | pack story.md: hold before the turn | tense, sad, grand, intimate | pacing=slow_burn |
| `quick_start` | hands move at once, then time to react | pack camera.md: the hook in the first second | busy, funny, playful, shock | pacing=quick_start |
| `hold_then_go` | the object stays in the hand too long, then everything at once | Claude's train-robbery film: the pause before the handover | sly, shock, funny, tense | pacing=hold_then_go |

## Staging

| option | what it is | taken from | moods | worked run |
|---|---|---|---|---|
| `handover` | two people, two crates, one thing by its handle from one to the other | stage fixture lamp; the look film | calm, busy, serious, sly | staging=handover |
| `climb` (off: look passed, rough not (syrup, 26 Dec 2026)) | one person climbs a ladder up a wall of barrels; the top one is empty and rocks | the count of the maple syrup reserve, July 2012 (Borrell) | tense, shock, curious | light=country_day, staging=climb |
| `alone` (off: look passed, rough not (microwave, 26 Dec 2026)) | one person at a running machine; a hand goes into the pocket and comes out with a melted sweet | the candy bar beside the radar set (Spencer, as his grandson tells it) | curious, intimate, funny, playful | light=work_lamp, staging=alone |
| `file` | one leader sends a file of people through a doorway; they march up the way in step and in | the town hall of Koepenick, October 1906 | grand, serious, sly, funny | light=gold_square, staging=file |
| `chain` (off: look passed, rough not (tea-bag, 26 Dec 2026)) | three people in a row, each nearer to the lens; one small thing on a string goes from hand to hand and into a pot | the merchant's sample, the buyer's pot (the tea bag legend) | playful, busy, hopeful, curious | staging=chain |
| `finds_first` (off: look passed, rough not (world-cup, 26 Dec 2026)) | an animal finds the thing on the ground first; its owner comes after | Pickles the dog and the World Cup, March 1966 | playful, funny, curious, shock | light=gold_square, staging=finds_first |

A staging needs these words in the script: `handover` nothing; `climb` one of climb/climbs/climbed and one of barrel/barrels; `alone` one of pocket/pockets; `file` one of soldier/soldiers/guards/policemen/troops/workers/crew and one of march/marches/marched/enter/hall/door/gate; `chain` one of customer/customers/buyer/buyers and one of tea/coffee/pot/teapot/cup; `finds_first` one of dog/dogs.

Base look of the worked runs: camera=arc_right, framing=high_view, light=day_kitchen, motion=calm_sure, pacing=steady. Re-run one: `python sz/ours/tools/look_film.py run look-demo <what is in the last column>`.

## Adding an option

Add it to `look_library.json` with numbers (`p`), its source (`from`) and moods, name it in the categories, then `look_film.py prove <axis>:<option>` and `look_film.py record`.
An option that fails one of the three checks does not go in: fix its numbers or leave it out. A new light also needs `look_film.py frames <light>`.

One move lasts up to about 11 s. A longer film is a chain of shots: each shot takes the plan's move again from its own start, or one sentence's own action; the light stays.
