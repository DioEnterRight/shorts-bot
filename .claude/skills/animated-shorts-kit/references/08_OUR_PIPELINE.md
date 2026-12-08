# Our pipeline — the kit inside shorts-bot
Repo `DioEnterRight/shorts-bot`. Channel **Cons & Coins** (money, scams, heists, business, psychology), 3 Shorts a
slot of config.yaml `schedule:` (now: every hour from 00:30, English, 09:30 Hindi/Hinglish, India time). 100 % cloud: GitHub Actions makes, renders and posts; no local machine needed.

## Who does what
| step | who | where |
|---|---|---|
| idea (8 pitches, web research, no repeats) | Claude (`claude:` in config.yaml) | `pipeline/ideas.py`, `prompts/ideas.md` (quotes 02) |
| story variants (perspective, structure, hook, tone, ending; each idea picks one id per axis from a short least-recently-used list; code rejects unknown / unfit ids; the script gets only the chosen how + picture) | code | `pipeline/variants.py`, `channels/<lang>/profiles/variants.json` |
| script + fact-check | Claude | `pipeline/brain.py`, `prompts/script.md` (quotes 02) |
| voice + word timings | Gemini Flash TTS (one request, cut back into lines at the pauses that fit each line's share of the words; word times estimated; a line off its share = fallback), else edge-tts (real word timings), else Kokoro | `pipeline/voice.py`, `pipeline/gemini_tts.py` |
| timeline.ts | code (kit `timeline.py`) | `pipeline/studio.py` |
| shot plan (director) | FreeLLMAPI free model (`studio.director`), Claude when it is not running | `09_PLAN_FORMAT.md` |
| repairs, cheapest first | 1. `plan.py` normalizer fixes mistakes 2. `studio.autofix` climbs camera variations (a hidden subject by what hides it: behind a wall = smaller size / wider lens, behind a low prop = look over it) / moves people / frames the person of an insert next to an empty frame (no model) 3. glitches of <= `waive_max` checked frames are waived in GATE_WAIVERS with a reason 4. the director gets what is left (`repair_rounds`) 5. Claude `rescue_model` takes over (`rescue_rounds`) 6. only then the 2D engine | `pipeline/studio.py` |
| compile + gates | code (`plan.py`, kit `gates.ts`) | `code/src/engine/` |
| preview, contact sheets, judge, one fix round | Remotion + `sheet.py` + the director's model (FreeLLMAPI vision or Claude) | `10_JUDGE.md` |
| Hindi captions | Claude writes a Roman Hinglish `caption` per line; the studio lays it on the voice timings | `prompts/lang_hi.md` |
| final render 1080x1920 + sound -14 LUFS | Remotion (CPU WebGL), or Blender EEVEE for the lit 3D world when `studio.renderer: blender` (the kit's cards, ink, bloom, grade, captions stay on top) + `pipeline/sound.py` | `pipeline/farm.py`, `pipeline/blender_render.py` |
| emergency: anything above fails | the old flat 2D engine | `toon2d/`, `pipeline/toon2d.py` |
| queue + post | GitHub Releases, Instagram + YouTube APIs | `pipeline/publish.py` |

## The daily run (`.github/workflows/make-video.yml`)
1. Hourly: one video for the next upload slot not yet covered by the queue (`pipeline/schedule.py`, `make_ahead`); theme from
   `themes` (explainer ~80 %, story ~20 %).
2. Idea → script (11-16 beats, 45-65 s; words = target_seconds x languages.<code>.words_per_second) → voice.
3. `studio.make()`: timeline → director plan → normalize + compile → gates → autofix → (director / Claude rescue rounds) → preview → contact sheets → judge →
   maybe v2 → best version → final render → mix. Every version lands in `out/<video>/versions/vN/`
   (plan.json, gates.txt, judge.json, sheet_*.jpg, preview.mp4, rounds/round_NN.json = every director round with its
   fixes and gate failures) and they are uploaded as the run's `versions` artifact, even when the build fails.
4. QC (`pipeline/qc.py`), GitHub Release, history saved. `post-video.yml` runs on the slot minutes and posts a slot's video
   when its time comes (up to 3 h late; with nothing ready it waits 45 min for the running Make), tying the video to the slot so retries never double-post.

Render cost (measured, 2 CPUs): preview ~0.3 s/frame, full HD ~0.75 s/frame → a 55 s Short ≈ 10 min preview + 20 min final.
Blender final (`studio.renderer: blender`, the default since 12-04; render farm only): each of `blender_chunks` jobs runs a scene dump (Remotion,
`REMOTION_SCENE_DUMP=1` → `f<frame>.glb/.json`), Blender 4.5 EEVEE from the bpy wheel (`tools/blender_look.py --seq` →
`f<frame>.exr`, 12-24 s/frame at 4 spp on a runner; a 60 s video = 12 jobs, ~100-107 min) and the normal Remotion pass with
`REMOTION_BLENDER_URL` (`engine/render/blenderFrame.tsx` swaps the world colour right after the RenderPass). Then
`blender_render.check` compares the joined video with the best version's Remotion preview (lowest SSIM, a frame every 2 s,
floor `blender_guard_ssim`) and prints a side-by-side JPEG as base64 in the Make log (`BLENDER CHECK JPEG BASE64 BEGIN/END`).
Any failure, or a failed check (black, upside down, broken; colour drift is not gated) → the whole video is rendered again with
Remotion (one look per video). Videos over `blender_max_seconds` (70) go to Remotion from the start (a chunk job would
pass its time limit). Preview + judge stay Remotion. Make's `renderer` input overrides it for one run.
Tokens: Claude for idea (backlog reused) + script + director (one tool-free call with our own system prompt); judge on a
free FreeLLMAPI vision model. `studio.director: freellm` moves directing to free models too, see GUIDE.md §5.

## Config (`config.yaml`)
`schedule` (one line per daily upload: time + language), `video.target_seconds` (45-65), `languages.*.words_per_second` (kit pace), `studio` (director, repair_rounds, judge,
good_enough, sfx_db, render_timeout_minutes, render_chunks, renderer + blender_*), `freellm` (models, caps), `toon2d` (emergency only).

## Working by hand (Claude Code)
- Test the whole chain offline: `python -m pipeline.produce --test` (sample script + `prompts/sample_plan.json`).
- One video by hand: put `timeline.ts` in `code/src/videos/<id>/` (timeline.py), write `plan.json`, then
  `python3 code/src/engine/tools/plan.py plan.json code/src/videos/<id>`, `VIDEO=<id> npm run gates`, `VIDEO=<id> npm run preview`.
- Improve the engine, not one video: new spots go in `library/environments/spots.json` (check them with a still),
  new solids in `kits/*/…Data.ts`, new places in `library/environments/places.json` (+ `things.json` props), new props via
  KayKit models, new characters in `charparts.ts` (`LOOKS` + `Who`).
  The plan compiler reads actions, characters and expressions straight from the engine's types.
- Tests: `python -m pytest -q -m "not slow"` (seconds). `-m slow` = gates + full offline render.
- Never post, push or touch `data/` while testing.

## Channel packs and the mistakes list
- `channels/english/` and `channels/hindi/`: the Cons & Coins production packs (reference-measured timing, captions,
  pop-ups, speech bubbles, end card, voice, music, validators, prompts for free models). They render through
  `code/src/engine/tools/skill_render.py` and are checked by `validate_render.py` (safe zone, faces, bubbles, crowd,
  story vs picture, style, cuts, audio).
- `references/11_MISTAKES.md`: every mistake made so far (Claude's and the free models'). `pipeline/studio.py` puts it
  at the top of the director's brief and makes the judge check it first; a hit caps the judge's score at 4.
  The channel packs carry identical copies (`tests/test_mistakes.py` keeps them equal).

## Rules that stay
Original stories and characters only, no real living people as targets, no logos/brands, facts checked, money talk is
education not advice. The user is the final judge.

## Reel look wiring (2026-12-05, skill side done; pipeline side TODO, owner rule "skill only" for now)
- Skill side: plan `"style": "reel"` → look.ts `STYLE` → no world ink, Blender library models PBR-lite, things drawn by
  their Blender variant (`look/style.ts`, `inkPass.tsx`, `Model.tsx`, `things.tsx`); library in `blender/` +
  `library/assets/`; skills in `brains/`.
- Pipeline TODO: (1) `brain.py`: when the free models answer, add `brains/free-<lang>` packets `reel_script` /
  `reel_director` / `reel_menu` / `reel_check` to the script + director prompts; when Claude answers, the
  `brains/claude-<lang>` packets (load with `languages.PACKET`). (2) `config.yaml` switch `studio.style: reel` that
  makes the director brief ask for `"style": "reel"`. (3) DONE 2026-12-08: `tools/blender_look.py --shade auto` (the farm's
  default) reads the dump's `style`: reel -> pbr (materials as the kit made them, clearcoat kept) + the plan's HDRI
  turned onto the key light; kit -> toon. Proof: 3 frames, SSIM vs Remotion 0.90-0.92 (toon 0.86-0.90). (4) `MODELS.md` stays the
  director's model menu; the reel menus live in the brains packets, not in MODELS.md (prompt size).


## Reel SFX library (2026-12-06, skill only)
`library/sfx/` = 19 CC0 Kenney sounds (SFX.md), one WAV per sfx event name (boom thud pop ding tick step cash + explosion metal door engine thruster laser page cloth click confirm error knife). TODO (repo): pipeline/sound.py `A.SFX[name]` -> use `library/sfx/<name>.wav` when present, synth otherwise.

Skill videos do not write plans by hand: `code/src/engine/tools/skill_render.py` builds them from a skill's timeline.json,
`acting.py` decides acting, `solve.py` repairs framing (same rules as pipeline/studio.py). Plan `captions: false` = a skill
composites its own caption layer.

Moving parts and made models (owner rule 2026-12-06, `blender/PARTS.md`): props `act` compiles to Model.tsx pose keyframes;
props `make` is a clamped primitive spec (plan.py `made_spec`; Claude up to 160 shapes / 12 parts, free models 48 / 6). Every
library miss is appended FIRST to `data/missing_models.jsonl` (bot; saved by tools/save_state.sh) or
`library/assets/MISSING.jsonl` (plan.py run by hand), then the model may be made; made specs are kept in `data/made_models/`
(bot) or `library/assets/made/` and reused by name `made/<id>`. Review the log to promote frequent misses into a real
Blender generator (blender/gen_*.py, with parts and interior).
