#!/usr/bin/env node
// Copy the channel's own engine modules into an episode, next to its engine copy: helpers sz/ours/lib/*.js → episodes/<slug>/lib/, props sz/ours/lib/en/props/*.js →
// episodes/<slug>/props/ (mail_van.js …), the Indian cast sz/ours/lib/hi/cast/*.js → episodes/<slug>/cast/ (cast_in.js …). Run from the workspace root (sz/ws):
//   node ../ours/tools/add-ours.mjs <slug> [--force]      (import them in film.js as './lib/staging.js', './props/mail_van.js')
// An existing file is kept unless --force (an episode keeps the helper version it was built with).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [slug, ...rest] = process.argv.slice(2), force = rest.includes('--force');
if (!slug) { console.error('usage: node ../ours/tools/add-ours.mjs <slug> [--force]'); process.exit(2); }
const EP = path.join(process.cwd(), 'episodes', slug), OURS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(path.join(EP, 'main.js'))) { console.error(`episodes/${slug}/ has no engine copy (node tools/new-episode.mjs ${slug} first)`); process.exit(1); }
const done = [];
for (const [dir, from] of [['lib', 'lib'], ['props', 'lib/en/props'], ['props', 'lib/hi/props'], ['cast', 'lib/hi/cast'], ['sets', 'lib/en/sets'], ['sets', 'lib/hi/sets'], ['tex', 'lib/tex']]) { const src = path.join(OURS, from); if (!existsSync(src)) continue; mkdirSync(path.join(EP, dir), { recursive: true });
  for (const f of readdirSync(src).filter(f => f.endsWith(dir === 'tex' ? '.jpg' : '.js'))) { const d = path.join(EP, dir, f); if (existsSync(d) && !force) continue; cpSync(path.join(src, f), d); done.push(`${dir}/${f}`); } }
// the episode's copy of the pack's figure draws a boot with its real depth (lib/boot_depth.js); sz/pack itself stays as shipped
const FIG = path.join(EP, 'cast', 'figure.js'), BOOT = /^( *if \(below\) drawSole\(\);)(\r?\n\})/m;
if (existsSync(FIG)) { const s = readFileSync(FIG, 'utf8');
  if (!s.includes('boot_depth.js')) { if (!BOOT.test(s)) { console.error('cast/figure.js: the end of drawBoot is not where it was (tools/add-ours.mjs)'); process.exit(1); }
    writeFileSync(FIG, `import { bootDepth } from '../lib/boot_depth.js';\n` + s.replace(BOOT, '$1 bootDepth(D, shaft, foot, sole);$2')); done.push('cast/figure.js (boot depth)'); } }
console.log(`episodes/${slug}/: ${done.length ? done.join(', ') : 'nothing new (use --force to replace)'}`);
