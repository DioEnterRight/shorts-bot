// BASIC look for the free kit: flat toon materials + one simple light rig + plain sky.
// (The premium light/colour/grade layer is NOT included — this file only makes the engine run and look clean.)
import * as THREE from 'three';

/** experiment switch kept for compatibility (always off in the kit) */
export const X = (_k: string) => false;
export const V5 = false;
export type Tod = 'day' | 'golden' | 'workshop' | 'indoor' | 'dusk' | 'sunset' | 'night' | 'festive_night' | 'interior' | 'storm' | 'neon_night' | 'candle'
  | 'snow_day' | 'moon_snow' | 'tech_white' | 'fire' | 'space';   // reel rigs (14_REEL_LOOK §3)

/** 3-step hard toon ramp: shadow / mid / lit */
export const LOOK_RAMP = (() => {
  const d = new Uint8Array([110, 110, 130, 255, 190, 190, 200, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

/** one simple rig: warm key sun from the front-side (~40° up), cool sky fill, a little ambient */
/** the owner's animated-shorts-kit day rig (look.ts DAY_C2, Colour v2): sun 6.4 x 0.88, plum-blue sky fill so shadows land
 *  cool, warm floor bounce, neutral rim. Golden = GOLDEN_C2. Rendered through the kit's neutral tone map + grade. */
export const LOOK_LIGHT = {sun: '#fff3e2', sunI: 5.63, sunOff: [8, 8.2, 7.8] as [number, number, number], skyFill: '#b4b8dc', groundFill: '#c8ae9a', hemiI: 1.57,
  amb: '#c0c2dc', ambI: 0.235, rim: '#e4e6f4', rimI: 0.9, bounce: '#ffd8b0', bounceI: 0.3} as {sun: string; sunI: number; sunOff: [number, number, number]; skyFill: string;
  groundFill: string; hemiI: number; amb: string; ambI: number; rim?: string; rimI?: number; bounce?: string; bounceI?: number};
const KIT_GOLDEN = {sun: '#ffb46c', sunI: 6.0, sunOff: [12, 5, 4.5] as [number, number, number], skyFill: '#9a9ccc', groundFill: '#c89478', hemiI: 1.35,
  amb: '#b8a6cc', ambI: 0.18, rim: '#ffd6b0', rimI: 0.8, bounce: '#ffb880', bounceI: 0.34};

type Sky = {stops: [number, string][]; cap: string; skyline: [string, string]; cloud: string; cloudShade: string; glow?: [number, string]};
const SKY: Sky = {stops: [[0, '#4a86d8'], [0.6, '#9cc4ee'], [1, '#e8eff4']], cap: '#4a86d8', skyline: ['rgba(160,184,220,.7)', 'rgba(140,164,206,.75)'], cloud: 'rgba(255,255,255,.95)', cloudShade: 'rgba(170,182,220,.45)'};
const sky = (a: string, b: string, c: string): Sky => ({stops: [[0, a], [0.6, b], [1, c]], cap: a, skyline: ['rgba(160,184,220,.7)', 'rgba(140,164,206,.75)'], cloud: 'rgba(255,255,255,.95)', cloudShade: 'rgba(170,182,220,.45)'});
export const LOOK_SKY: Record<Tod, Sky> = {day: SKY, golden: sky('#6a8ed0', '#f3c88a', '#f8d8a0'), workshop: SKY, indoor: SKY, interior: SKY,
  dusk: sky('#2a3a6a', '#8a6a9a', '#e8a080'), sunset: sky('#4a4a8a', '#e87a5a', '#f6b878'), night: sky('#0a1030', '#1a2a5a', '#2a3a6a'),
  festive_night: sky('#140a30', '#2a1a5a', '#4a2a6a'), storm: sky('#3a4250', '#5a6270', '#7a8290'), neon_night: sky('#0a0a20', '#1a1040', '#3a1a5a'), candle: sky('#0a1030', '#1a2a5a', '#2a3a6a'),
  snow_day: sky('#7ea6d8', '#c4d8ee', '#eef3f8'), moon_snow: sky('#0c1838', '#1c3060', '#3a5088'), tech_white: sky('#dfe6ee', '#eef2f6', '#f8fafc'),
  fire: sky('#2a1a22', '#6a2a1a', '#c8642a'), space: sky('#000006', '#040818', '#0a1a3a')};
type Light = typeof LOOK_LIGHT & {fog?: [string, number, number]; exposure?: number};
/** one light rig per time of day (07_BASIC_LIGHT): key sun/moon + sky fill + ambient; fog = [colour, near, far] for depth */
export const LOOK_LIGHTS: Record<Tod, Light> = {
  day: {...LOOK_LIGHT, fog: ['#bcd2ee', 16, 120]},   // kit LOOK_FOG day
  workshop: {...LOOK_LIGHT, sunI: LOOK_LIGHT.sunI * 0.28, hemiI: LOOK_LIGHT.hemiI * 0.24, ambI: LOOK_LIGHT.ambI * 0.34, rimI: 0.27},   // kit LOOK_PREM.interior scaling
  indoor: {...LOOK_LIGHT},
  golden: {...KIT_GOLDEN, fog: ['#e8b49c', 30, 170]},
  sunset: {sun: '#ff9a5a', sunI: 3.0, sunOff: [14, 3, 4], skyFill: '#8a7ab8', groundFill: '#c87a5a', hemiI: 0.7, amb: '#ffc0a0', ambI: 0.2, fog: ['#f6b878', 30, 120]},
  dusk: {sun: '#ffb08a', sunI: 1.6, sunOff: [12, 4, 6], skyFill: '#7a7ab8', groundFill: '#8a6a7a', hemiI: 0.9, amb: '#c0b0e0', ambI: 0.3, fog: ['#8a6a9a', 25, 100]},
  night: {sun: '#aab8e0', sunI: 1.45, sunOff: [-6, 10, 6], skyFill: '#5e6aa4', groundFill: '#3c3a52', hemiI: 1.0, amb: '#7e82b0', ambI: 0.45, fog: ['#2a2e56', 24, 100]},   // refs: night is a readable blue, not dark
  festive_night: {sun: '#ffd0a0', sunI: 0.9, sunOff: [-6, 10, 6], skyFill: '#5a4aa8', groundFill: '#4a2a3a', hemiI: 0.8, amb: '#a07ac0', ambI: 0.4, fog: ['#2a1a5a', 20, 90]},
  neon_night: {sun: '#c0a0ff', sunI: 0.8, sunOff: [-6, 10, 6], skyFill: '#6a3aa8', groundFill: '#3a2a4a', hemiI: 0.8, amb: '#8a5ac0', ambI: 0.45, fog: ['#1a1040', 18, 80]},
  storm: {sun: '#c8d0e0', sunI: 1.4, sunOff: [4, 12, 6], skyFill: '#7a8290', groundFill: '#4a4a52', hemiI: 1.0, amb: '#a0a8b8', ambI: 0.35, fog: ['#5a6270', 12, 60]},
  // reel rigs (2026-12, 14_REEL_LOOK §3): bright snow bounce / moonlit snow + warm practicals / white tech room / fire light / hard space sun
  snow_day: {sun: '#f4f6ff', sunI: 5.0, sunOff: [6, 9, 8], skyFill: '#c8d8f0', groundFill: '#f0f4fa', hemiI: 1.9, amb: '#d0dcf0', ambI: 0.35, rim: '#ffffff', rimI: 0.8, bounce: '#e8f0ff', bounceI: 0.6, fog: ['#dde8f4', 20, 130]},
  moon_snow: {sun: '#aebcf0', sunI: 1.7, sunOff: [-5, 11, 6], skyFill: '#4a5a88', groundFill: '#4a5470', hemiI: 0.85, amb: '#5e6a90', ambI: 0.45, rim: '#b8c8ff', rimI: 0.7, fog: ['#1e2c58', 24, 110]},
  tech_white: {sun: '#ffffff', sunI: 3.2, sunOff: [2, 12, 4], skyFill: '#e8f0ff', groundFill: '#dfe4ea', hemiI: 2.0, amb: '#eef2f8', ambI: 0.6, rim: '#cfe6ff', rimI: 0.6, fog: ['#e6ebf2', 20, 90]},
  fire: {sun: '#ff8a3a', sunI: 4.2, sunOff: [10, 4, 5], skyFill: '#6a4a5a', groundFill: '#6a3020', hemiI: 0.9, amb: '#a05030', ambI: 0.35, rim: '#ffb070', rimI: 1.1, fog: ['#5a3a34', 14, 80]},
  space: {sun: '#ffffff', sunI: 6.0, sunOff: [12, 6, 4], skyFill: '#1a2a5a', groundFill: '#2a4a8a', hemiI: 0.6, amb: '#2a3a6a', ambI: 0.2, rim: '#7ab0ff', rimI: 1.2, fog: ['#05070f', 60, 400]},
  interior: {sun: '#ffe8c8', sunI: 1.4, sunOff: [3, 9, 8], skyFill: '#d8d0c0', groundFill: '#a8906a', hemiI: 1.1, amb: '#fff0d8', ambI: 0.45},
  candle: {sun: '#ffb060', sunI: 0.8, sunOff: [2, 6, 6], skyFill: '#4a3a5a', groundFill: '#3a2a20', hemiI: 0.6, amb: '#ffb070', ambI: 0.3},
};

/** light colour on the drawn characters per time of day (references: the flat paint takes the set's light - warm at
 *  golden hour, blue-violet at night) and how dark their one cel shadow band is */
export const CHAR_TINT: Record<Tod, string> = {day: '#ffffff', workshop: '#fbf4ea', indoor: '#fff6ec', interior: '#fff3e2', golden: '#ffe6c4',
  sunset: '#ffd2b8', dusk: '#d8cdf0', night: '#aeb8e8', festive_night: '#d8bce8', neon_night: '#c8b0f0', storm: '#c8ccd8', candle: '#ffcc96',
  snow_day: '#f4f8ff', moon_snow: '#b8c6ee', tech_white: '#ffffff', fire: '#ffc8a0', space: '#dfe6ff'};

/** colours are used as given (no harmonising) */
export const lookPal = (c: string) => c;
export const lookColor = (c: THREE.ColorRepresentation) => new THREE.Color(c);
export const lookHex = (c: string) => '#' + new THREE.Color(c).getHexString();
export const lookToon = (o: THREE.MeshToonMaterialParameters, _gloss = 0) => new THREE.MeshToonMaterial({...o, gradientMap: LOOK_RAMP});

/** ground colours + shadow-map size used by the kits */
export const LOOK_PREM = {shadow: {extent: 20, mapSize: 2048, dist: 40, far: 90}, asphalt: '#5c5e6c', sidewalk: '#b9b3a8'};
export const todAt = (_f: number): Tod => 'day';

/** 'reel' style sky (places ReelSky dome + the haze colour): [zenith, mid, horizon]; horizon = the fog colour so the
 *  far ground and backdrop hills melt into the sky like the reels' soft aerial perspective */
export const REEL_SKY: Record<Tod, [string, string, string]> = {
  day: ['#4f8ddc', '#a2c4ea', '#dde7f1'], indoor: ['#4f8ddc', '#a2c4ea', '#dde7f1'], interior: ['#4f8ddc', '#a2c4ea', '#dde7f1'], workshop: ['#4f8ddc', '#a2c4ea', '#dde7f1'],
  golden: ['#7487c4', '#efc490', '#f7d9ae'], sunset: ['#55589a', '#e8886a', '#f6be90'], dusk: ['#2c3870', '#8a6a9e', '#d89c94'],
  night: ['#0b1230', '#1d2d5e', '#36487c'], candle: ['#0b1230', '#1d2d5e', '#36487c'], festive_night: ['#160c34', '#2c1c5c', '#4c2e70'],
  neon_night: ['#0a0a22', '#1c1244', '#3c1e60'], storm: ['#3c4452', '#5c6472', '#7c8492'],
  snow_day: ['#78a2d6', '#c2d6ee', '#e8eff7'], moon_snow: ['#0b1636', '#1e3262', '#3c548a'], tech_white: ['#dce4ee', '#eef2f7', '#f6f8fb'],
  fire: ['#2a1820', '#7a2e1c', '#d0702e'], space: ['#000005', '#03071a', '#0c1c40']};
