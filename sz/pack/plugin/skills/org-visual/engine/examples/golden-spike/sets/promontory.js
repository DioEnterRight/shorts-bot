// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/promontory.js: Promontory Summit, 10 May 1869, for the golden-spike episode. A dressed COPY of sets/desert_range.js (catalog `desert_range`):
// its terrain, ground colours, mesa sky and flora (via sets/promontory_flora.js, no yuccas / prickly pears / barrel cacti, stage and track kept clear),
// WITHOUT the 1940s deck, container, air base, windsock, road and fx. Added: one straight track along X (props/train.js track()), a telegraph pole line
// behind the track (z = POLE_Z, every 30 m), a painted board "PROMONTORY SUMMIT · MAY 10, 1869" (sets/hill_signs.js stationBoard), a worker cluster
// (tie stack, rails, water barrel, hand cart) and two tents far back, a hemisphere bounce light like the range.
// Units: metres, Y up, track along X at z = 0, rail head y = L.RAIL_TOP, the golden spike at x = 0; camera side = +Z.
// Light: state 'promontory_day' (a copy of desert_range_day with the sun moved to the front right so faces toward +Z are lit) registered here; sky preset desert_day.
// build(ctx, o) → { group, groundY(x, z), fitShadow(cx, cz, half), poleTop(i), POLE_Z, update(t) }.
import * as THREE from 'three';
import * as L from '../core/layout.js';
import * as M from '../kit/mat.js';
import { buildTerrain, makeMats, registerRangeStates, STATES_RANGE } from './desert_range_kit.js';
import { buildFlora, setFlora } from './promontory_flora.js';
import { track } from '../props/train.js';

export const ORG = [0, 0, -8];        // range local (0, 0, 8) = world (0, 0, 0): the stage sits south of the old deck yard (bare trampled ground behind the track)
export const POLE_Z = -11;            // telegraph line behind the crowd
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export function registerStates() {
  registerRangeStates(L);
  if (!L.STATES.promontory_day) L.STATES.promontory_day = { ...STATES_RANGE.desert_range_day, sun: D(0.55, 0.62, 0.56), I: 3.8, env: 1.0, post: { ...STATES_RANGE.desert_range_day.post, expo: .82, sat: 1.85, contrast: .6 },
    label: 'Promontory noon: high sun from the front right (east-south-east), torn white clouds, warm dry ground' };
}

export async function build(ctx, o = {}) {
  registerStates();
  const { scene, util } = ctx, R = util.rng(1869), group = new THREE.Group(); group.name = 'promontory';
  const RX = ORG[0], RY = ORG[1], RZ = ORG[2];
  const land = new THREE.Group(); land.position.set(RX, RY, RZ); group.add(land);
  const mats = makeMats(ctx, { sign: ' ', label: ' ' });
  const terr = buildTerrain(mats.ground); land.add(terr.mesh);
  // flora: keep the track bed, the stage circle and the crowd area clear (local range coords: world z = local z + RZ)
  setFlora((x, z, r) => { const wx = x + RX, wz = z + RZ; return Math.abs(wz) < 3.0 + r || Math.hypot(wx, wz) < 9 + r || (wz < 0 && wz > -9 && Math.abs(wx) < 12) || (wz > 0 && wz < 9 && Math.abs(wx) < 9); },
    ['yucca', 'pear', 'barrel']);
  buildFlora(ctx, land, mats, terr.hAt, [], R);
  const groundY = (x, z) => RY + terr.hAt(x - RX, z - RZ);
  // track (ties on the trampled ground, no ballast bed: people stand between the ties)
  group.add(track(ctx, { x0: -90, x1: 90, z: 0, y: L.RAIL_TOP, ballast: false }));
  // telegraph pole line along the track behind the crowd: poles every 30 m from x = -300 to 300, two cross-arms, glass insulators, two sagging wires
  const poleM = M.timber('#6a553f', { worn: .5 }), insM = M.matte('#bfe3d8', .25), wireM = M.matte('#1d1c20', .6);
  const tops = [];
  for (let x = -300; x <= 300; x += 30) {
    const h = 7.0 + R() * .4, y0 = groundY(x, POLE_Z) - .05;
    group.add(M.G.mesh(new THREE.CylinderGeometry(.1, .13, h, 9), poleM, x, y0 + h / 2, POLE_Z));
    group.add(M.G.mesh(M.G.rbox(.1, .1, 1.8, .01), poleM, x, y0 + h - .5, POLE_Z));
    for (const s of [-.75, .75]) group.add(M.G.mesh(new THREE.CylinderGeometry(.035, .03, .1, 8), insM, x, y0 + h - .4, POLE_Z + s));
    tops.push([new THREE.Vector3(x, y0 + h - .35, POLE_Z - .75), new THREE.Vector3(x, y0 + h - .35, POLE_Z + .75)]);
  }
  const wires = [];
  for (let i = 0; i < tops.length - 1; i++) for (const k of [0, 1]) { const a = tops[i][k], b = tops[i + 1][k], pts = [];
    for (let s = 0; s <= 10; s++) { const t = s / 10; pts.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 1.1 * 4 * t * (1 - t), a.z]); }
    wires.push(M.G.tube(pts, .007, 24)); }
  { const m = new THREE.Mesh(M.G.merge(wires), wireM); m.castShadow = false; group.add(m); }
  // painted board on two posts, back left, readable above the caption band
  try {
    const SN = await import('./hill_signs.js');
    const b = SN.stationBoard('PROMONTORY SUMMIT', 'MAY 10, 1869', 3.4, .95, 7); b.position.set(-6.2, 2.75, -2.8); b.rotation.y = .32; group.add(b);
    for (const s of [-1.45, 1.45]) group.add(M.G.mesh(M.G.rbox(.12, 2.6, .12, .02), poleM, -6.2 + s * Math.cos(.32), 1.3, -2.8 - s * Math.sin(.32) - .08));
  } catch (e) { console.warn('sign', e); }
  // worker cluster left of the Central Pacific engine: a stack of ties, three rails, a water barrel with a dipper, a hand cart
  const tieM = M.timber('#4a3828', { worn: .6 }), barM = M.wood({ col: '#8a6a44', boards: 6, worn: .4 });
  const wk = new THREE.Group(); wk.position.set(-7.2, 0, 2.2); wk.rotation.y = .25; group.add(wk);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - (r > 2 ? 1 : 0); i++) wk.add(M.G.mesh(M.G.rbox(2.5, .15, .22, .015), tieM, 0, .075 + r * .15, (i - 1.5) * .27 + (r % 2) * .1));
  for (let i = 0; i < 3; i++) wk.add(M.G.mesh(M.G.rbox(4.2, .12, .07, .01), M.steel(.45), .2, .66 + .12 * (i === 1), -.1 + i * .12));
  wk.add(M.G.mesh(M.G.lathe([[0, 0], [.27, 0], [.31, .45], [.27, .9], [0, .9]], 18), barM, 1.9, 0, .9));
  { const cart = new THREE.Group(); cart.position.set(-1.6, 0, 1.4); wk.add(cart);
    cart.add(M.G.mesh(M.G.rbox(1.3, .08, .8, .01), tieM, 0, .55, 0));
    for (const sx of [-.45, .45]) for (const zParam of [-.42, .42]) cart.add(M.G.mesh(new THREE.CylinderGeometry(.25, .25, .05, 16).rotateX(Math.PI / 2), M.iron(.5), sx, .27, zParam));
    cart.add(M.G.mesh(M.G.rbox(.06, .06, 1.3, .01), M.iron(.5), .5, 1.0, 0, 0, 0, .4)); }
  // two canvas tents and a flagpole far back (life and period, never near the stage)
  const canvasM = M.matte('#e8dfcc', .9);
  for (const [x, z, ry] of [[-16, -16, .4], [13, -19, -.3]]) { const t = new THREE.Group(); t.position.set(x, groundY(x, z), z); t.rotation.y = ry; group.add(t);
    const g = new THREE.CylinderGeometry(.05, 1.9, 2.4, 4, 1, false, Math.PI / 4).scale(1, 1, .8); t.add(M.G.mesh(g, canvasM, 0, 1.2, 0)); }
  // light bounced off the sunlit ground (as in desert_range.js)
  const bounce = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); bounce.position.set(0, 1, 0); group.add(bounce);
  const sandC = new THREE.Color(.82, .66, .45);
  const apply = () => { mats.refresh && mats.refresh(); const bk = ctx.sun.intensity * Math.max(ctx.sunDir.y, 0); bounce.color.setRGB(1, .84, .34).multiplyScalar(.45 * bk); bounce.groundColor.copy(ctx.sun.color).multiply(sandC).multiplyScalar(.5 * bk); };
  scene.add(group); group.updateMatrixWorld(true); apply();
  const fitShadow = (cx = 0, cz = 0, half = 16) => ctx.setShadow({ cx, cz, half, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 });
  return { group, groundY, fitShadow, POLE_Z, poleTop: i => tops[i], tops, update(t) { apply(); } };
}

export async function demo(ctx) {
  const P = await build(ctx); ctx.setState('promontory_day');
  return { dur: 3, update(t) { ctx.setCam([6, 2.2, 9], [0, 1.2, 0], 50); P.fitShadow(0, 0, 20); P.update(t); ctx.setFocus(10, { max: 0 }); } };
}
