// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/old_loco.js: an OLD working 4-4-0 with its tender: the props/loco.js engine in a plain sooty black livery with a little rust (object-space grime shader),
// tarnished brass, dark maroon wheels. Inside the cab the real interior of props/cab.js (backhead, firebox door with a flickering fire, gauges, lantern, seats),
// so a character in the cab window reads against a warm, lit cab. Both rear side windows are open (no glass) for a character to lean out.
// Clean PBR 3D, small bevels, no outlines. Units: metres. Local frame of the engine and the tender (as props/loco.js): +X forward, +Y up, y = 0 = top of the rail, track centre z = 0.
// Usage: const O = await build(ctx, { parent, open = true }) → { group, set, anchors, win, frame, engine, tender, cab, loco, fx, dims }
//   group is added to o.parent (default ctx.scene) and must stay at the identity transform: engine and tender are placed in WORLD coordinates along a path by set().
//   open = false glazes the two rear side windows.
// O.set({ s = 0, path, t = 0, wheel, smoke = 1, fire = 1, lamp, headlight })
//   s = arc position (m) of the PILOT TIP on path(s) → { p: Vector3 rail head on the track axis, dir: unit travel direction, up?: Vector3 }; engine and tender sit on the path
//   by their bogie points (heading, grade and curvature follow, the coupler is closed by iteration). Default path: straight level track along +X at z = 0, rail head y = L.RAIL_TOP.
//   t = time (s): idle smoke, the safety-valve wisp and the fire flicker are pure functions of it. wheel = driver angle (rad, default s / 0.8 = rolling with s).
//   smoke = density of the idle smoke 0…1+; fire = firebox glow 0…1; lamp (cab lantern) defaults to ctx.U.night; headlight (dim old lamp) defaults to .3 · max(lamps, night).
// O.anchors (world positions from the last set(); getters): cabWindowN / cabWindowS = centre of the rear side-window opening on the side facing world −Z / +Z, on the outer face
//   of the frame; cabWindow = cabWindowS; sill = world y of the bottom edge of the opening; sillN / sillS = outer top edge centre of each sill; cabFloor = top of the cab floor
//   between the backhead and the cab rear; stack (stack top); headlight (lens centre).
// O.win('N' | 'S') → { c, sill, n, u, t, w, h }: c = opening centre, sill = outer top edge centre of the sill, n = outward wall normal, u = up, t = unit vector along the wall toward
//   the engine's front, w / h = opening width / height (m). Feed it to cast/acting.js leanOut / slipHang ({ sill, out: n, floor }).
// O.frame('engine' | 'tender') → { X, Y, Z, O } world basis and origin of that vehicle from the last set().
// dims: front, cabCentre, rear (local x), length, floor (cab floor y), window { x, bottom, top, width }.
// Lights: the cab carries two small point lights (fire, lantern; no shadows); the headlight is a soft halo sprite, no spot light. Effects (smoke, wisp, halo) live in ctx.scene.
// demo(ctx): sheet on world/showcase.js. t = 0–3 sheet angles (state hill), 4–6 light strip (yard, grey, moon), 7 three-quarter view of the engine and its cab window on snow
//   at night (moon), 8 the open cab window close (moon), 9 the lit cab seen over the tender at dusk (dawn), 10 front three-quarter at golden hour (hillgold).
import * as M from '../kit/mat.js';
import * as LOCO from './loco.js';
import * as CAB from './cab.js';
import * as L from '../core/layout.js';
import { plume } from '../kit/steam.js';
import { LC, LM, splitLoco, fit, chain, glowSprite, grime, cabPart } from './express.js';
const { THREE } = M;
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const D_ENG = { xa: LC.PILC, xb: LC.DRVC, xF: LC.FRONT, xR: LC.CPL }, D_TEN = { xa: LC.TRK[0], xb: LC.TRK[1], xF: LC.CPL, xR: LC.REAR };
const WX = LC.WINX[1], WY0 = 2.5, WY1 = 3.29, WC = (WY0 + WY1) / 2, WZ = LC.CABW + .044;   // rear side window: opening x, bottom, arch top, centre height, outer face of the frame
export const DIMS = { D_ENG, D_TEN, window: { x: WX, bottom: WY0, top: WY1, width: .5 } };
const straight = s => ({ p: V(s, L.RAIL_TOP, 0), dir: V(1, 0, 0), up: V(0, 1, 0) });

const mats = () => M.memo('oldloco_mats', () => {
  const black = M.paint('#2a2c33', { rough: .34, coat: .7, coatRough: .12, env: 1.7, deep: 1 });   // glossy enough to carry the blue night sky (readable in moon shadow)
  return {
    body: grime(black, { rust: .2, soot: .38, seed: 3 }), smokebox: grime(M.paint('#1b1c21', { rough: .5, coat: .35, coatRough: .2, deep: 1 }), { rust: .28, soot: .55, seed: 5 }),
    pilot: grime(M.paint('#202024', { rough: .6, coat: .1, deep: 1 }), { rust: .55, soot: .4, seed: 7 }),
    wheel: grime(M.paint('#4c1717', { rough: .5, coat: .25, deep: .9 }), { rust: .3, soot: .55, seed: 9 }),
    brass: new THREE.MeshStandardMaterial({ color: '#a2843f', metalness: 1, roughness: .46, envMapIntensity: 1.2 }), copper: new THREE.MeshStandardMaterial({ color: '#8a5a3a', metalness: 1, roughness: .5 }),
    tyre: M.steel(.55), cabWall: (() => { const m = M.paint('#4a3324', { rough: .55, coat: .3, deep: .9 }).clone(); m.emissive = new THREE.Color(1, .5, .22); m.emissiveIntensity = 0; return m; })(),
    lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }), refl: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }) };
});

export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'old_loco'; (o.parent || ctx.scene).add(group);
  const OM = mats(), LMM = LM(ctx), open = o.open ?? true;
  const Lo = await LOCO.build(ctx, { seeThrough: true });
  // livery: every triangle of the merged loco.js meshes is re-assigned (cab liners get the warm interior paint, duplicate cab parts are dropped)
  const liv = (k, x, y, z, t, orig) => {
    const cp = cabPart(k, x, y, z); if (cp === 'drop') return null; if (cp === 'liner') return OM.cabWall;
    if (open && k === 'glass' && Math.abs(x - WX) < .3 && Math.abs(z) > 1.2) return null;   // both rear side windows open
    if (k === 'blue' || k === 'sand') return OM.body;
    if (k === 'black') return x > 2.5 ? OM.smokebox : OM.body;
    if (k === 'red') return OM.pilot;
    if (k === 'brass') return OM.brass;
    if (k === 'copper') return OM.copper;
    return orig; };
  const remap = (m, p, kind) => { if (kind === 'headlightLens') return OM.lens; if (kind === 'headlightReflector') return OM.refl;
    if (m === LMM.blue) return kind === 'wheel' ? OM.wheel : OM.body; if (m === LMM.red) return OM.pilot; if (m === LMM.sand) return OM.body; if (m === LMM.black) return OM.body; if (m === LMM.brass) return OM.brass; return m; };
  const { engine, tender } = splitLoco(ctx, Lo, { liv, remap, tyre: () => OM.tyre });
  engine.name = 'old_loco_engine'; tender.name = 'old_loco_tender';
  const cab = await CAB.build(ctx, { roof: false, fireShadow: false, fallPlate: false });
  cab.group.traverse(m => { if (m.name === 'cab_blue' || m.name === 'cab_sandPlate') m.visible = false; });   // the loco.js shell stays; cab.js lettering plate off
  const fireL = cab.group.getObjectByName('cab_fireLight'), lampL = cab.group.getObjectByName('cab_lampLight'); fireL.distance = 2.8; lampL.distance = 2.4; engine.add(cab.group);
  group.add(engine, tender);
  // idle smoke from the stack, a thin wisp of steam at the safety valve, dim headlight halo
  const smoke = plume(ctx, { n: 30, life: 8, r0: .26, r1: 2.3, spread: .26, wind: [.2, .05, .1], lit: [.52, .55, .66], dark: [.1, .1, .15], dens: .42, back: 1.2, seed: 21 });
  const wisp = plume(ctx, { n: 14, life: 2.6, r0: .05, r1: .5, spread: .08, wind: [.12, .2, .05], lit: [1.1, 1.12, 1.22], dark: [.4, .42, .5], dens: .3, back: 1.5, seed: 23 });
  const hGlow = glowSprite(ctx, { col: [1, .8, .55], size: 1.1, push: .4, cone: 1.6 });
  const frames = {}, wl = p => engine.localToWorld(V(...p));
  let vis = true;
  function set({ s = 0, path = straight, t = 0, wheel = null, smoke: sk = 1, fire = 1, lamp = null, headlight = null } = {}) {
    const ng = ctx.U.night.value, lp = ctx.U.lamps.value, sA = s - (LC.FRONT - LC.PILC);
    frames.engine = fit(path, engine, sA, D_ENG.xa, D_ENG.xb);
    frames.tender = chain(path, tender, D_TEN, frames.engine.O.clone().addScaledVector(frames.engine.X, D_ENG.xR), sA - (D_ENG.xa - D_ENG.xR)).f;
    group.updateMatrixWorld(true);
    Lo.set({ wheel: wheel ?? s / LC.RD });
    const E = frames.engine, fl = .78 + .12 * Math.sin(t * 11.3 + .7) + .07 * Math.sin(t * 6.1 + 2.1) + .05 * Math.sin(t * 19.7);
    cab.set({ fire: clamp(fire * fl), lamp: lamp ?? ng }); fireL.intensity *= 1 + 1.8 * ng; lampL.intensity *= 1 + .8 * ng; OM.cabWall.emissiveIntensity = .55 * ng * fl;
    smoke.set({ pos: wl(LC.STACK).toArray(), dir: E.Y.clone().multiplyScalar(.85).toArray(), dens: .42 * sk });
    wisp.set({ pos: wl([LC.XT, LC.AY + 1.62, 0]).toArray(), dir: E.Y.clone().multiplyScalar(.9).toArray(), dens: .3 * sk * (.6 + .4 * Math.sin(t * .9) ** 2) });
    const hl = headlight ?? .3 * Math.max(lp, ng); OM.lens.color.setRGB(.5 + 9 * hl, .45 + 7 * hl, .35 + 4 * hl); OM.refl.color.setRGB(.4 + 2 * hl, .36 + 1.6 * hl, .3 + 1 * hl);
    hGlow.set(wl(LC.LENS).addScaledVector(E.X, .05), 1.2 * hl, E.X);
    if (!vis) for (const f of [smoke.mesh, wisp.mesh, hGlow.mesh]) f.visible = false;
  }
  const winOf = side => { const E = frames.engine, zParam = side === 'N' ? (E.Z.z < 0 ? 1 : -1) : (E.Z.z > 0 ? 1 : -1);   // which local side faces world −Z (N) or +Z (S)
    const n = E.Z.clone().multiplyScalar(zParam); return { c: wl([WX, WC, zParam * WZ]), sill: wl([WX, WY0, zParam * WZ]), n, u: E.Y.clone(), t: E.X.clone(), w: .5, h: WY1 - WY0 }; };
  const anchors = {
    get cabWindowN() { return winOf('N').c; }, get cabWindowS() { return winOf('S').c; }, get cabWindow() { return winOf('S').c; },
    get sill() { return wl([WX, WY0, 0]).y; }, get sillN() { return winOf('N').sill; }, get sillS() { return winOf('S').sill; },
    get cabFloor() { return wl([-3.1, 1.72, 0]); }, get stack() { return wl(LC.STACK); }, get headlight() { return wl(LC.LENS); } };
  function show(on) { vis = !!on; group.visible = vis; for (const f of [smoke.mesh, wisp.mesh, hGlow.mesh]) f.visible = vis; }
  set({});
  return { group, set, show, anchors, win: winOf, frame: k => frames[k], engine, tender, cab, loco: Lo, fx: { smoke, wisp, glow: hGlow },
    dims: { front: LC.FRONT, cabCentre: LC.CABC, rear: LC.REAR, length: LC.FRONT - LC.REAR, floor: 1.72, window: { x: WX, bottom: WY0, top: WY1, width: .5 } } };
}

// demo: the engine on a straight track along −X at z = 16 (cab centre at x = 21), as on a mountain line; snow under the night views
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const Z = 16, path = s => ({ p: V(-s, L.RAIL_TOP, Z), dir: V(-1, 0, 0), up: V(0, 1, 0) }), s0 = -(21 - (LC.FRONT - LC.CABC));
  const O = await build(ctx); O.set({ s: s0, path });
  TR.track(ctx, { x0: -6, x1: 48, z: Z, ballast: true });
  const snow = new THREE.Mesh(new THREE.CircleGeometry(160, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9eff9', roughness: .86, metalness: 0 }));
  snow.position.set(21, .004, Z); snow.receiveShadow = true; snow.visible = false; ctx.scene.add(snow);
  const c = O.anchors.cabWindowS, w = O.win('S'), E = O.frame('engine'), at = (x, y, z) => E.O.clone().addScaledVector(E.X, x).addScaledVector(E.Y, y).addScaledVector(E.Z, z).toArray();
  const views = [
    { pos: [c.x - 17, 2.6, c.z + 13], look: [c.x - 4, 2.3, c.z - 1.5], fov: 44, state: 'moon', snow: 1 },
    { pos: w.c.clone().addScaledVector(w.n, 3.9).addScaledVector(w.t, .9).add(V(0, -1.05, 0)).toArray(), look: w.c.clone().addScaledVector(w.n, -.3).add(V(0, .55, 0)).toArray(), fov: 44, state: 'moon', snow: 1 },
    { pos: at(-12.5, 5.2, 3.2), look: at(-2.6, 2.4, 0), fov: 40, state: 'dawn' },
    { pos: at(16, 3.2, 8.5), look: at(1.5, 2.2, 0), fov: 38, state: 'hillgold' } ];
  const S = await showcase(ctx, O.group, { front: '-x', groundY: 0, views, onView: (i, v) => { snow.visible = !!v.snow; } });
  return { ...S, update(t) { S.update(t); O.set({ s: s0, path, t }); } };
}
