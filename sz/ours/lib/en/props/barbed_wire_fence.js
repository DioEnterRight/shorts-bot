// props/barbed_wire_fence.js (Cons & Coins, on the Segment Zero engine): the barbed wire fence of a German prisoner of war camp of the Second World War, the type
// round each compound of Stalag Luft III at Sagan (1942-45): tall timber posts, level strands of twisted wire with long barbs, a few upright wires tied across them,
// and the top turned in over the prisoners' side. Replaces blend/fence_barbed (16 placements: reel_pow_camp, reel_border_road).
// Facts: two such fences 10 ft (3.05 m) high and 5 ft (1.52 m) apart round each compound, coiled wire between them (US report of 1 November 1945, b24.net/powStalag3.htm,
// read 2026-12-23). The wire: a twisted core of square section with long barbs (Doyle and others, 'Stalag Luft III: the archaeology of an escaper's camp', read only
// as a search summary 2026-12-23). Level and upright rows and an overhang turned inwards: a book description read only as a search summary. Wire gauge 12.5 = 2.51 mm,
// strands under 'tremendous tension' (Wikipedia 'Barbed wire', read 2026-12-23).
// [A] = assumed, no source gives it: strand heights and spacing, post size and spacing, the arm's length and angle, barb length and spacing, the upright wires' spacing,
// the colours. The wire is drawn about 8 mm across, three times the real 2.5 mm [A], so that it does not break up into shimmer in a film frame.
// Nothing moves: posts are dug in, wires are stapled tight. No gate and no cut-strand state: no source read says how this fence had either.
// One row only; for the camp's double fence build a second one 1.52 m behind (dims.rowGap).
// Units: metres, Y up. Origin = the middle of the run on the ground; the run lies along X, the prisoners' side (the overhang) is +Z.
//   const F = build(ctx, { length = 5, h = 3.05, strands = 11, overhang = true, ground = (x, z) => 0, endPost = true, seed = 1 }) → { group, dims, anchors, set, grips, opens, sections, fixed, drawn, walk }
//   ground: the height of the earth at (x, z) in the model's frame; posts stand on it, strands run tight from post to post and rest on it where it rises between them.
//   endPost: false leaves out the post at +X, so that the next panel's first post closes this one (panels tile at `length`).
// demo(ctx): ?m=props/barbed_wire_fence — world/showcase.js sheet, then close-ups of the wire and a run over uneven ground.
// Library tags, size, poly count and proof: sz/ours/models/proof/barbed_wire_fence/.
import * as M from '../kit/mat.js';
const { THREE, G, rng } = M;
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

const SINK = .2, POST = .14, POST_GAP = 2.5, ARM = .5, ARM_A = PI / 4, WIRE = .0042, STEP = .055, BARB_GAP = .125, BARB = .027;

// triangles collected into one mesh: flat faces, one colour a piece
class Soup {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) { this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b); }
  mesh(mat, name, par) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; par.add(m); return m;
  }
}
// a square wire from a to b whose corners turn as it runs: the twist. lift(p) keeps it on top of the earth
function wire(S, a, b, col, phase, lift, r = WIRE) {
  const d = b.clone().sub(a), len = d.length(), n = Math.max(1, Math.round(len / STEP)), t = d.clone().normalize();
  const e1 = V().crossVectors(t, Math.abs(t.y) > .9 ? V(1) : UP).normalize(), e2 = V().crossVectors(t, e1);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const c = a.clone().addScaledVector(d, i / n); if (lift) lift(c);
    const ring = [0, 1, 2, 3].map(k => { const q = phase + i * PI / 4 + k * PI / 2; return c.clone().addScaledVector(e1, Math.cos(q) * r).addScaledVector(e2, Math.sin(q) * r); });
    if (prev) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; S.tri(prev[k], prev[j], ring[j], col); S.tri(prev[k], ring[j], ring[k], col); }
    prev = ring;
  }
}
// one barb: a short wire wound round the strand, its two ends standing out as points; `along` = the strand's direction
function spike(S, at, along, q, col) {
  const e1 = V().crossVectors(along, UP).normalize(), e2 = V().crossVectors(along, e1), dir = e1.clone().multiplyScalar(Math.cos(q)).addScaledVector(e2, Math.sin(q)).addScaledVector(along, .18).normalize();
  const s = V().crossVectors(dir, along).normalize(), u = V().crossVectors(dir, s);
  const ring = [0, 1, 2].map(k => at.clone().addScaledVector(s, Math.cos(k * 2 * PI / 3) * WIRE * 1.35).addScaledVector(u, Math.sin(k * 2 * PI / 3) * WIRE * 1.35));
  const t0 = at.clone().addScaledVector(dir, BARB), t1 = at.clone().addScaledVector(dir, -BARB);
  for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; S.tri(ring[k], ring[j], t0, col); S.tri(ring[j], ring[k], t1, col); }
}

export function build(ctx, { length = 5, h = 3.05, strands = 11, overhang = true, ground = () => 0, endPost = true, seed = 1, parent } = {}) {
  const group = new THREE.Group(); group.name = 'barbed wire fence'; if (parent) parent.add(group);
  const R = rng(seed), L = length, bays = Math.max(1, Math.round(L / POST_GAP)), bay = L / bays;
  const armUp = overhang ? ARM * Math.sin(ARM_A) : 0, armIn = overhang ? ARM * Math.cos(ARM_A) : 0, top = h - armUp - .025;   // the post's top: the highest barb and the arm's tip reach h
  const xs = Array.from({ length: bays + 1 }, (_, i) => -L / 2 + i * bay), gy = xs.map(x => ground(x, 0));
  const wood = M.timber('#6b5a48', { worn: .55, seed: 11 }), steel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .65, roughness: .52, envMapIntensity: 1.1 });
  const tone = () => new THREE.Color('#77736b').lerp(new THREE.Color('#6a4a36'), Math.pow(R(), 2.2)).multiplyScalar(.85 + R() * .3);   // weathered zinc, rust here and there

  // posts and their arms, one mesh each
  const posts = [], arms = [], lean = xs.map(() => [(R() - .5) * .022, (R() - .5) * .018]);
  const stake = (geo, at, rx, rz) => { G.boxUV(geo); geo.rotateX(rx); geo.rotateZ(rz); geo.translate(at.x, at.y, at.z); return geo; };
  const onPost = (i, y) => V(xs[i] - lean[i][1] * y, gy[i] + y, lean[i][0] * y);   // a point y up the leaning post's axis
  xs.forEach((x, i) => {
    if (i === bays && !endPost) return;
    const len = top + SINK, g = new THREE.BoxGeometry(POST, len, POST * .9, 1, 6, 1); g.translate(0, len / 2 - SINK, 0);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), w = 1 + .05 * Math.sin(y * 7.3 + i * 3) - .03 * (y / top); p.setX(k, p.getX(k) * w); p.setZ(k, p.getZ(k) * w); }
    g.computeVertexNormals(); posts.push(stake(g, V(x, gy[i], 0), lean[i][0], lean[i][1]));
    if (overhang) { const a = new THREE.BoxGeometry(POST * .6, ARM + .12, POST * .55); a.translate(0, (ARM - .12) / 2, 0); arms.push(stake(a, onPost(i, top - .02), PI / 2 - ARM_A, lean[i][1])); }
  });
  const add = (geos, mat, name) => { const m = new THREE.Mesh(G.merge(geos), mat); m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  add(posts, wood, 'fence posts'); if (arms.length) add(arms, wood, 'overhang arms');

  // the strands: heights up the post (closer together low down, where a man would try to get through) [A], then the three on the arms
  const heights = Array.from({ length: strands }, (_, i) => .12 + (top - .2) * Math.pow(strands > 1 ? i / (strands - 1) : 0, 1.12));
  const runs = heights.map(y => i => onPost(i, y).add(V(0, 0, POST * .5)));
  if (overhang) for (const k of [.36, .68, .98]) runs.push(i => onPost(i, top - .02).add(V(0, Math.sin(ARM_A) * ARM * k + .03, Math.cos(ARM_A) * ARM * k + .02)));
  const strandsS = new Soup(), barbsS = new Soup(), tiesS = new Soup(), staplesS = new Soup();
  const lift = p => { const e = ground(p.x, p.z) + .025; if (p.y < e) p.y = e; };
  runs.forEach((at, r) => {
    const col = tone();
    for (let i = 0; i < bays; i++) {
      const a = at(i), b = at(i + 1), d = b.clone().sub(a), len = d.length(), t = d.clone().normalize();
      wire(strandsS, a, b, col, r * .7 + i, lift);
      for (let s = BARB_GAP * (.4 + R() * .4); s < len - .04; s += BARB_GAP * (.85 + R() * .3)) {
        const c = a.clone().addScaledVector(d, s / len); lift(c); const q = R() * 2 * PI;
        spike(barbsS, c, t, q, col); spike(barbsS, c.clone().addScaledVector(t, .009), t, q + PI / 2, col);
      }
    }
  });
  // upright wires tied across the strands, two in a bay [A]
  for (let i = 0; i < bays; i++) for (const u of [1 / 3, 2 / 3]) {
    const col = tone(), pts = heights.map((_, r) => { const c = runs[r](i).lerp(runs[r](i + 1), u); lift(c); c.z += WIRE * 1.6; return c; });
    for (let r = 0; r + 1 < pts.length; r++) wire(tiesS, pts[r], pts[r + 1], col, r, lift, WIRE * .75);
    for (const c of pts) for (const k of [1, -1]) wire(tiesS, c.clone().add(V(-.012, .012 * k, .003)), c.clone().add(V(.012, -.012 * k, .003)), col, 0, null, WIRE * .45);   // the lashing: a cross of thin wire
  }
  // staples: an iron U over each strand where it crosses a post
  const rusty = new THREE.Color('#4a3a2e');
  xs.forEach((_, i) => { if (i === bays && !endPost) return; for (const at of runs) { const c = at(i), o = V(0, 0, WIRE + .003);
    const a = c.clone().add(V(0, .018, -.004)), d = c.clone().add(V(0, -.018, -.004)), b = a.clone().add(o), e = d.clone().add(o);
    for (const [p, q] of [[a, b], [b, e], [e, d]]) wire(staplesS, p, q, rusty, 0, null, WIRE * .6); } });
  strandsS.mesh(steel, 'wire strands', group); barbsS.mesh(steel, 'barbs', group); tiesS.mesh(steel, 'upright wires', group); staplesS.mesh(steel, 'staples', group);

  const hi = Math.max(...gy), mid = gy.reduce((s, v) => s + v, 0) / gy.length;
  const api = {
    group, grips: [], opens: [], sections: [],
    dims: { L, H: h, postGap: bay, posts: endPost ? bays + 1 : bays, strands, rowGap: 1.52, wire: WIRE * 2, post: POST },
    anchors: { posts: xs.map((x, i) => V(x, gy[i], 0)), left: V(-L / 2, gy[0], 0), right: V(L / 2, gy[bays], 0), top: V(0, mid + h, armIn) },
    fixed: { 'fence posts': 'timber dug into the ground', 'overhang arms': 'nailed to the post heads', 'wire strands': 'stretched tight and stapled: the fence of a camp has no moving part',
      barbs: 'wound on the strand', 'upright wires': 'lashed to the strands', staples: 'driven into the posts' },
    drawn: {},
    // the camera rakes along the run from one end, from the free side: the wire is see-through, so only a slant view fills the picture with fence
    walk: { for: .9, legs: [{ name: 'along the run', keys: [[0, -1.05, 1.31, -.77, 3.32, 1.67, -.03, 36.3], [2, -.6, 1.17, -.8, 3.23, 1.34, -.12, 36.1], [4, -.2, 1.3, -.6, 3.31, 1.5, 0, 38.9],
      [6, .77, 1.29, -.37, 4.1, 1.65, .02, 36], [8, 1.17, 1.34, -.45, 4.92, 1.76, .13, 44.2]].map(([t, x, y, z, u, v, q, fov]) => [t, x - L / 2, hi + y, z, u - L / 2, hi + v, q, fov]) }], at: {} },
    set: () => api,
  };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const H = build(ctx); ctx.scene.add(H.group);
  // a second run over uneven ground, far off to the side, for its own view
  const bump = (x, z) => .4 + .28 * Math.sin((x + 14) * 1.15) + .1 * Math.sin(x * 2.9);   // kept above the stage floor
  const U = build(ctx, { length: 7.5, ground: (x, z) => bump(x - 14, z), seed: 4 }); U.group.position.set(-14, 0, 0); ctx.scene.add(U.group);
  // the earth under that run, from the same height function, run down to the floor at its sides
  const eg = new THREE.PlaneGeometry(10, 3.4, 120, 24).rotateX(-PI / 2), ep = eg.attributes.position;
  for (let i = 0; i < ep.count; i++) ep.setY(i, bump(ep.getX(i) - 14, ep.getZ(i)) * M.sst(1.7, .6, Math.abs(ep.getZ(i))) * M.sst(5, 4, Math.abs(ep.getX(i))) - .004);
  eg.computeVertexNormals(); const earth = new THREE.Mesh(eg, M.matte('#7b6a52', .95)); earth.position.x = -14; earth.receiveShadow = true; ctx.scene.add(earth);
  const views = [{ pos: [-.5, 1.55, 1.05], look: [.1, 1.4, 0], fov: 32, state: 'studio' }, { pos: [-3.3, 3.2, 1.6], look: [-2.4, 2.75, .1], fov: 36, state: 'studio' },
    { pos: [-19, 2.4, 7.5], look: [-14, 1.1, 0], fov: 40, state: 'studio' }];
  const S = await showcase(ctx, H.group, { front: 'z', state: 'studio', groundY: 0, strip: [], views });
  return { ...S, model: H.group, api: H };
}
