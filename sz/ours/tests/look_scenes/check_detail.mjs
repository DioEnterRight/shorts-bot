// Pure geometry and time checks. Run with node from anywhere in a prepared sz/ws checkout.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
const ws = new URL('../../../ws/', import.meta.url);
const three = createRequire(new URL('package.json', ws))('three');
const rig = await import(new URL('engine/cast/figure.js', ws));
const load = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const source = load('./detail.js').replace("'three'", JSON.stringify(new URL('node_modules/three/build/three.module.js', ws).href));
const { direct } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const crate = () => {
  const g = new three.Group();
  g.add(new three.Group(), new three.Group(), new three.Group());
  g.children[2].position.y = .52;
  return g;
};
for (const r of JSON.parse(load('./handover_scenes.json'))) {
  const sc = r.script.scene, g = new three.Group(), c1 = crate(), c2 = crate();
  assert.equal(sc.detail, r.slug);
  assert.equal(sc.lines.length, 4);
  assert(sc.lines.every(s => s.split(' ').length >= 8 && s.split(' ').length <= 10));
  const take = direct(sc, g, c1, c2, rig);
  const W = { dir: (x,y,z) => new three.Vector3(x,y,z) };
  const wide = [1,2,3,0,1,0,45], eye = new three.Vector3();
  assert.deepEqual(take.camera(wide, .2, W, 1), wide);
  assert(take.camera(wide, 1, W, 1)[6] < wide[6]);
  assert.equal(take.camera(wide, 1, W, -1)[5], -take.camera(wide, 1, W, 1)[5]);
  const poseAt = dt => {
    const a = { E: rig.expr('calm') }, b = { E: rig.expr('calm') };
    take.act(a, b, dt, eye);
    if (dt >= .4) assert(a.lookAt === eye && b.lookAt === eye);
    const box = new three.Box3().setFromObject(g, true);
    assert(box.max.y < -.03 && box.min.y > -.395, r.slug);
    const nodes = [];
    g.traverse(p => nodes.push([...p.matrixWorld.elements, p.material?.emissiveIntensity ?? 0]));
    assert(nodes.flat().every(Number.isFinite));
    return [a.E, b.E, nodes];
  };
  const f = poseAt(.36);
  for (let i=-60; i<=60; ++i) poseAt(i/30);
  assert.deepEqual(poseAt(.36), f);
  assert.notDeepEqual(poseAt(.9)[1], poseAt(-1)[1]);
  console.log(r.slug, f[2].length, 'detail nodes. Bounds, focus target, lens, expressions and seek checks passed.');
}
