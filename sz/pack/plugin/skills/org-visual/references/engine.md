# The engine (shipped, ready to use)

The pack ships the production engine for this edition: renderer, post chain (AO, height fog and far haze, sun rays, depth of field, bloom, grade), light states, skies, materials, the character rig with its acting library and costumes, the camera tools, captions, twelve ready characters, four ready worlds (a night mountain line with tunnel portals, a railway depot, a small town, a sunlit kitchen), a locomotive, an express train, boxcars, and an example episode. **Use it; never rebuild a renderer, a post chain or a character system, and never write a "simplified" version of one.** Extend it with new modules (sets, props, characters, light states) in the same style. Every file starts with an English header that explains its API: read the header before using a module, not the whole file.

## 1. Where it lives

| path | what |
|---|---|
| `<skill>/engine/` | the template (read-only; `org-setup` copies it) |
| `<workspace>/engine/` | the pristine installed copy; `engine/core/Montserrat.ttf` is the caption font (OFL, downloaded by setup); `engine/VERSION` = the pack version it came from (a channel from 1.1.0 has none). A pack update adds its extras here with `install-engine.mjs --extras` (`org-setup` §0), never touching episodes |
| `<workspace>/episodes/<slug>/` | **one copy of the engine per episode** (`node tools/new-episode.mjs <slug>`: core, kit, cast, world, and only the sets and props the film imports; `--add sets/town.js` brings another one later, `--full` copies everything); the episode's `film.js`, `timeline.json`, new sets, props and characters live here |
| `<workspace>/tools/` | `render.mjs` (stills and MP4), `lookcheck.mjs`, `gate.mjs`, `nb.mjs`, `sheet.mjs`, `diff.mjs`, `grid.mjs` (frame-check grid), `new-episode.mjs` (start an episode) |
| `<workspace>/packs/` | sets, props and characters from finished episodes, copied into new episodes |

A copy per episode is deliberate: an episode can change a light state or a module without breaking older episodes, and a finished episode renders the same forever. Only the sets and props the film uses are copied, so the episode folder holds what the film is made of; the example sets stay in `engine/` to read and copy from. `node_modules/` (three 0.170.0, puppeteer-core) sits at the workspace root; `index.html` maps `three` to it.

## 2. Files

```
index.html  main.js  film.js  timeline.json
core/   stage.js (renderer, ctx, shadows, sky light, puppet material) · post.js (post chain, parameters P) · layout.js (STATES, POST presets,
        timeline helpers T/T1/LINE/TL_/TLE, DUR, palette) · world.js (zones, light blending) · take.js (shared helpers for multi-take films) ·
        cam.js (camera spline + place, focus tracks and DOF presets) · captions.js · util.js (noise, rng, easing, canvas textures)
kit/    mat.js (materials: paint, brass, steel, iron, wood, rust, glass, timber, burlap, coal…; geometry helpers rbox, lathe, tube, merge) ·
        light.js (visible light beams) · steam.js (plumes, mist, sand stream) · weather.js (shared dirt, dust and streak layer) · sparks.js · letter.js (painted signs and lettering)
cast/   figure.js (the character rig) · acting.js (run, climb, hop on, load, lean out, gestures, and props in hand: hold, give, take, drink, toast, laugh, nod…) · costumes.js (twelve ready characters; copy the closest def to make yours)
        · figure_demo.js · costumes_demo.js · props_demo.js (acceptance sheets)
world/  sky.js (night sky with moon) · sky_simple.js (day skies) · studio.js (neutral backdrop for asset sheets)
sets/   portal.js (+ portal_demo.js): limestone massif with two tunnel portals, snow, spruce forest, lamps (exterior, night) · kitchen.js: sunlit interior (tiles, cabinets, window)
        depot.js (+ yard.js, depot_kit.js, dock.js, depot_demo.js; boxcars from props/car.js): 1905 mountain railway depot, cinder yard, two tracks, shed, water tower, platform, forested hill (exterior, morning 'yard')
        · town.js (+ town_demo.js): small Dutch town around a crossroads (brick gabled houses, shops with awnings, town hall with bell tower, cafe, church, lime trees; exterior, day)
props/  loco.js (steam locomotive with tender) · cab.js (its cab interior) · express.js (locomotive + coaches + observation car on a path)
materials/  lib.js (the materials library: 76 shared surfaces, ML.get(id), ids and "use" lines in ML.LIST) · swatch_demo.js
library (1.2): about 180 more modules in sets/, props/, cast/, kit/ and world/: places, props, character packs, their light states and skies. CATALOG.md (in org-visual/)
        lists every pickable asset with its module, demo and preview · world/skies.js (+ sky_*.js, skies_*.js families): named skies with the light state to pair ·
        world/states_*.js: light states of the library worlds · world/showcase.js: asset sheets under a library sky
```

## 3. Page contract and rendering

`index.html` loads `main.js`, which imports `film.js` (or, with `?m=<module path>`, runs that module's `demo(ctx)`). The page exposes `window.READY`, `window.DUR`, `window.render(t)` and `window.grab()`. **Everything is a pure function of time**: frames are rendered out of order, in several processes.

```bash
# stills (preview quality) — always first
node tools/render.mjs episodes/<slug>/index.html --q "s=1" --stills "0.3,1.5,3" --dir qc/<slug>/r1
# a module demo (sets, props, rig sheets)
node tools/render.mjs episodes/<slug>/index.html --q "m=sets/portal_demo&s=1" --stills "0,1,2" --dir qc/<slug>/portal
# animatic (fast)
node tools/render.mjs episodes/<slug>/index.html --q "s=.6" --out episodes/<slug>/out/animatic.mp4
# final quality: supersampling 2, adaptive motion blur 6–32 sub-frames, shutter .7
node tools/render.mjs episodes/<slug>/index.html --q "s=2&mb=6&mbmax=32&sh=.7" --out episodes/<slug>/out/final.mp4
# camera check (standing spans, speed) and see-through check (open geometry, missing ground, slots into hollow models; marked images in --dir)
node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --camcheck
node tools/render.mjs episodes/<slug>/index.html --q "s=1" --holes "0.3,1.5,3" --dir qc/<slug>/holes
```
URL parameters: `m` module, `s` supersampling (default 1.5; .6 animatic, 1 preview, 2 final), `t`/`t0`/`t1` time and range, `mb`/`mbmax`/`sh`/`mbpx` motion blur, `nocap=1`/`cap=1` captions, `sm` shadow-map size, `pcss=0`, `c=x,y,z,tx,ty,tz,fov` debug camera, and any numeric post parameter by name for A/B boards (`?sat=1.3&expo=1.1`). Episode modules use their own long parameter names.

## 4. The film contract

`film.js`: `export async function build(ctx) → { dur, update(ts, tc), camAt(t), mbMin?(t), mbMax?(t), clock?(t), layers?(t) }`.
- `update(ts, tc)`: `ts` is the motion-blur sub-frame time (move the camera, vehicles, steam with it), `tc` the frame-centre time (act characters with it, so their drawing is not redone per sub-frame).
- `camAt(t)` returns `[x, y, z, tx, ty, tz, fov]` (used for adaptive motion blur and checks); call `place(ctx, camAt(ts))` in `update`.
- Every shot sets its full state (visibility, light state, prop states, poses) in every frame.
- Long films: split into takes (`core/take.js` explains the take contract) and pick the take by time; the first camera key of a take = the previous take's last.
- Optional fields (1.1.1), read by `render.mjs --camcheck`: `cuts: [{ t, why }]` (every hard cut and its reason; full quality aims for none) and `noDof: [{ t0, t1, why }]` (spans without depth of field on purpose).
- **Depth of field on every shot:** `focusTrack` / `focus` / `FOCUS` from `core/cam.js` (header there; `camera.md` §3b). The shipped `film.js` shows the pattern: build the track once, call `focus(ctx, FT, tc, camAt(tc))` at the end of `update`.
- Times come from `timeline.json` through `core/layout.js`: `T(i)`, `T1(i)`, `LINE(n)`, `TL_(n)`, `TLE(n)`, `DUR`. Never raw seconds for story events. `timeline.json` = `{ "dur", "lines", "words": [{ "w", "t0", "t1", "line" }], "film_dur"? }`: `dur` is the voice-over length (`VO_DUR`); the film ends 0.2 s after the last word (`DUR`) unless the optional `film_dur` (s, new in 1.2) sets a longer film, for a tail after the punchline (from `org-sound`; an estimated one before the voice exists, `org-story/references/timeline.md`).

Start every episode from the shipped `film.js` (the example hook) and replace its set, cast and camera.

## 5. Light, grade and skies

Light states live in `core/layout.js` → `STATES` (sun direction **toward** the sun, colour, intensity, environment light, fog, night/lamps, sky colours, clouds, `post` look, `shadow` frustum, `puppet` key/ambient, `label`). `ctx.setState(name)` applies one; `core/world.js` `makeLight` blends two over time. Post parameters (`P`) are listed in the header of `core/post.js`. **Add a new state by copying the closest existing one** and changing it, never by writing a new light setup; post belongs to states only (a set module never changes post or exposure). Numbers and method: `light-and-grade.md`.

**`ctx.setState(name, inside = false, force = false)`** writes the state's sun, fog, sky colours, puppet light, shadow frustum and post into the stage. `inside = true` keeps the interior exposure of a set that has one; `force = true` writes it again even when the name did not change (after a demo or a set overwrote the sun or the post). Call it once after the set is built, and again whenever the film switches state; `makeLight` (`core/world.js`) does this for blends over time.
**Skies** (`world/sky_simple.js` for the pack worlds, `world/skies.js` for the library's ~50 named skies, listed in `CATALOG.md`): `sky.set(preset)` shows a dome; `sky.bake(preset | state)` renders that dome with its sun and fog into the environment light and stores it in `ctx.envs[state]`, so the next `ctx.setState(state)` uses it. Order: build the set → `sky.set(p)` → `sky.bake(p)` → `ctx.setState(sky.stateOf(p), false, true)` (library) or `sky.bake('<state>'); ctx.setState('<state>', false, true)` (pack). Without a bake the state lights with a grey default environment and the shadows look flat.

## 6. Sets and props (modules)

- A module exports `async build(ctx, options) → { group, set(state), anchors…, state?() }` and `async demo(ctx) → { dur, update(t) }` (run with `?m=`). Read `sets/portal.js`, `sets/kitchen.js`, `props/loco.js` as the reference for how a module is built: real-metre scale, many parts, rounded edges, materials from `kit/mat.js`, weathering from `kit/weather.js`, lamps, steam, readable signs from `kit/letter.js`, deterministic seeded randomness.
- Interiors (pattern: `sets/kitchen.js`): the set lives at its own `ORIGIN` far from other sets, exports its local cameras, has its own light state with a shaped sun through a window and an interior environment light, and an open side for the camera.
- Exteriors (pattern: `sets/portal.js`): a ground and massif with detail where the camera looks, a track or path function `path(s)` for vehicles, lamps, shadow presets per camera distance (`state({ shadow })`).
- Layered exterior (pattern: `sets/depot_demo.js`): ground and tracks (`yard.js`), a building kit (`depot_kit.js`), a "life" layer of props and parked cars (`depot.js`), assembled and lit once by `assemble(ctx)`; each view sets its own shadow window (`ctx.setShadow`).
- Towns and streets (pattern: `sets/town.js`): houses merged by material into a few draw calls, a facade frame and `facadeRun` for rows of houses, landmark anchors, layout constants exported by the set; the film adds its own street surface and sets the shadow per view (`ctx.setShadow`, see `town_demo.js`).
- New modules are built **against the episode's look targets** (`look-targets.md`, `assets.md`) and checked in the film's cameras.

## 7. Characters

`cast/figure.js` is the rig (3D skeleton, IK, per-frame drawing, depth, real sun shadow); `cast/costumes.js` defines characters; `cast/acting.js` moves them. Details: `characters.md`, `expressions-and-acting.md`.

## 8. Smoke test (setup and after any engine change)

1. `node tools/render.mjs engine/index.html --q "s=1" --stills "2.5" --dir qc/smoke` renders the example hook frame. Expected: a moonlit limestone wall with a lit stone portal, the red-and-gold express entering the lower tunnel with steam, snow, two characters (the builder in a red striped cap waving, the stoker with arms up), a caption. If it looks flat, black or broken, the install is wrong (GPU, Chrome, font), not the engine.
2. `node tools/lookcheck.mjs qc/smoke/*.jpg` passes.
3. `node tools/render.mjs engine/index.html --q "m=cast/figure_demo&s=1" --stills "0,4" --dir qc/smoke/rig` renders rig sheets.
4. Note seconds per frame at `s=2&mb=6&mbmax=32` for a 1 s range and tell the user how long a 60 s film will take.

## 9. Known pitfalls

- A `//` comment inserted in the middle of a line comments out the rest of it; put comments on their own line and render a still after every scripted edit.
- Things computed from `ctx.camera` are one frame late; compute from `camAt(t)`.
- Objects of later shots stand at their creation place during earlier shots unless hidden from creation.
- A module that overrides post or exposure makes A/B boards identical; post belongs to light states.
- Base colours near grey: the grade adds saturation; let light make colour.
- URL parameter names must not collide with the renderer's (`s`, `sm`, `mb`, `t0`…).
- A module being rewritten breaks renders: render a frozen copy while editing.
- Two renders at once can stall one at READY: one final render at a time.
- Large worlds (> 2 km): `ctx.setRange(.2, 4000)` or far terrain counts as sky.
- `kit/letter.js` uses macOS fonts by name; on Windows pick installed fonts or the caption font.
- Keep ≥ 10 GB free on the system disk (browser temp files).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
