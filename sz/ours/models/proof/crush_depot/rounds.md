# crush_depot: a railroad's small wooden combination depot, Texas, 1896

Brief: the depot of the film "Crash at Crush" (Texas, 1896), built inside that film as a front with one office and never judged. The story needs the ticket window on the platform (the clerk
stamps and sells, the shutter comes down at the end), the waiting-room door (the agent walks out), a camera that flies in through the window and turns round in the office. Here it becomes a whole
building: ticket office, waiting room, baggage room, freight room. The front, its measures and the module's API stay as the film has them.

Sources, both opened and read on 27 December 2026:
- **Berg 1893**: Walter G. Berg, *Buildings and Structures of American Railroads*, New York 1893, chapter XIX "Combination Depots" and the appendix "Specifications for Depots, Classes A and B" (Pennsylvania Lines);
  archive.org, item buildingsstructu00berguoft (public domain).
- **NPS Kansas**: *Historic Railroad Resources of Kansas*, National Register multiple property form 64500223, property type "Combination depot"; npgallery.nps.gov/NRHP/GetAsset/NRHP/64500223_text.

What they say, and what the model does with it:
- A combination depot is passengers and freight under one roof, with one man in one office for tickets, telegraph and freight (Berg). Nearly always three rooms: waiting room at one end, office in the middle, freight and
  baggage at the other end; one storey, gable roof, wide eaves on brackets, bargeboards, board-and-batten or clapboard, often upright below the sills (NPS Kansas). Model: the same order of rooms.
- Baggage: a small space in one corner of the freight room is picketed or partitioned off, so that it can be locked (Berg). Model: the picketed baggage room.
- Sizes: Berg's standard plans of 1887 are 16 x 40 ft and 20 x 44 ft; the depot at Farmersville, Texas, is 20 ft wide. Model: 19.7 x 36.1 ft (6.0 x 11.0 m), between them in width, shorter than both [A: the film's front].
- Low platforms on all sides, the front one 14 ft wide in the 1887 plans (Berg). Model: all round, 3.2 m in front [A], 1.6 m behind, 1.5 m at the ends.
- Ticket window: an upward sliding panel, an oak shelf two inches thick on neat brackets, 20 x 24 inches (Berg, appendix); a wrought-iron wicket is specified for another station. It opens into the waiting room as a rule; a ticket window that leads on to
  a platform is named too (Berg, passenger depots). Model: on the platform, 1.10 x 1.07 m and with a brass grille [A: the film's window, larger so that the clerk is seen].
- Outside doors with panels and a fixed transom over them; windows hung to slide, two casings an inch thick (Berg, appendix); double-hung wooden sash (NPS Kansas). Model: the same; the upper sash is fixed [A].
- Freight door 6 x 7 ft, sliding, on barn-door hangers with a rail (Berg, 1887 plans and list of materials). Model: 1.83 x 2.13 m.
- All rooms but the freight room: a wainscot of beaded strips 3 1/2 ft high with a moulded cap, plaster above it; the freight room lined with rough boards, plank floor (Berg, appendix). The model's freight room has a board ceiling as well [A].
- Stove on a cast-iron pan, stovepipe, brick chimney, seats, shelves, an operator's table with the telegraph (Berg, list of materials and appendix; NPS Kansas for the telegraph).
- Roof of shingles (Berg, 1887 plans).

Assumed [A]: the colours (ochre with dark brown trim, the film's choice. No source found gives this railroad's colours; Berg has one railroad building in light brown with dark trimmings), all heights, the rooms' own sizes, the baggage-room door, the stove's
type and its door, the travel of every part, the lamps, the train board, the check board, the hooks and racks, the end of the era. The depot has no bay window on the track side: Berg wants one always, NPS Kansas knows small
depots without. The letters "M. K. & T. RY." are the railroad of the story. No town's name is shown: the story does not name it.

Keywords: procedural architecture, procedural modeling, PBR materials, weathering, shadow mapping, global illumination (a warm bounce light by hand).

Not built here: the clerk's stamp, tickets, tray, ink pad and calendar are models of their own (another build). `anchors.calendar` is the calendar's slot. Benches, stove, shelves, racks and the telegraph are fitted to the building.

Before the first picture (rays, no render): what the film's version lacked: two dark boxes stood in for the waiting room, nothing behind the office, walls with one skin, a window that was a picture, the open shutter went
through the office ceiling, the door turned through its jamb, the chair rail ran across the doorway, two counter tops lay in one plane, the shelf with the ticket books was closed in behind a panel. All rebuilt. opencheck 85 of 85, walkcheck 10 of 10 parts.

## r1
- defects: the size row failed (17.9 m): the demo turned the model with its light, so the tools measured the turned box. The railroad's name on the frieze stood behind an eave bracket ("M. K." could not be read). A bracket hung before the
  waiting-room door's transom, another over the window's casing. The openings showed the yellow boards' cut ends with black lines (no jambs). The pan under the stove was a blue-white mirror and its door white, the stove a black
  silhouette. Big dark knots repeat over the freight room, the counter and the floors. The waiting room's plaster is bare. Half of the first two pictures is dirt.
- changed: the sun is turned, not the model; the name between two brackets; brackets clear of door and window; board jambs in every opening; grey cast iron for stove, pan and door; own boards with small knots and butt joints for lining and
  floors; a framed time table and a rail of coat hooks; the views aimed higher.
- through place(), from the film's first camera: the front stands as in the film's own picture (`_from_film/frame.jpg`): same boards, light, sign, window, grille, ticket case.

## r2
- defects: the pan under the stove reads blue-violet and the band on the stove's top white; the stovepipe is a black line without a round side. Big dark knots of the pack's wood repeat on the counter, its shelves and the platform. The grain
  of the rough boards breaks along one level line about 1.9 m up (the picture's upper and lower edge do not meet), the same on the red board doors. Short sticks (joists, pickets, shelf slats) show butt joints and nails in the air. The
  two brackets under the ticket ledge poke through its front board as dark squares. Views 0 and 7 are half dirt.
- changed: grain that closes over the picture's edge; own oak, platform and door boards with few small knots; one-piece sticks without joints; pan, band and pipe in dull iron; shorter ledge brackets; views aimed higher and nearer.
- kept: from the oblique view 0 the first letter of the railroad's name goes behind an eave bracket, as it would; from the front the name stands free between two brackets. The shelves and racks are empty: only what is fitted to the
  building is built here.
- measured: size 11.08 x 6.69 x 14.24 m, 90,490 triangles, all spec rows ok (`r2/spec.json`).

## r3
- defects: none that needs a new build. Left as they are: the pan and the freight room's floor look violet in the shade (the evening sky of this light state, the floor beside them has the same tint); single dark knots in the pack's painted
  trim over the ticket window; the grain of the counter's top runs over its front edge as short upright lines.
- seen repaired: the lining's grain runs through without the level break; counter, shelves and platform without the big repeated knots; joists, pickets and slats in one piece; stove, band and pipe in one dull iron with a round side; no
  bracket ends in the ledge's front board.
- through place() from the film's first camera (sheet `depot_place`): sign, grille, boards, window, ticket case and light as in the film's picture; the platform now has its own planks with butt joints.
- measured: size 11.08 x 6.69 x 14.24 m, 90,490 triangles, all spec rows ok (`r3/spec.json`).

First rough film (module cad603afce1e1a83; opencheck, walkcheck and stagecheck pass), seen close: three things the round's sheets were too far off to show. So round 3 is not the last one:
- defects: every upward face of the stove shines royal blue (the open sky mirrored in a metal that stands under a ceiling). The boards of the freight door look like a curtain (relief of the grain too deep). The pack's trim has round dark
  knots that read as holes in the panelled office door, and black lines across the casings.
- changed: stove, pipe and door in dull iron that mirrors almost nothing; flatter grain on the board doors; own dark brown trim without knots and lines.

## r4
- defects: a strip of yellow board, 2 cm wide, shows between the wainscot and the casing of the waiting-room door. The front post of the baggage rack stands in the end of the window's sill. All boards of the two board doors carry the same
  piece of the picture (one row of equal knots). The grain on the front edge of the counter and of its shelves stands upright, with black lines. The pan under the stove is still violet.
- seen repaired: the stove is dull iron without blue faces; doors, casings and battens in one brown without holes or lines.
- changed: the wainscot goes under the casing; the post moved clear of the sill; every door board its own piece of the picture; grain along the edges of level pieces; the pan in rust brown.
- measured: size 11.08 x 6.69 x 14.24 m, 90,490 triangles, all spec rows ok (`r4/spec.json`).

## r5
- defects: a yellow line one pixel wide beside the waiting-room door: the casings stood 1 cm off the wall and the boards showed behind them.
- seen repaired: wainscot closed to the casing; rack post clear of the sill; door boards each with their own grain; level grain on counter and shelves; the pan is brown.
- changed: casings of doors, windows and ticket window lie on the wall.
- measured: size 11.08 x 6.69 x 14.24 m, 90,490 triangles, all spec rows ok (`r5/spec.json`).

## r6
- defects: none that needs a new build. Left as they are: the upward faces of the stove keep a muted blue tint, and the freight room's floor a violet one (the evening sky's light from above reaches into rooms in this engine); a few yellow
  points of single pixels at the edge of the waiting-room door; the first letter of the railroad's name behind an eave bracket from the oblique view.
- seen repaired: the yellow line beside the door is closed; all casings lie on the wall.
- `side_by_side.jpg`: the pack's two places as drawn on 28 December, ours from this round.
- measured: size 11.08 x 6.69 x 14.24 m, 90,490 triangles, all spec rows ok (`r6/spec.json`); module ebfed64eae5cb1dc, on which the door test is drawn.
