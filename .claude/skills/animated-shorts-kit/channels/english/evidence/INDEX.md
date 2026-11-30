# Evidence index (English)
| ref | file | source video | what is in it |
|---|---|---|---|
| EN1 | EN1_coaster.md, coaster.segments.json | talesnevertaught — Roller Coaster Clack-Clack (60.1 s) | full shot table, overlays, camera, audio, captions |
| EN2 | EN2_bell.md, bell.segments.json | Ricks Clips — What the Grave Bell Really Meant (59.5 s) | structure report |
| EN3 | EN3_window.md, window.segments.json | Ricks Clips — The Window That Breaks Japan's Gambling Law (45.0 s) | structure report |
| EN4 | EN4_oil.md, oil.segments.json | Ricks Clips — Why Sailors Carried Storm Oil (64.6 s, auto-dubbed) | structure report |
| EN5 | EN5_job.md, job.segments.json | Ricks Clips — The Job Nobody Wants in Japan (60.5 s) | structure report |

Methods: ffprobe (format), ebur128 (loudness), Whisper small.en via sherpa-onnx (words/s, "You see" time; transcripts
not stored), frame-difference segmentation (edits), 1 fps contact sheets (look). Kit `references/03_CAMERA_GRAMMAR.md`
measured the same Ricks Clips family and agrees (1 hard cut, ~11–18 dissolves, ASL 3.2–5 s, camera moving ~77 %).
Labels: [M] measured, [O] observed, [E] estimated. Numbers used by tools live only in `profiles/profiles.json`.
