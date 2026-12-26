#!/usr/bin/env node
// tools/cast_lint.mjs (Cons & Coins): the machine rows of the channel's characters (sz/ours/lib/hi/cast/in_*.js, sz/ours/lib/en/cast/en_*.js) against the pack's own cast. Plain Node, no browser, no workspace:
//   node sz/ours/tools/cast_lint.mjs [id …] [--json file] [--table]      (--table prints the pack's range of every measure)
// Rules (sz/ours/CHARACTER_STANDARD.md): every proportion inside the pack's smallest-largest range; the rig's head, limb and outline widths untouched; dark limbs;
// a known skin tone the ink still reads on; drawn hands and shoes (a dot hand cannot grip); no lettering or pictures (so no brand); nothing random (pure function of time).
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OURS = path.join(HERE, '..'), PACK = path.join(OURS, '..', 'pack', 'plugin', 'skills', 'org-visual', 'engine', 'cast');
const argv = process.argv.slice(2), jf = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null, want = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--json');
// the rig's defaults and locked widths, read from the pack's figure.js itself (it imports three, so it is read as text)
const fig = readFileSync(path.join(PACK, 'figure.js'), 'utf8'), G0 = Function(`return (${fig.match(/export const G0 = (\{[\s\S]*?\});/)[1]})`)();
const tmp = mkdtempSync(path.join(os.tmpdir(), 'szcast-'));
writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['costumes.js', 'costumes_civil.js', 'costumes_military.js']) cpSync(path.join(PACK, f), path.join(tmp, f));
const ours = ['hi', 'en'].flatMap(l => readdirSync(path.join(OURS, 'lib', l, 'cast')).filter(f => f.endsWith('.js')).map(f => [f, path.join(OURS, 'lib', l, 'cast', f)])); for (const [f, p] of ours) cpSync(p, path.join(tmp, f));
const im = f => import(pathToFileURL(path.join(tmp, f)).href);
const pack = { ...(await im('costumes_military.js')).CAST_MILITARY, ...(await im('costumes_civil.js')).CAST_CIVIL, ...(await im('costumes.js')).CAST };
const { CAST_IN: ACCEPTED, CAST_OPEN } = await im('cast_in.js'), { CAST_EN, EN_OPEN } = await im('cast_en.js'), CAST_IN = { ...ACCEPTED, ...CAST_OPEN, ...CAST_EN, ...EN_OPEN }, TONE = { ...(await im('in_kit.js')).TONE, ...(await im('en_kit.js')).TONE_EN };   // in_* = the Indian cast, en_* = the people of the English films: one table of rules
rmSync(tmp, { recursive: true, force: true });

const measure = d => { const G = { ...G0, ...(d.G || {}) }, hip = ((G.th + G.sh) * .985 + G.ankle) * .972, neck = hip + G.TL, top = neck + G.R * (G.neck + 1), r = x => Math.round(x * 1000) / 1000;
  return { R: G.R, height: r(top), heads: r(top / (2 * G.R)), hem: r(hip - .13), torso: G.TL, thigh: G.th, shin: G.sh, arm: r(G.ua + G.fa), width: r(2 * G.BW * (d.bodyW || 1)), top: d.top ?? .78, flare: d.flare ?? 1, hand: G.handL }; };
const range = {}; for (const d of Object.values(pack)) for (const [k, v] of Object.entries(measure(d))) { const q = range[k] ||= [v, v]; q[0] = Math.min(q[0], v); q[1] = Math.max(q[1], v); }
const lin = h => { const n = parseInt(h.slice(1), 16), f = x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const INK = lin('#1d1722'), contrast = h => (lin(h) + .05) / (INK + .05);
const src = Object.fromEntries(ours.map(([f, p]) => [f, readFileSync(p, 'utf8').replace(/\/\/[^\n]*/g, '')]));
const fileOf = d => Object.keys(src).find(f => new RegExp(`name: '${d.name}'`).test(src[f]));
if (argv.includes('--table')) console.table(range);

const out = {}; let bad = 0;
for (const [id, d] of Object.entries(CAST_IN)) { if (want.length && !want.includes(id)) continue;
  const rows = [], kit = d => src[/^en_/.test(fileOf(d) || '') ? 'en_kit.js' : 'in_kit.js'], add = (rule, ok, detail) => rows.push({ rule, ok: !!ok, detail }), m = measure(d), f = fileOf(d), code = f ? src[f] : '';
  const off = Object.entries(m).filter(([k, v]) => v < range[k][0] - 1e-6 || v > range[k][1] + 1e-6).map(([k, v]) => `${k} ${v} (pack ${range[k].join('-')})`);
  add('proportions', !off.length, off.length ? off.join('; ') : `height ${m.height} m, ${m.heads} heads, hem ${m.hem} m: inside the pack's range`);
  const touched = ['wLimb', 'wOut', 'neck'].filter(k => d.G && k in d.G && d.G[k] !== G0[k]); add('rig widths', !touched.length, touched.length ? `changes ${touched}` : 'limb and outline widths are the rig\'s own');
  const tone = Object.entries(TONE).find(([, t]) => t.skin === d.skin), con = d.skin ? contrast(d.skin) : 0; add('skin', tone && con >= 3.5, `${tone ? tone[0] : 'unknown tone'} ${d.skin}, ink contrast ${con.toFixed(1)} : 1 (3.5 at least)`);
  const pale = ['legCol', 'armCol'].filter(k => d[k] && lin(d[k]) > .1); add('limbs', !pale.length, pale.length ? `${pale} too pale: a limb has no outline of its own` : `legs ${d.legCol || 'ink'}, arms ${d.armCol || 'ink'}`);
  add('hands', d.glove && d.glove.col === (tone && tone[1].hand), d.glove ? `bare five-finger hands ${d.glove.col}, sleeve ${d.glove.cuff}` : 'no drawn hand'); add('shoes', d.boot && d.boot.sole, d.boot ? `${d.boot.col} / ${d.boot.sole}` : 'no shoes');
  add('copied from', pack[d.from], `${d.from}`); add('file', f && /^(in|en)_/.test(f), `${f}`);
  add('no lettering', f && !/fillText|strokeText|drawImage/.test(code + kit(d)), 'no text and no pictures in the costume'); add('pure', f && !/Math\.random|Date\b|performance\./.test(code + kit(d)), 'nothing random, no clock');
  out[id] = { ok: rows.every(r => r.ok), file: f, from: d.from, casual: !!d.casual, measure: m, rows }; if (!out[id].ok) bad = 1;
  console.log(`${out[id].ok ? 'ok  ' : 'FAIL'} ${id}${out[id].ok ? `: ${rows.length} rows` : ': ' + rows.filter(r => !r.ok).map(r => `${r.rule}: ${r.detail}`).join(' | ')}`); }
if (jf) writeFileSync(jf, JSON.stringify({ range, cast: out }, null, 1) + '\n');
process.exit(bad);
