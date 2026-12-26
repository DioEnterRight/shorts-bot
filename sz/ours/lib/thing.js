// lib/thing.js: one frame round a mesh pack for a thing of any library (group, moving parts, state, the list the checks read), copies of the aged surfaces with our own colours and pictures, painted pictures.
// The same helpers as lib/en/props/hand_kit.js (kept apart: the saved English models are bound to that file). A move may give its own kind, outline, eye and inside (a door), at, linked, seal.
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from './aged.js';
import { unpack } from './meshpack.js';

export const RAD = Math.PI / 180, clamp = v => Math.max(0, Math.min(1, v));
export async function kit(ctx) { await Lt.ready(); return surfaces(ctx); }

// a copy of an aged surface that keeps its wear and grime. picture = a canvas texture taken as it is
export function own(base, o = {}, picture = null) {
  const m = base.clone();
  if (picture) { m.map = picture; m.color.set('#ffffff'); m.aged?.U.uAgMap.value.set(1, 1, 1); }
  for (const [k, v] of Object.entries(o)) if (k === 'color' || k === 'sheenColor' || k === 'emissive') m[k].set(v); else if (k === 'age') for (const [q, w] of Object.entries(v)) m.aged?.U[q].value.set(...[].concat(w)); else m[k] = v;
  m.needsUpdate = true; return m;
}
export function painted(w, h, draw, { repeat = null, data = false, seed = w + h } = {}) {
  const cv = Lt.canvas(w, h), c = cv.getContext('2d'); draw(c, w, h, Lt.rng(seed));
  const t = Lt.tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (repeat) t.repeat.set(...repeat); if (data) t.colorSpace = THREE.NoColorSpace; return t;
}
// soft stains and fine scratches over a picture
export function used(c, w, h, R, { stains = 30, stain = '120,84,40', a = .10, scratches = 120, dark = '60,40,24', light = '255,248,230' } = {}) {
  for (let i = 0; i < stains; i++) { const x = R() * w, y = R() * h, r = w * (.02 + R() * .12), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${stain},${a * (.3 + R())})`); g.addColorStop(1, `rgba(${stain},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < scratches; i++) { const x = R() * w, y = R() * h, q = R() * 6.3, l = w * (.004 + R() * R() * .07); c.strokeStyle = `rgba(${R() < .6 ? dark : light},${.08 + R() * .28})`; c.lineWidth = .6 + R() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); c.stroke(); }
}
// the surface's own pictures k times finer
export function finer(m, k = 1) {
  for (const n of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'clearcoatNormalMap']) if (m[n]) { const t = m[n].clone(); t.repeat.multiplyScalar(k); t.needsUpdate = true; m[n] = t; }
  m.needsUpdate = true; return m;
}
export function measure(o) { o.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3()); return { W: +s.x.toFixed(4), H: +s.y.toFixed(4), D: +s.z.toFixed(4) }; }

// one small thing out of its mesh pack.
//   moves: [{ name, m | deg, axis, motion, kind ('push' for m, 'turn' for deg), at, min, linked, key }]: node `name` slides m metres or turns deg degrees along or round `axis`; key = the word set() takes for it as well
//   after(state, node, home, k): whatever follows the moves (k(name) = how far a part is, 0..1)
export function thing(name, { MESH, mats, parent = null, scale = 1, moves = [], after = null, state = {}, walk, anchors = {}, plain = 'one small thing: no rooms', ...more }) {
  const group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = name; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const node = unpack(MESH, mats, inner).nodes, home = {}, turn = {}; for (const n in node) { home[n] = node[n].position.clone(); turn[n] = node[n].quaternion.clone(); }
  const st = { ...state, open: {} }, opens = [], q = new THREE.Quaternion(), ax = moves.map(o => new THREE.Vector3(...o.axis).normalize()), k = n => clamp(st.open[n] ?? 0);
  const pose = () => { moves.forEach((o, i) => { const g = node[o.name], v = k(o.name); if (o.m != null) g.position.copy(home[o.name]).addScaledVector(ax[i], o.m * v); else g.quaternion.copy(turn[o.name]).premultiply(q.setFromAxisAngle(ax[i], o.deg * RAD * v)); }); after?.(st, node, home, k); };
  const set = (p = {}) => { for (const [w, v] of Object.entries(p)) if (w === 'open') Object.assign(st.open, v); else { const o = moves.find(o => o.key === w); if (o) st.open[o.name] = v; else st[w] = v; } pose(); return api; };
  for (const { name: n, m, deg, axis, key, ...o } of moves) opens.push({ part: n, name: n, source: 'A', kind: m != null ? 'push' : 'turn', ...(m != null ? {} : { at: 'end' }), limits: m != null ? { m: [0, m * scale] } : { deg: [0, deg] }, axis, set: v => set({ open: { [n]: v } }), ...o });
  const api = { group, inner, node, set, state: st, opens, sections: [], grips: [], plain, fixed: {}, drawn: {}, ...more,
    anchors: Object.fromEntries(Object.entries(anchors).map(([n, p]) => [n, new THREE.Vector3(...p).multiplyScalar(scale)])),
    walk: { for: .9, legs: walk.legs.map(l => ({ ...l, keys: l.keys.map(p => [p[0], ...p.slice(1, 7).map(v => v * scale), p[7]]) })), at: walk.at } };
  walk.legs.forEach((l, i, L) => { if (i && l.keys[0][0] < L[i - 1].keys.at(-1)[0]) throw new Error(`${name}: walk leg '${l.name}' starts at ${l.keys[0][0]} s, before the leg ahead of it ends: the times run through the whole walk`); });
  pose(); api.dims = measure(group); return api;
}
