// props/corner_grocery_inside_test.js: shows the inside of the corner grocery alone, behind a plain stand-in for the shop front. View 0 = the sales floor as in the target, 1 = the stock room, 2 = the other side, 3 = close to the counter.
import * as THREE from 'three';
import { DIM } from './corner_grocery_dims.js';
import { kit, PLAN } from './corner_grocery_kit.js';
import { inside, sunIn, WALK_IN, VIEWS_IN } from './corner_grocery_inside.js';
const { X, D, C, TOP } = DIM;
const maybe = async f => { try { return await import(f); } catch (e) { console.warn('inside test without', f, String(e)); return null; } };

export async function demo(ctx) {
  const K = await kit(ctx, { parent: ctx.scene }), S = K.surfaces, w = K.span;
  // the stand-in front: outer skins and a wall with two shop windows and the door's hole
  for (const s of [-1, 1]) { K.put('stand-in wall', S.brick, w(s * (X + .08), s * (X + .2), 0, TOP, -D, 0)); K.put('stand-in front', S.paint('#1f3a2e'), w(s * .6, s * .72, 0, 2.6, -.2, -.05), w(s * 2.1, s * 2.16, .72, 2.6, -.2, -.1), w(s * (X - .2), s * (X + .08), 0, 2.6, -.2, 0), w(s * .6, s * X, 0, .72, -.2, 0)); }
  K.put('stand-in front', S.paint('#1f3a2e'), w(-X - .08, X + .08, 2.6, C + .1, -.2, 0), w(-.6, .6, 2.45, 2.6, -.2, -.05)); K.put('stand-in roof', S.tar, w(-X - .08, X + .08, C + .2, C + .34, -D, 0));
  K.put('stand-in wall', S.brick, w(-X - .08, PLAN.REAR[0], 0, TOP, -D, -D + .12), w(PLAN.REAR[1], X + .08, 0, TOP, -D, -D + .12), w(PLAN.REAR[0], PLAN.REAR[1], PLAN.REAR[3], TOP, -D, -D + .12)); K.put('stand-in shutter', S.oak_dark, w(PLAN.REAR[0], PLAN.REAR[1], 0, PLAN.REAR[3], -D + .02, -D + .08));
  K.put('stand-in entry', S.oak_dark, w(-.6, .6, 0, 2.45, -.18, -.12));
  const inn = await inside(ctx, K);
  // (a file that is not there is an error for the renderer: scale and mill join when their lane has committed them)
  for (const [n, at, ry] of [['cash_register', PLAN.REGISTER, -Math.PI / 2]]) { const m = await maybe(`./${n}.js`); if (m) try { K.place(n.replace('_', ' '), await m.build(ctx, {}), at, ry); } catch (e) { console.warn(n, String(e)); } }
  K.flush();
  const none = Object.fromEntries(K.opens.map(o => [o.name, 0])), api = { group: K.group, set: p => { K.set(p); return api; }, opens: K.opens, sections: K.sections, fixed: { ...K.fixed, 'stand-in': 'test only' }, drawn: K.drawn, state: K.state, anchors: {}, dims: {}, walk: WALK_IN };
  api.set({ open: none, lights: 1 });
  const sun = sunIn(ctx, K), n = VIEWS_IN.length; let cur = -1; ctx.defaultDome.visible = false;
  return { dur: n, model: K.group, api, update(t) { const i = Math.max(0, Math.min(n - 1, Math.floor(t + 1e-6))), v = VIEWS_IN[i];
    if (i !== cur) { cur = i; api.set({ open: { ...none, ...(v.open || {}) }, lights: 1 }); sun(v.room); inn.mirror(v.room === 'sales floor'); }
    ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(new THREE.Vector3(...v.pos).distanceTo(new THREE.Vector3(...v.look)) * .8, { range: 3, max: 2 }); } };
}
