// props/park_bench.js (Cons & Coins, on the Segment Zero engine): the BANC DAVIOUD, single-sided: the public bench of Paris designed for Gabriel Davioud's street
// furniture of the 1850s-60s and still in use: two moulded cast-iron sides, oak slats (two for the seat, one for the back), held by round-headed bolts.
// Replaces blend/bench_wood (colour 'wood') and blend/bench_green (colour 'green'): reel_dutch_square, reel_harbour, reel_rail_yard.
// Facts: the supplier's sheet of the single bench as made for Paris (urban-services.fr/bancs-acier-bois/banc-type-davidoud-ville-de-paris---simple, read 2026-12-23):
// 2000 long, 615 deep, seat 430 and back 980 high; oak; 2 seat slats 2000 x 135 x 35 and 1 back slat 2000 x 135 x 45 (search summary of the same supplier);
// moulded cast-iron legs with holes for fixing to the ground; Japy bolts (round head, square neck); black satin legs, natural oiled oak.
// fr.wikipedia.org/wiki/Banc_Davioud (read 2026-12-23): 1860s; grey cast iron, oak seat, painted grey in streets and bottle green in gardens; the city's version
// measures 2.25 m; the sides carry the arms of Paris (left out here: no emblems).
// [A] = assumed: the curve of the castings (drawn by hand, not traced), their thickness, where the sides stand along the slats, the feet, the paint colours.
// Nothing on it moves: the seat does not fold.
// Units: metres, Y up. Origin = on the ground under the middle of the seat; the length lies along X; a sitter faces +Z.
//   const B = build(ctx, { colour = 'green' | 'wood', length = 2, seed = 1 }) → { group, dims, anchors, set, grips, opens, sections, fixed, drawn, walk }
//   anchors.seats: [{ at: V(x, 0, z) (on the ground under the hips), seatY, yaw }] for lib's sit(G, [at.x, at.y, at.z], yaw, seatY) — three places, turned into the world by the caller
// demo(ctx): ?m=props/park_bench — world/showcase.js sheet, the pack's hero sitting on it, the casting close up, the green one.
// Library tags, size, poly count and proof: sz/ours/models/proof/park_bench/.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const SEAT = .43, BACK = .98, DEEP = .615, SW = .135, ST = .035, BT = .045, IRON = .046;
const LOOKS = { green: { iron: '#1f3a2c', wood: ['#2e5540', .9] }, wood: { iron: '#141518', wood: ['#a57c4c', 0] } };

export function build(ctx, { colour = 'green', length = 2, seed = 1, parent } = {}) {
  const look = LOOKS[colour] || LOOKS.green, group = new THREE.Group(); group.name = 'park bench'; if (parent) parent.add(group);
  const iron = M.paint(look.iron, { rough: .42, coat: .35, coatRough: .2, env: 1.1, deep: .9 }), oak = M.wood({ col: look.wood[0], boards: 1, seed: seed + 3, worn: .12, gap: .004, n: 512, tile: 1.6 });
  const head = M.steel(.45), painted = colour !== 'wood';
  const paintWood = painted ? M.wood({ col: '#8a6a45', boards: 1, seed: seed + 3, painted: look.wood[1], paintCol: look.wood[0], worn: .15, gap: .004, n: 512, tile: 1.6 }) : oak;
  const add = (geos, mat, name) => { const m = new THREE.Mesh(Array.isArray(geos) ? G.merge(geos) : geos, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };

  // ── the cast-iron sides. Drawn in (z, y): a ribbon along a curve, with its width given at each point, cast `IRON` thick with rounded edges ──
  const ribbon = (pts, widths, thick = IRON) => {
    const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))), N = 30, L = [], R = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPoint(u), t = c.getTangent(u), k = u * (widths.length - 1), j = Math.min(widths.length - 2, Math.floor(k)), w = (widths[j] + (widths[j + 1] - widths[j]) * (k - j)) / 2;
      L.push([p.x - t.y * w, p.y + t.x * w]); R.push([p.x + t.y * w, p.y - t.x * w]); }
    const s = new THREE.Shape(); [...L, ...R.reverse()].forEach(([z, y], i) => { const yy = Math.max(.008, y); i ? s.lineTo(z, yy) : s.moveTo(z, yy); });
    const bev = Math.min(.007, thick / 4);
    // drawn in the plane x = the casting's middle: shape x -> world z, shape y -> world y
    return new THREE.ExtrudeGeometry(s, { depth: thick - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(thick - 2 * bev) / 2).rotateY(-PI / 2);
  };
  const scroll = (z, y, r, tube) => new THREE.TorusGeometry(r, tube, 8, 28).rotateY(PI / 2).translate(0, y, z);
  const F = DEEP / 2, under = SEAT - ST;   // the top of the casting's seat arm: the slats lie on it
  const side = () => {
    const g = [
      ribbon([[-F + .035, .012], [-.2, .12], [-.155, .27], [-.145, under - .03], [-.17, .55], [-.212, .72], [-.248, .86], [-.268, .955]], [.07, .05, .058, .07, .05, .046, .042, .034]),   // the back leg, running up into the back
      ribbon([[F - .035, .012], [.225, .1], [.165, .2], [.155, .3], [.175, under - .025]], [.07, .044, .042, .05, .07]),                                                              // the front leg
      ribbon([[-.165, under - .028], [-.04, under - .034], [.09, under - .028], [.2, under - .02]], [.056, .042, .044, .036]),                                                       // the arm under the seat
      ribbon([[-.172, .15], [-.08, .235], [.01, .262], [.09, .23], [.172, .165]], [.032, .03, .036, .03, .032], IRON * .7),                                                           // the brace between the legs
    ];
    g.push(scroll(-.085, .315, .052, .011), scroll(.075, .322, .046, .011), scroll(.008, .292, .024, .009), scroll(-.268, .962, .022, .012), scroll(.206, under - .03, .017, .01));
    for (const z of [-F + .045, F - .045]) g.push(G.rbox(IRON + .03, .014, .09, .005).translate(0, .007, z));   // the feet, with their fixing screws
    return g;
  };
  const xs = [-(length / 2 - .17), length / 2 - .17];
  xs.forEach((x, i) => {
    add(side().map(g => g.translate(x, 0, 0)), iron, `cast iron side ${i + 1}`);
    add([-F + .045, F - .045].flatMap(z => [-.028, .028].map(dz => new THREE.SphereGeometry(.0085, 10, 4, 0, PI * 2, 0, PI / 2).scale(1, .55, 1).translate(x, .0135, z + dz))), head, 'ground screws');
  });
  if (length > 2.6) throw new Error('park_bench: over 2.6 m a bench needs a third side');

  // ── the slats: oak, edges eased, grain along them ──
  const slat = (t, y, z, tilt, mat, name) => { const g = G.rbox(length, t, SW, .008, 3); const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)) * 3.2 + .5 + y, p.getX(i) / 1.6 + z);
    g.rotateX(tilt); g.translate(0, y, z); return add(g, mat, name); };
  const seatZ = [-.048, .102];
  seatZ.forEach((z, i) => slat(ST, SEAT - ST / 2, z, 0, paintWood, `seat slat ${i + 1}`));
  // the back slat lies on the front of the back leg, leaning with it
  const lean = Math.atan2(.04, .14), by = BACK - SW / 2 - .002, bz = -.214;
  slat(BT, by, bz, PI / 2 - lean, paintWood, 'back slat');

  // ── Japy bolts: a low round head, two on every slat at every side ──
  const dome = () => new THREE.SphereGeometry(.014, 12, 5, 0, PI * 2, 0, PI / 2).scale(1, .5, 1), bolts = [];
  for (const x of xs) {
    for (const z of seatZ) for (const dz of [-.035, .035]) bolts.push(dome().translate(x, SEAT - .0006, z + dz));
    const up = V(0, Math.cos(lean), -Math.sin(lean)), out = V(0, Math.sin(lean), Math.cos(lean));
    for (const k of [-.035, .035]) { const at = V(x, by, bz).addScaledVector(up, k).addScaledVector(out, BT / 2 - .0006); bolts.push(dome().rotateX(PI / 2 - lean).translate(at.x, at.y, at.z)); }
  }
  add(bolts, head, 'japy bolts');

  const names = ['cast iron side 1', 'cast iron side 2'], places = length >= 1.7 ? [-1, 0, 1].map(k => k * (length / 2 - .4)) : [-.3, .3];
  const api = {
    group, grips: [], opens: [], sections: [],
    dims: { L: length, D: DEEP, H: BACK, seatY: SEAT },
    anchors: { seats: places.map(x => ({ at: V(x, 0, .045), seatY: SEAT, yaw: PI / 2 })), left: V(-length / 2, SEAT, 0), right: V(length / 2, SEAT, 0), front: V(0, SEAT, F) },
    fixed: { [names[0]]: 'one casting, screwed to the ground', [names[1]]: 'one casting, screwed to the ground', 'seat slat': 'bolted to the castings: the seat does not fold', 'back slat': 'bolted to the castings', 'japy bolts': 'drawn tight', 'ground screws': 'screwed home' },
    drawn: {},
    // round it from the front, past one side, and behind it
    walk: { for: .9, legs: [{ name: 'round it', keys: [[0, .35, 1.05, 1.55, .1, .52, 0, 40], [2, -.9, 1.0, 1.2, -.45, .5, 0, 40], [4, -1.95, .85, .2, -.8, .5, 0, 40], [6, -1.45, 1.05, -1.25, -.55, .55, -.1, 40], [8, 0, 1.3, -1.85, 0, .55, -.1, 40]] }], at: {} },
    set: () => api,
  };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), R6 = await import('../cast/figure.js'), { CAST } = await import('../cast/costumes.js');
  const H = build(ctx, { colour: 'wood' }); ctx.scene.add(H.group);
  const W = build(ctx, { colour: 'green', seed: 4 }); W.group.position.set(-9, 0, 0); ctx.scene.add(W.group);
  const sitter = R6.make(ctx, CAST.hero), place = H.anchors.seats[1];
  const views = [{ pos: [1.55, 1.15, 2.25], look: [0, .62, 0], fov: 36, state: 'studio', sit: 1 }, { pos: [2.6, .72, .05], look: [0, .6, 0], fov: 32, state: 'studio', sit: 1 },
    { pos: [-1.65, .7, .75], look: [-.83, .44, -.04], fov: 34, state: 'studio' }, { pos: [-7.6, 1.35, 2.3], look: [-9, .5, 0], fov: 38, state: 'studio' }];
  const S = await showcase(ctx, H.group, { front: 'z', state: 'studio', groundY: 0, strip: [], figure: false, views });
  const update = S.update;
  return { ...S, model: H.group, api: H, update(t) { update(t); const v = S.views[Math.max(0, Math.min(S.views.length - 1, Math.floor(t)))];
    if (v.sit) sitter.draw({ ...R6.sit(sitter.G, [place.at.x, place.at.y, place.at.z], place.yaw, place.seatY), lookAt: v.pos, E: R6.expr(R6.EX.calm) }, { t }); else sitter.draw({ on: false }, { t }); } };
}
