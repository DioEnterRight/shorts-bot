# stone_crypt: rounds

## The type
A small stone receiving vault of an American cemetery, about 1879: rock-faced sandstone blocks, stepped gables with stone coping and a finial, a slate roof, buttresses, a pointed arch over an iron door, steps up to it; inside, a
chamber with stone shelves for coffins.

## Sources (read 2026-12-26)
- Wikipedia, "Receiving vault": https://en.wikipedia.org/wiki/Receiving_vault (opened): vaults kept coffins on shelves (loculi) behind heavy lockable doors.
- Wikimedia Commons, the 1879 receiving vault of Park Cemetery, Garrettsville, Ohio: https://upload.wikimedia.org/wikipedia/commons/d/d8/Side_view_vault_-_Park_Cemetey_-_Garrettsville_Ohio.jpg (opened and seen): the look.
- National Park Service, sample cemetery nominations: https://www.nps.gov/subjects/nationalregister/sample-nominations-cemeteries.htm (opened): the Oakdale Cemetery public vault is a 16 by 20 foot stone vault: the footprint.

## Target (set before the build)
- footprint 4.88 x 6.10 m (16 x 20 ft) with buttresses; [A] steps 0.60 before it, height to the finial 5.55.
- target_m = [4.880, 5.550, 6.700]

## [A] assumed
The height and every part's size; the raised floor and its steps (the redo list's stair), the solid iron door (the photograph shows an open iron gate: a gate would let the eye through when shut), the whole inside: shelves, coffins,
bier, lantern. No name is carved; a year stone only.

## Keywords this model needs, and where
- procedural modeling, displacement (stone): sz/ours/blender/stone_crypt.py.
- PBR materials, weathering: lib/aged.js. ambient occlusion: baked per vertex.
- volumetrics: the lantern's warm light; no fog is built.

## Rounds

## r1
- defects: the stone's picture one blotched yellow everywhere, the blocks' rock faces too flat to see; the string course runs through the arch head; the medallion an empty hoop; the door flat black; the slates a checkerboard; opencheck:
  the door's top met the lintel, and 34 % (35 wanted) of the rays through the doorway counted as inside parts (the walls' own names were missing from the list).

## r2
- defects: the stone reads as weathered sandstone now; narrow blocks stick out as little pyramids; a tiny end of the string course beside the arch; the x-ray picture is cut at the right; 171,472 triangles counted with the x-ray's
  edge copies in (budget 150,000). Open and walk pass.

## r3
- defects: none that stops it. The rock faces are rounder (cushions) than split sandstone; the side walls carry one more tone of stone than the old photograph. The fifth picture is the x-ray (roof, ceiling and one wall to glass, coffins
  solid). Open, walk and spec ok; 140,504 triangles.

## Film, rough
- defects: the judge never saw the door open (the walk's camera stood so close that the shut leaf filled the picture). The walk now keeps the door and its swinging leaf whole in the picture from 3.4 to 4.8 s (projection computed).

## Film, mid
- defects: sky showed between the gable's stepped stones and the raking coping; a line of sun along the back left corner and the floor inside. The gable stones are now sawn to the rake and the walls behind them reach the coping; the
  inner walls and flags cast shadow from both sides.

## r4
- defects: none that stops it. The gable stones meet the coping. Spec ok; 140,721 triangles.

## Film, final (hanging ring)
- defects: none that stops it. All 24 pictures seen at full size: no sky through a joint, ring stands off the door, inside whole. Soft: the iron door reads near black from the front; the room is dim at the far wall; two
  walk pictures look out over the field with no part of the crypt. Hand test on the ring: STAGECHECK pass, both pictures seen.

## r5
- defects: r4 was measured before the hanging ring got its last place on the iron door, so its count was 576 triangles short. Measured again on the module as it stands; nothing in the module is changed.

Pictures of r5 seen: whole house, door bay with the iron door open, side wall, inside with coffin and lamp, cut-open view: as in r4, nothing broken.
