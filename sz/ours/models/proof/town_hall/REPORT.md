# town_hall: report

Facts, assumed measures and every round: `rounds.md`. Checks: `open.json`, `walk.json`, `r9/spec.json`. Small sheet: `r9/small.jpg`.

## Failures on the way
- First build 411,023 triangles, over the budget of 240,000; bevels and edge lengths cut, budget untouched.
- Opencheck failed four times (gaps at the closing edge, hinge halves turning through their frames, hatch, office door knob against its stop); the parts were built differently, no check was changed.
- Three aged materials left the bell a black shape under the belfry roof. It now has a plain material with a little light of its own (emissive .22): flat, and it will glow faintly in a dark scene.
- The lamps were measured only after round 5: four lights stood 8 to 38 cm from their own globes. Moved for round 6, where one came to 35 cm from a gallery post; moved again for round 7. All stand 41 cm or more away now.

## Not done
- No picture of the gallery from the gallery itself; it is seen from the hall and in the walk.
- `triangles` and `grips` in the library entry are empty: they wait for the save step, which was not part of this job.
- No measured drawing of a building of this kind was found; the model joins features of three real ones.

## Used
Blender through `blender/run.sh`, `model_lib.py` (round, open, walk), `turn_last.sh`, Pillow, numpy, web search and page reading, the advisor.

## Skipped
- Blender MCP servers: refused by the session's rules.
- Ready-made models from the web: the brief asks for our own build.
- Judge, film and save: not part of this job.
