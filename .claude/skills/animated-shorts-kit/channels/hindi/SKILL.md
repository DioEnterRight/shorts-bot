---
name: cons-coins-hindi
description: Makes one Cons & Coins Hindi "X Wala" business-kahani Short (Roman Hinglish on screen, Devanagari-only voice) from reference profiles R1/R2/R3/R5, in small validated steps any model (free or Claude) can run. Use when the language router picks hi.
---

# Cons & Coins — Hindi skill

One video = a chain of small model steps and deterministic code steps. A model never sees more than one
packet; code decides every frame. Full step table: `PIPELINE.md`. Design: `ARCHITECTURE.md`.

## Hard rules (validator-enforced)
1. **Roman Hinglish is locked** for captions, overlays, title, caption, hashtags. There is no Devanagari screen
   mode anywhere (config, CLI, schema, example). `validate.py --screen-script` exits 2.
2. **Voice line is Devanagari only.** English loanwords are written as said: मशीन, सप्लाई, प्रॉफिट. No Latin
   letters, no ₹, no digits with decimals. `tools/tts_text.py` turns ₹48,000 → "48000 रुपये", % → प्रतिशत.
   This is what stops the DiosStories bug (Hindi TTS spelling English words out letter by letter).
   `voice_kokoro.py` aborts if Kokoro emits an `(en)` phoneme switch.
3. **Caption = the voice line, word by word**, in Roman. `translit.py` aligns the two; dropped, added or
   reordered words fail.
4. **Every spoken rupee amount is a ledger number.** Revenue = qty × unit price, seller is the hero; net =
   revenue − cost − loan repayment; stock adds up.
5. **Pacing follows the chosen reference**: length ±15 % of its duration, hook ≤ its hook + 1.5 s, shot median
   ±25 %, shots within its min/max, hard cuts only (R5 also allows whips).
6. Nothing from the references is reused: names, products, phrases (list in `profiles.json`
   `contamination_forbidden`). Their defects (`weak_spots_never_copy`) are never copied.

## References
| id | ref | family | length | hook | words/s | shots (median) |
|---|---|---|---|---|---|---|
| R1 | Nariyal Wala | hi_card | 85.2 s | 7.5 s | 2.78 | 20 (3.8 s) |
| R2 | Rakh Wala | hi_card | 89.2 s | 9.5 s | 2.84 | 28 (3.0 s) |
| R3 | Shuttering Wala | hi_card | 99.0 s | 8.7 s | 2.97 | 33 (3.27 s) |
| R5 | Gende Wala | hi_headline | 128.2 s | 4.5 s | 2.80 | 38 (3.08 s) |

`tools/select_reference.py ideas.json` picks one (or pass `--ref`). Timestamped production blueprints:
`blueprints/R*.json`. Measurements and how they were taken: `evidence/INDEX.md`.

## Run it (from this folder)
```bash
python3 tools/packet.py ideas --ref R1 --input past_titles.txt > p.md     # send p.md to the model
python3 tools/autofix.py ideas reply.txt --out ideas.json && python3 tools/validate.py ideas ideas.json
python3 tools/select_reference.py ideas.json
python3 tools/packet.py plan  --ref R1 --input pick.json                   # -> plan.json
python3 tools/packet.py lines --ref R1 --beats 1-8 --input plan_prev.json  # chunks -> assemble.py
python3 tools/validate.py script script.json --stage story
python3 tools/packet.py dress --ref R1 --beats 1-8 --input script.json
python3 tools/validate.py script script.json
python3 tools/voice_indic.py script.json out/ --model-dir <indic-tts dir> --match-ref   # native Hindi, real word timings (or edge-tts Madhur)
python3 tools/timeline.py script.json out/words.json out/timeline.json && python3 tools/validate.py timeline out/timeline.json --script script.json
python3 tools/render.py out/timeline.json script.json out/layer.mov --layer-only --faces out/kit/faces.json   # pop-ups avoid faces
python3 tools/compose_bed.py out/timeline.json out/bed.wav --sf2 GeneralUser-GS.sf2 --mood upbeat   # original music, real instruments
python3 tools/mix.py out/timeline.json out/voice.wav out/mix.wav --bed out/bed.wav --outro out/outro.wav
python3 tools/packet.py publish --ref R1 --input script.json && python3 tools/validate.py publish publish.json --script script.json
python3 tools/test_skill.py
```
Every model reply goes through `tools/autofix.py <kind> reply.txt --out x.json` first (extracts the JSON, fixes enums,
word refs, emphasis, stray actors, unknown sounds, diacritics, over-long overlay text; prints FIX lines), THEN the
validator. Only what is left → `packet.py repair` with the error list (≤ 3 rounds), then escalate one model class.

## Story variants (`profiles/variants.json`)
Many ways to tell a story, each used only where it fits: perspective (whose eyes), structure (beat order), hook,
tone (+ music mood) and ending, every entry with use_when / not_when / fit (idea categories). The bot
(`pipeline/variants.py`) offers a short least-recently-used list per axis, each idea picks one id per axis, code
swaps unknown or unfit picks, and the script writer gets only the chosen entries. `"staple": true` marks the
signature hi_card entries (hero_hustler, hi_card_result_first, result_rupee, moral_banner): they rest 2 videos, the
rest 6, so the channel keeps its format without repeating one recipe. Perspective is framing only:
never invent quotes or thoughts for real people. Add a variant = add an entry (unique id, use_when, not_when, fit).

## Picture (3D)
Look target: `../../references/13_REFERENCE_BLUEPRINT.md` §9 (R1-R36, measured on the reference Shorts); the director gets its camera/world subset automatically. Visual rules only (camera, light, world, characters); story, pacing and overlays stay with this skill's R1-R5 references.

The kit renders the real 3D picture from `timeline.json` (Indian places: bazaar, kirana inside, ghar ka hall, rasoi,
sarkari daftar, school, clinic, bank branch, halwai, railway platform, chai tapri, city road, ghat, chhat, park; the
named place is the place we see, indoors = the INSIDE room; brown-faced Indian cast, light per shot,
hard cuts, props from each beat's `props` or its `visual` text); the gates + solver fix framing with no model call:
```bash
python3 <kit>/code/src/engine/tools/skill_render.py out/timeline.json script.json out/ --layer out/layer.mov --audio out/mix.wav [--full]
```
`<kit>` = `.claude/skills/animated-shorts-kit`. Output `out/video.mp4` (picture + Roman caption layer + mix).

## Install
Copy `cons-coins-hindi/` into `.claude/skills/`. Python 3.10+. Optional: `kokoro_onnx`, `soundfile`, `numpy`,
`Pillow` (render/cast), ffmpeg. No repo files are changed by this skill. See `ENGINE_GAPS.md` for what the
engine still has to do.

Docs: `PIPELINE.md` (steps), `ARCHITECTURE.md`, `ENGINE_GAPS.md`, `TESTING.md`, `evidence/INDEX.md`.

Acting is code-owned (one held pose, ≤ 1 change on the action word, mouths only for quoted speakers): `ACTING.md`.
One character design for both skills; a story's theme changes only clothes/accessories (`cast[].costume`).

## v3 assets (all free, fetched once)
- Hindi voice: AI4Bharat Indic-TTS `hi.zip` (github.com/AI4Bharat/Indic-TTS releases) + `pip install "coqui-tts[codec]"`.
  Kokoro is no longer used for Hindi. Numbers are spoken in Hindi words (`hindi_numbers.py`); captions keep numerals.
- Music: GeneralUser GS soundfont (github.com/mrbumpy409/GeneralUser-GS) + `pip install --no-deps tinysoundfont mido`.

## Spec gates (SHORTS-BOT master spec) — see `ROOT_CAUSES.md`
- End card: `script.comment_hook` (the story's own question) -> `timeline.outro.hook`; `tools/outro.py` draws it with like
  & follow @consandcoins / @outrichguy and the outrichguy.com card (4 s, sequenced). Voice it with `--outro-from out/timeline.json`.
- Screen: `tools/face_avoid.py` keeps every overlay in x 0.10-0.90 W, y 0.15-0.85 H, off faces, and anchors bubbles to
  the speaker per frame (needs `--faces out/kit/faces.json`).
- Sound: `tools/mix.py` ducks the music 22 dB under speech (12 dB in gaps); `python3 tools/validate_audio.py out/mix.wav`
  checks the exported file (20-25 dB, no clipping).
- Names: the hero is introduced "Name the Role"; `validate.py script` enforces it.
- After the render: `python3 <kit>/code/src/engine/tools/validate_render.py out/ --skill . --script out/script.json --id <video id>`
  (safe zone, faces, bubbles, crowd collisions, story vs picture, style, cuts sheet, audio). A video is done only on PASS.
