// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_dress.js: dressing of the hump slopes and the meadow of the hill line (sets/hill_line.js), on the +Z side of every crest (where the camera stands):
// a white picket fence on the crest edge with a gate at the stairs, a stone wall with a coping at the foot, the station name laid in white stones on the slope,
// round bushes, lamp posts at the stairs; at crest 2 a gravel path from the kiosks over a plank crossing of the flat track to the stairs, and a signpost.
// Life: butterflies over the meadow under crest 2 and swallows over the slope (pure functions of time).
// Units: metres, Y up; the group sits in line.group (local track coordinates: track along +X at z = 0, the flat track at z = 34, stairs at crest x - 13.6).
// API: build(ctx, line, o) -> { group, update(t) }   o.name = 'HILLTOP' (stone letters, right of the stairs), o.num(i) = 'No. ' + (i + 1) (left of the stairs),
//   o.arrows = ['TO THE TRAINS', 'TOWN'] (signpost texts), o.life = true (butterflies and swallows; call update(t) every frame).
// Grass tufts and flowers: sets/hill_meadow.js. Light: the line's states ('hill' ...).
// Example: const D = await (await import('./hill_dress.js')).build(ctx, line); ... D.update(t);
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as YK from './depot_kit.js';
import { canvasTex } from '../core/util.js';
import * as SN from './hill_signs.js';
const { G } = M, PI = Math.PI;

export async function build(ctx, line, o = {}) {
  const g = new THREE.Group(); g.name = 'hill_dress'; line.group.add(g); const R = M.rng(909), gy = (x, z) => line.groundY(x, z), CRESTS = line.CRESTS;
  const NAME = o.name || 'HILLTOP', NUM = o.num || (i => 'No. ' + (i + 1)), ARROWS = o.arrows || ['TO THE TRAINS', 'TOWN'];
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const white = M.paint('#dedacd', { rough: .6, coat: .2 }), wood = M.timber('#8a6a44'), SX = -13.6;   // SX = axis of the stairs relative to the crest centre (sets/hill_station.js)
  // ── on every hump: fence on the edge, wall at the foot, name in white stones, bushes, lamps ──
  const stoneTex = canvasTex(512, 128, c => { const Q = M.rng(3); c.fillStyle = '#8f8676'; c.fillRect(0, 0, 512, 128); for (let row = 0; row < 4; row++) for (let x = (row % 2) * -30; x < 512;) { const w = 40 + Q() * 46, v = 150 + Q() * 60; c.fillStyle = `rgb(${v},${v * .96},${v * .88})`; c.beginPath(); c.roundRect(x + 2, row * 32 + 2, w - 4, 28, 7); c.fill(); x += w; } }, { repeat: true });
  stoneTex.repeat.set(1 / 3, 1); const wallM = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .92 }), copeM = new THREE.MeshStandardMaterial({ color: '#c9c2b2', roughness: .85 });
  const nameTex = text => canvasTex(1024, 256, c => { const Q = M.rng(text.length * 7 + 1); c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 210px Georgia, serif'; c.fillStyle = '#fff'; c.fillText(text, 512, 138, 990);
    c.globalCompositeOperation = 'destination-in'; const p = document.createElement('canvas'); p.width = 1024; p.height = 256; const q = p.getContext('2d'); for (let y = 6; y < 256; y += 15) for (let x = 6 + (y % 30 ? 7 : 0); x < 1024; x += 15) { q.fillStyle = '#fff'; q.beginPath(); q.ellipse(x + Q() * 3, y + Q() * 3, 6.6 + Q() * 1.6, 6 + Q() * 1.6, Q() * 3, 0, 7); q.fill(); } c.drawImage(p, 0, 0); c.globalCompositeOperation = 'source-over'; });
  const drape = (text, c, x0, x1, z0, z1) => { const nx = Math.round((x1 - x0) * 2), nz = 14, ge = new THREE.PlaneGeometry(1, 1, nx, nz), p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, x = c + x0 + u * (x1 - x0), z = z1 + v * (z0 - z1); p.setXYZ(i, x, gy(x, z) + .07, z); } ge.computeVertexNormals();
    const m = add(ge, new THREE.MeshStandardMaterial({ map: nameTex(text), alphaTest: .4, roughness: .7, color: '#e9e4d6', emissive: new THREE.Color('#fff'), emissiveIntensity: .04, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }), false); m.receiveShadow = true; };
  const bushG = (() => { const Q = M.rng(41), parts = []; for (let i = 0; i < 12; i++) { const a = Q() * 6.283, r = i ? .28 + Q() * .5 : 0, s = i ? .36 + Q() * .3 : .74, y = i ? -.2 + Q() * .6 : 0; parts.push(new THREE.SphereGeometry(s, 12, 9).translate(Math.cos(a) * r, y, Math.sin(a) * r * .8)); }
    const ge = G.merge(parts), p = ge.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const u = Math.min(1, Math.max(0, (p.getY(i) + .7) / 1.6)), k = .5 + .62 * u * u * (3 - 2 * u) + .14 * (Q() - .5); col.set([k * .92, k, k * .74], i * 3); } ge.setAttribute('color', new THREE.BufferAttribute(col, 3)); return ge; })();
  const bushM = [new THREE.MeshStandardMaterial({ color: '#2f6a26', roughness: .95, vertexColors: true }), new THREE.MeshStandardMaterial({ color: '#3d7a2a', roughness: .95, vertexColors: true })];
  CRESTS.forEach((c, i) => { const F = line.trackY(c) - .3, parts = [];
    // fence: posts every 2 m, two rails, pickets every 16 cm; a gate (gap) at the stairs
    for (const [a, b] of [[-17.6, SX - 1.05], [-9.3, 17.6]]) { for (let x = a; x <= b + .01; x += 2) parts.push(G.rbox(.11, 1.05, .11, .01).translate(c + x, F + .5, 9.25)); for (const y of [.32, .78]) parts.push(G.rbox(b - a, .06, .04, .01).translate(c + (a + b) / 2, F + y, 9.21)); for (let x = a + .1; x < b; x += .16) parts.push(new THREE.BoxGeometry(.075, .86, .02).translate(c + x, F + .5, 9.275)); }
    for (const x of [SX - 1.05, -9.3]) { parts.push(G.rbox(.16, 1.5, .16, .02).translate(c + x, F + .72, 9.25)); parts.push(new THREE.SphereGeometry(.11, 10, 8).translate(c + x, F + 1.52, 9.25)); }
    add(G.merge(parts), white);
    // wall at the foot (two pieces, a gap at the stairs) with a coping
    for (const [a, b] of [[-58, SX - 1.1], [SX + 1.1, 58]]) { const w = add(new THREE.BoxGeometry(b - a, .8, .42).translate(c + (a + b) / 2, .4, 30.9), wallM); w.geometry.attributes.uv.array.forEach((v, k, arr) => { if (k % 2 === 0) arr[k] = v * (b - a); }); add(new THREE.BoxGeometry(b - a + .1, .09, .54).translate(c + (a + b) / 2, .84, 30.9), copeM); }
    drape(NUM(i), c, -11.9, -7.3, 14.5, 19.2); drape(NAME, c, 8.7, 18.3, 14.6, 18.4);
    for (const [dx, z, s] of [[SX - 1.9, 31.9, .8], [SX + 1.9, 31.9, .75], [-20, 31.8, .6], [-26, 31.8, .7], [8, 31.8, .65], [14.5, 31.8, .75], [21, 31.8, .6], [SX - 2.2, 9.9, .55], [-8.6, 9.9, .55]]) { const b = add(bushG, bushM[(Math.round(dx) & 1)]); b.position.set(c + dx, gy(c + dx, z) + s * .78, z); b.scale.setScalar(s); }
    for (const z of [31.6, 10.4]) { const lp = YK.lampPost(ctx); lp.position.set(c + SX + 1.25, gy(c + SX + 1.25, z), z); lp.rotation.y = PI / 2; lp.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.add(lp); } });
  // ── gravel path: kiosks -> plank crossing over the flat track -> stairs (at crest 2) ──
  { const c = CRESTS[1], grav = canvasTex(256, 256, q => { const Q = M.rng(12); q.fillStyle = '#b9a886'; q.fillRect(0, 0, 256, 256); for (let k = 0; k < 1500; k++) { const v = 130 + Q() * 90; q.fillStyle = `rgb(${v},${v * .93},${v * .8})`; q.beginPath(); q.arc(Q() * 256, Q() * 256, 1 + Q() * 2.4, 0, 7); q.fill(); } }, { repeat: true });
    const pts = [[SX, 31.3], [SX, 38.2], [-11.4, 42.7], [-8.2, 43.5], [4.6, 43.5]], pos = [], uv = [], idx = [], W = .75; let len = 0;
    pts.forEach(([x, z], k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l; if (k) len += Math.hypot(x - pts[k - 1][0], z - pts[k - 1][1]);
      pos.push(c + x - nx * W, .03, z - nz * W, c + x + nx * W, .03, z + nz * W); uv.push(0, len / 1.5, 1, len / 1.5); if (k) { const q = (k - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } });
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals(); if (ge.attributes.normal.getY(0) < 0) { ge.setIndex(idx.reverse()); ge.computeVertexNormals(); }
    const pm = add(ge, new THREE.MeshStandardMaterial({ map: grav, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), false); pm.renderOrder = 1;
    for (let k = -3; k <= 3; k++) add(G.rbox(1.7, .06, .2, .01).translate(c + SX, .29, 34 + k * .24), wood, false);   // plank crossing between the rails
    // signpost with two painted arrows (sets/hill_signs.js)
    const sp = new THREE.Group(); sp.add(new THREE.Mesh(G.rbox(.1, 2.3, .1, .01).translate(0, 1.15, 0), wood)); for (const [txt, y, ry] of [[ARROWS[0], 2.05, 0], [ARROWS[1], 1.68, PI]]) { const b = SN.arrowSign(txt, !!ry); b.position.set(ry ? -.5 : .5, y, .07); sp.add(b); } sp.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); sp.position.set(c - 15.6, 0, 38.7); sp.rotation.y = .15; g.add(sp); }
  // ── life: butterflies over the meadow under crest 2 and swallows over the slope ──
  const wingT = canvasTex(64, 64, c => { c.clearRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(20, 22, 18, 14, -.4, 0, 7); c.ellipse(22, 44, 13, 11, .4, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.arc(14, 20, 5, 0, 7); c.fill(); });
  const C2 = CRESTS[1], bfs = Array.from({ length: o.life === false ? 0 : 16 }, (_, k) => { const col = ['#f6d23a', '#ffffff', '#f08a2e', '#8fb7ff'][k % 4], mat = new THREE.MeshBasicMaterial({ map: wingT, color: col, alphaTest: .5, side: THREE.DoubleSide, toneMapped: false }), b = new THREE.Group(), wl = new THREE.Mesh(new THREE.PlaneGeometry(.12, .12).translate(-.06, 0, 0), mat), wr = new THREE.Mesh(new THREE.PlaneGeometry(.12, .12).translate(-.06, 0, 0), mat); wr.scale.x = -1; b.add(wl, wr); g.add(b);
    return { b, wl, wr, x: C2 + (k < 9 ? -16 + R() * 12 : 6 + R() * 14), z: 37.5 + R() * 13, y: .5 + R() * 1.1, h: R() * 6.283, s: .7 + R() * .6 }; });
  const swG = new THREE.BufferGeometry(); swG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .12, -.42, 0, -.1, 0, 0, -.02, 0, 0, .12, 0, 0, -.02, .42, 0, -.1], 3)); swG.computeVertexNormals();
  const sws = Array.from({ length: o.life === false ? 0 : 7 }, (_, k) => { const m = new THREE.Mesh(swG, new THREE.MeshBasicMaterial({ color: '#1b2030', side: THREE.DoubleSide })); g.add(m); return { m, r: 12 + R() * 20, cx: C2 - 14 + R() * 30, cz: 4 + R() * 16, y: 26 + R() * 12, w: (.5 + R() * .5) * (k % 2 ? 1 : -1), h: R() * 6.283 }; });
  return { group: g, update(t) {
    for (const f of bfs) { const a = t * .9 * f.s + f.h, fl = Math.sin(t * 22 * f.s + f.h); f.b.position.set(f.x + Math.sin(a) * 1.3 + Math.sin(a * 2.3) * .5, f.y + Math.sin(a * 3.1) * .22 + .06 * fl, f.z + Math.cos(a * .8) * 1.1); f.b.rotation.set(0, a * 1.7, 0); f.wl.rotation.z = .9 * fl; f.wr.rotation.z = -.9 * fl; }
    for (const s of sws) { const a = t * s.w * .55 + s.h; s.m.position.set(s.cx + Math.cos(a) * s.r, s.y + Math.sin(a * 2.1) * 1.6, s.cz + Math.sin(a) * s.r * .55); s.m.rotation.set(Math.sin(a * 2.1) * .3, -a - (s.w > 0 ? 0 : PI), Math.sin(a * 3) * .5); s.m.scale.set(1, 1, 1 + .0 * a); } } };
}
