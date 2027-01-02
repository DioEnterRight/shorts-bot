// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/stage.js: the stage (renderer bootstrap) of the starter kit.
// export async function createStage() -> ctx. It creates the WebGL renderer (1080 x 1920, no MSAA on the canvas; post-processing does the work),
// a warm sun with soft PCSS shadows (the penumbra grows with the distance from the occluder), image-based sky light (PMREM), the post chain (core/post.js),
// a planar reflector for water, the puppet-card material and helper functions. Modules receive the `ctx` object; none of this is created anywhere else.
// Usage: const ctx = await createStage(); ctx.setState('yard'); ctx.setCam([x, y, z], [tx, ty, tz], fov); ctx.render(t).
// URL overrides: ?s= supersampling (default 1.5), ?sm= shadow-map size (default 8192), ?pcss=0 (plain PCF), ?sun=, ?sunc=r,g,b, ?env=, ?fogc=hex, ?fogs=hex,
// ?c=x,y,z,tx,ty,tz[,fov] (test camera) and any numeric post parameter by name (for example ?sat=1.3).
import * as THREE from 'three';
import { makePost } from './post.js';
import * as L from './layout.js';
import * as util from './util.js';

// ── PCSS: replaces the PCF branch of the three.js (r170) shadow shader chunk. Constants are in shadow-map texels (fixed 100 m coverage, 8192 px) ─
function patchPCSS(k = 1, { K = 620 * k, MIN = 1.3 * k, MAX = 46 * k, SEARCH = 30 * k } = {}) {   // k = shadow-map size / 8192 (the constants are in texels). K = penumbra gain, MIN / MAX = penumbra radius limits, SEARCH = blocker search radius
  let c = THREE.ShaderChunk.shadowmap_pars_fragment;
  const fn = `
	float pcssRand( vec2 co ) { return fract( sin( dot( co, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
	vec2 pcssDisk( int i, float n, float rot ) { float fi = float( i ); float r = sqrt( ( fi + .5 ) / n ); float a = fi * 2.39996323 + rot; return vec2( cos( a ), sin( a ) ) * r; }
	float PCSS( sampler2D shadowMap, vec2 shadowMapSize, vec4 sc ) {
		float rot = pcssRand( gl_FragCoord.xy ) * 6.2831853; vec2 texel = 1.0 / shadowMapSize; float sum = 0.0, cnt = 0.0;
		for ( int i = 0; i < 16; i ++ ) { float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + pcssDisk( i, 16.0, rot ) * texel * ${SEARCH.toFixed(1)} ) ); if ( d < sc.z ) { sum += d; cnt += 1.0; } }
		if ( cnt < 0.5 ) return 1.0;
		float pen = clamp( ( sc.z - sum / cnt ) * ${K.toFixed(1)}, ${MIN.toFixed(1)}, ${MAX.toFixed(1)} ); float s = 0.0;
		for ( int i = 0; i < 28; i ++ ) s += step( sc.z, unpackRGBAToDepth( texture2D( shadowMap, sc.xy + pcssDisk( i, 28.0, rot + 1.7 ) * texel * pen ) ) );
		return s / 28.0;
	}
	float getShadow(`;
  if (!c.includes('float getShadow(') || !c.includes('#if defined( SHADOWMAP_TYPE_PCF )')) { console.warn('PCSS: shader chunk has an unexpected shape, keeping PCF'); return false; }
  c = c.replace('float getShadow(', fn).replace('#if defined( SHADOWMAP_TYPE_PCF )', '#if defined( SHADOWMAP_TYPE_PCF )\n\t\t\tshadow = PCSS( shadowMap, shadowMapSize, shadowCoord );\n\t\t#elif defined( SHADOWMAP_TYPE_PCF_ORIGINAL_UNUSED )');
  THREE.ShaderChunk.shadowmap_pars_fragment = c; return true;
}

// ── planar reflection (water): renders the scene with a mirrored camera into an HDR texture; world -> uv via textureMatrix ─
function makeReflector(renderer, W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
  const vcam = new THREE.PerspectiveCamera(), textureMatrix = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const n = new THREE.Vector3(0, 1, 0), rp = new THREE.Vector3(), cp = new THREE.Vector3(), view = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), target = new THREE.Vector3();
  return {
    texture: rt.texture, textureMatrix, planes: [],   // planes: [{ y: number | () => number, hide: [objects hidden during the reflection pass], clearAlpha }], registered by the water module
    update(scene, camera) {
      if (!this.planes.length) return; const pl = this.planes[0], y = typeof pl.y === 'function' ? pl.y() : pl.y;
      rp.set(0, y, 0); cp.setFromMatrixPosition(camera.matrixWorld); view.subVectors(rp, cp); if (view.dot(n) > 0) return;
      view.reflect(n).negate().add(rp); rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cp);
      target.subVectors(rp, look).reflect(n).negate().add(rp);
      vcam.position.copy(view); vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); vcam.lookAt(target); vcam.far = camera.far; vcam.near = camera.near; vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(camera.projectionMatrix);
      textureMatrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(n, rp).applyMatrix4(vcam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const pm = vcam.projectionMatrix.elements; q.set((Math.sign(clip.x) + pm[8]) / pm[0], (Math.sign(clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
      clip.multiplyScalar(2 / clip.dot(q)); pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - .003; pm[14] = clip.w;
      const hidden = (pl.hide || []).filter(o => o.visible); hidden.forEach(o => { o.visible = false; });
      const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, pl.clearAlpha ?? 1); renderer.clear(); renderer.render(scene, vcam);   // clearAlpha 0: the alpha of the reflection becomes a mask of objects (used for sea scenes)
      renderer.shadowMap.autoUpdate = au; hidden.forEach(o => { o.visible = true; });
    },
  };
}

// createStage() -> ctx. The canvas is fixed at 1080 x 1920; ?s= sets the internal supersampling factor (default 1.5). See the ctx object at the end of this function.
export async function createStage() {
  const Q = new URLSearchParams(location.search), W = 1080, H = 1920, S = +(Q.get('s') || 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); document.body.appendChild(renderer.domElement);
  const SMAP = Q.has('sm') ? +Q.get('sm') : 8192, pcss = Q.get('pcss') !== '0' && patchPCSS(SMAP / 8192);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = pcss ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, W / H, .08, 4000);
  const U = { time: { value: 0 }, expo: { value: 1 }, waterY: { value: -1e3 }, sunDir: { value: L.SUN_DIR.clone() }, night: { value: 0 }, lamps: { value: 0 } };   // shared uniforms (modules plug them into their shaders): time = seconds, expo = exposure, waterY, sunDir, night 0-1 = lit windows, lamps 0-1 = lamps
  const sunDir = L.SUN_DIR.clone();

  // sun: warm light; the shadow map covers a fixed 100 x 100 m square around the action (no shimmering when the camera moves)
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .93, .80), +(Q.get('sun') || 4.6)); scene.add(sun, sun.target);
  const SH = { cx: 14, cz: 4, half: 50, size: SMAP, dist: 110 };   // dist = distance of the sun from the shadow center (ctx.setShadow changes it; default 110 m)
  sun.castShadow = true; sun.shadow.mapSize.set(SH.size, SH.size); sun.shadow.bias = -.00025; sun.shadow.normalBias = .035; sun.shadow.radius = 4;
  sun.target.position.set(SH.cx, 0, SH.cz); sun.position.copy(sunDir).multiplyScalar(110).add(sun.target.position);
  Object.assign(sun.shadow.camera, { left: -SH.half, right: SH.half, top: SH.half, bottom: -SH.half, near: 10, far: 210 }); sun.shadow.camera.updateProjectionMatrix();
  // the shadow map can be moved to another part of the scene (every shot can have its own center)
  const setShadowCenter = (cx = 14, cz = 4) => { if (SH.cx === cx && SH.cz === cz) return; SH.cx = cx; SH.cz = cz; sun.target.position.set(cx, 0, cz); sun.position.copy(sunDir).multiplyScalar(SH.dist).add(sun.target.position); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); };

  // sky light: until a sky module supplies a dome, a simple gradient is used (zenith -> horizon -> greenish ground)
  const pmrem = new THREE.PMREMGenerator(renderer);
  function setEnvironmentFrom(dome, intensity = +(Q.get('env') || .9)) {
    const es = new THREE.Scene(), d = dome.clone(); d.material = dome.material; d.scale.setScalar(50); d.position.set(0, 0, 0); es.add(d);
    const old = scene.environment; scene.environment = pmrem.fromScene(es, 0, .1, 100).texture; scene.environmentIntensity = intensity;
    // never dispose a sky light another state baked (ctx.envs), or a film that bakes several states loses all but the last (1.1.1 fix)
    if (old && !Object.values(envs).includes(old)) old.dispose();
  }
  const defaultDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 sun; void main(){ vec3 d = normalize(vD); vec3 zen = vec3(.035, .16, .62), hor = vec3(.42, .66, 1.0);
      vec3 c = mix(hor, zen, pow(max(d.y, 0.), .45)); c += vec3(1.2, 1., .7) * pow(max(dot(d, sun), 0.), 8.) * .5; if (d.y < 0.) c = mix(hor * .8, vec3(.10, .17, .06), smoothstep(0., -.25, d.y)); gl_FragColor = vec4(c, 1.); }` }));
  defaultDome.scale.setScalar(3000); defaultDome.frustumCulled = false; defaultDome.renderOrder = -10; defaultDome.name = 'defaultSky';
  setEnvironmentFrom(defaultDome); scene.add(defaultDome);

  const post = makePost(renderer, W, H, S, camera); post.P.sunDir.copy(sunDir); post.P.csBox.set(-1e4, -1e4);
  for (const k of Object.keys(post.P)) if (Q.has(k) && typeof post.P[k] === 'number') post.P[k] = +Q.get(k);
  U.expo.value = post.P.expo;
  const reflector = makeReflector(renderer, Math.round(W * Math.min(S, 1.5) * .75), Math.round(H * Math.min(S, 1.5) * .75));

  // puppet material: an unlit card that writes an inverse-tonemapped color and alpha 0 (the mask), so after post it shows exactly the colors of the canvas.
  // The scene does not light the card; instead the shader gives characters a soft light that outlines them: a soft shadow near the edge facing AWAY from the light
  // (scattered-light color `amb`), a brighter rim near the edge facing TOWARD the light (rim) and a tint of the key light (`key`). ldir = direction to the light in the
  // plane of the card (x right, y up), inv = 1 / card size in m. The edge is found with alpha samples offset by roughly 4-17 cm. Cast shadow: puppetShadow(mesh).
  function puppetMaterial(map, { alphaTest = .5 } = {}) {
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, expo: U.expo, tint: { value: new THREE.Color(1, 1, 1) }, cut: { value: alphaTest },
        ldir: { value: new THREE.Vector2(.6, .8) }, inv: { value: new THREE.Vector2(1 / 1.8, 1 / 2.75) }, key: { value: new THREE.Color(.965, .955, .945) }, amb: { value: new THREE.Color(.86, .84, .93) },
        shadeK: { value: .40 }, rimK: { value: .16 }, satK: { value: 1.14 },
        // window (a puppet leaning out of a vehicle window): win = 1 enables it. winS = point on the outer top edge of the sill (world), winN = outward wall normal, winU = up (vehicle axis),
        //   winD = how far in front of the sill the depth plane lies. The card stays facing the camera, but (1) takes its depth from a plane just in front of the wall, so the wall does not cut it,
        //   (2) whatever lies below the sill line in the camera's view is not drawn (the body is behind the wall).
        roofP: { value: new THREE.Vector4(0, 1, 0, 1e6) }, win: { value: 0 }, winS: { value: new THREE.Vector3() }, winN: { value: new THREE.Vector3(0, 0, 1) }, winU: { value: new THREE.Vector3(0, 1, 0) }, winD: { value: .02 },
        // winT = direction along the wall FROM the side the puppet leans toward (its back), winL = distance from winS to the outer edge of the window frame: whatever the camera sees on the wall beyond this edge is behind the wall (body inside)
        winT: { value: new THREE.Vector3(1, 0, 0) }, winL: { value: 1e3 }, winH: { value: 1e3 } }, side: THREE.DoubleSide,   // winH = up to what height above the sill this cut applies (the head is never cut)
      vertexShader: `uniform float win, winD; uniform vec3 winS, winN; varying vec2 vUv; varying vec3 vW;
        void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vec4 cp = projectionMatrix * viewMatrix * wp;
          if (win > .5) { vec3 d = wp.xyz - cameraPosition; float den = dot(d, winN);
            if (den < -1e-4) { float t = (winD + dot(winS - cameraPosition, winN)) / den; if (t > 0.) { vec4 cq = projectionMatrix * viewMatrix * vec4(cameraPosition + d * t, 1.); if (cq.w > 0.) cp.z = cq.z / cq.w * cp.w; } } }
          gl_Position = cp; }`,
      fragmentShader: `uniform sampler2D map; uniform float expo, cut, shadeK, rimK, satK, win, winL, winH; uniform vec4 roofP; uniform vec3 tint, key, amb, winS, winN, winU, winT; uniform vec2 ldir, inv; varying vec2 vUv; varying vec3 vW;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < cut) discard;
          if (dot(vW, roofP.xyz) > roofP.w) discard;   /* driver: anything that would stick out above the car roof (roofP = plane normal xyz + offset) is not drawn */
          if (win > .5) { vec3 r = vW - cameraPosition; float den = dot(r, winN); if (den < -1e-4) { vec3 q = cameraPosition + r * (dot(winS - cameraPosition, winN) / den); float qh = dot(q - winS, winU); if (qh < 0. || (qh < winH && dot(q - winS, winT) > winL)) discard; } }
          vec2 d = ldir * inv;
          float aS = (texture2D(map, vUv - d * .05).a + texture2D(map, vUv - d * .10).a + texture2D(map, vUv - d * .17).a) / 3.;   // toward AWAY from the light: 0 = right at the edge facing away
          float aL = (texture2D(map, vUv + d * .04).a + texture2D(map, vUv + d * .075).a) / 2.;   // toward the light: 0 = at the edge facing the light
          float sh = smoothstep(1., .15, aS) * shadeK, rim = smoothstep(1., .2, aL) * rimK;
          vec3 c = t.rgb; c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, satK); c = max(c, 0.) * tint * mix(key, amb, sh); c *= 1. + rim; c = min(c, vec3(.972)); gl_FragColor = vec4(-log(1. - c) / expo, 0.); }` });   // map = CanvasTexture with colorSpace = SRGBColorSpace (the sample is already linear)
    // three r170 OVERWRITES map and alphaTest of the depth material with values of the main material when rendering shadows (even with customDepthMaterial): without these two properties the card cast the shadow of its whole rectangle
    m.map = map; m.alphaTest = alphaTest;
    return m;
  }
  // cast shadow of a puppet (sun and point lights): depth materials cut out by the alpha of the card
  function puppetShadow(mesh) { const map = mesh.material.uniforms.map.value; mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide });
    mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map, alphaTest: .5, side: THREE.DoubleSide });
    // puppet in a window: the part of the card below the sill (hidden behind the wall) casts no shadow
    const u = mesh.material.uniforms; if (u.win) for (const m of [mesh.customDepthMaterial, mesh.customDistanceMaterial]) m.onBeforeCompile = sh => { sh.uniforms.win = u.win; sh.uniforms.winS = u.winS; sh.uniforms.winU = u.winU;
      sh.vertexShader = 'varying vec3 vWinW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWinW = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = 'uniform float win; uniform vec3 winS, winU; varying vec3 vWinW;\n' + sh.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, m0 => m0 + ' if (win > .5 && dot(vWinW - winS, winU) < 0.) discard;'); };
    return mesh; }
  // transparent surface of the world (water): blends color but keeps the alpha of the target (so the puppet mask stays correct)
  const keepAlpha = m => { m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };

  // graphic surface (screen, LED wall, glowing sign): exact canvas colors like a puppet, no AO, fog or post saturation; gain > 1 = emissive (blooms)
  function screenMaterial(map, { gain = 1, alphaTest = 0 } = {}) {
    return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, expo: U.expo, gain: { value: gain }, cut: { value: alphaTest } }, side: THREE.FrontSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float expo, gain, cut; varying vec2 vUv;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < cut) discard; vec3 c = min(t.rgb, vec3(.972)); gl_FragColor = vec4(-log(1. - c) / expo * gain, 0.); }` });
  }
  // light states (L.STATES): sun, sky light (PMREM from the sky dome, ctx.envs[name]), fog, windows and lamps
  const envs = {}; let stateName = '';
  function setState(name, inside = false, force = false) {   // force: writes the state again even if the name did not change (after a scene or demo overwrote the sun or post)
    const S = L.STATES[name], key = name + (inside ? '_in' : ''); if (!S || (key === stateName && !force)) return; stateName = key;
    sunDir.copy(S.sun); U.sunDir.value.copy(S.sun); post.P.sunDir.copy(S.sun); sun.color.setRGB(...(Q.get('sunc') ? Q.get('sunc').split(',').map(Number) : S.col)); sun.intensity = Q.has('sun') ? +Q.get('sun') : S.I; sun.castShadow = S.I > .05;
    sun.position.copy(sunDir).multiplyScalar(SH.dist).add(sun.target.position); sun.updateMatrixWorld();
    if (S.post) for (const k in S.post) { if (Array.isArray(S.post[k])) post.P[k].setRGB(...S.post[k]); else post.P[k] = Q.has(k) ? +Q.get(k) : S.post[k]; } U.expo.value = post.P.expo;   // the post look belongs to the state (interior / exterior), so switching a set always applies the whole look; arrays set colors, numbers can be overridden from the URL
    if (S.shadow) { const h = S.shadow.half; SH.half = h; SH.dist = S.shadow.dist ?? 110; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: S.shadow.near ?? 60, far: S.shadow.far ?? 170 }); sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = S.shadow.bias ?? -.0005; sun.shadow.normalBias = S.shadow.normalBias ?? .016; setShadowCenter(S.shadow.cx ?? 0, S.shadow.cz ?? 0); sun.position.copy(sunDir).multiplyScalar(SH.dist).add(sun.target.position); sun.updateMatrixWorld(); }
    post.P.fogCol.set(Q.get('fogc') ? '#' + Q.get('fogc') : S.fog[0]).convertSRGBToLinear(); if (S.fog[2] || Q.get('fogs')) post.P.fogSun.set(Q.get('fogs') ? '#' + Q.get('fogs') : S.fog[2]).convertSRGBToLinear(); else post.P.fogSun.copy(post.P.fogCol).multiplyScalar(1.25); if (!Q.has('fogDen')) post.P.fogDen = S.fog[1];
    U.night.value = S.night; U.lamps.value = S.lamps;
    if (envs[key] || envs[name]) scene.environment = envs[key] || envs[name]; scene.environmentIntensity = Q.has('env') ? +Q.get('env') : (inside ? Math.max(.75, S.env) : S.env);
    for (const f of ctx.onState) f(name, S, inside);
  }
  // ctx fields: THREE, Q (URLSearchParams), W / H (1080 x 1920), S (supersampling), renderer, scene, camera (fov 56, near .08, far 4000), sun (DirectionalLight), sunDir (direction TO the sun),
  //   U (shared uniforms), post, L (layout module), util, reflector, pmrem, envs (baked sky light by state name), defaultDome, onState (callbacks f(name, state, inside)), shadowInfo().
  // Methods: setState, setCam, setFocus, setRange, setShadow, setShadowCenter, setEnvironmentFrom, screenMaterial, puppetMaterial, puppetShadow, keepAlpha, faceCamera, optional, render.
  const ctx = {
    THREE, Q, W, H, S, screenMaterial, setState, envs, onState: [], state: () => stateName, pmrem, renderer, scene, camera, sun, sunDir, U, post, L, util, reflector, puppetMaterial, puppetShadow, keepAlpha, setEnvironmentFrom, defaultDome, setShadowCenter,
    // key light for puppets: { pos: Vector3 } (lantern, candle) or { dir: Vector3 } (sun, window) plus colors key / amb; null = the sun of the current state
    key: null,
    // depth of field for a shot: f = distance (m) or a point (Vector3) of the focal plane; range = half depth of the sharp zone (m); max = largest blur circle in output px (0 = off); farK / nearK = length of the blur ramp behind / in front of the focus (x focus distance); sky = blur factor of the sky
    setFocus(f, { range = 1.5, max = 9, farK = 2.2, nearK = .55, sky = .35 } = {}) { const P = post.P; P.dofFocus = typeof f === 'number' ? f : camera.position.distanceTo(f); P.dofRange = range; P.dofMax = max; P.dofFarK = farK; P.dofNearK = nearK; P.dofSky = sky; },
    setCam(pos, target, fov) { camera.position.set(...pos); camera.up.set(0, 1, 0); camera.lookAt(...target); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); },
    // large-scale worlds such as open sea (backward compatible: without the call the defaults apply)
    // setRange(near, far): camera range for a shot; with it post treats only depth 1.0 (the dome) as sky, so fog and AO work over kilometers. No arguments = defaults .08 / 4000.
    setRange(near = .08, far = 4000, { skyD } = {}) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); post.P.skyD = skyD ?? (near === .08 && far === 4000 ? .99999 : 1.0); },
    // setShadow({ cx, cz, half, dist, near, far, bias, normalBias }): shadow map for large scenes (for example half 150 and sun at 600 m for a 251 m ship); omitted values keep their current setting
    setShadow({ cx = SH.cx, cz = SH.cz, half = null, dist = SH.dist, near = null, far = null, bias = null, normalBias = null } = {}) {
      SH.dist = dist; if (half != null) { SH.half = half; Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); }
      const h = SH.half; sun.shadow.camera.near = near ?? Math.max(1, dist - h * 2.2); sun.shadow.camera.far = far ?? dist + h * 2.2; sun.shadow.camera.updateProjectionMatrix();
      if (bias != null) sun.shadow.bias = bias; if (normalBias != null) sun.shadow.normalBias = normalBias; else if (half != null) sun.shadow.normalBias = Math.max(.03, h * .0008);
      SH.cx = cx; SH.cz = cz; sun.target.position.set(cx, 0, cz); sun.target.updateMatrixWorld(); sun.position.copy(sunDir).multiplyScalar(dist).add(sun.target.position); sun.updateMatrixWorld(); },
    shadowInfo: () => ({ ...SH }),
    // preRender: functions f(t) called before every frame with the final camera (for example a grid around the camera for the sea, foam, cascades)
    preRender: [],
    // optional loading of another module (if it does not exist or fails, returns null and the scene keeps running)
    async optional(path) { try { return await import('../' + path + '.js?v=' + (Q.get('v') || '1')); } catch (e) { console.warn('module ' + path + ' did not load: ' + (e && e.message)); return null; } },
    // turns a card to face the camera around the vertical axis
    faceCamera(obj) { obj.rotation.y = Math.atan2(camera.position.x - obj.position.x, camera.position.z - obj.position.z); },
    render(t, i = 0, n = 1) {   // i, n = motion-blur sub-frame (post sums them)
      U.time.value = t; post.P.time = t; post.P.waterY = -1e3;
      // camera from the URL (?c=x,y,z,tx,ty,tz[,fov]) overrides the camera of the module: for test views without touching code
      if (Q.has('c')) { const c = Q.get('c').split(',').map(Number); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); }
      camera.updateMatrixWorld(); for (const f of ctx.preRender) f(t); reflector.update(scene, camera); post.render(scene, i, n); renderer.getContext().finish();
    },
  };
  return ctx;
}
