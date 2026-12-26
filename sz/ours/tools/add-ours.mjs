#!/usr/bin/env node
// Copy the channel's own engine modules into an episode, next to its engine copy: helpers sz/ours/lib/*.js → episodes/<slug>/lib/, props sz/ours/lib/en/props/*.js →
// episodes/<slug>/props/ (mail_van.js …), the Indian cast sz/ours/lib/hi/cast/*.js and the people of the English films sz/ours/lib/en/cast/*.js → episodes/<slug>/cast/ (cast_in.js, cast_en.js …). Run from the workspace root (sz/ws):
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
for (const [dir, from] of [['lib', 'lib'], ['props', 'lib/en/props'], ['props', 'lib/hi/props'], ['cast', 'lib/hi/cast'], ['cast', 'lib/en/cast'], ['sets', 'lib/en/sets'], ['sets', 'lib/hi/sets'], ['sets', 'sets'], ['tex', 'lib/tex']]) { const src = path.join(OURS, from); if (!existsSync(src)) continue; mkdirSync(path.join(EP, dir), { recursive: true });
  for (const f of readdirSync(src).filter(f => f.endsWith(dir === 'tex' ? '.jpg' : '.js'))) { const d = path.join(EP, dir, f); if (existsSync(d) && !force) continue; cpSync(path.join(src, f), d); done.push(`${dir}/${f}`); } }
// what sets/bazaar.js needs beside it: the pack's geometry collector and the Devanagari face of its signs
for (const [f, from] of [['news_kit.js', path.join(process.cwd(), 'engine', 'sets', 'news_kit.js')], ['Poppins-ExtraBold.ttf', path.join(OURS, '..', '..', ...'.claude/skills/animated-shorts-kit/code/public/fonts/Poppins-ExtraBold.ttf'.split('/'))]]) {
  const d = path.join(EP, 'sets', f); if (!existsSync(path.join(EP, 'sets', 'bazaar.js')) || existsSync(d)) continue;
  if (!existsSync(from)) { console.error(`sets/bazaar.js needs ${from}`); process.exit(1); } cpSync(from, d); done.push(`sets/${f}`); }
// the episode's copy of the pack's figure draws a boot with its real depth (lib/boot_depth.js); sz/pack itself stays as shipped
const FIG = path.join(EP, 'cast', 'figure.js'), BOOT = /^( *if \(below\) drawSole\(\);)(\r?\n\})/m;
if (existsSync(FIG)) { const s = readFileSync(FIG, 'utf8');
  if (!s.includes('boot_depth.js')) { if (!BOOT.test(s)) { console.error('cast/figure.js: the end of drawBoot is not where it was (tools/add-ours.mjs)'); process.exit(1); }
    writeFileSync(FIG, `import { bootDepth } from '../lib/boot_depth.js';\n` + s.replace(BOOT, '$1 bootDepth(D, shaft, foot, sole);$2')); done.push('cast/figure.js (boot depth)'); } }
// a hat seen from above: the pack fills the whole ellipse of the band, which looks like a hole in the crown; the crown above the band is drawn again over it
const BAND = 'c.fillStyle = o.band; c.fill(); if (o.band2)', CROWN = 'c.fillStyle = o.band; c.fill(); if (top && el > 0) { c.beginPath(); ell(o.e0 + bh, rb, Math.min(el, k)); quad(o.e0 + bh, rb, e1, o.r1); ell(e1, o.r1, o.dome ? Math.max(k, o.dome) : k); c.fillStyle = lg(); c.fill(); } if (o.band2)';
if (existsSync(FIG)) { const s = readFileSync(FIG, 'utf8'); if (!s.includes(CROWN)) { if (!s.includes(BAND)) { console.error('cast/figure.js: the hat band is not where it was (tools/add-ours.mjs)'); process.exit(1); } writeFileSync(FIG, s.replace(BAND, () => CROWN)); done.push('cast/figure.js (hat band from above)'); } }
// ... and turns a head without a see-through moment (lib/head_turn.js)
if (existsSync(FIG)) { const s = readFileSync(FIG, 'utf8'), HEAD = /function drawHead\(D\) \{/, BACK = /back = sst\(-\.3, -\.65, fz\);/, FACE = /h\.x \+ fx \* R \* \.2, h\.y \+ fy \* R \* \.12/;
  if (!s.includes('head_turn.js')) { if (!HEAD.test(s) || !BACK.test(s) || !FACE.test(s)) { console.error('cast/figure.js: drawHead is not as it was (tools/add-ours.mjs)'); process.exit(1); }
    writeFileSync(FIG, `import { headTurn } from '../lib/head_turn.js';\n` + s.replace(HEAD, 'function drawHead(D, side, push = [0, 0]) {').replace(FACE, 'h.x + push[0] + fx * R * .2, h.y + push[1] + fy * R * .12').replace(BACK, `back = side ?? sst(-.3, -.65, fz);
  if (side === undefined && back > 0 && back < 1) { headTurn(c, h, R, fx, fy, back, (s, p) => drawHead(D, s, p)); return; }`)); done.push('cast/figure.js (head turn)'); } }
console.log(`episodes/${slug}/: ${done.length ? done.join(', ') : 'nothing new (use --force to replace)'}`);
