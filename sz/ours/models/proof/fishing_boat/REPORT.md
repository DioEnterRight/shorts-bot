# fishing_boat: report

A Danish oak motor cutter of about 1932, 12.2 x 4.2 m, blue, invented letters QX 47, no name. It replaces `blend/boat_fishing_blue` (not replaced yet: that comes with the save).

| check | result |
|---|---|
| triangles | 209,760 of 210,000 |
| rounds | 5 (12, 13, 13, 6 and 8 views) |
| spec of r5 | ok |
| open check | pass |
| walk check | pass, 34 of 34 parts seen at work, 78 s |
| place check (meadow) | ok |
| hand test (counter) | pass, wheelhouse door handle |
| module | 1cd3a6d2b0e152ac, the same in open.json, walk.json and hands/counter |

## Weak or not done
- Afloat, the sheet of water of a set runs through the rooms below deck: hatches shut or camera outside. Set `chocks = false` and put the model 1.90 m lower than the water.
- Not the local type of Brittany, Spain or Portugal; size and age are right there.
- Engine parts, hull lines, room lengths and travels are assumed ([A] in rounds.md); the sources are descriptions, not drawings.
- Only the first hand place (wheelhouse door handle) is proven by the hand test.
- View 12 is see-through, not a clean cut. The lamps below deck are rather yellow.
- Only 240 triangles are left in the budget.
- Not run, as the brief says: film, judge, save, GitHub.

## Sources
See rounds.md (Vesterhavet NG63, a Danish boat of 1941, Elisabeth K571, a hot-bulb engine post, a list of port letters).

## Used
Blender headless by `sz/ours/blender/run.sh`; `model_lib.py` (round, open, walk); `place_check.py`; three.js engine of `sz/`; `indoors()` from town_hall.js; WebSearch and WebFetch; advisor. Nothing was installed.

## Skipped
- Blender, 3dassets and Higgsfield connectors: closed in this session's settings.
- caveman, graphify, sz-* and other skills: the brief gives the whole way of work.
