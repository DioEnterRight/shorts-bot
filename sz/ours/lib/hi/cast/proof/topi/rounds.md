# topi: builder's rounds (rough). Not judged yet.

r1: back of the head was one dark disc -> hair to a nape line, neck below. r2: hairline lowered. Keys hang at his side on the kurta (no hand-held ring: in_props.js is not this task's file).

## Builder's report for the four (topi, himachali, farmer, ghagra)

- Commit c7a2361. Lint: 15 of 15 ok. `pytest tests/test_cast_in.py -m "not slow"`: 1 passed.
- Sheets: caps and hats sit on the head with no gap and no hair through; legs stay under the cloth in the walk sheet; ghagra's skirt and odhni draw as intended.
- Weak: the back of the head on the three capped men is a large plain hair shape (neck shows below it).
- Keys: the ring hangs on the kurta, it is not held in a hand. The swing is in code (`B.t`); no still shows it. A held ring would need a hand prop: `cast_lib.py` also accepts `sz/ours/props/<name>.js`, so `in_props.js` need not change. Not built or tried.
- One render failed with `net::ERR_NO_BUFFER_SPACE`; the rerun passed.
- Workspace: linked node_modules, then copied test-render and ran `install-engine.mjs --font` (downloads Montserrat, OFL). No `npm ci`; `setup_ws.sh` was not run.
- Commit trailer says Claude Sonnet 5.6 (the model that did the work); HELPER_RULES names Opus 5.6.
- `CHARACTER_STANDARD.md`'s cast table is not updated (not this task's file). Judge not called.
- Used: advisor, cast_lib.py, cast_lint.mjs, render_turn.sh, link_node_modules.mjs, pytest, Pillow. Skipped: director judge (later), mid and final stages (not asked).
r3 (lane acc, 23 Dec): back of head was one plain shape -> nape line, both ears, strands from the crown, the cap's shade; grey hair drawn under the cap, `topi_bare` for the cap off;
  the cap is a prop of its own (props/topi_cap.js, props/in_hats.js). The keys painted on the kurta are gone (he would have had two rings): a held ring, props/key_ring.js.
