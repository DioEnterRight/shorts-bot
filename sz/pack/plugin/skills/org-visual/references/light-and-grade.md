# Light and grade, with numbers

**Start from the engine's light states** (`core/layout.js` → `STATES`): `yard` (depot morning, low warm sun from the left), `summer` (clear day, high sun), `grey` (overcast autumn), `drizzle`, `kitchen` (interior, sun through a window), `hill`, `hillrace`, `hillaft`, `hillgold` (golden hour), `moon` (moonlit night, warm lamps, blue haze), `dawn`, `day` (winter day, cobalt sky), `studio` (asset sheets). Library modules (1.2) add their own states when they are imported, named after their world (`fort_*`, `news_*`, `hq_*`, `town_*`, `desert_*`, `lab`, `war_room`, `datacenter`, `polder`; in `world/states_*.js`: `sea_*`, `winter_*`, `town_noon`, `town_gold`, `war_*`, `steppe_*`, `yard_spring`), and the sky library registers a `sky_*` state for each named sky: a library place uses the state its header names. Each holds production numbers for sun direction, colour and intensity, sky light, fog, sky colours, the shadow frustum, the light on the characters (`puppet`) and its post look (`POST_*` in the same file; every parameter is listed in the header of `core/post.js`). Pick the closest state per place; for a new place **copy the closest state under a new name** in the episode's `layout.js` and change only what the look target asks for (sun side and height first). Never write a new light setup, and never set post parameters in a set module.

A flat frame is the most common reason a built world looks like an animatic. Flatness comes mostly from **light direction and the key : ambient ratio**, not from the grade. Fix light first, grade second, and **measure** both against the approved look target instead of judging by eye.

## 1. Choose the sun by what the camera sees

- Place the sun by **which surfaces the main camera sees**, not by the clock: a sun behind the camera lights everything evenly and looks flat.
- **Exteriors default to a low sun (1.2), from the side or from behind the subject: 21–31° above the horizon (the range below), never above ~40°**, never a flat noon from behind the camera. Choose the look anchor (`look_pack/`) **by its light**, not by its place: a sunny desert film takes a low-sun exterior anchor, not a dark morning depot; the look check targets then come from the chosen sky preset's light state (`--ref` the anchor that has that light).
- Start with a **low sun, 21–31° above the horizon, from the side or side-back** of the main camera axis (about 60–70° across the view axis outdoors): lit and shaded sides on every volume, long shadows toward the viewer, a rim on the characters.
- One set may use a **different sun per camera**: nobody notices 35°, everybody notices a flat frame. Render 2–3 sun directions side by side for each key camera and pick.
- Check where shadows fall with a top view (`c=x,30,z,x,0,z,40`): a low sun from the wrong side can put a whole square in the shadow of its houses; noon "from the north" is allowed if it lights what the camera sees.
- Light per film section (morning / afternoon / golden hour) with the key on the side that suits that section's cameras.

## 2. Key : ambient

| exterior day (state field) | value |
|---|---|
| sun intensity `I` | 7–9.5 (`yard` 8.2, `day` 7.4) |
| environment (sky) light `env` | 0.4–0.85 |

A sun of 7 with environment 1.0 gives evenly lit, flat surfaces; a stronger, lower sun with less sky light gives depth. Blue sky light turns shadows on light ground deep blue: keep the environment lower and the hemisphere warm.

**Interiors:** low ambient (environment 0.07–0.27, from an interior dome, never the outdoor sky), a strong **shaped** key (sun through a window or door as a hard patch with the window's shape: a SpotLight outside on the window axis, decay 0, narrow cone, shadows; or a lamp cone), lamps with physical falloff (decay 2, intensity ~2), a cool fill opposite the key, then raise the state's exposure (`post.expo`). The `kitchen` state and `sets/kitchen.js` are the worked example: a sun of 16 through the window, a slanted sun band on the floor, a room-sized shadow map, a planar floor reflection. Lamps with slow falloff flood a room orange and flat.

**Night and storms:** a warm key from the camera side on the subject; sky and water darker and cooler with one bright band for silhouettes; the moon where the back light comes from, its disc dimmed so bloom does not make it a sun; calm the water before adding detail.

**Graphic shape of light:** the look card's shapes (a hard sun band through a window, a lamp cone, warm windows against a blue night) are what make a frame read as designed. A visible beam never crosses the main character (it washes out the drawing).

## 3. Base colours

The grade adds about ×1.3–1.5 saturation. Keep albedo colours **near grey** and let light make the colour: cream becomes lemon, dark blue becomes violet otherwise. Darker albedo on big areas (grass, sky, walls) leaves room for white faces and light signs. **The largest area sets the exposure.**

## 4. The grade (post chain)

- **Tone-curve contrast ≤ 1.0.** Above 1 the curve burns light areas (signs become unreadable). If the frame needs "more contrast", change the light ratio and the albedo of large areas first.
- Saturation 1.25–1.4; split toning: cool shadows, warm highlights (subtle); vignette .14–.2; sharpening ~.4; bloom threshold 1.12–1.14, mix ~.28.
- **Polish keys, subtle:** clarity ~.3, a faint glow (~.06), halation ~.15, split ~.12, AO ~.8. Stronger values turn into an HDR filter (a red car went salmon).
- **Per-shot exposure keys** in time (smooth transitions): a shot into a shadow side takes more, a shot onto a sunlit slope less. Figures follow through the shared exposure uniform.
- **Post belongs to light states only.** A set module that sets its own contrast or saturation makes variant boards lie.

## 5. Measured targets (`tools/lookcheck.mjs`)

Measure every key still (s=1, `nocap=1`) and the approved look target with the same tool: `node tools/lookcheck.mjs qc/<slug>/r3/*.jpg --ref refs/<anchor>.jpg`. The tool's pass/fail is a floor (a flat grey frame fails); the production ranges below are the aim. **All values on a 0–1 scale** (luma = 0.2126 R + 0.7152 G + 0.0722 B of the sRGB image, divided by 255):

| measure | target |
|---|---|
| median luma | **0.40–0.50** (frames brighter than ~0.55 read washed out; check against the target) |
| p1 luma (black point) | ≤ ~0.06 |
| p95 luma | **0.80–0.88** |
| clipped pixels (luma ≥ 0.98) | **≤ 2 %** |
| mean saturation (HSV S) | **0.45–0.65** |
| p99 luma, exteriors | **≥ 0.95** (real specular highlights) |
| local contrast (mean absolute Laplacian of luma, 0–1 image) | ≥ the target's value; exteriors ≥ ~0.036 |

These are starting ranges from production; **the approved look target of the channel wins**: if its numbers differ, match the target and note its values in `CHANNEL.md` → Grade targets.

When the numbers disagree with the target, change light and albedo first; touch the grade last. Report the numbers with the stills.

## 6. Variant boards

When the user wants "more of something", render A / B / C variants next to the target with URL overrides (`?contrast=&sat=&expo=`), put them on one sheet (`tools/sheet.mjs`) and **verify that the variants differ** (`tools/diff.mjs a.jpg b.jpg` → DIFFERENT) before showing. A board where two columns are pixel-identical (because a module overrode post) wastes the user's choice.

## 7. Depth of field

Moderate DOF on what the sentence is about, with a focus pull to the key object on its word, sells "cinematic". **It is planned per shot from the camera plan on** (the focus column, `camera.md` §3b) and built into every film shot with `focusTrack` / `focus` from `core/cam.js` from the first animatic on; the engine's post has it off until a shot sets it, so a shot without a focus track has none. `render.mjs --camcheck` reports DOF per 0.2 s and, in full quality, fails on frames without it unless `film.js` lists them in `noDof` with a reason.

> **Full quality:** sun per camera, measured grade per key still, variant boards, per-shot exposure, a focus track on every shot.
> **Cheaper path:** one sun per set, one grade check on the hook.
> **You lose:** some shots stay flat or too dark and are only noticed in the final viewing.

## 8. Skies on day exteriors (1.1.1)

The style's day sky is **saturated blue with big white cumulus heaps** (flat bases, cream tops, violet shadow sides), as in the look pack (`world_04_steppe`, `film_03_hill_line`, `film_04_town_crossing`) and the example worlds (`sets/town_demo.js`, `sets/depot_demo.js`). A clear or washed-out sky is the most visible difference between a buyer's exterior and the films.

- Every day exterior builds `world/sky_simple.js` with a preset and bakes it into the state's sky light, as the examples do: `const sky = await (await import('../world/sky_simple.js')).build(ctx); sky.set('summer'); sky.bake('<state>'); ctx.setState('<state>', false, true);` (`spring`, `mid`, `summer`, `office` for day; `gold`, `dawn`, `frost` for low sun; `autumn` overcast).
- **The sky library** (`world/skies.js`, 1.2): about 50 named skies over every sky family (desert, city, winter, sea, polder, hills…), each with the light state to pair (`CATALOG.md` → Skies). Use it when a library world names one or no `sky_simple` preset fits; the same cloud rules apply.
- **Cloud cover:** keep the preset's `cover` (day presets .42–.62). Never go below **.35** on a day exterior. For a hot, dry place (desert, steppe) keep the heaps and push them toward the horizon with the seed (`?skySeed=` to try layouts), never a bare sky.
- The sky is **part of the composition**: in a frame that shows sky, at least one big heap sits where the eye goes (behind the hero's head, above the landmark), not cut by the caption band.
- A clear sky only when the approved anchor shows one on purpose **and** the user agreed: `Sky: clear (anchor refs/<file>, user OK <date>)` in `STATUS.md`. An anchor with an almost clear sky is usually a generator drifting from the style: regenerate it with the house-style words (`look-targets.md` §3) instead of copying its sky.
- Check: `checks.md` row "sky".

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
