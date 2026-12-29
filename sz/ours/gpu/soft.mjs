// For a computer without a graphics card: every Chrome that a tool of this workspace opens draws with the processor (SwiftShader). Loaded by node itself (NODE_OPTIONS=--import), so
// that no tool has to know about it. studio.py switches it on when setup.py finds no real card, or with ORG_SOFT=1.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'ws');
const flags = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) {
  const f = path.join(WS, 'node_modules', 'puppeteer-core', ...p);
  if (!existsSync(f)) continue;
  try {
    const pp = (await import(pathToFileURL(f).href)).default, launch = pp.launch.bind(pp);
    pp.launch = o => launch({ ...o, protocolTimeout: 1800000, args: [...(o?.args || []).filter(a => !/^--use-(angle|gl)=/.test(a)), ...flags] });
    break;
  } catch {}
}
