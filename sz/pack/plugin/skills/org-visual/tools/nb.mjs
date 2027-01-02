#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Route B of the look targets: one image through the Gemini API (Nano Banana) with the user's own key.
// The key is read from the environment variable GEMINI_API_KEY, which the USER sets in their own shell
// profile. This script never prints, logs or stores the key.
//
//   node tools/nb.mjs --estimate 6 [--size 2K] [--model gemini-nano-banana-2.1]
//   node tools/nb.mjs --prompt prompts/K01.txt --ref look_pack/film_02_train_sand.jpg --ref refs/K00.jpg \
//        --out episodes/<slug>/refs/K01_frame0.png [--size 2K] [--aspect 9:16]
//
// One call = one generation = one charge. On an error it stops; it never retries by itself.
// Prices (USD per image, Google's pricing page, checked 2026-11-29; re-check before quoting):
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const PRICES = {
  'gemini-nano-banana-2.1': { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 },
  'gemini-3.1-flash-image': { '1K': 0.067, '2K': 0.101, '4K': 0.151 },
  'gemini-3-pro-image': { '1K': 0.134, '2K': 0.134, '4K': 0.24 },
};
const argv = process.argv.slice(2), opt = { ref: [] };
for (let i = 0; i < argv.length; i++) {
  const k = argv[i].replace(/^--/, ''), v = argv[i + 1];
  if (k === 'ref') { opt.ref.push(v); i++; } else if (v && !v.startsWith('--')) { opt[k] = v; i++; } else opt[k] = true;
}
const model = opt.model || 'gemini-nano-banana-2.1', size = opt.size || '2K', aspect = opt.aspect || '9:16';
const price = (PRICES[model] || {})[size];

if (opt.estimate) {
  const n = +opt.estimate || 1;
  console.log(price ? `${n} image(s) × $${price} (${model}, ${size}) ≈ $${(n * price).toFixed(2)} (Gemini API, billing must be enabled; image output has no free tier)` : `no price on file for ${model} ${size}; check the Gemini API pricing page`);
  process.exit(0);
}
const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if (!key) { console.error('GEMINI_API_KEY is not set. Ask the user to add it to their shell profile themselves (see org-setup connectors) and open a new terminal. Never paste it into the chat.'); process.exit(1); }
if (!opt.prompt || !opt.out) { console.error('usage: nb.mjs --prompt <file|text> --out <file.png> [--ref img]… [--size 1K|2K|4K] [--aspect 9:16]'); process.exit(2); }
if (opt.ref.length > 14) { console.error('at most 14 reference images per request'); process.exit(2); }
const prompt = existsSync(opt.prompt) ? readFileSync(opt.prompt, 'utf8') : opt.prompt;
const mime = f => /\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg';
const parts = [{ text: prompt }, ...opt.ref.map(f => ({ inline_data: { mime_type: mime(f), data: readFileSync(f).toString('base64') } }))];
const body = { contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: aspect, imageSize: size } } };

const t0 = Date.now();
const res = await fetch(`https://generativelanguage.googleapis.com/v1/models/${model}:generateContent`, {
  method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const json = await res.json().catch(() => ({}));
if (!res.ok) { console.error(`API error ${res.status}: ${(json.error && json.error.message) || res.statusText}. Not retried (a retry is a new charge).`); process.exit(1); }
const out = [];
for (const p of (json.candidates?.[0]?.content?.parts || [])) {
  const d = p.inlineData || p.inline_data;
  if (d && d.data) out.push(d);
  else if (p.text) console.log('model note: ' + p.text.slice(0, 300));
}
if (!out.length) { console.error('no image in the response (blocked or text only). Change the prompt; do not just re-run.'); process.exit(1); }
mkdirSync(path.dirname(path.resolve(opt.out)), { recursive: true });
out.forEach((d, i) => {
  const ext = /jpeg/.test(d.mimeType || d.mime_type || '') ? '.jpg' : '.png';
  const f = i ? opt.out.replace(/(\.\w+)?$/, `_${i}${ext}`) : opt.out.replace(/(\.\w+)?$/, ext);
  writeFileSync(f, Buffer.from(d.data, 'base64'));
  console.log(`wrote ${f}`);
});
appendFileSync(path.join(path.dirname(path.resolve(opt.out)), 'nb_runs.jsonl'), JSON.stringify({ t: new Date().toISOString(), model, size, aspect, refs: opt.ref, out: opt.out, est_usd: price || null, seconds: Math.round((Date.now() - t0) / 1000) }) + '\n');
