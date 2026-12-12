#!/usr/bin/env node
// The pack's tools/render.mjs (unchanged) with extra Chrome flags for the GPU from SZ_GPU_FLAGS.
// render.mjs launches Chrome with fixed flags (Windows: ANGLE D3D11 on the DEFAULT adapter, which on a hybrid laptop
// is the Intel iGPU; Linux: none). This launcher loads the same puppeteer-core module first and wraps its launch() so
// the flags are appended, then runs render.mjs with the same arguments. Run from the workspace root, like render.mjs:
//   SZ_GPU_FLAGS="--force_high_performance_gpu" node <this> engine/index.html --q "s=2&mb=6&mbmax=32&sh=.7" --out x.mp4
// Defaults: Windows --force_high_performance_gpu (the discrete NVIDIA GPU), Linux ANGLE on Vulkan.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const def = process.platform === 'win32' ? '--force_high_performance_gpu' : '--use-angle=vulkan --enable-features=Vulkan';
const extra = (process.env.SZ_GPU_FLAGS ?? def).split(' ').filter(Boolean);
let patched = false;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) {
  const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p);
  if (patched || !existsSync(f)) continue;
  try {
    const pp = (await import(pathToFileURL(f).href)).default, launch = pp.launch.bind(pp);
    pp.launch = o => launch({ ...o, args: [...(o.args || []), ...extra, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] });
    patched = true;
  } catch {}
}
if (!patched) { console.error('render_gpu: puppeteer-core not found in ' + ROOT); process.exit(2); }
console.log('render_gpu: extra Chrome flags ' + extra.join(' '));
process.argv = [process.argv[0], path.join(ROOT, 'tools', 'render.mjs'), ...process.argv.slice(2)];
await import(pathToFileURL(path.join(ROOT, 'tools', 'render.mjs')).href);
