// props/ward_bed.js (Cons & Coins, on the Segment Zero engine): a government-hospital WARD BED of about 1990 to 2005, whole: head and foot frames of bent white-enamelled tube with rails and bars,
// round side rails, a woven flat-strip base hung on coil springs, a back rest raised by a crank at the foot (screw, nut and link under the bed), four swivel castors, a rexine mattress that bends with the back rest,
// a white sheet over its sides, a pillow in its cover, a folded red ward blanket and a chart board hanging on the foot rail. No hospital's name is drawn.
// Shapes: sz/ours/blender/ward_bed.py. Facts and what is assumed: sz/ours/models/proof/ward_bed/rounds.md.
// Units: metres, y = 0 the floor, +Z = the foot (crank), head at -Z. Frame 2.0 long, .98 wide, mattress top .62.
//   const K = await build(ctx, { scale = 1, back = 0 }) → { group, set, opens, sections, fixed, drawn, grips, dims, anchors, walk, plain }
//   K.set({ back: 0..1, chart: 0..1, roll: turns, open: { '<opening>': 0..1 } })   back 1 = the back rest at 65 degrees (the crank's six turns go with it). Only the passed fields change.
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_bed_mesh.js';
import { PRINT, printReady } from './ward_font.js';
import * as Lt from '../kit/letter.js';
import { RAD, clamp, kit, own, painted, weave, chipped, measure } from './ward_kit.js';

export const DIM = { BACK: 65, TURNS: 6, ZH: -.25, PY: .525, NEUTRAL: .545, BEND: .30 };
const SCREW = { y: .32, z0: -.056, lugY: .448, lugZ: -.70, L: .66 };

// where the nut and the link stand for a back rest at `a` radians
function lift(a) {
  const dy = SCREW.lugY - DIM.PY, dz = SCREW.lugZ - DIM.ZH, y = DIM.PY + dy * Math.cos(a) - dz * Math.sin(a), z = DIM.ZH + dy * Math.sin(a) + dz * Math.cos(a), h = y - SCREW.y, zn = z + Math.sqrt(Math.max(0, SCREW.L ** 2 - h * h));
  return { zn, angle: Math.atan2(h, zn - z) };
}

// the soft things bend over the hinge: a strip of length BEND runs from flat into the raised line (a cubic curve), past it they are carried rigid with the back rest
function bender(meshes) {
  const keep = meshes.map(m => ({ m, p: m.geometry.attributes.position.array.slice(), n: m.geometry.attributes.normal.array.slice() }));
  const { ZH, PY, NEUTRAL, BEND } = DIM, h0 = NEUTRAL - PY, L = BEND / 2;
  return a => {
    const c = Math.cos(a), s = Math.sin(a), P0 = [-L, h0], P1 = [L * c - h0 * s, L * s + h0 * c], k = BEND / 3, Q0 = [P0[0] + k, P0[1]], Q1 = [P1[0] - k * c, P1[1] - k * s];
    for (const { m, p, n } of keep) {
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const u = ZH - p[i * 3 + 2], h = p[i * 3 + 1] - NEUTRAL;   // u = way towards the head, h = height over the neutral line
        let su, sy, f;
        if (u <= -L || a === 0) { P.setXYZ(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); N.setXYZ(i, n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); continue; }
        if (u >= L) { su = u * c - (h + h0) * s; sy = u * s + (h + h0) * c; f = a; }
        else {
          const t = (u + L) / BEND, v = 1 - t, b0 = v * v * v, b1 = 3 * v * v * t, b2 = 3 * v * t * t, b3 = t * t * t;
          const x = b0 * P0[0] + b1 * Q0[0] + b2 * Q1[0] + b3 * P1[0], y = b0 * P0[1] + b1 * Q0[1] + b2 * Q1[1] + b3 * P1[1];
          const tx = 3 * v * v * (Q0[0] - P0[0]) + 6 * v * t * (Q1[0] - Q0[0]) + 3 * t * t * (P1[0] - Q1[0]), ty = 3 * v * v * (Q0[1] - P0[1]) + 6 * v * t * (Q1[1] - Q0[1]) + 3 * t * t * (P1[1] - Q1[1]);
          f = Math.atan2(ty, tx); su = x - h * Math.sin(f); sy = y + h * Math.cos(f);
        }
        P.setXYZ(i, p[i * 3], PY + sy, ZH - su);
        // the normal turns with the line (in u, y; u runs along -Z)
        const nu = -n[i * 3 + 2], ny = n[i * 3 + 1], cf = Math.cos(f), sf = Math.sin(f);
        N.setXYZ(i, n[i * 3], nu * sf + ny * cf, -(nu * cf - ny * sf));
      }
      P.needsUpdate = N.needsUpdate = true; m.geometry.boundsTree = null; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
    }
  };
}

// the sheet's creases as a normal map over the unrolled sheet (a across, z along, metres): long ones from where it was pulled and sat on, many small ones, a faint tooth of the cloth
const creases = () => {
  const W = 1024, H = 1536, A0 = .585, Z0 = -.952, LEN = 1.752, px = 2 * A0 / W, pz = LEN / H, h = new Float32Array(W * H), R = Lt.rng(19);
  const add = (a, z, ang, len, wide, high, bow = 0) => {
    const c = Math.cos(ang), s = Math.sin(ang), pad = wide * 3 + Math.abs(bow), xs = [a, a + c * len], zs = [z, z + s * len];
    for (let y = Math.max(0, (Math.min(...zs) - pad - Z0) / pz | 0); y < Math.min(H, (Math.max(...zs) + pad - Z0) / pz + 1); y++)
      for (let x = Math.max(0, (Math.min(...xs) - pad + A0) / px | 0); x < Math.min(W, (Math.max(...xs) + pad + A0) / px + 1); x++) {
        const du = -A0 + x * px - a, dv = Z0 + y * pz - z, u = (du * c + dv * s) / len; if (u < 0 || u > 1) continue;
        const d = (-du * s + dv * c - bow * Math.sin(Math.PI * u)) / wide; h[y * W + x] += high * Math.sin(Math.PI * u) ** .7 * (Math.exp(-d * d) - .35 * Math.exp(-((d - 1.7) ** 2)));
      }
  };
  for (const [g, r, l] of [[-2.5, .10, .26], [-1.2, .14, .13], [.5, .12, .21], [2.1, .16, .11], [2.9, .11, .30]]) add(.30 + r * Math.cos(g), .12 + r * Math.sin(g), g + (R() - .5) * .9, l, .007 + R() * .006, .0022 + R() * .0016, (R() - .5) * .07);
  for (const [a, z, g, l, w, k] of [[-.40, -.20, .35, .46, .012, .0040], [-.10, .44, -.30, .40, .010, .0034], [-.44, .30, .85, .34, .008, .0028], [.02, -.34, 2.6, .38, .009, .0030], [-.36, -.55, -.5, .30, .008, .0026], [.40, -.45, 2.2, .36, .011, .0034], [-.05, .66, .15, .38, .009, .0028], [-.42, .02, 1.25, .24, .007, .0022]]) add(a, z, g, l, w, k, .02);
  for (let i = 0; i < 150; i++) add((R() - .5) * 1.0, Z0 + R() * LEN, (R() - .5) * 1.6 + (R() < .3 ? 1.57 : 0), .035 + R() * R() * .13, .0035 + R() * .004, (R() - .35) * .0017, (R() - .5) * .02);
  for (let i = 0; i < 90; i++) { const sd = R() < .5 ? -1 : 1; add(sd * (.45 + R() * .09), Z0 + R() * LEN, sd > 0 ? (R() - .5) * .7 : Math.PI + (R() - .5) * .7, .04 + R() * .07, .004 + R() * .004, .0012 + R() * .0016); }
  const n = 256, T = Float32Array.from({ length: n * n }, () => R()), tooth = (x, y) => { const i = x | 0, j = y | 0, f = x - i, g = y - j, t = (a, b) => T[((b & 255) << 8) | (a & 255)]; return (t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] += (tooth(x * .45, y * .45) - .5) * .00028 + (tooth(x * .08, y * .08) - .5) * .0009;
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const nx = -(h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) / (2 * px), ny = -(h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) / (2 * pz), k = 127.5 / Math.hypot(nx, ny, 1), i = (y * W + x) * 4; d[i] = 127.5 + nx * k; d[i + 1] = 127.5 + ny * k; d[i + 2] = 127.5 + k; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};

// copies of one shape moved to their places, as one mesh
function joined(list) {
  const out = new THREE.BufferGeometry(), at = { position: [], normal: [], uv: [] }, ix = []; let off = 0;
  for (const g of list) { for (const k in at) at[k].push(...g.attributes[k].array); for (const i of g.index.array) ix.push(i + off); off += g.attributes.position.count; g.dispose(); }
  for (const [k, v] of Object.entries(at)) out.setAttribute(k, new THREE.Float32BufferAttribute(v, k === 'uv' ? 2 : 3)); out.setIndex(ix); return out;
}
const rod = (pts, r, seg = 48, sides = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, sides, closed);

// what holds the woven base: a round bar along each long edge, coil springs from it to eyes welded under the side rails, and a wire hook for the drain bag on the right rail
function base(mats, into) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), RAIL = [.478, .458], bars = [], springs = [], eyes = [];
  for (const sx of [-1, 1]) {
    bars.push(rod([V(sx * .408, .4925, DIM.ZH + .03), V(sx * .408, .4925, .36), V(sx * .408, .4925, .955)], .0062, 24, 8));
    for (const z of [DIM.ZH + .03, .955]) bars.push(new THREE.SphereGeometry(.0062, 8, 6).translate(sx * .408, .4925, z));
    for (let z = -.175; z < .93; z += .085) {
      if (Math.abs(z - .40) < .03 || Math.abs(z - .68) < .03) continue;   // the rail's clamps
      const eye = V(sx * (RAIL[0] - .0208), RAIL[1] - .0100, z), from = V(sx * .411, .4915, z), dir = eye.clone().sub(from), L = dir.length(); dir.normalize();
      const u = V(0, 0, 1), w = dir.clone().cross(u).normalize(), pts = [];
      for (let i = 0; i <= 72; i++) { const t = i / 72, k = Math.max(0, Math.min(1, Math.min(t - .10, .90 - t) / .05)), a = (t - .15) / .70 * 5 * 2 * Math.PI;
        pts.push(from.clone().addScaledVector(dir, L * t).addScaledVector(u, Math.cos(a) * .0054 * k).addScaledVector(w, Math.sin(a) * .0054 * k)); }
      springs.push(rod(pts, .00125, 72, 5));
      eyes.push(new THREE.TorusGeometry(.0056, .0021, 6, 12).translate(eye.x, eye.y, eye.z));
    }
  }
  const hook = [], C = .0218; for (let i = 0; i <= 10; i++) { const a = (215 - i * 23.5) * RAD; hook.push(V(RAIL[0] + C * Math.cos(a), RAIL[1] + C * Math.sin(a), .062)); }
  hook.push(V(.4995, .435, .062), V(.4995, .412, .062), V(.4945, .399, .062), V(.4855, .399, .062), V(.481, .412, .062));
  for (const [name, geo, mat] of [['mesh side bars', joined(bars), mats.iron], ['base springs', joined(springs), mats.steel], ['spring eyes', joined(eyes), mats.enamel], ['bag hook', joined([rod(hook, .0029, 64, 10), ...[hook[0], hook.at(-1)].map(p => new THREE.SphereGeometry(.0029, 10, 8).translate(p.x, p.y, p.z))]), mats.steel]]) {
    const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = m.receiveShadow = true; into.add(m); }
}

const chartPaper = () => painted(512, 672, (c, w, h, R) => {
  c.fillStyle = '#e6dfc8'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { a: .025, stains: 14 });
  const ink = '#2b3550', T = (t, x, y, size, max = w - 60) => { c.fillStyle = ink; c.font = `800 ${size}px ${PRINT}`; c.textAlign = 'center'; c.fillText(t, x, y, max); };
  T('GOVERNMENT HOSPITAL', w / 2, 58, 33); T('TEMPERATURE CHART', w / 2, 100, 27); c.textAlign = 'left';
  c.font = `800 20px ${PRINT}`; c.fillText('Name ....................   Bed No. 7', 40, 150, w - 80); c.fillText('Ward ......   Date ....................', 40, 188, w - 80);
  c.strokeStyle = 'rgba(160,60,60,.55)'; c.lineWidth = 1.5; const x0 = 62, x1 = w - 36, y0 = 218, y1 = h - 120;
  for (let i = 0; i <= 14; i++) { const x = x0 + (x1 - x0) * i / 14; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
  for (let j = 0; j <= 16; j++) { const y = y0 + (y1 - y0) * j / 16; c.lineWidth = j % 4 ? 1 : 2.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  for (let j = 0; j <= 4; j++) T(String(104 - j * 2), 36, y0 + (y1 - y0) * j / 4 + 7, 16);
  c.strokeStyle = '#1d2a6b'; c.lineWidth = 3.5; c.beginPath(); const temps = [.22, .30, .18, .40, .46, .38, .55, .52, .66, .70];
  temps.forEach((q, i) => { const x = x0 + (x1 - x0) * (i + .5) / 14, y = y0 + (y1 - y0) * q; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
  temps.forEach((q, i) => { c.beginPath(); c.arc(x0 + (x1 - x0) * (i + .5) / 14, y0 + (y1 - y0) * q, 5, 0, 7); c.fillStyle = '#1d2a6b'; c.fill(); });
  c.strokeStyle = 'rgba(43,53,80,.45)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); for (let x = 46; x < w - 46; x += 9) c.lineTo(x, h - 88 + i * 30 + Math.sin(x * .21 + i) * 4 * R()); c.stroke(); }
});

export async function build(ctx, { scale = 1, back = 0, parent = null } = {}) {
  const [S] = await Promise.all([kit(ctx), printReady()]);
  const group = new THREE.Group(); group.name = 'ward bed'; const inner = new THREE.Group(); inner.name = 'ward bed'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  // cream-white enamel, chipped to the dark iron at its shoulders
  const enamel = own(S.paint('#ebe5cf', { wear: .5, gloss: .72 }), { age: { uAgK: [.8, .85, .7, 1] } });
  // the rails that hands rest on: seen very close
  const rail = chipped(enamel, .019);
  // where hands have held it for years: a yellowed, finely scratched band every half metre
  { const c = rail.map.image.getContext('2d'), w = rail.map.image.width, h = rail.map.image.height, R = Lt.rng(41);
    const g = c.createLinearGradient(w * .22, 0, w * .42, 0); for (const [q, a] of [[0, 0], [.3, .26], [.55, .18], [1, 0]]) g.addColorStop(q, `rgba(150,112,62,${a})`); c.fillStyle = g; c.fillRect(w * .22, 0, w * .2, h);
    for (let i = 0; i < 900; i++) { const x = w * (.23 + R() * .18), y = R() * h, a = R() * Math.PI, l = 2 + R() * R() * R() * 26; c.strokeStyle = R() < .55 ? `rgba(255,251,238,${.1 + R() * .22})` : `rgba(96,76,52,${.08 + R() * .22})`; c.lineWidth = .6 + R(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    rail.map.needsUpdate = true; }
  // the thin bars of the end frames: the paint holds on them, small chips only
  const bar = chipped(enamel, .0085, { seed: 23, clusters: 14 }); bar.aged.U.uAgK.value.set(.45, 0, .2, 1);
  // rexine: green leather-cloth with a shine
  const rexine = own(S.leather, { map: null, color: '#2f6247', roughness: .46, clearcoat: 0, age: { uAgK: [.55, .5, .8, 1], uAgT: [.16, .3, 0, 0] } });
  rexine.aged.U.uAgWear.value.set('#8fae97');
  const linenTile = [1 / .5, 1 / .5];
  const sheet = own(S.cotton, { age: { uAgK: [.35, .1, .25, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#e2ded2'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { thread: 8, a: 0, stains: 46 }); }, [1, 1]));
  const pillow = own(S.cotton, { age: { uAgK: [.35, .1, .25, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#e6e2d6'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { thread: 8, a: 0, stains: 16 });
    c.fillStyle = 'rgba(58,84,128,.75)'; for (const [x, q] of [[.83, .016], [.86, .006], [.885, .006]]) c.fillRect(x * w, 0, q * w, h); }));
  // a fine bed linen: the scan's weave three times as close and faint
  pillow.normalMap = pillow.normalMap.clone(); pillow.normalMap.repeat.set(1 / .09, 1 / .09); pillow.normalMap.needsUpdate = true; pillow.normalScale = new THREE.Vector2(.35, .35);
  sheet.normalMap = creases(); sheet.normalScale = new THREE.Vector2(1, 1);
  const linen = own(S.cotton, { age: { uAgK: [.35, .1, .25, 1] } }, painted(16, 16, (c, w, h) => { c.fillStyle = '#e4e0d4'; c.fillRect(0, 0, w, h); }, [1, 1]));
  // the ward blanket: red wool, two navy bands and thin cream lines near the sides
  const blanket = own(S.cotton, { roughness: 1, age: { uAgK: [.5, .15, .2, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#8c1d1a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { c.strokeStyle = R() < .5 ? 'rgba(40,6,6,.3)' : 'rgba(212,92,70,.22)'; c.lineWidth = 1 + R() * 1.6; const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 11, y + (R() - .5) * 11); c.stroke(); }
    for (const x of [.085, .845]) { c.fillStyle = 'rgba(24,38,86,.92)'; c.fillRect(x * w, 0, .07 * w, h); c.fillStyle = 'rgba(214,198,160,.8)'; c.fillRect((x - .018) * w, 0, .007 * w, h); c.fillRect((x + .081) * w, 0, .007 * w, h); } }));
  const masonite = own(S.kraft, { color: '#6b4a30', roughness: .62 });
  const chart = own(S.paper, { normalMap: null, roughnessMap: null, roughness: .85 }, chartPaper());
  const mats = { enamel, rail, bar, rexine, sheet, linen, pillow, blanket, masonite, chart, steel: S.steel, iron: own(S.iron, { age: { uAgK: [.9, .5, .6, 1] } }), rubber: S.rubber, slot: S.slot, bakelite: S.enamel_black };
  const P = unpack(MESH, mats, inner), node = P.nodes, home = {}; for (const n in node) home[n] = node[n].position.clone();
  const soft = []; inner.traverse(m => { if (m.isMesh && /^(mattress|sheet|pillow)/.test(m.name)) soft.push(m); });
  const bend = bender(soft);
  base(mats, inner);

  // ── what moves ──
  const st = { back, chart: 0, roll: 0, open: {} }, opens = [];
  let bent = null;
  const wheels = [1, 2, 3, 4].map(i => `castor wheel ${i}`);
  const pose = () => {
    const o = st.open, k = clamp(o['back rest'] ?? o.crank ?? st.back), a = DIM.BACK * RAD * k;
    node['back rest'].rotation.x = a;
    node.crank.rotation.z = node['lift screw'].rotation.z = k * DIM.TURNS * 2 * Math.PI;
    const L = lift(a), rest = lift(0);
    node['lift nut'].position.z = home['lift nut'].z + L.zn - rest.zn;
    node['lift link'].position.z = home['lift link'].z + L.zn - rest.zn;
    node['lift link'].rotation.x = L.angle - rest.angle;
    if (bent !== a) { bend(a); bent = a; }
    node['chart board'].rotation.x = -35 * RAD * clamp(o['chart board'] ?? st.chart);
    for (const w of wheels) node[w].rotation.x = (st.roll + (o.castors || 0)) * 2 * Math.PI;
  };
  const set = (p = {}) => { if (p.back != null) { st.back = p.back; delete st.open['back rest']; delete st.open.crank; } if (p.chart != null) { st.chart = p.chart; delete st.open['chart board']; } if (p.roll != null) st.roll = p.roll;
    if (p.open) { if ('crank' in p.open) delete st.open['back rest']; if ('back rest' in p.open) delete st.open.crank; Object.assign(st.open, p.open); } pose(); return api; };
  const add = o => opens.push({ source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'back rest', part: 'back rest', kind: 'turn', at: 'end', motion: 'lever', limits: { deg: [0, DIM.BACK] }, axis: [1, 0, 0], linked: ['crank'] });
  add({ name: 'crank', part: 'crank', kind: 'turn', at: 'end', motion: 'wheel', limits: { deg: [0, DIM.TURNS * 360] }, axis: [0, 0, 1], linked: ['back rest', 'lift screw', 'lift nut', 'lift link'],
    facts: 'one travel: the screw turns with the crank (6 turns), the nut runs 14 cm towards the head, the link tilts 50 degrees, the back rest rises 65 degrees' });
  add({ name: 'chart board', part: 'chart board', kind: 'turn', at: 'end', motion: 'lever', limits: { deg: [0, 35] }, axis: [-1, 0, 0] });
  add({ name: 'castors', part: 'castor wheel 1', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [1, 0, 0], linked: wheels.slice(1) });

  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const fixed = {};
  const drawn = { 'chart paper': 'a printed paper chart' };
  const api = { group, set, opens, fixed, drawn, sections: [], grips: [], plain: 'one thing of the hospital ward: no rooms',
    dims: measure(group), anchors: { crank: v(0, SCREW.y - .116, 1.11), chart: v(0, .524, 1.03), pillow: v(0, .70, -.70), seat: v(.45, .62, .15), mattress: v(0, .62, .2), foot: v(0, .93, 1.0), railL: v(-.478, .477, .15), railR: v(.478, .477, .15), footRail: v(0, .949, 1.0) },
    walk: { for: 1.8, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  return api;
}

// the walk: low beside the bed, where the raised back frame and the crank are both in the picture; then a cut to the foot for the chart board and a castor. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'under the side', keys: [[0, 3.25, .16, .45, 0, .56, .10, 60], [1.8, 3.2, .14, .20, 0, .58, .08, 60], [3.8, 3.1, .22, .05, 0, .58, .08, 60]] },
  { name: 'the foot', keys: [[4.0, 1.25, .62, 2.55, .05, .45, .90, 40], [6.6, .95, .55, 2.45, .20, .35, .95, 40], [9.0, 1.45, .40, 2.15, .30, .28, .98, 38]] }],
  at: { 'back rest': 1.0, crank: 1.0, 'chart board': 4.6, castors: 7.0 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const flat = { open: { 'back rest': 0, 'chart board': 0 } }, up = { open: { 'back rest': 1, 'chart board': 0 } };
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [1.55, 1.95, 3.35], look: [0, .42, -.02], fov: 42, set: flat }, { pos: [2.6, 1.40, .55], look: [0, .60, -.10], fov: 40, set: up }, { pos: [.80, .74, 2.20], look: [.04, .43, .95], fov: 36, set: flat }, { pos: [.605, .585, .235], look: [.478, .468, .12], fov: 40, set: flat }, { pos: [.155, 1.045, 1.125], look: [.055, .945, 1.0], fov: 40, set: flat }] });
}
