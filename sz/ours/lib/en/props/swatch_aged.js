// props/swatch_aged.js: every surface of lib/aged.js on a bevelled block and a ball with made-up age (demo page only, not a prop for films).
//   ?m=props/swatch_aged   (t = 0..3 are the stage's own angles) t = 4, 5 = all names in studio light, t = 6 a street corner in low sun, t = 7 a room in window light
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';
import { surfaces } from '../lib/aged.js';
import { roomLight } from '../lib/stage.js';
import * as L from '../core/layout.js';
L.STATES.swatch_out ||= { ...L.STATES.hill, sun: new THREE.Vector3(-.62, .43, .66).normalize(), col: [1, .83, .60], I: 8.8, env: .62, shadow: undefined, post: { ...L.POST_HILL }, skyPreset: 'spring', label: 'low sun as in lib/stage.js' };

const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a block with round edges of radius r whose vertices know their age: edge from the roundness, ao low toward the foot
export function block(w, h, d, r = .012, { foot = .3, n = 14, swap = false, off = [0, 0] } = {}) {
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, nr = g.attributes.normal, age = new Float32Array(p.count * 2), H = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { [0, 1, 2].forEach(k => { const t = p.getComponent(i, k), a = Math.abs(t), m = 1 - r * 1.05 / H[k]; v.setComponent(k, Math.sign(t) * H[k] * (a > .72 ? m + (1 - m) * (a - .72) / .28 : a / .72 * m)); c.setComponent(k, Math.max(-H[k] + r, Math.min(H[k] - r, v.getComponent(k)))); });
    const e = v.clone().sub(c); const l = e.length(); if (l > 1e-6) { e.multiplyScalar(1 / l); v.copy(c).addScaledVector(e, r); nr.setXYZ(i, e.x, e.y, e.z); }
    p.setXYZ(i, v.x, v.y, v.z); const mx = Math.max(Math.abs(nr.getX(i)), Math.abs(nr.getY(i)), Math.abs(nr.getZ(i))); age[i * 2] = foot ? .15 + .85 * sst(-H[1], -H[1] + foot * h, v.y) : 1; age[i * 2 + 1] = sst(0, .2, 1 - mx); }
  g.setAttribute('aAge', new THREE.BufferAttribute(age, 2)); return M.G.boxUV(g, { swap, off });
}
function ball(r) { const g = new THREE.SphereGeometry(r, 72, 48), p = g.attributes.position, uv = g.attributes.uv, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * Math.PI * r); a[i * 2] = .1 + .9 * sst(-.95, -.35, p.getY(i) / r); a[i * 2 + 1] = .9 * sst(.12, 0, Math.abs(p.getY(i) / r - .55)); } g.setAttribute('aAge', new THREE.BufferAttribute(a, 2)); return g; }
const sack = (w, h, d) => { const g = new THREE.SphereGeometry(1, 64, 40), p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new Float32Array(p.count * 2), f = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  for (let i = 0; i < p.count; i++) { const x = f(p.getX(i), .42), y = f(p.getY(i), .62), z = f(p.getZ(i), .42), k = 1 - .10 * Math.abs(x) ** 6 - .10 * Math.abs(z) ** 6, ri = .012 * Math.sin(x * 9 + z * 4) * Math.abs(y) + .006 * Math.sin(z * 23 + x * 11); p.setXYZ(i, x * w / 2 * (1 - .08 * y * y), y * h / 2 * k + ri, z * d / 2 * (1 - .08 * y * y)); uv[i * 2] = x * w / 2 + z * .31; uv[i * 2 + 1] = y * h / 2 + z * d / 2; a[i * 2] = .3 + .7 * sst(-1, -.3, y); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aAge', new THREE.BufferAttribute(a, 2)); g.computeVertexNormals(); return g; };

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), S = await surfaces(ctx), root = new THREE.Group(); ctx.scene.add(root);
  const put = (g, geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = !mat.transparent; m.receiveShadow = true; g.add(m); return m; };
  const label = (text, w) => { const t = canvasTex(384, 48, (c, W, H) => { c.fillStyle = '#e9e4da'; c.fillRect(0, 0, W, H); c.fillStyle = '#26231f'; c.font = '600 32px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2, W - 12); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), ctx.screenMaterial(t)); m.rotation.x = -Math.PI / 2; return m; };
  const relief = () => { const n = 256, c = new Uint8Array(n * n * 4), h = (x, y) => { const u = (x / n * 2) % 1 - .5, v = (y / n * 2) % 1 - .5, r = Math.hypot(u, v), a = Math.atan2(v, u), R = .26 + .09 * Math.cos(a * 8); return r < .1 ? Math.sqrt(1 - (r / .1) ** 2) : r < R ? .75 * Math.sqrt(Math.max(0, 1 - ((r - R * .62) / (R * .42)) ** 2)) : 0; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, z = h(x, y), a = (h(x - 1, y) - h(x + 1, y)) * 5, b = (h(x, y - 1) - h(x, y + 1)) * 5, k = 1 / Math.hypot(a, b, 1); c[i] = (a * k * .5 + .5) * 255; c[i + 1] = (b * k * .5 + .5) * 255; c[i + 2] = z * 255; c[i + 3] = (z > .05 ? .45 + .55 * z : .25) * 255; }
    const t = new THREE.DataTexture(c, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const extra = { 'paint green': S.paint('#2c4a3c', { wear: .3, gloss: .6 }), 'paint red worn': S.paint('#8c2a22', { wear: .8, gloss: .7 }), 'paint_wood green': S.paint_wood('#2c4a3c', { wear: .3 }), 'paint_wood cream worn': S.paint_wood('#cfc3a6', { wear: .8 }), 'relief satin': S.relief(S.satin, relief()), 'boarding': S.planks(S.paint_wood('#2c4a3c'), { w: .1, len: 0, bevel: .008, tone: .05 }), 'satin, no aAge': S.satin };
  const names = [...Object.keys(S).filter(k => S[k]?.isMaterial), ...Object.keys(extra)], COL = 4, PER = 24, DX = .62, DZ = .74, pages = [];
  names.forEach((k, i) => { const pg = Math.floor(i / PER), j = i % PER, x = (j % COL - 1.5) * DX, z = (Math.floor(j / COL) - 2.5) * DZ; if (!pages[pg]) { pages[pg] = new THREE.Group(); root.add(pages[pg]); }
    const G = pages[pg], m = S[k]?.isMaterial ? S[k] : extra[k], b = block(.26, .26, .26, .014), s = ball(.115); if (k.includes('no aAge')) { b.deleteAttribute('aAge'); s.deleteAttribute('aAge'); }
    put(G, b, m, x + .10, .13, z - .06, .5); put(G, s, m, x - .16, .115, z + .06); const l = label(k, .5); l.position.set(x, .002, z + .25); G.add(l); });
  // ── a street corner: brick, stone, painted sign, pavement, wet road ──
  const A = new THREE.Group(); root.add(A);
  put(A, block(3.6, 2.5, .3, .01, { foot: .12, n: 24 }), S.brick, 0, 1.37, -.15); put(A, block(3.7, .32, .36, .02, { foot: 0 }), S.stone, 0, .28, -.13); put(A, block(3.8, .10, .5, .02, { foot: 0 }), S.stone, 0, 2.80, -.10); put(A, block(3.7, .16, .40, .03, { foot: .6 }), S.stone, 0, 2.68, -.12);
  put(A, block(1.7, .5, .06, .012), S.paint_wood('#26443a', { wear: .4, gloss: .6 }), .35, 2.12, .04); for (const y of [-.19, .19]) put(A, block(1.56, .016, .02, .006, { foot: 0 }), S.brass, .35, 2.12 + y, .075); for (const x of [-.78, .78]) put(A, block(.016, .39, .02, .006, { foot: 0 }), S.brass, .35 + x, 2.12, .075);
  put(A, block(5, .12, 1.5, .02, { foot: 0, n: 20 }), S.pavement, 0, .06, .75); put(A, block(5, .16, .16, .03, { foot: .5 }), S.stone, 0, .05, 1.58);
  const road = put(A, new THREE.PlaneGeometry(9, 5).rotateX(-Math.PI / 2), S.asphalt_wet, 0, 0, 4.16); M.G.boxUV(road.geometry);
  for (const [i, x] of [-1.15, -.72].entries()) for (let k = 0; k < 4; k++) { const mat = S.pine_raw; put(A, block(.4, .07, .016, .004, { swap: true, off: [k * .23 + i, i * .4 + k * .11] }), mat, x, .16 + k * .085, .5); if (!k) for (const e of [-.18, .18]) put(A, block(.035, .36, .035, .004, { off: [x, e] }), mat, x + e, .30, .485); }
  put(A, M.G.lathe([[0, 0], [.10, 0], [.115, .02], [.15, .20], [.165, .205], [.17, .25], [.15, .255], [.14, .22], [0, .21]], 48), S.clay, 1.25, .12, .55); { const lf = new THREE.PlaneGeometry(.09, .16, 4, 6), p = lf.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / .16 + .5; p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * Math.min(1, v * .92 + .06)), p.getY(i) + .08, -.05 * v * v + Math.abs(p.getX(i)) * .3); } lf.computeVertexNormals(); for (let i = 0; i < 46; i++) { const m = put(A, lf, S.foliage, 1.25 + .05 * Math.cos(i * 2.4), .34 + .10 * ((i * .618) % 1), .55 + .05 * Math.sin(i * 2.4), 0); m.rotation.set(.35 + ((i * .37) % 1), i * 2.4, 0, 'YXZ'); m.scale.setScalar(.8 + (i * .73 % 1) * .7); } }
  // ── a room: plaster, boarding, mirror tiles, plank floor, counter, register metal, sacks, jar ──
  const B = new THREE.Group(); root.add(B);
  put(B, block(6, .1, 5, .01, { foot: 0 }), S.pressed_tin, 0, 2.72, 1).castShadow = false;
  put(B, block(5, 3, .1, .005, { foot: .1, n: 20 }), S.plaster, 0, 1.5, -1.45); const board = S.planks(S.paint_wood('#2a4439', { wear: .35, gloss: .5 }), { w: .11, len: 0, bevel: .008, tone: .06 }); put(B, block(5, 1.0, .03, .004, { foot: .2, n: 20 }), board, 0, .5, -1.385); put(B, block(5, .06, .07, .014, { swap: true, foot: 0 }), S.paint_wood('#2a4439', { wear: .6, gloss: .5 }), 0, 1.02, -1.37);
  const tiles = put(B, M.G.boxUV(new THREE.PlaneGeometry(2.6, 3.4).rotateX(-Math.PI / 2)), S.tile_floor, 1.1, 0, .3); put(B, M.G.boxUV(new THREE.PlaneGeometry(2.4, 3.4).rotateX(-Math.PI / 2)), S.planks_oiled, -1.4, -.001, .3);
  put(B, block(1.3, .05, .62, .012, { swap: true, foot: 0, n: 20 }), S.planks(S.oak_dark, { w: .16, len: 0, tone: .15 }), 1.0, .905, -.75); put(B, block(1.2, .86, .54, .012, { foot: .2, n: 20 }), S.paint_wood('#2a4439', { wear: .4, gloss: .6 }), 1.0, .45, -.75); for (const x of [-.3, .3]) { put(B, block(.46, .56, .02, .008, { foot: .15 }), S.paint_wood('#cdbf9f', { wear: .3, gloss: .5 }), 1 + x, .46, -.475); }
  put(B, block(.34, .30, .30, .05, { foot: .2, n: 20 }), S.satin, .85, 1.08, -.75, -.3); put(B, M.G.lathe([[0, 0], [.07, 0], [.075, .008], [.06, .02], [.02, .035], [.014, .10], [.03, .115], [.05, .13], [.052, .15], [0, .17]], 48), S.brass, 1.22, .93, -.66);
  put(B, M.G.lathe([[0, .004], [.075, .004], [.08, .012], [.08, .15], [.062, .175], [.062, .19], [.057, .19], [.057, .172], [.074, .148], [.074, .014], [0, .012]], 48), S.glass, 1.45, .93, -.62); put(B, new THREE.SphereGeometry(.05, 24, 16), S.paint('#a53a2a', { gloss: 1 }), 1.45, .985, -.62);
  put(B, sack(.62, .27, .42), S.cotton, -1.2, .118, -.95, .1); put(B, sack(.60, .26, .42), S.cotton, -1.18, .335, -.97, -.06); put(B, sack(.62, .27, .42), S.cotton, -.5, .118, -.92, -.12); put(B, block(.36, .05, .5, .008, { foot: 0 }), S.walnut, -1.4, 1.42, -1.28);
  { const wall = (w, h, d, x, y, z) => put(B, new THREE.BoxGeometry(w, h, d), S.plaster, x, y, z); wall(.1, .9, 3.6, 2.9, .45, .3); wall(.1, .9, 3.6, 2.9, 2.75, .3); for (const z of [-1.3, -.42, .3, 1.3]) wall(.1, 3, z === -1.3 ? .5 : z === 1.3 ? 1.0 : .06, 2.9, 1.5, z); }
  const mir = { road: S.mirror(road, { base: .10, edge: .85, blur: .03 }), tiles: S.mirror(tiles, {}) };
  const show = (g, m) => () => { for (const o of [...pages, A, B]) o.visible = o === g; mir.road.on(m === 'road'); mir.tiles.on(m === 'tiles'); };
  const cam = { pos: [0, 9.4, 4.6], look: [0, 0, .12], fov: 26 }, box = new THREE.Box3(new THREE.Vector3(-1.4, 0, -1.6), new THREE.Vector3(1.4, 1, 1.6));
  const views = [{ ...cam, set: show(pages[0]) }, { ...cam, set: show(pages[1]) }, { pos: [-1.7, 1.5, 6.4], look: [.05, 1.12, 0], fov: 44, state: 'swatch_out', shadow: { cx: 0, cz: 1, half: 5, dist: 60 }, set: show(A, 'road') }, { pos: [-.35, 1.5, 3.4], look: [.12, .78, -1], fov: 60, state: 'kitchen', shadow: { cx: 0, cz: 0, half: 4, dist: 60 }, set: () => { show(B, 'tiles')(); ctx.setState(roomLight(ctx), false, true); } }];
  const V = await showcase(ctx, root, { box, groundY: -.02, state: 'studio', figure: false, strip: [], views, ground: '#8d8468' });
  return { ...V, model: root };
}
