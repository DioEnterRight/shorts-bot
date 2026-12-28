# Flour film's library models: state on 26 December 2026, drawing stopped (carrom reel has the graphics card)

## mill_yard: SAVED
Commit ae191603. Door film passed at rough, mid and final; director's model pass "pass"; `model_lib.py check mill_yard` has no failing row. 85,221 triangles.
Open: its 12 spares (mill_* in the library index) have no proof or saved build of their own; not started.

## print_table: not saved
Passed: walk, opencheck, hands proof (printroller, stagecheck pass), door film rough, and the model pass's hand answers (its only finding is the open door rows).
Open: door film mid and final (each drawn, then judged), model pass again, save.

## printed_sack: not saved
Passed: walk, opencheck, hands proof (printsack, stagecheck pass), door film rough.
Model pass: "fix": grip crops g02, g03, g04 "odd" (the handover: the taker's glove lies on the sack's front face).
Changed, not yet run: in the fixture the giver faces the taker squarely and the camera is higher. If the crops are still wrong: hand it on by way of a crate (not tried; it would no longer be hand to hand).
Open: hands proof again, door film mid and final, model pass again, save. The sack's crops can be looked at before the judge is called.
Door film repairs used: 1 of 3 (the label hung past the sack's lower edge at mid). Hands: this is the first.

## wash_place: not saved
Passed before the last change: walk, opencheck, door film rough.
Model pass: "fix": the label's lifted back read as wood with a dark sliver.
Changed, not yet run: plain paper on the label's back (wash_place.js; copied to the film's props).
Open: round 7 (the last round's GLB is the old one), its note, door film rough, mid and final, model pass, save.

## Order when drawing is free
1. `model_lib.py round wash_place 7 --stills 0,1,2,3,4`, `hands printed_sack printsack`.
2. `door print_table mid`, `door printed_sack mid`, `door wash_place rough`; judge each with `lib_film.py door <id> <stage>`.
3. The next stages, then `lib_film.py model <id>`, then `model_lib.py save <id>`.
A change in printed_sack.js voids the passes of print_table and wash_place (they import it): keep later repairs in their own files once the sack stands.

## Decisions taken on the way
- The "film" blocks were written into INDEX.json by hand, only for these four, as the coordinator allowed.
- Test film places: sack, table and wash place on the meadow (the kitchen's counter was in the table's way, its glossy floor read as a skirt under the sack); the mill on a new set `tests/lib_test/sets/ownland.js` (sky and light, a floor under the mill's own land).
- Stage fixture: two new modes, printsack and printroller; mailbag and lamp still passed with them in.
- Module changes: full-model walks for the three; printed_sack `build()` now gives the flowered sack with its label by default (every caller names its print); the full sack's label slides a little way down with its curl lying back; the lids, ink and tacks of the table were inside out and are turned.
- Commit trailer says Claude Sonnet 5.6, the model that did this work, not the one named in HELPER_RULES.
- "Stills only" (HELPER_RULES) was lifted by the coordinator for these four door films.
- One batch already running when drawing was stopped was let finish (ended 07:31).

## Tests
test_lib_split, test_model_library, test_model_spares, test_spares, test_lib_film (not slow): 73 passed, after mill_yard was saved.

## Used
model_lib.py, lib_film.py, render_turn.sh, opencheck, walkcheck, stagecheck, stage_fixture, model_probe, pipeline.director judges (Claude), advisor, pytest.

## Skipped
- Blender and new tools: the shapes are built in code already.
- Keyword judge: the director's model pass asks the picked keywords itself.
