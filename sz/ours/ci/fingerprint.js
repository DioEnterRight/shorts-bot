// In-page fingerprint of everything that reaches the GPU in one Segment Zero sub-frame (prompt 1e2, frame cache).
// Injected by sz/ours/ci/film_render.mjs before the page's own scripts (evaluateOnNewDocument), so the pack stays
// unedited. It wraps ctx.render the moment main.js publishes window.SZ (before its first frame):
//   mode 'census': ctx.render is replaced by the fingerprint (nothing is drawn; a frame costs only its scene update)
//   mode 'render': the fingerprint is taken, then the engine's own ctx.render draws the sub-frame
// Per sub-frame it hashes: the arguments (time, i, n) and the state ctx.render sets (U.time, post.P.time, waterY), the
// preRender hooks (their source, and they are run first, as ctx.render does), the camera, every visible object in
// traversal order (type, name, world matrix, flags, geometry and instance buffer CONTENT, every material property and
// uniform, shader source, onBeforeCompile / onBeforeRender source, texture CONTENT: images, canvases, data, and
// render targets that are not re-drawn from the scene every sub-frame are read back), lights and shadow settings,
// the scene's background / environment / fog, ctx.U, post.P, the reflector planes and the renderer's settings.
// Ids, uuids and version counters are never hashed (they change from one page load to the next); versions only decide
// when a buffer's content is hashed again. Anything that cannot be hashed (a WebGL canvas, a texture with no source)
// marks the frame "no reuse": the cache then renders it. Exactness is still spot-checked by re-rendering reused frames.
(() => {
  const MODE = window.__SZMODE || 'render';
  // ---- 2 x 32-bit streaming hash (word at a time, bijective per word, rotations between lanes) ----
  let h1 = 0, h2 = 0;
  const reset = () => { h1 = 0x9e3779b9 | 0; h2 = 0x85ebca6b | 0; };
  const w = x => { h1 = Math.imul(h1 ^ x, 0x85ebca77); h1 = (h1 << 13) | (h1 >>> 19); h2 = Math.imul(h2 ^ x, 0xc2b2ae3d); h2 = (h2 << 17) | (h2 >>> 15); h1 = (h1 + h2) | 0; };
  const fin = () => { let a = h1, b = h2; a = Math.imul(a ^ (a >>> 16), 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); a ^= a >>> 16;
    b = Math.imul(b ^ (b >>> 16), 0x85ebca6b); b = Math.imul(b ^ (b >>> 13), 0xc2b2ae35); b ^= b >>> 16; a = (a + Math.imul(b, 31)) | 0;
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); };
  const f64 = new Float64Array(1), u64 = new Uint32Array(f64.buffer);
  const num = v => { f64[0] = v; w(u64[0]); w(u64[1]); };
  const strCache = new Map();
  const strHash = s => { let r = strCache.get(s); if (r !== undefined) return r; let a = 0x811c9dc5 | 0, b = 0x01000193 | 0;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 13; }
    r = [a, b, s.length]; if (s.length > 32) strCache.set(s, r); return r; };
  const str = s => { const r = strHash(s); w(r[0]); w(r[1]); w(r[2]); };
  const tag = s => str(s);
  // bulk bytes of a typed array or ArrayBuffer -> [a, b] (own lanes, does not touch the stream)
  const bytesHash = arr => {   // 4 polynomial lanes (h = h * M + x mod 2^32) over interleaved words, then mixed
    const buf = arr.buffer || arr, off = arr.byteOffset || 0, len = arr.byteLength;
    let a = 0x243f6a88 | 0, b = 0x13198a2e | 0, c = 0x03707344 | 0, d = 0x299f31d0 | 0; const n4 = len >> 2;
    const u = off % 4 === 0 ? new Uint32Array(buf, off, n4) : new Uint32Array(new Uint8Array(buf, off, n4 * 4).slice().buffer);
    const n16 = n4 & ~3; let i = 0;
    for (; i < n16; i += 4) { a = (Math.imul(a, 0x01000193) + u[i]) | 0; b = (Math.imul(b, 0x5bd1e995) + u[i + 1]) | 0; c = (Math.imul(c, 0x9e3779b1) + u[i + 2]) | 0; d = (Math.imul(d, 0x85ebca77) + u[i + 3]) | 0; }
    for (; i < n4; i++) a = (Math.imul(a, 0x01000193) + u[i]) | 0;
    const t = new Uint8Array(buf, off + n4 * 4, len - n4 * 4); for (let k = 0; k < t.length; k++) b = (Math.imul(b, 0x5bd1e995) + t[k]) | 0;
    a = Math.imul(a ^ (c >>> 15), 0x85ebca6b) ^ d; b = Math.imul(b ^ (d >>> 13), 0xc2b2ae35) ^ c;
    return [a, b, len];
  };
  const noReuse = new Set();   // reasons the current frame cannot be reused
  const seenTypes = new Set();
  // ---- textures ----
  const texCache = new WeakMap(); let frameRT = new Map(), frameNo = 0, ctxRef = null;
  const scratch = document.createElement('canvas'), sg = () => scratch.getContext('2d', { willReadFrequently: true });
  const prof = { pix: 0, pixN: 0, pixBytes: 0, sub: 0 };
  const pixHash = src => { const a0 = performance.now(); try { return pixHash0(src); } finally { prof.pix += performance.now() - a0; prof.pixN++; } };
  const pixHash0 = src => {   // image / bitmap / 2D canvas -> pixel content
    const W = src.width || src.naturalWidth || src.videoWidth, Hh = src.height || src.naturalHeight || src.videoHeight;
    if (!W || !Hh) return null;
    if (src instanceof HTMLCanvasElement) {
      let g2 = null; try { g2 = src.getContext('2d', { willReadFrequently: true }); } catch { g2 = null; }
      if (g2) return bytesHash(g2.getImageData(0, 0, W, Hh).data);
      return null;   // a WebGL canvas
    }
    scratch.width = W; scratch.height = Hh; const g = sg(); g.clearRect(0, 0, W, Hh); g.drawImage(src, 0, 0);
    return bytesHash(g.getImageData(0, 0, W, Hh).data);
  };
  const derivedRT = new WeakSet();   // render targets re-drawn from the scene every sub-frame (post chain, reflector)
  const texContent = t => {
    if (t.isRenderTargetTexture || t.renderTarget) {
      if (derivedRT.has(t)) return ['rt-derived', t.image?.width | 0, t.image?.height | 0];
      // render targets baked once (PMREM sky light: three keeps only the texture): read back through a framebuffer on the
      // texture itself, once per frame; three's cached framebuffer binding is restored exactly
      let r = frameRT.get(t); if (r) return r;
      try {
        const R = ctxRef.renderer, gl = R.getContext(), tx = R.properties.get(t).__webglTexture, W = t.image?.width | 0, Hh = t.image?.height | 0;
        if (!tx || !W || !Hh || t.isCubeTexture || (t.image?.depth | 0) > 1) { noReuse.add('rt texture not readable'); r = ['rt?']; }
        else {
          const ub = t.type === 1009, buf = ub ? new Uint8Array(W * Hh * 4) : new Float32Array(W * Hh * 4);   // UnsignedByteType 1009, else float read
          const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), fb = gl.createFramebuffer();
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
          const ok = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
          if (ok) gl.readPixels(0, 0, W, Hh, gl.RGBA, ub ? gl.UNSIGNED_BYTE : gl.FLOAT, buf);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev); gl.deleteFramebuffer(fb);
          if (!ok) { noReuse.add('rt texture framebuffer incomplete'); r = ['rt?']; } else r = ['rt-read', W, Hh, ...bytesHash(buf)];
        }
      } catch (e) { noReuse.add('rt read: ' + String(e).slice(0, 60)); r = ['rt?']; }
      frameRT.set(t, r); return r;
    }
    // the GPU gets a texture's content only when its version changes (three uploads then): content hashed per version.
    // A canvas redrawn without a version bump is not uploaded, so the GPU keeps (and this key keeps) the old content.
    const ver = t.version, c = texCache.get(t); if (c && c.ver === ver) return c.h;
    let h = null; const im = t.image;
    try {
      if (t.isCompressedTexture) h = ['cmp', ...(t.mipmaps || []).flatMap(m => [m.width, m.height, ...bytesHash(m.data)])];
      else if (t.isDataTexture || t.isData3DTexture || t.isDataArrayTexture || (im && im.data && ArrayBuffer.isView(im.data))) h = ['data', im.width, im.height, im.depth | 0, ...bytesHash(im.data)];
      else if (Array.isArray(im)) { h = ['cube']; for (const x of im) { const p = x && (x.data ? bytesHash(x.data) : pixHash(x)); if (!p) { noReuse.add('cube face'); break; } h.push(...p); } }
      else if (im && (im instanceof HTMLImageElement || im instanceof HTMLCanvasElement || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof OffscreenCanvas !== 'undefined' && im instanceof OffscreenCanvas))) {
        const p = pixHash(im); if (!p) noReuse.add('texture from a WebGL canvas'); h = ['img', ...(p || [0])];
      } else if (im instanceof HTMLVideoElement) { noReuse.add('video texture'); h = ['video']; }
      else if (!im) h = ['empty'];
      else { noReuse.add('texture source ' + (im.constructor?.name || typeof im)); h = ['?']; }
    } catch (e) { noReuse.add('texture: ' + String(e).slice(0, 60)); h = ['err']; }
    texCache.set(t, { ver, h, fr: frameNo }); return h;
  };
  const TEXP = ['wrapS', 'wrapT', 'wrapR', 'magFilter', 'minFilter', 'anisotropy', 'format', 'internalFormat', 'type', 'flipY', 'premultiplyAlpha', 'unpackAlignment', 'generateMipmaps', 'colorSpace', 'rotation', 'mapping', 'channel', 'compareFunction'];
  const texture = t => { tag('tex'); for (const k of TEXP) { const v = t[k]; if (typeof v === 'number') num(v); else if (typeof v === 'boolean') w(v ? 1 : 2); else str(String(v)); }
    for (const v of [t.offset, t.repeat, t.center]) if (v) { num(v.x); num(v.y); }
    const c = texContent(t); for (const x of c) { if (typeof x === 'number') w(x | 0); else str(String(x)); } };
  // ---- generic values ----
  const SKIP = new Set(['uuid', 'id', 'version', '_listeners', 'parent', 'children', 'isMaterial', 'type', 'userDataSkip', 'renderTarget', 'source']);
  const value = (v, d = 0) => {
    if (v === null) return tag('null'); if (v === undefined) return tag('undef');
    switch (typeof v) {
      case 'number': return num(v);
      case 'boolean': return w(v ? 3 : 4);
      case 'string': return str(v);
      case 'function': return str('fn:' + Function.prototype.toString.call(v));
      case 'bigint': return str(String(v));
    }
    if (d > 6) { noReuse.add('value nested too deep'); return; }
    if (v.isTexture) return texture(v);
    if (v.isColor) { num(v.r); num(v.g); num(v.b); return; }
    if (v.isVector2) { num(v.x); num(v.y); return; }
    if (v.isVector3 || v.isEuler) { num(v.x); num(v.y); num(v.z); if (v.isEuler) str(v.order); return; }
    if (v.isVector4 || v.isQuaternion) { num(v.x); num(v.y); num(v.z); num(v.w); return; }
    if (v.isMatrix3 || v.isMatrix4) { for (const e of v.elements) num(e); return; }
    if (v.isPlane) { num(v.normal.x); num(v.normal.y); num(v.normal.z); num(v.constant); return; }
    if (v.isObject3D) { tag('obj3d'); for (const e of v.matrixWorld.elements) num(e); return; }   // a reference (e.g. a light target)
    if (v.isWebGLRenderTarget || v.isRenderTarget) return texture(v.texture);
    if (ArrayBuffer.isView(v)) { const b = bytesHash(v); w(b[0]); w(b[1]); w(b[2]); return; }
    if (Array.isArray(v)) { w(v.length); for (const x of v) value(x, d + 1); return; }
    if (v instanceof HTMLCanvasElement || v instanceof HTMLImageElement) { const p = pixHash(v); if (!p) noReuse.add('canvas value'); else { w(p[0]); w(p[1]); } return; }
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null && !(v.constructor && /Uniform|Object/.test(v.constructor.name))) seenTypes.add(v.constructor?.name || '?');
    const ks = Object.keys(v).filter(k => !SKIP.has(k)).sort(); w(ks.length);
    for (const k of ks) { str(k); value(v[k], d + 1); }
  };
  // ---- geometry and buffers (content hashed when a version changes) ----
  const attrCache = new WeakMap();
  const attr = a => {
    if (!a) return tag('noattr');
    const data = a.isInterleavedBufferAttribute ? a.data : a, ver = data.version, c = attrCache.get(data);
    let h = c && c.ver === ver ? c.h : null;
    if (!h) { h = bytesHash(data.array); attrCache.set(data, { ver, h }); }
    w(h[0]); w(h[1]); w(h[2]); w(a.itemSize | 0); w(a.normalized ? 1 : 0); w(a.offset | 0); w(data.stride | 0); w(a.meshPerAttribute | 0); w(a.count | 0);
  };
  const geomCache = new WeakMap();
  const geometry = g => {
    const sig = [g.index ? g.index.version : -1, g.drawRange.start, g.drawRange.count, g.groups.length, g.instanceCount ?? -1];
    for (const k in g.attributes) { const a = g.attributes[k]; sig.push(k, (a.isInterleavedBufferAttribute ? a.data.version : a.version)); }
    for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) sig.push('m' + k, a.version);
    const s = sig.join(','), c = geomCache.get(g);
    if (c && c.s === s) { w(c.a); w(c.b); return; }
    const sa = h1, sb = h2; reset();
    tag('geom'); if (g.index) attr(g.index); else tag('noindex');
    for (const k of Object.keys(g.attributes).sort()) { str(k); attr(g.attributes[k]); }
    for (const k of Object.keys(g.morphAttributes).sort()) { str('morph' + k); for (const a of g.morphAttributes[k]) attr(a); }
    w(g.morphTargetsRelative ? 1 : 0); w(g.drawRange.start); w(g.drawRange.count === Infinity ? -1 : g.drawRange.count); value(g.groups); if (g.instanceCount !== undefined) num(g.instanceCount);
    const a = h1, b = h2; geomCache.set(g, { s, a, b }); h1 = sa; h2 = sb; w(a); w(b);
  };
  let matMemo = new Map();   // a material shared by many objects is hashed once per sub-frame
  const material = m => {
    const c = matMemo.get(m); if (c) { w(c[0]); w(c[1]); return; }
    const sa = h1, sb = h2; reset();
    tag('mat:' + m.type); const ks = Object.keys(m).filter(k => !SKIP.has(k)).sort(); w(ks.length);
    for (const k of ks) { str(k); value(m[k]); }
    if (m.onBeforeCompile !== Object.getPrototypeOf(m).onBeforeCompile) str('obc:' + Function.prototype.toString.call(m.onBeforeCompile));
    if (m.customProgramCacheKey !== Object.getPrototypeOf(m).customProgramCacheKey) str('cpk:' + m.customProgramCacheKey());
    const a = h1, b = h2; matMemo.set(m, [a, b]); h1 = sa; h2 = sb; w(a); w(b); };
  const OBJ_DEFAULT = {};
  const object = o => {
    tag('o:' + o.type); str(o.name || ''); for (const e of o.matrixWorld.elements) num(e);
    w(o.layers.mask); num(o.renderOrder); w((o.frustumCulled ? 1 : 0) | (o.castShadow ? 2 : 0) | (o.receiveShadow ? 4 : 0));
    if (OBJ_DEFAULT.obr && o.onBeforeRender !== OBJ_DEFAULT.obr) str('obr:' + Function.prototype.toString.call(o.onBeforeRender));
    if (OBJ_DEFAULT.oar && o.onAfterRender !== OBJ_DEFAULT.oar) str('oar:' + Function.prototype.toString.call(o.onAfterRender));
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
      if (o.geometry) geometry(o.geometry);
      const ms = Array.isArray(o.material) ? o.material : [o.material]; w(ms.length); for (const m of ms) if (m) material(m);
      if (o.isInstancedMesh) { num(o.count); attr(o.instanceMatrix); if (o.instanceColor) attr(o.instanceColor); else tag('noic'); if (o.morphTexture) texture(o.morphTexture); }
      if (o.isBatchedMesh) noReuse.add('BatchedMesh');
      if (o.morphTargetInfluences) value(o.morphTargetInfluences);
      if (o.isSkinnedMesh) { for (const e of o.bindMatrix.elements) num(e); for (const b of o.skeleton.bones) for (const e of b.matrixWorld.elements) num(e); }
      if (o.isSprite) value(o.center);
    } else if (o.isLight) {
      for (const k of ['intensity', 'distance', 'decay', 'angle', 'penumbra', 'power', 'width', 'height']) if (typeof o[k] === 'number') num(o[k]);
      value(o.color); if (o.groundColor) value(o.groundColor); if (o.target) for (const e of o.target.matrixWorld.elements) num(e);
      if (o.shadow) { const s = o.shadow; num(s.bias); num(s.normalBias); num(s.radius); num(s.blurSamples); value(s.mapSize); w(s.autoUpdate ? 1 : 0); w(s.needsUpdate ? 1 : 0);
        if (s.camera) { const c = s.camera; for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far', 'fov', 'aspect', 'zoom']) if (typeof c[k] === 'number') num(c[k]); } }
      if (o.isLightProbe) value(o.sh?.coefficients);
    } else if (!o.isGroup && !o.isScene && !o.isBone && !o.isObject3D) noReuse.add('object type ' + o.type);
    else if (o.constructor && !['Object3D', 'Group', 'Scene', 'Bone', 'PerspectiveCamera', 'OrthographicCamera', 'Camera', 'CubeCamera'].includes(o.constructor.name)) seenTypes.add('obj:' + o.constructor.name);
  };
  const RENDERER = ['toneMapping', 'toneMappingExposure', 'outputColorSpace', 'localClippingEnabled', 'sortObjects', 'autoClear'];
  // one sub-frame -> 16 hex chars. The state is read where ctx.render leaves it right before reflector.update + post.render:
  // this function runs ctx.render's own steps (time uniforms, the ?c= camera, the camera matrix, the preRender hooks:
  // they redraw puppet cards, so the state before them depends on the frame drawn last), then hashes. In render mode the
  // engine's ctx.render runs next with ctx.preRender emptied for that call, so every hook runs exactly once per sub-frame.
  let DBG = null;
  const sub = (ctx, t, i, n) => {
    reset(); matMemo = new Map(); if (window.__SZDEBUG) { DBG = []; state.debug.push(DBG); }
    const { U, post, camera, scene, renderer, Q } = ctx;
    U.time.value = t; post.P.time = t; post.P.waterY = -1e3;
    if (Q.has('c')) { const c = Q.get('c').split(',').map(Number); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); }
    camera.updateMatrixWorld(); for (const f of ctx.preRender) { str('pre:' + Function.prototype.toString.call(f)); f(t); }
    scene.updateMatrixWorld();
    num(t); w(i | 0); w(n | 0);
    tag('cam'); for (const e of camera.matrixWorld.elements) num(e); for (const e of camera.projectionMatrix.elements) num(e); w(camera.layers.mask);
    if (DBG) DBG.push(['cam', h1, h2]);
    tag('U'); value(U); if (DBG) DBG.push(['U', h1, h2]); tag('P'); value(post.P); if (DBG) DBG.push(['P', h1, h2]);
    tag('R'); for (const k of RENDERER) value(renderer[k]); value(renderer.shadowMap.enabled); value(renderer.shadowMap.type); value(renderer.shadowMap.autoUpdate); value(renderer.shadowMap.needsUpdate); value(renderer.clippingPlanes);
    if (DBG) DBG.push(['R', h1, h2]);
    tag('S'); value(scene.background); value(scene.environment); value(scene.fog); value(scene.backgroundBlurriness); value(scene.backgroundIntensity); value(scene.environmentIntensity); value(scene.backgroundRotation); value(scene.environmentRotation); value(scene.overrideMaterial);
    const rf = ctx.reflector; if (rf?.planes?.length) { tag('refl'); const pl = rf.planes[0]; num(typeof pl.y === 'function' ? pl.y() : pl.y); value(pl.clearAlpha); w((pl.hide || []).length); }
    if (DBG) { DBG.push(['pre-objects', h1, h2]); scene.traverseVisible(o => { object(o); DBG.push([o.type + ':' + (o.name || '') + ':' + (o.material?.type || ''), h1, h2]);
      const mp = o.material?.uniforms?.map?.value; if (mp) DBG.push(['map v' + mp.version + ' ' + JSON.stringify(texContent(mp)), 0, 0]); }); }
    else scene.traverseVisible(object);
    return fin();
  };
  const state = window.__SZFP = { frame: [], noReuse, seenTypes, errors: [], subs: 0, debug: [], prof,
    dbgValue(v) { const sa = h1, sb = h2; reset(); value(v); const r = fin(); h1 = sa; h2 = sb; return r; },
    beginFrame() { this.frame = []; noReuse.clear(); frameRT = new Map(); frameNo++; },
    // the frame's own extras after window.render(t): dissolve alphas and the 2D canvases (captions), in zIndex order
    endFrame(t) {
      const SZ = window.SZ, extra = [];
      reset();
      try { const ls = SZ.api.layers?.(t + (window.__SZT0 || 0)); tag('layers'); if (ls) { w(ls.length); for (const l of ls) num(l.alpha ?? 1); } else tag('none'); } catch (e) { noReuse.add('layers'); }
      const R = SZ.ctx.renderer.domElement;
      const cs = [...document.querySelectorAll('canvas')].filter(c => c !== R && String(c.style.zIndex) !== '3').sort((a, b) => (+a.style.zIndex || 0) - (+b.style.zIndex || 0));
      for (const c of cs) { tag('cv' + c.style.zIndex); w(c.width); w(c.height); const p = pixHash(c); if (!p) noReuse.add('canvas'); else { w(p[0]); w(p[1]); } }
      extra.push(fin());
      const fp_s = +((prof.sub - (this.sub0 || 0)) / 1000).toFixed(2); this.sub0 = prof.sub;   // seconds spent fingerprinting this frame
      return { subs: this.frame.slice(), extra, noReuse: [...noReuse], fp_s };
    },
  };
  const wrap = x => {
    const ctx = x.ctx, orig = ctx.render;
    ctxRef = ctx;
    OBJ_DEFAULT.obr = Object.getPrototypeOf(ctx.scene).onBeforeRender; OBJ_DEFAULT.oar = Object.getPrototypeOf(ctx.scene).onAfterRender;
    // render targets the engine re-draws from the scene on every sub-frame: their content is a function of the hashed state
    try { derivedRT.add(ctx.reflector.texture); derivedRT.add(ctx.post.scene.texture); if (ctx.post.scene.depthTexture) derivedRT.add(ctx.post.scene.depthTexture); } catch (e) { state.errors.push('derived: ' + e); }
    if (MODE === 'count') { ctx.render = function (t, i = 0, n = 1) { state.frame.push('c'); state.subs++; }; return; }   // sub-frames only, nothing drawn or hashed
    ctx.render = function (t, i = 0, n = 1) {
      const a0 = performance.now();
      try { state.frame.push(sub(ctx, t, i, n)); state.subs++; } catch (e) { state.errors.push(String(e).slice(0, 200)); noReuse.add('fingerprint error'); state.frame.push('err'); }
      prof.sub += performance.now() - a0;
      if (MODE === 'census') return;
      const hooks = ctx.preRender; ctx.preRender = [];   // already run by sub(), in ctx.render's order
      try { return orig.call(this, t, i, n); } finally { ctx.preRender = hooks; }
    };
  };
  let v;
  Object.defineProperty(window, 'SZ', { configurable: true, enumerable: true, get() { return v; }, set(x) { v = x; try { wrap(x); } catch (e) { window.__SZHOOK = String(e); } } });
})();
