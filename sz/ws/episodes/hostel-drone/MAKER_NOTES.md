# Maker notes for the judge: hostel-drone

What looks strange but is meant. An entry explains only its own thing in its own seconds; hands, sound and captions are never excused, and a fault inside these seconds is still a fault.
The numbers are plans in the scene data, not proof that the picture shows them: please look.

| shot | from | to | looks strange | why it is meant | number in the scene data |
|---|---|---|---|---|---|
| l1-l2 | 0.00 | 3.50 | The drone lies crooked, one arm snapped, one rotor and one foot missing | It is broken; that is why he sells it | film.js scene 0: drone.mended(0) |
| l4, l9, l10 | 5.45 | 15.79 | Three hard cuts at 5.45, 13.44 and 15.79 s; light and place jump | That night; the corner under the stair at the same hour; Sunday evening | clock.js K.c1 5.45, K.cn 13.44, K.c2 15.79; film.js api.cuts |
| l6 | 8.75 | 9.47 | The warden holds a hand round nothing | His umbrella is gone; the hand still knows it | clock.js K.grab 8.85: the hand opens |
| l7 | 9.55 | 10.81 | Sonu presses a bell that is not there | His bicycle bell is stolen; it comes back on the drone in l12 | clock.js K.ring 10.07 |
| l8 | 11.65 | 13.44 | The camera goes up the front and in through a window | The window is open above a closed grill | sets/hostel.js WIN: sill 10.25, height 1.60; grill top 10.59 |
| l9 | 13.44 | 15.79 | A big dark rotor on the wall that turns, stops, turns | Shadow of the drone they are mending in torch light (a flat shape on the wall, the engine casts no torch shadows) | film.js 'rotor shadow' |
| l10-l20 | 17.54 | 44.86 | The drone hangs in the air with nothing under it | It flies; its rotors carry it | clock.js way(): height 0.03 at 17.54 s, 5.34 at 19.83 s, 11.25 at 32.77 s, 11.39 at the end |
| l10-l20 | 17.54 | 44.86 | The rotors are see-through discs, not blades | Fast blades | way.spin(): blur 1.00 at 18.54 s |
| l11-l20 | 17.54 | 44.86 | One arm is a kitchen ladle, one foot umbrella cloth, a bicycle bell on top | The stolen things are its new parts (line l12 says it) | film.js scene 2: drone.mended(1) |
| l14-l15 | 25.18 | 30.34 | It tips, shakes and sinks; the picture nearly stands still | The stumble; the one rest of the camera | height 8.44 at 25.18 s, 7.09 at 25.80 s, back at 30.34 s; way.bad() = 1.00 |
| l11-l16 | 17.54 | 30.74 | Lights of a floor go on by themselves | Each floor wakes up when the drone passes | clock.js K.floor 17.89, 18.41, 19.38, 24.28 |
| l17-l18 | 33.02 | 36.71 | The paper tag appears under the drone only at the window | It was tucked under the belly; it drops out when the drone nods | clock.js K.tag 33.38: drops in .4 s; TAG -7.4, 10.99, 1.2 |
| l18 | 33.38 | 36.71 | The first word of the tag has a thick red line through it | The point of the film: "नहीं" is struck out, "उड़ेगा" is left | things.js tag set({ struck: 1 }) |
| l19-l20 | 36.71 | 41.86 | People very small, seen steeply from above | His view from the top floor | floor height F[3] = 9.3; camera.js beat at 37.13 s |
