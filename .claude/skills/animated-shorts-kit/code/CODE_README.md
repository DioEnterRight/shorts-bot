# The studio — Three.js + @react-three/fiber + Remotion (TypeScript), Python tools

## Run it
1. Install Node.js 22 (LTS), then `npm ci` here.
2. `VIDEO=01_example npm run gates` → `npm run still` (one frame) → `npm run preview` (video). Edit live: `npm run studio`.
3. Full render on a PC: `npx remotion render src/index.ts Video out.mp4 --gl=angle` (Windows) with `VIDEO=<id>` set.
   The GitHub runner renders with CPU WebGL (`--gl=swangle`): ~0.3 s/frame preview, ~0.75 s/frame full HD on 2 CPUs.
4. `REMOTION_LOOK_FX=0` turns the post effects off for fast previews.

## Make a video
- **Shot plan (bot / any model):** `python3 src/engine/tools/plan.py plan.json src/videos/<id>` writes stage.ts, takes.ts,
  set.tsx, solids.ts, look.ts from a plan (`references/09_PLAN_FORMAT.md`).
- **Channel pack:** `python3 src/engine/tools/skill_render.py timeline.json script.json out/ --layer layer.mov --audio mix.wav`
  turns a channel timeline into a plan, repairs it with the solver, writes `faces.json` and renders.
- **Check the render:** `python3 src/engine/tools/validate_render.py out/ --skill ../channels/<lang> --script out/script.json --id <id>`.

| path | what |
|---|---|
| src/engine/chars/charparts.ts | the cast (`LOOKS`, `Who`), costumes (`registerLook`) |
| src/engine/chars/rig3d.tsx | 3D rig: 52 actions, flat 2D materials, ink hulls, lip-sync, eye darts, nods |
| src/engine/chars/face3d.ts | painted face decal: 30 expressions, mouths, brows, accessories |
| src/engine/chars/person.ts | `PersonP` + `seq` for stage files |
| src/engine/kits/places/* | data-driven places (`library/environments/places.json`), parametric props (`things.json`), crowds with free lanes |
| src/engine/kits/places/ocean.tsx | toon ocean: frame-driven waves, colour bands, foam crests (`sea` element, rivers) |
| src/engine/kits/places/fx.tsx | particles: rain / snow / dust / steam (plan beat `weather`, storm light, place `fx`), `NoInk` |
| src/engine/kits/grocery, downtown | grocery interior, 1930s street block, cars, meters, street clock |
| src/engine/kits/models/Model.tsx | KayKit CC0 models (public/models) |
| src/engine/look/look.ts | light rigs + skies per time of day, toon ramp |
| src/engine/look/inkPass.tsx | ink pass (depth + normals), depth of field, bloom, grade |
| src/engine/look/draw.ts | procedural textures (brick, tiles, signs, labels, coins, clock…) |
| src/engine/render/Video.tsx | lights, set, characters, dissolves, 2D layer + audio, post effects |
| src/engine/core/* | clock (shots/words → frames), staging (paths, cars, seats, gaze) |
| src/engine/camera/* | framing solver + continuous camera takes |
| src/engine/check/* | logic + framing checkers, hard gates, `faces.ts` (head boxes per frame), `crowd.ts` (crowd vs walls) |
| src/engine/tools/plan.py, solve.py | shot plan → story files; deterministic gate repair |
| src/engine/tools/skill_render.py, acting.py | channel timeline → plan (places, groups, objects, acting) |
| src/engine/tools/validate_render.py, measure.py | post-render gate; style measurement |
| src/engine/tools/timeline.py, sheet.py | voice → timeline, contact sheets |
