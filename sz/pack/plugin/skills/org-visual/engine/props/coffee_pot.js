// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/coffee_pot.js: the camp cook's steaming COFFEE POT: blue enamel "graniteware" with light speckles, dark rims, spout, handle, lid with a knob, steam from the spout.
// Clean 3D game look (PBR from kit/mat.js); 35 % larger than a real pot so it reads next to the big puppet heads (also in a wide shot): height .31 m.
// Units: metres, Y up. Local frame: origin = centre of the bottom, +X = spout direction, +Y = pot axis.
//   const P = build(ctx, { parent, scale = 1.35 }) → { group, set, dims, steam }
//   P.set({ p, fwd = [1, 0, 0], up = [0, 1, 0], steam = 1, on = true })   p = centre of the bottom (Vector3 | [x, y, z]), fwd = spout direction, up = pot axis,
//     steam = 0-1 density of the steam from the spout, on = false hides it.
//   dims: { H, R, spout, handle: [a, b] = handle axis in local coordinates (a rig fist goes there like on a bar), scale }
// Also exports deskScene(ctx, o): the dressed "station desk" used by the prop sheets of this cluster (studio backdrop in a muted railway green, a timber desk with the coffee pot, a hand lantern,
//   a tin mug, a pencil, a train order and a newspaper) → { group, top (desk top y), pot, lantern, order, paper, cams: { wide } }; o.paper = false / o.order = false leave those out.
// Light: any state; demo = state studio (world/studio.js). Demo: ?m=props/coffee_pot (4 views on the desk).
// Example: const P = build(ctx); P.set({ p: [x, tableY, z], fwd: [0, 0, 1], steam: 1 });
// Deterministic, no Math.random or Date.
import * as M from '../kit/mat.js';
import { plume } from '../kit/steam.js';
const { THREE, G } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A3 = a => a && a.isVector3 ? a.clone() : V(...(a || [0, 0, 0])), PI = Math.PI;
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
const tube = (pts, r, seg = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5), Math.max(12, pts.length * 8), r, seg, false);
const cone = (a, b, r0, r1, seg = 14) => { const A = V(...a), d = V(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const basis = (fwd, up) => { const y = A3(up).normalize(), x0 = A3(fwd), x = x0.addScaledVector(y, -x0.dot(y)); if (x.lengthSq() < 1e-8) x.set(1, 0, 0); x.normalize(); const z = V().crossVectors(x, y); return new THREE.Matrix4().makeBasis(x, y, z); };

const PS = 1.35;
export const potDims = { H: .232 * PS, handle: [[-.125 * PS, .136 * PS, 0], [-.122 * PS, .078 * PS, 0]], spout: [.141 * PS, .188 * PS, 0], R: .078 * PS, scale: PS };
const enamel = () => M.memo('coffee_pot_enamel', () => { const base = M.rgb('#3c5f8c');
  const t = M.bake(1024, (u, v) => { const n = M.vnoise(u * 90, v * 90), m = M.vnoise(u * 40 + 7, v * 40 + 3), sp = n > .83 ? 1 : 0, sp2 = m > .86 ? .7 : 0, k = Math.max(sp, sp2);
    const c = M.mixc(M.mul(base, .9 + .2 * M.vnoise(u * 8, v * 8)), [.9, .92, .95], k * .85); return [c[0], c[1], c[2], .5 + k * .2, .25]; }, { strength: .6, rough: true });
  return new THREE.MeshPhysicalMaterial({ map: t.map, normalMap: t.normalMap, roughness: .3, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: 1.3 }); });
export function build(ctx, o = {}) {
  const S = o.scale ?? PS, dims = S === PS ? potDims : { ...potDims, H: .232 * S, R: .078 * S, scale: S, spout: [.141 * S, .188 * S, 0], handle: [[-.125 * S, .136 * S, 0], [-.122 * S, .078 * S, 0]] };
  const group = new THREE.Group(); group.name = 'coffee_pot'; (o.parent || ctx.scene).add(group);
  const en = enamel(), dark = M.paint('#1a2234', { rough: .3, coat: .9, deep: 1 }), body = new THREE.Group(); body.scale.setScalar(S); group.add(body);
  body.add(mesh(G.lathe([[0, 0], [.068, 0], [.075, .006], [.078, .03], [.077, .07], [.07, .115], [.059, .15], [.05, .175], [.047, .19], [.043, .19]], 40), en));
  body.add(mesh(G.lathe([[.051, .187], [.047, .199], [.033, .211], [.014, .217], [0, .219]], 32), en));
  // dark rims, lid knob
  body.add(mesh(G.merge([new THREE.TorusGeometry(.048, .004, 6, 32).rotateX(PI / 2).translate(0, .189, 0), new THREE.TorusGeometry(.071, .004, 6, 32).rotateX(PI / 2).translate(0, .004, 0),
    new THREE.SphereGeometry(.013, 12, 8).translate(0, .231, 0), new THREE.CylinderGeometry(.006, .009, .014, 8).translate(0, .222, 0)]), dark));
  // spout
  body.add(mesh(G.merge([cone([.06, .045, 0], [.108, .118, 0], .017, .012), cone([.106, .114, 0], [.137, .184, 0], .0125, .0085), new THREE.TorusGeometry(.0085, .0025, 6, 14).rotateX(PI / 2).rotateZ(-.4).translate(.141, .188, 0)]), en));
  // handle
  body.add(mesh(tube([[-.055, .168, 0], [-.1, .172, 0], [-.125, .14, 0], [-.123, .09, 0], [-.1, .055, 0], [-.068, .048, 0]], .0078, 8), dark));
  const steam = plume(ctx, { n: 16, life: 1.7, r0: .02, r1: .16, spread: .025, wind: [.03, .12, .02], lit: [1.25, 1.24, 1.28], dark: [.62, .64, .72], dens: .5, back: 1.8, seed: 41, order: 7 });
  const Mb = new THREE.Matrix4();
  function set({ p = [0, 0, 0], fwd = [1, 0, 0], up = [0, 1, 0], steam: sk = 1, on = true } = {}) {
    group.visible = on; steam.mesh.visible = on && sk > .01; if (!on) return;
    Mb.copy(basis(fwd, up)).setPosition(A3(p)); Mb.decompose(group.position, group.quaternion, group.scale); group.updateMatrixWorld(true);
    const tip = V(...dims.spout).applyMatrix4(group.matrixWorld), d = V(.25, .35, 0).applyMatrix4(new THREE.Matrix4().extractRotation(group.matrixWorld));
    steam.set({ pos: tip.toArray(), dir: [d.x * .55, .22 + Math.max(0, d.y) * .2, d.z * .55], dens: .5 * sk });
  }
  set({});
  return { group, set, dims, steam };
}

// ── the station desk: dressed context for the prop sheets (studio, timber desk 1.5 × .95 m, top at y = .78) ──
export async function deskScene(ctx, o = {}) {
  await (await import('../world/studio.js')).build(ctx, { size: 1.6, color: '#52665f' });
  const g = new THREE.Group(); g.name = 'station_desk'; ctx.scene.add(g);
  const top = .78, DX = .75, DZ = .475, wood = M.timber('#7a5536', { tile: 1.2, worn: .35, seed: 61 }), dark = M.timber('#5a3d26', { tile: 1, worn: .4, seed: 62 });
  const add = (geo, mat, x, y, z) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(G.boxUV(G.rbox(2 * DX, .04, 2 * DZ, .012)), wood, 0, top - .02, 0);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) add(G.boxUV(G.rbox(.06, top - .04, .06, .01)), dark, sx * (DX - .07), (top - .04) / 2, zParam * (DZ - .07));
  // apron and a drawer front with a brass knob on the camera side
  add(G.boxUV(G.rbox(2 * DX - .16, .1, .025, .008)), dark, 0, top - .09, DZ - .07); add(G.boxUV(G.rbox(2 * DX - .16, .1, .025, .008)), dark, 0, top - .09, -DZ + .07);
  add(G.boxUV(G.rbox(.5, .085, .02, .008)), wood, -.3, top - .09, DZ - .055); add(new THREE.SphereGeometry(.014, 12, 8), M.brass(.3), -.3, top - .09, DZ - .04);
  // tin mug and a pencil
  const tin = M.memo('desk_tin', () => new THREE.MeshStandardMaterial({ color: '#8a9099', metalness: .75, roughness: .38, envMapIntensity: 1.1 }));
  add(G.lathe([[0, 0], [.042, 0], [.044, .004], [.044, .09], [.04, .094], [.038, .01], [0, .01]], 28), tin, .52, top, .3);
  add(tube([[.044, .075, 0], [.068, .07, 0], [.07, .035, 0], [.044, .025, 0]], .005, 6), tin, .52, top, .3);
  const pen = add(new THREE.CylinderGeometry(.0045, .0045, .17, 6).rotateZ(PI / 2), M.paint('#c99a2e', { rough: .4 }), -.18, top + .0045, .38); pen.rotation.y = .5;
  const pot = build(ctx, { parent: ctx.scene }); pot.set({ p: [.56, top, -.2], fwd: [-1, 0, .25], steam: 1 });
  const LN = (await import('./hand_lantern.js')).lantern(ctx); LN.set({ p: [-.58, top - LN.dims.base, -.22], fwd: [.3, 0, 1], on: .7 });
  let order = null, paper = null;
  if (o.order !== false) { order = (await import('./train_order.js')).build(ctx); const a = .35; order.set({ p: [-.5, top + .001, .36], dir: [Math.sin(a), 0, -Math.cos(a)], face: [0, 1, 0], open: .85 }); }
  if (o.paper !== false) { paper = await (await import('./newspaper.js')).build(ctx); paper.group.rotation.set(-PI / 2, 0, .18); paper.group.position.set(.02, top + .003, .02); }
  // wide view of the whole desk (portrait frame)
  const cams = { wide: [0, 2.5, 3.6, 0, .8, 0, 40] };
  return { group: g, top, pot, lantern: LN, order, paper, cams };
}

// demo: the coffee pot on the station desk. Views: 0 the whole desk, 1 pot in profile (spout left), 2 pot close (spout, lid, enamel speckles, steam), 3 pot from the handle side (reverse)
export async function demo(ctx) {
  const D = await deskScene(ctx), P = D.pot.group.position, T = (x, y, z) => [P.x + x, P.y + y, P.z + z];
  const VIEWS = [{ pos: D.cams.wide.slice(0, 3), look: D.cams.wide.slice(3, 6), fov: D.cams.wide[6] }, { pos: T(-.35, .42, 1.1), look: T(0, .16, 0), fov: 32 },
    { pos: T(-.1, .3, .42), look: T(-.03, .2, 0), fov: 30 }, { pos: T(.85, .42, .75), look: T(0, .15, 0), fov: 32 }];
  return { dur: VIEWS.length, update(t) { const v = VIEWS[Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6)))]; ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(new THREE.Vector3(...v.look), { range: .3, max: 3 }); } };
}
