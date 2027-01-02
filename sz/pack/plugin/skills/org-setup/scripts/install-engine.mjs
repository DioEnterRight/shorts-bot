#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Installs the shipped production engine into the current workspace (run from the workspace root):
//   node "<skill>/scripts/install-engine.mjs"            copy engine/, tools/ and look_pack/ from org-visual (never overwrites an existing engine/)
//   node "<skill>/scripts/install-engine.mjs" --font     also download the caption font Montserrat (SIL Open Font License) from the Google Fonts repository into engine/core/
//   node "<skill>/scripts/install-engine.mjs" --extras   pack update for an existing channel (1.1.1): adds the new engine files, updates the engine files you never changed
//                                                      (checked against engine-history.json), keeps every engine file you changed (the new version goes next to it as <file>.new),
//                                                      refreshes tools/, adds new look-pack images. Never touches episodes/, packs/, qc/ or node_modules; no reinstall. Safe to run twice.
//   node "<skill>/scripts/install-engine.mjs" --update   full swap: the old engine/ is kept as engine_<date>/ and a fresh copy is installed (episodes keep their own copies); prefer --extras
// Afterwards: the smoke test in org-setup §5 (render the example hook frame).
import { cpSync, existsSync, renameSync, writeFileSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const VIS = path.resolve(here, '..', '..', 'org-visual');
const WS = process.cwd(), arg = new Set(process.argv.slice(2));
const FONT_URL = 'https://github.com/google/fonts/raw/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf';
if (!existsSync(path.join(VIS, 'engine', 'main.js'))) { console.error('org-visual/engine not found next to this skill: ' + VIS); process.exit(1); }
if (!existsSync(path.join(WS, 'package.json'))) { console.error('Run this from the channel workspace root (package.json not found here).'); process.exit(1); }

const eng = path.join(WS, 'engine');
if (arg.has('--extras')) {
  if (!existsSync(path.join(eng, 'main.js'))) { console.error('No engine/ in this folder yet: run without --extras for a first install.'); process.exit(1); }
  const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex'), files = [];
  const walk = (d, r = '') => { for (const f of readdirSync(d)) { const p = path.join(d, f), q = r ? r + '/' + f : f; if (statSync(p).isDirectory()) walk(p, q); else files.push(q); } };
  walk(path.join(VIS, 'engine'));
  let hist = {}; try { hist = JSON.parse(readFileSync(path.join(here, 'engine-history.json'), 'utf8')); } catch {}
  const known = (rel, h) => Object.entries(hist).some(([v, m]) => v !== 'about' && m[rel] === h);
  const added = [], updated = [], kept = [];
  for (const rel of files) { const src = path.join(VIS, 'engine', rel), dst = path.join(eng, rel);
    if (!existsSync(dst)) { mkdirSync(path.dirname(dst), { recursive: true }); cpSync(src, dst); added.push(rel); continue; }
    const hd = sha(dst), hs = sha(src); if (hd === hs) continue;
    if (known(rel, hd)) { cpSync(src, dst); updated.push(rel); }        // the user never changed it: take the new version
    else if (!known(rel, hs)) { cpSync(src, dst + '.new'); kept.push(rel); } }   // the user changed it and the pack has something new: keep theirs, new one next to it
    // (the user changed it and the pack file is the same as in an earlier release: nothing new, theirs stays as it is)
  console.log(`engine/: ${added.length} new file(s)${added.length ? ': ' + added.join(', ') : ''}`);
  console.log(`engine/: ${updated.length} file(s) updated (you had never changed them)${updated.length ? ': ' + updated.join(', ') : ''}`);
  if (kept.length) console.log(`engine/: ${kept.length} file(s) you changed were KEPT; the new version is next to each as <file>.new: ${kept.join(', ')}`);
  console.log('episodes/, packs/ and qc/ were not touched: every episode keeps its own engine copy and renders exactly as before.');
}
if (existsSync(eng) && !arg.has('--extras')) {
  if (!arg.has('--update')) console.log('engine/ already exists: kept as it is (use --update to install a fresh copy next to it).');
  else { const old = `engine_${new Date().toISOString().slice(0, 10)}`; renameSync(eng, path.join(WS, old)); console.log(`old engine kept as ${old}/`); }
}
if (!existsSync(eng)) { cpSync(path.join(VIS, 'engine'), eng, { recursive: true }); console.log('installed engine/ (' + readdirSync(eng).length + ' entries)'); }
mkdirSync(path.join(WS, 'tools'), { recursive: true });
for (const f of readdirSync(path.join(VIS, 'tools'))) cpSync(path.join(VIS, 'tools', f), path.join(WS, 'tools', f));
console.log('installed tools/: ' + readdirSync(path.join(VIS, 'tools')).join(', '));
if (!existsSync(path.join(WS, 'look_pack'))) { cpSync(path.join(VIS, 'look_pack'), path.join(WS, 'look_pack'), { recursive: true }); console.log('installed look_pack/'); }
else { const nw = readdirSync(path.join(VIS, 'look_pack')).filter(f => !existsSync(path.join(WS, 'look_pack', f))); for (const f of nw) cpSync(path.join(VIS, 'look_pack', f), path.join(WS, 'look_pack', f)); if (nw.length) console.log('look_pack/: added ' + nw.join(', ')); }
for (const d of ['episodes', 'packs', 'qc']) mkdirSync(path.join(WS, d), { recursive: true });

const font = path.join(eng, 'core', 'Montserrat.ttf');
if (existsSync(font)) console.log('caption font: present');
else if (arg.has('--font')) {
  const r = await fetch(FONT_URL);
  if (!r.ok) { console.error(`font download failed (HTTP ${r.status}). Download Montserrat from fonts.google.com and save the variable TTF as engine/core/Montserrat.ttf.`); process.exit(1); }
  writeFileSync(font, Buffer.from(await r.arrayBuffer())); console.log('caption font: downloaded Montserrat (OFL) to engine/core/Montserrat.ttf');
} else console.log('caption font: MISSING. Run again with --font (downloads Montserrat, OFL, ~0.7 MB) or save your own caption TTF as engine/core/Montserrat.ttf.');
console.log(arg.has('--extras') ? 'next: node "<skill>/scripts/doctor.mjs" (it should say the extras are in), then keep working; new episodes: node tools/new-episode.mjs <slug>'
  : 'next: node tools/render.mjs engine/index.html --q "s=1" --stills "2.5" --dir qc/smoke');
