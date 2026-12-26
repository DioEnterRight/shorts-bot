# Final render and checks

## Render

1. Picture: `node tools/render.mjs episodes/<slug>/index.html --q "s=2&mb=6&mbmax=32&sh=.7&sm=4096" --crf 14 --out episodes/<slug>/out/picture.mp4` (H.264, yuv420p, 30 fps, 1080×1920). Render with only this job on the GPU; another render at the same time can stall it at `READY`. Then the sound: `ffmpeg -i episodes/<slug>/out/picture.mp4 -i episodes/<slug>/audio/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest episodes/<slug>/out/base.mp4`.
2. Check that the final settings are the intended ones: depth of field per shot as designed (it is easy to ship with DOF left off from the animatic), captions on, motion blur on, light states final.
3. Post layer (Remotion or engine) → `out/final.mp4`.
4. Preview: `ffmpeg -i out/final.mp4 -vf scale=720:-2 -c:v libx264 -crf 27 -c:a aac -b:a 128k out/preview_720p.mp4`.

**Repairing a range** without re-rendering everything: render only `--t0 --t1` of the fixed range and join with ffmpeg (`trim` by frame number = time × 30, `concat`, same crf); then look at the frames just before and after both seams.

## Automatic checks (all must pass)

| check | how | target |
|---|---|---|
| loudness | `ffmpeg -i out/final.mp4 -af ebur128=peak=true -f null -` | −14 LUFS ± 0.5, true peak ≤ −2 dBTP |
| dark stretches | `ffmpeg -i out/final.mp4 -vf blackdetect=d=0.5:pix_th=0.12 -an -f null -` | none (except a planned, shorter dip) |
| single-frame glitches | frame-difference scan: a frame that differs sharply from both neighbours outside a planned flash | none; re-render that range |
| hook growth | the subject's height on stills at 0 s and 1 s | apparent scale at 1 s ≥ 1.15 × frame 0 |
| camera | `render.mjs … --camcheck` + stills along every move (`org-visual` → `references/checks.md`) | no standing camera > 0.5 s, no clearance violation |
| layout | a sheet of stills at every key word (`tools/sheet.mjs`) | no face in the caption band or cut by the edge, no pop-ins |
| length | ffprobe | last word + ~1.35 s; ≤ 3–5 s after the payoff |
| phone view | stills through a phone crop (~11 % cut from each side, UI zones) | nothing important under the player's buttons or cut |

## Your own viewing (before the user sees it)

- Stills at 1 s, 3.5 s and just after the last word.
- A 2 fps strip of the whole film: watch it as a viewer who has never heard the script. Does each sentence have its picture? Does anything pop, freeze, jump or look cheap?
- Read the sound sheet cue by cue.
- Fix what you find, then show. Report the weak spots you fixed at Gate C.

> **Full quality:** supersampling 2, motion blur 6–32 subframes, shadows 4096, all checks, your own viewing.
> **Cheaper path:** supersampling 1, motion blur capped at 8; checks unchanged.
> **You lose:** shimmering thin edges and stepping on fast motion; renders are 3–5× faster.

## Gate C

Show: the final or 720p preview; the 2 fps caption-free strip from the twist to the end with the question **"Do you understand the trick without sound?"** (ask the user; you know the script, so your own answer is not a fair test); the list of fixed weak spots. Wait for a clear OK.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
