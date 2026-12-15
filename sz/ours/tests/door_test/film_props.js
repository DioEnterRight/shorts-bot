// film_props.js: the two hand-held models of the DOOR-OPEN TEST film (film.js ?part=lamp | bag), in the pack's kitchen, on one slow camera move. 8.6 s each.
//   lamp: on the table, from its lens round to its back door; the door opens on its hinge, the burner is lit, the shade turns red → green inside, the camera at the open door.
//   bag:  on the floor mat; the tie loosens and the mouth opens, the camera rises over it and looks down on the packets.
// ?bad=shut: nothing opens: tools/stagecheck.mjs does not see that, pipeline/director.py door does (opencheck on the module and the judge's question on the film).
import * as THREE from 'three';
import { place, seg, ss } from './core/cam.js';

export async function build(ctx, part, bad, path) {
  ctx.setRange(.03, 60);
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), shut = bad === 'shut' ? 0 : 1;
  let model, update, keys, aim;
  if (part === 'lamp') {
    const L = (await import('./props/br_handlamp.js')).build(ctx, {}); model = L;
    // on the near corner of the table, the lens to the room, the back door to the open side of the kitchen
    L.group.position.copy(at(2.5, .74 + L.dims.H, 1.0)); L.group.rotation.y = .95; ctx.scene.add(L.group);
    const X = 2.5, Z = 1.0, Y = .74 + .2, p = (t, deg, r, h, fov, ly = Y) => { const a = deg * Math.PI / 180; return [t, X + r * Math.cos(a), h, Z + r * Math.sin(a), X, ly, Z, fov]; };   // round the lamp: 270° = the room side (-Z), 180° = the open side (-X)
    keys = [p(0, 268, 1.05, 1.28, 36), p(1.4, 222, .98, 1.26, 36), p(2.6, 176, .86, 1.24, 35), p(4, 150, .7, 1.16, 35), p(5.6, 140, .58, 1.08, 35, .93), p(7.2, 137, .52, 1.06, 35, .92), p(8.6, 136, .49, 1.06, 35, .92)];
    aim = at(X, Y, Z);
    update = t => L.set({ door: shut * ss(seg(t, 2.2, 3.7)), lit: shut * ss(seg(t, 4.2, 5.0)) * (1 + .04 * Math.sin(t * 9) + .03 * Math.sin(t * 23.1)), turn: shut * -Math.PI / 2 * ss(seg(t, 6.0, 7.4)) });
  } else {
    const B = (await import('./props/gpo_mailbag.js')).build(ctx); model = B;
    const X = 1.25, Z = .1; B.group.position.copy(at(X, 0, Z)); B.group.rotation.y = -Math.PI / 2 - .25; ctx.scene.add(B.group);   // the stencil to the open side, on the sun patch
    keys = [[0, -.75, 1.0, .75, X, .42, Z, 40], [1.6, -.45, 1.15, .6, X, .45, Z, 40], [3.2, -.12, 1.5, .5, X, .5, Z, 40], [5, .3, 1.8, .38, X, .48, Z, 40], [6.8, .62, 1.78, .26, X, .4, Z, 41], [8.6, .7, 1.66, .2, X, .36, Z, 41]];
    aim = at(X, .5, Z);
    update = t => B.set({ mouth: shut * ss(seg(t, 1.2, 4.6)) });
  }
  const mv = path(keys), camAt = t => { const c = mv(t); return [...at(c[0], c[1], c[2]).toArray(), ...at(c[3], c[4], c[5]).toArray(), c[6]]; };
  return { dur: 8.6, camAt, cuts: [], noDof: [], model, staging: { establish: 1 }, subjects: () => [],
    update(ts, tc) { const c = camAt(ts); place(ctx, c); update(tc); ctx.setFocus(Math.max(.35, aim.distanceTo(new THREE.Vector3(c[0], c[1], c[2]))), { max: 1.6 }); } };
}
