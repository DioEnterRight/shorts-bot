# Checks (run before the user sees anything)

Shipped tools (in `<workspace>/tools/`, run from the workspace root; each exits non-zero on a failure): `render.mjs` (page errors and missing files fail every render; `--camcheck` camera check; `--holes` see-through check), `framecheck.mjs` (1.2: framing per word, contacts and foot slide, without a render), `lookcheck.mjs`, `gate.mjs`, `sheet.mjs` (side-by-side sheets and 6 fps strips), `diff.mjs` (image difference), `grid.mjs` (the 3 × 3 grid, the caption band and a ¼-height bar drawn on stills for the by-eye frame checks).

| when | check | how | pass |
|---|---|---|---|
| **before anything is shown** | review with the owner's eye (1.2) | every line of `notes-checklist.md` that applies: the automatic ones with `framecheck.mjs` and `--camcheck`, the rest by eye on stills and a 6 fps strip; up to 3 fix rounds (`SKILL.md`) | the preview goes out with one line per checklist section: passed, fixed, not applicable or open |
| every new film (1.2) | framing per word | `node tools/framecheck.mjs episodes/<slug>/index.html` (no render: projects the film's `subjects(t)` through `camAt(t)`; measures `contacts(t)` and supporting-foot slide at 60 fps). The film's api adds `subjects: t => [{ name, head, feet, key, face, plant }]` and, with a tool, `contacts: t => [{ name, a, b, max }]` (header of `tools/framecheck.mjs`) | FRAMECHECK: pass |
| **before anything is shown** | look check | `node tools/lookcheck.mjs <≥3 stills from different shots> --ref refs/<anchor>` + a sheet of the stills next to the anchor (`sheet.mjs`) | pass; same head size and outline, same light quality, materials on every surface the camera reads |
| before the cast step and any animatic | the gate | `node tools/gate.mjs <slug>` | pass |
| every look frame and every hook key still | set density | `node tools/grid.mjs <stills>` draws the 3 × 3 grid above the caption band and one row below it; count the dressing clusters (`assets.md` §6) | no bare cell that shows the set; interior ≥ 6 clusters, exterior ≥ 4; a soft foreground and life in the back; the hero's face, hands and key object free |
| every look frame and key still, the last shot too | large surface | the same grid: which cells are filled by one material with no object that has its own shape and shadow (texture, joints and plank lines do not break it) | one material fills **at most 2 of the 9 cells** above the caption band (~25 % of the frame); otherwise add dressing or move the camera (`assets.md` §7) |
| every day exterior (look frame, key stills, last shot) | sky | look at the sky area; read the sky preset and its `cover` in the episode code | saturated blue with big white heaps like the sample sets, `cover` ≥ .42 (never < .35); a clear or washed-out sky fails unless `STATUS.md` has `Sky: clear (anchor …, user OK …)` (`light-and-grade.md` §8) |
| the look frame of a short scene, the animatic, the final | payoff framing | a still of the last beat with the grid (`grid.mjs`) | the hero of the last beat is at least as tall as the yellow bar (¼ of the frame height), outside the caption band, next to the object of the twist; the 3×3 test and the large-surface rule pass on this still too (`camera.md` §6) |
| every scene, also a single shot | the three stops | `STATUS.md` has a line per stop with the user's answer | `Look frame: shown <date>, notes …` → `Animatic: shown …` → `Final: …`; never one combined stop |
| every animatic, every part, the final | camera | `render.mjs … --camcheck`; the first-second push-in measured on two stills (subject height at 1 s ≥ 1.15 × frame 0) | no standing camera > 0.5 s, growth ≥ 1.15; **no hard cut that `film.js` does not list in `cuts` with a reason** (full quality: ideally none); **depth of field on in every sample** except the spans listed in `noDof` with a reason (`camera.md` §1, §3b) |
| before animation | camera stop | the camera plan (cut list, focus column) + 3 stills in the plan's cameras with focus and a soft foreground layer, on one sheet | the user approved it; `Camera plan: approved <date>` in `STATUS.md` |
| every animatic | framing | stills sheet at the key words | key subjects inside 10–90 % of the width, no face or key object in the caption band (62–76 % of the height) |
| every built part | camera clearance | stills every 0.5 s along each move | the camera never enters geometry or grazes a surface; no dark frames; every key word shows its object |
| every built part, every new set or prop, and every camera that looks up, along a wall or into a gap | see-through (open geometry) | `node tools/render.mjs episodes/<slug>/index.html --q "s=1" --holes "<the key stills>" --dir qc/<slug>/holes`, then open every `holes_t*.jpg` | no FAIL; every **red** area fixed (a back face = a missing face, underside or lid, or a part wound inside out; missing ground = the world ends in view); every **orange** area judged by eye: a slot into something that should be solid (a gap between two rock pieces, the side of a wall next to a portal, a hollow massif) is a defect, a gap between separate objects is fine. Fix it in the module (close the shape, add the underside, never drop a piece that leaves an opening), never by moving the camera |
| every acted shot | motion | a 6 fps strip of a `nocap=1` render (`sheet.mjs --video`) | no frozen character, no pose jump, feet planted |
| every key still | grade | `lookcheck.mjs` numbers vs the anchor (`light-and-grade.md` §5) | within targets |
| variant boards | variants differ | `diff.mjs a.jpg b.jpg` | DIFFERENT for every pair |
| Gate B | everything above on the hook + the polish pass + a 6 fps strip watched as a viewer | | |
| after Gate B | hook lock | re-render the lock stills and `diff.mjs` against `out/hook_lock/` | SAME (mean < 0.5/255) |
| each finished part | independent checker | a subagent with the preview, strips, camera plan and this list | 0 findings |
| before Gate C | mute test | a 2 fps caption-free strip from the twist to the end | ask the user: "Do you understand the trick without sound?" |
| final | `org-publish` → `references/final-checks.md` | | |

When a check you need is not shipped (a measured clearance, a probe of one object's screen size), write a small tool in `tools/` the same way (open the page, call `render(t)`, read `window.ORG.api` / `window.ORG.ctx`), test it on the example episode, and keep it.

## Reading results honestly

- Report failures with numbers and the frames involved; never call a check passed if it was skipped.
- A passing check is not the end: watch the 2 fps / 6 fps strip as a viewer, because tools do not see "boring" or "confusing".
- When a tool and the user disagree, the user's note wins; then ask why the tool missed it and improve the tool if cheap.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
