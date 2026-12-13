#!/usr/bin/env node
// Copy the channel's own engine helpers (sz/ours/lib/*.js) into an episode, next to its engine copy. Run from the workspace root (sz/ws):
//   node ../ours/tools/add-ours.mjs <slug> [--force]      → episodes/<slug>/lib/staging.js …   (import them in film.js as './lib/staging.js')
// An existing file is kept unless --force (an episode keeps the helper version it was built with).
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [slug, ...rest] = process.argv.slice(2), force = rest.includes('--force');
if (!slug) { console.error('usage: node ../ours/tools/add-ours.mjs <slug> [--force]'); process.exit(2); }
const EP = path.join(process.cwd(), 'episodes', slug), LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib');
if (!existsSync(path.join(EP, 'main.js'))) { console.error(`episodes/${slug}/ has no engine copy (node tools/new-episode.mjs ${slug} first)`); process.exit(1); }
mkdirSync(path.join(EP, 'lib'), { recursive: true });
const done = [];
for (const f of readdirSync(LIB).filter(f => f.endsWith('.js'))) { const d = path.join(EP, 'lib', f); if (existsSync(d) && !force) continue; cpSync(path.join(LIB, f), d); done.push(f); }
console.log(`episodes/${slug}/lib/: ${done.length ? done.join(', ') : 'nothing new (use --force to replace)'}`);
