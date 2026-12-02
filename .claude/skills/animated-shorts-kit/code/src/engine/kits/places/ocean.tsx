// ENGINE kits/places/ocean: the toon ocean (13_REFERENCE_BLUEPRINT G1). A dense plane whose vertices are moved by five
// sharpened sine waves (frame-driven: the same frame always gives the same sea, so farm chunks join seamlessly), lit by
// the normal toon ramp, painted in three height bands (deep royal blue -> mid -> cyan) with foam on the crests and a thin
// ink line under each foam edge. The ink pass sees a flat plane (it renders normals / depth with override materials), so
// the crest ink is drawn here. Waves calm down near `calm` (hulls, boats) and flatten into colour bands far away (no aliasing).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {LOOK_RAMP} from '../../look/look';

export type OceanCols = {deep: string; mid: string; light: string; foam: string; ink: string};
export const OCEAN_DAY: OceanCols = {deep: '#1e4172', mid: '#2d6296', light: '#5290b8', foam: '#eef6fa', ink: '#13264a'};
export const OCEAN_NIGHT: OceanCols = {deep: '#0b1630', mid: '#16305a', light: '#2a5a8e', foam: '#a8c4e4', ink: '#060c1c'};
export const OCEAN_STORM: OceanCols = {deep: '#1a2a3e', mid: '#2c4660', light: '#4a7088', foam: '#e4eef4', ink: '#0c1420'};
/** a river / pond: the same bands built around one water colour */
export const waterCols = (c: string): OceanCols => {
  const b = new THREE.Color(c), hsl = {h: 0, s: 0, l: 0}; b.getHSL(hsl);
  const at = (l: number) => '#' + new THREE.Color().setHSL(hsl.h, hsl.s, Math.min(0.92, Math.max(0.04, l))).getHexString();
  return {deep: at(hsl.l * 0.72), mid: c, light: at(hsl.l * 1.3 + 0.06), foam: '#eef6f8', ink: at(hsl.l * 0.35)};
};

// [wavelength m, amplitude m, direction deg] (deep-water speed from the wavelength)
// direction 90 = toward the camera of a place (local +y = world -z): crest rows run across the frame
const WAVES: [number, number, number][] = [[16, 0.28, 90], [10, 0.14, 104], [6.8, 0.08, 77], [4.4, 0.05, 116], [2.9, 0.03, 62]];
const SHARP = 2.2;   // > 1: narrow crests, wide troughs (foam then draws crest lines, not blobs)
const AMP_SUM = WAVES.reduce((a, w) => a + w[1], 0);

const VERT_DECL = /* glsl */ `
uniform float oT; uniform float oAmp; uniform vec3 oCalm; uniform float oFar;
varying float vOH; varying vec2 vOP; varying float vOFade;
void oceanWave(vec2 p, float k0, out float h, out vec2 g) {
  h = 0.0; g = vec2(0.0);
${WAVES.map(([L, a, d]) => { const k = (2 * Math.PI) / L, c = Math.sqrt((9.8 * L) / (2 * Math.PI)) * 0.55, r = (d * Math.PI) / 180;
  return `  { vec2 d = vec2(${Math.cos(r).toFixed(5)}, ${Math.sin(r).toFixed(5)}); float ph = ${k.toFixed(5)} * (dot(d, p) - ${c.toFixed(5)} * oT);
    float s = 0.5 + 0.5 * sin(ph); float sp = pow(s, ${SHARP.toFixed(2)}); h += ${a.toFixed(4)} * k0 * (2.0 * sp - 1.0);
    g += ${a.toFixed(4)} * k0 * ${SHARP.toFixed(2)} * pow(max(s, 1e-4), ${(SHARP - 1).toFixed(2)}) * cos(ph) * ${k.toFixed(5)} * d; }`; }).join('\n')}
}
`;

/** the ocean material: MeshToon (lights, fog, shadows, toon ramp) + the wave / band / foam patch */
function oceanMat(cols: OceanCols) {
  const u = {oT: {value: 0}, oAmp: {value: 1}, oCalm: {value: new THREE.Vector3(0, 0, -1)}, oFar: {value: 90},
    oDeep: {value: new THREE.Color(cols.deep)}, oMid: {value: new THREE.Color(cols.mid)}, oLight: {value: new THREE.Color(cols.light)},
    oFoam: {value: new THREE.Color(cols.foam)}, oInk: {value: new THREE.Color(cols.ink)}};
  const m = new THREE.MeshToonMaterial({color: '#ffffff', gradientMap: LOOK_RAMP});
  m.userData.premium = true;   // keep the premium world patch (macro noise, sun cookie) off the water
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = VERT_DECL + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
  vec4 oW = modelMatrix * vec4(position, 1.0);
  float oD = distance(oW.xyz, cameraPosition);
  vOFade = 1.0 - smoothstep(oFar * 0.45, oFar, oD);
  float oOpen = oAmp * mix(0.15, 1.0, vOFade);
  float oK = oOpen * mix(0.2, 1.0, oCalm.z > 0.0 ? smoothstep(oCalm.z, oCalm.z + 7.0, length(position.xy - oCalm.xy)) : 1.0);
  float oH; vec2 oG; oceanWave(position.xy, oK, oH, oG);
  vOH = oH / (${AMP_SUM.toFixed(4)} * max(oOpen, 1e-3)); vOP = position.xy;
  vec3 objectNormal = normalize(vec3(-oG.x, -oG.y, 1.0));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.z += oH;');
    sh.fragmentShader = `uniform float oT; uniform vec3 oDeep; uniform vec3 oMid; uniform vec3 oLight; uniform vec3 oFoam; uniform vec3 oInk;
varying float vOH; varying vec2 vOP; varying float vOFade;
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float t = vOH, w = fwidth(t) + 0.02;
    vec3 c = mix(oDeep, oMid, smoothstep(-0.2 - w, -0.2 + w, t));
    c = mix(c, oLight, smoothstep(0.28 - w, 0.28 + w, t));
    float thr = 0.42 + 0.1 * sin(vOP.x * 0.83 + vOP.y * 1.27 + oT * 0.7) * sin(vOP.y * 0.61 - vOP.x * 0.37 - oT * 0.45);
    float ink = smoothstep(thr - 0.1 - w, thr - 0.1 + w, t) * (1.0 - smoothstep(thr - 0.05 - w, thr - 0.05 + w, t));
    float foam = smoothstep(thr - w, thr + w, t);
    c = mix(c, oInk, ink * 0.8 * vOFade);
    c = mix(c, oFoam, foam * mix(0.35, 1.0, vOFade));
    diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => 'ocean1';
  return {m, u};
}

export type OceanP = {p: [number, number, number]; size: [number, number]; seg?: [number, number]; f: number; cols: OceanCols;
  /** 0..1.5: wave height scale (1 = open sea, 0.25 = river) */ amp?: number;
  /** [x, z, radius] in the ocean's local ground coords: waves calm to 20 % inside (a hull, a boat) */ calm?: [number, number, number];
  /** distance (m) where the waves have flattened into bands */ far?: number};
/** the toon ocean, lying flat at p (y up), centred on p */
export const Ocean: React.FC<OceanP> = ({p, size, seg, f, cols, amp = 1, calm, far = 90}) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(size[0], size[1], seg?.[0] ?? Math.ceil(size[0] / 1.5), seg?.[1] ?? Math.ceil(size[1] / 1.0)), [size[0], size[1], seg?.[0], seg?.[1]]);
  const {m, u} = useMemo(() => oceanMat(cols), [cols.deep, cols.mid, cols.light, cols.foam, cols.ink]);
  u.oT.value = f / 30; u.oAmp.value = amp; u.oFar.value = far;
  // local plane coords: x = x, y = -z (the plane is turned flat with -90 degrees about x)
  u.oCalm.value.set(calm ? calm[0] - p[0] : 0, calm ? -(calm[1] - p[2]) : 0, calm ? calm[2] : -1);
  return <mesh geometry={geo} material={m} position={p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />;
};
