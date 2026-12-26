# A thing the library lacks

<!-- only:free -->
Only when a line of the story names it and `python studio.py library <word>` finds nothing. One thing at a time.
<!-- /only -->
1. `python studio.py library <word>`: is there really nothing? Copy the closest file as your start.
2. Look at photos of the real thing. Pick from `org/ours/MODEL_KEYWORDS.md` only the few keywords it needs. What moves on the real thing is its own part and opens (`org/ours/MODEL_STANDARD.md`, section 0).
3. Write `org/ws/episodes/<video>/props/<name>.js` (a place: `sets/`): `build(ctx, o)` makes the thing in real metres, standing on y = 0, its front towards +Z (a thing that is held: the grip at the origin), and
   gives back `{ group }`; `demo(ctx)` shows it on a ready table, one picture for each view:
```js
import * as THREE from 'three';
export async function build(ctx, o = {}) { const group = new THREE.Group(); group.name = 'old lock'; /* ... meshes with castShadow = receiveShadow = true ... */ o.parent?.add(group); return { group }; }
export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [.4, .5, .9], look: [0, .15, 0], fov: 34 }, { pos: [-.8, .5, .8], look: [0, .15, 0], fov: 34 }, { pos: [0, .9, .8], look: [0, .15, 0], fov: 34 }, { pos: [.2, .25, .45], look: [0, .12, 0], fov: 34 }] }); }
```
   `kind`: counter, wall, floor, yard, street, field. The camera's distance fits the size of the thing.
4. `python studio.py thing <video> shoot props/<name>.js`, open the pictures, repair until you would not notice it among the library's own.
5. `python studio.py thing <video> judge props/<name>.js --kind "pressure cooker" --era 1960,2026 --region India --what "steel pressure cooker" --keywords "clearcoat=the lid; weathering=the base" --facts "..."` and a fresh judge.
   `--quality` also asks how well it is built beside the library's own things (advice only).
6. `python studio.py thing <video> save props/<name>.js`: from now on every video can use it. Put its name into `models` of lines.json.
