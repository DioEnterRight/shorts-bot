# Character design — one look for every video (both languages)

Reference: the English reels (Ricks Clips family + the EN1 coaster). Measured ranges: `library/style_spec.json`.
Rule zero: ONE character design. A story changes only clothes and accessories (`cast[].costume`), never the body or face.

## The design
- **Flat 2D drawings standing in a lit 3D world.** Characters use flat fills (`MeshBasicMaterial`, no smooth shading)
  with a dark plum ink outline (#24152a); the sets are lit and shaded. Like the references, the paint takes the set's
  light colour (`look.ts CHAR_TINT`: warm at golden hour, blue-violet at night) and ONE hard cel shadow band away from
  the key light (`CHAR_SHADE`) — it stays a drawing that belongs to the scene, never a glowing cut-out. Characters always present to the camera (yaw is limited).
- **Head:** a big near-white ball (head diameter ≈ 0.33-0.40 of the body height), no nose.
- **Face** (painted decal, `face3d.ts`): small dark dot/line eyes, short THICK brows that carry the emotion, a simple
  mouth (line, smile arc, toothy grin, open D). 30 expressions in `FACE3`. Wide white eyes only for shock.
- **Body:** bean/egg with clothes painted on it; thin ink-coloured stick limbs, small ball hands (≈1.6× the limb
  thickness), small shoes. Hats sit above the brows (the eyes always show). Moustaches ≈ a third of the face width.
- **Motion:** gestures ease in with a small overshoot and settle; the head follows the body ~0.1 s late; idle
  characters breathe and shift weight; actions cross-fade over 1/3 s; walkers' stride grows with their speed.
- **Costume options** (`registerLook` / plan `costumes`): outfit (suit, vest, overalls, dress, kid, kurta, saree, shirt,
  hustle), hat (fedora, cloche, cap, boater, gandhi, pagdi, tophat, chef, tricorn, hardhat, bandana, beret), colours,
  apron, glasses, mustache, `mask` (robber eye mask; use a shallow hat like the beret so the mask stays visible).

## Acting (code decides, not the model)
- 52 actions (`Act3` in `rig3d.tsx`), 30 expressions (`Expr3` in `face3d.ts`).
- One held pose per beat, at most ONE change, on the action word (`tools/acting.py`).
- Lip-sync: the mouth follows the letters of the word being spoken (real word timings), closed in pauses, only for the
  quoted speaker. Stressed words get a nod and lifted brows. Listeners keep still mouths, glance and nod.

## Where the code is
| file | what |
|---|---|
| `code/src/engine/chars/charparts.ts` | the cast (`LOOKS`, `Who`), costumes (`registerLook`), body measures for sets |
| `code/src/engine/chars/rig3d.tsx` | the 3D rig: skeleton, 52 actions, flat materials, ink hulls, lip-sync, eye darts |
| `code/src/engine/chars/face3d.ts` | painted face decal: 30 expressions, mouths, brows, glasses, mustache, mask |
| `code/src/engine/chars/person.ts` | `PersonP` (a person on stage) + `seq` (action timing for stage files) |

Adding a character: one entry in `LOOKS` + its id in `Who` (charparts.ts). Check it with a still before using it.
