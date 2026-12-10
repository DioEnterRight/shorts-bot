// CARD CHARACTER: the owner's animated-shorts-kit "Full" characters (drawn 2D parts: brush line weight, face light,
// painted colours) posed by OUR skeleton. rig3d.tsx keeps the acting (52 actions, lip-sync, gaze, follow-through) and the
// checkers' points; here every joint is projected onto the camera-facing card plane of the character and each drawn part
// is laid from joint to joint (limbs stretch to the bone, so foreshortening reads like a drawing). Ported layout:
// chars_full/rig.tsx (z order, face layer offsets, 3/4 turn, mirrored side view with the heavy ink kept lower-right).
import React from 'react';
import * as THREE from 'three';
import {faceMaterial, type FaceDims} from './faceLight';
import {SK, LOOKS, SHAPES, FACE, type View, type Expr, type Vis, type HandK, EXPR, type PartTex, type InkFill, limbTex, handTex, footTex,
  bodyTex, headTex, hatTex, eyesTex, browsTex, mouthTex, accTex, sweatTex, setInkFlip} from './parts';
import {jointsOf, reachArm, SK3, type P3} from '../rig3d';
import {FACE3, type Expr3, type Mouth} from '../face3d';
import {canvasTex} from '../../kits/places/prims';

export const CARD_LAYER = 3;   // cards are drawn by the main render only (the ink normal pass and shadow maps skip them)
/** every mounted card character root: hidden while the world-only ink passes render (render/inkPass.tsx) */
export const CARD_ROOTS = new Set<THREE.Object3D>();
export function withoutCards(fn: () => void) { const v = [...CARD_ROOTS].map((o) => [o, o.visible] as const); v.forEach(([o]) => { o.visible = false; }); try { fn(); } finally { v.forEach(([o, b]) => { o.visible = b; }); } }
const reg = (o: THREE.Object3D | null) => { if (o) CARD_ROOTS.add(o); };
const unit = new THREE.PlaneGeometry(1, 1);
const blobGeo = new THREE.CircleGeometry(1, 28);
/** sleeping decal (blueprint G9): "z Z" over a lying, eyes-closed head */
/** expression decals (blueprint G9): blush on an awkward 'fake' smile, impact lines round a shocked / surprised head */
const DEC: Record<string, THREE.MeshBasicMaterial> = {};
const decal = (k: 'blush' | 'impact') => DEC[k] ??= new THREE.MeshBasicMaterial({...(k === 'blush' ? {transparent: true, depthWrite: false} : {alphaTest: 0.5}), side: THREE.DoubleSide, map: k === 'blush'
  ? canvasTex('blush', 128, 32, (g) => { for (const x of [26, 102]) { const gr = g.createRadialGradient(x, 16, 1, x, 16, 22); gr.addColorStop(0, 'rgba(255,110,140,.85)'); gr.addColorStop(1, 'rgba(255,110,140,0)'); g.fillStyle = gr; g.fillRect(x - 24, 0, 48, 32);
      g.strokeStyle = 'rgba(200,60,90,.7)'; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 7 - 3, 20); g.lineTo(x + i * 7 + 3, 12); g.stroke(); } } })
  : canvasTex('impact', 256, 256, (g) => { g.strokeStyle = '#24152a'; g.lineCap = 'round';
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2, r0 = 92 + (i % 3) * 6, r1 = r0 + 24 + (i % 2) * 12; g.lineWidth = 9 - (i % 3) * 2;
        g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); g.stroke(); } })});
let ZZZ_M: THREE.MeshBasicMaterial | null = null;   // made on first draw: the gates import this file under Node (no canvas)
const zzzMat = () => ZZZ_M ??= new THREE.MeshBasicMaterial({alphaTest: 0.5, side: THREE.DoubleSide, map: canvasTex('zzz', 128, 96, (g) => {
  g.font = '900 34px sans-serif'; g.lineWidth = 7; g.strokeStyle = '#24152a'; g.fillStyle = '#ffffff';
  for (const [t, x, y, k] of [['z', 10, 80, 0.8], ['Z', 46, 54, 1], ['Z', 84, 30, 1.25]] as [string, number, number, number][]) {
    g.save(); g.translate(x, y); g.scale(k, k); g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); } })});
const blobMat = new THREE.MeshBasicMaterial({color: '#000', transparent: true, opacity: 0.26, depthWrite: false});
const mats = new Map<string, THREE.MeshBasicMaterial>();
const TINT = new THREE.Color('#ffffff'), WHITE = new THREE.Color('#ffffff'), FAR = 0.74, FACE_LIT = 0.2;
const isFace = (k: string) => /^(head|eyes|brows|mouth|acc|hand|sweat|bigU|bigF):/.test(k) || k.startsWith('hand');
const tintOf = (m: THREE.MeshBasicMaterial, k: string) => { const far = k.endsWith('#far'); if (isFace(k)) m.color.copy(WHITE).lerp(TINT, FACE_LIT).multiplyScalar(far ? 0.93 : 1); else m.color.copy(TINT).multiplyScalar(far ? FAR : 1); };
/** the scene's light colour on the drawn characters (faces keep 80 % paper white, like the kit / Ricks Clips) */
export function setCardTint(c: THREE.ColorRepresentation) { TINT.set(c); mats.forEach((m, k) => tintOf(m, k)); }
const BRIM: Record<string, {y: number; R: number}> = {fedora: {y: 0.58, R: 1.42}, boater: {y: 0.58, R: 1.34}, cap: {y: 0.36, R: 1.28}, cloche: {y: 0.32, R: 1.15},
  tophat: {y: 0.58, R: 1.3}, hardhat: {y: 0.58, R: 1.3}, helmet: {y: 0.46, R: 1.27}, peaked: {y: 0.44, R: 1.2}, engineer: {y: 0.36, R: 1.28}};
function faceDims(p: PartTex): FaceDims | null {
  const m = /^(head|hat):([a-z0-9_]+):(front|side|back)(\|inkM)?$/.exec(p.key); if (!m) return null;
  const who = m[2], L = LOOKS[who], k = L.headK ?? 1, S = SHAPES[who];
  const brim = m[1] === 'head' && L.hat && m[3] !== 'back' ? BRIM[L.hat] : undefined;
  return {w: p.w, h: p.h, ax: p.ax, ay: p.ay, rx: SK.RX * k * S.w, ry: SK.RY * k * S.h, kind: m[1] as 'head' | 'hat', brim};
}
/** night body light (13_REFERENCE_BLUEPRINT G11, rule R21): drawn body parts get a soft shadow side away from the night key
 *  light (strength bK, 0 by day = unchanged); bSide = which screen side the light is on (+1 right). Faces keep faceLight.ts. */
export const BODY_U = {bK: {value: 0}, bSide: {value: 1}};
export function setBodyLight(k: number, side: number) { BODY_U.bK.value = k; BODY_U.bSide.value = side; }
function bodyLight(m: THREE.MeshBasicMaterial) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, BODY_U);
    // the part's own quad uv (0..1 across the part; the texture's uv may be a sub-rect), signed by its screen direction
    sh.vertexShader = 'varying float vBX;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vBX = (uv.x - 0.5) * 2.0 * ((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).x < 0.0 ? -1.0 : 1.0);');
    sh.fragmentShader = 'uniform float bK; uniform float bSide; varying float vBX;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n  diffuseColor.rgb *= 1.0 - bK * smoothstep(-0.5, 0.4, -vBX * bSide);');
  };
  m.customProgramCacheKey = () => 'bodyLight1';
  return m;
}
function mat(p: PartTex, far = false) {
  const k = p.key + (far ? '#far' : ''); let m = mats.get(k);
  if (!m) {
    const fd = faceDims(p);
    m = fd ? faceMaterial(p.tex, fd, !isFace(k)) as unknown as THREE.MeshBasicMaterial
      : new THREE.MeshBasicMaterial({map: p.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, toneMapped: !isFace(k)});
    if (!fd && !isFace(k)) bodyLight(m);
    tintOf(m, k); mats.set(k, m);
  }
  return m;
}
const Part: React.FC<{p: PartTex; x?: number; y?: number; z?: number; sx?: number; sy?: number; far?: boolean}> = ({p, x = 0, y = 0, z = 0, sx = 1, sy = 1, far}) =>
  <mesh geometry={unit} material={mat(p, far)} position={[(p.w / 2 - p.ax) * sx + x, (p.ay - p.h / 2) * sy + y, z]} scale={[p.w * sx, p.h * sy, 1]} layers={CARD_LAYER} />;
const IF: React.FC<{t: InkFill; sy?: number; far?: boolean; z?: number}> = ({t, sy = 1, far, z = 0}) => <><Part p={t.ink} sy={sy} far={far} z={z} /><Part p={t.fill} sy={sy} far={far} z={z + 0.0015} /></>;

/** our 30 expressions -> the kit's drawn faces */
const EXPR_OF: Record<Expr3, Expr> = {neutral: 'neutral', happy: 'happy', smile: 'happy', grin: 'grin', laugh: 'grin', smug: 'smug', smirk: 'smirk', proud: 'proud',
  sad: 'sad', cry: 'sad', worried: 'worried', scared: 'worried', shock: 'shock', surprised: 'surprised', angry: 'angry', rage: 'rage', disgust: 'sad',
  confused: 'worried', bored: 'tired', tired: 'tired', closed: 'closed', wink: 'wink', love: 'happy', determined: 'angry', sly: 'smirk',
  embarrassed: 'worried', nervous: 'worried', thinking: 'smug', dizzy: 'surprised', fake: 'fake'};
/** lip-sync mouth -> the kit's talking visemes (M = the expression's own mouth) */
const VIS: Record<string, Vis> = {line: 'M', flat: 'M', smile: 'E', grin: 'E', teeth: 'E', wavy: 'E', smirk: 'E', frown: 'M', o: 'O', open: 'A', laugh: 'A', tongue: 'A'};
const HAND: Partial<Record<string, [HandK, HandK]>> = {point: ['fist', 'point'], thumbs: ['fist', 'thumb'], cheer: ['open', 'open'], wave: ['fist', 'open'], present: ['fist', 'open'],
  shrug: ['open', 'open'], stop: ['fist', 'open'], beckon: ['fist', 'open'], count: ['fist', 'point'], eureka: ['fist', 'point'], dance: ['open', 'open'], scared: ['open', 'open'],
  give: ['fist', 'open'], take: ['fist', 'open'], hold: ['fist', 'fist']};
const hashS = (s: number) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };

export const CardCharacter: React.FC<{c: P3; f: number; cam: THREE.Vector3; vel?: THREE.Vector3 | null}> = ({c, f, cam, vel}) => {
  const who = String(c.who), L = LOOKS[who], hk = L.headK ?? 1, big = !!L.bigArms;
  const J = jointsOf(c, f, cam, vel), F = J.F, P = F.pose;
  const camYaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), xa = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw)), za = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const o = new THREE.Vector3(c.p[0], c.p[1], c.p[2]);
  // view: the drawing turns to its side when the body faces across the camera (walkers), its back when it faces away
  let rel = F.yaw - camYaw; while (rel > Math.PI) rel -= 2 * Math.PI; while (rel < -Math.PI) rel += 2 * Math.PI;
  const view: View = Math.abs(rel) > 2.3 ? 'back' : Math.abs(rel) > 0.85 ? 'side' : 'front';
  const dir = view === 'side' ? (Math.sin(rel) >= 0 ? 1 : -1) : 1, side = view === 'side', back = view === 'back';
  const Q = (v: THREE.Vector3): [number, number, number] => { const d = v.clone().sub(o); return [d.dot(xa) * dir, d.y, d.dot(za)]; };
  const ang = (a: [number, number, number], b: [number, number, number]) => Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  const len = (a: [number, number, number], b: [number, number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const pj = Object.fromEntries((['hips', 'neck', 'head', 'shL', 'elL', 'hdL', 'shR', 'elR', 'hdR', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR'] as const).map((k) => [k, Q(J[k])])) as Record<string, [number, number, number]>;
  setInkFlip(dir);
  const thigh = limbTex('leg', SK.T), shin = limbTex('shin', SK.S), foot = footTex(side ? 'side' : 'front', L.shoe ?? '#2a1d1a', L.outfit === 'dress');
  const ua = limbTex(big ? 'bigU' : 'arm', SK.UA, FACE), fa = limbTex(big ? 'bigF' : 'fore', SK.FA, FACE);
  const e3 = (F.expr ?? 'neutral') as Expr3, ex = EXPR[EXPR_OF[e3] ?? 'neutral'];
  const eyeK = F.blink && ex.e !== 'closed' && ex.e !== 'happy' ? (ex.e === 'wink' ? 'wink' : 'blink') : ex.e;
  const vis: Vis = c.talk && F.mouth ? VIS[F.mouth as Mouth] ?? 'M' : 'M';
  const h0 = HAND[c.act ?? 'idle'] ?? ['fist', 'fist'], hands: [HandK, HandK] = reachArm(c, cam) === 'L' ? [h0[1], h0[0]] : h0;
  // 3/4 turn + gaze: features slide toward the look side (never dead-front symmetric), like the kit's computePose
  const s = c.seed ?? (who.length * 1.37 + c.p[0] * 3.1 + c.p[2] * 1.7), d0 = hashS(s * 1.9) > 0.5 ? 1 : -1;
  let turn = Math.max(-0.6, Math.min(0.6, rel * 1.2 + P.hy * 0.9)), look = F.look[0] * 0.8;
  if (!c.gaze && view === 'front') { turn += 0.22 * d0; look += 0.35 * d0; }
  if (c.gaze === 'cam') { turn *= 0.3; look = 0; }
  turn *= dir; look *= dir;
  const lookY = -F.look[1] * 0.012, brow = 0.012 * (F.brow ?? 0);
  const sweat = !!FACE3[e3]?.sweat;
  // limbs: drawn segment laid from joint a to joint b (stretched to the bone length)
  const seg = (t: InkFill, a: [number, number, number], b: [number, number, number], tl: number, z: number, far: boolean) =>
    <group position={[a[0], a[1], z]} rotation={[0, 0, ang(a, b)]}><IF t={t} sy={Math.max(0.2, len(a, b) / tl)} far={far} /></group>;
  // which side is far (side view): the limb whose shoulder / hip is farther from the camera goes behind the body
  const farL = side && pj.shL[2] < pj.shR[2], farLegL = side && pj.hipL[2] < pj.hipR[2];
  const arm = (k: 'L' | 'R', hand: HandK) => {
    const far = k === 'L' ? farL : side && !farL, z = side ? (far ? -0.004 : 0.026) : (k === 'L' ? 0.02 : 0.026);
    const sh = pj['sh' + k], el = pj['el' + k], hd = pj['hd' + k], ht = handTex(hand, big, FACE);
    return <React.Fragment key={k}>{seg(ua, sh, el, SK.UA, z, far)}{seg(fa, el, hd, SK.FA, z + 0.0005, far)}
      <group position={[hd[0], hd[1], z + 0.0008]} rotation={[0, 0, ang(el, hd)]}><IF t={ht} far={far} /></group></React.Fragment>;
  };
  const leg = (k: 'L' | 'R') => {
    const far = k === 'L' ? farLegL : side && !farLegL, z = side ? (far ? -0.009 : 0.004) : (k === 'L' ? 0 : 0.0004);
    const hp = pj['hip' + k], kn = pj['kn' + k], ft = pj['ft' + k];
    return <React.Fragment key={k}>{seg(thigh, hp, kn, SK.T, z, far)}{seg(shin, kn, ft, SK.S, z + 0.0003, far)}
      <group position={[ft[0], ft[1], z + 0.0006]}><IF t={foot} far={far} /></group></React.Fragment>;
  };
  // torso: hips -> neck line sets the lean; the kit's sack stretched to our longer body
  const torso = ang(pj.neck, pj.hips), bsy = (SK3.BODY_T * F.scale) / SK.TOP, bsx = 1.2 * F.scale;
  const hs = (SK3.HEAD / SK.RX) * F.scale, hroll = -(P.hr + P.tilt) * (view === 'front' ? 1 : dir) + ((P.lie ?? 0) > 0.01 ? ang(pj.neck, pj.head) - Math.PI : 0);   // lying: the head card follows the body
  const hat = hatTex(who, view), drip = (f * 0.004) % 0.09, rx = SK.RX * hk, ry = SK.RY * hk;
  const el = (
    <group ref={reg} position={[c.p[0], c.p[1], c.p[2]]} rotation={[0, camYaw, 0]}>
      <mesh geometry={blobGeo} material={blobMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} scale={[0.3 * F.scale, 0.17 * F.scale, 1]} />
      <group scale={[dir, 1, 1]}>
        {leg('L')}{leg('R')}
        <group position={[pj.hips[0], pj.hips[1], 0.012]} rotation={[0, 0, torso]}><Part p={bodyTex(who, view)} sx={bsx} sy={bsy} /></group>
        {arm('L', hands[0])}{arm('R', hands[1])}
        <group position={[pj.head[0], pj.head[1], 0.036]} rotation={[0, 0, hroll]} scale={[hs, hs, 1]}>
          <Part p={headTex(who, view)} />
          {!back && <group position={[(side ? 0.12 : 0.16) * turn * hk, lookY * hk, 0.002]} scale={[hk * (1 - 0.22 * Math.min(1, Math.abs(turn))), hk, 1]}>
            <Part p={eyesTex(eyeK, look * 2.2)} x={look * 0.024} y={-0.004} z={0.001} />
            <Part p={browsTex(ex.b)} x={look * 0.014} y={0.066 + brow} z={0.0015} />
            <Part p={mouthTex(ex.m, vis)} x={look * 0.016 + (side ? 0.012 : 0)} y={-0.112} z={0.001} />
            <Part p={accTex(who)} z={0.002} />
          </group>}
          {hat && <Part p={hat} x={side ? 0.01 : 0} z={0.006} />}
          {sweat && !back && <Part p={sweatTex()} x={rx * 0.92} y={ry * 0.45 - drip} z={0.008} />}
          {e3 === 'fake' && !back && <mesh position={[0, -ry * 0.28, 0.0035]} scale={[rx * 1.7, rx * 0.42, 1]} material={decal('blush')} renderOrder={3}><planeGeometry /></mesh>}
          {(e3 === 'shock' || e3 === 'surprised') && <mesh position={[0, ry * 0.05, -0.004]} scale={[rx * 3.4, rx * 3.4, 1]} material={decal('impact')}><planeGeometry /></mesh>}
        </group>
        {(P.lie ?? 0) > 0.9 && eyeK === 'closed' && <mesh position={[pj.head[0] + 0.25, pj.head[1] + 0.55 + 0.04 * Math.sin(f / 9), 0.05]} material={zzzMat()} scale={[0.62, 0.46, 1]} renderOrder={3}><planeGeometry /></mesh>}
      </group>
    </group>
  );
  setInkFlip(1);
  return el;
};
