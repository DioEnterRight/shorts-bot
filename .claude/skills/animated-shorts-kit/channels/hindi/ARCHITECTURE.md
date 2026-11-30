# Architecture

## One authority
`profiles/profiles.json` holds every number and list (channel, TTS, families, references R1–R5, library of sets,
roles, lights, shots, moves, animation keys, overlay limits, sfx, publish rules, QC weights). Tools and prompts
read it; nothing is hard-coded twice. Prose rules live in `profiles/style.md` as `<!-- packet:NAME -->` blocks.

## Packets, not a giant prompt
`tools/packet.py TASK --ref Rx` assembles a self-contained prompt: task template (`prompts/`), only the style
blocks that task needs, the reference profile, its blueprint, the library ids, the JSON schema, one gold
example and the input. Typical size 5–10k tokens, so 8k–32k context free models work. There is no "lite" mode
that drops rules; long scripts are split into beat chunks instead (`--beats 1-8`), and each chunk sees the plan
plus previous beats, so continuity holds.

## Model chooses what, code decides when
Models write beats (line, Roman caption, visual, set, light, people, shot, move, overlays at words, acting,
sfx). Code turns that into frames: `voice_kokoro.py`/edge-tts gives word times, `timeline.py` builds a
frame-accurate EDL (shots cut on words and split at the reference median, camera keys, 1–5-word karaoke
caption chunks with 2-frame crossfade, overlays entering on their word with the measured 4-frame pop
0.75→0.9→1.06→1.0, acting, sfx, music cues, outro). Models never write timestamps.

## Validation at every stage
| artifact | checks |
|---|---|
| ideas | exactly 6 pitches, pick 0–5, no reference reuse |
| plan/script (story) | slots and order, beat words, length/hook vs reference, Roman lock, Devanagari-only line, tts_text clean, caption alignment, full ledger, originality |
| script (dressed) | overlays (kind per family, text limits, on a word), lights in the reference palette, acting people in shot, sfx names, disclaimer |
| words | beat count, word count per beat, silence ≤ 0.3 s |
| timeline | pace, shot contiguity, min/max/median vs reference, transitions, caption chunk sizes, music at frame 0 |
| publish / judge | Roman only, brand line, hashtags; judge total = sum, verdict thresholds (ship ≥ 80, fix ≥ 65) |

## Model ladder
Same packets for every model. Small free model → stronger free model → Claude, escalating only after 3
failed repair rounds on one step. Claude needs nothing extra; it just passes on the first round more often.

## Language router (future, not built)
Upstream decides hi or en by which audience is active now; only these two languages. This skill runs only for
`hi`; `cons-coins-english` runs for `en`. Nothing in this skill picks the language.
