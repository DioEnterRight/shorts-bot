// props/clock_works.js: the parts our clocks and watches share: bevelled plates with worn edges, spoked wheels, the escape wheel and its anchor, coiled springs, hands with real thickness.
// Every shape is built round (0, 0) in the plane XY, its back face on z = 0, so that a wheel turns about its own middle once it is placed.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const G = M.G, PI = Math.PI, V2 = (x, y) => new THREE.Vector2(x, y);
export const circle = (r, x = 0, y = 0, hole = false) => new (hole ? THREE.Path : THREE.Shape)().absarc(x, y, r, 0, PI * 2, hole);
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// the grime and wear layer of lib/aged.js reads aAge = [ao, edge]: bevels and narrow faces count as worn edges
export function worn(geo, k = .5) {
  if (geo.index) geo = geo.toNonIndexed(); const n = geo.attributes.normal, a = new Float32Array(n.count * 2);
  for (let i = 0; i < n.count; i++) { const m = Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))), e = Math.min(1, Math.max(0, (.998 - m) / .13)); a[2 * i] = 1; a[2 * i + 1] = e * k; }
  geo.setAttribute('aAge', new THREE.BufferAttribute(a, 2)); return geo;
}
// for what is turned and polished: its own UVs stay and no wear is laid on by the direction of its faces (both showed as flats and bands on round silver)
export function smooth(geo) {
  if (geo.index) geo = geo.toNonIndexed(); const n = geo.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a[2 * i] = 1;
  geo.setAttribute('aAge', new THREE.BufferAttribute(a, 2)); return geo;
}
// clock and watch glass: clear, its far side not drawn a second time, the room soft in it
export const clockGlass = ctx => M.memo('clock glass', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#e9f0f0', roughness: .16, transparent: true, opacity: .045, depthWrite: false, envMapIntensity: .55 })));
const shape = (pts, holes) => {
  let s; if (typeof pts === 'number') s = circle(pts); else { const o = pts.map(p => V2(...p)); s = new THREE.Shape(THREE.ShapeUtils.isClockWise(o) ? o.reverse() : o); }   // counter-clockwise: only then does ExtrudeGeometry turn the holes the right way
  for (const h of holes) s.holes.push(h instanceof THREE.Path ? h : Array.isArray(h) ? new THREE.Path(h.map(p => V2(...p))) : circle(h, 0, 0, true));
  return s;
};
// a plate from z0 to z1 with the outline given (points, or a radius), holes (point lists, radii or paths); its edges rounded by b inside that outline
export function slab(pts, z0, z1, holes = [], b = 0, seg = 40) {
  b = Math.min(b, (z1 - z0) * .4);
  return new THREE.ExtrudeGeometry(shape(pts, holes), { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: seg }).translate(0, 0, z0 + b);
}
export const roll = (r, h, x, y, z, s = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).rotateX(PI / 2).translate(x, y, z);
// profile [radius, z], anticlockwise; turned whole (no seam) with its corners kept sharp
// (three's toCreasedNormals takes points closer than 1 cm for one: the shape is worked a thousand times its size, or a watch turns out in flats)
export const turned = (profile, seg = 72, phi0 = 0, phi = PI * 2) => { const g = new THREE.LatheGeometry(profile.map(([r, y]) => V2(Math.max(r, 1e-5), y)), seg, phi0, phi).scale(1000, 1000, 1000); return toCreasedNormals(g, .6).scale(.001, .001, .001); };
// the same for what is built flat or merged: round walls shaded round, corners over 34 degrees left sharp
export const creased = g => toCreasedNormals(g.scale(1000, 1000, 1000), .6).scale(.001, .001, .001);
export const ring = (profile, seg = 72) => turned(profile, seg).rotateX(PI / 2);

// a clock wheel: toothed rim, spokes cut out, a boss in the middle
export function gear(r, teeth, t, spokes = 4) {
  const pts = [], add = (a, q) => pts.push([q * Math.cos(a), q * Math.sin(a)]), d = 2 * PI / teeth, root = r - Math.min(r * .12, r * 5 / teeth);
  for (let i = 0; i < teeth; i++) { const a = i * d; add(a - d * .30, root); add(a - d * .18, r); add(a + d * .18, r); add(a + d * .30, root); }
  const holes = [];
  if (spokes && r > .006) for (let i = 0; i < spokes; i++) { const a0 = i * 2 * PI / spokes + .17, a1 = (i + 1) * 2 * PI / spokes - .17, q1 = root - r * .12, q0 = r * .24, h = [];
    for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; h.push([q1 * Math.cos(a), q1 * Math.sin(a)]); }
    for (let k = 8; k >= 0; k -= 2) { const a = a0 + .1 + (a1 - a0 - .2) * k / 8; h.push([q0 * Math.cos(a), q0 * Math.sin(a)]); }
    holes.push(h); }
  return slab(pts, 0, t, holes, 0);
}
// the escape wheel: raked pointed teeth on a light rim
export function escapeWheel(r, teeth, t) {
  const pts = [], d = 2 * PI / teeth, add = (a, q) => pts.push([q * Math.cos(a), q * Math.sin(a)]);
  for (let i = 0; i < teeth; i++) { const a = i * d; add(a, r * .78); add(a + d * .62, r); add(a + d * .68, r * .80); }
  const holes = []; for (let i = 0; i < 4; i++) { const a0 = i * PI / 2 + .2, a1 = (i + 1) * PI / 2 - .2, h = []; for (let k = 0; k <= 6; k++) { const a = a0 + (a1 - a0) * k / 6; h.push([r * .62 * Math.cos(a), r * .62 * Math.sin(a)]); } h.push([r * .2 * Math.cos((a0 + a1) / 2), r * .2 * Math.sin((a0 + a1) / 2)]); holes.push(h); }
  return slab(pts, 0, t, holes, 0);
}
// the anchor over an escape wheel of radius r, pivot at (0, 0), the wheel's middle 1.35 r below
export function anchor(r, t) {
  const c = -1.35 * r, p = (a, q) => [q * Math.cos(a), c + q * Math.sin(a)];
  return slab([[-r * .12, r * .14], [r * .12, r * .14], [r * .16, -r * .08], p(1.02, r * 1.2), p(.86, r * 1.22), p(.84, r * .98), p(1.0, r * 1.02), p(1.2, r * 1.14), [0, -r * .14], p(PI - 1.2, r * 1.14), p(PI - 1.0, r * 1.02), p(PI - .84, r * .98), p(PI - .86, r * 1.22), p(PI - 1.02, r * 1.2), [-r * .16, -r * .08]], 0, t, [], 0);
}
// a flat spiral of wire (mainspring, hairspring, gong) from radius r0 to r1
export function spiral(r0, r1, turns, tube, z = 0, sides = 5) {
  const pts = [], n = Math.ceil(turns * 36);
  for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * 2 * PI, r = r0 + (r1 - r0) * u; pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, tube, sides);
}
// hands, pointing up from the arbor at (0, 0); L = reach, w = half width of the widest part, t = thickness
const flat = (s, t, z) => new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z);
export function hand(kind, L, w, t, z = 0) {
  const s = new THREE.Shape(), q = w * .34;
  if (kind === 'spade') { s.moveTo(-q, -L * .09); s.lineTo(-q * .9, L * .56); s.quadraticCurveTo(-w * 1.5, L * .7, 0, L * .86); s.quadraticCurveTo(w * 1.5, L * .7, q * .9, L * .56); s.lineTo(q, -L * .09); s.closePath(); return [flat(s, t, z), slab([[-q * .55, L * .82], [q * .55, L * .82], [q * .28, L], [-q * .28, L]], z, z + t)]; }
  if (kind === 'beetle') {   // the hour hand of an eighteenth-century watch: a pierced oval body with horns
    s.moveTo(-q, -L * .2); s.lineTo(-q, L * .42); s.quadraticCurveTo(-w * 1.25, L * .5, -w, L * .68); s.quadraticCurveTo(-w * .8, L * .86, -q, L * .88); s.lineTo(-w * .55, L); s.lineTo(0, L * .9); s.lineTo(w * .55, L); s.lineTo(q, L * .88); s.quadraticCurveTo(w * .8, L * .86, w, L * .68); s.quadraticCurveTo(w * 1.25, L * .5, q, L * .42); s.lineTo(q, -L * .2); s.closePath();
    for (const d of [-1, 1]) s.holes.push(new THREE.Path().absellipse(d * w * .42, L * .65, w * .28, L * .12, 0, PI * 2, true, -d * .2));
    return [flat(s, t, z)]; }
  if (kind === 'poker') return [slab([[-q, -L * .22], [q, -L * .22], [q * .5, L * .80], [q * 1.6, L * .86], [0, L], [-q * 1.6, L * .86], [-q * .5, L * .80]], z, z + t)];
  return [slab([[-w, -L * .2], [w, -L * .2], [w * .3, L], [-w * .3, L]], z, z + t)];
}
