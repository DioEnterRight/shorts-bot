# barbed_wire_fence: rounds

## Brief
- Story use: replaces blend/fence_barbed (16 placements in places.json: reel_pow_camp, reel_border_road, both channels). Seen behind the action, panels tiled at 5 m.
- Type: WW2 German prisoner of war camp fence, Stalag Luft III, Sagan, 1942-45.
- Real sizes: 10 ft = 3.05 m high, double rows 5 ft apart (module builds one row). Old kit model: 5.01 x 1.79 x 0.13 m, so the new one stands 1.26 m taller: set h if a shot needs the old height.
- Sources: b24.net/powStalag3.htm (US report, 1945-11-01, read in full); Doyle et al. archaeology paper (square twisted core, long barbs) and the overhang/upright rows: search summaries only, page refused (403) or not opened; Wikipedia "Barbed wire" (gauge, tension).
- [A]: strand heights and spacing, post size and spacing, arm, barb length and spacing, upright spacing, colours, wire drawn about 8 mm (real 2.5 mm).
- Moves: nothing. No gate or cut-strand state (no source for either on this type).
- Closest pack module: props/polder_buildings.js fence(). model_lib.py beside has no entry for new ids (that file is not mine to edit): not run.
- Triangle budget: about 20k a 5 m panel (old kit model 18.7k).

## Before r1 (24 December)
- target_m no longer taken from the build. Height 3.05 m above ground is sourced (b24.net; 486th.org repeats it); other accounts say 8 to 10 ft (search summaries). Sunk foot 0.2 m [A] -> 3.25. Length 5.14 and depth 0.52 are [A] design values: the size row proves the height only.
- Model changed: post lowered 2.5 cm so that the top barb, not only the top strand, is at 3.05.
- walkcheck blank: fixed by the camera path (a slant view along the run); clear, blank, backs pass. No geometry or check changed.
- Demo: the uneven-ground run now has its earth under it, from the same height function.
- Doyle paper: Keele copy 403, no post or barb figures found elsewhere: barb length and spacing stay [A].

## r1 (sheet r1/sheet.jpg; spec ok, 5.15 x 3.26 x 0.52, 20116 tri)
Defects: posts are smooth boxes with a black line down each face (the plank texture's gap) and black rectangles: no timber; arms read as two loose slats, no joint iron; barbs are flat stars with no wire wound round the strand; the twist is so coarse the strand reads as a flat ribbon, and brown like bronze; staples read as black bars; uneven-run earth a smooth orange blob. Far view: wire thin but readable.
