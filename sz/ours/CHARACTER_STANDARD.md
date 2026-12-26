# Character standard: new people on the Segment Zero rig

How the pack builds its characters, why they look good, and what every character of ours must hold to. Written on 2026-12-15 from the
pack's code and from renders of its cast (`cast/figure.js`, `costumes.js`, `costumes_civil.js`, `costumes_military.js`: 87 characters measured by
`sz/ours/tools/cast_lint.mjs --table`). The pack's own words: `sz-visual/references/characters.md`, `sz-niche/references/character-style.md`.

Ours live in `sz/ours/lib/hi/cast/` (one file per costume, `cast_in.js` collects them). The old kit cast and the 38 Hindi cast are dropped: nothing is ported.

## 1. The rig never changes

`cast/figure.js` is driven, never edited or copied: a 3D skeleton in metres, redrawn every frame as a flat 2D puppet on a card that writes depth and
takes the sun's shadow. A character is a **def**: numbers and drawing functions the rig calls. What stays the same for everyone:

| part | value | why it works |
|---|---|---|
| head | a circle, radius .26-.27 m, the same for every adult and child | the face is a third of the figure: it reads on a phone |
| outline | `wOut` .03 m, ink `#1d1722`, on head, body, hands, shoes, headwear | one bold line ties any costume to the same world |
| limbs | `wLimb` .034 m, one dark stroke, no outline of its own | thin dark lines make the colour blocks pop |
| face | frontal, slides with the turn; half-closed lids, one brow line, small mouth | deadpan is the pack's charm; the costume carries the role |
| light | shade on the side away from the sun, a cream rim toward it | the flat puppet sits in the 3D light |

## 2. Proportions: inside the pack's range

A new def starts as a copy of the closest pack def (its name goes in `from`). Every measure stays between the pack's smallest and largest:

| measure | pack range | typical | pack examples |
|---|---|---|---|
| height without hat | 1.41-2.11 m | 1.77 | KID, FIREMAN |
| heads high | 2.7-4.1 | 3.4 | KID, FIREMAN |
| hem over the ground | .39-.68 m | .60 | OLD (short legs), GUARD |
| torso `TL` | .42-.90 m | .58 | KID, FIREMAN |
| thigh, shin | .24-.39 m | .35 | OLD, GUARD |
| arm (upper + fore) | .47-.70 m | .59 | KID, FIREMAN |
| body width | .32-.74 m | .50 | WORKER_SMALL, FIREMAN |
| `flare` (hem / chest) | .96-1.35 | 1.02 | GUARD, LADY_FLOWERS (skirt) |

**Long clothes** (kurta, sherwani, saree) are the pack's way too: a longer torso on shorter legs (OLD .66 on .24), never a lower hem drawn past the body.
**Build is character:** slim bell (HERO), egg (`wp: egg(m, top)`, FIREMAN, COOK), barrel (CAPTAIN), bowed legs (OLD `bow`).

## 3. What makes the pack's costumes good (copy this)

1. **Two or three big colour areas** that split the body (GRANNY: purple knit, grey skirt), each with one darker line where they meet.
2. **One pattern, large** (DRIVER_WOMAN's dots, HERO's check). Fine texture only as hairlines at 10-30 % strength: it fades at phone size.
3. **One strong trait** readable in silhouette: HERO's cap and compass, GUARD's shako, ENGINEER_SCARF's orange scarf. Ours: the turban, the bun with
   jasmine, the keys on the belt, the bat on the back. One, not five.
4. **Layers**: a collar over a shirt over a waistcoat, straps over a jacket. Each layer has an ink edge and one highlight colour.
5. **Pieces are placed by angle** on the body cylinder (`phi`, `v`), so they slide round as the figure turns. The back is dressed too: a seam, a bow, a bag.
6. **Small metal**: buttons, buckles, a watch chain, with a light dot. Real size (R8), never a big badge.
7. **Headwear and hair break the circle** of the head: without them two characters look the same at 100 px.

## 4. Ours: Indian people as they are today

- **Skin**: `TONE` in `in_kit.js` (wheat, almond, brown, deep). The rig's head shade is a lavender made for white, so `inTone()` paints the same shade in the
  tone's own colour. The ink must keep 3.5 : 1 on the tone. Hands are the rig's five-finger glove in skin colour; its cuff is the sleeve end, the bangles
  or a bracelet.
- **Feet**: the rig draws one foot, a closed shoe. Sandals, jutti and bare feet cannot be drawn on it (the judge called skin-coloured boots with straps
  boots, rightly), so no character claims them: plain slip-ons (`slipOns`), laced shoes or sneakers.
- **Legs stay dark.** A limb has no outline, so a white pyjama or dhoti leg disappears on a light floor: show it on the body, and colour the leg
  with a dark version (`legCol`, as the pack's guards' navy trousers).
- **What people wear and carry**, traditional, at work and casual. Most people in India wear casuals, so casual is the default for anyone whose
  job, age or occasion does not ask for something else.
- **Loose cloth** (pallu, dupatta, gamcha, muffler, turban tail): what lies on the body is painted on it (`area`, `edge`); the free end is `flowEnd` /
  `turbanTail` in `def.extra`. It hangs past the body's edge from the side, sways with time, and lifts with `S.wind` (0-1).
- **No** deity faces, caricature, brands, lettering, state emblem or force insignia, religious or caste marks. A bindi, a wedding turban and a pallu are
  clothes. A police badge is a plain round cockade. Faces are the pack's calm faces with a moustache, a beard or glasses: no accent on a feature.
- **Vary** tone, age, build and hair across a scene; tone never follows the role.

## 5. The cast

| id | who | copied from | strong trait | worn and carried |
|---|---|---|---|---|
| `kurta` | young man, kurta-pyjama | ENGINEER | folded handkerchief | buttoned waistcoat, side slits, embroidered hem |
| `saree` | woman, silk saree | NURSE | bun with jasmine | pallu (flows), jhumkas, necklace, bangles |
| `police` | officer in khaki | COMMANDER | whistle cord | peaked cap, belt, shoulder boards, name plate |
| `chaiwala` | tea seller | COOK_CAMP | check gamcha round the neck | apron, check lungi |
| `auto_driver` | auto-rickshaw driver | DRIVER_GREEN | ring of keys on the belt | khaki shirt over a tee, neck handkerchief, sunglasses |
| `dhoti` | village elder | OLD | wound dotted turban with a tail (flows) | shawl, pleated dhoti |
| `sherwani` | bridegroom | SHOWMAN | safa with brooch, plume and a tail down the back | stole, pearls, gold buttons |
| `collegian` | student, **casual** | CYCLIST | earphones round the neck | open check shirt over a tee, jeans, backpack, sneakers |
| `kurti` | young woman, **casual** | SHOPPER | yellow dupatta (flows) | printed kurti, jeans, sling bag, studs |
| `uncle` | middle-aged man, **casual** | CASHIER | ring of house keys | sweater over a shirt, muffler, pen, glasses |
| `cricket_kid` | boy, **casual** | KID | cap worn backwards | bat on the back in a loop, tee, shorts |
| `topi` | older man in a kurta | ENGINEER | white cotton topi | sage green kurta, grey hair and moustache |
| `himachali` | man from the hills | GENT_FLATCAP | flat wool cap with a woven band | brown sleeveless jacket, cream shirt |
| `farmer` | farmer in the sun | FARMER_SWEATER | wide woven bamboo field hat | white vest, cream dhoti, red check gamcha at the waist, bare arms |
| `ghagra` | woman in a ghagra | LADY_FLOWERS | yellow odhni (flows) | magenta ghagra with mirrors, green choli, jhumkas, bangles |
| `rider` | parcel rider, **casual** | DRIVER_GREEN | square insulated bag on his back | blue windcheater, helmet with the visor up, jeans |
| `banian_uncle` | older man on his balcony, **casual** | WORKER_BIG | thin green towel round his neck | ribbed vest, folded check lungi, glasses on his forehead |
| `nightie_aunty` | the neighbour, **casual** | GRANNY | high bun with a yellow pencil through it | printed nightie, green dupatta, house keys |
| `hoodie_girl` | college girl on a winter morning, **casual** | REPORTER | two thick black braids | mustard hoodie, olive cargo trousers, teal laced sneakers, water bottle |
| `barber` | the barber, **bazaar** | DRIVER_STACHE | grand rust moustache | plum apron over a striped shirt, comb and scissors in the pocket |
| `halwai` | the sweet seller, **bazaar** | COOK | puffed striped cap | round teal kurta, checked gamcha over one shoulder |
| `jugaadu` | the young man with a scheme for everything, **bazaar** | CYCLIST | cloud of curls | green zip jacket over a yellow tee, white laced shoes |
| `sabzi_didi` | the vegetable seller, **bazaar** | LADY_FLOWERS | twisted red and white head ring | marigold saree with an indigo border, small red money pouch at the waist |
| `ward_hero` | the big laundry man in a doctor's coat, **ward** | CASHIER (curls of `jugaadu`) | the coat far too small, one straining button | checked shirt, blue trousers; `print` = a powder hand on the coat; tag `props/laundry_tag.js` |
| `ward_elder` | the thin stubborn patient, **ward** | ENGINEER (the man of `topi`) | round dark steel glasses | blue striped pyjamas, white wristbands |
| `ward_nurse` | the ward sister, **ward** | NURSE (the woman of `saree`) | white folded cap with a blue stripe | white dress, blue collar and belt, pinned watch |
| `ward_patient` | the round neighbour, **ward** | CASHIER (the man of `uncle`) | two crossed plasters | mint checked pyjamas |
| `ward_patient2` | the lean man by the door, **ward** | FARMER_SWEATER (the man of `farmer`) | bandage wound round the head | mint checked pyjamas |

**People of the English films** (`sz/ours/lib/en/cast/en_<name>.js`, listed in `cast_en.js`, shared kit `en_kit.js`, proof beside them; same lint, sheets, limits and judge):

| id | who | from | the one strong trait | rest |
|---|---|---|---|---|
| `us_girl` | mill village girl, USA 1938 | KID | two plaits with red ribbons | flower print dress, freckles, white collar |
| `us_mother` | her mother, USA 1938 | NURSE | mustard kerchief tied on top | teal housedress, cream bib apron with a bow behind |
| `us_printer` | printer of the flour mill, USA 1938 | STOKER | square hat folded from paper | rust shirt, apron with ink stains, ink on the cheek |
| `us_father` | farm worker, USA 1938 | ENGINEER | wide straw hat | denim overalls, red check shirt, stubble |
| `us_grocer` | village shopkeeper, USA 1938 | ENGINEER | bald crown with curls over the ears | round glasses, red bow tie, green waistcoat, white apron |
| `us_neighbor` | well dressed townswoman, USA 1938 | LADY_FLOWERS | navy hat over a waved blond bob | coral coat, dark red sleeves, cream collar |

`EN_FORMS.us_girl_sack` is the girl in plain sack cotton. Words on cloth (a mill's name) are painted by the film, never here. The grocer once had a flat black
side fringe and a small moustache: refused, it read as Hitler. Never both on one man.

Who is accepted is not written here: `python sz/ours/tools/cast_round.py status`.

**Forms** (`cast_in.js` `FORMS`): the same person for another moment, not characters of their own (no proof, no verdict). `cricket_batter`: the bat off
his back, because it is in his hands. `topi_bare`, `himachali_bare`, `farmer_bare`: the hat off; the hat itself is then a hand prop.

Hand props (origin at the grip, a part named `handle`, 1.3-1.5x real size; the jhola is real size):

| where | props |
|---|---|
| `cast/in_props.js` | `tiffin`, `kettle`, `chai_rack`, `jhola` |
| `sz/ours/lib/hi/props/key_ring.js` | `key_ring` (a bunch of keys) |
| `sz/ours/lib/hi/props/in_hats.js`, one small file per hat | `topi_cap`, `himachali_cap`, `farmer_hat` (the hats of `topi`, `himachali`, `farmer`, held by the rim) |
| `sz/ours/lib/hi/props/cricket_bat.js` (its play: `cricket_bat_play.js`) | the street bat, held in both hands |
| `sz/ours/lib/hi/props/barber_scissors.js`, `samosa_tongs.js`, `note_fold.js`, `shop_slate.js` | what the four bazaar people hold, one hand each |
| `sz/ours/lib/hi/props/barber_comb.js`, `steel_tongs.js`, `samosa.js`, `samosa_plate.js`, `play_note.js`, `chalk_stick.js`, `tape_ball.js` | spare single things, looked at but not judged |
| `cast/ward_hands.js` (functions, not things) | carrom: slide, cocked, flick, crooked; rest, press, showCuff, glass, clap, standUp, waiting. Checked by `tests/carrom_fixture` (`touch.mjs`, `reach.mjs`) |
| `sz/ours/lib/hi/props/macro_hand.js`, `laundry_tag.js`, `juice_glass.js` | a whole hand for close shots, the pink tag 7, a held glass: looked at, not judged |

## 6. The checks: rough, mid, final

`python sz/ours/tools/cast_lib.py <step> <id>` draws the pictures; `python sz/ours/tools/cast_round.py` judges them (the strict gate below).

| stage | images | machine rows | the judge answers |
|---|---|---|---|
| lint | none | proportions, rig widths, skin contrast, limbs, hands, shoes, no lettering, nothing random | |
| rough | five views; the pack character beside ours at three angles; eight walk phases; six faces | lint | same cast? readable? respectful? nothing floats or jumps? |
| mid | `tests/cast_fixture`: takes a prop, walks 1.1 m, sets it down, in the pack's kitchen | `stagecheck` (the 1f3 hand rules), `hand_measure` | every grip crop in one word; the walk; the light |
| final | full final settings: side by side, the scene, phone size | a grip run that passes | as good as the pack character beside it? what is weaker? |

The judge is the director's (`pipeline.director.judge`, sight check, hands answers), shown the pack's own cast as the style reference. Before each call the
builder opens every sheet and crop at full size and writes the defects in `proof/<id>/rounds.md`. A verdict is stamped with the hash of the costume and the
kit, for mid and final also of the fixture. A changed costume needs its stages again; an edit of `in_kit.js`, `in_props.js` or the fixture voids
every verdict that was stamped with it. Judge full-size renders: shrink the proof images after the verdict. A character with a hand prop of its own is filmed
with it: `final chaiwala --prop kettle`.

**The fixture's carry** (since 23 December 2026): the arm hangs, a little out from the body, the fingers point down and the bail runs fore and aft through
the fist. Before, the forearm lay level and the bail ran along the fingers.

### The strict gate (`tools/cast_round.py`)

| command | does |
|---|---|
| `measure <id> [--prop p]` | `hand_measure.mjs` on the fixture's solved pose, judged by the limits of `hand_rules.mjs` -> `hand_measure.json` in the item's proof |
| `measure-prop <p> [--who id]` | the same for a hand prop (default holder: `kurta`) |
| `prop-sheets <p> [--who id]` | the pictures of a prop with its own file (`cast_lib.py prop <p>` does those of `in_props.js`) |
| `judge <id> <rough\|mid\|final>`, `prop-judge <p>` | the director's judge, then the strict reading of its answer |
| `bat-judge` | the two-hand bat grip (its proof: `tools/bat_lib.py`, `tests/bat_fixture`) |
| `status` | one line per character and per prop of one hand: the newest verdict of each stage on the current files (`stale` = made on other files) |

- **Strict pass** = no failed machine row, every grip crop `ok`, the judge's own verdict `pass`, no finding above `note`, and the director did not object.
- A stage is judged only when every earlier stage has a strict pass on the current files. A mid or a prop is judged only with a passing
  `hand_measure.json` of the same person and prop, stamped with the files on disk now.
- `rounds.json` in the item's proof counts the judged rounds that were not a strict pass: at 5 the item is judged no more and is logged as not saved,
  with the reason. No answer from the judge is no round.
- The limits in `hand_rules.mjs` (gap, fist in the prop, wrap, handle angle, wrist, place, fingers hidden, two-hand spacing) are never loosened for an item.

### Pictures on free runners (`.github/workflows/cast-sheets.yml`)

A push to a branch `wip/cast-sheets-<n>` runs the jobs of `sz/ours/tests/cast_sheets.txt` (one line each: `<name> <command>`), at most 4 at a time. Each job
returns an artifact `cast-<name>` with the changed proof files and its log. Stills only, software WebGL, no secrets; nothing is judged there.

## 7. Known traps (each cost a round)

- The body profile pinches to a point at `v` = 0 and 1: a shape drawn to `v` = 1 (or 0) collapses to the neck (or the hem's middle). `area()` follows the contour;
  polygons stop at .03 and .98.
- `B.poly` across the silhouette draws its hidden points too: stray diagonals at 3/4. Use `area` / `edge` / `slit` for anything wider than .5 rad.
- Cloth that fades in with the turn looks like a ghost. It grows out of the body's edge instead, or is not there.
- A white hem band with a centre crease reads as underwear; a white moustache over the mouth reads as a grin (keep it above, `mouthY` lower).
- A wide white moustache right under the eyes reads as a face mask: keep a gap to the eyes, a notch in the middle and thin tips past the mouth.
- The rig's `Hd.side` hair is a square panel. Dark on brown skin it reads as a card over the cheek from the side: `inTone()` swaps in a sideburn that
  curves back to the nape (`def.temple` = another colour there, for greying hair).
- A loose end that starts outside the body floats. It starts at the neck, over the body, and leaves the outline only lower down.
- A strong trait must show from the front, 3/4 and side: small metal such as keys goes at `phi` about -.7 at 1.5 x, not behind the far edge.
- The FACTS are read literally: whatever the first comment lines of a costume file name must be visible.
- A hat's rim dips with the camera's height: a low, wide rim (`e0` .5, `r0` .98) hides the eyes from a raised camera. A turban sits at `e0` .7, `r0` .78.
- A person who looks straight down at a prop bows the head so far that any hat covers the eyes: look at a point .6 m above it.
- The back of the head needs a drawing of its own when the hat is strong: a plain black disc under a striped turban read as a hole.
- A tail or cord that hangs down the back is painted on the back; drawn over the silhouette it jumps to the front shoulder in the 3/4 view.
- A fist that goes down with a bailed prop passes 3 cm nearer the camera than the bail, or the bail shows through the fist. A prop on a bail hangs upright: never
  let it copy the wrist's tilt. `stagecheck` measures distance, not what is in front: look at the set-down frame by frame.
- Final stills are taken in the middle of a held view: the final settings' motion blur mixes two views on the frame of the cut.
- The fixture's room is darker than the pack's kitchen (window and bloom cut): in the full kitchen light the window's glow can still spill over dark hair in front of it.
- Round dark tufts at the ears of a bald man read as headphones: flat side hair inside the head circle.
- `hairCol` paints the whole back of the head over `def.hair`: set it to `null` when the back has its own drawing.
- The fixture's crates are as high as the figure's reach asks for; a short figure never stretches an arm (R1).

- A bail that runs along the fingers cannot look held: the arm hangs and the bail goes through the fist (the fixture's carry, section 6).
- Pale cloth over a pale floor reads as glass (pale grey trousers with a patch of window sun on them; a cream dhoti fading into the floor): deeper cloth
  colour. Before believing "see-through", draw the same view on two loud backdrops (`&bg=`) and compare.
- Near-black legs vanish on the kitchen's floor lines: a dark colour with a hue (wine red).
- The sun's shadow of a figure's own arm on a big flat face reads as see-through (the rider's bag): name the shadow in the facts.
- The final settings' motion blur reads as ghosted legs in a walking frame: the final's first question says so (`cast_lib.py`).
- A loose end on the far side of the body is not drawn, only its fold over the shoulder: cloth that must show from every side lies round the neck with
  both ends on the chest. From behind, a dupatta end slants from its own shoulder to the middle of the back.
- An outline with little cloth inside it is a black slab (a towel in the side walk); a hood drawn standing off the back reads as a bent arm: a flat pouch.
- The nape of every head with a cap or a strong hat: a nape line, ears, strokes of hair and the hat's shade, never one plain disc.
- A lock of hair alone in a cap's back opening reads as a printed letter: fill the opening, let several strands fall.
- The raised camera of a room looks under no wide brim: the farmer's brim went from 1.62 to 1.42 head radii and sits higher (`e0` .84).
- A hat held by its rim hangs as far below the fist as it is wide: a wide field hat meets the slab it is set on, and a cut-off rim reads as torn. A hat set
  down tilted with nothing under it reads as resting on air; a boat cap drawn as a round dome reads as a plate.
- The rig's walk bob is in metres: on a child's short legs it lifts too much (`amp: .6`), and what he carries dips into the crate's edge.

## 8. In a film

`node ../ours/tools/add-ours.mjs <slug>` copies the cast into `episodes/<slug>/cast/`. Then `import { CAST_IN, exOf } from './cast/cast_in.js'` and
`R6.make(ctx, CAST_IN.saree)`, as for any pack character. A short stride is part of some defs (`stride`, `amp`: pass them to `R6.walk`).
