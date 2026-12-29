// props/workshop.js (Cons & Coins, on the Segment Zero engine): a small woodworker's WORKSHOP of about 1935, whole: a weatherboarded shed on a brick foot under corrugated iron, a wide three-light window over the
// joiner's bench (its middle light opens), a ledged and braced door. Inside: the bench with a quick-release vice (the jaw is drawn out, the handle turns), a chest of six drawers with their contents, a tool board
// where every tool hangs on pegs of its own, a treadle grindstone that turns with its rod and treadle, a timber rack, shelves, a trestle, a crate of offcuts, a lamp, shavings on the floor.
// Shapes: sz/ours/blender/workshop.py. Facts: sz/ours/models/proof/workshop/rounds.md. Every tool on its own: props/workshop_part.js.
// Units: metres, y = 0 the ground, front to +Z (window and door), x = z = 0 the middle of the room; the room is 4.60 x 3.60 m, its floor at .15.
//   const K = await build(ctx, { parent, scale = 1, lights = 1 }) → { group, set, opens, sections, anchors, walk, dims }
//   K.set({ open: { 'front door': 1, 'window casement': 1, 'vice jaw': .5, 'vice handle': 1, 'drawer 1': 1, grindstone: .3 }, spin: turns of the grindstone, lights: 0..1 })
import * as THREE from 'three';
import * as MESH from './workshop_mesh.js';
import { kit, own, finer, thing } from '../lib/thing.js';

const F = .15, X = 2.30, Z = 1.80, PL = 2.40, V3 = (...a) => new THREE.Vector3(...a), T2 = Math.PI * 2;
// the treadle gear in the plane y, z: axle, the treadle's pivot, the crank's throw, the treadle's arm, the rod
const AX = [F + .640, -.42], PV = [F + .125, -.42 - .340], THROW = .056, ARM = .396, ROD = .515;

// a pane keeps a soft shine: the low sun put a white star on it
const calm = (m, a = .7, b = .03) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = ${a.toFixed(3)} * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + ${b.toFixed(3)}; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => `${k} calm ${a} ${b}`; return m; };
export async function build(ctx, { parent = null, scale = 1, lights = 1 } = {}) {
  const S = await kit(ctx), wood = (base, color, o = {}) => own(base, { color, roughness: .82, ...o }), dull = (base, color, r = .72, o = {}) => own(base, { color, roughness: r, envMapIntensity: .7, ...o });
  const pane = calm(own(S.glass, { opacity: .035, color: '#e8f2ee', envMapIntensity: .4 }), 0, 3), bulb = new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffdca0', emissiveIntensity: .7, roughness: .5 });
  const mats = {
    wall: S.planks(wood(S.pine_raw, '#d8cdb4', { roughness: .92 }), { w: .145, len: 0, gap: .004, bevel: .006, tone: .16 }), sheath: S.timber_weathered, weather: own(S.paint('#5f7364', { wear: .08, gloss: .12 }), { age: { uAgT: [.03, .03, 0, .3], uAgK: [.04, .08, .3, 1] } }), trim: S.paint_wood('#d9d2bf', { wear: .35, gloss: .15 }), sash: S.paint_wood('#cfc8b2', { wear: .35, gloss: .15 }), door: S.paint_wood('#3f5a4e', { wear: .4, gloss: .14 }),
    brick: S.brick, stone: S.stone, floor: S.planks(wood(S.pine_raw, '#a07d55', { roughness: .92 }), { w: .150, len: 2.4, gap: .004, bevel: .004, tone: .25 }), roof_board: S.planks(wood(S.pine_raw, '#b79a72', { roughness: .9 }), { w: .16, len: 0, gap: .003, bevel: .004, tone: .3 }), roof_iron: S.paint('#8d8a83', { wear: .12, gloss: .14 }), stud: wood(S.pine_raw, '#a98556'),
    bench: wood(S.oak, '#b78e5c', { roughness: .85 }), apron: wood(S.oak_dark, '#8a6a45', { roughness: .86 }), beech: wood(S.oak, '#cfa471'), ash: wood(S.pine_raw, '#d9b983', { roughness: .72 }), pine: wood(S.pine_raw, '#dcbb86', { roughness: .88 }), box: wood(S.oak, '#c9964f', { roughness: .66 }), boxwood: wood(S.oak, '#d9ad5c', { roughness: .7 }), rosewood: wood(S.oak_dark, '#6d3a24', { roughness: .62 }), board: wood(S.oak_dark, '#7d6247', { roughness: .88 }), chest: wood(S.oak_dark, '#84603c', { roughness: .82 }), chest_front: wood(S.oak, '#94663a', { roughness: .74 }), crate: wood(S.pine_raw, '#c39a63', { roughness: .92 }), shaving: wood(S.pine_raw, '#e6c892', { roughness: .85 }), cork: dull(S.kraft, '#a97b4c', .95),
    steel: dull(S.steel, '#8e9193', .74), bright: dull(S.steel, '#c4c8ca', .72), hole: dull(S.kraft, '#20160e', .96), iron: S.cast_iron, japan: dull(S.cast_iron, '#22252a', .74), file: dull(S.steel, '#6f7376', .82), brass: dull(S.brass, '#b08a45', .72), vice: S.paint('#33506b', { wear: .55, gloss: .12 }), cramp: S.paint('#8b2f24', { wear: .5, gloss: .12 }), tin: dull(S.galvanized, '#a3a39c', .76), trough: dull(S.galvanized, '#85857e', .84), enamel: own(S.enamel_white, { color: '#dcd8cb' }), flex: S.cotton, bulb,
    paint_red: S.paint('#9a3427', { wear: .45, gloss: .15 }), paint_green: S.paint('#41624a', { wear: .45, gloss: .15 }), paint_blue: S.paint('#39566f', { wear: .45, gloss: .15 }), glue: own(S.leather, { color: '#8a5320', roughness: .6 }), sandstone: finer(dull(S.stone, '#b39b78', .95), 2), oilstone: dull(S.stone, '#5e6466', .85), sandpaper: dull(S.kraft, '#b5803f', .98), string: own(S.cotton, { color: '#d8c7a0' }),
    canvas: own(S.cotton, { color: '#7c7a5e' }), bristle: dull(S.kraft, '#a8803f', .95), slot: S.slot, glass: pane, glass_jar: own(S.glass, { opacity: .16, color: '#cfe0d8', envMapIntensity: .6 }) };
  const moves = [
    { name: 'front door', kind: 'hinge', deg: 92, axis: [0, 1, 0], motion: 'swing', outline: [[.85, .20, 1.98], [1.65, .20, 1.98], [1.65, 2.17, 1.98], [.85, 2.17, 1.98]], eye: [1.25, 1.55, 4.0], inside: ['floor boards', 'back wall', 'wall post', 'wall shelf', 'shelf bracket', 'sawing trestle', 'drawer chest', 'tool board', 'stored board', 'tie beam', 'screw jar 1', 'tin red', 'tin green', 'tin plain'] },
    { name: 'window casement', kind: 'hinge', deg: 70, axis: [0, -1, 0], motion: 'swing', outline: [[-1.16, 1.20, 1.895], [-.54, 1.20, 1.895], [-.54, 2.14, 1.895], [-1.16, 2.14, 1.895]], eye: [-.70, 1.75, 3.3], inside: ['back wall', 'tool board', 'bench top', 'drawer chest', 'wall post', 'tie beam', 'rip saw', 'hand saw', 'tenon saw', 'brace', 'chisel rack', 'offcut crate'] },
    { name: 'vice jaw', m: .20, axis: [0, 0, -1], motion: 'drawn out by its quick release', linked: ['vice handle'], seal: ['vice body', 'bench apron', 'vice handle'] },
    { name: 'vice handle', deg: 330, axis: [0, 0, 1], at: 'middle', motion: 'turns the screw', linked: [], seal: ['vice jaw'] },
    { name: 'grindstone', deg: 360, axis: [1, 0, 0], at: 'middle', motion: 'turns', linked: ['treadle', 'treadle rod'], seal: ['treadle rod', 'grindstone stand', 'treadle'] }];
  const inIt = ['', 'auger bits', 'files', 'screw tins', 'glass paper', 'sash cord', 'drawing knife']; for (let i = 1; i < 7; i++) moves.push({ name: `drawer ${i}`, m: .30, axis: [0, 0, 1], motion: 'drawn out', linked: [inIt[i]], seal: ['drawer chest', inIt[i]] });
  const lamps = [], none = {};
  const K = thing('workshop', { MESH, mats, parent, scale, moves, state: { lights, spin: 0 },
    after: (st, node, home, k) => { const a = T2 * (k('grindstone') + st.spin); node.grindstone.rotation.set(a, 0, 0);
      // the crank's pin goes round, the rod hangs on it and carries the treadle: where the two circles meet
      const py = AX[0] - THROW * Math.sin(a), pz = AX[1] + THROW * Math.cos(a), dy = PV[0] - py, dz = PV[1] - pz, d = Math.hypot(dy, dz), q = (ROD * ROD - ARM * ARM + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ROD * ROD - q * q)), uy = dy / d, uz = dz / d;
      const jy = py + uy * q - uz * h, jz = pz + uz * q + uy * h, ky = py + uy * q + uz * h, kz = pz + uz * q - uy * h, [y, z] = jz > kz ? [jy, jz] : [ky, kz];
      node['treadle rod'].position.set(home['treadle rod'].x, py, pz); node['treadle rod'].rotation.set(Math.atan2(-(z - pz), -(y - py)), 0, 0); node.treadle.rotation.set(Math.atan2(-(y - PV[0]), z - PV[1]), 0, 0);
      for (const l of lamps) l.intensity = l.userData.full * st.lights; bulb.emissiveIntensity = .1 + .6 * st.lights; },
    sections: [{ name: 'workshop', box: [[-X + .05, F + .04, -Z + .07], [X - .05, PL - .02, Z - .05]], eye: [.55, 1.62, .10], parts: ['floor boards', 'back wall', 'left wall', 'right wall', 'front wall', 'roof boards', 'rafter', 'tie beam', 'bench top', 'tool board', 'drawer chest', 'grindstone', 'window frame', 'front door', 'timber rack', 'wall shelf'] }],
    fixed: { 'window frame': 'built', 'window pane': 'set in its light', 'window board': 'built', 'door frame': 'built', 'door sill': 'built', 'door ledge': 'part of the door', 'door brace': 'part of the door', 'door pull': 'part of the door', 'door step': 'laid', 'drawer chest': 'its drawers open', 'hanging lamp': 'hung', 'lamp bulb': 'screwed in' },
    drawn: { 'canvas apron': 'cloth', 'wood shaving': 'a shaving is that thin', 'glass paper': 'sheets of paper' },
    anchors: { door: [1.25, F, 1.95], street: [1.25, 0, 3.4], worker: [-.75, F, .55], vice: [-.08, F + .75, .85], chest: [.46, F, -.85], bench: [-.9, F + .813, 1.35], grinder: [-1.72, F, .35] },
    walk: { legs: [{ name: 'in at the door and round the shop', keys: [
      [0, .85, 1.62, 4.9, .74, 1.28, 1.9, 52], [2.2, 1.18, 1.56, 3.6, 1.20, 1.40, 0, 52], [4.0, 1.24, 1.58, 2.35, 1.10, 1.30, -1.0, 54], [5.4, 1.18, 1.62, 1.05, .30, 1.45, -1.6, 58],
      [7.4, .72, 1.62, .05, -.30, 1.50, -1.75, 58], [9.0, .62, 1.62, -.18, .62, .85, -1.45, 60], [14.6, .52, 1.66, -.22, .40, .72, -1.40, 60],
      [16.4, -.10, 1.60, -.35, -1.70, .78, -.40, 58], [18.6, -.25, 1.55, -.30, -1.70, .74, -.38, 56], [20.4, .74, 1.44, .02, -.06, .90, .84, 50], [23.0, .96, 1.26, .30, -.06, .88, .80, 48],
      [24.8, .15, 1.60, -.30, -.85, 1.45, 1.75, 58], [26.6, -.15, 1.60, -.25, -.85, 1.50, 1.80, 58], [28.8, .10, 1.62, -.45, 1.95, 1.45, -.50, 60]] }],
      at: { 'front door': 1.4, 'drawer 5': 9.3, 'drawer 6': 10.2, 'drawer 3': 11.1, 'drawer 4': 12.0, 'drawer 1': 12.9, 'drawer 2': 13.8, grindstone: 16.8, 'vice handle': 20.6, 'vice jaw': 21.7, 'window casement': 25.1 } } });
  delete K.plain;
  const l = new THREE.SpotLight('#ffdfb0', 0, 6, 1.3, .7, 1.7); l.userData.full = 2.2; l.position.set(-.80, F + 1.84, .35); l.target.position.set(-.80, F, .35); K.inner.add(l, l.target); lamps.push(l);   // down out of the shade: a light 5 cm under the enamel burnt it to a white disc
  for (let i = 1; i < 7; i++) K.node[`drawer ${i}`].userData.szFixed = true;   // a drawer hangs in its runners: it never lies on anything
  for (const n of ['vice jaw', 'treadle', 'treadle rod', 'grindstone']) K.node[n].userData.szFixed = true;   // carried by the bench and by the stand
  K.group.traverse(o => { if (o.name === 'weatherboard') o.traverse(m => { m.castShadow = false; }); });   // they lie on the sheathing, which casts the wall's shadow: their own 16 mm laps only made patches
  K.set(none); return K;
}
export const SUN = [.42, .50, .76];
export async function demo(ctx) {
  const { stage, roomLight, shadowAt } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), none = Object.fromEntries(K.opens.map(o => [o.name, 0]));
  // inside, the same sun as outside: it comes in at the wide window
  const onView = (i, v) => { if (!v.inside) return; ctx.setState(roomLight(ctx, { size: 3, sun: SUN, name: 'workshop_day' }), false, true); shadowAt(ctx, [0, 1.2, 0], 4.2, { deep: 3 }); };
  return stage(ctx, K, { kind: 'yard', sun: SUN, onView, views: [{ pos: [5.6, 2.9, 14.6], look: [.1, 1.85, 0], fov: 40, set: { open: none } }, { pos: [1.55, 1.75, 1.15], look: [-.75, 1.15, -1.2], fov: 72, inside: true, set: { open: none } }, { pos: [1.1, 1.65, -1.05], look: [-.75, 1.05, 1.4], fov: 66, inside: true, set: { open: { ...none, 'window casement': .8, 'vice jaw': .6, 'vice handle': .1 } } },
    { pos: [.95, 1.85, -.05], look: [.35, .85, -1.5], fov: 58, inside: true, set: { open: { ...none, 'drawer 1': 1, 'drawer 2': .7, 'drawer 3': .4, 'drawer 4': .9 } } }, { pos: [-.35, 1.35, .30], look: [-1.75, .70, -.45], fov: 56, inside: true, set: { open: { ...none, grindstone: .3 } } }, { pos: [3.6, 1.8, 7.2], look: [.45, 1.45, .8], fov: 42, set: { open: { ...none, 'front door': .9, 'window casement': 1 } } }, { pos: [-.35, 1.55, .10], look: [1.95, 1.12, -.05], fov: 70, inside: true, set: { open: none } }] });
}
