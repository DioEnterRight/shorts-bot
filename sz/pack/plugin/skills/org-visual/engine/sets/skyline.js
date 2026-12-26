// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/skyline.js: city skyline backdrop: a ring of towers (one instanced mesh, 760 boxes) whose windows are drawn in the shader (by day they reflect the sky,
// at night they light up by U.night), roof clutter (parapets, plant rooms, tanks, antennas), a ground of asphalt with a street grid and hills in the haze far out.
// No sky: take the sky from world/skies.js or the pack skies (sets/hq_kit.js loadSky). Built for the headquarters block (sets/hq.js) but usable around any city set.
// Units: metres, Y up. Centre = o.origin (default HQ_ORIGIN of sets/hq_kit.js). Towers stand between r0 = 70 and r1 = 1200 m from the centre, snapped to a 60 m grid,
// 14-170 m tall (a few landmarks +120 m); the block around the centre is kept clear (o.clear = list of local boxes [x0, x1, z0, z1]; default: the headquarters and
// the street block south of it, plus the view south of the CEO office up to 170 m). Ground 5 x 5 km at y = -0.04 (o.ground = false leaves it out), hills = an open
// cylinder of radius 3.2 km, 60-320 m high (o.hills = false leaves it out).
// build(ctx, o) -> { group, towers (InstancedMesh), count, update() }   o.seed (default 54), o.n (number of towers, default 760), o.r0, o.r1, o.palette (sRGB hex list).
// Light: any day or night state; windows glow with U.night (state.night). Example: await (await import('./skyline.js')).build(ctx, { origin: [0, 0, 9000] });
import * as THREE from 'three';
import { rng, fbm } from '../core/util.js';
import { HQ_ORIGIN, PAL } from './hq_kit.js';

const lin = h => new THREE.Color(h).convertSRGBToLinear();
// facade of a tower: window grid in UV (u = around, v = height in m / storey height); day windows reflect the sky, night windows glow
const TOWER_FS_PARS = `uniform float uNight; varying vec3 vWP; varying vec3 vSeedCol; varying vec2 vFac;
float th(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }`;
// default clear zones (local): the headquarters block and the street block, and the view south of the office
const CLEAR = [[-175, 175, -40, 80], [-80, 100, 0, 170]];

export async function build(ctx, o = {}) {
  const U = ctx.U, G = new THREE.Group(); G.name = 'skyline'; ctx.scene.add(G);
  const r0 = o.r0 ?? 70, r1 = o.r1 ?? 1200, clear = o.clear || CLEAR;

  // ── ground: asphalt with a grid of streets and sidewalks (one block 120 m, street 18 m) ──
  if (o.ground !== false) {
    const gtex = ctx.util.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#8c8a84'; g.fillRect(0, 0, w, h); g.fillStyle = '#55565a'; g.fillRect(0, 0, w, 150); g.fillRect(0, 0, 150, h);
      g.fillStyle = '#a9a59b'; g.fillRect(150, 150, w - 150, 30); g.fillRect(150, 150, 30, h - 150); const R = rng(5); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '0,0,0'},.06)`; g.fillRect(150 + R() * 870, 150 + R() * 870, 8 + R() * 60, 8 + R() * 60); }
      g.strokeStyle = '#d8d4c8'; g.setLineDash([30, 30]); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 75); g.lineTo(w, 75); g.moveTo(75, 0); g.lineTo(75, h); g.stroke(); }, { repeat: true });
    gtex.repeat.set(5000 / 120, 5000 / 120);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ map: gtex, roughness: .95 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; ground.receiveShadow = true; G.add(ground);
  }

  // ── towers: instanced boxes with shader windows, three kinds of facade (glass, stone with window bands, concrete) ──
  const R = rng(o.seed ?? 54), N = o.n ?? 760, box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .62, metalness: .0 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec2 aFac; varying vec3 vWP; varying vec3 vSeedCol; varying vec2 vFac;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vSeedCol = aCol; vFac = aFac;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TOWER_FS_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 nW = normalize(cross(dFdx(vWP), dFdy(vWP))); float side = step(abs(nW.y), .5);
        float fl = vFac.x, colW = vFac.y; vec2 q = vec2(abs(nW.x) > .5 ? vWP.z : vWP.x, vWP.y) / vec2(colW, fl);
        vec2 cell = floor(q), f = fract(q); float win = step(.12, f.x) * step(f.x, .88) * step(.22, f.y) * step(f.y, .86) * side;
        float r = th(cell + vSeedCol.rg * 91.);
        vec3 glassDay = mix(vec3(.30, .38, .48), vec3(.55, .62, .70), r * .5);
        diffuseColor.rgb = mix(vSeedCol, glassDay * (.8 + .2 * vSeedCol.b), win * .85);
        float lit = step(.45, th(cell * 1.7 + 3.1)) * win * uNight; vWinLit = lit * mix(.6, 1.2, r);`)
      .replace('void main() {', 'float vWinLit = 0.;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += mix(vec3(1., .78, .5), vec3(.85, .92, 1.), step(.7, th(vWP.xz))) * vWinLit * 2.2;');
    sh.fragmentShader = sh.fragmentShader.replace('float vWinLit = 0.;\nvoid main() {', 'void main() { float vWinLit = 0.;');
  };
  mat.customProgramCacheKey = () => 'skylineTower';
  mat.extensions = { derivatives: true };
  const inst = new THREE.InstancedMesh(box, mat, N), M = new THREE.Matrix4(), aCol = new Float32Array(N * 3), aFac = new Float32Array(N * 2);
  const pals = (o.palette || [PAL.cityA, PAL.cityB, PAL.cityC, PAL.cityGlass, '#b8ad9c', '#8f9cab']).map(lin);
  const roofs = [], spots = []; let n = 0;
  for (let i = 0; i < N * 3 && n < N; i++) {
    const a = R() * Math.PI * 2, r = r0 + Math.pow(R(), 1.6) * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r + 20;
    if (clear.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
    const gx = Math.round(x / 60) * 60 + (R() - .5) * 14, gz = Math.round(z / 60) * 60 + (R() - .5) * 14;
    if (spots.some(([sx, zParam]) => Math.abs(sx - gx) < 30 && Math.abs(zParam - gz) < 30)) continue; spots.push([gx, gz]);
    const w = 22 + R() * 26, d = 22 + R() * 26, hgt = (14 + Math.pow(R(), 2.2) * 150) * (r > 500 ? 1.3 : 1) + (R() < .08 ? 120 : 0);
    M.makeScale(w, hgt, d); M.setPosition(gx, 0, gz); inst.setMatrixAt(n, M);
    const c = pals[(R() * pals.length) | 0].clone().multiplyScalar(.85 + R() * .25); aCol.set([c.r, c.g, c.b], n * 3); aFac.set([3.6 + R() * .6, 2.4 + R() * 1.4], n * 2);
    if (R() < .7) roofs.push([gx, hgt, gz, w, d]); n++;
  }
  inst.count = n; inst.geometry = box.clone(); inst.geometry.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3)); inst.geometry.setAttribute('aFac', new THREE.InstancedBufferAttribute(aFac, 2));
  inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; G.add(inst);
  // roofs: parapets, plant rooms, tanks, antennas (instanced)
  const rb = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#8d8c88', roughness: .8 }), Math.max(1, roofs.length * 4)); let k = 0;
  for (const [x, h, z, w, d] of roofs) for (let j = 0; j < 4; j++) { const s = j === 0 ? [w * .4, 3.5, d * .35] : j === 3 ? [.6, 8 + R() * 10, .6] : [3 + R() * 3, 1.6 + R() * 1.4, 3 + R() * 4];
    M.makeScale(...s); M.setPosition(x + (R() - .5) * w * .5, h, z + (R() - .5) * d * .5); rb.setMatrixAt(k++, M); }
  rb.count = k; rb.frustumCulled = false; G.add(rb);
  // hills in the haze (silhouette only, the haze whitens them)
  if (o.hills !== false) {
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(3200, 3200, 1, 128, 1, true), new THREE.MeshStandardMaterial({ color: '#6c7a6a', roughness: 1, side: THREE.BackSide }));
    { const p = hill.geometry.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, 60 + fbm(a * 3 + 10, 1.3, 4) * 260); } else p.setY(i, -5); } hill.geometry.computeVertexNormals(); }
    hill.frustumCulled = false; G.add(hill);
  }
  const org = o.origin || HQ_ORIGIN; G.position.set(org[0], org[1] || 0, org[2]); G.rotation.y = o.rot || 0; G.updateMatrixWorld(true);
  return { group: G, object: G, towers: inst, count: n, update() {} };
}

// demo: the skyline around an empty block in the evening (sheet views: south, east, north at night-fall, from high above)
export async function demo(ctx) {
  const { loadSky } = await import('./hq_kit.js'), st = ctx.Q.get('st') || 'hq_eve';
  await loadSky(ctx, st); const api = await build(ctx); ctx.setState(st, false, true);
  const O = HQ_ORIGIN, C = [[[O[0] + 13, 14, O[2] + 9], [O[0] + 30, 30, O[2] + 400], 55], [[O[0] + 13, 14, O[2] + 9], [O[0] + 400, 40, O[2] + 40], 55], [[O[0], 30, O[2] - 20], [O[0] - 80, 40, O[2] - 400], 55], [[O[0] + 300, 400, O[2] + 500], [O[0], 0, O[2]], 50]];
  return { dur: 4, update(t) { const c = C[Math.min(3, Math.floor(t))]; ctx.setCam(...c); } };
}
