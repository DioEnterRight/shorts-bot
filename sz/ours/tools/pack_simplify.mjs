#!/usr/bin/env node
// tools/pack_simplify.mjs: takes the triangles out of a mesh pack (lib/meshpack.js) that nobody can see: cuts in flat faces and in even curves. A corner is only ever left out, never moved, and the shape stays within
// --mm of the first one; normals, the age numbers (grime, wear) and the texture's place count as shape. Shut parts stay shut: borders are kept.
//   node sz/ours/tools/pack_simplify.mjs <in_mesh.js> <out_mesh.js> --lib <folder with node_modules/meshoptimizer> [--mm 1] [--only <regex of "node|name|material">] [--dry]
// Needs meshoptimizer 1.x (npm, MIT); only the builder needs it, the finished pack does not.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [src, dst, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
if (!src || !dst || !opt.lib) { console.error('usage: pack_simplify.mjs <in> <out> --lib <folder> [--mm 1] [--only regex] [--dry]'); process.exit(2); }
const { MeshoptSimplifier: M } = await import(pathToFileURL(path.resolve(opt.lib, 'node_modules/meshoptimizer/index.js')).href); await M.ready;
const text = await readFile(src, 'utf8'), { HEAD, DATA } = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64')), buf = Buffer.from(DATA, 'base64'), only = new RegExp(opt.only || '.'), E = (+opt.mm || 1) / 1000, SIZE = 28, out = []; let at = 0, was = 0, now = 0;
for (const p of HEAD.parts) {
  const n = p.verts, V = buf.subarray(p.at, p.at + n * SIZE), end = p.at + n * SIZE, I = new Uint32Array(p.tris * 3), id = `${p.node}|${p.name || ''}|${p.mat}`; for (let i = 0; i < I.length; i++) I[i] = p.ix === 2 ? buf.readUInt16LE(end + i * 2) : buf.readUInt32LE(end + i * 4);
  let K = I;
  if (only.test(id)) { const P = new Float32Array(n * 3), A = new Float32Array(n * 7); for (let i = 0; i < n; i++) { const b = i * SIZE; for (let k = 0; k < 3; k++) { P[i * 3 + k] = V.readFloatLE(b + k * 4); A[i * 7 + k] = V.readInt8(b + 20 + k) / 127; } A[i * 7 + 3] = V[b + 24] / 255; A[i * 7 + 4] = V[b + 25] / 255; A[i * 7 + 5] = V.readFloatLE(b + 12); A[i * 7 + 6] = V.readFloatLE(b + 16); }
    const s = M.getScale(P, 3), w = [.006, .006, .006, .006, .006, .12, .12].map(q => q / s); [K] = M.simplifyWithAttributes(I, P, 3, A, 7, w, null, 0, E / s, []); }   // so much of a metre counts a normal, an age number or a metre of texture that is off by one
  const map = new Map(), keep = []; for (const i of K) if (!map.has(i)) { map.set(i, keep.length); keep.push(i); }
  const vb = Buffer.concat(keep.map(i => V.subarray(i * SIZE, (i + 1) * SIZE))), ix = keep.length < 65536 ? 2 : 4, ib = Buffer.alloc(Math.ceil(K.length * ix / 4) * 4); K.forEach((i, k) => ix === 2 ? ib.writeUInt16LE(map.get(i), k * 2) : ib.writeUInt32LE(map.get(i), k * 4));
  out.push({ q: { ...p, at, verts: keep.length, tris: K.length / 3, ix }, b: [vb, ib] }); at += vb.length + ib.length; was += p.tris; now += K.length / 3; if (p.tris > 600 || opt.dry) console.log(`${id}: ${p.tris} -> ${K.length / 3}`);
}
console.log(`${path.basename(src)}: ${was} -> ${now} triangles, ${(buf.length / 1e6).toFixed(2)} -> ${(at / 1e6).toFixed(2)} MB`);
if (!opt.dry) { const h = JSON.stringify({ ...HEAD, parts: out.map(o => o.q) }), d = Buffer.concat(out.flatMap(o => o.b)).toString('base64'); let t = text.split(DATA).join(d); const a = t.indexOf('HEAD'), i = t.indexOf('{', a); let depth = 0, j = i, str = false; for (; j < t.length; j++) { const c = t[j]; if (str) { if (c === '\\') j++; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) break; } await writeFile(dst, t.slice(0, i) + h + t.slice(j + 1)); }
