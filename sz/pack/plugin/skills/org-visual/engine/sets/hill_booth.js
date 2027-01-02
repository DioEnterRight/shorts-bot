// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_booth.js: Victorian ticket kiosk by the flat track: stone plinth, framed walls with panels, a steep shingle roof with an overhang, a finial ball,
// a hand-painted arched fair board on the roof (line name + TICKETS + price in a gold rosette), a striped awning over the ticket window with a brass grille and a
// counter, a poster and a timetable on the front, a hanging brass lantern, a bell, and queue posts with a rope.
// livery 'flat' is busy (open, a cashier card in the window, a worn path in front of the queue); livery 'hill' is deserted (shutter half down, a "Back soon!" card,
// a cobweb, weeds, a dusty rope).
// Units: metres, Y up. Origin = centre of the footprint on the ground; the front with the board and poster faces +Z, the window with the awning is on +X (the queue
//   runs from there along +X). Footprint 1.9 x 1.9 m (plinth 2.24), board top about 4.2 m.
// API: build(ctx, { livery = 'flat' | 'hill', line, price }) -> { group }  (line / price override the board and poster texts)
// Light: any day state. Signs from sets/hill_signs.js. Placed by sets/hill_town.js at crest 2 (turned .35 rad).
// Example: const k = (await import('./hill_booth.js')).build(ctx, { livery: 'flat' }); k.group.position.set(x, 0, z); scene.add(k.group);
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';
import * as SN from './hill_signs.js';
const { THREE, G } = M, PI = Math.PI;
const SPEC = { flat: { col: '#b3222f', dark: '#7d1722', trim: '#f1e6c6', line: 'FLAT LINE', price: '3¢', poster: ['ALL SUMMER', '3¢'], roof: '#6a3a34' }, hill: { col: '#1f8a52', dark: '#17633c', trim: '#e9c860', line: 'HILL LINE', price: '5¢', poster: ['BACK', 'SOON'], roof: '#3a5a48' } };
const star = (c, x, y, r0, r1, n) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.283 - PI / 2, r = i % 2 ? r0 : r1; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };

export function build(ctx, { livery = 'flat', line, price } = {}) {
  const S = SPEC[livery], busy = livery === 'flat', g = new THREE.Group(); g.name = 'kiosk_' + livery;
  const body = M.paint(S.col, { rough: .35, coat: .8 }), panel = M.paint(S.dark, { rough: .4, coat: .7 }), trim = M.paint(S.trim, { rough: .4, coat: .5 }), dark = M.paint('#1b1c20', { rough: .6, coat: .2 }), wood = M.timber('#8a6a44'), brass = M.brass(.22), stone = new THREE.MeshStandardMaterial({ color: '#a59d8c', roughness: .9 }), cope = new THREE.MeshStandardMaterial({ color: '#c9c2b2', roughness: .85 });
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; }, box = (w, h, d, x, y, z, mat, r = .012) => add(G.rbox(w, h, d, r).translate(x, y, z), mat);
  const W = 1.9, H = 2.35, Y0 = .28, hw = W / 2;
  box(W + .34, .2, W + .34, 0, .1, 0, stone, .03); box(W + .2, .09, W + .2, 0, .235, 0, cope, .02); box(W, H, W, 0, Y0 + H / 2, 0, body);
  // frames and panels on all four walls (the +Z front also has the poster, the +X side the window)
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, cs = Math.cos(a), sn = Math.sin(a), put = (w, h, t, u, y, mat, out = .012) => { const m = add(G.rbox(w, h, t, .008).translate(u, y, hw + out), mat, false); m.rotation.y = a; };
    put(.13, H, .13, -hw + .02, Y0 + H / 2, trim, -.05); put(W + .06, .14, .05, 0, Y0 + .07, trim); put(W + .06, .12, .05, 0, Y0 + H - .06, trim); put(W + .06, .08, .04, 0, Y0 + 1.02, trim);
    for (const u of [-.46, .46]) put(.74, .72, .03, u, Y0 + .56, panel); if (k !== 1) for (const u of [-.46, .46]) put(.74, 1.02, .03, u, Y0 + 1.62, panel); }
  // roof: four-sided pyramid with shingles and an overhang, soffit, finial ball with a spike
  { const sh = canvasTex(512, 512, c => { const Q = M.rng(livery.length * 5); for (let r = 0; r < 12; r++) for (let x = (r % 2) * -22; x < 512; x += 44) { const v = .72 + Q() * .4; c.fillStyle = S.roof; c.fillRect(x, r * 43, 44, 43); c.fillStyle = `rgba(${v > .92 ? '255,235,210' : '0,0,0'},${Math.abs(v - .92) * .7})`; c.beginPath(); c.roundRect(x + 1.5, r * 43 + 1, 41, 44, [0, 0, 12, 12]); c.fill(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, r * 43 + 40, 44, 3); } }, { repeat: true });
    const rg = new THREE.ConeGeometry((W + .7) * .7071, 1.25, 4, 1).rotateY(PI / 4).translate(0, Y0 + H + .625, 0), uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 1.6); add(rg, new THREE.MeshStandardMaterial({ map: sh, roughness: .8 }));
    box(W + .62, .07, W + .62, 0, Y0 + H + .02, 0, trim, .02); const fin = add(new THREE.SphereGeometry(.1, 14, 10).translate(0, Y0 + H + 1.32, 0), brass); fin.castShadow = false; add(new THREE.ConeGeometry(.035, .34, 8).translate(0, Y0 + H + 1.56, 0), brass, false); }
  // hand-painted board (sets/hill_signs.js): arched board with thickness and a brass strip, peeling paint on planks, shaded letters on an arc,
  //   price in a rosette. It stands in front of its posts (back of the board at +0.253, front of the posts at +0.24).
  { const sg = SN.boothSign(livery, { line, price }); sg.position.set(0, Y0 + H + .86, hw + .3); g.add(sg); const bk = add(G.rbox(2.3, .08, .08, .02).translate(0, Y0 + H + .14, hw + .2), wood); for (const sx of [-1, 1]) box(.08, .9, .08, sx * 1.0, Y0 + H + .5, hw + .2, wood, .01); }
  // front (+Z): framed poster and the timetable
  { const tp = SN.texOf(SN.boothPosterCanvas(livery, { line, price }));
    const ps = add(new THREE.PlaneGeometry(.66, .82), new THREE.MeshStandardMaterial({ map: tp, roughness: .7, alphaTest: .5 }), false); ps.position.set(-.46, Y0 + 1.62, hw + .042); ps.rotation.z = busy ? 0 : -.09; const fr = add(G.rbox(.74, .9, .03, .01).translate(-.46, Y0 + 1.62, hw + .02), wood, false);
    const tt = SN.texOf(SN.timetableCanvas());
    const t2 = add(new THREE.PlaneGeometry(.5, .62), new THREE.MeshStandardMaterial({ map: tt, roughness: .7 }), false); t2.position.set(.46, Y0 + 1.62, hw + .032); }
  // window on the +X side: arch, dark inside, brass grille, counter on brackets, striped awning; a cashier card or the shutter
  { const wx = hw + .014; box(.03, 1.0, .86, wx, Y0 + 1.52, 0, dark, .005); for (const z of [-.46, .46]) box(.07, 1.1, .07, wx + .02, Y0 + 1.52, z, trim, .01); box(.07, .08, 1.0, wx + .02, Y0 + 2.06, 0, trim, .01); box(.32, .06, 1.06, wx + .15, Y0 + 1.0, 0, wood, .012); for (const z of [-.42, .42]) box(.2, .2, .05, wx + .1, Y0 + .88, z, wood, .01);
    for (let k = -2; k <= 2; k++) { const b = add(new THREE.CylinderGeometry(.012, .012, .5, 6).translate(wx + .04, Y0 + 1.78, k * .16), brass, false); }
    const aw = canvasTex(256, 64, c => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4efe4' : S.col; c.fillRect(i * 32, 0, 32, 64); } }), ag = new THREE.PlaneGeometry(1.3, .78), am = add(ag, new THREE.MeshStandardMaterial({ map: aw, roughness: .8, side: THREE.DoubleSide })); am.position.set(wx + .34, Y0 + 2.22, 0); am.rotation.set(0, PI / 2, 0); am.rotateX(-1.05);
    for (const z of [-.6, .6]) { const st = add(new THREE.CylinderGeometry(.012, .012, .8, 6).rotateZ(.95).translate(wx + .33, Y0 + 1.86, z), brass, false); }
    if (busy) { const ck = canvasTex(128, 160, c => { c.clearRect(0, 0, 128, 160); c.fillStyle = '#2f3340'; c.beginPath(); c.moveTo(20, 160); c.quadraticCurveTo(24, 112, 64, 108); c.quadraticCurveTo(104, 112, 108, 160); c.fill(); c.fillStyle = '#fcfbf7'; c.strokeStyle = '#1d1722'; c.lineWidth = 5; c.beginPath(); c.arc(64, 68, 40, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#2a4a8a'; c.beginPath(); c.roundRect(26, 20, 76, 22, 6); c.fill(); c.stroke(); c.fillRect(22, 38, 84, 8);
        c.lineWidth = 4; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(64 + sx * 22, 62); c.lineTo(64 + sx * 8, 62); c.stroke(); c.fillStyle = '#1d1722'; c.beginPath(); c.ellipse(64 + sx * 15, 64, 5, 7, 0, 0, PI); c.fill(); } c.beginPath(); c.arc(64, 82, 12, .15 * PI, .85 * PI); c.stroke(); });
      const cl = add(new THREE.PlaneGeometry(.6, .75), new THREE.MeshStandardMaterial({ map: ck, emissiveMap: ck, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: .35, alphaTest: .5, roughness: .9 }), false); cl.position.set(hw - .1, Y0 + 1.5, 0); cl.rotation.y = PI / 2;
      const bell = add(new THREE.SphereGeometry(.07, 12, 8, 0, 7, 0, PI / 2).translate(wx + .16, Y0 + 1.03, .36), brass, false); }
    else { box(.035, .56, .84, wx + .03, Y0 + 1.76, 0, wood, .005); for (let k = 0; k < 5; k++) box(.04, .012, .84, wx + .035, Y0 + 1.52 + k * .11, 0, dark, .002); const cd = SN.texOf(SN.backSoonCanvas());
      const card = add(new THREE.PlaneGeometry(.44, .22), new THREE.MeshStandardMaterial({ map: cd, roughness: .7 }), false); card.position.set(wx + .06, Y0 + 1.3, .05); card.rotation.set(0, PI / 2, .12); } }
  // hanging lantern on a bracket (corner of the front), queue posts with a rope along +X
  { box(.05, .05, .5, hw - .1, Y0 + H - .25, hw + .25, dark, .01); const ln = new THREE.Group(), gl = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .2, 8), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: new THREE.Color('#ffcf66'), emissiveIntensity: .8, roughness: .3 })), cap = new THREE.Mesh(new THREE.ConeGeometry(.11, .1, 8).translate(0, .15, 0), brass), bot = new THREE.Mesh(new THREE.CylinderGeometry(.09, .06, .05, 8).translate(0, -.12, 0), brass); ln.add(gl, cap, bot); ln.position.set(hw - .1, Y0 + H - .5, hw + .46); ln.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.add(ln);
    const N = busy ? 6 : 3, rope = new THREE.MeshStandardMaterial({ color: busy ? '#b3222f' : '#8a7a5c', roughness: .8 }); for (const zParam of [-.62, .62]) for (let i = 0; i < N; i++) { const x = hw + .75 + i * 1.0; add(new THREE.CylinderGeometry(.03, .045, .95, 10).translate(x, .475, zParam), brass, true); add(new THREE.SphereGeometry(.055, 10, 8).translate(x, .97, zParam), brass, false);
        if (i < N - 1) { const pts = []; for (let q = 0; q <= 8; q++) pts.push(new THREE.Vector3(x + q / 8, .9 - .14 * Math.sin(q / 8 * PI), zParam)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, .017, 5), rope, false); } }
    if (busy) { const path = add(new THREE.PlaneGeometry(6.4, 1.0).rotateX(-PI / 2).translate(hw + 3.3, .015, 0), new THREE.MeshStandardMaterial({ color: '#a8875c', roughness: 1, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), false); path.renderOrder = 1; }
    else { const cw = canvasTex(256, 256, c => { c.clearRect(0, 0, 256, 256); c.strokeStyle = 'rgba(245,245,245,.9)'; c.lineWidth = 2.4; for (let a = 0; a < 7; a++) { const an = a / 6 * PI / 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(an) * 250, Math.sin(an) * 250); c.stroke(); } for (let r = 40; r < 250; r += 36) { c.beginPath(); c.arc(0, 0, r, 0, PI / 2); c.stroke(); } });
      const web = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: cw, transparent: true, depthWrite: false, toneMapped: false })); web.position.set(hw - .33, Y0 + H - .36, hw + .05); web.rotation.z = PI; g.add(web);
      const weed = new THREE.MeshStandardMaterial({ color: '#4c8a30', roughness: .9, side: THREE.DoubleSide }); for (let k = 0; k < 14; k++) { const b = add(new THREE.ConeGeometry(.035, .35 + (k % 4) * .12, 4).translate(0, .2, 0), weed, false); b.position.set(hw + .2 + (k * .37) % 1.6, .2, -.5 + (k * .23) % 1.1); b.rotation.set((k % 3 - 1) * .25, k, (k % 5 - 2) * .14); } } }
  return { group: g };
}
