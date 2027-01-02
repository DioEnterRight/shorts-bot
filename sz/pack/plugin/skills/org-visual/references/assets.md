# Building the world and props

Contents: 1 the look and why it works · 2 world contract and modules · 3 look targets (Step 1) · 4 real photos and drawings · 5 building against the target · 6 set dressing: how full a place must be · 7 detail density and techniques · 8 other asset sources · 9 packs

## 1. The look, and why it works

**The look:** a rich, stylised 3D world (accurate models with real parts, natural materials, soft cinematic light, haze that separates the far plane, saturated colour with strong light shapes), and drawn characters on 3D skeletons that take the scene's light. Captions are the only graphics.

**Why it beats generated video clips:** the same character in every frame; a camera that does exactly what the sentence needs; props and labels that are readable and correct; physics that holds; every frame fixable by editing code. Image generation is used only to make **look targets** (what the code should look like), never as footage.

**Full places, clear compositions.** The places in this style are lived-in and worked-in: every wall, floor and corner the camera sees carries objects with their own shape and shadow, so the frame feels rich, not staged. An empty room with one desk reads as a test scene however good its light is (the most common Gate B note: "too sparse"). Fullness is not confetti, though: dress in **clusters of mid-size, meaningful objects** (§6), keep 2–3 saturated colour areas in contrast per shot, the graphic shape of light, the character at 30–55 % of the frame height in key compositions, a soft foreground, a sharp middle, and a far plane that is dressed but calmer (less contrast, haze).

**Make it yours:** the channel's palette, look card and character style (`org-niche`). Never use frames of another channel as a target or reference.

## 2. World contract and modules

- **`core/layout.js` is the contract:** world constants and anchors in real metres (Y up), light states, palette, word-time helpers. An episode adds its own anchors there (or in its set module) and modules read positions from them. **Check the floor plan for logic before building** (does the car stop on the crossing? does the door open into the camera's path? does every track lead somewhere?).
- **Start from the catalog.** `CATALOG.md` (in `org-visual/`) lists every ready place, prop and character with a preview and a "use when" line. Use a ready asset as it is, or dressed and lit for the episode, before building anything new; a new module starts from the closest catalog module. Surfaces for new work come from the materials library (`materials/lib.js`: `ML.get('brick', { col })`, ids in the catalog), skies from the sky library (`world/skies.js`, presets and their light states in the catalog).
- **Start from the shipped modules, never from bare boxes.** Read the closest example first and build the same way:
  - `sets/portal.js`: an exterior (rock built from beds and fissures, snow on every ledge, spruce forest, lamps, a track path `path(s)`, shadow presets per camera distance);
  - `sets/kitchen.js`: an interior at its own `ORIGIN` (tiles, cabinets, a window with a shaped sun band, its own cameras, a planar floor reflection);
  - `props/loco.js`, `props/cab.js`, `props/express.js`: hero props part by part (hundreds of parts, rounded edges, brass, rivets, lamps, steam, weathering);
  - `kit/mat.js` materials (`paint`, `brass`, `copper`, `steel`, `iron`, `soot`, `rust`, `glass`, `wood`/`timber`, `burlap`, `coal`, `sandMat`, `rope`, `matte`, `lampGlow`) and geometry helpers (`G.rbox` rounded boxes, lathe, tube, merge); `kit/weather.js` shared dirt/dust/streak layer; `kit/letter.js` painted signs, boards, frames, paper and plank textures; `kit/steam.js` plumes, mist, sand streams; `kit/light.js` visible beams; `kit/sparks.js`; `world/sky.js` / `world/sky_simple.js` skies.
  Even a stand-in in the animatic uses these materials in the right light state, so the animatic already looks like the style. Hero assets are then modelled in detail against look targets.
- **One module per thing:** `sets/<place>.js`, `props/<thing>.js` in the episode folder, each with `build(ctx, o)` and `demo(ctx)` (render it alone with `?m=sets/<place>`), deterministic (seeded `rng`, never `Math.random`). Modules never touch post or exposure.
- **Scale:** rooms and vehicles in real metres; if a character must fit a vehicle, scale the vehicle's interior around the figure's reach, not the figure. Check scale on the first still with a character before tuning anything else.
- **Write the shots for what the assets can do.** If the story needs an opening hood, a swinging door or a sitting crowd, decide it before choosing or building the asset; a shot written for placeholder boxes may not survive the real model.
- **Physics and modelling only in the scope of the shot:** a 2 s crash needs an animated deformation of what is in frame, not a crash solver and twelve named car parts.

## 3. Look targets

Step 1 of the visual work, before anything is built: `references/look-targets.md` (routes, rounds, prompts, checks, the gate). Before builders start, **copy the targets downscaled into the episode** (`refs/`, ~1600 px) and name the paths in each brief: a builder that cannot see the target builds blind.

## 4. Real photos and drawings

Generated sheets change part counts and shapes. For anything real (a machine, a building, a uniform, a tool) find real photos and side drawings first: museum collections, archives, Wikimedia Commons (search slowly, ~5 s between requests; download thumbnails one at a time; it rate-limits). A side drawing gives binding sizes and part positions. Keep them in `refs/real/` as modelling references only, never in the video. Ask before downloading a batch.

## 5. Building against the target

- The loop is always: **still in the film's camera and light** (not a studio view) → next to the target on one sheet → list the differences (shape, colour measured on the image, light, detail) → fix → new still in a new folder.
- Studio stills hide problems the film cameras show (busy textures, burnt highlights, wrong colour in the scene light). Judge colour only in the scene's light.
- **Hero props part by part** (panels, bolts, hinges, rubber, wood, rust), not a few primitives. Rounded edges of ~1.8–2 cm read as worked material; 3 cm reads as soap.
- **Smooth hero shapes** (car body, hull, aircraft): one lofted surface from cross-sections, with windows, lights, panel lines and trims as masks in the fragment shader, glossy paint with an environment reflection.
- **When a build looks wrong after a round, change the technique, not the colours:** a mountain made of stacked blocks reads as a castle however it is tinted; a terraced heightfield (one continuous asymmetric shape cut into ledges with near-vertical faces) reads as rock.
- **Weathering as one shared layer** over all assets (`kit/weather.js`: dirt from the ground up, dust on upward faces, streaks) keeps a world consistent.
- Smoke and fire as soft growing puffs; explosions as a star burst with sparks; dark placeholder spheres read as black balls.
- **Contact shadows** under vehicles and heavy props; nothing floats.
- **Closed shapes.** Every solid thing is closed on every side a camera can see: a wall or rock built from pieces has no gap between pieces, an overhanging slab, snow cap or bed has its underside, a box has its lid. A camera that looks into a hollow model through a missing face sees the inside (a "glitch" the user spots at once). Run `render.mjs --holes` on every new set (`checks.md`).
- Signs and lettering must look made (paint, wear, real fonts, proper kerning: `kit/letter.js`), not like default text on a plane.

## 6. Set dressing: how full a place must be

Build the place's shell and hero props first, then **dress it before the look frame** (`SKILL.md` step 5). The rules are checked on the hook's key stills (`checks.md`, "set density"):

1. **The 3×3 test.** Split the still above the caption band (0–62 % of the height) and below it (76–100 %) into a 3 × 3 grid. Every cell that shows the set (not open sky) contains at least one readable object with its own silhouette and shadow. A bare wall, an empty floor or a plain ceiling filling a cell is a defect, like a wrong colour; a texture does not count.
2. **Three layers in every shot.** A soft foreground element (the corner of a table, a crate, a lamp, a doorframe, a branch), the subject zone (the character, the hero prop and 2–4 supporting props within reach), and the back (the place's working life). The back is never empty.
3. **Clusters, not confetti.** Dress in groups that show how the place is used, each with 3–8 parts: a workbench with a vice, tools, a lamp and a stool; a shelf of jars, boxes and coils; a cable run from the machine to a wall panel; a notice board with papers; a coat on a hook; a stack of crates with a sack. Count on the key still: **an interior shows ≥ 6 clusters (about 25–60 dressing props), an exterior ≥ 4 clusters** plus life (vehicles, fences, signs, plants, people).
4. **Every surface works.** Every wall area wider than a character carries something (shelf, cabinet, rack, pipes, a window with its frame, a clock, a chalkboard, a made sign from `kit/letter.js`); the floor has wear and objects (a mat, cables, a crate, a bucket, a trolley, dropped papers); ceilings and rafters carry lamps, ducts, chains, beams. Outside: kerbs, fences, poles and wires, carts, barrels, plants at the foot of walls.
5. **Life in the back.** Every establishing shot has at least one secondary character at work or a moving element (steam, a turning wheel, a flickering lamp, smoke) in the back, placed so it never crosses the hero's silhouette or the key object.
6. **Facts of the period and the job.** Each cluster tells the viewer when and where we are (a 1945 radar lab: dial racks, oscilloscopes, glass valves, a chalkboard sum, a HIGH VOLTAGE sign, cable reels; a 1905 depot: sacks, barrels, lanterns, timetables). Read the real photos (§4) for the dressing list.
7. **Keep the hero readable.** Dressing stays out of the space between the camera and the hero's face, hands and key object, and out of the caption band's middle; behind the hero it is darker or less saturated than the hero.

Write the dressing list **by zone** in the brief (`templates/brief.md`) and in the camera plan: back wall, side walls, floor, ceiling, foreground, life. Dress what the film's cameras see (project the frame edges onto the walls and the floor before placing things); props outside every frame cost time and add nothing.

## 7. Detail density and techniques

Write the **detail density explicitly** in every brief. Words like "clean geometry", "background class", "few meshes" or "simple" produce smooth single-colour blocks that look soulless. Nothing the camera can read is "background".

Useful techniques:
- **Stone and brick as real blocks** merged into one mesh, vertex colour per block, lighter worn edges, a dark mortar shell behind them: joints get depth and shadow without normal maps.
- **Large terrains:** one height function and one shader for near and far meshes (no visible seam); patterns shared by JS and GLSL live in a data texture; distant lines fade by pixel size.
- **No large bare surface (1.1.1).** One material without a break (a wall, a pyramid face, a podium front, sand, water, a floor, a lawn, a big sign board) fills **at most 2 of the 9 grid cells** above the caption band (~25 % of the frame; `checks.md` "large surface"). Texture, block joints and plank lines do not count as a break: a close pyramid reads as a brown wall however fine its bricks are. Fix it with things that have shadows and meaning (mowed stripes, a fence, steps, bushes, a path, flowers, a cart, a person at work, a shadow from something outside the frame) or with the camera (step back, lower or raise it so the surface takes less of the frame), not with a texture.
- **Exteriors need a sky with clouds** (`light-and-grade.md` §8): the sky is the largest single area of most exteriors, so a clear one is the biggest bare surface of all.
- **Vegetation:** alpha cards with corrected mip edges (transparent pixels get the average colour, or edges turn dark).
- A world copied from an earlier episode: list all its distant backdrops before changing anything; an old horizon ring can cause a "glitch" far from what you edit.

## 8. Other asset sources

| source | use for | note |
|---|---|---|
| **code (three.js)** | everything that animates, carries text, or must match the look; hero assets | the default |
| **CC0 stylised packs** (licence checked per download) | furniture, houses, vehicles, plants as a base | always recolour to the look card, simplify, add the channel's materials |
| **Blender** (optional) | a one-off complex model exported as GLB | never for rendering: it is ~200× slower and farther from this look |
| **AI 3D generators** | a rare complex prop | paid: only with an estimate and a yes; decimate and recolour |

## 9. Packs

After Gate C, move reusable worlds, props and character designs to `packs/<world>/` with a one-line API note each. Choose next topics so a video reuses a pack and adds 2–3 new hero assets: the first video in a world is expensive, the next ones are cheaper and better. Reusing an approved asset (a car rescaled into a taxi, wheels and extras swapped) costs a fraction of a new one.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
