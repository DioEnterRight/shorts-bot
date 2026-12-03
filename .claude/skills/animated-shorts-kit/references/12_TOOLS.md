# Tools and packs that can make the videos better (checked 2026-12-01)

Everything here is free. Nothing below is installed yet unless marked **in use**. Test each one with stills against
`library/style_spec.json` before it goes into the daily bot.

## In use
| tool | what it does for us |
|---|---|
| Remotion Agent Skills (official) **in use** | Remotion's own best practices for any AI editing `code/`: `.claude/skills/remotion-*` (update: `npx skills update`) |
| `postprocessing` (pmndrs) **in use** | ink pass, normal pass, depth of field, bloom, grade (`look/inkPass.tsx`) |
| `@react-three/drei` v9 **in use** | `ContactShadows` (soft pool under every foot and object at the subject), `render/Video.tsx`. Never `SoftShadows`: its shader patch breaks three 0.187 (M57) |
| Poppins ExtraBold (OFL) **in use** | end-card text (`toon2d/fonts`) |
| KayKit packs (CC0) **in use** | 324 props in `code/public/models` (furniture, restaurant, dungeon, city) |
| TinySoundFont + GeneralUser GS **in use** | original music bed per video (`channels/*/tools/compose_bed.py`) |
| AI4Bharat Indic-TTS **in use** | native Hindi voice with real letter timings (`channels/hindi/tools/voice_indic.py`) |

## Worth trying next
| tool | why | how |
|---|---|---|
| `@react-three/drei` `Environment` + `Lightformer` | image-based fill light | only helps if the sets move off `MeshToonMaterial` (toon materials ignore environment maps) |
| Quaternius packs (CC0: Medieval Village MegaKit, Fantasy Props MegaKit, Stylized Nature MegaKit, furniture) | many more low-poly props and buildings in glTF to fill places | download glTF, add to `public/models/<pack>`, list in `MODELS.md` |
| Kenney packs (CC0: Retro Urban Kit, Fantasy Town Kit, City kits) | modular city blocks and shop fronts for fuller streets | itch.io / kenney.nl downloads (the GitHub starter kit has only 15 small city models) |
| Sarvam Bulbul v3 (paid after free credits, ~₹30 / 10k characters) | very natural Hindi/Hinglish voice with code-switching | optional voice engine; it needs word timings for captions and lip-sync |
| Gemini (AI Studio key) | director / judge model; Neon is paid-only, Hydrogen has a free tier | the free models already follow 11_MISTAKES.md; check your limits on the AI Studio rate-limit page |

Do not add: N8AO (crashed with our three.js build), the merged `@react-three/postprocessing` composer (erased the ink).
- `code/src/engine/tools/measure_ref.py <video> out.json` — measures any Short (ours or a new reference) the way
  `00_MASTER_SKILL.md` section 1 was measured: captions (position, size, words), edits, camera speed, brightness,
  saturation, loudness.

## Engine gotchas (for whoever edits `code/src/engine`; kept out of 11_MISTAKES, which the director and judge read)
- A patched toon shader (onBeforeCompile) failed with `'#' : invalid character` and the mesh vanished silently:
  text prepended to a three.js shader must END with a newline, or the next `#define` lands mid-line. Remotion does
  not forward page console logs; render with `--log=verbose` and grep `Compiler log`, and look at the still.
- Light shafts got ink outlines although they were registered to skip the ink pass: a `useEffect` registers after
  Remotion already drew the frame. Register in a ref callback (commit phase), like the cards; check the still WITH post FX.
- Never build a canvas texture at module load in engine files: the gates (`check/gates.ts`) import them under Node, where
  `document` does not exist. Create materials/textures lazily on first draw.
