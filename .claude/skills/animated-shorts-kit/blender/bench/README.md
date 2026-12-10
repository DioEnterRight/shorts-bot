# bench: the Blender library's QA tools

Run from Git Bash. Machine paths come from env vars (`env.sh`): `BLENDER_EXE`, `KIT_RENDER_LOCK`, `KIT_PYFIX`.
Images go to `code/out/qa/` (gitignored); copy the ones that prove a change to the owner's local folder.

| script | does |
|---|---|
| `hb.sh gen_<family>.py [--only ids]` | build a family headless (catalog + GLBs) |
| `posestrip.sh <tag> <id> '<pose json>' <frames>` | the model in the kit (reel look), posed per frame: drive / aim / open (needs `npm ci` in `code/`) |
| `lineup.sh <tag> <ids> [ref.png]` | each model alone in the kit, beside a reference frame |
| `hcu.sh <tag> <family>/<id> [frac]` | Blender close-up into every opened hinge part (interiors, wells, cabins) |
| `clip.sh <family> <ids...>` | sweep-collision test: every hinge/slide part at half and full travel against the body (env `RVCLIP_VS=0.2,0.4,...` for other values) |
| `inside_ab.sh <tag> <family> <views.json>` | inside still per building, before (git `AB_REF`) / after from the same camera, parts posed open (`inside.py`; `inside_views_buildings.json` = the cameras for barracks, supermarket, market, bar, station, sentry) |
| `look_ab.sh <tag> <family> <ids...>` | before (git HEAD) / after side-by-side at rest pose (replace an old asset only if the after is better) |
| `glbinfo.py <glb>...` | GLB node tree + kit_* extras, no Blender |
| `crop.py <tag> x0 y0 x1 y1 <frames...>` | zoomed crops of a strip (run in `code/out/qa`) |
| `pyfix/` | `sitecustomize.py` for this PC's hung WMI (Python's `platform.system()` never returns); on PYTHONPATH for Blender and pytest |
| `videos/zz_lineup`, `videos/zz_hero` | the bench videos (gitignored in `code/src/videos`); the scripts install them when missing |

Checks before a family is done: `python blender/qa.py <family>`, `python blender/parts_check.py <family>`, a pose strip
per kind of model (signs checked by eye), `clip.sh` clean, an inside still (`hcu.sh` for vehicles, `inside_ab.sh` for buildings), a `look_ab.sh` sheet.
`python blender/register.py` runs once, by the lead, after the families.
