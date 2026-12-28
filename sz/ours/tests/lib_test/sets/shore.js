// shore.js: a shallow sea off a sandy beach, for what stands on the sea bed or floats: the pack's own sea and sky (sets/sea.js, state sea_day), a level sandy bed, a beach with dunes, three cottages, and an old
// plank jetty that runs from the dunes out into the water. World height 0 = the water; the bed lies DEPTH (2.30 m) under it.
// Frame of the set: +z to the beach, -z out to sea, x along the shore. The low morning sun comes from +z and +x (from the front right of a model that looks at the beach with its +z side).
//   Level bed: |x| < 60, z from -60 to 16. The water ends about z = 40; the dunes begin at z = 60.
//   The old jetty: x from -3.05 to 3.05, z from 6.42 to 68, its deck 3.20 over the water (5.50 over the bed), a rail on both sides, open at the sea end.
// film block of a model:  "at": [x, y, z], "yaw": degrees
//   y >= 0   it stands on the bed: y = its lowest point over the bed. A pier section: [0, 0, 0], its deck 5.50 m over its foot, its land end at z = 6.40: it goes on from the jetty.
//   y < 0    it floats: -y = how deep its lowest point (the keel) lies under the water. A boat with a draught of .60 m beside the jetty: [9, -0.6, -4]. Nothing is under it, so the film does not measure what it stands on.
// Water is no solid thing: piles and hulls go through it. Its meshes are marked userData.water, and only in the place check (?place=1) their depthWrite is off, because film.js
// leaves out what is not solid by that sign and would else report the sea as standing inside every model; bed, beach, jetty and cottages stay measured, and the film itself draws the water as it is. ground(x, z) gives the higher of bed and water, so a camera that dips into the sea is
// still reported. Waves are 16 cm high in all and are a pure function of the film time.
import * as THREE from 'three';
import * as SEA from '../sets/sea.js';
import * as M from '../kit/mat.js';
import { shadowAt } from '../lib/stage.js';
export const DEPTH = 2.30, DECK = 5.50, SPOT = { bed: [-60, 60, -60, 16], jetty: [-3.05, 3.05, 6.42, 68] };
const { G, rng, fbm, sst } = M, RY = Math.PI / 3, lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// the land: a bay, level under the model, a beach, dunes with a gap where the jetty comes ashore, higher land on both sides far away
const line = x => 40 - 330 * sst(260, 1500, Math.abs(x)) + 5 * Math.sin(x * .021) * sst(20, 90, Math.abs(x));   // z of the water's edge
function bed(x, z) {
  const d = z - line(x); if (d < -24 && Math.abs(x) < 90) return -DEPTH;
  const under = -DEPTH * sst(0, -24, d) - 5 * sst(-60, -260, d), beach = 1.9 * sst(0, 24, d), n = fbm(x * .06 + 3, z * .06, 3), gap = sst(3.5, 9, Math.abs(x));
  const dune = sst(17, 29, d) * (1.25 + gap * (n * 2.6 - .35) * (1 - .55 * sst(45, 80, d))), far = sst(260, 1300, Math.abs(x)) * sst(20, 160, d) * (14 + 26 * fbm(x * .004, z * .004, 3));
  return (d < 0 ? under : beach + dune + far) + (Math.abs(x) > 60 || z > 18 ? (n - .5) * .10 : 0);
}
const steps = (list) => { const a = []; for (const [from, to, s] of list) for (let v = from; v < to - 1e-6; v += s) a.push(v); a.push(list.at(-1)[1]); return a; };

export async function build(ctx) {
  const W = await SEA.world(ctx, 'sea_day', { center: [0, 0], half: 14, near: .05, far: 26000, shallow: { box: [-40, -40, 600, 600], fall: 60, col: [.045, .33, .33] } });
  W.sea.group.traverse(o => { if (!o.isMesh) return; o.userData.water = true; if (ctx.Q.get('place') === '1') o.material.depthWrite = false; }); W.sea.group.name = 'sea';
  const g = new THREE.Group(), R = rng(61); g.name = 'shore'; g.rotation.y = RY; ctx.scene.add(g); g.updateMatrixWorld(true);
  const add = (geo, mat, name, cast = true) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  { // bed, beach and dunes in one sheet, fine near the jetty
    const xs = steps([[-3000, -300, 150], [-300, -80, 20], [-80, 80, 2], [80, 300, 20], [300, 3000, 150]]), zs = steps([[-700, -120, 58], [-120, 14, 13.4], [14, 100, 1], [100, 260, 16], [260, 900, 80]]), nx = xs.length, p = [], c = [], uv = [], ix = [];
    const sand = lin('#dcc59a'), wet = lin('#a08a66'), deep = lin('#7f7a5c'), grass = lin('#8b9a5a'), scrub = lin('#5c7348');
    for (const z of zs) for (const x of xs) { const y = bed(x, z), d = z - line(x), n = fbm(x * .11, z * .11 + 7, 3); p.push(x, y, z); uv.push(x / 2.4, z / 2.4);
      const land = mix(sand, grass, sst(24, 34, d) * sst(.38, .62, n + .25 * sst(30, 60, d)) * sst(4, 9, Math.abs(x))); c.push(...mix(y > .25 ? mix(land, scrub, sst(80, 200, d)) : y > -.1 ? mix(wet, sand, sst(-.1, .25, y)) : mix(wet, deep, sst(-.1, -2, y)), [.9, .85, .75], .06 * n)); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const mat = M.sandMat().clone(); mat.vertexColors = true; mat.color.set('#ffffff'); mat.map = null; mat.normalScale.set(.7, .7); add(geo, mat, 'sea bed and beach', false); }
  { // a line of foam where the water ends
    const pts = []; for (let x = -220; x <= 220; x += 2) { const v = g.localToWorld(new THREE.Vector3(x, 0, line(x) - .4 + .7 * Math.sin(x * .19) + .4 * Math.sin(x * .53))); pts.push([v.x, v.z, 1.2]); } W.sea.trail({ id: 'wash', pts: () => pts, width: 3.2, spread: 0, fade: 30, gain: .8 });
    const p2 = []; for (let x = -160; x <= 160; x += 2) { const v = g.localToWorld(new THREE.Vector3(x, 0, line(x) - 8 + 1.6 * Math.sin(x * .08 + 1))); p2.push([v.x, v.z, 18]); } W.sea.trail({ id: 'break', pts: () => p2, width: 2.2, spread: 0, fade: 22, gain: .7 }); }
  // copies of one shape, each with its own tone
  const many = (geo, mat, list, name) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), q = new THREE.Color(); list.forEach(([x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, k = 1, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, q.setScalar(k)); });
    m.name = name; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  { // the old jetty, in the measures of a timber pier: bents 4.27 m apart, three piles in each
    const deck = M.timber('#a08a6c', { seed: 3, worn: .5 }), dark = M.timber('#5a4a3a', { seed: 9 }), white = M.wood({ col: '#a08a6c', painted: .62, paintCol: '#d9d5c8', boards: 1, seed: 4, gap: .001 }), D = DECK - DEPTH, z0 = 6.42, z1 = 68, n = Math.floor((z1 - z0) / .2433), planks = [], piles = [], beams = [], braces = [], posts = [];
    for (let i = 0; i < n; i++) planks.push([(R() - .5) * .03, D - .038 - R() * .003, z0 + (i + .5) * .2433, 0, 1, 1, 1, .72 + R() * .4]);
    many(G.boxUV(G.rbox(6.08, .076, .2353, .006, 1), { swap: true }), deck, planks, 'jetty planks');
    for (let z = z0 + 2.114; z < z1; z += 4.267) { const low = Math.min(-DEPTH, 0) - .3; for (const x of [-2.6, 0, 2.6]) { const foot = Math.min(bed(x, z), D - 1) - .3, h = D - .68 - foot; piles.push([x, foot + h / 2, z, R() * 6, 1, h, 1, .8 + R() * .3]); } beams.push([0, D - .53, z]); if (z < 44) braces.push([0, 1.05, z + .2, 0, 1, 1, 1, .9, 0, .48], [0, 1.05, z - .2, 0, 1, 1, 1, .9, 0, -.48]); }
    many(new THREE.CylinderGeometry(.17, .155, 1, 14), dark, piles, 'jetty piles'); many(G.boxUV(G.rbox(6.0, .30, .30, .01, 1), { swap: true }), dark, beams, 'jetty beams'); many(G.boxUV(G.rbox(5.9, .23, .075, .006, 1), { swap: true }), dark, braces, 'jetty braces');
    add(G.merge([-2.8, -1.87, -.93, 0, .93, 1.87, 2.8].map(x => { const b = G.boxUV(new THREE.BoxGeometry(.10, .30, z1 - z0)); b.translate(x, D - .226, (z0 + z1) / 2); return b; })), dark, 'jetty stringers');
    for (const s of [-1, 1]) for (let z = z0 + .10; z < z1; z += 2.1335) posts.push([s * 2.98, D + .50, z, 0, 1, 1, 1, .9 + R() * .15]);
    many(G.boxUV(G.rbox(.095, 1.10, .095, .008, 1)), white, posts, 'jetty posts');
    add(G.merge([-1, 1].flatMap(s => [[1.075, .14, .04, 0], [.74, .035, .09, -.055], [.40, .035, .09, -.055]].map(([y, w, h, dx]) => { const b = G.boxUV(G.rbox(w, h, z1 - z0, .006, 1)); b.translate(s * (2.98 + dx), D + y, (z0 + z1) / 2); return b; }))), white, 'jetty rails'); }
  { // dune grass
    const blades = []; for (let i = 0; i < 9; i++) { const a = R() * 6.28, h = .45 + R() * .45, l = .12 + R() * .28, w = .008, x = Math.cos(a), z = Math.sin(a), b = new THREE.BufferGeometry(); const P = [[-z * w, 0, x * w], [z * w, 0, -x * w], [x * l * .4 + z * w * .7, h * .7, z * l * .4 - x * w * .7], [x * l * .4 - z * w * .7, h * .7, z * l * .4 + x * w * .7], [x * l, h, z * l]].map(q => [q[0] + x * .03, q[1], q[2] + z * .03]);
      b.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 3, 2, 4].flatMap(k => P[k]), 3)); b.computeVertexNormals(); blades.push(b); }
    const list = []; for (let i = 0; i < 5200; i++) { const x = (R() - .5) * 150, z = 58 + R() * 40; if (Math.abs(x) < 4.6 || fbm(x * .11, z * .11 + 7, 3) < .42) continue; const k = .8 + R() * .7; list.push([x, bed(x, z) - .03, z, R() * 6.28, k, k, k, .75 + R() * .5]); }
    const mat = new THREE.MeshStandardMaterial({ color: '#97a05c', roughness: .8, side: THREE.DoubleSide, envMapIntensity: .6 }); many(G.merge(blades), mat, list, 'dune grass').castShadow = false; }
  { // three beach cottages behind the dunes
    const by = {}, put = (k, geo) => (by[k] ||= []).push(geo), box = (k, w, h, d, x, y, z, T) => { const b = G.boxUV(new THREE.BoxGeometry(w, h, d)); b.translate(x, y, z); b.applyMatrix4(T); put(k, b); };
    [[-34, 96, '#c9d3d2', -.12], [-12, 104, '#d8c9a4', .06], [24, 98, '#b9c6b4', .15]].forEach(([x, z, col, ry], q) => { const T = new THREE.Matrix4().makeRotationY(Math.PI + ry).setPosition(x, bed(x, z) - .2, z), w = 7.6, d = 9, h = 3.6; box(col, w, h, d, 0, h / 2 + .5, 0, T);
      const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, 2.9)]), t = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); t.translate(0, h + .5, -d / 2); t.applyMatrix4(T); for (const a of ['uv']) t.deleteAttribute(a); G.boxUV(t); put(col, t);
      for (const e of [-1, 1]) { const r = G.boxUV(new THREE.BoxGeometry(5.35, .16, d + 1)); r.rotateZ(-e * Math.atan(2.9 / 3.8)); r.translate(e * 2.05, h + 1.98, 0); r.applyMatrix4(T); put('roof', r); }
      box('trim', w + 1.2, .16, 2.4, 0, 3.0, d / 2 + 1.2, T); box('trim', w + 1.0, .3, 2.2, 0, .55, d / 2 + 1.1, T); for (const i of [-4, -1.35, 1.35, 4]) box('trim', .16, 2.4, .16, i, 1.8, d / 2 + 2.2, T);
      for (const i of [-2.4, 2.4]) { box('trim', 1.3, 1.7, .10, i, 2.0, d / 2 + .02, T); box('dark', 1.05, 1.45, .12, i, 2.0, d / 2 + .03, T); } box('dark', 1.0, 2.1, .12, 0, 1.6, d / 2 + .03, T); box('trim', 1.2, 1.3, .1, 0, 5.2, d / 2 + .02, T); box('dark', .9, 1.0, .12, 0, 5.2, d / 2 + .03, T); });
    for (const [k, l] of Object.entries(by)) add(G.merge(l), k === 'roof' ? M.matte('#6d625a') : k === 'trim' ? M.matte('#e6e2d6') : k === 'dark' ? M.matte('#2b3238', .4) : M.matte(k), 'cottages'); }
  const inv = new THREE.Vector3();
  return { sea: W.sea, stand(x, y, z) { const p = g.localToWorld(new THREE.Vector3(x, 0, z)); p.y = y < 0 ? y : bed(x, z) + y; return { p, ry: RY }; }, light: (c, half) => shadowAt(ctx, [c.x, c.y, c.z], half, { deep: 10 }), update() {},
    ground(x, z) { const p = g.worldToLocal(inv.set(x, 0, z)); return Math.max(0, bed(p.x, p.z)); } };
}
