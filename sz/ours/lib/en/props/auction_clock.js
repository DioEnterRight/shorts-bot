// props/auction_clock.js (Cons & Coins, on the Segment Zero engine): a Dutch AUCTION CLOCK of the flower and vegetable halls (from 1903): a big dial of a hundred cents whose one hand starts high and falls until a
// buyer presses the button, on an oak stand, whole: the glass front swings open, the hatch at the back shows the motor, the gears, the brake with its two magnets, the return spring and the wiring; the lot number drums turn.
// Facts and what is assumed: sz/ours/models/proof/auction_clock/rounds.md. Shared parts: props/clock_works.js. No maker's name is drawn.
// Units: metres, y = 0 the floor, +Z = the hall. 1.36 across the case, 2.53 to the top of the bell.
//   const K = await build(ctx, { parent, scale = 1, price = 100, lot = 147 }) → { group, set, opens, sections, dims, anchors, walk, grips, tick }
//   K.set({ price: 0..100, lot: 0..999, open: { '<opening>': 0..1 } })   K.tick(t, { from = 100, speed = 18 (cents a second), stop = null (the price a buyer presses at) })
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { kit, own, painted, used, clamp, measure } from './hand_kit.js';
import { slab, roll, ring, turned, worn, smooth, clockGlass, gear, spiral, rect } from './clock_works.js';

const G = M.G, PI = Math.PI, RAD = PI / 180;
export const DIM = { R: .68, DIAL: .60, D: .24, CY: 1.70 };
const { R, CY } = DIM, PX = .735, ZB = -.12, ZF = .12, ZD = .062;   // the back and front faces of the drum, the dial
const BOX = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), CYL = (r, h, x, y, z, s = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).translate(x, y, z);
const WIN = [-.085, 0, .085], WY = -.245, DR = .058;   // the three lot windows, their height under the hand's middle, the drums' radius
const INK = '#14120f', RED = '#8f1d14';

export async function build(ctx, { parent = null, scale = 1, price = 100, lot = 147 } = {}) {
  const S = await kit(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = 'auction clock'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const oak = own(S.oak_dark, { color: '#5c3f26' }), oakIn = own(S.oak, { color: '#7d6144' }), brass = own(S.brass, { roughness: .36, color: '#b39247', normalMap: null, roughnessMap: null, envMapIntensity: .8, age: { uAgK: [.4, .2, .3, 1], uAgT: [.04, .15, .15, .2] } }), steel = S.steel, iron = own(S.cast_iron), black = own(S.enamel_black), white = own(S.enamel_white, { color: '#d8d0ba' }),
    copper = S.copper, glass = clockGlass(ctx), rubber = S.rubber, bake = own(S.enamel_black, { color: '#1a100c', clearcoat: .7 }), tin = new THREE.MeshStandardMaterial({ color: '#8d8a83', metalness: 1, roughness: .38 }), /* plain brushed steel, no picture */ red = own(S.enamel_black, { color: RED }), felt = new THREE.MeshStandardMaterial({ color: '#6c2a20', roughness: .95 });
  const add = (n, mat, geos, par = inner) => { const g = G.merge(geos.map(x => { if (mat === brass || mat === glass || mat === white || mat === red || mat === bake) return smooth(x); x = x.index ? x.toNonIndexed() : x; G.boxUV(x); return worn(x); })); const m = new THREE.Mesh(g, mat); m.name = n; m.castShadow = mat !== glass; m.receiveShadow = true; if (mat === glass) m.renderOrder = 2; par.add(m); return m; };
  const part = (n, x, y, z, par = inner) => { const g = new THREE.Group(); g.name = n; g.position.set(x, y, z); par.add(g); return g; };
  const paint = (n, geo, map, par, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, roughness: .34, clearcoat: .5, clearcoatRoughness: .12, transparent: true, alphaTest: .4, ...o })); m.name = n; m.receiveShadow = true; par.add(m); return m; };

  // ── the stand: two oak posts on long feet, braced, two rails between them, felt under the feet ──
  { const g = [], legs = [], pads = [];
    for (const s of [-1, 1]) { const x = s * PX; g.push(BOX(.09, CY + .01, .08, x, (CY + .01) / 2 + .05, -.02)); legs.push(slab([[-.34, 0], [.34, 0], [.31, .05], [.08, .085], [-.08, .085], [-.31, .05]], -.052, .052, [], .008).rotateY(PI / 2).translate(x, .012, -.02));
      for (const z of [-.30, .26]) pads.push(BOX(.10, .012, .07, x, .006, z)); for (const e of [-1, 1]) legs.push(slab(rect(-.018, .018, 0, .36), -.022, .022, [], .004).rotateX(e * -36 * RAD).translate(x, .08, -.02 + e * .235)); }
    for (const y of [.34, .98]) g.push(BOX(2 * PX - .08, .07, .04, 0, y, -.02));
    add('stand posts', oak, [...g, ...legs]); add('felt pads', felt, pads);
    add('hanging bolts', iron, [-1, 1].flatMap(s => [[.022, .085, s * (PX - .045)], [.045, .014, s * (PX + .052)]].map(([r, l, x]) => new THREE.CylinderGeometry(r, r, l, 24).rotateZ(PI / 2).translate(x, CY, -.02)))); }

  // ── the drum: a turned oak wall of two skins, the back board with its square hatch hole, the front moulding ──
  const body = part('drum', 0, CY, 0);
  add('drum wall', oak, [ring([[R - .03, ZB], [R - .008, ZB], [R, ZB + .012], [R, -.04], [R + .008, -.03], [R + .008, -.01], [R, 0], [R, ZF - .03], [R - .006, ZF - .022], [R - .03, ZF - .022], [R - .03, ZB]], 180)], body);
  const HATCH = .36;
  add('back board', oakIn, [slab(R - .026, ZB, ZB + .022, [rect(-HATCH, HATCH, -HATCH, HATCH)], .002, 96)], body);
  add('dial seat', oakIn, [slab(R - .026, ZD - .030, ZD - .012, [.545], .002, 96)], body);

  // ── the dial: enamelled sheet with three real windows and the hand's hole; a hundred cents, the price falls against the clock's way ──
  const hole = (x, y, w, h) => new THREE.Path([new THREE.Vector2(x - w / 2, y - h / 2), new THREE.Vector2(x - w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y - h / 2)]);
  add('dial plate', white, [slab(DIM.DIAL + .012, ZD - .012, ZD - .002, [...WIN.map(x => hole(x, WY, .068, .088)), new THREE.Path().absarc(0, 0, .022, 0, PI * 2, true)], .001, 128)], body);
  const face = painted(2048, 2048, (c, w, h, Rn) => { const k = w / 2 / DIM.DIAL; c.fillStyle = '#d9d0b8'; c.fillRect(0, 0, w, h); used(c, w, h, Rn, { stains: 46, a: .12, scratches: 90 }); c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = INK;
    c.lineWidth = 5; for (const r of [.575, .525]) { c.beginPath(); c.arc(0, 0, r * k, 0, 2 * PI); c.stroke(); }
    for (let i = 0; i < 100; i++) { c.save(); c.rotate(i * PI / 50); const big = i % 5 === 0; c.fillStyle = INK; c.fillRect(big ? -6 : -2.5, -.575 * k, big ? 12 : 5, (big ? .075 : .050) * k); c.restore(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let v = 5; v <= 100; v += 5) { const a = v / 100 * 2 * PI, r = .455 * k; c.fillStyle = v % 25 ? INK : RED; c.font = `700 ${(v % 25 ? .062 : .080) * k}px Georgia, "Times New Roman", serif`; c.fillText(String(v), Math.sin(a) * r, -Math.cos(a) * r); }
    c.fillStyle = INK; c.font = `700 ${.070 * k}px Georgia, serif`; c.fillText('CENT', 0, -.21 * k); c.font = `700 ${.036 * k}px Georgia, serif`; c.fillText('PARTIJ  ·  LOT', 0, .165 * k);
    c.lineWidth = 7; for (const x of WIN) c.strokeRect((x - .037) * k, (-WY - .047) * k, .074 * k, .094 * k); });
  face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping;
  { const sh = new THREE.Shape().absarc(0, 0, DIM.DIAL, 0, PI * 2, false); sh.holes.push(...WIN.map(x => hole(x, WY, .068, .088)), new THREE.Path().absarc(0, 0, .022, 0, PI * 2, true));
    const g = new THREE.ShapeGeometry(sh, 160), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * DIM.DIAL) + .5, p.getY(i) / (2 * DIM.DIAL) + .5);
    paint('dial', g.translate(0, 0, ZD - .0014), face, body); }
  add('dial back', own(S.cast_iron, { color: '#55584f' }), [slab(DIM.DIAL + .004, ZD - .0135, ZD - .012, [...WIN.map(x => hole(x, WY, .068, .088)), new THREE.Path().absarc(0, 0, .022, 0, PI * 2, true)], 0, 128)], body);
  add('dial bezel ring', brass, [ring([[DIM.DIAL - .004, ZD - .002], [DIM.DIAL + .022, ZD - .002], [DIM.DIAL + .018, ZD + .006], [DIM.DIAL + .008, ZD + .008], [DIM.DIAL - .004, ZD + .002], [DIM.DIAL - .004, ZD - .002]], 200)], body);

  // ── the lot number drums behind their windows ──
  const digits = painted(1280, 128, (c, w, h, Rn) => { c.fillStyle = '#e9e1c9'; c.fillRect(0, 0, w, h); used(c, w, h, Rn, { stains: 20, a: .1, scratches: 30 }); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 92px Georgia, serif'; for (let k = 0; k < 10; k++) { c.save(); c.translate((k + .5) * 128, h / 2); c.rotate(PI / 2); c.scale(.55, 1); c.fillText(String(k), 0, 4); c.restore(); } });
  const drums = WIN.map((x, i) => { const g = part(`lot wheel ${i + 1}`, x, WY, ZD - .020 - DR, body); paint('', new THREE.CylinderGeometry(DR, DR, .072, 64, 1, true).rotateZ(PI / 2), digits, g, { side: THREE.DoubleSide });
    add('', brass, [-1, 1].flatMap(s => [new THREE.CylinderGeometry(DR + .003, DR + .003, .003, 48).rotateZ(PI / 2).translate(s * .0375, 0, 0)]), g); add('', steel, [new THREE.CylinderGeometry(.004, .004, .082, 10).rotateZ(PI / 2)], g); return g; });
  add('drum bracket', tin, [-1.5, -.5, .5, 1.5].map(i => BOX(.004, .03, .09, i * .085, WY, ZD - .020 - DR - .035)).concat(BOX(.28, .03, .004, 0, WY, ZD - .020 - DR - .080)), body);

  // ── the hand: black steel with a red point and a round counterweight, on its arbor in front of the dial ──
  const hand = part('hand', 0, 0, ZD + .014, body);
  add('', black, [slab([[-.016, -.10], [.016, -.10], [.006, .47], [-.006, .47]], 0, .005, [], .001), slab(.046, -.0005, .0055, [], .0015).translate(0, -.135, 0), slab(.034, 0, .009, [], .002)], hand);
  add('', red, [slab([[-.012, .455], [.012, .455], [0, .545]], .0004, .0052, [], .001)], hand);
  add('', brass, [roll(.016, .008, 0, 0, .012, 24, .010)], hand);
  add('', steel, [roll(.008, .12, 0, 0, -.05, 16)], hand);

  // ── the glass front in its brass ring, hinged on the right, with its catch ──
  const BX = R - .02, BZ = ZF, bez = part('front bezel', BX, 0, BZ, body);
  add('', brass, [ring([[DIM.DIAL + .024, -.012], [R - .012, -.012], [R - .006, .004], [R - .028, .022], [DIM.DIAL + .036, .014], [DIM.DIAL + .024, 0], [DIM.DIAL + .024, -.012]], 200).translate(-BX, 0, 0), ...[-1, 1].map(s => CYL(.009, .07, .004, s * .12, -.004, 14))], bez);
  add('', brass, [roll(.012, .03, -BX - R + .03, 0, .022, 16), roll(.020, .008, -BX - R + .03, 0, .040, 24)], bez);
  add('', glass, [roll(DIM.DIAL + .03, .003, -BX, 0, -.004, 96)], bez);

  // ── the hatch at the back and the works behind the dial ──
  const HZ0 = ZB - .020, hatch = part('rear hatch', -HATCH - .012, 0, HZ0, body);
  add('', oak, [slab(rect(.001, 2 * HATCH + .023, -HATCH - .012, HATCH + .012), 0, .018, [], .004)], hatch);
  add('', brass, [...[-.22, .22].map(y => CYL(.008, .09, -.004, y, -.004, 12)), roll(.012, .022, 2 * HATCH - .02, 0, -.009, 16), roll(.019, .008, 2 * HATCH - .02, 0, -.022, 24)], hatch);
  // the frame that carries the works, fixed to the dial seat
  add('works frame', iron, [...[-.2, .2].map(x => BOX(.022, .60, .008, x, 0, .002)), ...[-.24, .12, .24].map(y => BOX(.42, .022, .008, 0, y, .002)), ...[[-.2, .24], [.2, .24], [-.2, -.24], [.2, -.24]].map(([x, y]) => roll(.012, .05, x, y, .028, 12))], body);
  // the great wheel on the hand's arbor, its spring, the motor's pinion, the brake disc
  const great = part('great wheel', 0, 0, -.014, body); add('', brass, [gear(.110, 110, .007, 5), roll(.018, .016, 0, 0, .004, 20)], great);
  add('return spring', own(S.blued), [spiral(.022, .085, 7, .0016).translate(0, 0, .016), BOX(.02, .012, .01, .090, 0, .012)], body);
  const pinion = part('motor pinion', -.128, 0, -.014, body); add('', steel, [gear(.019, 18, .012, 0), roll(.006, .05, 0, 0, -.012, 12)], pinion); add('', brass, [gear(.042, 48, .004, 4).translate(0, 0, -.022)], pinion);
  { const x = -.128, y = -.0; add('motor', black, [roll(.072, .06, x, y, -.075, 48), roll(.078, .008, x, y, -.046, 48), roll(.078, .008, x, y, -.104, 48), BOX(.19, .02, .07, x, y - .078, -.075), BOX(.02, .16, .012, x, y - .10, -.004)], body);
    add('motor windings', copper, [new THREE.TorusGeometry(.060, .011, 12, 48).translate(x, y, -.106), ...Array.from({ length: 12 }, (_, i) => roll(.009, .018, x + Math.cos(i * PI / 6) * .048, y + Math.sin(i * PI / 6) * .048, -.108, 10))], body); }
  const disc = part('brake disc', .150, .075, -.014, body); add('', tin, [slab(.066, 0, .004, [.016, ...[0, 1, 2, 3].map(i => new THREE.Path().absarc(Math.cos(i * PI / 2) * .040, Math.sin(i * PI / 2) * .040, .012, 0, PI * 2, true))], .001)], disc); add('', tin, [gear(.022, 22, .009, 0).translate(0, 0, .002), roll(.005, .05, 0, 0, .014, 10)], disc);
  const brake = part('brake lever', .268, -.02, -.016, body); add('', tin, [slab([[-.012, -.012], [.012, -.012], [-.030, .105], [-.048, .098]], 0, .008, [], .001), slab([[-.010, .004], [.008, -.008], [-.012, -.052], [-.028, -.044]], 0, .008, [], .001), roll(.012, .02, 0, 0, .004, 16)], brake); add('', felt, [BOX(.013, .030, .008, -.038, .101, .004)], brake);
  add('magnets', copper, [-1, 1].map(s => CYL(.024, .058, .22 + s * .034, -.145, -.028, 24)), body);
  add('magnet yoke', iron, [BOX(.135, .016, .05, .22, -.183, -.028), ...[-1, 1].flatMap(s => [CYL(.027, .004, .22 + s * .034, -.114, -.028, 24), CYL(.027, .004, .22 + s * .034, -.175, -.028, 24), CYL(.009, .012, .22 + s * .034, -.108, -.028, 12)])], body);
  add('terminal strip', bake, [BOX(.30, .044, .022, 0, -.380, -.050), ...[-.12, -.06, .06, .12].map(x => BOX(.008, .05, .03, x, -.380, -.05))], body);
  add('terminal screws', brass, Array.from({ length: 8 }, (_, i) => roll(.007, .012, -.135 + i * .0385, -.380, -.064, 12)), body);
  { const wire = c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), run = (n, col, pts) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), 60, .004, 8), wire(col)); m.name = n; m.castShadow = true; body.add(m); };
    run('wire red', '#8e2a1f', [[-.135, -.38, -.072], [-.21, -.25, -.09], [-.19, -.08, -.085], [-.155, -.05, -.076]]); run('wire green', '#2d5c3c', [[-.058, -.38, -.072], [-.16, -.22, -.095], [-.11, -.09, -.09], [-.12, -.06, -.08]]);
    run('wire black', '#1a1715', [[.019, -.38, -.072], [.14, -.31, -.085], [.175, -.22, -.07], [.20, -.185, -.04]]); run('wire cream', '#c4b9a0', [[.096, -.38, -.072], [.29, -.30, -.085], [.30, -.20, -.06], [.262, -.18, -.035]]);
    run('button wire', '#2a2320', [[.135, -.38, -.070], [.26, -.42, -.085], [.38, -.42, -.07], [.45, -.385, -.09], [.46, -.38, -.13]]); }

  // ── the buyer's button: a bakelite pear on a cloth cord from a gland in the back, hung on a brass hook on the post ──
  const BP = [.825, 1.07, .0];
  add('button cord', rubber, [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.46, CY - .38, -.128], [.64, CY - .52, -.19], [.83, 1.06, -.14], [.865, .93, -.03], [.845, 1.00, 0], [BP[0], BP[1] - .055, 0]].map(p => new THREE.Vector3(...p)), false, 'centripetal'), 90, .0055, 8), roll(.016, .02, .46, CY - .38, -.126, 16)]);
  add('button body', bake, [new THREE.LatheGeometry(new THREE.SplineCurve([[.0006, -.062], [.010, -.060], [.013, -.045], [.028, -.022], [.032, .000], [.027, .020], [.017, .028], [.0006, .029]].map(p => new THREE.Vector2(...p))).getPoints(48), 56).translate(...BP)]);
  add('button hook', brass, [new THREE.TorusGeometry(.0165, .0035, 8, 28, PI * 1.6).rotateX(PI / 2).rotateY(PI * .8).translate(BP[0], BP[1] - .049, 0), BOX(.032, .007, .012, .795, BP[1] - .049, 0), BOX(.006, .05, .03, .783, BP[1] - .049, 0)]);
  const button = part('buyer button', BP[0], BP[1] + .029, BP[2]); add('', red, [CYL(.011, .018, 0, .008, 0, 24), new THREE.SphereGeometry(.011, 24, 8, 0, PI * 2, 0, PI / 2).scale(1, .45, 1).translate(0, .017, 0)], button); add('button collar', brass, [CYL(.0155, .006, BP[0], BP[1] + .031, BP[2], 28)]);

  // ── the bell on top, struck when the hand is stopped ──
  add('bell post', iron, [CYL(.012, .07, 0, CY + R + .035, -.02, 14), CYL(.03, .012, 0, CY + R + .006, -.02, 20)]);
  const curve = (pts, n) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [Math.max(0, p.x), p.y]);   // the bell's two skins on true curves, the lip between them sharp
  add('bell', brass, [turned([...curve([[0, .072], [.030, .068], [.058, .050], [.072, .022], [.080, 0], [.084, -.006]], 30), ...curve([[.076, -.004], [.068, .020], [.054, .045], [.028, .060], [0, .064]], 24)], 128).translate(0, CY + R + .065, -.02), CYL(.011, .016, 0, CY + R + .143, -.02, 14)]);
  const ham = part('bell hammer', .150, CY + R + .022, -.02); add('', steel, [slab([[-.006, 0], [.006, 0], [-.034, .072], [-.044, .066]], -.004, .004, [], .001), roll(.008, .016, 0, 0, 0, 14)], ham); add('', brass, [new THREE.SphereGeometry(.014, 20, 14).translate(-.040, .074, 0)], ham);
  add('hammer seat', iron, [BOX(.018, .05, .012, .150, CY + R - .002, -.038), BOX(.04, .012, .03, .150, CY + R - .022, -.036), roll(.004, .026, .150, CY + R + .022, -.026, 10)]);

  // ── what moves ──
  const st = { price, lot, open: {} }, opens = [];
  const k = n => clamp(st.open[n] ?? 0);
  const pose = () => {
    const p = ((st.price - 100 * k('hand')) % 100 + 100) % 100, a = -p / 100 * 2 * PI;
    hand.rotation.z = great.rotation.z = a; pinion.rotation.z = -a * 110 / 18; disc.rotation.z = -a * 110 / 22;
    const n = String(Math.max(0, Math.min(999, Math.round(st.lot)))).padStart(3, '0');
    drums.forEach((g, i) => { g.rotation.x = (Number(n[i]) + .5) / 10 * 2 * PI + k(`lot wheel ${i + 1}`) * 2 * PI; });
    bez.rotation.y = k('front bezel') * 100 * RAD; hatch.rotation.y = k('rear hatch') * 110 * RAD;
    const press = k('buyer button'); button.position.y = BP[1] + .029 - .006 * press;
    brake.rotation.z = Math.max(k('brake lever'), press) * 4 * RAD; ham.rotation.z = Math.max(k('bell hammer'), press) * 17 * RAD;
  };
  const set = (p = {}) => { if (p.price != null) st.price = p.price; if (p.lot != null) st.lot = p.lot; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale), Sp = p => p.map(x => x * scale), open = o => opens.push({ part: o.name, source: 'A', set: q => set({ open: { [o.name]: q } }), ...o });
  open({ name: 'front bezel', kind: 'turn', at: 'end', motion: 'the glass in its ring swings open on its hinge', limits: { deg: [0, 100] }, axis: [0, 1, 0] });
  { const w = HATCH - .03, z = ZB - .01; open({ name: 'rear hatch', kind: 'hinge', motion: 'swings open on its hinge', limits: { deg: [0, 110] }, axis: [0, 1, 0], outline: [[w, CY - w, z], [-w, CY - w, z], [-w, CY + w, z], [w, CY + w, z]].map(Sp), eye: Sp([.25, CY + .1, -1.1]), inside: ['works frame', 'motor', 'great wheel', 'magnets', 'terminal strip', 'return spring', 'brake disc', 'dial back', 'dial seat'] }); }
  open({ name: 'hand', kind: 'turn', at: 'end', motion: 'falls from a hundred against the clock until a buyer stops it', source: 'nl.wikipedia.org/wiki/Veilingklok', limits: { deg: [0, 360] }, axis: [0, 0, 1], linked: ['great wheel', 'motor pinion', 'brake disc'] });
  open({ name: 'buyer button', kind: 'push', motion: 'pressed by a buyer to stop the hand', source: 'nl.wikipedia.org/wiki/Veilingklok', limits: { m: [0, .006 * scale] }, axis: [0, -1, 0], linked: ['brake lever', 'bell hammer'] });
  open({ name: 'brake lever', kind: 'turn', at: 'end', motion: 'the magnets draw it onto the disc', min: 3, limits: { deg: [0, 4] }, axis: [0, 0, 1] });
  open({ name: 'bell hammer', kind: 'turn', at: 'end', motion: 'strikes the bell', min: 10, limits: { deg: [0, 17] }, axis: [0, 0, 1] });
  for (const n of [1, 2, 3]) open({ name: `lot wheel ${n}`, kind: 'turn', at: 'middle', motion: 'turned to the next lot number', limits: { deg: [0, 360] }, axis: [1, 0, 0] });

  const grips = [{ name: 'buyer button', part: 'buyer button', kind: 'knob', at: v(BP[0], BP[1] + .04, BP[2]) }, { name: 'front catch', part: 'front bezel', kind: 'knob', at: v(-R + .03, CY, ZF + .045) }, { name: 'hatch knob', part: 'rear hatch', kind: 'knob', at: v(HATCH - .032, CY, ZB - .045) }];
  const walk = { for: .9, legs: [
    { name: 'the face', keys: [[0, -.9, 1.75, 3.6, 0, 1.55, 0, 40], [2.5, -.5, 1.75, 2.6, 0, 1.6, 0, 40], [4.5, .25, 1.62, 2.15, 0, 1.55, 0, 38], [6.5, 1.75, 1.4, 1.75, .45, 1.2, 0, 38], [8, 2.1, 1.75, -.1, .2, 1.6, 0, 40]] },
    { name: 'the works', keys: [[8, 2.1, 1.75, -.1, .2, 1.6, 0, 40], [9.5, 1.0, 1.8, -1.3, 0, 1.68, -.1, 38], [11.5, .55, 1.8, -1.0, .1, 1.66, -.02, 40], [14, .42, 1.70, -.82, .22, 1.63, -.02, 42]] },
  ], at: { 'bell hammer': .6, hand: 1.6, 'front bezel': 2.8, 'lot wheel 1': 3.6, 'lot wheel 2': 4.2, 'lot wheel 3': 4.8, 'buyer button': 6.4, 'rear hatch': 9.4, 'brake lever': 12.2 } };
  walk.legs = walk.legs.map(l => ({ ...l, keys: l.keys.map(q => [q[0], ...q.slice(1, 7).map(x => x * scale), q[7]]) }));
  const api = { group, set, opens, grips, walk,
    sections: [{ name: 'works behind the dial', box: [[-.34, CY - .34, ZB + .02], [.34, CY + .34, ZD - .03]].map(Sp), eye: Sp([.02, CY + .05, ZB + .035]), parts: ['works frame', 'motor', 'motor windings', 'great wheel', 'return spring', 'brake disc', 'brake lever', 'magnets', 'magnet yoke', 'terminal strip', 'drum bracket'] }],
    fixed: { 'works frame': 'screwed to the dial seat', 'dial bezel ring': 'screwed round the dial', 'hanging bolts': 'the drum is bolted to its posts', 'drum bracket': 'screwed to the frame', 'motor windings': 'wound into the motor', 'button cord': 'tied into the drum', 'button body': 'turned in one piece, held in the hand', 'button collar': 'screwed to the pear', 'button hook': 'screwed to the post', 'button wire': 'joined at the strip' },
    drawn: { dial: 'the painted face of the enamel dial' },
    tick: (t, { from = 100, speed = 18, stop = null } = {}) => { const p = from - speed * t, hit = stop != null && p <= stop; return set({ price: hit ? stop : p, open: { 'buyer button': hit && (stop - p) / speed < .25 ? 1 : 0 } }); },
    anchors: { dial: v(0, CY, ZD), button: v(BP[0], BP[1], BP[2]), bell: v(0, CY + R + .07, -.02) }, plain: null };
  pose(); api.dims = measure(group); return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { 'front bezel': 0, 'rear hatch': 0, 'buyer button': 0 };
  return stage(ctx, K, { kind: 'floor', views: [{ pos: [-1.75, 1.75, 4.1], look: [.04, 1.30, 0], fov: 40, set: { price: 63, open: shut } }, { pos: [-.55, 1.55, 1.55], look: [.02, 1.55, 0], fov: 40, set: { price: 41, open: { ...shut, 'front bezel': .85 } } },
    { pos: [1.75, 1.32, 1.20], look: [.80, 1.11, 0], fov: 30, set: { price: 41, open: { ...shut, 'buyer button': 1 } } }, { pos: [.55, 1.85, -1.35], look: [-.02, 1.65, -.05], fov: 38, set: { price: 12, open: { ...shut, 'rear hatch': 1 } } }] });
}
