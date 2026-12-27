# kattumaram: rounds

Built and run first as log_raft (r1 to r3 below); renamed: the old made/raft_logs is a flat raft of round logs, which is its own model (log_raft).

## The type
A raft kattumaram of the Tamil Nadu coast, the small three-log one (chinnamaram): three squared and curved logs lashed with coir rope, a separate upturned stem piece at the bow, a paddling oar. It is the lashed-log raft of the sea whose
sizes are on record; it is not a castaway's raft.

## Sources (read 2026-12-26)
- T. R. Menon, Inventory of kattumarams and their fishing gear in Andhra Pradesh and Tamil Nadu, BOBP/WP/2, FAO Bay of Bengal Programme, 1980: https://bobpigo.org/publications/BOBP_WP_2.pdf (opened; text, drawings and photographs seen).
  Appendix 3C, three-log chinnamaram: centre log 5,300 mm, side logs 4,350 mm, 900 mm broad at the stern lashing, 400 mm at the bow lashing, log widths 300 to 340 mm, 140 mm thick. 3B: the curve in side view (stem tip highest). 3D: the
  stem piece's outline. 3E: how the lashing goes round. Appendix 4: paddling oar 2,000 mm, shaft 50 mm, blade 600 x 240 x 15 mm. Text 4.2: each log shaped with a fore and aft curve, all logs meet at the stem, the stern ends in steps.

## Target (set before the build)
- 0.90 broad (3C), [A] 6.10 long with the stem piece's overhang (5.30 is the centre log) and 0.60 high at the stem tip (scaled from 3B).
- target_m = [0.900, 0.600, 6.100]

## [A] assumed
The stem piece's length and rise, the dishing of the cross-section, rope 25 mm, four turns a lashing, the wood's colour, the sea patch. No bark: the logs are dressed, so the redo list's bark map is not used.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/kattumaram.py.
- ropes, loose log: the two lashings; K.set({ loose: 1 }) casts them off and lays one side log apart.
- water interaction: K.set({ water: 1 }), a patch of sea round the hull.
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: opencheck failed (a part named "paddle handle" read as something that works: it is the oar's shaft, renamed); three views cut the raft off; the sea is a small clear sheet with the ground's grass seen through it; the sawn ends
  go black in shade. The logs, lashings and stem read as the drawings show.

## r2
- defects: the sea, made large, floods the hedge and trees behind; the bow tip still touches the edge of two views. Logs, lashings, stem piece, oar and the cast-off state read well; open, walk and spec ok.

## r3
- defects: none that stops it. The sea patch runs out softly and lies under the raft; the ground's tufts show through it from below; the sawn ends are dark where the sun does not reach them. Open, walk and spec ok; 37,706 triangles.

## r4
- defects: the first run under the new name; the fourth picture cuts the bow off at the left edge (camera moved back for r5). The sea is out of the demo. Open, walk and spec ok.

## r5
- defects: none that stops it; the fourth picture is taken against the light, the hull dark there. Open, walk and spec ok; 37,706 triangles.

## r6
- defects: (changed for it) both shaft ends rounded, pale end grain.

Model judge: the paddle shaft's end reads as an open tube.
