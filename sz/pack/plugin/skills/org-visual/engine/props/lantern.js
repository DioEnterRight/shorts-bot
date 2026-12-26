// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/lantern.js: LANTERNS of the fort cluster: a wall lantern on a wrought bracket and a brass hand lantern, each with its point light and glow.
// Units: metres, Y up. Nothing is added to the scene by itself.
// wallLantern(ctx, { shadow = false, I = 1.8, dist = 0, decay = 2 }) -> { group, light, lan, set(k, flicker = 1) }: black wrought bracket (wall plate, arm, strut, hook) + square hanging lantern
//   with warm glass, point light and glow. Group origin = point on the wall at arm height; +X = from the wall into the room. set(k) = light 0..1.3 (use the state's L.STATES[...].lamps).
// handLantern(ctx, { I = 2.2 }) -> { group, light, set(k) }: round brass hand lantern (base, glass cylinder with 4 bars, pierced dome, ring); stands on y = 0, height 0.36 m.
// additive(material): additive blending that keeps the target alpha (the scene alpha is the puppet mask). Used by the beams and glows of the cluster.
// Light state: any interior state of the cluster (fort_tunnel, fort_barracks...). Demo: ?m=props/lantern (4 views in the fort tunnel, see demo below).
// Example: const l = wallLantern(ctx, { I: 2 }); l.group.position.set(-1.99, 2.28, 3); group.add(l.group); l.set(1);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import { PAL } from '../sets/fort_layout.js';

const PI = Math.PI;
export const additive = m => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
const clean = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(clean), false);
const box = (sx, sy, zParam, x, y, z, r = .006) => new RoundedBoxGeometry(sx, sy, zParam, 2, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);

let _m = null;
function mats() {
  if (_m) return _m;
  const glow = util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.25, 'rgba(255,170,90,.55)'); gr.addColorStop(.6, 'rgba(255,130,50,.16)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const pane = util.canvasTex(64, 96, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * .58, 2, w / 2, h * .55, h * .62); gr.addColorStop(0, '#fff4cf'); gr.addColorStop(.35, '#ffcf7a'); gr.addColorStop(1, '#f08a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  _m = {
    iron: new THREE.MeshStandardMaterial({ color: '#111116', roughness: .72, metalness: .2 }),   // dark wrought iron: the lantern lights it from close by; a lighter colour reads as rusty wood
    brass: new THREE.MeshStandardMaterial({ color: PAL.brass, roughness: .42, metalness: .8 }),
    brassDark: new THREE.MeshStandardMaterial({ color: PAL.brassDark, roughness: .5, metalness: .7 }),
    glowTex: glow, paneTex: pane,
  };
  return _m;
}
const paneMat = () => new THREE.MeshBasicMaterial({ map: mats().paneTex, color: new THREE.Color(2.2, 2.0, 1.7) });
const flameMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.2, 2.6) });
const halo = (size, a = .5) => { const s = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: mats().glowTex, color: new THREE.Color(1, .62, .30), opacity: a, depthTest: true }))); s.scale.setScalar(size); s.renderOrder = 5; return s; };

export function wallLantern(ctx, { shadow = false, I = 1.8, dist = 0, decay = 2 } = {}) {
  const m = mats(), G = new THREE.Group(); G.name = 'wallLantern';
  // bracket: wall plate, arm, strut, hook
  const arm = .50, parts = [box(.03, .50, .075, .015, -.12, 0, .008), box(arm, .034, .034, arm / 2, .10, 0, .008)];
  const br = box(.46, .028, .028, 0, 0, 0, .006); br.rotateZ(Math.atan2(.36, .30)); br.translate(.16, -.09, 0); parts.push(br);
  parts.push(new THREE.TorusGeometry(.036, .011, 8, 20, PI * 1.25).rotateZ(PI * .9).translate(arm - .03, .06, 0));
  for (const y of [.07, -.31]) parts.push(new THREE.SphereGeometry(.016, 8, 5).translate(.034, y, 0));
  G.add(new THREE.Mesh(merge(parts), m.iron));
  // lantern: ring, roof (pyramid), top and bottom plate, 4 posts, glass
  const LX = arm - .03, LY = -.27, lan = new THREE.Group(); lan.position.set(LX, LY, 0); G.add(lan);
  const fr = [new THREE.TorusGeometry(.034, .008, 8, 20).translate(0, .255, 0), new THREE.ConeGeometry(.155, .10, 4).rotateY(PI / 4).translate(0, .185, 0), box(.045, .03, .045, 0, .235, 0, .01),
    box(.215, .022, .215, 0, .128, 0, .006), box(.20, .028, .20, 0, -.142, 0, .008), box(.11, .02, .11, 0, -.165, 0, .006)];
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) fr.push(box(.018, .26, .018, sx * .088, -.007, zParam * .088, .004));
  for (const sx of [-1, 1]) { fr.push(box(.012, .012, .176, sx * .088, -.01, 0, .003)); fr.push(box(.176, .012, .012, 0, -.01, sx * .088, .003)); }
  lan.add(new THREE.Mesh(merge(fr), m.iron));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(.166, .25, .166), paneMat()); glass.position.y = -.007; lan.add(glass);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8).scale(1, 1.7, 1), flameMat()); flame.position.y = -.03; flame.visible = false; lan.add(flame);
  const h1 = halo(1.25, .42); h1.position.set(LX, LY, 0); G.add(h1);
  const light = new THREE.PointLight(new THREE.Color(1, .66, .36), I, dist, decay); light.position.set(LX, LY - .02, 0); G.add(light);
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .03; light.shadow.camera.near = .22; light.shadow.camera.far = 14; light.shadow.radius = 5; }
  G.traverse(o => { if (o.isMesh && o.material !== glass.material) { o.castShadow = false; o.receiveShadow = true; } });
  const base = glass.material.color.clone();
  return { group: G, light, lan, set(k, flick = 1) { light.intensity = I * k * flick; glass.material.color.copy(base).multiplyScalar(.25 + .75 * Math.min(k, 1.2) * flick); h1.material.opacity = .42 * Math.min(k, 1.3) * flick; } };
}

export function handLantern(ctx, { I = 2.2 } = {}) {
  const m = mats(), G = new THREE.Group(); G.name = 'handLantern';
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 28);
  const base = [lathe([[0, 0], [.082, 0], [.086, .012], [.086, .04], [.074, .052], [.066, .058], [.066, .075], [0, .075]])];
  const cap = [lathe([[.072, .245], [.076, .252], [.076, .262], [.066, .285], [.046, .305], [.022, .316], [.018, .335], [0, .335]]), new THREE.TorusGeometry(.036, .0075, 8, 24).translate(0, .37, 0)];
  const bars = []; for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; bars.push(new THREE.CylinderGeometry(.0045, .0045, .18, 6).translate(Math.cos(a) * .068, .16, Math.sin(a) * .068)); }
  G.add(new THREE.Mesh(merge(base), m.brass), new THREE.Mesh(merge(cap), m.brassDark), new THREE.Mesh(merge(bars), m.iron));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(.058, .058, .175, 24, 1, true), paneMat()); glass.position.y = .16; G.add(glass);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 8).scale(1, 1.8, 1), flameMat()); flame.position.y = .15; flame.visible = false; G.add(flame);
  const h1 = halo(.85, .4); h1.position.y = .16; G.add(h1);
  const light = new THREE.PointLight(new THREE.Color(1, .62, .32), I, 0, 1.5); light.position.y = .17; G.add(light);
  G.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  const c0 = glass.material.color.clone();
  return { group: G, light, set(k) { light.intensity = I * k; glass.material.color.copy(c0).multiplyScalar(.25 + .75 * Math.min(k, 1.2)); h1.material.opacity = .4 * Math.min(k, 1.3); } };
}

// demo: the lanterns in the fort tunnel (sets/fort_tunnel.js): view 0 wall lantern close, 1 hand lantern on the floor, 2 the row of lanterns down the tunnel, 3 the same lanterns at night (fort_tunnel_night) (?view=0..3 pins one)
export async function demo(ctx) {
  const T = await (await import('../sets/fort_tunnel.js')).build(ctx, { extra: true }), W = p => T.at(...p).toArray(), pin = ctx.Q.has('view') ? +ctx.Q.get('view') : -1;
  const hand = { lantern: { pos: [.55, 0, 2.1], rot: [0, .5, 0], k: 1 } };
  const views = [{ cam: [[-.35, 1.75, 2.55], [-1.5, 1.95, 1.25], 36] }, { cam: [[.05, .8, 3.25], [.55, .22, 2.1], 34], set: hand }, { cam: [[0, 1.6, 1.3], [0, 2.1, 18], 50] }, { cam: [[.4, 1.6, 6.2], [-1.2, 1.9, 1.5], 46], st: 'fort_tunnel_night', set: hand }];
  return { dur: views.length, update(t) { const v = views[pin >= 0 ? pin : Math.min(views.length - 1, Math.floor(t + 1e-6))]; ctx.setState(v.st || 'fort_tunnel'); T.set(v.set || {}); T.update(t);
    ctx.setCam(W(v.cam[0]), W(v.cam[1]), v.cam[2]); } };
}
