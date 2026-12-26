// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room_demo.js: asset sheet of sets/war_room.js (1940s war room with the city model). State 'war_room' (interior, ctx.setState('war_room', true)).
// Views (one per second, model state: day, napkin sketched and stamped): t 0-1 mapSE (overview across the table), 1-2 mapWhole (the whole model), 2-3 napkin (macro), 3-4 officers (reverse corner),
//   4-5 mapTop, 5-6 visitor. Then the model states on mapWhole: 6-7 night, 7-8 sunrise with bats, 8-9 alarm, 9-10 calm, 10-11 sketch half drawn and the stamp in the air.
// ?view=<name> pins one camera; ?st=day|night|sunrise|alarm|calm|bats pins one model state; ?p=1 adds grey placeholder cards at the visitor and officer marks (scale check only); ?theme=bats = the story preset (before/after renders).
// Run: node tools/render.mjs engine/index.html --q "m=sets/war_room_demo&s=1&sm=4096&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/war_room/try
import * as THREE from 'three';
import { build } from './war_room.js';

const PRE = { day: { sketch: 1, stamp: 1 }, night: { night: 1 }, sunrise: { night: .5, bats: .42 }, alarm: { bats: 1, alarm: 1 }, calm: { calm: 1, sketch: 1, stamp: 1 }, half: { sketch: .55, stamp: .3 }, bats: { bats: 1 } };
const TOUR = ['night', 'sunrise', 'alarm', 'calm', 'half'];

export async function demo(ctx) {
  const Q = ctx.Q, room = await build(ctx, { theme: Q.get('theme') || undefined });
  ctx.setState('war_room', true); room.fitShadow();
  const cards = [];
  if (Q.get('p') === '1') { const cm = ctx.puppetMaterial(ctx.util.canvasTex(8, 8, (c, w, h) => { c.fillStyle = '#8f8f93'; c.fillRect(0, 0, w, h); }));
    for (const p of [room.spots.visitor, ...room.spots.officers]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.9), cm); m.position.set(p.x, .95, p.z); ctx.scene.add(m); cards.push(m); } }
  const names = ['mapSE', 'mapWhole', 'napkin', 'officers', 'mapTop', 'visitor'], pin = Q.get('view'), stPin = PRE[Q.get('st')] ? Q.get('st') : null;
  return { dur: names.length + TOUR.length, update(t) {
    const i = Math.floor(t + 1e-6), tour = i >= names.length ? TOUR[Math.min(TOUR.length - 1, i - names.length)] : null;
    room.set({ night: 0, bats: 0, alarm: 0, sketch: 0, stamp: 0, calm: 0, ...PRE[stPin || tour || 'day'] });
    const c = room.cams[pin && room.cams[pin] ? pin : tour ? 'mapWhole' : names[Math.min(names.length - 1, i)]];
    ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); for (const m of cards) ctx.faceCamera(m); room.update(t);
  } };
}
