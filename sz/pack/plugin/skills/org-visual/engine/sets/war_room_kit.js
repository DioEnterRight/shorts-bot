// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room_kit.js: kit of the 1940s war room (sets/war_room.js): layout constants, the 'war_room' light state, a bevelled-box geometry collector (Geo),
// wood and floor textures, materials and a shader patch: the sun of the state only passes through the two windows with blinds (an analytic mask: sharp stripes whatever the
// shadow-map resolution), and the city model on the table has its own states (night, sunrise sweep, alarm, calm) driven by the uniforms CU.
// Units: metres, Y up, local room coordinates (floor centre = 0, windows in the -Z wall, the cameras stand on the +Z side). The window mask is computed in world axes,
// so the room is placed by translation only (no rotation).
// Exports: ORIGIN, ROOM, MARKS, WIN, CITY, SWEEP, STATE, registerWarRoomState(L), lin, mul, TM, Geo, woodTex(), floorTex(), makeKit(ctx, origin).
import * as THREE from 'three';
import { rng, canvasTex } from '../core/util.js';

// ── layout (local room coordinates) ──
export const ORIGIN = [5600, 0, -5200];                                                        // default world offset: an interior far from every exterior set
export const ROOM = { w: 10, d: 8, h: 3.3, table: { w: 3.6, d: 2.4, h: 0.92 } };              // 10 x 8 m, 3.3 m high; the map table in the middle, long side along X
const _m = (x, y, z) => new THREE.Vector3(x, y, z);
export const MARKS = { visitor: _m(-2.3, 0, 1.35), officers: [_m(-.9, 0, -1.75), _m(.55, 0, -1.8), _m(2.0, 0, -1.6)], napkin: _m(-1.25, ROOM.table.h, .78) };   // feet marks (local); napkin with the sketch on the table
// ── light state 'war_room': sun behind the window wall (backlight through two blinds), warm lamp over the table. Use with ctx.setState('war_room', true) (interior light ctx.envs.war_room_in) ──
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const POST_WAR_ROOM = { aoRad: .7, aoStr: .7, bloom: .28, thr: 3.0, fogH: .035, fogY: 0, fogMax: .93, sat: 1.52, contrast: .36, sharp: .4, expo: 1.0, split: 0, vig: 0, lift: 0, cs: 0,
  farL: 0, farA: 0, fogInt: 0, uwDen: 0, caust: 0, dofMax: 0, rays: .25, tint: [1.03, 1.0, .965] };
export const STATE = { sun: D(-0.25, 0.42, -0.87), col: [1.0, 0.86, 0.66], I: 3.2, env: 0.8, fog: ['#d9cdb8', 0.0], night: 0.3, lamps: 1.0, sky: ['#e9e2d4', '#e0d2b8', '#8a6f52'], clouds: 0,
  post: POST_WAR_ROOM, tint: [1, .98, .95], label: '1940s war room: sun through the blinds of the window wall (backlight), warm lamp over the map table' };
export function registerWarRoomState(L) { if (!L.STATES.war_room) Object.assign(L.STATES, { war_room: STATE }); return 'war_room'; }

export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };   // sRGB hex -> linear [r, g, b]
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const TM = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
export const WIN = { xs: [-2.4, 2.4], hw: .8, y0: .92, y1: 2.72, pitch: .06 };   // windows in the -Z wall (room coordinates), blind slat pitch
export const CITY = { w: 1.5, d: 2.05, x: .1, z: -.085 };                            // board with the city model on the table (centre in room coordinates)
export const SWEEP = { dx: -.69, dz: .72, len: 1.256, sun: [.66, .30, -.69] };       // sunrise / bat wave over the model: from the far-right corner toward the near-left one; direction to the low sun

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), UVS = 1.6;
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.nv = 0; }
  v(P, N, C, u = 0, w = 0) { this.p.push(P.x, P.y, P.z); this.n.push(N.x, N.y, N.z); this.c.push(C[0], C[1], C[2]); this.u.push(u, w); return this.nv++; }
  // flat polygon (points in the local coordinates of M); ctr = a point the normal must face away from (otherwise the winding decides)
  poly(M, pts, col, uv, ctr) {
    const P = pts.map(p => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(M)), N = new THREE.Vector3();
    for (let k = 2; k < P.length && N.lengthSq() < 1e-18; k++) N.crossVectors(_a.subVectors(P[k - 1], P[0]), _b.subVectors(P[k], P[0]));
    N.normalize(); let flip = false;
    if (ctr) { const g = new THREE.Vector3(); P.forEach(q => g.add(q)); g.multiplyScalar(1 / P.length); _a.set(ctr[0], ctr[1], ctr[2]).applyMatrix4(M); flip = N.dot(g.sub(_a)) < 0; if (flip) N.negate(); }
    const b = this.nv; for (let k = 0; k < P.length; k++) this.v(P[k], N, typeof col === 'function' ? col(pts[k]) : col, uv ? uv[k][0] : 0, uv ? uv[k][1] : 0);
    for (let k = 1; k < P.length - 1; k++) { if (flip) this.i.push(b, b + k + 1, b + k); else this.i.push(b, b + k, b + k + 1); }
    return this;
  }
  // box with bevelled edges (centred on M). o: b = bevel, edge = brightening of the bevels, g = grain axis (0, 1, 2), flag = fixed uv.x (a marker for the shader)
  box(M, sx, sy, zParam, col, o = {}) {
    const h = [sx / 2, sy / 2, zParam / 2], b = Math.min(o.b === undefined ? .006 : o.b, h[0] * .45, h[1] * .45, h[2] * .45), la = o.g === undefined ? (sx >= sy && sx >= zParam ? 0 : sy >= zParam ? 1 : 2) : o.g, a2 = (la + 1) % 3, a3 = (la + 2) % 3;
    const uo = (this.nv * .0137) % 1, e = o.edge || 1.16, ce = mul(col, e), O = [0, 0, 0], S = [-1, 1];
    const uv = o.flag !== undefined ? () => [o.flag, 0] : p => [p[la] * UVS + uo * 3.1, (p[a2] + p[a3]) * UVS + uo];
    const P = (s, f) => { const p = [s[0] * (h[0] - b), s[1] * (h[1] - b), s[2] * (h[2] - b)]; p[f] = s[f] * h[f]; return p; };
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, w = (a + 2) % 3;
      for (const s of S) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const sg = [0, 0, 0]; sg[a] = s; sg[u] = i; sg[w] = j; return P(sg, a); }); this.poly(M, q, col, q.map(uv), O); }
      if (b > 0) for (const s1 of S) for (const s2 of S) { const q = [[-1, a], [1, a], [1, u], [-1, u]].map(([k, f]) => { const sg = [0, 0, 0]; sg[a] = s1; sg[u] = s2; sg[w] = k; return P(sg, f); }); this.poly(M, q, ce, q.map(uv), O); }
    }
    if (b > 0) for (const i of S) for (const j of S) for (const k of S) { const sg = [i, j, k], q = [P(sg, 0), P(sg, 1), P(sg, 2)]; this.poly(M, q, ce, q.map(uv), O); }
    return this;
  }
  // solid of revolution around the local Y axis. prof = [[r, y], ...] bottom to top (normals out); top to bottom = normals in. col = [r, g, b] or f(k). o.cap = false: no caps
  lathe(M, prof, seg, col, o = {}) {
    const nm = new THREE.Matrix3().getNormalMatrix(M), b0 = this.nv, n = prof.length, cf = typeof col === 'function';
    for (let k = 0; k < n; k++) { const [r, y] = prof[k], c = cf ? col(k) : col, a = prof[Math.max(k - 1, 0)], b = prof[Math.min(k + 1, n - 1)], tr = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tr, ty) || 1, nr = ty / l, ny = -tr / l;
      for (let s = 0; s <= seg; s++) { const th = s / seg * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        this.v(new THREE.Vector3(r * cs, y, r * sn).applyMatrix4(M), new THREE.Vector3(nr * cs, ny, nr * sn).applyMatrix3(nm).normalize(), c, s / seg, y * UVS); } }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < seg; s++) { const a = b0 + k * (seg + 1) + s, c = a + seg + 1; this.i.push(a, c, a + 1, a + 1, c, c + 1); }
    const up = prof[n - 1][1] >= prof[0][1];
    const cap = (k, top) => { const [r, y] = prof[k]; if (r < 1e-6) return; const c = cf ? col(k) : col, N = new THREE.Vector3(0, top ? 1 : -1, 0).applyMatrix3(nm).normalize(), b = this.nv;
      this.v(new THREE.Vector3(0, y, 0).applyMatrix4(M), N, c, .5, y * UVS); for (let s = 0; s <= seg; s++) { const th = s / seg * Math.PI * 2; this.v(new THREE.Vector3(r * Math.cos(th), y, r * Math.sin(th)).applyMatrix4(M), N, c, .5, y * UVS); }
      for (let s = 0; s < seg; s++) { if (top) this.i.push(b, b + 2 + s, b + 1 + s); else this.i.push(b, b + 1 + s, b + 2 + s); } };
    if (o.cap !== false) { cap(0, !up); cap(n - 1, up); }
    return this;
  }
  cyl(M, r, h, seg, col, o) { return this.lathe(M, [[r, 0], [r, h]], seg, col, o); }
  ball(M, r, col, seg = 10, rings = 6) { const pr = []; for (let k = 0; k <= rings; k++) { const a = k / rings * Math.PI; pr.push([Math.max(r * Math.sin(a), 0), -r * Math.cos(a)]); } return this.lathe(M, pr, seg, col, { cap: false }); }
  rod(a, b, r, col, seg = 6, o) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), M = new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)); return this.cyl(M, r, len, seg, col, o); }
  // surface f(u, w) -> [x, y, z] for u, w in [0, 1]; uv = (u, 1 - w) (w = 0 is the top edge of the canvas); up = normal from -(du x dw)
  surf(M, nu, nw, f, col, up = false) {
    const b = this.nv, nm = new THREE.Matrix3().getNormalMatrix(M), e = 1e-3;
    for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, w = j / nw, p = f(u, w), pu = f(u + e, w), pw = f(u, w + e);
      const N = new THREE.Vector3(pu[0] - p[0], pu[1] - p[1], pu[2] - p[2]).cross(new THREE.Vector3(pw[0] - p[0], pw[1] - p[1], pw[2] - p[2])).applyMatrix3(nm).normalize(); if (up) N.negate();
      this.v(new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(M), N, typeof col === 'function' ? col(u, w) : col, u, 1 - w); }
    for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; if (up) this.i.push(a, c, a + 1, a + 1, c, c + 1); else this.i.push(a, a + 1, c, a + 1, c + 1, c); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ── textures ────────────────────────────────────────────────────────────────
export function woodTex() {   // light grain along u (multiplies the vertex colour), tile 0.625 m
  return canvasTex(512, 512, (g, w, h) => { const R = rng(11); g.fillStyle = '#e9e3da'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(64,42,26,${.05 + R() * .1})`; g.fillRect(0, R() * h, w, 6 + R() * 26); }
    for (let i = 0; i < 760; i++) { const y = R() * h, len = 50 + R() * 430, x = R() * w, a = .07 + R() * .2; g.strokeStyle = R() < .72 ? `rgba(62,42,28,${a})` : `rgba(255,250,240,${a})`; g.lineWidth = .6 + R() * 2;
      for (const ox of [0, -w]) { g.beginPath(); for (let k = 0; k <= 8; k++) { const xx = x + ox + len * k / 8, yy = y + Math.sin(k * .9 + i) * 1.7; if (k) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke(); } }
    for (let i = 0; i < 5; i++) { const x = R() * w, y = R() * h; for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(60,40,26,${.12 + R() * .1})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * 1.9, r, 0, 0, 7); g.stroke(); } } }, { repeat: true });
}
export function floorTex() {   // planks along v (world Z), tile 2.4 x 2.4 m: dark joint with a light edge beside it
  return canvasTex(1024, 1024, (g, w, h) => { const R = rng(23), N = 16, pw = w / N;
    for (let c = 0; c < N; c++) { const lens = []; let s = 0; while (s < h) { const l = 330 + R() * 420; lens.push(l); s += l; } const k0 = h / s; let y = -R() * lens[0] * k0;
      for (const l0 of lens) { const len = l0 * k0, k = .86 + R() * .26, seed = Math.floor(R() * 1e9);
        for (const oy of [0, h]) { const Y = y + oy, Q = rng(seed); g.fillStyle = `rgb(${Math.round(134 * k)},${Math.round(110 * k)},${Math.round(88 * k)})`; g.fillRect(c * pw, Y, pw, len + 1);
          for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(58,36,20,${.05 + Q() * .12})`; g.lineWidth = .7 + Q() * 1.4; const x = c * pw + 3 + Q() * (pw - 6); g.beginPath(); g.moveTo(x, Y); g.bezierCurveTo(x + (Q() - .5) * 7, Y + len * .3, x + (Q() - .5) * 7, Y + len * .7, x + (Q() - .5) * 4, Y + len); g.stroke(); }
          g.fillStyle = 'rgba(30,18,10,.85)'; g.fillRect(c * pw, Y + len - 3, pw, 3); g.fillStyle = 'rgba(255,236,205,.2)'; g.fillRect(c * pw, Y - .5, pw, 2.5);
          g.fillStyle = 'rgba(28,18,12,.7)'; for (const nx of [.22, .78]) { g.beginPath(); g.arc(c * pw + pw * nx, Y + len - 14, 2.2, 0, 7); g.fill(); g.beginPath(); g.arc(c * pw + pw * nx, Y + 12, 2.2, 0, 7); g.fill(); } }
        y += len; } }
    for (let c = 0; c < N; c++) { g.fillStyle = 'rgba(30,18,10,.85)'; g.fillRect(c * pw - 1.5, 0, 3.4, h); g.fillStyle = 'rgba(255,236,205,.2)'; g.fillRect(c * pw + 1.9, 0, 2.4, h); } }, { repeat: true });
}

// ── materials and the shader patch ─────────────────────────────────────────
export function makeKit(ctx, org = ORIGIN) {
  const U = ctx.U, R = { x: org[0], y: org[1], z: org[2], d: ROOM.d }, f = v => v.toFixed(4), wy = (WIN.y0 + WIN.y1) / 2 + R.y, wh = (WIN.y1 - WIN.y0) / 2;
  const CU = { uNight: { value: 0 }, uSunrise: { value: .4 }, uCalm: { value: 0 }, uAlarm: { value: 0 }, uBats: { value: 0 }, uCitySun: { value: .55 } };
  const COOKIE = `
uniform vec3 uRSun;
float roomCookie( vec3 p ) {
  if ( uRSun.z > -.05 ) return 0.;
  float s = ( p.z - ${f(R.z - R.d / 2)} ) / ( -uRSun.z ); if ( s < 0. ) return 1.;
  vec2 q = p.xy + uRSun.xy * s; float soft = .004 + .0018 * s, m = 0.;
  ${WIN.xs.map(x => `{ vec2 d = abs( q - vec2( ${f(R.x + x)}, ${f(wy)} ) ) - vec2( ${f(WIN.hw)}, ${f(wh)} ); m += ( 1. - smoothstep( -soft, soft, d.x ) ) * ( 1. - smoothstep( -soft, soft, d.y ) ) * smoothstep( .022 - soft * .5, .022 + soft, abs( q.x - ${f(R.x + x)} ) ); }`).join('\n  ')}
  float w = soft / ${f(WIN.pitch)}, ph = fract( ( q.y - ${f(WIN.y0 + R.y)} ) / ${f(WIN.pitch)} ), o = .44;
  float st = smoothstep( .5 - o * .5 - w, .5 - o * .5 + w, ph ) * ( 1. - smoothstep( .5 + o * .5 - w, .5 + o * .5 + w, ph ) );
  return m * mix( st, o, smoothstep( .16, .5, w ) ) * 2.6;
}`;
  const lfb = city => THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= roomCookie( vRW )' + (city ? ' * uCitySun * ( 1. - uNight * .9 )' : '') + ';');
  const GRADE = (wall, lamp) => `
{ float cc = dot( vRW.xz - vec2( ${f(R.x + CITY.x)}, ${f(R.z + CITY.z)} ), vec2( ${f(SWEEP.dx)}, ${f(SWEEP.dz)} ) ) / ${f(SWEEP.len)};
  float fp = mix( -1.5, 1.5, 1. - uNight ), nm = smoothstep( fp - .2, fp + .2, cc );
  vec3 wn = inverseTransformDirection( normal, viewMatrix ); float sr = max( dot( wn, normalize( vec3( ${SWEEP.sun.map(f).join(', ')} ) ) ), 0. );
  outgoingLight += diffuseColor.rgb * vec3( 1., .60, .28 ) * ( sr * 1.6 + .08 ) * uSunrise * ( 1. - nm );
  float band = exp( -pow( ( cc - fp ) / .2, 2. ) ) * uNight * ( 1. - uNight ) * 4.;
  outgoingLight += diffuseColor.rgb * vec3( 1., .66, .34 ) * band * ( .25 + sr * 1.2 );
  vec3 nc = outgoingLight * vec3( .22, .32, .66 ) * .6 + diffuseColor.rgb * vec3( .010, .018, .045 );
  ${wall ? 'nc += vec3( 1., .58, .22 ) * 3.4 * smoothstep( .55, .75, sampledDiffuseColor.g ) * step( vHR, .6 );' : ''}${lamp ? 'nc += vec3( 1., .6, .25 ) * 4.5 * step( vHR, .8 );' : ''}
  outgoingLight = mix( outgoingLight, nc, nm );
  float fl = clamp( uAlarm * ( .22 + .2 * sin( cc * 7. - uTime * 10. ) + .14 * sin( uTime * 14. ) ), 0., 1. );
  outgoingLight = mix( outgoingLight, outgoingLight * vec3( 1.22, .6, .56 ) + vec3( .06, .0, .0 ), fl );
  outgoingLight = mix( outgoingLight, outgoingLight * vec3( .88, .97, 1.1 ) + diffuseColor.rgb * vec3( .10, .12, .15 ), uCalm ); }
`;
  const WPOS = `{ vec4 rw = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  rw = instanceMatrix * rw; vec4 io = modelMatrix * instanceMatrix * vec4( 0., 0., 0., 1. ); vHR = fract( sin( dot( io.xz, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
#else
  vHR = .5;
#endif
  vRW = ( modelMatrix * rw ).xyz; }`;
  const BATV = '{ float bx = clamp( ( uBats * 1.04 - aD ) / .04, 0., 1. ); transformed *= bx * bx * ( 3. - 2. * bx ) * ( 1. + .5 * sin( bx * 3.1416 ) ); }';
  const CLOCKV = `{ float cs0 = smoothstep( 0., .16, uAlarm ); float sc = cs0 * ( 1. + .35 * sin( cs0 * 3.1416 ) ), ring = smoothstep( .25, .5, uAlarm );
  float ca = ring * .26 * sin( uTime * 56. + aD * 1.3 ), hop = ring * .0016 * abs( sin( uTime * 28. + aD ) );   // 56 rad/s (was 78): with motion blur the clock smeared at 78
  if ( uv.x > .5 ) { float rf = fract( uTime * 7. + aD * .37 ); vec3 c0 = vec3( 0., .027, 0. ); transformed = c0 + ( transformed - c0 ) * ( .75 + .6 * rf ); sc *= ring * step( rf, .8 ); }
  float c1 = cos( ca ), s1 = sin( ca ); transformed.xy = vec2( c1 * transformed.x - s1 * transformed.y, s1 * transformed.x + c1 * transformed.y ); transformed.y += hop; transformed *= sc; }`;
  // kind: room (window mask only) | city | cityWall (paper walls glowing at night) | cityLamp (lanterns) | bat | clock
  const patch = (m, kind = 'room') => {
    const city = kind !== 'room', bat = kind === 'bat', clock = kind === 'clock';
    m.onBeforeCompile = sh => {
      sh.uniforms.uRSun = U.sunDir; sh.uniforms.uTime = U.time; if (city) Object.assign(sh.uniforms, CU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying float vHR; uniform float uTime;' + (bat || clock ? ' attribute float aD; uniform float uBats, uAlarm;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (bat ? BATV : clock ? CLOCKV : '')).replace('#include <project_vertex>', '#include <project_vertex>\n' + WPOS);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying float vHR; uniform float uTime;' + (city ? ' uniform float uNight, uSunrise, uCalm, uAlarm, uCitySun;' : '') + COOKIE)
        .replace('#include <lights_fragment_begin>', lfb(city)).replace('#include <opaque_fragment>', (city ? GRADE(kind === 'cityWall', kind === 'cityLamp') : '') + '#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'warroom_' + kind + '_' + f(R.x) + '_' + f(R.y) + '_' + f(R.z); return m;
  };
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, metalness: 0, ...o });
  const T = { wood: woodTex(), floor: floorTex() };
  const M = {
    wood: patch(std({ map: T.wood, roughness: .7 })), matte: patch(std({ roughness: .88 })), metal: patch(std({ roughness: .5, metalness: .8 })), floor: patch(std({ map: T.floor, roughness: .74 })),
    cloth: patch(std({ roughness: .95, side: THREE.DoubleSide })),
  };
  // textured plate (map, picture, paper): a plane facing out along local +Z
  const plate = (parent, M4, w, h, tex, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshStandardMaterial({ map: tex, roughness: .9, ...o }))); m.applyMatrix4(M4); m.receiveShadow = true; parent.add(m); return m; };
  const mesh = (parent, G, mat, cast = true, name = '') => { const m = new THREE.Mesh(G.build(), mat); m.castShadow = cast; m.receiveShadow = true; m.name = name; parent.add(m); return m; };
  return { M, T, CU, patch, std, plate, mesh, org };
}
