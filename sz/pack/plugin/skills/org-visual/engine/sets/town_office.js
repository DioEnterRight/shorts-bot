// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_office.js: the traffic engineer's office (interior, 4th floor above a street): a drafting table, a town map on the wall, shelves with binders, a desk with a lamp, a chair,
//   a bin and a traffic cone, a big window with a view of a street, brick gabled houses, a park and a slim white bell tower. Optional: the town crossroads as a 1:85 model on the table.
// Units and axes: metres, Y up. Room 6 × 6 × 3.1 m in local coordinates: origin = floor centre, y = 0 floor, x, z in [−3, 3]; default origin OFFICE_ORIGIN (0, 0, −4400) of ./town_kit.js.
// Walls: back z = −3 (town map), left x = −3 (shelves), right x = +3 (window 1.8 × 1.9 m, sill at 0.8 m). The wall z = +3 is open (the camera comes from there) and the room continues
//   toward the camera as a corridor to z = +6 with a ceiling; invisible 'ghost' boxes cast only shadow, so the sun of town_office enters through the window only.
// The interior has its own warm environment light (roomEnv: walls, ceiling, bright window), not the blue sky of the state. The window glass casts no shadow, the frame does.
// build(ctx, { origin = OFFICE_ORIGIN, rot = 0, ghost = true, outside = true, model = false, add = true }) → { group, set({ t }), anchors: { tableTop, window, map }, cams, model }
//   anchors and cams are in world coordinates; add = false leaves the group out of the scene (place it yourself; then anchors/cams assume origin). model = true puts the whole town
//   crossroads (sets/town_square_demo.js assemble, without the outer ring) on the table at 1:85, turned so the east arm points to the open side; model.set({ after }) switches its state.
// Light: town_office (morning sun through the window; its shadow window sits on OFFICE_ORIGIN: call ctx.setShadowCenter(x, z) if you move the room), sky preset 'office'.
// Example: const off = await build(ctx, { model: true }); ctx.setState('town_office'); ctx.setCam(...off.cams.main.slice(0, 3), off.cams.main.slice(3, 6), off.cams.main[6]);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TK from './town_kit.js';
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';

const { G } = M, PAL = TK.TOWN_PAL, V3 = THREE.Vector3, PI = Math.PI, C = h => new THREE.Color(h), UP = new V3(0, 1, 0);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3();
const TR = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new V3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s, s, s));
// beam matrix from point a to point b (geometry Y axis along a → b)
const SEG = (a, b) => { const A = new V3(...a), d = new V3(...b).sub(A), l = d.length(); return { l, m: new THREE.Matrix4().compose(A.addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new V3(1, 1, 1)) }; };
export const TABLE_Y = .96, WIN = { z0: -.9, z1: .9, y0: .8, y1: 2.7 }, ROOM = { half: 3, h: 3.1, wall: .15 }, STREET_Y = -12;

// ── bucket: merged geometry of one material, vertex colour; world = UV from position (metres / world), else the geometry UVs ──
class Bk {
  constructor(mat, world = 0, cast = true) { this.mat = mat; this.world = world; this.cast = cast; this.L = []; }
  add(geo, m4, col = '#ffffff') {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose(); if (m4) g.applyMatrix4(m4);
    const p = g.attributes.position, n = g.attributes.normal, cnt = p.count, c = typeof col === 'string' ? C(col) : col, o = new THREE.BufferGeometry();
    o.setAttribute('position', p); o.setAttribute('normal', n); let uv = g.attributes.uv;
    if (this.world || !uv) { const a = new Float32Array(cnt * 2), k = this.world || 1;
      for (let i = 0; i < cnt; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        const [u, v] = ax >= ay && ax >= az ? [z, y] : ay >= az ? [x, z] : [x, y]; a[i * 2] = u / k; a[i * 2 + 1] = v / k; }
      uv = new THREE.BufferAttribute(a, 2); }
    o.setAttribute('uv', uv); const ca = new Float32Array(cnt * 3); for (let i = 0; i < cnt; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
    o.setAttribute('color', new THREE.BufferAttribute(ca, 3)); this.L.push(o); return this; }
  mesh() { if (!this.L.length) return null; const m = new THREE.Mesh(mergeGeometries(this.L, false), this.mat); m.castShadow = this.cast; m.receiveShadow = true; return m; }
}

// ── textures ──
// town map on canvas: fields, a canal around the old town, brick blocks, streets, parks, main roads, a cross on the crossroads
function mapTex() {
  return canvasTex(1536, 1072, (g, w, h) => {
    const R = M.rng(4747), cx = w * .5, cy = h * .52, rx = w * .37, ry = h * .4, bricks = ['#c9694c', '#bf5f44', '#d27a5a', '#b9573f'];
    g.fillStyle = '#ece4cc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#bcd69e'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 50 + R() * 120, 35 + R() * 80, R() * 3, 0, 7); g.fill(); }
    const blocks = (x0, x1, y0, y1, dens, pal, light) => { for (let y = y0; y < y1;) { const bh = 34 + R() * 26; for (let x = x0; x < x1;) { const bw = 40 + R() * 46;
      if (R() < dens) { g.fillStyle = R() < .08 ? '#9fcf86' : pal[Math.floor(R() * pal.length)]; g.globalAlpha = light; g.fillRect(x + 4, y + 4, bw - 8, bh - 8); g.globalAlpha = 1; } x += bw; } y += bh; } };
    blocks(0, w, 0, h, .35, ['#d9a58c', '#dcb29c'], .9);                                                       // predmestie
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, -.12, 0, 7); g.clip(); g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, w, h);
    blocks(cx - rx, cx + rx, cy - ry, cy + ry, .96, bricks, 1); g.restore();
    g.strokeStyle = '#6fb2dd'; g.lineWidth = 18; g.beginPath(); g.ellipse(cx, cy, rx + 10, ry + 10, -.12, 0, 7); g.stroke();
    g.lineWidth = 14; g.beginPath(); g.moveTo(0, h * .22); g.bezierCurveTo(w * .2, h * .2, w * .25, h * .35, cx - rx * .9, cy - ry * .4); g.stroke();
    g.beginPath(); g.moveTo(cx + rx * .95, cy + ry * .3); g.bezierCurveTo(w * .85, h * .8, w * .92, h * .85, w, h * .9); g.stroke();
    g.strokeStyle = '#f2cf6e'; g.lineWidth = 12; g.lineCap = 'round';
    for (const [a, b, c, d] of [[0, cy + 6, w, cy - 10], [cx - 4, 0, cx + 8, h], [cx - rx * 1.2, cy - ry * 1.1, cx, cy], [cx, cy, cx + rx * 1.1, cy + ry * 1.25]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    g.strokeStyle = '#d42a2a'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(cx - 22, cy - 22); g.lineTo(cx + 22, cy + 22); g.moveTo(cx + 22, cy - 22); g.lineTo(cx - 22, cy + 22); g.stroke();
    g.fillStyle = '#fbf8f0'; g.fillRect(w - 250, h - 150, 210, 110); g.strokeStyle = '#8a7a66'; g.lineWidth = 3; g.strokeRect(w - 250, h - 150, 210, 110);   // legenda
    g.fillStyle = '#9a8c78'; for (let i = 0; i < 4; i++) g.fillRect(w - 232, h - 130 + i * 22, 120 + R() * 50, 8);
    g.strokeStyle = '#7d6a55'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  });
}
// paper with text lines and a sketch
function docTex() {
  return canvasTex(256, 362, (g, w, h) => { const R = M.rng(77); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d4a66'; g.fillRect(22, 24, 130, 12);
    g.fillStyle = '#9aa0aa'; for (let y = 52; y < 200; y += 12) g.fillRect(22, y, 140 + R() * 70, 4);
    g.strokeStyle = '#5a6a8a'; g.lineWidth = 3; g.strokeRect(30, 215, 196, 118); g.beginPath(); g.moveTo(30, 274); g.lineTo(226, 274); g.moveTo(128, 215); g.lineTo(128, 333); g.stroke();
    g.strokeStyle = '#d42a2a'; g.beginPath(); g.arc(128, 274, 16, 0, 7); g.stroke(); });
}

// interior environment light: warm walls, light ceiling, grey floor, a bright window at +X, the reflection of the sun patch
function roomEnv(ctx) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD);
      vec3 c = mix(vec3(.68, .60, .49), vec3(.88, .82, .72), smoothstep(.1, .8, d.y));
      c = mix(c, vec3(.36, .33, .29), smoothstep(-.05, -.35, d.y));
      float w = smoothstep(.78, .9, d.x) * smoothstep(-.15, .0, d.y) * smoothstep(.6, .45, d.y) * smoothstep(.5, .35, abs(d.z));
      c += vec3(2.2, 2.45, 2.8) * w + vec3(.9, .7, .45) * smoothstep(.75, .95, dot(d, normalize(vec3(-.3, -.8, -.4))));
      gl_FragColor = vec4(c, 1.); }` }));
  const es = new THREE.Scene(); dome.scale.setScalar(50); es.add(dome); return ctx.pmrem.fromScene(es, 0, .1, 100).texture;
}

function mats(ctx) {
  const std = o => new THREE.MeshStandardMaterial(o), N = k => new THREE.Vector2(k, k);
  const plT = M.bake(256, (u, v) => { const n = M.pn(u, v, 5, 3), f = M.pn(u, v, 26, 7), k = .95 + n * .06 + f * .03; return [k, k, k, n * .5 + f * .5]; }, { strength: .7 });
  const flT = M.bake(256, (u, v) => { const n = M.pn(u, v, 4, 11), f = M.pn(u, v, 40, 2), k = .9 + n * .12 + (f - .5) * .1; return [k, k, k * .99, f * .3, .5 + n * .2]; }, { strength: .4, rough: true });
  const brT = M.bake(256, (u, v) => { const r = Math.floor(v * 16), fv = v * 16 - r, bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 4, r);
    const mort = fu < .045 || fv < .11, k = mort ? .93 : .74 + h * .2; return [k, k, k, mort ? .15 : .62, mort ? .95 : .82]; }, { strength: 1.3, rough: true });
  const envIn = roomEnv(ctx), IN = (m, k = 1, vc = true) => { m.envMap = envIn; m.envMapIntensity = k; m.vertexColors = vc; return m; };
  const wood = IN(M.wood({ col: '#c99a62', boards: 4, tile: 2.4, worn: .08, seed: 61, gap: .006 }).clone()), timber = IN(M.timber('#b07a48', { tile: 1.2, worn: .2, seed: 7 }).clone());
  const metal = IN(M.steel(.32).clone());
  return {
    plaster: IN(std({ map: plT.map, normalMap: plT.normalMap, normalScale: N(.5), roughness: .92 })),
    floor: IN(std({ map: flT.map, normalMap: flT.normalMap, roughnessMap: flT.roughnessMap, roughness: 1 }), .9),
    brick: std({ map: brT.map, normalMap: brT.normalMap, roughnessMap: brT.roughnessMap, normalScale: N(.8), vertexColors: true, roughness: 1, envMapIntensity: .6 }),
    wood, timber, metal,
    paint: IN(new THREE.MeshPhysicalMaterial({ roughness: .38, clearcoat: .6, clearcoatRoughness: .18 })), matte: IN(std({ roughness: .85 }), .9),
    paintO: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .6, clearcoatRoughness: .18, envMapIntensity: 1 }),
    matteO: std({ vertexColors: true, roughness: .85, envMapIntensity: .7 }),
    roof: std({ vertexColors: true, roughness: .55, envMapIntensity: .8 }),
    winGlass: std({ vertexColors: true, roughness: .07, metalness: .1, envMapIntensity: 1.7 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.3, 3.0) }),
    bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4) }),
    map: IN(std({ map: mapTex(), roughness: .8 }), .8, false), doc: IN(std({ map: docTex(), roughness: .85 }), .8),
    // window glass: almost clear, casts no shadow, writes no depth (haze and depth of field see the outside)
    glass: ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ envMap: envIn, color: C('#e4f0f6'), roughness: .04, metalness: 0, opacity: .1, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide })),
    ghost: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  };
}

export async function build(ctx, opts = {}) {
  const { ghost = true, outside = true } = opts, K = mats(ctx), grp = new THREE.Group(); grp.name = 'office';
  const B = { pl: new Bk(K.plaster, 2), fl: new Bk(K.floor, 2), wood: new Bk(K.wood, 1), tim: new Bk(K.timber, 1), paintO: new Bk(K.paintO), matteO: new Bk(K.matteO), metal: new Bk(K.metal), paint: new Bk(K.paint), matte: new Bk(K.matte),
    brick: new Bk(K.brick, 1.3), roof: new Bk(K.roof), wg: new Bk(K.winGlass, 0, false), glow: new Bk(K.glow, 0, false), bulb: new Bk(K.bulb, 0, false), doc: new Bk(K.doc) };
  const box = (b, x0, x1, y0, y1, z0, z1, col, r = 0, F = null) => { const m = TR((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    b.add(r ? G.rbox(x1 - x0, y1 - y0, z1 - z0, r) : new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), F ? F.clone().multiply(m) : m, col); };
  const beam = (b, a, c, w, d, col, r = .006, F = null) => { const s = SEG(a, c); b.add(G.rbox(w, s.l, d, r), F ? F.clone().multiply(s.m) : s.m, col); };
  const put = (b, geo, m, col, F = null) => b.add(geo, F ? F.clone().multiply(m) : m, col);
  const { half: A, h: H, wall: T } = ROOM, { z0: WZ0, z1: WZ1, y0: WY0, y1: WY1 } = WIN, WL = '#f0e2cc', SK = '#f3efe8', FR = PAL.frame, R = M.rng(630);

  // ── room: floor, walls (the right one with the window opening), skirting ──
  box(B.fl, -A - T, A + T, -.12, 0, -A - T, A, '#a39b90');
  box(B.pl, -A - T, A + T, 0, H, -A - T, -A, WL); box(B.pl, -A - T, -A, 0, H, -A, A, WL);
  box(B.pl, A, A + T, 0, WY0, -A, A, WL); box(B.pl, A, A + T, WY1, H, -A, A, WL); box(B.pl, A, A + T, WY0, WY1, -A, WZ0, WL); box(B.pl, A, A + T, WY0, WY1, WZ1, A, WL);
  // a camera on the open side (z = +3.4 to +4.2, height 2.0–2.5 m) would see the sky over the walls: a ceiling, and the room continues toward the camera
  // as a corridor (floor, side walls and ceiling to z = +6), so the whole 9:16 frame is room.
  const ZC = 6; box(B.pl, -A - T, A + T, H, H + .12, -A - T, ZC, '#f6f1e8'); box(B.fl, -A - T, A + T, -.12, 0, A, ZC, '#a39b90'); box(B.pl, -A - T, -A, 0, H, A, ZC, WL); box(B.pl, A, A + T, 0, H, A, ZC, WL);
  box(B.paint, -A, -A + .016, 0, .09, A, ZC, SK); box(B.paint, A - .016, A, 0, .09, A, ZC, SK);
  box(B.paint, -A, A, 0, .09, -A, -A + .016, SK); box(B.paint, -A, -A + .016, 0, .09, -A + .016, A, SK); box(B.paint, A - .016, A, 0, .09, -A + .016, A, SK);

  // ── window: white frame with bars (casts shadow), sill, glass (no shadow) ──
  const FX0 = A + .03, FX1 = A + .12, FW = .07;
  box(B.paint, FX0, FX1, WY0, WY0 + FW, WZ0, WZ1, FR); box(B.paint, FX0, FX1, WY1 - FW, WY1, WZ0, WZ1, FR);
  box(B.paint, FX0, FX1, WY0, WY1, WZ0, WZ0 + FW, FR); box(B.paint, FX0, FX1, WY0, WY1, WZ1 - FW, WZ1, FR);
  box(B.paint, FX0, FX1, WY0, WY1, -.035, .035, FR); box(B.paint, FX0, FX1, 2.08, 2.15, WZ0, WZ1, FR);
  box(B.paint, FX0 + .02, FX1 - .02, 1.44, 1.48, WZ0, WZ1, FR);
  box(B.paint, A - .2, A + .05, WY0 - .04, WY0, WZ0 - .1, WZ1 + .1, FR, .01);
  box(B.paint, A + .12, A + .26, WY0 - .07, WY0 - .02, WZ0 - .06, WZ1 + .06, '#d6d2ca', .01);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WZ1 - WZ0, WY1 - WY0), K.glass); glass.position.set((FX0 + FX1) / 2, (WY0 + WY1) / 2, 0); glass.rotation.y = -PI / 2;
  glass.castShadow = glass.receiveShadow = false; glass.renderOrder = 2; grp.add(glass);

  // ── ceiling light on wires near the back wall ──
  const LZ = -2.4, LY = 2.8;
  box(B.paint, -.72, .72, LY, LY + .07, LZ - .1, LZ + .1, '#e6e6e2', .015); box(B.glow, -.68, .68, LY - .01, LY + .002, LZ - .075, LZ + .075);
  for (const x of [-.55, .55]) put(B.metal, new THREE.CylinderGeometry(.003, .003, H - LY - .07, 6), TR(x, (LY + .07 + H) / 2, LZ));

  // ── DRAFTING TABLE: top 2.3 × 2.3, y = 0.96; two stands (foot, slanted legs, steel column with a knob, tilt arc), a cross beam ──
  const TT = TABLE_Y, LEG = '#f2e2d2';
  box(B.wood, -1.15, 1.15, TT - .05, TT, -1.15, 1.15, '#ffffff', .012);
  box(B.wood, -1.12, 1.12, TT - .05, TT + .025, 1.15, 1.19, '#d8b48e', .008);
  for (const s of [-1, 1]) { box(B.tim, -1, 1, .84, TT - .05, s * .95 - .03, s * .95 + .03, LEG); box(B.tim, s * .95 - .03, s * .95 + .03, .84, TT - .05, -.92, .92, LEG); }
  for (const s of [-1, 1]) { const x = s * .85;
    box(B.tim, x - .05, x + .05, 0, .09, -.78, .78, LEG, .012); for (const z of [-.72, .72]) box(B.matte, x - .05, x + .05, -.001, .012, z - .05, z + .05, '#2a2a2c');
    beam(B.tim, [x, .08, -.64], [x, .8, -.2], .085, .085, LEG); beam(B.tim, [x, .08, .64], [x, .8, .2], .085, .085, LEG);
    box(B.tim, x - .05, x + .05, .76, .84, -.44, .44, LEG, .01);
    put(B.metal, new THREE.CylinderGeometry(.035, .035, .44, 18), TR(x, .56, 0)); put(B.metal, new THREE.CylinderGeometry(.055, .055, .08, 18), TR(x, .4, 0));
    put(B.paint, new THREE.CylinderGeometry(.012, .012, .12, 10), TR(x + s * .08, .62, 0, 0, 0, PI / 2), '#2a2b2e'); put(B.paint, new THREE.SphereGeometry(.04, 18, 12), TR(x + s * .15, .62, 0), '#18191c');
    put(B.metal, new THREE.TorusGeometry(.26, .012, 8, 28, PI), TR(x + s * .065, .84, 0, PI, PI / 2, 0)); }
  box(B.tim, -.8, .8, .32, .42, -.05, .05, LEG, .01);
  box(B.matte, -1.1, 1.1, TT, TT + .006, -1.1, 1.1, '#c6cf9c');
  box(B.metal, -.95, .05, TT, TT + .004, 1.112, 1.146, '#ffffff', .002);

  // ── TOWN MAP on the back wall (wooden frame, canvas) ──
  const MX = 1.0, MY = 1.95, MW = 2.1, MH = 1.5, MF = .07, MZ = -A;
  box(B.wood, MX - MW / 2, MX + MW / 2, MY + MH / 2 - MF, MY + MH / 2, MZ, MZ + .045, '#8a5a38', .008); box(B.wood, MX - MW / 2, MX + MW / 2, MY - MH / 2, MY - MH / 2 + MF, MZ, MZ + .045, '#8a5a38', .008);
  box(B.wood, MX - MW / 2, MX - MW / 2 + MF, MY - MH / 2, MY + MH / 2, MZ, MZ + .045, '#8a5a38', .008); box(B.wood, MX + MW / 2 - MF, MX + MW / 2, MY - MH / 2, MY + MH / 2, MZ, MZ + .045, '#8a5a38', .008);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(MW - 2 * MF + .01, MH - 2 * MF + .01), K.map); map.position.set(MX, MY, MZ + .02); map.receiveShadow = true; grp.add(map);

  // ── SHELVES on the left wall with binders in saturated colours, drawing rolls on top ──
  const Z_MIN_LOCAL = -2.3, Z_MAX_LOCAL = -.4, SD = .32, BC = ['#d3262c', '#f2c12e', '#2e9a4a', '#2563c9', '#26272b', '#f07a1a', '#d3262c', '#2563c9'];
  for (const y of [1.0, 1.45, 1.9, 2.35]) { box(B.wood, -A, -A + SD, y - .025, y, Z_MIN_LOCAL, Z_MAX_LOCAL, '#e9d3b4', .006);
    for (const z of [Z_MIN_LOCAL + .16, Z_MAX_LOCAL - .16]) box(B.metal, -A, -A + .22, y - .15, y - .025, z - .008, z + .008, '#bbbbbb'); }
  for (const y of [1.0, 1.45, 1.9]) { let z = Z_MIN_LOCAL + .03;
    while (z < Z_MAX_LOCAL - .1) { const w = .072 + R() * .014, hb = .3 + R() * .025, col = BC[Math.floor(R() * BC.length)], zc = z + w / 2, xs = -A + .3;
      box(B.paint, -A + .02, xs, y, y + hb, z, z + w, col, .006);
      box(B.matte, xs, xs + .002, y + hb * .5, y + hb * .82, zc - w * .32, zc + w * .32, '#f4f1ea');
      put(B.matte, new THREE.CylinderGeometry(.013, .013, .004, 14), TR(xs + .001, y + hb * .25, zc, 0, 0, PI / 2), '#141416');
      z += w + .004 + (R() < .1 ? .06 : 0); } }
  for (let i = 0; i < 5; i++) put(B.matte, new THREE.CylinderGeometry(.035, .035, .62, 16), TR(-A + .06 + (i % 3) * .07, 2.35 + .035 + (i > 2 ? .06 : 0), -1.75 + i * .02, PI / 2, 0, 0), i % 2 ? '#f1ece0' : '#dfe8ef');
  box(B.matte, -A + .02, -A + .3, 2.35, 2.6, -1.05, -.5, '#8f6a48', .01);

  // ── DESK in the back left corner: top, drawer unit, metal legs; lamp, mug with pencils, papers ──
  const DX0 = -2.95, DX1 = -1.55, DZ0 = -A, DZ1 = -2.35, DY = .76;
  box(B.wood, DX0, DX1, DY - .035, DY, DZ0, DZ1, '#fff1e0', .01);
  box(B.wood, DX1 - .46, DX1 - .03, .04, DY - .035, DZ0 + .02, DZ1 - .03, '#e6c8a6', .01);
  for (const [y0, y1] of [[.06, .38], [.4, .56], [.58, .7]]) { box(B.wood, DX1 - .45, DX1 - .04, y0, y1, DZ1 - .03, DZ1 - .01, '#d6b088', .006);
    box(B.metal, DX1 - .32, DX1 - .17, (y0 + y1) / 2 - .008, (y0 + y1) / 2 + .008, DZ1 - .01, DZ1 + .015, '#dddddd', .004); }
  for (const z of [DZ0 + .05, DZ1 - .05]) box(B.paint, DX0 + .03, DX0 + .07, 0, DY - .035, z - .02, z + .02, '#8c9096', .006);
  const LC = '#c7ccd2', lx = -2.72, lz = -2.84;
  put(B.paint, new THREE.CylinderGeometry(.075, .085, .025, 28), TR(lx, DY + .0125, lz), LC);
  beam(B.paint, [lx, DY + .02, lz], [lx + .08, DY + .4, lz + .08], .018, .018, LC); beam(B.paint, [lx + .08, DY + .4, lz + .08], [lx + .3, DY + .47, lz + .26], .016, .016, LC);
  const head = TR(lx + .32, DY + .44, lz + .28, -.55, 0, .25);
  put(B.paint, G.lathe([[.001, .03], [.032, .03], [.04, 0], [.095, -.14], [.088, -.14], [.034, -.006], [.001, .022]], 32), head, LC);
  put(B.bulb, new THREE.SphereGeometry(.03, 16, 10), head.clone().multiply(TR(0, -.04, 0)));
  const mx0 = -2.2, mz0 = -2.8;
  put(B.paint, G.lathe([[.001, 0], [.042, 0], [.046, .006], [.047, .105], [.042, .105], [.04, .01], [.001, .01]], 28), TR(mx0, DY, mz0), '#f4f2ee');
  put(B.paint, new THREE.TorusGeometry(.027, .007, 8, 18, PI), TR(mx0 + .046, DY + .055, mz0, 0, 0, -PI / 2), '#f4f2ee');
  ['#f2c12e', '#d3262c', '#2563c9', '#2e9a4a', '#f2c12e', '#f07a1a'].forEach((col, i) => { const a = i / 6 * PI * 2, tx = Math.cos(a) * .12, tz = Math.sin(a) * .12;
    const m = TR(mx0 + Math.sin(a) * .015, DY + .1, mz0 + Math.cos(a) * .015, tz, 0, -tx);
    put(B.paint, new THREE.CylinderGeometry(.0038, .0038, .18, 6), m, col); put(B.wood, new THREE.ConeGeometry(.0038, .02, 6), m.clone().multiply(TR(0, .1, 0)), '#e8c9a0'); });
  for (const [x, z, ry, y] of [[-2.45, -2.62, .25, 0], [-2.38, -2.66, -.15, .0016], [-1.9, -2.62, .5, 0]]) put(B.doc, new THREE.BoxGeometry(.21, .0015, .297), TR(x, DY + .001 + y, z, 0, ry, 0));
  for (const [x, z, ry] of [[-.6, 1.75, .5], [1.75, 1.6, -.7], [1.55, -1.95, .3]]) put(B.doc, new THREE.BoxGeometry(.21, .0015, .297), TR(x, .001, z, 0, ry, 0));

  // ── office chair in front of the desk (turned to it) ──
  const ch = TR(-2.2, 0, -1.72, 0, PI + .4, 0), DK = '#1d1e21', FAB = '#6c7480';
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2;
    put(B.paint, G.rbox(.05, .035, .3, .012), TR(Math.sin(a) * .15, .085, Math.cos(a) * .15, 0, a, 0), DK, ch); put(B.paint, new THREE.SphereGeometry(.03, 12, 8), TR(Math.sin(a) * .29, .03, Math.cos(a) * .29), '#111113', ch); }
  put(B.paint, new THREE.CylinderGeometry(.05, .055, .1, 18), TR(0, .14, 0), DK, ch); put(B.metal, new THREE.CylinderGeometry(.024, .024, .26, 14), TR(0, .3, 0), '#ffffff', ch);
  put(B.matte, G.rbox(.5, .08, .48, .035), TR(0, .46, .02), FAB, ch); put(B.paint, G.rbox(.05, .32, .04, .01), TR(0, .58, -.25, -.1, 0, 0), DK, ch);
  put(B.matte, G.rbox(.46, .52, .07, .035), TR(0, .86, -.28, -.12, 0, 0), FAB, ch);
  for (const s of [-1, 1]) { put(B.paint, G.rbox(.035, .2, .035, .008), TR(s * .24, .58, .0), DK, ch); put(B.paint, G.rbox(.06, .03, .26, .012), TR(s * .24, .69, .02), DK, ch); }

  // ── bin by the desk, traffic cone in the back right corner ──
  put(B.matte, G.lathe([[.001, .004], [.13, .004], [.152, .33], [.144, .33], [.124, .016], [.001, .016]], 32), TR(-1.3, 0, -2.72), '#3e4b5e');
  for (const [x, z, y] of [[-1.33, -2.7, .3], [-1.25, -2.76, .31], [-1.29, -2.66, .33]]) put(B.matte, new THREE.IcosahedronGeometry(.05, 1), TR(x, y, z), '#f1efe9');
  const CX = 2.5, CZ = -2.5, OR = '#ff6a12', rC = y => .165 - (y - .035) / .685 * .13;
  box(B.paint, CX - .19, CX + .19, 0, .035, CZ - .19, CZ + .19, '#e2541a', .012);
  for (const [y0, y1, col] of [[.035, .3, OR], [.3, .39, '#f4f4f0'], [.39, .5, OR], [.5, .57, '#f4f4f0'], [.57, .72, OR]]) put(B.paint, G.lathe([[rC(y0), y0], [rC(y1), y1]], 36), TR(CX, 0, CZ), col);
  put(B.paint, G.lathe([[rC(.72), .72], [.001, .726]], 36), TR(CX, 0, CZ), OR);

  // ── OUTSIDE (x > 3): a street along +X, brick gabled houses facing the sun (+Z), a park on the sun side, a bell tower over the roofs ──
  if (outside) buildOutside({ ...B, paint: B.paintO, matte: B.matteO }, box, beam, put);

  for (const b of Object.values(B)) { const m = b.mesh(); if (m) grp.add(m); }
  // ghosts: the ceiling and the wall z = +3 cast shadow but are not drawn (the sun enters through the window only)
  if (ghost) for (const [w, h, d, x, y, z] of [[2 * A + .8, .25, 2 * A + .8, 0, H + .125, 0], [2 * A + .8, H + .3, .25, 0, (H + .3) / 2, A + .125]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), K.ghost); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = false; m.name = 'ghost'; grp.add(m); }

  // optional: the town crossroads as a model on the table (1:85), east arm toward the open side (+Z)
  let model = null;
  if (opts.model) { const { assemble } = await import('./town_square_demo.js'), T = await assemble(ctx, { outer: false, vehicles: opts.vehicles || null }), mg = new THREE.Group(); mg.name = 'townModel';
    mg.position.set(0, TT + .009, 0); mg.scale.setScalar(1 / 85); mg.rotation.y = -PI / 2; mg.add(T.group); T.group.position.set(0, 0, 0); T.group.rotation.y = 0; grp.add(mg);
    T.group.traverse(o => { if (o.isLight) o.visible = false; }); model = { group: mg, set: s => { grp.updateMatrixWorld(true); T.set(s); } }; }
  const O = opts.origin || TK.OFFICE_ORIGIN, ROT = opts.rot || 0; grp.position.set(O[0], O[1], O[2]); grp.rotation.y = ROT; grp.updateMatrixWorld(true);
  if (opts.add !== false) ctx.scene.add(grp);
  if (model) model.set({ after: 0 });
  const W = v => { const p = v.clone().applyMatrix4(grp.matrixWorld); return [p.x, p.y, p.z]; };
  const anchors = { tableTop: W(new V3(0, TT, 0)), window: W(new V3(A, (WY0 + WY1) / 2, (WZ0 + WZ1) / 2)), map: W(new V3(MX, MY, MZ + .02)) };
  const cams = {}; for (const [k, c] of Object.entries(CAMS)) cams[k] = [...W(new V3(c[0], c[1], c[2])), ...W(new V3(c[3], c[4], c[5])), c[6]];
  return { group: grp, anchors, cams, model, set({ t = 0 } = {}) {} };
}

// local cameras [x, y, z, tx, ty, tz, fov]: main (from the open side over the table to the map), high (from the corridor under the ceiling), from the window side, the table (model) close
export const CAMS = { main: [-2.4, 1.78, 3.5, .1, 1.08, .3, 50], high: [2.5, 2.85, 5.6, -.6, .8, -1.2, 58], window: [2.4, 1.6, 2.5, -2, 1.4, -2, 60], table: [1.5, 1.75, 2.6, -.1, 1.0, -.2, 42] };

// ── outside: a house in frame F (local x along the facade 0 … w, y from the street, z = facade normal, facade at z = 0) ──
function buildOutside(B, box, beam, put) {
  const Y0 = STREET_Y, FR = PAL.frame, R = M.rng(6301), bc = h => C(h).multiplyScalar(1.22);
  box(B.brick, 3, 3.3, Y0, -.12, -9, 9, bc('#a8573c'));
  box(B.matte, 3.3, 70, Y0 - .3, Y0, -40, 40, '#8b8278');
  box(B.matte, 3.3, 70, Y0, Y0 + .01, -4, 2.5, PAL.asphalt); box(B.brick, 3.3, 70, Y0, Y0 + .12, -6.5, -4, bc('#b88c74'));
  box(B.paint, 3.3, 70, Y0, Y0 + .13, 2.5, 2.7, PAL.curb); box(B.matte, 3.3, 70, Y0, Y0 + .06, 2.7, 40, PAL.grass);
  for (const [x, z, s] of [[8, 6.5, 1], [17, 8, 1.15], [27, 6.8, .95], [36, 9, 1.1]]) {
    put(B.matte, new THREE.CylinderGeometry(.14 * s, .2 * s, 3.2 * s, 10), TR(x, Y0 + 1.6 * s, z), '#5a4a3c');
    put(B.matte, new THREE.SphereGeometry(2.1 * s, 20, 14), TR(x, Y0 + 4.4 * s, z, 0, 0, 0).multiply(new THREE.Matrix4().makeScale(1, .9, 1)), PAL.grassD); }
  const house = (F, w, nF, gable, ci, slate) => {
    const H = 3.4 + (nF - 1) * 2.8, D = 10, Rr = w * .56, col = bc(PAL.houseBrick[ci]), rc = slate ? PAL.roofSlate : PAL.roofTile;
    box(B.brick, 0, w, 0, H, -D, 0, col, 0, F);
    const sh = new THREE.Shape(), k = 3, dx = w / 7;
    if (gable === 'step') { sh.moveTo(0, 0); for (let i = 0; i <= k; i++) { const hs = Rr * (i + 1) / (k + 1); sh.lineTo(i * dx, hs); sh.lineTo(i < k ? (i + 1) * dx : w - k * dx, hs); }
      for (let i = k; i >= 0; i--) { const hs = Rr * (i + 1) / (k + 1); if (i < k) sh.lineTo(w - i * dx, hs); if (i) sh.lineTo(w - i * dx, Rr * i / (k + 1)); } sh.lineTo(w, 0); }
    else { sh.moveTo(0, 0); sh.lineTo(w, 0); sh.lineTo(w / 2, Rr); }
    sh.closePath(); put(B.brick, new THREE.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: false }), TR(0, H, -.35), col, F);
    const th = Math.atan2(Rr, w / 2), Ls = Math.hypot(w / 2, Rr) + .25, zr = -(D + .35) / 2 - .1;
    for (const s of [-1, 1]) put(B.roof, new THREE.BoxGeometry(Ls, .14, D - .3), TR(w / 2 + s * (w / 4 + .04) + s * .05 * Math.sin(th), H + Rr / 2 - .12, zr, 0, 0, -s * th), rc, F);
    box(B.paint, -.02, w + .02, H - .14, H + .04, 0, .12, FR, 0, F);
    if (gable === 'tri') for (const s of [-1, 1]) beam(B.paint, [w / 2 - s * w / 2, H, .06], [w / 2, H + Rr, .06], .12, .12, FR, .01, F);
    const win = (cx, y0, ww, wh) => { const x0 = cx - ww / 2, x1 = cx + ww / 2, y1 = y0 + wh, f = .07;
      box(B.wg, x0, x1, y0, y1, -.06, .01, '#2a3540', 0, F);
      for (const [a, b, c, d] of [[x0 - f, x1 + f, y0 - f, y0], [x0 - f, x1 + f, y1, y1 + f], [x0 - f, x0, y0, y1], [x1, x1 + f, y0, y1]]) box(B.paint, a, b, c, d, -.02, .06, FR, 0, F);
      box(B.paint, cx - .025, cx + .025, y0, y1, -.02, .04, FR, 0, F); box(B.paint, x0, x1, y0 + wh * .62, y0 + wh * .62 + .05, -.02, .04, FR, 0, F); };
    const door = w * (R() < .5 ? .22 : .78);
    box(B.paint, door - .5, door + .5, 0, 2.4, -.04, .03, PAL.door, 0, F); box(B.paint, door - .58, door + .58, 2.4, 2.52, -.02, .07, FR, 0, F);
    win(door < w / 2 ? w * .66 : w * .34, 1.0, w * .42, 1.9);
    const nw = w > 5.3 ? 3 : 2;
    for (let f = 1; f < nF; f++) for (let i = 0; i < nw; i++) win(w * (i + .5) / nw, 3.4 + (f - 1) * 2.8 + .75, .95, 1.55);
    win(w / 2, H + .45, .85, 1.25);
  };
  let x = 4.2, ci = -1, gi = 0;
  while (x < 46) { const w = 4.6 + R() * 1.5; let c; do c = Math.floor(R() * 5); while (c === ci); ci = c;
    house(TR(x, Y0, -6.5), w, R() < .45 ? 4 : 3, gi++ % 2 ? 'tri' : 'step', ci, R() < .4); x += w; }
  let z = -16;
  while (z < 16) { const w = 4.8 + R() * 1.4; let c; do c = Math.floor(R() * 5); while (c === ci); ci = c;
    house(TR(47, Y0, z, 0, -PI / 2, 0), w, R() < .5 ? 4 : 3, gi++ % 2 ? 'tri' : 'step', ci, R() < .4); z += w; }

  // bell tower: a slim white tower behind row A (axis x = 30, z = −19), clocks, belfry with arches, lantern, copper spire
  const tx = 30, tz = -19, TW = '#f4f1ea', sh0 = Y0, sh1 = 2.2;
  box(B.matte, tx - 1.25, tx + 1.25, sh0, sh1, tz - 1.25, tz + 1.25, PAL.tower);
  for (const y of [sh1 - .25, sh1 + 2.6]) box(B.paint, tx - 1.42, tx + 1.42, y, y + .25, tz - 1.42, tz + 1.42, TW, .02);
  box(B.matte, tx - 1.1, tx + 1.1, sh1, sh1 + 2.6, tz - 1.1, tz + 1.1, PAL.tower);
  for (let s = 0; s < 4; s++) { const a = s * PI / 2, F = TR(tx, 0, tz, 0, a, 0);
    box(B.wg, -.42, .42, sh1 + .45, sh1 + 2.0, 1.06, 1.12, '#262b33', 0, F); put(B.wg, new THREE.CylinderGeometry(.42, .42, .06, 24), TR(0, sh1 + 2.0, 1.09, PI / 2, 0, 0), '#262b33', F);
    put(B.paint, new THREE.CylinderGeometry(.62, .62, .06, 32), TR(0, sh1 - 1.3, 1.27, PI / 2, 0, 0), '#f8f6f0', F);                       // hodiny
    put(B.paint, new THREE.TorusGeometry(.62, .05, 8, 32), TR(0, sh1 - 1.3, 1.29), '#c9a24a', F);
    box(B.paint, -.025, .025, sh1 - 1.3, sh1 - .88, 1.3, 1.32, '#18191c', 0, F); box(B.paint, -.025, .3, sh1 - 1.33, sh1 - 1.27, 1.3, 1.32, '#18191c', 0, F); }
  put(B.matte, new THREE.CylinderGeometry(.85, .95, 1.6, 8), TR(tx, sh1 + 2.85 + .8, tz), PAL.tower);
  put(B.roof, new THREE.ConeGeometry(1.05, 3.6, 8), TR(tx, sh1 + 4.45 + 1.8, tz), PAL.copper);
  put(B.paint, new THREE.SphereGeometry(.14, 12, 8), TR(tx, sh1 + 8.1, tz), '#d9b45a');
}

// demo ?m=sets/town_office: the room at OFFICE_ORIGIN in town_office light with the town model on the table (?model=0 without it).
//   views: 0 main · 1 high · 2 from the window side · 3 the table with the model. ?view=<index> pins one view.
export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_office']);
  const o = await build(ctx, { model: ctx.Q.get('model') !== '0' }), names = Object.keys(CAMS), pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { const c = o.cams[names[pin != null ? +pin : Math.min(names.length - 1, Math.max(0, Math.floor(t + 1e-6)))]];
    ctx.setState('town_office', false, true); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); } };
}
