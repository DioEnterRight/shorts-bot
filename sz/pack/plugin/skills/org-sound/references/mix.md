# Mix tool and checks

## `tools/mix.py <slug> [--hook] [--report-only]` (write once per workspace; spec)

Inputs: `audio/vo.wav`, `timeline.json`, the music plan in `audio/KIT.md` (track, sections, `music_start`, hole, dips, level) or `audio/music_plan.json`, `audio/events.json` (+ `events_p*.json`), `audio/sfx/kit.json`, `brand/signature.wav`.

Steps:
1. Build the music bed: sections A/B with crossfade, the twist hole (volume envelope), dips, gain.
2. Place every cue: peak alignment for `hit` and `whoosh` (find the peak of the cut file once and cache it), start alignment for `bed`; per-cue gain relative to the voice; short fades on all edges (5–10 ms; beds 0.3–0.5 s).
3. Duck the music under the voice by ≤ 3 dB (sidechain envelope from the voice RMS).
4. Sum, then master to **−14 LUFS integrated, true peak ≤ −2 dBTP** (two-pass: measure with ffmpeg `loudnorm` print or pyloudnorm, apply gain, true-peak limiter).
5. `--hook` mixes only up to the end of the hook (Gate B).
6. Write `audio/mix.wav` (48 kHz stereo) and stems `qc/sfx.wav`, `qc/music.wav` for checks.

## Report and hard checks (exit non-zero on a failure)

| check | target |
|---|---|
| integrated loudness | −14 LUFS ± 0.5 |
| true peak | ≤ −2 dBTP |
| music under voice | −13 … −15 LU (whole film) |
| SFX layer in the first 5.5 s | clearly audible: about 5–6 LU under the voice, not 14 (measure `qc/sfx.wav` alone over 0–5.5 s with ebur128) |
| cues per second | ≈ 1 (warn under 0.8) |
| duplicates | 0 (content hash) |
| startle | every cue peak ≤ voice p99 peak |
| alignment | every cue within 30 ms of its word time |
| bass under the first blow | a bass hit within the first 1.8 s of the hook, if the hook has a blow |
| hole | the twist hole exists, −18 dB ± 2 |
| length | mix length = film length (last word + ~1.35 s end card) |

Also write `qc/sfx_sheet.jpg` (a still of the picture at each cue's time with the cue name; render stills with the engine) and read it cue by cue: every sound must match what is on screen.

Voice intelligibility: run the transcript check from `org-story` on `mix.wav`; similarity must stay ≥ 0.98.

## Tuning by ear (typical fixes)

| it sounds | do |
|---|---|
| empty, "the world is dead" | add beds under every place, character sounds, small events (cloth, steps, props) |
| SFX buried under music | beds and whooshes down 2–3 dB, main hits up 2–3 dB, music −1…−2 dB in busy stretches |
| the hook is weak | SFX layer up in the first 5 s, music +2 dB on the hook, a bass hit on the first blow |
| startling | the loudest cue down to the voice p99, shorter attack fade |
| music fights the voice | lower music by 1–2 dB or choose a section with fewer mids |
| vehicles inaudible | pass-bys as beds at −13…−18 dB |

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
