# The render account

Films can be drawn by another GitHub account (`outrichguy/shorts-render`), so the main account keeps its machines for code and posts.
That repository holds one file: `.github/workflows/render-film.yml`, a copy of the one in this folder. It has no key and no secret, and nothing is ever posted from there.

| step | where | what |
|---|---|---|
| `python -m pipeline.render_account order <episode>` | PC | only after Gate B; puts code, textures and models on a pre-release `film-order-<id>` of shorts-bot. Never the voice, the mix, `out/` or `refs/` |
| Render film | render account | two lanes (finals on 14 machines, roughs and mids on 5), one film at a time in each, the oldest order first; a finished film starts the next one, a timer looks too (GitHub starts it about every 40 minutes); shares the frames out, draws, puts `c000.mp4 ...` and `result.json` on its release `film-<id>` |
| `python -m pipeline.render_account fetch <episode>` | PC | checks film, frames, size and hash of every chunk, puts them into `out/chunks`, removes the order |
| `bash sz/ours/tools/render_chunks.sh <slug>` | PC | joins the chunks; sound, marks and checks follow as always |

- **Time:** about 50 machine hours for 45 seconds in final quality (9.55 s for a motion-blur step, measured in October to December on GitHub's machines), so 3 to 5 hours on 15 machines.
- **After a repair** only the changed seconds are ordered. A film is never mixed from the graphics card and the render account.
- **What an order holds:** what drawing needs. The story's facts, sources, notes and plan stay on the PC. When the PC has fetched a film, its order goes and the next run there removes the film's release.
- **Another kind of renderer:** the largest matching group is joined, the rest is missing. Every order has a try number.
- **A machine that did not finish:** its chunks are "missing" in the result; order again and only those are drawn.
- **The renderer is pinned** (`sz/ours/ci/render_pins.json`): another Chrome or Mesa stops before a frame is drawn. If GitHub changes its image, the pins need a new check.
- A change of `render-film.yml` here has to be copied there by hand.
