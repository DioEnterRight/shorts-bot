// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_coaster.js: the wooden fairground roller coaster of the hill town (sets/hill_town.js builds the main three-hump track with its white trestle bents
// and calls this module for the rest): the turn, a low return run with brake boards, a station with a raised plank platform, steps, a white railing and a striped
// roof on turned posts, the lift chain, and a train of three crimson cars (sled-shaped sides with high ends, cream panels with a gold line, a gold edge strip,
// plank floor, tufted benches with low backs, cast-iron bogies with wheels; the first car has a gold scroll with spirals and a star at the front).
// Units: metres, Y up, coordinates of the town group (= hill line local coordinates). Circuit: main track with three humps (s 0 ... ML, z = CZ, profile prof)
//   -> 180 degree turn (radius R) -> low return run (z = CZ - 2R) -> turn into the flat station before the lift (s < 0 = station).
// API: build(ctx, g, { CX, CZ, CL, prof, sh }) -> { cars [3 groups], LOOP, CL, LS, ML, at(s) (local point), frame(s) -> { p, fwd }, set(s) (front of the train at s metres
//   along the circuit, measured along the rail, not along x), arcOf(x), h(s) }. Car: local x forward, y up, z sideways (+Z = camera side); origin at rail level.
// Physics hint: s is arc length along the rail, so the cars keep CAR_GAP on the steep lift; each car lies on the chord between its axles (+-0.72 m).
// Light: the line's states. Example: see sets/hill_town.js (const CB2 = CB.build(ctx, g, { CX, CZ, CL, prof, sh }); CB2.set(20)).
import * as THREE from 'three';
import * as M from '../kit/mat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CAR_GAP = 2.75;

export function build(ctx, g, { CX, CZ, CL, prof, sh }) {
  // arc length of the main track: s is in metres along the rail (not along x), so the cars keep CAR_GAP on the steep lift and physics uses the real path
  const NA = 1240, XA = new Float32Array(NA + 1), SA = new Float32Array(NA + 1); { let acc = 0, py = prof(0); for (let k = 0; k <= NA; k++) { const x = CL * k / NA, y = prof(x / CL); if (k) acc += Math.hypot(CL / NA, y - py); XA[k] = x; SA[k] = acc; py = y; } }
  const ML = SA[NA], xOf = a => { if (a <= 0) return 0; if (a >= ML) return CL; let lo = 0, hi = NA; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SA[m] < a) lo = m; else hi = m; } return XA[lo] + (XA[hi] - XA[lo]) * (a - SA[lo]) / (SA[hi] - SA[lo]); };
  const arcOf = x => { const f = Math.min(NA - 1e-6, Math.max(0, x / CL * NA)), k = Math.floor(f); return SA[k] + (SA[k + 1] - SA[k]) * (f - k); };
  const R = 5.5, YB = 1.2, LS = 9, PI = Math.PI, A = ML, B = A + PI * R, C2 = B + CL + LS, D = C2 + PI * R, LOOP = D + LS, Y0 = prof(0);
  // position on the circuit (local coordinates of the town group): main track, turn, return run, turn, flat station before the lift (s < 0 = station)
  const at = s => { s = ((s % LOOP) + LOOP) % LOOP;
    if (s <= A) { const x = xOf(s); return V(CX + x, prof(x / CL), CZ); }
    if (s <= B) { const th = (s - A) / R; return V(CX + CL + R * Math.sin(th), YB, CZ - R + R * Math.cos(th)); }
    if (s <= C2) return V(CX + CL - (s - B), YB, CZ - 2 * R);
    if (s <= D) { const th = (s - C2) / R; return V(CX - LS - R * Math.sin(th), YB, CZ - R - R * Math.cos(th)); }
    const u = (s - D) / LS; return V(CX - LS + u * LS, YB + (Y0 - YB) * u * u, CZ); };
  const frame = s => { const p = at(s), f = at(s + .25).sub(at(s - .25)).normalize(); return { p, fwd: f }; };
  const white = new THREE.MeshStandardMaterial({ color: '#e2d6bf', roughness: .6 }), steel = M.steel(.3), plank = M.timber('#5a4430');
  // ── dráha za hlavnou traťou: koľajnice, podlaha, nízke biele podpery, reťaz výťahu, brzdové dosky ──
  { const N = 220, pts = []; for (let i = 0; i <= N; i++) pts.push(at(A + (LOOP - A) * i / N));
    const nrm = i => { const q = pts[Math.min(N, i + 1)], o = pts[Math.max(0, i - 1)], f = q.clone().sub(o).normalize(); return V(-f.z, 0, f.x); };
    for (const d of [-.45, .45]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p, i) => p.clone().addScaledVector(nrm(i), d))), 320, .06, 6), steel));
    const deck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, .5, 4), new THREE.MeshStandardMaterial({ color: '#d9d2c2', roughness: .7 })); deck.scale.y = .12; deck.position.y = -.1; deck.receiveShadow = true; g.add(deck);
    const box = new THREE.BoxGeometry(1, 1, 1), posts = []; for (let i = 0; i <= N; i += 4) { const p = pts[i], n = nrm(i); for (const d of [-.75, .75]) posts.push(p.clone().addScaledVector(n, d)); }
    const im = new THREE.InstancedMesh(box, white, posts.length), m4 = new THREE.Matrix4(); posts.forEach((p, k) => { m4.compose(V(p.x, (p.y - .1) / 2, p.z), new THREE.Quaternion(), V(.14, p.y - .1, .14)); im.setMatrixAt(k, m4); });
    im.castShadow = im.receiveShadow = true; g.add(im);
    const ch = [], aTop = arcOf(12.7); for (let i = 0; i <= 60; i++) { const p = at(aTop * i / 60); ch.push(V(p.x, p.y + .05, p.z)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ch), 120, .028, 5), M.iron(.6)));
    for (let i = 0; i < 11; i++) { const p = at(C2 - 15 + i * 1.1), b = new THREE.Mesh(M.G.rbox(1.0, .06, .22, .01), plank); b.position.set(p.x, YB + .02, p.z); g.add(b); } }
  // station on the flat stretch before the lift (+Z side): raised plank platform with steps and a white railing, striped roof on turned posts
  { const st = new THREE.Group(), boards = M.timber('#a07a50'), deckH = YB + .45, x0 = CX - LS, x1 = CX, z0 = CZ + .82, z1 = CZ + 4.0;
    const pf = new THREE.Mesh(M.G.rbox(x1 - x0, .18, z1 - z0, .02), boards); pf.position.set((x0 + x1) / 2, deckH - .09, (z0 + z1) / 2); st.add(pf);
    for (const x of [x0 + .3, (x0 + x1) / 2, x1 - .3]) for (const z of [z0 + .3, z1 - .3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.18, deckH, .18), white); p.position.set(x, deckH / 2 - .09, z); st.add(p); }
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(M.G.rbox(.36, .1, 1.2, .02), boards); s.position.set(x0 - .25 - i * .34, deckH - .3 - i * .3, z1 - .8); st.add(s); }
    for (let x = x0 + .2; x < x1; x += .3) { const pk = new THREE.Mesh(new THREE.BoxGeometry(.06, .7, .04), white); pk.position.set(x, deckH + .35, z1 - .05); st.add(pk); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .06, .07), white); rail.position.set((x0 + x1) / 2, deckH + .68, z1 - .05); st.add(rail);
    const stripe = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4efe4' : '#c8323a'; c.fillRect(i * 32, 0, 32, 64); } return cv; })());
    stripe.colorSpace = THREE.SRGBColorSpace; stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(4, 1);
    for (const x of [x0 + .4, (x0 + x1) / 2, x1 - .4]) for (const z of [z0 + .25, z1 - .4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 2.6, 10), white); p.position.set(x, deckH + 1.3, z); st.add(p); }
    const cg = new THREE.ConeGeometry(1, 1, 4, 1, true); cg.rotateY(PI / 4);
    const roof = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: stripe, roughness: .7, side: THREE.DoubleSide })); roof.scale.set((x1 - x0) / 1.36, 1.3, (z1 - z0) / 1.25); roof.position.set((x0 + x1) / 2, deckH + 3.25, (z0 + z1) / 2); st.add(roof);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), M.brass()); ball.position.set((x0 + x1) / 2, deckH + 3.95, (z0 + z1) / 2); st.add(ball);
    g.add(sh(st)); }
  // ── súprava: tri karmínové vozíky (predloha G01) ──
  const crim = M.paint('#b81f2c', { rough: .25, coat: .9 }), cream = M.paint('#efe2c2', { rough: .45, coat: .3 }), brass = M.brass(.22), iron = M.iron(.45), leather = M.paint('#5a3220', { rough: .5, coat: .4 });
  const tuft = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#6a3a24'; c.fillRect(0, 0, 128, 128);
    for (let y = 16; y < 128; y += 32) for (let x = (y / 32) % 2 ? 0 : 16; x < 128; x += 32) { const gr = c.createRadialGradient(x, y, 1, x, y, 16); gr.addColorStop(0, 'rgba(20,8,2,.7)'); gr.addColorStop(.25, 'rgba(255,220,180,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(x - 16, y - 16, 32, 32); } return cv; })());
  tuft.colorSpace = THREE.SRGBColorSpace; tuft.wrapS = tuft.wrapT = THREE.RepeatWrapping; tuft.repeat.set(3, 1); const tuftM = new THREE.MeshStandardMaterial({ map: tuft, roughness: .45, metalness: .05 });
  const numTex = n => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 40; const c = cv.getContext('2d'); c.fillStyle = '#d6a43c'; c.fillRect(0, 0, 64, 40); c.strokeStyle = '#7a5212'; c.lineWidth = 4; c.strokeRect(2, 2, 60, 36); c.fillStyle = '#3a2508'; c.font = '700 28px Superclarendon, Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 32, 22); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  // car: sled-profile sides (high ends, low middle), cream panels with a gold line, gold strip along the edge, plank floor,
  //   tufted benches with low backs, cast-iron bogie with wheels; the first car has a gold scroll at the front with spirals and a star
  const wood = M.timber('#7a5634'), sideTop = (() => { const p = new THREE.Path(); p.moveTo(-1.16, .86); p.quadraticCurveTo(-1.16, .97, -1.05, .97); p.lineTo(-.97, .97);
    p.bezierCurveTo(-.84, .97, -.84, .77, -.70, .77); p.lineTo(.64, .77); p.bezierCurveTo(.78, .77, .80, .97, .93, .97); p.lineTo(1.06, .97); p.quadraticCurveTo(1.17, .97, 1.17, .86); return p; })();
  const wallShape = (() => { const s = new THREE.Shape(); s.moveTo(-1.16, .34); s.lineTo(1.17, .34); s.lineTo(1.17, .86); for (const q of sideTop.getPoints(16).reverse()) s.lineTo(q.x, q.y); s.lineTo(-1.16, .34); return s; })();
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: .09, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 12 });
  const rr = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return new THREE.ShapeGeometry(s, 6); };
  const edge3 = z => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sideTop.getPoints(20).map(q => V(q.x, q.y + .015, z))), 48, .02, 6);
  const spiral = (r0, turns) => { const pts = []; for (let k = 0; k <= 40; k++) { const u = k / 40, a = u * turns * PI * 2, r = r0 * (1 - u * .82); pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .011, 5); };
  const mkCar = i => {
    const c = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); c.add(m); return m; };
    add(M.G.rbox(2.05, .14, 1.0, .03), iron, 0, .3, 0);
    for (const x of [-.72, .72]) for (const z of [-.45, .45]) { const w = add(new THREE.CylinderGeometry(.13, .13, .07, 14), iron, x, .19, z); w.rotation.x = PI / 2; const hub = add(new THREE.CylinderGeometry(.05, .05, .08, 10), brass, x, .19, z); hub.rotation.x = PI / 2; }
    for (const z of [-.68, .59]) add(wallGeo, crim, 0, 0, z);
    add(M.G.rbox(.24, .6, 1.2, .05), crim, 1.04, .66, 0); add(M.G.rbox(.22, .6, 1.2, .05), crim, -1.04, .66, 0);
    add(M.G.rbox(1.9, .06, 1.2, .01), wood, 0, .43, 0);
    for (const z of [-.7, .7]) { for (const [x0, x1] of [[-.74, -.06], [.02, .66]]) { const w = x1 - x0, o = add(rr(w + .05, .33, .07), brass, (x0 + x1) / 2, .56, z * 1.008); const p = add(rr(w, .28, .06), cream, (x0 + x1) / 2, .56, z * 1.012); if (z < 0) { o.rotation.y = PI; p.rotation.y = PI; } }
      add(edge3(z > 0 ? .7 : -.7), brass, 0, 0, 0);
      const np = add(new THREE.PlaneGeometry(.2, .12), new THREE.MeshStandardMaterial({ map: numTex(i + 1), roughness: .35, metalness: .4 }), -.02, .4, z * 1.016); if (z < 0) np.rotation.y = PI; }
    for (const x of [-.5, .42]) { add(M.G.rbox(.52, .14, 1.12, .05), tuftM, x, .58, 0); add(M.G.rbox(.12, .4, 1.12, .05), tuftM, x - .32, .8, 0);
      const bar = add(new THREE.CylinderGeometry(.024, .024, 1.1, 8), brass, x + .32, .86, 0); bar.rotation.x = PI / 2; for (const z of [-.5, .5]) add(new THREE.CylinderGeometry(.018, .018, .32, 6), brass, x + .32, .7, z); }
    const grab = add(new THREE.TorusGeometry(.36, .024, 6, 16, PI), brass, -1.06, .97, 0); grab.rotation.set(0, PI / 2, 0);
    if (i === 0) { const roll = add(new THREE.CylinderGeometry(.12, .12, 1.4, 20), crim, 1.15, .95, 0); roll.rotation.x = PI / 2;
      for (const z of [-.71, .71]) { const cap = add(new THREE.CylinderGeometry(.122, .122, .02, 20), brass, 1.15, .95, z); cap.rotation.x = PI / 2; const sp = add(spiral(.1, 2.2), brass, 1.15, .95, z * 1.02);
        const orn = add(spiral(.09, 1.6), brass, .9, .62, z * 1.02), orn2 = add(spiral(.07, 1.5), brass, .72, .48, z * 1.02); orn2.rotation.z = PI; if (z < 0) { sp.rotation.y = orn.rotation.y = orn2.rotation.y = PI; } }
      const st = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? .035 : .085; st.lineTo(Math.cos(a) * r, Math.sin(a) * r); } st.closePath();
      for (const z of [-.72, .72]) { const s = add(new THREE.ExtrudeGeometry(st, { depth: .015, bevelEnabled: false }), brass, .98, .76, z * 1.01); if (z < 0) s.rotation.y = PI; } }
    else { const db = add(new THREE.CylinderGeometry(.04, .04, .3, 8), iron, 1.3, .3, 0); db.rotation.z = PI / 2; for (const x of [1.42]) { const lk = add(new THREE.TorusGeometry(.06, .018, 6, 12), iron, x, .3, 0); lk.rotation.x = PI / 2; } }
    c.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); g.add(c); return c; };
  const cars = [0, 1, 2].map(mkCar), up0 = V(0, 1, 0), m4 = new THREE.Matrix4(), side = V(), upv = V();
  // a car lies on the chord between its axle points (+-0.72 m along the rail): on a sharp crest and in a dip both axles stay on the rail
  const set = s => { cars.forEach((c, i) => { const q = s - i * CAR_GAP, pa = at(q + .72), pb = at(q - .72), p = pa.clone().add(pb).multiplyScalar(.5), fwd = pa.sub(pb).normalize(); side.crossVectors(fwd, up0).normalize(); upv.crossVectors(side, fwd).normalize(); m4.makeBasis(fwd, upv, side); c.position.copy(p); c.quaternion.setFromRotationMatrix(m4);
    }); };
  set(3.5);
  return { cars, LOOP, CL, LS, ML, at, frame, set, arcOf, h: s => at(s).y };
}
