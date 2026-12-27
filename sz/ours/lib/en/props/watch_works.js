// props/watch_works.js: one set of works for our watches (watch_home, h4_watch_cushion): an eighteenth-century pair-cased verge watch, whole. The outer case is a hollow shell; the inner watch lifts out of it; its
// bezel and domed glass swing open; the movement with its dial swings out of the inner case on a hinge at twelve, showing the engraved back plate: balance, hairspring, pierced balance cock, and between the plates
// the barrel, the fusee with its chain and the train. The bow swivels on the pendant. Built in the face's own frame (the dial looks +Z, twelve is +Y); the model that uses it lays it down.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { own, painted, used, clamp } from './hand_kit.js';
import { slab, roll, ring, turned, smooth, creased, clockGlass, gear, spiral, hand } from './clock_works.js';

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
    ROMAN.forEach((s, i) => { c.save(); c.rotate(i * PI / 6); c.translate(0, -.682 * u); if (i > 3 && i < 9) c.rotate(PI); c.scale(.66, 1); c.font = `700 ${.190 * u}px Georgia, "Times New Roman", serif`; c.fillText(s, 0, 0); c.restore(); });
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

// engraved gilt brass: leaf scrolls cut for one half and mirrored onto the other, borders that follow the rim, hatched leaves. rim = true draws the border round a plate
export function engraving(seed, rim = true) {
  return painted(1024, 1024, (c, w, h, R) => {
    c.fillStyle = '#d6c28d'; c.fillRect(0, 0, w, h); used(c, w, h, R, { stains: 26, a: .10, scratches: 70 });
    c.translate(w / 2, h / 2); c.lineCap = c.lineJoin = 'round'; const u = w / 2, DARK = 'rgba(92,64,26,.85)', LIGHT = 'rgba(255,240,196,.75)';
    const cut = (path, width) => { c.strokeStyle = LIGHT; c.lineWidth = width; c.save(); c.translate(2, 2.5); c.beginPath(); path(); c.stroke(); c.restore(); c.strokeStyle = DARK; c.beginPath(); path(); c.stroke(); };
    const leaf = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); const body = () => { c.moveTo(0, 0); c.bezierCurveTo(l * .30, -l * .42, l * .75, -l * .34, l, -l * .02); c.bezierCurveTo(l * .70, l * .06, l * .35, l * .24, 0, 0); };
      c.fillStyle = 'rgba(122,88,38,.30)'; c.beginPath(); body(); c.fill(); cut(body, 4.5); cut(() => { c.moveTo(l * .06, -l * .02); c.quadraticCurveTo(l * .5, -l * .16, l * .86, -l * .06); }, 3);
      for (let i = 1; i < 6; i++) cut(() => { const q = l * (.12 + .13 * i); c.moveTo(q, -l * .11); c.lineTo(q + l * .10, -l * .27 + l * .02 * i); }, 2); c.restore(); };
    // a scroll: a stem that curls in on itself, thick where it starts, with leaves on its outer side
    const scroll = (x, y, r, a0, d, turns = 1.35) => { const at = t => { const a = a0 + d * t * turns * 2 * Math.PI, q = r * (1 - .80 * t); return [x + Math.cos(a) * q, y + Math.sin(a) * q, a]; };
      for (let i = 0; i < 40; i++) { const [p0, p1] = [at(i / 40), at((i + 1) / 40)]; cut(() => { c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); }, 13 * (1 - i / 40) + 3); }
      for (const [t, l] of [[.06, .62], [.19, .56], [.33, .48], [.50, .38]]) { const [px, py, a] = at(t); leaf(px, py, a + d * .75, r * l); }
      const e = at(1); c.fillStyle = DARK; c.beginPath(); c.arc(e[0], e[1], 7, 0, 2 * Math.PI); c.fill(); };
    for (const side of [1, -1]) { c.save(); c.scale(side, 1);
      for (const [x, y, r, a0, d] of [[.24, -.54, .23, 2.6, 1], [.55, -.30, .19, 3.6, -1], [.56, .16, .22, 4.4, 1], [.30, .50, .21, 5.2, -1], [.20, -.14, .15, 1.2, -1], [.20, .18, .14, 4.9, 1]]) scroll(x * u, y * u, r * u, a0, d);
      cut(() => { c.moveTo(0, -.70 * u); c.bezierCurveTo(.30 * u, -.66 * u, .26 * u, -.34 * u, .40 * u, -.24 * u); c.bezierCurveTo(.56 * u, -.10 * u, .34 * u, .04 * u, .40 * u, .22 * u); c.bezierCurveTo(.46 * u, .40 * u, .22 * u, .66 * u, 0, .70 * u); }, 6);
      for (const [x, y, a, l] of [[0, -.72, -.55, .17], [0, -.62, .35, .13], [0, .72, .55, .17], [0, .60, -.35, .13], [0, -.02, -.2, .15], [0, .06, .9, .11]]) leaf(x * u, y * u, a, l * u);
      c.restore(); }
    if (rim) { for (const [r, q] of [[.975, 7], [.915, 3], [.815, 3], [.775, 6]]) cut(() => c.arc(0, 0, r * u, 0, 2 * Math.PI), q);
      for (const side of [1, -1]) { c.save(); c.scale(side, 1); for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + (i + .5) * Math.PI / 18, x = Math.cos(a) * .865 * u, y = Math.sin(a) * .865 * u; leaf(x, y, a + Math.PI / 2 - .35, .085 * u); leaf(x, y, a + Math.PI / 2 + .45, .065 * u); } c.restore(); } }
  }, { seed });
}
// UVs from the outline itself, so that the picture lies once across the piece: (x, y) from (cx, cy), half width s
const lay = (g, cx, cy, s) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - cx) / (2 * s) + .5, (p.getY(i) - cy) / (2 * s) + .5); return g; };

// a cool little studio for the silver to mirror: under the shop's warm lamp and in the room's own reflection a neutral metal reads as brass
const coolRoom = ctx => M.memo('watch_cool_room', () => {
  const s = new THREE.Scene(); s.background = new THREE.Color(.20, .215, .24);
  const panel = (c, q, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(q), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel('#eef4ff', 2.0, 0, 4, 1, 5, 3); panel('#ffffff', 1.4, -4, 1, 2, 2, 3); panel('#dde7f8', 1.1, 4, 1.5, -2, 2.5, 2.4); panel('#e4e9f4', .8, 0, 1, 5, 4, 1.2); panel('#1c1d22', 1, 0, -4, 0, 9, 9);
  const p = new THREE.PMREMGenerator(ctx.renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
});

// o: { R: the outer case's radius, T: its thickness to the top of the glass, rd: the dial's radius, dial: 'enamel' | 'silver' | 'harrison', seconds: true = a centre seconds hand,
//      caseMat: a material for both cases }  → { watch (group, its back on z = 0), node, mats, pose(state), opens(toModel), parts }
export function watch(S, ctx, { R, T, rd, dial = 'enamel', seconds = false, caseMat = null } = {}) {
  const k = R / .025, plain = { normalMap: null, roughnessMap: null }, brass = own(S.brass, { ...plain, roughness: .42 }), gilt = own(S.brass, { ...plain, color: '#b9995c', roughness: .45 }), steel = own(S.steel, { ...plain, roughness: .38 }),
    blued = own(S.blued, { ...plain, color: '#1b2a4a', roughness: .3 }), metal = caseMat || new THREE.MeshPhysicalMaterial({ color: '#e8ecf2', metalness: 1, roughness: .34, envMap: coolRoom(ctx), envMapIntensity: 1 }), glass = clockGlass(ctx), slot = S.slot,
    ruby = new THREE.MeshPhysicalMaterial({ color: '#8e1230', roughness: .1, clearcoat: 1 }), stone = new THREE.MeshPhysicalMaterial({ color: '#eef4ff', roughness: .03, clearcoat: 1, envMapIntensity: 2 });
  const W = new THREE.Group(); W.name = 'watch';
  const gravure = (seed, rim) => { const t = engraving(seed, rim); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return own(S.brass, { ...plain, roughness: .46 }, t); }, engraved = gravure(23, true), onCock = gravure(31, false);
  const add = (n, mat, geos, par) => { const g = creased(G.merge(geos.map(smooth))); const m = new THREE.Mesh(g, mat); m.name = n; m.castShadow = mat !== glass; m.receiveShadow = true; if (mat === glass) m.renderOrder = 2; par.add(m); return m; };
  const node = {}, part = (n, x, y, z, par) => { const g = new THREE.Group(); g.name = n; g.position.set(x, y, z); par.add(g); node[n] = g; return g; };
  const ri = R - .0032 * k, rm = ri - .0020 * k, ZH = T * .66, ZP = T * .38, ZM = T * .38;   // the inner case's bore, the movement's radius, the face of the dial, the back plate, the pendant's height

  // the outer case: a hollow round bowl with a rolled rim and a notch for the pendant at twelve
  const gap = .19, SEG = 128, lathe = (prof, phi0 = 0, phi = PI * 2) => turned(prof, SEG, phi0, phi).rotateX(PI / 2);
  // a quarter of an ellipse from the axis side (r0, y0) up to the wall (r1, y1), part a0..a1 of the quarter turn
  const bowl = (r0, r1, y0, y1, a0 = 0, a1 = PI / 2, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r0 + (r1 - r0) * Math.sin(a), y1 - (y1 - y0) * Math.cos(a)]; });
  { const Ro = R - .0028 * k, cr = .0016 * k, cut = .75, outA = (a0, a1) => bowl(R * .5, R, 0, T * .34, a0, a1), inA = (a0, a1) => bowl(ri * .55, Ro, T * .10 - .0004 * k, T * .34, a0, a1);
    const meet = Math.asin(Math.min(1, (outA(0, cut).at(-1)[0] - ri * .55) / (Ro - ri * .55)));
    const floor = [[0, 0], ...outA(0, cut), ...inA(0, meet).reverse(), [0, T * .10 - .0004 * k]];
    const rim = Array.from({ length: 9 }, (_, i) => { const q = i / 8 * PI / 2; return [R - cr + cr * Math.cos(q), T * .66 - cr + cr * Math.sin(q)]; });
    const wall = [...outA(cut, PI / 2), ...rim, [R - .0023 * k, T * .66], [Ro, T * .652], ...inA(meet, PI / 2).reverse()];
    add('outer case', metal, [lathe(floor), lathe([...wall, wall[0]], PI + gap, 2 * PI - 2 * gap), ...[-1, 1].map(s => slab(wall, -.0002, .0002).rotateX(PI / 2).rotateZ(PI / 2 + s * gap))], W); }

  // the inner watch: its case, pendant and bow; in it the bezel with its glass and the movement with the dial
  const inner = part('inner watch', 0, 0, 0, W);
  { const out = bowl(ri * .55, ri, T * .10, T * .34), ins = bowl(ri * .55, ri - .0004 * k, T * .10 + .001 * k, T * .36).reverse();
    add('inner case', metal, [ring([[0, T * .10], ...out, [ri, ZH - .0006 * k], [ri - .0001 * k, ZH - .0001 * k], [ri - .0003 * k, ZH - .0001 * k], [ri - .0004 * k, ZH - .0006 * k], ...ins, [0, T * .10 + .001 * k]], SEG)], inner); }
  const yb = R + .0042 * k;
  add('pendant', metal, [new THREE.CylinderGeometry(.0018 * k, .0022 * k, yb - ri - .0004 * k, 48).translate(0, (yb + ri) / 2 - .0006 * k, ZM), new THREE.SphereGeometry(.0024 * k, 32, 18).scale(1, .7, .9).translate(0, R + .0013 * k, ZM), roll(.0009 * k, .0075 * k, 0, 0, 0, 32).rotateY(PI / 2).translate(0, yb, ZM)], inner);
  const bow = part('bow', 0, yb, ZM, inner);
  add('', metal, [new THREE.TorusGeometry(.0078 * k, .0013 * k, 18, 128).translate(0, .0088 * k, 0)], bow);

  // bezel and glass, hinged at nine
  const rb = ri + .0002 * k, hz = .00155 * k, bez = part('bezel', -rb, 0, ZH + hz, inner), zt = T - ZH;
  { const r0 = rd + .0002 * k, rc = (r0 + rb) / 2, wr = (rb - r0) / 2, hh = .00145 * k, q = v => Math.sign(v) * Math.abs(v) ** .75, sect = Array.from({ length: 29 }, (_, i) => { const t = i / 28 * 2 * PI; return [rc + wr * q(Math.cos(t)), hz + hh * q(Math.sin(t))]; });
    add('', metal, [ring(sect, SEG).translate(rb, 0, -hz), new THREE.CylinderGeometry(.0006 * k, .0006 * k, .007 * k, 24), new THREE.BoxGeometry(.0016 * k, .0030 * k, .0010 * k).translate(2 * rb + .0004 * k, 0, 0)], bez); }
  { const a = rd + .0004 * k, th = .0005 * k, z0 = .0026 * k, h = zt - z0 - .0001 * k, skin = (ra, za, hh) => Array.from({ length: 17 }, (_, i) => { const t = i / 16 * PI / 2; return [ra * Math.cos(t), za + hh * Math.sin(t)]; });
    const out = skin(a, z0, h), ins = skin(a - th, z0 - .0002 * k, h - th + .0002 * k).reverse(); add('', glass, [ring([...out, ...ins, out[0]], SEG).translate(rb, 0, -hz)], bez); }

  // the movement: dial plate, dial, hands, the two plates on their pillars, what is between them, the balance side
  // the movement hangs on a hinge at twelve: its pin lies between the dial plate and the case's rim, under the bezel; two knuckles with their lugs on the rim, one between them on the dial plate
  const yh = ri - .0011 * k, zh = ZH - .0009 * k, rk = .00065 * k, rp = .00026 * k;
  const knuckle = w => turned([[rp + .00004 * k, -w / 2], [rk, -w / 2], [rk, w / 2], [rp + .00004 * k, w / 2], [rp + .00004 * k, -w / 2]], 32).rotateZ(PI / 2);
  const hung = part('movement', 0, yh, zh, inner), mv = new THREE.Group(); mv.name = 'movement works'; mv.position.set(0, rm - yh, ZH - zh); hung.add(mv);
  const Z = z => z - ZH, at = (x, y, z) => [x, y - rm, Z(z)], sides = [-.0021 * k, .0021 * k];
  add('case hinge', metal, sides.flatMap(x => [knuckle(.0017 * k).translate(x, yh, zh), new THREE.BoxGeometry(.0017 * k, ri - .0002 * k - yh - .0003 * k, .0008 * k).translate(x, (yh + .0003 * k + ri - .0002 * k) / 2, zh - .0001 * k)]), inner);
  add('hinge pin', steel, [roll(rp, .0064 * k, 0, 0, 0, 16).rotateY(PI / 2).translate(0, yh, zh), ...[-1, 1].map(s => roll(.00045 * k, .0004 * k, 0, 0, 0, 16).rotateY(PI / 2).translate(s * .0032 * k, yh, zh))], inner);
  add('movement hinge', gilt, [knuckle(.0022 * k), new THREE.BoxGeometry(.0022 * k, .00115 * k, .0008 * k).translate(0, -.00092 * k, 0)], hung);
  add('dial edge', brass, [slab(rm, Z(ZH - .0022 * k), Z(ZH - .0008 * k), [.0016 * k], .00025 * k, 64).translate(0, -rm, 0)], mv);
  add('dial enamel', new THREE.MeshPhysicalMaterial({ color: dial === 'silver' ? '#b9b6ad' : '#efe8d4', roughness: .18, clearcoat: 1 }), [slab(rd, Z(ZH - .0008 * k), Z(ZH - .00012 * k), [.0012 * k], .00018 * k, 64).translate(0, -rm, 0)], mv);
  const face = style => { const t = dialPicture(style); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshPhysicalMaterial({ map: t, roughness: style === 'silver' ? .34 : .16, metalness: style === 'silver' ? .55 : 0, clearcoat: 1, clearcoatRoughness: .05 }); };
  const faces = { [dial]: face(dial) }; let disc;
  { const sh = new THREE.Shape().absarc(0, 0, rd - .0001 * k, 0, PI * 2, false); sh.holes.push(new THREE.Path().absarc(0, 0, .0012 * k, 0, PI * 2, true));
    const g = new THREE.ShapeGeometry(sh, 64), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * rd) + .5, p.getY(i) / (2 * rd) + .5);
    disc = new THREE.Mesh(g.translate(0, -rm, Z(ZH - .00008 * k)), faces[dial]); disc.name = 'dial'; disc.receiveShadow = true; mv.add(disc); }
  const hr = part('hour hand', ...at(0, 0, ZH + .0003 * k), mv), mn = part('minute hand', ...at(0, 0, ZH + .0009 * k), mv);
  add('', blued, [...hand('beetle', rd * .60, rd * .075, .00028 * k), roll(.0017 * k, .0004 * k, 0, 0, .0002 * k, 24)], hr);
  add('', blued, [...hand('poker', rd * .86, rd * .034, .00026 * k), roll(.00125 * k, .0004 * k, 0, 0, .0002 * k, 24)], mn);
  let sec = null;
  if (seconds) { sec = part('seconds hand', ...at(0, 0, ZH + .0015 * k), mv); add('', own(S.blued, { color: '#3a1618' }), [...hand('plain', rd * .92, rd * .012, .00018 * k), slab(rd * .045, 0, .00018 * k).translate(0, -rd * .24, 0), roll(.0009 * k, .0004 * k, 0, 0, .0002 * k, 20)], sec); }
  add('hand arbor', steel, [roll(.00055 * k, .0045 * k, 0, -rm, Z(ZH + .0001 * k), 12), new THREE.BoxGeometry(.0008 * k, .0008 * k, .0007 * k).translate(0, -rm, Z(ZH + (seconds ? .0022 : .0016) * k))], mv);

  // between the plates
  const plate = (r, z0, z1, holes) => slab(r, Z(z0), Z(z1), holes, .0002 * k, 64).translate(0, -rm, 0), hole = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, PI * 2, true);
  add('back plate', engraved, [lay(slab(rm * .955, Z(ZP), Z(ZP + .0011 * k), [hole(rm * .44, rm * .26, .0011 * k)], .0002 * k, 64), 0, 0, rm * .955).translate(0, -rm, 0)], mv);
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
  add('', gilt, [ring([[br - .0009 * k, -.00035 * k], [br, -.0002 * k], [br, .0002 * k], [br - .0009 * k, .00035 * k], [br - .0009 * k, -.00035 * k]], 96), ...[0, 1, 2].map(i => new THREE.BoxGeometry(.0008 * k, br, .0004 * k).translate(0, br / 2, 0).rotateZ(i * 2 * PI / 3))], bal);
  add('', steel, [roll(.0005 * k, .0028 * k, 0, 0, .0002 * k, 12)], bal);
  const spring = part('hairspring', ...at(0, by, ZP - .0005 * k), mv); add('', blued, [spiral(.0007 * k, br * .55, 5, .00011 * k)], spring);
  { // the pierced balance cock over the balance: a foot, an arm and a round table with scroll holes
    const r = br * .68, pts = []; for (let i = 0; i <= 48; i++) { const a = -PI / 2 - PI * .80 + PI * 1.60 * i / 48, q = r * (1 + .06 * Math.cos(i * PI / 4)); pts.push([q * Math.cos(a), q * Math.sin(a)]); }
    pts.push([br * .30, br * .62], [br * .62, br * 1.08], [br * .50, br * 1.34], [-br * .50, br * 1.34], [-br * .62, br * 1.08], [-br * .30, br * .62]);
    const holes = []; for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * .46; holes.push(new THREE.Path().absellipse(Math.cos(a) * r * .66, Math.sin(a) * r * .66, r * .12, r * .08, 0, PI * 2, true, a + 1.1)); }
    for (const [x, y] of [[-.15, .78], [.15, .78]]) holes.push(new THREE.Path().absarc(x * br, y * br, br * .08, 0, PI * 2, true));
    add('balance cock', onCock, [lay(slab(pts, -.00025 * k, .00025 * k, holes, .00012 * k), 0, br * .33, br * 1.05).translate(...at(0, by, ZP - .0029 * k))], mv);
    add('cock posts', gilt, [-.34, .34].map(x => roll(.0008 * k, .0027 * k, ...at(x * br, by + br * 1.20, ZP - .0014 * k), 20)), mv);
    add('endstone setting', steel, [roll(.0017 * k, .0005 * k, ...at(0, by, ZP - .0033 * k), 48), new THREE.TorusGeometry(.0016 * k, .00028 * k, 10, 48).translate(...at(0, by, ZP - .0036 * k))], mv);
    add('endstone', stone, [new THREE.SphereGeometry(.0009 * k, 16, 10).scale(1, 1, .6).translate(...at(0, by, ZP - .0036 * k))], mv); }
  // the regulator: a silver disc with its figures, turned by the square in its middle against a fixed pointer
  const reg = part('regulator', ...at(rm * .50, rm * .30, ZP - .0006 * k), mv), rr = rm * .22;
  add('', steel, [slab(rr, -.0002 * k, .0002 * k, [], .00008 * k, 64), new THREE.BoxGeometry(.0010 * k, .0010 * k, .0009 * k).translate(0, 0, -.0005 * k)], reg);
  { const t = painted(512, 512, (c, w, h, Rn) => { c.fillStyle = '#c9c7bd'; c.fillRect(0, 0, w, h); used(c, w, h, Rn, { stains: 10, a: .1, scratches: 30 }); c.translate(w / 2, h / 2); c.strokeStyle = c.fillStyle = INK; c.lineWidth = 5; for (const q of [.93, .50]) { c.beginPath(); c.arc(0, 0, q * w / 2, 0, 2 * PI); c.stroke(); } c.font = '700 74px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * PI / 3); c.fillText(String(i + 1), 0, -.715 * w / 2); c.rotate(PI / 6); c.fillRect(-3, -.93 * w / 2, 6, .12 * w / 2); c.restore(); } }, { seed: 41 });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const sh = new THREE.Shape().absarc(0, 0, rr * .97, 0, PI * 2, false); sh.holes.push(new THREE.Path().absarc(0, 0, rr * .24, 0, PI * 2, true));
    const g = lay(new THREE.ShapeGeometry(sh, 48), 0, 0, rr * .97).rotateY(PI).translate(0, 0, -.00024 * k), m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: t, roughness: .35, metalness: .5 })); m.name = 'regulator figures'; m.receiveShadow = true; reg.add(m); }
  add('regulator pointer', blued, [slab([[-.0004 * k, 0], [.0004 * k, 0], [0, .0022 * k]], -.0001 * k, .0001 * k).translate(...at(rm * .50, rm * .30 - rr - .0027 * k, ZP - .0005 * k))], mv);
  // every jewel in a setting, every screw with its slot
  { const jw = [[.44, .26], [-.30, .12], [.18, .66], [-.52, -.30]];
    add('plate jewels', ruby, jw.map(([x, y]) => new THREE.SphereGeometry(.0008 * k, 18, 10).scale(1, 1, .5).translate(...at(x * rm, y * rm, ZP - .0001 * k))), mv);
    add('jewel settings', brass, jw.map(([x, y]) => new THREE.TorusGeometry(.00105 * k, .0003 * k, 8, 28).translate(...at(x * rm, y * rm, ZP - .00005 * k))), mv);
    const sc = [...[-.34, .34].map(x => [x * br, by + br * 1.20, ZP - .0033 * k, .3]), [-rm * .74, rm * .30, ZP - .0002 * k, 1.1], [rm * .72, -rm * .42, ZP - .0002 * k, -.5], [-rm * .10, rm * .82, ZP - .0002 * k, 2.0]];
    add('screws', blued, sc.map(([x, y, z]) => roll(.0010 * k, .0007 * k, ...at(x, y, z), 32)), mv);
    add('screw slots', slot, sc.map(([x, y, z, a]) => new THREE.BoxGeometry(.0017 * k, .00028 * k, .00016 * k).rotateZ(a).translate(...at(x, y, z - .00038 * k))), mv); }

  // ── state: { time (hours), seconds (extra, 0..60), beat: -1..1 the balance, dial: style, open: { name: 0..1 } } ──
  const zi = 0;
  const pose = st => {
    const o = st.open, q = n => clamp(o[n] ?? 0), h = st.time + (o['minute hand'] || 0), mvk = q('movement');
    hr.rotation.z = -h * PI / 6; mn.rotation.z = -h * 2 * PI; if (sec) sec.rotation.z = -(st.seconds / 60 + q('seconds hand')) * 2 * PI;
    wheels[0].rotation.z = -h * PI / 6; wheels[1].rotation.z = -h * 2 * PI; wheels[2].rotation.z = h * 2 * PI * 8; wheels[3].rotation.z = -h * 2 * PI * 60;
    bal.rotation.z = st.beat * 220 * RAD + q('balance') * 270 * RAD; spring.rotation.z = bal.rotation.z * .12;
    inner.position.z = zi + T * q('inner watch');
    bez.rotation.y = -Math.max(q('bezel'), Math.min(1, mvk * 4)) * 105 * RAD; node.movement.rotation.x = -mvk * 80 * RAD;
    bow.rotation.x = q('bow') * 60 * RAD; wind.rotation.z = q('winding square') * 2 * PI; reg.rotation.z = -q('regulator') * 90 * RAD;
    if (st.dial && faces[st.dial]) disc.material = faces[st.dial];
  };
  const addDial = style => { faces[style] ||= face(style); };
  return { watch: W, node, pose, addDial, k, R, T, ri, rm, rd, rb, hz, ZH, ZM, yb,
    // the working parts, with their axes in the face's frame (the model that lays the watch down turns them into its own)
    works: [
      { name: 'inner watch', kind: 'push', motion: 'lifted out of the outer case', limits: { m: [0, T] }, axis: [0, 0, 1] },
      { name: 'movement', kind: 'turn', at: 'end', motion: 'swung out of the inner case on its hinge at twelve, after the bezel', limits: { deg: [0, 80] }, axis: [-1, 0, 0], linked: ['bezel'] },
      { name: 'bow', kind: 'turn', at: 'end', motion: 'swivels on the pendant', limits: { deg: [0, 60] }, axis: [1, 0, 0] },
      { name: 'minute hand', kind: 'turn', at: 'end', motion: 'set by a key on its square; the hour hand follows through the motion work', limits: { deg: [0, 360] }, axis: [0, 0, -1], linked: ['hour hand', 'great wheel', 'centre wheel', 'third wheel', 'contrate wheel'] },
      ...(sec ? [{ name: 'seconds hand', kind: 'turn', at: 'end', motion: 'sweeps once a minute', limits: { deg: [0, 360] }, axis: [0, 0, -1] }] : []),
      { name: 'balance', kind: 'turn', at: 'middle', motion: 'swings to and fro on its hairspring', limits: { deg: [0, 270] }, axis: [0, 0, 1], linked: ['hairspring'] },
      { name: 'winding square', kind: 'turn', at: 'middle', motion: 'wound with a key: the chain runs off the barrel onto the fusee', limits: { deg: [0, 360] }, axis: [0, 0, 1] },
      { name: 'regulator', kind: 'turn', at: 'middle', min: 30, motion: 'turned with a key to make the watch run faster or slower', limits: { deg: [0, 90] }, axis: [0, 0, -1] },
    ],
    fixed: { 'case hinge': 'soldered to the rim of the case', 'hinge pin': 'driven through the three knuckles', 'movement hinge': 'turns with the movement on the pin', 'dial edge': 'pinned to the top plate', 'fusee chain': 'hooked at both ends', 'regulator pointer': 'riveted to the plate' }, drawn: { dial: 'the painting on the enamel', 'regulator figures': 'figures cut and blacked on the disc' },
    // where a hand takes it: the bow's ring, from the side away from the lens (a knob: the fist stands behind it, so the watch is seen), the thumb piece of the bezel. The place is the palm's, over the
    // piece the fingers take, so that a grown hand stays clear of the table under it
    handles: (at) => [{ name: 'bow', part: 'bow', kind: 'knob', at: at(0, yb + .012 * k, ZM + .012) }, { name: 'bezel', part: 'bezel', kind: 'edge', at: at(rb + .004, 0, ZH + hz + .017) }] };
}
