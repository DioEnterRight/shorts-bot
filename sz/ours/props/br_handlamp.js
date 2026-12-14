// props/br_handlamp.js (Cons & Coins, on the Segment Zero engine): a British Railways HAND LAMP of the 1950s-60s, the paraffin signal lamp guards,
// shunters and signalmen carried: a tinned-steel drum with a domed top and a vented chimney cap, a bullseye lens in a brass rim at the front, a knob on
// the dome that turns the inner red / green / clear shade, a hinged back door and a fixed carrying handle arched over the top.
// Hand-held hero prop: built at 1.3× real size (SZ rule: held props 1.3-1.5×); real size [A] drum 0.14 m across, 0.35 m to the top of the handle.
// Units: metres, Y up. Origin = the top of the handle (the grip: the hand closes there), so the lamp hangs below it; the lens faces +Z.
// Grip: one hand on the handle (lib/staging.js track grip 'handle'; stagecheck measures the hand at the part named 'handle').
//   const H = build(ctx, { scale = 1.3, aspect = 'red' | 'green' | 'clear' }) → { group, grips, set({ lit = 0..1, aspect }), dims }
// demo(ctx): ?m=props/br_handlamp — world/showcase.js sheet (studio light): front, three-quarter, side, back + a lit close-up.
// Library tags, size, poly count and proof: sz/ours/models/INDEX.json.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI;
const TOP = .347;   // the top of the handle's arch (real metres over the bottom): the grip and the origin
const ASPECT = { red: '#e0301e', green: '#29b25a', clear: '#fff1c8' };

export function build(ctx, { scale = 1.3, aspect = 'red' } = {}) {
  const group = new THREE.Group(); group.name = 'hand lamp';
  const inner = new THREE.Group(); inner.scale.setScalar(scale); inner.position.y = -TOP * scale; group.add(inner);   // real-size parts; the handle top lands on the origin
  const tin = new THREE.MeshStandardMaterial({ color: '#9a9a94', metalness: .7, roughness: .5, envMapIntensity: 1.1 }), dark = M.paint('#1c1d20', { rough: .55, coat: .2 }),
    brass = new THREE.MeshStandardMaterial({ color: '#a88a4a', metalness: 1, roughness: .5, envMapIntensity: 1.2 }), glassM = new THREE.MeshPhysicalMaterial({ color: '#dfe8ea', roughness: .04, transmission: 0, metalness: 0, clearcoat: 1, transparent: true, opacity: .18, depthWrite: false }),
    shadeM = new THREE.MeshStandardMaterial({ color: new THREE.Color(ASPECT[aspect] || ASPECT.red).multiplyScalar(.22), emissive: new THREE.Color(ASPECT[aspect] || ASPECT.red), emissiveIntensity: 0, roughness: .3 });
  const add = (geo, mat, par = inner) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
  // drum with a rolled bottom rim and a domed top, chimney and vented cap
  add(G.lathe([[0, 0], [.066, 0], [.07, .006], [.07, .205], [.068, .214], [.045, .228], [.024, .236], [.02, .238]], 40), tin).name = 'hand lamp body';
  add(new THREE.TorusGeometry(.069, .004, 6, 36).rotateX(PI / 2).translate(0, .004, 0), tin);
  add(new THREE.CylinderGeometry(.02, .022, .05, 20).translate(0, .258, 0), tin);   // chimney, seated into the dome top
  add(new THREE.CylinderGeometry(.032, .03, .008, 24).translate(0, .286, 0), tin);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add(new THREE.BoxGeometry(.012, .006, .004).translate(Math.cos(a) * .021, .272, Math.sin(a) * .021).rotateY(-a), dark); }   // chimney vents
  // the carrying handle: a flat strap arched over the top, riveted to the dome at both sides (the grip)
  const handle = add(new THREE.TorusGeometry(.066, .003, 6, 28, PI).scale(1, 2.0, 2.2).translate(0, .215, 0), tin); handle.name = 'handle';   // a flat strap, 13 mm wide (it stays inside a closed fist), arched high so the chimney clears the hand
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.006, 8, 6).translate(s * .066, .217, 0), dark);
  // the bullseye at the front: brass rim, the lens, the coloured shade behind it
  add(new THREE.TorusGeometry(.046, .0042, 8, 32).translate(0, .13, .072), brass);
  add(new THREE.CylinderGeometry(.047, .047, .01, 32).rotateX(PI / 2).translate(0, .13, .067), brass);
  const shade = add(new THREE.CircleGeometry(.04, 28).translate(0, .13, .0725), shadeM); shade.name = 'hand lamp shade';
  const lens = add(new THREE.SphereGeometry(.05, 28, 12, 0, PI * 2, 0, .9).rotateX(PI / 2).translate(0, .13, .044), glassM); lens.name = 'hand lamp lens'; lens.renderOrder = 2;
  // the aspect knob on the dome, the back door with two hinges and a catch, a seam down the side
  add(new THREE.CylinderGeometry(.006, .006, .014, 12).translate(.034, .226, .02), brass);
  add(G.rbox(.07, .13, .004, .003).translate(0, .12, -.071), tin);
  for (const y of [.08, .16]) add(new THREE.CylinderGeometry(.004, .004, .014, 8).translate(-.036, y, -.072), dark);
  add(G.rbox(.012, .02, .006, .002).translate(.036, .12, -.073), dark);
  add(new THREE.BoxGeometry(.003, .2, .003).translate(-.07, .105, 0), tin);
  const grips = [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0], note: 'one hand closes round the top of the handle (the origin)' }];
  const set = (p = {}) => { if (p.aspect && ASPECT[p.aspect]) { shadeM.color.set(ASPECT[p.aspect]).multiplyScalar(.22); shadeM.emissive.set(ASPECT[p.aspect]); } if (p.lit != null) shadeM.emissiveIntensity = 2.6 * p.lit; return api; };
  const api = { group, grips, set, dims: { H: TOP * scale, D: .14 * scale } };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const H = build(ctx); H.group.position.y = TOP * 1.3; ctx.scene.add(H.group);
  const views = [{ pos: [.18, .32, .55], look: [0, .2, 0], fov: 30, state: 'studio', set: () => H.set({ lit: 1 }) }];
  const S = await showcase(ctx, H.group, { front: 'z', state: 'studio', figure: false, strip: [], views, onView: () => H.set({ lit: 0 }) });
  return { ...S, model: H.group, api: H };
}
