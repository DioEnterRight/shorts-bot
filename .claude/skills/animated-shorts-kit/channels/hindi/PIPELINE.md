# Pipeline — one Hindi video, step by step (contracts)
Every model step = one packet (`tools/packet.py`) → one JSON → `tools/validate.py`. Errors go back through the
`repair` packet (≤ 3 rounds per step), then one class up (small free → strong free → Claude). Every code step is
deterministic. Paths below are relative to this skill folder.

| # | step | who | input → output | command | check |
|---|---|---|---|---|---|
| 0 | language | upstream router (audience activity; only hi/en) | — | this skill runs only for `hi` | — |
| 1 | ideas | model | past titles → `ideas.json` (exactly 6 pitches) | `packet.py ideas --ref R1 --input past.txt` | `validate.py ideas` |
| 2 | reference | code (or human `--ref`) | picked pitch → R1/R2/R3/R5 | `select_reference.py ideas.json` | — |
| 3 | plan | model | pitch → `plan.json` (beats, seconds, full ledger) | `packet.py plan --ref Rx --input pick.json` | schema + ledger via step 5 |
| 4 | lines | model, beat chunks of ~8 | plan + previous beats → `{"scenes"}` per chunk | `packet.py lines --ref Rx --beats 1-8 --input plan_and_prev.json` | `assemble.py` then `validate.py script --stage story` |
| 5 | dress | model, beat chunks | script → overlays, acting, sfx | `packet.py dress --ref Rx --beats 1-8 --input script.json` | `validate.py script` |
| 6 | voice | code | script → `voice.wav` + `words.json` | edge-tts hi-IN-MadhurNeural (WordBoundary) or `voice_kokoro.py --match-ref` | `validate.py words` |
| 7 | timeline | code | script + words → `timeline.json` (frames) | `timeline.py script.json words.json timeline.json` | `validate.py timeline` |
| 8 | picture | engine | timeline → video | 3D engine renders shots/camera/acting; `render.py --layer-only` = captions + overlays + brand layer to composite; `render.py` alone = full 2D animatic | contact sheets |
| 9 | sound | code | timeline + voice → `mix.wav` −14 LUFS | `mix.py timeline.json voice.wav mix.wav --bed <licensed track> --outro outro.wav` | ebur128, silence |
| 10 | post text | model | script → `publish.json` | `packet.py publish --ref Rx --input script.json` | `validate.py publish --script` |
| 11 | QC | model (vision) + code | contact sheets + checks → `judge.json` | `packet.py judge --ref Rx --input checks.txt` | `validate.py judge` |
| 12 | deliver | pipeline | mp4 + publish.json | — | ship only if verdict = ship |

## Why the steps are split this way
- Free models fail when one prompt asks for story, Hindi narration, Roman captions, money, overlays and acting at once.
  Plan (money first) → lines (words) → dress (graphics) → code (timing) gives each call one job and a hard check.
- Timing is never a model's job: `timeline.py` places every cut, caption word, overlay entrance and sound to the frame
  from the real voice timings and the chosen reference's measured rhythm (shot median/min/max, transition type,
  caption style, enter animations, bed level).
- Continuity across calls: the plan fixes cast, sets, numbers and slots; each lines/dress chunk receives the plan and
  the beats before it; `assemble.py` refuses a chunk that changes a beat's slot or set.

## Low-context models (8–16k)
Use chunks of 6 beats for lines/dress. A packet is ~5.5–6.5k tokens (Devanagari is token-heavy); output ~1.5k. Nothing
is dropped: the Roman lock, voice-line rule, reference numbers and rhythm are in every packet.

## Text-only chat models
Paste the packet, paste the reply into a file, run the validator. Same results, no API needed.

## The voice (the "spelled-out English word" bug)
The voice gets `tts_text(line)`: Devanagari only (English loan words written as spoken: मशीन), ₹ → "रुपये" (espeak drops
₹), no decimals or symbols. `voice_kokoro.py` stops if any English phonemes appear. Measured: Kokoro hm_omega speaks
2.41 words/s at speed 1.0; `--match-ref` re-speaks at the speed that hits the reference (R1 2.78 → speed 1.228 → 2.77).
