#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Contact sheets (needs only ffmpeg). Two uses:
//   node tools/sheet.mjs qc/<slug>/sheet.jpg a.jpg b.jpg c.jpg [--h 640]            images side by side, same height, file names as labels
//   node tools/sheet.mjs qc/<slug>/strip.jpg --video out/hook.mp4 [--fps 6] [--t0 0] [--t1 5] [--cols 10] [--h 360]   a strip of a video (6 fps = how a viewer sees motion)
// Labels need ffmpeg with drawtext (freetype); without it the sheet is made without labels.
// Use it for: a still next to its look target, a turnaround next to the design sheet, A/B boards, the 6 fps strip before every preview.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const a = process.argv.slice(2), opt = {}, files = [];
for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[++i]; else files.push(a[i]);
const out = files.shift();
if (!out || (!files.length && !opt.video)) { console.error('usage: sheet.mjs <out.jpg> <img…> [--h 640] | <out.jpg> --video v.mp4 [--fps 6 --t0 --t1 --cols 10 --h 360]'); process.exit(2); }
mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const ff = args => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const hasText = (() => { try { return / drawtext /.test(execFileSync('ffmpeg', ['-hide_banner', '-filters']).toString()); } catch { return false; } })();
const font = hasText && ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', 'C:/Windows/Fonts/arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
  .find(f => { try { return readdirSync(path.dirname(f)).includes(path.basename(f)); } catch { return false; } });
const label = (txt, h) => font ? `,drawtext=fontfile='${font.replace(/:/g, '\\:')}':text='${txt.replace(/[':\\]/g, ' ')}':x=12:y=12:fontsize=${Math.round(h / 22)}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=6` : '';

if (opt.video) {
  const fps = +(opt.fps || 6), h = +(opt.h || 360), cols = +(opt.cols || 10), t0 = +(opt.t0 || 0);
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'sheet-'));
  const range = ['-ss', String(t0), ...(opt.t1 ? ['-to', String(opt.t1)] : [])];
  ff([...range, '-i', opt.video, '-vf', `fps=${fps},scale=-2:${h}`, path.join(tmp, 'f_%04d.png')]);
  const n = readdirSync(tmp).length, rows = Math.ceil(n / cols);
  ff(['-framerate', '1', '-i', path.join(tmp, 'f_%04d.png'), '-vf', `tile=${cols}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', out]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`wrote ${out}: ${n} frames at ${fps} fps from ${t0} s (${cols} per row)`);
} else {
  const h = +(opt.h || 640), inp = files.flatMap(f => ['-i', f]);
  const chains = files.map((f, i) => `[${i}]scale=-2:${h}${label(path.basename(f), h)}[v${i}]`).join(';');
  const stack = files.length > 1 ? `;${files.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${files.length}[o]` : ';[v0]null[o]';
  ff([...inp, '-filter_complex', chains + stack, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
  console.log(`wrote ${out}: ${files.length} images`);
}
