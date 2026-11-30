# Light, ink and grade

Target numbers come from the reference reels: `library/style_spec.json` (saturation, brightness, contrast, ink share,
stroke width, ink colour). `validate_render.py` measures every render against them.

## Rules
- One key light (sun/moon) from the front-side, same direction in every shot of a place; warm key, cool sky fill,
  a soft rim light that separates characters from the set.
- One light rig per time of day (`LOOK_LIGHTS` in `code/src/engine/look/look.ts`): day, golden, sunset, dusk, night,
  festive_night, neon_night, storm, interior, candle, indoor, workshop. Never wash the picture out (day sun is 2.7).
- Ink on every edge, one colour (#24152a), constant screen width: `code/src/engine/look/inkPass.tsx` draws silhouettes
  from depth jumps and corners from a normal pass. Flat floors and walls get no ink.
- Shadows: soft-edged sun shadows (PCSS) and a soft contact-shadow pool under every foot and object at the subject.
- Focus: depth of field keeps the subject sharp and softens the background; the ink is drawn BEFORE the blur.
- Grade: light bloom on highlights, saturation +0.24, vignette. Faces stay white and readable.
- The main story object gets the most light and detail.

## Where
| file | what |
|---|---|
| `code/src/engine/look/look.ts` | light rigs + skies per time of day, toon ramp for sets |
| `code/src/engine/look/inkPass.tsx` | `PostFX`: ink pass, depth of field, bloom, grade, vignette |
| `code/src/engine/render/Video.tsx` | lights, fog, rim light, dissolves, post effects (`REMOTION_LOOK_FX=0` turns them off for fast previews) |
