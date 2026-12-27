# film.js

The engine is there: renderer, light, people, camera, captions, hands. Drive it, never rebuild it. Work only in `org/ws/episodes/<video>/`.

1. Read the head of `film.js` in that folder (the contract) and `org/pack/plugin/skills/org-visual/references/engine.md`, `characters.md`, `camera.md` when you need them, one at a time.
2. People: `cast/`. Places: `sets/`. Things: `props/`. `python studio.py library` names them; read the head of a file before you use it.
   A line with `"who"`: that person says it, so only that mouth moves, from the line's first word to its last: `E: { ...E, ...talkE(t, t > L.TL_(n) && t < L.TLE(n) ? 1 : 0) }` (`cast/figure.js`), and we see the face. The narrator has no mouth.
   The `faces` of lines.json: `import { feelings } from './lib/feeling.js'` does every face short, mid and long: `const F = feelings([[L.T(i), 'surprise', 'long'], ...], { of: n => exOf(def, n, R6.EX) })`, then `draw({ ...S, ...F(t) }, { t })`.
   short: the face only. mid: the face and the head. long: the whole body goes along (`A.react`, `A.laugh`), and the camera stays near and still.
3. Times come from the words: `L.T(i)`, `L.LINE(n)`, `L.TL_(n)` of `core/layout.js`, never bare seconds.
4. Things in hands: `import * as ST from './lib/staging.js'`, `ST.track(...)` with a grip (`sides`, `round`, `handle`); seats: `ST.sitOn`; openings: `ST.doorGate`. Every moving thing has a name (`obj.name`).
5. Effects: the ones the engine already has stand in your brief, sorted by this film's mood. Never build one again; read the head of its file first. See inside: `import * as XRAY from './kit/xray.js'`, the outside
   first, one glowing colour, then closed again, and it stands in `intended`.
6. `build(ctx)` also returns `subjects(t)`, `contacts(t)`, `cuts` and `staging`: the checks read them (the rules in your brief say how).
<!-- only:hi -->
7. First line of `build(ctx)`: `romanCaptions(L)` from `./lib/roman.js`. The captions are Roman, never Devanagari.
8. This library is Indian. The other places in `engine/sets/` are only there because the light plans stand on them: take their light, not their buildings, unless the story really plays there.
<!-- /only -->
