// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/skies_demo.js: acceptance demo of the sky library (world/skies.js). Every preset in turn: preset i for t in [i, i + 1), with its light state and its baked
// environment light, over a neutral ground with a few reference objects (pack materials: a white block, a red lacquered box, a timber post, a steel drum, a dark crate).
// The camera stands low (1.7 m) and looks at the horizon 30 deg beside the sun (or the moon, for night presets), horizon at about a third of the frame height.
// Families with a backdrop (desert mesas, winter hill rings) are shown with it on a small ground disc, so the far ground is the backdrop's own.
// URL: ?m=world/skies_demo · ?preset=<name> pins one preset · ?bd=0 no backdrops · ?yaw=<deg> extra turn of the camera · ?pitch=<deg> camera tilt.
// ORDER = the sheet groups (see _internal/frag/skies.md): 0-4 pack day, 5-10 pack dawn/night, 11-16 plain, 17-21 desert, 22-26 winter, 27-31 sea, 32-36 city, 37-41 torn / snow / moonlow.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { build as buildSkies, PRESETS } from './skies.js';

export const ORDER = ['spring', 'mid', 'gold', 'office', 'summer',
  'dawn', 'frost', 'autumn', 'night', 'snight', 'moon',
  'lavender_morning', 'clear_summer', 'hill_day', 'hill_golden', 'overcast', 'drizzle',
  'desert_dusk', 'desert_night', 'desert_predawn', 'desert_dawn', 'desert_day',
  'winter_low_sun', 'winter_afternoon', 'winter_day', 'winter_dusk', 'winter_night',
  'sea_day', 'sea_overcast', 'sea_storm', 'sea_dawn', 'sea_under',
  'city_evening', 'city_morning', 'city_cold', 'city_night', 'city_day',
  'polder_day', 'cumulus_day', 'snow_dawn', 'snow_day', 'moonlow'];
const BACKDROP = { desert: 1, winter: 1 };

export async function demo(ctx) {
  const { Q, scene, post } = ctx, bd = Q.get('bd') !== '0', pin = Q.get('preset');
  const sky = await buildSkies(ctx, { preset: pin || ORDER[0], backdrop: bd });
  ctx.setRange(.1, 4000);
  // snapshot of the post look before any state: restored before every preset, so frames do not depend on the order they are rendered in
  const P0 = {}; for (const [k, v] of Object.entries(post.P)) { if (typeof v === 'number') P0[k] = v; else if (v && v.isColor) P0[k] = v.clone(); }
  const SKIP = new Set(['fogCol', 'fogSun', 'fogDen', 'time', 'waterY', 'skyD', 'dofMax', 'dofFocus', 'dofRange', 'dofFarK', 'dofNearK', 'dofSky']);
  const resetPost = () => { for (const [k, v] of Object.entries(P0)) { if (SKIP.has(k)) continue; if (v.isColor) post.P[k].copy(v); else post.P[k] = v; } ctx.U.expo.value = post.P.expo; };

  // neutral ground: a large disc (sky over a plain) and a small disc (the backdrop of desert / winter shows beyond it)
  const gm = M.matte('#8d8a82', .95), big = new THREE.Mesh(new THREE.CircleGeometry(2500, 96), gm), small = new THREE.Mesh(new THREE.CircleGeometry(160, 96), gm);
  for (const g of [big, small]) { g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g); }
  // reference objects in a group turned with the camera (local -Z = forward)
  const refs = new THREE.Group(); scene.add(refs);
  const put = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; refs.add(m); return m; };
  put(M.G.rbox(2.4, 2.4, 2.4, .04), M.matte('#d9d5cc', .8), -6.5, 1.2, -21, .4);
  put(M.G.rbox(1.6, 1.1, 2.6, .03), M.paint('#a5442c'), 4.2, .55, -14, -.3);
  put(M.G.rbox(.22, 3.2, .22, .02), M.timber('#7a5c40'), -3.4, 1.6, -12.5);
  put(new THREE.CylinderGeometry(.42, .42, 1.1, 24), M.steel(.35), 2.4, .55, -10.5);
  put(M.G.rbox(1.2, 1.2, 1.2, .03), M.matte('#3a3836', .7), -1.2, .6, -27, .8);
  put(M.G.rbox(6, 4.5, 4, .05), M.matte('#b9b2a6', .85), 16, 2.25, -48, -.2);

  const yawOf = v => Math.atan2(v.x, -v.z);
  let cur = '';
  const apply = name => {
    const p = PRESETS[name], st = ctx.L.STATES[p.state] ? p.state : PRESETS[p.fb || 'mid'].state; resetPost(); ctx.setState(st, false, true); sky.set(name); sky.bake(name); ctx.setState(st, false, true);
    const fam = p.family, hasBd = bd && BACKDROP[fam]; big.visible = !hasBd; small.visible = !!hasBd; cur = name;
  };
  return { dur: pin ? 1 : ORDER.length, sky, update(t) {
    const name = pin || ORDER[Math.max(0, Math.min(ORDER.length - 1, Math.floor(t + 1e-4)))];
    if (name !== cur) apply(name);
    const p = PRESETS[name], S = ctx.L.STATES[p.state] || ctx.L.STATES[PRESETS[p.fb || 'mid'].state], night = p.family === 'moon';
    const L = night ? sky.family('moon').raw.moonDir : S.sun, low = L.y < .55;
    const yaw = yawOf(L) + (night ? 0 : low ? .52 : .9) + (+(Q.get('yaw') || 0)) * Math.PI / 180;
    const pitch = (+(Q.get('pitch') || (night ? 26 : 12))) * Math.PI / 180, fov = night ? 64 : 60;
    const f = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)), e = [0, 1.7, 0];
    refs.rotation.y = -yaw; refs.position.set(0, 0, 0);
    ctx.setCam(e, [e[0] + f.x * 10, e[1] + Math.tan(pitch) * 10, e[2] + f.z * 10], fov);
    ctx.setShadow({ cx: f.x * 18, cz: f.z * 18, half: 30, dist: 140 });
    sky.update(t);
  } };
}
