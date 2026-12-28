# hangar: report

- What: small American aircraft hangar of about 1930, "HANGAR 2", replaces `blend/hangar_grey`. Door opening 9.75 x 3.35 m clear, free floor x -4.8 to 4.8, z -.3 to -7.6 m (biplane of up to about 9 m span).
- Rounds: r1 to r4, 12 angles each; r4 is on the final module. Sheet: `r4/small.jpg`.
- Checks: size 0.0 % off, 145,670 of 150,000 triangles, open pass, walk pass, place check ok (meadow 362.5, 21).
- Not measured, only described in sources: no measured drawing of a small wooden hangar was found. Sizes of trusses, purlins, rails and everything in the workshop and office are assumed (list in `rounds.md`).
- Weak: shaded back wall nearly black in the test studio (t3); in the meadow it is a dark bluish slate and readable (`shade_meadow.jpg`).
- Weak: thin bright dashed line under the roof boards at the back gable inside, cause not proven.
- Not done: no film and no judge (not allowed in this task).
- Commits: 4dfaa656 (model, rounds, checks) and the one after it (these notes).
- Sources: National Register forms 98000630 (Albany, Oregon), 100004675 (McCall, Idaho), Bryce Canyon Airport Hangar, Felts Field; links in `rounds.md`. Red Baron Hangar and the biplanes' sizes: search summary only.

**Used:** Blender (background, `run.sh`), shapes.py, ward_parts.py, hb_parts.py, hand_kit.js, aged.js, model_lib.py (open, walk, round), place_check.py, render.mjs, Pillow, WebSearch, WebFetch, advisor.

**Skipped:** Blender MCP servers and 3dassets (denied in the settings), judge and films (brief: stills only), CC0 model packs (own model asked for).
