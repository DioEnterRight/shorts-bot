// BASIC look for the free kit: flat toon materials + one simple light rig + plain sky.
// (The premium light/colour/grade layer is NOT included — this file only makes the engine run and look clean.)
import * as THREE from 'three';

/** experiment switch kept for compatibility (always off in the kit) */
export const X = (_k: string) => false;
export const V5 = false;
export type Tod = 'day' | 'golden' | 'workshop' | 'indoor' | 'dusk' | 'sunset' | 'night' | 'festive_night' | 'interior' | 'storm' | 'neon_night' | 'candle';

/** 3-step hard toon ramp: shadow / mid / lit */
export const LOOK_RAMP = (() => {
  const d = new Uint8Array([110, 110, 130, 255, 190, 190, 200, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

/** one simple rig: warm key sun from the front-side (~40° up), cool sky fill, a little ambient */
export const LOOK_LIGHT = {sun: '#fff3e0', sunI: 3.5, sunOff: [8, 9, 7] as [number, number, number], skyFill: '#a9c4ee', groundFill: '#c9a983', hemiI: 0.9, amb: '#ffffff', ambI: 0.25};

type Sky = {stops: [number, string][]; cap: string; skyline: [string, string]; cloud: string; cloudShade: string; glow?: [number, string]};
const SKY: Sky = {stops: [[0, '#4a86d8'], [0.6, '#9cc4ee'], [1, '#e8eff4']], cap: '#4a86d8', skyline: ['rgba(160,184,220,.7)', 'rgba(140,164,206,.75)'], cloud: 'rgba(255,255,255,.95)', cloudShade: 'rgba(170,182,220,.45)'};
const sky = (a: string, b: string, c: string): Sky => ({stops: [[0, a], [0.6, b], [1, c]], cap: a, skyline: ['rgba(160,184,220,.7)', 'rgba(140,164,206,.75)'], cloud: 'rgba(255,255,255,.95)', cloudShade: 'rgba(170,182,220,.45)'});
export const LOOK_SKY: Record<Tod, Sky> = {day: SKY, golden: sky('#6a8ed0', '#f3c88a', '#f8d8a0'), workshop: SKY, indoor: SKY, interior: SKY,
  dusk: sky('#2a3a6a', '#8a6a9a', '#e8a080'), sunset: sky('#4a4a8a', '#e87a5a', '#f6b878'), night: sky('#0a1030', '#1a2a5a', '#2a3a6a'),
  festive_night: sky('#140a30', '#2a1a5a', '#4a2a6a'), storm: sky('#3a4250', '#5a6270', '#7a8290'), neon_night: sky('#0a0a20', '#1a1040', '#3a1a5a'), candle: sky('#0a1030', '#1a2a5a', '#2a3a6a')};
type Light = typeof LOOK_LIGHT & {fog?: [string, number, number]; exposure?: number};
/** one light rig per time of day (07_BASIC_LIGHT): key sun/moon + sky fill + ambient; fog = [colour, near, far] for depth */
export const LOOK_LIGHTS: Record<Tod, Light> = {
  day: {...LOOK_LIGHT, sunI: 2.7, hemiI: 0.75, ambI: 0.18, fog: ['#e8eff4', 40, 140]},   // style_spec value_mean <= 0.71: the sun alone must not bleach sand and whitewash
  workshop: LOOK_LIGHT, indoor: {...LOOK_LIGHT, sunI: 1.6, hemiI: 1.2, ambI: 0.45},
  golden: {sun: '#ffc27a', sunI: 3.6, sunOff: [12, 5, 6], skyFill: '#a8b8e8', groundFill: '#d8a070', hemiI: 0.8, amb: '#ffe0c0', ambI: 0.22, fog: ['#f8d8a0', 35, 130]},
  sunset: {sun: '#ff9a5a', sunI: 3.0, sunOff: [14, 3, 4], skyFill: '#8a7ab8', groundFill: '#c87a5a', hemiI: 0.7, amb: '#ffc0a0', ambI: 0.2, fog: ['#f6b878', 30, 120]},
  dusk: {sun: '#ffb08a', sunI: 1.6, sunOff: [12, 4, 6], skyFill: '#7a7ab8', groundFill: '#8a6a7a', hemiI: 0.9, amb: '#c0b0e0', ambI: 0.3, fog: ['#8a6a9a', 25, 100]},
  night: {sun: '#9ab8ff', sunI: 1.4, sunOff: [-6, 10, 6], skyFill: '#4a6ac0', groundFill: '#34345a', hemiI: 1.0, amb: '#6a7ac8', ambI: 0.45, fog: ['#1e2c60', 24, 100]},   // refs: night is a readable blue, not dark
  festive_night: {sun: '#ffd0a0', sunI: 0.9, sunOff: [-6, 10, 6], skyFill: '#5a4aa8', groundFill: '#4a2a3a', hemiI: 0.8, amb: '#a07ac0', ambI: 0.4, fog: ['#2a1a5a', 20, 90]},
  neon_night: {sun: '#c0a0ff', sunI: 0.8, sunOff: [-6, 10, 6], skyFill: '#6a3aa8', groundFill: '#3a2a4a', hemiI: 0.8, amb: '#8a5ac0', ambI: 0.45, fog: ['#1a1040', 18, 80]},
  storm: {sun: '#c8d0e0', sunI: 1.4, sunOff: [4, 12, 6], skyFill: '#7a8290', groundFill: '#4a4a52', hemiI: 1.0, amb: '#a0a8b8', ambI: 0.35, fog: ['#5a6270', 12, 60]},
  interior: {sun: '#ffe8c8', sunI: 1.4, sunOff: [3, 9, 8], skyFill: '#d8d0c0', groundFill: '#a8906a', hemiI: 1.1, amb: '#fff0d8', ambI: 0.45},
  candle: {sun: '#ffb060', sunI: 0.8, sunOff: [2, 6, 6], skyFill: '#4a3a5a', groundFill: '#3a2a20', hemiI: 0.6, amb: '#ffb070', ambI: 0.3},
};

/** light colour on the drawn characters per time of day (references: the flat paint takes the set's light - warm at
 *  golden hour, blue-violet at night) and how dark their one cel shadow band is */
export const CHAR_TINT: Record<Tod, string> = {day: '#ffffff', workshop: '#fbf4ea', indoor: '#fff6ec', interior: '#fff3e2', golden: '#ffe6c4',
  sunset: '#ffd2b8', dusk: '#d8cdf0', night: '#aeb8e8', festive_night: '#d8bce8', neon_night: '#c8b0f0', storm: '#c8ccd8', candle: '#ffcc96'};
export const CHAR_SHADE: Record<Tod, number> = {day: 1, workshop: 1, indoor: 1, interior: 1, golden: 1, sunset: 1, dusk: 1,
  night: 1, festive_night: 1, neon_night: 1, storm: 1, candle: 1};   // 1 = no shading band: the characters stay flat paper

/** colours are used as given (no harmonising) */
export const lookPal = (c: string) => c;
export const lookColor = (c: THREE.ColorRepresentation) => new THREE.Color(c);
export const lookHex = (c: string) => '#' + new THREE.Color(c).getHexString();
export const lookToon = (o: THREE.MeshToonMaterialParameters, _gloss = 0) => new THREE.MeshToonMaterial({...o, gradientMap: LOOK_RAMP});

/** ground colours + shadow-map size used by the kits */
export const LOOK_PREM = {shadow: {extent: 20, mapSize: 2048, dist: 40, far: 90}, asphalt: '#5c5e6c', sidewalk: '#b9b3a8'};
export const todAt = (_f: number): Tod => 'day';
