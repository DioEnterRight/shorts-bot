# film.js

The engine is there: renderer, light, people, camera, captions, hands. Drive it, never rebuild it. Work only in `org/ws/episodes/<video>/`.

1. Read the head of `film.js` in that folder (the contract) and `org/pack/plugin/skills/org-visual/references/engine.md`, `characters.md`, `camera.md` when you need them, one at a time.
2. People: `cast/`. Places: `sets/`. Things: `props/`. `python studio.py library` names them; read the head of a file before you use it.
3. Times come from the words: `L.T(i)`, `L.LINE(n)`, `L.TL_(n)` of `core/layout.js`, never bare seconds.
4. Things in hands: `import * as ST from './lib/staging.js'`, `ST.track(...)` with a grip (`sides`, `round`, `handle`); seats: `ST.sitOn`; openings: `ST.doorGate`. Every moving thing has a name (`obj.name`).
5. See inside, when a line explains an inside: `import * as XRAY from './kit/xray.js'` (its head says how), or take a side wall away and give it back. The outside first, one glow colour, then closed again.
6. `build(ctx)` also returns `subjects(t)`, `contacts(t)`, `cuts` and `staging`: the checks read them (the rules in your brief say how).
<!-- only:hi -->
7. First line of `build(ctx)`: `romanCaptions(L)` from `./lib/roman.js`. The captions are Roman, never Devanagari.
8. This library is Indian. The other places in `engine/sets/` are only there because the light plans stand on them: take their light, not their buildings, unless the story really plays there.
<!-- /only -->
