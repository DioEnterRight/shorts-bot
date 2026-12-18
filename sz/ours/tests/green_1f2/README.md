# The green film as the live judge saw it on 14 Dec 2026 (1f2): a BAD fixture

`film.js` and `staging.js` are the green test episode and `lib/staging.js` at commit 2c66405, frozen. The live Claude judge (rough step,
twice) found hand faults the machine rules of that day missed: the mitten sinks into crate 1 at the take, the hand jumps from the side to the
front face, the nurse's fingers sink into crate 2 at the set-down, 'touch' and 'let go' moments with no hand on the parcel, and a glare blob
on the floor at 0-3 s. `bash sz/ours/tests/green_episode.sh 1f2` runs stagecheck on it: it must FAIL hand-in-surface, take-jump,
hand-snap and hand-absent (the 1f3 rules). The fixed film is `../green_episode/film.js` with the current `lib/staging.js`; it must pass.
