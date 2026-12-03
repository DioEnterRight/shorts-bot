# 13 — Reference blueprint: the four Ricks Clips Shorts (how they are built)

Study only. Do not copy their stories, lines or titles (00_MASTER_SKILL §3). This file says how the reference pictures are
made, so a director model and the engine can match them. Precedence: `11_MISTAKES.md` comes first, then the channel
packs and `00_MASTER_SKILL.md`, then this file. Where the references differ from a channel rule (bubbles, outro), this
file reports the observation and the channel rule still applies.

Labels: `[M]` measured with code here; `[K]` measured earlier by the kit (03_CAMERA_GRAMMAR, channels/english/evidence);
`[O]` observed by eye on 2 fps contact sheets, 10 fps strips and full-res stills; `[E]` estimate.
Method: ffmpeg 9 (imageio binary). Scene-score `select` finds no edits at all (every score is under 0.25), because the
edits are dissolves and the camera never stops. So: (1) 2 fps contact sheets for every video;
(2) a colour-histogram jump detector (64-bin RGB at 10 fps, frame t vs t−0.4 s, caption band masked, L1 peak
threshold 0.7; 0.5 for Window, which 0.7 under-splits) = "subject-change beats", meaning edits plus fast moves; (3) 10 fps strips of ±0.4 s around each candidate, read by eye, to sort them into dissolve, hard cut or camera
move; (4) caption-band white-pixel tracking at 15 fps; (5) ebur128 and silencedetect; (6) palette bins per scene type with
the caption band masked. Frames are in `%TEMP%/claude/refs/<job|oil|window|bell>/`.

---

## 1. Per-video table

| | The Job Nobody Wants in Japan | Why Sailors Carried Storm Oil | The Window That Breaks Japan's Gambling Law | What the Grave Bell Really Meant |
|---|---|---|---|---|
| duration | 60.50 s [M] | 64.62 s [M] | 45.09 s [M] | 59.56 s [M] |
| hard cuts (00 §5.2 counts win) | 1 [K] (the hammer smash at 1.0–1.3 s looks like one [O]) | 1 (26.67 s, mood switch to the storm) [K] | 2 [K] | 1 (12.3 s) [K] |
| dissolves | about 18 [K auto] | 11 [K eye] | about 11 [K auto] | 13 [M eye: 10.1, 13.4, 17.4, 18.9, 22.1, 23.8, 27.3, 29.1, 37.3, 40.1, 41.2, 46.3, about 52.8] |
| shots (between edits) | about 19 | 13 | about 12 | about 15 |
| average shot | about 3.2 s [K] | 5.0 s [K] | about 3.8 s [K] | about 4.0 s [M] |
| subject-change beats (edits + fast moves) | 26, one per 2.3 s [M] | 20, one per 3.2 s [M] | 13, one per 3.5 s [M] | 19, one per 3.1 s [M] |
| beat min / median / max | 0.9 / 2.1 / 5.1 s [M] | 1.0 / 2.5 / 7.0 s [M] | 1.2 / 2.6 / 10.4 s [M] | 0.5 / 1.8 / 8.2 s [M] |
| caption changes per second | 2.89 [M] | 2.93 [M] | 2.49 [M] | 2.59 [M] |
| loudness / LRA | −14.2 LUFS / 1.8 LU [M] | −14.0 / 2.4 [M] | −14.1 / 2.4 [M] | −14.0 / 2.2 [M] |
| mean luma / mean saturation (HSV) | 0.51 / 0.44 [M] | 0.40 / 0.64 [M] | 0.33 / 0.51 [M] | 0.41 / 0.51 [M] |
| corner ÷ centre luma (vignette) | 0.81 [M] | 0.64 [M] | 0.47 [M] | 0.66 [M] |
| dominant palette | office white #eeeeef, royal-blue carpet #0d48d6, mint brick #70a97a, sunbeam yellow #d8c539, night navy #0e2b8f | sky-white sea #d0f4fe, hull red-brown #30140f, copper #ce8c36, storm royal blue #2e4cd4 / #162cad, galley amber #6e2d11 | night navy #0b1531 / #282f54, neon magenta and cyan, carpet maroon #4d120d, warm counter #ebd0ae | golden earth #ac4917, snow-night blue #365beb / #08165c, violet interior #171032 / #302d92, sunrise pink #f5b2af / #f7d0af |
| notable techniques | "FIRE EMPLOYEE" button plus hammer smash as the hook; signs carry the story (CAREER DEVELOPMENT ROOM, a LABOR LAW padlock on the fire alarm, NOV FRI 18 calendar, Inbox (0) phone insert); a wall clock as a timer; a sunbeam band across the wall; an aerial pull-out to a building facade with one lit window; the ending pushes into the door's window | the camera tilts down following the poured oil to the splash; 3D toon ocean with displaced waves, foam lines and rain streaks; Dutch tilts on deck; god rays through storm clouds; a top-down ECU of the soup bowl as the everyday analogy; cartoon explosion with ink-outlined smoke puffs | aerial crane over a neon city; one-point symmetric dolly down the pachinko aisle; wet-street neon reflections; heavy foreground blur (cat, bicycle); a backlit lone figure at the window; the punchline prop is a "PATROL LOG — GAMBLING: NONE ✓" board | crane along the rope from coffin to bell; a cut-away cross-section of the ground (soil layers, coffins, bell posts); the camera pushes through windows into the next scene; an in-shot relight from night to sunrise (about 50–53 s); breath and steam puffs, snow; death-certificate insert |

Overall: an edit every 3.2–5.0 s (mean about 4.0 s); a new subject every 2.3–3.5 s; the camera is moving about 77 % of
the time [K].

---

## 2. Character design [O unless marked]
- **Shape language:** circles plus capsules plus lines. The head is a near-perfect circle. The body is a vertical
  bean or capsule as wide as the head (0.9–1.15 × head diameter). Limbs are single thick dark strokes. Hands are filled
  dots about 1.6 × the stroke width. Feet are small ovals or boots. No neck, no nose, no fingers.
- **Proportions:** head about 23 % of total height [K, Grave Bell]; body about 2 head diameters tall; legs about 1.45
  head diameters. Children and short roles keep the same head and shorten the legs.
- **Head fill:** white or a peach skin tone. Sampled lit side / shadow side [M, full-res stills]: day white
  `#f8f5fe` lit (Oil deck; the shadow side is only slightly darker [O]); night porch, lantern-lit `#ecc4be` / `#c3aad1` (warm lit
  side, lilac shadow); sunbeam peach `#ffd485` / `#a77c4d`. The kit's base `#f6dcbc` sits inside this family. Hair is a cap-shaped mass with stripe texture
  (black, brown, orange, grey). Hats are big readable silhouettes (chef toque, bicorne, police cap, striped nightcap)
  and sit above the brows.
- **Face:** small black dot or oval eyes. Half-lid bars are the signature smug look and are used in about 40 % of
  close-ups [E]. Wide white-ring eyes appear only for shock. Brows are short, thick wedges. The mouth is small: a line, a
  smirk, a grid of teeth in a grin, or an open D with a tongue. Extras: a blue sweat drop, pink blush ovals, a moustache
  about ⅓ of the face width.
- **Outline:** dark plum to near-black (`#24152a` [K]), about 4–6 px at 1080 width for full figures and 8–10 px in
  close-ups. The stroke width varies (brush feel).
- **Fill:** flat costume colours, but **lit**. In day shots the core shadow is subtle (under about 10 %). In warm-practical
  or night shots the side away from the key is 25–40 % darker [M, the samples above] and takes the scene's colours
  (warm lit side, lilac or blue shadow), with a thin bright rim on dark backgrounds [O]. Some scenes lay a light stripe across a face (Grave Bell, about 26 s). Cloth details
  (stripes, buttons, ties, ID lanyards, aprons) are painted on the body.
- **Cards, not volumes:** the characters are camera-facing drawings even at steep angles. A low-angle boss is not
  foreshortened, and an overhead shot of people lying on the floor uses a dedicated "lying" drawing (Job, about 20 s).
  3D props such as the pot, box and phone are held in the 2D hands.
- **Count and scale:** 1–3 characters per shot in about 85 % of shots [E]. Crowds of 10–40 appear only for scale (the town
  queue, the pachinko rows). Head width as a share of frame width: medium shot 18–25 %, close-up 35–50 %, wide shot
  3–8 % [E].

## 3. Environment [O]
- **Fully 3D world, stylised low-to-mid poly**, with chunky, slightly irregular hand-made silhouettes (leaning bell
  posts, bowed planks). Ink outlines sit on silhouettes and creases, about 2–4 px. Flat floors have no ink.
- **Materials are painted, not flat:** wood grain and planks, shingles, brick and block walls, floral wallpaper with a
  wainscot, carpet patterns (pachinko diamonds), snow with sparkle and footprints, grass with brush strokes, rough soil
  with pebbles. Shading on large surfaces is a **smooth gradient**, with no visible toon bands.
- **Depth:** three layers in about 90 % of shots. A foreground object (often blurred: a chair, a cat, a rail, a desk
  corner), the subject, and a background that always opens up (a window onto snow or city, an open door, a street
  vanishing point, the sea horizon).
- **Density:** interiors show 15–30 readable objects (clocks, calendars, notice boards, bookshelves, lamps, cactus,
  maneki-neko, boxes). Exteriors repeat objects to sell scale (rows of bell posts, rows of houses, 40 pachinko
  machines).
- **Signs:** one or more in-world English signs or labels in about half of all shots, and these signs carry the plot.
- **Skies:** painted gradient domes. Dusk runs pink to violet to blue; day is saturated blue with toon cumulus; night is
  deep royal blue with stars or snow; storms are near-black navy with ray gaps. Distant hills and city silhouettes are
  hazed.
- **Interiors are closed:** visible ceiling tiles and fluorescent panels, or slanted attic roof beams. Windows are
  always portals to a lit exterior, and the camera uses them for transitions.
- **Special set types:** a cut-away ground cross-section (soil strata in orange and brown, a worm, pebbles, coffins in
  boxes); a top-down desk or floor; a building facade grid seen from outside at night with one warm window.

## 4. Lighting rig and grade

| scene type (video) | luma | saturation | top colour bins (share) [M] |
|---|---|---|---|
| golden graveyard (Bell) | 0.41 | 0.62 | #ac4917 12 %, #893b16 11 %, #723213 9 % |
| snow night exterior (Bell) | 0.33 | 0.67 | #08165c 9 %, #071a69 9 %, #365beb 9 %, #496df7 7 % |
| candle attic (Bell) | 0.32 | 0.49 | #2b1929 12 %, #17112a 8 %, #4d2b2f 7 % |
| violet night interior (Bell) | 0.24 | 0.59 | #171032 18 %, #261533 10 %, #302d92 9 % |
| sunrise snow (Bell) | 0.67 | 0.32 | #d5aeb2 16 %, #f5b2af 13 %, #f7d0af 11 % |
| day open office (Job) | 0.68 | 0.29 | #eeeeef 39 %, #d3d3d8 10 %, #0d48d6 9 % |
| green room with sunbeam (Job) | 0.59 | 0.38 | #70a97a 20 %, #77b285 13 %, #d8c539 6 % |
| night facade (Job) | 0.27 | 0.80 | #0e2b8f 14 %, #08196c 10 %, #0c32aa 8 % |
| storm sea (Oil) | 0.29 | 0.77 | #2e4cd4 13 %, #162cad 12 %, #184bd4 8 % |
| warm galley (Oil) | 0.44 | 0.60 | #6e2d11 15 %, #300f0c 7 %, #fbf9fb 5 % |
| neon street / night alley (Window) | 0.23–0.24 | 0.52–0.64 | #0b1531 27 %, #282f54 20 %, #1a264e 14 % |
| pachinko hall (Window) | 0.39 | 0.47 | #8d6d4b 13 %, #4d120d 11 % |

- **Key light:** one motivated source per place: sun, moon, a lantern, a window, neon or a fluorescent strip. Its
  direction stays the same within a place. Practicals are always visible in frame.
- **Key direction [O]:** high three-quarter side (about 30–60° off the camera axis, 30–60° above) or a back-light
  through a window or door behind the subject (the Bell interior, the Window figure, the Job doorway). Never flat
  frontal. A sunbeam or lamp throws a hard-edged warm patch on the wall or floor (`#cac54f` / `#d8c539` [M]).
- **Night = saturated blue, not grey.** Exterior night and storm wides reach saturation 0.67–0.80 with blue far above
  red (snow night, night facade, storm sea [M]). Night shots dominated by warm practicals sit at 0.49–0.60 (porch,
  alley, corridor, storm deck [M]). Every night scene has 1–3 **warm practical pools** (lanterns, lit windows, a desk
  lamp; lantern glass `#f9bf6f` [M], the kit's `#ffb366` is close) that light faces and the ground in soft radial pools.
  This warm/cool split is the single strongest look trait.
- **Shadows:** soft, with blurry contact blobs under feet and props. No hard black shadows.
- **Rim light:** a cool rim on characters against dark backgrounds, and a warm rim beside lanterns [E].
- **Bloom and glow:** on lantern glass, neon tubes, sun rays, fluorescent panels, snow sparkle and the bell's
  highlight. Pixels above luma 235 are 0.4–5.2 % of the frame [M].
- **Volumetric shafts:** big, readable rays (storm-cloud rays, a sunbeam band across a wall, window rays across a face).
  They appear in at least 1 shot per place that has a window or a sky.
- **Haze and fog:** distance haze in long interiors (the pachinko aisle) and over the sea horizon. Snow, rain streaks,
  steam and breath puffs and dust glints add atmosphere.
- **Vignette:** strong. Corner luma is 0.47–0.81 of centre luma [M].
- **Time of day changes inside one shot:** a 1–3 s relight from night blue to sunrise pink and orange (Bell). Time
  passes by relighting the scene, never by a text card.

## 5. Camera [K numbers, O descriptions]
- **Lens feel:** normal to wide (about 28–35 mm equivalent [E]). Interiors show strong perspective and converging
  verticals on high and low angles. One-point symmetric compositions are used for corridors and aisles.
- **Heights and angles:** chest height for dialogue; low angle (15–30° up) for authority and menace (the boss, the
  pirate captain); top-down for inserts (desk, phone, grave, soup bowl, people lying down); aerial or crane (≥ 45° down)
  for scale and place (the city, the building facade, the ocean). Dutch tilt of 10–25° only in danger or storm beats
  (Oil deck).
- **Moves (kit-measured):** push-in 53 %, pull-back 22 %, tilt or crane 13 %, pan, truck or arc 12 %. Median move
  1.3 s; speed peaks at about 40 % of the move; between moves the camera holds for about 0.4 s and keeps creeping. It
  is moving more than 10 % of the frame per second for 77 % of the time.
- **Signature moves:** following the action (tilt down with the poured oil, crane up the bell rope); a fast push onto
  the noun on its word; a pull-back reveal of the consequence; **pushing through a window or door plane into the next
  place** (Bell three times, Job once); an aerial rise from street to rooftops.
- **Focus:** shallow depth of field on medium close-ups, close-ups and inserts (background soft, about 1–2 % of frame
  width blur [E]). About 20–25 % of shots carry a strongly blurred foreground element [E]. Wides are sharp.

## 6. Framing and captions
- **Subject position:** centred horizontally (x 35–65 %) in about 80 % of shots. Eyes sit between y 20 % and 55 %;
  headroom is 5–15 % [E]. The caption therefore falls on the chest, legs or floor, never on a face.
- **Caption box:** centre y = 70.3 % (glyph rows 68.9–71.7 %, 1323–1376 px) in all four [M]. Glyph height about 53 px
  (2.8 % of frame height) [M]. Median width 256–286 px (24–26 % of frame width) [M]. The widest caption is 0.62 of the
  frame width [K, 00 §1]. My 0.79 figure counted any white pixel in the band, so it is not used.
- **Caption look:** pure white fill, a dark outline about 4–6 px, a soft drop shadow, a heavy geometric sans at about
  800 weight (like Poppins or Montserrat ExtraBold [E]), sentence case with the script's punctuation ("Japan.",
  "inside,"). No box, no highlight colour, no emoji.
- **Words and timing:** 1 word, or 2 short ones ("a bell", "the storm."). The caption changes 2.5–2.9 times per second
  with a median hold of 0.27–0.40 s [M].
- **Animation:** none. The swap is instant; across about 40 changes per video, the first frames show no scale-in
  [M, 15 fps]. The caption never moves and is never hidden.
- **Other screen graphics:** none. No speech bubbles (dialogue such as "No, you" is captions only), no pop-ups, no
  stickers, no corner tag, no progress bar. All text other than captions lives inside the world.

## 7. Pacing and transitions
- **Hook:** frame 0 already shows a mid-action story image with its caption. The first move or edit comes within
  0.5–1.3 s [M/O]. The first sentence ends by 3–5 s [K].
- **Speech:** 3.3–3.8 words per second [K]. A continuous bed means no gap quieter than −35 dBFS lasts as long as
  0.25 s in any video [M].
- **Transitions:** cross-dissolves of about 5–9 frames on every place or time change (the kit measured 3–6 frames; use
  4–6) [O/K]; hard cuts only for a hook smash or a mood switch (1–2 per video); window or door pass-throughs; fast
  whip-like moves between subjects in one place; in-shot relights. **Never** white flashes, zoom-blur stingers,
  slide or wipe graphics, or a cut inside a continuous action.
- **Beat rhythm:** a new subject every 2.3–3.5 s; a new place every 4–8 s; about 6–9 places per 60 s.
- **Ending:** no end card in any of the four. The video ends less than 0.5 s after the last word, on the punchline
  image (the smug face, the sealed door, the explosion, the patrol log) with a slow push-in.

## 8. Motion polish [O]
- **Faces:** expression swaps land on the word; blinks; half-lid smugness; brows carry emotion.
- **Body:** minimal gestures (point, hold up, sip, shrug); stick-leg walk cycles; sitting with feet on the desk.
  Squash on impacts (the hammer on the button).
- **Secondary motion:** rope sway, papers fluttering out of a coffin, steam rising from soup, a bell swinging,
  pendulum-like waves, flags.
- **Particles and FX:** water splash crowns, foam, rain streaks, snow, breath and steam puffs, metal glints (✦ on a
  key, a hook), 2D impact lines, cartoon explosions with ink-outlined smoke puffs, floating "z"s.
- **Camera FX:** a camera kick on impacts; motion blur on fast moves; speed ramps (a fast push, then a slow creep on
  the noun).

---

## 9. RULES (testable; the tag says how hard the number is)
`[M]`/`[K]` = measured, so these can become code gates. `[E]` = eyeballed, so they are judge guidance, never a hard gate.
R1 Output is 1080×1920 at 30 fps, 45–65 s, −14.0 ±0.5 LUFS, LRA ≤ 2.5 LU. [M]
R2 Frame 0 is a mid-action story image with a caption already on screen. No title card, logo, black frame or fade-in.
   [O]
R3 The first camera move or edit lands within 1.3 s. The first sentence ends by 5.0 s. [M/K]
R4 The average shot between edits (dissolves plus hard cuts) stays inside 00's 2.9–7.2 s; aim for 3.5–4.5 s (these
   four: 3.2–5.0 s). [K]
R5 Subject-change beats (an edit or a move that lands on a new subject) come every 2.2–3.5 s on average, with a
   median of 1.8–2.6 s. No single beat lasts longer than 10.5 s. [M]
R6 Hard cuts follow 00 §5.2 (1–2 here), used only for the hook smash or a mood switch. [K]
R7 Each place or time change is a 4–6 frame dissolve; 8–18 dissolves per 60 s. No flash, wipe or zoom transitions.
   [K/O]
R8 A video set around a building uses at least 1 camera pass-through of a window or door into the next place. [O]
R9 The camera moves more than 10 % of frame width per second in at least 75 % of frames. No fully static stretch
   longer than 0.5 s. [K]
R10 Move mix: push 45–60 %, pull 15–30 %, tilt or crane 8–20 %, lateral 6–18 %. Moves last 0.6–1.5 s, with the speed
    peak at 35–45 % of the move. [K]
R11 Each place gets at least 1 establishing shot (WS, EWS or aerial). Each video has at least 1 insert or ECU of the
    story object with a readable label, and the object fills at least 40 % of the frame. [O]
R12 Each video has at least 1 shot looking down 60–90° (desk, grave, bowl, people lying down) or an aerial, and at
    least 1 low angle (≥ 15° up) on a person of power. Dutch roll (10–25°) appears only in danger or storm beats. [O]
R13 MCU, CU and insert shots blur the background while the subject stays sharp. About 20 % of shots have a blurred
    foreground element. [E]
R14 Caption centre y = 70.3 % ±1 %; glyph height 2.8–3.2 % of frame height; centred in x; white fill, 4–6 px dark
    stroke and a soft shadow; about 800-weight geometric sans; sentence case with punctuation. [M]
R15 Words per caption average ≤ 1.25 (maximum 2); the caption changes on word timings with a 0.2–0.6 s hold, as an
    instant swap with no scale or colour animation. [M/K]
R16 Reference observation: the only overlay text is the caption, with no bubbles, pop-ups or tags. The channel rules
    (M25 bubbles on quoted lines, M28 outro) still apply. Keep other overlays out. [O]
R17 In shots with a person, the eyes sit between y 15 % and 60 %; a caption never covers an eye or mouth. [E] (M23
    is the hard rule.)
R18 Characters use the one design: circle head about 23 % of height; bean body 0.9–1.15 head diameters wide; stick
    limbs; dot hands about 1.6 × the limb width; plum-black ink at 4–6 px (full figure) at 1080 width. [K]
R19 Characters are camera-facing cards and are never foreshortened. Lying, top-down and seated-from-above views use
    dedicated drawings. [O]
R20 1–3 characters in most shots. Crowds of 10 or more only on scale beats. Head width is about 18–25 % of frame width
    in MS and about 35–50 % in CU. [E]
R21 Characters take scene light. In day shots the shadow side is barely darker. In night or warm-practical shots the
    shadow side is 25–40 % darker and carries the scene's colours (warm lit side, lilac or blue shadow). A night
    character is never a pure flat white. [M samples]
R22 The world is fully 3D with 3 depth layers (foreground, subject, an opening to a background) in nearly every shot.
    [E]
R23 Interiors are dense (about 15–30 objects). A legible in-world sign or label appears in about half of the shots,
    and the signs carry story words. [E]
R24 Every interior shows a ceiling or roof beams. Every window shows a lit exterior. The sky band is ≤ 20 % of the
    frame except in aerial shots. [O]
R25 Every shot has a visible light source. Night or storm exterior wides: mean saturation ≥ 0.65, blue well above red.
    Night shots led by practicals: saturation 0.45–0.62. Every night scene has at least 1 warm practical pool (about
    #f9bf6f). [M]
R26 At least 1 shot per window or sky place shows readable volumetric light shafts. [O]
R27 Vignette: corner luma is 0.45–0.85 of centre luma (mean about 0.65). [M]
R28 Bloom only on lights, neon, sun and snow sparkle; 0.3–5.5 % of pixels are above luma 235. [M]
R29 Every night or weather exterior has a particle layer (snow, rain streaks, mist). Warm interiors have steam or dust
    where it is motivated. [O]
R30 Each scene has one dominant hue family plus one complementary accent. Hue shifts ≥ 40° at place changes. Each video
    has at least 4 distinct light looks. [M palette table / E]
R31 Time passes through an in-shot relight (1–3 s lerp) or a dissolve plus a light change, never through a text card.
    [O]
R32 Impacts get 2D impact lines or puffs, a squash, a camera kick and an SFX on the same frame (00 §6.2 timings). [O]
R33 The audio bed is continuous: no stretch quieter than −35 dBFS lasts as long as 0.25 s. [M]
R34 The story's last word lands on the punchline image (a smug face, a sealed door, the evidence prop) with a slow
    push-in. The reference ends within 0.5 s of that word; the channel outro (M28) follows after it. [M/O]
R35 Inside one place the camera travels between subjects; an edit never splits a continuous action. [K]
R36 Scene types use the light and palette in the §4 table: golden earth, snow-night blue, candle violet, day office
    white and blue, storm blue, warm galley amber, neon navy, sunrise pink. [M]

---

## 10. GAP vs our kit (ranked by impact on "looks like the reference")
The kit already matches a great deal: one drawn character design on cards, the 70.3 % caption with 1–2 words, push-led
camera grammar with a measured move mix, dissolves, `roll`, ink pass, depth of field, bloom, vignette, PCSS plus
contact shadows, painted canvas textures, window light shafts, 10 light rigs, and the sets `ship_deck`, `sea`, `galley`,
`graveyard`, `neon_street`, `prize_hall`, `alley`. The gaps are finish and specific systems, not missing places.
Each gap was checked against the kit text and code with grep. Gaps marked `[E]` are inferred from the docs; confirm
them on a kit still next to a reference still before building.

| # | gap | evidence in the kit | fix |
|---|---|---|---|
| G1 | **Ocean. DONE 2026-12-02** (`kits/places/ocean.tsx`): five frame-driven sharpened sine waves on a dense plane, analytic normals on the toon ramp, deep/mid/light bands, foam crest rows with an ink line under them, calm zone round hulls (`sea` el: `y`, `calm`, `amp`), bands-only far away. `ship_deck` now has a 32 x 30 m deck on a hull with rails, sea 1.8 m below. Still open: wake, splash crowns, rain over water (G3) | `places.tsx` `sea`, `ship`, `steps` | Done; splash and wake go with G3 |
| G2 | **Hero props. DONE 2026-12-03 (built, list item 8)**: procedural `pachinko` (+ stool), `cubicle`, `vending_machine` (lit), `maneki_neko` in `things_more.tsx` / things.json, placed in prize_hall, office and neon_street; the graveyard mixes slabs, crosses and obelisks. Gates pass on those places. Plus the real Kenney Graveyard Kit (CC0, 25 models from opengameart.org's official mirror) in `public/models/graveyard`, scattered by the new `models` / `model` place elements: the graveyard place now uses its gravestones, crosses, crypt, lantern, obelisk and crooked pine. And the Kenney Pirate Kit 2.1 (17 models, CC0) in `public/models/pirate`: a pirate ship on the sea and pier horizons, cannon and barrels on the ship deck. The `sea` boat is now a `ride` thing (people stand in it; the gates had flagged every sea plan) | `things_more.tsx`, `places.tsx`, `Model.tsx` | Done |
| G3 | **Weather and FX particles. DONE 2026-12-02** (`kits/places/fx.tsx`): GPU points, position = f(seed, frame) so chunks join; rain streaks wrap round the camera (auto: `storm` light at an outdoor place), snow / rain on request (plan beat `weather`, outdoor beats only, downtown spots too; or a place `fx` el), warm dust glints (auto: indoor place under interior / workshop / candle / indoor / golden light), steam puffs with a grey rim (`fx` steam el: home_kitchen, dhaba_row, chai_tapri). Kept out of the ink pass like the cards. Still open: papers, splash crowns, metal glints, breath, snow lying on the ground | `places.tsx` `Weather`, `fx` el | Done; extend presets |
| G4 | **Light shafts. PARTLY DONE 2026-12-02**: window shafts are two crossed banded-ray planes (`paint.ts` `rays`, opacity 0.4 day / 0.26 night) kept out of the ink pass; the sky paints crepuscular rays (a fan from the low sun for golden / sunset, shafts through a cloud gap for storm). Also done: a slowly turning ray fan over the painted low sun (golden / sunset) and a sunbeam band across the side wall of a windowed room by day | `places.tsx` room + sky_far, `paint.ts` | Done |
| G5 | **Top-down inserts. DONE 2026-12-02 for props**: a key whose `on` is props only may use `height` up to 80 (`plan.py` `max_height`, solver clamp too); keys on people stay <= 45 (the cards are upright drawings). The EMPTY gate no longer fails a held prop-only key (a deliberate insert; before, every `prop:` insert in a beat with people failed). Still open: people seen from above (needs the G9 poses) | `plan.py`, `solve.py`, `check_framing.ts` | People top-down after G9 |
| G6 | **Transition grammar. DONE 2026-12-03**: `relight {light, at}` (mid-shot light switch under an 8-frame dissolve), `edit: "through"` (9-frame pass-through: the old shot pushes in to 1.9x and fades while the new one lands from 1.18x; `DISSOLVES` third value), and the `grave_section` place (`section` el: cut face with soil layers, coffins in it, bell posts and stones above, pit floor in front). Gates pass on both test plans | `plan.py`, `Video.tsx`, `places.tsx` | Done |
| G7 | **Banded vs smooth shading. MEASURED 2026-12-02, no change**: large surfaces are flat planes/boxes (one N·L each), and a kitchen still shows ~33 smooth tonal levels on the wall from painted texture + AO + macro noise, no hard bands. The 3-step ramp only bands curved props, where the toon look wants it | 00 §6 | Revisit only if curved terrain (snow mounds) is added |
| G8 | **Night saturation. MEASURED 2026-12-02**: kit stills (Preview, above the caption line) give night sea S 0.90, storm sea 0.72 (reference night / storm wides 0.67-0.80), so the grade needs no change for water. The day sea came out 0.79 vs the reference ship video 0.64 (sky-white sea): the day ocean palette was made greyer (now 0.66). Night street (`neon_street` WS) 0.79, blue over red: in band too. Still open: the R25 bands as a gate in `validate_render.py`, and a warm practical pool on night streets | 00 §6.4 | Gate R25 next |
| G9 | **Lying pose + zzz. DONE 2026-12-03**: action `lie` rolls the shared skeleton 90 degrees in the picture plane (`rig3d.tsx` bonesOf: one source for renderer, camera solver, gates and face boxes, so framing stays right), the head card rolls with it, keys on a lying person look down >= 12 degrees, and `closed` eyes add a z Z Z decal. Gates pass on a lying test plan. Also done: blush on a `fake` smile, impact lines round `shock` / `surprised` heads (automatic, no plan text), action `away` (back to camera) | `rig3d.tsx`, `CardChar.tsx`, `plan.py` | Done |
| G10 | **Wet and neon reflections. DONE 2026-12-02 (stylised)**: places with `wet: true` (`neon_street`, `alley`) get a glossy ground through the premium patch (`userData.gloss`, set in a ref callback), and at night every neon shop lays a rippled streak of its sign colour plus its window glow on the ground toward the camera (`paint.ts` `streak`, kept out of the ink pass). No mirror render (cost, ink-pass risk) | `places.tsx` Shop + ground, `Video.tsx` | Done; a true planar reflection only if needed |
| G11 | **Night body light. DONE 2026-12-02**: drawn body parts (not faces, which keep faceLight.ts) get a soft shadow side away from the warm night key (`CardChar.tsx` `bodyLight`, strength 0.35 at night, 0 by day = unchanged; screen-space, mirror-safe, uses the part quad's own uv because texture uv can be a sub-rect) | `CardChar.tsx`, `Video.tsx` Rig | Done |
| G12 | **Overlays and outro differ (observation only).** The references show no bubbles, pop-ups or end card. The kit mandates bubbles on quoted lines (M25) and an end card (M28); those rules stand | 11_MISTAKES D | No change. Just add nothing beyond what the channel rules require |

### 3D asset needs (licences confirmed CC0 on the vendor pages; contents and formats `[E]`, so check the download)
1. **Kenney Pirate Kit**, kenney.nl/assets/pirate-kit (about 70 files; FBX, OBJ, glTF): ships and sea props for
   `ship_deck`, `sea` and harbour wides (G1, G2).
2. **Kenney Watercraft Kit**, kenney.nl/assets/watercraft-kit (glTF listed): boats and ships of other sizes.
3. **Quaternius Medieval Village MegaKit**, quaternius.com/packs/medievalvillagemegakit.html (304 models, glTF):
   modular walls, roofs, floors and stairs for old-town houses, porches and attic rooms with real roofs.
4. **Kenney City Kit Suburban / Commercial / Industrial**, kenney.nl/assets/city-kit-suburban (Suburban lists glTF):
   house rows, shop fronts and offices; a Japanese street with custom sign textures.
5. **Kenney Graveyard Kit**, kenney.nl/assets/graveyard-kit (80 models, format unconfirmed): gravestones, fences,
   graveyard props.
6. **Kenney Furniture Kit**, kenney.nl/assets/furniture-kit: bedrooms and offices.
7. **Quaternius Fantasy Props MegaKit** (already in 12_TOOLS): lanterns, barrels, tools.
8. **Build ourselves** (no confirmed CC0 pack): pachinko machine plus stool rows, cubicle desk with PC, wall clock with
   settable hands, neon blade sign, bell-on-post, coffin, wall bell, vending machine, maneki-neko. Use procedural boxes
   with canvas-texture faces (`kits/places/paint.ts` style).

### Engine changes, ranked
1. Toon ocean plus splash and foam (G1).
2. Particle and FX layer (G3).
3. Asset import of packs 1–6 with painted overlays (G2), plus the smooth-ramp test (G7).
4. Big volumetric shafts (G4).
5. Top-down camera plus extreme-angle card poses and decals (G5, G9).
6. Transition grammar: pass-through, in-beat relight, section set (G6).
7. Night saturation check and the R25, R27 and R28 gates in `validate_render.py` (G8).
8. Reflective night ground (G10) and the body-light check (G11).
