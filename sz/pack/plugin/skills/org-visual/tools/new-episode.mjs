#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Start an episode from the installed engine (1.2), run from the workspace root (episodes/<slug>/ may already exist with the org-story files; nothing there is overwritten):
//   node tools/new-episode.mjs <slug>                          copy engine/ into episodes/<slug>/ with only the sets and props the film uses
//   node tools/new-episode.mjs <slug> --with sets/town.js      also copy these modules (comma-separated, with everything they import)
//   node tools/new-episode.mjs <slug> --add sets/kitchen.js    add modules to an existing episode later (never overwrites a file that is already there)
//   node tools/new-episode.mjs <slug> --full                   the whole engine, every example set and prop (the 1.1.0 behaviour)
//   node tools/new-episode.mjs <slug> --example golden-spike   1.2: start from a finished example episode (engine/examples/<name>/: its film.js, timeline.json and own modules,
//                                                              plus every engine module they import). node tools/new-episode.mjs --list-examples prints them.
// What is copied: index.html, main.js, film.js, timeline.json, core/, kit/, cast/, world/ (all small and used by every film), and from sets/ and props/
// only the files reachable from film.js (and --with) through their import statements (with materials/ and any engine file an older episode lacks). The example sets stay in engine/ as the place to copy from.
// Prints what it copied and the next command (render the copied example hook).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2), slug = a[0] && !a[0].startsWith('--') ? a[0] : null, opt = {};
if (a[0] === '--list-examples') { const X = path.join(process.cwd(), 'engine', 'examples'); for (const d of existsSync(X) ? readdirSync(X) : []) { const f = path.join(X, d, 'example.json'); if (existsSync(f)) { const j = JSON.parse(readFileSync(f, 'utf8')); console.log(`${d}: ${j.title} (${j.length}) · shows: ${j.shows}`); } } process.exit(0); }
for (let i = 1; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
if (!slug || !/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) { console.error('usage: new-episode.mjs <slug> [--with sets/x.js,props/y.js] [--add …] [--full]   (slug: letters, digits, - _ .)'); process.exit(2); }
const WS = process.cwd(), ENG = path.join(WS, 'engine'), EP = path.join(WS, 'episodes', slug);
if (!existsSync(path.join(ENG, 'main.js'))) { console.error('engine/ not found here: run from the workspace root after the engine install (org-setup).'); process.exit(1); }
const adding = !!opt.add;
if (adding && !existsSync(path.join(EP, 'main.js'))) { console.error(`episodes/${slug}/ does not exist yet; start it without --add first.`); process.exit(1); }
if (!adding && existsSync(path.join(EP, 'main.js'))) { console.error(`episodes/${slug}/ already has an engine copy; nothing copied (use --add to bring in more modules).`); process.exit(1); }
// 1.2: the folder org-story made (design.md, script.md, audio/, timeline.json) is fine: the engine goes in next to it and no file already there is overwritten (its timeline.json stays).

const copied = [];
// 1.2 --example <name>: the example's own files go in first (so the engine's example film.js and timeline.json never replace them), then its imports from engine/
const EXD = opt.example && opt.example !== true ? path.join(ENG, 'examples', String(opt.example)) : null;
if (opt.example && (!EXD || !existsSync(path.join(EXD, 'film.js')))) { console.error(`no example "${opt.example}" in engine/examples/ (node tools/new-episode.mjs --list-examples)`); process.exit(1); }
const exFiles = [];
if (EXD && !adding) { const walk = (d, r = '') => { for (const f of readdirSync(path.join(d, r))) { const rr = r ? `${r}/${f}` : f; if (statSync(path.join(d, rr)).isDirectory()) walk(d, rr); else if (f !== 'example.json' && f !== 'example.json.license.txt') exFiles.push(rr); } }; walk(EXD);
  for (const r of exFiles) { const dd = path.join(EP, r); if (existsSync(dd)) continue; mkdirSync(path.dirname(dd), { recursive: true }); cpSync(path.join(EXD, r), dd); copied.push(`${r} (example)`); } }
const SRC = rel => EXD && existsSync(path.join(EXD, rel)) ? path.join(EXD, rel) : path.join(ENG, rel);
const put = rel => { const s = path.join(ENG, rel), d = path.join(EP, rel); if (!existsSync(s)) return;
  if (statSync(s).isDirectory()) { const had = existsSync(d); cpSync(s, d, { recursive: true, force: false }); copied.push(rel + (had ? ' (merged)' : '')); return; }   // a folder the episode already has (an example's cast/) is merged, nothing overwritten
  if (existsSync(d)) return; mkdirSync(path.dirname(d), { recursive: true }); cpSync(s, d); copied.push(rel); };
if (opt.full) { cpSync(ENG, EP, { recursive: true, force: false }); console.log(`episodes/${slug}/: full engine copy`); }
else {
  if (!adding) { for (const f of readdirSync(ENG)) { const st = statSync(path.join(ENG, f)); if (st.isFile() || ['core', 'kit', 'cast', 'world'].includes(f)) put(f); } }
  // import graph: static imports and import('…') with a literal relative path, comments removed first
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const deps = rel => { const src = strip(readFileSync(SRC(rel), 'utf8')), out = new Set();
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"](\.{1,2}\/[^'"?]+?)(?:\?[^'"]*)?['"]/g)) out.add(path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])));
    for (const m of src.matchAll(/\boptional\(\s*['"]([^'"]+)['"]\s*\)/g)) out.add(m[1].endsWith('.js') ? m[1] : m[1] + '.js');
    return [...out].filter(p => !p.startsWith('..') && (existsSync(path.join(ENG, p)) || existsSync(SRC(p)))); };
  const want = String(opt.with || opt.add || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.endsWith('.js') ? s : s + '.js');
  for (const w of want) if (!existsSync(path.join(ENG, w))) { console.error(`not in engine/: ${w}`); process.exit(1); }
  const seen = new Set(), todo = [...(adding ? [] : ['film.js']), ...exFiles.filter(r => r.endsWith('.js') && r !== 'film.js'), ...want];
  while (todo.length) { const r = todo.pop(); if (seen.has(r)) continue; seen.add(r); if (r.includes('/')) put(r); for (const d of deps(r)) todo.push(d); }   // any reachable module file (sets/, props/, materials/, a kit or world file the episode lacks); never overwrites
  for (const d of ['sets', 'props']) mkdirSync(path.join(EP, d), { recursive: true });
  const left = ['sets', 'props'].flatMap(d => readdirSync(path.join(ENG, d)).map(f => `${d}/${f}`)).filter(r => !existsSync(path.join(EP, r)));
  console.log(`episodes/${slug}/: ${adding ? 'added' : 'copied'} ${copied.length ? copied.join(', ') : 'nothing new'}`);
  if (left.length) console.log(`left in engine/ (copy with --add when needed): ${left.join(', ')}`);
}
if (!adding) console.log(`next: node tools/render.mjs episodes/${slug}/index.html --q "s=1" --stills "0.5,2.5" --dir qc/${slug}/r0`);
