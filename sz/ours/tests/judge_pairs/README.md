# Judge pairs: right things that look wrong, beside real faults that look the same

Owner, 27 December 2026: every judge test gets hard cases, pictures in which one cannot work out what is going on, so that the judge really believes the film is wrong and has to ask.

- `wanted/`: a ghost, a crate in the air, an x-ray, a broken crate; the script wants them (with `intended`) or not (without).
- `talk/`: a barrel blows up (right); a crate hangs and a cup pops in for no reason (faults, falsely excused in `notes.json`).
- `hard/`: a load on a thin rope, things on a glass shelf, a vase that jumps together again, a burst in slow motion (right); beside each one thing that only looks alike (fault). `answers.json` says which.

A new judge (film, stills, models, sound, free or Claude) is tried on these first: was it fooled, did it ask, did it decide right? Draw them with `sz/ours/gpu/render_gpu.mjs --q "s=.5&nocap=1"` after
`node tools/new-episode.mjs <name> --with sets/kitchen.js,kit/xray.js,props/guard_post.js`. `tracks.json` is the scene data `stagecheck.mjs --json` wrote; `tests/test_maker_talk.py` checks the fourteen known answers on it.
