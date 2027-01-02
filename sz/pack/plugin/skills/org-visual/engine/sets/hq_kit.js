// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hq_kit.js: shared layout, light states and helpers of the company headquarters family:
//   sets/hq.js (building shell: four floors around an atrium, glass facades, roof sign), sets/atrium.js (atrium and lobby dressing), sets/boardroom.js (board room),
//   props/office*.js (CEO office furniture and props), sets/skyline.js (ring of city towers around the block). sets/datacenter.js is a separate interior with its own origin.
// Units: metres, Y up. All modules of the family build in the same LOCAL frame and share one origin (o.origin, default HQ_ORIGIN; optional o.rot = Y rotation),
// so they line up when built together. Local plan (top view, north up, +X = east, +Z = south):
//
//        z = -22 +--------------------------- HQ (4 floors + roof, x -24..18) ------------------------------+
//                |  open office (x < -12)  |  ATRIUM (void from lobby to skylight, LED wall on z = -18)  |  open office (x > 6)
//        z =   0 +-- balustrade -----------+-------------------------------------------------------------+
//                |  CORRIDOR (4th floor, z 0..5) above the lobby
//        z =   5 +-- small offices --------+------- BOARD ROOM (x -6..8) -------+--- CEO OFFICE (x 8..18) ---+   (glass partitions)
//        z =  12 +-------------------------- south glass facade (street side) ----------------------------+     x = 18: east facade
//   Floors at y 0 (lobby, 4.5 m high), 4.5, 8.5 and 12.5 (TOP, 4th floor: ceiling 15.9, roof slab 16.35). The street side is +Z (z > 12).
// Exports: HQ_ORIGIN, FLOORS, TOP, CEIL, SLAB, HQ, OFFICE, BOARD, CORR, ATRIUM, LOBBY, P (anchors, local), PAL (palette), POST_HQ, SH_HQ,
//   root(ctx, name) / placeRoot(group, o) (group at the origin), camsW(group, cams) (local {p, l, fov} -> world [x, y, z, tx, ty, tz, fov]), spotsW(group, spots, o),
//   toW(group, x, y, z) (local -> world Vector3), capFont() (loads the pack caption font as 'CapFont'), bakeInteriorEnvs(ctx) (interior sky light 'hq_*_in'),
//   loadSky(ctx, state) (sky dome for a state: the matching world/skies.js city preset, else the pack skies), drawMark / drawBrand (abstract mark + plain lettering, no logo).
// Light states registered here (core/layout.js STATES):
//   hq_eve   evening, low warm sun from the west, warm lamps on, pink dusk sky (the CEO office at night-fall)
//   hq_day   bright clear morning, high sun from the south-east, lamps nearly off (board room, corridor, office in the morning)
//   hq_cold  cold overcast morning, low cool sun, half the lamps (atrium and lobby, empty office)
//   hq_night night, weak blue moonlight, all lamps on (board room crisis meeting)
//   Interior shots call ctx.setState(name, true): it uses the interior sky light ctx.envs[name + '_in'] baked by bakeInteriorEnvs(ctx).
// Example: import { HQ_ORIGIN, bakeInteriorEnvs } from './hq_kit.js'; bakeInteriorEnvs(ctx); ctx.setState('hq_cold', true);
import * as THREE from 'three';
import * as L from '../core/layout.js';

// default world position of the local origin (far from the pack sets; the skyline ring and its hills reach 3.2 km around it)
export const HQ_ORIGIN = [0, 0, 9000];

// ── building and rooms (local) ────────────────────────────────────────────────
// floor levels of the HQ (the ground floor is a tall lobby)
export const FLOORS = [0, 4.5, 8.5, 12.5];
// 4th floor: floor 12.5, suspended ceiling 15.9, top of the roof slab 16.35
export const TOP = 12.5, CEIL = 3.4, SLAB = 0.45;
export const HQ = { x0: -24, x1: 18, z0: -22, z1: 12, roof: 16.35 };
// CEO office: south and east = outer facade, north and west = glass partitions
export const OFFICE = { x0: 8.0, x1: 18.0, z0: 5.0, z1: 12.0, y: TOP };
// board room (sets/boardroom.js furnishes it)
export const BOARD = { x0: -6.0, x1: 8.0, z0: 5.0, z1: 12.0, y: TOP };
// 4th-floor corridor (balustrade above the atrium at z = 0)
export const CORR = { x0: HQ.x0, x1: HQ.x1, z0: 0.0, z1: 5.0, y: TOP };
// atrium void with a skylight; LED wall on the north wall z = -18
export const ATRIUM = { x0: -12.0, x1: 6.0, z0: -18.0, z1: 0.0, y0: 0, y1: HQ.roof };
// ground-floor lobby, glazed to the street (z = 12), entrance at x = -2
export const LOBBY = { x0: HQ.x0, x1: HQ.x1, z0: HQ.z0, z1: HQ.z1, y: 0, h: 4.5 };

// ── anchors (local) ───────────────────────────────────────────────────────────
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const P = {
  // CEO office: desk by the south window, the CEO sits with his back to the window facing north (into the room); the city is behind him
  desk: V(13.2, TOP, 9.4), deskW: 2.2, deskD: 0.95, deskH: 0.75,
  chair: V(13.2, TOP, 10.35),
  ceo: V(13.2, TOP, 10.30),
  laptop: V(13.05, TOP + 0.75, 9.45), laptopYaw: Math.PI,
  chipModel: V(12.55, TOP + 0.75, 9.2),
  photo: V(12.8, TOP + 0.75, 9.12), photoYaw: Math.atan2(11.9 - 12.8, 7.2 - 9.12),
  lamp: V(12.32, TOP + 0.75, 9.68),
  sofa: V(16.6, TOP, 6.6), orgChart: V(8.06, TOP + 1.55, 8.4),
  officeDoor: V(10.2, TOP, 5.0),
  shelf: V(17.85, TOP, 8.2),
  // corridor and atrium: a walk along the 4th-floor corridor ending behind the office door
  walk: [V(-14, TOP, 2.6), V(-4, TOP, 2.5), V(4, TOP, 2.6), V(9.6, TOP, 3.4), V(10.2, TOP, 5.6)],
  // LED wall on the atrium north wall (a plane at z, facing +Z)
  ledWall: { x0: -7.5, x1: 1.5, y0: 2.4, y1: 8.22, z: -17.85 },
  // where a crowd stands under the LED wall
  lobbyCrowd: { x0: -7.2, x1: 1.2, z0: -12.0, z1: -6.0 },
  // revolving entrance door
  lobbyDoor: V(-2.0, 0, 12.0),
  // board room: long table along X, 8 seats (3 + 3 along the sides, chairman at x -2.6, one more at x 4.6), table lamp
  boardTable: V(1.0, TOP, 8.5), boardTableL: 7.6, boardTableW: 1.7,
  boardSeats: [-1.4, 0.6, 2.6].flatMap(x => [V(x, TOP, 7.25), V(x, TOP, 9.75)]).concat([V(-2.6, TOP, 8.5), V(4.6, TOP, 8.5)]),
  boardLamp: V(1.0, TOP + 0.75, 8.5),
};

// ── palette (sRGB hex): warm oak, light concrete, white walls, black steel frames, a green accent ─
export const PAL = {
  oak: '#c2a07a', oakLight: '#d4b690', oakDark: '#8a6a4a', walnut: '#5e3f2a', concrete: '#a9a59d', concreteLight: '#c4c0b7', terrazzo: '#d6d1c6',
  wallWhite: '#e9e5dc', plaster: '#ddd6c9', steel: '#2b2d31', steelLight: '#5a5e66', alu: '#b9bdc2', glass: '#9fc3c9', frost: '#e8eef0',
  carpet: '#5d6470', carpetWarm: '#7a6b5c', rug: '#8c7b68', leather: '#1e1c1d', leatherHi: '#4a4448', fabric: '#6f7f8c', fabricWarm: '#b98c5a',
  green: '#3f9a6e', greenDark: '#2f6f50', greenGlow: '#7fe8b4', plant: '#4c7a32', plantLight: '#7fae4a', pot: '#d8d2c6',
  screen: '#0f1216', screenUI: '#f4f6f8', red: '#d6332b', redDark: '#9e2018', amber: '#f2a93b',
  asphalt: '#4b4c50', curb: '#b7b3aa', sidewalk: '#bdb6aa',
  cityA: '#aab0b8', cityB: '#cdc5b6', cityC: '#949ba4', cityGlass: '#8a9cad', windowWarm: '#ffd59a', windowCool: '#cfe6ff',
  ink: '#17161a', white: '#f3efe6',
};

// ── light states ──────────────────────────────────────────────────────────────
// post look of the episode (the engine defaults, written out so a switch from another state never keeps that state's look)
export const POST_HQ = { fogH: .035, fogY: 0, fogMax: .93, aoStr: .7, aoRad: .7, cs: 0, rays: 0, thr: 3.0, bloom: .28, expo: 1.0, contrast: .36, sat: 1.52, vig: 0, lift: 0, sharp: .4,
  split: 0, farL: 0, farA: 0, fogInt: 0, uwDen: 0, caust: 0, tint: [1.03, 1.0, .965] };
// sun shadow frame of the episode: 100 x 100 m around the building (views move the centre with ctx.setShadowCenter / ctx.setShadow)
export const SH_HQ = { half: 50, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035, cx: HQ_ORIGIN[0] + 6, cz: HQ_ORIGIN[2] + 4 };
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// sun = direction TO the sun; col / I = sun colour and strength; env = sky light; fog = [colour, density]; night 0-1 = lit city windows; lamps 0-1 = desk and ceiling lamps;
// sky = [zenith, horizon, ground] (used for the interior sky light)
if (!L.STATES.hq_eve) Object.assign(L.STATES, {
  hq_eve: { sun: D(-0.80, 0.16, 0.58), col: [1.0, 0.72, 0.62], I: 1.8, env: 0.6, fog: ['#b9a0b4', 0.0022], night: 0.75, lamps: 1.0, sky: ['#34478c', '#eaa8a4', '#4a4650'], clouds: 0.35,
    post: POST_HQ, shadow: SH_HQ, label: 'headquarters: evening, low warm sun, lamps on' },
  hq_day: { sun: D(0.55, 0.62, 0.56), col: [1.0, 0.94, 0.84], I: 4.4, env: 0.95, fog: ['#a9c0de', 0.0020], night: 0.0, lamps: 0.25, sky: ['#2f66c8', '#9cc3ee', '#6e6a62'], clouds: 0.45,
    post: POST_HQ, shadow: SH_HQ, label: 'headquarters: bright morning' },
  hq_cold: { sun: D(0.78, 0.30, 0.55), col: [0.86, 0.90, 1.0], I: 2.6, env: 1.05, fog: ['#b4c2d4', 0.0030], night: 0.1, lamps: 0.5, sky: ['#6f8cb8', '#d3dbe4', '#6d6f72'], clouds: 0.8,
    post: POST_HQ, shadow: SH_HQ, label: 'headquarters: cold overcast morning' },
  hq_night: { sun: D(-0.3, 0.55, -0.78), col: [0.55, 0.65, 1.0], I: 0.35, env: 0.22, fog: ['#27324a', 0.0025], night: 1.0, lamps: 1.0, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0.25,
    post: POST_HQ, shadow: SH_HQ, label: 'headquarters: night' },
});
export const HQ_STATES = ['hq_eve', 'hq_day', 'hq_cold', 'hq_night'];

// ── interior sky light: warm white ceiling, a bright band of windows in the horizon colour, warm floor; no sun or clouds (ctx.envs[name + '_in']) ─
const lin = h => new THREE.Color(h).convertSRGBToLinear();
export function bakeInteriorEnvs(ctx, names = HQ_STATES) {
  const todo = names.filter(n => L.STATES[n] && !ctx.envs[n + '_in']); if (!todo.length) return;
  const u = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 zen, hor, gnd;
      void main(){ vec3 d = normalize(vD); float up = max(d.y, 0.); vec3 c = mix(hor, zen, pow(up, .5)); c = mix(c, hor * 1.08, exp(-up * 14.) * .55);
        if (d.y <= 0.) c = mix(hor * .85, gnd, smoothstep(0., -.18, d.y)); gl_FragColor = vec4(c, 1.); }` });
  const es = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), m); es.add(dome);
  for (const n of todo) { const S = L.STATES[n], k = (.35 + (1 - S.night) * .65) * 1.15, lamp = S.lamps * .7;
    u.zen.value.copy(lin('#e6e8ea')).multiplyScalar(k * .8 + lamp * .8); u.hor.value.copy(lin(S.sky[1])).lerp(lin('#eef0f2'), .6).multiplyScalar(.7 + k * .7);
    u.gnd.value.copy(lin('#c9c4ba')).multiplyScalar(k * .75 + lamp * .6);
    ctx.envs[n + '_in'] = ctx.pmrem.fromScene(es, 0, .1, 100).texture; }
  dome.geometry.dispose(); m.dispose();
}

// ── sky for a state: world/skies.js preset when the library has it, else the pack skies (sky_simple by day, sky at night); bakes the exterior sky light under the state name ─
const SKY_FALLBACK = { hq_eve: ['sky_simple', 'gold'], hq_day: ['sky_simple', 'office'], hq_cold: ['sky_simple', 'mid'], hq_night: ['sky', 'moon'] };
// matching presets of world/skies.js (the city family made for this headquarters); datacenter has no sky
export const SKY_PRESET = { hq_eve: 'city_evening', hq_day: 'city_morning', hq_cold: 'city_cold', hq_night: 'city_night' };
export async function loadSky(ctx, state = 'hq_day', { preset = null, center = null } = {}) {
  const lib = await ctx.optional('world/skies'), name = preset || SKY_PRESET[state];
  if (lib && lib.build && name && (!lib.PRESETS || lib.PRESETS[name])) {
    try { const sky = await lib.build(ctx, { preset: name, backdrop: false, center: center || [HQ_ORIGIN[0], HQ_ORIGIN[2]] }); sky.bake(state);
      // keep the dome around the camera (a dome fixed at the world origin would not surround a set at a far origin)
      ctx.preRender.push(() => { const d = sky.dome; if (d) { d.position.copy(ctx.camera.position); d.updateMatrixWorld(); } }); return sky; }
    catch (e) { console.warn('hq sky: ' + (e && e.message)); } }
  const [mod, nm] = SKY_FALLBACK[state] || SKY_FALLBACK.hq_day, m = await ctx.optional('world/' + mod); if (!m) return null;
  const sky = await m.build(ctx, { state: nm }); sky.set(nm); sky.bake(state); return sky;
}

// ── placement ─────────────────────────────────────────────────────────────────
// every module builds into a group at the scene origin with identity transform (lights aim with lookAt in local coordinates) and is placed at the end
export function root(ctx, name) { const g = new THREE.Group(); g.name = name; ctx.scene.add(g); return g; }
export function placeRoot(g, o = {}, def = HQ_ORIGIN) { const org = o.origin || def; g.position.set(org[0], org[1] || 0, org[2]); g.rotation.set(0, o.rot || 0, 0); g.updateMatrixWorld(true); return g; }
export const toW = (g, x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));
export function camsW(g, cams) { const out = {}; for (const [k, c] of Object.entries(cams)) { const p = toW(g, ...c.p), l = toW(g, ...c.l); out[k] = [p.x, p.y, p.z, l.x, l.y, l.z, c.fov]; } return out; }
export function spotsW(g, spots, o = {}) { const out = {}; for (const [k, s] of Object.entries(spots)) out[k] = { ...s, pos: g.localToWorld(s.pos.clone()), yaw: (s.yaw || 0) + (o.rot || 0) }; return out; }

// the caption font of the pack (core/Montserrat.ttf, OFL) registered as 'CapFont'; signs fall back to Helvetica when it is missing
let _font = null;
export const capFont = () => _font ??= (async () => { try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('hq: caption font missing, using a fallback'); } })();

// abstract brand mark (no real logo): three stacked rounded bars that step to the right, drawn into a square of size s at (x, y)
export function drawMark(g, x, y, s, col) {
  g.save(); g.fillStyle = col; const h = s * .22, gap = s * .17, r = h / 2;
  for (let i = 0; i < 3; i++) { const w = s * (.62 + i * .19), yy = y + i * (h + gap), xx = x + s - w; g.beginPath(); g.roundRect(xx, yy, w, h, r); g.fill(); }
  g.restore();
}
// brand lettering: mark + name in plain type, centred in a w x h box
export function drawBrand(g, w, h, { name = 'HEADQUARTERS', bg = null, fg = '#f4f3ee', mark = PAL.green, size = .78, font = 'CapFont, Helvetica, sans-serif' } = {}) {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  let s = h * size; g.font = `800 ${s}px ${font}`; let tw = g.measureText(name).width;
  const fit = (w * .94) / (s * 1.14 + tw); if (fit < 1) { s *= fit; g.font = `800 ${s}px ${font}`; tw = g.measureText(name).width; }
  const ms = s * .82, gap = s * .32, tot = ms + gap + tw, x0 = (w - tot) / 2;
  drawMark(g, x0, (h - ms) / 2, ms, mark); g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(name, x0 + ms + gap, h / 2 + s * .04);
}
