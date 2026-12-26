// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/world.js: zones (places of the action) and light blending between states.
// makeZones(ctx, { centers, sky }) -> { Z, group(n), adopt(n, before), show(n), current(), sky, centers }
//   The places of the action lie in one scene hundreds of meters apart; each has a group, and a shot shows only its own (otherwise the others would be visible on the horizon).
//   group(n)          group of place n (created on the first call, named 'zone:<n>', added to ctx.scene); a set adds its own `group` into it
//   adopt(n, before)  for modules that add directly to the scene: const before = new Set(ctx.scene.children); await build(ctx); adopt('forest', before);
//   show(n)           shows only place n and moves the sky dome and the distance layer (sky.dome, sky.distance, if they exist) to the center of the place, centers[n] = [x, z]
//   centers           default L.ZONES; sky = what the sky module returned (can be filled in later: zones.sky = ...)
//
// makeLight(ctx, { sky }) -> setLight(a, b = a, u = 0, { inside = false, slide = false } = {}) -> tint [r, g, b]
//   Writes the WHOLE light as a mix of the states a -> b (u = 0-1): sun (direction, color, intensity, shadow), fog, numbers and colors of the post, night / lamps, environment light and sky.
//   Call it EVERY frame at the start of a shot: during a cross-dissolve a shot is drawn right after another one, and ctx.setState does not restore the values when the state name did not change.
//   What a scene overwrites after it (darkening of post.P.expo, ctx.key for a lantern, ctx.setFocus) holds only for that frame.
//   slide = true: the sun moves smoothly between the states (day -> golden hour); otherwise the first light fades out and the second one fades in (sunset -> moon).
//   inside = true: state '<name>_in' (environment light ctx.envs['<name>_in'], at least 0.75).
//   Returns tint = mix of L.STATES[..].tint (default [1, 1, 1]) for the puppet cards: p.mesh.material.uniforms.tint.value.setRGB(...tint).
//   If the states have `puppet: { key, amb }` it also sets ctx.key = { dir: sun, key, amb } (the key light of the puppets, see ctx.puppetMaterial).
//   Contract with the sky module (optional): sky.blend(a, b, u) mixes the uniforms of the dome; sky.U.envMode + sky.dome allow a blended environment light during a transition
//   (PMREM from the dome on every frame of the transition; without them the environment texture switches halfway).
import * as THREE from 'three';
import * as L from './layout.js';
import { lerp } from './util.js';

export function makeZones(ctx, { centers = L.ZONES || {}, sky = null } = {}) {
  const { scene } = ctx, Z = {}; let cur = '';
  const group = n => Z[n] || (Z[n] = (g => { g.name = 'zone:' + n; scene.add(g); return g; })(new THREE.Group()));
  const adopt = (n, before) => { const g = group(n); for (const c of [...scene.children]) if (!before.has(c) && !c.name.startsWith('zone:')) g.add(c); return g; };
  const api = { Z, sky, centers, group, adopt, current: () => cur,
    show(n) { cur = n; for (const k in Z) Z[k].visible = k === n; const c = api.centers[n], s = api.sky;
      if (s && c) { if (s.dome) s.dome.position.set(c[0], 0, c[1]); if (s.distance) s.distance.position.set(c[0], 0, c[1]); } } };
  return api;
}

export function makeLight(ctx, { sky = null } = {}) {
  const { scene, post, U, Q } = ctx, P = post.P, cA = new THREE.Color(), cB = new THREE.Color(), sA = new THREE.Vector3(), tint = [1, 1, 1], ONE = [1, 1, 1];
  let envRT = null, es = null;
  const envNow = () => {   // environment light from the blended dome (only if the sky supports it)
    if (!(sky && sky.U && sky.U.envMode && sky.dome)) return null;
    if (!es) { es = new THREE.Scene(); const d = new THREE.Mesh(sky.dome.geometry, sky.dome.material); d.scale.setScalar(50); es.add(d); }
    sky.U.envMode.value = 1; const n = ctx.pmrem.fromScene(es, 0, .1, 100); sky.U.envMode.value = 0; if (envRT) envRT.dispose(); envRT = n; return n.texture; };
  return function setLight(a, b = a, u = 0, { inside = false, slide = false } = {}) {
    const near = u < .5 ? a : b, A = L.STATES[a], B = L.STATES[b], key = near + (inside ? '_in' : '');
    if (ctx.state() !== key) ctx.setState(near, inside);   // shadow map, windows and ctx.onState functions follow the nearer state
    // sun / moon: when the direction changes, the first light fades out and the second one fades in (slide: smooth move)
    const same = slide || A.sun.dot(B.sun) > .98, kI = same ? lerp(A.I, B.I, u) : (u < .5 ? A.I * (1 - u * 2) : B.I * (u * 2 - 1));
    sA.copy(same ? A.sun : (u < .5 ? A.sun : B.sun)); if (same) sA.lerp(B.sun, u).normalize();
    ctx.sunDir.copy(sA); U.sunDir.value.copy(sA); P.sunDir.copy(sA); ctx.sun.position.copy(sA).multiplyScalar(110).add(ctx.sun.target.position); ctx.sun.updateMatrixWorld();
    ctx.sun.color.setRGB(lerp(A.col[0], B.col[0], u), lerp(A.col[1], B.col[1], u), lerp(A.col[2], B.col[2], u)); ctx.sun.intensity = Q.has('sun') ? +Q.get('sun') : Math.max(kI, 0); ctx.sun.castShadow = kI > .05;
    cA.set(A.fog[0]).convertSRGBToLinear(); cB.set(B.fog[0]).convertSRGBToLinear(); P.fogCol.copy(cA).lerp(cB, u); P.fogSun.copy(P.fogCol).multiplyScalar(1.25); if (!Q.has('fogDen')) P.fogDen = lerp(A.fog[1], B.fog[1], u);
    // post: numbers and colors from STATES[..].post are blended; what only one state has applies fully; a URL parameter takes priority
    const pa = A.post || {}, pb = B.post || {};
    for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) { if (Q.has(k)) continue; const x = pa[k] ?? pb[k], y = pb[k] ?? pa[k];
      if (Array.isArray(x)) P[k].setRGB(lerp(x[0], y[0], u), lerp(x[1], y[1], u), lerp(x[2], y[2], u)); else P[k] = lerp(x, y, u); }
    if (kI <= .05 && !Q.has('rays')) P.rays = 0;
    U.expo.value = P.expo; U.night.value = lerp(A.night, B.night, u); U.lamps.value = lerp(A.lamps, B.lamps, u);
    const env = lerp(A.env, B.env, u); scene.environmentIntensity = Q.has('env') ? +Q.get('env') : (inside ? Math.max(.75, env) : env);
    const ta = A.tint || ONE, tb = B.tint || ONE; for (let c = 0; c < 3; c++) tint[c] = lerp(ta[c], tb[c], u);
    if (A.puppet && B.puppet) ctx.key = { dir: ctx.sunDir, key: A.puppet.key.map((v, i) => lerp(v, B.puppet.key[i], u)), amb: A.puppet.amb.map((v, i) => lerp(v, B.puppet.amb[i], u)) };
    if (sky && sky.blend) sky.blend(a, b, u);
    const mixed = !inside && a !== b && u > 0 && u < 1 ? envNow() : null;
    scene.environment = mixed || ctx.envs[key] || ctx.envs[near] || scene.environment;
    return tint;
  };
}
