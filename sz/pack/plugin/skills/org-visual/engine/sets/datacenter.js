// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/datacenter.js: data-centre hall, an interior lit only by itself (light state 'datacenter': no sun; LED ceiling panels as screen material, rectangular area lights
// over the aisles, two spotlights with shadows; cold blue-white light). Six rows of racks (instanced) in pairs around cold aisles with glazed containment (roof +
// sliding doors), perforated rack doors with server LEDs, a raised floor with vent tiles, cable trays over the rows, red sprinkler pipes, ducts, CRAC units by the walls,
// a large backlit sign on the north wall (o.title / o.subtitle), aisle and row labels, EXIT sign, extinguishers, yellow safety lines.
// Animation (pure functions of t, in seconds): o.waveAt = the racks light up in a wave spreading from the beam rack (null = already on); o.beamAt = a thin bright beam
// shoots from that rack up through the ceiling, then pulses rise in it (null = no beam). LEDs blink all the time (hash per instance and time).
// Units: metres, local frame: hall 26 x 40 m centred on the origin (x -13..13, z -20..20), 6.5 m high, the sign on the north wall z = -20 facing +Z.
// build(ctx, o) -> { group, update(t), set({ waveAt, beamAt }), spots, cams, lights }
//   o.origin = [x, y, z] (default DC_ORIGIN = [6000, 0, 9000], a far interior), o.rot; o.title (default 'DATA CENTER'), o.subtitle (default 'HALL 3'), o.accent (sign line).
//   spots (world): tech (cold aisle by the beam rack), techHot (hot aisle behind it), walk (main cross aisle). cams (world): wide, aisle, beam, sign.
// Light: ctx.setState('datacenter', true) (registered here; its sky light ctx.envs.datacenter is a bright ceiling box baked here). Demo inside the module: ?m=sets/datacenter.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import * as LAY from '../core/layout.js';
import { POST_HQ, capFont, camsW, spotsW } from './hq_kit.js';

// default world position of the hall (far from every other set) and the local layout
export const DC_ORIGIN = [6000, 0, 9000];
export const DC = { x: 0, z: 0, w: 26, d: 40, h: 6.5 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const RACKS = { x0: DC.x - 10, x1: DC.x + 10, z0: DC.z - 16, z1: DC.z + 16, rows: 6 }, SIGN = V3(DC.x, 3.6, DC.z - 19.8), BEAM = V3(DC.x + 2.0, 2.2, DC.z - 6.0);
// light state of the hall: no sun, cool fog, lamps and LEDs on
if (!LAY.STATES.datacenter) LAY.STATES.datacenter = { sun: V3(0.3, 0.9, 0.2).normalize(), col: [0.8, 0.9, 1.0], I: 0.0, env: 0.35, fog: ['#1c2a3a', 0.004], night: 1.0, lamps: 1.0,
  sky: ['#0d1a2a', '#1b2c40', '#101418'], clouds: 0.0, post: POST_HQ, label: 'data centre hall: self-lit, cold LED light' };

export async function build(ctx, o = {}) {
  const { util } = ctx, { clamp, lerp, sst, ease, easeOut, rng } = util;
  const X0 = DC.x - DC.w / 2, X1 = DC.x + DC.w / 2, Z0 = DC.z - DC.d / 2, Z1 = DC.z + DC.d / 2, HH = DC.h;
  const R = RACKS;
  const group = new THREE.Group(); group.name = 'datacenter'; ctx.scene.add(group);
  await capFont();
  RectAreaLightUniformsLib.init();

  const mat = (col, rough = .7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, ...o });
  const shadow = (o, c = true, r = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = c; m.receiveShadow = r; } }); return o; };
  const box = (w, h, d, r, m, x, y, z, parent = group) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * .999) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const q = new THREE.Object3D();
  const inst = (geo, m, list, cast = true) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((it, i) => { q.position.set(it[0], it[1], it[2]); q.rotation.set(it[3] || 0, it[4] || 0, it[5] || 0); q.scale.set(it[6] || 1, it[7] || 1, it[8] || 1); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  const tex = (w, h, draw, rep) => { const t = util.canvasTex(w, h, draw, { repeat: !!rep }); if (rep) t.repeat.set(...rep); return t; };

  // ── layout of the rows: pairs around cold aisles, hot aisles between the pairs ─
  const RD = 1.1, RW = .6, RH = 2.2, CA = 1.8;                                   // depth, width, height of a rack; width of a cold aisle
  const PAIRS = [BEAM.x - 1.45 - 6, BEAM.x - 1.45, BEAM.x - 1.45 + 6];           // centres of the cold aisles (the beam rack is in the 2nd pair, side B)
  const ROWS = []; PAIRS.forEach((xc, p) => { ROWS.push({ x: xc - (CA + RD) / 2, f: 1, pair: p }); ROWS.push({ x: xc + (CA + RD) / 2, f: -1, pair: p }); });   // f = facing direction of the front (+X / -X)
  const SEGS = [[R.z0, DC.z - .9], [DC.z + .9, R.z1]];
  const racks = []; ROWS.forEach((r, ri) => SEGS.forEach(([a, b], si) => { const n = Math.floor((b - a) / RW); for (let k = 0; k < n; k++) racks.push({ x: r.x, z: a + RW * (k + .5), f: r.f, ri, si, k }); }));

  // ── floor, walls, ceiling ────────────────────────────────────────────────
  const floorTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#c3c7cc'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '90,95,100'},${.03 + r() * .04})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
    g.fillStyle = '#7d828a'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(3, 3, w - 3, 2); g.fillRect(3, 3, 2, h - 3); }, [DC.w / .6, DC.d / .6]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(DC.w, DC.d), mat('#ffffff', .62, 0, { map: floorTex })); floor.rotation.x = -Math.PI / 2; floor.position.set(DC.x, 0, DC.z); floor.receiveShadow = true; group.add(floor);
  const ventTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#b6bbc1'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3f46'; for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(20 + i * 15.8, 20 + j * 15.8, 5.2, 0, 7); g.fill(); }
    g.fillStyle = '#7d828a'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
  { const v = []; PAIRS.forEach(xc => SEGS.forEach(([a, b]) => { for (let z = a + .3; z < b; z += .6) for (const dx of [-.6, .6]) v.push([xc + dx * .5, .0015, z, -Math.PI / 2]); }));
    const o = inst(new THREE.PlaneGeometry(.6, .6), mat('#ffffff', .6, 0, { map: ventTex }), v, false); o.castShadow = false; }
  const wallTex = tex(512, 512, (g, w, h) => { g.fillStyle = '#c0cad5'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,82,98,.35)'; for (let i = 0; i <= 4; i++) g.fillRect(i * 128 - 1, 0, 3, h); g.fillRect(0, 0, w, 3); const r = rng(8); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '60,65,75'},${.025 + r() * .03})`; g.fillRect(r() * w, r() * h, 3 + r() * 20, 3 + r() * 20); } }, [DC.w / 4, HH / 4]);
  const wallM = mat('#ffffff', .8, 0, { map: wallTex }), wallM2 = wallM.clone(); wallM2.map = wallTex.clone(); wallM2.map.repeat.set(DC.d / 4, HH / 4); wallM2.map.needsUpdate = true;
  box(DC.w, HH, .3, 0, wallM, DC.x, HH / 2, Z0 - .15); box(DC.w, HH, .3, 0, wallM, DC.x, HH / 2, Z1 + .15);
  box(.3, HH, DC.d, 0, wallM2, X0 - .15, HH / 2, DC.z); box(.3, HH, DC.d, 0, wallM2, X1 + .15, HH / 2, DC.z);
  box(DC.w + .6, .3, DC.d + .6, 0, mat('#2b2e33', .8), DC.x, -.15, DC.z);                                    // slab under the raised floor
  box(DC.w, .14, .06, .01, mat('#3a3e45', .6), DC.x, .07, Z0 + .03); box(DC.w, .14, .06, .01, mat('#3a3e45', .6), DC.x, .07, Z1 - .03);   // skirting
  // columns by the side walls
  { const c = []; for (let z = Z0 + 4; z < Z1; z += 8) for (const x of [X0 + .3, X1 - .3]) c.push([x, HH / 2, z]); inst(new RoundedBoxGeometry(.6, HH, .6, 2, .03), mat('#b5b9bf', .8), c); }
  // ceiling: coffered ceiling and linear LED fittings over the aisles
  const ceilTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#d8dbdf'; g.fillRect(0, 0, w, h); g.fillStyle = '#9da3ab'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(0, h / 2 - 2, w, 3); const r = rng(4); for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(120,125,135,.18)'; g.fillRect(r() * w, r() * h, 1.6, 1.6); } }, [DC.w / 1.2, DC.d / 1.2]);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(DC.w, DC.d), mat('#ffffff', .85, 0, { map: ceilTex })); ceil.rotation.x = Math.PI / 2; ceil.position.set(DC.x, HH, DC.z); ceil.receiveShadow = true; group.add(ceil);
  const panelTex = util.canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c6d2dc'); gr.addColorStop(.25, '#f4f8fb'); gr.addColorStop(.75, '#f4f8fb'); gr.addColorStop(1, '#c6d2dc'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#8a929c'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); });
  const panelM = ctx.screenMaterial(panelTex, { gain: 1.6 }), aisleX = [...PAIRS, PAIRS[0] + 3, PAIRS[1] + 3, X0 + 2.0, X1 - 2.0];
  { const p = []; for (const x of aisleX) for (let z = Z0 + 2.4; z < Z1 - 1.5; z += 3.6) p.push([x, HH - .045, z, Math.PI / 2]); const o = inst(new THREE.PlaneGeometry(.22, 2.8), panelM, p, false);
    const hous = []; for (const [x, , z] of p) hous.push([x, HH - .02, z]); inst(new THREE.BoxGeometry(.3, .03, 2.9), mat('#9aa1aa', .6, .3), hous, false); }

  // ── racks: body, perforated doors (front and back), label, light strip, LEDs ─
  const doorTex = util.canvasTex(256, 1024, (g, w, h) => {
    g.fillStyle = '#23262c'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 42; j++) { g.fillStyle = j % 6 === 0 ? '#2f333a' : '#1b1d22'; g.fillRect(14, 40 + j * 22.5, w - 28, 20); }   // servers behind the doors (1U bands)
    g.fillStyle = 'rgba(150,158,170,.5)'; for (let j = 0; j < 150; j++) for (let i = 0; i < 34; i++) if ((i + j) % 2 === 0) g.fillRect(14 + i * 6.8, 34 + j * 6.4, 2.6, 2.6);   // perforation
    g.strokeStyle = '#4a5059'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#6b737e'; g.fillRect(w - 34, h * .42, 14, 130); g.fillStyle = '#d8dde3'; g.fillRect(24, 14, 90, 18);
  });
  const doorGlow = util.canvasTex(256, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = rng(44);   // backlight of the servers behind the doors (switched on by the wave)
    for (let j = 0; j < 42; j++) { const y = 40 + j * 22.5; if (r() < .12) continue; g.fillStyle = r() < .7 ? '#6fc4ff' : '#bfe6ff'; g.fillRect(22, y + 8, 40 + r() * 70, 3);
      for (let k = 0; k < 3; k++) { const u = r(); g.fillStyle = u < .6 ? '#3dff8a' : u < .9 ? '#4fc8ff' : '#ffb03a'; g.fillRect(150 + k * 22 + r() * 6, y + 7, 7, 5); } }
    g.fillStyle = 'rgba(80,160,255,.18)'; for (let j = 0; j < 150; j++) for (let i = 0; i < 34; i++) if ((i + j) % 2 === 0 && r() < .5) g.fillRect(14 + i * 6.8, 34 + j * 6.4, 2.6, 2.6); });
  const uWave = { value: 0 };
  const doorM = mat('#ffffff', .55, .25, { map: doorTex, emissive: '#ffffff', emissiveMap: doorGlow, emissiveIntensity: 2.2 });
  doorM.onBeforeCompile = sh => { sh.uniforms.uTime = uWave;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOn; uniform float uTime; varying float vOnK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat dOn = uTime - aOn; vOnK = dOn < 0. ? 0. : (dOn < .14 ? step(.5, fract(dOn * 22.)) : 1.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOnK;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vOnK;'); };
  doorM.customProgramCacheKey = () => 'dcDoor';
  const bodyM = mat('#191d25', .6, .2), topTex = util.canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#1e2025'; g.fillRect(0, 0, w, h); g.fillStyle = '#0f1013'; for (let j = 0; j < 12; j++) g.fillRect(30, 30 + j * 38, w - 60, 14); g.fillStyle = '#3b4048'; g.fillRect(w * .62, 0, 40, h); });
  const tWave0 = 0;
  const rackBody = new THREE.InstancedMesh(new RoundedBoxGeometry(RD, RH, RW - .006, 2, .012), [bodyM, bodyM, mat('#ffffff', .6, .2, { map: topTex }), bodyM, bodyM, bodyM], racks.length);
  racks.forEach((r, i) => { q.position.set(r.x, RH / 2, r.z); q.rotation.set(0, r.f > 0 ? 0 : Math.PI, 0); q.scale.set(1, 1, 1); q.updateMatrix(); rackBody.setMatrixAt(i, q.matrix); });
  rackBody.castShadow = rackBody.receiveShadow = true; group.add(rackBody);
  { const d = []; for (const r of racks) for (const s of [1, -1]) d.push([r.x + r.f * s * (RD / 2 + .004), RH / 2 + .02, r.z, 0, r.f * s > 0 ? Math.PI / 2 : -Math.PI / 2]);
    const dg = new THREE.PlaneGeometry(RW - .04, RH - .1); dg.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(racks.flatMap(r => { const o = tWave0 - .08 + Math.hypot(r.z - BEAM.z, (r.x - BEAM.x) * .6) / 20 * .85; return [o, o]; })), 1));
    inst(dg, doorM, d, false); }
  // plinths and top cable entries (small detail)
  { const k = []; for (const r of racks) k.push([r.x - r.f * .25, RH + .006, r.z]); inst(new THREE.BoxGeometry(.28, .012, .16), mat('#0f1114', .7), k, false); }   // brush cable entries on the rack roof
  // LEDs: instances with a switch-on time (wave) and blinking in the shader
  const tWave = 0, bz = BEAM.z, bxr = BEAM.x;
  const ledPos = [], ledCol = [], ledOn = [], cl = new THREE.Color(), rr = rng(12);
  for (const r of racks) {
    const on = tWave - .08 + Math.hypot((r.z - bz) * 1.0, (r.x - bxr) * .6) / 20 * .85 + rr() * .06;
    for (const s of [1, -1]) { const xf = r.x + r.f * s * (RD / 2 + .012);
      for (let j = 0; j < 12; j++) for (let c = 0; c < 2; c++) { const y = .3 + j * .135 + (c ? .03 : 0), z = r.z + (c ? .17 : -.2) * (r.f * s);
        ledPos.push([xf, y, z]); const u = rr(); cl.set(u < .62 ? '#3dff8a' : u < .9 ? '#4fc8ff' : '#ffb03a'); ledCol.push(cl.r, cl.g, cl.b); ledOn.push(on + j * .012); } }
  }
  const ledGeo = new THREE.BoxGeometry(.006, .011, .016); ledGeo.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(ledOn), 1));
  const ledMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uGain: { value: 5 } },
    vertexShader: `attribute float aOn; uniform float uTime; varying vec3 vC; varying float vK;
      float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
      void main(){ float id = float(gl_InstanceID); float on = step(aOn, uTime) * (.55 + .45 * step(.04, uTime - aOn));
        float b = h1(id + floor(uTime * (2. + 6. * h1(id * 1.7))) * 13.1); vK = on * (b > .28 ? 1. : .12);
        vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uGain; varying vec3 vC; varying float vK; void main(){ gl_FragColor = vec4(mix(vec3(.04), vC * uGain, vK), 1.); }` });
  const leds = new THREE.InstancedMesh(ledGeo, ledMat, ledPos.length); ledPos.forEach((p, i) => { q.position.set(...p); q.rotation.set(0, 0, 0); q.scale.set(1, 1, 1); q.updateMatrix(); leds.setMatrixAt(i, q.matrix); });
  leds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ledCol), 3); leds.frustumCulled = false; group.add(leds);
  // light strip above the doors (lights up with the wave)
  const stripOn = racks.map(r => tWave - .08 + Math.hypot(r.z - bz, (r.x - bxr) * .6) / 20 * .85);
  const stripGeo = new THREE.BoxGeometry(.012, .026, RW - .08); stripGeo.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(racks.flatMap((r, i) => [stripOn[i], stripOn[i]])), 1));
  const stripMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float aOn; uniform float uTime; varying float vK; void main(){ float d = uTime - aOn; vK = d < 0. ? 0. : (d < .12 ? step(.5, fract(d * 25.)) : 1.); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying float vK; void main(){ gl_FragColor = vec4(mix(vec3(.05, .06, .08), vec3(1.6, 3.4, 5.0), vK), 1.); }` });
  { const sp = []; for (const r of racks) for (const s of [1, -1]) sp.push([r.x + r.f * s * (RD / 2 + .01), RH - .07, r.z]);
    const o = new THREE.InstancedMesh(stripGeo, stripMat, sp.length); sp.forEach((p, i) => { q.position.set(...p); q.rotation.set(0, 0, 0); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.frustumCulled = false; group.add(o); }

  // ── containment of the cold aisles: glass roof with a frame, sliding doors with a sign ─
  const glassM = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#cfe6f2', roughness: .25, metalness: 0, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }));
  const aluM = mat('#2f6db5', .5, .25), frame = [], glass = [];   // containment frames painted blue (the hall colour)
  const labelAtlas = (items, cw, ch, draw) => { const cols = 4, rows = Math.ceil(items.length / cols); const t = util.canvasTex(cols * cw, rows * ch, g => items.forEach((it, i) => { g.save(); g.translate((i % cols) * cw, Math.floor(i / cols) * ch); draw(g, it, cw, ch); g.restore(); })); return { t, uv: i => [(i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows, 1 / cols, 1 / rows] }; };
  const AISLE = ['A', 'B', 'C'];
  const signs = labelAtlas(AISLE.map(a => 'COLD AISLE ' + a).concat(['01', '02', '03', '04', '05', '06']), 512, 128, (g, s, w, h) => {
    const row = s.length < 4; g.fillStyle = row ? '#e9ecef' : '#1f5f9a'; g.fillRect(0, 0, w, h); g.fillStyle = row ? '#1f2a36' : '#f2f6fa'; g.font = `800 ${row ? 92 : 62}px CapFont`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(row ? 'ROW ' + s : s, w / 2, h / 2 + 4); g.strokeStyle = row ? '#1f2a36' : '#f2f6fa'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); });
  const signM = mat('#ffffff', .6, 0, { map: signs.t }), signGeos = [];
  const signQuad = (i, w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [u0, v0, du, dv] = signs.uv(i); for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * du, v0 + uv.getY(k) * dv); g.rotateY(ry); g.translate(x, y, z); signGeos.push(g); };
  PAIRS.forEach((xc, p) => SEGS.forEach(([a, b]) => {
    const n = Math.floor((b - a) / RW), zA = a, zB = a + n * RW;
    for (let z = zA + 1.2; z < zB - .1; z += 1.2) frame.push([xc, RH + .07, z, 0, 0, 0, 1, 1, 1]);
    glass.push([xc, RH + .065, (zA + zB) / 2, -Math.PI / 2, 0, 0, CA + .02, zB - zA, 1]);
    for (const [zd, dir] of [[zA - .02, -1], [zB + .02, 1]]) {   // doors at the ends
      box(CA + .06, .14, .07, .01, aluM, xc, RH + .02, zd); for (const dx of [-1, 1]) box(.05, RH, .05, .008, aluM, xc + dx * (CA / 2 + .02), RH / 2, zd);
      for (const dx of [-.45, .45]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(.86, RH - .2), glassM); gl.position.set(xc + dx, RH / 2 - .02, zd + dir * (dx > 0 ? .02 : .05)); group.add(gl);
        box(.86, .04, .03, .006, aluM, xc + dx, .06, zd + dir * (dx > 0 ? .02 : .05)); box(.03, RH - .2, .03, .006, aluM, xc + dx + Math.sign(dx) * -.42, RH / 2 - .02, zd + dir * (dx > 0 ? .02 : .05)); box(.02, .3, .04, .005, mat('#2b2e33', .5), xc + dx - Math.sign(dx) * .36, 1.05, zd + dir * (dx > 0 ? .04 : .07)); }
      signQuad(p, 1.2, .3, xc, RH + .25, zd + dir * .04, dir > 0 ? 0 : Math.PI); box(1.24, .34, .02, .004, mat('#2b2e33', .6), xc, RH + .25, zd + dir * .025);
    }
  }));
  inst(new THREE.BoxGeometry(CA + .04, .035, .03), aluM, frame);
  { const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glassM, glass.length); glass.forEach((it, i) => { q.position.set(it[0], it[1], it[2]); q.rotation.set(it[3], 0, 0); q.scale.set(it[6], it[7], 1); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.castShadow = false; group.add(o); }
  // row ends with a number
  ROWS.forEach((r, ri) => SEGS.forEach(([a, b]) => { const n = Math.floor((b - a) / RW), za = a - .015, zb = a + n * RW + .015;
    box(RD + .02, RH + .02, .025, .006, mat('#2a2d33', .6), r.x, RH / 2 + .01, za); box(RD + .02, RH + .02, .025, .006, mat('#2a2d33', .6), r.x, RH / 2 + .01, zb);
    signQuad(3 + ri, .7, .175, r.x, 1.75, za - .015, Math.PI); signQuad(3 + ri, .7, .175, r.x, 1.75, zb + .015, 0); }));
  { const o = new THREE.Mesh(mergeG(signGeos), signM); o.receiveShadow = true; group.add(o); }

  // ── over the rows: cable trays with cables and hangers; sprinkler pipes; ducts ─
  const trayM = mat('#a3a9b1', .5, .55), trayY = 2.78, rails = [], rods = [], rungs = [], cab = [];
  const cabCols = ['#3d6fb8', '#c9a93a', '#5b6068', '#3f8f63', '#c9cdd2'];
  ROWS.forEach(r => { const x = r.x - r.f * .3;   // tray over the back half of the rack (the space over the rack centre stays free for the beam)
    for (const s of [-1, 1]) rails.push([x + s * .2, trayY, DC.z, 0, 0, 0, 1, 1, 1]);
    for (let z = R.z0; z < R.z1; z += .3) rungs.push([x, trayY - .045, z]);
    for (let z = R.z0 + 1; z < R.z1; z += 2.4) for (const s of [-1, 1]) rods.push([x + s * .22, (trayY + HH) / 2, z]);
    for (let c = 0; c < 5; c++) cab.push([x - .14 + c * .07, trayY - .02 + (c % 2) * .028, DC.z, Math.PI / 2, 0, 0, 1, 1, 1, c]); });
  inst(new THREE.BoxGeometry(.02, .1, R.z1 - R.z0), trayM, rails); inst(new THREE.BoxGeometry(.44, .012, .02), trayM, rungs); inst(new THREE.CylinderGeometry(.006, .006, HH - trayY, 6), mat('#8a9099', .5, .5), rods, false);
  cabCols.forEach((c, ci) => inst(new THREE.CylinderGeometry(.028, .028, R.z1 - R.z0 - .2, 10), mat(c, .6), cab.filter(k => k[9] === ci)));
  // cross trays over the main aisle
  for (const z of [DC.z, R.z1 + 1.2]) { box(R.x1 - R.x0 + 2, .1, .02, 0, trayM, DC.x, 3.1, z - .22); box(R.x1 - R.x0 + 2, .1, .02, 0, trayM, DC.x, 3.1, z + .22); box(R.x1 - R.x0 + 2, .012, .44, 0, mat('#8f969f', .55, .4), DC.x, 3.06, z); }
  // red sprinkler pipes over the hot aisles and the main aisle, sprinkler heads
  const pipeM = mat('#c3352c', .5), heads = [], drops = [];
  const pipeXs = [PAIRS[0] + 3, PAIRS[1] + 3, PAIRS[0] - 3.2, PAIRS[2] + 3.2];
  for (const x of pipeXs) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, DC.d - .4, 14), pipeM); o.rotation.x = Math.PI / 2; o.position.set(x, 5.55, DC.z); shadow(o); group.add(o);
    for (let z = Z0 + 1.5; z < Z1; z += 3) { drops.push([x, 5.35, z]); heads.push([x, 5.14, z]); } }
  { const o = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, DC.w - .4, 14), pipeM); o.rotation.z = Math.PI / 2; o.position.set(DC.x, 5.75, Z0 + 2.2); shadow(o); group.add(o); }
  inst(new THREE.CylinderGeometry(.018, .018, .4, 8), pipeM, drops); inst(new THREE.CylinderGeometry(.035, .02, .05, 10), mat('#c9b26a', .45, .6), heads);
  // ducts: large ducts over the hot aisles with hangers
  const ductM = mat('#aeb4bc', .55, .35);
  for (const x of [PAIRS[0] + 3, PAIRS[1] + 3]) { box(1.0, .55, DC.d - 2, .02, ductM, x, 6.05, DC.z); for (let z = Z0 + 2; z < Z1 - 1; z += 4) box(1.06, .07, .08, .01, mat('#8d949d', .5, .4), x, 6.05, z); }
  // air-conditioning units (CRAC) by the side walls
  const cracTex = util.canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d5d9de'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa2ac'; for (let j = 0; j < 36; j++) g.fillRect(40, 150 + j * 9, w - 80, 4);
    g.fillStyle = '#2b3138'; g.fillRect(60, 40, 150, 80); g.fillStyle = '#56d6ff'; g.font = '700 30px CapFont'; g.fillText('18.5°C', 74, 92); g.fillStyle = '#3a3f47'; g.fillRect(w - 120, 50, 60, 60); g.strokeStyle = '#8b939d'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); });
  const cracM = mat('#ffffff', .6, .1, { map: cracTex });
  for (const z of [-12, -4, 4, 12]) for (const s of [-1, 1]) { const x = s > 0 ? X1 - 1.1 : X0 + 1.1, o = box(.9, 2.1, 2.2, .02, [cracM, cracM, mat('#c3c8ce', .6), mat('#c3c8ce', .6), mat('#c3c8ce', .6), mat('#c3c8ce', .6)], x, 1.05, z); o.rotation.y = s > 0 ? Math.PI : 0; }

  // ── backlit sign on the north wall and smaller signage ───────
  const signTex = util.canvasTex(2048, 512, (g, w, h) => { g.fillStyle = '#10161d'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9f4ff'; g.font = '900 300px CapFont'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = o.title || 'DATA CENTER', sp = 46; let px = 300; while (px > 80) { g.font = `900 ${px}px CapFont`; if ([...s].reduce((a, c) => a + g.measureText(c).width, 0) + sp * (s.length - 1) < w * .9) break; px -= 10; } let tw = 0; const cw = [...s].map(c => g.measureText(c).width); tw = cw.reduce((a, b) => a + b, 0) + sp * (s.length - 1); let x = (w - tw) / 2; g.textAlign = 'left'; s.split('').forEach((c, i) => { g.fillText(c, x, 230); x += cw[i] + sp; });
    g.fillStyle = o.accent || '#3f9a6e'; g.fillRect(w * .18, 418, w * .64, 10); g.fillStyle = '#9fb2c4'; g.font = '700 64px CapFont'; g.textAlign = 'center'; g.fillText(o.subtitle ?? 'HALL 3', w / 2, 470); });
  const signW = 7.2, signH = signW / 4, sg = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), ctx.screenMaterial(signTex, { gain: 1.0 })); sg.position.set(SIGN.x, SIGN.y, Z0 + .075); group.add(sg);
  box(signW + .2, signH + .2, .06, .02, mat('#2b2f36', .5, .4), SIGN.x, SIGN.y, Z0 + .01);
  box(DC.w - .7, 3.4, .03, 0, mat('#22344b', .75), DC.x, 3.55, Z0 + .016);                                   // dark blue wall behind the sign
  { const tm = mat('#1c9a98', .6); for (const x of [X0 + .01, X1 - .01]) box(.02, .16, DC.d - .4, 0, tm, x, 1.12, DC.z); box(DC.w - .4, .16, .02, 0, tm, DC.x, 1.12, Z1 - .01); }   // turquoise band on the walls
  // sign backlight: glowing bars above and below it (HDR -> glow)
  const glowBar = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 3.0, 3.6) });
  for (const dy of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(signW, .035, .04), glowBar); o.position.set(SIGN.x, SIGN.y + dy * (signH / 2 + .14), Z0 + .06); group.add(o); }
  // EXIT over the south door, extinguishers, yellow safety lines on the floor
  { const ex = util.canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1a9a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2fff4'; g.font = '900 64px CapFont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', w / 2, h / 2 + 3); });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(.6, .225), ctx.screenMaterial(ex, { gain: 1.4 })); e.position.set(DC.x, 2.75, Z1 - .02); e.rotation.y = Math.PI; group.add(e);
    box(1.8, 2.3, .1, .01, mat('#5c636c', .6, .3), DC.x, 1.15, Z1 - .05); box(.04, .3, .06, .01, mat('#c9ced4', .4, .6), DC.x + .1, 1.1, Z1 - .12);
    for (let z = Z0 + 4; z < Z1; z += 8) for (const x of [X0 + .62, X1 - .62]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .5, 14), mat('#c8322a', .5)); o.position.set(x, .9, z + .5); shadow(o); group.add(o); }
    const yl = mat('#e7c22b', .7); for (const x of [R.x0 - .7, R.x1 + .7]) box(.08, .004, R.z1 - R.z0 + 2, 0, yl, x, .003, DC.z); box(R.x1 - R.x0 + 1.4, .004, .08, 0, yl, DC.x, .003, R.z0 - 1.6); }

  // ── beam from the beam rack through the ceiling ─────────────────────────
  const beamTop = HH + .02, beamLen = beamTop - BEAM.y;
  const beamMat = new THREE.ShaderMaterial({ uniforms: { uHead: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uHead, uT; varying float vY; varying vec3 vN, vV; void main(){ if (vY > uHead) discard; float core = .4 + .6 * pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
      float p = fract(vY * 3. - uT * 1.4); float pulse = smoothstep(.0, .06, p) * smoothstep(.16, .06, p); float head = exp(-(uHead - vY) * 30.);
      gl_FragColor = vec4(vec3(.55, 1., 1.25) * (3.4 * core + 6. * head + 5. * pulse * step(.98, uHead)), 1.); }` });
  const beamGeo = new THREE.CylinderGeometry(.028, .028, beamLen, 16, 1, true); beamGeo.translate(0, beamLen / 2, 0);
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.set(BEAM.x, BEAM.y, BEAM.z); beam.visible = false; group.add(beam);
  const haloMat = new THREE.ShaderMaterial({ uniforms: { uHead: { value: 0 }, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uHead, uK; varying float vY; varying vec3 vN, vV; void main(){ if (vY > uHead) discard; float f = pow(abs(dot(normalize(vN), normalize(vV))), 3.); gl_FragColor = vec4(vec3(.25, .7, 1.) * f * uK, 1.); }' });
  const haloGeo = new THREE.CylinderGeometry(.13, .13, beamLen, 24, 1, true); haloGeo.translate(0, beamLen / 2, 0);
  const halo = new THREE.Mesh(haloGeo, haloMat); halo.position.copy(beam.position); halo.visible = false; halo.renderOrder = 5; group.add(halo);
  const holeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 3.2, 4.0) }), hole = new THREE.Mesh(new THREE.RingGeometry(.04, .09, 32), holeM); hole.rotation.x = Math.PI / 2; hole.position.set(BEAM.x, HH - .005, BEAM.z); hole.visible = false; group.add(hole);
  const baseGlow = new THREE.Mesh(new THREE.CircleGeometry(.16, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 3.2) })); baseGlow.rotation.x = -Math.PI / 2; baseGlow.position.set(BEAM.x, BEAM.y + .002, BEAM.z); baseGlow.visible = false; group.add(baseGlow);
  const beamLight = new THREE.PointLight(new THREE.Color(.5, .85, 1.0), 0, 6, 2); beamLight.position.set(BEAM.x, BEAM.y + .6, BEAM.z); group.add(beamLight);

  // ── lights: rectangular over the aisles (no shadow), two spotlights with shadows over the action, weak cool fill ─
  const lights = { area: [], spots: [] }, cool = new THREE.Color(.78, .9, 1.0);
  for (const x of [PAIRS[0], PAIRS[1], PAIRS[2], PAIRS[0] + 3, PAIRS[1] + 3]) for (const zc of [-9, 9]) { const a = new THREE.RectAreaLight(cool, 9, .5, 15); a.position.set(x, HH - .1, zc); a.lookAt(x, 0, zc); group.add(a); lights.area.push(a); }
  for (const [x, z] of [[BEAM.x + 1.2, BEAM.z + 3.5], [DC.x - 3.5, DC.z - 9]]) { const s = new THREE.SpotLight(cool, 95, 0, 1.0, .8, 2); s.position.set(x, HH - .25, z); s.target.position.set(x - .3, 0, z - 1.2); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.camera.near = 1; s.shadow.camera.far = 14; group.add(s, s.target); lights.spots.push(s); }

  // sky light of the 'datacenter' state (otherwise a sky with a green ground would light it): white ceiling with lights, grey walls and floor
  if (!ctx.envs.datacenter) { const es = new THREE.Scene(), bm = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(26, 7, 40), [bm(new THREE.Color(.42, .46, .52)), bm(new THREE.Color(.42, .46, .52)), bm(new THREE.Color(1.6, 1.75, 1.95)), bm(new THREE.Color(.30, .32, .36)), bm(new THREE.Color(.40, .44, .5)), bm(new THREE.Color(.40, .44, .5))]); es.add(room);
    for (let i = -2; i <= 2; i++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(.4, 34), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7.6, 8.4) })); st.rotation.x = Math.PI / 2; st.position.set(i * 4, 3.45, 0); es.add(st); }
    ctx.envs.datacenter = ctx.pmrem.fromScene(es, 0, .1, 100).texture; }

  // ── time ─────────────────────────────────────────────────────────────────
  let waveAt = o.waveAt ?? null, beamAt = o.beamAt ?? null;
  function set(s = {}) { if ('waveAt' in s) waveAt = s.waveAt; if ('beamAt' in s) beamAt = s.beamAt; }
  function update(t) {
    // wave times are stored relative to the wave start: the shaders get t - waveAt (lights already on when waveAt is null)
    const tw = waveAt == null ? t + 1e3 : t - waveAt; ledMat.uniforms.uTime.value = tw; stripMat.uniforms.uTime.value = tw; uWave.value = tw;
    const tB0 = beamAt == null ? 1e9 : beamAt - .05, tB1 = tB0 + .45, on = t >= tB0, h = on ? easeOut((t - tB0) / (tB1 - tB0), 2) : 0;
    beam.visible = halo.visible = baseGlow.visible = on; beamMat.uniforms.uHead.value = h; beamMat.uniforms.uT.value = t; haloMat.uniforms.uHead.value = h; haloMat.uniforms.uK.value = on ? .8 + .4 * Math.exp(-(t - tB0) * 4) : 0;
    hole.visible = on && h > .97; beamLight.intensity = on ? 9 * (1 + .6 * Math.exp(-(t - tB0) * 5)) : 0;
  }

  // ── marks and cameras ─────────────────────────────────────────────────
  const V = (x, y, z) => new THREE.Vector3(x, y, z), cxB = PAIRS[1];
  const spots = {
    tech: { pos: V(cxB + .35, 0, BEAM.z - 1.2), yaw: Math.PI / 2 },                     // technician in the cold aisle by the beam rack (looking at it, +X)
    techHot: { pos: V(BEAM.x + RD / 2 + .65, 0, BEAM.z + .9), yaw: -Math.PI / 2 },        // technician in the hot aisle behind the rack (looking -X)
    walk: { pos: V(DC.x - 1.5, 0, DC.z + .2), yaw: Math.PI },                           // main cross aisle, toward the sign
  };
  const cams = {
    wide: { p: [DC.x + .1, 4.2, DC.z + 1.8], l: [DC.x + .4, 1.7, DC.z - 13], fov: 44 },               // wide view of the hall over the racks to the sign, a technician in the aisle
    // the whole sign from the main aisle (a long title fits the frame)
    sign: { p: [DC.x + .3, 3.4, Z0 + 19], l: [SIGN.x, SIGN.y - .5, Z0], fov: 42 },
    beam: { p: [BEAM.x - 2.4, 4.6, BEAM.z + 5.2], l: [BEAM.x, 3.9, BEAM.z - .3], fov: 48 },             // the beam from the rack into the ceiling (above the racks)
    aisle: { p: [cxB - .1, 2.05, BEAM.z + 4.5], l: [cxB + .4, 1.2, BEAM.z - 3.5], fov: 44 },            // in the cold aisle with the technician
  };
  update(0);
  const org = o.origin || DC_ORIGIN; group.position.set(org[0], org[1] || 0, org[2]); group.rotation.y = o.rot || 0; group.updateMatrixWorld(true);
  const cw = {}; for (const [k, c] of Object.entries(cams)) cw[k] = { p: c.p, l: c.l, fov: c.fov };
  return { group, update, set, spots: spotsW(group, spots, o), cams: camsW(group, cw), lights };
}
function mergeG(gs) { let n = 0; for (const g of gs) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = []; let o = 0;
  for (const g of gs) { const gi = g.index ? g.index.array : null, c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); if (gi) for (const k of gi) I.push(k + o); o += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); return g; }

// demo: the hall in state 'datacenter' with the lights on; views (t in [i, i + 1)): 0 wide, 1 aisle, 2 beam (the beam shoots at t = 2.0), 3 sign.
// Query: ?view=<wide|aisle|beam|sign> pins one camera, ?beam=<s> beam time (default 2.0; -1 = no beam), ?wave=<s> runs the switch-on wave from that time.
export async function demo(ctx) {
  const Q = ctx.Q, bt = Q.has('beam') ? +Q.get('beam') : 2.0;
  const api = await build(ctx, { beamAt: bt < 0 ? null : bt, waveAt: Q.has('wave') ? +Q.get('wave') : null }); ctx.setState('datacenter', true, true);
  const views = ['wide', 'aisle', 'beam', 'sign'], pin = Q.get('view'), c0 = api.group.position;
  return { dur: views.length, update(t) { const v = pin || views[Math.min(views.length - 1, Math.floor(t))], c = api.cams[v] || api.cams.wide, k = ((t % 1) - .5) * .04;
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(c0.x, c0.z); api.update(t); } };
}
