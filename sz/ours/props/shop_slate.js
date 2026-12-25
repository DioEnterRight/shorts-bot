// props/shop_slate.js (Cons & Coins, on the Segment Zero engine): a shop's writing slate, blank: a dark slate with old chalk dust in a worn brick-red painted wooden frame with an arched top, a hand slot under the
// arch, a fold-out leg behind, and a stick of chalk on a string. No lettering, no picture. 1.3x real size (SZ rule for held things).
// Frame: metres, Y up, origin = the grip on the bar over the hand slot, the board across the closed fist (plane Z-Y), its face toward -X (the viewer, when a person walks past). Set down, it stands on its lower rail and the leg.
//   build(ctx) → { group, grips, opens, set({ leg: 0..1 }) }: the leg folded flat (0), standing (.5, as built), wide (1)
//   A film writes on it with its own texture: K.face is the slate's mesh.
// demo(ctx): ?m=props/shop_slate.
import * as M from '../kit/mat.js';
import { V, part, sheet } from './bazaar_bits.js';
import { chalkGeo } from './chalk_stick.js';
const { THREE } = M, HW = .155, BOT = -.315, SH = -.082, SLOT = .062;
export function build() {
  const group = new THREE.Group(); group.name = 'slate'; const handle = new THREE.Group(); handle.name = 'handle'; const body = new THREE.Group(); body.name = 'slate board'; group.add(handle, body); for (const g of [handle, body]) g.position.set(.0145, -.0085, 0);   // the handle lies 1.4 cm behind the middle of the palm (+X, away from the viewer), so the closed fist covers it
  const paint = M.memo('slatepaint', () => { const p = M.rgb('#8c3d24'), w = M.rgb('#c79a62'), t = M.bake(512, (u, v) => { const n = M.pn(u, v, 5, 3), g = M.pn(u * .2, v, 60, 9), chip = M.pn(u, v, 17, 11), k = .88 + .2 * n + .06 * (g - .5), bare = chip > .69; const c = bare ? M.mul(w, .8 + .3 * g) : M.mul(p, k); return [c[0], c[1], c[2], bare ? .2 : .6 + .2 * g, bare ? .85 : .52]; }, { strength: .7, rep: [3, 3], rough: true }); return new THREE.MeshStandardMaterial({ ...t, roughness: 1 }); }), raw = M.wood({ col: '#a97b48', boards: 2, tile: .3, worn: .4, seed: 3 });
  // the frame: arched top, the slot, the window for the slate; the bar over the slot is a piece of its own, because the hand closes on it
  const arch = (x) => .014 - .062 * (Math.abs(x) / HW) ** 2.2, out = new THREE.Shape(); out.moveTo(-HW, BOT + .01); out.quadraticCurveTo(-HW, BOT, -HW + .01, BOT); out.lineTo(HW - .01, BOT); out.quadraticCurveTo(HW, BOT, HW, BOT + .01); out.lineTo(HW, arch(HW));
  for (let i = 1; i <= 10; i++) { const x = HW - (HW - SLOT) * i / 10; out.lineTo(x, arch(x)); } out.lineTo(SLOT, -.013); out.quadraticCurveTo(SLOT + .006, -.034, SLOT - .008, -.05); out.lineTo(-SLOT + .008, -.05); out.quadraticCurveTo(-SLOT - .006, -.034, -SLOT, -.013); out.lineTo(-SLOT, arch(SLOT));
  for (let i = 1; i <= 10; i++) { const x = -SLOT - (HW - SLOT) * i / 10; out.lineTo(x, arch(x)); } out.closePath();
  const win = new THREE.Path(), a = HW - .024, r = .006; win.moveTo(-a + r, SH); win.lineTo(a - r, SH); win.quadraticCurveTo(a, SH, a, SH - r); win.lineTo(a, BOT + .024 + r); win.quadraticCurveTo(a, BOT + .024, a - r, BOT + .024); win.lineTo(-a + r, BOT + .024); win.quadraticCurveTo(-a, BOT + .024, -a, BOT + .024 + r); win.lineTo(-a, SH - r); win.quadraticCurveTo(-a, SH, -a + r, SH); out.holes.push(win);
  const bar = new THREE.Shape(); bar.moveTo(-SLOT, -.013); bar.lineTo(SLOT, -.013); bar.lineTo(SLOT, arch(SLOT)); for (let i = 1; i <= 12; i++) { const x = SLOT - 2 * SLOT * i / 12; bar.lineTo(x, arch(x)); } bar.closePath();
  const ext = (s, d, b = .0035) => new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -d / 2 + b).rotateY(-Math.PI / 2);   // the face toward -X
  part(body, ext(out, .024), paint, .0032); part(handle, ext(bar, .024, .006), paint, .0032);
  // the slate with chalk dust wiped in arcs
  const dust = M.memo('slatedust', () => { const c = document.createElement('canvas'); c.width = 768; c.height = 640; const x = c.getContext('2d'); x.fillStyle = '#2b3a3c'; x.fillRect(0, 0, 768, 640); x.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const h = Math.sin(i * 91.7) * .5 + .5, k = Math.sin(i * 47.3) * .5 + .5; x.beginPath(); x.arc(200 + 420 * h, 760 + 120 * k, 300 + 330 * k, -2.2 + h * .5, -1.2 + h * .6); x.lineWidth = 16 + 46 * k; x.strokeStyle = `rgba(222,232,226,${.022 + .034 * h})`; x.stroke(); }
    const g = x.createRadialGradient(384, 320, 160, 384, 320, 520); g.addColorStop(0, 'rgba(10,16,20,0)'); g.addColorStop(1, 'rgba(10,16,20,.42)'); x.fillStyle = g; x.fillRect(0, 0, 768, 640); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .9, envMapIntensity: .5 }); });
  const face = part(body, new THREE.BoxGeometry(.008, SH - BOT - .02, 2 * a + .004).translate(0, (SH + BOT + .024) / 2, 0), dust, 0); face.name = 'slate face'; body.add(face);
  // the leg behind, on a small steel hinge
  const leg = new THREE.Group(); leg.name = 'slate leg'; leg.position.set(.0135, SH + .012, 0); body.add(leg); const len = SH + .012 - BOT, L0 = .2; part(leg, new THREE.BoxGeometry(.008, len / Math.cos(L0) - .003, .04).translate(.004, -len / Math.cos(L0) / 2, 0), raw, .0028);
  part(body, new THREE.CylinderGeometry(.0045, .0045, .05, 12).rotateX(Math.PI / 2).translate(.0165, SH + .012, 0), new THREE.MeshStandardMaterial({ color: '#b9bec6', metalness: .6, roughness: .45 }), .002).name = 'hinge';
  // the chalk on its string, from a pin in the frame
  const pin = V(-.0145, -.11, .142), hang = -.215; part(body, new THREE.SphereGeometry(.0052, 12, 8).translate(pin.x, pin.y, pin.z), new THREE.MeshStandardMaterial({ color: '#e0ae48', metalness: .6, roughness: .4 }), .002);
  part(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pin, V(-.0158, -.15, .1428), V(-.0175, hang + .012, .142)]), 16, .0016, 6), M.matte('#efe3c4', .95), .0014);
  part(body, chalkGeo(.052).translate(-.0205, hang - .012, .142), M.matte('#fffdf4', .95), .0022);
  part(body, M.G.rbox(.022, .009, .03, .002).translate(-.0215, hang - .0435, .14), paint, .0024);   // a small ledge on the frame: the chalk stands on it
  const set = (p = {}) => { if (p.leg != null) leg.rotation.z = 2 * L0 * Math.max(0, Math.min(1, +p.leg)); return K; };
  handle.userData.hold = { kind: 'bail' };
  const K = { group, face, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [{ name: 'slate leg', part: 'slate leg', kind: 'turn', at: 'end', axis: [0, 0, 1], min: 9, motion: 'swing', limits: { deg: [0, Math.round(L0 * 3600 / Math.PI) / 10] }, seal: ['hinge'], source: 'A', set: k => set({ leg: k }) }], fixed: { handle: 'the top of the frame, one piece with it' }, drawn: { 'slate face': 'chalk dust on the slate' }, set };
  return set({ leg: .5 });
}
export const demo = ctx => sheet(ctx, build, { who: 'sabzi_didi', look: -.15, turn: Math.PI / 2, at: [.46, 1.0, .22] });
