// ENGINE kits/places: data-driven sets (library/environments/places.json). One generic builder per element kind, so a new
// place is data, not code. Each place is built around its own centre p with the camera on +z looking -z (az 0).
import React from 'react';
import * as THREE from 'three';
import PLACES from '../../../../../library/environments/places.json';
import THINGS from '../../../../../library/environments/things.json';
import {Box, BoxC, Cyl, CylC, Cone, Sph, Hemi, Card, canvasTex, signTex, R, shade, toonMat, INK, FONT, type V3} from './prims';
import {Thing, col} from './things';
import * as PAINT from './paint';
import {Ocean, OCEAN_DAY, OCEAN_NIGHT, OCEAN_STORM, waterCols} from './ocean';
import {Fx, NoInk, autoFx, type FxKind} from './fx';
const EMITTERS = new Set(['steam', 'smoke', 'fire', 'sparks', 'embers']);   // fx els that sit at a point (the rest is weather round the camera)
import {Model} from '../models/Model';
import {CardCharacter} from '../../chars/card/CardChar';
import {REEL_SKY, LOOK_LIGHTS, type Tod} from '../../look/look';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {STYLE} from '../../look/style';

// ---------- 'reel' ground (look/style.ts): CC0 photo-PBR textures (public/textures/reel, SOURCES.md), metres per tile ----------
const REEL_TILE: Record<string, number> = {gravel: 2.2, dirt: 3, dirt2: 3, grass: 3, field: 4, planks: 2.4, floor_wood: 2, paved: 2,
  brick: 1.6, tiles: 2, concrete: 4, snow: 5, cobble: 2, sand: 4, asphalt: 4};
const reelKind = (k: string) => k === 'field' ? 'grass' : REEL_TILE[k] ? k : k === 'water' ? 'sand' : 'dirt';   // field: the meadow photo (sparse_grass reads as bare earth)
const reelTex = new Map<string, THREE.Texture>();
const useReelGround = (kind: string, size: number, zoom = 1, sizeZ = size) => {
  const k = reelKind(kind), [c0, n0] = useLoader(THREE.TextureLoader, [staticFile(`textures/reel/${k}_c.jpg`), staticFile(`textures/reel/${k}_n.jpg`)]);
  return React.useMemo(() => [c0, n0].map((t, i) => { const key = `${k}:${i}:${size}:${sizeZ}:${zoom}`;
    if (!reelTex.has(key)) { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(size / (REEL_TILE[k] * zoom), sizeZ / (REEL_TILE[k] * zoom));
      c.colorSpace = i === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace; c.anisotropy = 8; c.needsUpdate = true; reelTex.set(key, c); }
    return reelTex.get(key)!; }), [c0, n0, k, size, sizeZ, zoom]);
};
/** linear mean colour of each texture: the place's ground colour is kept (texture x colour / mean), so a place that
 *  asked for dark asphalt, pink tiles or white snow still gets that colour with the photo's detail */
const REEL_AVG: Record<string, V3> = {asphalt: [0.103, 0.101, 0.087], brick: [0.13, 0.092, 0.055], cobble: [0.282, 0.222, 0.146], concrete: [0.398, 0.23, 0.115],
  dirt2: [0.2, 0.126, 0.037], dirt: [0.496, 0.251, 0.106], field: [0.083, 0.046, 0.0046], floor_wood: [0.228, 0.112, 0.045], grass: [0.32, 0.225, 0.085],
  gravel: [0.404, 0.38, 0.319], paved: [0.081, 0.064, 0.05], planks: [0.327, 0.299, 0.240], sand: [0.226, 0.166, 0.095], snow: [0.375, 0.374, 0.386], tiles: [0.349, 0.276, 0.196]};
const reelTint = (kind: string, c: string) => { const m = REEL_AVG[reelKind(kind)], t = new THREE.Color(c);   // THREE.Color = linear
  const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // strongly tinted photos (planks, dry field: almost no blue) would get a colour cast from a per-channel ratio: keep
  // their own hue and only match the brightness; the rest match colour per channel (clamped)
  if (Math.min(...m) < 0.15 * Math.max(...m)) { const k = Math.min(2.5, Math.max(0.3, lum(t.r, t.g, t.b) / lum(m[0], m[1], m[2]))); return new THREE.Color(k, k, k); }
  const k = (x: number, a: number) => Math.min(2.2, Math.max(0.3, Math.pow(x / Math.max(a, 0.004), 0.85)));
  return new THREE.Color(k(t.r, m[0]), k(t.g, m[1]), k(t.b, m[2])); };
/** the place's own ground: half the gap to the nearest other place (max 100 m), so neighbours never overlap */
const HALF: Record<string, number> = {};
const groundHalf = (n: string) => { if (HALF[n] === undefined) { const p = PLACE[n].p; let d = 100;
  for (const [k, q] of Object.entries(PLACE)) if (k !== n) d = Math.min(d, Math.max(Math.abs(q.p[0] - p[0]), Math.abs(q.p[2] - p[2])));
  HALF[n] = Math.max(25, Math.min(50, d / 2)); } return HALF[n]; };
/** back edge of a place's ground: a sea el's water starts at e.z - 45 + 70 (Ocean p z = e.z - 45, 140 deep), so the ground
 *  stops there instead of covering the water */
const groundBack = (P: Place, half: number) => { const sea = P.els.find((e) => e.el === 'sea'); return sea ? Math.max(-half, (sea.z ?? 0) - 45 + 70 - 1) : -half; };
const ReelGround: React.FC<{kind: string; c: string; half: number; back: number; wet?: boolean}> = ({kind, c, half, back, wet}) => {
  const depth = half - back, [map, normalMap] = useReelGround(kind, half * 2, 1, depth);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (half + back) / 2]} receiveShadow><planeGeometry args={[half * 2, depth]} />
    <meshStandardMaterial map={map} normalMap={normalMap} normalScale={new THREE.Vector2(0.9, 0.9)} color={reelTint(kind, c)} roughness={wet ? 0.25 : 0.93} metalness={0} /></mesh>;
};
/** one far ground under the camera out to the haze (the reels never show the world's edge): the nearest place's texture,
 *  coarser; none when that place is indoors, has no ground of its own (pits, steps) or has a sea (the ocean sits below it) */
const FarGround: React.FC<{kind: string; c: string; at: THREE.Vector3}> = ({kind, c, at}) => {
  const [map, normalMap] = useReelGround(kind, 600, 3);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[Math.round(at.x / 50) * 50, -0.05, Math.round(at.z / 50) * 50]} receiveShadow><planeGeometry args={[600, 600]} />
    <meshStandardMaterial map={map} normalMap={normalMap} color={reelTint(kind, c)} roughness={0.95} /></mesh>;
};


/** 'reel' sky: one dome that travels with the camera (no parallax, never hides a model like a painted card): soft
 *  gradient to the haze colour, puffy shaded clouds, a sun glow (golden / sunset / dusk) or a moon + stars (night) */
const reelSkyTex = (tod: Tod) => canvasTex(`reelsky:${tod}`, 2048, 1024, (g) => {
  const [zen, mid, hor] = REEL_SKY[tod] ?? REEL_SKY.day, night = /night|candle|moon|space/.test(tod), H = 1024, Y0 = H / 2;
  const gr = g.createLinearGradient(0, 0, 0, Y0); gr.addColorStop(0, zen); gr.addColorStop(0.72, mid); gr.addColorStop(0.97, hor); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, 2048, Y0); g.fillStyle = hor; g.fillRect(0, Y0, 2048, H - Y0);
  const r = R(tod.length * 17 + 3), L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day;
  // sun / moon at the key light's direction (SphereGeometry: u = atan2(z, -x) / 2pi, v from the top)
  const [sx, sy, sz] = L.sunOff, len = Math.hypot(sx, sy, sz), u = ((Math.atan2(sz, -sx) / (2 * Math.PI)) + 1) % 1, v = Math.acos(sy / len) / Math.PI;
  const SX = u * 2048, SY = Math.min(v * H, Y0 - 40);
  if (night) { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.65})`; const s = r() < 0.1 ? 3 : 2; g.fillRect(r() * 2048, r() * Y0 * 0.85, s, s); }
    const mg = g.createRadialGradient(SX, SY, 6, SX, SY, 120); mg.addColorStop(0, 'rgba(220,230,255,.55)'); mg.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = mg; g.fillRect(SX - 130, SY - 130, 260, 260);
    g.fillStyle = '#f4f2e6'; g.beginPath(); g.arc(SX, SY, 26, 0, 7); g.fill(); }
  else { const warm = tod === 'golden' || tod === 'sunset' || tod === 'dusk', rad = warm ? 420 : 200;
    const sg = g.createRadialGradient(SX, SY, 4, SX, SY, rad); sg.addColorStop(0, warm ? 'rgba(255,244,205,.95)' : 'rgba(255,255,245,.9)'); sg.addColorStop(0.15, warm ? 'rgba(255,210,150,.55)' : 'rgba(255,252,235,.35)'); sg.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = sg; g.fillRect(SX - rad, SY - rad, rad * 2, rad * 2); }
  // clouds: clusters of soft puffs with a flat, shaded base (lit from the sun side)
  const nC = tod === 'space' ? 0 : tod === 'storm' || tod === 'fire' ? 26 : night ? 7 : 16, lit = night ? 'rgba(150,165,205,' : tod === 'fire' ? 'rgba(96,66,62,' : tod === 'storm' ? 'rgba(120,128,142,' : tod === 'golden' || tod === 'sunset' ? 'rgba(255,236,214,' : tod === 'dusk' ? 'rgba(244,196,206,' : 'rgba(255,255,255,';
  const shadeC = night ? 'rgba(40,50,90,' : tod === 'storm' ? 'rgba(60,66,80,' : tod === 'dusk' ? 'rgba(120,96,150,' : tod === 'golden' || tod === 'sunset' ? 'rgba(200,140,150,' : 'rgba(150,170,205,';
  for (let c = 0; c < nC; c++) { const cx = r() * 2048, cy = Y0 * (0.42 + r() * 0.5), w = 70 + r() * 170, base = cy + w * 0.18;
    for (let k = 0; k < 14; k++) { const px = cx + (r() - 0.5) * w * 1.6, py = cy - r() * w * 0.32, pr = w * (0.22 + r() * 0.22);
      for (const [col, dy, a] of [[shadeC, pr * 0.25, 0.5], [lit, 0, 0.92]] as [string, number, number][]) {
        const pg = g.createRadialGradient(px, py + dy, pr * 0.2, px, py + dy, pr); pg.addColorStop(0, col + a + ')'); pg.addColorStop(1, col + '0)');
        g.save(); g.beginPath(); g.rect(px - pr, py + dy - pr, pr * 2, Math.max(1, Math.min(pr * 2, base - (py + dy - pr)))); g.clip(); g.fillStyle = pg; g.fillRect(px - pr, py + dy - pr, pr * 2, pr * 2); g.restore(); } } }
});
const ReelSky: React.FC<{tod: Tod; at: THREE.Vector3}> = ({tod, at}) => <mesh position={[at.x, 0, at.z]} renderOrder={-10}>
  <sphereGeometry args={[380, 48, 24]} /><meshBasicMaterial map={reelSkyTex(tod)} side={THREE.BackSide} fog={false} toneMapped={false} depthWrite={false} /></mesh>;

type El = Record<string, any> & {el: string};
/** a textured ground patch over the place ground (gravel bed under tracks, a dirt yard, a paved square): reel = photo
 *  texture, kit = painted. {"el": "patch", "kind": "gravel", "x", "z", "w", "d", "ry", "c", "y"} */
const Patch: React.FC<{e: El}> = ({e}) => {
  const w = e.w ?? 10, d = e.d ?? 4, kind = e.kind ?? 'gravel', c = e.c ?? '#9a948a';
  if (STYLE !== 'reel') return <mesh rotation={[-Math.PI / 2, 0, e.ry ?? 0]} position={[e.x ?? 0, e.y ?? 0.015, e.z ?? 0]} receiveShadow><planeGeometry args={[w, d]} /><meshToonMaterial map={paintedGround(kind, c)} /></mesh>;
  const [map, normalMap] = useReelGround(kind, Math.max(w, d));
  const m = React.useMemo(() => { const a = map.clone(), b = normalMap.clone(); for (const t of [a, b]) { t.repeat.set(w / REEL_TILE[reelKind(kind)], d / REEL_TILE[reelKind(kind)]); t.needsUpdate = true; } return [a, b]; }, [map, normalMap, w, d, kind]);
  return <mesh rotation={[-Math.PI / 2, 0, e.ry ?? 0]} position={[e.x ?? 0, e.y ?? 0.015, e.z ?? 0]} receiveShadow><planeGeometry args={[w, d]} />
    <meshStandardMaterial map={m[0]} normalMap={m[1]} color={reelTint(kind, c)} roughness={0.92} polygonOffset polygonOffsetFactor={-2} /></mesh>;
};


export type Place = {world: string; p: V3; az: number; max: string; what: string; indoor?: boolean; wet?: boolean; ground: [string, string]; far?: [string, string]; els: El[]};   // far: reel-style ground out to the haze (default = ground)
export const PLACE: Record<string, Place> = Object.fromEntries(Object.entries(PLACES as Record<string, any>).filter(([k]) => !k.startsWith('_'))) as any;

const WALLS = ['#e8a07a', '#f2d27a', '#9ac8b0', '#e0b0c8', '#a8c0e0', '#f0e0c0', '#c8d890', '#e8c098'];
const AWN: [string, string][] = [['#d0432f', '#f6e7b4'], ['#2f8a86', '#f6e7b4'], ['#3a78c0', '#f4f1ea'], ['#f29a1a', '#f6e7b4'], ['#5aa04a', '#f4f1ea']];

// ---------- textures ----------
const groundTex = (kind: string, c: string) => canvasTex(`ground:${kind}:${c}`, 256, 256, (g) => {
  const r = R(kind.length * 31 + 7); g.fillStyle = c; g.fillRect(0, 0, 256, 256);
  if (kind === 'planks' || kind === 'floor_wood') { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? shade(c, 0.94) : c; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(36,23,38,.35)'; g.fillRect(0, i * 32, 256, 2); g.fillRect(((i * 97) % 256), i * 32, 2, 32); } return; }
  if (kind === 'tiles') { for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? shade(c, 0.85) : c; g.fillRect(x * 64, y * 64, 64, 64); } return; }
  if (kind === 'paved') { g.strokeStyle = 'rgba(36,23,38,.18)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); g.beginPath(); g.moveTo(i * 64 + (i % 2) * 32, 0); g.lineTo(i * 64 + (i % 2) * 32, 256); g.stroke(); } }
  if (kind === 'field') { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? shade(c, 0.85) : c; g.fillRect(0, i * 16, 256, 16); } }
  if (kind === 'water') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 5, x + 16, y); g.stroke(); } return; }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '36,23,38'},${0.05 + r() * 0.1})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3); }
}, [10, 10]);
/** painted ground for a place (60 m plane): planks / tiles / concrete / dirt / paved / grass; water keeps its own */
const paintedGround = (kind: string, c: string) => kind === 'planks' || kind === 'floor_wood' ? PAINT.planks(c, 24, 24)
  : kind === 'tiles' ? PAINT.tiles(c, 30, 30, shade(c, 0.82)) : kind === 'concrete' ? PAINT.concrete(c, 20, 20)
  : kind === 'water' ? groundTex(kind, c) : PAINT.ground(kind, c, 14, 14);
const shutterTex = () => canvasTex('shutter', 128, 128, (g) => { g.fillStyle = '#a8aab4'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(36,23,38,.25)'; for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 128, 2); });
const brickTex = (c = '#b9552f') => canvasTex('brick:' + c, 256, 256, (g) => { g.fillStyle = '#d8c9a8'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = (x + y) % 3 ? c : shade(c, 0.88); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }, [3, 1]);
const interiorTex = (seed: number, neon = false) => canvasTex(`int:${seed}:${neon}`, 256, 192, (g) => {
  const r = R(seed * 7 + 3); g.fillStyle = neon ? '#2a1a3a' : '#5a3a2a'; g.fillRect(0, 0, 256, 192);
  for (let s = 0; s < 3; s++) { g.fillStyle = '#7a5432'; g.fillRect(10, 40 + s * 50, 236, 6);
    for (let i = 0; i < 10; i++) { g.fillStyle = ['#d0432f', '#f2c23a', '#3a78c0', '#5aa04a', '#f4f1ea', '#e07a9a'][(i + s + seed) % 6]; g.fillRect(16 + i * 23, 14 + s * 50, 16, 26 - r() * 8); } }
  g.fillStyle = 'rgba(255,220,150,.18)'; g.fillRect(0, 0, 256, 192);
});
const skyTex = (kind: string, tod: Tod) => canvasTex(`sky:${kind}:${tod}`, 1024, 512, (g) => {
  const S = SKY_COLS[tod] ?? SKY_COLS.day, gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, S[0]); gr.addColorStop(0.62, S[1]); gr.addColorStop(1, S[2]); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const r = R(kind.length * 13 + tod.length), night = tod === 'night' || tod === 'festive_night' || tod === 'neon_night' || tod === 'candle' || tod === 'moon_snow' || tod === 'space';
  if (tod === 'golden' || tod === 'sunset' || tod === 'dusk') { const sg = g.createRadialGradient(700, 330, 10, 700, 330, 180); sg.addColorStop(0, 'rgba(255,240,190,.95)'); sg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = sg; g.fillRect(0, 0, 1024, 512); }
  if (night) for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(r() * 1024, r() * 300, 2, 2); }
  if (!night && tod !== 'storm') for (let i = 0; i < 7; i++) { const x = r() * 1024, y = 60 + r() * 180, w = 90 + r() * 120; g.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * w * 0.25, y - (k % 2) * 14, w * 0.3, 22, 0, 0, 7); g.fill(); } }
  if (tod === 'storm') for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(40,44,60,.8)'; g.beginPath(); g.ellipse(r() * 1024, 80 + r() * 160, 200, 50, 0, 0, 7); g.fill(); }
  // crepuscular rays (13_REFERENCE_BLUEPRINT G4): a fan from the low sun, or shafts through a gap in the storm clouds
  const fan = (cx: number, cy: number, a0: number, a1: number, n: number, col: string, len: number) => { for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * (i + 0.5) / n, w = 0.035 + r() * 0.04, gr = g.createRadialGradient(cx, cy, 0, cx, cy, len);
    gr.addColorStop(0, col.replace('A', '0.30')); gr.addColorStop(1, col.replace('A', '0'));
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - w) * len, cy + Math.sin(a - w) * len); g.lineTo(cx + Math.cos(a + w) * len, cy + Math.sin(a + w) * len); g.fill(); } };
  if (tod === 'golden' || tod === 'sunset') fan(700, 330, -Math.PI, 0, 9, 'rgba(255,236,190,A)', 520);
  if (tod === 'storm') fan(620, 40, Math.PI * 0.3, Math.PI * 0.7, 6, 'rgba(225,232,255,A)', 470);
  const sil = night ? '#1e2236' : shade(S[2], 0.72), y0 = 420;
  g.fillStyle = sil;
  if (kind === 'city' || kind === 'night_city') { for (let x = 0; x < 1024;) { const w = 30 + r() * 60, h = 30 + r() * 90; g.fillRect(x, y0 - h, w, h + 100); if (night) { g.fillStyle = '#ffd27a'; for (let k = 0; k < 6; k++) g.fillRect(x + 6 + r() * (w - 12), y0 - h + 8 + r() * (h - 10), 4, 5); g.fillStyle = sil; } x += w + 4; } }
  else if (kind === 'plains') { g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y0 - 10 - Math.sin(x * 0.01) * 12 - r() * 8); g.lineTo(1024, 512); g.fill();
    g.fillStyle = shade(sil, 0.85); for (let i = 0; i < 18; i++) { const x = r() * 1024; g.beginPath(); g.ellipse(x, y0 - 24, 18 + r() * 14, 16 + r() * 8, 0, 0, 7); g.fill(); } }
  else if (kind === 'sea') { g.fillStyle = night ? '#1a2a44' : '#3a78a8'; g.fillRect(0, y0, 1024, 92); g.fillStyle = sil; for (let i = 0; i < 6; i++) { const x = 600 + i * 60; g.fillRect(x, y0 - 30 - r() * 20, 40, 60); g.beginPath(); g.moveTo(x - 4, y0 - 30); g.lineTo(x + 20, y0 - 55); g.lineTo(x + 44, y0 - 30); g.fill(); } }
});
export const SKY_COLS: Record<string, [string, string, string]> = {
  day: ['#4a86d8', '#9cc4ee', '#e8eff4'], golden: ['#6a8ed0', '#f3c88a', '#f8d8a0'], sunset: ['#4a4a8a', '#e87a5a', '#f6b878'],
  dusk: ['#2a3a6a', '#8a6a9a', '#e8a080'], night: ['#0a1030', '#1a2a5a', '#2a3a6a'], festive_night: ['#140a30', '#2a1a5a', '#4a2a6a'],
  storm: ['#3a4250', '#5a6270', '#7a8290'], neon_night: ['#0a0a20', '#1a1040', '#3a1a5a'], interior: ['#4a86d8', '#9cc4ee', '#e8eff4'], candle: ['#0a1030', '#1a2a5a', '#2a3a6a'],
  snow_day: ['#7ea6d8', '#c4d8ee', '#eef3f8'], moon_snow: ['#0c1838', '#1c3060', '#3a5088'], tech_white: ['#dfe6ee', '#eef2f6', '#f8fafc'], fire: ['#2a1a22', '#6a2a1a', '#c8642a'], space: ['#000006', '#040818', '#0a1a3a'],
};


// ---------- populate: fill a place like a real location (both sides cluttered, a crowd going about its day) ----------
const THEMES: Record<string, [string, string?][]> = {
  bazaar: [['thela', 'green'], ['thela', 'red'], ['crates', 'orange'], ['crates', 'yellow'], ['sacks'], ['basket', 'green'], ['basket', 'red'], ['cycle'], ['stall', 'yellow'], ['drum', 'blue'], ['pots'], ['bucket', 'red']],
  dhaba: [['charpai'], ['charpai'], ['drum', 'blue'], ['table'], ['bucket'], ['crates', 'brown'], ['tandoor'], ['cycle'], ['sacks']],
  yard: [['crates', 'brown'], ['sacks'], ['drum', 'blue'], ['bucket'], ['bricks', 'red'], ['tarp', 'brown'], ['cycle']],
  farm: [['sacks'], ['basket', 'marigold'], ['basket', 'green'], ['charpai'], ['bucket'], ['cycle'], ['tree'], ['crates', 'green']],
  market: [['pile', 'red'], ['pile', 'green'], ['pile', 'marigold'], ['sacks'], ['sacks'], ['crates', 'orange'], ['scale'], ['basket', 'yellow'], ['thela', 'green']],
  temple: [['basket', 'marigold'], ['basket', 'pink'], ['stall', 'red'], ['bell'], ['pots'], ['bucket']],
  colony: [['cycle'], ['pots'], ['bucket', 'blue'], ['drum', 'blue'], ['pots'], ['tree']],
  site: [['bricks', 'red'], ['pile', 'tan'], ['pile', 'grey'], ['sacks', 'white'], ['bucket', 'grey'], ['drum', 'red']],
  pier: [['drum', 'red'], ['rope'], ['crates', 'brown'], ['lamp'], ['sacks'], ['basket', 'yellow']],
  street: [['lamp'], ['crates', 'brown'], ['drum', 'grey'], ['sign', 'cream'], ['cycle'], ['table']],
  ship: [['drum', 'brown'], ['rope'], ['crates', 'brown'], ['sacks']],
  neon: [['crates', 'pink'], ['drum', 'grey'], ['lamp'], ['cycle']],
  bank: [['table', 'white'], ['lamp']],
  chai: [['plastic_chair', 'red'], ['plastic_chair', 'blue'], ['bucket'], ['cycle'], ['crates', 'brown'], ['matka']],
  road: [['cycle'], ['plastic_chair', 'red'], ['crates', 'orange'], ['sacks'], ['bucket', 'blue']],
  station: [['sacks', 'white'], ['crates', 'brown'], ['platform_bench'], ['plastic_chair', 'blue']],
};
const CROWD: Record<string, string[]> = {
  hi: ['uncle_shirt', 'thelewala', 'chaiwala', 'contractor', 'village_women', 'aunty', 'elder_farmer', 'nursery_owner', 'dhaba_owner', 'aadhati'],
  en: ['youngman', 'woman', 'oldman', 'shopper', 'shopper2', 'teacher', 'mechanic', 'paperboy', 'kid', 'banker', 'nurse', 'rancher'],
};
export type Pop = {items: {kind: string; color?: string; x: number; z: number; ry: number; s: number}[]; crowd: {who: string; x: number; z: number; walk: number; act: string}[]};
const popCache = new Map<string, Pop>();
/** deterministic layout for a place (shared by the renderer and the checker solids) */
export function populate(name: string, e: El): Pop {
  const key = name + JSON.stringify(e); if (popCache.has(key)) return popCache.get(key)!;
  const r = R((e.seed ?? 7) * 131 + name.length), T = THEMES[e.theme] ?? THEMES.street, items: Pop['items'] = [], crowd: Pop['crowd'] = [];
  const n = e.n ?? 14, zs: [number, number] = e.z ?? [-4.2, -1.8];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, [kind, color] = T[Math.floor(r() * T.length)];
    const x = side * (3.2 + r() * (e.spread ?? 9)), z = zs[0] + r() * (zs[1] - zs[0]);
    if (items.some((q) => Math.hypot(q.x - x, q.z - z) < 1.5)) continue;
    items.push({kind, color, x, z, ry: (r() - 0.5) * 1.2, s: 0.85 + r() * 0.25});
  }
  const pool = CROWD[e.world ?? 'hi'];
  // collision-aware crowd: solids = the place's buildings/walls/props + the items placed above (+ 0.45 m body radius)
  const P = PLACE[name], R0 = 0.45, solid: number[][] = [];
  if (P) { for (const b of placeSolidsLocal(name)) solid.push(b); }
  for (const q of items) { const sz = (THINGS as any)[q.kind]?.size as number[] | undefined; if (sz) { const hw = Math.max(sz[0], sz[2]) * q.s / 2; solid.push([q.x - hw, q.x + hw, q.z - hw, q.z + hw]); } }
  const blocked = (x: number, z: number) => solid.some((b) => x > b[0] - R0 && x < b[1] + R0 && z > b[2] - R0 && z < b[3] + R0) || Math.abs(x) < 3.0 && z > -2.6;   // keep clear of the story slots
  const lanes: [number, number, number][] = [];   // [z, x0, x1]: the longest free stretch on candidate lanes
  for (let z = -2.6; z >= -9; z -= 0.4) { let best: [number, number] = [0, 0], run: number | null = null;
    for (let x = -15; x <= 15.01; x += 0.25) { const free = !blocked(x, z); if (free && run === null) run = x; if ((!free || x > 15) && run !== null) { if (x - run > best[1] - best[0]) best = [run, x]; run = null; } }
    if (best[1] - best[0] > 4) lanes.push([z, best[0] + 0.3, best[1] - 0.3]); }
  const people: [number, number][] = [];
  for (let i = 0; i < (e.crowd ?? 8); i++) {
    const walking = e.walk !== false && lanes.length > 0 && r() < 0.55;
    if (walking) { const L = lanes[Math.floor(r() * lanes.length)]; crowd.push({who: pool[Math.floor(r() * pool.length)], x: L[1] + r() * (L[2] - L[1]), z: L[0], walk: (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.35), act: 'walk', lane: [L[1], L[2]]} as any); continue; }
    for (let k = 0; k < 30; k++) {   // standing extras: a free spot, 0.9 m from anyone else
      const side = r() < 0.5 ? -1 : 1, x = side * (3.2 + r() * (e.spread ?? 8)), z = e.z ? e.z[0] + r() * (e.z[1] - e.z[0]) : -(e.crowdZ ?? 3.0) - r() * 3.5;
      if (blocked(x, z) || people.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.9)) continue;
      people.push([x, z]); crowd.push({who: pool[Math.floor(r() * pool.length)], x, z, walk: 0, act: ['idle', 'talk', 'idle', 'lookSide', 'carry'][Math.floor(r() * 5)]}); break; }
  }
  const out = {items, crowd}; popCache.set(key, out); return out;
}

// ---------- element builders (local coordinates: place centre at the origin, camera on +z) ----------
type B = (e: El, ctx: {tod: Tod; f: number; key: string}) => React.ReactNode;
const night = (t: Tod) => t === 'night' || t === 'festive_night' || t === 'neon_night' || t === 'candle' || t === 'moon_snow' || t === 'space';

const Shop: React.FC<{x: number; w: number; seed: number; sign: string; open?: boolean; neon?: boolean; tod: Tod}> = ({x, w, seed, sign, open, neon, tod}) => {
  const r = R(seed), wall = neon ? ['#3a3a4a', '#4a3a3a', '#2f3a4a'][seed % 3] : WALLS[seed % WALLS.length], [a1, a2] = AWN[seed % AWN.length], h = 3.0 + (seed % 3) * 0.6, lit = night(tod);
  return <group position={[x, 0, 0]}>
    <Box p={[0, 0, -0.6]} s={[w - 0.1, h, 1.2]} c={wall} />
    <Box p={[0, h, -0.6]} s={[w + 0.05, 0.16, 1.3]} c={shade(wall, 0.85)} />
    <Card p={[0, 1.15, 0.01]} w={w * 0.8} h={2.0} tex={open || neon ? interiorTex(seed, neon) : shutterTex()} basic={lit || neon} />
    {lit && <pointLight position={[0, 1.6, 1.2]} intensity={2.2} distance={5} color={neon ? '#ff6ad0' : '#ffc070'} />}
    {!neon && <BoxC p={[0, 2.35, 0.5]} s={[w * 0.92, 0.05, 1.0]} r={[0.32, 0, 0]} c={a1} tex={canvasTex(`awn:${a1}:${a2}`, 256, 32, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a2 : a1; g.fillRect(i * 32, 0, 32, 32); } })} />}
    {neon ? <><group position={[w * 0.32, 2.4, 0.25]}><BoxC s={[0.42, 1.6, 0.08]} c="#1a1a2a" /><Card p={[0, 0, 0.05]} w={0.36} h={1.5} basic tex={canvasTex(`neon:${sign}`, 96, 400, (g) => {
      g.fillStyle = '#1a1a2a'; g.fillRect(0, 0, 96, 400); g.fillStyle = ['#ff4ad0', '#4ae0ff', '#ffe04a', '#7aff6a'][sign.length % 4]; g.font = `900 58px ${FONT}`; g.textAlign = 'center'; [...sign.slice(0, 6)].forEach((ch, i) => g.fillText(ch, 48, 64 + i * 62)); })} />
      <pointLight intensity={1.6} distance={4} color={['#ff4ad0', '#4ae0ff', '#ffe04a', '#7aff6a'][sign.length % 4]} position={[0, 0, 0.6]} /></group>
      {/* wet street (blueprint G10): the sign's colour and the shop's glow lie on the ground as soft streaks toward the camera */}
      {lit && <NoInk><mesh position={[w * 0.32, 0.012, 1.9]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}><planeGeometry args={[0.55, 3.4]} />
        <meshBasicMaterial map={PAINT.streak()} color={['#ff4ad0', '#4ae0ff', '#ffe04a', '#7aff6a'][sign.length % 4]} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <mesh position={[0, 0.011, 1.4]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}><planeGeometry args={[w * 0.85, 2.4]} />
        <meshBasicMaterial map={PAINT.streak()} color="#ff6ad0" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></NoInk>}</>
      : <Card p={[0, 2.75, 0.02]} w={Math.min(w * 0.9, 3.4)} h={0.48} tex={signTex(sign, ['#f6e7b4', '#fbe0a0', '#e8f4e0', '#fde8e8'][seed % 4], ['#b2391f', '#1e4a8a', '#2f6a3a', INK][seed % 4])} />}
    {r() < 0.5 && !neon && <Box p={[w * 0.3, h + 0.16, -0.8]} s={[0.7, 0.6, 0.7]} c="#3a3a44" />}
  </group>;
};

/** 'reel' style stand-in for the painted sky_far card: real Blender backdrops far behind the place (z <= -36, beyond any
 *  set): plains -> treelines + forest hills (snowy in snow light), city -> a row of town houses + trees, sea -> far hills */
const ReelBackdrop: React.FC<{kind: string; tod: Tod; world?: string}> = ({kind, tod, world}) => {
  const snow = tod === 'snow_day' || tod === 'moon_snow', B = (n: string) => 'blend/' + n;
  const tl = snow ? B('treeline_snow') : B('treeline_green'), hill = snow ? B('hill_forest_snow') : B('hill_forest_green'), hill2 = snow ? B('hill_forest_snow') : B('hill_forest_pine');
  const L: {name: string; p: V3; ry?: number; s?: number}[] = [];
  if (kind === 'sea') L.push({name: hill2, p: [-45, 0, -160], s: 1.6}, {name: hill, p: [40, 0, -165], ry: 0.3, s: 1.6});
  else if ((kind === 'city' || kind === 'night_city') && world !== 'hi') {   // Dutch/European town row (no Indian buildings in the library yet: hi gets trees + hills)
    const H = tod.includes('night') ? ['house_dutch_white_lit', 'town_hall_night', 'house_dutch_white_lit'] : ['house_dutch_brick', 'house_dutch_cream', 'house_dutch_brown', 'house_dutch_brick', 'town_hall_brick'];
    for (let i = 0; i < 11; i++) L.push({name: B(H[i % H.length]), p: [-32 + i * 6.4, 0, -40 - (i % 3) * 1.5]});
    L.push({name: tl, p: [-20, 0, -50]}, {name: tl, p: [22, 0, -52], ry: 3.14}, {name: hill, p: [0, 0, -95], s: 1.3});
  } else L.push({name: tl, p: [-22, 0, -38]}, {name: tl, p: [22, 0, -40], ry: 3.14}, {name: hill, p: [-15, 0, -80], s: 1.2}, {name: hill2, p: [45, 0, -95], ry: 0.4, s: 1.3});
  return <>{L.map((m, i) => <Model key={i} m={m} />)}</>;
};

const BUILD: Record<string, B> = {
  extras: () => null,   // background people: rendered by Places (needs the camera)
  populate: (e, {key}) => <>{populate(key, e).items.map((q, i) => <Thing key={i} t={{kind: q.kind, p: [q.x, 0, q.z], ry: q.ry, s: q.s, color: q.color, seed: i + 3}} />)}</>,
  shoprow: (e, {tod}) => { const out: React.ReactNode[] = [], r = R(e.seed ?? 1); let x = e.x0, i = 0;
    while (x < e.x1 - 1) { const w = 2.8 + r() * 1.4; out.push(<Shop key={i} x={x + w / 2} w={w} seed={(e.seed ?? 1) * 10 + i} sign={(e.signs ?? ['SHOP'])[i % (e.signs?.length ?? 1)]} open={e.open} neon={e.neon} tod={tod} />); x += w; i++; }
    return <group position={[0, 0, e.z]} rotation={[0, e.face === -1 ? Math.PI : 0, 0]}>{out}</group>; },
  houses: (e) => { const out: React.ReactNode[] = [], r = R(e.seed ?? 4); let x = e.x0, i = 0;
    while (x < e.x1 - 1) { const w = 4 + r() * 1.5, h = 3 * (e.floors ?? 2), c = WALLS[(i + (e.seed ?? 0)) % WALLS.length];
      out.push(<group key={i} position={[x + w / 2, 0, 0]}><Box p={[0, 0, -1.2]} s={[w - 0.3, h, 2.4]} c={c} /><Box p={[0, h, -1.2]} s={[w - 0.1, 0.2, 2.5]} c={shade(c, 0.82)} />
        <Box p={[0, 3.0, 0.2]} s={[w * 0.7, 0.12, 0.6]} c="#f4f1ea" /><Box p={[0, 3.1, 0.48]} s={[w * 0.7, 0.5, 0.04]} c="#3a3a44" ink={false} />
        {[0.9, 3.9].map((y) => <Card key={y} p={[-w * 0.2, y + 0.4, 0.01]} w={0.8} h={1.0} tex={shutterTex()} />)}<Card p={[w * 0.2, 1.0, 0.01]} w={1.0} h={2.0} tex={canvasTex('door', 64, 128, (g) => { g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, 64, 128); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(6, 6, 52, 116); })} />
        <Cyl p={[w * 0.3, h + 0.2, -1.6]} s={[0.8, 0.8, 0.8]} c="#2a2a34" /></group>); x += w; i++; }
    return <group position={[0, e.y ?? 0, e.z]} rotation={[0, e.face === -1 ? Math.PI : 0, 0]}>{out}</group>; },
  wall: (e) => <Box p={[(e.x0 + e.x1) / 2, 0, e.z]} s={[e.x1 - e.x0, e.h ?? 2.2, 0.3]} c={e.kind === 'brick' ? '#ffffff' : '#e8d8b0'} tex={e.kind === 'brick' ? brickTex() : undefined} />,
  shed: (e) => <group position={[e.x, 0, e.z]}>
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => <Cyl key={sx + ',' + sz} p={[sx * e.w / 2, 0, sz * e.d / 2]} s={[0.14, e.h, 0.14]} c="#5a5660" ink={false} />)}
    <BoxC p={[0, e.h + 0.1, 0]} s={[e.w + 0.6, 0.08, e.d + 0.6]} r={[0.06, 0, 0]} c={e.roof ?? '#8a96a4'} tex={canvasTex('tin', 128, 128, (g) => { g.fillStyle = '#9aa6b4'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(36,23,38,.2)'; for (let x = 0; x < 128; x += 10) g.fillRect(x, 0, 3, 128); })} /></group>,
  trees: (e) => <>{(e.pts as number[][]).map(([x, z, s], i) => <Thing key={i} t={{kind: 'tree', p: [x, 0, z], s, color: e.bare ? '#7a6a5a' : undefined}} />)}</>,
  solar: (e) => <group position={[e.x, 0, e.z]}><Cyl s={[0.1, 2.6, 0.1]} c="#5a5660" ink={false} /><BoxC p={[0, 2.7, 0]} s={[1.4, 0.06, 0.9]} r={[0.5, 0, 0]} c="#1e3a6a" /></group>,
  shadenet: (e) => { const w = e.x1 - e.x0, d = e.z1 - e.z0, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2;
    return <group>{[e.x0, e.x1].flatMap((x) => [e.z0, e.z1].map((z) => <Cyl key={x + ',' + z} p={[x, 0, z]} s={[0.1, e.h, 0.1]} c="#5a5660" ink={false} />))}
      <mesh position={[cx, e.h, cz]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w, d]} /><meshToonMaterial color="#2f6a3a" transparent opacity={0.78} side={THREE.DoubleSide} /></mesh>
      <mesh position={[cx, e.h / 2, e.z0]}><planeGeometry args={[w, e.h]} /><meshToonMaterial color="#3a7a46" transparent opacity={0.7} side={THREE.DoubleSide} /></mesh></group>; },
  frame: (e) => { const out: React.ReactNode[] = [], fl = e.floors ?? 3;
    for (let f = 0; f <= fl; f++) out.push(<Box key={'s' + f} p={[0, f * 3, 0]} s={[e.w, 0.25, 4]} c="#b8b4ac" />);
    for (const x of [-e.w / 2, -e.w / 6, e.w / 6, e.w / 2]) for (const z of [-1.8, 1.8]) out.push(<Box key={x + ',' + z} p={[x, 0, z]} s={[0.35, fl * 3, 0.35]} c="#c8c4bc" />);
    for (let k = 0; k < 8; k++) out.push(<Cyl key={'b' + k} p={[-e.w / 2 - 0.6 + k * (e.w + 1.2) / 7, 0, 2.3]} s={[0.07, fl * 3 + 1, 0.07]} c="#c9a24a" ink={false} />);
    for (let f = 1; f <= fl; f++) out.push(<BoxC key={'h' + f} p={[0, f * 3 - 0.2, 2.3]} s={[e.w + 1.2, 0.07, 0.07]} c="#c9a24a" />);
    return <group position={[e.x, 0, e.z]}>{out}</group>; },
  hut: (e) => <group position={[e.x, 0, e.z]}><Box s={[e.w, 2.8, 3]} c={e.color ?? '#d9b98a'} />
    <mesh position={[0, 3.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[e.w * 0.78, 1.4, 4]} /><meshToonMaterial color="#a84a2a" /></mesh>
    <Card p={[0, 1.0, 1.51]} w={1.0} h={2.0} tex={canvasTex('door', 64, 128, () => {})} />
    {[-2.4, -1.6, 2.0, 2.8].map((x) => <CylC key={x} p={[x, 1.8, 1.52]} s={[0.36, 0.04, 0.36]} r={[Math.PI / 2, 0, 0]} c="#7a5a3a" ink={0.006} />)}</group>,
  crop: (e, {f}) => { const out: React.ReactNode[] = [], r = R(5);
    for (let z = e.z1; z > e.z0; z -= 1.1) for (let x = e.x0; x < e.x1; x += 0.7 + (z < -10 ? 0.6 : 0)) { if (r() < 0.15) continue;
      const sway = Math.sin(f / 30 * 1.6 + x * 0.7 + z) * 0.02; out.push(<group key={x + ',' + z} position={[x + (r() - 0.5) * 0.2, 0, z]} rotation={[sway, 0, sway]}>
        <Sph p={[0, 0.25, 0]} s={[0.45, 0.5, 0.45]} c="#4a8a3a" ink={z > -8 ? 0.006 : false} />{r() < 0.85 && <Sph p={[0, 0.52, 0.05]} s={[0.2, 0.18, 0.2]} c={e.color ?? '#f29a1a'} ink={z > -8 ? 0.005 : false} />}</group>); }
    return <>{out}</>; },
  temple: (e) => <group position={[e.x, 0, e.z]}><Box s={[5, 0.4, 4]} c="#e8d8c0" /><Box p={[0, 0.4, 0]} s={[4.4, 0.4, 3.6]} c="#f0e2cc" />
    <Box p={[0, 0.8, -0.4]} s={[3.2, 2.6, 2.6]} c="#f4e8d8" /><mesh position={[0, 4.6, -0.4]} castShadow><coneGeometry args={[1.5, 2.6, 8]} /><meshToonMaterial color="#e89a3a" /></mesh>
    <Cyl p={[0.3, 5.8, -0.4]} s={[0.04, 1.0, 0.04]} c="#5a3a24" ink={false} /><BoxC p={[0.6, 6.6, -0.4]} s={[0.6, 0.35, 0.02]} c="#f29a1a" />
    <Card p={[0, 1.7, 0.92]} w={1.2} h={1.6} tex={canvasTex('tdoor', 64, 96, (g) => { g.fillStyle = '#3a1a10'; g.beginPath(); g.moveTo(0, 96); g.lineTo(0, 30); g.quadraticCurveTo(32, -10, 64, 30); g.lineTo(64, 96); g.fill(); })} transparent /></group>,
  room: (e, {tod}) => { const w = e.w, d = e.d, h = e.h, zb = -d / 2, front = 14, len = d / 2 + front, zc = zb + len / 2;
    // painted walls (references: every wall has a painted surface: wallpaper, plaster, boards, brick, steel, tile)
    const kind = e.paper ?? 'plaster', backT = PAINT.wall(kind, e.wall, w / 2, h / 2), sideT = PAINT.wall(kind, shade(e.wall, 0.92), len / 2, h / 2);
    const nightL = night(tod), win = e.window || e.porthole, wx = -w * 0.25;
    return <group position={[0, 0, e.z + d / 2]}>
      <Box p={[0, 0, zb - 0.15]} s={[w, h, 0.3]} c="#ffffff" tex={backT} />
      {[-1, 1].map((s) => <Box key={s} p={[s * (w / 2 + 0.15), 0, zc]} s={[0.3, h, len]} c="#ffffff" tex={sideT} />)}
      {/* window light: the panes' light lying on the floor + a soft shaft from the window (warm by day, moon-blue at night) */}
      {win && <>
        <mesh position={[wx + 0.9, 0.012, zb + 2.0]} rotation={[-Math.PI / 2, 0, -0.35]} scale={[2.2, 2.6, 1]} renderOrder={2}><planeGeometry />
          <meshBasicMaterial map={PAINT.paneLight()} color={nightL ? '#5a78c8' : '#ffd27a'} transparent opacity={nightL ? 0.35 : 0.42} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        {/* readable shaft (13_REFERENCE_BLUEPRINT G4): banded rays from the panes down to their light on the floor, two crossed planes */}
        {/* a sunbeam band lying across the side wall by day (blueprint G4) */}
        {!nightL && <NoInk><mesh position={[w / 2 - 0.02, h * 0.42, zb + 2.3]} rotation={[0, -Math.PI / 2, -0.38]} scale={[1.5, 1.0, 1]} renderOrder={2}><planeGeometry />
          <meshBasicMaterial map={PAINT.paneLight()} color="#ffd27a" transparent opacity={0.34} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></NoInk>}
        <NoInk>{[0, 0.5].map((ry) => <mesh key={ry} position={[wx + 0.45, h * 0.36, zb + 1.0]} rotation={[-0.62, 0.32 + ry, 0]} scale={[1.6, h * 1.0, 1]} renderOrder={2}><planeGeometry />
          <meshBasicMaterial map={PAINT.rays()} color={nightL ? '#4a68b8' : '#ffe0a0'} transparent opacity={nightL ? 0.26 : 0.4} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>)}</NoInk></>}
      {/* closed room: a ceiling that faces DOWN only (one-sided, so a high insert camera looking down through it sees nothing),
          a dark cornice, a wainscot band and baseboard on all three walls, one pendant lamp - no sky ever shows over a wall */}
      <mesh position={[0, h, zc]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[w + 0.6, len]} /><meshToonMaterial color="#ffffff" map={PAINT.wall('panel', shade(e.wall, 0.7), w / 2, len / 2)} /></mesh>
      <Box p={[0, h - 0.28, zb + 0.02]} s={[w, 0.28, 0.12]} c={shade(e.wall, 0.55)} />
      <Box p={[0, 0, zb + 0.03]} s={[w, 1.0, 0.1]} c="#ffffff" tex={PAINT.wall('panel', shade(e.wall, 0.72), w / 2, 0.5)} /><Box p={[0, 0, zb + 0.09]} s={[w, 0.14, 0.06]} c={shade(e.wall, 0.45)} />
      {[-1, 1].map((s) => <React.Fragment key={'w' + s}><Box p={[s * (w / 2 - 0.03), 0, zc]} s={[0.1, 1.0, len]} c="#ffffff" tex={PAINT.wall('panel', shade(e.wall, 0.66), len / 2, 0.5)} />
        <Box p={[s * (w / 2 - 0.02), h - 0.28, zc]} s={[0.12, 0.28, len]} c={shade(e.wall, 0.5)} /></React.Fragment>)}
      <group position={[0, h, zb + d * 0.28]}><Cyl p={[0, -0.5, 0]} s={[0.02, 0.5, 0.02]} c="#2a2020" ink={false} />
        <mesh position={[0, -0.6, 0]}><coneGeometry args={[0.32, 0.26, 18, 1, true]} /><meshToonMaterial color={e.door === 'steel' ? '#8a96a0' : '#2f6f62'} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, -0.68, 0]}><sphereGeometry args={[0.09, 12, 8]} /><meshBasicMaterial color="#fff2c8" /></mesh></group>
      {e.door === 'steel' && <Box p={[w * 0.25, 0, zb + 0.02]} s={[1.6, 2.4, 0.12]} c="#a8b4bc" />}
      {e.window && <Card p={[-w * 0.25, h * 0.55, zb + 0.02]} w={1.4} h={1.2} basic tex={canvasTex('win', 128, 128, (g) => { g.fillStyle = '#bfe0f8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#5a3a24'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke(); })} />}
      {e.porthole && <CylC p={[-w * 0.25, h * 0.55, zb + 0.03]} s={[0.8, 0.05, 0.8]} r={[Math.PI / 2, 0, 0]} c="#bfe0f8" ink={0.02} />}
      <pointLight position={[0, h * 0.62, zb + d * 0.45]} intensity={3.2} distance={12} color={e.door === 'steel' ? '#cfe8ff' : '#ffe0b0'} />
    </group>; },
  coaster: (e, {f}) => <Coaster x={e.x} z={e.z} color={e.color} teeth={e.teeth} f={f} />,
  rail: (e) => <group position={[0, 0, e.z]}>{Array.from({length: Math.floor((e.x1 - e.x0) / 1.5) + 1}, (_, i) => <Box key={i} p={[e.x0 + i * 1.5, 0, 0]} s={[0.1, 1.0, 0.1]} c="#f4f1ea" ink={0.006} />)}
    <BoxC p={[(e.x0 + e.x1) / 2, 1.0, 0]} s={[e.x1 - e.x0, 0.1, 0.12]} c="#f4f1ea" /></group>,
  booth: (e) => <group position={[e.x, 0, e.z]}><Box s={[1.6, 2.2, 1.4]} c="#d0432f" /><Box p={[0, 2.2, 0]} s={[1.9, 0.12, 1.7]} c="#f6e7b4" />
    <Card p={[0, 1.4, 0.71]} w={1.1} h={0.6} tex={canvasTex('boothwin', 64, 32, (g) => { g.fillStyle = '#3a2a2a'; g.fillRect(0, 0, 64, 32); })} /><Card p={[0, 2.55, 0.71]} w={1.6} h={0.4} tex={signTex(e.label ?? 'TICKETS')} /></group>,
  // the toon ocean (ocean.tsx): e.y water level (default -0.3), e.calm [x, z, r] waves calm there (hull, boat), e.amp wave scale
  sea: (e, {f, tod}) => <Ocean p={[0, e.y ?? -0.3, e.z - 45]} size={[300, 140]} seg={[200, 140]} f={f} amp={e.amp ?? 1} calm={e.calm}
    cols={tod === 'storm' ? OCEAN_STORM : night(tod) ? OCEAN_NIGHT : OCEAN_DAY} />,
  // e.w / e.l: a real deck (w x l metres, centre e.dz from the mast) on a hull down to e.hull (the sea shows past the rails)
  ship: (e) => { const W = e.w ?? 10, L = e.l ?? 12, dz = e.dz ?? 0, deck = e.w != null;
    return <group position={[e.x, 0, e.z]}><Cyl p={[0, 0, -2]} s={[0.35, 12, 0.35]} c="#7a5432" /><BoxC p={[0, 7, -2]} s={[6, 0.2, 0.2]} c="#7a5432" />
    <mesh position={[0, 5, -1.9]}><planeGeometry args={[5.4, 5]} /><meshToonMaterial color="#f4ecd8" side={THREE.DoubleSide} /></mesh>
    {deck && <><Box p={[0, -0.5, dz]} s={[W, 0.5, L]} c="#ffffff" tex={PAINT.planks(e.color ?? '#9a7448', W / 2, L / 2)} ink={false} />
      <Box p={[0, e.hull ?? -2.6, dz]} s={[W + 0.5, -(e.hull ?? -2.6) - 0.45, L + 0.5]} c="#5a3a22" />
      <Rail x0={-W / 2 + 0.2} x1={W / 2 - 0.2} z={dz - L / 2 + 0.2} /></>}
    {[-1, 1].map((s) => deck ? <group key={s} position={[s * (W / 2 - 0.2), 0, dz]} rotation={[0, Math.PI / 2, 0]}><Rail x0={-L / 2 + 0.2} x1={L / 2 - 0.2} z={0} /></group>
      : <Box key={s} p={[s * 5, 0, 0]} s={[0.2, 1.0, 12]} c="#7a5432" />)}<Thing t={{kind: 'rope', p: [-2.5, 0, 0.5]}} /><Thing t={{kind: 'drum', p: [3, 0, -0.5], color: 'brown'}} /></group>; },
  graves: (e) => { const out: React.ReactNode[] = [], r = R(11); for (let z = e.z1; z > e.z0; z -= 2.2) for (let x = e.x0; x < e.x1; x += 2.4) { if (r() < 0.25) continue;
    const k = r(), stone = ['#9a9aa4', '#8a8a92', '#a8a49a'][Math.floor(r() * 3)];   // G2: slabs, crosses and obelisks, not one shape
    out.push(<group key={x + ',' + z} position={[x + r() * 0.6, 0, z]} rotation={[0, (r() - 0.5) * 0.3, (r() - 0.5) * 0.15]}>{k < 0.55
      ? <><Box s={[0.7, 1.0, 0.2]} c={stone} /><CylC p={[0, 1.0, 0]} s={[0.7, 0.2, 0.7]} r={[Math.PI / 2, 0, 0]} c={stone} /></>
      : k < 0.85 ? <><Box s={[0.14, 1.5, 0.14]} c={stone} /><BoxC p={[0, 1.1, 0]} s={[0.7, 0.14, 0.14]} c={stone} /><Box p={[0, 0, 0]} s={[0.5, 0.16, 0.4]} c={shade(stone, 0.85)} /></>
      : <><Box s={[0.5, 0.3, 0.5]} c={shade(stone, 0.85)} /><Box p={[0, 0.3, 0]} s={[0.3, 1.6, 0.3]} c={stone} /><mesh position={[0, 2.05, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.24, 0.3, 4]} /><meshToonMaterial color={stone} /></mesh></>}</group>); }
    return <>{out}</>; },
  church: (e) => <group position={[e.x, 0, e.z]}><Box s={[5, 4, 6]} c="#c8c0b4" /><mesh position={[0, 5, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[4.2, 2.2, 4]} /><meshToonMaterial color="#5a4a4a" /></mesh>
    <Box p={[0, 0, 3.5]} s={[1.6, 7, 1.6]} c="#c8c0b4" /><mesh position={[0, 8.2, 3.5]}><coneGeometry args={[1.2, 2.5, 4]} /><meshToonMaterial color="#5a4a4a" /></mesh></group>,
  fence: (e) => <group position={[0, 0, e.z]}>{Array.from({length: Math.floor((e.x1 - e.x0) / 0.4)}, (_, i) => <Box key={i} p={[e.x0 + i * 0.4, 0, 0]} s={[0.08, e.picket ? 1.0 : 1.6, 0.06]} c={e.picket ? '#f4f1ea' : '#2a2630'} ink={false} />)}
    <BoxC p={[(e.x0 + e.x1) / 2, e.picket ? 0.7 : 1.3, 0]} s={[e.x1 - e.x0, 0.08, 0.06]} c={e.picket ? '#f4f1ea' : '#2a2630'} /></group>,
  bed: (e) => <group position={[e.x, 0, e.z]}><Box s={[1.4, 0.5, 2.0]} c="#7a4a2a" /><Box p={[0, 0.5, 0]} s={[1.3, 0.2, 1.9]} c="#f4f1ea" /><Box p={[0, 0.7, -0.7]} s={[0.9, 0.15, 0.4]} c="#f6e7b4" /><Box p={[0, 0, -1.0]} s={[1.4, 1.2, 0.1]} c="#7a4a2a" /></group>,
  arcade: (e) => <group position={[0, 0, e.z]}>{Array.from({length: 6}, (_, i) => { const x = e.x0 + i * (e.x1 - e.x0) / 5, c = ['#d0432f', '#3a78c0', '#f2c23a', '#5aa04a', '#e07a9a', '#7a4aa0'][i];
    return <group key={i} position={[x, 0, 0]}><Box s={[1.0, 1.9, 0.8]} c={c} /><Card p={[0, 1.35, 0.41]} w={0.8} h={0.5} basic tex={canvasTex('scr' + i, 64, 40, (g) => { g.fillStyle = '#1a1a2a'; g.fillRect(0, 0, 64, 40); for (let k = 0; k < 6; k++) { g.fillStyle = ['#ff4ad0', '#4ae0ff', '#ffe04a'][k % 3]; g.beginPath(); g.arc(8 + k * 10, 20, 4, 0, 7); g.fill(); } })} /></group>; })}</group>,
  // (place ground 'none') stone terrace at y 0 in front of z = e.z, then e.n steps of 0.5 m going down to the river
  steps: (e, {f}) => <><Box p={[0, -0.4, e.z + 15]} s={[60, 0.4, 30]} c="#ffffff" tex={PAINT.ground('paved', '#d4c4a4', 20, 10)} />
    {Array.from({length: e.n}, (_, i) => <Box key={i} p={[0, -(i + 1) * 0.22 - 0.2, e.z - i * 0.5 - 0.25]} s={[60, 0.42, 0.5]} c={i % 2 ? '#c8b89a' : '#d8c8a8'} />)}
    <Box p={[0, -1.6 - 0.6, e.z - 34]} s={[200, 0.6, 10]} c="#ffffff" tex={PAINT.ground('paved', '#c8b89a', 40, 4)} />
    <Ocean p={[0, -e.n * 0.22 - 0.05, e.z - e.n * 0.5 - 40]} size={[300, 80]} seg={[150, 80]} f={f} amp={0.22} far={60} cols={waterCols(e.water ?? '#3a7a9a')} /></>,
  // (place ground 'none') the platform slab, top at y 0, in front of z = e.z, yellow safety line, track bed 0.9 m below
  platform: (e) => <><Box p={[0, -0.9, e.z + 15]} s={[80, 0.9, 30]} c="#ffffff" tex={PAINT.tiles('#b8b0a0', 40, 15, '#a8a090')} />
    <BoxC p={[0, 0.006, e.z + 0.35]} s={[80, 0.01, 0.22]} c="#f2c23a" ink={false} />
    {[-0.75, 0.75].map((x) => <BoxC key={x} p={[0, -0.84, e.z - 2.0 + x]} s={[80, 0.08, 0.1]} c="#8a8a94" ink={false} />)}
    <mesh position={[0, -0.9, e.z - 10]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[80, 20]} /><meshToonMaterial color="#5e544a" /></mesh></>,
  bench: (e) => <group position={[e.x, 0, e.z]}><Box s={[4, 1.4, 1.2]} c="#6a4426" /><Box p={[0, 1.4, 0]} s={[4.2, 0.12, 1.4]} c="#7a5432" /><Box p={[0, 0, -1.2]} s={[4.4, 3.2, 0.2]} c="#5a3a20" /></group>,
  porch: (e) => <group position={[e.x, 0, e.z]}><Box s={[8, 0.5, 3]} c="#b8925e" /><Box p={[0, 0, -2.2]} s={[8, 4.5, 1.4]} c="#e8e0c8" /><Box p={[0, 4.5, -0.6]} s={[8.6, 0.2, 4.4]} c="#7a5a4a" />
    {[-3.8, 3.8].map((x) => <Cyl key={x} p={[x, 0.5, 1.3]} s={[0.15, 4.0, 0.15]} c="#f4f1ea" ink={0.006} />)}<Card p={[0, 1.6, -1.49]} w={1.0} h={2.1} tex={canvasTex('pdoor', 64, 128, (g) => { g.fillStyle = '#5a7a9a'; g.fillRect(0, 0, 64, 128); })} /></group>,
  columns: (e) => <>{(e.xs as number[]).map((x) => <group key={x} position={[x, 0, e.z]}><Cyl s={[0.7, 0.3, 0.7]} c="#d8ccb4" /><Cyl p={[0, 0.3, 0]} s={[0.5, 4.2, 0.5]} c="#efe6d2" /><Cyl p={[0, 4.5, 0]} s={[0.75, 0.3, 0.75]} c="#d8ccb4" /></group>)}</>,
  road: (e) => <mesh position={[0, 0.005, e.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 5]} /><meshToonMaterial color="#5c5e6c" /></mesh>,
  bunting: (e, {f}) => { const n = Math.floor((e.x1 - e.x0) / 0.5), out: React.ReactNode[] = [];
    for (let i = 0; i < n; i++) { const x = e.x0 + i * 0.5, sag = Math.sin((i % 12) / 12 * Math.PI) * 0.35, c = e.marigold ? (i % 2 ? '#f29a1a' : '#f2c23a') : ['#d0432f', '#f2c23a', '#3a78c0', '#5aa04a', '#e07a9a'][i % 5];
      out.push(e.marigold ? <Sph key={i} p={[x, e.y - sag, 0]} s={[0.16, 0.16, 0.16]} c={c} ink={false} /> : <mesh key={i} position={[x, e.y - sag - 0.12, 0]} rotation={[Math.sin(f / 20 + i) * 0.2, 0, Math.PI]}><coneGeometry args={[0.16, 0.3, 3]} /><meshToonMaterial color={c} side={THREE.DoubleSide} /></mesh>); }
    return <group position={[0, 0, e.z]}>{out}</group>; },
  poles: (e) => <>{(e.xs as number[]).map((x) => <group key={x} position={[x, 0, e.z]}><Cyl s={[0.16, 6.5, 0.16]} c="#8a8a94" ink={0.006} /><BoxC p={[0, 6.1, 0]} s={[1.4, 0.1, 0.1]} c="#5a5660" /></group>)}
    <BoxC p={[(e.xs[0] + e.xs[e.xs.length - 1]) / 2, 5.9, e.z]} s={[Math.abs(e.xs[e.xs.length - 1] - e.xs[0]), 0.02, 0.02]} c={INK} /></>,
  // cut-away (blueprint G6 'section set'): the ground ends in a cut face at z = e.z showing soil layers down to e.depth, with
  // buried things in the face; a pit floor in front so the camera never looks into the void. Place ground 'none'.
  section: (e) => { const d = e.depth ?? 4.2, w = e.w ?? 40, back = 40;
    return <><Box p={[0, -0.25, e.z - back / 2]} s={[w, 0.25, back]} c="#ffffff" tex={PAINT.ground('grass', e.grass ?? '#5a7a4a', 16, 16)} />
      <Box p={[0, -d, e.z - 0.6]} s={[w, d - 0.25, 1.2]} c="#ffffff" tex={canvasTex('strata:' + d, 256, 256, (g) => { const bands = ['#6a4a30', '#7a5a38', '#5a3e2a', '#8a6a44', '#4a3422', '#6a5038'];
        let y = 0, i = 0; while (y < 256) { const h = 26 + ((i * 37) % 30); g.fillStyle = bands[i % bands.length]; g.fillRect(0, y, 256, h); g.fillStyle = 'rgba(36,23,38,.18)';
          for (let k = 0; k < 14; k++) g.fillRect((k * 53 + i * 31) % 256, y + ((k * 17) % h), 6 + (k % 3) * 3, 3); y += h; i++; } }, [w / 6, d / 2.2])} />
      <Box p={[0, -d - 0.3, e.z + 8]} s={[w, 0.3, 16]} c="#3a2a20" /></>; },
  // glTF models as set dressing (e.g. the Kenney graveyard pack): one model, or a seeded scatter of e.names over x0..x1 / z0..z1
  model: (e) => <Model m={{name: e.name, p: [e.x, e.y ?? 0, e.z], ry: e.ry, s: e.s}} />,
  models: (e) => { const r = R(e.seed ?? 21), out: React.ReactNode[] = [];
    for (let z = e.z1; z > e.z0; z -= e.dz ?? 2.2) for (let x = e.x0; x < e.x1; x += e.dx ?? 2.0) { if (r() < (e.gap ?? 0.25)) continue;
      const n = e.names[Math.floor(r() * e.names.length)];
      out.push(<Model key={x + ',' + z} m={{name: n, p: [x + (r() - 0.5) * 0.6, 0, z + (r() - 0.5) * 0.4], ry: (r() - 0.5) * 0.4, s: (e.s ?? 1) * (0.9 + r() * 0.2)}} />); }
    return <>{out}</>; },
  // particles (fx.tsx): steam rises from [x, y, z]; rain / snow / dust here = that weather always (drawn by Places)
  fx: (e, {f}) => EMITTERS.has(e.kind) ? <Fx kind={e.kind} f={f} origin={[e.x, e.y ?? 1, e.z]} seed={Math.round(e.x * 7 + e.z * 13)} density={e.n ?? 1} /> : null,   // steam smoke fire sparks embers at a point
  thing: (e) => <Thing t={{kind: e.kind, p: [e.x, e.y ?? 0, e.z], ry: e.ry, s: e.s, color: e.color, label: e.label, seed: e.seed}} />,
  patch: (e) => <Patch e={e} />,
  sky_far: (e, {tod, f, key}) => STYLE === 'reel' ? <ReelBackdrop kind={e.kind} tod={tod} world={PLACE[key]?.world} /> : <><mesh position={[0, 6, -70]}><planeGeometry args={[260, 70]} /><meshBasicMaterial map={skyTex(e.kind, tod)} toneMapped={false} fog={false} /></mesh>
    {/* the low sun's rays turn slowly over the painted fan (blueprint G4: rays from a real sun, not only painted) */}
    {(tod === 'golden' || tod === 'sunset') && <NoInk><mesh position={[47.7, -4.1, -69.5]} rotation={[0, 0, (f ?? 0) * 0.0012]} renderOrder={1}><planeGeometry args={[150, 150]} />
      <meshBasicMaterial map={PAINT.sunFan()} color="#ffe6b0" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh></NoInk>}</>,
};

/** a wooden ship rail along x at z: posts every 1.2 m and a top bar */
const Rail: React.FC<{x0: number; x1: number; z: number}> = ({x0, x1, z}) => <group position={[0, 0, z]}>
  {Array.from({length: Math.floor((x1 - x0) / 1.2) + 1}, (_, i) => <Box key={i} p={[x0 + i * 1.2, 0, 0]} s={[0.12, 1.0, 0.12]} c="#6a4428" ink={0.006} />)}
  <BoxC p={[(x0 + x1) / 2, 1.0, 0]} s={[x1 - x0, 0.12, 0.16]} c="#7a5432" /></group>;

/** big wooden roller coaster along x: station, lift hill with optional anti-rollback teeth, drop, camel hump; a train runs on it */
const Coaster: React.FC<{x: number; z: number; color?: string; teeth?: boolean; f: number}> = ({x, z, color = '#3a78c0', teeth, f}) => {
  const Y = (u: number) => u < 0.1 ? 0.8 : u < 0.4 ? 0.8 + (u - 0.1) / 0.3 * 7.5 : u < 0.5 ? 8.3 - (u - 0.4) / 0.1 * 7.2 : 1.1 + Math.sin((u - 0.5) / 0.5 * Math.PI) * 3.5;
  const L = 26, out: React.ReactNode[] = [], N = 80;
  for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N, x0 = -L / 2 + u0 * L, x1 = -L / 2 + u1 * L, y0 = Y(u0), y1 = Y(u1), len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    for (const s of [-0.45, 0.45]) out.push(<BoxC key={`r${i}${s}`} p={[(x0 + x1) / 2, (y0 + y1) / 2, s]} s={[len + 0.02, 0.08, 0.1]} r={[0, 0, a]} c="#f4f1ea" ink={0.004} />);
    if (i % 3 === 0) { out.push(<Box key={'p' + i} p={[x0, 0, -0.5]} s={[0.12, y0, 0.12]} c="#e8dcc0" ink={0.004} />, <Box key={'q' + i} p={[x0, 0, 0.5]} s={[0.12, y0, 0.12]} c="#e8dcc0" ink={0.004} />);
      if (y0 > 2) out.push(<BoxC key={'x' + i} p={[x0, y0 / 2, 0]} s={[0.06, y0, 0.06]} r={[0.9, 0, 0]} c="#d8ccb0" ink={false} />); }
    if (teeth && u0 > 0.1 && u0 < 0.4) out.push(<BoxC key={'t' + i} p={[(x0 + x1) / 2, (y0 + y1) / 2 + 0.07, 0]} s={[0.2, 0.12, 0.2]} r={[0, 0, a + 0.5]} c="#5a5660" ink={0.004} />);
  }
  const u = ((f / 30) * 0.03) % 1, tx = -L / 2 + u * L;
  for (let k = 0; k < 3; k++) { const uu = Math.max(0, u - k * 0.035), xx = -L / 2 + uu * L, yy = Y(uu), a = Math.atan2(Y(uu + 0.005) - yy, L * 0.005);
    out.push(<group key={'car' + k} position={[xx, yy + 0.35, 0]} rotation={[0, 0, a]}><BoxC s={[1.0, 0.5, 1.0]} c={color} /><Sph p={[0, 0.5, 0]} s={[0.35, 0.35, 0.35]} c="#fdf9f6" ink={0.01} /></group>); }
  void tx;
  return <group position={[x, 0, z]}>{out}</group>;
};

export const Places: React.FC<{names: string[]; tod: Tod; f: number; cam?: THREE.Vector3; weather?: boolean}> = ({names, tod, f, cam, weather}) => <>{names.map((n) => { const P = PLACE[n]; if (!P) throw new Error(`unknown place ${n}`);
  const [gk, gc] = P.ground;
  return <group key={n} position={P.p} rotation={[0, (P.az * Math.PI) / 180, 0]}>
    {gk !== 'none' && STYLE === 'reel' && <ReelGround kind={gk} c={gc} half={groundHalf(n)} back={groundBack(P, groundHalf(n))} wet={P.wet} />}
    {gk !== 'none' && STYLE !== 'reel' && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshToonMaterial map={paintedGround(gk, gc)} ref={(m: THREE.MeshToonMaterial | null) => { if (m && P.wet) m.userData.gloss = 0.9; }} /></mesh>}   {/* wet: rain-slick street (blueprint G10): toon specular + sky sheen via the premium patch */}
    {P.els.map((e, i) => <React.Fragment key={i}>{(BUILD[e.el] ?? (() => { throw new Error(`unknown place element ${e.el}`); }))(e, {tod, f, key: n})}</React.Fragment>)}
  </group>; })}
  {STYLE === 'reel' && cam && <ReelSky tod={tod} at={cam} />}
  {STYLE === 'reel' && cam && (() => { const near = names.map((n) => PLACE[n])
    .sort((a, b) => Math.hypot(a.p[0] - cam.x, a.p[2] - cam.z) - Math.hypot(b.p[0] - cam.x, b.p[2] - cam.z))[0];
    return near && near.ground[0] !== 'none' && !near.indoor && !near.els.some((e) => e.el === 'sea' || e.el === 'room')
      ? <FarGround kind={(near.far ?? near.ground)[0]} c={(near.far ?? near.ground)[1]} at={cam} /> : null; })()}
  {cam && names.flatMap((n) => PLACE[n].els.filter((e) => e.el === 'populate').flatMap((e) => populate(n, e).crowd).map((q, i) => {
    const P = PLACE[n], a = (P.az * Math.PI) / 180, T = f / 30, ln = (q as any).lane as [number, number] | undefined, span = ln ? ln[1] - ln[0] : 30, x0 = ln ? ln[0] : -15;
    const x = q.walk ? x0 + (((q.x - x0 + q.walk * T) % span) + span) % span : q.x;
    const wx = P.p[0] + x * Math.cos(a) + q.z * Math.sin(a), wz = P.p[2] - x * Math.sin(a) + q.z * Math.cos(a);
    const vel = q.walk ? new THREE.Vector3(Math.cos(a) * q.walk / 30, 0, -Math.sin(a) * q.walk / 30) : null;
    return <CardCharacter key={'c' + n + i} c={{who: q.who as any, p: [wx, 0, wz], act: q.act as any, expr: 'neutral', bg: true, seed: i * 5.3 + q.x, lf: f}} f={f} cam={cam} vel={vel} />; }))}
  {cam && names.flatMap((n) => (PLACE[n].els.filter((e) => e.el === 'extras').flatMap((e) => e.list as [string, number, number, string][])).map(([who, x, z, act], i) => {
    const P = PLACE[n], a = (P.az * Math.PI) / 180, wx = P.p[0] + x * Math.cos(a) + z * Math.sin(a), wz = P.p[2] - x * Math.sin(a) + z * Math.cos(a);
    return <CardCharacter key={n + i} c={{who: who as any, p: [wx, 0, wz], act: act as any, expr: 'neutral', bg: true, seed: i * 3.7 + x}} f={f} cam={cam} />; }))}
  {names.map((n) => <Weather key={'fx' + n} name={n} tod={tod} f={f} cam={cam} planned={weather} />)}</>;

/** a place's weather: its own `fx` rain / snow / dust elements, else autoFx (storm outdoors -> rain, warm room -> dust);
 *  the plan's beat `weather` (drawn by set.tsx) replaces its rain / snow.
 *  Rain and snow wrap round the camera; dust fills the room round the place centre. */
const Weather: React.FC<{name: string; tod: Tod; f: number; cam?: THREE.Vector3; planned?: boolean}> = ({name, tod, f, cam, planned}) => {
  const P = PLACE[name], own = P.els.filter((e) => e.el === 'fx' && !EMITTERS.has(e.kind)).map((e) => e.kind as FxKind);
  // planned = the plan's beat weather is falling round the camera now (set.tsx): no second rain / snow from here
  const kinds = (own.length ? own : [autoFx(!!P.indoor, tod)].filter((k): k is FxKind => !!k)).filter((k) => !planned || k === 'dust');
  return <>{kinds.map((k) => k === 'dust' ? <Fx key={k} kind="dust" f={f} origin={[P.p[0], 1.9, P.p[2]]} seed={P.p[0] + P.p[2]} />
    : cam && Math.hypot(cam.x - P.p[0], cam.z - P.p[2]) < 35 ? <Fx key={k} kind={k} f={f} origin={[cam.x, cam.y + 2, cam.z]} seed={P.p[0] + 7} /> : null)}</>;   // only the place the camera is at
};

/** place-relative footprints [x0, x1, z0, z1] of walls, buildings and dressing (for crowd placement) */
function placeSolidsLocal(n: string): number[][] { const P = PLACE[n]; return placeSolids([n], false).map((b) => [b[0] - P.p[0], b[1] - P.p[0], b[4] - P.p[2], b[5] - P.p[2]]); }

/** checker solids [x0,x1,y0,y1,z0,z1,name] (world) for the big set pieces a camera must not enter */
export function placeSolids(names: string[], withPop = true): [number, number, number, number, number, number, string][] {
  const out: [number, number, number, number, number, number, string][] = [];
  for (const n of names) { const P = PLACE[n]; if (!P) continue; const [px, , pz] = P.p;
    const add = (x0: number, x1: number, h: number, z0: number, z1: number, what: string) => out.push([px + x0, px + x1, 0, h, pz + z0, pz + z1, `${n} ${what}`]);
    for (const e of P.els) {
      if (e.el === 'shoprow' || e.el === 'houses') { const d = e.el === 'houses' ? 2.4 : 1.2, h = e.el === 'houses' ? 3 * (e.floors ?? 2) : 3.0;
        if (e.face === -1) add(e.x0, e.x1, h, e.z, e.z + d, e.el); else add(e.x0, e.x1, h, e.z - d, e.z, e.el); }
      if (e.el === 'wall') add(e.x0, e.x1, e.h ?? 2.2, e.z - 0.15, e.z + 0.15, 'wall');
      if (e.el === 'room') { const zb = e.z; add(-e.w / 2 - 5, e.w / 2 + 5, e.h + 2, zb - 2, zb, 'back wall'); add(-e.w / 2 - 3, -e.w / 2, e.h, zb, zb + e.d + 8, 'side wall'); add(e.w / 2, e.w / 2 + 3, e.h, zb, zb + e.d + 8, 'side wall'); }
      if (e.el === 'populate' && withPop) for (const q of populate(n, e).items) { const sz = (THINGS as any)[q.kind]?.size as number[] | undefined; if (sz) { const hw = Math.max(sz[0], sz[2]) * q.s / 2; add(q.x - hw, q.x + hw, sz[1] * q.s, q.z - hw, q.z + hw, `thing ${q.kind}`); } }
      if (e.el === 'thing' && !(THINGS as any)[e.kind]?.hang && !(THINGS as any)[e.kind]?.ride && !((e.y ?? 0) < 0)) /* buried things (section set) are under the floor; ride things (a boat) are stood in */ { const sz = (THINGS as any)[e.kind]?.size as number[] | undefined; if (sz) { const k = e.s ?? 1, hw = Math.max(sz[0], sz[2]) * k / 2; add(e.x - hw, e.x + hw, sz[1] * k, e.z - hw, e.z + hw, `thing ${e.kind}`); } }   // hanging things (fans, calendars, boards) are not floor solids
      if (e.el === 'columns') for (const x of e.xs as number[]) add(x - 0.4, x + 0.4, 4.8, e.z - 0.4, e.z + 0.4, 'column');
      if (e.el === 'hut' || e.el === 'temple' || e.el === 'church' || e.el === 'porch') add(e.x - 3, e.x + 3, 4, e.z - 2.5, e.z + 1.6, e.el);
    }
  }
  return out;
}
