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

// enamelled tube seen very close (a hand lies on it): its own picture along (u) and round (v) a tube of radius r, small chips down to the iron with a rust lip, fine scratches and yellowed grime
export function chipped(base, r, { seed = 5, clusters = 46 } = {}) {
  const round = 2 * Math.PI * r, W = 4096, H = Math.round(W * round / .5);
  const picture = painted(W, H, (c, w, h) => { const R = Lt.rng(seed); c.fillStyle = '#d8d1b9'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { const x = R() * w, y = R() * h, q = 30 + R() * 190, g = c.createRadialGradient(x, y, 0, x, y, q); const col = R() < .6 ? '146,116,70' : '238,234,218'; g.addColorStop(0, `rgba(${col},${.07 + R() * .13})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
    for (let i = 0; i < 1500; i++) { const x = R() * w, y = R() * h, a = (R() - .5) * .7, l = 5 + R() * R() * 120; c.strokeStyle = R() < .6 ? `rgba(104,92,74,${.08 + R() * .2})` : `rgba(250,247,234,${.2 + R() * .3})`; c.lineWidth = .7 + R() * 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    const blot = (x, y, q, col, s) => { const n = Lt.rng(s); c.fillStyle = col; c.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, m = q * (.45 + n() * .9); c.lineTo(x + Math.cos(a) * m * 1.3, y + Math.sin(a) * m); } c.closePath(); c.fill(); };
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .7 ? '112,88,60' : '62,54,46'},${.18 + R() * .5})`; c.beginPath(); c.arc(R() * w, R() * h, .6 + R() * R() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < clusters; i++) { const cx = R() * w, cy = R() * h; for (let j = 0, m = 2 + (R() * R() * 11 | 0); j < m; j++) { const x = cx + (R() - .5) * 220, y = cy + (R() - .5) * 90, q = 2.5 + R() * R() * R() * 24, s = 1 + (R() * 1e6 | 0);
      blot(x, y, q * 1.4, 'rgba(160,116,66,.4)', s); blot(x, y + 1.2, q * 1.1, 'rgba(246,242,224,.75)', s); blot(x, y, q, '#6e5848', s); if (q > 7) blot(x + q * .15, y, q * .55, '#443c37', s + 3); } }
  }, [1 / .5, 1 / round]);
  return own(base, { roughnessMap: null, roughness: .36, normalScale: new THREE.Vector2(.08, .08), age: { uAgK: [.5, 0, .35, 1], uAgT: [.05, .12, 0, 0] } }, picture);
}
