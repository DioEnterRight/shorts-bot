// ENGINE look: screen-space INK pass (style_spec.json "ink"). The references ink every edge - characters, walls, desks,
// shelves - with one warm dark-plum line of constant screen width. Per-mesh hulls cannot do that for imported models and
// flat planes, so this effect finds silhouettes (relative depth jumps in the depth buffer) and creases (normal turns from a
// normal pass) and draws the line in screen space: same colour and width on everything, at every distance.
import React, {forwardRef, useMemo} from 'react';
import {Uniform, Color} from 'three';
import {Effect, EffectAttribute, BlendFunction, NormalPass} from 'postprocessing';
import * as THREE from 'three';

const frag = /* glsl */ `
uniform vec3 inkColor;
uniform float thickness;
uniform float silhouette;
uniform float crease;
uniform sampler2D normalBuffer;
float vz(vec2 uv) { return -getViewZ(readDepth(uv)); }
vec3 nrm(vec2 uv) { return normalize(texture2D(normalBuffer, uv).xyz * 2.0 - 1.0); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 t = texelSize * thickness;
  float d0 = -getViewZ(depth);
  float dl = vz(uv - vec2(t.x, 0.0)), dr = vz(uv + vec2(t.x, 0.0)), dd = vz(uv - vec2(0.0, t.y)), du = vz(uv + vec2(0.0, t.y));
  float d1 = vz(uv + t), d2 = vz(uv - t), d3 = vz(uv + vec2(t.x, -t.y)), d4 = vz(uv + vec2(-t.x, t.y));
  float near = min(d0, min(min(dl, dr), min(dd, du)));
  // silhouettes: a neighbour much farther away (relative jump), so the line hugs the near object at any distance
  float jump = max(max(abs(dl - d0), abs(dr - d0)), max(abs(dd - d0), abs(du - d0)));
  jump = max(jump, max(max(abs(d1 - d0), abs(d2 - d0)), max(abs(d3 - d0), abs(d4 - d0))));
  float s = smoothstep(silhouette, silhouette * 1.8, jump / max(near, 0.2));
  // creases: the surface normal turns (box edges, wall corners, steps). Exact normals from a normal pass - depth-buffer
  // precision noise cannot fake a crease on a flat floor, and smooth curves (heads, barrels) turn too little per pixel
  vec3 n0 = nrm(uv);
  float nd = min(min(dot(n0, nrm(uv - vec2(t.x, 0.0))), dot(n0, nrm(uv + vec2(t.x, 0.0)))), min(dot(n0, nrm(uv - vec2(0.0, t.y))), dot(n0, nrm(uv + vec2(0.0, t.y)))));
  float c = smoothstep(crease, crease * 1.6, 1.0 - nd);
  float sky = step(80.0, d0);                       // far sky / backdrop: no ink
  float e = clamp(max(s, c) * (1.0 - sky * 0.85), 0.0, 1.0);
  outputColor = vec4(mix(inputColor.rgb, inkColor, e), inputColor.a);
}`;

class InkEffect extends Effect {
  constructor({color = '#24152a', thickness = 1.6, silhouette = 0.02, crease = 0.3, normals = null as THREE.Texture | null} = {}) {
    super('InkEffect', frag, {attributes: EffectAttribute.DEPTH, blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, Uniform>([
      ['inkColor', new Uniform(new Color(color))], ['thickness', new Uniform(thickness)], ['silhouette', new Uniform(silhouette)], ['crease', new Uniform(crease)],
      ['normalBuffer', new Uniform(normals)]])});
  }
}
/** SOFT GRADE (measured on the references, 2026-12-01): their darkest 5 % sit at luma 23-52 (ours 15-30) and their
 *  highlights roll off near 190-228 (ours clipped at 237+). Lift the blacks with a cool-violet tint and give the whites
 *  a soft shoulder, so colours blend like a painted frame instead of a hard render. */
const gradeFrag = /* glsl */ `
uniform float lift;
uniform vec3 liftTint;
uniform float shoulder;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = max(inputColor.rgb, 0.0);
  vec3 hi = shoulder + (1.0 - shoulder) * (1.0 - exp(-(c - shoulder) / (1.0 - shoulder)));
  c = mix(c, hi, step(vec3(shoulder), c));
  c = liftTint * lift + c * (1.0 - lift);
  outputColor = vec4(c, inputColor.a);
}`;
class SoftGrade extends Effect {
  constructor({lift = 0.05, tint = '#3a3450', shoulder = 0.74} = {}) {
    const t = new Color(tint);
    super('SoftGrade', gradeFrag, {blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, Uniform>([
      ['lift', new Uniform(lift)], ['liftTint', new Uniform(new THREE.Vector3(t.r / 0.23, t.g / 0.2, t.b / 0.31).multiplyScalar(0.25))],
      ['shoulder', new Uniform(shoulder)]])});
  }
}

/** <Ink thickness={px at render width / 540 * 1.6} /> inside an EffectComposer, BEFORE depth of field */
export const InkOutline = forwardRef<InkEffect, {color?: string; thickness?: number; silhouette?: number; crease?: number}>((p, ref) => {
  const fx = useMemo(() => new InkEffect(p), [p.color, p.thickness, p.silhouette, p.crease]);
  return <primitive ref={ref} object={fx} dispose={null} />;
});

// ---- the look chain as explicit passes: scene -> INK (own pass, so later blur sees the lines) -> DOF + bloom + grade + vignette
import {useThree, useFrame} from '@react-three/fiber';
import {EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect, VignetteEffect, BrightnessContrastEffect, HueSaturationEffect} from 'postprocessing';
export type LookFx = {focus: THREE.Vector3; width: number; brightness?: number; contrast?: number; saturation?: number};
export const PostFX: React.FC<LookFx> = ({focus, width, brightness = -0.03, contrast = 0.0, saturation = 0.24}) => {
  const {gl, scene, camera, size} = useThree();
  const fx = useMemo(() => {
    const c = new EffectComposer(gl, {frameBufferType: THREE.HalfFloatType});
    c.addPass(new RenderPass(scene, camera));
    const np = new NormalPass(scene, camera);
    c.addPass(np);
    const ink = new InkEffect({thickness: 1.5 * width / 540, normals: np.texture});
    c.addPass(new EffectPass(camera, ink));
    const dof = new DepthOfFieldEffect(camera, {worldFocusDistance: 5, worldFocusRange: 3, bokehScale: 2.6});
    const bc = new BrightnessContrastEffect({brightness, contrast}), hs = new HueSaturationEffect({saturation});
    c.addPass(new EffectPass(camera, dof));
    // soft bloom: lamps, windows and the sky glow into their surroundings like the references (not only clipped pixels)
    c.addPass(new EffectPass(camera, new BloomEffect({luminanceThreshold: 0.78, luminanceSmoothing: 0.25, intensity: 0.42, mipmapBlur: true, radius: 0.72}), bc, hs, new SoftGrade(), new VignetteEffect({offset: 0.3, darkness: 0.42})));
    return {c, dof, bc, hs};
  }, [gl, scene, camera, width]);
  React.useEffect(() => { fx.c.setSize(size.width, size.height); }, [fx, size]);
  useFrame(() => {
    const d = camera.position.distanceTo(focus);
    fx.dof.cocMaterial.worldFocusDistance = d; fx.dof.cocMaterial.worldFocusRange = Math.max(1.6, d * 0.45);
    fx.bc.brightness = brightness; fx.bc.contrast = contrast; fx.hs.saturation = saturation;
    fx.c.render();
  }, 1);
  return null;
};
