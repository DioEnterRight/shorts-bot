# log_raft: rounds

## The type
A flat raft of nine round logs with their bark on, sawn to uneven lengths, lashed with rope to three cross poles, a punting pole lying on it; one edge log is left loose and can be drawn out. The plain raft a traveller or a castaway
ties together.

## Sources (read 2026-12-26)
- D. C. Beard, The American Boy's Handy Book, chapter 12, the Crusoe raft: https://en.wikisource.org/wiki/The_American_Boy%27s_Handy_Book/Chapter_12 (opened): tolerably straight logs, none over a foot thick or sixteen feet long,
  held by cross strips laid over them; long pole sweeps. Its joints are pegged; ours are lashed.
- No measured original of this raft was found: the size is that of the old model (made/raft_logs, 2.6 x 1.8 m). [A]

- Photographs, opened and seen 2026-12-27 (not copied into the repo):
  https://commons.wikimedia.org/wiki/File:Construction_of_a_raft.jpg (CC BY-SA 4.0): round logs side by side, dark weathered brown, branch stubs, sawn ends dark. Differs: theirs are far longer, not yet tied.
  https://commons.wikimedia.org/wiki/File:Log_raft_on_Holston_River_-_NARA_-_280210.jpg (public domain, 1937): round logs held by long poles tied across them, long sweeps lying on top. Differs: theirs is a large timber raft.

## Target (set before the build)
- [A] 2.60 long, 1.80 broad; logs 18 to 22 cm thick; height with the cross poles and the punting pole 0.355.
- target_m = [2.600, 0.355, 1.800]

## [A] assumed
All sizes within the above, the number of logs and cross poles, the lashings' winding, the bark, the loose log's run of 0.9 m.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/log_raft.py.
- normal mapping (bark): a bark relief picture on every log. ropes, loose log: the same file.
- water interaction: not built (a film lays its own water).
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: every sawn end an open black hole (faces turned in: walk check fails on them); the lashings stand off the poles like hoops and are too yellow; the fourth picture against the light; the raft touches the frame's edge. Open and spec ok.

## r2
- defects: ends and rings right now; the lashings still read as thin staples; the sawn faces too orange and new; the third picture cuts the loose log's tip; the fourth against the light. Open, walk and spec ok; 73,800 triangles.

## r3
- defects: the lashings read as tied rope now; the fourth picture cuts the far log at the left (camera moved back for r4). Open, walk and spec ok; 80,232 triangles.

## r4
- defects: seen after the photographs: the bark's picture is stretched round the log (furrows thin as straw); the punting pole lies through the tops of the lashings. Open, walk and spec ok.

## r5
- defects: none that stops it. The bark reads broad now (still painted strokes, not cut furrows; no branch stubs as in the photograph); the punting pole lies clear of the ropes. Open, walk and spec ok; 80,232 triangles.

Final seen at full size by the library session: the cross poles hover about a hand above the logs and seem to stand on their ropes as on legs; the ropes hang loose; the poles' ends are flat brown discs. Sent back, not saved.

## Film, final (r5 module)
- defects: at full size the cross poles hovered above the thinner logs and stood on their ropes; the pole ends flat brown discs; the bark's picture in hard little bricks. Rebuilt: the poles lie on every log, 8 mm bedded in; four taut
  turns in an X at each crossing, on log and pole all the way, with a knot and two short ends; sawn ends on the poles; soft long cracks in the bark.

## r6
- defects: the pictures first did not finish (a blur on every bark stroke took minutes without a graphics card; now one blur per layer). Seen after: each cross pole bent up and down with the logs like a snake, the ropes turned
  under the pole in a zigzag. Open, walk and spec ok.

## r7
- defects: none that stops it. Cross poles straight and level, bedded in the eight logs they are roped to (the thinner logs hang from them, up to 2 cm over the ground); the ropes go from the grooves between the logs over the
  pole, tight. Still soft: the rope reads a little flat and bright where it leaves a groove; no branch stubs on the bark. Open, walk and spec ok; 123,788 triangles; loose log draws out clear of every rope.

## r8
- defects: none that stops it. The punt pole lies slantwise on the two cross poles, its handle end over the loose log where a kneeling hand closes on it (hand test on GitHub: STAGECHECK pass, both pictures seen).
  The loose log has no grip: a kneeling hero cannot reach a log 20 cm off the ground in the hand test (11 to 19 cm short); it still draws out. Soft: in the close view the pole's underside stands clear of the logs
  (that is where it rests on the cross poles, out of the picture). Open, walk and spec ok.

## r9
- defects: the pole's grain ran round the pole like rings, so it looked turned, not peeled; pole ends stick out about 0.27 m past the outer cross poles. Pole lies flat on the cross poles, loose log draws out clean. Grain fixed after this round (a lengthwise peeled-wood picture).

## r10
- defects: none that stops it. Grain now runs along the pole (hand test on GitHub: STAGECHECK pass, picture viewed). Still soft: pole plain and light beside the bark logs; ropes read as loops standing on the cross poles; dark ground patches come from the meadow set. Open, walk and spec ok; rough and mid judged pass.
