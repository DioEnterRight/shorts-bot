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
  each(7000, (x, y, a, b, q) => { const r = .8 + a * a * 4.5; c.fillStyle = 'rgba(24,14,7,.42)'; c.beginPath(); c.ellipse(x + r * .5, y + r * .6, r, r * .75, b * 3, 0, 7); c.fill(); c.fillStyle = q < .5 ? `rgba(92,66,42,${.3 + b * .35})` : `rgba(58,40,25,${.35 + b * .4})`; c.beginPath(); c.ellipse(x, y, r, r * .75, b * 3, 0, 7); c.fill(); });
  each(34, (x, y, a, b) => { c.strokeStyle = `rgba(${b < .5 ? '112,78,48' : '70,46,28'},${.55 + a * .35})`; c.lineWidth = .8 + a * .9; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (a - .5) * 40, y + (b - .3) * 34, x + (b - .5) * 70, y + 30 * a, x + (b - .5) * 90, y + (a - .2) * 80); c.stroke(); }); }, { repeat: [1.25, 1.25], seed });

// a cut turf seen from above: matted grass, dead blades, soil showing between
const sod = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#39381c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 50, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < .5 ? '74,52,30' : '96,104,42'},.7)`); g.addColorStop(1, 'rgba(74,52,30,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 4200; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 5 + R() * 18; c.strokeStyle = `rgba(${R() < .65 ? '112,128,50' : R() < .5 ? '166,148,86' : '48,56,22'},${.5 + R() * .5})`; c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }, { repeat: [1.4, 1.4], seed: 29 });

export async function build(ctx, { parent = null, scale = 1, grass = true } = {}) {
  const S = await kit(ctx), rnd = Lt.rng(23), map = soil('#4c3826', 5);
  const earth = own(S.plaster, { roughness: 1, envMapIntensity: .45, normalScale: new THREE.Vector2(1.4, 1.4), age: { uAgK: [.55, 0, 0, 1] } }, map), clod = own(S.plaster, { roughness: 1, envMapIntensity: .45, age: { uAgK: [.55, 0, 0, 1] } }, soil('#57412d', 11));
  const stone = own(S.stone, { color: '#6d6357' }), turf = own(S.plaster, { roughness: 1, envMapIntensity: .4, age: { uAgK: [.5, 0, 0, 1] } }, sod());
  const sodEarth = own(S.plaster, { roughness: 1, envMapIntensity: .35, age: { uAgK: [.5, 0, 0, 1] } }, soil('#34251a', 17)), rootM = new THREE.MeshStandardMaterial({ color: '#a9825a', roughness: .95 });
  const K = thing('earth mound', { MESH, mats: { earth, clod, stone }, parent, scale, plain: 'a heap of soil: no rooms', anchors: { top: [0, .9, 0], foot: [0, 0, 1.3] },
    walk: { legs: [{ name: 'round the heap', keys: [[0, 3.4, 2.0, 4.6, 0, .35, 0, 38], [3, .6, 1.7, 3.6, 0, .35, 0, 38], [6, -3.2, 1.8, 3.0, 0, .35, 0, 38], [9, -4.4, 1.6, -.8, 0, .35, 0, 40], [12, -.8, 1.8, -3.8, 0, .35, 0, 38], [15, 3.6, 1.7, -2.6, 0, .35, 0, 40], [18, 4.3, 1.5, 1.6, 0, .35, 0, 38]] }], at: {} } });
  const I = K.inner;
  // where the heap's skin is: read off the mesh itself, so that nothing floats
  const heap = I.children.find(m => m.name === 'heap'), ray = new THREE.Raycaster(); I.updateMatrixWorld(true); const down = new THREE.Vector3(0, -1, 0), inv = I.matrixWorld.clone().invert(); heap.material.side = THREE.FrontSide;
  const cell = new Map(), P = heap.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) / .02)},${Math.round(P.getZ(i) / .02)}`; if (!cell.has(k) || cell.get(k) < P.getY(i)) cell.set(k, P.getY(i)); }
  const heightAt = (x, z) => { for (let q = 0; q < 4; q++) for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) { const v = cell.get(`${Math.round(x / .02) + a},${Math.round(z / .02) + b}`); if (v !== undefined) return v; } return 0; };
  // the spares lie out of sight; their shapes are set many times over the heap and round its foot
  const bb = new THREE.Box3(), rise = (geo, mx) => { geo.boundingBox || geo.computeBoundingBox(); const low = bb.copy(geo.boundingBox).applyMatrix4(mx).min.y; if (low < -.042) mx.elements[13] += -.042 - low; return mx; };      // nothing reaches deeper than the rim
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3();
  const spots = (n, edge, sink) => Array.from({ length: n }, () => { for (;;) { const x = (rnd() - .5) * 4.0, z = (rnd() - .5) * 2.6, d = Math.hypot(x - Math.max(-.78, Math.min(.78, x)), z); if (d < 1.19 && (rnd() < edge ? d > .84 : true)) return [x, Math.max(0, heightAt(x, z)) - sink, z]; } });
  [[260, 'clod', .55, .020], [420, 'clod', .45, .012], [700, 'clod', .35, .005], [22, 'stone', .8, .022], [48, 'stone', .7, .009]].forEach(([n, , edge, sink], i) => {
    const node = K.node[`spare ${i + 1}`], src = node.children[0]; node.visible = false;
    const m = new THREE.InstancedMesh(src.geometry, src.material, n); spots(n, edge, sink).forEach(([x, y, z], k) => { const s = .55 + rnd() * rnd() * .8; m.setMatrixAt(k, rise(src.geometry, M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rnd() * .9 - .45, rnd() * 6.3, rnd() * .9 - .45)), one.set(s, s * (.7 + rnd() * .5), s)))); });
    m.name = ['big clods', 'clods', 'crumbs', 'big stones', 'small stones'][i]; m.castShadow = m.receiveShadow = true; m.computeBoundingBox(); m.computeBoundingSphere(); I.add(m); });
  { // crumbs that rolled off and lie in the grass round the foot
    const src = K.node['spare 3'].children[0], n = 520, m = new THREE.InstancedMesh(src.geometry, src.material, n);
    for (let k = 0; k < n; k++) { const t = rnd() * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), cx = c > 0 ? .78 : -.78; let d = .8; while (d < 1.6 && heightAt(cx * Math.min(1, Math.abs(c) * 2) + d * c, d * sn) > .004) d += .03;
      const out = rnd() * rnd(), rr = d - .03 + out * .36, x = Math.max(-2.085, Math.min(2.085, cx * Math.min(1, Math.abs(c) * 2) + rr * c)), z = Math.max(-1.335, Math.min(1.335, rr * sn)), sc = (.55 + rnd() * rnd() * 1.1) * (1 - out * .3); m.setMatrixAt(k, rise(src.geometry, M.compose(new THREE.Vector3(x, .012 * sc, z), q.setFromEuler(e.set(rnd() * .6, rnd() * 6.3, rnd() * .6)), one.set(sc, sc * .8, sc)))); }
    m.name = 'loose crumbs'; m.castShadow = m.receiveShadow = true; m.computeBoundingBox(); m.computeBoundingSphere(); I.add(m); }
  if (grass) { // blades: a thin bent strip, set in tufts round the foot and on the turves
    const g = new THREE.BufferGeometry(), v = [], ix = []; for (let i = 0; i <= 4; i++) { const t = i / 4, w = .0042 * (1 - t * .92), bend = .055 * t * t; v.push(-w, t * .12, bend, w, t * .12, bend); if (i < 4) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap((_, i) => i % 3 ? [] : [v[i], v[i + 1]]), 2)); g.setIndex(ix); g.computeVertexNormals();
    const blade = new THREE.MeshStandardMaterial({ color: '#7d8f3a', roughness: .85, side: THREE.DoubleSide }), tufts = [], turves = [];
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2 + rnd() * .1, cx = Math.cos(a) > 0 ? .78 : -.78, rr = 1.03 + rnd() * .11; tufts.push([cx + rr * Math.cos(a) * .98, .0, rr * Math.sin(a) * .94, .6 + rnd() * .7]); }
    for (const [x, z, ry] of [[-1.55, .72, .3], [-1.15, 1.02, -.5], [1.42, .86, .9], [1.70, -.30, -.2], [.35, -1.10, 1.3], [-.55, 1.10, .1]]) { const y = Math.max(0, heightAt(x, z)); turves.push([x, y, z, ry]); }
    const up = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion();
    turves.forEach(([x, y, z, ry], i) => { const tg = new THREE.BoxGeometry(.33, .09, .23, 14, 3, 10), p = tg.attributes.position, uv = tg.attributes.uv, flat = Array.from({ length: p.count }, (_, j) => Math.abs(tg.attributes.normal.getY(j)) > .5);
      for (let j = 0; j < p.count; j++) { const px = p.getX(j), py = p.getY(j), pz = p.getZ(j), n = Math.sin(px * 27 + pz * 19 + i) * Math.cos(pz * 33 - px * 13 + i * 2), m = Math.sin(px * 23 - pz * 31 + 2 + i), ed = Math.min(1, Math.hypot(px / .165, pz / .115));
        const thick = py < 0 ? py * (1 + .55 * Math.sin(px * 17 + i * 3) + .35 * m - .5 * ed * ed) : py * (1 - .35 * ed * ed) + .012 * n;
        p.setXYZ(j, px * (1 + .10 * n - .09 * m * ed) + .006 * Math.sin(py * 190 + pz * 40), thick, pz * (1 - .11 * n + .09 * m * ed) + .006 * Math.sin(py * 170 + px * 50)); if (flat[j]) uv.setXY(j, px * 2.2, pz * 2.2); else uv.setXY(j, (px + pz) * 1.4, py * 1.4); }
      tg.computeVertexNormals();
      const t = new THREE.Group(), side = new THREE.Mesh(tg, [sodEarth, sodEarth, turf, sodEarth, sodEarth, sodEarth]); side.castShadow = side.receiveShadow = true; t.add(side);
      const gx = (heightAt(x + .12, z) - heightAt(x - .12, z)) / .24, gz = (heightAt(x, z + .12) - heightAt(x, z - .12)) / .24;
      t.quaternion.setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(tilt.setFromEuler(e.set(Math.sin(i * 3) * .16, ry, Math.cos(i * 5) * .14))); t.position.set(x, y + .026, z); t.name = `turf ${i + 1}`;
      // what carries it: the heap. No corner or edge of its underside stands clear of the soil
      let gap = 0; for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const c = new THREE.Vector3(cx * .15, -.030, cz * .10).applyQuaternion(t.quaternion).add(t.position); gap = Math.max(gap, c.y - heightAt(c.x, c.z)); }
      t.position.y -= Math.min(.05, gap); t.updateMatrix(); t.position.y = rise(tg, t.matrix).elements[13]; I.add(t);
      for (let r = 0; r < 26; r++) { const a2 = r / 26 * Math.PI * 2 + rnd() * .2, ox = Math.cos(a2) * .15, oz = Math.sin(a2) * .10, oy = -.026 - rnd() * .014, low = new THREE.Vector3(ox * 1.14, oy, oz * 1.16).applyQuaternion(t.quaternion).add(t.position).y, len = Math.max(.006, Math.min(.03 + rnd() * .06, low + .02));      // no root reaches far under the ground
        const root = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(ox * .9, oy + .012, oz * .9), new THREE.Vector3(ox * 1.10, oy - len * .3, oz * 1.10 + (rnd() - .5) * .02), new THREE.Vector3(ox * 1.14 + (rnd() - .5) * .03, oy - len * .8, oz * 1.16)]), 8, .0022 + rnd() * .0018, 4), rootM); root.castShadow = true; t.add(root); }
      for (let k = 0; k < 15; k++) { const v = new THREE.Vector3((rnd() - .5) * .25, .036, (rnd() - .5) * .16).applyQuaternion(t.quaternion).add(t.position); tufts.push([v.x, v.y, v.z, .40 + rnd() * .45]); } });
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
