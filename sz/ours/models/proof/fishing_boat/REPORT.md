# fishing_boat: report

A Danish oak motor cutter of about 1932, 12.2 x 4.2 m, blue, invented letters QX 47, no name. It replaces `blend/boat_fishing_blue` (not replaced yet: that comes with the save).

| check | result |
|---|---|
| triangles | 208,998 of 210,000 |
| rounds | 3 (12, 13 and 13 views) |
| spec of r3 | ok |
| open check | pass |
| walk check | pass, 34 of 34 parts seen at work, 78 s |
| place check (meadow) | ok |
| module | 3429be77432be971, the same in open.json and walk.json |

## Weak or not done
- Afloat, the sheet of water of a set runs through the rooms below deck: hatches shut or camera outside. Set `chocks = false` and put the model 1.90 m lower than the water.
- Not the local type of Brittany, Spain or Portugal; size and age are right there.
- Engine parts, hull lines, room lengths and travels are assumed ([A] in rounds.md); the sources are descriptions, not drawings.
- `grips` is empty: no hand proof was made.
- View 12 is see-through, not a clean cut. The lamps below deck are rather yellow.
- Only 1,002 triangles are left in the budget.
- Not run, as the brief says: film, judge, save, GitHub.

## Sources
See rounds.md (Vesterhavet NG63, a Danish boat of 1941, Elisabeth K571, a hot-bulb engine post, a list of port letters).

## Used
Blender headless by `sz/ours/blender/run.sh`; `model_lib.py` (round, open, walk); `place_check.py`; three.js engine of `sz/`; `indoors()` from town_hall.js; WebSearch and WebFetch; advisor. Nothing was installed.

## Skipped
- Blender, 3dassets and Higgsfield connectors: closed in this session's settings.
- Hand proof tool: no part was entered as a grip.
- caveman, graphify, sz-* and other skills: the brief gives the whole way of work.
