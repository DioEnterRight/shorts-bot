// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/showcase.js: asset-sheet stage for library modules (vehicles, props, places seen from outside): a ground, the sky of a light state, an optional character for scale
// and four auto-framed sheet angles, followed by a light strip (the same front view in other light states) and any extra views the module adds (feature views,
// before/after views). Every module of the library uses it in its demo(ctx), so one command renders a sheet for any asset:
//   node tools/render.mjs engine/index.html --q "m=props/tiger&s=1" --stills "0,1,2,3" --dir qc/tiger/sheet       four angles (sheet)
//   node tools/render.mjs engine/index.html --q "m=props/tiger&s=1" --stills "4,5,6" --dir qc/tiger/light         light strip: yard, grey, moon
// showcase(ctx, obj, o) → { dur, update(t), views, sky, ground, figure, box }
//   obj      Object3D (added to the scene if it has no parent); the sheet frames its bounding box (or o.box = THREE.Box3 to frame a part of it)
//   o.state  light state of the sheet angles (default 'hill'; ?st= overrides). Day states take a matching preset of world/sky_simple.js, 'moon' takes world/sky.js,
//            'studio' takes world/studio.js. A state a library module adds (world/states_*.js) names its sky preset in its own field `skyPreset`
//            and its fill light in `hemi: [sky hex, ground hex, intensity]` (pack states: a weak cool fill, as in the town and depot demos). A state that needs
//            its own sky module names it in `skyModule` (a file in world/, e.g. 'sky_sea'; its build(ctx) must return { dome, set(preset), bake(state, env) }).
//   o.front  direction the model faces: 'z' (default, front = +Z), '-z', 'x' (bow = +X), '-x'
//   o.ground ground colour (hex) or false for none; o.groundY ground height (default = bottom of the box)
//   o.figure true (default for objects taller than 1.2 m or longer than 2.5 m) puts the hero character beside the object in the four sheet angles, to read the scale
//   o.fit    camera distance factor (default 1); o.lift extra camera height in metres; o.fov sheet field of view (default 40)
//   o.strip  light states of the strip (default ['yard', 'grey', 'moon']); [] = no strip
//   o.views  extra views appended after the strip: [{ pos, look, fov, state?, set?(i), shadow? }] in world space; set(i) poses the asset for that view
//   o.onView(i, v) called whenever the view changes (reset asset states there)
// The stage never touches post or exposure: the look always comes from the light state.
import * as THREE from 'three';
import * as M from '../kit/mat.js';

// sky preset for each pack light state (world/sky_simple.js); 'moon' uses world/sky.js, 'studio' uses world/studio.js
export const SKY_OF = { yard: 'gold', summer: 'summer', grey: 'autumn', drizzle: 'autumn', kitchen: 'office', hill: 'spring', hillrace: 'spring', hillrace2: 'spring', hillgold: 'gold', dawn: 'dawn', day: 'mid' };

export async function showcase(ctx, obj, o = {}) {
  const { scene, Q, L } = ctx;
  const state = Q.get('st') || o.state || 'hill';
  if (!obj.parent) scene.add(obj);
  obj.updateMatrixWorld(true);
  const box = o.box || new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), zParam = box.getSize(new THREE.Vector3());
  const F = { z: [0, 0, 1], '-z': [0, 0, -1], x: [1, 0, 0], '-x': [-1, 0, 0] }[o.front || 'z'], f = new THREE.Vector3(...F), up = new THREE.Vector3(0, 1, 0), rgt = f.clone().cross(up);
  const len = Math.abs(zParam.dot(f)), wid = Math.abs(zParam.dot(rgt)), hgt = zParam.y, gy = o.groundY ?? box.min.y;

  // skies: one dome of sky_simple.js for day states, sky.js for the moon (built lazily), the studio cove for 'studio'
  const skies = {}, baked = new Set();
  const skyFor = async st => {
    if (st === 'studio') return null;
    const sm = L.STATES[st]?.skyModule; if (sm) { if (!skies[sm]) skies[sm] = await (await import('./' + sm + '.js')).build(ctx); return skies[sm]; }
    if (st === 'moon' || st === 'moonlow') { if (!skies.moon) skies.moon = await (await import('./sky.js')).build(ctx); return skies.moon; }
    if (!skies.day) skies.day = await (await import('./sky_simple.js')).build(ctx, { state: 'mid' }); return skies.day; };
  const presetOf = st => L.STATES[st]?.skyPreset || (st === 'moon' || st === 'moonlow' ? st : SKY_OF[st] || 'mid');
  const prepare = async st => { if (baked.has(st) || st === 'studio') return; const s = await skyFor(st), p = presetOf(st);
    // detach the current environment first: core/stage.js setEnvironmentFrom() disposes the previous scene.environment, which may still be
    // another state's baked light in ctx.envs (the studio's, or a state baked earlier); see PORT_NOTES (core fix: skip dispose when it is in ctx.envs)
    ctx.setState(st, false, true); s.set(p); ctx.scene.environment = null; s.bake(st, L.STATES[st]?.env); baked.add(st); };
  const strip = o.strip ?? ['yard', 'grey', 'moon'];
  const studio = state === 'studio' ? await (await import('./studio.js')).build(ctx, { size: Math.max(.3, Math.max(len, wid, hgt) * .5) }) : null;   // studio = hand props and small objects; vehicles belong on the ground in a day state
  // the pack's 'studio' state has no `post`, so its grade is what world/studio.js set at build: keep a copy and put it back on every studio view
  // (otherwise the studio views keep the grade of the state shown before them)
  const studioPost = studio ? Object.fromEntries(Object.entries(ctx.post.P).filter(([, v]) => typeof v === 'number' || v?.isColor || v?.isVector3).map(([k, v]) => [k, typeof v === 'number' ? v : v.clone()])) : null;
  const studioGrade = () => { for (const k in studioPost) { const v = studioPost[k]; if (typeof v === 'number') ctx.post.P[k] = v; else ctx.post.P[k].copy(v); } ctx.U.expo.value = ctx.post.P.expo; };
  for (const st of [state, ...strip, ...(o.views || []).map(v => v.state).filter(Boolean)]) await prepare(st);
  // studio: the cove and its softbox dome (as the background) show only in the studio state
  if (studio) { studio.dome.scale.setScalar(2500); studio.dome.renderOrder = -10; studio.dome.frustumCulled = false; scene.add(studio.dome); }
  const useSky = st => { for (const k in skies) if (skies[k]) skies[k].dome.visible = false; if (studio) { studio.group.visible = studio.dome.visible = st === 'studio'; } if (ground) ground.visible = st !== 'studio';
    if (st === 'studio') { ctx.defaultDome.visible = false; return; }
    const sm = L.STATES[st]?.skyModule, s = sm ? skies[sm] : st === 'moon' || st === 'moonlow' ? skies.moon : skies.day; if (s) { s.dome.visible = true; s.set(presetOf(st)); } };
  // fill light: the state's own `hemi`, else as in the pack's exterior demos (town, depot): a weak cool-sky / warm-ground hemisphere
  const hemi = new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .34); scene.add(hemi);
  // (the studio lights itself through world/studio.js: no fill there)
  const useHemi = st => { const h = L.STATES[st]?.hemi || (st === 'studio' ? ['#ffffff', '#ffffff', 0] : ['#c4ccff', '#8a6650', .34]); hemi.color.set(h[0]); hemi.groundColor.set(h[1]); hemi.intensity = h[2]; };

  // ground: a large matte disc with a faint baked grain (contact shadows read on it); hidden in the studio state (the cove is the floor there)
  let ground = null;
  if (o.ground !== false) {
    const R = Math.max(400, Math.max(len, wid) * 40), col = o.ground || '#8d8468';
    const t = M.bake(256, (u, v) => { const n = M.pn(u, v, 5, 4), g = M.pn(u, v, 40, 3), k = .92 + n * .12 + g * .04, b = M.rgb(col); return [b[0] * k, b[1] * k, b[2] * k, g, .9]; }, { strength: .25, rep: [R / 9, R / 9], rough: true });
    const mat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, metalness: 0 });
    ground = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), mat); ground.position.set(c.x, gy - .002, c.z); ground.receiveShadow = true; ground.name = 'showcaseGround'; scene.add(ground);
  }

  // a character for scale (the pack's hero), standing beside the front-left corner (clear of the front three-quarter view), facing the camera
  const wantFig = o.figure ?? (hgt > 1.2 || len > 2.5);
  let figure = null;
  if (wantFig) { const R6 = await import('../cast/figure.js'), { CAST } = await import('../cast/costumes.js'); const p = R6.make(ctx, CAST.hero);
    const at = c.clone().addScaledVector(f, len * .5 - Math.min(.6, len * .2)).addScaledVector(rgt, -(wid * .5 + .75)); at.y = gy;
    figure = { p, R6, at, draw(on, t, camPos) { if (!on) { p.draw({ on: false }, { t }); return; } const yaw = Math.atan2(camPos.z - at.z, camPos.x - at.x);
      const S = R6.stand(p.G ?? CAST.hero.G, [at.x, at.y, at.z], yaw, t, { seed: 3 }); p.draw({ ...S, E: R6.expr('smile') }, { t }); } };
  }

  // four sheet angles around the box: front three-quarter, side, rear three-quarter, high three-quarter (azimuth from the front toward the model's right)
  const fov = o.fov || 40, asp = ctx.W / ctx.H, hfov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * asp), fit = o.fit || 1;
  const ang = [[35, 9], [90, 4], [-148, 14], [28, 36]];
  const views = ang.map(([az, el]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, d = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(rgt, Math.sin(a)).normalize();
    const across = Math.abs(len * Math.sin(a)) + Math.abs(wid * Math.cos(a)), deep = Math.abs(len * Math.cos(a)) + Math.abs(wid * Math.sin(a));
    const dist = Math.max((across * .5 + (figure ? 1.2 : 0)) / Math.tan(hfov / 2), hgt * .62 / Math.tan(fov * Math.PI / 360)) * 1.04 * fit + deep * .22;
    const look = c.clone(); look.y = gy + Math.min(hgt * .45, hgt * .5);
    const pos = look.clone().addScaledVector(d, dist * Math.cos(e)); pos.y = look.y + dist * Math.sin(e) + (o.lift || 0);
    return { pos: pos.toArray(), look: look.toArray(), fov, state, sheet: true }; });
  for (const st of strip) views.push({ ...views[0], state: st, sheet: false });
  for (const v of o.views || []) views.push({ state, ...v, sheet: false });
  const shadowHalf = Math.max(len, wid, hgt) * .9 + 4;

  let cur = -1;
  return { dur: views.length, views, sky: skies, ground, figure, box, hemi,
    update(t) { const i = Math.min(views.length - 1, Math.max(0, Math.floor(t + 1e-6))), v = views[i];
      if (i !== cur) { cur = i; ctx.setState(v.state, false, true); useSky(v.state); useHemi(v.state);
        // studio: restore its grade, and turn the cove so its open floor runs toward the camera (a rear view never looks past the end of the floor)
        if (studio && v.state === 'studio') { studioGrade(); studio.group.position.set(c.x, gy, c.z); studio.group.rotation.y = Math.atan2(v.pos[0] - v.look[0], v.pos[2] - v.look[2]); }
        o.onView?.(i, v); v.set?.(i); }
      ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(new THREE.Vector3(...v.look), { max: 0 });
      if (!studio) ctx.setShadow(v.shadow || { cx: c.x, cz: c.z, half: shadowHalf, dist: shadowHalf * 3 + 60 });
      figure?.draw(v.sheet, t, new THREE.Vector3(...v.pos)); } };
}

// demo: ?m=world/showcase = the stage with a plain crate, to check the framing and the light strip (t = 0–3 angles, 4–6 strip)
export async function demo(ctx) {
  const crate = new THREE.Mesh(M.G.rbox(2.4, 1.2, 1.6, .03), M.timber());
  crate.position.y = .6; crate.castShadow = crate.receiveShadow = true;
  return showcase(ctx, crate, {});
}
