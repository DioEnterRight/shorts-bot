// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_town.js: the world beside the hill line (sets/hill_line.js): the rival's flat track at ground level (z = ZF) with a crimson halt opposite every hump,
// a brick town on the -Z side (terraced houses as high as the embankment, a white church with a spire, a factory chimney, a gas holder), a fairground with a
// wooden roller coaster (three humps, a turn, a low return run with brake boards, a station with a striped roof, three crimson cars: sets/hill_coaster.js),
// striped tents and a lit ROLLER COASTER board, and two Victorian ticket kiosks by the flat track at crest 2 (sets/hill_booth.js: a busy 'flat' and a deserted 'hill').
// Units: metres, Y up; the group sits in line.group (local track coordinates: hill track along +X at z = 0, flat track at z = ZF = 34, town x 150-740, z -44 ... -118,
//   fairground x 80-170, z -50 ... -90).
// API: build(ctx, line, o) -> { group, ZF, flatY (world y of the flat rail head), coaster: { cars, set(s) (s = metres along the circuit, front of the train; PARK = -1
//   = in the station), at(s) -> Vector3 world, frame(s), arcOf(x), LOOP, CL, ML, prof, h(s) }, houses, haze (= line.haze), cams }
//   o.booths = true (the two kiosks), o.halt = 'FLAT LINE' (halt board text), o.coasterSign = 'ROLLER COASTER'.
// cams (world): fair (the fairground and town from the flat track), cars (the coaster cars in their station), kiosks (the kiosks at crest 2), street (the town from the hump).
// Light: the line's states ('hill', 'hillgold' ...). Demo: ?m=sets/hill_town_demo.
// Example: const T = await (await import('./hill_town.js')).build(ctx, line); T.coaster.set(20);
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as YK from './depot_kit.js';
import * as L from '../core/layout.js';
import { canvasTex } from '../core/util.js';
import * as SN from './hill_signs.js';
import * as CB from './hill_coaster.js';
import * as BO from './hill_booth.js';

export const ZF = 34;
const C = h => new THREE.Color(h), rngOf = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const sh = o => { o.traverse(m => { if (m.isMesh || m.isInstancedMesh) m.castShadow = m.receiveShadow = true; }); return o; };

// brick wall with windows and a door (one canvas per house)
function wallTex(seed, brick, storeys = 2, door = true) {
  const R = rngOf(seed); return canvasTex(768, 640, c => { c.fillStyle = brick; c.fillRect(0, 0, 768, 640);
    for (let y = 0; y < 640; y += 16) for (let x = (y / 16 % 2) * 20 - 20; x < 768; x += 40) { const k = .82 + R() * .3; c.fillStyle = `rgba(${Math.round(60 * k)},${Math.round(24 * k)},${Math.round(18 * k)},${.16 + R() * .18})`; c.fillRect(x + 1, y + 1, 38, 14); }
    c.strokeStyle = 'rgba(232,222,206,.5)'; c.lineWidth = 1.4; for (let y = 0; y <= 640; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(768, y); c.stroke(); }
    const win = (x, y, w, h) => { c.fillStyle = '#efe9da'; c.fillRect(x - 8, y - 8, w + 16, h + 20); c.fillStyle = '#243247'; c.fillRect(x, y, w, h); const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(190,220,255,.55)'); g.addColorStop(.5, 'rgba(120,160,210,.1)'); g.addColorStop(1, 'rgba(20,30,50,.2)'); c.fillStyle = g; c.fillRect(x, y, w, h);
      c.strokeStyle = '#efe9da'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 8, y + h + 12, w + 16, 5); };
    for (let s = 0; s < storeys; s++) { const y = 70 + s * (500 / storeys); for (const x of [110, 330, 550]) if (!(door && s === storeys - 1 && x === 330)) win(x, y, 108, 500 / storeys - 110); }
    if (door) { c.fillStyle = '#efe9da'; c.fillRect(322, 392, 124, 248); c.fillStyle = ['#2f5a3b', '#7a1d2e', '#27304f', '#5a3b26'][Math.floor(R() * 4)]; c.fillRect(334, 404, 100, 236); c.fillStyle = '#e3ab45'; c.beginPath(); c.arc(420, 530, 6, 0, 7); c.fill(); }
  }, { aniso: 8 });
}
function house(seed, { w = 6.2, d = 8.5, h = 6.6, roofH = 3.6, brick = '#9a4a34' } = {}) {
  const g = new THREE.Group(), R = rngOf(seed + 9), wall = new THREE.MeshStandardMaterial({ map: wallTex(seed, brick), roughness: .86, envMapIntensity: .7 }), plain = new THREE.MeshStandardMaterial({ color: C(brick).multiplyScalar(.82), roughness: .9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [plain, plain, plain, plain, wall, wall]); body.position.y = h / 2; g.add(body);
  const rs = new THREE.Shape(); rs.moveTo(-d / 2 - .25, 0); rs.lineTo(0, roofH); rs.lineTo(d / 2 + .25, 0); rs.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: w + .1, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: C(['#4a5060', '#565a66', '#444a58'][Math.floor(R() * 3)]), roughness: .55, metalness: .1, envMapIntensity: 1 })); roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - .05, h, 0); g.add(roof);
  for (const x of [-w * .3, w * .28]) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.9, .7), plain); ch.position.set(x, h + roofH - .3, -d * .12); g.add(ch); const pot = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .4, 8), new THREE.MeshStandardMaterial({ color: '#b8623c', roughness: .7 })); pot.position.set(x, h + roofH + .85, -d * .12); g.add(pot); }
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, .22, .7), new THREE.MeshStandardMaterial({ color: '#cfc8ba', roughness: .8 })); step.position.set(.3, .11, d / 2 + .3); g.add(step);
  return g;
}

export async function build(ctx, line, o = {}) {
  const HM = line, g = new THREE.Group(); g.name = 'hill_town'; line.group.add(g); const { bm, tieM, rm, hm } = line.mats, RT = L.RAIL_TOP;
  // ── flat track: ballast bed, sleepers, two rails (the same materials as the hill track) ──
  { const X0 = -330, X1 = 1130, Ln = X1 - X0, bed = new THREE.BufferGeometry(), a = 1.85, b = 1.35, hb = .135, P = [], U = [], I = [];
    for (const [x] of [[X0], [X1]]) { P.push(x, 0, ZF - a, x, hb, ZF - b, x, hb, ZF + b, x, 0, ZF + a); U.push(x, -a, x, -b, x, b, x, a); }
    for (let k = 0; k < 3; k++) I.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); bed.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bed.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); bed.setIndex(I); bed.computeVertexNormals();
    const bedM = new THREE.Mesh(bed, bm); bedM.receiveShadow = true; g.add(bedM);
    const n = Math.floor(Ln / .6), ties = new THREE.InstancedMesh(new THREE.BoxGeometry(.22, .16, 2.5), tieM, n), m4 = new THREE.Matrix4(), R = rngOf(5);
    for (let i = 0; i < n; i++) { m4.makeRotationY((R() - .5) * .03); m4.setPosition(X0 + i * .6 + (R() - .5) * .03, hb + .07, ZF + (R() - .5) * .05); ties.setMatrixAt(i, m4); } ties.castShadow = ties.receiveShadow = true; ties.frustumCulled = false; g.add(ties);
    for (const s of [-1, 1]) { const z = ZF + s * (L.GAUGE / 2 + .036), body = new THREE.Mesh(new THREE.BoxGeometry(Ln, .13, .07), rm), head = new THREE.Mesh(new THREE.BoxGeometry(Ln, .014, .062), hm); body.position.set((X0 + X1) / 2, RT - .072, z); head.position.set((X0 + X1) / 2, RT - .004, z); body.castShadow = body.receiveShadow = true; g.add(body, head); } }
  // ── halts of the flat track opposite every hump ──
  const crimson = M.paint('#8a1f2c', { rough: .5, coat: .5 }), post = M.timber('#5a4634');
  HM.CRESTS.forEach((c, i) => { const s = new THREE.Group(); s.position.set(c, 0, ZF);
    const pf = YK.platform(ctx, { W: 14, D: 2.6, h: .6, sacks: 0, stair: false, seed: 40 + i }); pf.position.set(0, 0, 1.75 + 1.3); s.add(pf);
    for (const [x, y, z, w, hh, d] of [[2.5, 1.75, 3.95, 3.2, 2.3, .1], [.95, 1.75, 3.3, .1, 2.3, 1.3], [4.05, 1.75, 3.3, .1, 2.3, 1.3]]) { const b = new THREE.Mesh(M.G.rbox(w, hh, d, .02), crimson); b.position.set(x, y, z); s.add(b); }
    const rf = new THREE.Mesh(M.G.rbox(3.7, .1, 2.0, .02), crimson); rf.position.set(2.5, 2.98, 3.2); rf.rotation.x = -.14; s.add(rf); const bn = new THREE.Mesh(M.G.rbox(2.4, .08, .45, .02), post); bn.position.set(2.5, 1.05, 3.6); s.add(bn);
    const lp = YK.lampPost(ctx); lp.position.set(-3.5, .6, 3.9); lp.rotation.y = Math.PI; s.add(lp);
    // halt board (sets/hill_signs.js): crimson paint, cream shaded letters, number in a roundel; a copy on the back and one on posts behind, readable from the meadow
    const nb = SN.flatHalt(i, { text: o.halt });
    nb.position.set(-2.4, 2.35, 4.2); nb.rotation.y = Math.PI; s.add(nb); { const nb2 = nb.clone(); nb2.position.z = 4.28; nb2.rotation.y = 0; s.add(nb2); const nb3 = nb.clone(); nb3.position.set(-3.65, 3.9, -2.45); nb3.rotation.y = 0; s.add(nb3); for (const x of [-4.75, -2.55]) { const p3 = new THREE.Mesh(M.G.rbox(.1, 4.2, .1, .01), post); p3.position.set(x, 2.1, -2.5); s.add(p3); } } for (const x of [-3.5, -1.3]) { const p = new THREE.Mesh(M.G.rbox(.1, 2.2, .1, .01), post); p.position.set(x, 1.6, 4.24); s.add(p); }
    g.add(sh(s)); });
  // ── town on the -Z side: rows of houses, church, chimney, gas holder ──
  const houses = [], bricks = ['#9a4a34', '#a2543a', '#8c4030', '#a85c40', '#94482f'], R = rngOf(1907);
  const row = (x0, z, n, face) => { let x = x0; for (let i = 0; i < n; i++) { const w = 5.6 + R() * 1.4, h = house(Math.floor(R() * 1e6), { w, h: 6.2 + Math.floor(R() * 2) * .5, brick: bricks[Math.floor(R() * bricks.length)] }); h.position.set(x + w / 2, 0, z); h.rotation.y = face; g.add(sh(h)); houses.push(h); x += w; } return x; };
  let x = 150; for (let k = 0; k < 4; k++) x = row(x, -44, 5 + Math.floor(R() * 3), 0) + 9 + R() * 8;
  x = 170; for (let k = 0; k < 3; k++) x = row(x, -70, 6 + Math.floor(R() * 3), 0) + 12 + R() * 10;
  row(560, -52, 7, 0); row(640, -80, 9, 0);
  { const ch = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: .6 }), slate = new THREE.MeshStandardMaterial({ color: '#4a5060', roughness: .5 });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 16), white); nave.position.y = 3.5; ch.add(nave); const rs = new THREE.Shape(); rs.moveTo(-4.8, 0); rs.lineTo(0, 4.4); rs.lineTo(4.8, 0); rs.closePath(); const rf = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 16.4, bevelEnabled: false }), slate); rf.position.set(0, 7, -8.2); ch.add(rf);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(4, 14, 4), white); tw.position.set(0, 7, 8.5); ch.add(tw); const sp = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 4), slate); sp.rotation.y = Math.PI / 4; sp.position.set(0, 19.5, 8.5); ch.add(sp); ch.position.set(395, 0, -98); g.add(sh(ch)); }
  { const st = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 34, 14), new THREE.MeshStandardMaterial({ color: '#8c4030', roughness: .85 })); st.position.set(505, 17, -112); g.add(sh(st)); for (const y of [12, 22, 31]) { const bd = new THREE.Mesh(new THREE.CylinderGeometry(2.7 - y * .033, 2.7 - y * .033, .5, 14), new THREE.MeshStandardMaterial({ color: '#3a3238', roughness: .6 })); bd.position.set(505, y, -112); g.add(bd); }
    const fa = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 14), new THREE.MeshStandardMaterial({ color: '#8c4a38', roughness: .88 })); fa.position.set(520, 4.5, -106); g.add(sh(fa)); }
  { const gs = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: '#3b3d45', roughness: .45, metalness: .6 }); const tk = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 10, 28), iron); tk.position.y = 5; gs.add(tk); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, p = new THREE.Mesh(new THREE.BoxGeometry(.4, 15, .4), iron); p.position.set(Math.cos(a) * 9.6, 7.5, Math.sin(a) * 9.6); gs.add(p); } const rg = new THREE.Mesh(new THREE.TorusGeometry(9.6, .2, 6, 28), iron); rg.rotation.x = Math.PI / 2; rg.position.y = 14.8; gs.add(rg); gs.position.set(300, 0, -118); g.add(sh(gs)); }
  // ── fairground: wooden roller coaster (three humps), tents, flags ──
  const CX = 96, CZ = -72, CL = 62, prof = u => { const s = u * CL; return 1.2 + 13.5 * Math.exp(-(((s - 13) / 6.5) ** 2)) + 8.5 * Math.exp(-(((s - 31) / 5.5) ** 2)) + 5 * Math.exp(-(((s - 46) / 4.5) ** 2)); }, cat = u => new THREE.Vector3(CX + u * CL, prof(u), CZ);
  { const co = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#e2d6bf', roughness: .6 }), bents = [], box = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const beam = (a, b, t = .16) => { const d = b.clone().sub(a), l = d.length(); q.setFromUnitVectors(up, d.clone().normalize()); sc.set(t, l, t); m4.compose(a.clone().addScaledVector(d, .5), q, sc); bents.push(m4.clone()); };
    for (let s = 0; s <= CL; s += 2.4) { const y = prof(s / CL), xx = CX + s; for (const z of [-.9, .9]) beam(new THREE.Vector3(xx, 0, CZ + z), new THREE.Vector3(xx, y, CZ + z)); for (let h = 2.6; h < y; h += 2.6) beam(new THREE.Vector3(xx, h, CZ - .9), new THREE.Vector3(xx, h, CZ + .9), .12);
      if (s + 2.4 <= CL) { const y2 = prof((s + 2.4) / CL), ym = Math.min(y, y2); for (const z of [-.9, .9]) { for (let h = 0; h + 2.6 <= ym; h += 2.6) { beam(new THREE.Vector3(xx, h, CZ + z), new THREE.Vector3(xx + 2.4, h + 2.6, CZ + z), .1); beam(new THREE.Vector3(xx, h + 2.6, CZ + z), new THREE.Vector3(xx + 2.4, h + 2.6, CZ + z), .1); } } } }
    const im = new THREE.InstancedMesh(box, white, bents.length); bents.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; co.add(im);
    const pts = []; for (let i = 0; i <= 120; i++) pts.push(cat(i / 120)); const crv = new THREE.CatmullRomCurve3(pts); for (const z of [-.45, .45]) { const tb = new THREE.Mesh(new THREE.TubeGeometry(crv, 160, .06, 6), M.steel(.3)); tb.position.z = z; co.add(tb); } const deck = new THREE.Mesh(new THREE.TubeGeometry(crv, 160, .5, 4), new THREE.MeshStandardMaterial({ color: '#d9d2c2', roughness: .7 })); deck.scale.y = .12; deck.position.y = -.1; co.add(deck);
    const stripe = canvasTex(256, 64, cc => { for (let i = 0; i < 8; i++) { cc.fillStyle = i % 2 ? '#f4efe4' : '#c8323a'; cc.fillRect(i * 32, 0, 32, 64); } }, { repeat: true }); stripe.repeat.set(2, 1);
    for (const [tx, tz, r] of [[20, 14, 4.2], [33, 17, 3.6], [46, 13, 4.4], [12, 22, 3]]) { const tm = new THREE.MeshStandardMaterial({ map: stripe, roughness: .7 }), wl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.6, 18, 1, true), tm), cn = new THREE.Mesh(new THREE.ConeGeometry(r * 1.12, r * .95, 18), tm); wl.position.set(CX + tx, 1.3, CZ + tz); cn.position.set(CX + tx, 2.6 + r * .47, CZ + tz); co.add(wl, cn); const fl = new THREE.Mesh(new THREE.ConeGeometry(.25, .9, 4), new THREE.MeshStandardMaterial({ color: '#ffd24a' })); fl.rotation.z = -Math.PI / 2; fl.position.set(CX + tx + .5, 2.6 + r * 1.1, CZ + tz); co.add(fl); }
    // fairground board (sets/hill_signs.js): the bulbs around the edge glow through the emissiveMap
    const [scv, sev] = SN.coasterCanvases({ text: o.coasterSign }), sgm = new THREE.MeshStandardMaterial({ map: SN.texOf(scv), emissiveMap: SN.texOf(sev), emissive: new THREE.Color(1, .9, .7), emissiveIntensity: 1.2, roughness: .5 }), sgE = M.paint('#7a1d2e'), sgn = new THREE.Mesh(new THREE.BoxGeometry(11, 2.1, .2), [sgE, sgE, sgE, sgE, sgm, sgm]); sgn.position.set(CX - 2, 6.2, CZ + 11); co.add(sgn); for (const xx of [-5, 5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, 6, .3), white); p.position.set(CX - 2 + xx, 3, CZ + 11.1); co.add(p); }
    g.add(sh(co)); }
  // roller coaster (sets/hill_coaster.js): train of three cars, turn, return run, station
  const CB2 = CB.build(ctx, g, { CX, CZ, CL, prof, sh });
  const coaster = { cars: CB2.cars, car: CB2.cars[0], CL, ML: CB2.ML, LOOP: CB2.LOOP, prof, arcOf: CB2.arcOf, h: CB2.h, at: x => line.group.localToWorld(CB2.at(x)), frame: CB2.frame, set: CB2.set, PARK: -1 }; coaster.set(-1);
  // ── two ticket kiosks by the flat track at crest 2, turned .35 rad: the board faces the camera, the queue side (+X) turns slightly toward it ──
  const booths = []; if (o.booths !== false) { const C2 = line.CRESTS[1]; for (const [lv, x, z] of [['hill', -6.3, 41.4], ['flat', -3.6, 41.1]]) { const b = BO.build(ctx, { livery: lv }); b.group.position.set(C2 + x, 0, z); b.group.rotation.y = .35; g.add(b.group); booths.push(b); } }
  // named world cameras [x, y, z, tx, ty, tz, fov]
  const W = (x, y, z) => line.toWorld(x, y, z).toArray(), K = (a, b, f) => [...a, ...b, f], C2 = line.CRESTS[1];
  const cams = { fair: K(W(124, 3.4, -39), W(108, 7.5, -72), 54), cars: K(W(98.5, 3.9, -62.8), W(92, 2.3, -72), 40), kiosks: K(W(C2 + 3.5, 1.7, 50.5), W(C2 - 5.2, 1.7, 41), 44), street: K(W(240, 16, -20), W(300, 5, -62), 50) };
  return { group: g, ZF, flatY: line.toWorld(0, RT, ZF).y, coaster, houses, booths, haze: line.haze, cams };
}
