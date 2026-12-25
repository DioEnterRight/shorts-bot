// props/corner_grocery_kit.js: what the parts of the corner grocery share (lanes shopfront and shopinside).
//   const K = await kit(ctx, { parent });   front(ctx, K) and inside(ctx, K) fill it; corner_grocery.js puts it together
//   K.group                         the whole shop (engine frame of corner_grocery_dims.js)
//   K.put(name, mat, ...geos)       what stands still: collected per name and material, merged at the end. Aged surfaces get UVs in metres by themselves; geo.userData.uv = true keeps the geometry's own
//   K.mover(name, at, [[mat, ...geos], …], f(g, k), parent?)   a moving part: a group at its hinge or axis, geometry round 0, posed by f for k 0..1. Or K.moves(name, group, f) for a group that is there already (a mesh pack node)
//   K.open({ name, kind, motion, limits, axis, … })            its entry in api.opens (part = name, source 'A', set filled in)
//   K.sign(name, w, h, x, y, z, draw(c, w, h), ry?)            a painted board in a double gilt moulding; listed in drawn
//   K.goods() → { mat, cell(geo, i), n: 16 }                   one sheet of sixteen invented labels, for tins (0..7) and packets (8..15)
//   await K.stock()                 the makers of shop_goods.js (tins, jars, crates, shelf_row …), one set for the whole shop
//   K.surfaces                      the materials by name (lib/aged.js); K.surfaces.paint(hex, { wear, gloss }) …
//   K.sections, K.fixed, K.drawn    arrays / maps to add to;  K.lamp(light, intensity)  and  K.glow(mat, dark, lit)   follow set({ lights })
//   K.place(name, api, [x, y, z], ry, { rename })              another model of ours (cash_register …) standing in the shop: its opens come along, turned into the shop's frame
//   K.text(c, words, x, y, px, colour, max width)              a line in 'Grocery Slab' (corner_grocery_font.js; 'Grocery Chalk' is the hand of the blackboard), centred on a canvas
//   shapes: K.block(w, h, d, bevel) a box whose edges catch the light, round 0;  K.span(x0, x1, y0, y1, z0, z1, bevel);  K.cyl(r, h, x, y, z, seg, r2);  K.moulding(w, h, [[in, out], …]) a mitred frame round 0 in XY
// WHO BUILDS WHAT (metres of corner_grocery_dims.js):
//   front: the brick skins (sides X + .08 .. X + .2, rear -D .. -D + .12), the whole front wall with both its faces (z -.2 .. 0), windows, front door, the window benches with their show of goods
//          behind the glass (z -.72 .. -.2, up to y .74), the rear door with its frame in PLAN.REAR, roof, cornice, awning, sign, planters, pavement things.
//   inside: everything within them: floor (y .02 .. F, z -D + .2 .. -.2, and the entry -.35 .. -.2 between x -.62 and .62), plaster on the side walls (X .. X + .08, z -D + .2 .. -.2) and on the rear wall
//          (z -D + .12 .. -D + .2, hole PLAN.REAR), ceilings (C .. C + .06), partition at PART with the stock room door in PLAN.STOCK, counter, shelves, goods, lamps, signs, stock room.
//   PLAN.COUNTER: the counter's top; PLAN.REGISTER, MILL, SCALE: where those models stand on it (corner_grocery.js puts them there): leave these places free.
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { DIM } from './corner_grocery_dims.js';
import { goods as makers } from './shop_goods.js';
import { fonts } from './corner_grocery_font.js';
const { THREE, G } = M;
const PI = Math.PI;
// holes [x0, x1, y0, y1]; the counter runs along z, the clerk stands on its -X side
export const PLAN = { REAR: [1.4, 2.35, DIM.F, DIM.F + 2.1], STOCK: [-1.32, -.38, DIM.F, DIM.F + 2.1], COUNTER: { x0: -2.55, x1: -1.85, z0: -6.9, z1: -2.3, y: 1.05 }, REGISTER: [-2.2, 1.05, -3.1], SCALE: [-2.2, 1.05, -4.15], MILL: [-2.2, 1.05, -6.35] };

// a box with one bevel all round; the faces keep their own normals, so the bevel shades as a small round
export function block(w, h, d, b = .006) {
  b = Math.min(b, w * .45, h * .45, d * .45); const X = w / 2, Y = h / 2, Z = d / 2, P = [], N = [], I = [], at = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (const a of [0, 1, 2]) { at[[sx, sy, sz, a]] = P.length / 3; P.push(sx * (a === 0 ? X : X - b), sy * (a === 1 ? Y : Y - b), sz * (a === 2 ? Z : Z - b)); N.push(a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0); }
  const v = i => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), tri = (a, c, e) => { const A = v(a), n = v(c).sub(A).cross(v(e).sub(A)); n.dot(A.add(v(c)).add(v(e))) > 0 ? I.push(a, c, e) : I.push(a, e, c); }, quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  for (const a of [0, 1, 2]) { const [p, q] = [0, 1, 2].filter(i => i !== a), k = (s, i, j, ax) => { const c = []; c[a] = s; c[p] = i; c[q] = j; return at[[...c, ax]]; };
    for (const s of [-1, 1]) quad(k(s, -1, -1, a), k(s, 1, -1, a), k(s, 1, 1, a), k(s, -1, 1, a));
    for (const i of [-1, 1]) for (const j of [-1, 1]) quad(k(-1, i, j, p), k(1, i, j, p), k(1, i, j, q), k(-1, i, j, q)); }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(at[[sx, sy, sz, 0]], at[[sx, sy, sz, 1]], at[[sx, sy, sz, 2]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
export const span = (x0, x1, y0, y1, z0, z1, b = .006) => block(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), b).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const cyl = (r, h, x = 0, y = 0, z = 0, s = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).translate(x, y, z);
// a frame of outer size w x h round 0 in the XY plane, mitred at the corners; the section runs from outside to inside: [how far in, how far out of the plane]
export function moulding(w, h, sec) {
  const P = [], N = [], U = [], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], hor = i % 2 === 0, out = [hor ? 0 : a[0], hor ? a[1] : 0], pt = (q, [u, z]) => [q[0] * (w / 2 - u), q[1] * (h / 2 - u), z];
    for (let j = 0; j < sec.length - 1; j++) { const s = sec[j], t = sec[j + 1], du = t[0] - s[0], dz = t[1] - s[1], l = Math.hypot(du, dz) || 1, nu = dz / l, nz = du / l, n = [out[0] * nu, out[1] * nu, nz], q = [pt(a, s), pt(b, s), pt(b, t), pt(a, t)], ln = hor ? 0 : 1;   // nu > 0: the face looks outwards
      for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); N.push(...n); U.push(q[k][ln], (k > 1 ? j + 1 : j) * .02); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  // corners in the order that faces the normal
  for (let i = 0; i < P.length / 3; i += 3) { const p = k => new THREE.Vector3(P[(i + k) * 3], P[(i + k) * 3 + 1], P[(i + k) * 3 + 2]), A = p(0), f = p(1).sub(A).cross(p(2).sub(A)); if (f.x * N[i * 3] + f.y * N[i * 3 + 1] + f.z * N[i * 3 + 2] < 0) for (const at of [g.attributes.position, g.attributes.uv]) for (let k = 0; k < at.itemSize; k++) { const x = at.getComponent(i + 1, k); at.setComponent(i + 1, k, at.getComponent(i + 2, k)); at.setComponent(i + 2, k, x); } }
  return g;
}
export const GILT = [[0, 0], [0, .012], [.004, .017], [.012, .017], [.016, .012], [.022, .009], [.024, .004], [.024, 0]];

const LAB = [['TOMATOES', '#a8301f', '#efe0ba', 'o'], ['PEAS', '#2c5f38', '#ece2bd', 'o'], ['SWEET CORN', '#c9921f', '#20472c', 'o'], ['PEACHES', '#c9733a', '#f8ead0', 'o'], ['BAKED BEANS', '#6b2d22', '#ead59c', 'r'], ['SOUP', '#93222a', '#f6f0e4', 'b'], ['SALMON', '#c0715c', '#17405e', 'r'], ['MILK', '#e8dfc8', '#24507c', 'b'],
  ['OATS', '#24507c', '#eedcaa', 'r'], ['CORN FLAKES', '#d9ae35', '#9b2a20', 'o'], ['SODA', '#b94c2a', '#f8ecd0', 'r'], ['TEA', '#1f4f48', '#e0c684', 'r'], ['SOAP', '#ddd2b8', '#9b2a20', 'b'], ['CRACKERS', '#9b2a20', '#efdb9f', 'b'], ['SUGAR', '#ebe5d6', '#2a5286', 'b'], ['COFFEE', '#4d2a1c', '#e4b858', 'r']];

export async function kit(ctx, { parent = null } = {}) {
  await Promise.all([Lt.ready(), fonts()]); const S0 = await surfaces(ctx), aged = new Set(Object.values(S0).filter(m => m && m.isMaterial)), own = f => (...a) => { const m = f(...a); aged.add(m); return m; };
  const S = { ...S0, paint: own(S0.paint), paint_wood: own(S0.paint_wood), relief: own(S0.relief) };
  const group = new THREE.Group(); group.name = 'corner grocery'; if (parent) parent.add(group);
  const bag = new Map(), opens = [], movers = {}, sections = [], fixed = {}, drawn = {}, state = {}, lamps = [], glows = [];
  const add = (into, n, mat, geos) => { const k = n + '|' + mat.uuid; if (!into.has(k)) into.set(k, { n, mat, g: [] }); for (const q of geos) { if (aged.has(mat) && !q.userData.uv) G.boxUV(q); into.get(k).g.push(q); } };
  // geometry of one merge must have the same attributes: aAge = [1, 0] (no grime, no wear) where some have it and some not
  const flush = (from, par, named = true) => { for (const { n, mat, g } of from.values()) { const age = g.some(q => q.attributes.aAge);
      const geo = G.merge(g.map(q => { for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'aAge'].includes(a)) q.deleteAttribute(a); if (age && !q.attributes.aAge) { const v = new Float32Array(q.attributes.position.count * 2); for (let i = 0; i < v.length; i += 2) v[i] = 1; q.setAttribute('aAge', new THREE.BufferAttribute(v, 2)); } q.morphAttributes = {}; return q; }));
      const m = new THREE.Mesh(geo, mat); m.name = named ? n : ''; m.castShadow = !mat.transparent; m.receiveShadow = true; if (mat.transparent) m.renderOrder = 2; par.add(m); } from.clear(); };
  let stock = null;
  const K = { ctx, group, stock: () => stock ??= makers(ctx), DIM, PLAN, surfaces: S, opens, movers, sections, fixed, drawn, state, lamps, glows, block, span, cyl, moulding, GILT,
    put: (n, mat, ...geos) => add(bag, n, mat, geos.flat()),
    mover(n, at, parts, f, par = group) { const g = new THREE.Group(), b = new Map(); g.name = n; g.position.set(...at); for (const [mat, ...geos] of parts) add(b, n, mat, geos.flat()); flush(b, g, false); par.add(g); movers[n] = k => f(g, k); return g; },
    moves(n, g, f) { movers[n] = k => f(g, k); return g; },
    open(o) { opens.push({ part: o.name, source: 'A', set: k => K.set({ open: { [o.name]: k } }), ...o }); },
    lamp: (l, k) => lamps.push([l, k]), glow: (m, a, b) => glows.push([m, a, b]),
    flush: () => flush(bag, group),
    set(p = {}) { if (p.open) for (const [n, k] of Object.entries(p.open)) if (movers[n]) { state[n] = Math.max(0, Math.min(1, k)); movers[n](state[n]); } if (p.lights != null) { for (const [l, i] of lamps) l.intensity = i * p.lights; for (const [m, a, b] of glows) m.emissiveIntensity = a + (b - a) * p.lights; } },
    sign(n, w, h, x, y, z, draw, ry = 0, { ground = '#1d3a2c', gilt = S.satin } = {}) {
      const cv = Lt.canvas(1024, Math.round(1024 * h / w)), g = new THREE.Group(); draw(cv.getContext('2d'), cv.width, cv.height); g.name = n; g.position.set(x, y, z); g.rotation.y = ry;
      const wood = S.paint(ground, { wear: .35, gloss: .5 }), face = new THREE.Mesh(new THREE.BoxGeometry(w - .07, h - .07, .003).translate(0, 0, .0225), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .5 }), wood]);
      const b = new Map(); add(b, n, wood, [block(w, h, .04, .006), moulding(w, h, [[0, .02], [0, .03], [.005, .036], [.018, .036], [.026, .03], [.034, .024], [.034, .02]])]); add(b, n, gilt, [moulding(w - .064, h - .064, [[0, .02], [0, .029], [.003, .032], [.008, .032], [.011, .029], [.011, .02]]), moulding(w - .11, h - .11, [[0, .02], [0, .0255], [.002, .027], [.004, .027], [.006, .0255], [.006, .02]])]);
      flush(b, g, false); face.castShadow = face.receiveShadow = true; g.add(face); group.add(g); drawn[n] = 'painted lettering'; return g; },
    // lettering: a line of text in the shop's serif, centred
    text(c, t, x, y, size, fill, w = 1000, weight = 900) { c.font = `${weight} ${size}px 'Grocery Slab', Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(t, x, y, w); },
    goods: () => ({ n: LAB.length, mat: M.memo('grocery goods 2', () => { const cv = Lt.canvas(2048, 2048), c = cv.getContext('2d'); c.scale(2, 2); LAB.forEach(([t, bg, fg, k], i) => { const x = i % 4 * 256, y = Math.floor(i / 4) * 256; c.save(); c.beginPath(); c.rect(x, y, 256, 256); c.clip(); c.fillStyle = bg; c.fillRect(x, y, 256, 256); c.fillStyle = fg;
        if (k === 'b') { c.fillRect(x, y + 74, 256, 108); c.fillRect(x, y + 62, 256, 4); c.fillRect(x, y + 190, 256, 4); c.fillStyle = bg; } else { c.fillRect(x, y + 14, 256, 8); c.fillRect(x, y + 26, 256, 2); c.fillRect(x, y + 234, 256, 8); c.fillRect(x, y + 228, 256, 2); }
        if (k === 'o') { for (const [dx, dy, r] of [[88, 176, 34], [140, 184, 38], [186, 172, 30]]) { const q = c.createRadialGradient(x + dx - r * .3, y + dy - r * .4, 2, x + dx, y + dy, r); q.addColorStop(0, Lt.shade(fg, 1.4)); q.addColorStop(1, Lt.shade(fg, .62)); c.fillStyle = q; c.beginPath(); c.arc(x + dx, y + dy, r, 0, PI * 2); c.fill(); } c.fillStyle = fg; }
        if (k === 'r') { c.lineWidth = 7; c.strokeStyle = fg; c.beginPath(); c.arc(x + 128, y + 168, 44, 0, PI * 2); c.stroke(); Lt.star(c, x + 128, y + 168, 30); c.fill(); }
        c.font = `900 ${Math.min(58, 420 / t.length)}px 'Grocery Slab', Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 128, y + (k === 'b' ? 130 : 78), 236); Lt.mottle(c, x, y, 256, 256, { cell: 30, a: .1, seed: i + 1 }); c.restore(); });
        return new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .5, envMapIntensity: .9 }); }),
      cell(geo, i, inset = .006) { const uv = geo.attributes.uv, x = i % 4 / 4, y = 1 - (Math.floor(i / 4) + 1) / 4; for (let j = 0; j < uv.count; j++) uv.setXY(j, x + inset + uv.getX(j) * (.25 - 2 * inset), y + inset + uv.getY(j) * (.25 - 2 * inset)); geo.userData.uv = true; return geo; } }),
    place(n, api, at, ry = 0, { rename = {} } = {}) { const g = api.group, r = q => rename[q] || q; for (const [a, b] of Object.entries(rename)) g.traverse(q => { if (q.name === a) q.name = b; }); g.name = g.name || n; g.removeFromParent(); g.position.set(...at); g.rotation.set(0, ry, 0); g.updateMatrix(); const m = g.matrix.clone(), v = p => new THREE.Vector3(...p).applyMatrix4(m).toArray(), d = p => new THREE.Vector3(...p).transformDirection(m).toArray();
      const h = new THREE.Group(); h.name = n; h.add(g); group.add(h);
      for (const o of api.opens || []) { const q = { ...o, name: r(o.name), part: r(o.part), axis: d(o.axis || [0, 1, 0]) }; if (o.outline) q.outline = o.outline.map(v); if (o.eye) q.eye = v(o.eye); if (o.inside) q.inside = o.inside.map(r); if (o.linked) q.linked = o.linked.map(r); movers[q.name] = k => api.set({ open: { [o.name]: k } }); q.set = k => K.set({ open: { [q.name]: k } }); opens.push(q); }
      for (const [a, b] of Object.entries(api.fixed || {})) fixed[r(a)] = b; for (const [a, b] of Object.entries(api.drawn || {})) drawn[r(a)] = b; return h; },
  };
  return K;
}
