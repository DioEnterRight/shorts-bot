# Final polish

Run the polish pass on every assembled shot before showing it, and report each item with enlarged character crops on the sheet. Polish is subtle: if a frame looks "processed", back off.

## The pass

1. **Characters take the scene's light:** shade on the far side, rim toward the sun, cast shadow of their shape, darker in a building's shadow, head never brighter than the clouds.
2. **Motion blur** on fast things and camera moves (adaptive subframes); no copies.
3. **Depth of field is already in every shot** (planned per sentence in the camera plan, `camera.md` §3b, built with `focusTrack` from the first animatic on). Polish only checks it: the subject of each sentence is sharp, pulls land on their words, the soft foreground layer is there, the blur stays moderate (`FOCUS` presets, about 1–4.5 px). `render.mjs --camcheck` shows DOF on in every sample except the listed `noDof` spans.
4. **Expressions on words**, blinks, eyes following the action; listeners react; idle life on.
5. **Smooth acting:** spring transitions, no snaps; the 6 fps strip shows no snap.
6. **Grade numbers met** (`light-and-grade.md` §5) and subtle polish keys (clarity, glow, halation, split, AO).
7. **Contact shadows** under vehicles and heavy props; nothing floats; feet planted.
8. **Weathering layer** on all assets; no clean single-colour blocks the camera can read.
9. **Captions** in the band, nothing important under them; first 3 s only captions.
10. **Side-by-side board** with the style anchor: sky depth, black point, saturation, character tone, material feel.
11. **Phone view** of key stills (crop + UI zones).

## Typical last-mile fixes

| looks | fix |
|---|---|
| characters pasted on | match their key/ambient to the state; add contact shadow; darken in building shadow |
| outlines of characters greyish or glowing | the post mask is missing: no AO, bloom or sharpening on figures |
| milky far plane | less haze near the horizon, more saturation in the mid-ground |
| everything equally sharp | a focus track on every shot (`camera.md` §3b): subject sharp, pull on the word, a soft foreground object near the lens; `--camcheck` must show DOF on |
| glossy plastic look | higher roughness, subtle colour variation, edge wear |
| burnt signs or faces | tone curve ≤ 1, exposure key for that shot, bloom threshold up |
| sky too plain | painted clouds with lit tops and shaded undersides; a horizon band |

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
