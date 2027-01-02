// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range_demo.js: asset sheet of sets/desert_range.js (desert test range, observation deck, army base), sky from world/skies.js (desert presets with the mesa backdrop).
// Views (one per second): t 0-1 deckBack at dawn (deck and container against the light), 1-2 turnToBase by day (the base), 2-3 hangarDoor by day, 3-4 container at dawn, doors open,
//   4-5 boomWide 0.6 s after three blasts, 5-6 boomWide 6 s later (smoke, wrecks), 6-7 deckLow at dawn, 7-8 desertWide, 8-9 tankGap, 9-10 gate.
// ?view=<name> pins the camera, ?st=dawn|day the state, ?open=0-1, ?boom=t or tTank,tHangar,tCar (seconds since ignition), ?smoke=0-1; ?fx=0 builds the range without explosions;
//   ?p=1 adds grey placeholder cards on the deck marks and a grey box at the car spot (scale check, before/after only); ?theme=bats = the story preset ('BATS' on the container).
// Run: node tools/render.mjs engine/index.html --q "m=sets/desert_range_demo&s=1&sm=4096&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/desert_range/try
import * as THREE from 'three';
import { build } from './desert_range.js';
import { SKY_OF } from './desert_range_kit.js';

const V = [['deckBack', 'dawn', {}], ['turnToBase', 'day', {}], ['hangarDoor', 'day', {}], ['container', 'dawn', { open: .75 }], ['boomWide', 'day', { boom: .6 }], ['boomWide', 'day', { boom: 6 }],
  ['deckLow', 'dawn', {}], ['desertWide', 'dawn', {}], ['tankGap', 'day', {}], ['gate', 'day', {}]];

export async function demo(ctx) {
  const Q = ctx.Q, r = await build(ctx, { fx: Q.get('fx') !== '0', theme: Q.get('theme') || undefined }), O = r.group.position;
  const S = await ctx.optional('world/skies'), sky = S && S.build ? await S.build(ctx, { preset: 'desert_dawn', backdrop: true, center: [O.x, O.z] }) : null;
  for (const st of ['desert_range_dawn', 'desert_range_day']) { ctx.setState(st, false, true); if (sky) { sky.set(SKY_OF[st]); sky.bake(st); } }
  let cur = ''; const use = st => { if (st === cur) return; cur = st; ctx.setState(st, false, true); if (sky) sky.set(SKY_OF[st]); };
  const cards = [];
  if (Q.get('p') === '1') { const cm = ctx.puppetMaterial(ctx.util.canvasTex(8, 8, (c, w, h) => { c.fillStyle = '#8f8f93'; c.fillRect(0, 0, w, h); }));
    for (const p of r.spots.deckMarks) { const c = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.9), cm); c.position.set(p.x, p.y + .95, p.z); ctx.scene.add(c); cards.push(c); }
    const car = new THREE.Mesh(new THREE.BoxGeometry(2, 1.45, 4.5), new THREE.MeshStandardMaterial({ color: 0x8a8a8c, roughness: .8 })); car.position.set(r.spots.car.x, .725, r.spots.car.z); car.rotation.y = .35; car.castShadow = car.receiveShadow = true; ctx.scene.add(car); }
  const pinV = Q.get('view'), pinS = ['dawn', 'day'].includes(Q.get('st')) ? Q.get('st') : null, bq = Q.has('boom') ? Q.get('boom').split(',').map(Number) : null;
  return { dur: V.length, update(t) {
    const [v, s, q] = V[Math.min(V.length - 1, Math.floor(t + 1e-6))], c = r.cams[pinV && r.cams[pinV] ? pinV : v];
    use('desert_range_' + (pinS || s));
    r.fitShadow(Math.round((c[0] - O.x) * .15 + (c[3] - O.x) * .85), Math.round((c[2] - O.z) * .15 + (c[5] - O.z) * .85));
    ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); cards.forEach(m => ctx.faceCamera(m));
    const b = bq ? (bq.length === 1 ? [bq[0], bq[0], bq[0]] : bq) : q.boom !== undefined ? [q.boom, q.boom, q.boom] : [-1, -1, -1];
    r.set({ open: Q.has('open') ? +Q.get('open') : q.open || 0, boom: b, smoke: Q.has('smoke') ? +Q.get('smoke') : 1 }); r.update(t); sky && sky.update(t);
  } };
}
