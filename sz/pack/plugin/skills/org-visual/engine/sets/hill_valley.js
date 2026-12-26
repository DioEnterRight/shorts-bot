// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_valley.js: the big valley around the hill line (sets/hill_line.js). Height of the hills and mountains around the valley, a grid of fields with crops,
// hedges, farm roads, a river, pastures, forest and rock, as pure functions (for JS placement) and as a fragment-shader colour hook for the terrain material.
// One source for the near and the far terrain mesh of the hill line, so the seam between them does not show: the world gets less detailed and hazier with distance
// (ground -> hills -> mountains -> haze -> sky).
// Units: metres, Y up. Coordinates are the LOCAL coordinates of the hill line (its group): the track runs along +X at z = 0; the valley floor is y = 0.
// API (pure, no build):
//   CX, AX, AZ, R_OUT        valley = ellipse around (CX, 0) with half-axes AX (along the track) and AZ; the far terrain reaches R_OUT from (CX, 0)
//   landH(x, z)              height of the hills and mountains above the valley floor (0 inside the valley)
//   ell(x, z)                elliptic distance from the valley centre (1 = the foot of the hills)
//   fieldData()              field grid (64 x 64 blocks, turned by FLD.ang): texture for the shader + the same numbers for JS (trees along hedges)
//   fieldAt(F, x, z)         -> { crop 0-6, hedge (m to the nearest hedge), road (m to a farm road) }
//   riverZ(x)                river axis on the +Z side
//   uniforms(F), hook(shader, U)   landscape colour in the terrain fragment shader (fields with rows, hedges, roads, river, pastures, forest, rock)
// Keep-out bands of the shader (no fields there): the straight track at z = 34, the town and fairground strip (x 60-740, z -26 ... -130), the camera meadow under crest 2.
// Use: hill_line.js calls it; you only need it to place things on the fields (fieldAt) or to read the height of the hills (landH).
// Demo: ?m=sets/hill_valley (four views of the valley world built by sets/hill_line.js, light 'hill', sky preset hill_day).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { fbm, sst, rng } = M;

export const CX = 500, AX = 1900, AZ = 760, R_OUT = 3500;
export const FLD = { ang: .21, bx: 168, bz: 118, n: 64 };
const CA = Math.cos(FLD.ang), SA = Math.sin(FLD.ang);
// crops: 0 meadow, 1 dark meadow, 2 light meadow, 3 wheat (rows), 4 ploughed field (furrows), 5 stubble, 6 clover
export const CROPS = ['#519634', '#3b822b', '#86b044', '#d9b445', '#74504b', '#d2c282', '#2b6934'];
const CW = [.30, .15, .12, .19, .09, .09, .06];
// landscape colours: 0 hedge, 1 farm road, 2 water, 3 bank / verge, 4 pasture A, 5 pasture B, 6 forest, 7 high ground, 8 rock, 9 distant track ballast
export const LC = ['#1f4c22', '#c2a374', '#4a8fd6', '#3f7f2e', '#559636', '#7fb044', '#1c4a28', '#4a6f66', '#8a8d96', '#8d8279'];

export const ell = (x, z) => Math.hypot((x - CX) / AX, z / AZ);
export function landH(x, z) { const e = ell(x, z); if (e < .7) return 0;
  const hill = sst(.72, 1.15, e), mtn = sst(1.12, 2.0, e);
  const n1 = fbm(x * .0017 + 3.3, z * .0017 + 9.1, 4), n2 = fbm(x * .0052 + 11, z * .0052 + 2, 3), rg = 1 - Math.abs(2 * fbm(x * .00115 + 40, z * .00115 + 7, 4) - 1);
  // behind the humps (the -Z side, where the comparison shots look) the mountains are lower, so blue sky with clouds stays above the embankment, not a pale wall
  return (hill * (10 + 100 * n1 + 24 * (n2 - .5)) * (.3 + .7 * sst(.72, 1.0, e)) + mtn * (70 + 520 * rg * rg) * (.55 + .9 * n1)) * (1 - .6 * sst(-150, -900, z)); }
export const riverZ = x => 255 + 95 * Math.sin(x / 430 + .6) + 40 * Math.sin(x / 151 + 2.1);

export function fieldData() { const n = FLD.n, R = rng(4242), d = new Uint8Array(n * n * 4), roadX = [], roadZ = [];
  for (let i = 0; i <= n; i++) { roadX.push(R() < .2); roadZ.push(R() < .16); }
  const pick = () => { let r = R(), k = 0; while (k < CW.length - 1 && r > CW[k]) { r -= CW[k]; k++; } return k; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4, a = pick(); let b = pick(); if (b === a) b = pick();
    const vert = R() < .5, ns = R() < .22;
    d[o] = Math.floor(R() * 256); d[o + 1] = a * 32; d[o + 2] = b * 32; d[o + 3] = ((vert ? 1 : 0) + (roadX[i] ? 2 : 0) + (roadZ[j] ? 4 : 0) + (ns ? 8 : 0)) * 16; }
  return { d, roadX, roadZ }; }

export function fieldAt(F, x, z) { const n = FLD.n, qx = x - CX, px0 = qx * CA + z * SA, pz0 = -qx * SA + z * CA;
  const px = px0 + 26 * Math.sin(pz0 / 330 + 1.3), pz = pz0 + 26 * Math.sin(px0 / 290 + .7);
  const gx = px / FLD.bx + n / 2, gz = pz / FLD.bz + n / 2, i = Math.min(n - 1, Math.max(0, Math.floor(gx))), j = Math.min(n - 1, Math.max(0, Math.floor(gz))), fx = gx - i, fz = gz - j, o = (j * n + i) * 4, d = F.d;
  const fl = d[o + 3] / 16, vert = fl & 1, ns = fl & 8, sp = .3 + .4 * d[o] / 255, t = vert ? fx : fz, side = t > sp && !ns ? 1 : 0, crop = (side ? d[o + 2] : d[o + 1]) / 32;
  const mx = fx * FLD.bx, mz = fz * FLD.bz, eSp = ns ? 1e3 : Math.abs(t - sp) * (vert ? FLD.bx : FLD.bz), rW = F.roadX[i], rE = F.roadX[i + 1], rS = F.roadZ[j], rN = F.roadZ[j + 1];
  return { crop, side, i, j, hedge: Math.min(rW ? 1e3 : mx, rE ? 1e3 : FLD.bx - mx, rS ? 1e3 : mz, rN ? 1e3 : FLD.bz - mz, eSp), road: Math.min(rW ? mx : 1e3, rE ? FLD.bx - mx : 1e3, rS ? mz : 1e3, rN ? FLD.bz - mz : 1e3) }; }

export function uniforms(F) { const t = new THREE.DataTexture(F.d, FLD.n, FLD.n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return { fld: { value: t }, crop: { value: CROPS.map(c => new THREE.Color(c)) }, lc: { value: LC.map(c => new THREE.Color(c)) } }; }

const f1 = v => { const s = String(v); return s.includes('.') ? s : s + '.'; };
const GLSL = `
uniform sampler2D uFld; uniform vec3 uCrop[7]; uniform vec3 uLC[10];
varying vec3 vLpV, vLnV;
float lvh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float lvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lvh(i), lvh(i + vec2(1., 0.)), f.x), mix(lvh(i + vec2(0., 1.)), lvh(i + vec2(1., 1.)), f.x), f.y); }
float lvf(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * lvn(p); p = p * 2.03 + 7.1; a *= .5; } return s / .9375; }
// line of half width w at distance e from its axis; px = pixel size in metres: far away the line softens and fades instead of flickering
float lvl(float e, float w, float px){ return clamp((w - e) / max(px, .35) + .5, 0., 1.) * min(1., 2.4 * w / max(px, 2.4 * w)); }
vec3 landV(vec3 lp, out float mk){
  vec2 xz = lp.xz; float vd = length(vViewPosition), px = .5 * (length(dFdx(xz)) + length(dFdy(xz)));
  float outX = clamp(smoothstep(1085., 1125., xz.x) + smoothstep(-465., -505., xz.x), 0., 1.);
  // fields start right behind the straight track (+Z) and behind the foot of the embankments (-Z); the town with the fairground (x 60-740, z -26 ... -130) stands on a common meadow
  float town = (smoothstep(60., 72., xz.x) - smoothstep(728., 740., xz.x)) * smoothstep(-136., -124., xz.y);
  float cam3 = (1. - smoothstep(60., 78., abs(xz.x - 270.))) * (1. - smoothstep(96., 112., xz.y));   // camera meadow under crest 2: no fields in the foreground
  float band = clamp(smoothstep(50., 56., xz.y) * (1. - cam3) + smoothstep(-26., -30., xz.y) * (1. - town), 0., 1.);
  mk = max(band, outX); if (mk <= 0.) return vec3(0.);
  vec2 q = vec2(xz.x - ${f1(CX)}, xz.y), p = vec2(q.x * ${f1(CA)} + q.y * ${f1(SA)}, -q.x * ${f1(SA)} + q.y * ${f1(CA)});
  p += 26. * vec2(sin(p.y / 330. + 1.3), sin(p.x / 290. + .7));
  vec2 BS = vec2(${f1(FLD.bx)}, ${f1(FLD.bz)}), g = p / BS + 32., cell = floor(g), f = g - cell, fm = f * BS;
  vec4 d = texture2D(uFld, (cell + .5) / 64.);
  float fl = floor(d.a * 255. / 16. + .5), vert = mod(fl, 2.), rW = mod(floor(fl / 2.), 2.), rS = mod(floor(fl / 4.), 2.), ns = mod(floor(fl / 8.), 2.);
  float rE = mod(floor(floor(texture2D(uFld, (cell + vec2(1.5, .5)) / 64.).a * 255. / 16. + .5) / 2.), 2.);
  float rN = mod(floor(floor(texture2D(uFld, (cell + vec2(.5, 1.5)) / 64.).a * 255. / 16. + .5) / 4.), 2.);
  float sp = .3 + .4 * d.r, t = mix(f.y, f.x, vert), sd = step(sp, t) * (1. - ns);
  int ci = int(floor(mix(d.g, d.b, sd) * 255. / 32. + .5));
  vec3 col = uCrop[ci] * (.9 + .2 * lvh(cell * 2. + sd + 5.));
  float eSp = mix(abs(t - sp) * mix(BS.y, BS.x, vert), 1e3, ns);
  float eH = min(min(mix(fm.x, 1e3, rW), mix(BS.x - fm.x, 1e3, rE)), min(min(mix(fm.y, 1e3, rS), mix(BS.y - fm.y, 1e3, rN)), eSp));
  float eR = min(min(mix(1e3, fm.x, rW), mix(1e3, BS.x - fm.x, rE)), min(mix(1e3, fm.y, rS), mix(1e3, BS.y - fm.y, rN)));
  float rowC = (ci == 3 || ci == 4 || ci == 5) ? 1. : 0.;
  float rc = mix(fm.x, fm.y, vert);
  col *= 1. + rowC * (ci == 4 ? .2 : .12) * sin(rc * 1.745) * (1. - smoothstep(.5, 1.5, fwidth(rc)));       // rows every 3.6 m, they merge in the distance
  col *= 1. + rowC * (lvn(xz * 1.9) - .5) * .26 * (1. - smoothstep(50., 240., vd));                           // grain and clods close up
  col *= mix(1., .84 + .32 * lvf(xz * .045), 1. - rowC);                                                      // meadows: patches
  { vec2 c = floor(xz / 11.), fr = fract(xz / 11.) - .5; vec2 o = (vec2(lvh(c + 3.1), lvh(c + 7.3)) - .5) * .6;   // meadows: dark bushes
    col = mix(col, uLC[0], step(.9, lvh(c + 1.7)) * (1. - smoothstep(.07, .13, length(fr - o))) * (1. - rowC) * (1. - smoothstep(350., 900., vd)) * .85); }
  float railV = 1. - smoothstep(6., 10., min(abs(xz.y), abs(xz.y - 34.)));   // no hedges or roads in the track band (also beyond the end of the model)
  col = mix(col, uLC[0], lvl(eH, 2., px) * (1. - railV));
  col = mix(col, uLC[3], (1. - smoothstep(3.2, 4.6, eR)) * .55);
  col = mix(col, uLC[1] * (.9 + .2 * lvn(xz * .4)), lvl(eR, 2.1, px) * (1. - railV));
  float e = length(vec2((xz.x - ${f1(CX)}) / ${f1(AX)}, xz.y / ${f1(AZ)})), hk = smoothstep(.70, .82, e);
  { float zr = 255. + 95. * sin(xz.x / 430. + .6) + 40. * sin(xz.x / 151. + 2.1), dr = abs(xz.y - zr);          // river with its bank
    col = mix(col, uLC[3], 1. - smoothstep(12., 21., dr));
    col = mix(col, uLC[2] * (.88 + .24 * lvn(xz * vec2(.03, .22))), lvl(dr, 7., px)); }
  { float a = outX * (1. - band); if (a > 0.) { float dT = abs(xz.y), dF = abs(xz.y - 34.);                      // the tracks beyond the end of the model: a ballast band with two dark lines
      col = mix(col, uLC[9], max(lvl(dT, 2.4, px), lvl(dF, 2.4, px)));
      col = mix(col, uLC[9] * .4, max(lvl(abs(dT - .75), .13, px), lvl(abs(dF - .75), .13, px))); } }
  if (hk > 0.) { float nA = lvf(xz * .0030 + 7.), nB = lvf(xz * .012 + 3.), nC = lvn(xz * .2);
    vec3 hill = mix(uLC[4], uLC[5], smoothstep(.3, .7, nB));
    float fo = smoothstep(.46, .54, nA + (nB - .5) * .28);
    hill = mix(hill, uLC[6] * mix(1., .7 + .6 * smoothstep(.3, .7, nC), 1. - smoothstep(250., 1100., vd)), fo * .93);   // forest: dotted texture close up, flat colour in the distance
    hill = mix(hill, uLC[7], smoothstep(170., 520., lp.y) * .75);
    vec3 wn = normalize(vLnV);
    hill = mix(hill, uLC[8], smoothstep(.34, .6, 1. - abs(wn.y)) * smoothstep(110., 300., lp.y));
    col = mix(col, hill, hk); }
  return col; }
`;
// plugs into the terrain MeshStandardMaterial (after season() of hill_line.js: the vertex colour stays near the track, farther away the landscape replaces it)
export function hook(s, U) { s.uniforms.uFld = U.fld; s.uniforms.uCrop = U.crop; s.uniforms.uLC = U.lc;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLpV, vLnV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLpV = position; vLnV = normal;');
  const mark = 'diffuseColor.rgb *= mix(vColor.rgb, vC2, uAut);'; if (!s.fragmentShader.includes(mark)) console.error('hill_valley.hook: the terrain material has no season()');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace(mark, '{ float mkV; vec3 lcV = landV(vLpV, mkV); float uV = max(vLpV.z - 9., -3.4 - vLpV.z), mwV = smoothstep(1., 4., uV) * (1. - smoothstep(19., 26., uV)); /* mown stripes on the embankment sides */ float stV = smoothstep(-.25, .25, sin((vLpV.x + vLpV.z * .55) * 1.43)); vec3 nbV = mix(vColor.rgb, vC2, uAut); float gmV = smoothstep(.01, .05, nbV.g - max(nbV.r, nbV.b)), vdV = length(vViewPosition); /* gmV = grass only, not soil, ballast or rock */ float paV = lvf(vLpV.xz * .075 + 3.), pbV = lvf(vLpV.xz * .028 + 17.), pcV = lvn(vLpV.xz * 2.7), pdV = lvn(vLpV.xz * 9.); vec3 grV = nbV * (.76 + .5 * paV); grV *= mix(vec3(1.), vec3(1.1, 1.04, .8), smoothstep(.5, .76, pbV) * .8); grV *= mix(vec3(1.), vec3(.76, .95, .86), smoothstep(.5, .22, pbV) * .7); grV *= 1. + ((pcV - .5) * .3 + (pdV - .5) * .24 * (1. - smoothstep(8., 30., vdV))) * (1. - smoothstep(30., 120., vdV)); nbV = mix(nbV, grV, gmV) * (1. + mwV * (stV - .5) * .3); diffuseColor.rgb *= mix(nbV, lcV, mkV); }'); }

// demo: the valley world of the hill line (sets/hill_line.js + stations), light 'hill', sky hill_day. Views: 0 high and wide, 1 from over the river toward the humps
//   and the mountains, 2 drone along the humps, 3 looking back along the line. ?view=<name> pins one.
export async function demo(ctx) {
  ctx.setRange(.2, 4000);
  const line = await (await import('./hill_line.js')).build(ctx, { state: 'hill' }); await (await import('./hill_station.js')).build(ctx, line); line.state('hill');
  const P = (x, y, z) => line.toWorld(x, y, z).toArray(), cams = { high: line.cams.high, river: [...P(520, 42, 340), ...P(300, 4, 0), 52], drone: line.cams.drone, back: line.cams.back };
  const names = Object.keys(cams), sh = { high: [330, 170], river: [330, 170], drone: [330, 170], back: [210, 170] }, pin = ctx.Q.get('view'); let cur = '';
  return { dur: names.length, update(t) { const n = pin && cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = cams[n];
    if (n !== cur) { cur = n; line.shadowAt(sh[n][0], { half: sh[n][1] }); } ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(30, { max: 0 }); } };
}
