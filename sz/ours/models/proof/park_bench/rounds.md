# park_bench: rounds

## Brief
- Story use: replaces blend/bench_wood (reel_dutch_square, reel_harbour) and blend/bench_green (reel_rail_yard); the colour is a setting.
- Type: Paris Davioud bench, single-sided, 1860s on. It is a Paris bench: in a Dutch square or a rail yard it is a stand-in for the period, not a local type.
- Real sizes: 2000 x 615 mm, seat 430, back 980; slats 135 x 35 (two, seat) and 135 x 45 (back). Old kit model: 1.8 x 0.94 x 0.59.
- Sources: urban-services.fr Davioud "simple" sheet (read), fr.wikipedia.org/wiki/Banc_Davioud (read). Slat sizes: search summary of the supplier.
- [A]: casting curves (drawn by hand, no drawing traced) and thickness, side positions, feet, paint colours. The arms of Paris are left out.
- Moves: nothing (the seat does not fold).
- Rig fit: seat .43 m; the pack sit() pose puts the knee at about .415 m.
- Closest pack module: none is a park bench (props/coach.js has plain coach benches). model_lib.py beside not run (no entry for new ids).

## r1 (sheet r1/sheet.jpg; spec ok, 2.00 x 1.00 x 0.62, 15220 tri) - only picture round
- defects: the oak is near black with no grain; Japy bolts are bright silver dots; the castings read as smooth bent pipe, no moulded relief or sand-cast surface; the seated figure fills and cuts the close views. Not at the pack's level (pack_closest.jpg).
After it: cause of the black oak found by reading kit/mat.js woodTex: gap: 0 divides by zero and darkens every pixel as the gap between boards. Set to .004 in the module; not rendered.

## r2
- defects: two of three views cut the bench off; the paint is worn to one even pale line on every edge.

## r3
- defects: none that stops it; the pale line along worn edges is still very even.
