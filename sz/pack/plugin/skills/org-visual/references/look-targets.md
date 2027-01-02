# Step 1: look targets (reference images)

**This is the most important step of the visual work. Without look targets you will not get this look.** The Outrichguy style is made by first generating images of what each shot, character and asset should look like (look targets, "references"), and then rebuilding them as a 3D world and rigged characters in three.js. Every later step (cast, world, light, animatic, polish) is checked against these images. Skipping or thinning this step is the most common reason a buyer's result looks weak.

Facts below about Google's tools were checked on 2026-11-29; re-check names, limits and prices when the user asks or something does not match.

## 0. What you start from: the look pack

`look_pack/` (31 images, listed in `look_pack/REVIEW.md`) shows the style: finished film stills, character sheets (round white heads, thin limbs, costume on the body), key frames, worlds, light moods, model sheets. For every episode, pick 3–6 pack images that fit the story's places and mood; they are the **style references** attached to every prompt. **Every prompt that shows a character attaches look-pack character images FIRST: `char_01_hero.jpg` plus one or two of `char_02_hero_model_sheet.jpg`, `char_03_hero_actions.jpg`, `char_04_lineup_town.jpg`, `char_05_lineup_people.jpg`, `char_06_lineup_rail.jpg`, `char_07_lineup_uniforms.jpg`** (the closest costumes); world images and the style anchor come after them and only set place, light and colour. Never use a world image or the anchor as the only style input for characters: generators then draw the figures as shaded 3D clay eggs or capsules, which is not this style. The words in the template above go into every character prompt unchanged. Never use pack images as footage, and never copy their exact places or characters into the episode.

## 1. Choose the route (ask once per channel, store it)

Ask the user and write `Look targets route: A | B | C | none` into `episodes/<slug>/STATUS.md` (and the default into `CHANNEL.md` → Setup):

| route | how | cost | for whom |
|---|---|---|---|
| **A: by hand in Google's Nano Banana** (default) | Claude writes one ready-to-paste prompt per image and names the pack images to attach. The user generates in the **Gemini app** (gemini.google.com → Images) or **Google AI Studio** (aistudio.google.com), downloads "full size", and drops the files into `episodes/<slug>/refs/` (or drags them into the chat). | Gemini app: free with usage limits that refresh every 5 hours plus a weekly cap; Google AI plans raise the limits (AI Plus 2×, AI Pro 4×, Ultra more). AI Studio: a modest free quota; the newest model is listed under AI Pro/Ultra. | everyone without an API key |
| **B: Gemini API, automatic** | The user creates a key at aistudio.google.com/apikey, enables billing (image output has no free tier; prepay starts at $5), and **adds the key to their own shell profile** (`export GEMINI_API_KEY="…"` in `~/.zshrc`; Windows: a user environment variable). Claude runs `node tools/nb.mjs` per image. | Nano Banana 2.1 (`gemini-nano-banana-2.1`): about $0.034 (1K), $0.050 (2K), $0.113 (4K) per image; `nb.mjs --estimate N` prints the total. | users who want speed and many rounds |
| **C: ElevenLabs images or the user's own tool** | The full ElevenLabs connector (images may depend on the ElevenLabs plan) or any tool that accepts reference images. Same prompts and checks as A. **One manual step, said up front:** the connector can't read files on the user's computer, so once per channel the user puts 4 style images into ElevenLabs (§1b); without them use the no-upload path (§1b). | per that tool; estimate first | users who already pay for one |
| **none** | No image tool. The pack images are the anchors; key frames and paint-overs are skipped. Say plainly: "Without episode targets the build is guided only by the style pack, so places and props will be less faithful to the look, and the hook will need more note rounds." | 0 | last resort; never chosen silently |

**Recommend B when the user will make more than one episode:** it is the only fully automatic route (Claude attaches the pack images from disk to every prompt, every round; nothing to drag or download). A needs the user's hands for every image; C needs one upload per channel and one per paint-over.

Rules for every route: ask for the budget cap first (§1c), estimate the cost before paid calls (B, C) and wait for a yes; never re-run a call to "retry" (each run is a new charge); the key never enters the chat (if it is pasted, tell the user to revoke it); 2K is enough. All Nano Banana outputs carry SynthID; in the Gemini app the visible watermark can be switched off under Settings → Media Watermark (in some countries only on Ultra), and a visible mark must be cropped away or the image regenerated before it is used as a target.

## 1b. Route C with the ElevenLabs connector: the one-time upload, and the path without it

Facts checked on 2026-11-30 with the full ElevenLabs connector (tool names can change; list the tools if one is missing): it **can't read files on the user's computer**. It can (a) put an empty upload node on a flow that shows a file picker (`creative_upload_flow_reference`), (b) reuse anything already in the user's ElevenLabs library (`creative_get_available_assets` → `creative_add_flow_asset_node`), and (c) reuse its own earlier generations by id (`creative_add_flow_asset_node` with `generation_id`). So the style images go in once and are reused for good.

**Say it before the user picks C** (beginner mode: in these words): "ElevenLabs can't open files on your computer. Once for this channel, you drag 4 style images from your `look_pack` folder into ElevenLabs. It takes 2 minutes. After that I reuse them in every episode, with no more uploads." Show `stages/route_c_upload.jpg` (a schematic of the step).

**The one-time upload (once per channel):**
1. The 4 style images: `look_pack/char_01_hero.jpg`, `char_02_hero_model_sheet.jpg` (the figure), `film_04_town_crossing.jpg` (a dense day place), `world_04_steppe.jpg` (the saturated sky with big white clouds). For a channel of night or interior stories add `world_06_night_mountain.jpg` or `key_04_office_model.jpg` the same way.
2. Claude creates a flow named `Style references (Outrichguy style)` and four empty upload nodes labelled with the file names (free: no generation, no credits).
3. The user fills each node: in the Claude app the node shows a file picker in the chat (choose the file in `<workspace>/look_pack/`); otherwise open the flow on elevenlabs.io and drag each file from Finder or Explorer onto the node with its name.
4. Claude checks the library (`creative_get_available_assets`, search `char_01_hero` …), finds all four and writes their ids into `CHANNEL.md` → Setup: `Style refs (ElevenLabs): char_01_hero=<id>, …`. From then on every prompt gets them as reference nodes in the same order as route A (character images first).
5. Approved targets (anchor, cast sheet, model sheets) are generations: attach them to later images by `generation_id`, never by upload. Paint-overs start from an animatic still on the user's computer: one upload per paint-over (the same picker), or the replacement in step 4 below.

**When the upload can't be done** (no picker, the plan refuses uploads, the user can't or won't): the official no-upload path. Say what it costs: "Without the style images ElevenLabs drifts toward a more realistic look; we steer it with words and one approved character sheet instead."
1. **Cast sheet from text first:** the character-sheet prompt (§3) with the full style words and the house-style line, no image attached.
2. **Compare it with `look_pack/char_01_hero.jpg`** on one sheet (`tools/sheet.mjs`) and run the character check (§4). Regenerate with a corrected prompt until it passes; write `Character check: pass (text cast sheet, <date>)` into `REVIEW.md`.
3. **Attach that approved cast sheet to every next image** (by `generation_id`): anchor, place and props sheets, key frames. It carries the figure style the pack images would have carried.
4. **Paint-over replacement:** a key frame from the camera plan instead of the animatic still: describe the still's composition in words (camera height and lens, where each character stands in thirds, foreground, middle, back, the sky), attach the anchor and the cast sheet, and generate. Builders compare their still with it the same way.
5. The **house-style line** (§3) goes into every prompt, unchanged, and the anchor check (§4) looks hard at the sky and the dressing: without pack images the generator tends to a near-clear sky and sparse, realistic places, and the engine then copies that faithfully.
6. Write `Look targets route: C (no upload: text cast sheet)` into `STATUS.md`.

## 1c. Budget cap before the first estimate

The cap is asked once per episode, **before its first estimate** (usually the voice, `org-story` step 5): "What is the most you want to spend on this episode, in credits or in dollars (voice and images)?" It is stored as `Budget cap: <cap> (voice + images)` in `STATUS.md`. If it is missing when the images come (route B or C), ask now. Make the reference plan fit what is left **before** showing the estimate, and show the plan with its total next to the cap:

| lever (use in this order) | saves | loses |
|---|---|---|
| model sheets and key frames at 1K, anchor and cast sheet at 2K | about a third per image on the Gemini API (B: $0.034 vs $0.050); on ElevenLabs read the estimate | fine detail on sheets (builders zoom less) |
| fewer reference images per call (anchor + cast sheet + 1 pack image) | on tools that price inputs: in a test run on ElevenLabs a key frame with several references cost 407 credits, one with a single reference 305 | a little style faithfulness |
| one place sheet with the dressing instead of place + dressing sheets | one image | builders guess the back walls |
| key frames only for frame 0 and the last beat | 2 images | the twist frame is built from words |
| paint-overs only for the hook | 2–4 images | later parts get fewer targets |

Never plan retries into the budget as "spare" calls, and never go over the cap: when a needed regeneration would cross it, stop and ask. Log every paid call with its cost in `STATUS.md` (`Spent: <n> of <cap>`).

## 2. The rounds (in this order)

All images go to `episodes/<slug>/refs/`, each with a line in `refs/REVIEW.md`: what it is for, what to take, what to ignore (wrong part counts, extra characters, invented text).

0. **Cast design sheets first when the episode has characters in the hook** (see round 2): they lock the figure style before any scene frame is made; every later frame attaches them.
1. **Style anchor** (before anything is built): 3–4 key frames of the hook's first composition in the style, the pack's character images first and the best-fitting world images after them. An anchor whose characters fail the character check is not approved, however good its world is. The user picks one; write `Style anchor: refs/<file> (approved <date>)` to `STATUS.md`. It is the target of every later comparison and a reference in every later prompt. It does not change during the film.
2. **Cast design sheets** (anchor + `look_pack/char_*` attached): each character in front and 3/4 view, full figure, on the locked construction. Then the rig cast is built to match their costumes (`references/characters.md`).
3. **Model sheets** for hero assets and places: one asset per sheet, four orthographic views plus details (a wheel, a lock, the inside); places as a floor plan, a cross-section, a kit of parts and a dressing sheet (the objects of each wall, the floor and the ceiling). Builders model far better from these than from key frames.
4. **Key frames**: frame 0, the key beat, the twist, the final frame; one per new place in later parts.
5. **Paint-overs** (after the animatic): the animatic still as the first image, the anchor as the second; "same camera and composition; change only the quality: models, materials, light, ground, depth, sky". The cheapest and strongest targets; the user can approve the direction before anything is modelled.

> **Full quality:** all five rounds. **Cheaper path:** anchor + 3–5 key frames + paint-overs of the hook only. **You lose:** builders guess backs and sides; models come out simpler and need more note rounds.

## 3. Prompts (route A: give them ready to paste)

Write each prompt into `refs/prompts/<ID>.txt` and show it in the chat as a code block, followed by "attach: …" with the exact files to attach (pack images and earlier approved targets). Example for a style-anchor key frame:

```
Vertical 9:16 frame from a stylised 3D animated short. Scene: <place, era, time of day> — <who does what, in one sentence>.
Characters: 2D CARTOON PUPPETS with FLAT COLOURS and a BOLD BLACK INK OUTLINE, living in the 3D world, drawn exactly like the
characters in the first attached images (char_01_hero and the character sheets): a PERFECTLY ROUND FLAT WHITE HEAD with a thick
outline and a simple drawn face (small dot or ring eyes, short bold brows, a small mouth), the costume body as a FLAT ROUNDED GRAPHIC
SHAPE with the costume painted on it (<costume details>), THIN BLACK NOODLE ARMS AND LEGS (no fabric sleeves, no trouser tubes),
small white mitten hands (or drawn gloves), small boots. Adults, all the same head size.
NOT 3D clay, NOT claymation, NO glossy or plastic shading, NO egg or potato body, NO shaded 3D mannequin, NO realistic proportions.
Camera: medium shot, the character about a third of the frame height, the place clearly visible behind; key object <object> in focus.
Look: rich detailed stylised 3D world, a lived-in place densely dressed with period objects in clusters (no bare walls, no empty floor,
someone at work in the background), real materials (wood grain, plaster, painted metal), soft rounded edges,
low warm sun from the <side>, long shadows, cool blue shadows, light haze separating the background, saturated colours.
House style: a deep saturated blue sky with BIG WHITE CUMULUS CLOUDS with flat bases (day exteriors; never a plain or empty sky),
no large bare surface (break every wall, slab and ground with objects that cast shadows), chunky stylised shapes, not realistic.
Match the style, light and materials of the attached reference images; draw the characters like the first attached image; do NOT copy their places or characters.
No text, no captions, no logos, no watermark, no UI.
```
The **house-style line** (the last two lines of the template) goes into **every** prompt unchanged, also sheets of places and props: it carries the sky and the density that the pack images otherwise carry, and it matters most on route C without the upload. Character sheet: "…a character sheet of ONE character, front view and three-quarter view side by side, full figure on a plain light background, …(same construction lines)… drawn exactly like the first attached image (char_01_hero), flat 2D puppet with a bold ink outline, no labels". Model sheet: "…ONE <asset>, four orthographic views (front, side, back, top) and three detail close-ups, plain background, stylised 3D, real materials…".

Route A in the Gemini app: attach up to 10 files per prompt (fewer is better: anchor + 2–3 pack images); one prompt per image; download "full size"; keep the file names Claude gives (`K01_frame0.png` …).

## 4. Checking every returned image (before it becomes a target)

Look at each image (downscaled) and check:
- **every character reads as a flat 2D cartoon puppet like `char_01_hero`**: a perfectly round flat white head with a bold ink outline, a flat graphic costume body, thin black noodle limbs. **Reject and regenerate** any image with a shaded 3D or clay body, glossy shading, an egg or potato body, thick legs, a non-round head or realistic proportions, even if the world in it is good: put the look-pack character images first, repeat the style words, and add "flat 2D puppet like the first image, not 3D clay". Put the image and char_01_hero side by side (`tools/sheet.mjs`) before deciding. **Never fix failed people by editing that image or by attaching it again**: the generator copies its 3D figures back in. Generate the character sheets first (char_01_hero + a look-pack sheet attached, no scene image), approve them, then regenerate the scene frames from scratch with the approved sheet attached right after char_01_hero, the composition described in words and only people-free images (model sheets, a world image) for the place. The rig draws the final characters anyway, but off-style targets pull the costume work and the user's judgement the wrong way;
- heads a big white ball, the same size for adults; faces drawn and frontal;
- **thin dark stick limbs**: generators like to draw fabric sleeves and trouser tubes; if so, regenerate (or one edit pass: "make the arms and legs thin dark lines, no fabric sleeves") and use the corrected character as the first reference for all later sheets;
- the style's light (low side sun, cool shadows, warm highlights, haze), real materials, saturated colour areas;
- **house style on the anchor and every place image:** a day exterior has a saturated sky with big white clouds (an almost clear sky is rejected and regenerated, unless the user wants a clear sky on purpose: write it in `STATUS.md`), the place is densely dressed (the 3×3 test of `assets.md` §6 on the image), no single material fills more than ~25 % of the frame, and the world is stylised, not realistic. The engine copies the anchor faithfully, so whatever the anchor lacks the film will lack;
- no text, captions, labels, logos or watermarks (expression names under sheet heads count as text); no extra or doubled characters; correct part counts where they matter;
- framing that works in 9:16 (nothing important in the caption band at 62–76 % of the height).
When every character image passes the first check, write `Character check: pass (<files>, <date>)` into `REVIEW.md` (the gate needs it). List the problems in `REVIEW.md` and ask for a regeneration with a corrected prompt (route A: give the new prompt), or note "ignore X" for the builders when the rest is good.

## 5. The gate

`node tools/gate.mjs <slug>` must pass before the cast step and before any animatic. It checks the `Style anchor` and `Look targets route` lines in `STATUS.md`, that the anchor file exists, and that `refs/REVIEW.md` exists and contains `Character check: pass`.

## 6. Building from the targets (what the targets are for)

- Copy targets downscaled (~1600 px) into the episode before building and name the paths in every brief.
- The loop is always: a still in the film's camera and light → next to its target on one sheet → list the differences (shape, colour measured on the image, light, detail) → fix → new still in a new folder (`references/assets.md` §5).
- Characters are never "generated": the rig draws them, the targets only decide costumes, hats, hair and traits.
- Real things (machines, buildings, uniforms) also get real photos or drawings for part counts (`references/assets.md` §4).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
