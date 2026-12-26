# ship_cannon: rounds

## The type
An English iron 6-pounder of the late 17th century on a wooden sea carriage with four trucks: the bow-chase gun of HMS Dartmouth (wrecked 1690), with breeching rope and quoin. The sailing-pirate years.

## Sources (read 2026-12-26)
- P. McBride, "The Dartmouth, a British frigate wrecked off Mull, 1690, 3. The guns", Int. J. Nautical Archaeology 5.3 (1976): https://i.rcahms.gov.uk/canmore-pdf/WP00000739.pdf (opened; text and the measured drawings seen).
  Says: 6-pounder, bore 3.6 in, length 84 in (2.13 m), 22 calibres; metal at the vent 1 1/6 bore, at the trunnions 5/6, at the muzzle neck 3/8; trunnions 3/7 of the length from the base ring, their axis under the bore; broad arrow on the first
  reinforce (the Duart Castle 6-pounder). Fig. 2B: the mouldings, read off with its scale bar: about 2.29 m over all with the cascabel.
- Falconer's marine dictionary, "carriage of a cannon": https://paulturnbull.org/project/southseas/refs/falc/0264.html and 0265.html (opened): two cheeks, two axletrees with solid trucks and linch pins, a transom over the fore axle two
  shot diameters high and one broad, cap squares with eye and joint bolts and a fore lock, a bed for the breech, trucks as broad as the cheeks, breeching through ring bolts, eye bolts for the tackles.

## Target (set before the build)
- length 2.29 (gun, from the drawing), [A] width over the trucks 0.72, [A] height to the breech 0.78.
- target_m = [0.720, 0.780, 2.290]

## [A] assumed
No measured carriage of this gun is known to us: cheeks 9 cm (one bore) and 1.28 m long in steps, trucks 36 and 31 cm, the heights, the quoin's size and run, 5 degrees of elevation, the rope's thickness and lie, the smoke. Gun tackles and
rammer are not part of the model.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/ship_cannon.py; the rope in the module (it follows the breech).
- metal reflections: the iron gun. particles (smoke): K.set({ fire }).
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.

## Rounds

## r1
- defects: the views cut the gun off and two look at its shaded side (black); the iron burns white against the sun; the timber orange and new, like toy wood; the smoke thin; the rope's coils make the width 3.3 % over. Open and walk pass.

## r2
- defects: the firing view cuts off the carriage's rear; the elevated view cuts the drawn quoin; the breech's rear face stands in its own shade and reads as a dark hollow from behind. Iron, timber, rope and smoke read well; open, walk and spec ok.

## r3
- defects: the quoin, drawn right back, hangs off the end of its bed and would tip (run cut from 16 to 11 cm, the bed 4 cm longer, elevation 5 degrees). The rest reads well; open, walk and spec ok.

## r4
- defects: none that stops it. The drawn quoin rests on its bed; the breech's rear face stands dark when the sun is in front of the gun. Open, walk and spec ok; 96,444 triangles.
