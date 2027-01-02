// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/studio.js: asset-sheet STUDIO for props at "hero" scale (0.3-3 m): a seamless warm-grey backdrop (floor + curved cove + wall),
// warm sun from above left (state L.STATES.studio) and environment light from a soft bright dome with two softboxes (highlights on brass and lacquer).
// Usage: const S = await build(ctx, { size, color }) → { group, dome }. size = approximate prop size in metres (it sets the shadow map extent and the AO radius); color = backdrop colour.
// demo(ctx) is a test scene: one character from the kit on the studio floor, two camera views (t = 0 full figure, t = 1 medium shot).
//
// The studio is set up through ctx: setShadowCenter, setState('studio'), setEnvironmentFrom (dome → PMREM) and the post-processing parameters in ctx.post.P.
import * as THREE from 'three';

export async function build(ctx, { size = .7, color = '#c9beb6' } = {}) {
  const { scene, sun, post } = ctx;
  ctx.setShadowCenter(0, 0); ctx.setState('studio'); ctx.defaultDome.visible = false;
  // shadow: a small frustum around the prop (sharp contact, soft penumbra with distance)
  const h = size * 4.5; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 110 - h * 2, far: 110 + h * 2 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0006; sun.shadow.normalBias = size * .004;
  post.P.aoRad = size * .16; post.P.aoStr = .85; post.P.fogDen = 0; post.P.bloom = .12;

  // environment dome: bright ceiling, warm-grey horizon, light floor, a large softbox at upper left front plus a smaller one on the right (used only for the PMREM and as the background behind the wall)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD;
      float box(vec3 d, vec3 c, float w, float s){ return smoothstep(w, w + s, dot(d, normalize(c))); }
      void main(){ vec3 d = normalize(vD); vec3 top = vec3(.92, .93, .97), hor = vec3(.62, .59, .55), flo = vec3(.50, .46, .41);
        vec3 c = mix(hor, top, smoothstep(-.05, .75, d.y)); if (d.y < 0.) c = mix(hor, flo, smoothstep(0., -.35, d.y));
        c += vec3(2.6, 2.45, 2.2) * box(d, vec3(-.55, .55, .62), .90, .05);      // main softbox (warm)
        c += vec3(.9, 1.0, 1.2) * box(d, vec3(.80, .32, .50), .94, .04);        // fill (cooler)
        c += vec3(.7, .7, .75) * box(d, vec3(.0, .25, -.97), .93, .05);         // rear rim light
        gl_FragColor = vec4(c, 1.); }` }));
  ctx.setEnvironmentFrom(dome, 1.0); ctx.envs.studio = scene.environment;

  // seamless backdrop: profile (floor → cove → wall) extruded along X
  const g = new THREE.Group(), W = size * 60, F = size * 9, Rr = size * 5, Hh = size * 30, pts = [];
  pts.push(new THREE.Vector2(F * 3, 0), new THREE.Vector2(-F, 0));
  for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI / 2; pts.push(new THREE.Vector2(-F - Rr * Math.sin(a), Rr - Rr * Math.cos(a))); }
  pts.push(new THREE.Vector2(-F - Rr, Hh));
  const pos = [], idx = [];
  pts.forEach((p, i) => { pos.push(-W / 2, p.y, p.x, W / 2, p.y, p.x); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const cyc = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .95, metalness: 0, side: THREE.DoubleSide })); cyc.receiveShadow = true; g.add(cyc);
  scene.add(g);
  return { group: g, dome };
}

// demo: ?m=world/studio = the studio with one kit character to check scale, light, shadow and the whole pipeline. t = 0 full figure, t = 1 medium shot. &n=<name from CAST> selects the character.
export async function demo(ctx) {
  await build(ctx, { size: 2, color: '#d6d3cd' });
  // 1.1.1: uses the pack's rig and costumes (the 1.1.0 demo imported a cast module the pack does not ship)
  const R6 = await import('../cast/figure.js'), { CAST } = await import('../cast/costumes.js'), name = ctx.Q.get('n') || 'hero', p = R6.make(ctx, CAST[name] || CAST.hero);
  const views = [[[0, 1.25, 7.2], [0, 1.2, 0], 32], [[1.3, 1.5, 3.8], [0, 1.42, 0], 32]];
  return { dur: views.length, update(t) { const v = views[Math.min(views.length - 1, Math.max(0, Math.floor(t + 1e-6)))]; ctx.setCam(...v); ctx.setFocus(8, { max: 0 });
    p.draw({ ...R6.stand(p.G, [0, 0, 0], Math.PI / 2, t), E: R6.expr('calm') }, { t }); } };
}
