// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_demo.js: viewer scene for sets/town.js, a gallery of three framed 9:16 views on a sunny day (?m=sets/town_demo, t = view number).
// Exports: VIEWS (camera position, look-at, fov, shadow framing), streets(ctx) (stand-in crossroads surface) and demo(ctx) → { dur, update(t) }.
// Views: 0 the square with the town hall and its bell tower · 1 the east street with shops, awnings and hanging signs · 2 wide high view over the roofs to the church.
// Light: state 'hillrace' (sunny morning, sun from the south-east, so the town hall front and the north side of the east street are lit); ?light=<state> tries another state.
//   Sky: world/sky_simple.js preset 'summer', baked as the environment light of that state. A weak hemisphere fill as in the films the town was made for.
//   The state's own shadow framing is meant for another set, so every view sets its own (ctx.setShadow); post comes from the state only.
// Streets: town.js leaves the crossroads inside ±72 m to the film. streets(ctx) draws a simple one: asphalt, red bike lanes, centre dashes, zebra crossings,
//   raised sidewalks (y = 0 … CURB) with curbs along the arms and in the four corners of the square, where the trees, lamps and cafe tables of the town stand.
// Pattern for a film: build the town once, add the film's own crossroads, set the light state, then per frame ctx.setCam(pos, look, fov) and ctx.setShadow(view shadow).
import * as THREE from 'three';
import { canvasTex } from '../core/util.js';
import { build, LAYOUT, TOWN_PAL } from './town.js';

const { CURB, ARM, SQ, ARM_LEN: AL, LANE, BIKE } = LAYOUT, PI = Math.PI, C = h => new THREE.Color(h);

export const VIEWS = [
  // the square: from the east end of the square (south-east corner sidewalk) across it to the town hall on the west side, its clock gable and bell tower
  { pos: [19, 2.4, 3], look: [-25, 9.5, 17], fov: 62, sh: { cx: -4, cz: 10, half: 42, dist: 160 } },
  // the east street: from the south sidewalk looking west, the sunlit north row of shops with awnings and signs on the right, the square at the end
  { pos: [63, 1.7, 6.4], look: [40, 6, -8], fov: 56, sh: { cx: 48, cz: 0, half: 30, dist: 160 } },
  // high over the south-east roofs toward the church in the north-west (green copper spire), the whole town in between
  { pos: [62, 44, 58], look: [-62, 14, -58], fov: 52, sh: { cx: -20, cz: -20, half: 115, dist: 420 } },
];

// planar rectangle at height y with UVs in units of `tile` metres
function plane(x0, x1, z0, z1, y, mat, tile = 1) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
  const m = new THREE.Mesh(g, mat); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; return m;
}
const boxAt = (x0, x1, y0, y1, z0, z1, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; return m; };

// stand-in crossroads surface (see header); returns the group (already added to ctx.scene)
export function streets(ctx) {
  const g = new THREE.Group(); g.name = 'townStreets';
  const asphaltT = canvasTex(256, 256, (c, w) => { c.fillStyle = TOWN_PAL.asphalt; c.fillRect(0, 0, w, w);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { const v = 40 + r() * 50; c.fillStyle = `rgba(${v},${v},${v + 4},.5)`; c.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2); } }, { repeat: true });
  const walkT = canvasTex(256, 256, (c, w) => { c.fillStyle = TOWN_PAL.walk; c.fillRect(0, 0, w, w); c.strokeStyle = TOWN_PAL.walkD; c.lineWidth = 5;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, w); c.moveTo(0, i * w / 4); c.lineTo(w, i * w / 4); c.stroke(); } }, { repeat: true });
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltT, roughness: .9, envMapIntensity: .5 });
  const walk = new THREE.MeshStandardMaterial({ map: walkT, roughness: .85, envMapIntensity: .55 });
  const curb = new THREE.MeshStandardMaterial({ color: C(TOWN_PAL.curb), roughness: .7, envMapIntensity: .6 });
  const bike = new THREE.MeshStandardMaterial({ color: C(TOWN_PAL.bikeLane), roughness: .85, envMapIntensity: .5 });
  const paint = new THREE.MeshStandardMaterial({ color: C(TOWN_PAL.paint), roughness: .6, envMapIntensity: .6 });
  const E = 72, W0 = LANE + BIKE;                                              // edge of the stand-in; road + bike lane half width (5.5 m) = curb line
  g.add(plane(-E, E, -E, E, 0, asphalt, 4));
  // per arm direction: a = along the arm (x for the east/west arms, z for north/south), p = across
  const R = (a0, a1, p0, p1, alongX) => alongX ? [a0, a1, p0, p1] : [p0, p1, a0, a1];
  for (const alongX of [true, false]) for (const s of [-1, 1]) {
    const lo = W0, hi = AL, sa = (u, v) => s > 0 ? [u, v] : [-v, -u];
    for (const sp of [-1, 1]) {                                               // red bike lanes on both sides of the road
      const [p0, p1] = sp > 0 ? [LANE, W0] : [-W0, -LANE], [a0, a1] = sa(lo, hi), [x0, x1, z0, z1] = R(a0, a1, p0, p1, alongX); g.add(plane(x0, x1, z0, z1, .004, bike));
      const [w0, w1] = sp > 0 ? [W0, ARM] : [-ARM, -W0], [b0, b1] = sa(SQ, AL), q = R(b0, b1, w0, w1, alongX);   // sidewalk strip along the arm beyond the square
      g.add(boxAt(q[0], q[1], 0, CURB, q[2], q[3], curb)); g.add(plane(q[0], q[1], q[2], q[3], CURB + .002, walk, 1.2));
    }
    for (let a = 17; a < AL - 1; a += 4) { const [a0, a1] = sa(a, a + 2), q = R(a0, a1, -.07, .07, alongX); g.add(plane(q[0], q[1], q[2], q[3], .005, paint)); }   // centre dashes
    for (let p = -W0 + .5; p < W0 - .4; p += 1.0) { const [a0, a1] = sa(12.5, 15.5), q = R(a0, a1, p, p + .5, alongX); g.add(plane(q[0], q[1], q[2], q[3], .006, paint)); }   // zebra crossing
    { const [a0, a1] = sa(16, 16.4), q = R(a0, a1, s > 0 === alongX ? -LANE : 0, s > 0 === alongX ? 0 : LANE, alongX); g.add(plane(q[0], q[1], q[2], q[3], .006, paint)); }   // stop line on the incoming lane
  }
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) {                       // square corners: sidewalk from the curb line to the facades
    const x0 = Math.min(sx * W0, sx * SQ), x1 = Math.max(sx * W0, sx * SQ), z0 = Math.min(zParam * W0, zParam * SQ), z1 = Math.max(zParam * W0, zParam * SQ);
    g.add(boxAt(x0, x1, 0, CURB, z0, z1, curb)); g.add(plane(x0, x1, z0, z1, CURB + .002, walk, 1.2));
  }
  ctx.scene.add(g); return g;
}

export async function demo(ctx) {
  const st = ctx.Q.get('light') || 'hillrace';
  const sky = await (await import('../world/sky_simple.js')).build(ctx);
  ctx.setState(st, false, true); sky.set('summer'); sky.bake(st); ctx.setState(st, false, true);
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .34));
  streets(ctx);
  const town = await build(ctx); window.SET = town;   // debugging handle
  let cur = -1;
  return { dur: VIEWS.length, update(t) { const i = Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; ctx.setState(st, false, true); }
      ctx.setCam(v.pos, v.look, v.fov); ctx.setShadow(v.sh); ctx.setFocus(30, { max: 0 }); } };
}
