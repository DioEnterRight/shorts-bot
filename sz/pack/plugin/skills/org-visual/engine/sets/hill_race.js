// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_race.js: race start dressing for the hill line: a CITY RACE banner between two masts with strings of pennants, a podium with a railing in a
// red-cream-red drape with gold lines (no flag colours) (a speaker stands at y 1.5), a three-step stand with a striped awning behind the banner (27 spectator spots), a race board on posts
// ("10 STATIONS / 1 RATION OF COAL" with a map of ten numbered stations) with two crates of coal heaped to a chalk line under it, a table with a trophy cup;
// loose props: a checkered flag on a stick and a sealed scroll (for a speaker's hand). Everything faces +Z (the camera side).
// Units: metres, Y up. Local layout (x along the track, z toward the camera): banner masts at x +-2.9, z -0.6; podium x 0, z 0.9 (deck y 1.5); stand behind
//   (z -2.2 ... -3.8, rows at y .88 / 1.3 / 1.72); board at x +9; table at x -4.6, z 1.6. Footprint about 22 x 8 m.
// API: build(ctx, o) -> { group, flag, contract, spots: [{ x0, y0, z0 }] (spectator spots, local), P: { mayor, boardC, tableC } (local points), crowd(t, mood) }
//   o.at = [x, y, z] or Vector3 (world, ground under the podium), o.rot = 0, o.parent = ctx.scene, o.banner = 'CITY RACE', o.board = { title, ribbon }.
//   Spectators are characters (another library): pass o.drawPax(ctx2d, type, expression, look, blink, phase) and o.TYPES to get paper-card spectators on the
//   stand that cheer (crowd(t, 'cheer' | 'calm') every frame); without them the stand stays empty and o.spots lists the places.
// Light: any day state of the hill line ('hill', 'hillrace'). Demo: ?m=sets/hill_race (at the start of the hill line, x -8, z 17).
// Example: const R = await (await import('./hill_race.js')).build(ctx, { at: line.toWorld(-8, 0, 17), rot: line.rot });
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';
import * as SN from './hill_signs.js';
const { G } = M, PI = Math.PI, hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export async function build(ctx, o = {}) {
  const { drawPax = null, TYPES = [] } = o, at = o.at ? (o.at.isVector3 ? o.at : new THREE.Vector3(...o.at)) : new THREE.Vector3();
  const g = new THREE.Group(); g.name = 'hill_race'; g.position.copy(at); g.rotation.y = o.rot || 0; (o.parent || ctx.scene).add(g);
  const wood = M.timber('#8a6a44'), dark = M.timber('#5a4634'), cream = M.paint('#d6c79c', { rough: .7, coat: .15 }), red = M.paint('#b3222f', { rough: .5, coat: .4 }), brass = M.brass(.2), iron = M.iron(.5);
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; }, box = (w, h, d, x, y, z, mat, r = .015) => add(G.rbox(w, h, d, r).translate(x, y, z), mat);
  const sign = (w, h, draw, o = {}) => new THREE.MeshStandardMaterial({ map: canvasTex(w, h, draw), roughness: .8, envMapIntensity: .3, side: THREE.DoubleSide, ...o });
  // ── race banner: cloth between two masts, pennants on sagging strings ──
  for (const sx of [-2.9, 2.9]) { box(.2, 7.4, .2, sx, 3.7, -.6, wood, .03); const b = add(new THREE.SphereGeometry(.17, 12, 10).translate(sx, 7.5, -.6), brass); b.castShadow = false; }
  { const bm = new THREE.MeshStandardMaterial({ map: SN.texOf(SN.cityRaceCanvas({ text: o.banner })), roughness: .85, envMapIntensity: .3, side: THREE.DoubleSide });
    const ge = new THREE.PlaneGeometry(5.5, 1.38, 16, 2), p = ge.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .1 * Math.sin(p.getX(i) * 1.3) + .04 * Math.sin(p.getX(i) * 4.1 + p.getY(i) * 3)); ge.computeVertexNormals(); const b = add(ge, bm); b.position.set(0, 6.25, -.6);
    const cols = ['#b3222f', '#d6c79c', '#1f4a8a', '#e9b92e'], fm = cols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, side: THREE.DoubleSide })), rope = new THREE.MeshStandardMaterial({ color: '#6a5a44', roughness: .9 });
    const string = (a, b, sag, n) => { const pts = []; for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push(new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(0, -sag * Math.sin(u * PI), 0))); } const cv = new THREE.CatmullRomCurve3(pts); add(new THREE.TubeGeometry(cv, 16, .012, 4), rope, false);
      for (let k = 0; k < n; k++) { const u = (k + .5) / n, q = cv.getPoint(u), t = cv.getTangent(u), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.42, 0], 3)); tri.computeVertexNormals(); const f = add(tri, fm[k % 4], false); f.position.copy(q); f.rotation.y = Math.atan2(-t.z, t.x); f.rotation.z = (hash(k * 3.1 + sag) - .5) * .5; } };
    const V = (x, y, z) => new THREE.Vector3(x, y, z); string(V(-2.9, 7.3, -.6), V(-9.5, 3.4, .4), .8, 13); string(V(2.9, 7.3, -.6), V(11.2, 5.3, -.3), .7, 15); string(V(-2.9, 5.4, -.55), V(2.9, 5.4, -.55), .35, 11); }
  // ── podium: deck at 1.5 m with steps, a railing with a drape; higher than the top row of the stand, so a speaker stands out above it ──
  box(3.0, .12, 2.2, 0, 1.44, .9, wood); for (const sx of [-1.35, 1.35]) for (const zParam of [-.05, 1.85]) box(.14, 1.44, .14, sx, .72, zParam, dark, .02); for (let k = 0; k < 4; k++) box(1.0, .1, .5, -2.0 - k * .5, 1.2 - k * .33, 1.2, wood);
  { const dr = sign(512, 128, c => { for (let i = 0; i < 3; i++) { c.fillStyle = ['#b3222f', '#d6c79c', '#b3222f'][i]; c.fillRect(0, i * 43, 512, 43); if (i === 1) { c.fillStyle = '#c9a04a'; c.fillRect(0, 43, 512, 5); c.fillRect(0, 81, 512, 5); } } c.fillStyle = 'rgba(0,0,0,.14)'; for (let x = 0; x < 512; x += 64) { c.beginPath(); c.ellipse(x + 32, 128, 34, 46, 0, PI, 0); c.fill(); } }); const d = add(new THREE.PlaneGeometry(3.0, .62), dr, false); d.position.set(0, 1.92, 2.02);
    box(3.06, .07, .09, 0, 2.28, 2.0, wood, .02); for (const sx of [-1.48, 1.48]) box(.09, .86, .09, sx, 1.89, 2.0, wood, .02); }
  // ── stand behind the banner: three steps, striped awning, spectator spots (paper cards drawn by o.drawPax) ──
  const pax = [], spots = [];
  { for (let k = 0; k < 3; k++) { box(7.2, .1, .8, 0, .4 + k * .42, -2.2 - k * .82, wood); box(7.2, .4 + k * .42, .08, 0, (.4 + k * .42) / 2, -2.58 - k * .82, dark, .01); }
    const aw = sign(512, 64, c => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#d6c79c' : '#b3222f'; c.fillRect(i * 32, 0, 32, 64); } }); const a = add(new THREE.PlaneGeometry(7.8, 2.9), aw, true); a.position.set(0, 4.75, -3.3); a.rotation.x = -PI / 2 + .22; for (const sx of [-3.7, 3.7]) for (const zParam of [-1.95, -4.6]) box(.1, zParam < -3 ? 5.05 : 4.45, .1, sx, (zParam < -3 ? 5.05 : 4.45) / 2, zParam, wood, .02);
    const pg = new THREE.PlaneGeometry(.66, .825); for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { const n = spots.length, x0 = -3.2 + i * .8 + (k % 2) * .4 - .2, y0 = .88 + k * .42, z0 = -2.15 - k * .82; spots.push({ x0, y0, z0 }); if (!drawPax) continue;
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const m = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: .3, alphaTest: .5, roughness: .9 })); m.receiveShadow = true; m.position.set(x0, y0, z0); g.add(m);
        pax.push({ m, tex, c: cv.getContext('2d'), ty: TYPES[Math.floor(hash(n * 7.3 + 2) * TYPES.length)], h: hash(n * 3.1 + 5), h2: hash(n * 9.7 + 1), key: '', x0, y0, z0 }); } }
  // ── race board on the right: two lines and ten numbered roundels; under it two crates with a ration of coal heaped to a chalk line ──
  { const X = 9; for (const sx of [-1.75, 1.75]) box(.16, 5.3, .16, X + sx, 2.65, 0, wood, .03);
    const rb = SN.raceBoard(o.board); rb.position.set(X, 3.85, .12); g.add(rb);
    box(3.9, .14, .2, X, 5.3, .02, wood, .03);
    // crates (sets/hill_signs.js): planks, corner strips, a period label, a heap of lumps
    for (const [k, sx] of [[0, -.95], [1, .95]]) { const cg = SN.crate(k); cg.position.set(X + sx, .125, 1.5); g.add(cg); box(1.62, .09, 1.17, X + sx, .08, 1.5, dark, .01); } }
  // ── table with a trophy cup left of the podium; the scroll and the flag are loose props (for a speaker's hand) ──
  { const X = -4.6, Z = 1.6; box(1.2, .07, .8, X, .86, Z, wood); for (const sx of [-.5, .5]) for (const zParam of [-.3, .3]) box(.07, .86, .07, X + sx, .43, Z + zParam, dark, .01); const cl = add(new THREE.PlaneGeometry(1.26, .86).rotateX(-PI / 2).translate(X, .9, Z), new THREE.MeshStandardMaterial({ color: '#b3222f', roughness: .8 }), false);
    const cup = new THREE.Group(), prof = [[.1, 0], [.16, .02], [.05, .08], [.04, .2], [.17, .3], [.2, .5], [.19, .56]].map(([r, y]) => new THREE.Vector2(r, y)); cup.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 20), brass)); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.085, .018, 6, 14, PI), brass); h.position.set(s * .2, .42, 0); h.rotation.z = -s * PI / 2; cup.add(h); } cup.traverse(m => { if (m.isMesh) m.castShadow = true; }); cup.position.set(X, .9, Z); g.add(cup); }
  const flag = new THREE.Group(); { const st = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, 1.3, 8).translate(0, .65, 0), wood), ft = canvasTex(256, 192, c => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#f4f1e8' : '#17181c'; c.fillRect(i * 64, j * 64, 64, 64); } });
    const fg = new THREE.PlaneGeometry(.62, .46, 8, 1), p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .05 * Math.sin(p.getX(i) * 9)); fg.translate(.33, 1.05, 0); flag.add(st, new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: ft, roughness: .8, side: THREE.DoubleSide }))); flag.traverse(m => { if (m.isMesh) m.castShadow = true; }); flag.position.set(.9, 1.5, .9); g.add(flag); }
  const contract = new THREE.Group(); { const roll = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .42, 12).rotateZ(PI / 2), new THREE.MeshStandardMaterial({ color: '#efe6cc', roughness: .8 })), seal = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .02, 14).rotateX(PI / 2).translate(0, -.02, .05), new THREE.MeshStandardMaterial({ color: '#b3222f', roughness: .5 })), rib = new THREE.Mesh(new THREE.TorusGeometry(.047, .008, 5, 14).rotateY(PI / 2), new THREE.MeshStandardMaterial({ color: '#b3222f' })); contract.add(roll, seal, rib); contract.traverse(m => { if (m.isMesh) m.castShadow = true; }); contract.position.set(-4.75, .95, 1.55); g.add(contract); }
  const moods = { cheer: ['cheer', 'laugh', 'cheer', 'smile'], calm: ['smile', 'calm', 'smile', 'laugh'] };
  return { group: g, flag, contract, spots, P: { mayor: new THREE.Vector3(0, 1.5, .95), boardC: new THREE.Vector3(9, 3.85, 0), tableC: new THREE.Vector3(-4.6, .9, 1.6) },
    crowd(t, mood = 'cheer') { const set = moods[mood] || moods.calm; for (const p of pax) { const e = set[Math.floor(hash(p.h * 99 + Math.floor(t / (1.1 + p.h2) + p.h * 7)) * set.length)], bl = ((t + p.h * 5) % (2.2 + p.h2 * 2)) < .11 ? 1 : 0, ph = e === 'cheer' ? Math.floor(t * 9 + p.h * 4) & 3 : 0, key = e + bl + ph;
        if (key !== p.key) { p.key = key; drawPax(p.c, p.ty, e, [0, 0], bl, ph); p.tex.needsUpdate = true; } const hop = e === 'cheer' ? Math.abs(Math.sin(t * 7 + p.h * 6)) * .07 : 0; p.m.position.set(p.x0, p.y0 + hop, p.z0); p.m.rotation.z = Math.sin(t * 1.7 + p.h * 4) * .04; } } };
}

// demo: the race dressing at the start of the hill line (x -8, z 17), with the line, stations, slope dressing and meadows, light 'hillrace' (race morning),
//   sky hill_day. Views: 0 wide (banner, podium, stand, board), 1 podium, table and stand from above left, 2 race board with the coal crates, 3 from the side along the stand. ?view=<name>.
export async function demo(ctx) {
  ctx.setRange(.2, 4000);
  const line = await (await import('./hill_line.js')).build(ctx, { state: 'hillrace' }); await (await import('./hill_station.js')).build(ctx, line);
  const D = await (await import('./hill_dress.js')).build(ctx, line), MD = await (await import('./hill_meadow.js')).build(ctx, line);
  const R = await build(ctx, { parent: line.group, at: [-8, 0, 17] }); line.state('hillrace');
  const P = (x, y, z) => R.group.localToWorld(new THREE.Vector3(x, y, z)).toArray();
  const cams = { wide: [...P(.3, 2.3, 13.5), ...P(.3, 3.2, 0), 58], podium: [...P(-7.5, 4.4, 9.5), ...P(.5, 2.4, -.5), 50], board: [...P(7.4, 1.9, 7.2), ...P(9, 2.6, .5), 46], side: [...P(-13, 3.2, 7), ...P(4, 2.8, -1.5), 50] };
  const names = Object.keys(cams), pin = ctx.Q.get('view'); let cur = '';
  return { dur: names.length, update(t) { const n = pin && cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = cams[n];
    if (n !== cur) { cur = n; line.shadowAt(-6, { half: 24, z: 15 }); } D.update(t); MD.update(t); R.crowd(t); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(30, { max: 0 }); } };
}
