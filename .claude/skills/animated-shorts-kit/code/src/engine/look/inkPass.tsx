// ENGINE look: screen-space INK pass (style_spec.json "ink"). The references ink every edge - characters, walls, desks,
// shelves - with one warm dark-plum line of constant screen width. Per-mesh hulls cannot do that for imported models and
// flat planes, so this effect finds silhouettes (relative depth jumps in the depth buffer) and creases (normal turns from a
// normal pass) and draws the line in screen space: same colour and width on everything, at every distance.
import React, {forwardRef, useMemo} from 'react';
import {Uniform, Color} from 'three';
import {Effect, EffectAttribute, BlendFunction, NormalPass, DepthPass} from 'postprocessing';
import * as THREE from 'three';
import {withoutCards} from '../chars/card/CardChar';
import {STYLE} from './style';

const frag = /* glsl */ `
uniform vec3 inkColor;
uniform float thickness;
uniform float silhouette;
uniform float crease;
uniform sampler2D normalBuffer;
uniform sampler2D worldDepth;   // depth of the WORLD only (drawn character cards excluded: they carry their own brush ink)
float wd(vec2 uv) { vec4 v = texture2D(worldDepth, uv); return dot(v, vec4(255.0 / 256.0, 255.0 / 65536.0, 255.0 / 16777216.0, 1.0 / 16777216.0)); }
float vz(vec2 uv) { return -getViewZ(wd(uv)); }
vec3 nrm(vec2 uv) { return normalize(texture2D(normalBuffer, uv).xyz * 2.0 - 1.0); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 t = texelSize * thickness;
  float d0 = vz(uv);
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
  float dm = -getViewZ(depth);                        // the full picture's depth: nearer than the world = a drawn card
  float card = step(0.015 * d0 + 0.01, d0 - dm);      // no world ink over the characters (they carry their own brush lines)
  float e = clamp(max(s, c) * (1.0 - sky * 0.85), 0.0, 1.0) * (1.0 - card);
  outputColor = vec4(mix(inputColor.rgb, inkColor, e), inputColor.a);
}`;

class InkEffect extends Effect {
  constructor({color = '#24152a', thickness = 1.6, silhouette = 0.02, crease = 0.3, normals = null as THREE.Texture | null, depth = null as THREE.Texture | null} = {}) {
    super('InkEffect', frag, {attributes: EffectAttribute.DEPTH, blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, Uniform>([
      ['inkColor', new Uniform(new Color(color))], ['thickness', new Uniform(thickness)], ['silhouette', new Uniform(silhouette)], ['crease', new Uniform(crease)],
      ['normalBuffer', new Uniform(normals)], ['worldDepth', new Uniform(depth)]])});
  }
}
import {useThree, useFrame} from '@react-three/fiber';
import {EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, NoiseEffect} from 'postprocessing';
import {AOPass} from './premium';
const SV = new THREE.Vector3();
import {GradeEffect, ColourEffect, KIT_GRADE as KG, KIT_GRADE_NIGHT, KIT_COLOUR as KC, REEL_GRADE, REEL_COLOUR, KIT_BLACK, KIT_BLOOM, KIT_NOISE, kitTod} from './kitGrade';
const KIT_GRADE = STYLE === 'reel' ? REEL_GRADE : KG, KIT_COLOUR = STYLE === 'reel' ? REEL_COLOUR : KC;   // reel: lighter grade
import {BLENDER_URL, BlenderMixEffect, useBlenderFrame} from '../render/blenderFrame';
/** fid: the scene's frame number (the Blender renderer's picture of it replaces the world colour, render/blenderFrame.tsx) */
export type LookFx = {focus: THREE.Vector3; width: number; tod?: string; fid?: number};
/** post chain = the owner's animated-shorts-kit "Full" look: bloom on real highlights, neutral tone map, hue-aware colour,
 *  the kit's fitted tone curve / split tint / vignette grade, fine grain; plus our world ink and depth of field */
export const PostFX: React.FC<LookFx> = ({focus, width, tod = 'day', fid = 0}) => {
  const {gl, scene, camera, size} = useThree();
  const fx = useMemo(() => {
    const c = new EffectComposer(gl, {frameBufferType: THREE.HalfFloatType});
    c.addPass(new RenderPass(scene, camera));
    const mix = BLENDER_URL ? new BlenderMixEffect(scene, camera) : null;   // studio.renderer blender: Blender's world colour
    if (mix) c.addPass(new EffectPass(camera, mix));
    // kit premium AO: contact darkness in corners / bases / under awnings + a soft light pool on the subject (LOOK_PREM.ao)
    const ao = new AOPass(camera as THREE.PerspectiveCamera, STYLE === 'reel' ? {radius: 0.7, strength: 0.85, bias: 0.004, color: '#1a1c24', scale: 0.5, gain: 5}   // reel: neutral contact darkness
      : {radius: 0.9, strength: 1.0, bias: 0.004, color: '#2a2440', scale: 0.5, gain: 6});
    c.addPass(ao);
    const np = new NormalPass(scene, camera);
    { const r0 = np.render.bind(np);   // drawn character cards are not world geometry: keep them out of the crease normals
      np.render = (...a: Parameters<typeof np.render>) => withoutCards(() => r0(...a)); }
    c.addPass(np);
    const dp = new DepthPass(scene, camera);   // world depth without the cards (clear = far: sky is never "near")
    { const cp = (dp as any).renderPass.clearPass; cp.overrideClearColor = new THREE.Color(1, 1, 1); cp.overrideClearAlpha = 1; }
    { const r1 = dp.render.bind(dp); dp.render = (...a: Parameters<typeof dp.render>) => withoutCards(() => r1(...a)); }
    c.addPass(dp);
    const ink = new InkEffect({thickness: 1.5 * width / 540, normals: np.texture, depth: dp.texture});
    if (STYLE !== 'reel') c.addPass(new EffectPass(camera, ink));   // 'reel' look: no world ink (style.ts)
    const dof = new DepthOfFieldEffect(camera, {worldFocusDistance: 5, worldFocusRange: 3, bokehScale: 2.6});
    c.addPass(new EffectPass(camera, dof));
    const bloom = new BloomEffect({blendFunction: BlendFunction.ADD, intensity: KIT_BLOOM.intensity, luminanceThreshold: KIT_BLOOM.threshold, luminanceSmoothing: KIT_BLOOM.smoothing, mipmapBlur: true, levels: 6, radius: KIT_BLOOM.radius});
    const tone = new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL});
    const colour = new ColourEffect(KIT_COLOUR.day), grade = new GradeEffect(KIT_GRADE.day, 1); grade.black = KIT_BLACK;
    const noise = new NoiseEffect({blendFunction: BlendFunction.OVERLAY, premultiply: true}); noise.blendMode.opacity.value = KIT_NOISE;
    c.addPass(new EffectPass(camera, bloom));
    c.addPass(new EffectPass(camera, tone, colour, grade, noise));
    return {c, ao, dof, bloom, colour, grade, mix};
  }, [gl, scene, camera, width]);
  useBlenderFrame(fx.mix, fid);
  { const [k, n] = kitTod(tod); fx.grade.set(KIT_GRADE[k], KIT_GRADE_NIGHT, n); fx.colour.set(KIT_COLOUR[k]); fx.bloom.intensity = KIT_BLOOM.intensity + 0.25 * n; }
  React.useEffect(() => { fx.c.setSize(size.width, size.height); fx.mix?.setSize(size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio()); }, [fx, size, gl]);
  useFrame(() => {
    if (fx.mix && fx.mix.fid !== fid) return;   // Blender's picture of this frame is still loading: useBlenderFrame redraws then
    const d = camera.position.distanceTo(focus);
    fx.dof.cocMaterial.worldFocusDistance = d; fx.dof.cocMaterial.worldFocusRange = Math.max(1.6, d * 0.45);
    camera.updateMatrixWorld(); SV.copy(focus).project(camera);   // the subject light pool follows the camera subject
    fx.ao.set({subj: new THREE.Vector2(SV.x * 0.5 + 0.5, SV.y * 0.5 + 0.5), pool: [0.08, 0, 0.45], fg: [0, 0.35, 0.85], focus: d});
    fx.c.render();
  }, 1);
  return null;
};
