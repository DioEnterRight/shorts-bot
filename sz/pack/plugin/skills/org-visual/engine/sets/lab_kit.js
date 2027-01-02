// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/lab_kit.js: helpers of sets/lab.js (1940s field laboratory): layout constants, the 'lab' light state, a geometry collector with vertex colours,
// a bevelled box, wood and stencil textures, the warm interior environment light (ctx.envs.lab_in) and instancing of multi-mesh props.
// Units: metres, Y up, local lab coordinates (floor centre = 0, +Z = the open south side where the cameras stand, -Z = window wall).
// Exports: ORIGIN (default world offset), LAB (room size, bench, rail height), RAIL (hook rail ends, local), TECHS (two worker marks, local), PAL, STATE ('lab' light numbers),
//   registerLabState(L), lin, mul, mix3, TM, Geo, woodTex(), stencilTex(text, o), interiorEnv(ctx), instanceGroup(group, mats).
import * as THREE from 'three';
import { rng, fbm, per, heightTex, canvasTex } from '../core/util.js';

// ── layout (local lab coordinates) ──
export const ORIGIN = [5200, 0, -5200];                                                       // default world offset: an interior far from every exterior set
export const LAB = { w: 6.5, d: 4.6, h: 2.8, bench: { w: 4.4, d: .85, h: .92, z: -1.5 }, railY: 1.95 };   // inside 6.5 x 4.6 m, walls 2.8 m; work bench along the window wall; hook rail height
export const RAIL = [[-1.7, LAB.railY, -1.45], [1.7, LAB.railY, -1.45]];                     // ends of the rail above the bench: 8 hooks between them
export const TECHS = [[-1.0, 0, -.55], [1.25, 0, -.5]];                                       // feet of two workers at the bench
export const PAL = { wood: '#8a7361', woodDark: '#62503f', woodLight: '#a58d76' };
// ── light state 'lab': sun from behind the window wall (backlight through a blind), warm interior environment light, lamps on ──
//   sun = direction TO the sun, col / I = colour and strength, env = sky-light strength, fog = haze colour and density, night / lamps = 0-1, sky = zenith / horizon / ground (dome),
//   post = the look of the 1940s interior (rays through the blind, warm grade). Use with ctx.setState('lab', true) so the interior light ctx.envs.lab_in is used.
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const POST_LAB = { aoRad: .7, aoStr: .7, bloom: .28, thr: 3.0, fogH: .035, fogY: 0, fogMax: .93, sat: 1.52, contrast: .36, sharp: .4, expo: 1.0, split: 0, vig: 0, lift: 0, cs: 0,
  farL: 0, farA: 0, fogInt: 0, uwDen: 0, caust: 0, dofMax: 0, rays: .25, tint: [1.03, 1.0, .965] };
export const STATE = { sun: D(-0.25, 0.42, -0.87), col: [1.0, 0.86, 0.66], I: 3.2, env: 0.8, fog: ['#d9cdb8', 0.0], night: 0.3, lamps: 1.0, sky: ['#e9e2d4', '#e0d2b8', '#8a6f52'], clouds: 0,
  post: POST_LAB, tint: [1, .98, .95], label: '1940s lab interior: sun through a blind in the window wall (backlight), warm lamps' };
export function registerLabState(L) { if (!L.STATES.lab) Object.assign(L.STATES, { lab: STATE }); return 'lab'; }

export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };      // sRGB hex -> linear components
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const TM = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.nv = 0; }
  vert(x, y, z, nx, ny, nz, c, u = 0, v = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.u.push(u, v); return this.nv++; }
  // any three.js geometry (cylinder, lathe, torus...) in one colour, moved by the matrix M
  add(g, M, col) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, base = this.nv; _nm.getNormalMatrix(M);
    for (let k = 0; k < p.count; k++) { _v.fromBufferAttribute(p, k).applyMatrix4(M); _n.fromBufferAttribute(n, k).applyMatrix3(_nm).normalize(); this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, col, uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < p.count; k++) this.i.push(base + k); return this; }
  // bevelled box: faces, bevelled edges (brightened: they catch the light) and corners. uv = (along the longest axis, across) in metres + a random offset so the grain does not repeat
  box(M, sx, sy, zParam, b, col, o = {}) {
    const h = [sx / 2, sy / 2, zParam / 2]; b = Math.min(b, h[0] * .45, h[1] * .45, h[2] * .45);
    const la = sx >= sy && sx >= zParam ? 0 : (sy >= zParam ? 1 : 2), a2 = (la + 1) % 3, a3 = (la + 2) % 3, uo = o.uo || 0, vo = o.vo || 0, edge = o.edge || 1.16; _nm.getNormalMatrix(M);
    const P = (s, f) => { const q = [s[0] * (h[0] - b), s[1] * (h[1] - b), s[2] * (h[2] - b)]; q[f] = s[f] * h[f]; return q; };
    const face = (pts, n, k) => { const a = pts[0], q = pts[1], r = pts[2], gx = (q[1] - a[1]) * (r[2] - a[2]) - (q[2] - a[2]) * (r[1] - a[1]), gy = (q[2] - a[2]) * (r[0] - a[0]) - (q[0] - a[0]) * (r[2] - a[2]), gz = (q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0]);
      const flip = gx * n[0] + gy * n[1] + gz * n[2] < 0, ln = 1 / Math.hypot(n[0], n[1], n[2]), c = mul(col, k);
      const ids = pts.map(p0 => { _v.set(p0[0], p0[1], p0[2]).applyMatrix4(M); _n.set(n[0] * ln, n[1] * ln, n[2] * ln).applyMatrix3(_nm).normalize(); return this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, c, p0[la] + uo, p0[a2] + p0[a3] + vo); });
      if (flip) ids.reverse(); this.i.push(ids[0], ids[1], ids[2]); if (ids.length === 4) this.i.push(ids[0], ids[2], ids[3]); };
    for (let a = 0; a < 3; a++) { const b1 = (a + 1) % 3, b2 = (a + 2) % 3;
      for (const sg of [-1, 1]) { const n = [0, 0, 0]; n[a] = sg; face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const s = [0, 0, 0]; s[a] = sg; s[b1] = i; s[b2] = j; return P(s, a); }), n, 1); }
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const n = [0, 0, 0]; n[b1] = s1; n[b2] = s2; const mk = (t, f) => { const s = [0, 0, 0]; s[a] = t; s[b1] = s1; s[b2] = s2; return P(s, f); }; face([mk(-1, b1), mk(1, b1), mk(1, b2), mk(-1, b2)], n, edge); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) face([P([i, j, k], 0), P([i, j, k], 1), P([i, j, k], 2)], [i, j, k], edge);
    return this; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}

// wood: grain along u (tile 0.7 m x 0.22 m), the grey map multiplies the vertex colour, the normal map adds grooves
export function woodTex() { const f = per((x, y) => .75 * fbm(x * 2.2, y * 13, 4) + .25 * (.5 + .5 * Math.sin(y * 40 + 6 * fbm(x * 1.6 + 3, y * 5 + 1, 3))), 1); return heightTex(256, (u, v) => f(u, v), 1.6, [1 / 1.2, 1 / .3]); }
// stencil lettering (BATS, ICE...): dark letters with stencil bridges, slightly worn
export function stencilTex(text, { w = 512, h = 200, color = '#1c1a17', bg = null, font = 'Impact, "Arial Black", sans-serif', seed = 3 } = {}) {
  return canvasTex(w, h, c => { const R = rng(seed); c.clearRect(0, 0, w, h); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.fillStyle = color; c.font = `${Math.round(h * .78)}px ${font}`; const tw = c.measureText(text).width; if (tw > w * .92) c.font = `${Math.round(h * .78 * w * .92 / tw)}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h * .54);
    c.globalCompositeOperation = 'destination-out'; for (let i = 1; i < 6; i++) c.fillRect(w * i / 6 - 3 + (R() - .5) * 30, 0, 5, h);
    for (let i = 0; i < 260; i++) { c.globalAlpha = .5 * R(); c.fillRect(R() * w, R() * h, 2 + R() * 9, 1 + R() * 3); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; });
}
// warm interior environment light (wooden room, bright window in the -Z wall): stored once as ctx.envs.lab_in
export function interiorEnv(ctx) {
  if (ctx.envs.lab_in) return ctx.envs.lab_in;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize( vD ); vec3 top = vec3( .36, .325, .285 ), mid = vec3( .50, .45, .385 ), flo = vec3( .30, .255, .20 );
      vec3 c = mix( mid, top, smoothstep( 0., .7, d.y ) ); if ( d.y < 0. ) c = mix( mid, flo, smoothstep( 0., -.5, d.y ) );
      c += vec3( 2.0, 2.2, 2.5 ) * smoothstep( .84, .95, dot( d, normalize( vec3( -.15, .2, -1. ) ) ) );
      gl_FragColor = vec4( c, 1. ); }` }));
  const es = new THREE.Scene(); dome.scale.setScalar(50); es.add(dome); return (ctx.envs.lab_in = ctx.pmrem.fromScene(es, 0, .1, 100).texture);
}
// group (a prop made of several meshes) -> a few InstancedMeshes by material; mats = array of Matrix4 placements
export function instanceGroup(group, mats) {
  group.updateMatrixWorld(true); const by = new Map(), m4 = new THREE.Matrix4();
  const push = (mat, g, M) => { let e = by.get(mat.uuid); if (!e) by.set(mat.uuid, e = { mat, p: [], n: [], u: [] }); const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; _nm.getNormalMatrix(M);
    for (let k = 0; k < P.count; k++) { _v.fromBufferAttribute(P, k).applyMatrix4(M); _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); e.p.push(_v.x, _v.y, _v.z); e.n.push(_n.x, _n.y, _n.z); e.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); } };
  group.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m4); push(o.material, o.geometry, m4.premultiply(o.matrixWorld)); } else push(o.material, o.geometry, o.matrixWorld); });
  const out = new THREE.Group();
  for (const e of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2));
    const im = new THREE.InstancedMesh(g, e.mat, mats.length); mats.forEach((M, k) => im.setMatrixAt(k, M)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; out.add(im); }
  return out;
}
