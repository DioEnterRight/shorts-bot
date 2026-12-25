// props/ward_kit.js: what the hospital-ward things (ward_*.js) share: copies of the aged surfaces with our own colours and pictures, painted pictures, the list of working parts.
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';

export const RAD = Math.PI / 180, clamp = v => Math.max(0, Math.min(1, v));

export async function kit(ctx) { await Lt.ready(); return surfaces(ctx); }

// a copy of an aged surface: it keeps its wear and grime. picture = a canvas texture taken as it is
export function own(base, o = {}, picture = null) {
  const m = base.clone();
  if (picture) { m.map = picture; m.color.set('#ffffff'); m.aged?.U.uAgMap.value.set(1, 1, 1); }
  for (const [k, v] of Object.entries(o)) if (k === 'color' || k === 'sheenColor') m[k].set(v); else if (k === 'age') for (const [q, w] of Object.entries(v)) m.aged?.U[q].value.set(...[].concat(w)); else m[k] = v;
  m.needsUpdate = true; return m;
}
// a painted picture, repeat in pictures per metre (or per uv)
export function painted(w, h, draw, repeat = null) {
  const cv = Lt.canvas(w, h), c = cv.getContext('2d'); draw(c, w, h, Lt.rng(w + h));
  const t = Lt.tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat); return t;
}
// soft stains and a fine weave over a picture of cloth
export function weave(c, w, h, R, { thread = 3, a = .06, stains = 26, stain = '150,128,96' } = {}) {
  for (let x = 0; x < w; x += thread) { c.fillStyle = `rgba(70,60,45,${a * (.4 + R())})`; c.fillRect(x, 0, thread * .45, h); }
  for (let y = 0; y < h; y += thread) { c.fillStyle = `rgba(70,60,45,${a * (.4 + R())})`; c.fillRect(0, y, w, thread * .45); }
  for (let i = 0; i < stains; i++) { const x = R() * w, y = R() * h, r = 14 + R() * w * .09, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${stain},${.03 + R() * .06})`); g.addColorStop(1, `rgba(${stain},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
}
// the measured box of a model at rest
export function measure(o) { o.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3()); return { W: +s.x.toFixed(3), H: +s.y.toFixed(3), D: +s.z.toFixed(3) }; }
