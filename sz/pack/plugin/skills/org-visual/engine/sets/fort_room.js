// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_room.js: ROOM KIT of the fort cluster (barracks, office, bedchamber): walls of stone blocks with arched openings (windows, doors), a shading shell and interior light.
// Same principle as sets/fort_tunnel.js: the engine sun is the light that enters through the WINDOW (moon, dusk); the room is closed from outside by a shell; lamps and candles are point lights with decay 2.
// Units: metres, Y up; the room is centred on the floor at the local origin, walls: 'N' (z = -d/2), 'S' (z = +d/2), 'E' (x = +w/2), 'W' (x = -w/2).
// API: stoneRoom(ctx, B, { w, d, h, openings, course, cols, len, shellGap, ceiling }) -> { group (shell), openings[], rows, course }   (the blocks go into the Blocks collector B)
//      makeEnv(ctx, { top, mid, bot, glints }) -> PMREM texture for ctx.envs[state] (interior light instead of a sky);  windowView(ctx, opening, texture, { gain, pad, dist }) -> glowing view behind a window.
// Example: const B = new Blocks(9); const R = stoneRoom(ctx, B, { w: 5, d: 6, h: 2.9, openings: [{ wall: 'E', c: -.6, w: .9, yb: 1, ys: 1.75 }] }); group.add(R.group, B.mesh(mats().block));
import * as THREE from 'three';
import { TUN } from './fort_layout.js';
import { wall, ring, mats, STONE } from './fort_stone.js';

const V3 = THREE.Vector3, PI = Math.PI, Y = new V3(0, 1, 0);

// ── walls of a room w (X axis) x d (Z axis) x h, floor centre at the origin, wall faces inward. Walls: 'N' (z = -d/2), 'S' (z = +d/2), 'E' (x = +w/2), 'W' (x = -w/2).
//    openings: [{ wall, c: centre of the opening along the wall (x for N/S, z for E/W), w: width, yb: bottom (rounded to a course), ys: spring of the arch (top = ys + w/2),
//                 frame: .2 width of the stone surround, depth: .45 depth of the reveal, sill: true (a sill if yb > 0) }]
//    Lays four walls with cut-outs, the surrounds of the openings (jambs, arch, sill) and returns the shell (R.group: walls, ceiling and floor of mortar with holes; it shades the light from outside).
//    R.openings[i] = { center: Vector3 (centre of the opening in the wall face), normal: Vector3 (inward), out: Vector3 (outward), hw, yb, ys, top, depth } for glass, bars, the view and light.
export function stoneRoom(ctx, B, { w, d, h, openings = [], course = TUN.course, cols = STONE, len, shellGap = .2, ceiling = true }) {
  const G = new THREE.Group(), sm = mats(), out = []; G.name = 'roomShell';
  const W = { N: { O: new V3(-w / 2, 0, -d / 2), N: new V3(0, 0, 1), Lu: w, u: c => c + w / 2 }, S: { O: new V3(w / 2, 0, d / 2), N: new V3(0, 0, -1), Lu: w, u: c => w / 2 - c },
    E: { O: new V3(w / 2, 0, -d / 2), N: new V3(-1, 0, 0), Lu: d, u: c => c + d / 2 }, W: { O: new V3(-w / 2, 0, d / 2), N: new V3(1, 0, 0), Lu: d, u: c => d / 2 - c } };
  const rows = Math.max(1, Math.round(h / course)), hr = h / rows;
  for (const k of Object.keys(W)) {
    const Wk = W[k], U = new V3().crossVectors(Y, Wk.N).normalize(), M = new THREE.Matrix4().makeBasis(U, Y, Wk.N).setPosition(Wk.O), at = (x, y, z) => M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    const ops = openings.map((o, i) => ({ ...o, i })).filter(o => o.wall === k).map(o => ({ ...o, uc: Wk.u(o.c), hw: o.w / 2, yb: Math.round((o.yb || 0) / hr) * hr, frame: o.frame ?? .2, depth: o.depth ?? .45 }));
    // course of blocks: the openings are cut from the span [0, Lu] (for the arch by the bottom of the course; the surround covers the rest)
    const cut = (v0, v1) => { let spans = [[0, Wk.Lu]];
      for (const o of ops) { if (v1 <= o.yb + 1e-4) continue; const m = o.hw + .04, dd = v0 - o.ys, ho = v0 < o.ys ? m : (dd < m ? Math.sqrt(m * m - dd * dd) : 0); if (ho <= 0) continue;
        spans = spans.flatMap(([a, b]) => [[a, Math.min(b, o.uc - ho)], [Math.max(a, o.uc + ho), b]].filter(([p, q]) => q - p > .04)); }
      return spans; };
    wall(B, { O: Wk.O, V: Y, N: Wk.N, Lu: Wk.Lu, Lv: h, course: hr, cols, cut, ...(len ? { len } : {}) });
    for (const o of ops) {
      const nj = Math.max(1, Math.round((o.ys - o.yb) / .42)), hj = (o.ys - o.yb) / nj;
      for (const s of [-1, 1]) for (let i = 0; i < nj; i++) B.box(at(o.uc + s * (o.hw + o.frame / 2), o.yb + (i + .5) * hj, -o.depth / 2 + .012), o.frame - .01, hj - .014, o.depth, STONE[(i + (s > 0 ? 2 : 0)) % STONE.length], .018);
      ring(B, { cx: o.uc, cy: o.ys, rIn: o.hw, rOut: o.hw + o.frame, n: o.hw > .7 ? 9 : (o.hw > .4 ? 7 : 5), z: -o.depth + .012, depth: o.depth, bevel: .018, M });
      if (o.yb > .05 && o.sill !== false) B.box(at(o.uc, o.yb - .06, -o.depth / 2 + .05), 2 * (o.hw + o.frame) + .1, .12, o.depth + .1, STONE[5], .02);
      const c3 = new V3(o.uc, (o.yb + o.ys + o.hw) / 2, 0).applyMatrix4(M);
      out.push({ i: o.i, wall: k, center: c3, normal: Wk.N.clone(), out: Wk.N.clone().negate(), u: U.clone(), hw: o.hw, yb: o.yb, ys: o.ys, top: o.ys + o.hw, depth: o.depth, frame: o.frame });
    }
    if (shellGap != null) {   // shell of the wall with openings (behind the blocks)
      const s = new THREE.Shape(); s.moveTo(-.3, -.2); s.lineTo(Wk.Lu + .3, -.2); s.lineTo(Wk.Lu + .3, h + .5); s.lineTo(-.3, h + .5); s.closePath();
      for (const o of ops) { const p = new THREE.Path(), m = o.hw + .02; p.moveTo(o.uc - m, o.yb); p.lineTo(o.uc + m, o.yb); p.lineTo(o.uc + m, o.ys); p.absarc(o.uc, o.ys, m, 0, PI, false); p.lineTo(o.uc - m, o.yb); s.holes.push(p); }
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), sm.mortar); mesh.applyMatrix4(at(0, 0, -shellGap)); mesh.castShadow = mesh.receiveShadow = true; G.add(mesh);
    }
  }
  if (shellGap != null) { const pl = (y, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, d + 1), sm.mortar); m.rotation.x = rx; m.position.y = y; m.castShadow = m.receiveShadow = true; G.add(m); };
    pl(-.016, -PI / 2); if (ceiling) pl(h + .45, PI / 2); }
  out.sort((a, b) => a.i - b.i);   // R.openings in the order given
  return { group: G, openings: out, rows, course: hr };
}

// ── diffuse interior light (instead of a sky): ceiling -> walls -> floor gradient + optional soft light spots (window, lamps) as glints on metal and a soft direction.
//    top / mid / bot = [r, g, b] linear (about 0.07-0.3); glints: [{ dir: [x, y, z] direction TO the source, col: [r, g, b], k: strength, a: .8 (cosine of the spot edge) }]. Returns a PMREM texture for ctx.envs[state].
export function makeEnv(ctx, { top, mid, bot, glints = [] }) {
  const f = v => v.map(x => x.toFixed(4)).join(', '), es = new THREE.Scene();
  const gl = glints.map(g => { const dv = new V3(...g.dir).normalize(); return `c += vec3(${f(g.col)}) * ${(g.k ?? 1).toFixed(3)} * smoothstep(${(g.a ?? .8).toFixed(3)}, .985, dot(d, vec3(${f([dv.x, dv.y, dv.z])})));`; }).join('\n');
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 top = vec3(${f(top)}), mid = vec3(${f(mid)}), bot = vec3(${f(bot)});
      vec3 c = d.y > 0. ? mix(mid, top, smoothstep(0., .85, d.y)) : mix(mid, bot, smoothstep(0., -.8, d.y));
      ${gl}
      gl_FragColor = vec4(c, 1.); }` })));
  return ctx.pmrem.fromScene(es, 0, .1, 100).texture;
}

// ── view behind a window: a glowing board (sky, moon) just behind the reveal; gain can change (day / night). op = an item of R.openings
export function windowView(ctx, op, tex, { gain = 1.2, pad = .5, dist = .9 } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * op.hw + pad * 2, op.top - op.yb + pad * 2), ctx.screenMaterial(tex, { gain }));
  m.position.copy(op.center).addScaledVector(op.out, op.depth + dist); m.lookAt(op.center); m.name = 'windowView'; return m;
}

