# film.js

The engine is there: renderer, light, people, camera, captions, hands. Drive it, never rebuild it. Work only in `org/ws/episodes/<video>/`.

1. Read the head of `film.js` in that folder (the contract) and `org/pack/plugin/skills/org-visual/references/engine.md`, `characters.md`, `camera.md` when you need them, one at a time.
2. People: `cast/`. Places: `sets/`. Things: `props/`. `python studio.py library` names them; read the head of a file before you use it.
   A line with `"who"`: that person says it, so only that mouth moves, from the line's first word to its last: `E: { ...E, ...talkE(t, t > L.TL_(n) && t < L.TLE(n) ? 1 : 0) }` (`cast/figure.js`), and we see the face. The narrator has no mouth.
   The `faces` of lines.json: `import { feelings } from './lib/feeling.js'` does every face short, mid and long: `const F = feelings([[L.T(i), 'surprise', 'long'], ...], { of: n => exOf(def, n, R6.EX) })`, then `draw({ ...S, ...F(t) }, { t })`.
   short: the face only. mid: the face and the head. long: the whole body goes along (`A.react`, `A.laugh`), and the camera stays near and still.
3. Times come from the words: `L.T(i)`, `L.LINE(n)`, `L.TL_(n)` of `core/layout.js`, never bare seconds. `python studio.py words <video>` lists every word with its number and second.
4. Things in hands: `import * as ST from './lib/staging.js'`, `ST.track(...)` with a grip (`sides`, `round`, `handle`); seats: `ST.sitOn`; openings: `ST.doorGate`. Every moving thing has a name (`obj.name`).
   What stays fixed and is only gripped (a ladder's rail, a door's pull, a lever): `build` also returns `railGrips: [{ who, hand: 'L' or 'R', part: '<its name>', t0, t1 }]`, and the hand closes round it (`lib/boarding.js`).
   A door or a lever moves because a hand is on it, in the picture. On a ladder a person faces the ladder, the hands go up from rung to rung, each boot on a rung.
   A soft thing (pillow, blanket, sack) lies on something or hangs in a hand; a sitting person's legs run over the edge of the seat.
   Letters on a thing: a font that travels with the film (the caption font, `document.fonts.load` first). The families in `kit/letter.js` are on a Mac only.
   The captions stand in the band from 62 to 76 % of the height. While a card, a sign or a clock is there to be read, it stands above 58 %, whole, with no head, hand or caption over it; the same for a face and a held thing.
5. Effects: the ones the engine already has stand in your brief, sorted by this film's mood. Never build one again; read the head of its file first. See inside: `import * as XRAY from './kit/xray.js'`, the outside
   first, one glowing colour, then closed again, and it stands in `intended`.
6. `build(ctx)` also returns `subjects(t)`, `contacts(t)`, `cuts` and `staging`: the checks read them (the rules in your brief say how).
<!-- only:hi -->
7. First line of `build(ctx)`: `romanCaptions(L)` from `./lib/roman.js`. The captions are Roman, never Devanagari.
8. This library is Indian. The other places in `engine/sets/` are only there because the light plans stand on them: take their light, not their buildings, unless the story really plays there.
<!-- /only -->
