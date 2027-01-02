#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Compare stills pairwise (needs only ffmpeg): mean absolute difference in 1/255 steps and the share of pixels off by more than 8/255.
//   node tools/diff.mjs qc/<slug>/lock/t1.00.jpg episodes/<slug>/out/hook_lock/t1.00.jpg [more pairs…]
// Uses: the hook lock after Gate B (pass: mean < 0.5 and share < 0.1 %), and proving that A/B board variants really differ (mean > 0).
import { execFileSync } from 'node:child_process';

const f = process.argv.slice(2);
if (f.length < 2 || f.length % 2) { console.error('usage: diff.mjs <a.jpg> <b.jpg> [<a2> <b2> …]'); process.exit(2); }
const W = 540, H = 960, px = file => execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
let bad = 0;
for (let i = 0; i < f.length; i += 2) {
  const A = px(f[i]), B = px(f[i + 1]); let sum = 0, off = 0;
  for (let k = 0; k < A.length; k += 3) { const d = (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2])) / 3; sum += d; if (d > 8) off++; }
  const mean = sum / (A.length / 3), share = off / (A.length / 3) * 100, same = mean < .5 && share < .1;
  if (!same) bad++;
  console.log(`${f[i]} vs ${f[i + 1]}: mean ${mean.toFixed(2)}/255, off > 8/255: ${share.toFixed(2)} % → ${same ? 'SAME' : 'DIFFERENT'}`);
}
process.exit(bad ? 1 : 0);
