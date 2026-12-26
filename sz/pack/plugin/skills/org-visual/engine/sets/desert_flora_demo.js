// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_flora_demo.js: asset sheet of sets/desert_flora.js (desert plants, dry grass, dust) in its place: the desert cave set (sets/desert_cave.js) at dusk, sky from world/skies.js.
// Views (one per second, backlight toward the low sun): t 0-1 plants and grass along the path, 1-2 the first hand-placed yucca, 2-3 the first prickly pear, 3-4 the first agave, 4-5 the first ocotillo.
// ?st=dusk|dawn|night picks the cave light state. Run: node tools/render.mjs engine/index.html --q "m=sets/desert_flora_demo&s=1&sm=4096&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/desert_flora/try
import { build as buildCave } from './desert_cave.js';
import { build } from './desert_flora.js';
import { SKY_OF } from './desert_cave_layout.js';

export async function demo(ctx) {
  const Q = ctx.Q, cave = await buildCave(ctx), O = cave.group.position, fl = await build(ctx, { cave, origin: O.toArray() });
  const st = 'desert_cave_' + (['dusk', 'dawn', 'night'].includes(Q.get('st')) ? Q.get('st') : 'dusk');
  const S = await ctx.optional('world/skies'), sky = S && S.build ? await S.build(ctx, { preset: SKY_OF[st], backdrop: true, center: [O.x, O.z] }) : null;
  ctx.setState(st, false, true); if (sky) { sky.set(SKY_OF[st]); sky.bake(st); } cave.fitShadow(0, 0);
  // close views of the first hand-placed plant of a kind: camera north of it (looking south into the low sun), 2-3 plant heights away
  const near = kind => { const h = fl.spots.hero.find(p => p.kind === kind) || fl.spots.hero[0], d = Math.max(1.6, h.h * 1.6);
    return [O.x + h.x + d * .45, O.y + h.y + Math.max(.9, h.h * .8), O.z + h.z - d, O.x + h.x, O.y + h.y + h.h * .45, O.z + h.z, 44]; };
  const V = [[O.x + 3.6, O.y + 1.3, O.z - 4.5, O.x + 1.6, O.y + .5, O.z + 4, 50], near('yuccaA'), near('pear'), near('agave'), near('ocotillo')];
  return { dur: V.length, update(t) { const c = V[Math.min(V.length - 1, Math.floor(t + 1e-6))]; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); cave.update(t); fl.update(t); sky && sky.update(t); } };
}
