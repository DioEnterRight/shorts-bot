# animated-shorts-kit vs the English references

The kit was built from the same Ricks Clips family (its `03_CAMERA_GRAMMAR.md` measured Storm Oil, the Japan job
and the gambling window), so the story grammar matches. Picture and edit details do not.

## Kept (kit already matches the refs)
- story shape: hook → escalation → cliff → "You see," reveal → callback; one hero, small cast
- ball-head toon cast with ink lines, 3D sets, continuous camera language (push, pull, arc, truck, creep)
- loudness −14 LUFS, voice-led mix, short comic SFX
- vertical 1080×1920, 30 fps, ~60 s

## Changed by this skill (measured gap → rule)
| area | kit | refs [M/O] | skill rule |
|---|---|---|---|
| edits | hard cuts only, no dissolves | 0–2 cuts, 7–18 dissolves of 3–6 frames, whips in EN1/EN2 | `edit_in` per beat; place/time change needs dissolve/cut/whip; ≤ ref's cut count; whip = camera key |
| camera | moving ~50 % | moving 73–90 % | every beat has camera keys; creep between keys; timeline check ≥ family minimum |
| shot length | not per reference | ASL 3.3–5.0 s, per ref | timeline average shot within ±40 % of the chosen ref |
| captions | Anton, thick stroke, forced lowercase | heavy rounded sans, sentence case, soft shadow, 1–2 words, y≈0.70, hard switch | `render_layer.py` + timeline keep original case, 1–2 words |
| on-screen text | floating labels everywhere | only EN1 uses labels/stickers; EN2–EN5 put text in the world | overlays allowed only for EN1; others use `diegetic_text` |
| reveal | "You see" anywhere | 62–94 %, per ref | "You see," must open the reveal within ±15 % of the ref's position |
| person | third | EN3/EN5 second person ("you") | person enforced per ref |
| pace | not checked | 3.26–3.81 words/s | length ±15 % of ref at its words/s; Kokoro `--match-ref` |
| light | `tod="day"` only | sunset, night, storm, neon, candle, interior | light palette per ref; engine needs these lighting rigs |
| facts | none | real mechanisms/laws | central claim needs 2 independent strong sources; weak sources banned |
| grade | none (Video.tsx notes premium grade/bloom/DOF not included) | warm grade, bloom on lights, shallow DOF on CUs | engine gap — listed, not faked |
