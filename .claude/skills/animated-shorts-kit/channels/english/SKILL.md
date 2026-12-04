---
name: cons-coins-english
description: Makes one Cons & Coins English story Short ("Why… / The… that…" mechanism, law or history tale ending in a "You see," reveal) from reference profiles EN1–EN5, in small validated steps any model (free or Claude) can run. Use when the language router picks en.
---

# Cons & Coins — English skill

Separate from `cons-coins-hindi`: different cast, captions, edit grammar and checks. Never mixes in the Hindi look
(no ₹, Devanagari, kurta/Indian bazaar cast). Step table: `PIPELINE.md`. Kit comparison: `KIT_DIFF.md`.
The English niche (topic menu the bot pitches from) is `NICHE.md`; the repo config holds no niche.

## Hard rules (validator-enforced)
1. True story core: the central claim cites 2 independent strong sources (museum, university, archive,
   encyclopedia, established publication); weak sources are rejected.
2. Structure per reference: hook in the ref's hook time, reveal opens with "You see," at the ref's position ±15 %,
   second person for EN3/EN5.
3. Length ±15 % of the ref's duration at its words/s. Add or cut beats; never change speech speed to fit.
4. Camera always moving (keys every beat); place/time changes need an edit; dissolves are the default edit; hard
   cuts ≤ the ref's count; a camera key with move `whip` becomes a whip edit on its word.
5. Captions 1–2 words, sentence case, hard switch. Floating overlays only for EN1; others put text in the world.
6. No reference stories, titles or phrases; banned filler phrases in `profiles.json`.

## References
| id | ref | length | words/s | "You see" | person | edits (cut/whip/dissolve) | ASL |
|---|---|---|---|---|---|---|---|
| EN1 | Roller Coaster Clack | 60.1 s | 3.26 | 78 % | third | 4/4/9 | 3.3 s |
| EN2 | Grave Bell | 59.5 s | 3.69 | 94 % | third | 1/3/7 | 5.0 s |
| EN3 | Japan Gambling Window | 45.0 s | 3.57 | 62 % | second | 2/0/11 | 3.8 s |
| EN4 | Storm Oil | 64.6 s | 3.81 | 69 % | third | 1/0/11 | 5.0 s |
| EN5 | Job Nobody Wants | 60.5 s | 3.72 | 82 % | second | 1/0/18 | 3.2 s |

## Run it (from this folder)
```bash
python3 tools/packet.py ideas --ref EN4 --input past_titles.txt > p.md && python3 tools/validate.py ideas ideas.json
python3 tools/select_reference.py ideas.json
python3 tools/packet.py script --ref EN4 --input pick.json        # -> script.json (story, facts, beats)
python3 tools/validate.py script script.json --stage story
python3 tools/packet.py direct --ref EN4 --beats 1-6 --input script.json   # camera, edits, acting, sfx per chunk
python3 tools/validate.py script script.json
python3 tools/voice_kokoro.py script.json out/ --model kokoro.onnx --voices voices.bin --match-ref   # or edge-tts en-US-AndrewNeural
python3 tools/timeline.py script.json out/words.json out/timeline.json && python3 tools/validate.py timeline out/timeline.json --script script.json
python3 tools/render_layer.py out/timeline.json out/layer.mov --layer-only --fonts FONTDIR --faces out/kit/faces.json   # pop-ups avoid faces
python3 tools/compose_bed.py out/timeline.json out/bed.wav --sf2 GeneralUser-GS.sf2 --mood mystery   # original pizzicato/clarinet story bed
python3 tools/mix.py out/timeline.json out/voice.wav out/mix.wav --bed out/bed.wav --outro out/outro.wav
python3 tools/packet.py publish --ref EN4 --input script.json && python3 tools/validate.py publish publish.json --script script.json
python3 tools/test_skill.py
```
Every model reply goes through `tools/autofix.py <kind> reply.txt --out x.json` first (JSON extraction, enums, word refs,
emphasis, stray actors, unknown sounds, over-long overlay text) THEN the validator; what is left → `packet.py repair`
(≤ 3 rounds) → next model class up. Same packets for free models and Claude.

## Story variants (`profiles/variants.json`)
Many ways to tell a story, each used only where it fits: perspective (whose eyes), structure (beat order), hook,
tone (+ music mood) and ending, every entry with use_when / not_when / fit (idea categories). The bot
(`pipeline/variants.py`) offers a short least-recently-used list per axis, each idea picks one id per axis, code
rejects unknown or unfit picks, and the script writer gets only the chosen entries. Perspective is framing only:
never invent quotes or thoughts for real people. Add a variant = add an entry (unique id, use_when, not_when, fit).

## Picture (3D)
Look target: `../../references/13_REFERENCE_BLUEPRINT.md` §9 (R1-R36, measured on the reference Shorts); the director gets its camera/world subset automatically.

```bash
python3 <kit>/code/src/engine/tools/skill_render.py out/timeline.json script.json out/ --layer out/layer.mov --audio out/mix.wav [--full]
```
`<kit>` = `.claude/skills/animated-shorts-kit`.
Kit places (downtown block, grocery, pier with roller coasters, ship deck, sea, galley, graveyard, neon street, prize hall,
alley, courtroom, factory, porch, office, bedroom, living room, kitchen, diner inside, hospital room, classroom, train
station, park, rooftop; the named place is the place we see, indoors = the INSIDE room), Western period cast, light per shot (day/golden/sunset/night/storm/
neon/candle/interior), dissolves / whips / travelling camera from the timeline; gates + solver fix framing.

## Install
Copy `cons-coins-english/` into `.claude/skills/`. Python 3.10+; optional `kokoro_onnx`, `soundfile`, `numpy`,
`Pillow`, ffmpeg, Poppins-ExtraBold.ttf (OFL). Repo untouched. Not yet tested with free models (see `TESTING.md`).

Acting is code-owned (one held pose, ≤ 1 change on the action word, mouths only for quoted speakers): `ACTING.md`.
One character design for both skills; a story's theme changes only clothes/accessories (`cast[].costume`).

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
