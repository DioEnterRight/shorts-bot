# Nimbu, design (our own story, "story": "own")

**Core.** A vegetable seller stands behind an old wall where nobody ever comes. So every day one lemon "falls": out through the gate, down the whole bazaar.
Everybody who tries to catch it only knocks it on. The four who bring it back find the cart, and buy. The lemon has a red dot, so that it comes home.

**Story type.** A chase with a sly last line. Mood: playful, funny, curious.

**Three openings looked at.** (1) CHOSEN: macro of a lemon with a red dot on a slanting board; it tips and falls. (2) The policeman stops a lemon like a car: funny, but
it needs the chase before it. (3) Four people stand in line behind a wall: gives the joke away.

**Place.** The bazaar street (sets/bazaar.js), late violet evening with warm lamps (light violet_evening). The street runs along x; the empty lot with the big tree lies behind
the old wall on the left row (x 9.2 to 14.2, z -6 to -13.6); its narrow gate stands open. People are 25 metres apart, each at their own work:
didi at her cart in the lot (12.9, -8.2) · tea man at his stall by the road (3, -2.6) · boy on the other pavement (-2.5, 3.8) · policeman in the middle of the crossing (-9, 0) ·
the old uncle on a stool by the road far down (-18, 2.6).

**Camera.** One flight without a cut; it belongs to the lemon. First with the lemon, then with whoever fails at it, then with the four who carry it home, over the wall.
| line | picture | camera | sharp |
|---|---|---|---|
| l1 | lemon with a red dot tips off the slanting board | macro at the board, drops with it to the ground | lemon |
| l2 | didi leans over the board and calls | low behind the lemon, looking back up at her, then turns with it | lemon, didi |
| l3 | out through the gate, the whole bazaar | behind the lemon through the gate, rises over the street | street |
| l4 | tea man bends and grabs, his fingers push it on | from the lemon round to his hand | fingers, lemon |
| l5 | he looks after it, runs | round to his face | tea man |
| l6 | the boy runs at it, hands low | the lemon comes at the lens, the boy behind it | boy |
| l7 | his shoe hits it, it shoots over the road | whip along with it | shoe, lemon |
| l8 | the policeman steps in its way, hand up | low, he is huge | policeman |
| l9 | between his boots and on | through between the boots, turn back to his face | lemon, policeman |
| 0.5 s, l10 | slower; stops at his boot; up the old uncle | creeps on the ground, then up along him | lemon, uncle |
| l11 | he holds it up, the three come running | half round him, the runners grow behind him | lemon, uncle |
| l12 | the four go back up the bazaar in a loose string | high from behind, the lamps, the street | the four |
| 0.5 s, l13 | the empty board, then the cart, then the four come in | rises from the board over the wall's height | board, cart |
| l14 | uncle passes the lemon to the policeman, looks at the tomatoes | close from the cart's side | uncle, lemon |
| l15 | didi with a tomato in her hand | round to her | didi |
| l16 l17 | tea man points; the boy's eyes over the edge | slides along the edge of the cart | tea man, boy |
| l18 | the line at the cart | from above, a quarter circle | the line |
| l19 | the policeman turns the lemon, finds the red dot | macro on his fingers, up to his face | red dot |
| l20 | didi takes it, looks once along the customers | round to her | didi |
| 0.6 s, l21 | she lays it on the board, one finger on it, small smile | down to the same picture as frame 0, hold | lemon |

**Needs list** (source, opening, surface, seat, hand).
- Lemon: 9 cm long (a little larger than life), yellow, red dot on one side, seen from the first frame. From the board to the ground, through the gate, over the pavement edge onto
  the road. It only moves when something moves it: the board's slope, the tea man's fingers, the boy's shoe, a stone, and it slows down on the road. Then in the uncle's right hand
  (thumb and two fingers), carried up the street, passed to the policeman at the cart (l14), taken by didi from his hand (l20), from her onto the board.
- Slanting board: a short plank on the cart's edge, 12 degrees, with a thin rim at its upper end. Didi's finger lets the lemon go in the first frame and holds it in the last.
- Gate: two narrow iron wings, open against the wall before the film starts. Opening 1.1 m: they go in one after the other.
- Cart: the bazaar's vegetable cart (cart_vegetables) on the lot's ground, tomatoes in front.
- Tea stall: the street's snack cart (it is part of the set). The tea man stands before it with empty hands.
- Uncle's stool: a stool of the set's kind by the road; he sits on it (sitOn).
- People: exactly five. The first wide look down the street (l2) shows the three helpers and the uncle small at their places; didi is seen in l1 (hand) and l2 (at the gate).
**Mute test.** Lemon falls, everybody misses it, a boot stops it, they bring it back, a hidden cart, a line of buyers, the red dot, the board again. Reads without sound.
**Made up.** Nobody in it is real; the description says so.

- **Story shape (advice, not a rule):** object_road: the planted lemon is the hero, it goes from hand to hand and ends where nobody expected. This film has 23 short spoken lines instead of 13 (Dio: under 45 s, nothing compulsory), so no `variety/plan.json` is given: the machine would count its 13 lines as a rule.
