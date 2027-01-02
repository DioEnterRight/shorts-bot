// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/money_bag.js: a money bag: coarse canvas sack, lumpy from the coins inside, tied with a rope (knot and two ends), a ruffled neck, a big green currency
// sign ($) printed on the front and the back; gold coins and two banknotes stick out of the neck. Loose coins and notes for throws and spills.
// Units: metres, Y up. Origin = centre of the belly; bottom at y -0.27, height about 0.62 m with the coins, diameter about 0.57 m; the front sign faces +Z.
// API: build(ctx, { coins = 7 }) -> { group, coin() -> a new loose coin (Group, 0.13 m), note() -> a new loose banknote (Mesh, 0.19 x 0.095 m) }
// Light: any state; materials: cloth with a bump map, gold metal (environment reflections need an environment light, e.g. world/studio.js or a sky bake).
// Demo: ?m=props/money_bag (studio floor with a few spilled coins and notes; views front, three-quarter, neck close-up, back).
// Example: const B = (await import('./money_bag.js')).build(ctx); B.group.position.set(x, .27, z); scene.add(B.group);
import * as M from '../kit/mat.js';
const { THREE } = M;
const PI = Math.PI, hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function build(ctx, { coins = 7 } = {}) {
  const group = new THREE.Group(); group.name = 'money_bag';
  // canvas: weave, seams, shadow under the rope, the currency sign on two sides (u = .25 and .75)
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#c7a877'; c.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 512; y += 5) { c.fillStyle = `rgba(92,66,34,${.1 + hash(y) * .1})`; c.fillRect(0, y, 1024, 2); } for (let x = 0; x < 1024; x += 5) { c.fillStyle = `rgba(255,240,205,${.07 + hash(x + 9) * .09})`; c.fillRect(x, 0, 2, 512); }
  for (let i = 0; i < 900; i++) { c.fillStyle = hash(i) < .5 ? 'rgba(70,48,24,.16)' : 'rgba(255,236,196,.14)'; c.fillRect(hash(i * 3.1) * 1024, hash(i * 7.7) * 512, 2 + hash(i * 1.3) * 5, 1.5); }
  const gr = c.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(60,40,18,.42)'); gr.addColorStop(.2, 'rgba(60,40,18,0)'); gr.addColorStop(.8, 'rgba(60,40,18,0)'); gr.addColorStop(1, 'rgba(50,32,14,.45)'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 512);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 230px Georgia, serif'; for (const x of [256, 768]) { c.lineWidth = 14; c.strokeStyle = 'rgba(20,48,22,.5)'; c.strokeText('$', x + 3, 304); c.fillStyle = '#2f6a2c'; c.fillText('$', x, 300); }
  c.strokeStyle = 'rgba(70,46,22,.55)'; c.lineWidth = 3; c.setLineDash([12, 9]); for (const x of [8, 520]) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x, 500); c.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
  const cloth = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: .25, roughness: .93, metalness: 0, envMapIntensity: .5, side: THREE.DoubleSide });   // double-sided: the open ruffled neck shows cloth inside
  // body: a lathe profile with a flat bottom, a belly and a tied neck; lumps from the coins and ruffles at the neck
  const prof = [[.02, -.27], [.17, -.265], [.25, -.2], [.285, -.07], [.27, .07], [.2, .17], [.105, .225], [.085, .25], [.1, .28], [.16, .34], [.19, .37]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 56), p = body.attributes.position;   // smooth spline profile (11 straight points showed edges)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), lump = y < .16 ? 1 + .07 * Math.sin(a * 5 + y * 23) * Math.sin(y * 17 + a * 2) + .035 * Math.sin(a * 11 + y * 31) : 1, ruf = y > .2 ? 1 + .16 * Math.sin(a * 9) * Math.min(1, (y - .2) / .1) : 1, sag = y < -.2 ? 1.05 : 1;
    p.setXYZ(i, Math.cos(a) * r * lump * ruf * sag, y + (y > .3 ? .02 * Math.sin(a * 9 + 1) : 0), Math.sin(a) * r * lump * ruf * sag * .93); }
  body.computeVertexNormals(); const bm = new THREE.Mesh(body, cloth); bm.castShadow = bm.receiveShadow = true; bm.rotation.y = -PI / 2; group.add(bm);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(.15, 20).rotateX(-PI / 2).translate(0, .33, 0), new THREE.MeshStandardMaterial({ color: '#4a3520', roughness: 1 })); group.add(inside);
  // rope with a knot and two ends
  const ropeM = new THREE.MeshStandardMaterial({ color: '#7a5a34', roughness: .9 }), rope = new THREE.Mesh(new THREE.TorusGeometry(.098, .021, 8, 24).rotateX(PI / 2).translate(0, .245, 0), ropeM), knot = new THREE.Mesh(new THREE.SphereGeometry(.036, 10, 8).translate(0, .245, .115), ropeM); rope.castShadow = knot.castShadow = true; group.add(rope, knot);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.013, .017, .15, 6).rotateZ(s * .5).translate(s * .045, .17, .125), ropeM); e.castShadow = true; group.add(e); }
  // coins and banknotes
  const gold = new THREE.MeshStandardMaterial({ color: '#f2c14a', metalness: 1, roughness: .18, envMapIntensity: 1.9, emissive: new THREE.Color('#5a3a00'), emissiveIntensity: .35 }), goldRim = new THREE.MeshStandardMaterial({ color: '#d9a437', metalness: 1, roughness: .32, envMapIntensity: 1.5 });
  const cg = new THREE.CylinderGeometry(.052, .052, .011, 20), rg = new THREE.TorusGeometry(.049, .007, 6, 20).rotateX(PI / 2);
  const coin = () => { const g = new THREE.Group(), a = new THREE.Mesh(cg, gold), b = new THREE.Mesh(rg, goldRim); a.castShadow = true; g.add(a, b); return g; };
  const nv = document.createElement('canvas'); nv.width = 256; nv.height = 128; { const n = nv.getContext('2d'); n.fillStyle = '#7fb27a'; n.fillRect(0, 0, 256, 128); n.strokeStyle = '#2f6a2c'; n.lineWidth = 8; n.strokeRect(10, 10, 236, 108); n.fillStyle = '#2f6a2c'; n.beginPath(); n.ellipse(128, 64, 34, 40, 0, 0, 7); n.fill(); n.fillStyle = '#cfe6c4'; n.font = '900 60px Georgia'; n.textAlign = 'center'; n.textBaseline = 'middle'; n.fillText('$', 128, 68); }
  const nt = new THREE.CanvasTexture(nv); nt.colorSpace = THREE.SRGBColorSpace; const noteM = new THREE.MeshStandardMaterial({ map: nt, roughness: .8, side: THREE.DoubleSide });
  const note = () => { const ge = new THREE.PlaneGeometry(.19, .095, 6, 1), q = ge.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, .018 * Math.sin(q.getX(i) * 22)); ge.computeVertexNormals(); const m = new THREE.Mesh(ge, noteM); m.castShadow = true; return m; };
  for (let i = 0; i < coins; i++) { const k = coin(), a = i / coins * PI * 2 + .4, r = .03 + .085 * hash(i * 3.3); k.scale.setScalar(1.25); k.position.set(Math.cos(a) * r, .355 + .05 * hash(i * 5.1), Math.sin(a) * r); k.rotation.set(.5 * (hash(i) - .5) + .9 * (i % 2), a, .9 * (hash(i * 2.2) - .5)); group.add(k); }
  for (let i = 0; i < 2; i++) { const n = note(); n.position.set(-.05 + i * .11, .42, -.03 + i * .05); n.rotation.set(.2, .5 - i * 1.1, 1.25 + i * .4); group.add(n); }
  return { group, coin, note };
}

// demo: the bag on the studio floor with spilled coins and notes; views 0 front, 1 three-quarter from the left, 2 the neck close up, 3 the back. ?view=<name>.
export async function demo(ctx) {
  const ST = await ctx.optional('world/studio'); if (ST) await ST.build(ctx, { size: .9, color: '#7a6c62' }); else ctx.setState('studio');
  const B = build(ctx); B.group.position.set(0, .27, 0); ctx.scene.add(B.group);
  const spill = [[.36, .12, .3], [.42, .06, 1.9], [.22, .3, 4.1], [-.34, .2, 2.6], [.55, -.08, .9], [.3, .24, 5.3]];
  spill.forEach(([x, z, r], k) => { const c = B.coin(); c.position.set(x, .0065 + (k === 5 ? .012 : 0), z); c.rotation.set(0, r, k === 5 ? .1 : 0); ctx.scene.add(c); });
  for (const [x, z, r] of [[.46, .26, .7], [-.4, -.05, 2.2]]) { const n = B.note(); n.rotation.set(-Math.PI / 2, 0, r); n.position.set(x, .02, z); ctx.scene.add(n); }
  ctx.scene.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // the studio backdrop is open toward -Z, so the back view turns the bag instead of the camera
  const cams = { front: [0, .62, 2.7, 0, .4, 0, 32], three: [-1.85, 1.0, 1.85, .05, .38, 0, 32], neck: [.35, 1.3, 1.15, 0, .52, 0, 30], back: [.35, .62, 2.7, 0, .4, 0, 32] };
  const names = Object.keys(cams), pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { const n = pin && cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = cams[n]; B.group.rotation.y = n === 'back' ? Math.PI : 0; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]), { max: 0 }); } };
}
