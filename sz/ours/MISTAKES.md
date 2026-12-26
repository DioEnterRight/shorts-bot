# Segment Zero mistakes log: read at the start of every video

Every finding becomes one line here: what went wrong, where it was seen, the fix, and the check that catches it now.
The director (`pipeline/director.py`) reads this file at the start of every video (`start_video`, its hash is recorded)
and gives it to the maker and to both judges. A finding of a kind not listed here is logged by the bot in
`data/sz_findings.jsonl` and read with this file next time; a person (or a session) curates it into a line here and,
when it is cheap, makes it a machine check. `kind` is the key the director's fixes carry (`stagecheck:<rule>`,
`rule:<sz_rules rule>`, `model:…`, `step:…`); `check` names what catches it (`eye` = the judges' questions only).

## Process
- SZ01 | kind: step:skipped | what: SZ steps skipped, the film went straight to a final render | where: train-robbery 2026-12-13 | fix: walk script, look, rough, mid, final with a director pass at each; none is ever skipped, one-offs included | check: director:step:skipped
- SZ02 | kind: rule:mistakes read | what: a video started without reading this log | where: (rule since 1f) | fix: director.start_video before the script | check: director:mistakes read
- SZ03 | kind: rule:independent checker | what: the independent checker never ran, the maker judged its own film | where: train-robbery animatic, final | fix: the director's judge (Claude, else the strict free judge) answers the packet for the current film | check: rule:independent checker
- SZ04 | kind: judge:none | what: no judge could look at the stills (Claude out, the text-only fallback saw no image) and it still counted | where: sz_rules checker before 1f | fix: a step with no judge is never a pass; the free judge needs a vision model | check: director:judge:none
- SZ05 | kind: process:shared-workspace | what: two stagecheck batches at once on one workspace wrote the same log, one false FAIL | where: stage fixture 2026-12-13 | fix: one batch at a time per workspace | check: eye
- SZ07 | kind: judge:flip | what: the same fault blocking in one round, a note in the next | where: green episode rounds 3-4 | fix: each grip crop gets a closed word, any but ok blocks; other findings are the judge's call (owner 16 Dec); the same input keeps the stricter verdict | check: director:judge:flip
- SZ08 | kind: process:pc-judge-path | what: the PC judge never reached Claude (token guard without CLAUDE_CODE_OAUTH_TOKEN; a timed call had no stdin) | where: 1f2 | fix: token only on GitHub; _run_bounded passes input | check: eye
- SZ09 | kind: process:bot-isolation | what: a PC bot call loaded the owner's MCP servers (USD 1.25 per image) and CLAUDE.md | where: 1f2 | fix: --strict-mcp-config, --tools, CLAUDE_CODE_DISABLE_CLAUDE_MDS | check: eye
- SZ0A | kind: process:informed-judge | what: the judge saw the machine fixes and where each mistake was made, so its reject was not independent | where: 1f2 train-robbery (image paths too) | fix: blind mode: no machine fixes, episode, mistakes log or film paths | check: director:blind
- SZ06 | kind: process:kill-all | what: `taskkill //IM chrome-headless-shell.exe` killed other sessions' renders | where: PC 2026-12-13 | fix: stop only your own processes, by PID | check: eye

## Story and voice (step script)
- SZ10 | kind: rule:first words | what: the voice opened on a year ("In 1963, ...") | where: train-robbery l1 | fix: open on the hook object doing the strange thing; years go on a sign or in the description | check: rule:first words
- SZ11 | kind: rule:no years in voice | what: years spoken in the voice | where: train-robbery l1 | fix: no years or personal names in the voice | check: rule:no years in voice
- SZ12 | kind: rule:every line shows | what: lines with nothing named that proves them on screen | where: train-robbery l1-l14 (stagecheck no-proof x14) | fix: every line has "shows" and that thing is in frame on its words | check: rule:every line shows
- SZ13 | kind: rule:plant and payoff | what: no plant object in the first third, no payoff with the same object | where: train-robbery (plant-late) | fix: "plant": {line, object} in the first third, "payoff" with the same object | check: rule:plant and payoff
- SZ14 | kind: rule:pace | what: 211 wpm and 38.7-40.1 s, under the 45 s target | where: train-robbery voice | fix: EN 230-250 wpm (172-188 words for 45 s), HI 160-185 wpm (120-139 words) | check: rule:pace
- SZ15 | kind: model:mismatch | what: a steam 4-4-0 express played the 1963 Great Train Robbery mail train, which was a diesel (English Electric Type 4, D326) on a British line | where: train-robbery, props/express.js | fix: "models" in lines.json from the sources (kind, traction, year, region); build the right model by copying the closest module | check: director:model:mismatch
- SZ16 | kind: model:no-needs | what: the script never said what each vehicle and building must be, so nobody could check it | where: train-robbery lines.json | fix: lines.json "models": [{what, kind, traction, year, region, module}] | check: director:model:no-needs
- SZ17 | kind: rule:transcript check | what: the voice was never re-transcribed against the script | where: train-robbery voice | fix: sz_rules.py transcribe, similarity >= 0.99 (accept read homophones) | check: rule:transcript check

- SZ18 | kind: rule:Roman captions on screen | what: a Hindi film's captions showed Devanagari (the pack's caption layer draws each word's `w`) | where: Hindi profile (PR #90 open item) | fix: lines.json "roman" per line (one Roman word per Devanagari word) -> timeline words get "roman" (tools/vo_edge.py); film.js calls romanCaptions(L) from lib/roman.js first in build | check: rule:Roman captions + rule:Roman captions on screen
- SZ19 | kind: model:era | what: the story's year is outside the era of a model the film uses (a 1963 story played by an 1885-1910 American steam express) | where: train-robbery props/express.js | fix: build the model of the story's time and place (copy the closest module) | check: director:model:era

## Staging and continuity (steps rough, mid)
- SZ20 | kind: stagecheck:reveal | what: people revealed by a cut at the same place ("two people, then four") | where: train-robbery 7.75 s, 24.9 s | fix: everyone at a place is in its first 1.5 s or walks in on screen | check: stagecheck:reveal
- SZ21 | kind: stagecheck:same-place-cut | what: hard cuts inside one place (reverse angles) | where: train-robbery 7.75 s, 9.87 s, 24.64 s | fix: one continuous camera; a cut only where the place or the time changes, at most 2 | check: stagecheck:same-place-cut
- SZ22 | kind: rule:one continuous camera | what: 5 hard cuts, 3 inside one place | where: train-robbery | fix: arcs, pans with a brake, a push past a foreground instead of cuts | check: rule:one continuous camera
- SZ23 | kind: stagecheck:pop | what: props shown or hidden in view (sacks pop in and out, the pile grows by visibility) | where: train-robbery from 9.9 s | fix: props live in ST.track (rest -> hand -> hand -> rest); never set visibility in view | check: stagecheck:pop
- SZ24 | kind: stagecheck:cut-pop | what: props change between the two sides of a cut | where: train-robbery cuts | fix: same props, same places on both sides of a cut | check: stagecheck:cut-pop
- SZ25 | kind: stagecheck:teleport | what: props and people jump metres in one frame | where: train-robbery 25.3 s gang_worker_small 1.65 m | fix: carry or walk it there, never set a new position | check: stagecheck:teleport
- SZ26 | kind: stagecheck:self-moving | what: sacks move with no hand on them (lerp between hands) | where: train-robbery 9.9-24.4 s (x27) | fix: ST.track hand to hand, the holder posed toward ST.track.reach(t) | check: stagecheck:self-moving
- SZ27 | kind: stagecheck:through | what: sacks and people pass through solids (the board game, the crate table, a shut coach) | where: train-robbery 23.5-25.3 s | fix: out of containers through an open door (ST.doorGate); walk around tables | check: stagecheck:through
- SZ28 | kind: stagecheck:sit-on-air | what: the gang sat at .46 m with nothing under the hips (R6.sit) | where: train-robbery 19.3-24.6 s | fix: ST.sitOn(G, seat, yaw) on a chair, stool, bench, crate or sack | check: stagecheck:sit-on-air
- SZ29 | kind: rule:seats via sitOn | what: direct R6.sit calls in film.js | where: train-robbery film.js | fix: lib/staging.js sitOn only | check: rule:seats via sitOn
- SZ30 | kind: stagecheck:hidden-hand | what: a prop held in the far hand hangs in the air (the puppet draws its far arm behind the body) | where: old green film 1.6-2.5 s | fix: carry on the camera side, ST.camSide(pos, yaw, cameraPos) | check: stagecheck:hidden-hand
- SZ31 | kind: rule:hold → give without a dropped frame | what: A.give / A.drink at u = 0 dropped the arm for one frame (the prop fell) | where: green episode | fix: Math.max(.04, u) | check: rule:hold → give without a dropped frame
- SZ32 | kind: rule:contacts at the grip | what: contacts(t) missing or with max > 5 cm hid unheld props | where: green episode | fix: trk.contacts(t), 1 cm at the grip | check: rule:contacts at the grip
- SZ33 | kind: eye:one puppet twice | what: a 5-person chain drawn with 4 puppets (gang[k % 4]) left the coach-door spot empty | where: train-robbery chain | fix: never draw one puppet twice per frame; one puppet per place in the chain | check: eye
- SZ34 | kind: eye:costume in profile | what: a figure turned to full profile hid its costume front (apron, buttons); the checker read it as the costume popping | where: green episode checker round 2 | fix: stage handoffs and sits at 3/4 to the camera; name characters by what the viewer sees | check: eye
- SZ35 | kind: rule:framecheck | what: the film had no subjects(t), so framecheck could not run | where: train-robbery | fix: film.js returns subjects(t) with head, feet, key | check: rule:framecheck
- SZ36 | kind: stagecheck:plant-late | what: the plant object first shows after the first third | where: train-robbery | fix: show the plant object on its line in the first third | check: stagecheck:plant-late

- SZ37 | kind: stagecheck:hand-in-prop | what: hands 5-12 cm inside the mail sacks while the gang carries them (measured on the sack mesh, not its box) | where: train-robbery 10.2-13.8 s (x26) | fix: ST.track grip 'round' (both hands at the sack's widest) or 'handle' at its tied neck | check: stagecheck:hand-in-prop
- SZ38 | kind: stagecheck:hand-gap | what: a box grip on a round sack: the fists hang beside it (its box hid the gap) | where: fixture sackgap | fix: grip 'round' for sacks, balls, barrels | check: stagecheck:hand-gap (round props on their mesh)
- SZ39 | kind: stagecheck:hand-jump | what: a hand jumps to another face of the box it holds while the box turns (grip faces switched at 45 deg) | where: green episode 1.39 s; train-robbery sacks (x60) | fix: one pair of faces per holder (track key across 'long' or 'short'; a taker at 90 deg to the giver takes it 'short') | check: stagecheck:hand-jump
- SZ3A | kind: stagecheck:grip-place | what: a palm pressed on the middle of a box face, not where a person holds a box | where: green episode 4.6 s (owner's green_put.jpg) | fix: grip 'sides' (bottom edge) | check: stagecheck:grip-place
- SZ3B | kind: judge:grip-id | what: grip ids started at g01, crop files at g00: a judge blamed the next grip | where: director 1f | fix: id = crop file prefix | check: eye
- SZ3C | kind: hands:inside, stagecheck:hand-in-surface | what: a hand sinks into the crate or table under the prop | where: green-test take, set-down | fix: track reaches from outside and above (o.approach); keep hands clear of every surface | check: stagecheck:hand-in-surface
- SZ3D | kind: hands:jump, stagecheck:take-jump | what: at the take the hand slides from the prop's side to its front face | where: green-test lift | fix: one hand per face for the whole hold (across 'short' when the holder stands at its end) | check: stagecheck:take-jump
- SZ3E | kind: hands:gap, stagecheck:hand-absent | what: 'touch' and 'let go' moments with the hand nowhere on the prop (flying past, or hovering cm off it) | where: green-test end | fix: slow reach and release (o.reach, o.release, o.leave); no pass-by touches | check: stagecheck:hand-absent
- SZ3G | kind: stagecheck:hand-snap | what: both hands jumped 40 cm in one frame (sitDown took the sit pose's hands at once; a release longer than the pass dropped them) | where: green-test 6 s, fixture | fix: lib/staging.js blends the hands | check: stagecheck:hand-snap
- SZ3I | kind: stagecheck:hand-on-near-face | what: set down in profile, the near fist lay on the box face the camera sees flat | where: green-test 1f3 set-down | fix: set down facing the camera or away; grip faces edge-on (rest key yaw) | check: stagecheck:hand-on-near-face
- SZ3J | kind: eye:fist-notch | what: the box edge cuts a notch out of a fist on its side face (the puppet card is drawn behind the 3D box) | where: green-test 1f3 lift, carries | fix: open | check: eye
- SZ3H | kind: work:example | what: free-model work judged like Claude's | where: (owner 14 Dec) | fix: worker tag per step; free work = stricter rules, worked example of its niche, more rounds | check: director:work
- SZ3F | kind: judge:grip-flip | what: the same grip judged ok in one live run and odd in the next | where: green-test golden 1f2 | fix: stable() keeps the stricter answer; a lone such grip can flip pass/fix | check: director:stable

## Look (steps look, mid)
- SZ40 | kind: rule:lookcheck | what: no style anchor and no look frame, the look was never compared | where: train-robbery | fix: look targets first (sz-visual look-targets; pack-only route when no image tool) | check: rule:lookcheck
- SZ41 | kind: rule:look targets gate | what: the look stage was skipped | where: train-robbery | fix: gate.mjs look targets before any build | check: rule:look targets gate
- SZ42 | kind: look:below | what: stills below the look frame's light and contrast | where: (rule since 1f) | fix: match light, contrast, colour to the look frame | check: rule:lookcheck
- SZ43 | kind: eye:glow blob, rule:glare blob | what: a white glare blob on the floor read as a render fault | where: green-test opening | fix: camera off the line to the sun (its glint on a glossy floor) | check: rule:glare blob
- SZ44 | kind: look:no-plan, look:repeat, look:same | what: one safe look again | where: free films, 15 Dec | fix: follow look/plan.json; --again if it repeats | check: director:look
- SZ45 | kind: model-rule:opens, door:walkcheck | what: a shell, a painted door, levers that do not work | where: class40 | fix: MODEL_STANDARD.md section 0 | check: director:door
- SZ46 | kind: stagecheck:rail-grip | what: a hand beside the rail it should hold | where: class40 climb | fix: lib/boarding.js, rail ≤ 1.35 m up | check: stagecheck:rail-grip
- SZ47 | kind: stagecheck:floating | what: a cover lifted straight off a telephone stayed hanging in the air when it had opened | where: old_telephone, 26 Dec | fix: a part ends resting on something: tipped on its hinge edge, or laid down beside | check: stagecheck:floating
- SZ48 | kind: door:walkcheck | what: 13 of 14 parts 'out of the picture': the second leg of the walk began at 0 s and hid the first | where: bombay_taxi r1, r2 | fix: times run through the whole walk; lib/thing.js refuses legs out of order | check: door:walkcheck
- SZ49 | kind: door:opencheck | what: doors swung through post, wing, seat and dash: the hinge line stood outside a barrelled side | where: bombay_taxi r1, r2 | fix: hinge line behind the skin at every height; inner parts 3 to 5 cm in from the hinge edge | check: door:opencheck
- SZ4A | kind: judge:blocking | what: a model that is one of a real pair was judged as the whole (one fence of two) | where: barbed_wire_fence final | fix: say so in 'what', 'type' and 'facts' of its entry | check: director:model
- SZ4B | kind: model-rule:rounds | what: a finished final waited for nothing: a round without a line '- defects:' does not count | where: czech_hedgehog, 26 Dec | fix: every round gets that line at once | check: model-rule:rounds

## Sound, final, publish (step final)
- SZ50 | kind: rule:music plan | what: a generic music bed, no music plan cut to the story | where: train-robbery | fix: music_plan.json: downbeat on the hook word, a hole under the twist, hit on the last word | check: rule:music plan
- SZ51 | kind: rule:mix loudness | what: true peak -1.0 dBTP (needs <= -2) | where: train-robbery mix | fix: limiter to -2 dBTP at -14 LUFS | check: rule:mix loudness
- SZ52 | kind: rule:cue density | what: 2 cues in the first 5 s (needs >= 3) | where: train-robbery sound | fix: strong effects in the first 5 s | check: rule:cue density
- SZ53 | kind: rule:hook unchanged | what: the film changed after Gate B without the animatic being checked again | where: train-robbery final | fix: every change after Gate B re-runs the animatic stage | check: rule:hook unchanged
- SZ54 | kind: rule:thumbnail | what: no thumbnail | where: train-robbery publish | fix: out/thumb.png from a clean frame | check: rule:thumbnail
- SZ55 | kind: rule:UPLOAD.md | what: no title, no hashtags in UPLOAD.md | where: train-robbery publish | fix: sz-publish packaging | check: rule:UPLOAD.md
- SZ56 | kind: director:final | what: a final could post without a passed director verdict | where: (rule since 1f) | fix: director_final.json pass for the current film, every step passed; the release's meta.json carries it and publish.py refuses an SZ video without it | check: director:may_post
