# What the skill fixes vs what needs the repo (deferred)

Repo integration was deferred on purpose. Nothing below was changed in DioEnterRight/shorts-bot.

## Fixed inside the skill
| issue | fix |
|---|---|
| Hinglish TTS spells English words out | Devanagari-only voice line, `tts_text.py` normalizer, `(en)` phoneme guard, test |
| Devanagari screen mode | removed everywhere; `--screen-script` exits 2; test scans tools/prompts/profiles |
| ideas schema vs prompt mismatch | both say exactly 6 pitches; validated |
| captions drifting from voice | `translit.py` word alignment (consonant skeleton + Needleman-Wunsch) |
| shot/timestamp errors | models write no times; `timeline.py` + timeline validator |
| partial ledger checks | full ledger: qty × price, seller = hero, net formula, stock, every spoken ₹ in ledger |
| R5 headline ₹32,000 inconsistency | example ledger recalculated; ₹32,000 kept only as a labelled context number |
| Gende cold-storage fault | stock must add up (bought = sold + lost + left); example uses it |
| Gende shortened to 70 s | length is ±15 % of each reference; R5 example runs ~121 s |
| packets not building | every task × reference builds in the tests |

## Needs the engine/repo later
- ~~3D world and cast~~ **done (v2)**: kit `engine/tools/skill_render.py` renders the timeline in 3D (12 Indian places,
  13 Hindi cast ids on the shared design, light per shot, props, acting director, gates + solver) and composites the layer.
- **Music bed.** `mix.py` synthesizes a placeholder; pass a licensed track with `--bed`.
- **Real word timings.** Kokoro times are estimates; edge-tts hi-IN-MadhurNeural WordBoundary gives real ones
  (blocked from this workspace, so untested here).
- **Pipeline wiring.** studio.py still calls the old kit head skill; `test_skill_is_the_single_head_skill` in the
  repo will fail once this folder is added next to it. Update that test when integrating.
- **Language router** (hi/en by active audience).
