# Lessons (newest first, one line each)
- 2026-12-13 train-robbery: two lookouts stood out of frame from 0 s and appeared after a reverse-angle cut ("two people, then four") → everyone at a place is in its first 1.5 s or walks in; same-place cuts fail (stagecheck reveal, same-place-cut).
- 2026-12-13 train-robbery: mail sacks were shown/hidden in view and moved between hands by lerp, no coach door opened, the pile grew by visibility → props live in lib/staging.js track (rest → hand → hand → rest) and come out through an opening that opens (stagecheck pop, cut-pop, teleport, self-moving, through).
- 2026-12-13 train-robbery: the gang sat with R6.sit at .46 m with nothing under them → sitOn(G, seat) only; R6.sit in film.js fails the gate (stagecheck sit-on-air).
- 2026-12-13 train-robbery: a 5-person chain drawn with 4 puppets (gang[k % 4]) left the coach-door spot empty → never draw one puppet twice per frame; one puppet per place in the chain.
- 2026-12-13 train-robbery skipped pack steps (look targets, plant in the first third, one camera, framecheck/holes/lookcheck/grid/notes, transcript 0.99 and 230-250 wpm, music plan, gates A/B/C, hook first, thumbnail + UPLOAD.md, picture proves narration) → all in sz_rules.py stages.
- 2026-12-12 setup: GitHub's Ubuntu runners have no GPU and the pack's render.mjs passes no Linux GPU flags → CI points CHROME_PATH at sz/ours/ci/chrome.sh (SwiftShader opted in), never edits sz/pack.
- 2026-12-12 setup: core.autocrlf is on for this repo on the PC → sz/pack is marked `-text` so install-engine --extras hash checks keep matching.
