#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Look check: the gate every still passes BEFORE the user sees it.
//   node tools/lookcheck.mjs qc/look/r1/*.jpg [--ref cast-look.jpg] [--heads 14.2,16.0]
// Measures each still (0–1 scale; needs only ffmpeg): median luma, p1, p95, clipped share,
// mean saturation, local contrast. Compares with the base-look targets (or with --ref, the
// approved look frame of the channel). --heads takes head heights in % of the frame height
// (window.LOOK.heads from the page) and checks the framing rule. Exit 1 on any failure.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')) && !/^[\d.,]+$/.test(a));   // 1.2: an option's value (the --ref image) is never one of the stills
const opt = {}; for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1];
const W = 270, H = 480;
function measure(f) {
  const buf = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
  const n = W * H, L = new Float32Array(n); let sat = 0, clip = 0;
  for (let i = 0; i < n; i++) {
    const r = buf[i * 3] / 255, g = buf[i * 3 + 1] / 255, b = buf[i * 3 + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; L[i] = l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat += mx > 0 ? (mx - mn) / mx : 0;
    if (l >= 0.98) clip++;
  }
  let lap = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; lap += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - W] - L[i + W]); }
  const s = Float32Array.from(L).sort();
  const q = p => s[Math.min(n - 1, Math.floor(p * n))];
  return { median: q(0.5), p1: q(0.01), p95: q(0.95), clipped: clip / n, sat: sat / n, local: lap / ((W - 2) * (H - 2)) };
}
// The verdict is on the MEAN of all stills given (pass a sheet's worth: ≥ 3 stills from different shots),
// because a single plain detail shot (a clock face, a page, the moon) is allowed to be flat.
// Gate ranges were calibrated on 45 frames of finished Shorts in this style (day, golden hour,
// interiors, night): every finished film passes; a flat, grey, unlit preview fails on saturation.
const T = { median: [0.2, 0.8], p95: [0.6, 0.99], clipped: [0, 0.03], sat: [0.3, 0.8], local: [0.025, 1] };
let ref = null;
if (opt.ref) { ref = measure(opt.ref); T.median = [ref.median * 0.8, ref.median * 1.2]; T.sat = [ref.sat * 0.8, ref.sat * 1.25]; T.local = [ref.local * 0.7, 1]; T.p95 = [ref.p95 * 0.85, 0.99]; }
const fmt = v => v.toFixed(3);
const all = [];
for (const f of files) {
  const m = measure(f); all.push(m);
  console.log(`     ${f}  median ${fmt(m.median)} p95 ${fmt(m.p95)} clipped ${(m.clipped * 100).toFixed(1)}% sat ${fmt(m.sat)} local ${fmt(m.local)}`);
}
let fail = 0;
if (all.length) {
  const mean = {}; for (const k of Object.keys(T)) mean[k] = all.reduce((a, m) => a + m[k], 0) / all.length;
  const bad = Object.keys(T).filter(k => mean[k] < T[k][0] || mean[k] > T[k][1]);
  console.log(`MEAN of ${all.length}: median ${fmt(mean.median)} p95 ${fmt(mean.p95)} clipped ${(mean.clipped * 100).toFixed(1)}% sat ${fmt(mean.sat)} local ${fmt(mean.local)}`);
  for (const k of bad) console.log(`FAIL ${k} ${fmt(mean[k])} (target ${fmt(T[k][0])}–${fmt(T[k][1])})`);
  if (bad.length) fail = 1;
  if (all.length < 3) console.log('note: fewer than 3 stills; the verdict is less reliable');
}
if (opt.heads) {
  for (const h of String(opt.heads).split(',').map(Number)) if (h > 18.5) { console.log(`FAIL head ${h} % of the frame height (rule: ≤ ~18 % except the first second and a detail that carries the point)`); fail = 1; }
}
if (ref) console.log(`reference ${opt.ref}: median ${fmt(ref.median)} p95 ${fmt(ref.p95)} sat ${fmt(ref.sat)} local ${fmt(ref.local)}`);
console.log(fail ? 'LOOK CHECK: FAIL — fix light, materials or framing before showing' : 'LOOK CHECK: pass (numbers only; still compare side by side with the look frame)');
process.exit(fail);
