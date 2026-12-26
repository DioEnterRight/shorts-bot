#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Grid overlay for the by-eye frame checks (1.1.1; needs only ffmpeg):
//   node tools/grid.mjs qc/<slug>/look/r1/t0.30.jpg [more stills…] [--out qc/<slug>/grid]
// Writes <name>_grid.jpg next to each still (or into --out): the 3 × 3 grid above the caption band (0-62 % of the height), the caption band
// (62-76 %) shaded, one row of three cells below it (76-100 %), and a yellow bar on the left edge that is exactly 1/4 of the frame height.
// Use it for the checks in references/checks.md: set density (no bare cell), large surface (one material fills at most 2 of the 9 cells),
// payoff framing (the hero of the last beat is at least as tall as the yellow bar; no key subject in the shaded band).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2), files = [], opt = {};
for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[++i]; else files.push(a[i]);
if (!files.length) { console.error('usage: grid.mjs <still.jpg…> [--out dir]'); process.exit(2); }
for (const f of files) {
  const dir = opt.out || path.dirname(f); mkdirSync(dir, { recursive: true });
  const out = path.join(dir, path.basename(f, path.extname(f)) + '_grid.jpg');
  // ih = image height, iw = width; lines 3 px on a 1920 px frame (scaled with the image)
  const t = 'max(2\\,ih/640)', vf = [
    `drawbox=x=0:y=ih*0.62:w=iw:h=ih*0.14:color=black@0.35:t=fill`,
    ...[1, 2].map(k => `drawbox=x=iw*${k}/3-${t}/2:y=0:w=${t}:h=ih:color=white@0.85:t=fill`),
    ...[0.62 / 3, 0.62 * 2 / 3, 0.62, 0.76].map(y => `drawbox=x=0:y=ih*${y}-${t}/2:w=iw:h=${t}:color=white@0.85:t=fill`),
    `drawbox=x=0:y=ih*0.02:w=iw/70:h=ih/4:color=yellow@0.9:t=fill`].join(',');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', f, '-vf', vf, '-q:v', '3', out]);
  console.log('wrote ' + out);
}
