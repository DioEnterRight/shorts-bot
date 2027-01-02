// lib_fixture.js: the smallest model the full-model test can be run on (a fixture of tools/lib_film.py smoke, not a library model): a wall cupboard, 40 x 50 x 30 cm, two rooms one over the
// other, one door on a hinge. Origin at the middle of its bottom, front +x.
import * as THREE from 'three';

const W = .4, H = .5, D = .3, T = .015, M = (c, r = .7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
export function build() {
  const group = new THREE.Group(), wood = M('#8a5a33'), pale = M('#d8c6a0'), red = M('#a83226', .4), blue = M('#2f5f8f', .4), tin = M('#a9b0b5', .35); group.name = 'fixture cupboard';
  const add = (name, geo, m, x, y, z, to = group) => { const q = new THREE.Mesh(geo, m); q.name = name; q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; to.add(q); return q; }, B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  add('floor board', B(D, T, W), wood, 0, T / 2, 0); add('top board', B(D, T, W), wood, 0, H - T / 2, 0); add('shelf', B(D - T, T, W - 2 * T), pale, 0, H / 2, 0);
  add('back board', B(T, H - 2 * T, W - 2 * T), pale, -D / 2 + T / 2, H / 2, 0); for (const s of [-1, 1]) add(s < 0 ? 'left side' : 'right side', B(D, H - 2 * T, T), wood, 0, H / 2, s * (W / 2 - T / 2));
  const cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 24), ball = r => new THREE.SphereGeometry(r, 24, 16), lo = T, up = H / 2 + T / 2;
  add('red jar', cyl(.035, .1), red, .02, lo + .05, -.11); add('tin can', cyl(.03, .08), tin, .04, lo + .04, 0); add('blue ball', ball(.04), blue, .02, lo + .04, .11);
  add('blue jar', cyl(.03, .12), blue, .02, up + .06, -.11); add('red ball', ball(.035), red, .04, up + .035, 0); add('pale box', B(.06, .09, .06), pale, .02, up + .045, .11);
  const door = new THREE.Group(); door.name = 'cupboard door'; door.position.set(D / 2 + .002, 0, W / 2); group.add(door);
  add('door leaf', B(T, H, W), wood, T / 2, H / 2, -W / 2, door); add('door pull', ball(.012), tin, T + .01, H / 2, -W + .04, door);
  const set = (p = {}) => { if (p.door != null) door.rotation.y = -110 * Math.PI / 180 * Math.max(0, Math.min(1, p.door)); return api; }, z = W / 2 - T, x = D / 2;
  const room = (name, y0, y1, parts) => ({ name, box: [[-x + T, y0, -z], [x, y1, z]], eye: [.12, (y0 + y1) / 2, 0], parts });
  const api = { group, set, dims: { L: D, W, H }, grips: [], fixed: {}, drawn: {},
    opens: [{ name: 'door', part: 'cupboard door', kind: 'hinge', axis: [0, 1, 0], min: 90, outline: [[x, T, -z], [x, T, z], [x, H - T, z], [x, H - T, -z]], eye: [.7, H / 2, 0], inside: ['red jar', 'tin can', 'blue ball', 'blue jar', 'red ball', 'pale box'],
      motion: 'swing', limits: { deg: [0, 110] }, source: 'A', set: k => set({ door: k }) }],
    sections: [room('lower room', T, H / 2 - T / 2, ['red jar', 'tin can', 'blue ball']), room('upper room', H / 2 + T / 2, H - T, ['blue jar', 'red ball', 'pale box'])],
    walk: { for: .9, legs: [{ name: 'to the open door', keys: [[0, 1.02, .5, -.48, .1, .25, .06, 56], [1.5, .98, .44, -.4, .12, .25, .12, 58], [3, .78, .36, -.14, 0, .23, 0, 46], [4, .68, .3, -.05, 0, .25, 0, 42]] }], at: { door: 1 } } };
  return set({ door: 0 });
}
export async function demo(ctx) { const { showcase } = await import('../world/showcase.js'), A = build(); ctx.scene.add(A.group); return { ...await showcase(ctx, A.group, { front: 'x', state: 'studio', figure: false, strip: [] }), model: A.group, api: A }; }
