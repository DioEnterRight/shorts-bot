// 3D CHARACTER RIG v3 (English-reference design for BOTH skills): shaded ball head with a painted face decal, 3D bean body
// with painted clothes, thin dark stick limbs, ball hands and shoes, 3D hats and hair, ink hulls. Everything is a pure
// function of the frame. `pose3` is shared by the renderer and by the camera/gates (`points3`), so framing checks see
// exactly what is drawn. 50 actions, 30 expressions; the acting director (tools/acting.py) decides which and when.
import React from 'react';
import * as THREE from 'three';
import {LOOKS, Look, Who} from './charparts';
import {faceTex, clothesTex, INK3, Expr3, FACE3, Mouth} from './face3d';
import {LOOK_RAMP} from '../look/look';
import {WORDS} from '@story/timeline';

export type Act3 = 'idle' | 'talk' | 'walk' | 'run' | 'point' | 'cross' | 'shrug' | 'cheer' | 'wave' | 'think' | 'present' | 'proud' | 'eureka'
  | 'facepalm' | 'clap' | 'nod' | 'shake' | 'laugh' | 'slump' | 'tired' | 'scared' | 'angry' | 'push' | 'pull' | 'carry' | 'hold_up' | 'write'
  | 'phone' | 'count' | 'pour' | 'wheel' | 'dig' | 'knock' | 'sit' | 'kneel' | 'namaste' | 'salute' | 'thumbs' | 'beckon' | 'headhands'
  | 'jump' | 'sneak' | 'lookSide' | 'bounce' | 'flex' | 'wink' | 'bow' | 'dance' | 'tiredWalk' | 'peek' | 'stop' | 'scratch';
export type P3 = {who: Who | string; p: [number, number, number]; act?: Act3; expr?: Expr3; from?: {act: Act3; expr?: Expr3}; k?: number; lf?: number;
  talk?: boolean; gaze?: [number, number, number] | 'cam'; seed?: number; bg?: boolean; sit?: boolean; inCar?: boolean; [k: string]: any};

// skeleton (metres, before Look.scale): the head centre stays where the old cut-out rig had it (camera framing unchanged)
// proportions measured on the English references (standing adult): head ~ 25 % of the height, bean body ~ 1.8 head
// diameters tall, long thin legs ~ 1.35 head diameters, arms reaching mid-thigh
export const SK3 = {FOOT: 0.04, SHIN: 0.29, THIGH: 0.29, HIPX: 0.07, BODY_B: -0.08, BODY_T: 0.76, BODY_R: 0.215, SHX: 0.17, SHY: 0.62,
  UA: 0.29, FA: 0.27, HAND: 0.032, NECK: 0.71, HC: 0.19, HEAD: 0.235, LIMB: 0.019};
const HIP_H = SK3.FOOT + SK3.SHIN + SK3.THIGH;

type Arm = [number, number, number, number];   // pitch forward, roll out, yaw in, elbow bend (rad)
type Leg = [number, number];                    // hip pitch forward, knee bend
export type Pose3 = {bob: number; lean: number; tilt: number; twist: number; hy: number; hp: number; hr: number; aL: Arm; aR: Arm; lL: Leg; lR: Leg;
  sq: number; mouth: Mouth | null; look: [number, number]};
const TAU = Math.PI * 2, cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (t: number) => { t = cl(t); return t * t * (3 - 2 * t); };
const S = Math.sin, C = Math.cos, lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const A = (p: number, r: number, y: number, e: number): Arm => [p, r, y, e];
const REST: Arm = A(0.08, 0.14, 0, 0.18);

function base(T: number, s: number): Pose3 {   // breathing idle: tiny sway, slow weight shift, arms follow the breath
  const b = S(T * TAU / 3.4 + s), w = S(T * TAU / 7.3 + s * 1.7);
  return {bob: 0.006 * b, lean: 0.015 * S(T * 0.7 + s), tilt: 0.02 * S(T * 0.5 + s * 2) + 0.012 * w, twist: 0.03 * w, hy: 0.04 * S(T * 0.4 + s), hp: 0.02 * b, hr: 0.03 * S(T * 0.6 + s) - 0.015 * w,
    aL: A(0.08 + 0.02 * b, 0.14 + 0.02 * w, 0, 0.18), aR: A(0.08 + 0.02 * b, 0.14 - 0.02 * w, 0, 0.18), lL: [0.02 * Math.max(0, w), 0.04 * Math.max(0, w)], lR: [0.02 * Math.max(0, -w), 0.04 * Math.max(0, -w)], sq: 1 + 0.006 * b, mouth: null, look: [0, 0]};
}
type Ctx = {t: number; T: number; s: number};   // t = seconds since the action started, T = global seconds, s = seed
/** gesture comes in over ~d s with a small overshoot and settle (cartoon follow-through), then holds */
const pop = (t: number, d = 0.25) => { const u = cl(t / (d * 1.35)); const b = 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2); return u >= 1 ? 1 : b; };

const ACTS: Record<Act3, (c: Ctx, p: Pose3) => void> = {
  idle: () => {},
  talk: ({t, T, s}, p) => { const g = S(T * 4.2 + s); p.aR = A(0.5 + 0.15 * g, 0.35, 0.2, 1.1 + 0.25 * S(T * 3.1 + s)); p.hp += 0.04 * S(T * 5 + s); p.hy += 0.05 * S(T * 1.3); void t; },
  walk: ({T}, p) => { const ph = T * TAU * 1.7; p.lL = [0.45 * S(ph), 0.5 * cl(-S(ph - 0.6), 0, 1) + 0.08]; p.lR = [-0.45 * S(ph), 0.5 * cl(S(ph - 0.6), 0, 1) + 0.08];
    p.aL = A(-0.4 * S(ph), 0.12, 0, 0.25 + 0.15 * cl(S(ph))); p.aR = A(0.4 * S(ph), 0.12, 0, 0.25 + 0.15 * cl(-S(ph))); p.bob = 0.025 * Math.abs(S(ph)); p.lean = 0.05;
    p.twist = 0.08 * S(ph); p.hy -= 0.06 * S(ph); p.tilt = 0.025 * S(ph); p.hp += 0.03 * C(2 * ph); },
  run: ({T}, p) => { const ph = T * TAU * 2.6; p.lL = [0.8 * S(ph), 1.1 * cl(-S(ph - 0.5), 0, 1) + 0.2]; p.lR = [-0.8 * S(ph), 1.1 * cl(S(ph - 0.5), 0, 1) + 0.2];
    p.aL = A(-0.8 * S(ph), 0.15, 0, 1.4); p.aR = A(0.8 * S(ph), 0.15, 0, 1.4); p.bob = 0.05 * Math.abs(S(ph)); p.lean = 0.22; },
  point: ({t}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 1.45, k), lerp(0.14, 0.25, k), 0, 0.05); p.lean = -0.03 * k; p.hr = 0.06 * k; },
  cross: ({t}, p) => { const k = pop(t, 0.3); p.aL = A(lerp(0.08, 0.95, k), 0.25, lerp(0, 0.9, k), lerp(0.18, 2.0, k)); p.aR = A(lerp(0.08, 0.85, k), 0.25, lerp(0, 0.9, k), lerp(0.18, 2.0, k)); p.lean = -0.05 * k; p.hp = -0.06 * k; },
  shrug: ({t}, p) => { const k = Math.sin(cl(t / 0.9) * Math.PI); p.aL = A(0.3, 0.55 * k + 0.14, 0, 1.4 * k); p.aR = A(0.3, 0.55 * k + 0.14, 0, 1.4 * k); p.bob += 0.02 * k; p.hr = 0.12 * k; p.mouth = k > 0.3 ? 'flat' : null; },
  cheer: ({t, T}, p) => { const k = pop(t); p.aL = A(lerp(0.08, 2.75, k), 0.45, 0, 0.2); p.aR = A(lerp(0.08, 2.75, k), 0.45, 0, 0.2); p.bob += 0.04 * k * Math.abs(S(T * 9)); p.hp = -0.12 * k; },
  wave: ({t, T}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 2.3, k), 0.55, 0, lerp(0.2, 0.6 + 0.45 * S(T * 9), k)); p.hr = 0.06 * k; },
  think: ({t}, p) => { const k = pop(t, 0.35); p.aR = A(lerp(0.08, 1.25, k), 0.12, lerp(0, 0.35, k), lerp(0.18, 2.35, k)); p.aL = A(0.55 * k, 0.2, 0.7 * k, 1.6 * k); p.hr = 0.12 * k; p.hp = -0.08 * k; p.look = [0.6, -1]; },
  present: ({t}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 0.95, k), lerp(0.14, 0.75, k), 0, lerp(0.18, 0.55, k)); p.lean = -0.03 * k; p.twist = -0.15 * k; },
  proud: ({t}, p) => { const k = pop(t, 0.3); p.aL = A(0.15, lerp(0.14, 0.75, k), lerp(0, -0.5, k), lerp(0.18, 1.9, k)); p.aR = A(0.15, lerp(0.14, 0.75, k), lerp(0, -0.5, k), lerp(0.18, 1.9, k)); p.lean = -0.08 * k; p.hp = -0.1 * k; },
  eureka: ({t}, p) => { const k = pop(t, 0.18); p.aR = A(lerp(0.08, 2.9, k), 0.1, 0, 0.1); p.bob += 0.02 * Math.sin(cl(t / 0.3) * Math.PI); p.hp = -0.1 * k; },
  facepalm: ({t}, p) => { const k = pop(t, 0.3); p.aR = A(lerp(0.08, 1.55, k), 0.05, lerp(0, 0.5, k), lerp(0.18, 2.5, k)); p.hp = 0.25 * k; p.lean = 0.08 * k; },
  clap: ({t, T}, p) => { const k = pop(t), c = 0.25 * Math.abs(S(T * 10)); p.aL = A(1.05 * k, 0.2, 0.55 + c, 1.0 * k); p.aR = A(1.05 * k, 0.2, 0.55 + c, 1.0 * k); p.bob += 0.01 * S(T * 20); },
  nod: ({t}, p) => { p.hp = 0.16 * S(t * TAU * 1.8) * cl(1 - t / 1.4); },
  shake: ({t}, p) => { p.hy = 0.3 * S(t * TAU * 2.2) * cl(1 - t / 1.4); },
  laugh: ({t, T}, p) => { const k = pop(t); p.lean = -0.16 * k; p.hp = -0.2 * k; p.bob += 0.018 * Math.abs(S(T * 14)) * k; p.aL = A(0.7 * k, 0.25, 0.6 * k, 1.5 * k); p.aR = A(0.7 * k, 0.25, 0.6 * k, 1.5 * k); p.mouth = 'laugh'; },
  slump: ({t}, p) => { const k = pop(t, 0.5); p.lean = 0.2 * k; p.hp = 0.3 * k; p.aL = A(0.02, 0.06, 0, 0.05); p.aR = A(0.02, 0.06, 0, 0.05); p.bob -= 0.02 * k; p.sq = 1 - 0.04 * k; },
  tired: ({T}, p) => { p.lean = 0.18; p.hp = 0.2; p.aL = A(0.3, 0.1, 0.3, 0.9); p.aR = A(0.3, 0.1, 0.3, 0.9); p.bob += 0.012 * S(T * 6); p.lL = [0.15, 0.3]; p.lR = [0.15, 0.3]; p.mouth = 'open'; },
  scared: ({T}, p) => { p.aL = A(1.2, 0.35, 0.6, 2.1); p.aR = A(1.2, 0.35, 0.6, 2.1); p.lL = [0.35, 0.6]; p.lR = [0.35, 0.6]; p.bob -= 0.04; p.lean = -0.06; p.tilt = 0.02 * S(T * 40); p.hp = 0.1; },
  angry: ({T}, p) => { p.aL = A(0.15, 0.3, 0, 0.7); p.aR = A(0.15, 0.3, 0, 0.7); p.lean = 0.1; p.hp = 0.08; p.bob += 0.006 * S(T * 20); },
  push: ({T}, p) => { p.aL = A(1.5, 0.15, 0.25, 0.3); p.aR = A(1.5, 0.15, 0.25, 0.3); p.lean = 0.28; p.lL = [-0.35, 0.1]; p.lR = [0.25, 0.25]; p.bob += 0.005 * S(T * 8); },
  pull: ({T}, p) => { p.aL = A(1.4, 0.1, 0.25, 0.4); p.aR = A(1.4, 0.1, 0.25, 0.4); p.lean = -0.25; p.lL = [0.35, 0.2]; p.lR = [-0.2, 0.15]; p.tilt = 0.02 * S(T * 7); },
  carry: (_c, p) => { p.aL = A(0.9, 0.2, 0.45, 1.2); p.aR = A(0.9, 0.2, 0.45, 1.2); p.lean = -0.08; },
  hold_up: ({t}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 2.4, k), 0.2, 0.15, 0.5); p.hp = -0.15 * k; p.look = [0.4, -1]; },
  write: ({T}, p) => { p.aR = A(0.95, 0.15, 0.4, 1.5 + 0.1 * S(T * 9)); p.aL = A(0.8, 0.2, 0.5, 1.4); p.hp = 0.25; p.lean = 0.06; p.look = [0, 1]; },
  phone: ({t}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 1.1, k), lerp(0.14, 0.7, k), 0.2, lerp(0.18, 2.6, k)); p.hr = -0.12 * k; },
  count: ({T}, p) => { p.aL = A(0.9, 0.15, 0.5, 1.4); p.aR = A(0.95 + 0.08 * S(T * 8), 0.15, 0.45, 1.3); p.hp = 0.22; p.look = [0, 1]; },
  pour: ({t}, p) => { const k = pop(t, 0.6); p.aR = A(1.2, 0.3, 0.2, 0.6 + 0.6 * k); p.aL = A(1.0, 0.2, 0.4, 1.2); p.tilt = -0.05 * k; },
  wheel: ({T}, p) => { const w = T * 1.4; p.aL = A(1.15 + 0.2 * S(w), 0.2, 0.3, 0.9 + 0.2 * C(w)); p.aR = A(1.15 - 0.2 * S(w), 0.2, 0.3, 0.9 - 0.2 * C(w)); p.lean = 0.04; },
  dig: ({T}, p) => { const w = S(T * 4); p.aL = A(0.6 + 0.4 * w, 0.1, 0.3, 0.6); p.aR = A(0.9 + 0.4 * w, 0.1, 0.3, 0.3); p.lean = 0.18 + 0.1 * w; p.lL = [0.2, 0.3]; p.lR = [-0.1, 0.2]; },
  knock: ({T}, p) => { p.aR = A(1.3, 0.2, 0.1, 1.3 + 0.35 * Math.max(0, S(T * 12))); p.lean = 0.05; },
  sit: (_c, p) => { p.lL = [1.5, 1.5]; p.lR = [1.5, 1.5]; p.bob = -(SK3.THIGH * 0.95); p.aL = A(0.6, 0.15, 0.2, 0.7); p.aR = A(0.6, 0.15, 0.2, 0.7); },
  kneel: (_c, p) => { p.lL = [1.3, 2.4]; p.lR = [0.1, 1.5]; p.bob = -0.17; p.lean = 0.05; },
  namaste: ({t}, p) => { const k = pop(t, 0.3); p.aL = A(0.9 * k, 0.2, 0.75 * k, 2.1 * k); p.aR = A(0.9 * k, 0.2, 0.75 * k, 2.1 * k); p.hp = 0.12 * Math.sin(cl(t / 1.2) * Math.PI); p.lean = 0.06 * Math.sin(cl(t / 1.2) * Math.PI); },
  salute: ({t}, p) => { const k = pop(t, 0.2); p.aR = A(lerp(0.08, 1.4, k), 0.9 * k, 0.4 * k, 2.4 * k); p.hp = -0.05; },
  thumbs: ({t}, p) => { const k = pop(t); p.aR = A(lerp(0.08, 1.2, k), 0.3, 0.1, 1.4 * k); p.hr = 0.08 * k; },
  beckon: ({T}, p) => { p.aR = A(1.0, 0.3, 0.1, 1.2 + 0.5 * Math.max(0, S(T * 7))); },
  headhands: ({t}, p) => { const k = pop(t, 0.2); p.aL = A(lerp(0.08, 2.3, k), 0.6, 0.2, 2.2 * k); p.aR = A(lerp(0.08, 2.3, k), 0.6, 0.2, 2.2 * k); p.bob += 0.02 * k; },
  jump: ({t}, p) => { const j = Math.sin(cl(t / 0.6) * Math.PI); p.bob += 0.28 * j; p.lL = [0.4 * j, 0.8 * j]; p.lR = [0.4 * j, 0.8 * j]; p.aL = A(2.4 * j, 0.5, 0, 0.2); p.aR = A(2.4 * j, 0.5, 0, 0.2); },
  sneak: ({T}, p) => { const ph = T * TAU * 0.9; p.lL = [0.4 + 0.3 * S(ph), 0.9]; p.lR = [0.4 - 0.3 * S(ph), 0.9]; p.bob = -0.08; p.lean = 0.2; p.aL = A(0.9, 0.3, 0.4, 1.8); p.aR = A(0.9, 0.3, 0.4, 1.8); },
  lookSide: ({t}, p) => { p.hy = 0.6 * pop(t, 0.3); p.look = [1, 0]; },
  bounce: ({T}, p) => { p.bob += 0.03 * Math.abs(S(T * 7)); p.aL = A(0.3, 0.3, 0, 0.6); p.aR = A(0.3, 0.3, 0, 0.6); p.hr = 0.06 * S(T * 3.5); },
  flex: ({t}, p) => { const k = pop(t); p.aL = A(0.2, 1.4 * k, 0, 2.0 * k); p.aR = A(0.2, 1.4 * k, 0, 2.0 * k); p.sq = 1 + 0.03 * k; },
  wink: ({t}, p) => { p.hr = 0.12 * pop(t); },
  bow: ({t}, p) => { const k = Math.sin(cl(t / 1.4) * Math.PI); p.lean = 0.55 * k; p.hp = 0.2 * k; },
  dance: ({T}, p) => { p.bob += 0.03 * Math.abs(S(T * 8)); p.tilt = 0.08 * S(T * 4); p.aL = A(1.5 + 0.6 * S(T * 4), 0.5, 0, 1.0); p.aR = A(1.5 - 0.6 * S(T * 4), 0.5, 0, 1.0); p.lL = [0.2 * Math.max(0, S(T * 4)), 0.3]; p.lR = [0.2 * Math.max(0, -S(T * 4)), 0.3]; },
  tiredWalk: (c, p) => { ACTS.walk({...c, T: c.T * 0.7}, p); p.lean = 0.2; p.hp = 0.2; p.aL = A(0.05, 0.08, 0, 0.1); p.aR = A(0.05, 0.08, 0, 0.1); },
  peek: ({t}, p) => { const k = pop(t, 0.4); p.tilt = 0.3 * k; p.hr = 0.2 * k; p.lean = 0.1 * k; },
  stop: ({t}, p) => { const k = pop(t, 0.15); p.aR = A(lerp(0.08, 1.55, k), 0.15, 0, 0.1); p.lean = -0.05 * k; },
  scratch: ({t, T}, p) => { const k = pop(t, 0.3); p.aR = A(lerp(0.08, 2.0, k), 0.55, 0.1, lerp(0.18, 2.1 + 0.15 * S(T * 14), k)); p.hr = 0.1 * k; p.look = [0.6, -0.6]; },
};
export const ACT_NAMES = Object.keys(ACTS) as Act3[];

function blendPose(a: Pose3, b: Pose3, k: number): Pose3 {
  const la = (x: number[], y: number[]) => x.map((v, i) => lerp(v, y[i], k)) as any;
  return {bob: lerp(a.bob, b.bob, k), lean: lerp(a.lean, b.lean, k), tilt: lerp(a.tilt, b.tilt, k), twist: lerp(a.twist, b.twist, k), hy: lerp(a.hy, b.hy, k), hp: lerp(a.hp, b.hp, k),
    hr: lerp(a.hr, b.hr, k), aL: la(a.aL, b.aL), aR: la(a.aR, b.aR), lL: la(a.lL, b.lL), lR: la(a.lR, b.lR), sq: lerp(a.sq, b.sq, k), mouth: k > 0.5 ? b.mouth : a.mouth, look: la(a.look, b.look)};
}
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ACT_ALIAS: Record<string, Act3> = {flexing: 'flex'};
function actPose(act: string | undefined, t: number, T: number, s: number) {
  const p = base(T, s), a = ACTS[(ACT_ALIAS[act ?? ''] ?? act ?? 'idle') as Act3] ?? ACTS.idle; a({t, T, s}, p); return p;
}

export type Frame3 = {pose: Pose3; yaw: number; pos: THREE.Vector3; scale: number; expr: Expr3; blink: boolean; mouth: Mouth | null; look: [number, number]; brow: number};

/** the narration word under real time t (seconds) -> [word, start, end] or null (silence) */
function wordAt(t: number): [string, number, number] | null {
  let lo = 0, hi = WORDS.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1, w = WORDS[m]; if (t < w[1]) hi = m - 1; else if (t >= w[2]) lo = m + 1; else return w; }
  return null;
}
/** viseme for the letter being said: open vowels / rounded / spread / closed lips / lip-teeth */
function viseme(word: string, k: number): Mouth {
  const w = word.toLowerCase().replace(/[^a-z]/g, '') || 'a', ch = w[Math.min(w.length - 1, Math.floor(k * w.length))];
  if ('mbp'.includes(ch)) return 'line';
  if ('fv'.includes(ch)) return 'flat';
  if ('ouw'.includes(ch)) return 'o';
  if ('eiy'.includes(ch)) return 'teeth';
  if ('a'.includes(ch)) return 'open';
  return k % 0.34 < 0.17 ? 'flat' : 'open';
}
/** a stressed word: long, shouted (caps / !), or a number - gets a head nod and lifted brows */
const stressed = (w: string) => w.length >= 7 || /[!?]$/.test(w) || (w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)) || /\d/.test(w);
/** the full per-frame state of one character (shared by renderer and checkers) */
export function frame3(c: P3, f: number, cam: THREE.Vector3, vel?: THREE.Vector3 | null): Frame3 {
  const L = LOOKS[c.who as Who] as Look, s = c.seed ?? ((c.who as string).length * 1.37 + c.p[0] * 3.1 + c.p[2] * 1.7), T = f / 30, t = (c.lf ?? f) / 30;
  const poseAt = (dt: number) => { let q = actPose(c.act, t - dt, T - dt, s);
    if (c.from && (c.k ?? 1) < 1) { const kk = cl((c.k ?? 1) - dt * 3); q = blendPose(actPose(c.from.act, t + 1 - dt, T - dt, s), q, sm(kk)); }
    return q; };
  let pose = poseAt(0);
  { const lag = poseAt(0.1);   // follow-through: the head lags the body a little, so moves read soft, not robotic
    pose.hp = lerp(pose.hp, lag.hp, 0.4); pose.hy = lerp(pose.hy, lag.hy, 0.4); pose.hr = lerp(pose.hr, lag.hr, 0.4); }
  const camYaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]);
  let yaw = camYaw;
  const sp = vel ? Math.hypot(vel.x, vel.z) : 0;
  if (vel && (c.act === 'walk' || c.act === 'run' || c.act === 'tiredWalk')) {   // stride grows with the speed (eases in / out with the move)
    const amp = sm(cl(sp / (c.act === 'run' ? 0.05 : 0.022)));
    if (amp < 1) pose = blendPose(actPose('idle', t, T, s), pose, amp);
  }
  if (vel && sp > 0.0015) yaw = Math.atan2(vel.x, vel.z) * 0.8 + camYaw * 0.2;   // walkers face where they go (3/4 to camera)
  else if (c.gaze && c.gaze !== 'cam') {
    const ty = Math.atan2(c.gaze[0] - c.p[0], c.gaze[2] - c.p[2]); let d = ty - camYaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    yaw = camYaw + cl(d * 0.3, -0.35, 0.35); pose.hy += cl(d * 0.25, -0.35, 0.35);
  } else yaw = camYaw + 0.06 * Math.sin(s);   // drawn characters face the viewer
  const blink = ((f + Math.floor(hash(s) * 90)) % 97) < 4;
  let mouth = pose.mouth, brow = 0;
  const look: [number, number] = [pose.look[0], pose.look[1]];
  if (c.talk) {   // lip-sync: the mouth follows the letters of the word being said; closed in pauses (no flapping in silence)
    const w = wordAt(f / 30);
    if (w) {
      const k = (f / 30 - w[1]) / Math.max(0.05, w[2] - w[1]);
      mouth = viseme(w[0], k);
      if (stressed(w[0])) { pose.hp += 0.07 * Math.sin(Math.PI * Math.min(1, k * 1.4)); if (k < 0.7) brow = 1; }   // nod + brows on the stress
    } else mouth = 'line';
  } else if (!c.bg) {   // listeners listen: still mouth, small eye darts every few seconds, a slow nod now and then
    const slot = Math.floor((f + s * 37) / 75), ph = (f + s * 37) % 75;
    if (hash(slot + s) < 0.4 && ph < 14) look[0] += hash(slot * 3.1 + s) < 0.5 ? -0.5 : 0.5;
    if (hash(slot * 1.7 + s) < 0.25) pose.hp += 0.04 * Math.sin(Math.PI * Math.min(1, ph / 20));
  }
  return {pose, yaw: yaw + pose.twist, pos: new THREE.Vector3(c.p[0], c.p[1], c.p[2]), scale: L.scale ?? 1, expr: (c.expr ?? 'neutral') as Expr3, blink, mouth, look, brow};
}

// ---------------- skeleton (Object3D tree) - one shared instance for the checkers ----------------
type Bones = {root: THREE.Object3D; hips: THREE.Object3D; head: THREE.Object3D; shL: THREE.Object3D; elL: THREE.Object3D; hdL: THREE.Object3D; shR: THREE.Object3D; elR: THREE.Object3D; hdR: THREE.Object3D;
  hipL: THREE.Object3D; knL: THREE.Object3D; ftL: THREE.Object3D; hipR: THREE.Object3D; knR: THREE.Object3D; ftR: THREE.Object3D};
function makeBones(): Bones {
  const o = () => new THREE.Object3D(), b: any = {};
  for (const k of ['root', 'hips', 'head', 'shL', 'elL', 'hdL', 'shR', 'elR', 'hdR', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR']) b[k] = o();
  b.root.add(b.hips, b.hipL, b.hipR); b.hips.add(b.head, b.shL, b.shR); b.shL.add(b.elL); b.elL.add(b.hdL); b.shR.add(b.elR); b.elR.add(b.hdR);
  b.hipL.add(b.knL); b.knL.add(b.ftL); b.hipR.add(b.knR); b.knR.add(b.ftR); return b;
}
type BT = {p: [number, number, number]; r: [number, number, number, string]; s?: [number, number, number]};
/** bone transforms of a frame (the single source for renderer and checkers) */
export function bonesOf(F: Frame3, L: Look): Record<string, BT> {
  const P = F.pose, sc = F.scale, hk = L.headK ?? 1, o: Record<string, BT> = {};
  const legDrop = (l: Leg) => SK3.THIGH * Math.cos(l[0]) + SK3.SHIN * Math.cos(l[0] - l[1]) + SK3.FOOT;
  const hipY = Math.max(legDrop(P.lL), legDrop(P.lR)) + P.bob, sq = Math.sqrt(P.sq);
  o.root = {p: [F.pos.x, F.pos.y, F.pos.z], r: [0, F.yaw, 0, 'XYZ'], s: [sc / sq, sc * P.sq, sc / sq]};
  o.hips = {p: [0, hipY, 0], r: [P.lean, 0, P.tilt, 'YXZ']};
  o.head = {p: [0, SK3.NECK + SK3.HC * hk, 0], r: [P.hp, P.hy, P.hr, 'YXZ']};
  for (const [k, side, a] of [['L', 1, P.aL], ['R', -1, P.aR]] as const) {
    o['sh' + k] = {p: [side * SK3.SHX * (L.wide ?? 1), SK3.SHY, 0], r: [-a[0], side * -a[2], side * a[1], 'YXZ']};
    o['el' + k] = {p: [0, -SK3.UA, 0], r: [-a[3], 0, 0, 'XYZ']};
    o['hd' + k] = {p: [0, -SK3.FA, 0], r: [0, 0, 0, 'XYZ']};
  }
  for (const [k, side, l] of [['L', 1, P.lL], ['R', -1, P.lR]] as const) {
    o['hip' + k] = {p: [side * SK3.HIPX, hipY, 0], r: [-l[0], 0, 0, 'XYZ']};
    o['kn' + k] = {p: [0, -SK3.THIGH, 0], r: [l[1], 0, 0, 'XYZ']};
    o['ft' + k] = {p: [0, -SK3.SHIN, 0], r: [0, 0, 0, 'XYZ']};
  }
  return o;
}
export function poseBones(b: Record<string, THREE.Object3D>, F: Frame3, L: Look) {
  const d = bonesOf(F, L);
  for (const [k, t] of Object.entries(d)) { const o = b[k]; if (!o) continue; o.position.set(...t.p); o.rotation.set(t.r[0], t.r[1], t.r[2], t.r[3] as THREE.EulerOrder); if (t.s) o.scale.set(...t.s); else o.scale.set(1, 1, 1); }
}
const SHARED = makeBones();
const v = () => new THREE.Vector3();
/** world points for the camera solver and the gates */
export function points3(c: P3, f: number, cam: THREE.Vector3, vel?: THREE.Vector3 | null) {
  const L = LOOKS[c.who as Who] as Look, F = frame3(c, f, cam, vel), hk = L.headK ?? 1, R = SK3.HEAD * hk;
  poseBones(SHARED as any, F, L); SHARED.root.updateMatrixWorld(true);
  const W = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(v().set(x, y, z));
  const hatTop = L.hat ? ({tophat: 0.42, chef: 0.5, pagdi: 0.16, fedora: 0.2, boater: 0.14} as Record<string, number>)[L.hat] ?? 0.1 : 0.03;
  return {head: W(SHARED.head), top: W(SHARED.head, 0, R + hatTop), chin: W(SHARED.head, 0, -R * 0.95), cheekL: W(SHARED.head, R * 1.05, 0), cheekR: W(SHARED.head, -R * 1.05, 0),
    eyes: W(SHARED.head, 0, 0.03, R * 0.9), mouth: W(SHARED.head, 0, -0.1, R * 0.85), shoulders: W(SHARED.hips, 0, SK3.SHY), hips: W(SHARED.hips),
    feet: new THREE.Vector3(c.p[0], 0, c.p[2]), footL: W(SHARED.ftL), footR: W(SHARED.ftR), handL: W(SHARED.hdL), handR: W(SHARED.hdR), rx: R * 1.05 * F.scale,
    footY: Math.min(W(SHARED.ftL).y, W(SHARED.ftR).y)};
}

// ---------------- rendering ----------------
const INKM = new Map<number, THREE.ShaderMaterial>();
/** HAND-INKED variable line (the owner's animated-shorts-kit 04_SHAPE_GUIDE section 5, measured on Ricks Clips frames:
 *  "every line varies, nothing is a uniform vector stroke"): width = base x f,
 *  f = 1 - 0.46 (normal . towards-light) (+0.12 where the edge faces down), clamp >= 0.52 -> thin (0.54x) on the lit
 *  upper side, heavy (~1.6x) on the shadow lower side (ratio ~2.5-2.9, thick bottom-right for the upper-left key: 34 of
 *  38 reference heads); slow hand wobble +-9 % (~0.31 m period) +-5 % (~0.12 m) along the contour, phase per part.
 *  Drawn IN the picture: base = 1.7 cm world (1.0 cm small parts) so it grows with the shot; 2-22 px of a 1080 frame. */
const ink = (w: number) => { if (!INKM.has(w)) INKM.set(w, new THREE.ShaderMaterial({side: THREE.BackSide,
  uniforms: {w: {value: w * 0.35}, ww: {value: w >= 0.03 ? 0.017 : 0.010}, minPx: {value: w >= 0.03 ? 2.6 : 1.8}, uLightV: CHAR_U.uLightV, c: {value: new THREE.Color(INK3)}},
  vertexShader: `uniform float w; uniform float ww; uniform float minPx; uniform vec3 uLightV; void main(){
    vec4 q = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * w, 1.0);
    vec2 n = normalize((projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy + 1e-6);
    vec2 toL = normalize(vec2(uLightV.x < 0.15 ? -0.5 : 0.5, 0.866));          // towards the key light, screen (y up)
    float f = 1.0 - 0.46 * dot(n, toL) + (n.y < -0.75 ? 0.12 : 0.0);
    float th = atan(n.y, n.x), ph = fract(sin(dot(modelMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2832;
    f *= 1.0 + 0.09 * sin(5.0 * th + ph) + 0.05 * sin(12.0 * th + 2.0 * ph);   // slow hand wobble along the contour
    float base = clamp(ww * projectionMatrix[1][1] * 960.0 / max(q.w, 0.05), minPx, 14.0);
    float px = base * 1.08 * max(0.52, f);
    q.xy += n * px * q.w * vec2(2.0 / 1080.0, 2.0 / 1920.0);
    gl_Position = q; }`,
  fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }'})); return INKM.get(w)!; };
const RAMP3 = (() => { const d = new Uint8Array([128, 126, 150, 255, 200, 196, 210, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
void LOOK_RAMP;
const MAT = new Map<string, THREE.Material>();
/** scene light on the drawn characters, set once per frame by the renderer (render/Video.tsx -> setCharLight):
 *  tint = the time of day's light colour on the flat paint, lightV = key light direction in view space */
export const CHAR_U = {uTint: {value: new THREE.Color(1, 1, 1)}, uLightV: {value: new THREE.Vector3(0.4, 0.6, 0.7).normalize()}, uShade: {value: 0.8}};
/** 2D painted look of the reference cards (Pen.shadedFill): flat paint, plus ONE soft crescent of shadow on the side away
 *  from the key light (lit side flat). The crescent comes from the true (un-flattened) normal, so it reads like a
 *  drawing's shading, not a 3D ball. Shadow colour = paint x a measured ratio: skin warm [0.96 0.86 0.84], cloth cool
 *  [0.64 0.66 0.74], hair / felt [0.62 0.62 0.70]; ink parts stay ink. The scene's light colour tints everything. */
export const SH = {skin: new THREE.Color(0.96, 0.86, 0.84), cloth: new THREE.Color(0.64, 0.66, 0.74), felt: new THREE.Color(0.62, 0.62, 0.7), ink: new THREE.Color(1, 1, 1)};
const celFlat = (m: THREE.MeshBasicMaterial, sh: THREE.Color = SH.cloth) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, CHAR_U, {uSh: {value: sh}, uPaper: {value: PAPER}});
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vNrmV;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n\tvNrmV = normalize( normalMatrix * normal );');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uTint;\nuniform vec3 uLightV;\nuniform float uShade;\nuniform vec3 uSh;\nuniform float uPaper;\nvarying vec3 vNrmV;\nvoid main() {')
      .replace('#include <opaque_fragment>', [
        'vec3 nt = normalize( vec3( vNrmV.xy, vNrmV.z * uPaper ) );',                     // un-flatten: the drawing's own roundness
        'vec3 Lk = normalize( vec3( uLightV.x < 0.15 ? -0.55 : 0.55, 0.62, 0.56 ) );',  // key from the upper left (or right)
        'float lit = smoothstep( -0.08, 0.3, dot( nt, Lk ) );',
        'outgoingLight *= uTint * mix( uSh, vec3( 1.0 ), lit );',
        '#include <opaque_fragment>'].join('\n\t'));
  };
  m.customProgramCacheKey = () => 'celFlat2';
  return m;
};
const toon = (col: string, map?: THREE.Texture | null, sh: THREE.Color = SH.cloth) => { const k = col + (map?.uuid ?? '') + sh.getHexString(); if (!MAT.has(k)) MAT.set(k, celFlat(new THREE.MeshBasicMaterial({color: col, map: map ?? null, toneMapped: false}), sh)); return MAT.get(k)!; };
/** called once per frame before the characters draw: light colour of the time of day + key light direction */
export function setCharLight(tint: THREE.ColorRepresentation, sunWorld: THREE.Vector3, camera: THREE.Camera, shade = 0.8) {
  CHAR_U.uTint.value.set(tint); CHAR_U.uShade.value = shade;
  camera.updateMatrixWorld(); CHAR_U.uLightV.value.copy(sunWorld).normalize().transformDirection(camera.matrixWorldInverse);
}
void RAMP3;
const G = {
  head: new THREE.SphereGeometry(1, 40, 28),
  face: new THREE.SphereGeometry(1.012, 40, 28, Math.PI / 2 - 1.25, 2.5, 0.5, 1.75),
  hairCap: new THREE.SphereGeometry(1.018, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.27),
  hairBack: new THREE.SphereGeometry(1.035, 36, 16, Math.PI * 1.5 - 1.3, 2.6, Math.PI * 0.3, Math.PI * 0.32),
  limb: new THREE.CylinderGeometry(1, 1, 1, 10),
  ball: new THREE.SphereGeometry(1, 16, 12),
  body: (() => { const pts: THREE.Vector2[] = []; const N = 18;
    for (let i = 0; i <= N; i++) { const u = i / N, y = SK3.BODY_B + u * (SK3.BODY_T - SK3.BODY_B), r = SK3.BODY_R * Math.sqrt(Math.max(0.0001, 1 - Math.pow(Math.abs(u - 0.42) / 0.58, 2.4))) * (u < 0.42 ? 1 : 1 - (u - 0.42) * 0.25);
      pts.push(new THREE.Vector2(Math.max(0.004, r), y)); }
    const g = new THREE.LatheGeometry(pts, 40, Math.PI, Math.PI * 2); g.computeVertexNormals(); return g; })(),
  skirt: new THREE.CylinderGeometry(0.2, 0.3, 0.5, 32, 1, true),
};
const Ink: React.FC<{g: THREE.BufferGeometry; w: number}> = ({g, w}) => <mesh geometry={g} material={ink(w)} />;

const Hat: React.FC<{L: Look; R: number}> = ({L, R}) => {
  const c = L.hatCol ?? '#5a4a3a', band = L.hatBand ?? INK3, y = R * 0.7, m = toon(c), mb = toon(band);
  const cyl = (r0: number, r1: number, h: number, yy: number, mat: THREE.Material, w = 0.008, seg = 28) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); return <group position={[0, yy, 0]}><mesh geometry={g} material={mat} castShadow /><Ink g={g} w={w} /></group>; };
  switch (L.hat) {
    case 'fedora': return <group rotation={[0, 0, 0.08]}>{cyl(R * 1.45, R * 1.45, 0.025, y, m)}{cyl(R * 0.72, R * 0.86, 0.2, y + 0.11, m)}{cyl(R * 0.87, R * 0.87, 0.045, y + 0.035, mb, 0.004)}</group>;
    case 'boater': return <group rotation={[0, 0, -0.1]}>{cyl(R * 1.35, R * 1.35, 0.02, y, m)}{cyl(R * 0.8, R * 0.8, 0.13, y + 0.07, m)}{cyl(R * 0.81, R * 0.81, 0.05, y + 0.04, mb, 0.004)}</group>;
    case 'tophat': return <group>{cyl(R * 1.2, R * 1.2, 0.02, y, m)}{cyl(R * 0.7, R * 0.7, 0.4, y + 0.21, m)}{cyl(R * 0.71, R * 0.71, 0.06, y + 0.05, mb, 0.004)}</group>;
    case 'cap': return <group>{(() => { const g = new THREE.SphereGeometry(R * 1.06, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.34); return <group position={[0, R * 0.1, 0]}><mesh geometry={g} material={m} castShadow /><Ink g={g} w={0.008} /></group>; })()}
      <mesh position={[0, R * 0.66, R * 0.78]} rotation={[0.35, 0, 0]} scale={[R * 0.8, 0.018, R * 0.45]} geometry={G.ball} material={m} /></group>;
    case 'chef': return <group>{cyl(R * 0.85, R * 0.85, 0.16, y + 0.05, toon('#f6f4f0'))}{[[-0.08, 0], [0.08, 0], [0, 0.06], [0, -0.06]].map(([x, z], i) => <group key={i} position={[x, y + 0.26, z]}><mesh geometry={G.ball} scale={[0.15, 0.13, 0.15]} material={toon('#f6f4f0')} /><Ink g={G.ball} w={0.05} /></group>)}</group>;
    case 'tricorn': return <group>{cyl(R * 1.35, R * 1.2, 0.08, y + 0.02, m, 0.008, 3)}{cyl(R * 0.7, R * 0.8, 0.16, y + 0.1, m)}<mesh position={[R * 0.5, y + 0.25, -R * 0.2]} rotation={[0, 0, -0.6]} scale={[0.04, 0.22, 0.02]} geometry={G.ball} material={toon('#f6f4f0')} /></group>;
    case 'hardhat': return <group>{(() => { const g = new THREE.SphereGeometry(R * 1.08, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.36); return <group position={[0, R * 0.14, 0]}><mesh geometry={g} material={m} castShadow /><Ink g={g} w={0.008} /></group>; })()}{cyl(R * 1.22, R * 1.22, 0.02, R * 0.62, m)}</group>;
    case 'bandana': case 'beret': { const g = new THREE.SphereGeometry(R * 1.07, 28, 12, 0, Math.PI * 2, 0, Math.PI * (L.hat === 'beret' ? 0.32 : 0.34));
      return <group position={[0, L.hat === 'beret' ? R * 0.15 : 0, 0]} rotation={[0, 0, L.hat === 'beret' ? 0.25 : 0]} scale={L.hat === 'beret' ? [1.15, 0.8, 1.15] : [1, 1, 1]}><mesh geometry={g} material={m} castShadow /><Ink g={g} w={0.008} /></group>; }
    case 'gandhi': return <group position={[0, y + 0.03, 0]}><mesh scale={[R * 0.95, 0.09, R * 0.42]} geometry={G.ball} material={toon(c)} castShadow /><Ink g={G.ball} w={0.05} /></group>;
    case 'pagdi': return <group>{[0, 1, 2].map((i) => <group key={i} position={[0, y - 0.02 + i * 0.06, 0]} rotation={[0.1 * (i - 1), 0, 0.05 * i]}><mesh geometry={new THREE.TorusGeometry(R * (0.85 - i * 0.15), 0.06, 10, 28)} rotation={[Math.PI / 2, 0, 0]} material={m} castShadow /></group>)}{cyl(R * 0.55, R * 0.7, 0.1, y + 0.08, m)}</group>;
    case 'cloche': { const g = new THREE.SphereGeometry(R * 1.1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.4); return <group position={[0, R * 0.1, 0]}><mesh geometry={g} material={m} castShadow /><Ink g={g} w={0.008} /></group>; }
    default: return null;
  }
};

export const Character3: React.FC<{c: P3; f: number; cam: THREE.Vector3; vel?: THREE.Vector3 | null}> = ({c, f, cam, vel}) => {
  const L = LOOKS[c.who as Who] as Look; if (!L) return null;
  const F = frame3(c, f, cam, vel), P = F.pose, hk = L.headK ?? 1, R = SK3.HEAD * hk, wd = L.wide ?? 1;
  const B = bonesOf(F, L);
  const r = (k: string) => ({position: B[k].p, rotation: B[k].r as any, scale: B[k].s ?? [1, 1, 1]} as any);
  const faceM = React.useMemo(() => celFlat(new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}), SH.skin), []);
  faceM.map = faceTex(L, F.expr, F.mouth, F.blink, F.look[0], F.look[1], F.brow); faceM.needsUpdate = true;
  const skin = toon(L.face ?? '#f6dcbc', null, SH.skin), cloth = toon('#ffffff', clothesTex(String(c.who), L)), limb = toon(INK3, null, SH.ink), shoe = toon(L.shoe ?? '#2a1d1a', null, SH.felt), hair = toon(L.hair === '#1c1418' || L.hair === '#2a1f1a' ? '#3a3038' : L.hair, null, SH.felt);
  const long = L.outfit === 'dress' || L.outfit === 'saree' || !!L.lungi;
  const limbSeg = (len: number, rad: number, mat: THREE.Material) => <mesh geometry={G.limb} position={[0, -len / 2, 0]} scale={[rad, len, rad]} material={mat} castShadow />;
  return (
    <group matrixAutoUpdate={false} matrix={paperMatrix(F.pos, cam)}>
    <group {...r('root')}>
      <group {...r('hips')}>
        <group scale={[wd, 1, wd * 0.92]}><mesh geometry={G.body} material={cloth} castShadow receiveShadow /><Ink g={G.body} w={0.017} /></group>
        {long && <group position={[0, -0.18, 0]} scale={[wd, 1, wd * 0.92]}><mesh geometry={G.skirt} material={toon(L.lungi ?? L.main)} castShadow /><Ink g={G.skirt} w={0.008} /></group>}
        <group {...r('head')}>
          <group scale={[R, R * 0.97, R]}>
            <mesh geometry={G.head} material={skin} castShadow /><Ink g={G.head} w={0.085} />
            <mesh geometry={G.face} material={faceM} />
            {L.hairStyle !== 'kid' || true ? <><group rotation={[-0.5, 0, 0]}><mesh geometry={G.hairCap} material={hair} /><Ink g={G.hairCap} w={0.035} /></group></> : null}
            {L.hairStyle === 'bun' && <group position={[0, 0.62, -0.72]}><mesh geometry={G.ball} scale={0.24} material={hair} /><Ink g={G.ball} w={0.08} /></group>}
            {(L.hairStyle === 'bob' || L.hairStyle === 'wave') && <mesh geometry={new THREE.SphereGeometry(1.06, 28, 14, Math.PI * 1.5 - 1.6, 3.2, Math.PI * 0.3, Math.PI * 0.45)} material={hair} />}
          </group>
          <Hat L={L} R={R} />
        </group>
        {(['L', 'R'] as const).map((sd) => <group key={sd} {...r('sh' + sd)}>
          {limbSeg(SK3.UA, SK3.LIMB * (L.bigArms ? 1.5 : 1), limb)}
          <group {...r('el' + sd)}>{limbSeg(SK3.FA, SK3.LIMB * (L.bigArms ? 1.4 : 0.95), limb)}
            <group {...r('hd' + sd)}><mesh geometry={G.ball} scale={SK3.HAND} material={limb} castShadow /></group></group></group>)}
      </group>
      {(['L', 'R'] as const).map((sd) => <group key={sd} {...r('hip' + sd)}>{limbSeg(SK3.THIGH, SK3.LIMB, limb)}
        <group {...r('kn' + sd)}>{limbSeg(SK3.SHIN, SK3.LIMB * 0.95, limb)}
          <group {...r('ft' + sd)}><mesh geometry={G.ball} position={[0, 0.0, 0.035]} scale={[0.05, 0.035, 0.085]} material={shoe} castShadow /></group></group></group>)}
    </group>
    </group>
  );
};

/** PAPER: the references draw their characters as flat 2D cut-outs standing in the 3D world. Every character is pressed
 *  flat along the line to the camera (about its feet), so it reads as a drawn card from any angle: round shapes become
 *  flat circles and beans, limbs flat strokes, no 3D volume. Only the depth ORDER of its parts survives (arm in front of
 *  body), so the ink and fills still layer correctly. */
export const PAPER = 0.15;   // remaining depth (15 % of the 3D thickness: flat to the eye, enough depth to keep parts in order without flicker)
export function paperMatrix(pos: THREE.Vector3 | {x: number; y: number; z: number}, cam: THREE.Vector3): THREE.Matrix4 {
  const dx = cam.x - pos.x, dz = cam.z - pos.z, l = Math.hypot(dx, dz) || 1, a = dx / l, b = dz / l, k = 1 - PAPER;
  // M = T(p) * (I - k d d^T) * T(-p), d = horizontal unit vector to the camera
  const m = new THREE.Matrix4().set(
    1 - k * a * a, 0, -k * a * b, 0,
    0, 1, 0, 0,
    -k * a * b, 0, 1 - k * b * b, 0,
    0, 0, 0, 1);
  const t = new THREE.Matrix4().makeTranslation(pos.x, 0, pos.z), ti = new THREE.Matrix4().makeTranslation(-pos.x, 0, -pos.z);
  return t.multiply(m).multiply(ti);
}
export {FACE3};
