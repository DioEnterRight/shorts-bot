#!/usr/bin/env node
// Copy the channel's own engine modules into an episode, next to its engine copy: helpers sz/ours/lib/*.js → episodes/<slug>/lib/, props sz/ours/props/*.js →
// episodes/<slug>/props/ (mail_van.js …), the Indian cast sz/ours/cast/*.js → episodes/<slug>/cast/ (cast_in.js …). Run from the workspace root (sz/ws):
//   node ../ours/tools/add-ours.mjs <slug> [--force]      (import them in film.js as './lib/staging.js', './props/mail_van.js')
// An existing file is kept unless --force (an episode keeps the helper version it was built with).
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [slug, ...rest] = process.argv.slice(2), force = rest.includes('--force');
if (!slug) { console.error('usage: node ../ours/tools/add-ours.mjs <slug> [--force]'); process.exit(2); }
const EP = path.join(process.cwd(), 'episodes', slug), OURS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(path.join(EP, 'main.js'))) { console.error(`episodes/${slug}/ has no engine copy (node tools/new-episode.mjs ${slug} first)`); process.exit(1); }
const done = [];
for (const dir of ['lib', 'props', 'cast']) { const src = path.join(OURS, dir); if (!existsSync(src)) continue; mkdirSync(path.join(EP, dir), { recursive: true });
  for (const f of readdirSync(src).filter(f => f.endsWith('.js'))) { const d = path.join(EP, dir, f); if (existsSync(d) && !force) continue; cpSync(path.join(src, f), d); done.push(`${dir}/${f}`); } }
console.log(`episodes/${slug}/: ${done.length ? done.join(', ') : 'nothing new (use --force to replace)'}`);
