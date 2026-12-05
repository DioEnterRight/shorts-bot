// KIT GRADE + COLOUR (ported from the owner's animated-shorts-kit look/ink.ts GradeEffect and look/premium.ts ColourEffect,
// with the kit's default (v18) values from look/look.ts LOOK_GRADE / LOOK_COLOUR / LOOK_BLACK / LOOK_BLOOM / LOOK_NOISE).
import * as THREE from 'three';
import {Effect, BlendFunction} from 'postprocessing';
import {Uniform, Vector2, Vector3} from 'three';


// ---------------- grade ----------------
const gradeFrag = /* glsl */ `
uniform float gradeKy[7];
uniform float gradeKm[7];
uniform vec3 gradeSat;      // x = shadows, y = mids, z = highlights
uniform vec3 gradeTintS;    // zero-luma RGB offsets (sRGB-encoded units)
uniform vec3 gradeTintM;
uniform vec3 gradeTintH;
uniform vec2 gradeVig;      // x = strength k, y = start radius r0
uniform float gradeAmount;
uniform vec3 gradeBlack;   // display-referred black point (output = black + c * (1 - black))

vec3 gradeEncode(vec3 c) {   // linear -> sRGB
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
vec3 gradeDecode(vec3 c) {   // sRGB -> linear
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
float gradeHermite(float v, float x0, float x1, float y0, float y1, float m0, float m1) {
  float h = x1 - x0, t = (v - x0) / h, t2 = t * t, t3 = t2 * t;
  return (2.0 * t3 - 3.0 * t2 + 1.0) * y0 + (t3 - 2.0 * t2 + t) * h * m0 + (-2.0 * t3 + 3.0 * t2) * y1 + (t3 - t2) * h * m1;
}
float gradeCurve(float v) {
  v = clamp(v, 0.0, 1.0);
  if (v < 0.1)  return gradeHermite(v, 0.0, 0.1, gradeKy[0], gradeKy[1], gradeKm[0], gradeKm[1]);
  if (v < 0.25) return gradeHermite(v, 0.1, 0.25, gradeKy[1], gradeKy[2], gradeKm[1], gradeKm[2]);
  if (v < 0.5)  return gradeHermite(v, 0.25, 0.5, gradeKy[2], gradeKy[3], gradeKm[2], gradeKm[3]);
  if (v < 0.75) return gradeHermite(v, 0.5, 0.75, gradeKy[3], gradeKy[4], gradeKm[3], gradeKm[4]);
  if (v < 0.9)  return gradeHermite(v, 0.75, 0.9, gradeKy[4], gradeKy[5], gradeKm[4], gradeKm[5]);
  return gradeHermite(v, 0.9, 1.0, gradeKy[5], gradeKy[6], gradeKm[5], gradeKm[6]);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 src = gradeEncode(inputColor.rgb);
  vec3 c = vec3(gradeCurve(src.r), gradeCurve(src.g), gradeCurve(src.b));
  const vec3 W = vec3(0.2126, 0.7152, 0.0722);
  float y = dot(c, W);
  float wS = 1.0 - smoothstep(0.0, 0.55, y);
  float wH = smoothstep(0.45, 1.0, y);
  float wM = 1.0 - wS - wH;
  float s = gradeSat.y + (gradeSat.x - gradeSat.y) * wS + (gradeSat.z - gradeSat.y) * wH;
  c = vec3(y) + s * (c - vec3(y));
  c += wS * gradeTintS + wM * gradeTintM + wH * gradeTintH;
  vec2 p = uv * 2.0 - 1.0;
  float r = length(p) * 0.70710678;
  c *= 1.0 - gradeVig.x * smoothstep(gradeVig.y, 1.0, r);
  c = clamp(c, 0.0, 1.0);
  c = gradeBlack + c * (1.0 - gradeBlack);
  outputColor = vec4(gradeDecode(mix(src, c, gradeAmount)), inputColor.a);
}`;

// BT.709 zero-luma chroma basis (sRGB-encoded units): unit Cb and unit Cr as RGB offsets with Y' unchanged
const E_CB: [number, number, number] = [0.0, -0.18733, 1.8556];
const E_CR: [number, number, number] = [1.5748, -0.46813, 0.0];
export const tintRGB = (cb: number, cr: number) =>
  new Vector3(cb * E_CB[0] + cr * E_CR[0], cb * E_CB[1] + cr * E_CR[1], cb * E_CB[2] + cr * E_CR[2]);

/** Fritsch-Carlson monotone tangents for the 7 fixed knots (same as scripts/grade.py `tangents`) */
export const KX = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
export function monoTangents(ky: number[]): number[] {
  const n = KX.length, h: number[] = [], d: number[] = [], m = new Array(n).fill(0);
  for (let k = 0; k < n - 1; k++) { h.push(KX[k + 1] - KX[k]); d.push((ky[k + 1] - ky[k]) / h[k]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) { m[k] = 0; continue; }
    const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1];
    m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
  }
  return m;
}

export type GradeParams = {
  ky: number[];                                  // 7 curve values at KX
  sat: [number, number, number];                 // shadows, mids, highlights
  tintS: [number, number]; tintM: [number, number]; tintH: [number, number];   // (Cb, Cr) per zone
  vig: [number, number];                         // strength, start radius
};

// __GRADES__ (fitted by scripts/fit2.py, written by scripts/emit_ts.py)
export const GRADE_DAY: GradeParams = {
  ky: [0.0345, 0.1828, 0.3812, 0.6605, 0.8814, 0.9631, 1],   // tangents: [1.4831, 1.4038, 1.2198, 0.9867, 0.6608, 0.4346, 0.3693]
  sat: [0.9831, 1.2727, 1.4573],
  tintS: [-0.0291, 0.0411], tintM: [0.0376, -0.0104], tintH: [0.0144, -0.0047],
  vig: [0.1, 0.45],
};
//   shadows tint: hue 20 deg, RGB offset (+16.5, -3.5, -13.8)/255
//   mids tint: hue 230 deg, RGB offset (-4.2, -0.6, +17.8)/255
//   highlights tint: hue 228 deg, RGB offset (-1.9, -0.1, +6.8)/255
export const GRADE_GOLDEN: GradeParams = {
  ky: [0.0311, 0.1877, 0.4017, 0.6754, 0.875, 0.9582, 1],   // tangents: [1.5667, 1.498, 1.2526, 0.9235, 0.6445, 0.4724, 0.4183]
  sat: [0.8316, 0.8799, 1.7061],
  tintS: [0.0528, 0.0004], tintM: [0.0583, -0.0003], tintH: [0, 0],
  vig: [0.16, 0.4],
};
//   shadows tint: hue 246 deg, RGB offset (+0.2, -2.6, +25.0)/255
//   mids tint: hue 245 deg, RGB offset (-0.1, -2.7, +27.6)/255
//   highlights tint: hue 0 deg, RGB offset (+0.0, -0.0, +0.0)/255

export class GradeEffect extends Effect {
  constructor(p: GradeParams, amount = 1) {
    super("GradeEffect", gradeFrag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ["gradeKy", new Uniform(p.ky.slice())],
        ["gradeKm", new Uniform(monoTangents(p.ky))],
        ["gradeSat", new Uniform(new Vector3(...p.sat))],
        ["gradeTintS", new Uniform(tintRGB(...p.tintS))],
        ["gradeTintM", new Uniform(tintRGB(...p.tintM))],
        ["gradeTintH", new Uniform(tintRGB(...p.tintH))],
        ["gradeVig", new Uniform(new Vector2(...p.vig))],
        ["gradeAmount", new Uniform(amount)],
        ["gradeBlack", new Uniform(new Vector3(0, 0, 0))],
      ]),
    });
  }
  /** switch preset per shot (day <-> golden) or blend two presets during a crossfade/time-of-day change */
  set(p: GradeParams, q?: GradeParams, t = 0) {
    const L = (a: number, b: number) => a + (b - a) * t;
    const r: GradeParams = q ? {
      ky: p.ky.map((v, i) => L(v, q.ky[i])),
      sat: [L(p.sat[0], q.sat[0]), L(p.sat[1], q.sat[1]), L(p.sat[2], q.sat[2])],
      tintS: [L(p.tintS[0], q.tintS[0]), L(p.tintS[1], q.tintS[1])], tintM: [L(p.tintM[0], q.tintM[0]), L(p.tintM[1], q.tintM[1])],
      tintH: [L(p.tintH[0], q.tintH[0]), L(p.tintH[1], q.tintH[1])], vig: [L(p.vig[0], q.vig[0]), L(p.vig[1], q.vig[1])],
    } : p;
    const u = this.uniforms;
    u.get("gradeKy")!.value = r.ky.slice();
    u.get("gradeKm")!.value = monoTangents(r.ky);
    (u.get("gradeSat")!.value as Vector3).set(...r.sat);
    u.get("gradeTintS")!.value = tintRGB(...r.tintS);
    u.get("gradeTintM")!.value = tintRGB(...r.tintM);
    u.get("gradeTintH")!.value = tintRGB(...r.tintH);
    (u.get("gradeVig")!.value as Vector2).set(...r.vig);
  }
  set black(v: [number, number, number]) { (this.uniforms.get("gradeBlack")!.value as Vector3).set(...v); }
  get amount() { return this.uniforms.get("gradeAmount")!.value as number; }
  set amount(v: number) { this.uniforms.get("gradeAmount")!.value = v; }
}
import {ColourEffect, type ColourOpts} from './premium';
export {ColourEffect};

// ---- the kit's default look values (look/look.ts, non-v4/v5 = the shipped "Full" look) ----
export type KitTod = 'day' | 'golden' | 'workshop';
export const KIT_GRADE: Record<KitTod, GradeParams> = {
  day: {ky: [0.0, 0.1, 0.25, 0.5, 0.76, 0.905, 0.985], sat: [1.05, 1.4, 1.22], tintS: [0.006, 0.01], tintM: [0.01, 0.002], tintH: [0.006, 0.0], vig: [0.32, 0.42]},
  golden: {ky: [0.0, 0.1, 0.26, 0.51, 0.76, 0.905, 0.985], sat: [1.02, 1.3, 1.15], tintS: [0.014, 0.012], tintM: [0.0, 0.01], tintH: [-0.01, 0.012], vig: [0.34, 0.44]},
  workshop: {ky: [0.0, 0.08, 0.24, 0.53, 0.82, 0.95, 1], sat: [0.95, 1.05, 1.0], tintS: [0.028, 0.006], tintM: [0.008, 0.002], tintH: [-0.006, 0.006], vig: [0.46, 0.38]},
};
export const KIT_GRADE_NIGHT: GradeParams = {ky: [0.02, 0.1, 0.25, 0.5, 0.78, 0.93, 1], sat: [1.1, 1.0, 0.85], tintS: [0.05, -0.02], tintM: [0.045, -0.02], tintH: [0.015, 0.0], vig: [0.42, 0.36]};
export const KIT_COLOUR: Record<KitTod, ColourOpts> = {
  day: {vib: [0.3, 0.08, 0.3, 0.5], hue: [0.55, 0.05, 0.0, -0.45], hue2: [0.0, 0.93]},
  golden: {vib: [0.0, 0.08, 0.3, 0.5], hue: [0.4, -0.12, 0.0, -0.15], hue2: [-0.1, 0.82]},
  workshop: {vib: [0.0, 0.08, 0.3, 0.5], hue: [0.4, -0.42, -0.15, -0.2], hue2: [0.0, 0.84]},
};
/** 'reel' style (look/style.ts): the reels grade lighter than the kit: natural saturation (photo-PBR grounds and glossy
 *  paint already carry colour), a soft warm/cool split, a light vignette */
export const REEL_GRADE: Record<KitTod, GradeParams> = {
  day: {ky: [0.0, 0.09, 0.24, 0.5, 0.77, 0.92, 0.99], sat: [0.98, 1.1, 1.04], tintS: [-0.004, 0.012], tintM: [0.006, 0.0], tintH: [0.01, -0.004], vig: [0.2, 0.34]},
  golden: {ky: [0.0, 0.09, 0.25, 0.51, 0.77, 0.92, 0.99], sat: [1.0, 1.15, 1.08], tintS: [0.004, 0.014], tintM: [0.006, 0.006], tintH: [0.006, 0.006], vig: [0.24, 0.38]},
  workshop: {ky: [0.0, 0.08, 0.24, 0.52, 0.8, 0.94, 1], sat: [0.96, 1.04, 1.0], tintS: [0.02, 0.006], tintM: [0.008, 0.002], tintH: [-0.004, 0.006], vig: [0.34, 0.36]},
};
export const REEL_COLOUR: Record<KitTod, ColourOpts> = {
  day: {vib: [0.12, 0.04, 0.16, 0.3], hue: [0.2, 0.0, 0.0, -0.15], hue2: [0.0, 0.96]},
  golden: {vib: [0.0, 0.05, 0.18, 0.3], hue: [0.2, -0.06, 0.0, -0.08], hue2: [-0.05, 0.9]},
  workshop: {vib: [0.0, 0.05, 0.18, 0.3], hue: [0.2, -0.2, -0.08, -0.1], hue2: [0.0, 0.9]},
};
export const KIT_BLACK: [number, number, number] = [10 / 255, 9 / 255, 20 / 255];   // lifted, blue-violet black
export const KIT_BLOOM = {intensity: 0.33, threshold: 0.92, smoothing: 0.25, radius: 0.75};
export const KIT_NOISE = 0.035;
/** our times of day -> the kit's grade family + how far toward its night grade */
export function kitTod(tod: string): [KitTod, number] {
  if (tod === 'golden' || tod === 'sunset' || tod === 'dusk') return ['golden', tod === 'dusk' ? 0.35 : 0];
  if (tod === 'interior' || tod === 'workshop' || tod === 'indoor') return ['workshop', 0];
  if (tod === 'candle') return ['workshop', 0.6];
  if (tod === 'night' || tod === 'neon_night' || tod === 'festive_night' || tod === 'storm' || tod === 'moon_snow' || tod === 'space') return ['day', 1];
  if (tod === 'fire') return ['golden', 0.3];
  return ['day', 0];
}
