// film.js: the FULL-MODEL TEST film of any registered library model (Cons & Coins tests, not a Short; sz/ours/MODEL_STANDARD.md section 7). ?part=<id> loads props/<id>.js, stands it
// on a real place of the pack and plays its own walk (api.walk, lib/walk.js): one camera through every room, every part that works does so while it is in the picture.
// Where it stands is data, the 'film' block of the model's index entry (tools/lib_film.py writes them all to lib_film.json):
//   { set: '<a file of sets/ here>', at: [x, y, z] (the set's own frame; y = height of what it stands on over the ground there), yaw: degrees,
//     state?: { … } (one call of the model's set(): its lamps), fill?: [inside, outside] (a soft light without glint or shadow, for the sides away from the sun) }
// ?bad=shut: nothing opens (tools/walkcheck.mjs --plant shut and the director see that, stagecheck.mjs does not).
// ?bad=drift: the model creeps away while nothing works, ?bad=late: every part works 1.5 s after its declared time: stagecheck must fail the first with 'self-moving', the film itself reports the second.
// ?bad=slip: the model creeps away while a part works, where stagecheck is told to look away: the film itself reports it (a page error), as it does for a drifting model over 3 m.
// ?place=1 (tools/model_lib.py door asks for it): is the place itself right? The camera keeps clear of the set, the model stands on something and nothing of the set stands in it.
//   A fault is a page error, so stagecheck fails. The checks of the model alone (opencheck, walkcheck) cannot see that. Instanced things (grass, leaves) are not measured.
// The film's hash (lib_film.film_sha) is this file, lib/walk.js, timeline.json, the chosen set file and the entry's film block: another place is another film, another model's set is not.
import * as THREE from 'three';
import { place } from './core/cam.js';
import { walker } from './lib/walk.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mat0 = m => Array.isArray(m.material) ? m.material[0] : m.material;

export async function build(ctx) {
  const part = ctx.Q.get('part') || '', bad = ctx.Q.get('bad') || '', f = (await (await fetch('lib_film.json')).json())[part];
  if (!f) { window.READY = true; throw new Error(`lib_test: '${part}' is not registered (tools/lib_film.py check ${part})`); }   // READY: the checks read the error at once instead of waiting for a picture
  const S = await (await import(`./lib_sets/${f.set}.js`)).build(ctx, f), model = await (await import(`./props/${part}.js`)).build(ctx, {}), g = model.group;
  if (!g.parent) ctx.scene.add(g);
  for (const o of model.opens || []) o.set(0); if (f.state) model.set(f.state);
  // it stands on its lowest point; on rails it stands by its own origin (the rail head)
  const s = S.stand(...f.at); g.position.set(0, 0, 0); g.rotation.set(0, (s.ry || 0) + (f.yaw || 0) * Math.PI / 180, s.rz || 0); g.updateMatrixWorld(true);
  const low = S.byOrigin ? 0 : new THREE.Box3().setFromObject(g).min.y; g.position.copy(s.p); g.position.y -= low; g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(V(0, 0, 0)).length(), small = size < 2, W = p => g.localToWorld(p);
  S.light(box.getCenter(V(0, 0, 0)), Math.max(2, size * .75), f);
  const K = walker(THREE, model), cuts = model.walk.legs.slice(1).map(l => l.keys[0][0]), camAt = t => { const c = K.cam(t); return [...W(V(c[0], c[1], c[2])).toArray(), ...W(V(c[3], c[4], c[5])).toArray(), c[6]]; };
  if (ctx.Q.get('place') === '1') for (const e of await placed(ctx, { g, box, small, S, f, K, camAt })) console.error('lib_test place: ' + e);
  // the soft fill: inside a room its first value, outside its second, blended over the last 60 cm before the wall
  const fill = new THREE.HemisphereLight('#dfe9f2', '#b9ab92', 0), [fi, fo] = f.fill || [0, 0], rooms = (model.sections || []).map(q => new THREE.Box3(V(...q.box[0]), V(...q.box[1]))); if (fi || fo) ctx.scene.add(fill);
  const away = t => { const c = K.cam(t), p = V(c[0], c[1], c[2]); return Math.min(1, ...rooms.map(b => b.distanceToPoint(p) / .6)); };
  // stagecheck 'self-moving': a lid that swings moves the middle of its model. Free to move without a hand is only the model and, inside it, the part of an opening, each only while that
  // opening works; whatever else moves still fails. In that time, and all the time for a
  // model over 3 m (stagecheck leaves out what is over 3.5 m), the film itself watches that the model stands where it was put.
  const esc = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), me = esc(g.name), works = (model.opens || []).filter(o => K.starts[o.name] !== undefined);
  const free = !g.name ? [] : works.flatMap(o => [`^${me}$`, `^${esc(o.part)} \\(in ${me}\\)$`].map(n => ({ match: new RegExp(n), t0: K.starts[o.name], t1: K.starts[o.name] + K.len, why: `the full-model test works '${o.name}' by itself` })));
  const p0 = g.position.clone(), q0 = g.quaternion.clone(); let told = false;
  const creep = t => bad === 'drift' ? Math.max(0, t - 2.5) : bad === 'slip' && works.length ? Math.max(0, Math.min(K.len, t - K.starts[works[0].name])) : 0;
  // Nor does stagecheck follow a part named like a mechanism (door, lid, wheel) or see one move in a model that big: outside its time every part of `opens` must stand exactly shut or exactly
  // open, as the walk says. A part that another opening moves too (a coupled one, or one part with two openings) and a soft one that changes only its shape are not measured.
  const parts = (model.opens || []).map(o => ({ o, p: g.getObjectByName(o.part), by: new Set() })).filter(e => e.p), pose = p => [p.position.clone(), p.quaternion.clone()], same = (a, b) => a[0].distanceTo(b[0]) < .001 && a[1].angleTo(b[1]) < .004;
  for (const e of parts) { e.o.set(0); const was = parts.map(q => pose(q.p)); e.at = [pose(e.p)]; e.o.set(1); e.at.push(pose(e.p)); parts.forEach((q, i) => { if (q !== e && !same(pose(q.p), was[i])) q.by.add(e); }); e.o.set(0); }
  const timed = t => { if (told) return; const k = K.k(t); for (const e of parts) { const v = k[e.o.name]; if (e.by.size || (v > 0 && v < 1) || same(pose(e.p), e.at[v])) continue; told = true; console.error(`lib_test: '${e.o.part}' is not where the walk has it at ${t.toFixed(2)} s: it moves outside its time`); return; } };
  const stands = t => { if (told || !(size > 3 || free.some(e => t >= e.t0 - .1 && t <= e.t1 + .1)) || (g.position.distanceTo(p0) < .001 && g.quaternion.angleTo(q0) < .001)) return; told = true; console.error(`lib_test: the model itself moves at ${t.toFixed(2)} s`); };
  return { dur: K.dur, camAt, cuts, noDof: [], model, staging: { establish: 1, free }, subjects: () => [],
    update(ts, tc) { if (bad === 'drift' || bad === 'slip') g.position.x = p0.x + .3 * creep(tc); const c = camAt(ts); place(ctx, c); S.update?.(tc); if (bad !== 'shut') K.apply(bad === 'late' ? tc - 1.5 : tc); stands(tc); if (bad !== 'shut') timed(tc); fill.intensity = fi + (fo - fi) * away(ts);
      ctx.setFocus(Math.max(small ? .2 : .4, V(c[0], c[1], c[2]).distanceTo(V(c[3], c[4], c[5]))), { max: small ? 1.4 : 1.2 }); } };
}

// what is wrong with the place, in words (nothing = right)
async function placed(ctx, { g, box, small, S, f, K, camAt }) {
  let bvh = null; try { bvh = await import('/node_modules/three-mesh-bvh/build/index.module.js'); } catch {}
  ctx.scene.updateMatrixWorld(true); const out = [], NEAR = small ? .025 : .05, path = []; for (let t = 0; t <= K.dur + 1e-6; t += .05) { const c = camAt(t); path.push([t, V(c[0], c[1], c[2]), K.leg(t)]); }
  const reach = box.clone(); for (const p of path) reach.expandByPoint(p[1]); reach.expandByScalar(1);
  const solid = []; ctx.scene.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.geometry?.attributes?.position) return; for (let q = m; q; q = q.parent) if (q === g || !q.visible) return;
    const a = mat0(m); if (!a || a.visible === false || a.depthWrite === false || (a.transparent && (a.opacity ?? 1) < .7) || !new THREE.Box3().setFromObject(m).intersectsBox(reach)) return;
    if (bvh && m.geometry.attributes.position.count > 300) { m.geometry.boundsTree ||= new bvh.MeshBVH(m.geometry); m.raycast = bvh.acceleratedRaycast; } solid.push(m); });
  const side = new Map(solid.map(m => [mat0(m), mat0(m).side])); for (const a of side.keys()) a.side = THREE.DoubleSide;
  const rc = new THREE.Raycaster(), hit = (a, d, far) => { rc.set(a, d); rc.near = 0; rc.far = far; return rc.intersectObjects(solid, false)[0]; }, name = h => { for (let q = h.object; q; q = q.parent) if (q.name) return q.name; return 'the set'; };
  if (!solid.length) out.push('no solid thing of the set near the model: a bare stage');
  // the camera: never through the set, never within reach of it
  const ball = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => V(...a)), near = [];
  path.forEach(([t, p, leg], i) => { let h = null; if (i && path[i - 1][2] === leg) { const d = p.clone().sub(path[i - 1][1]), l = d.length(); if (l > 1e-5) h = hit(path[i - 1][1], d.normalize(), l); }
    for (const d of ball) h ||= hit(p, d, NEAR); if (h) near.push(`${t.toFixed(2)} s ${name(h)}`); else if (S.ground && p.y < S.ground(p.x, p.z) + NEAR) near.push(`${t.toFixed(2)} s under the ground`); });
  if (near.length) out.push(`the camera touches the set at ${near.length} moments: ${near.slice(0, 5).join('; ')}`);
  // the model: on something (its highest support is within 3 cm of its lowest point; a small one indoors 1 cm: a plate on the table is no support), and nothing of the set inside it
  if (!S.byOrigin && !(f.at[1] < 0)) { const y = box.min.y + .15, d = []; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const h = hit(V(box.min.x + (box.max.x - box.min.x) * i / 10, y, box.min.z + (box.max.z - box.min.z) * j / 10), V(0, -1, 0), 2); if (h) d.push(h.distance - .15); }
    const gap = d.length ? Math.min(...d) : 9; if (Math.abs(gap) > (small && !S.ground ? .01 : .03)) out.push(gap > 0 ? `the model hangs ${gap === 9 ? 'over nothing' : (gap * 100).toFixed(0) + ' cm over what is below it'}` : `the model is sunk ${(-gap * 100).toFixed(0)} cm into what is below it`); }
  const mid = box.getCenter(V(0, 0, 0)), v = V(0, 0, 0), in_ = {}; g.traverse(m => { const P = m.isMesh && !m.isInstancedMesh && m.geometry?.attributes?.position; if (!P) return; for (let i = 0, n = Math.max(1, Math.floor(P.count / 12)); i < P.count; i += n) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); const d = v.clone().sub(mid), l = d.length() - .06; if (l <= 0) continue; const h = hit(mid, d.normalize(), l); if (h && h.point.y > box.min.y + .05) in_[name(h)] = (in_[name(h)] || 0) + 1; } });
  const most = Object.entries(in_).sort((a, b) => b[1] - a[1])[0]; if (most && most[1] > 2) out.push(`${most[0]} stands inside the model`);
  for (const [a, s] of side) a.side = s; return out;
}
