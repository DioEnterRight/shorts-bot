# Tempo, pauses and the word timeline

## Targets

- About **240 words per minute** after processing. Slower (~205) only for a part that explains something hard to see.
- **Pauses** go before the first word of a sentence: **0.3 s** before the decisive sentence (verdict, the blow that settles the plot), **0.25 s** before the twist, **0.2 s** before the last sentence. Set them now, with the voice, not after the picture is built.
- **Slower hook (optional):** if the hook's picture needs more time than the first sentence gives, slow only the first sentence (factor 0.82–0.92) instead of compressing the camera. It costs no new take.
- Every other silence capped at ~0.12 s.

## `tools/vo.py` (write it once per workspace; spec)

```
python tools/vo.py <slug> [--wpm 240] [--pauses "i:0.3,j:0.25,k:0.2"] [--head "<last word index of sentence 1>:0.86"] [--words] [--test]
```
- Inputs: `audio/vo/take_vN.mp3`, `lines.json`.
- `--words` prints the indexed word list (index = position after splitting all `lines.json` texts on spaces, from 0) so pauses can be chosen by index.
- Steps:
  1. Word timestamps of the take: from the ElevenLabs connector's transcription (per-word start/end seconds, small cost; estimate first) **or** local Whisper (`mlx-whisper` on Apple silicon, `faster-whisper` elsewhere) with word timestamps.
  2. Align the transcript words to the `lines.json` words (sequence alignment on normalised words: lower case, punctuation stripped, numbers normalised).
  3. Trim silence at the start and end; cap every silence at ~0.12 s; insert the designated pauses; optional slower head.
  4. Time-stretch with ffmpeg `atempo` (pitch kept) so the speech rate hits the target; cut only inside silence with 10 ms fades. Silence detection threshold around −50 dBFS, **not higher**: a quiet last word must not be cut as "silence".
  5. Recompute all word times.
- Outputs: `audio/vo.wav` (48 kHz mono or stereo) and `timeline.json` (copy it into the episode's engine folder; the engine reads exactly this format, `line` = the id of the word's line):
  ```json
  { "dur": 58.42, "lines": [{ "id": "l1", "text": "…" }], "words": [{ "i": 0, "w": "A", "t0": 0.00, "t1": 0.08, "line": "l1" }] }
  ```
- `dur` is the length of the voice-over. The film ends 0.2 s after the last word; for a longer film (music or a held picture after the punchline) add `"film_dur": <seconds>` to `timeline.json` (1.2). The engine reads `film_dur`, never `dur`, for the film length.
- `--test` writes `audio/vo_test.wav` only (for the user to listen to before picture).

## Checks (hard: stop and report if one fails)

1. **Transcript check:** transcribe `vo.wav` again, compare the normalised word sequence with `lines.json`. Similarity must be **≥ 0.99**, and **print every differing word anyway**: a lost or swallowed word can still score 0.998. Listen to each difference before deciding on a pickup.
2. **Level per sentence:** RMS of each sentence vs the whole; flag sentences more than 6 dB under or 4 dB over, and very breathy ones (low voiced share). Fix with per-sentence gain or a pickup.
3. **Length:** `dur` within the design's target; seconds from the payoff word to the end ≤ 5.
4. **Rate:** measured words per minute 230–250 (or the design's choice).

Write the result line into `STATUS.md` ("voice take v1, timeline ok, similarity 0.997, 2 differences read: …").

## Using the timeline everywhere

All later steps use the helpers in the episode's `core/layout.js` (`org-visual` → `references/engine.md` §4): `T(i)` start of word i, `T1(i)` end, `LINE(n)` index of the first word of line n (`l1` = 1), `TL_(n)` / `TLE(n)` start and end of line n, `WORDS` (find a word's index with `WORDS.findIndex(w => /^light/i.test(w.w))`), `DUR` film length. Story events are never written in seconds.

While the voice is not recorded yet (for example to build a new ending, or to plan the camera before the voice take), an **estimated timeline** is allowed (a 10-line script: split `lines.json` into words, 0.25 s per word at 240 wpm, the planned pauses added): keep the words that do not change from the old timeline and estimate new words at 240 wpm. When the real voice arrives, replace `timeline.json` and everything moves with it.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
