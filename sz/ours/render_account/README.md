# The render account

Films can be drawn by another GitHub account (`outrichguy/shorts-render`), so the main account keeps its machines for code and posts.
That repository holds one file: `.github/workflows/render-film.yml`, a copy of the one in this folder. It has no key and no secret, and nothing is ever posted from there.

| step | where | what |
|---|---|---|
| `python -m pipeline.render_account order <episode>` | PC | only after Gate B; puts code, textures and models on a pre-release `film-order-<id>` of shorts-bot. Never the voice, the mix, `out/` or `refs/` |
| Render film | render account | looks every 15 minutes, shares the frames out over 15 machines, draws, puts `c000.mp4 ...` and `result.json` on its release `film-<id>` |
| `python -m pipeline.render_account fetch <episode>` | PC | checks film, frames, size and hash of every chunk, puts them into `out/chunks`, removes the order |
| `bash sz/ours/tools/render_chunks.sh <slug>` | PC | joins the chunks; sound, marks and checks follow as always |

- **Time:** about 50 machine hours for 45 seconds in final quality (9.55 s for a motion-blur step, measured in October to December on GitHub's machines), so 3 to 5 hours on 15 machines.
- **After a repair** only the changed seconds are ordered. A film is never mixed from the graphics card and the render account.
- **A machine that did not finish:** its chunks are "missing" in the result; order again and only those are drawn.
- **The renderer is pinned** (`sz/ours/ci/render_pins.json`): another Chrome or Mesa stops before a frame is drawn. If GitHub changes its image, the pins need a new check.
- A change of `render-film.yml` here has to be copied there by hand.
