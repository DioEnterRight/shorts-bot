# cricket_kid: rounds

What was seen (by the builder on the full-size sheets, or by the judge) and what was changed. Verdicts: `director_<stage>.json`.

1. Bat slanted differently per view, dark handle by the ear, no bat from the side (judge r2): bat upright on the back, red grip, the loop runs right round the body.
2. Final r1: from the side the bat was as thick as it is wide and read as a bottle: a slim blade edge on, a long red grip.

**Not accepted (mid r6, the fifth fix round).** The judge's own word is pass and every grip is ok; the verdict stays fix on one remark about the let-go that says "None required".
The round limit holds: he is in `CAST_OPEN`, not in `CAST_IN`. Next run: judge mid again, then final.

Mid (all characters): the faults were in the fixture, not the costumes. The hand opened into a V at let-go (it lifts off closed now); the person never faced the camera
(turns at the end now); the idle hand showed beside the prop (stays behind the body); the bail ended at the fist's edge (8 mm deeper in the grip now); at set-down the
bail poked through the front of the fist on 7 of 11 characters, found by the builder in the finals, not by the judge (the fist passes 3 cm nearer the camera now).
The hand rule of the director turns every remark that points at a grip crop into a blocking one, also "none needed": such remarks cost rounds without a fault behind them.

## 1g4a, 23 December 2026 (fresh start: 0 of 5 judged rounds used; nothing below was judged)

What I saw on the sheets and what I changed:

- r1 of the new costume: the round tufts beside the ears read as headphones, the cap's opening as a black hole, the curl in it as a propeller; the red visor over the cut nape read as a mouth with teeth;
  the dust on the shorts as a shine; the creases in the middle of the tee as a small arrow. Now: flat flicks at the temples, the opening shows forehead, fringe and strap with one lock fallen out,
  the visor from behind is a stitched peak, the nape runs down to a point between two ears, the dust is three finger wipes, the creases sit at the sides.
- The scraped knee is not possible: the rig draws a leg as one dark stroke with no hook for the costume. The shoes are dusty instead.
- The slung bat has a taped toe now, as the 3D bat has: it is the same bat.
- The batting form (CRICKET_BATTER, `FORMS.cricket_batter` in cast_in.js) is made from the same def by one switch: no slung bat, no loop. It is not a key of CAST_OPEN, so `status` does not ask it for verdicts of its own.
- Bat r1: the loft was inside out and the ball marks were rings. Turned, marks softened.
- Grip r1 (numbers from the solved pose, before any render): in the backlift the fist flipped 150 degrees round the handle in one frame, because the bat sweeps past the forearm. The elbows now follow a path
  worked out over the whole drive (tests/bat_fixture/elbows.mjs).
- Fixture r1: light from behind and a blue wall: the boy was in his own shade. Sun in front, lime wash. At the contact the bowed head hid his eyes: he looks a little over the ball.
- Check r1: stagecheck failed once, hand-snap of the left hand at 1.80 s (it left the walk from a rest pose instead of from where it was). Fixed. The one-hand carry bent the wrist 61 of 62 degrees: the arm hangs longer now.

24 December, new fixture. Rough r5 fix: the lock in the cap's opening read as a printed letter: the opening is full of hair now, five strands fall out of it (r6 pass). Mid fix: the lamp's base cut the
crate's edge while he carried it over. Measured for the whole cast (palm over the crate top, walking): 10-22 mm, he had 7 mm: the rig's bob is in metres, too big for his short legs. His def says `amp: .6` now: 15 mm.

25 December, final (fix): the test lamp is as tall as his legs and hid them, and a square of window sun on his chin was read as a band. The final is filmed with the key ring; the hair from the cap no longer hangs over an eye.
