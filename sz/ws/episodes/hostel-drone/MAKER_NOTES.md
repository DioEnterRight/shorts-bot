# Maker notes for the judge: hostel-drone

What looks strange but is meant. An entry explains only its own thing in its own seconds; hands, sound and captions are never excused, and a fault inside these seconds is still a fault.
The numbers are plans in the scene data, not proof that the picture shows them: please look.

| shot | from | to | looks strange | why it is meant | number in the scene data |
|---|---|---|---|---|---|
| l1-l2 | 0.00 | 4.04 | The drone lies crooked, one arm snapped, one rotor and one foot missing | It is broken; that is why he sells it | film.js scene 0: drone.mended(0) |
| l4, l9, l10 | 6.14 | 17.43 | Three hard cuts at 6.14, 15.07 and 17.43 s; light and place jump | That night; the corner under the stair at the same hour; Sunday evening | clock.js K.c1 6.14, K.cn 15.07, K.c2 17.43; film.js api.cuts |
| l6 | 9.69 | 10.36 | The warden holds a hand round nothing | His umbrella is gone; the hand still knows it | clock.js K.grab 9.79: the hand opens |
| l7 | 10.44 | 12.28 | Sonu presses a bell that is not there | His bicycle bell is stolen; it comes back on the drone in l12 | clock.js K.ring 11.16 |
| l8 | 13.21 | 15.07 | The camera goes up the front and in through a window | The window is open above a closed grill | sets/hostel.js WIN: sill 10.25, height 1.60; grill top 10.81 |
| l9 | 15.07 | 17.43 | A big dark rotor on the wall that turns, stops, turns | Shadow of the drone they are mending in torch light (a flat shape on the wall, the engine casts no torch shadows) | film.js 'rotor shadow' |
| l10-l20 | 18.93 | 44.23 | The drone hangs in the air with nothing under it | It flies; its rotors carry it | clock.js way(): height 0.03 at 18.93 s, 5.36 at 20.92 s, 11.24 at 32.83 s |
| l10-l20 | 18.93 | 44.23 | The rotors are see-through discs, not blades | Fast blades | way.spin(): blur 1.00 at 19.93 s |
| l11-l20 | 18.93 | 44.23 | One arm is a kitchen ladle, one foot umbrella cloth, a bicycle bell on top | The stolen things are its new parts (line l12 says it) | film.js scene 2: drone.mended(1) |
| l14-l15 | 26.19 | 30.74 | It tips, shakes and sinks; the picture nearly stands still | The stumble; the one rest of the camera | height 8.40 at 26.19 s, 7.15 at 26.81 s, back at 30.74 s; way.bad() = 1.00 |
| l11-l16 | 18.93 | 31.14 | Lights of a floor go on by themselves | Each floor wakes up when the drone passes | clock.js K.floor 19.28, 19.56, 20.57, 25.29 |
| l17-l18 | 33.44 | 37.18 | The tag does not hang straight down, its thread is slanted | He draws it to the grill with two fingers | TAG -7.5, 11.02, 0.2; drone -7.4, 11.22, 1.02; he stands at -7.86, 9.3, -0.46 |
| l18 | 33.44 | 37.18 | The first word of the tag has a thick red line through it | The point of the film: "नहीं" is struck out, "उड़ेगा" is left | things.js tag set({ struck: 1 }) |
| l19-l20 | 37.18 | 41.23 | People very small, seen steeply from above | His view from the top floor | floor height F[3] = 9.3; camera.js beat at 37.60 s |
