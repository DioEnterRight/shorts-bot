# Root causes and fixes (SHORTS-BOT master spec)

Baseline = the v3 renders `EN1.mp4` / `R1.mp4` made on the user's PC (2026-11-30), measured with
`spec/measure.py` against `style_spec.json` (5 English reference reels). Same file in both skills.

| # | Defect seen in the baseline | Root cause | Fix (where) | Proof |
|---|---|---|---|---|
| 1 | Bank story staged on the street outside | the kit had no bank interior; the adapter mapped set `bank` to the downtown sidewalk | places `bank_lobby` (tellers, columns), `bank_vault` (round vault door, deposit boxes, money bags), `bank_office`; `SUBPLACE` picks the room from the beat's visual text (`skill_render.place_of`) | EN1 plan: 9 shots in vault/office/lobby; validator `story` check |
| 2 | "Three robbers" shown as one person | roles were singular ids | `group_size()` reads counts/plurals ("three masked shadows", "gang", "robbers"); clones `robber_2/_3` are distinct characters with the same costume | EN1 shots 5-13: 3 robbers on screen |
| 3 | Robbers looked like shoppers | no costume when the model gave none | default robber look: dark suit, beret, **eye mask** (new `mask` face feature) | stills `r.png` |
| 4 | Objects replaced by people ("discovers a bolt" -> a person) | adapter always forced the hero into empty beats | `people: []` + named objects -> object shot (camera on the prop); props named by the script may recur across scenes (`story: true`) | plan.json, validator `story` |
| 5 | Crowd walking through shops | walkers wrapped over a fixed 30 m lane | collision-aware crowd: lanes = longest free stretch per z, standing extras on free spots 0.9 m apart; `check/crowd.ts` samples whole lanes | crowd check: 2173 samples, 0 violations |
| 6 | Not 2D enough / dark ink everywhere / floors inked | depth-only edges: depth precision noise turned flat floors into "creases" | ink pass = silhouettes from depth + creases from a **normal pass** (exact normals); near plane 0.25 m; plum ink #24152a | stills before/after (`ink.png`, `n.png`) |
| 7 | EN1 too dark, R1 washed out, contrast too high | day rig too strong (sun 3.5), grade +contrast, low saturation | day sun 2.7 / hemi 0.75 / amb 0.18; grade sat +0.24, contrast 0 | measure.py on stills: value 0.50-0.68, sat 0.35-0.60 |
| 8 | Speech bubble fixed on screen | bubble drawn at a constant screen spot | `faces.json` now carries the role of every head per frame; `face_avoid.bubble_at` anchors above/beside the speaker every frame (smoothed in a shot, snaps on cuts, tail to the head); quoted lines stay group shots (WS) so there is room | validator `bubbles`: 0 |
| 9 | Pop-ups on faces | placement decided on the first, tiny pop-in frame | place the FULL-size pop-up (plus its overshoot) once, then animate its pop about that spot | validator `faces`: 0 (EN1, R1) |
| 10 | Handle at 3 % from the top, overlays above 15 % | fixed pixel offsets | every overlay is shrunk/placed inside x 0.10-0.90 W, y 0.15-0.85 H; handle sits at the safe top-right and yields to pop-ups | validator `safe_zone`: 0 |
| 11 | Outro card covered a face; generic tag | fixed outro over the last shot | outro = empty opening place (no people) + sequenced end card: story comment question (`comment_hook`), like & follow @consandcoins / @outrichguy, outrichguy.com card with the exact B2B line; 4 s | stills `u.png` |
| 12 | Music too loud (~10 dB under voice) | one static bed level; dynamic loudnorm master | sidechain ducking from the voice envelope (22 dB under speech, 12 dB in gaps, 60/450 ms), static master gain + latency-compensated limiter; `validate_audio.py` measures the exported file | EN1 22.7 dB, R1 23.8 dB under dialogue |
| 13 | Mouth flapping at random | talk = random mouth every 3 frames | visemes from the letters of the word being spoken (real word timings), closed in pauses; nod + brow lift on stressed words; listeners: eye darts, slow nods | stills `ls.png` |
| 14 | "He sold banks a lock..." - nobody named | no naming rule | `cast[].name/title`; validator: hero must be introduced "Name the Role"; pronoun-led action lines warn | EN1/R1/R5 gold scripts |

## Remaining limits (honest)
- Lip-sync is letter-based (no phoneme model): close for English, approximate for Hinglish captions.
- The face has no separate nose/cheek/tongue rig; tongue shows only in the `laugh`/`tongue` mouths.
- Music is composed per video (TinySoundFont + GeneralUser GS): mood is picked from the story, not hand-scored.
- The validator's face check uses the drawn layer's alpha against projected head boxes (10 % tolerance); a
  person still has to look at `cuts.png` for taste.
