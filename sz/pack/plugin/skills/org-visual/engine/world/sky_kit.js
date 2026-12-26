// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_kit.js: shared helpers of the sky library (world/skies.js and its families world/sky_<family>.js). No dome of its own.
// Exports:
//   POST0                    the post look of the older episodes whose light states carried no `post` block (the engine defaults): every scalar and colour
//                            parameter of core/post.js except fog colour / density (they come from state.fog), depth of field and skyD.
//   fullPost(o)              -> { ...POST0, ...o }: a COMPLETE post block for a light state. States registered by the sky families always carry one, so switching
//                            from another state never leaves parameters of the previous look behind (frames stay a pure function of time).
//   SH_SKY                   default shadow frame for the sky-family states (100 x 100 m around the origin; sets frame their own views with ctx.setShadow).
//   addStates(obj)           registers light states in core/layout.js STATES (only names that do not exist yet; names start with 'sky_').
//   envFromDome(ctx, dome)   renders a dome outside the scene into a PMREM texture and returns it. Unlike ctx.setEnvironmentFrom it never disposes the
//                            environment that is active right now (that texture may be stored in ctx.envs for another state).
//   withState(ctx, name, fn) runs fn() with ctx.sunDir and the post fog colours of light state `name`, then restores them (used when baking a preset whose
//                            state is not the current one). Returns what fn returns.
//   storeEnv(ctx, name, tex) ctx.envs[name] = tex (disposes the texture it replaces unless it is in use).
import * as THREE from 'three';
import * as L from '../core/layout.js';

export const POST0 = { aoStr: .7, aoRad: .7, fogH: .035, fogY: 0, fogMax: .93, split: 0, shTint: [.90, .97, 1.10], hiTint: [1.06, 1.0, .92],
  farL: 0, farP: 1.5, farH: .0008, farA: 0, farCol: [.78, .98, 1.35], farGlow: [0, 0, 0], cs: 0, fogInt: 0, uwDen: 0, uwY: 0, caust: 0, uwCol: [.03, .30, .34],
  rays: 0, rayCol: [1.0, .93, .78], thr: 3.0, bloom: .28, expo: 1.0, contrast: .36, sat: 1.52, vig: 0, lift: 0, sharp: .4, tint: [1.03, 1.0, .965] };
export const fullPost = (o = {}) => ({ ...POST0, ...o });
export const SH_SKY = { half: 50, cx: 0, cz: 0, near: 10, far: 210, bias: -.00025, normalBias: .035 };

export function addStates(obj) { for (const [k, v] of Object.entries(obj)) if (!L.STATES[k]) L.STATES[k] = v; }

export function envFromDome(ctx, dome) {
  const es = new THREE.Scene(), d = new THREE.Mesh(dome.geometry, dome.material); d.scale.setScalar(50); es.add(d);
  return ctx.pmrem.fromScene(es, 0, .1, 100).texture;
}

export function storeEnv(ctx, name, tex) {
  const old = ctx.envs[name]; ctx.envs[name] = tex;
  if (old && old !== tex && old !== ctx.scene.environment && !Object.values(ctx.envs).includes(old)) old.dispose();
  return tex;
}

export function withState(ctx, name, fn) {
  const S = L.STATES[name]; if (!S) return fn();
  const P = ctx.post.P, sun = ctx.sunDir.clone(), fc = P.fogCol.clone(), fs = P.fogSun.clone();
  ctx.sunDir.copy(S.sun); P.fogCol.set(S.fog[0]).convertSRGBToLinear();
  if (S.fog[2]) P.fogSun.set(S.fog[2]).convertSRGBToLinear(); else P.fogSun.copy(P.fogCol).multiplyScalar(1.25);
  try { return fn(S); } finally { ctx.sunDir.copy(sun); P.fogCol.copy(fc); P.fogSun.copy(fs); }
}
