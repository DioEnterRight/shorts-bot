// props/in_hats.js (Cons & Coins, on the Segment Zero engine): the three hats of cast/in_topi.js, in_himachali.js and in_farmer.js as things of their own, so that a
// hat comes off and is held: a white cotton topi (a boat cap with its folded band and top crease), a flat wool Himachali cap with its woven band across the front,
// a wide bamboo field hat. Each is hollow (a wall with a thickness, a darker lining), with an ink line round it as on the drawn cast, and the same size and colours
// as the hat drawn on the head (the mkHat numbers times the head's radius). No lettering, no brand, no emblem.
// Frame as props/br_handlamp.js: metres, Y up, origin = the grip: the top of the rim (the fist closes there), the rim across the closed fist (Z), the hat hanging
// from the hand with its opening toward the holder's forward (+X). The part named 'handle' is the stretch of rim under the fist, 3 cm of the hat's edge deep.
//   topiCap(ctx) / himachaliCap(ctx) / farmerHat(ctx) → { group, grips, opens, set({ flat: 0..1 }) }: 0 = hanging from the hand, 1 = level, as worn
//   (props/topi_cap.js, himachali_cap.js and farmer_hat.js give each as `build(ctx)`, for films and tests/cast_fixture ?prop=).
// demo(ctx): ?m=props/in_hats&who=topi|himachali|farmer — the man with the hat on beside the same man holding it; the grip close up; the hat alone, three ways.
import * as M from '../kit/mat.js';
const { THREE } = M;
const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEAD = .26, INK = '#1d1722';
const cloth = (color, map, rough = .92) => new THREE.MeshStandardMaterial({ color, map, roughness: rough, side: THREE.DoubleSide });
const inkM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// a lathed skin between two angles (phi = PI / 2 is +X, the side the hand takes); uv: u = the angle all round, so a weave does not slide between the pieces
function skin(profile, p0 = 0, p1 = TAU) {
  const n = Math.max(3, Math.round(64 * (p1 - p0) / TAU)), g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n, p0, p1 - p0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (p0 + uv.getX(i) * (p1 - p0)) / TAU);
  return g;
}
// frame: the hat is built as worn (its axis +Y, the rim at y = 0, the front +Z) and hung by the rim point on +X
function hang(name, rim, hold = PI / 2) {
  const group = new THREE.Group(); group.name = name; const hat = new THREE.Group(); hat.name = `${name} hat`; group.add(hat);
  const handle = new THREE.Group(); handle.name = 'handle'; const rest = new THREE.Group(); rest.name = `${name} crown`; hat.add(rest, handle);
  const add = (par, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const set = k => { const a = hold * (1 - k); hat.rotation.z = a; hat.position.set(-rim * Math.cos(a), -rim * Math.sin(a), 0); };
  set(0);
  const H = { group, hat, handle, rest, add, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [], set(p = {}) { if (p.flat != null) set(Math.max(0, Math.min(1, +p.flat))); return H; } };
  return H;
}
// a soft cap: outer wall and lining, a rounded edge, the ink line; the edge of the wall under the fist is the handle
function cap(name, { r0, r1, h, dome, t = .009, edge = .03, sector = .46, deep = 1 }, out, lining, edgeMat) {
  const H = hang(name, r0), top = h + r1 * dome, at = PI / 2;
  const curve = (ra, rb, ya, yb, yt) => [[ra, ya], [rb, yb], ...Array.from({ length: 8 }, (_, i) => { const a = (i + 1) / 8 * PI / 2; return [rb * Math.cos(a), yb + (yt - yb) * Math.sin(a)]; })];
  const lerp = (a, b, u) => a + (b - a) * u, re = lerp(r0, r1, edge / h);
  const squash = g => g.scale(1, 1, deep), roll = (p0, p1) => squash(new THREE.TorusGeometry(r0 - t / 2, t / 2 + .0012, 8, Math.max(6, Math.round(64 * (p1 - p0) / TAU)), p1 - p0).rotateX(PI / 2).rotateY(p1 - PI / 2));
  for (const [par, p0, p1, wallFrom, r] of [[H.handle, at - sector, at + sector, 0, r0], [H.rest, at + sector, at - sector + TAU, 0, r0]]) {
    // the edge strip (0 .. edge) belongs to this piece; what is over it belongs to the crown
    H.add(par, squash(skin([[r, wallFrom], [re, edge]], p0, p1)), edgeMat || out);
    H.add(par, squash(skin([[r - t, wallFrom], [re - t, edge]], p0, p1)), lining);
    H.add(par, roll(p0, p1), edgeMat || out);
    H.add(par, squash(skin([[r + .0045, -.004], [re + .0045, edge]], p0, p1)), inkM);
  }
  H.add(H.rest, squash(skin(curve(re, r1, edge, h, top))), out);
  H.add(H.rest, squash(skin(curve(re - t, r1 - t, edge, h - t, top - t))), lining);
  H.add(H.rest, squash(skin(curve(re + .0045, r1 + .0045, edge, h + .002, top + .0045))), inkM);
  H.dims = { r0, r1, h, top, edge, deep };
  return H;
}
export function topiCap() {
  const R = HEAD, r0 = .84 * R, r1 = .76 * R, h = .34 * R, dome = .34;
  const white = cloth('#ebe7da'), band = cloth('#ded8c6'), lin = cloth('#b9b19c');
  const H = cap('topi', { r0, r1, h, dome, deep: 1.1 }, white, lin, band);
  const top = h + r1 * dome, line = cloth('#b7b09c');
  // the folds of a boat cap: the line where the band is turned up, and the crease pressed along the top, front to back
  H.add(H.rest, new THREE.TorusGeometry(r0 - .004, .0022, 6, 72).rotateX(PI / 2).translate(0, .032, 0).scale(1, 1, 1.1), line);
  const crease = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const u = i / 16 * 2 - 1, z = u * r1 * .98; return V(0, h + (top - h) * Math.sqrt(Math.max(0, 1 - u * u)) + .0035, z * 1.1); }));
  H.add(H.rest, new THREE.TubeGeometry(crease, 40, .0046, 8), white);
  H.add(H.rest, new THREE.TubeGeometry(crease, 40, .0014, 6).translate(0, .0042, 0), line);
  return H;
}
export function himachaliCap() {
  const R = HEAD, r0 = .89 * R, r1 = .95 * R, h = .42 * R;
  const grey = cloth('#8d8a84'), edge = cloth('#77746e'), lin = cloth('#4a4743');
  const H = cap('himachali', { r0, r1, h, dome: .04 }, grey, lin, edge);
  // the woven band across the front: red border, a gold ground, red and green diamonds
  const weave = sheet(512, 64, (c, w, hh) => { c.fillStyle = '#c6303b'; c.fillRect(0, 0, w, hh); c.fillStyle = '#f0bc35'; c.fillRect(0, 12, w, hh - 24);
    for (let i = 0; i < 11; i++) { const x = (i + .5) * w / 11; c.beginPath(); c.moveTo(x - 20, hh / 2); c.lineTo(x, 14); c.lineTo(x + 20, hh / 2); c.lineTo(x, hh - 14); c.closePath(); c.fillStyle = i % 2 ? '#1f7a52' : '#c6303b'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
    c.fillStyle = INK; c.fillRect(0, 0, w, 3); c.fillRect(0, hh - 3, w, 3); });
  const y0 = .033, y1 = .082, rat = y => r0 + (r1 - r0) * y / h + .0058, g = new THREE.LatheGeometry([new THREE.Vector2(rat(y0), y0), new THREE.Vector2(rat(y1), y1)], 48, -1.45, 2.9);
  H.add(H.rest, g, cloth('#ffffff', weave, .85));
  H.add(H.rest, new THREE.TorusGeometry(r1 - .006, .0032, 6, 72).rotateX(PI / 2).translate(0, h + .001, 0), edge);   // the seam round the flat top
  return H;
}
export function farmerHat() {
  const R = HEAD, brim = 1.62 * R, r0 = .94 * R, r1 = .3 * R, h = .5 * R, dome = .6, top = h + r1 * dome, t = .011, inner = brim - .018;
  const weave = sheet(1024, 256, (c, w, hh) => { c.fillStyle = '#dcb566'; c.fillRect(0, 0, w, hh);
    c.strokeStyle = 'rgba(110,74,20,.55)'; c.lineWidth = 5; for (let i = 0; i < 56; i++) { const x = i / 56 * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w / 40, hh); c.moveTo(x, 0); c.lineTo(x - w / 40, hh); c.stroke(); }
    c.strokeStyle = 'rgba(150,105,35,.75)'; c.lineWidth = 6; for (let y = 24; y < hh; y += 46) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const straw = cloth('#ffffff', weave), under = cloth('#b08a45'), dark = cloth('#9a7634'), lin = cloth('#7b5d28');
  const H = hang('farmer hat', brim, 1.5), at = PI / 2, sector = .24;
  // the brim: flat, turned up a little at its edge; the last 1.8 cm under the fist is the handle
  const lip = [[inner, .004], [brim - .01, .012], [brim, .02]], down = p => p.map(([r, y]) => [r, y - t]);
  for (const [par, p0, p1] of [[H.handle, at - sector, at + sector], [H.rest, at + sector, at - sector + TAU]]) {
    H.add(par, skin(lip, p0, p1), straw); H.add(par, skin(down(lip), p0, p1), under);
    H.add(par, new THREE.TorusGeometry(brim, .0085, 8, Math.max(8, Math.round(96 * (p1 - p0) / TAU)), p1 - p0).rotateX(PI / 2).rotateY(p1 - PI / 2).translate(0, .016, 0), dark);
    H.add(par, new THREE.TorusGeometry(brim + .003, .011, 8, Math.max(8, Math.round(96 * (p1 - p0) / TAU)), p1 - p0).rotateX(PI / 2).rotateY(p1 - PI / 2).translate(0, .016, 0), inkM);
  }
  H.add(H.rest, skin([[r0, 0], [inner, .004]]), straw); H.add(H.rest, skin([[r0 - t, -t], [inner, .004 - t]]), under);
  const cone = [[r0, 0], [r1, h], [r1 * .75, h + (top - h) * .66], [0, top]];
  H.add(H.rest, skin(cone), straw);
  H.add(H.rest, skin(cone.map(([r, y]) => [Math.max(0, r - t), y - t])), lin);
  H.add(H.rest, skin([[r0 + .005, .006], [r1 + .006, h + .004], [r1 * .75 + .005, h + (top - h) * .66 + .006], [0, top + .007]]), inkM);
  H.add(H.rest, new THREE.TorusGeometry(r0 - .006, .0075, 8, 64).rotateX(PI / 2).translate(0, .004, 0), dark);   // the headband the hat sits on
  H.add(H.rest, new THREE.SphereGeometry(.018, 16, 10).translate(0, top, 0), dark);
  H.dims = { r0, r1, h, top, brim };
  return H;
}
// a hat in a carrying hand (props/topi_cap.js, himachali_cap.js, farmer_hat.js): the same hat turned round, so that its opening looks away from the holder and the crown hangs behind the
// fist (the other way round the crown stood before the fingers), the rim a finger's depth inside the closed fist.
export const carried = (hat, x = .012) => ctx => { const H = hat(ctx), group = new THREE.Group(); group.name = H.group.name; H.group.rotation.y = PI + .22; H.group.position.set(x, -.014, 0); group.add(H.group); return { ...H, group }; };
export const IN_HATS = { topi: topiCap, himachali: himachaliCap, farmer: farmerHat };

export async function demo(ctx) {
  const R6 = await import('../cast/figure.js'), { CAST_OPEN, FORMS, exOf } = await import('../cast/cast_in.js');
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const who = ctx.Q.get('who') || 'topi', on = CAST_OPEN[who], bare = FORMS[`${who}_bare`];
  if (!on || !bare) throw new Error(`in_hats: no hat for ${who}`);
  const a = R6.make(ctx, on), b = R6.make(ctx, bare), H = IN_HATS[who](ctx), lone = IN_HATS[who](ctx); ctx.scene.add(H.group, lone.group);
  const yaw = PI / 2, F = V(0, 0, 1), L = V(1, 0, 0), xa = -.62, xb = .14;
  // the grip: beside the chest, a forearm out from the body, so that the hat hangs clear of it
  const q = V(xb, 0, 0).addScaledVector(L, who === 'farmer' ? .5 : .43).addScaledVector(F, .17).add(V(0, who === 'farmer' ? 1.02 : .98, 0)), yawHat = .62;   // turned so that the outer wall, the band and the crown show, not only the hollow
  H.group.position.copy(q); H.group.rotation.y = yawHat;
  const along = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), H.group.rotation.y);
  const pose = (p, def, x, t, hands) => { const S = R6.stand(p.G, [x, 0, 0], yaw, t, { seed: 2 }); return { ...S, hands, E: R6.expr(exOf(def, 'smile', R6.EX)) }; };
  const arm = { bar: { a: q.clone().addScaledVector(along, -.07), b: q.clone().addScaledVector(along, .07) }, p: q, kind: 'grip', pole: L.clone().multiplyScalar(.9).add(V(0, -.6, 0)).addScaledVector(F, -.35) };
  return { dur: 5, update(t) {
    const k = Math.min(4, Math.floor(t + 1e-6)), held = k < 2;
    a.draw(held ? pose(a, on, xa, t, { L: { a: [.04, .4, -.8] }, R: { a: [.04, .4, -.8] } }) : { on: false }, { t });
    b.draw(held ? pose(b, bare, xb, t, { L: arm, R: { a: [.04, .4, -.8] } }) : { on: false }, { t });
    H.group.visible = held; lone.group.visible = !held;
    if (held) { if (k === 0) ctx.setCam([0, 1.15, 8.2], [0, .93, 0], 24); else ctx.setCam([q.x - .25, 1.15, 3.4], [q.x - .2, q.y - .16, q.z], 24); ctx.setFocus(4, { max: 0 }); }
    else { // alone: level as worn, then seen from under it (the hollow), then as it hangs
      const d = who === 'farmer' ? 4.4 : 2.4; lone.set({ flat: k === 4 ? 0 : 1 }); lone.group.position.set(0, .6, 0); lone.group.rotation.set(0, k === 4 ? .62 : -.6, 0); lone.group.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(lone.group), m = bb.getCenter(V());
      if (k === 3) { lone.group.rotation.set(-2.25, -.4, 0, 'YXZ'); lone.group.updateMatrixWorld(true); new THREE.Box3().setFromObject(lone.group).getCenter(m); }
      ctx.setCam([m.x, m.y + d * .32, m.z + d], [m.x, m.y, m.z], 24); ctx.setFocus(d, { max: 0 }); } } };
}
