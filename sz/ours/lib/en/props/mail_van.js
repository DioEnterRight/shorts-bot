// props/mail_van.js (Cons & Coins, on the Segment Zero engine): a 1960s RAILWAY MAIL VAN with a SLIDING SIDE DOOR on each side and MAIL SACKS inside.
// Made for the staging rule "a prop comes out of a vehicle through an opening that is open" (sz/ours/CONTINUITY.md §2): the doors are real parts that slide
// open along their top rail, the doorway is a real hole in the side wall, the sacks sit on the floor and on racks inside and can be handed out one by one.
// Steel body with a ribbed lower panel, a maroon livery with a cream line and 'ROYAL MAIL'-free fictional lettering ('MAIL'), arched roof with vents, sorting racks
// (pigeon holes) along the far wall, a warm lamp inside at night, bogies like props/coach.js. Clean PBR 3D (kit/mat.js), small bevels, no outlines.
// Units: metres. Local frame as props/coach.js: +X forward, +Y up, y = 0 = top of the rail, van centre at x = 0, track centre z = 0; the +Z side faces the camera.
//   const V = await build(ctx, { livery = 'maroon' | 'green', sacks = 12, text = 'MAIL', parent })  → { group, dims, anchors, sacks, set, doorOpen }
//   V.set({ door = 0..1 (both doors, or { L, R } with R = the +Z side), lit = 0..1, wheel })     door 0 = closed, 1 = open (slides toward -X by DOOR_W)
//   anchors (LOCAL; group.localToWorld for world): doorSill (centre of the +Z doorway on the floor edge), doorSillB (the -Z side), handOut (where a hand inside
//     passes a sack out, 1.0 m above the floor in the +Z doorway), floor (centre of the floor), stack (top of the sack stack behind the +Z door)
//   sacks = [Mesh …] named 'mail sack N', children of the van group; take one out with lib/staging.js track (its first key: { t, rest: world point } = where it lies).
//   doorOpen(i) = the opening share of door i ('R' or 'L'); use with lib/staging.js doorGate(() => V.doorOpen('R'), t) before anything passes.
// demo(ctx): ?m=props/mail_van — t 0–1 closed / door opening (+Z side, three-quarter), 2 open door close, 3 night with the lamp lit.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI;
const BL = 12.4, HL = BL / 2, BW = 2.82, HW = BW / 2, FLOOR = 1.22, WALLT = 3.55, DOOR_W = 1.7, DOOR_H = 2.05, DOOR_X = 1.2, TRKX = 4.6, AXB = 1.05, RW = .46, ZW = L.GAUGE / 2 + .0425;
export const LIVERY = { maroon: { body: '#6e1f24', line: '#e7d7b0', roof: '#2e2b2b', text: 'MAIL' }, green: { body: '#1f5c3a', line: '#e7d7b0', roof: '#2b2f2c', text: 'MAIL' } };

function sackGeo(seed) {   // a canvas mail sack: a soft rounded body, a gathered neck, a tied top
  const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, r = u < .78 ? .21 * Math.sin(Math.min(1, u / .78 * 1.15) * PI * .5 + .25) * (1 - .1 * Math.sin(u * 9 + seed)) : .21 * (1 - (u - .78) / .22 * .78); pts.push(new THREE.Vector2(Math.max(.035, r), u * .62)); }
  const g = new THREE.LatheGeometry(pts, 18); g.scale(1, 1, .82); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + .06 * Math.sin(y * 17 + seed * 3))); p.setY(i, y - .03 * Math.max(0, 1 - y / .2) * Math.cos(p.getX(i) * 8)); }
  g.computeVertexNormals(); return g;
}

export async function build(ctx, o = {}) {
  await Lt.ready();
  const lv = LIVERY[o.livery || 'maroon'], group = new THREE.Group(); group.name = 'mail van'; (o.parent || ctx.scene).add(group);
  const body = M.paint(lv.body, { rough: .3, coat: .8 }), line = M.paint(lv.line, { rough: .35, coat: .6 }), roofM = M.paint(lv.roof, { rough: .62, coat: .2 }), dark = M.paint('#17181c', { rough: .45, coat: .3 }),
    iron = M.iron(.55), steel = M.steel(), wood = M.timber('#7a5634'), canvas = M.paint('#b9a274', { rough: .92, coat: 0 }), canvasD = M.paint('#9c875d', { rough: .95, coat: 0 }), rope = M.paint('#5b4630', { rough: .9, coat: 0 });
  const add = (geo, mat, par = group, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; }, box = (w, h, d, x, y, z, mat, r = .012, par) => add(G.rbox(w, h, d, r).translate(x, y, z), mat, par);
  // ── side walls with the doorway (one board with a hole), ribbed lower panel, cream line, end walls ──
  { const sh = new THREE.Shape(); sh.moveTo(-HL, FLOOR - .12); sh.lineTo(HL, FLOOR - .12); sh.lineTo(HL, WALLT); sh.lineTo(-HL, WALLT); sh.closePath();
    const h = new THREE.Path(); h.moveTo(DOOR_X - DOOR_W / 2, FLOOR); h.lineTo(DOOR_X + DOOR_W / 2, FLOOR); h.lineTo(DOOR_X + DOOR_W / 2, FLOOR + DOOR_H); h.lineTo(DOOR_X - DOOR_W / 2, FLOOR + DOOR_H); h.closePath(); sh.holes.push(h);
    const wg = new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }); for (const s of [-1, 1]) add(wg.clone().translate(0, 0, s > 0 ? HW - .06 : -HW), body);
    for (const s of [-1, 1]) { for (let i = 0; i < 22; i++) { const x = -HL + .35 + i * (BL - .7) / 21; if (Math.abs(x - DOOR_X) < DOOR_W / 2 + .12) continue; box(.05, .62, .025, x, FLOOR + .32, s * (HW + .01), body, .01); }
      box(BL + .02, .05, .02, 0, FLOOR + .9, s * (HW + .014), line, .004); box(BL + .04, .14, .05, 0, FLOOR - .12, s * (HW - .02), dark);
      box(DOOR_W + .5, .06, .07, DOOR_X - DOOR_W * .45, FLOOR + DOOR_H + .12, s * (HW + .05), iron, .01); box(DOOR_W + .5, .04, .05, DOOR_X - DOOR_W * .45, FLOOR - .02, s * (HW + .04), iron, .01); }   // door top rail and bottom guide
    for (const s of [-1, 1]) box(.06, WALLT - FLOOR + .12, BW, s * (HL - .03), (WALLT + FLOOR - .12) / 2, 0, body); }
  // ── lettering on the +Z side (fictional), left of the door ──
  { const cv = Lt.canvas(1024, 160), c = cv.getContext('2d'); Lt.type(c, lv.text, 512, 80, { size: 104, maxW: 980, sp: 40, fill: lv.line, line: 'rgba(0,0,0,.4)', lw: .04 });
    const m = new THREE.MeshStandardMaterial({ map: Lt.tex(cv), transparent: true, roughness: .4 }); const pl = add(new THREE.PlaneGeometry(2.6, .4).translate(-3.6, FLOOR + 1.55, HW + .015), m, group, false); pl.renderOrder = 1; }
  // ── roof: an arc with torpedo vents ──
  { const sh = new THREE.Shape(); sh.moveTo(-HW - .06, 0); sh.quadraticCurveTo(0, .55, HW + .06, 0); sh.lineTo(HW + .06, -.06); sh.quadraticCurveTo(0, .48, -HW - .06, -.06); sh.closePath();
    add(new THREE.ExtrudeGeometry(sh, { depth: BL + .1, bevelEnabled: false, curveSegments: 16 }).rotateY(PI / 2).translate(-HL - .05, WALLT, 0), roofM);
    for (let i = 0; i < 5; i++) { const v = add(new THREE.CylinderGeometry(.09, .11, .2, 12).translate(-HL + 1.6 + i * 2.3, WALLT + .58, 0), dark); v.castShadow = false; } }
  // ── the doors: one panel per side in its own group (slides along -X), a window and a handle ──
  const doors = {};
  for (const [k, s] of [['R', 1], ['L', -1]]) { const d = new THREE.Group(); d.name = `mail van door ${k}`; d.position.set(DOOR_X, FLOOR, s * (HW + .045)); group.add(d);
    box(DOOR_W + .04, DOOR_H + .04, .04, 0, DOOR_H / 2, 0, body, .012, d); for (let i = 0; i < 6; i++) box(.05, .62, .02, -DOOR_W / 2 + .2 + i * (DOOR_W - .4) / 5, .32, s * .025, body, .01, d);
    box(.6, .42, .02, 0, DOOR_H * .72, s * .025, dark, .02, d); box(.05, .34, .05, DOOR_W / 2 - .14, DOOR_H * .45, s * .04, steel, .015, d);
    for (const dx of [-DOOR_W * .38, DOOR_W * .38]) { const w = add(new THREE.CylinderGeometry(.05, .05, .04, 12).rotateX(PI / 2).translate(dx, DOOR_H + .12, 0), iron, d); w.castShadow = false; }
    doors[k] = d; }
  // ── inside: floor, sorting racks along the far wall, a lamp, sacks on the floor behind the +Z door and on the racks ──
  box(BL - .12, .08, BW - .12, 0, FLOOR - .04, 0, wood);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) box(.04, .4, .42, -HL + 1.0 + i * .5, FLOOR + 1.16 + j * .42, -HW + .3, wood, .006);   // pigeon holes, below the roof
  for (let j = 0; j < 4; j++) box(3.6, .03, .44, -HL + 2.75, FLOOR + .95 + j * .42, -HW + .3, wood, .006);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff1c8', emissive: new THREE.Color('#ffd58a'), emissiveIntensity: 0 }); add(new THREE.SphereGeometry(.09, 12, 8).translate(DOOR_X - .3, WALLT - .12, 0), lampM, group, false);
  const lamp = new THREE.PointLight('#ffcf86', 0, 7, 1.6); lamp.position.set(DOOR_X - .3, WALLT - .3, 0); group.add(lamp);
  const sacks = []; const n = o.sacks ?? 12;
  for (let i = 0; i < n; i++) { const g = sackGeo(i * 1.7 + 1), m = add(g, i % 3 ? canvas : canvasD); m.name = `mail sack ${i + 1}`;
    const row = Math.floor(i / 4), col = i % 4; m.position.set(DOOR_X - .66 + col * .44 + (row % 2) * .18, FLOOR, HW - .55 - row * .5); m.rotation.set(0, i * 1.3, (col % 2 ? .05 : -.04));   // one layer on the floor: every sack rests on the floor
    const tie = add(new THREE.TorusGeometry(.045, .012, 6, 12).rotateX(PI / 2).translate(0, .55, 0), rope, m); tie.castShadow = false; sacks.push(m); }
  // ── frame, buffers, bogies (as props/coach.js) ──
  for (const s of [-1, 1]) { box(BL + .4, .22, .14, 0, FLOOR - .22, s * (HW - .3), dark); for (const z of [-.6, .6]) { add(new THREE.CylinderGeometry(.16, .16, .1, 16).rotateZ(PI / 2).translate(s * (HL + .5), .98, z), steel); box(.4, .12, .12, s * (HL + .3), .98, z, iron, .02); } }
  const axles = [];
  for (const tx of [-TRKX, TRKX]) { box(.34, .18, BW - .5, tx, .84, 0, dark); for (const s of [-1, 1]) box(2.6, .24, .1, tx, .5, s * (ZW + .15), dark, .02);
    for (const ax of [-AXB, AXB]) { const a = new THREE.Group(); a.position.set(tx + ax, RW, 0); add(new THREE.CylinderGeometry(.055, .055, 1.6, 8).rotateX(PI / 2), iron, a);
      for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(RW, RW, .11, 28).rotateX(PI / 2).translate(0, 0, s * ZW), dark, a); add(new THREE.TorusGeometry(RW - .012, .028, 8, 32).translate(0, 0, s * (ZW + .03)), steel, a); }
      group.add(a); axles.push(a); } }
  const st = { R: 0, L: 0 };
  const set = (p = {}) => { if (p.door != null) { const d = typeof p.door === 'number' ? { R: p.door, L: p.door } : p.door; for (const k of ['R', 'L']) if (d[k] != null) { st[k] = Math.max(0, Math.min(1, d[k])); doors[k].position.x = DOOR_X - st[k] * DOOR_W; } }
    if (p.lit != null) { lamp.intensity = 9 * p.lit; lampM.emissiveIntensity = 2.5 * p.lit; } if (p.wheel != null) for (const a of axles) a.rotation.z = -p.wheel; return api; };
  const api = { group, sacks, set, doorOpen: k => st[k || 'R'], doors,
    dims: { L: BL, W: BW, floorY: FLOOR, roofTop: WALLT + .55, door: { x: DOOR_X, w: DOOR_W, h: DOOR_H } },
    anchors: { doorSill: new THREE.Vector3(DOOR_X, FLOOR, HW), doorSillB: new THREE.Vector3(DOOR_X, FLOOR, -HW), handOut: new THREE.Vector3(DOOR_X, FLOOR + 1.0, HW - .1),
      floor: new THREE.Vector3(0, FLOOR, 0), stack: new THREE.Vector3(DOOR_X, FLOOR + .7, HW - .9) } };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const V = await build(ctx, { parent: ctx.scene }); V.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true });
  const box = new THREE.Box3().setFromObject(V.group);
  const views = [{ pos: [-7, 2.6, 9], look: [0, 2.0, 0], fov: 44 }, { pos: [-6, 2.4, 8.5], look: [0, 2.0, 0], fov: 44 }, { pos: [2.6, 2.3, 4.6], look: [1.0, 2.0, 0], fov: 42 }, { pos: [-5, 2.4, 8], look: [.5, 2.1, 0], fov: 42, state: 'moon' }];
  const S = await showcase(ctx, V.group, { front: 'x', box, groundY: 0, views });
  return { ...S, update(t) { S.update(t); const i = Math.max(0, Math.min(3, Math.floor(t + 1e-6))); V.set({ door: i === 0 ? 0 : i === 1 ? Math.min(1, (t - 1) * 1.2) : 1, lit: i === 3 ? 1 : 0 }); } };
}
