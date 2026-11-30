# Evidence index (Hindi)
| ref | file | source video | key numbers [M] |
|---|---|---|---|
| R1 | R1_nariyal.md, nariyal.segments.json | talesnevertaught — Nariyal Wala | 85.2 s, 2.78 w/s, 20 shots median 3.8 s, hook 7.5 s, −14.1 LUFS |
| R2 | R2_rakh.md, rakh.segments.json | talesnevertaught — Rakh Wala | 89.2 s, 2.84 w/s, 28 shots median 3.0 s, hook 9.5 s |
| R3 | R3_shuttering.md, shuttering.segments.json | talesnevertaught — Shuttering Wala | 99.0 s, 2.97 w/s, 33 shots median 3.27 s, hook 8.7 s |
| R5 | R5_gende.md, gende.segments.json | talesnevertaught — Gende Wala | 128.2 s, 2.80 w/s, 38 shots median 3.08 s, hook 4.5 s, 2 whips |

All four: hard cuts only (R5 + 2 whips), no silence > 0.3 s, −14 LUFS, card pop 4 frames 0.75→0.9→1.06→1.0,
karaoke caption highlight per word with 2-frame chunk crossfade. Methods: ffprobe, ebur128, silencedetect,
frame-difference segmentation, caption-timing word counts, 1 fps contact sheets read by eye.
The reports quote reference captions for analysis only; packets never load `evidence/`, and
`contamination_forbidden` blocks reuse of their names and phrases.
Labels: [M] measured, [O] observed, [E] estimated. Tool numbers live only in `profiles/profiles.json`.
