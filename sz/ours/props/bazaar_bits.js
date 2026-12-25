// props/bazaar_bits.js (Cons & Coins, on the Segment Zero engine): what the four hand props of the bazaar people share: the ink line round a part (as on the drawn cast), a flat
// strip of metal or paper along a curve, and the sheet of a held thing (alone from three sides, then in its owner's hand: whole figure and close).
// Every single thing is a module of its own with a demo: barber_scissors, barber_comb, steel_tongs, samosa, samosa_tongs, samosa_plate, note_fold, play_note, shop_slate, chalk_stick. No lettering anywhere.
import * as M from '../kit/mat.js';
const { THREE } = M;
export const INK = '#1d1722', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inkM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
// a shell w metres out, seen from inside only; corners that share a place share one direction, so the shell stays closed
export function inked(geo, w) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || V(); v.add(V(n.getX(i), n.getY(i), n.getZ(i))); sum.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).clone().normalize(); p.setXYZ(i, p.getX(i) + v.x * w, p.getY(i) + v.y * w, p.getZ(i) + v.z * w); }
  return g;
}
export function part(par, geo, mat, line = .0028) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); if (line) par.add(new THREE.Mesh(inked(geo, line), inkM)); return m; }
// a flat strip along points [x, y, z]: w wide along `across` (a unit vector, or one per point), t thick; closed solid with flat sides
export function strip(pts, w, t, across) {
  const P = pts.map(p => V(...p)), n = P.length, pos = [], idx = [], W = i => (typeof w === 'function' ? w(i / (n - 1)) : w) / 2;
  P.forEach((p, i) => { const d = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), a = V(...across).normalize(), k = V().crossVectors(a, d).normalize();
    for (const [s, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const v = p.clone().addScaledVector(a, s * W(i)).addScaledVector(k, q * t / 2); pos.push(v.x, v.y, v.z); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
  idx.push(0, 1, 2, 0, 2, 3); const e = (n - 1) * 4; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
// how far the eye stands so that a box w wide and h high fills most of the tall frame (fov 24)
const fit = (w, h) => 1.25 * Math.max(h, w / .5625) / (2 * Math.tan(12 * Math.PI / 180));
// five stills: the prop alone (front, three-quarter, side), its owner holding it (whole figure), the grip close up
//   o: { who (a key of cast/cast_in.js), look (height of its middle over the grip), turn (its turn about Y in the hand), roll (then about its own length: the flat side to the viewer), at [out, up, forward] of the grip }
export async function sheet(ctx, build, o) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const R6 = await import('../cast/figure.js'), { CAST_IN, CAST_OPEN, exOf } = await import('../cast/cast_in.js'), def = { ...CAST_IN, ...CAST_OPEN }[ctx.Q.get('who') || o.who];
  const lone = build(ctx), held = build(ctx), man = R6.make(ctx, def), [out, up, fwd] = o.at || [.42, .94, .2], q = V(out, up, fwd), a = V(1, 0, 0); ctx.scene.add(lone.group, held.group);
  ctx.scene.add(lone.group); lone.group.position.y = .34; held.group.position.copy(q); held.group.rotation.set(0, o.turn ?? -Math.PI / 2, 0); if (o.roll) held.group.rotateZ(o.roll);
  const arm = { bar: { a: q.clone().addScaledVector(a, -.07), b: q.clone().addScaledVector(a, .07) }, p: q, kind: 'grip', pole: V(.9, -.6, -.35) };
  const bb = new THREE.Box3().setFromObject(lone.group), sz = bb.getSize(V()), cc = bb.getCenter(V()), mid = cc.y - .34, D = fit(Math.max(sz.x, sz.z), sz.y);
  const turn = a => { lone.group.rotation.y = a; lone.group.position.set(-cc.x * Math.cos(a) - cc.z * Math.sin(a), .34, cc.x * Math.sin(a) - cc.z * Math.cos(a)); };   // it turns about its own middle
  return { dur: 5, model: lone.group, api: lone, update(t) { const k = Math.min(4, Math.floor(t + 1e-6)), fig = k > 2; lone.group.visible = !fig; held.group.visible = fig;
    if (k === 3) ctx.setCam([0, 1.15, 6.6], [0, .95, 0], 24); else if (k === 4) ctx.setCam([q.x, q.y + .12, 2.1], [q.x - .04, q.y + (o.look || 0) * .6, q.z], 24);   // (the camera first: the figure is drawn for it)
    man.draw(fig ? { ...R6.stand(man.G, [0, 0, 0], Math.PI / 2, t, { seed: 2 }), hands: { L: arm, R: { a: [.04, .4, -.8] } }, E: R6.expr(exOf(def, 'smile', R6.EX)) } : { on: false }, { t });
    if (fig) { ctx.setFocus(k === 3 ? 6 : 2, { max: 0 }); return; }
    turn(Math.PI / 2 + [0, -.65, -Math.PI / 2][k]); const y = .34 + mid; ctx.setCam([0, y + D * (o.high ?? .28), D], [0, y, 0], 24); ctx.setFocus(D, { max: 0 }); } };
}
// three stills of a thing alone, standing on the ground of the studio (front, three-quarter, side). o: { high (how high the eye stands, share of its distance) }
export async function loose(ctx, build, o = {}) {
  await (await import('../world/studio.js')).build(ctx, { size: 1.2, color: '#cdc4b8' }); const P = build(ctx), box = new THREE.Box3().setFromObject(P.group), y0 = -box.min.y, mid = (box.max.y - box.min.y) / 2, D = fit(Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z), box.max.y - box.min.y); const cc = box.getCenter(V()), turn = a => { P.group.rotation.y = a; P.group.position.set(-cc.x * Math.cos(a) - cc.z * Math.sin(a), y0, cc.x * Math.sin(a) - cc.z * Math.cos(a)); }; ctx.scene.add(P.group);
  return { dur: 3, model: P.group, api: P, update(t) { const k = Math.min(2, Math.floor(t + 1e-6)); turn([Math.PI / 2, .7, 0][k]); ctx.setCam([0, mid + D * (o.high ?? .38), D], [0, mid, 0], 24); ctx.setFocus(D, { max: 0 }); } };
}
