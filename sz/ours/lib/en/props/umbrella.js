// props/umbrella.js (Cons & Coins, on the Segment Zero engine): a gents' walking UMBRELLA with an elm crook, whole: 8 steel ribs that lie straight when shut and bow when open, 8 stretchers pinned to the sliding runner,
// two spring catches, a sewn gored cloth whose width is kept in its folds, tie band with a horn stud, brass collar and top notch, ferrule; on a small oak display stand (optional).
// Shapes of the rigid parts: sz/ours/blender/umbrella.py. Facts: sz/ours/models/proof/umbrella/rounds.md. Takes the place of made/umbrella.
// Units: metres, y = 0 under the stand, the shaft is the Y axis, the crook bends to -X. Shut .93 high on its stand; open 1.05 across.
//   const U = await build(ctx, { parent, scale = 1, colour = '#161c30', stand = true })     stand: false = the umbrella alone, ORIGIN AT THE GRIP on the crook (for a figure's hand, lib/staging.js grip 'handle')
//   U.set({ open: { runner: 0..1 } })      0 shut and furled .. 1 open on its upper catch; ribs, stretchers, cloth and band follow from where the runner is
import * as THREE from 'three';
import * as MESH from './umbrella_mesh.js';
import { kit, own, painted, thing, clamp, RAD } from '../lib/thing.js';

const Y0 = .022, NOTCH = Y0 + .835, L = .60, R0 = .0135, PIN = .0118, A = .235, B = .27, N = 60, NA = 48, NT = 16, TOP = .012, END = .599, DF = Math.PI / 4;
const PSI = a => (81 - 41 * a / L) * RAD, ss = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;
// a rib at opening u: points every centimetre in its own half plane, r from the shaft, h below the notch, and the slope there (from the hanging shaft)
function curve(u) { const P = [{ r: R0, h: 0, p: mix(.35 * RAD, PSI(0), u) }]; for (let i = 1; i <= N; i++) { const a = (i - .5) * L / N, p = mix(.35 * RAD, PSI(a), u), q = P[i - 1]; P.push({ r: q.r + Math.sin(p) * L / N, h: q.h + Math.cos(p) * L / N, p: mix(.35 * RAD, PSI(i * L / N), u) }); } return P; }
const at = (P, a) => { const x = clamp(a / L) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i, q = P[i], w = P[i + 1]; return { r: mix(q.r, w.r, f), h: mix(q.h, w.h, f), p: mix(q.p, w.p, f) }; };
// how far the runner's pins are below the notch with the ribs at u: the stretcher's length decides it
const drop = u => { const j = at(curve(u), A); return j.h + Math.sqrt(B * B - (j.r - PIN) ** 2); };
export const DIM = { SHUT: drop(0), OPEN: drop(1) };
const solve = d => { let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (drop(m) > d) lo = m; else hi = m; } return (lo + hi) / 2; };
const OPEN = curve(1);

// ── tubes, sheets and ribbons that are laid again for every pose ──
function sheet(nu, nv, thick, material, name, uvw = 1, uvh = 1) {   // two skins and a rim round them; lay(P) with P(i, j) -> Vector3; the outer skin looks along du × dv
  const n = (nu + 1) * (nv + 1), id = (i, j) => j * (nu + 1) + i, rim = []; for (let i = 0; i < nu; i++) rim.push([i, 0]); for (let j = 0; j < nv; j++) rim.push([nu, j]); for (let i = nu; i > 0; i--) rim.push([i, nv]); for (let j = nv; j > 0; j--) rim.push([0, j]);
  const G = new THREE.BufferGeometry(), pos = new Float32Array((2 * n + 2 * rim.length) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(pos.length / 3 * 2), ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) for (const q of [0, n]) uv.set([i / nu * uvw, j / nv * uvh], 2 * (q + id(i, j)));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); ix.push(a, b, d, b, c, d, n + a, n + d, n + b, n + b, n + d, n + c); }
  rim.forEach((_, k) => { const a = 2 * n + 2 * k, b = 2 * n + 2 * ((k + 1) % rim.length); ix.push(a, a + 1, b, b, a + 1, b + 1); });
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(ix);
  const mesh = new THREE.Mesh(G, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const du = new THREE.Vector3(), dv = new THREE.Vector3(), nn = new THREE.Vector3(), V = [];
  mesh.lay = P => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) V[id(i, j)] = P(i, j);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { du.subVectors(V[id(Math.min(nu, i + 1), j)], V[id(Math.max(0, i - 1), j)]); dv.subVectors(V[id(i, Math.min(nv, j + 1))], V[id(i, Math.max(0, j - 1))]); nn.crossVectors(du, dv).normalize(); const v = V[id(i, j)], o = 3 * id(i, j), h = thick / 2;
      pos.set([v.x + nn.x * h, v.y + nn.y * h, v.z + nn.z * h], o); pos.set([v.x - nn.x * h, v.y - nn.y * h, v.z - nn.z * h], o + 3 * n); nor.set([nn.x, nn.y, nn.z], o); nor.set([-nn.x, -nn.y, -nn.z], o + 3 * n); }
    rim.forEach(([i, j], k) => { const o = 3 * id(i, j), q = 3 * (2 * n + 2 * k), m = V[id(Math.max(1, Math.min(nu - 1, i)), Math.max(1, Math.min(nv - 1, j)))]; nn.subVectors(V[id(i, j)], m).normalize(); for (let c = 0; c < 3; c++) { pos[q + c] = pos[o + c]; pos[q + 3 + c] = pos[o + 3 * n + c]; } nor.set([nn.x, nn.y, nn.z], q); nor.set([nn.x, nn.y, nn.z], q + 3); });
    done(G); };
  return mesh;
}
const done = G => { for (const k of ['position', 'normal']) G.attributes[k].needsUpdate = true; G.computeBoundingSphere(); G.computeBoundingBox(); G.boundsTree?.refit(); };
function wire(np, seg, r, material, name) {   // a round bar through np points, its ends closed
  const G = new THREE.BufferGeometry(), pos = new Float32Array((np * seg + 2) * 3), nor = new Float32Array(pos.length), ix = [];
  for (let i = 0; i < np - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = b + seg, d = a + seg; ix.push(a, b, d, b, c, d); }
  for (let k = 0; k < seg; k++) ix.push(np * seg, (k + 1) % seg, k, np * seg + 1, (np - 1) * seg + k, (np - 1) * seg + (k + 1) % seg);
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setIndex(ix);
  const mesh = new THREE.Mesh(G, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  mesh.lay = (P, side) => { for (let i = 0; i < np; i++) { t.subVectors(P[Math.min(np - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); u.copy(side).addScaledVector(t, -side.dot(t)).normalize(); v.crossVectors(t, u);
      for (let k = 0; k < seg; k++) { const a = 2 * Math.PI * k / seg, x = u.x * Math.cos(a) + v.x * Math.sin(a), y = u.y * Math.cos(a) + v.y * Math.sin(a), z = u.z * Math.cos(a) + v.z * Math.sin(a), o = 3 * (i * seg + k), R = typeof r === 'function' ? r(i / (np - 1)) : r; pos.set([P[i].x + x * R, P[i].y + y * R, P[i].z + z * R], o); nor.set([x, y, z], o); } }
    t.subVectors(P[1], P[0]).normalize(); pos.set(P[0].toArray(), 3 * np * seg); nor.set([-t.x, -t.y, -t.z], 3 * np * seg); t.subVectors(P[np - 1], P[np - 2]).normalize(); pos.set(P[np - 1].toArray(), 3 * np * seg + 3); nor.set([t.x, t.y, t.z], 3 * np * seg + 3); done(G); };
  return mesh;
}
// the fine weave of the cloth and the seams along both edges of a gore
const weave = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#909090'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { c.fillStyle = (x + y) / 3 % 2 ? `rgb(${150 + R() * 30},${150 + R() * 30},${150 + R() * 30})` : `rgb(${80 + R() * 30},${80 + R() * 30},${80 + R() * 30})`; c.fillRect(x, y, 2, 2); } }, { data: true, seed: 17 });
const dye = colour => painted(512, 1024, (c, w, h, R) => { c.fillStyle = colour; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = R() * w, y = R() * h, r = 20 + R() * 120, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < .6 ? '150,156,176' : '0,0,0'},.06)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (const x of [5, 13, w - 13, w - 5]) { c.strokeStyle = 'rgba(150,158,190,.12)'; c.lineWidth = 1.6; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.setLineDash([]); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, h - 12, w, 12); c.fillRect(0, 0, 3, h); c.fillRect(w - 3, 0, 3, h); }, { seed: 7 });

export async function build(ctx, { parent = null, scale = 1, colour = '#161c30', stand = true } = {}) {
  const S = await kit(ctx);
  const tone = dye(colour), cloth = new THREE.MeshPhysicalMaterial({ map: tone, emissiveMap: tone, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .17, roughness: .62, sheen: .5, sheenRoughness: .45, sheenColor: new THREE.Color('#7f8fc4'), bumpMap: weave(), bumpScale: .5 });
  const black = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: .36, metalness: .75 }), horn = new THREE.MeshPhysicalMaterial({ color: '#2b1c12', roughness: .28, clearcoat: .7 });
  const mats = { elm: own(S.oak, { color: '#8a4f2c', roughness: .42, clearcoat: .6 }), oak: S.oak, brass: S.brass, shaft: black, ferrule: own(S.nickel, { roughness: .38 }), slot: S.slot };
  const R = [], T = [], G = [], tips = []; let seen = -1, crown, band, stud;
  const K = thing('umbrella', { MESH, mats, parent, scale, state: {}, plain: 'a thing held in the hand: no rooms',
    moves: [{ name: 'runner', key: 'runner', m: DIM.SHUT - DIM.OPEN, axis: [0, 1, 0], motion: 'pushed up the shaft until the upper catch holds it', linked: ['ribs', 'stretchers', 'canopy'], seal: ['crown', 'tie band', 'stud', 'upper spring', 'lower spring', ...['rib', 'stretcher', 'gore', 'tip'].flatMap(n => [1, 2, 3, 4, 5, 6, 7, 8].map(k => `${n} ${k}`))] }],
    after: (st, node, home, k) => pose(node, home, k('runner')),
    grips: [{ name: 'handle', part: 'handle', kind: 'bar', at: new THREE.Vector3(0, Y0 + .14, 0), along: [0, 1, 0], palm: [-1, 0, -.3], from: [1, .35, .4] }],
    fixed: { handle: 'the crook is glued on the end of the shaft' }, anchors: { grip: [0, Y0 + .14, 0], runner: [0, NOTCH - DIM.SHUT, 0], notch: [0, NOTCH, 0], ferrule: [0, NOTCH + .0715, 0], crook: [-.041, Y0 + .014, 0] },
    walk: { legs: [{ name: 'round the umbrella, then under it', keys: [[0, .55, .80, 1.65, -.02, .47, 0, 36], [3, 1.25, .60, 1.05, 0, .50, 0, 36], [5, 1.05, .30, .72, 0, .52, 0, 40], [9, .80, .22, .62, 0, .55, 0, 46], [12, -.20, 1.45, 1.55, 0, .62, 0, 40], [14.5, -1.45, .95, .75, 0, .60, 0, 40]] }], at: { runner: 5.6 } } });
  // ── what bends and folds ──
  const group = (name) => { const g = new THREE.Group(); g.name = name; K.inner.add(g); K.node[name] = g; return g; };
  const ribs = group('ribs'), struts = group('stretchers'), canopy = group('canopy');
  const dir = k => { const f = DF / 2 + k * DF; return new THREE.Vector3(Math.cos(f), 0, Math.sin(f)); };
  for (let k = 0; k < 8; k++) {
    R.push(wire(41, 10, .0019, black, `rib ${k + 1}`)); T.push(wire(2, 10, .0015, black, `stretcher ${k + 1}`)); tips.push(wire(6, 14, v => v > .9 ? .0015 : .0024 - .0005 * v, black, `tip ${k + 1}`));
    G.push(sheet(NT, NA, .0006, cloth, `gore ${k + 1}`)); ribs.add(R[k], tips[k]); struts.add(T[k]); canopy.add(G[k]);
  }
  crown = sheet(64, 4, .0012, cloth, 'crown', 4, .08); band = sheet(72, 4, .0012, cloth, 'tie band', 1, .05); stud = new THREE.Mesh(new THREE.SphereGeometry(.0052, 24, 16).scale(1, 1, 1), horn); stud.name = 'stud'; canopy.add(crown, band, stud);
  function pose(node, home, k) {
    const d = mix(DIM.SHUT, DIM.OPEN, k), pressed = (y, lo) => clamp((.012 - Math.max(0, Math.max(lo - (NOTCH - d + .006), (NOTCH - d - .040) - (lo + .022)))) / .012);
    for (const [name, lo] of [['lower spring', NOTCH - .539], ['upper spring', NOTCH - .279]]) node[name].position.x = home[name].x - .0030 * pressed(0, lo);
    if (!R.length || Math.abs(d - seen) < 1e-6) return; seen = d;
    const u = k <= 0 ? 0 : k >= 1 ? 1 : solve(d), C = curve(u), shutW = ss(u / .34);
    const P3 = (e, r, y) => new THREE.Vector3(e.x * r, y, e.z * r);
    for (let k = 0; k < 8; k++) { const e = dir(k), side = new THREE.Vector3(-e.z, 0, e.x), pts = []; for (let i = 0; i <= 40; i++) { const q = at(C, L * i / 40); pts.push(P3(e, q.r, NOTCH - q.h)); } R[k].lay(pts, side);
      const j = at(C, A); T[k].lay([P3(e, PIN, NOTCH - d), P3(e, j.r - .0026 * Math.cos(j.p), NOTCH - j.h - .0026 * Math.sin(j.p))], side);
      const q = at(C, L), t = P3(e, Math.sin(q.p), -Math.cos(q.p)), from = pts[40]; tips[k].lay([...Array(6).keys()].map(i => from.clone().addScaledVector(t, -.012 + .013 * i / 5)), side); }
    // the cloth: across one gore from rib k to the next. Shut it is wound round the bundle, half open it hangs out in folds, open it is stretched with a little sag
    const top = [];
    for (let k = 0; k < 8; k++) { const f = DF / 2 + k * DF, mid = new THREE.Vector3(Math.cos(f + DF / 2), 0, Math.sin(f + DF / 2)), e0 = dir(k), e1 = dir(k + 1);
      G[k].lay((i, j) => { const t = i / NT, a = mix(TOP, END, j / NA), q = at(C, a), n = .0029, r = q.r + n * Math.cos(q.p), y = NOTCH - q.h + n * Math.sin(q.p);
        const pa = P3(e0, r, y), pb = P3(e1, r, y), p = pa.clone().lerp(pb, t);
        // wound: out in a flat spiral and back just under itself
        const belly = Math.pow(Math.sin(Math.PI * clamp(Math.pow(a / L, .85))), .8), full = r + (Math.max(r, .0310) - r) * belly + (.0016 * Math.sin(a * 41 + k * 2.1) + .0009 * Math.sin(a * 97 + k * 4.3)) * belly, twist = (1.7 * a / L + .10 * Math.sin(a * 23 + k)) * (1 - ss(u / .06));   // gone as soon as the ribs stir: the cloth is sewn to them
        const spir = s => r + (full - r) * Math.pow(s, .8); let fa, rho;
        if (t <= .75) { const s = t / .75; fa = f + s * 1.6 * DF; rho = spir(s) + .0022 * belly * Math.sin(3 * Math.PI * s) * Math.sin(Math.PI * s); } else { const s = (t - .75) / .25; fa = f + (1.6 - .6 * s) * DF; rho = r + (Math.max(r, spir((1.6 - .6 * s) / 1.6) - .0016) - r) * (1 - s * s * s); }
        const wound = new THREE.Vector3(Math.cos(fa + twist) * rho, y, Math.sin(fa + twist) * rho);
        const W = 2 * at(OPEN, a).r * Math.sin(DF / 2), c = pa.distanceTo(pb), h = Math.min(.075, .55 * Math.sqrt(Math.max(0, (W / 2) ** 2 - (c / 2) ** 2))), bow = Math.sin(Math.PI * t);
        // whatever the chord gives up hangs out between the ribs; open there is nothing spare and only a little sag is left
        const hung = p.clone().addScaledVector(mid, h * bow + .26 * h * Math.sin(3 * Math.PI * t) * bow - .011 * bow * (a / L) * Math.cos(q.p)); hung.y -= .011 * bow * (a / L) * Math.sin(q.p);
        // wound to hung round the shaft, not straight through it: a straight blend cuts inside the ribs and lets them poke out
        const wa = fa + twist; let da = Math.atan2(hung.z, hung.x) - wa; da = Math.atan2(Math.sin(da), Math.cos(da)); const rr = Math.max(mix(rho, Math.hypot(hung.x, hung.z), shutW), bow < .05 ? r : 0), aa = wa + da * Math.max(shutW, t <= .001 || t >= .999 ? ss(u / .06) : 0); const out = new THREE.Vector3(Math.cos(aa) * rr, mix(wound.y, hung.y, shutW), Math.sin(aa) * rr); if (j === 0) top.push(Math.hypot(out.x, out.z), out.y); return out; }); }
    let rc = 0, yc = 0; for (let i = 0; i < top.length; i += 2) { rc += top[i]; yc += top[i + 1]; } rc /= top.length / 2; yc /= top.length / 2;
    crown.lay((i, j) => { const f = -2 * Math.PI * i / 64, s = j / 4, r = mix(.0068, rc + .0007, s), sc = .0006 * Math.sin(Math.PI * 8 * i / 64) * s; return new THREE.Vector3(Math.cos(f) * r, mix(NOTCH + .0125, yc - .0022, Math.pow(s, 1.5)) + sc, Math.sin(f) * r); });
    // the tie band: round the furled cloth and fastened on its stud; let go it hangs from the first rib inside
    const aB = .41, q = at(C, aB), w = ss(u / .16), foot = P3(dir(0), q.r - .006, NOTCH - q.h - .006), ringR = .0325, yB = NOTCH - at(curve(0), aB).h, side = new THREE.Vector3(-dir(0).z, 0, dir(0).x);
    const run = s => { const f = DF / 2 - s * 2 * Math.PI * 1.04; const ring = new THREE.Vector3(Math.cos(f) * (ringR + .0012 * clamp((s - .94) / .05)), yB, Math.sin(f) * (ringR + .0012 * clamp((s - .94) / .05)));
      const hang = foot.clone().add(new THREE.Vector3(-dir(0).x * .012 * Math.sin(Math.PI * s * .8), -.19 * s, -dir(0).z * .012 * Math.sin(Math.PI * s * .8))); return { p: ring.lerp(hang, w), across: new THREE.Vector3(0, 1, 0).lerp(side, w).normalize() }; };
    band.lay((i, j) => { const s = i / 72, o = run(s), half = .008 * (s > .96 ? 1 - (s - .96) * 14 : 1); return o.p.addScaledVector(o.across, mix(-half, half, j / 4)); });
    const end = run(.965), mid = run(.93), out = new THREE.Vector3(end.p.x, 0, end.p.z).normalize(); stud.position.copy(end.p).addScaledVector(out, .0022 * (1 - w)); stud.quaternion.identity();
  }
  if (!stand) { const gone = []; K.inner.traverse(m => { if (m.isMesh && /^(stand|screw)/.test(m.name)) gone.push(m); }); gone.forEach(m => m.removeFromParent()); K.inner.position.y = -(Y0 + .14) * scale; for (const g of K.grips) g.at.y -= Y0 + .14; }
  K.node.runner.userData.szFixed = stud.userData.szFixed = true;   // on the shaft and on the tie strap: they move only as it opens
  K.node.canopy = canopy; K.paint = c => { cloth.map = cloth.emissiveMap = dye(c); cloth.needsUpdate = true; };
  K.set({}); K.group.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(K.group, true).getSize(new THREE.Vector3()); K.dims = { W: +s.x.toFixed(4), H: +s.y.toFixed(4), D: +s.z.toFixed(4) };
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { runner: 0 }, up = { runner: 1 };
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [.55, .85, 1.75], look: [-.02, .46, 0], fov: 33, set: { open: shut } }, { pos: [1.45, 1.35, 1.75], look: [0, .50, 0], fov: 38, set: { open: up } }, { pos: [.95, .24, .85], look: [0, .60, 0], fov: 44, set: { open: up } },
    { pos: [.22, .22, .50], look: [-.04, .12, 0], fov: 34, set: { open: shut } }, { pos: [.95, .55, 1.35], look: [0, .55, 0], fov: 40, set: { open: { runner: .5 } } }, { pos: [0, .50, 1.55], look: [0, .50, 0], fov: 36, set: { open: { runner: .12 } } }, { pos: [.20, .15, 1.20], look: [0, .50, 0], fov: 42, set: { open: { runner: .3 } } }] });
}
