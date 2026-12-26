# mailbox_red: rounds

## The type
A United States post-mounted street letter box of the round-top kind, "Style B", chosen by the Post Office Department late in 1912 and last bought in 1955: a dome-topped iron box, a lid at the top front that pulls down, a
collection door with a card frame below. In coach red, as ordered on 27 February 1913 (rescinded 10 May 1913); in green, the standard from 1905 to 1955, as a setting (build(ctx, { paint: 'green' })): that is the box of the 1916 story
(mailed-bank).

## Sources (read 2026-12-26)
- USPS Historian, "Mail Collection Boxes: A Brief History", March 2017: https://about.usps.com/who/profile/history/pdf/mail-collection-boxes.pdf (opened; text and pictures seen). Says: Style B picked 1912, riveted
  pressed steel (cast iron from 1924); 1923 List of Postal Supplies: No. 2 (medium) 15 1/2 x 9 1/2 x 24 inches; red ordered 27 February 1913, rescinded 10 May 1913; green 1905-1955, olive by 1932; "boxes and posts" painted alike;
  lid near the top that pulls down; raised lettering; white, gold or yellow letters in various years.
- Pictures in that file seen at its own small size: "Style B" box 2014 on its post (arched sides with U.S. MAIL, lid on the front top, LETTERS, card frame below), a red, white and blue Style B box (the same shape).

## Target (set before the build)
- box: 15 1/2 in wide (0.394), 9 1/2 in deep (0.241), 24 in tall (0.610). [A] which of the two small sizes is the width: the sides carry U.S. over MAIL, so they are the narrower faces.
- [A] box floor 36 in over the pavement (0.910), so the top is at 1.520.
- target_m = [0.394, 1.520, 0.241]

## [A] assumed
Post: a turned iron pipe on a bolted flange (none of the pictures shows a 1913 post clearly). Plate thickness 3 to 4 mm, hinge places, lid travel 65 degrees, door travel 110 degrees and its hinge on the left, the sloped floor inside, the
guard under the slot, the lock, letter shapes, the card's words, gilt letters on the red paint, cream on the green. No bag inside: a carrier took the mail out by hand through the door (the file quotes the Department, 1908), so the
"sack" of the redo list is left out. No maker's name.

## Keywords this model needs, and where
- procedural modeling: sz/ours/blender/mailbox_red.py.
- PBR materials, weathering: lib/aged.js. clearcoat paint: the box.
- ambient occlusion: baked per vertex.
- shadow mapping, contact shadows, depth of field: the stage.

## Rounds

## r1
- defects: the lid rubbed the bead under it and left a hair of a gap at its top; the door's edge went into the frame and its knuckles; the four brass screws counted as one flat sheet; a hard step of tone down the front (the paint picture did
  not run on); the red too bright, the dome's highlight banded; the open-lid view cut the box off; the inside very dark. Size 0.7 % off, walk passes.

## r2
- defects: seen at full size none new in the look (tone step gone, red calmer, views whole); opencheck still failed: a ray on the middle line slipped through a mesh edge in the lid, and the door's back lay on the frame's face.

## r3
- defects: none that stops it. With the door open the inside reads dark (its own shade: the letters are lit only where the sun falls). Open, walk and spec ok; 132,288 triangles.
