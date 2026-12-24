# br_pos_van: LMS-design Post Office Sorting Van, diagram 2167 (pilot of 1g3, lane van)

## Brief
What for: the Up Special of 7-8 August 1963 and any British mail train of 1950-1971; replaces the fictional `mail_van.js` (left as it is).

**The exact type:** LMS design, diagram 2167, lot 1559, built by British Railways at Wolverton 1949/50, the type of **M30272M**.
- Nine built: 30269-30274 and 30297-30299, withdrawn 1973-1977 [RCTS "LMSR/BR Travelling Post Office Vans"; J. Woolley, caption of the photo of M30271].
- M30272M is listed in the robbed train and survives at the Nene Valley Railway [formation list, newrailwaymodellers.co.uk t=44566; carriage survey cs.rhrp.org.uk ref 2388; NVR Travelling Post Office group].
- Sources differ on the year: RCTS 1950, survey and Wikipedia 1949, Woolley 1949/50. Used: 1949/50.
- NOT claimed: this is not the High Value Packages coach. That was M30204M (same formation list), another diagram, whose drawing was not found.
- Era tag 1950-1971: in traffic from 1950; the net and the arms were last used 4 October 1971 [Wikipedia, Travelling post office].

## Dimensions (metres)
| what | value | source |
|---|---|---|
| body length | 60 ft = 18.288 | imber.me.uk/lms.htm (D2167 "60 * 8.8 33 Ton") |
| body width | 8 ft 8 in = 2.642 | the same row; "8.8" read as feet.inches as in its other rows. RWW 1935 gives 8 ft 6 in for the older vans |
| over buffers | 63 ft 8 in = 19.406 | the usual figure for a 60 ft LMS body [A]: not checked against a drawing |
| bogie | 9 ft wheelbase, riveted, single bolster | LMS Society drawing D14/4763 (Jul 1949); modelraildatabase Period III |
| bogie centres 13.26 (43 ft 6 in), wheels 1.105, buffer height 1.054, floor 1.27, cantrail 3.17, roof 3.77 | [A] | proportions measured on the photos of 30271 and 30272 |

Side with the net, measured on the 1976 photo of M30271 (line fitted through both ends and the truss, about 0.1 m exact), from the plain end: toplights 0.82 x 0.20 on a 0.98 pitch, four + eight (one of the eight plated over in 1976), posting box 2.15-2.72, door 4.05-5.14, door 13.01-14.15, recess for the net 14.56-17.20 with its opening 15.92-17.07.

## What works, and who says so
- **P** photos of 30271 (1976) and 30272 (2017); **R** Railway Wonders of the World 1935, "Travelling Post Offices" (text and pictures of a 60 ft LMS sorting carriage); **D** National Railway Museum, list of the Wolverton drawings (titles); **A** assumed.
- **Only P shows diagram 2167.** R and D describe the LMS vans of 1929-1935 (lots P.O.1, 502, 564, 611, 612; also a 1937-49 gangway drawing); what is taken from them is carried over to the 1949/50 van [A].
- Side doors slide, inside the body [P, R "rolled back"]. Gangway doors slide [D "Sliding door gear for gangway doors"]. Gangways stand off the middle [P 30272] and are of the Lansdown pattern [D].
- Net: hinged steel frame with a rope net in a recess of the side [R, P]. One lever works net and door [R]. Traductor arms: four, two at each main door, hinged at the foot, upright when stowed, level for use [R].
- Inside: one room from end to end; counter with a well and pigeon holes down one side, rows of pegs with open bags down the other, swing seats, padded corners [R]; lock-up cupboards under the registered letter set, folding flaps, curtains at the doors, electric oven, sink tap, lavatory, roof tank [D].
- [A]: the outside of the sorting side (one door opposite the main one, the same toplights), which way each door slides, where oven, sink and lavatory stand, all angles and travels, colours inside, plain maroon outside.
- Which side has the frames: on the photo of 30272 the gangway stands towards the side with toplights, door and posting-box end, the aisle side; shelves show across the van behind it. So net, doors and pegs are on +Z here, frames on -Z.
- Conflict: R says the rack runs the full length of its side; a door there (kept so that a script can load from both sides, as with `mail_van.js`) interrupts it. [A]
- One leaf per doorway, with two panes side by side [P 30271, read as one leaf]; which doors carry the arms: "flanking each side of the main entrance doors" [R], so both doors on the net side [A].
- Left out: the royal cipher, "Royal Mail", every badge. Lettering is plain words.

## Build state, 24 December 2026: stopped before the first picture
No picture of this model exists: how it looks has not been seen by anybody, so there is no r1 and no list of defects from pictures. The lead stopped the lane because surfaces will be made another way
(Blender, bevels, real textures, baked wear, GLB). Exact measures, pivots and motions: shorts-bot-local/proof/2026-12-23_lib1g3/van.md.
- opencheck: pass, 43 parts (24 Dec, module as committed). walkcheck: FAIL, 42 of 43 parts: the flush chain is out of the picture, and 51.0-52.4 s show only open air (the camera leaves at end 2).
- Size 19.406 x 3.896 x 2.882 m (over buffers; flange foot to ventilators; over the foot boards). 145,216 triangles.
- Decided while building, all [A]: counter top 0.80 m and pigeon holes 0.80-1.57 m over the floor (they must end under the toplights); 18 columns x 5 rows registered, 54 x 6 sorting; 18 open bags;
  five registered cupboards; exact places of posting tray, flap, seats, sink, oven, lavatory; bogie frame 4.12 m long so that its end bars clear the wheels; floor from 1.15 m up so that the flanges clear it.
- A fixed baffle behind the posting slot [A]: without it one looks out through the slot from inside.
- Known simplification: the walk lets the net down outside, by itself, before the lever is pulled inside; on the real van one lever works net and door.
