---
name: sz-rules
description: Cons & Coins rules gate for every Segment Zero style Short - use together with the pack's sz-* skills whenever a Segment Zero episode is written, staged, built, checked, rendered or packaged (lines.json, film.js, animatic, hook, final, UPLOAD.md). It enforces staging continuity (no people revealed by a cut, no props from the air, no sitting on nothing, no props vanishing from hands, real open doors) and every pack rule as machine checks with sz/ours/tools/sz_rules.py.
---

# sz-rules: every Segment Zero rule, checked, for every video

This is the English skill (`lines.json` `"lang": "en"`, the default). Hindi episodes use `sz-rules-hi`: same gate and staging rules,
its own language rules. Keep the two separate.

Read `sz/ours/CONTINUITY.md` before the first step of any episode, then follow the pack's skill for the step.

1. Story: `lines.json` gets `shows` per line, `plant`, `payoff`, `twist`; `design.md` gets the **needs list** (source, opening, surface, seat, door, hand for every action). Missing models are built (three.js module for moving parts, Blender GLB for a complex static one), never faked.
   **The camera goes with the action** (owner, 26 Dec 2026): `camera.json` beside `design.md` says where everybody really stands and, for every line, the camera's side, size, move, what it follows and why (`sz/ours/tools/camera_plan.py` gives hints on it, never a fail: a goal, not a quota: choose the moves this story deserves, quiet where that is stronger). A struck striker: the hand first, then along with the striker to where it lands, then the face. Not everybody in one frame from one side for a whole film. Build it with `ride(base, beats)` of `sz/ours/lib/camera_ride.js`: big moves, no jerk.
2. Build with `sz/ours/lib/staging.js` (`node ../ours/tools/add-ours.mjs <slug>` from `sz/ws`): `track` for props (grip `'sides'`: both hands on a box's sides, the prop drives the hands through `trk.pose`; grip `'handle'`: one camera-side hand at a handle). For every hand that holds or touches something: no clipping into it, no gap, grip like a real person., `sitOn` / `sitDown` for seats, `doorGate` for openings, `named` for every prop; `contacts(t)` returns `trk.contacts(t)`.
3. Before showing anything and before every render: `python sz/ours/tools/sz_rules.py sz/ws/episodes/<slug> --upto <stage>`; fix every FAIL (at most 3 rounds; these checks draw no film), then show it with the report.
   **One rough, one mid, one final** (owner, 26 Dec 2026): each is drawn once and read once. A fault of the rough is repaired in the mid, one of the mid in the final, seen on stills of its moment (`python -m pipeline.director repairs <episode>` looks, `qc/<slug>/mid_repaired.json` opens Gate B; `sz/ours/tools/one_draw.py`). A real fault of the final costs only its own seconds (`render_chunks.sh` keeps the rest).
   **The film judge** (owner, 26 Dec 2026: "a great judger who judges rough, mid, final very properly"): `python -m pipeline.film_judge look <film.mp4> --stage rough|mid|final --out <folder> --ep <episode>`
   reads every second in motion once and keeps one weak list (`WEAK_LIST.md`, a picture per fault); after a repair `again <film or folder of t<seconds>.jpg>`; `list` says what is open. The director calls it by itself
   (`qc/<slug>/film_judge/`, `sz/ours/tools/render_stage.sh` draws the whole rough and mid for it). Final = the list is empty. Camera and taste are ideas and never block.
4. The hook first (`sz/ours/tools/render_hook.sh`), Gate B, then the full film (`render_chunks.sh` refuses without Gate B), then `finish_episode.py` (Gate C + publish).
5. A new kind of mistake: a line in `sz/ws/LESSONS.md` and, when cheap, a rule in `stagecheck.mjs` or `sz_rules.py` with a fixture mode in `sz/ours/tests/stage_fixture`.
