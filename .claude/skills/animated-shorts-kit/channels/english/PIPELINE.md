# Pipeline — one English video (contracts)
| # | step | who | input → output | check |
|---|---|---|---|---|
| 0 | language | upstream router (hi/en only, by active audience) | — | runs only for `en` |
| 1 | ideas | model | past titles → `ideas.json` (exactly 6; picked one has 2 specific source pages) | `validate.py ideas` |
| 2 | reference | code / `--ref` | pick → EN1–EN5 | `select_reference.py` |
| 3 | script | model | pick + sources → `script.json` (facts, hero, cast, beats: slot, line, visual, set, light, people, emphasis) | `validate.py script --stage story` |
| 4 | direct | model, beat chunks | script → camera keys on words, `edit_in`, acting, sfx, diegetic text, EN1 overlays | `validate.py script` |
| 5 | voice | code | `voice.wav` + `words.json` | `validate.py words` |
| 6 | timeline | code | frame EDL: shots, dissolves/whips, camera keys + creep, 1–2-word captions, overlays, sfx, outro | `validate.py timeline` |
| 7 | picture | engine | 3D render from timeline + `render_layer.py --layer-only` composite | contact sheets |
| 8 | sound | code | `mix.wav` −14 LUFS | ebur128 |
| 9 | publish | model | `publish.json` (title, caption that stops before the reveal, #animation first, brand line) | `validate.py publish` |
| 10 | QC | model (vision) + code | `judge.json`, ship ≥ 80 | `validate.py judge` |

Why split: free models drop rules when one prompt asks for research, story, direction and post text at once.
Each packet carries only its rules + schema + one gold example (≤ ~10k tokens). Models never write timestamps.
