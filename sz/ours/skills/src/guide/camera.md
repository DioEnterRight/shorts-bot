# The camera plan: camera.json

```json
{"places": [{"lines": ["l1", "l2", "l3"], "people": {"shopkeeper": [0, 0], "buyer": [2.4, -1.8]}}],
 "lines": [{"line": "l1", "side": 200, "size": "close", "in_picture": ["old_lock"], "follow": "old_lock",
            "move": "from the hand along with the lock onto the counter", "why": "the lock is the hook"}]}
```
- `places`: where everybody really stands, in metres on the floor [x, z], and which lines play there. Every line belongs to one place.
- One row for every line. `side` = where the camera stands, seen from the action, in degrees (0 = in front of the person who acts, 90 = at their left hand, 180 = behind, 270 = at their right hand). `size` = close, medium or wide. `in_picture` = who and what is seen (the line's `shows` must be there).
  `follow` = the thing or person the camera goes with, or null. `move` = start, way, end. `why` = what it does for the story.
- Nobody acts, or two act together: `side` is measured from the face you see first.
- Who comes later: give the place a second block in `places` with the later lines and all who are there then, and write the walk in (from where, through what) into `move`. The same place in two blocks is no cut.
- A thing goes from hand to hand only between people an arm's length apart: write the step towards each other into `move`. A hard cut: begin `move` with "CUT:".
- A judge's note on a passed plan is repaired while the film is built, not now.
- `people` lists people only; a car, a table or a stretcher belongs into `move`. The brief gives the seconds of every line: one clear move per line, never a chain of four.
- One continuous camera inside a place, and it may travel on into the next place without a cut (through a gate, along a road). A hard cut only for a new place or time, at most two.
<!-- only:claude -->
- This is your own plan for this one film. Bold where something happens, quiet where that is stronger. The ruler's hints are hints; the judge decides with a viewer's eye.
<!-- /only -->
<!-- only:free -->
- Mix ready moves: along with a hand or a carried thing, a slow push to a face, an arc to the other side of the action, a pull back that shows the place, a pass behind something near.
- The camera follows something on at least every fourth line. No three lines in a row from the same side at the same size. The two people furthest apart stand 3 m or more from each other, not in one row. Not everybody in every picture.
<!-- /only -->
