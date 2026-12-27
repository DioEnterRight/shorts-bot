// props/gpo_mailbag.js (Cons & Coins, on the Segment Zero engine): a 1960s British GENERAL POST OFFICE MAIL BAG, full and tied: off-white canvas, a gathered
// neck tied with cord, a lead seal and a brass label tag on the tie, side seams, 'GPO' stencilled on both faces, lumpy from the packets inside. The bags of
// the 1963 Glasgow–Euston TPO robbery (120 bags of banknotes passed up the bank). Hand-held hero prop: built at 1.3× real size (SZ rule: held props 1.3-1.5×);
// real size [A] about 0.60 m tall full, 0.42 m wide, 0.32 m deep, so 0.78 × 0.55 × 0.42 m at the default scale.
// Units: metres, Y up. Origin = the centre of the bottom (it stands on its origin); the 'GPO' faces are ±Z.
// Grip: by the gathered neck in one hand (build with origin 'neck': lib/staging.js track grip 'handle', the neck is the part named 'handle'), the way a
// full sack is lifted and passed; or both hands at its widest (origin 'bottom', grip 'round' with o.gripUp). grips lists both.
//   const B = build(ctx, { scale = 1.3, seed = 1, text = 'GPO', origin = 'bottom' | 'neck' }) → { group, grips, dims }
// demo(ctx): ?m=props/gpo_mailbag — world/showcase.js sheet (studio light): front, three-quarter, side, back + a neck close-up.
// Library tags, size, poly count and proof: sz/ours/models/INDEX.json.
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function canvasTex(text) {   // canvas weave, dirt at the bottom, two seams, the stencil on both faces (u .25 and .75)
  const cv = Lt.canvas(1024, 512), c = cv.getContext('2d'); c.fillStyle = '#d8cfb6'; c.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 4) { c.fillStyle = `rgba(110,96,70,${.03 + hash(y) * .04})`; c.fillRect(0, y, 1024, 1.5); }
  for (let x = 0; x < 1024; x += 4) { c.fillStyle = `rgba(255,250,235,${.05 + hash(x + 7) * .06})`; c.fillRect(x, 0, 1.5, 512); }
  for (let i = 0; i < 700; i++) { c.fillStyle = hash(i) < .5 ? 'rgba(80,66,44,.12)' : 'rgba(255,248,228,.1)'; c.fillRect(hash(i * 3.1) * 1024, hash(i * 7.7) * 512, 2 + hash(i * 1.3) * 6, 1.5); }
  const gr = c.createLinearGradient(0, 512, 0, 0); gr.addColorStop(0, 'rgba(70,55,35,.45)'); gr.addColorStop(.25, 'rgba(70,55,35,0)'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 512);
  c.strokeStyle = 'rgba(90,76,52,.32)'; c.lineWidth = 3; c.setLineDash([10, 8]); for (const x of [4, 512]) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, 500); c.stroke(); }
  c.setLineDash([]); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 96px Arial, Helvetica, sans-serif';
  if (text) for (const x of [256, 768]) { c.fillStyle = 'rgba(28,28,30,.82)'; c.fillText(text, x, 250); for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(216,207,182,.5)'; c.fillRect(x - 100 + hash(i + x) * 200, 215 + hash(i * 2 + x) * 70, 5, 3); } }   // worn stencil
  return Lt.tex(cv, { repeat: true });
}

const NECK_Y = .578;   // the grip: the gathered neck above the tie (real metres over the bottom)

export function build(ctx, { scale = 1.3, seed = 1, text = 'GPO', origin = 'bottom' } = {}) {
  const group = new THREE.Group(); group.name = 'mail bag';
  const inner = new THREE.Group(); inner.scale.setScalar(scale); group.add(inner);
  if (origin === 'neck') inner.position.y = -NECK_Y * scale;   // carried by the neck: the origin is the grip (lib/staging.js grip 'handle'), the bag hangs below
  const mk = t => new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: .2, roughness: .94, metalness: 0, envMapIntensity: .5, side: THREE.DoubleSide });
  const cloth = mk(canvasTex(text)), neckCloth = mk(canvasTex(''));   // the neck: the same canvas without the stencil
  // body (real size): a lathe with a flat-ish bottom, a full belly, a waist and a gathered neck that flares above the tie; flattened front-to-back,
  // lumps from the packets inside, pleats at the neck
  // two pieces of one cloth: the body up to the tie, and the gathered neck above it, a part named 'handle' (the hand holds it there)
  const sack = (prof, n, name, mat = cloth) => { const geo = new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n), 60), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
      const lump = y < .48 ? 1 + .045 * Math.sin(a * 4 + y * 19 + seed) * Math.sin(y * 13 + a * 3) + .02 * Math.sin(a * 9 + y * 27) : 1, pleat = y > .53 ? 1 + .07 * Math.sin(a * 9) + .03 * Math.sin(a * 23) : 1, sag = 1 + .05 * Math.max(0, .3 - y) / .3 * Math.cos(a - seed);
      p.setXYZ(i, Math.cos(a) * r * lump * pleat * .76 * sag, y - .012 * Math.sin(a * 2 + seed) * Math.min(1, y / .1) * (y < .5 ? 1 : 0), Math.sin(a) * r * lump * pleat * sag); }   // thin across lathe x = the final Z (the stencil faces) after the -90° turn
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.name = name; m.rotation.y = -PI / 2; m.castShadow = m.receiveShadow = true; inner.add(m); return m; };
  sack([[.02, 0], [.17, .006], [.222, .05], [.226, .15], [.205, .3], [.17, .41], [.11, .49], [.055, .532], [.044, .556]], 40, 'mail bag body');   // a sack: widest low, slumping shoulders
  sack([[.047, .538], [.044, .556], [.052, .58], [.064, .6]], 12, 'handle', neckCloth);   // the gathered neck: what a hand closes round
  // the tie: two turns of cord round the neck, a knot, the lead seal on a short cord end and a brass label tag
  const cord = M.paint('#8c7a58', { rough: .9, coat: 0 }), lead = new THREE.MeshStandardMaterial({ color: '#6f7377', metalness: .7, roughness: .45 }), brass = new THREE.MeshStandardMaterial({ color: '#9c8248', metalness: 1, roughness: .55, envMapIntensity: 1 });   // worn brass, not new gold
  for (const dy of [0, .012]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.057, .006, 6, 24).rotateX(PI / 2).scale(1, 1, .76).translate(0, .552 + dy, 0), cord); t.castShadow = true; inner.add(t); }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.013, 10, 8).translate(0, .556, .046), cord);   // on the cord's front (the neck is .76 as deep as wide)
  inner.add(knot);   // r8: this call sat inside the comment above, so the knot was never drawn
  const end = new THREE.Mesh(G.tube([[0, .556, .046], [.008, .53, .06], [.006, .5, .084], [.004, .478, .099]], .004, 6), cord); inner.add(end);   // the cord end lies on the shoulder (front surface: z .076 at y .5, .095 at y .47)
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .008, 16).rotateX(PI / 2), lead); seal.position.set(.004, .468, .102); seal.rotation.x = -.6; seal.castShadow = true; inner.add(seal);   // resting on the shoulder slope (about 34° from upright)
  const tag = new THREE.Mesh(G.rbox(.05, .07, .003, .004).translate(0, -.035, 0), brass); tag.position.set(-.026, .474, .1); tag.rotation.set(-.6, 0, .25); tag.castShadow = true; inner.add(tag);   // hangs from the tie, flat on the shoulder
  const grips = [{ kind: 'handle', name: 'neck', part: 'handle', origin: 'neck', at: [0, 0, 0], note: 'one hand round the gathered neck above the tie (build with origin "neck"): track grip "handle"' },
    { kind: 'round', name: 'widest', origin: 'bottom', gripUp: +(.07 * scale).toFixed(3), note: 'both hands low on its sides, .07 m (real) over the bottom where the full belly still is (radius .224 of .226): the fists carry it from under the bulge, not flat on a face (r8). Origin "bottom": track grip "round" with gripUp' }];
  return { group, grips, dims: { H: .6 * scale, W: .43 * scale, D: .33 * scale, neck: NECK_Y * scale } };
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const B = build(ctx); ctx.scene.add(B.group);
  const views = [{ pos: [.5, 1.05, .75], look: [0, .68, 0], fov: 32, state: 'studio' }];
  const S = await showcase(ctx, B.group, { front: 'z', state: 'studio', figure: false, strip: [], views });
  return { ...S, model: B.group, api: B };
}
