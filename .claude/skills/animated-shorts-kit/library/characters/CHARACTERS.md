# Character bank — 107 characters (English cast 69, Hindi cast 38)

All share one style: white ball head (#fdf9f6), dot eyes, line mouth, thin dark stick limbs, ball hands, dark warm ink outline (#241726) heavier on the lower edge, body ~1.5–2 heads, costume = identity. Exact colours/shapes live in `code/src/engine/chars/charparts.ts` (LOOKS + SHAPES); the rig (walk, grip a cart, carry a basket, gaze, 30 expressions, mouth shapes) is `rig3d.tsx` + `card/`.
The director gets ONLY its language's table (`pipeline/studio.py` director_brief): English videos cast from the English table, Hindi videos from the Hindi table — never mixed (M50).
No guessing: `roles.json` maps the words a narration uses ("the banker", "three robbers", "chaiwala") to these ids; code tells the director and fixes the plan (`pipeline/casting.py`).

## English cast
| # | id | role | age | costume | shape |
|---|---|---|---|---|---|
| 1 | `goldman` | Store owner / inventor hero | adult man | fedora, round glasses, navy suit, apron, red tie | proud dumpling-shaped ball head |
| 2 | `woman` | Shopper | adult woman | teal cloche hat, orange dress with cream dots | round egg head, pert hat |
| 3 | `man` | Strong worker | adult man | grey flat cap, cream shirt, blue overalls, big arms, mustache | square ball head, wide |
| 4 | `grandma` | Grandma | elderly woman | white bun, glasses, purple dress with lace | soft pear, a bit smaller |
| 5 | `youngman` | Young man | young man | straw boater, slick hair, mustard vest, navy trousers | ball head, rakish hat |
| 6 | `youngwoman` | Young woman | young woman | wavy blond hair, teal dress with light dots | round egg |
| 7 | `shopper` | Tired shopper | adult woman | orange cloche, blue dress with dots | round |
| 8 | `shopper2` | Gentleman shopper | adult man | grey fedora, brick-red suit, mustache | squarish |
| 9 | `kid` | Kid (boy) | child | teal cap, mustard shirt, blue shorts | round, big head, small body |
| 10 | `magee` | Old inventor | elderly man | tan fedora, grey hair, brown suit, glasses, mustache | ball head, slight forward lean |
| 11 | `preacher` | Stern preacher | adult man | black fedora, black suit, white collar | narrow, stiff |
| 12 | `rancher` | Rancher | adult man | wide tan hat, brown vest, blue trousers, mustache | wide square jaw |
| 13 | `cop` | Policeman | adult man | navy police cap, navy uniform, gold buttons, mustache | square jaw, upright |
| 14 | `nurse` | Nurse | adult woman | white cloche with teal band, white dress, teal trim | round egg |
| 15 | `teacher` | Teacher | adult woman | hair bun, glasses, mustard dress | soft round |
| 16 | `banker` | Banker | adult man | black fedora, grey suit, red tie, mustache | squarish, leans back |
| 17 | `oldman` | Old man | elderly man | brown flat cap, white hair, glasses, brown vest | soft, leans forward, a bit smaller |
| 18 | `paperboy` | Paperboy | child | red cap, cream shirt, grey shorts | round, big head |
| 19 | `mechanic` | Mechanic | adult man | blue cap, blue overalls over cream shirt, big arms | wide square jaw |
| 20 | `baker` | Baker | adult woman | wavy hair, pink dress with dots, apron | round |
| 21 | `captain` | Ship captain | elderly man | navy captain's cap, navy suit, gold trim, white mustache | wide |
| 22 | `sailor` | Sailor / deckhand | adult man | white sailor cap, white shirt with blue check, blue trousers | ball |
| 23 | `widow` | Widow / mourner | adult woman | black dress with lace, hair bun | soft, a bit smaller |
| 24 | `doctor` | Doctor | adult man | white coat-suit, glasses, teal tie | ball |
| 25 | `judge` | Judge | elderly man | black robe-suit, white hair, glasses | wide |
| 26 | `salaryman` | Office worker | adult man | grey suit, red tie, slick hair | ball |
| 27 | `showman` | Showman / con man | adult man | straw boater, cream suit, red tie, mustache | ball |
| 28 | `robber` | Robber (gang member 1) | adult man | dark clothes, black eye mask | ball |
| 29 | `robber2` | Robber (gang member 2) | adult man | dark navy clothes, black eye mask, a bit wider | ball |
| 30 | `robber3` | Robber (gang member 3) | adult man | dark brown clothes, black eye mask, mustache, small | ball, a bit smaller |
| 31 | `detective` | Detective / inspector | adult man | brown fedora, tan trench-coat suit | ball |
| 32 | `scientist` | Scientist / professor | elderly man | white lab-coat suit, wild white hair, glasses | ball |
| 33 | `reporter` | Reporter | adult man | grey fedora with press band, grey vest, red bow tie | ball |
| 34 | `teller` | Bank teller / clerk | adult man | green vest, white shirt, glasses | ball |
| 35 | `chef` | Chef / cook | adult man | white chef hat, white jacket, apron, mustache | wide |
| 36 | `executive` | Businesswoman / CEO | adult woman | charcoal suit, red tie, bob hair | round egg |
| 37 | `waiter` | Waiter | adult man | black vest, white shirt, black bow tie, mustache | ball |
| 38 | `pirate` | Pirate captain | adult man | black tricorn with gold band, red coat-suit, mustache | wide |
| 39 | `tycoon` | Millionaire tycoon | elderly man | black top hat, black suit, gold tie, glasses, mustache | wide |
| 40 | `girl` | Kid (girl) | child | bob hair, pink dress with dots | round, big head, small body |
| 41 | `firefighter` | Firefighter | adult man | red hard hat, dark coat, yellow tie, mustache | wide |
| 42 | `soldier` | Soldier | adult man | olive cap, olive uniform | ball |
| 43 | `mailman` | Mailman / postman | adult man | blue cap, light blue shirt, blue trousers | ball |
| 44 | `lawyer` | Lawyer / attorney | adult man | charcoal suit, purple tie, glasses | ball |
| 45 | `accountant` | Accountant / bookkeeper | adult woman | slate-grey dress, hair bun, glasses | round egg |
| 46 | `businessman` | Businessman / CEO | adult man | navy suit, gold tie, slick hair | ball |
| 47 | `mayor` | Mayor / politician | elderly man | black top hat, maroon suit, gold tie, mustache | wide |
| 48 | `miner` | Miner | adult man | yellow hard hat, grey overalls, big arms, mustache | wide |
| 49 | `fisherman` | Fisherman | elderly man | yellow bandana, yellow overalls, white hair, mustache | wide |
| 50 | `builder` | Construction worker | adult man | orange hard hat, blue overalls, big arms | wide |
| 51 | `artist` | Artist / painter | adult woman | red beret, wavy hair, cream shirt | round egg |
| 52 | `librarian` | Librarian | elderly woman | green dress with lace, grey bun, glasses | soft, a bit smaller |
| 53 | `guard` | Security guard | adult man | black cap, black uniform, mustache | wide |
| 54 | `bartender` | Bartender | adult man | maroon vest, bow tie, white shirt | ball |
| 55 | `taxi_driver` | Taxi / cab driver | adult man | yellow cap, yellow check shirt, mustache | ball |
| 56 | `farmer` | Farmer | adult man | straw hat, red shirt, blue overalls, big arms | wide |
| 57 | `ww2_soldier` | Soldier | adult man | grey helmet | ball |
| 58 | `ww2_soldier_green` | Soldier | adult man | green helmet | ball |
| 59 | `tank_crew` | Tank crew | adult man | padded helmet | ball |
| 60 | `officer` | Officer | adult man | peaked cap | ball |
| 61 | `soviet_soldier` | Soviet soldier | adult man | ushanka | ball |
| 62 | `finn_sniper` | Sniper | adult man | white fur hat | ball |
| 63 | `pilot` | Pilot | adult man | flying cap | ball |
| 64 | `train_driver` | Train driver | adult man | striped cap | ball |
| 65 | `conductor` | Conductor | adult man | peaked cap | ball |
| 66 | `pow` | Prisoner | adult man | blue jacket | ball, a bit smaller |
| 67 | `camp_guard` | Camp guard | adult man | side cap | wide |
| 68 | `astronaut` | Astronaut | adult man | bubble helmet | wide |
| 69 | `kid_beanie` | Kid (boy) | child | beanie | round, big head, small body |

## Hindi cast
| # | id | role | age | costume | shape |
|---|---|---|---|---|---|
| 1 | `hero_hustler` | Young hero | young man | mustard vest-kurta, blue jeans | ball |
| 2 | `hero_check` | Village / market hero | young man | blue check shirt, dark trousers | ball |
| 3 | `hero_girl` | Young heroine | young woman | pink kurta, yellow dupatta, bun | round egg |
| 4 | `chaiwala` | Tea seller | adult man | white Gandhi cap, green kurta, blue check lungi, mustache | ball |
| 5 | `thelewala` | Cart vendor | adult man | yellow shirt, green check lungi, mustache | ball |
| 6 | `dhaba_owner` | Roadside cafe owner | adult man | orange pagdi, white kurta, purple lungi, mustache, big | wide |
| 7 | `contractor` | Contractor / customer | adult man | yellow cap, white shirt with blue check, glasses, mustache | wide |
| 8 | `aadhati` | Wholesale buyer (mandi) | elderly man | white Gandhi cap, white kurta, glasses, mustache, big | wide |
| 9 | `aunty` | Aunty / customer | adult woman | green saree, bun | soft, wide |
| 10 | `village_women` | Village woman / worker | adult woman | red saree, bun | soft |
| 11 | `nursery_owner` | Plant nursery owner | adult man | green cap, green kurta, glasses | ball |
| 12 | `elder_farmer` | Old farmer | elderly man | white pagdi, white kurta-lungi, white mustache | ball, a bit smaller |
| 13 | `uncle_shirt` | Uncle / relative | adult man | light blue check shirt, mustache, big | wide |
| 14 | `kirana_owner` | Grocery shop owner | adult man | white Gandhi cap, cream kurta, glasses, mustache | wide |
| 15 | `auto_driver` | Auto-rickshaw driver | adult man | khaki shirt and trousers, mustache | ball |
| 16 | `indian_cop` | Police constable | adult man | khaki cap, khaki uniform, mustache | wide |
| 17 | `bank_babu` | Bank manager / clerk | adult man | grey suit, blue tie, glasses | ball |
| 18 | `dadi` | Grandmother | elderly woman | cream saree, white bun, glasses | soft, a bit smaller |
| 19 | `sabziwali` | Vegetable seller | adult woman | green saree with yellow border, bun | soft |
| 20 | `student` | College student | young man | white shirt with blue check, slick hair | ball, a bit smaller |
| 21 | `delivery_boy` | Delivery rider | young man | orange cap, orange T-shirt | ball |
| 22 | `bachcha` | Kid (boy) | child | white school shirt, navy shorts | round, big head, small body |
| 23 | `bachchi` | Kid (girl) | child | orange frock with yellow dots, hair bun | round, big head, small body |
| 24 | `pandit` | Priest (pandit) | adult man | saffron kurta, white dhoti | wide |
| 25 | `masterji` | Teacher (masterji) | elderly man | white shirt, brown trousers, grey hair, glasses, mustache | ball |
| 26 | `doctor_sahab` | Doctor | adult man | white coat, glasses | ball |
| 27 | `nurse_didi` | Nurse | adult woman | white nurse cap with blue band, white dress | round egg |
| 28 | `chowkidar` | Watchman / security guard | adult man | navy cap, navy uniform shirt, mustache | wide |
| 29 | `naai` | Barber | adult man | white shirt, blue trousers, mustache | ball |
| 30 | `darzi` | Tailor | elderly man | white Gandhi cap, light blue kurta, glasses | ball, a bit smaller |
| 31 | `doodhwala` | Milkman | adult man | white pagdi, white kurta and dhoti, mustache | wide |
| 32 | `sahukar` | Moneylender | elderly man | white Gandhi cap, yellow kurta, glasses, mustache, big | wide |
| 33 | `makaan_malik` | Landlord uncle | adult man | brown kurta, glasses, mustache, big | wide |
| 34 | `mummy` | Mother | adult woman | red saree with yellow border, bun | soft |
| 35 | `papa` | Father | adult man | white shirt, brown trousers, glasses, mustache | wide |
| 36 | `dadaji` | Grandfather | elderly man | white kurta-pyjama, white hair, glasses, mustache | ball, a bit smaller |
| 37 | `techie` | Software engineer | young man | dark shirt, jeans, glasses, white sneakers | ball |
| 38 | `office_boss` | Office boss / manager | adult man | charcoal suit, red tie, mustache, big | wide |

## Make your own
Copy any entry in LOOKS (`code/src/engine/chars/charparts.ts`) and change: hat (fedora/cloche/cap/boater/gandhi/pagdi/tophat/chef/tricorn/hardhat/bandana/beret, reel hats: helmet/padded/ushanka/furhat/peaked/pilot/engineer/beanie/astronaut), hairStyle (part/bob/bun/slick/kid/wave), outfit (suit/vest/overalls/dress/kid/kurta/saree/shirt/hustle), main/second/accent colours, glasses, mustache, mask (domino eye mask), apron, dots, check, lungi, dupatta, scale (kids ~0.65), wide (big men ~1.1–1.2). Add the new id to the `Who` type AND a row to its language table above.
A plan changes clothes per video without a new id: `costumes` (09_PLAN_FORMAT).

Expressions: 30 (`Expr3` in `code/src/engine/chars/face3d.ts`); actions: 52 (`Act3` in `rig3d.tsx`). The engine's full cast (107 ids) is `Who` in charparts.ts.
