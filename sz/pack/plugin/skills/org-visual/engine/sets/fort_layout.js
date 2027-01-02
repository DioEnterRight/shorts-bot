// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_layout.js: shared contract of the FORT sets (old fortress on a rock: vaulted tunnel with a heavy door, rooms, exterior, barn).
// Units: metres, Y up. Tunnel axes: +X = right when looking at the door, +Z = from the door along the tunnel toward the stairs. A figure is about 1.75 m tall.
// Exports: dimensions (TUN, DOOR, VAULT_N, SHAFT, NICHE, STAIRS), wall lantern places LAMPS, local marks P, the palette PAL, default origins ORIGIN,
//   the post looks POST_IN (interiors) / POST_DAY (exteriors) and the light states it registers in core/layout.js STATES at load:
//   fort_tunnel, fort_tunnel_night, fort_tunnel_crowd, fort_barracks, fort_office, fort_chamber, fort_day, fort_day_front, fort_day_side, fort_barn.
//   Every module of the cluster imports this file, so the states exist as soon as one fort module is loaded. Interiors use their own
//   environment light (ctx.envs[state], built by the set) and re-centre the shadow map on their origin when their state is applied.
// Example: import { ORIGIN, PAL } from './fort_layout.js'; const t = await (await import('./fort_tunnel.js')).build(ctx); ctx.setState('fort_tunnel');
import * as THREE from 'three';
import * as L from '../core/layout.js';

const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// ── dimensions (local to each set) ──
// tunnel: half width, spring line of the vault, vault radius, apex, length z0..z1, stone course height, bench depth / height, rib positions, rib width / depth
export const TUN = { hw: 2.0, spring: 2.0, R: 2.0, apex: 4.0, z0: 0, z1: 18, course: .333, ledgeD: .34, ledgeH: .42, ribs: [4.0, 7.5, 11.0, 14.5, 17.70], ribW: .60, ribT: .25 };
// door: leaf width, height, arch radius, spring height, leaf thickness, sill, stone frame width / depth, planes of the frame front, leaf and rock;
//   heights of locks, bands and hinges from the bottom of the leaf; lockX from the left edge of the leaf
export const DOOR = { w: 1.7, h: 2.6, r: .85, ys: 1.75, t: .11, sill: .10, frame: .38, depth: .50, zFront: .07, zLeaf: .02, zRock: -.36,
  locks: [1.66, 1.19, .59], lockX: 1.39, band: [1.66, .84], hinge: [1.66, .52] };
export const VAULT_N = 11;   // stone courses of the vault (16.36° each); the air shaft replaces course SHAFT.course
export const SHAFT = { course: 4, z0: 1.2, z1: 3.2, dir: D(0, 1, .62), len: 3.4 };          // slanted air shaft in the vault; dir = direction TO its light
export const NICHE = { z: 2.15, w: .90, sill: .72, ys: 1.25, depth: .46, frame: .17 };       // guard niche in the right wall (x = +hw): sill, jambs up to ys, arch r = w / 2
// stairs up to the courtyard at the far end: opening w x (ys + w / 2), stair shaft to zEnd, its vault centre cy, door at the top
export const STAIRS = { z0: 18.35, n: 12, tread: .32, riser: .18, w: 2.4, ys: 2.1, zEnd: 22.9, cy: 4.4, doorW: 1.5, doorYs: 1.7 };
// wall lanterns: [side (-1 left, +1 right), z]; hook height 2.28 m
export const LAMPS = [[-1, 1.25], [-1, 3.35], [1, 5.7], [-1, 5.7], [-1, 9.25], [1, 9.25], [-1, 12.75], [1, 12.75], [-1, 16.2], [1, 16.2]];
// local marks in the tunnel (pos = [x, y, z], yaw around Y; 0 = facing +Z)
export const P = {
  guard: { pos: [1.22, 0, .78], yaw: 0 },            // guard right of the door, facing down the tunnel
  oldGuard: { pos: [.35, 0, 1.75], yaw: -2.2 },      // second guard leaning toward the first
  stool: { pos: [1.18, 0, 2.55] }, blanket: { pos: [1.36, 0, 3.35] }, halberdRest: { pos: [1.60, 0, 1.25] },
  visitor: { pos: [0, 0, 2.4], yaw: Math.PI },       // someone facing the door
  kneel: { pos: [.05, 0, 1.55], yaw: Math.PI },      // kneeling in front of the threshold
  letter: { pos: [.06, 1.98, DOOR.zRock + .135] },   // nail of the letter on the rock behind the door (the sheet hangs below it, 0.34 x 0.46 m)
};

// ── palette (sRGB hex): cream-sand stone, dark blue iron, brass, crimson accent ──
export const PAL = {
  rib: ['#b6ae9f', '#a8a094', '#c1b9ab', '#b0a796'],
  stone: ['#d3c7b0', '#cbbea4', '#dacfba', '#c4b69b', '#d0c3aa', '#ddd4c1', '#c9b28c', '#bfb29c', '#e2dacb', '#d6c5a2'], stoneOchre: '#c9b089', mortar: '#4e473f',
  floor: ['#bdb19c', '#b2a690', '#c6bba7', '#aa9e89'], floorPath: '#d2c9b6', ledge: ['#cdc1aa', '#c3b69c'],
  rock: '#857b72', rockDark: '#5a524c', rockLight: '#a69c92',
  iron: '#253050', ironDark: '#1c2338', ironLight: '#3c4870', ironBlack: '#1d1e26', steel: '#aab1ba', rust: '#9a5a30',
  brass: '#a88d55', brassDark: '#77633a', brassLight: '#d8c08a',
  wood: '#8a6240', woodDark: '#5c3f29', woodLight: '#b08a62', ash: '#b89a6a',
  crimson: '#b3263b', crimsonDark: '#7f1a2a', navy: '#232b4e', white: '#f1ede2', gold: '#d8a93a', black: '#1b1a1f',
  flame: '#ffb347', flameCore: '#fff0c0', coal: '#ff5a1e', skyShaft: '#cfe6ff', moonShaft: '#9db8ff',
  parchment: '#e8d6a2', parchmentDark: '#c9ae6e', wax: '#b3221f', ribbonBlue: '#3558a8', wool: '#6f6e70', tin: '#9aa0a6',
};

// ── default origins (world position of each set's local origin). Interiors sit far from everything else; the exteriors keep the original place (0, 0, 0),
//    except the barn, which is moved so it does not overlap the fortress hill. Pass o.origin to build() to place a set elsewhere.
export const ORIGIN = { tunnel: [4200, 0, 0], barracks: [4200, 0, 120], chamber: [4200, 0, 240], office: [4200, 0, 360], fortress: [0, 0, 0], barn: [0, 0, -600] };

// ── post looks. Interiors: local lights, stronger contrast. Exteriors: bright day with visible sun rays when the sun is in front of the camera.
//    The far haze and the split-tone colours are written explicitly so the look is the same after any other state of the pack.
const KEEP = { fogY: 0, farL: 0, farA: 0, shTint: [.90, .97, 1.10], hiTint: [1.06, 1.0, .92] };
export const POST_IN = { ...KEEP, aoRad: .5, aoStr: .9, bloom: .36, rays: 0, fogH: 0, fogMax: .72, sat: 1.48, contrast: .64, sharp: .6, expo: 1, split: .8, vig: .2, cs: 0 };
export const POST_DAY = { ...KEEP, aoRad: .9, aoStr: .9, bloom: .34, rays: .34, fogH: .035, fogMax: .93, sat: 1.60, contrast: .56, sharp: .5, expo: 1, split: .7, vig: .16, cs: .34 };
// the fortress stands on a high rock: its haze lies low in the valley (fog height fade from 55 m below the courtyard)
export const POST_HILLDAY = { ...POST_DAY, fogH: .05, fogY: -55, fogMax: .82 };
const shRoom = k => ({ half: 8, cx: ORIGIN[k][0], cz: ORIGIN[k][2] });
const SH_TUN = { half: 14, cx: ORIGIN.tunnel[0], cz: ORIGIN.tunnel[2] + 10 };
const SH_DAY = { half: 50, cx: 0, cz: 8, near: 10, far: 210, bias: -.00025, normalBias: .035 };
export const SUNS = { yard: D(0.45, 0.66, -0.60), front: D(-.30, .44, .85), side: D(-.62, .42, .66) };   // fortress: state sun (courtyard views), low south-west sun for views from outside (front) and a more side-on one (side)

// light states. sun = direction TO the light (in the tunnel = light from the air shaft; in the rooms = light that enters through the WINDOW, moon or dusk);
//   col / I = colour and strength; env = sky-light strength; fog = haze colour and density; night 0-1; lamps 0-1 = lanterns and candles; sky = zenith / horizon / ground (exteriors)
if (!L.STATES.fort_tunnel) Object.assign(L.STATES, {
  fort_tunnel: { sun: SHAFT.dir, col: [0.68, 0.85, 1.0], I: 12.0, env: 1.0, fog: ['#27465c', 0.020], night: 0, lamps: 1.0, sky: ['#2f66c8', '#a7c8ee', '#9b8566'], clouds: 0, post: POST_IN, shadow: SH_TUN,
    label: 'fort tunnel by day: cool beam from the air shaft + warm wall lanterns' },
  fort_tunnel_night: { sun: SHAFT.dir, col: [0.42, 0.58, 1.0], I: 4.2, env: 1.0, fog: ['#16223f', 0.016], night: 1, lamps: 0.42, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0, post: { ...POST_IN, expo: .82 }, shadow: SH_TUN,
    label: 'fort tunnel at night: moon beam from the shaft, lanterns turned low' },
  fort_tunnel_crowd: { sun: SHAFT.dir, col: [0.68, 0.85, 1.0], I: 10.0, env: 1.0, fog: ['#2c4a5a', 0.016], night: 0, lamps: 1.25, sky: ['#2f66c8', '#a7c8ee', '#9b8566'], clouds: 0, post: POST_IN, shadow: SH_TUN,
    label: 'fort tunnel full of people with lanterns: brighter, warmer' },
  // rooms: the window must be in the wall the sun points to (E = +X, N = -Z)
  fort_barracks: { sun: D(0.72, 0.50, -0.48), col: [0.48, 0.62, 1.0], I: 5.0, env: 1.0, fog: ['#1b2a4a', 0.010], night: 1, lamps: 1.0, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0, post: { ...POST_IN, expo: .9 }, shadow: shRoom('barracks'),
    label: 'barracks at night: moon through the window in the east wall + a lantern on a crate' },
  fort_office: { sun: D(0.30, 0.42, -0.86), col: [0.52, 0.66, 1.0], I: 3.5, env: 1.0, fog: ['#2a3350', 0.008], night: 0.7, lamps: 1.0, sky: ['#27356b', '#5a6aa8', '#20202a'], clouds: 0, post: { ...POST_IN, expo: 1.25 }, shadow: shRoom('office'),
    label: 'stone office in the evening: dusk through the window in the north wall + candles' },
  fort_chamber: { sun: D(0.66, 0.46, -0.60), col: [0.46, 0.60, 1.0], I: 7.5, env: 1.0, fog: ['#1b2748', 0.010], night: 1, lamps: 1.0, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0, post: { ...POST_IN, expo: 1.3 }, shadow: shRoom('chamber'),
    label: 'bedchamber at night: moon through the window in the east wall + a candle' },
  // exteriors: day. fort_day = courtyard views (sun from the north-east), fort_day_front / fort_day_side = views from outside (low sun from the south-west)
  fort_day: { sun: SUNS.yard, col: [1.0, 0.93, 0.78], I: 5.4, env: 0.62, fog: ['#a9c2e6', 0.0030], night: 0, lamps: 0, sky: ['#2f66c8', '#a7c8ee', '#6f8a4e'], clouds: 0.4, post: POST_HILLDAY, shadow: SH_DAY,
    label: 'fortress by day: courtyard, sun from the north-east, haze low in the valley' },
  fort_barn: { sun: SUNS.yard, col: [1.0, 0.93, 0.78], I: 5.4, env: 0.62, fog: ['#a9c2e6', 0.0030], night: 0, lamps: 0, sky: ['#2f66c8', '#a7c8ee', '#6f8a4e'], clouds: 0.4, post: POST_DAY,
    shadow: { ...SH_DAY, cx: ORIGIN.barn[0], cz: ORIGIN.barn[2] }, label: 'farm by day: barn and yard, sun from the north-east' },
});
Object.assign(L.STATES, {
  fort_day_front: L.STATES.fort_day_front || { ...L.STATES.fort_day, sun: SUNS.front, label: 'fortress by day, views from outside: low sun from the south-west (backlight in the courtyard, rays through the gate)' },
  fort_day_side: L.STATES.fort_day_side || { ...L.STATES.fort_day, sun: SUNS.side, label: 'fortress by day, wide views from outside: side light, towers with a lit and a shaded wall' },
});

// world position of a local point of a set placed at origin o
export const at = (o, x = 0, y = 0, z = 0) => [o[0] + x, o[1] + y, o[2] + z];
// camera [x, y, z, tx, ty, tz, fov] from local [[pos], [target], fov] for a set at origin o
export const camAt = (o, [p, t, fov]) => [o[0] + p[0], o[1] + p[1], o[2] + p[2], o[0] + t[0], o[1] + t[1], o[2] + t[2], fov];
// origin from options: o.origin or the default of the set
export const originOf = (o, k) => (o && o.origin ? [...o.origin] : [...ORIGIN[k]]);
