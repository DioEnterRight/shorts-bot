// props/watch_works.js: one set of works for our watches (watch_home, h4_watch_cushion): an eighteenth-century pair-cased verge watch, whole. The outer case is a hollow shell; the inner watch lifts out of it; its
// bezel and domed glass swing open; the movement with its dial swings out of the inner case on a hinge at twelve, showing the engraved back plate: balance, hairspring, pierced balance cock, and between the plates
// the barrel, the fusee with its chain and the train. The bow swivels on the pendant. Built in the face's own frame (the dial looks +Z, twelve is +Y); the model that uses it lays it down.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { own, painted, used, clamp } from './hand_kit.js';
import { slab, roll, ring, turned, worn, gear, spiral, hand } from './clock_works.js';

const G = M.G, PI = Math.PI, RAD = PI / 180;
const INK = '#141318';
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// the dial's picture. style: 'enamel' (white enamel, Roman hours, Arabic minutes), 'silver' (matted silver with a raised chapter ring), 'harrison' (white enamel with black scroll work round the middle and a seconds ring)
export function dialPicture(style, seed = 3) {
  return painted(1024, 1024, (c, w, h, R) => {
    const u = w / 2, silver = style === 'silver';
    c.fillStyle = silver ? '#a9a69d' : '#ddd5be'; c.fillRect(0, 0, w, h);
    if (silver) for (let i = 0; i < 26000; i++) { const x = R() * w, y = R() * h; c.fillStyle = `rgba(${R() < .5 ? '255,255,250' : '70,66,58'},${.10 + R() * .14})`; c.fillRect(x, y, 2, 2); }
    used(c, w, h, R, { stains: 20, a: .09, scratches: 45 });
    c.translate(u, u); c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = c.fillStyle = INK;
    const circle = (r, lw) => { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, r * u, 0, 2 * PI); c.stroke(); };
    if (silver) { c.fillStyle = '#d9d5ca'; c.beginPath(); c.arc(0, 0, .80 * u, 0, 2 * PI); c.arc(0, 0, .56 * u, 0, 2 * PI, true); c.fill(); c.fillStyle = INK; }
    circle(.965, 4); circle(.875, 3); circle(.80, 4); circle(.56, 4);
    for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * PI / 30); c.fillRect(-(i % 5 ? 2 : 4), -.875 * u, i % 5 ? 4 : 8, .055 * u); c.restore(); }
    for (let i = 1; i <= 12; i++) { c.save(); c.rotate(i * PI / 6); c.translate(0, -.920 * u); c.font = `700 ${.062 * u}px Georgia, serif`; c.fillText(String(i * 5), 0, 0); c.restore(); }
    ROMAN.forEach((s, i) => { c.save(); c.rotate(i * PI / 6); c.translate(0, -.682 * u); c.scale(.66, 1); c.font = `700 ${.190 * u}px Georgia, "Times New Roman", serif`; c.fillText(s, 0, 0); c.restore(); });
    if (style === 'harrison') {   // black acanthus scrolls in the middle of the dial, mirrored in four
      c.lineCap = 'round';
      for (let q = 0; q < 4; q++) for (const f of [1, -1]) { c.save(); c.rotate(q * PI / 2); c.scale(f, 1);
        c.lineWidth = 7; c.beginPath(); c.moveTo(0, -.50 * u); c.bezierCurveTo(.10 * u, -.46 * u, .26 * u, -.46 * u, .28 * u, -.34 * u); c.bezierCurveTo(.29 * u, -.25 * u, .17 * u, -.23 * u, .16 * u, -.31 * u); c.stroke();
        c.lineWidth = 4; c.beginPath(); c.moveTo(.05 * u, -.20 * u); c.bezierCurveTo(.16 * u, -.34 * u, .34 * u, -.24 * u, .36 * u, -.36 * u); c.stroke();
        for (const [x, y, a, l] of [[.08, -.45, .9, .075], [.19, -.44, 1.6, .065], [.29, -.38, 2.3, .06], [.25, -.27, 3.4, .05], [.11, -.29, -.9, .06], [.36, -.36, .4, .055]]) { c.save(); c.translate(x * u, y * u); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * u * .5, -l * u * .55, 0, -l * u); c.quadraticCurveTo(-l * u * .18, -l * u * .45, 0, 0); c.fill(); c.restore(); }
        c.restore(); }
      circle(.505, 3); }
    else { if (silver) { c.fillStyle = '#8a6a22'; for (let i = 0; i < 24; i++) { c.save(); c.rotate(i * PI / 12); const l = i % 2 ? .30 : .40; c.beginPath(); c.moveTo(-.022 * u, -.13 * u); c.lineTo(0, -l * u); c.lineTo(.022 * u, -.13 * u); c.fill(); c.restore(); } c.beginPath(); c.arc(0, 0, .14 * u, 0, 2 * PI); c.fill(); circle(.14, 5); c.fillStyle = INK; } circle(.47, 2); for (let i = 0; i < 12; i++) { c.save(); c.rotate((i + .5) * PI / 6); c.beginPath(); c.arc(0, -.515 * u, .014 * u, 0, 2 * PI); c.fill(); c.restore(); } }
  }, { seed });
}

// o: { R: the outer case's radius, T: its thickness to the top of the glass, rd: the dial's radius, dial: 'enamel' | 'silver' | 'harrison', seconds: true = a centre seconds hand,
//      caseMat: a material for both cases }  → { watch (group, its back on z = 0), node, mats, pose(state), opens(toModel), parts }
export function watch(S, ctx, { R, T, rd, dial = 'enamel', seconds = false, caseMat = null } = {}) {
  const k = R / .025, brass = own(S.brass), gilt = own(S.brass, { color: '#b9995c', roughness: .7 }), steel = S.steel, blued = own(S.blued, { color: '#1b2a4a' }), metal = caseMat || own(S.nickel, { color: '#b9b5ab', roughness: .78, envMapIntensity: 1 }), glass = own(S.glass, { opacity: .025, envMapIntensity: .45 }),
    ruby = new THREE.MeshPhysicalMaterial({ color: '#8e1230', roughness: .1, clearcoat: 1 }), stone = new THREE.MeshPhysicalMaterial({ color: '#eef4ff', roughness: .03, clearcoat: 1, envMapIntensity: 2 });
  const W = new THREE.Group(); W.name = 'watch';
  // the engraving of the back plate: scrolls and leaves cut all over, filled with the dark of old oil
  const cut = painted(1024, 1024, (c, w, h, Rn) => { c.fillStyle = '#d9c796'; c.fillRect(0, 0, w, h); used(c, w, h, Rn, { stains: 30, a: .12, scratches: 90 }); c.lineCap = 'round';
    for (let i = 0; i < 1500; i++) { const x = Rn() * w, y = Rn() * h, r = 14 + Rn() * 34, a = Rn() * 6.3, d = Rn() < .5 ? 1 : -1; for (const [q, col] of [[2.6, 'rgba(110,84,40,.55)'], [1.1, 'rgba(255,238,190,.5)']]) { c.strokeStyle = col; c.lineWidth = q; c.beginPath(); for (let k = 0; k <= 20; k++) { const t = k / 20, ang = a + d * t * 5.2, rr = r * (1 - t * .7), px = x + Math.cos(ang) * rr + (q < 2 ? 1.5 : 0), py = y + Math.sin(ang) * rr; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); } } }, { seed: 23 });
  const engraved = own(S.brass, { color: '#ffffff', roughness: .66 }, cut); cut.repeat.set(1 / (.05 * k), 1 / (.05 * k));
  const add = (n, mat, geos, par) => { const g = G.merge(geos.map(x => { x = x.index ? x.toNonIndexed() : x; G.boxUV(x); return worn(x); })); const m = new THREE.Mesh(g, mat); m.name = n; m.castShadow = mat !== glass; m.receiveShadow = true; if (mat === glass) m.renderOrder = 2; par.add(m); return m; };
  const node = {}, part = (n, x, y, z, par) => { const g = new THREE.Group(); g.name = n; g.position.set(x, y, z); par.add(g); node[n] = g; return g; };
  const ri = R - .0032 * k, rm = ri - .0020 * k, ZH = T * .66, ZP = T * .38, ZM = T * .38;   // the inner case's bore, the movement's radius, the face of the dial, the back plate, the pendant's height

  // the outer case: a hollow bowl with a notch for the pendant at twelve
  const gap = .19, lathe = (prof, phi0 = 0, phi = PI * 2) => turned(prof, 120, phi0, phi).rotateX(PI / 2);
  add('outer case', metal, [lathe([[0, 0], [R * .62, 0], [R * .84, T * .045], [R * .84, T * .075], [0, T * .075]]),
    lathe([[R * .84, T * .045], [R * .95, T * .12], [R, T * .27], [R, T * .60], [R - .0007 * k, T * .655], [R - .0022 * k, T * .66], [R - .0028 * k, T * .62], [R - .0028 * k, T * .28], [R * .91 - .0020 * k, T * .13], [R * .84, T * .075], [R * .84, T * .045]], PI + gap, 2 * PI - 2 * gap),
    ...[-1, 1].map(s => slab([[R * .84, T * .045], [R * .95, T * .12], [R, T * .27], [R, T * .60], [R - .0022 * k, T * .66], [R - .0028 * k, T * .28], [R * .84, T * .075]], -.0002, .0002).rotateX(PI / 2).rotateZ(PI / 2 + s * gap))], W);

  // the inner watch: its case, pendant and bow; in it the bezel with its glass and the movement with the dial
  const inner = part('inner watch', 0, 0, 0, W);
  add('inner case', metal, [ring([[0, T * .08], [ri * .70, T * .082], [ri * .93, T * .14], [ri, T * .26], [ri, ZH - .0004 * k], [ri - .0002 * k, ZH], [ri - .0004 * k, ZH - .0006 * k], [ri - .0004 * k, T * .28], [ri * .90, T * .17], [ri * .68, T * .082 + .0012 * k], [0, T * .08 + .0012 * k]], 120)], inner);
  const yb = R + .0042 * k;
  add('pendant', metal, [new THREE.CylinderGeometry(.0018 * k, .0022 * k, yb - ri - .0004 * k, 20).translate(0, (yb + ri) / 2 - .0010 * k, ZM), new THREE.SphereGeometry(.0024 * k, 24, 14).scale(1, .7, .9).translate(0, R + .0016 * k, ZM), roll(.0009 * k, .0075 * k, 0, 0, 0, 10).rotateY(PI / 2).translate(0, yb, ZM)], inner);
  const bow = part('bow', 0, yb, ZM, inner);
  add('', metal, [new THREE.TorusGeometry(.0078 * k, .0013 * k, 12, 56, PI * 1.9).rotateZ(-PI / 2 + PI * .05).translate(0, .0088 * k, 0)], bow);

  // bezel and glass, hinged at nine
  const rb = ri + .0002 * k, hz = .0014 * k, bez = part('bezel', -rb, 0, ZH + hz, inner), zt = T - ZH;
  add('', metal, [ring([[rd + .0002 * k, .0016 * k], [rd + .0006 * k, .0009 * k], [ri - .0012 * k, .0001 * k], [ri - .0004 * k, .0002 * k], [rb, .0014 * k], [ri - .0010 * k, .0028 * k], [rd + .0006 * k, .0030 * k], [rd + .0002 * k, .0016 * k]], 120).translate(rb, 0, -hz),
    new THREE.CylinderGeometry(.0006 * k, .0006 * k, .007 * k, 14), new THREE.BoxGeometry(.0016 * k, .0030 * k, .0010 * k).translate(2 * rb + .0004 * k, 0, 0)], bez);
  { const a = rd + .0004 * k, h = zt - .0030 * k, prof = []; for (let i = 0; i <= 14; i++) { const q = i / 14; prof.push([a * Math.cos(q * PI / 2), .0026 * k + h * Math.sin(q * PI / 2) * (.75 + .25 * Math.sin(q * PI / 2))]); }
    const out = prof.map(([r, z]) => [r, z]), ins = prof.slice().reverse().map(([r, z]) => [Math.max(0, r - .0005 * k), z - .0006 * k]); add('', glass, [ring([...out, ...ins, out[0]], 120).translate(rb, 0, -hz)], bez); }

  // the movement: dial plate, dial, hands, the two plates on their pillars, what is between them, the balance side
  const mv = part('movement', 0, rm, ZH, inner), Z = z => z - ZH, at = (x, y, z) => [x, y - rm, Z(z)];
  add('dial edge', brass, [slab(rm, Z(ZH - .0022 * k), Z(ZH - .0008 * k), [.0016 * k], .00025 * k, 96).translate(0, -rm, 0), ...[-1, 1].map(s => roll(.0009 * k, .002 * k, s * .004 * k, 0, Z(ZH - .0016 * k), 12))], mv);
  add('dial enamel', new THREE.MeshPhysicalMaterial({ color: dial === 'silver' ? '#b9b6ad' : '#efe8d4', roughness: .18, clearcoat: 1 }), [slab(rd, Z(ZH - .0008 * k), Z(ZH - .00012 * k), [.0012 * k], .00018 * k, 96).translate(0, -rm, 0)], mv);
  const face = style => { const t = dialPicture(style); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshPhysicalMaterial({ map: t, roughness: style === 'silver' ? .34 : .16, metalness: style === 'silver' ? .55 : 0, clearcoat: 1, clearcoatRoughness: .05 }); };
  const faces = { [dial]: face(dial) }; let disc;
  { const sh = new THREE.Shape().absarc(0, 0, rd - .0001 * k, 0, PI * 2, false); sh.holes.push(new THREE.Path().absarc(0, 0, .0012 * k, 0, PI * 2, true));
    const g = new THREE.ShapeGeometry(sh, 96), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * rd) + .5, p.getY(i) / (2 * rd) + .5);
    disc = new THREE.Mesh(g.translate(0, -rm, Z(ZH - .00008 * k)), faces[dial]); disc.name = 'dial'; disc.receiveShadow = true; mv.add(disc); }
  const hr = part('hour hand', ...at(0, 0, ZH + .0003 * k), mv), mn = part('minute hand', ...at(0, 0, ZH + .0009 * k), mv);
  add('', blued, [...hand('beetle', rd * .60, rd * .075, .00028 * k), roll(.0017 * k, .0004 * k, 0, 0, .0002 * k, 24)], hr);
  add('', blued, [...hand('poker', rd * .86, rd * .034, .00026 * k), roll(.00125 * k, .0004 * k, 0, 0, .0002 * k, 24)], mn);
  let sec = null;
  if (seconds) { sec = part('seconds hand', ...at(0, 0, ZH + .0015 * k), mv); add('', own(S.blued, { color: '#3a1618' }), [...hand('plain', rd * .92, rd * .012, .00018 * k), slab(rd * .045, 0, .00018 * k).translate(0, -rd * .24, 0), roll(.0009 * k, .0004 * k, 0, 0, .0002 * k, 20)], sec); }
  add('hand arbor', steel, [roll(.00055 * k, .0045 * k, 0, -rm, Z(ZH + .0001 * k), 12), new THREE.BoxGeometry(.0008 * k, .0008 * k, .0007 * k).translate(0, -rm, Z(ZH + (seconds ? .0022 : .0016) * k))], mv);

  // between the plates
  const plate = (r, z0, z1, holes) => slab(r, Z(z0), Z(z1), holes, .0002 * k, 96).translate(0, -rm, 0), hole = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, PI * 2, true);
  add('back plate', engraved, [plate(rm * .955, ZP, ZP + .0011 * k, [hole(rm * .44, rm * .26, .0011 * k)])], mv);
  add('top plate', gilt, [plate(rm * .96, ZH - .0034 * k, ZH - .0022 * k, [hole(0, 0, .0009 * k)])], mv);
  add('pillars', gilt, [[-.66, .50], [.66, .50], [-.66, -.50], [.66, -.50]].flatMap(([x, y]) => { const za = ZP + .0011 * k, zb = ZH - .0034 * k, m = (za + zb) / 2; return [roll(.0011 * k, zb - za, x * rm, y * rm - rm, Z(m), 16), ...[za + .0003 * k, m, zb - .0003 * k].map(z => roll(.0016 * k, .0005 * k, x * rm, y * rm - rm, Z(z), 16))]; }), mv);
  const gz = (ZP + .0011 * k + ZH - .0034 * k) / 2, room = ZH - .0034 * k - ZP - .0011 * k;
  const wheel = (n, x, y, r, teeth, mat, dz = 0, extra = []) => { const g = part(n, ...at(x, y, gz + dz), mv); add('', mat, [gear(r, teeth, .00045 * k), ...extra], g); add('', steel, [roll(.00045 * k, room, 0, 0, -dz, 10), gear(r * .22, 8, .0012 * k, 0).translate(0, 0, .0004 * k)], g); return g; };
  const wheels = [wheel('great wheel', -rm * .52, rm * .06, rm * .34, 60, brass, -room * .22), wheel('centre wheel', 0, 0, rm * .30, 54, brass, room * .06), wheel('third wheel', rm * .36, -rm * .30, rm * .26, 48, brass, -room * .10), wheel('contrate wheel', rm * .36, rm * .28, rm * .22, 40, brass, room * .18)];
  // the barrel and the fusee with its chain
  add('spring barrel', brass, [roll(rm * .26, room * .80, -rm * .18, rm * .60 - rm, Z(gz), 40), roll(rm * .27, .0004 * k, -rm * .18, rm * .60 - rm, Z(gz + room * .30), 40)], mv);
  { const g = []; for (let i = 0; i < 7; i++) { const u = i / 6, r = rm * (.26 - .13 * u), z = gz - room * .36 + room * .72 * u; g.push(roll(r, room * .10, -rm * .52, rm * .06 - rm, Z(z), 36)); }
    add('fusee', brass, g, mv);
    const x0 = -rm * .18, y0 = rm * .60, x1 = -rm * .52, y1 = rm * .06, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, a = rm * .26, b = rm * .20, links = [];
    for (let i = 0; i <= 26; i++) { const u = i / 26; links.push(new THREE.TorusGeometry(.00042 * k, .00017 * k, 6, 10).rotateX(i % 2 ? PI / 2 : 0).translate(x0 + nx * a + (dx + nx * (b - a)) * u, y0 - rm + ny * a + (dy + ny * (b - a)) * u, Z(gz))); }
    add('fusee chain', steel, links, mv); }
  const wind = part('winding square', ...at(-rm * .52, rm * .06, ZP - .0006 * k), mv);
  add('', steel, [new THREE.BoxGeometry(.0017 * k, .0017 * k, .0014 * k), roll(.0007 * k, .002 * k, 0, 0, .0012 * k, 10)], wind);
  // the balance side: seen when the movement is swung out
  const by = -rm * .40, br = rm * .46;
  const bal = part('balance', ...at(0, by, ZP - .0014 * k), mv);
  add('', gilt, [ring([[br - .0009 * k, -.00035 * k], [br, -.0002 * k], [br, .0002 * k], [br - .0009 * k, .00035 * k], [br - .0009 * k, -.00035 * k]], 72), ...[0, 1, 2].map(i => new THREE.BoxGeometry(.0008 * k, br, .0004 * k).translate(0, br / 2, 0).rotateZ(i * 2 * PI / 3))], bal);
  add('', steel, [roll(.0005 * k, .0028 * k, 0, 0, .0002 * k, 12)], bal);
  const spring = part('hairspring', ...at(0, by, ZP - .0005 * k), mv); add('', blued, [spiral(.0007 * k, br * .55, 5, .00011 * k)], spring);
  { // the pierced balance cock over the balance: a foot, an arm and a round table with scroll holes
    const r = br * .68, pts = []; for (let i = 0; i <= 48; i++) { const a = -PI / 2 - PI * .80 + PI * 1.60 * i / 48, q = r * (1 + .06 * Math.cos(i * PI / 4)); pts.push([q * Math.cos(a), q * Math.sin(a)]); }
    pts.push([br * .30, br * .62], [br * .62, br * 1.08], [br * .50, br * 1.34], [-br * .50, br * 1.34], [-br * .62, br * 1.08], [-br * .30, br * .62]);
    const holes = []; for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * .46; holes.push(new THREE.Path().absellipse(Math.cos(a) * r * .66, Math.sin(a) * r * .66, r * .12, r * .08, 0, PI * 2, true, a + 1.1)); }
    for (const [x, y] of [[-.15, .78], [.15, .78]]) holes.push(new THREE.Path().absarc(x * br, y * br, br * .08, 0, PI * 2, true));
    add('balance cock', gilt, [slab(pts, -.00025 * k, .00025 * k, holes, .00012 * k).translate(...at(0, by, ZP - .0029 * k)), ...[-.34, .34].map(x => roll(.0008 * k, .0027 * k, ...at(x * br, by + br * 1.20, ZP - .0014 * k), 12))], mv);
    add('cock screws', blued, [-.34, .34].map(x => roll(.0010 * k, .0007 * k, ...at(x * br, by + br * 1.20, ZP - .0033 * k), 16)), mv);
    add('endstone setting', steel, [roll(.0017 * k, .0005 * k, ...at(0, by, ZP - .0033 * k), 24)], mv);
    add('endstone', stone, [new THREE.SphereGeometry(.0009 * k, 16, 10).scale(1, 1, .6).translate(...at(0, by, ZP - .0036 * k))], mv); }
  const reg = part('regulator', ...at(rm * .50, rm * .30, ZP - .0006 * k), mv);
  add('', steel, [slab(rm * .20, -.0002 * k, .0002 * k, [], .00008 * k), ...Array.from({ length: 12 }, (_, i) => roll(.00030 * k, .0002 * k, Math.cos(i * PI / 6) * rm * .16, Math.sin(i * PI / 6) * rm * .16, -.0003 * k, 8))], reg);
  add('', blued, [...hand('plain', rm * .17, rm * .022, .0002 * k, -.0006 * k), new THREE.BoxGeometry(.0009 * k, .0009 * k, .0008 * k).translate(0, 0, -.0007 * k)], reg);
  add('plate jewels', ruby, [[.44, .26], [-.30, .12], [.18, .62], [-.52, -.30]].map(([x, y]) => new THREE.SphereGeometry(.0008 * k, 14, 8).scale(1, 1, .5).translate(...at(x * rm, y * rm, ZP - .0001 * k))), mv);

  // ── state: { time (hours), seconds (extra, 0..60), beat: -1..1 the balance, dial: style, open: { name: 0..1 } } ──
  const zi = 0;
  const pose = st => {
    const o = st.open, q = n => clamp(o[n] ?? 0), h = st.time + (o['minute hand'] || 0), mvk = q('movement');
    hr.rotation.z = -h * PI / 6; mn.rotation.z = -h * 2 * PI; if (sec) sec.rotation.z = -(st.seconds / 60 + q('seconds hand')) * 2 * PI;
    wheels[0].rotation.z = -h * PI / 6; wheels[1].rotation.z = -h * 2 * PI; wheels[2].rotation.z = h * 2 * PI * 8; wheels[3].rotation.z = -h * 2 * PI * 60;
    bal.rotation.z = st.beat * 220 * RAD + q('balance') * 270 * RAD; spring.rotation.z = bal.rotation.z * .12;
    inner.position.z = zi + T * q('inner watch');
    bez.rotation.y = -Math.max(q('bezel'), Math.min(1, mvk * 4)) * 105 * RAD; mv.rotation.x = -mvk * 80 * RAD;
    bow.rotation.x = q('bow') * 70 * RAD; wind.rotation.z = q('winding square') * 2 * PI; reg.rotation.z = -q('regulator') * 90 * RAD;
    if (st.dial && faces[st.dial]) disc.material = faces[st.dial];
  };
  const addDial = style => { faces[style] ||= face(style); };
  return { watch: W, node, pose, addDial, k, R, T, ri, rm, rd, ZH, ZM, yb,
    // the working parts, with their axes in the face's frame (the model that lays the watch down turns them into its own)
    works: [
      { name: 'inner watch', kind: 'push', motion: 'lifted out of the outer case', limits: { m: [0, T] }, axis: [0, 0, 1] },
      { name: 'movement', kind: 'turn', at: 'end', motion: 'swung out of the inner case on its hinge at twelve, after the bezel', limits: { deg: [0, 80] }, axis: [-1, 0, 0], linked: ['bezel'] },
      { name: 'bow', kind: 'turn', at: 'end', motion: 'swivels on the pendant', limits: { deg: [0, 70] }, axis: [1, 0, 0] },
      { name: 'minute hand', kind: 'turn', at: 'end', motion: 'set by a key on its square; the hour hand follows through the motion work', limits: { deg: [0, 360] }, axis: [0, 0, -1], linked: ['hour hand', 'great wheel', 'centre wheel', 'third wheel', 'contrate wheel'] },
      ...(sec ? [{ name: 'seconds hand', kind: 'turn', at: 'end', motion: 'sweeps once a minute', limits: { deg: [0, 360] }, axis: [0, 0, -1] }] : []),
      { name: 'balance', kind: 'turn', at: 'middle', motion: 'swings to and fro on its hairspring', limits: { deg: [0, 270] }, axis: [0, 0, 1], linked: ['hairspring'] },
      { name: 'winding square', kind: 'turn', at: 'middle', motion: 'wound with a key: the chain runs off the barrel onto the fusee', limits: { deg: [0, 360] }, axis: [0, 0, 1] },
      { name: 'regulator', kind: 'turn', at: 'middle', min: 30, motion: 'turned with a key to make the watch run faster or slower', limits: { deg: [0, 90] }, axis: [0, 0, -1] },
    ],
    fixed: { 'dial edge': 'pinned to the top plate', 'fusee chain': 'hooked at both ends' }, drawn: { dial: 'the painting on the enamel' } };
}
