# Hindi style — rules as packet blocks
Every `<!-- packet:NAME -->` block is copied verbatim into model prompts by `tools/packet.py`, so each block is a direct
instruction. Numbers and ids live in `profiles.json`; evidence in `../evidence/`.

<!-- packet:roman_lock -->
## Roman Hinglish lock (permanent channel rule — no exceptions, no options)
Everything the viewer READS is Roman Hinglish: captions/subtitles, every overlay and callout, the post caption,
the description, hashtags, title. Never Devanagari on screen or in post text. The ONLY Devanagari is the narration
`line` that goes to the voice engine (the viewer never sees it).
Channel spelling (match it exactly):
- lower-case sentences ("is ladke ne 40 din mein ₹1,60,000 kama liye!"); capitals only for names and the first letter
  of a title line.
- long vowels doubled where Indians type them: aa / ee / oo ("aadmi", "khaali", "ghumaane", "poora", "seedha").
- fixed spellings: mein, hai, hain, nahi, kya, kyun, aur, par, bhi, sirf, kuch, bahut, yeh/ye, woh/wo, unhe, usne,
  uska, uski, unka, apna, raha/rahi, gaya/gayi, diya/di, liya/liye, karo, karna, tha/thi/the, ji, bhai.
- English loan words keep normal English spelling on screen ("machine", "supply", "model", "profit", "packet").
- Money: ₹ + digits with Indian grouping (₹1,60,000; ₹46,000); "lakh" only as a word ("₹2 lakh"); no decimals.
- No diacritics, no symbols beyond ₹ , . ! ? ' " - : / × + = % @ & #.
<!-- /packet -->

<!-- packet:tts_line -->
## Narration line for the voice (`line`) — Devanagari only, so English words are SAID, never spelled
- Write the line in Devanagari ONLY. Not one Latin letter. English words Indians use are written the way they are
  pronounced in Hindi: मशीन, सप्लाई, मॉडल, प्रॉफिट, बिज़नेस, पैकेट, नर्सरी, ऑनलाइन, डिलीवरी, कस्टमर, ऑर्डर.
  (Latin words make Kokoro read English phonemes and capitals are read letter by letter: "CEO" → "si i o".)
- No abbreviations or ALL-CAPS. Say "सी ई ओ" only if spelling is meant; otherwise use the Hindi word ("मालिक").
- Money: "₹" + digits in Indian grouping is fine in the line (tools/tts_text.py turns "₹1,60,000" into
  "1,60,000 रुपये" because espeak drops the ₹ sign). No decimals ("2.46 लाख" → "2,46,000"). No "%" / "×" / "/" in the
  line — say "प्रतिशत", "गुणा", "प्रति".
- The `caption` is the SAME words in the SAME order in Roman Hinglish (roman_lock). Loan words: line "मशीन" ↔
  caption "machine". The checker aligns them word by word.
<!-- /packet -->

<!-- packet:language -->
## How the narration sounds
- An Indian storyteller talking to friends: simple everyday Hindi, short clauses joined by "और", "लेकिन", "तभी",
  "पर", "यानी". Story in past tense ("उसने … शुरू किया"), the moral in present tense.
- Every number exact and small-looking ("21 दिन", "₹500 जुर्माना", "1,500 ईंटें"); never "बहुत सारे".
- Quoted speech short and punchy in the speaker's own voice.
- The taunt is a real everyday idiom or rhetorical question. Write a NEW one every time.
- Dramatic set phrases are welcome but vary them: "पासा पलटा", "दिल बैठ गया", "खेल बदल गया", "किस्मत ने करवट ली".
- Banned: textbook words when a common word exists (पैसा not धनराशि; मुनाफा not लाभांश), "दोस्तों", "आज हम",
  subscribe/like requests, goodbyes.
<!-- /packet -->

<!-- packet:hi_card_story -->
## Story formula — hi_card (R1 Nariyal, R2 Rakh, R3 Shuttering)
One hero, one ignored thing, one place, 30–60 days. Slots in order (1–3 beats each):
1. hook (R1 7.5 s, R2 9.5 s, R3 8.7 s): RESULT first — "इस लड़के ने [ignored thing] से [time] में ₹[NET] कमा लिए!"
   (R1/R2) or a paradox (R3: "बिना एक भी ईंट जोड़े हर महीने ₹45,000"). The ₹ in the hook = the final net.
2. context: the everyday problem nobody fixes, with ONE exact number (a fine, kilos thrown away daily).
3. hero: "[age] साल के/की [Name] ने …" + the strange offer/purchase as a quoted line (speech bubble).
4. taunt: a named bystander mocks with an idiom question (bubble). R2 adds a humiliation beat ("लोग कबाड़ी समझते थे").
5. silence: one short beat — "[Name] सिर्फ मुस्कुराया" / "कुछ नहीं बोला" — calm pose, eyes closed.
6. struggle (R3 style, optional): first month tiny money, family worried.
7. turn: time marker + reversal ("तीसरे हफ़्ते पासा पलटा"), sticker + ding.
8. process (2–3 beats): physical steps you can SHOW, each a pill label.
9. market: who buys and why (one concrete reason).
10. scale → price → revenue: quantity × price = revenue, said AND shown (cards stack, formula in the card head).
11. cost → net: "[costs] का ₹X खर्च काटकर, जेब में बचे ₹NET!" — ledger board builds row by row.
12. callback: flip the taunt with its own words.
13. moral: name the model in 2–5 words (green banner). End 0.1–0.5 s after the last word, then the outro.
<!-- /packet -->

<!-- packet:hi_headline_story -->
## Story formula — hi_headline (R5 Gende)
1. hook (≤ 4.5 s): the stakes — "एक लड़के ने ₹[loan] का कर्ज लेकर …" — and the paradox right after.
2. stakes: what he expected (quantity × dream price = dream total) and what the market really pays.
3. taunt + silence ("वो चुप रहा").
4. mistake: "गलती नंबर एक: …", "गलती नंबर दो: …" — each the exact wrong decision (dusk/night light).
5. crisis: the low point with the bad number.
6. insight: "तभी उसने देखा …" — a buyer who needs something slightly different (value addition, timing, storage).
7. action + revenue: what he did, quantity × HIS price, minus labour/cost.
8. net: "जेब में बचे ₹X" — only HIS money. If a middleman later resells, that profit is the middleman's, never the hero's.
9. karma: the mockers now come to him for advice. 10. moral: one line naming the lesson (sunset).
<!-- /packet -->

<!-- packet:ledger -->
## Money must add up (machine-checked)
Fill `ledger` with every rupee the story says:
- `items`: each sale (kind revenue: qty, unit, unit_price, amount = qty × unit_price, seller "hero", buyer),
  each cost (kind cost: amount), each loan repayment (kind loan_repayment: amount).
- `net` = Σ revenue − Σ cost − Σ loan_repayment. The hook (hi_card) and the net beat say exactly this number.
- `context`: rupee numbers that are NOT the hero's cash flow (a fine, a dream price, what all of it WOULD have
  fetched, a competitor's price). Each with a short `why`.
- `stock` (when goods are produced/harvested): total quantity = Σ revenue qty of that unit + `lost`.
- Every ₹ amount spoken in any line must be an item amount, a unit price, the net, or a context number.
<!-- /packet -->

<!-- packet:cast -->
## Cast (original archetypes, Indian, flat 2D; costume = identity; never a reference character's name)
All people: thick dark outline (5 px at 1080 w), big round head ≈ ⅓ of body height, warm brown skin (#C97B3D,
#B86A33, #D69458, #9A5A2C), black hair cap with one white highlight swoosh, dot eyes (closed arcs when calm/proud),
small mouth that opens to a dark oval while talking, egg-shaped torso, thin tube arms, two thin straight legs, tiny
shoes. Drawn by `tools/cast.py` from profiles.json ids.
| role id | look | use for |
|---|---|---|
| `hero_hustler` | mustard-yellow vest-kurta, blue jeans, optional earphones round the neck | the young hero (19–26) |
| `hero_check` | blue gingham shirt, dark trousers | village/market hero |
| `hero_girl` | teal salwar-kurta, dupatta, braid | female hero |
| `chaiwala` | white cap, magenta kurta, green checked gamchha | taunt-giver, bazaar |
| `thelewala` | Gandhi cap, green kurta, checked lungi | vendor, supplier, old adviser |
| `dhaba_owner` | saffron pagdi, white kurta, blue checked lungi, moustache | supplier |
| `contractor` | white kurta, red checked gamchha, moustache, round glasses | taunt-giver, customer |
| `aadhati` | Gandhi cap, white kurta-dhoti, red cash box | mandi buyer |
| `aunty` | green saree with yellow border, bindi, bun | mocker / customer |
| `village_women` | sarees in orange, purple or pink with contrasting borders | workers, crowd |
| `nursery_owner` | green cap, glasses, green kurta | customer |
| `elder_farmer` | white dhoti-kurta, orange pagdi, white moustache | adviser, mocker |
| `uncle_shirt` | blue checked shirt, moustache, glasses | customer, relative |
Acting = pose + expression swaps (profiles.json library.poses / expressions) with a gentle idle bob. Both arms up only on
revenue/net beats. One costume per character for the whole video.
<!-- /packet -->
More cast (2026-12-03; ids are in the packet's role list, so this line stays out of the token-capped packet), use each one exactly when the story names that person (looks drawn by `tools/cast.py`): `kirana_owner` shopkeeper; `auto_driver` auto/taxi driver; `indian_cop` police, havaldar; `bank_babu` bank clerk, manager; `dadi` grandmother; `sabziwali` vegetable seller; `student` student, young man; `delivery_boy` delivery rider; `bachcha` boy, child; `bachchi` girl, child; `pandit` priest, astrologer; `masterji` teacher, principal; `doctor_sahab` doctor; `nurse_didi` nurse; `chowkidar` watchman, guard; `naai` barber; `darzi` tailor; `doodhwala` milkman; `sahukar` moneylender, seth; `makaan_malik` landlord; `mummy` mother; `papa` father; `dadaji` grandfather; `techie` software engineer; `office_boss` boss, owner, seth of a company.

<!-- packet:world -->
## World (Indian sets; painted-look 3D toon, warm light)
| set id | contents |
|---|---|
| `bazaar_street` | kirana shops with shelves of coloured boxes, striped awnings, Devanagari shop signs, bunting, thela carts with fruit pyramids, umbrellas |
| `dhaba_row` | dhabas with glowing tandoor, charpai, string lights, "चाय ₹10" board, steel utensils |
| `workshop_yard` | brick wall, tin shed, pole, tree, blocky machines with labels, tarps, sacks, crates |
| `nursery` | shade-net wall, rows of terracotta pots, potting table |
| `colony_street` | pink/green/cream 2-storey houses, gate, scooter |
| `construction_site` | scaffold pipes, red jacks, shuttering plates, brick walls (camera stays IN FRONT of walls) |
| `village_house` | brick house, tiled roof, wooden door, courtyard, charpai, sign board |
| `field` | crop rows, trees, path |
| `mandi_shed` | big shed, produce mountains, taraazu scale, red banner |
| `temple_stall` | small temple, marigold garlands, flower stall |
| `cold_storage` | grey shutter building, crates on a truck |
| `desk_insert` | wooden desk with bahi-khata ledger book, calculator, glass of chai |
The hero object (pile, stack, machine) is the biggest, most detailed thing in frame. In-world signs are set dressing and
may stay Devanagari; invent shop names, never real brands.
<!-- /packet -->

<!-- packet:camera -->
## Camera (2.5D: 3D set, flat people) — follow the chosen reference's numbers
- Shot length = the reference's median (R1 3.8 s, R2 3.0 s, R3 3.3 s, R5 3.1 s); never shorter than its min or longer
  than its max. Hindi references cut (no dissolves); R5 allows 1–2 whips into a time jump.
- Camera mix = the reference's (R1 mostly static with slow drifts; R2 half static half drift; R5 mostly drifting with
  aerials). Drift = 2–4 % push or slide across the whole shot; travel = a clear move (crane over a field, truck past carts).
- hook: open WS/FS, hero small in front of the odd thing → push to MS landing on the ₹ word.
- dialogue/offer: two-shot MS, angle ±15°, eye height. taunt: MS on the mocker. silence: MCU hero, slow push.
- turn: hard cut + sticker, MS. process: FS/MS on the object with the hero beside it. numbers: MS, hero lower-middle,
  top 8–35 % calm for cards. net: MS, both arms up. callback: back to the hook place or the mocker, MCU push.
  moral: FS/WS, banner on top.
- Faces between 35 % and 68 % of frame height; hero ≥ 25 % of frame height except establishing shots ≤ 2 s.
- NEVER: camera behind a wall/column, blank or texture-only frames, overlapping cards, empty cards.
<!-- /packet -->

<!-- packet:hi_card_overlays -->
## Overlays — hi_card (all text Roman Hinglish; text limits in profiles.json)
- card: cream (#FFF6E3) rounded card, 3 px dark outline: small grey `head` + big green (money in) or red (money out)
  `value`. Pops in ON its spoken word: 4 frames, scale 0.75→0.90→1.06→1.00. A second card stacks under the first
  (max 2). Revenue card head shows the formula ("1,500 × ₹140").
- pill: small cream label naming a step ("dhoop mein sukhaaya"). One per beat max.
- bubble: white speech bubble, top third, tail toward the speaker, the same words as spoken.
- calendar: red-top calendar under the handle (top-right) with the day number when time is said.
- ledger: paper board "[Name] ka hisaab": rows write in one by one on their words (bikri / kharcha / shuddh bachat).
- sticker: yellow starburst, red text, for the turn word and the punchline noun.
- banner: green banner for the moral ("ise kehte hain" + model name), stays to the end.
Overlays leave with the shot cut. Never cover a face. At least one new overlay every ~7 s.
<!-- /packet -->

<!-- packet:hi_headline_overlays -->
## Overlays — hi_headline
- headline: 1–3 heavy words centred in the top third (yellow/white/red/green fill, thick dark outline, drop shadow)
  + optional `sub` in a small dark/red/green pill. Numbers COUNT UP from `count_from` over 0.8 s. One at a time,
  changes ON the spoken word. Loss numbers red, profit green/yellow. Chapters: "Galti #1" + "pehli galti".
- bubble for quotes, ledger as an insert of the open bahi-khata, sticker for the turn, banner for the moral.
<!-- /packet -->

<!-- packet:captions -->
## Captions (Roman Hinglish, word-synced from the voice timings)
- hi_card (R1–R3): 3–5 words per chunk, one line, heavy rounded font (Baloo 2 ExtraBold), white fill + dark outline +
  soft shadow, centred at 77.5 % of height; the word being spoken turns yellow (#FFD23F); chunks cross-fade in 2 frames.
- hi_headline (R5): 3–5 words, white Baloo 2 Bold in a dark translucent rounded pill at 74.5 %, no highlight, hard switch.
- Never split a number, a ₹ amount or a quoted phrase across chunks; break at punctuation first.
<!-- /packet -->

<!-- packet:audio -->
## Audio
- One male narrator (edge-tts hi-IN-MadhurNeural; Kokoro hm_omega fallback) at 2.6–3.1 words/s, lively, smiling on
  the hook and net, softer on the silence beat. Gaps between lines ≤ 0.3 s.
- Bed under everything, never stops: light Indian groove (dholak/tabla shuffle, plucked strings) 100–120 BPM at the
  reference's level under the voice (R1 20 dB, R2 13 dB, R3 25 dB, R5 16 dB). R5's bed drops on mistakes, lifts on the fix.
- SFX on the word: pop (card/pill/bubble), whoosh (cut to a new place), ding (turn, revenue), tick (calendar),
  scribble (ledger row), boom (crisis), sting (punchline), cash (net), crowd_laugh (taunt).
- Master −14 LUFS, −1 dBTP.
<!-- /packet -->

<!-- packet:publish -->
## Post text (Roman Hinglish only)
- title_line: "[Thing] Wala/Wali + one emoji" ("Agarbatti Wali 🌸"). youtube_title may add " | " + the hook number.
- caption_primary: title line, then ONE paragraph of 60–170 words retelling the story in order (em-dash opener,
  the problem number, the odd move, the quoted taunt, 2–3 process verbs, quantity/price/revenue/cost/net, the callback)
  ending "Dekho poori kahani.", then "Ye ek kalpanik business kahani hai; numbers udaharan ke liye hain.", then
  "Follow karo Cons & Coins aur @outrichguy", then hashtags.
- hashtags: #animation #business #kahani #hindishorts + 1–2 topic tags, lower-case.
- pinned_comment: a question inviting the next topic. Never copy a reference caption.
<!-- /packet -->

<!-- packet:pitch -->
## Pitch rules
- An everyday Indian thing people ignore, throw away, rent out, store, or sell at the wrong time, and a small believable
  business a 19–26-year-old runs in 30–60 days. Concrete product, buyer, realistic price in India today.
- Title names the THING: "[Thing] Wala/Wali + emoji" in Roman.
- numbers_sketch: "1,200 packet × ₹40 = ₹48,000 − ₹18,000 = ₹30,000". Net ≤ ~2× a city monthly salary.
- Already made by the reference creator — never use: Nariyal Wala, Rakh Wala, Shuttering Wala, Gende Wala, the hero
  name "Vikas".
- Say which reference fits (R1 waste→product, R2 evening/monthly, R3 rental/asset, R5 loan/season/mistakes).
<!-- /packet -->
