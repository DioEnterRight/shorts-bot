// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_meadow.js: meadow grass and wild flowers for the hill line (sets/hill_line.js): dense fans of thin curved blades (alpha cards), flowers on stems
// (poppy, cornflower, daisy, buttercup), cards with the normal up and toward the camera, wind in the vertex shader (lean grows with the square of the height,
// phase by position), and mip-map edge correction (transparent pixels get the average colour, else small tufts turn black).
// Where: the meadow under crest 2 on the camera side (dense, taller in clumps), short tufts on its slope, clumps of flowers on the slopes and meadows of every hump,
//   and the meadows where race cameras stand (start, the run to station 1, the slopes of humps 1, 4 and 5, around x 460-620).
// Keep-out: stairs, the flat track (z 34), the crest, and at crest 2 the kiosks with their queue and the gravel path (functions clear / path2).
// Units: metres, Y up; the group sits in line.group (local track coordinates).
// API: build(ctx, line) -> { group, stats: { tufts, flowers }, update(t) (wind; call every frame) }   ?nowind=1 switches the wind off.
// Light: the line's states ('hill' ...). Example: const MD = await (await import('./hill_meadow.js')).build(ctx, line); ... MD.update(t);
// Demo: ?m=sets/hill_meadow (the meadow under crest 2 with the stations and slope dressing, light 'hill').
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G, rng, fbm, sst } = M, PI = Math.PI, TAU = 2 * PI, lerp = (a, b, t) => a + (b - a) * t;

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; draw(g, w, h);
  // transparent pixels get the average colour of the drawing (else the mip-maps darken to black and small tufts turn black)
  const s = g.getImageData(0, 0, w, h).data, d = new Uint8ClampedArray(w * h * 4); let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < s.length; i += 4) if (s[i + 3] > 200) { r += s[i]; gg += s[i + 1]; b += s[i + 2]; n++; } r /= n || 1; gg /= n || 1; b /= n || 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = s[i + 3] / 255; d[o] = lerp(r, s[i], a); d[o + 1] = lerp(gg, s[i + 1], a); d[o + 2] = lerp(b, s[i + 2], a); d[o + 3] = s[i + 3]; }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
const shade = (g, w, h, y0, a) => { const gr = g.createLinearGradient(0, h * y0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; };
const grey = (k, r = 1, gg = 1, b = 1) => `rgb(${Math.round(255 * k * r)},${Math.round(255 * k * gg)},${Math.round(255 * k * b)})`;
const grassTex = () => M.memo('hmGrass', () => canvasTex(256, 256, (g, w, h) => { const R = rng(23);
  for (let i = 0; i < 46; i++) { const x0 = w * (.34 + .32 * R()), a = (R() - .5) * 1.75, len = h * (.5 + .48 * R()), x1 = x0 + Math.sin(a) * len * .8, y1 = h - Math.cos(a) * len, bw = 4 + 4.5 * R(), mx = x0 + Math.sin(a) * len * .12, my = h - len * .64;
    g.fillStyle = grey(.74 + .26 * R(), .96, 1, .9); g.beginPath(); g.moveTo(x0 - bw, h); g.quadraticCurveTo(mx - bw * .6, my, x1, y1); g.quadraticCurveTo(mx + bw * .6, my, x0 + bw, h); g.fill(); }
  shade(g, w, h, .3, .4); }));
const flowerTex = kind => M.memo('hmFl' + kind, () => canvasTex(64, 192, (g, w, h) => { const c = w / 2, r = w * .42;     // 0 poppy, 1 cornflower, 2 daisy, 3 buttercup
  g.strokeStyle = '#5a8a30'; g.lineWidth = 4; g.beginPath(); g.moveTo(c, h); g.quadraticCurveTo(c + 5, h * .6, c, r); g.stroke(); g.fillStyle = '#5f9230'; g.beginPath(); g.ellipse(c - 9, h * .62, 10, 4, -.7, 0, TAU); g.ellipse(c + 10, h * .78, 10, 4, .7, 0, TAU); g.fill();
  if (kind === 0) { g.fillStyle = '#e02c1e'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(c + Math.cos(i * PI / 2) * r * .42, r + Math.sin(i * PI / 2) * r * .42, r * .58, r * .58, 0, 0, TAU); g.fill(); } g.fillStyle = '#1c1414'; g.beginPath(); g.arc(c, r, r * .24, 0, TAU); g.fill(); }
  else if (kind === 3) { g.fillStyle = '#f7d21e'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(c + Math.cos(i * TAU / 5) * r * .4, r + Math.sin(i * TAU / 5) * r * .4, r * .46, r * .46, 0, 0, TAU); g.fill(); } g.fillStyle = '#e59a0c'; g.beginPath(); g.arc(c, r, r * .2, 0, TAU); g.fill(); }
  else { g.fillStyle = kind === 1 ? '#4a6ee0' : '#f8f6ec'; for (let i = 0; i < 11; i++) { g.save(); g.translate(c, r); g.rotate(i / 11 * TAU); g.beginPath(); g.ellipse(0, -r * .58, r * .17, r * .42, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = kind === 1 ? '#2a3a8c' : '#e8b820'; g.beginPath(); g.arc(c, r, r * .27, 0, TAU); g.fill(); } }));
// plant card: bottom at y = 0, width and height 1, normal up and toward the camera on +Z; n = 2 crossed, 3 a fan of three
function card(n = 1) { const one = a => { const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, .6, .8); return g.rotateY(a); }; return n === 1 ? one(0) : G.merge((n === 2 ? [.95, -.95] : [1.05, 0, -1.05]).map(one)); }

export async function build(ctx, line) {
  const HM = line, group = new THREE.Group(); group.name = 'hill_meadow'; line.group.add(group);
  const U = { uT: { value: 0 } }, R = rng(690), o3 = new THREE.Object3D(), c3 = new THREE.Color(), gy = (x, z) => HM.groundY(x, z), C2 = HM.CRESTS[1], SX = -13.6;
  const windy = (m, amp) => { m.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        { vec3 ip = instanceMatrix[3].xyz; float wv = sin(uT * 1.7 + ip.x * .33 + ip.z * .21) * .6 + sin(uT * 3.1 + ip.x * .9 + ip.z * .5) * .4; transformed.x += wv * ${amp.toFixed(3)} * position.y * position.y; }
      #endif`); }; m.customProgramCacheKey = () => 'hmWind' + amp; return m; };
  const cardMat = (tex, { amp = 0, test = .28, color = '#ffffff', emi = 0 } = {}) => { const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: test, side: THREE.DoubleSide, roughness: .9, metalness: 0, envMapIntensity: .5, color }); if (emi) { m.emissiveMap = tex; m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = emi; } return amp && !ctx.Q.has('nowind') ? windy(m, amp) : m; };
  // item = [x, y, z, ry, scale xz, scale y, r, g, b]
  const inst = (geo, mat, list, cast = false) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => { o3.position.set(q[0], q[1], q[2]); o3.rotation.set(0, q[3], 0); o3.scale.set(q[4], q[5], q[4]); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.setColorAt(i, c3.setRGB(q[6], q[7], q[8])); }); im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; group.add(im); return im; };
  // keep-out places relative to the crest centre: stairs, flat track, crest, the kiosks with the queue and the path to them (crest 2 only)
  const path2 = (dx, z) => Math.abs(dx - SX) < 1.0 && z > 31 && z < 38.6 || (z > 42.7 && z < 44.3 && dx > -12.6 && dx < 5) || (dx > -8.5 && dx < 3.6 && z > 38.3 && z < 43.6);
  const clear = (dx, z, c) => (Math.abs(dx - SX) < 1.3 && z < 31.6) || Math.abs(z - 34) < 3.3 || z < 10.1 || (z > 30.4 && z < 31.4) || (c === C2 && path2(dx, z));
  // ── grass tufts: the meadow under crest 2 (dense, taller in clumps) and short tufts on its slope ──
  const tall = [], low = [], gcol = () => { const k = .82 + .4 * R(), t = R(); return [k * (1 - .1 * t), k, k * (1 - .28 * t)]; }, tuft = (L, x, z, h, w) => L.push([x, gy(x, z) - .01, z, (R() - .5) * .9, h * w * (.95 + .5 * R()), h, ...gcol()]);
  for (let dx = -44; dx < 48; dx += .42) for (let z = 36.6; z < 68; z += .42) { const x = dx + R() * .42, zz = z + R() * .42; if (clear(x, zz, C2)) continue; const f = fbm(x * .16 + 3, zz * .2 + 9, 2), far = sst(52, 68, zz); if (R() < far * .7) continue; tuft(f > .55 ? tall : low, C2 + x, zz, f > .55 ? .26 + .3 * R() : .1 + .12 * R(), f > .55 ? 1.3 : 1.7); }
  for (let dx = -34; dx < 34; dx += .7) for (let z = 10.3; z < 30.4; z += .7) { const x = dx + R() * .7, zz = z + R() * .7; if (clear(x, zz, C2) || R() < .35) continue; tuft(low, C2 + x, zz, .05 + .06 * R(), 2.0); }
  // more meadows where cameras stand (else the bottom third of the frame is a bare green area): the start, the run to station 1, the slopes of humps 1, 4 and 5, around x 460-620
  const near = x => HM.CRESTS.reduce((a, c) => Math.abs(x - c) < Math.abs(x - a) ? c : a, HM.CRESTS[0]);
  const ok = (x, z) => { const c = near(x); return !clear(x - c, z, c) && !(x > -24 && x < 6 && z > 13.4 && z < 20.6) && Math.abs(z) > 4.2; };
  const zone = (x0, x1, z0, z1, st, kT) => { for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) { const xx = x + R() * st, zz = z + R() * st; if (!ok(xx, zz)) continue; const f = fbm(xx * .16 + 3, zz * .2 + 9, 2), sl = zz > 10 && zz < 30.4 && Math.abs(xx - near(xx)) < 62;
      if (sl) { if (R() < .3) continue; tuft(low, xx, zz, .05 + .06 * R(), 2.0); } else tuft(f > kT ? tall : low, xx, zz, f > kT ? .24 + .28 * R() : .09 + .12 * R(), f > kT ? 1.3 : 1.7); } };
  const [C1, , , C4, C5] = HM.CRESTS; zone(-48, 28, 10.2, 30.6, .5, .6); zone(-30, C1 + 44, 37.4, 60, .55, .56); zone(C1 - 42, C1 + 42, 10.3, 30.4, .7, 2); zone(C5 - 18, C5 + 32, 10.3, 30.4, .7, 2); zone(462, 604, 10.2, 30.6, .55, .6); zone(458, 624, 37.4, 52, .6, .56); zone(C4 - 74, C4 + 10, 10.3, 30.4, .8, 2);
  const gT = grassTex(); inst(card(3), cardMat(gT, { amp: .09, color: '#559a34' }), tall, true); inst(card(2), cardMat(gT, { amp: .06, color: '#4b8f30' }), low);
  // ── flowers in clumps on the slope and meadow of every hump (denser at crest 2) ──
  const fl = [[], [], [], []];
  for (const [c, half, N] of [...HM.CRESTS.map(c => [c, c === C2 ? 46 : 60, c === C2 ? 110 : 44]), [-12, 38, 40], [556, 60, 44]]) { for (let k = 0; k < N; k++) { const cx = (R() * 2 - 1) * half, cz = 10.5 + R() * 54, kind = Math.floor(R() * 4), n = 14 + Math.floor(R() * 34), rad = 1.0 + R() * 2.0;
      for (let i = 0; i < n; i++) { const a = R() * TAU, r = rad * Math.sqrt(R()), dx = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * .8; if (!ok(c + dx, z)) continue; const h = (z < 30 ? .2 : .34) + .24 * R(); fl[R() < .8 ? kind : Math.floor(R() * 4)].push([c + dx, gy(c + dx, z) - .01, z, (R() - .5) * .8, h * .36, h, 1, 1, 1]); } } }
  fl.forEach((ls, kind) => inst(card(2), cardMat(flowerTex(kind), { amp: .09, test: .35, emi: .1 }), ls));
  return { group, stats: { tufts: tall.length + low.length, flowers: fl.reduce((s, l) => s + l.length, 0) }, update(t) { U.uT.value = t; } };
}

// demo: the meadows of the hill line with the stations and slope dressing, light 'hill', sky hill_day. Views: 0 tufts and flowers under crest 2 close up,
//   1 low in the start meadow along the track up to station 1, 2 the meadow at the start of the line (x -20), 3 the hump from the meadow (line.cams.slope). ?view=<name> pins one.
export async function demo(ctx) {
  ctx.setRange(.2, 4000);
  const line = await (await import('./hill_line.js')).build(ctx, { state: 'hill' }); await (await import('./hill_station.js')).build(ctx, line);
  const D = await (await import('./hill_dress.js')).build(ctx, line), MD = await build(ctx, line); line.state('hill');
  const C2 = line.CRESTS[1], gy = (x, z) => line.groundY(x, z), P = (x, y, z) => line.toWorld(x, y, z).toArray();
  const cams = { close: [...P(C2 + 4, 1.15, 49), ...P(C2 - 6, .35, 39), 46], down: [...P(2, 1.1, 21), ...P(70, 5, 1), 50], start: [...P(-22, 1.7, 44), ...P(6, .8, 18), 48], slope: line.cams.slope };
  const names = Object.keys(cams), sh = { close: [C2, 30, 40], down: [40, 50, 10], start: [-10, 40, 30], slope: [C2, 50, 0] }, pin = ctx.Q.get('view'); let cur = '';
  return { dur: names.length, update(t) { const n = pin && cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = cams[n];
    if (n !== cur) { cur = n; line.shadowAt(sh[n][0], { half: sh[n][1], z: sh[n][2] }); } D.update(t); MD.update(t); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(30, { max: 0 }); } };
}
