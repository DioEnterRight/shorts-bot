// BLENDER RENDERER bridge (studio.renderer: blender; pipeline/blender_render.py). Blender renders the lit WORLD of every frame
// (scene exported by sceneDump.tsx, cards / particles / glows / contact shadows left out) to a linear EXR. In the final
// Remotion pass this effect swaps the world colour of the kit's render for Blender's, right after the RenderPass, so the
// kit's whole post chain (AO pools, world ink, depth of field, bloom, tone map, colour, grade, grain) and everything outside
// the 3D canvas (captions, dissolves, flashes, the skill layer) stay exactly as in a Remotion render.
//
// Per pixel: a drawn card (nearer than the world) keeps the kit's own colour; elsewhere the world becomes Blender's,
// darkened where the kit's extras darken it (contact shadows, blob shadows) and brightened where they add light
// (light shafts, glows, rain / snow / dust), both measured against a kit render of the world alone. Per frame, Blender's
// picture is first scaled so its average colour equals the kit world's (top mip levels): the kit's exposure and colour
// balance (which its grade is tuned for), Blender's light and shadow inside the frame.
import React from 'react';
import {useThree} from '@react-three/fiber';
import {delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import {Effect, EffectAttribute, BlendFunction} from 'postprocessing';
import {EXRLoader} from 'three/examples/jsm/loaders/EXRLoader.js';
import {withoutCards} from '../chars/card/CardChar';

const ENV = typeof process !== 'undefined' ? process.env : ({} as Record<string, string | undefined>);
/** base URL serving f<frame>.exr (the chunk job's local server); unset = the normal Remotion render */
export const BLENDER_URL = ENV?.REMOTION_BLENDER_URL ?? '';

/** objects the kit draws but Blender must not (render-target textures, shadow catchers): ContactShadows */
export const BLENDER_SKIP = new Set<THREE.Object3D>();
export const skipRef = (o: THREE.Object3D | null) => { if (o) BLENDER_SKIP.add(o); };
/** run fn with everything only the kit draws hidden: cards, particles, glows (CARD_ROOTS) and BLENDER_SKIP */
export function withoutExtras(fn: () => void) {
  const v = [...BLENDER_SKIP].map((o) => [o, o.visible] as const);
  v.forEach(([o]) => { o.visible = false; });
  try { withoutCards(fn); } finally { v.forEach(([o, b]) => { o.visible = b; }); }
}

const frag = /* glsl */ `
uniform sampler2D blenderTex;
uniform sampler2D worldTex;
uniform sampler2D worldDepthTex;
uniform float hasFrame;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (hasFrame < 0.5) { outputColor = inputColor; return; }
  float dw = texture2D(worldDepthTex, uv).x;
  float zf = -getViewZ(depth), zw = -getViewZ(dw);
  float card = step(0.015 * zw + 0.01, zw - zf);          // nearer than the world: a drawn card (kit colour)
  vec3 full = inputColor.rgb, wo = texture2D(worldTex, uv).rgb, bl = texture2D(blenderTex, uv).rgb;
  vec3 mw = textureLod(worldTex, vec2(0.5), 12.0).rgb, mb = textureLod(blenderTex, vec2(0.5), 12.0).rgb;   // frame averages
  bl *= clamp(mw / max(mb, vec3(1e-4)), 0.5, 2.0);
  float s = clamp(lum(full) / max(lum(wo), 1e-4), 0.0, 1.0);   // extras that darken (contact / blob shadows)
  vec3 g = max(full - wo, 0.0);                                  // extras that add light (shafts, glows, particles)
  outputColor = vec4(mix(bl * s + g, full, card), inputColor.a);
}`;

export class BlenderMixEffect extends Effect {
  rt: THREE.WebGLRenderTarget;
  constructor(private scene: THREE.Scene, private camera: THREE.Camera) {
    super('BlenderMixEffect', frag, {attributes: EffectAttribute.DEPTH, blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, THREE.Uniform>([
      ['blenderTex', new THREE.Uniform(null)], ['worldTex', new THREE.Uniform(null)], ['worldDepthTex', new THREE.Uniform(null)], ['hasFrame', new THREE.Uniform(0)]])});
    this.rt = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType),
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});   // mips: the frame average
  }
  /** the scene frame whose Blender picture is loaded (-1 = none yet) */
  fid = -1;
  setFrame(tex: THREE.Texture | null, fid = -1) { this.uniforms.get('blenderTex')!.value = tex; this.uniforms.get('hasFrame')!.value = tex ? 1 : 0; this.fid = tex ? fid : -1; }
  setSize(w: number, h: number) { this.rt.setSize(w, h); }
  /** the kit's world alone (same lights, extras hidden) -> worldTex + its depth, before the effect runs */
  update(renderer: THREE.WebGLRenderer) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt); renderer.clear();
    withoutExtras(() => renderer.render(this.scene, this.camera));
    renderer.setRenderTarget(prev);
    this.uniforms.get('worldTex')!.value = this.rt.texture;
    this.uniforms.get('worldDepthTex')!.value = this.rt.depthTexture;
  }
}

const CACHE = new Map<number, THREE.DataTexture>();
let settled = false;   // this tab has drawn a Blender frame after its canvas got its final size
const loader = new EXRLoader().setDataType(THREE.HalfFloatType);
/** hold the frame until Blender's picture of scene frame `fid` is loaded into the effect, then redraw */
export function useBlenderFrame(fx: BlenderMixEffect | null, fid: number) {
  const {advance} = useThree();
  React.useLayoutEffect(() => {
    if (!fx) return;
    const have = CACHE.get(fid);
    if (have) { fx.setFrame(have, fid); advance(performance.now()); return; }   // redraw: the canvas may have drawn before this ran
    const h = delayRender(`Blender frame ${fid}`, {timeoutInMilliseconds: 120000});
    loader.load(`${BLENDER_URL.replace(/\/$/, '')}/f${fid}.exr`, (t) => {
      t.colorSpace = THREE.LinearSRGBColorSpace; t.flipY = false;
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
      for (const [k, v] of CACHE) if (Math.abs(k - fid) > 3) { v.dispose(); CACHE.delete(k); }   // keep the dissolve's held frame
      CACHE.set(fid, t); fx.setFrame(t, fid); advance(performance.now());
      if (settled) { continueRender(h); return; }
      // a tab's first frame: the canvas can still be resized after this draw, which clears it (likely why frame 0 was black in 5 of 17 finals
      // on 13-15 Dec 2026). Nothing redraws a held frame, so draw it again two animation frames later and only then go on.
      requestAnimationFrame(() => requestAnimationFrame(() => { settled = true; advance(performance.now()); continueRender(h); }));
    }, undefined, (e) => { throw new Error(`Blender frame ${fid} missing: ${e}`); });
  }, [fx, fid]);   // eslint-disable-line react-hooks/exhaustive-deps
}
