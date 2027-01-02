// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/post.js: post-processing chain. HDR scene with depth (MSAA, S x supersampling) -> AO + fog -> sun rays -> depth of field -> bloom -> tone mapping + grade -> 1080 x 1920.
// export function makePost(renderer, W, H, S, camera) -> { P, scene, size: [w, h], render(world, i = 0, n = 1) }. P holds every look parameter (see the P block below); render() draws the world and runs all passes.
// Default look: no depth of field, no vignette, no grain, no motion blur, neutral midtones (each of these is switched on through P).
// The alpha channel of the scene is a MASK: 1 = world, 0 = puppet. Puppets get no AO, bloom or sharpening and their colors pass the tone mapping unchanged
// (the puppet material writes an inverse-tonemapped color, see stage.puppetMaterial). Transparent world surfaces (water) must keep the alpha (stage.keepAlpha).
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMMON = `precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform float near, far, tanF, aspect, skyD;
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (near * far) / ((far - near) * d - far); }
vec3 viewPos(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2. - 1.) * vec2(tanF * aspect, tanF) * (-z), z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

const FS_AO = COMMON + `uniform sampler2D tScene; uniform mat4 camW; uniform vec3 fogCol, fogSun, sunDir, camPos; uniform float fogDen, fogH, fogY, fogMax, aoStr, aoRad, cs, csT, uWaterY, uwDen, uwY, caust, fogInt, farL, farP, farH, farA; uniform vec3 farCol, farGlow; uniform vec2 csBox; uniform vec3 uwCol;
// large-scale worlds (sea): skyD = depth threshold of the sky (default .99999; ctx.setRange sets 1.0 = dome only), uwDen = density of the underwater haze (0 = off),
// caust = caustics (light net) on things below the water level uwY
float caus(vec2 p, float t){ vec2 q = p * .32; float v = 0.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + t * .7), cos(q.x * 1.3 - t * .5)) * .62; v += sin(q.x + q.y * .8); } return pow(.5 + .5 * sin(v * 2.1), 7.); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.07 + 11.3) * .3 + n2(p * 4.3 + 5.1) * .15; }
void main(){
  vec4 c = texture2D(tScene, vUv); float d = texture2D(tDepth, vUv).x; c.rgb = clamp(c.rgb, 0., 64.);
  if (d >= skyD) { gl_FragColor = vec4(c.rgb, 1.); return; }
  vec3 P = viewPos(vUv); float ao = 0.;
  if (c.a > .5 && aoStr > 0.) {
    vec3 N = normalize(cross(dFdx(P), dFdy(P)));
    float rot = ign(gl_FragCoord.xy) * 6.2832, rs = aoRad * (1. / tanF) / (-P.z) * .5;
    for (int i = 0; i < 16; i++) {
      float fi = (float(i) + .5) / 16., a = rot + fi * 6.2832 * 3.7; vec2 o = vec2(cos(a), sin(a)) * rs * sqrt(fi) * vec2(1. / aspect, 1.);
      vec3 S = viewPos(vUv + o) - P; float dd = dot(S, S);
      ao += max(dot(N, S) / sqrt(dd + 1e-5) - .12, 0.) * (1. / (1. + dd / (aoRad * aoRad))) * step(dd, aoRad * aoRad * 4.);
    }
    ao = clamp(ao / 16. * 2.2, 0., 1.);
  }
  vec3 col = c.rgb * (1. - aoStr * ao);
  // aerial perspective: density grows near the ground; the distance fades, loses contrast and saturation (about x 0.7 at the horizon) and turns blue; warmer toward the sun
  vec3 W = (camW * vec4(P, 1.)).xyz; vec3 V = W - camPos; float dist = length(V); V /= dist;
  // cloud shadows on the landscape: big soft moving blobs; only away from the action (not on puppets, not on the water mirror)
  float onWater = step(abs(W.y - uWaterY), .03) * step(csBox.x, W.z) * step(W.x, csBox.y);
  float shade = smoothstep(.46, .66, fb(W.xz * .011 + vec2(csT * .016, csT * .006)));
  col *= 1. - cs * shade * smoothstep(7., 30., dist) * c.a * (1. - onWater);
  if (caust > 0. && W.y < uwY) col *= 1. + caust * caus((W.xz + vec2(W.y * .8, -W.y * .6)) * 1.8, csT) * exp((W.y - uwY) * .12) * c.a;
  float hf = exp(-max(W.y - fogY, 0.) * fogH), gk = mix(.3, 1., hf);
  if (fogInt > .5) { float ha = fogH * max(camPos.y - fogY, 0.), hb = fogH * max(W.y - fogY, 0.);   // density integrated along the ray (high camera above the sea)
    gk = .15 + .85 * (abs(hb - ha) > 1e-4 ? (exp(-ha) - exp(-hb)) / (hb - ha) : exp(-ha)); }
  float f = min(1. - exp(-dist * fogDen * gk), fogMax);
  vec3 fc = mix(fogCol, fogSun, pow(max(dot(V, sunDir), 0.), 5.));
  col = mix(col, fc, f);
  // distant haze: far ground blends into the horizon color of the sky (same glow formula as the sky module) and fades with height, so mountain ridges stand out of it
  if (farA > 0.) col = mix(col, farCol * vec3(.56, .74, 1.04), (1. - exp(-dist / farA)) * .62);   // blue air: the distance turns blue regardless of height (mountain ridges)
  if (farL > 0.) { float ff = (1. - exp(-pow(dist / farL, farP))) * exp(-max(W.y, 0.) * farH);
    float az9 = max(dot(normalize(V.xz), normalize(sunDir.xz)), 0.), cs9 = max(dot(V, sunDir), 0.);
    col = mix(col, farCol + farGlow * (pow(cs9, 6.) * .55 + pow(az9, 5.) * exp(-max(V.y, 0.) * 7.) * .5), ff); }
  if (uwDen > 0.) { float a0 = camPos.y - uwY, b0 = W.y - uwY;   // length of the ray below the water surface
    float Lu = (a0 < 0. && b0 < 0.) ? dist : (a0 < 0. || b0 < 0.) ? dist * (-min(a0, b0)) / max(abs(a0 - b0), 1e-3) : 0.;
    col = mix(col, uwCol * mix(.5, 1., exp(min(W.y - uwY, 0.) * .05)), 1. - exp(-Lu * uwDen)); }
  gl_FragColor = vec4(col, c.a);
}`;

// sun rays (only when the sun is in front of the camera): sky brightness smeared away from the sun, occluded by anything that has depth
const FS_RAYS = COMMON + `uniform sampler2D tCol; uniform vec2 sunUV; uniform float rays; uniform vec3 rayCol;
void main(){
  vec4 base = texture2D(tCol, vUv); vec2 d = sunUV - vUv; float len = length(d); vec2 st = d / max(len, 1e-4) * min(len, .7) / 36.;
  float j = ign(gl_FragCoord.xy + 31.); vec2 uv = vUv + st * j; float acc = 0., w = 1., ws = 0.;
  for (int i = 0; i < 36; i++) { vec2 cu = clamp(uv, .002, .998); float sky = step(skyD, texture2D(tDepth, cu).x); float l = dot(texture2D(tCol, cu).rgb, vec3(.33)); acc += sky * min(l, 6.) * w; ws += w; w *= .955; uv += st; }
  float occ = 1. - step(skyD, texture2D(tDepth, vUv).x);   // add rays mostly in front of objects (only weakly over the sky)
  gl_FragColor = vec4(base.rgb + rayCol * (acc / ws) * rays * mix(.25, 1., occ) * smoothstep(1.6, .2, len), base.a);
}`;

// depth of field: circle of confusion from depth. The sharp plane is focus +/- range (m); behind it the blur grows up to maxR (px) over a distance of focus * farK,
// in front of it over focus * nearK; sky = skyK * maxR. A sample BEHIND the center cannot bleed over a sharp object in front of it.
const FS_DOF = COMMON + `uniform sampler2D tCol; uniform vec2 px; uniform float focus, range, farK, nearK, maxR, skyK;
float coc(float dist, float sky){ float f = clamp((dist - focus - range) / max(focus * farK, .001), 0., 1.), n = clamp((focus - range - dist) / max(focus * nearK, .001), 0., 1.); return maxR * max(max(f, n), sky * skyK); }
void main(){
  vec4 c0 = texture2D(tCol, vUv); float d0 = texture2D(tDepth, vUv).x, z0 = -viewZ(vUv), r0 = coc(z0, step(skyD, d0));
  vec4 acc = c0; float w = 1., rot = ign(gl_FragCoord.xy) * 6.2832;
  for (int i = 0; i < 40; i++) { float fi = (float(i) + .5) / 40., rr = sqrt(fi) * maxR, a = rot + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * px;
    vec4 s = texture2D(tCol, uv); float ds = texture2D(tDepth, uv).x, zs = -viewZ(uv), rs = coc(zs, step(skyD, ds));
    float cover = zs > z0 ? min(rs, r0) : rs; float m = smoothstep(rr - 1.5, rr + .5, cover); acc += clamp(s, 0., 64.) * m; w += m; }
  gl_FragColor = acc / w;
}`;

const FS_BRIGHT = `precision highp float; varying vec2 vUv; uniform sampler2D tCol; uniform float thr;
void main(){ vec4 c = texture2D(tCol, vUv); float l = dot(c.rgb, vec3(.2126, .7152, .0722)); c.rgb = clamp(c.rgb, 0., 64.); gl_FragColor = vec4(l == l ? c.rgb * smoothstep(thr, thr * 2., l) * c.a : vec3(0.), 1.); }`;
const FS_BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tCol; uniform vec2 dir;
void main(){ vec3 a = texture2D(tCol, vUv).rgb * .227; a += (texture2D(tCol, vUv + dir * 1.385).rgb + texture2D(tCol, vUv - dir * 1.385).rgb) * .316; a += (texture2D(tCol, vUv + dir * 3.231).rgb + texture2D(tCol, vUv - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(a, 1.); }`;

const FS_FINAL = `precision highp float; varying vec2 vUv; uniform sampler2D tCol, tB1, tB2; uniform float expo, bloom, contrast, sat, vig, lift, wgt, sharp, split; uniform vec3 tint, shTint, hiTint; uniform vec2 opx;
vec3 tm(vec2 uv){ return 1. - exp(-texture2D(tCol, uv).rgb * expo); }
vec3 oetf(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  vec4 s = texture2D(tCol, vUv); vec3 c = s.rgb + (texture2D(tB1, vUv).rgb * .6 + texture2D(tB2, vUv).rgb * .4) * bloom;
  c = 1. - exp(-c * expo);   // tone mapping with an exact inverse (puppets rely on it)
  vec3 nb = (tm(vUv + vec2(opx.x, 0.)) + tm(vUv - vec2(opx.x, 0.)) + tm(vUv + vec2(0., opx.y)) + tm(vUv - vec2(0., opx.y))) * .25;
  c += (c - nb) * sharp * s.a;   // gentle sharpening of the world; puppets (alpha 0) are not sharpened
  c = oetf(clamp(c, 0., 1.));
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, mix(1., sat, s.a));   // saturation and contrast curve apply to the world only: puppet colors stay exactly as drawn
  c = mix(c, mix(c, c * c * (3. - 2. * c), contrast), s.a);
  float l2 = dot(c, vec3(.2126, .7152, .0722)); c *= mix(vec3(1.), mix(shTint, hiTint, smoothstep(.16, .78, l2)), split * s.a);   // split toning: shadows toward cool, highlights toward warm (world only)
  c = c * (1. - lift) + lift; c *= tint;
  vec2 q = vUv - .5; c *= 1. - vig * smoothstep(.25, .85, length(q * vec2(.9, 1.)));
  gl_FragColor = vec4(c * wgt, wgt);
}`;
const FS_COPY = `precision highp float; varying vec2 vUv; uniform sampler2D tCol; void main(){ gl_FragColor = vec4(texture2D(tCol, vUv).rgb, 1.); }`;

export function makePost(renderer, W, H, S, camera) {
  const w = Math.round(W * S), h = Math.round(H * S);
  const mkRT = (ww, hh, o = {}) => new THREE.WebGLRenderTarget(ww, hh, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const scene = mkRT(w, h, { samples: 4, depthBuffer: true });
  scene.depthTexture = new THREE.DepthTexture(w, h); scene.depthTexture.type = THREE.UnsignedIntType;
  const a = mkRT(w, h), b = mkRT(w, h), q1 = mkRT(w >> 2, h >> 2), q2 = mkRT(w >> 2, h >> 2), e1 = mkRT(w >> 4, h >> 4), e2 = mkRT(w >> 4, h >> 4);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad);
  const depthU = { tDepth: { value: scene.depthTexture }, near: { value: camera.near }, far: { value: camera.far }, tanF: { value: 1 }, aspect: { value: W / H }, skyD: { value: .99999 } };
  const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  // P = look parameters (overridable from the URL by name: ?fogDen=0.004&sat=1.3 ...).
  //   fog: fogCol (color away from the sun), fogSun (color toward the sun), fogDen (density per m), fogH (height falloff per m), fogY (height where the falloff starts), fogMax (max opacity 0-1), fogInt (1 = integrate density along the ray)
  //   AO: aoStr 0-1 (strength), aoRad (radius, m)   depth of field: dofMax (max blur px, 0 = off), dofFocus (m), dofRange (m), dofFarK, dofNearK, dofSky (see ctx.setFocus)
  //   grade: expo (exposure), contrast, sat, vig (vignette), lift (black lift), sharp, tint (global multiply), split + shTint / hiTint (split toning)   bloom: thr (threshold), bloom (amount)
  //   sun rays: rays (strength), rayCol   distant haze: farL (distance scale, 0 = off), farP (curve power), farH (height falloff), farA (blue-air distance), farCol, farGlow
  //   cloud shadows: cs (strength), csBox (min z, max x) of the water-mirror area where they are suppressed   water: waterY, uwDen, uwY, uwCol, caust   others: skyD, sunDir, time
  const P = {
    fogCol: new THREE.Color(.60, .74, .93), fogSun: new THREE.Color(1.05, .96, .80), fogDen: .0026, fogH: .035, fogY: 0, fogMax: .93, aoStr: .7, aoRad: .7,
    dofMax: 0, dofFocus: 6, dofRange: 1.5, dofFarK: 2.2, dofNearK: .55, dofSky: .7, split: 0, shTint: new THREE.Color(.90, .97, 1.10), hiTint: new THREE.Color(1.06, 1.0, .92),
    farL: 0, farP: 1.5, farH: .0008, farA: 0, farCol: new THREE.Color(.78, .98, 1.35), farGlow: new THREE.Color(0, 0, 0), cs: 0, csBox: new THREE.Vector2(.25, 31), skyD: .99999, fogInt: 0, uwDen: 0, uwY: 0, caust: 0, uwCol: new THREE.Color(.03, .30, .34), time: 0, waterY: 0, rays: .0, rayCol: new THREE.Color(1., .93, .78), thr: 3.0, bloom: .28, expo: 1.0, contrast: .36, sat: 1.52, vig: 0, lift: 0, sharp: .4, tint: new THREE.Color(1.03, 1.0, .965), sunDir: new THREE.Vector3(0, 1, 0),
  };
  const mAO = M(FS_AO, { ...depthU, tScene: { value: scene.texture }, camW: { value: camera.matrixWorld }, camPos: { value: camera.position },
    fogCol: { value: P.fogCol }, fogSun: { value: P.fogSun }, sunDir: { value: P.sunDir }, fogDen: { value: 0 }, fogH: { value: 0 }, fogY: { value: 0 }, fogMax: { value: 1 }, aoStr: { value: 0 }, aoRad: { value: 0 }, cs: { value: 0 }, csT: { value: 0 }, uWaterY: { value: 0 }, csBox: { value: P.csBox }, uwDen: { value: 0 }, uwY: { value: 0 }, caust: { value: 0 }, fogInt: { value: 0 }, uwCol: { value: P.uwCol }, farL: { value: 0 }, farP: { value: 1.5 }, farH: { value: 0 }, farA: { value: 0 }, farCol: { value: P.farCol }, farGlow: { value: P.farGlow } });
  mAO.extensions = { derivatives: true };
  const mRAY = M(FS_RAYS, { ...depthU, tCol: { value: a.texture }, sunUV: { value: new THREE.Vector2() }, rays: { value: 0 }, rayCol: { value: P.rayCol } });
  const mDOF = M(FS_DOF, { ...depthU, tCol: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, focus: { value: 6 }, range: { value: 1.5 }, farK: { value: 2.2 }, nearK: { value: .55 }, maxR: { value: 0 }, skyK: { value: .7 } });
  const mBR = M(FS_BRIGHT, { tCol: { value: null }, thr: { value: 1 } }), mBL = M(FS_BLUR, { tCol: { value: null }, dir: { value: new THREE.Vector2() } });
  const mFIN = M(FS_FINAL, { tCol: { value: null }, tB1: { value: q1.texture }, tB2: { value: e1.texture }, expo: { value: 1 }, bloom: { value: 0 }, contrast: { value: 0 }, sat: { value: 1 }, vig: { value: 0 }, lift: { value: 0 }, wgt: { value: 1 }, sharp: { value: 0 }, split: { value: 0 }, shTint: { value: P.shTint }, hiTint: { value: P.hiTint }, opx: { value: new THREE.Vector2(1 / W, 1 / H) }, tint: { value: P.tint } });
  const acc = mkRT(W, H), mACC = M(FS_FINAL, mFIN.uniforms); mACC.blending = THREE.CustomBlending; mACC.blendSrc = mACC.blendDst = mACC.blendSrcAlpha = mACC.blendDstAlpha = THREE.OneFactor; mACC.transparent = true;
  const mCOPY = M(FS_COPY, { tCol: { value: acc.texture } });
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
  const blur = (src, tmp, n) => { for (let i = 0; i < n; i++) { mBL.uniforms.tCol.value = src.texture; mBL.uniforms.dir.value.set(1 / src.width, 0); pass(mBL, tmp); mBL.uniforms.tCol.value = tmp.texture; mBL.uniforms.dir.value.set(0, 1 / src.height); pass(mBL, src); } };
  const v = new THREE.Vector3();
  return {
    P, scene, size: [w, h],
    // i, n: sub-frame (i = 0 ... n - 1) for optional motion blur; by default a single frame is drawn straight to the canvas
    render(world, i = 0, n = 1) {
      depthU.tanF.value = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); depthU.near.value = camera.near; depthU.far.value = camera.far; depthU.skyD.value = P.skyD;
      renderer.setRenderTarget(scene); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(world, camera);
      const u = mAO.uniforms; u.fogDen.value = P.fogDen; u.fogH.value = P.fogH; u.fogY.value = P.fogY; u.fogMax.value = P.fogMax; u.aoStr.value = P.aoStr; u.aoRad.value = P.aoRad; u.cs.value = P.cs; u.csT.value = P.time; u.uWaterY.value = P.waterY; u.uwDen.value = P.uwDen; u.uwY.value = P.uwY; u.caust.value = P.caust; u.fogInt.value = P.fogInt; u.farL.value = P.farL; u.farP.value = P.farP; u.farH.value = P.farH; u.farA.value = P.farA; pass(mAO, a);
      let cur = a;
      v.copy(P.sunDir).multiplyScalar(1000).add(camera.position).project(camera);   // position of the sun on screen (also when it is outside the frame)
      if (P.rays > 0 && v.z < 1) { mRAY.uniforms.sunUV.value.set(v.x * .5 + .5, v.y * .5 + .5); mRAY.uniforms.rays.value = P.rays; pass(mRAY, b); cur = b; }
      if (P.dofMax > .25) { const d = mDOF.uniforms; d.tCol.value = cur.texture; d.focus.value = P.dofFocus; d.range.value = P.dofRange; d.farK.value = P.dofFarK; d.nearK.value = P.dofNearK; d.maxR.value = P.dofMax * S; d.skyK.value = P.dofSky; const dst = cur === a ? b : a; pass(mDOF, dst); cur = dst; }
      mBR.uniforms.thr.value = P.thr; mBR.uniforms.tCol.value = cur.texture; pass(mBR, q1); blur(q1, q2, 2);
      mBL.uniforms.tCol.value = q1.texture; mBL.uniforms.dir.value.set(0, 0); pass(mBL, e1); blur(e1, e2, 3);
      const f = mFIN.uniforms; f.tCol.value = cur.texture; f.expo.value = P.expo; f.bloom.value = P.bloom; f.contrast.value = P.contrast; f.sat.value = P.sat; f.vig.value = P.vig; f.lift.value = P.lift; f.sharp.value = P.sharp; f.split.value = P.split;
      if (n <= 1) { f.wgt.value = 1; pass(mFIN, null); return; }
      f.wgt.value = 1 / n; if (i === 0) { renderer.setRenderTarget(acc); renderer.setClearColor(0, 0); renderer.clear(); } pass(mACC, acc); if (i === n - 1) pass(mCOPY, null);
    },
  };
}
