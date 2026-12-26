// props/earth_mound.js (Cons & Coins, on the Segment Zero engine): the SPOIL HEAP of one hand-dug grave: loose loam at its angle of repose, clods and stones lying on it, cut turves and grass tufts at its foot. It joins any ground:
// its edge runs a finger under y = 0. Shapes: sz/ours/blender/earth_mound.py (heap, clods, stones); turves and grass are made here. Facts: sz/ours/models/proof/earth_mound/rounds.md. Takes the place of blend/mound_dirt.
// Units: metres, y = 0 the ground, long side along X. 4.2 x .95 x 2.7.
//   const K = await build(ctx, { parent, scale = 1, grass = true }) → { group, set, opens, dims, anchors, walk, heightAt(x, z) }
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import * as MESH from './earth_mound_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

// dug loam: crumbs of every size, darker damp patches, pale dry ones, bits of root and grit
const soil = (base, seed) => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -160 && X < w + 160 && Y > -160 && Y < h + 160) f(X, Y, a, b, q); } } };
  each(120, (x, y, a, b, q) => { const r = 25 + a * 120, col = q < .45 ? '40,26,16' : q < .75 ? '132,100,66' : '84,60,38', g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${.2 + b * .4})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
  each(5200, (x, y, a, b, q) => { const r = 1 + a * a * 7; c.fillStyle = 'rgba(26,16,8,.5)'; c.beginPath(); c.ellipse(x + r * .4, y + r * .5, r, r * .8, b * 3, 0, 7); c.fill(); c.fillStyle = q < .5 ? `rgba(122,90,58,${.5 + b * .45})` : q < .85 ? `rgba(74,52,32,${.5 + b * .45})` : `rgba(172,150,116,${.35 + b * .45})`; c.beginPath(); c.ellipse(x, y, r, r * .8, b * 3, 0, 7); c.fill(); });
  each(260, (x, y, a, b) => { c.strokeStyle = `rgba(${b < .5 ? '190,164,122' : '54,34,18'},${.4 + a * .45})`; c.lineWidth = 1 + a * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (a - .5) * 60, y + (b - .5) * 60, x + (b - .5) * 90, y + (a - .5) * 90); c.stroke(); }); }, { repeat: [1.25, 1.25], seed });

// a cut turf seen from above: matted grass, dead blades, soil showing between
const sod = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#39381c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 50, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < .5 ? '74,52,30' : '96,104,42'},.7)`); g.addColorStop(1, 'rgba(74,52,30,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 4200; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 5 + R() * 18; c.strokeStyle = `rgba(${R() < .65 ? '112,128,50' : R() < .5 ? '166,148,86' : '48,56,22'},${.5 + R() * .5})`; c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, { repeat: [1.4, 1.4], seed: 29 });

export async function build(ctx, { parent = null, scale = 1, grass = true } = {}) {
  const S = await kit(ctx), rnd = Lt.rng(23), map = soil('#4c3826', 5);
  const earth = own(S.plaster, { roughness: 1, envMapIntensity: .45, normalScale: new THREE.Vector2(1.4, 1.4), age: { uAgK: [.55, 0, 0, 1] } }, map), clod = own(S.plaster, { roughness: 1, envMapIntensity: .45, age: { uAgK: [.55, 0, 0, 1] } }, soil('#57412d', 11));
  const stone = own(S.stone, { color: '#7f7464' }), turf = own(S.plaster, { roughness: 1, envMapIntensity: .4, age: { uAgK: [.5, 0, 0, 1] } }, sod());
  const K = thing('earth mound', { MESH, mats: { earth, clod, stone }, parent, scale, plain: 'a heap of soil: no rooms', anchors: { top: [0, .9, 0], foot: [0, 0, 1.3] },
    walk: { legs: [{ name: 'round the heap', keys: [[0, 3.4, 2.0, 4.6, 0, .35, 0, 38], [3, .6, 1.7, 3.6, 0, .35, 0, 38], [6, -3.2, 1.8, 3.0, 0, .35, 0, 38], [9, -4.4, 1.6, -.8, 0, .35, 0, 40], [12, -.8, 1.8, -3.8, 0, .35, 0, 38], [15, 3.6, 1.7, -2.6, 0, .35, 0, 40], [18, 4.3, 1.5, 1.6, 0, .35, 0, 38]] }], at: {} } });
  const I = K.inner;
  // where the heap's skin is: read off the mesh itself, so that nothing floats
  const heap = I.children.find(m => m.name === 'heap'), ray = new THREE.Raycaster(); I.updateMatrixWorld(true); const down = new THREE.Vector3(0, -1, 0), inv = I.matrixWorld.clone().invert(); heap.material.side = THREE.FrontSide;
  const cell = new Map(), P = heap.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) / .02)},${Math.round(P.getZ(i) / .02)}`; if (!cell.has(k) || cell.get(k) < P.getY(i)) cell.set(k, P.getY(i)); }
  const heightAt = (x, z) => { for (let q = 0; q < 4; q++) for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) { const v = cell.get(`${Math.round(x / .02) + a},${Math.round(z / .02) + b}`); if (v !== undefined) return v; } return 0; };
  // the spares lie out of sight; their shapes are set many times over the heap and round its foot
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3();
  const spots = (n, edge, sink) => Array.from({ length: n }, () => { for (;;) { const x = (rnd() - .5) * 4.0, z = (rnd() - .5) * 2.6, d = Math.hypot(x - Math.max(-.78, Math.min(.78, x)), z); if (d < 1.27 && (rnd() < edge ? d > .90 : true)) return [x, Math.max(0, heightAt(x, z)) - sink, z]; } });
  [[260, 'clod', .55, .036], [420, 'clod', .45, .020], [700, 'clod', .35, .010], [40, 'stone', .8, .034], [120, 'stone', .7, .016]].forEach(([n, , edge, sink], i) => {
    const node = K.node[`spare ${i + 1}`], src = node.children[0]; node.visible = false;
    const m = new THREE.InstancedMesh(src.geometry, src.material, n); spots(n, edge, sink).forEach(([x, y, z], k) => { const s = .55 + rnd() * rnd() * .8; m.setMatrixAt(k, M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rnd() * .9 - .45, rnd() * 6.3, rnd() * .9 - .45)), one.set(s, s * (.7 + rnd() * .5), s))); });
    m.name = ['big clods', 'clods', 'crumbs', 'big stones', 'small stones'][i]; m.castShadow = m.receiveShadow = true; m.computeBoundingBox(); m.computeBoundingSphere(); I.add(m); });
  if (grass) { // blades: a thin bent strip, set in tufts round the foot and on the turves
    const g = new THREE.BufferGeometry(), v = [], ix = []; for (let i = 0; i <= 4; i++) { const t = i / 4, w = .0042 * (1 - t * .92), bend = .055 * t * t; v.push(-w, t * .12, bend, w, t * .12, bend); if (i < 4) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap((_, i) => i % 3 ? [] : [v[i], v[i + 1]]), 2)); g.setIndex(ix); g.computeVertexNormals();
    const blade = new THREE.MeshStandardMaterial({ color: '#7d8f3a', roughness: .85, side: THREE.DoubleSide }), tufts = [], turves = [];
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2 + rnd() * .1, cx = Math.cos(a) > 0 ? .78 : -.78, rr = 1.10 + rnd() * .11; tufts.push([cx + rr * Math.cos(a) * .98, .0, rr * Math.sin(a) * .94, .6 + rnd() * .7]); }
    for (const [x, z, ry] of [[-1.55, .72, .3], [-1.15, 1.02, -.5], [1.42, .86, .9], [1.70, -.30, -.2], [.35, -1.10, 1.3], [-.55, 1.10, .1]]) { const y = Math.max(0, heightAt(x, z)); turves.push([x, y, z, ry]); for (let k = 0; k < 14; k++) tufts.push([x + (rnd() - .5) * .24, y + .030, z + (rnd() - .5) * .17, .40 + rnd() * .45]); }
    const tg = new THREE.BoxGeometry(.34, .085, .23, 14, 3, 10); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 61 + z * 47) * Math.cos(z * 83 - x * 29), m = Math.sin(x * 23 - z * 31 + 2), e = Math.min(1, Math.hypot(x / .17, z / .115)); p.setXYZ(i, x * (1 + .14 * n - .10 * m * e), y * (1 - .45 * e * e) + .014 * n + .008 * m, z * (1 - .16 * n + .10 * m * e)); } tg.computeVertexNormals(); }
    turves.forEach(([x, y, z, ry], i) => { const side = new THREE.Mesh(tg, [clod, clod, turf, clod, clod, clod]); side.position.set(x, y + .012, z); side.rotation.set(Math.sin(i * 3) * .25, ry, Math.cos(i * 5) * .2); side.name = `turf ${i + 1}`; side.castShadow = side.receiveShadow = true; I.add(side); });
    const n = tufts.length * 16, m = new THREE.InstancedMesh(g, blade, n), col = new THREE.Color(); let k = 0; for (const [x, y, z, s] of tufts) for (let j = 0; j < 16; j++, k++) { m.setMatrixAt(k, M.compose(new THREE.Vector3(x + (rnd() - .5) * .09 * s, y - .004, z + (rnd() - .5) * .09 * s), q.setFromEuler(e.set((rnd() - .3) * .7, rnd() * 6.3, (rnd() - .5) * .6, 'YXZ')), one.set(s, s * (.6 + rnd() * .8), s))); m.setColorAt(k, col.setHSL(.19 + rnd() * .07, .38 + rnd() * .2, .30 + rnd() * .16)); }
    blade.color.set('#ffffff'); m.name = 'grass'; m.castShadow = m.receiveShadow = true; m.computeBoundingBox(); m.computeBoundingSphere(); I.add(m);
  }
  const box = new THREE.Box3().setFromObject(K.group, true).getSize(new THREE.Vector3()); K.dims = { W: +box.x.toFixed(4), H: +box.y.toFixed(4), D: +box.z.toFixed(4) }; K.heightAt = heightAt;
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [-5.2, 2.9, 6.4], look: [0, .30, 0], fov: 44 }, { pos: [-1.6, 1.3, 2.9], look: [-.6, .30, .5], fov: 42 }, { pos: [-6.8, 1.5, .8], look: [0, .35, 0], fov: 40 }, { pos: [3.6, 3.6, 5.2], look: [0, .25, 0], fov: 46 }] });
}
