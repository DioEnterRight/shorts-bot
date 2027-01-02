// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave_demo.js: asset sheet of sets/desert_cave.js, dressed with sets/desert_flora.js, sky from world/skies.js (desert presets with the far mesa backdrop; plain fallback without it).
// Views (one per second, state desert_cave_dusk): t 0-1 wide (mouth, massif, path, shack), 1-2 path (from the cave toward the mark, backlight), 2-3 shack (door, lantern), 3-4 tunnel (out through the arch).
//   Then 4-5 wide at night, 5-6 path at dawn, 6-7 path before dawn. ?st=dusk|night|predawn|dawn pins the state, ?view=<name> the camera; ?noflora=1 without plants; ?sky=0 no sky library, ?bd=0 no mesa backdrop;
//   ?p=1 adds a grey placeholder card at the hero mark (scale check, before/after only).
// Run: node tools/render.mjs engine/index.html --q "m=sets/desert_cave_demo&s=1&sm=4096&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/desert_cave/try
import * as THREE from 'three';
import { build } from './desert_cave.js';
import { SKY_OF } from './desert_cave_layout.js';

export async function demo(ctx) {
  const Q = ctx.Q, cave = await build(ctx), O = cave.group.position;
  const fl = Q.get('noflora') === '1' ? null : await (await import('./desert_flora.js')).build(ctx, { cave, origin: O.toArray() });
  const S = Q.get('sky') === '0' ? null : await ctx.optional('world/skies'), sky = S && S.build ? await S.build(ctx, { preset: 'desert_dusk', backdrop: Q.get('bd') !== '0', center: [O.x, O.z] }) : null;
  const ST = ['desert_cave_dusk', 'desert_cave_night', 'desert_cave_predawn', 'desert_cave_dawn'];
  for (const st of ST) { ctx.setState(st, false, true); if (sky) { sky.set(SKY_OF[st]); sky.bake(st); } }   // bake each preset's sky light under the cave state's name
  let cur = '';
  const use = st => { if (st === cur) return; cur = st; ctx.setState(st, false, true); if (sky) sky.set(SKY_OF[st]); };
  let card = null;
  if (Q.get('p') === '1') { const tex = ctx.util.canvasTex(120, 380, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#b9b9b9'; g.beginPath(); g.arc(w / 2, 62, 56, 0, 7); g.fill(); g.fillRect(w / 2 - 26, 110, 52, 270); });
    card = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.9), ctx.puppetMaterial(tex)); card.position.copy(cave.spots.mark).add(new THREE.Vector3(0, .95, 0)); ctx.scene.add(card); }
  const V = [['wide', 'dusk'], ['path', 'dusk'], ['shack', 'dusk'], ['tunnel', 'dusk'], ['wide', 'night'], ['path', 'dawn'], ['path', 'predawn']];
  const pinSt = ST.includes('desert_cave_' + Q.get('st')) ? 'desert_cave_' + Q.get('st') : null, pinV = Q.get('view');
  return { dur: V.length, update(t) {
    const [v, s] = V[Math.min(V.length - 1, Math.floor(t + 1e-6))], name = pinV && cave.cams[pinV] ? pinV : v;
    use(pinSt || 'desert_cave_' + s); cave.fitShadow(0, name === 'wide' || name === 'tunnel' ? -6 : 0);
    const c = cave.cams[name]; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); if (card) ctx.faceCamera(card);
    cave.update(t); fl && fl.update(t); sky && sky.update(t);
  } };
}
