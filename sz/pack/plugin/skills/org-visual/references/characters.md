# Characters: the rig, costumes, rules

Every character readable on screen is drawn by the shipped rig `cast/figure.js` with a costume definition in `cast/costumes.js`. **Never write a new character system, never draw a character another way** (no flat cards, no 3D mannequins, no generated images in the film), never change the construction. The rig is a 3D skeleton in world metres (IK arms and legs, planted feet, head and face) that is redrawn as a 2D drawing every frame from the camera and the sun, on a card that writes real depth and receives and casts the sun's shadow.

## 1. Using a character in a film

```js
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST, exOf } from './cast/costumes.js';

const hero = R6.make(ctx, CAST.hero);                                   // once, in build()
const E = (def, name, t, seed) => R6.expr({ ...exOf(def, name, R6.EX), blink: R6.blink(t, seed) });
// every frame, in update(ts, tc) — act with tc:
let S = R6.stand(hero.G, [4, 0, -8.4], -2.2, tc, { seed: 2 });         // ground point, yaw (0 = +X, + toward +Z), time
S = A.over(S, A.wave(tc, { side: 'R' }));                               // a gesture layered over the pose
hero.draw({ ...S, E: E(CAST.hero, 'smile', tc, 3), lookAt: [10, 1.7, 2] }, { t: tc });
// hide a character in a shot: hero.draw({ on: false }, { t: tc })
```
`make(ctx, def)` → `{ mesh, G (limb lengths), draw(S, { t }), J (last joints), grip(k), palm(k) }`. The state `S` (full field list in the header of `figure.js`): `pos` ground point under the hips, `yaw`, `hipY | crouch`, `hipOff`, `bob`, `lean`, `roll`, `twist`, `head { yaw, pitch, tilt } | lookAt`, `feet { L, R }`, `hands { L, R }`, `E` face, `talk`, `sq` head squash, `hatUp`/`hatTilt`/`hatOff`, `on`.

**Hands** (`S.hands.L | R`): `p` wrist in world · `grip` palm centre in world · `bar { a, b } | { p, d, len }` wraps the fist around a rail or a handle: **the hand's place on the bar is `p` next to it (`{ bar, p, kind: 'grip' }`); with `bar`, `grip` is ignored** and the fist sits where the shoulder projects onto the bar · `a [forward, out, up]` in arm lengths · `head`/`chest` relative targets · `aim` (point at) · `mix [A, B, u]` (smooth arc between two targets) · `kind` (`fist open grip point two wave pocket`), `spread`, `pole` (elbow). **Feet** (`S.feet.L | R`): `p` ground point, `pitch` (heel/toe roll), `lift`, `yaw`, `pole`.

Motions in `figure.js`: `stand(G, pos, yaw, t, o)`, `walk(G, path, s, o)` (path(s) → ground point; s = metres walked), `kneel(G, pos, yaw, k, side)`, `sit(G, pos, yaw, seatY)`, `mixS(A, B, u)`. The acting library (`acting.js`) is in `expressions-and-acting.md`.

## 2. The look (locked) and what is free

Locked (it is how the rig draws; do not edit these parts of `figure.js`): a big round white head with a thick outline and a frontal drawn face, the headwear on top and tilted, a rounded bell/egg/barrel body with the costume painted on it, thin dark noodle limbs (6.3 % of the head diameter), drawn mittens/gloves and boots, adult proportions (head diameter .52 m, height ≈ 3.45 heads), one scale for all adults.

Free (per character, in its def): costume (colours, painted pieces), body width and profile (`bodyW`, `top`, `flare`, `wp: egg(m, top)`), limb lengths within adult range (`G`), headwear (`hat` shape + `deco` drawing), hair (`hair`, `hairBack`, `hairTop`), face extras (`face`: soot, freckles, a moustache that never covers the mouth), brow colour, mitten/glove/boot colours, `bow` legs, personal versions of expressions (`EX`), one strong trait. Channel-wide choices come from `org-niche` (`character-style.md`).

## 3. Making a new character (copy a def, never start blank)

1. Pick the closest example in `cast/costumes.js`: `HERO` (slim, knitted cap, check jacket, mittens), `OLD` (round, striped cap, overalls, gloves, bowed legs), `FIREMAN` (big round body, beanie, leather apron, gloves), `ENGINEER` (no hat, combed hair, work coat with lapels, tie and a breast pocket; the template for office, lab and city characters), `SHOWMAN` (slim, straw boater, striped jacket, bow tie), `TYCOON` (short and wide, top hat, waxed moustache, tailcoat), `STOKER` (no hat, spiky hair, sailor stripes, denim overalls), `MAYOR` (bald, walrus moustache, robe, chain of office), `AVIATOR` (flying cap with goggles and ear flaps, bomber jacket, scarf), `NURSE` (white cap with a red cross, hair bun, apron, bell skirt), `CAPTAIN` (peaked cap, full beard, double-breasted coat, barrel body), `GUARD` (tall shako with a plume, red tunic, cross belts, tall and thin).
2. Copy it in the episode's `cast/costumes.js` under a new name and add it to `CAST` (`CAST.surgeon = SURGEON`). Change the costume, never the drawing code in `figure.js`: the rig is what makes the figure a flat 2D puppet with an ink outline (`look_pack/char_01_hero.jpg`).
3. Change it against the character's design sheet (`refs/`): colours first (measure them on the sheet), then the costume drawing, then headwear, hair, gloves, boots, body width.
   - Costume drawing: `costume(B)` paints on the body cylinder. `B.panel(phi0, phi1, v0, v1, col)` a coloured area, `B.band(v0, v1, col)` a ring, `B.hline(v, lw, col)` / `B.vline(phi, v0, v1, lw, col)` seams, `B.poly([[phi, v]…], fill, stroke, lw)` a shape (collar, pocket, bib), `B.curve(pts, lw, col)` a line, `B.spot(phi, v, fn)` a small drawn detail (button, badge, stain). `phi` = angle around the body (0 front, + = the character's left), `v` = 0 hem … 1 neck. Because pieces are placed by angle, they slide around smoothly as the figure turns: never paint them flat.
   - Headwear: `hat: { e0, h, r0, r1, dome, col, colD, colL, tilt, k, deco }` (sizes in head radii); `deco(c, A)` adds stripes, a brim, a band, a badge (pattern of `toqueDeco`, `capDeco`, `beanieDeco`).
   - Hair: `Hd.side(side ±1, y0, y1, k, col)` side hair, `Hd.frame(fn)` free drawing in head space; draw the back of the head (`Hd.back`) for views from behind.
4. Render the sheet: `node tools/render.mjs episodes/<slug>/index.html --q "m=cast/costumes_demo&s=1&who=surgeon,nurse" --stills "0,1,2,3,4,5,6,7,8,9,10,11,12,13,14" --dir qc/<slug>/cast` (per character: a five-view turnaround, six expressions; last frame: all together). Put the turnaround on one sheet with `look_pack/char_01_hero.jpg` and the design sheet (`node tools/sheet.mjs qc/<slug>/cast/vs_hero.jpg look_pack/char_01_hero.jpg <turnaround still> refs/<design sheet>`) and check, before any shot:
   - it reads like char_01_hero: flat colour areas, a bold dark outline on the head, body and limbs, a perfectly round white head, thin black stick limbs of the same width, drawn mittens/gloves and boots;
   - no 3D-shaded capsule or egg look: if a design sheet shows one, take only its costume colours and pieces from it, never its shape or shading;
   - the costume matches the design sheet (colours measured on the sheet).

## 4. The rules (from production)

| | rule | how it is kept |
|---|---|---|
| **R1** | **Limb lengths never change.** An unreachable target leaves the arm straight toward it. | lean the body (`lean`, `crouch`), step closer, or move the prop; never stretch |
| **R2** | **Every hand and foot has a target in the world** in every frame: a rail, a wheel, a table edge, the floor. Nothing floats; nothing is re-posed per camera. | side-view debug still without the set (`?c=` camera) |
| **R3** | **Seated figures** sit on the seat geometry (`sit(G, pos, yaw, seatY)`), feet on the floor or pedals. | side still |
| **R4** | **Elbows down and out, knees up and forward** (`pole`); a bend never flips between frames. | preview video |
| **R5** | **The face turns toward the camera** (frontal drawing that slides); from behind you see the back of the head and hair. | turnaround sheet |
| **R6** | **One scale for everyone.** Sets and vehicles in real metres; a head is about the size of a steering wheel. | first still with a character |
| **R7** | **Props are held from below or the side, content readable**; a tap uses a pointing finger. | still at the moment of contact |
| **R8** | **Accessories are small and real-size** (a 5 cm watch, a strap), never a big camera-facing badge. | still |
| **R9** | **Characters take the scene's light** (the state's `puppet` key/ambient, the sun's shadow); the head stays a neutral light tone, never brighter than the sky. | stills in the film's light |
| **R10** | **Big readable faces in the hook**; subtle faces vanish at phone size. | 6 fps strip at phone size |

Placement:
- Build cabins and furniture **around the figure's reach**: a handle within ~.6 m of the shoulder after leaning, pedals ~.75 m from the hips.
- A figure in a small window acts with `leanOut`/`slipHang` (acting library), not with free gestures.
- Moving vehicles stay ≥ 2 m from a figure unless it rides them (`hopOn`).
- A figure the camera passes is fully inside 10–90 % of the frame width or fully outside.

> **Full quality:** the full rig and a costume of its own for every character readable on screen, a turnaround sheet per new character.
> **Cheaper path:** own costumes for the hero and the rival; extras reuse example defs with new colours and stay in the background.
> **You lose:** crowd scenes feel samey.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
