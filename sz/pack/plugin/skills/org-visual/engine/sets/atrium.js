// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/atrium.js: atrium and lobby of the company headquarters (dressing of the sets/hq.js shell). A premium tech headquarters in a 'cold morning' palette:
// pale limestone, light oak, bronze, deep green. North wall around the LED wall (limestone portal, oak slats with light lines, brand lettering o.brand above it,
// living green walls left and right, a planter under the screen), a light sculpture of bronze rods high in front of the wall, balconies of floors 2-4 (oak upstands,
// bronze trims, light lines, posts and an oak handrail, planters with trailing plants, lounges on floors 2 and 3), a large-format stone floor with inlays,
// clad columns, an oak slat ceiling over the lobby, two trees in round planters with benches, seating groups on rugs, a coffee bar with a menu board,
// a reception desk with a hanging sign, turnstiles, a wayfinding totem, plants, bins. Motion: leaves sway gently, steam rises over the coffee machine.
// Units: metres, headquarters local frame (sets/hq_kit.js): atrium x -12..6, z -18..0, lobby under the slabs z 0..12, LED wall plane z = -17.85, x -7.5..1.5, y 2.4..8.22.
// build(ctx, o) -> { group, update(t), spots, cams, lights, ledWall, tree, tree2, kiosk, reception }
//   o.origin / o.rot as sets/hq.js (default HQ_ORIGIN); o.brand = lettering above the LED wall and on the reception desk (default 'HEADQUARTERS'), o.accent = mark colour;
//   o.ledWall = false leaves the LED wall out, an object passes options to props/ticker_wall.js (symbol, pct, loss, crawl ...; control it with ledWall.set({ drop, flip })).
//   spots (world): balcony marks b2a ... b4w, barista, customer, receptionist, walker1-3, lounge1-2, bench1-2 { pos, yaw, seated? } and crowd0 ... crowd23 under the wall.
//   cams (world): over, lobby, wall, wallWide, east, kiosk, reception, top.
// Kept clear: the crowd area under the wall + 1 m, a camera corridor x -3 +- 1.5 m (nothing below 3.94 m under the 2nd-floor slab), the walk to the revolving door;
// nothing hangs in front of the LED wall (the sculpture rods project above the screen frame from the wall cameras).
// Light: hq_cold (as in the source story) or any hq_* state with ctx.setState(name, true). Demo: sets/atrium_demo.js.
import * as THREE from 'three';
import { V, M, C, mixc, tone, clamp, lerp, TAU, revolve, cylG, PLANE, blobG, Soup, Leaves, leafMaterial, texPair, pnoise, pfbm, hash, fitText } from './atrium_kit.js';
import { ATRIUM, HQ as HQB, FLOORS, SLAB, P as HP, PAL as HPAL, HQ_ORIGIN, root, placeRoot, camsW, spotsW, toW, capFont, drawBrand } from './hq_kit.js';

const pick = (a, R) => a[Math.floor(R() * a.length) % a.length];
// plant kinds: leaf shape, length, width, tip tilt, colours
const SP = {
  philo: { kind: 'broad', len: [.19, .3], wk: [.95, 1.25], elev: [-.35, .3], cols: ['#3f7d2c', '#4f9234', '#336e27', '#5d9e3b'] },
  pothos: { kind: 'heart', len: [.1, .15], wk: [.95, 1.1], elev: [-.7, .15], cols: ['#7bab3c', '#96c252', '#679a33', '#b0cc66'] },
  fern: { kind: 'blade', len: [.26, .44], wk: [1.7, 2.4], elev: [-.55, .45], cols: ['#4c8a32', '#5e9d3c', '#3e7a2b'] },
  dark: { kind: 'round', len: [.07, .115], wk: [.9, 1.1], elev: [-.3, .5], cols: ['#2d5c29', '#376b30', '#26512a'] },
  silver: { kind: 'long', len: [.15, .23], wk: [.8, 1.0], elev: [-.2, .6], cols: ['#8db089', '#a2c19a', '#7c9d77'] },
  red: { kind: 'broad', len: [.13, .2], wk: [.8, 1.0], elev: [-.2, .4], cols: ['#7c3547', '#904354', '#6b2d3d'] },
  lime: { kind: 'round', len: [.08, .13], wk: [.9, 1.1], elev: [-.3, .4], cols: ['#a3c548', '#b8d55e', '#90b63f'] },
  grass: { kind: 'blade', len: [.3, .55], wk: [.7, 1.0], elev: [.5, 1.2], cols: ['#6f9c3e', '#82ad4a', '#5d8a35'] },
  tall: { kind: 'blade', len: [.55, .85], wk: [1.0, 1.3], elev: [1.0, 1.4], cols: ['#3f6e35', '#4f7f3c', '#5a8a45'] },
  fig: { kind: 'broad', len: [.26, .38], wk: [.9, 1.15], elev: [-.25, .5], cols: ['#2f6a2a', '#3c7d30', '#285c25'] },
};

export async function build(ctx, o = {}) {
  const { L, U } = ctx, PAL = { ...HPAL, green: o.accent || HPAL.green }, A = ATRIUM, HQ = HQB, FL = FLOORS, P = HP, rng = ctx.util.rng;
  await capFont();
  const G = root(ctx, 'atrium'); const nOnState = ctx.onState.length;

  // ── colours ─
  const K = {
    oak: C('#cfb48e'), oakL: C('#ddc8a6'), oakD: C('#a08466'), ash: C('#d8cbb3'), bronze: C('#80725f'), bronzeD: C('#3c3a37'),
    trav: C('#e2dfd7'), travD: C('#ccc8be'), basalt: C('#4b4c50'), white: C('#eceae4'), plaster: C('#e4e2dc'), felt: C('#24301f'), soil: C('#3a2b20'), black: C('#1c1d20'),
    green: C(PAL.green), charcoal: C('#394048'), leather: C('#7a5238'), fabA: C('#5b7182'), fabB: C('#c08a55'), fabC: C('#7f9a86'), fabD: C('#dcd4c6'), rugA: C('#6c7177'), rugB: C('#a7a092'),
    bark: C('#77634f'), stoneG: C('#9a968e'), cup: C('#f3f0ea'), chrome: C('#c9cdd2'),
  };
  // ── textures ─
  const floorT = texPair(1024, (u, v) => {                           // large-format limestone 1.2 x 1.2 m (tile 4.8 m), 7 mm joints, slab tone (some greyer), clouds, grains, veins
    const tx = u * 4, ty = v * 4, ci = Math.floor(tx), ri = Math.floor(ty), fx = tx - ci, fy = ty - ri, d = Math.min(fx, 1 - fx, fy, 1 - fy) * 1.2, hb = clamp((d - .002) / .005);
    const id = hash(ci + 3.1, ri + 7.7), id2 = hash(ri + 1.3, ci + 9.1), cl = pfbm(u, v, 6, 3, 2), fine = pnoise(u, v, 256, 9), sp = hash(Math.floor(u * 900) + .3, Math.floor(v * 900) + .7);
    const vein = Math.abs(Math.sin((u * 7 + v * 3 + pfbm(u, v, 8, 2, 5) * 1.6) * TAU * (1 + (id2 > .5)))), vk = (1 - Math.min(1, vein * 9)) * (id2 > .7 ? .06 : 0);
    const k = .93 + (id - .5) * .09 - (id < .2 ? .035 : 0) + (cl - .5) * .08 + (fine - .5) * .04 - (sp > .988 ? .13 : 0) + (sp < .01 ? .05 : 0) - vk;
    const kk = lerp(.55, k, hb), cool = id < .2 ? 3 : 0;
    return [hb * .85 + fine * .12, 204 * kk - cool, 202 * kk, 195 * kk + cool];
  }, 2.6);
  const woodT = texPair(256, (u, v) => { const w = pnoise(u * .5, v, 8, 21), g = Math.sin((u * 18 + w * 3.5) * TAU) * .5 + .5, fine = pnoise(u, v, 128, 22); const k = .9 + g * .07 + (fine - .5) * .07; return [g * .5 + fine * .2, 255 * k, 255 * k * .98, 255 * k * .96]; }, .9);
  const travT = texPair(512, (u, v) => {                               // limestone: blocks 1.2 x 0.6 m (tile 2.4 m), horizontal veining, pores
    const ry = v * 4, row = Math.floor(ry), fy = ry - row, rx = u * 2 + (row % 2) * .5, ci = Math.floor(rx), fx = rx - ci, d = Math.min(Math.min(fx, 1 - fx) * 1.2, Math.min(fy, 1 - fy) * .6), hb = clamp((d - .002) / .005);
    const id = hash(((ci % 2) + 2) % 2 + 11, row), band = pnoise(u * .25, v * 6, 24, 5), n = pnoise(u, v, 128, 6), pit = hash(Math.floor(u * 520) + .1, Math.floor(v * 520) + .9);
    const k = lerp(.62, .91 + id * .07 + (band - .5) * .12 + (n - .5) * .05 - (pit > .965 ? .14 : 0), hb);
    return [hb * .8 + band * .1 - (pit > .965 ? .25 : 0), 255 * k, 253 * k, 248 * k];
  }, 2.2);
  const fabT = texPair(128, (u, v) => { const a = Math.sin(u * TAU * 32) * .5 + .5, b = Math.sin(v * TAU * 32) * .5 + .5, n = pnoise(u, v, 32, 40); const k = .86 + (a * b) * .1 + (n - .5) * .08; return [a * b, 255 * k, 255 * k, 255 * k]; }, 1.2);
  const tm = (t, s) => ({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(s, s) });
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, ...o });
  const MAT = {
    plain: std({}), satin: std({ roughness: .5, metalness: .1 }), metal: std({ roughness: .45, metalness: .6 }), wood: std({ ...tm(woodT, .35), roughness: .6 }),
    trav: std({ ...tm(travT, .8), roughness: .72 }), fabric: std({ ...tm(fabT, .6), roughness: .95 }), blob: std({ roughness: .8 }), bark: std({ roughness: .9 }),
    ceil: std({ roughness: .9, emissive: '#f2f1ec', emissiveIntensity: .16 }),
    glass: ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#d4e6ea', roughness: .08, metalness: .1, opacity: .2, transparent: true, depthWrite: false, side: THREE.DoubleSide })),
  };
  // the sky light (IBL) is not shadowed indoors: under the slabs (local z > 0) it is dimmed (lobby uEnvK.x, upper floors uEnvK.y) so the sun patches from the south facade
  // and the practical lights stand out; the atrium void (z < 0) stays 1. Only the materials of this module (not the characters or the shell).
  const uEnvK = { value: new THREE.Vector4(ctx.Q.has('envk') ? +ctx.Q.get('envk') : .72, ctx.Q.has('envk') ? +ctx.Q.get('envk') : .8, 0, 0) };   // ?envk= tuning
  const uLoc = { value: new THREE.Matrix4() };
  const envPatch = (m, key) => { const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.uniforms.uEnvK = uEnvK; sh.uniforms.uLoc = uLoc;
      sh.vertexShader = 'uniform mat4 uLoc;\nvarying vec3 vWPa;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n\t{ vec4 wpa = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n\twpa = instanceMatrix * wpa;\n#endif\n\tvWPa = ( uLoc * modelMatrix * wpa ).xyz; }');
      sh.fragmentShader = 'uniform vec4 uEnvK;\nvarying vec3 vWPa;\n' + sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n\t{ float inL = smoothstep( .15, 1.6, vWPa.z ); float ek = mix( 1., vWPa.y < 4.1 ? uEnvK.x : uEnvK.y, inL ); iblIrradiance *= ek;\n#ifdef USE_ENVMAP\n\tradiance *= ek;\n#endif\n\t}'); };
    m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + '_envk_' + key; return m; };
  for (const [k, m] of Object.entries(MAT)) if (k !== 'glass') envPatch(m, k);
  const glow = (c, k0, k1) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k0 + k1 * .5, roughness: .6 }); ctx.onState.push((n, S) => { m.emissiveIntensity = k0 + k1 * S.lamps; }); return m; };
  MAT.glowW = glow('#ffe7c4', 2.2, 4.0); MAT.glowC = glow('#eef5ff', 2.0, 3.0); MAT.glowG = glow(PAL.green, 1.0, 1.6); MAT.bulb = glow('#ffd9a0', 3.0, 6.0);
  const S = {}; for (const [k, t] of [['ceil', 0], ['plain', 0], ['satin', 0], ['metal', 0], ['wood', 1.0], ['trav', 2.4], ['fabric', .5], ['blob', 0], ['bark', 0], ['glass', 0], ['glowW', 0], ['glowC', 0], ['glowG', 0], ['bulb', 0]]) S[k] = new Soup(t);
  const LV = new Leaves(), leafM = envPatch(leafMaterial(U), 'leaf'); LV.sat = .1;
  // local part turned about Y (oy = floor height): f(soup, lx, y, lz, w, h, d, colour, b) -> a box with its bottom at y
  const at = (ox, oz, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (lx, lz) => [ox + lx * c + lz * s, oz - lx * s + lz * c]; };
  const part = (ox, oz, ry, oy = 0) => { const f = at(ox, oz, ry); return (soup, lx, y, lz, w, h, d, col, b = .015) => { const [x, z] = f(lx, lz); soup.box(x, y + oy, z, w, h, d, col, b, ry); }; };
  const clump = (x, y, z, n, sp, R, { spread = TAU, yaw0 = 0, sway = 0, scale = 1 } = {}) => { const s = SP[sp];
    for (let i = 0; i < n; i++) LV.add(s.kind, x + (R() - .5) * .04, y, z + (R() - .5) * .04, yaw0 + (R() - .5) * spread, lerp(s.elev[0], s.elev[1], R()), R() * TAU, lerp(s.len[0], s.len[1], R()) * scale, lerp(s.wk[0], s.wk[1], R()), tone(pick(s.cols, R), R, .07), sway); };

  // hedge: an elongated round clump (dark core) covered with leaves along the surface normal, species in patches, white lilies above it
  const hedge = (x0, x1, y0, zc, d, h, seed) => { const R = rng(seed), L0 = x1 - x0, nb = Math.max(1, Math.round(L0 / .9));
    for (let i = 0; i < nb; i++) { const cx = x0 + (i + .5) * L0 / nb; S.blob.add(blobG(1, seed + i, 2, .18, .9), M(cx, y0 + h * .3, zc, 0, 0, 0, L0 / nb * .62, h * .8, d * .55), C('#2d5a27')); }
    const pal = [SP.philo.cols, SP.pothos.cols, SP.dark.cols, ['#5d9a3a', '#6fae44', '#4e8a33'], SP.silver.cols], kinds = ['broad', 'heart', 'round', 'broad', 'long'];
    const n = Math.round(L0 * 150);
    for (let i = 0; i < n; i++) { const u = R(), x = x0 + u * L0, th = lerp(-1.25, 1.25, R()), ny = Math.cos(th), nz = Math.sin(th), patch = Math.floor((Math.sin(x * 1.7 + seed) * .5 + .5) * 4.99 + (R() < .15 ? 1 : 0)) % 5;
      const yy = y0 + ny * h * (.75 + R() * .25), zz = zc + nz * d * .5 * (.85 + R() * .2), yaw = Math.atan2((R() - .5) * .6, nz), el = Math.asin(clamp(ny)) * .8 + (R() - .5) * .5;
      LV.add(kinds[patch], x + (R() - .5) * .03, yy, zz, yaw, el, R() * TAU, lerp(.12, .2, R()) * (kinds[patch] === 'round' ? .8 : 1), kinds[patch] === 'long' ? .9 : 1.05, tone(pick(pal[patch], R), R, .08), .2); }
    for (let i = 0; i < L0 * 3; i++) { const x = x0 + R() * L0, yy = y0 + h * (.9 + R() * .25), zz = zc + (R() - .5) * d * .5;
      S.bark.rod(V(x, yy - .2, zz), V(x, yy + .06, zz), .004, C('#5a7a3a'), 4); LV.add('heart', x, yy + .06, zz, R() * TAU, .9 + R() * .4, R() * TAU, .1, .75, C('#f4f2ea'), .25); }
  };
  // ── sign atlas (one canvas, one material; transparent background = cut-out letters) ─
  const AT = (() => { const W = 2048, H = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); let x = 0, y = 0, rowH = 0;
    return { add(w, h, draw) { if (x + w + 4 > W) { x = 0; y += rowH + 4; rowH = 0; } g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
        const r = [(x + .5) / W, 1 - (y + h - .5) / H, (x + w - .5) / W, 1 - (y + .5) / H]; x += w + 4; rowH = Math.max(rowH, h); return r; },
      tex() { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; } }; })();
  const F = (w, s) => `${w} ${s}px CapFont, Helvetica, sans-serif`;
  const brand = (g, w, h, { bg = null, fg = '#f4f3ee', sq = PAL.green, size = .78 } = {}) => drawBrand(g, w, h, { name: o.brand || 'HEADQUARTERS', bg, fg, mark: sq, size });
  const UVsign = AT.add(1536, 256, (g, w, h) => brand(g, w, h, { size: .74 }));
  const UVrecFront = AT.add(1024, 160, (g, w, h) => brand(g, w, h, { bg: '#1d1f22', size: .52 }));
  const UVrecSign = AT.add(512, 112, (g, w, h) => { g.fillStyle = '#efe9de'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2a28'; fitText(g, 'RECEPTION', w / 2, h / 2 + 2, w - 60, 54, 'CapFont', '700'); });
  const UVmenu = AT.add(1024, 300, (g, w, h) => { g.fillStyle = '#23272b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a5056'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#f2ead8'; fitText(g, 'COFFEE BAR', w / 2, 52, w - 200, 46, 'CapFont', '800'); g.fillStyle = PAL.green; g.fillRect(w / 2 - 70, 82, 140, 5);
    const items = [['ESPRESSO', '3.20'], ['CAPPUCCINO', '4.50'], ['FLAT WHITE', '4.80'], ['COLD BREW', '5.00'], ['MATCHA LATTE', '5.20'], ['CHAI', '4.60'], ['CROISSANT', '3.50'], ['BANANA BREAD', '3.80'], ['GRANOLA CUP', '4.90']];
    items.forEach(([n, p], i) => { const col = i % 3, row = Math.floor(i / 3), x = 50 + col * 320, y = 132 + row * 52; g.textAlign = 'left'; g.font = F(600, 26); g.fillStyle = '#e8e2d4'; g.fillText(n, x, y);
      g.textAlign = 'right'; g.fillStyle = '#c9b48a'; g.fillText(p, x + 280, y); g.fillStyle = 'rgba(232,226,212,.25)'; g.fillRect(x, y + 16, 280, 2); }); });
  const UVtotem = AT.add(256, 1024, (g, w, h) => { g.fillStyle = '#2c2a27'; g.fillRect(0, 0, w, h); g.fillStyle = PAL.green; g.fillRect(0, 0, w, 14);
    g.fillStyle = '#f1ece2'; fitText(g, 'ATRIUM', w / 2, 90, w - 40, 54, 'CapFont', '800'); g.fillStyle = 'rgba(241,236,226,.3)'; g.fillRect(28, 140, w - 56, 3);
    [['↑', 'ELEVATORS', 'A – D'], ['←', 'COFFEE BAR', 'LEVEL 1'], ['→', 'RECEPTION', 'VISITORS'], ['↓', 'MAIN EXIT', 'STREET'], ['↑', 'AUDITORIUM', 'LEVEL 2']].forEach(([ar, a, b], i) => { const y = 210 + i * 150;
      g.fillStyle = '#f1ece2'; g.font = F(800, 64); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(ar, 26, y + 12); fitText(g, a, 92 + (w - 110) / 2, y, w - 110, 28, 'CapFont', '800'); g.fillStyle = '#b5ab99'; fitText(g, b, 92 + (w - 110) / 2, y + 36, w - 110, 20, 'CapFont', '600'); });
    g.fillStyle = 'rgba(241,236,226,.5)'; fitText(g, 'HQ · BUILDING E', w / 2, h - 50, w - 50, 22, 'CapFont', '600'); });
  const UVbadge = AT.add(1024, 128, (g, w, h) => { g.fillStyle = '#1f2124'; g.fillRect(0, 0, w, h); g.fillStyle = PAL.green; g.fillRect(24, 34, 60, 60); g.fillStyle = '#1f2124'; g.fillRect(38, 48, 32, 32); g.fillStyle = '#eef0ec'; fitText(g, 'PLEASE TAP YOUR BADGE', w / 2 + 40, h / 2 + 2, w - 160, 50, 'CapFont', '700'); });
  const UVcup = AT.add(128, 64, (g, w, h) => { g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, w, h); g.fillStyle = PAL.green; g.fillRect(0, 22, w, 22); });
  const UVbins = [['RECYCLE', '#2f6fb0'], ['COMPOST', '#4f8a2e'], ['LANDFILL', '#55585d']].map(([t, c]) => AT.add(192, 64, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; fitText(g, t, w / 2, h / 2 + 2, w - 20, 30, 'CapFont', '800'); }));
  const atlasTex = AT.tex();
  const labelM = new THREE.MeshStandardMaterial({ map: atlasTex, roughness: .62, alphaTest: .5 }), glowLabelM = new THREE.MeshStandardMaterial({ map: atlasTex, emissiveMap: atlasTex, emissive: '#ffffff', emissiveIntensity: .45, roughness: .55, alphaTest: .5 });
  envPatch(labelM, 'label'); envPatch(glowLabelM, 'glabel'); ctx.onState.push((n, S2) => { glowLabelM.emissiveIntensity = .25 + .5 * S2.lamps; });
  const SL = new Soup(), SLG = new Soup();                             // signs (unlit / glowing), a PLANE with UVs from the atlas
  const label = (soup, uvr, x, y, z, w, h, ry = 0, rx = 0) => soup.add(PLANE, M(x, y, z, rx, ry, 0, w, h, 1), C('#ffffff'), uvr);

  // ════ 1. FLOOR: limestone 1.2 m with joints (aligned with the atrium edges), basalt and bronze inlays, door mat ═══
  { const w = HQ.x1 - HQ.x0, d = HQ.z1 - HQ.z0; for (const t of [floorT.map, floorT.normalMap]) t.repeat.set(w / 4.8, d / 4.8);
    const m = envPatch(new THREE.MeshStandardMaterial({ map: floorT.map, normalMap: floorT.normalMap, normalScale: new THREE.Vector2(.7, .7), roughness: .55 }), 'floor');
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); fl.rotation.x = -Math.PI / 2; fl.position.set((HQ.x0 + HQ.x1) / 2, .004, (HQ.z0 + HQ.z1) / 2); fl.receiveShadow = true; fl.name = 'atrium_floor'; G.add(fl);
    const inl = (x0, z0, x1, z1, c, h = .005) => S.plain.box((x0 + x1) / 2, .002, (z0 + z1) / 2, x1 - x0, h, z1 - z0, c, .001);
    const inm = (x0, z0, x1, z1, c) => S.metal.box((x0 + x1) / 2, .002, (z0 + z1) / 2, x1 - x0, .0055, z1 - z0, c, .001);
    inl(A.x0, A.z0, A.x0 + .36, A.z1 - .36, K.basalt); inl(A.x1 - .36, A.z0, A.x1, A.z1 - .36, K.basalt); inl(A.x0, A.z1 - .36, A.x1, A.z1, K.basalt);       // atrium perimeter
    inm(A.x0 + .5, A.z0, A.x0 + .53, A.z1 - .5, K.bronze); inm(A.x1 - .53, A.z0, A.x1 - .5, A.z1 - .5, K.bronze); inm(A.x0 + .5, A.z1 - .53, A.x1 - .5, A.z1 - .5, K.bronze);
    for (const x of [-6, -1.2, 3.6]) inm(x - .015, A.z0 + .5, x + .015, A.z1 - .53, K.bronze); for (const z of [-13.2, -8.4, -3.6]) inm(A.x0 + .53, z - .015, A.x1 - .53, z + .015, K.bronze);   // 4.8 m grid in the atrium
    inl(-10.8, 1.2, 4.8, 1.44, K.basalt); inl(-10.8, 10.56, 4.8, 10.8, K.basalt); inl(-10.8, 1.2, -10.56, 10.8, K.basalt); inl(4.56, 1.2, 4.8, 10.8, K.basalt);   // lobby field
    for (const x of [-6, -1.2]) inm(x - .015, 1.44, x + .015, 10.56, K.bronze); inm(-10.56, 6 - .015, 4.56, 6 + .015, K.bronze);
    S.plain.box(P.lobbyDoor.x, .002, 9.75, 3.6, .01, 1.5, C('#3a3b3e'), .003); for (let i = 0; i < 16; i++) S.plain.box(P.lobbyDoor.x - 1.7 + i * .227, .01, 9.75, .07, .006, 1.4, C('#4b4c50'), .002);   // door mat
  }

  // ════ 2. NORTH WALL ═══
  const zW = A.z0, LW = P.ledWall, FR = { x0: LW.x0 - .25, x1: LW.x1 + .25, y0: LW.y0 - .25, y1: LW.y1 + .25 }, PO = { x0: FR.x0 - .55, x1: FR.x1 + .55, y0: FR.y0 - .5, y1: FR.y1 + .55 };
  const GW = { L0: A.x0 + .12, L1: PO.x0 - .12, R0: PO.x1 + .12, R1: A.x1 - .12, y0: .62, y1: 11.85 };     // green walls
  { const dz = .4, zc = zW + dz / 2;
    S.trav.boxc((PO.x0 + PO.x1) / 2, PO.y0 / 2, zW + .03, PO.x1 - PO.x0, PO.y0, .06, K.trav, .004);                                          // cladding of the low zone
    S.trav.boxc((PO.x0 + PO.x1) / 2, (PO.y0 + FR.y0) / 2, zc, PO.x1 - PO.x0, FR.y0 - PO.y0, dz, K.trav, .012);                              // portal: bottom lintel (shelf)
    S.trav.boxc((PO.x0 + PO.x1) / 2, (FR.y1 + PO.y1) / 2, zc, PO.x1 - PO.x0, PO.y1 - FR.y1, dz, K.trav, .012);
    S.trav.boxc((PO.x0 + FR.x0) / 2, (FR.y0 + FR.y1) / 2, zc, FR.x0 - PO.x0, FR.y1 - FR.y0, dz, K.trav, .012);
    S.trav.boxc((FR.x1 + PO.x1) / 2, (FR.y0 + FR.y1) / 2, zc, PO.x1 - FR.x1, FR.y1 - FR.y0, dz, K.trav, .012);
    for (const [x0, y0, x1, y1] of [[FR.x0 - .05, FR.y0 - .05, FR.x1 + .05, FR.y0], [FR.x0 - .05, FR.y1, FR.x1 + .05, FR.y1 + .05], [FR.x0 - .05, FR.y0, FR.x0, FR.y1], [FR.x1, FR.y0, FR.x1 + .05, FR.y1]])
      S.metal.boxc((x0 + x1) / 2, (y0 + y1) / 2, zW + dz + .005, x1 - x0, y1 - y0, .03, K.bronzeD, .004);
    S.glowG.boxc((FR.x0 + FR.x1) / 2, FR.y0 - .085, zW + dz + .012, FR.x1 - FR.x0 - .4, .022, .012, K.green, .003);                     // accent line under the screen
    // pale oak slats above the portal (and above the green walls) on a dark grey ground, vertical light lines, two bronze bands with light
    S.plain.boxc((A.x0 + A.x1) / 2, (PO.y1 + HQ.roof) / 2, zW + .008, A.x1 - A.x0 + .4, HQ.roof - PO.y1, .016, K.charcoal, .002);
    const LL = [-7.3, -5.9, -.1, 1.3];
    for (let x = A.x0 + .05, i = 0; x < A.x1 - .03; x += .095, i++) { if (LL.some(q => Math.abs(q - x) < .06)) continue; const inP = x > PO.x0 - .02 && x < PO.x1 + .02, y0 = inP ? PO.y1 : GW.y1 + .2, y1 = HQ.roof - .05;
      S.wood.boxc(x, (y0 + y1) / 2, zW + .045, .066, y1 - y0, .06, tone(K.ash, rng(i * 7 + 3), .05), .006); }
    for (const x of LL) for (const [y0, y1] of [[PO.y1 + .12, 12.0], [12.5, HQ.roof - .75]]) { S.glowW.boxc(x, (y0 + y1) / 2, zW + .03, .03, y1 - y0, .02, K.white, .003); S.metal.boxc(x, (y0 + y1) / 2, zW + .02, .07, y1 - y0, .02, K.bronzeD, .003); }
    for (const yb of [12.05, HQ.roof - .7]) { S.metal.boxc((A.x0 + A.x1) / 2, yb + .2, zW + .1, A.x1 - A.x0 + .3, .4, .14, K.bronze, .01); S.glowW.boxc((A.x0 + A.x1) / 2, yb - .005, zW + .14, A.x1 - A.x0 - .2, .015, .03, K.white, .002); }
    S.metal.boxc((PO.x0 + PO.x1) / 2, PO.y1 + .03, zW + .2, PO.x1 - PO.x0 + .02, .06, .42, K.bronze, .01);                                // trim above the portal
    label(SLG, UVsign, (LW.x0 + LW.x1) / 2, PO.y1 + .95, zW + .14, 5.4, .9);                                                             // brand lettering (abstract mark + o.brand)
    // plinth: shadow gap; planter under the screen (bronze, oak rim) with dense low greenery and taller tufts
    S.plain.boxc((PO.x0 + PO.x1) / 2, .04, zW + .07, PO.x1 - PO.x0, .08, .03, K.black, .002);
    const px0 = LW.x0 - .1, px1 = LW.x1 + .1, pd = .42, pz = zW + .07 + pd / 2, R = rng(51);
    S.metal.box((px0 + px1) / 2, 0, pz, px1 - px0, .48, pd, K.bronzeD, .01); S.wood.box((px0 + px1) / 2, .48, pz, px1 - px0 + .04, .045, pd + .04, K.oakD, .006);
    S.plain.box((px0 + px1) / 2, .44, pz, px1 - px0 - .1, .05, pd - .1, K.soil, .004);
    hedge(px0 + .08, px1 - .08, .47, pz, pd - .06, .44, 52);
    for (let x = px0 + .9; x < px1 - .4; x += 2.1 + R() * .6) clump(x, .62, pz - .02, 9, 'tall', R, { sway: .2, scale: .8 });
    for (let x = px0 + .5; x < px1; x += 1.5) S.glowW.boxc(x, .505, zW + .09, .12, .01, .05, K.white, .002);
  }

  // ════ 3. GREEN WALLS: bronze frame, felt, dense layered greenery in flowing bands of species, gutter below, light cornice above ═══
  const livingWall = (x0, x1, seed) => { const R = rng(seed), y0 = GW.y0, y1 = GW.y1, cx = (x0 + x1) / 2;
    S.plain.boxc(cx, (y0 + y1) / 2, zW + .02, x1 - x0, y1 - y0, .03, K.felt, .004);
    for (const [bx0, by0, bx1, by1] of [[x0 - .08, y0 - .04, x0, y1 + .04], [x1, y0 - .04, x1 + .08, y1 + .04]]) S.metal.boxc((bx0 + bx1) / 2, (by0 + by1) / 2, zW + .16, bx1 - bx0, by1 - by0, .3, K.bronzeD, .008);
    S.metal.boxc(cx, y1 + .09, zW + .2, x1 - x0 + .2, .18, .4, K.bronze, .01); S.glowW.boxc(cx, y1 - .005, zW + .33, x1 - x0 - .1, .012, .03, K.white, .002);
    S.metal.box(cx, 0, zW + .26, x1 - x0 + .2, y0, .5, K.bronzeD, .01); S.wood.box(cx, y0 - .02, zW + .26, x1 - x0 + .24, .045, .54, K.oakD, .006);
    const order = ['philo', 'pothos', 'fern', 'dark', 'silver', 'lime', 'philo', 'dark', 'fern', 'red', 'pothos', 'dark'];
    for (let y = y0 + .05; y < y1 - .02; y += .08) for (let x = x0 + .04; x < x1 - .02; x += .08) {
      const jx = x + (R() - .5) * .07, jy = y + (R() - .5) * .07, band = Math.floor((jy * .38 + jx * .33 * (seed % 2 ? 1 : -1) + .6 * Math.sin(jx * 1.2 + jy * .37 + seed) + .3 * Math.sin(jy * 1.9 - jx * .7)) * 1.05 + 60);
      const s = SP[order[band % order.length]], n = 1 + (R() < .6 ? 1 : 0);
      for (let k = 0; k < n; k++) LV.add(s.kind, jx, jy, zW + .045 + R() * .12, (R() - .5) * 1.7, lerp(s.elev[0], s.elev[1], R()), R() * TAU, lerp(s.len[0], s.len[1], R()), lerp(s.wk[0], s.wk[1], R()), tone(pick(s.cols, R), R, .08), 0);
    }
    for (let x = x0 + .3; x < x1; x += .7) S.glowW.boxc(x, y0 + .03, zW + .5, .1, .01, .05, K.white, .002);
  };
  livingWall(GW.L0, GW.L1, 7); livingWall(GW.R0, GW.R1, 8);

  // ════ 4. LIGHT SCULPTURE: two groups of bronze rods with glowing ends (left and right of the lettering, which they leave free), lowest by the lettering, rising outward, bottom >= 9.5 m, wires to the skylight ═══
  { const R = rng(91), cxS = (LW.x0 + LW.x1) / 2;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) {
      const side = i < 6 ? -1 : 1, x = cxS + side * (2.05 + (i % 6) * .55 + (j % 2) * .27), z = zW + 1.5 + j * .8, yb = 9.5 + 1.1 * ((i % 6) / 5) + .3 * (.5 + .5 * Math.sin(i * 1.7 + j * 1.15)), len = .8 + R() * .6;
      S.metal.add(cylG(.032, len, 12, .006), M(x, yb + .14 + len / 2, z), K.bronze); S.bulb.add(cylG(.03, .14, 12, .004), M(x, yb + .07, z), K.white);
      S.plain.add(cylG(.004, HQ.roof - .32 - (yb + .14 + len), 4), M(x, (yb + .14 + len + HQ.roof - .32) / 2, z), K.black);
    }
  }

  // ════ 5. BALCONIES of floors 2-4 ═══
  const edges = [{ a: [A.x0, A.z1], b: [A.x1, A.z1], out: [0, -1], ry: 0, id: 'S' }, { a: [A.x0, A.z0], b: [A.x0, A.z1], out: [1, 0], ry: Math.PI / 2, id: 'W' }, { a: [A.x1, A.z0], b: [A.x1, A.z1], out: [-1, 0], ry: Math.PI / 2, id: 'E' }];
  const spots = {};
  const railSpot = (name, e, s, fy) => { const x = e.a[0] + (e.b[0] - e.a[0]) * s - e.out[0] * .42, z = e.a[1] + (e.b[1] - e.a[1]) * s - e.out[1] * .42;
    spots[name] = { pos: V(x, fy, z), yaw: Math.atan2((LW.x0 + LW.x1) / 2 - x, zW - z) }; };
  const spotPlan = [['b2a', 'S', .14, 1], ['b2b', 'S', .33, 1], ['b2c', 'S', .72, 1], ['b2d', 'S', .9, 1], ['b2w', 'W', .45, 1], ['b3a', 'S', .24, 2], ['b3b', 'S', .76, 2], ['b3e', 'E', .35, 2], ['b3w', 'W', .7, 2], ['b4a', 'S', .4, 3], ['b4w', 'W', .3, 3]];
  for (let fi = 1; fi < FL.length; fi++) { const fy = FL[fi];
    for (const e of edges) { const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), ux = (e.b[0] - e.a[0]) / len, uz = (e.b[1] - e.a[1]) / len, cx = (e.a[0] + e.b[0]) / 2, cz = (e.a[1] + e.b[1]) / 2, ox = e.out[0], oz = e.out[1];
      const ext = e.id === 'S' ? .14 : 0, L2 = len + ext * 2, yawOut = Math.atan2(ox, oz);
      S.wood.boxc(cx + ox * .055, fy - .2, cz + oz * .055, e.ry ? .05 : L2, .52, e.ry ? L2 : .05, K.oak, .008);                                     // oak upstand from the ceiling to the floor + 6 cm
      S.metal.boxc(cx + ox * .07, fy - .475, cz + oz * .07, e.ry ? .09 : L2, .03, e.ry ? L2 : .09, K.bronze, .006);                                // bronze bottom trim (flush with the ceiling)
      S.glowW.boxc(cx + ox * .085, fy - .49, cz + oz * .085, e.ry ? .02 : L2 - .1, .01, e.ry ? L2 - .1 : .02, K.white, .002);                       // light line under the edge
      if (!(fi === 1 && e.id === 'S')) S.glowC.boxc(cx - ox * .55, fy - SLAB - .012, cz - oz * .55, e.ry ? .05 : L2 - .3, .02, e.ry ? L2 - .3 : .05, K.white, .002);   // light in the ceiling (the lobby has its own)
      if (!(fi === 1 && e.id === 'S')) for (let s = .9; s < len - .5; s += 1.6) { const dx = e.a[0] + ux * s - ox * 1.0, dz = e.a[1] + uz * s - oz * 1.0;                          // downlights in the ceiling
        S.metal.add(cylG(.075, .012, 20), M(dx, fy - SLAB - .006, dz), K.bronze); S.bulb.add(cylG(.05, .006, 16), M(dx, fy - SLAB - .014, dz), K.white); }
      S.wood.boxc(cx, fy + 1.115, cz, e.ry ? .1 : L2, .05, e.ry ? L2 : .1, K.oakL, .012);                                                           // oak handrail
      S.glowW.boxc(cx - ox * .045, fy + 1.08, cz - oz * .045, e.ry ? .012 : L2 - .2, .01, e.ry ? L2 - .2 : .012, K.white, .002);                   // light under the handrail
      for (let s = 0; s <= len + .01; s += 1.5) S.metal.box(e.a[0] + ux * s, fy + .02, e.a[1] + uz * s, .045, 1.07, .045, K.bronzeD, .006);        // posts
      // planters: trough behind the glass, a mound of leaves above the handrail, dense trailing vines out into the atrium (short on the south edge of floor 2, none over the camera corridor)
      const R = rng(fi * 31 + e.id.charCodeAt(0)), taken = spotPlan.filter(q => q[1] === e.id && q[3] === fi).map(q => q[2] * len);
      for (let s = 1.6; s < len - 1.2; s += 3.1 + R() * .8) {
        if (taken.some(q => Math.abs(q - s) < 1.6)) continue;
        const px = e.a[0] + ux * s, pz = e.a[1] + uz * s, corr = fi === 1 && e.id === 'S' && px > -5.6 && px < -.4;   // over the camera corridor: vines end at >= 4.28 m
        const ix = px - ox * .3, iz = pz - oz * .3, tl = 1.9;
        S.metal.box(ix, fy, iz, e.ry ? .36 : tl, .62, e.ry ? tl : .36, K.bronzeD, .01); S.plain.box(ix, fy + .58, iz, e.ry ? .3 : tl - .06, .05, e.ry ? tl - .06 : .3, K.soil, .004);
        for (let k = 0; k < 9; k++) { const t2 = (k + .5) / 9 - .5; clump(ix + ux * t2 * tl, fy + .62, iz + uz * t2 * tl, 9, k % 3 ? 'pothos' : 'philo', R, { yaw0: yawOut, spread: 2.6, sway: .15 });
          clump(ix + ux * t2 * tl + ox * .12, fy + .92 + R() * .16, iz + uz * t2 * tl + oz * .12, 8, k % 2 ? 'philo' : 'pothos', R, { yaw0: yawOut, spread: 3.4, sway: .25, scale: 1.15 }); }
        const hang = corr ? [.8, 1.4] : fi === 1 && e.id === 'S' ? [1.0, 1.55] : [1.5, 3.0];
        for (let k = 0; k < 5; k++) { const t0 = (k + .5) / 5 - .5, ns = 3 + (R() < .5 ? 1 : 0), cols = [SP.pothos.cols, ['#4f8a33', '#5d9a3a', '#3f7a2c'], ['#9fc456', '#b6d26a', '#8ab24a']][(k + fi) % 3];   // cascades of 3-4 vines
          for (let j = 0; j < ns; j++) { const t2 = t0 + (R() - .5) * .12, sx = px + ux * t2 * tl, zParam = pz + uz * t2 * tl, Lh = lerp(hang[0], hang[1], R()) * (j === 0 ? 1 : .5 + R() * .45), top = fy + 1.2, ph = R() * 6;
            for (let d = 0; d < Lh; d += .055) { const sw = d / Lh, o1 = .07 + .14 * Math.sin(Math.min(1, d / .35) * 1.57), wob = Math.sin(d * 2.2 + ph) * .07, bx = sx + ox * o1 + ux * wob, bz = zParam + oz * o1 + uz * wob;
              for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + d * 3, ca = Math.cos(a) * .035, sa = Math.sin(a) * .035;
                LV.add(R() < .7 ? 'heart' : 'round', bx + ux * ca + ox * sa, top - d + (R() - .5) * .03, bz + uz * ca + oz * sa, yawOut + Math.cos(a) * 1.3 + (R() - .5) * .8, (R() - .5) * .9, R() * TAU, lerp(.09, .15, R()) * (1 - sw * .3), 1, tone(pick(cols, R), R, .09), .3 + sw * .9); } } } }
      }
    }
  }
  for (const [n, e, s, fi] of spotPlan) railSpot(n, edges.find(q => q.id === e), s, FL[fi]);

  // ════ furniture (helpers; oy = floor height) ═══
  const sofa = (ox, oz, ry, len, col, oy = 0) => { const p = part(ox, oz, ry, oy);
    p(S.metal, 0, 0, 0, len - .1, .08, .74, K.bronzeD, .01); p(S.fabric, 0, .08, 0, len, .3, .86, col, .05); p(S.fabric, 0, .38, -.3, len - .1, .48, .26, col, .07);
    for (const s of [-1, 1]) p(S.fabric, s * (len / 2 - .08), .38, .02, .16, .22, .8, col, .05);
    const nS = Math.round(len / .75); for (let i = 0; i < nS; i++) p(S.fabric, -len / 2 + .2 + (i + .5) * (len - .4) / nS, .38, .1, (len - .4) / nS - .03, .14, .58, col.clone().multiplyScalar(1.04), .05);
    p(S.fabric, -len / 2 + .5, .52, -.08, .42, .36, .14, K.fabD, .06); };
  const armchair = (ox, oz, ry, col, oy = 0) => { const p = part(ox, oz, ry, oy);
    for (const [lx, lz] of [[-.32, -.3], [.32, -.3], [-.32, .3], [.32, .3]]) p(S.metal, lx, 0, lz, .04, .18, .04, K.bronzeD, .005);
    p(S.fabric, 0, .18, 0, .8, .24, .78, col, .05); p(S.fabric, 0, .42, -.29, .78, .42, .2, col, .07); for (const s of [-1, 1]) p(S.fabric, s * .33, .42, .02, .14, .2, .72, col, .05);
    p(S.fabric, 0, .42, .06, .52, .12, .56, col.clone().multiplyScalar(1.05), .05); };
  const table = (ox, oz, r, h, oy = 0) => { S.metal.add(cylG(.05, h - .03, 12), M(ox, oy + (h - .03) / 2, oz), K.bronzeD); S.metal.add(cylG(r * .55, .02, 24, .005), M(ox, oy + .01, oz), K.bronzeD); S.wood.add(cylG(r, .035, 36, .01), M(ox, oy + h - .0175, oz), K.oak); };
  const lamp = (ox, oz, oy = 0) => { S.metal.add(cylG(.16, .025, 24, .008), M(ox, oy + .0125, oz), K.bronzeD); S.metal.add(cylG(.012, 1.45, 8), M(ox, oy + .75, oz), K.bronze);
    S.fabric.add(revolve([[.2, 0], [.16, .3], [.15, .3], [.19, 0]], 24), M(ox, oy + 1.42, oz), C('#efe6d4')); S.bulb.add(cylG(.12, .01, 16), M(ox, oy + 1.43, oz), K.white); };
  // pendant lamp: bronze shade (outer shell + a darker inner shell, so the open bottom never shows through), wire, glowing disc
  const pendant = (ox, oz, ytop, yb) => { S.plain.add(cylG(.004, ytop - yb - .2, 4), M(ox, (ytop + yb + .2) / 2, oz), K.black);
    S.metal.add(revolve([[.16, 0], [.19, 0], [.17, .02], [.06, .19], [.02, .2]], 24), M(ox, yb, oz), K.bronze); S.metal.add(revolve([[.018, .196], [.055, .186], [.165, .02], [.155, .004]], 24), M(ox, yb, oz), K.bronzeD); S.bulb.add(cylG(.13, .01, 16), M(ox, yb + .005, oz), K.white); };
  const rug = (ox, oz, w, d, ca, cb, ry = 0, oy = 0) => { const p = part(ox, oz, ry, oy); p(S.fabric, 0, .004, 0, w, .012, d, ca, .004); p(S.fabric, 0, .006, 0, w - .24, .012, d - .24, cb, .004); p(S.fabric, 0, .008, 0, w - .5, .012, d - .5, ca.clone().lerp(cb, .5), .004); };
  const items = (ox, oz, h, R, oy = 0) => { S.plain.box(ox - .1, oy + h, oz + .05, .24, .012, .31, C('#d9473a'), .002, R() - .5); S.plain.box(ox - .08, oy + h + .012, oz + .03, .22, .01, .29, C('#efe9dc'), .002, R() - .5);
    S.plain.add(revolve([[0, 0], [.04, 0], [.045, .09], [.04, .09], [0, .01]], 16), M(ox + .16, oy + h, oz - .1), K.cup); };
  const pot = (ox, oz, h, R, kind = 'fig', oy = 0) => { S.plain.add(revolve([[0, 0], [.22, 0], [.27, h * .3], [.26, h * .3], [0, h * .29]], 24), M(ox, oy, oz), C('#d7d3cb'));
    S.plain.add(cylG(.24, .02, 20), M(ox, oy + h * .29, oz), K.soil);
    if (kind === 'fig') { const st = V(ox, oy + h * .29, oz); for (let s = 0; s < 3; s++) { const a = s * 2.1 + R(), top = V(ox + Math.cos(a) * .18, oy + h * (.85 + R() * .2), oz + Math.sin(a) * .18); S.bark.rod(st, top, .018, K.bark, 6);
        for (let q = 0; q < 26; q++) { const tt = .35 + R() * .65, pp = st.clone().lerp(top, tt); LV.add('broad', pp.x, pp.y, pp.z, R() * TAU, lerp(-.3, .6, R()), R() * TAU, lerp(.24, .36, R()), 1.05, tone(pick(SP.fig.cols, R), R, .07), .2); } } }
    else for (let q = 0; q < 22; q++) LV.add('blade', ox + (R() - .5) * .2, oy + h * .29, oz + (R() - .5) * .2, R() * TAU, lerp(1.1, 1.45, R()), R() * TAU, lerp(.6, 1.0, R()) * h * .7, 1.1, tone(R() < .5 ? '#3f6e35' : '#5a8a45', R, .08), .1); };

  // lounges on floors 2 and 3 behind the south balustrade (seen above the lobby)
  for (const fy of [FL[1], FL[2]]) { const R = rng(Math.round(fy * 10)), yc = fy + 3.55;
    for (const [gx, col, cc] of [[-8.4, C('#2f6f73'), C('#d0a03c')], [2.1, C('#b8553f'), K.fabC]]) { rug(gx, 3.5, 3.4, 2.5, K.rugA, K.rugB, 0, fy); sofa(gx, 4.55, Math.PI, 2.4, col, fy); armchair(gx - 1.5, 3.3, Math.PI * .6, cc, fy); armchair(gx + 1.5, 3.3, -Math.PI * .6, cc, fy);
      table(gx, 3.4, .45, .42, fy); items(gx, 3.4, .42, R, fy); pot(gx + 2.35, 4.9, 1.9, R, 'fig', fy); for (let k = -1; k <= 1; k++) pendant(gx + k * .85, 3.5, yc, fy + 2.35); }
    pot(-3.0, 1.0, 1.6, R, 'snake', fy); pot(5.2, 1.0, 1.5, R, 'snake', fy); }

  // ════ 6. LOBBY: columns (oak slats, white plaster), oak slat ceiling with light strips ═══
  const COLS = [[-6.6, .75], [2.6, .75], [-9.6, 6.6], [4.6, 6.6], [A.x0, .4], [A.x1, .4]];
  for (const [x, z] of COLS) { const ytop = FL[1] - SLAB;
    S.metal.add(cylG(.32, .1, 28, .01), M(x, .05, z), K.bronzeD); S.wood.add(cylG(.29, 2.5, 28, .01), M(x, 1.35, z), K.oakD);
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; S.wood.box(x + Math.sin(a) * .3, .1, z + Math.cos(a) * .3, .045, 2.5, .03, tone(K.oak, rng(i + Math.round(x * 7)), .05), .006, a); }
    S.metal.add(cylG(.33, .05, 28, .01), M(x, 2.625, z), K.bronze); S.plain.add(cylG(.27, ytop - 2.65, 24), M(x, (ytop + 2.65) / 2, z), K.plaster);
    S.glowW.add(cylG(.275, .015, 24), M(x, 2.66, z), K.white); }
  { const x0 = -11.6, x1 = 5.6, z0 = 1.7, z1 = 11.45, yb = 3.8, ytop = FL[1] - SLAB;
    S.plain.boxc((x0 + x1) / 2, ytop - .012, (z0 + z1) / 2, x1 - x0 + .2, .02, z1 - z0 + .2, K.charcoal, .002);
    let i = 0; for (let x = x0; x <= x1 + .001; x += .13, i++) { if (i % 20 === 10) { S.glowC.boxc(x, yb + .02, (z0 + z1) / 2, .05, .02, z1 - z0, K.white, .002); continue; }
      S.wood.boxc(x, yb + .06, (z0 + z1) / 2, .045, .12, z1 - z0, tone(K.ash, rng(i), .05), .006); }
    S.metal.boxc((x0 + x1) / 2, yb + .02, z0 - .03, x1 - x0 + .1, .1, .04, K.bronze, .006);
  }
  // ceiling at the edge above the lobby (z 0..1.7): clean white plaster, two recessed light slots with a bronze lip, a bronze reveal in front of the slat field
  { const ys = FL[1] - SLAB; S.ceil.boxc((A.x0 + A.x1) / 2, ys - .008, .87, A.x1 - A.x0, .016, 1.66, C('#eef0ef'), .002);
    for (const z of [.5, 1.2]) { S.metal.boxc((A.x0 + A.x1) / 2, ys - .018, z, A.x1 - A.x0 - .3, .006, .09, K.bronzeD, .001); S.glowC.boxc((A.x0 + A.x1) / 2, ys - .022, z, A.x1 - A.x0 - .4, .006, .045, K.white, .001); }
    S.metal.boxc((A.x0 + A.x1) / 2, ys - .02, 1.69, A.x1 - A.x0, .01, .03, K.bronzeD, .001); }
  // upstands: vertical panel joints every 1.2 m and a horizontal groove (slab detail)
  for (let fi = 1; fi < FL.length; fi++) { const fy = FL[fi];
    for (const e of edges) { const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), ux = (e.b[0] - e.a[0]) / len, uz = (e.b[1] - e.a[1]) / len, ox = e.out[0], oz = e.out[1];
      for (let s2 = 1.2; s2 < len - .1; s2 += 1.2) S.plain.boxc(e.a[0] + ux * s2 + ox * .082, fy - .2, e.a[1] + uz * s2 + oz * .082, e.ry ? .01 : .012, .5, e.ry ? .012 : .01, K.bronzeD, .001);
      S.plain.boxc((e.a[0] + e.b[0]) / 2 + ox * .082, fy - .12, (e.a[1] + e.b[1]) / 2 + oz * .082, e.ry ? .01 : len, .014, e.ry ? len : .01, K.bronzeD, .001); } }

  // ════ 7. TREES in round planters with an oak bench (atrium south) ═══
  const tree = (TX, TZ, r, seed, H, crown, zMax) => { const R = rng(seed);
    S.trav.add(revolve([[r - .3, 0], [r, 0], [r, .42], [r - .3, .42], [r - .3, 0]], 48), M(TX, 0, TZ), K.travD);
    S.metal.add(revolve([[r - .02, 0], [r + .02, 0], [r + .02, .07], [r - .02, .07]], 48), M(TX, 0, TZ), K.bronzeD);
    S.wood.add(revolve([[r - .34, .42], [r + .06, .42], [r + .06, .47], [r - .34, .47], [r - .34, .42]], 64), M(TX, 0, TZ), K.oak);
    S.plain.add(cylG(r - .3, .04, 40), M(TX, .38, TZ), K.soil);
    S.plain.add(revolve([[r + .6, .002], [r + .85, .002], [r + .85, .008], [r + .6, .008]], 64), M(TX, 0, TZ), K.basalt);
    S.metal.add(revolve([[r + .95, .002], [r + .98, .002], [r + .98, .0085], [r + .95, .0085]], 64), M(TX, 0, TZ), K.bronze);
    for (let i = 0; i < 12; i++) { const a = R() * TAU, d = .5 + R() * (r - .9); S.satin.add(blobG(1, i + seed, 1, .2), M(TX + Math.cos(a) * d, .42, TZ + Math.sin(a) * d, 0, R() * 3, 0, .1 + R() * .08, .07, .09 + R() * .06), tone(K.stoneG, R, .1)); }
    for (let i = 0; i < 130; i++) { const a = R() * TAU, d = .25 + Math.sqrt(R()) * (r - .55); clump(TX + Math.cos(a) * d, .41, TZ + Math.sin(a) * d, 10, ['dark', 'dark', 'lime', 'fern', 'pothos', 'dark'][Math.floor((Math.sin(a * 3 + d * 2) * .5 + .5) * 5.99)], R, { sway: .2, scale: 1.45 }); }
    const tH = H * .55, pts = [V(TX, .38, TZ)]; let px = TX, pz = TZ; for (let i = 1; i <= 4; i++) { px += (R() - .5) * .2; pz += (R() - .5) * .2; pts.push(V(px, .38 + i * tH / 4, pz)); }
    for (let i = 0; i < 4; i++) S.bark.rod(pts[i], pts[i + 1], lerp(.19, .11, i / 4), K.bark, 12);
    const tips = [];
    for (let b = 0; b < 7; b++) { const a = b / 7 * TAU + R() * .5, h0 = tH * (.6 + R() * .35), bl = crown * (.65 + R() * .35), base = V(TX + (R() - .5) * .1, .38 + h0, TZ + (R() - .5) * .1), ang = .6 + R() * .35;
      const tip = V(base.x + Math.cos(a) * bl * Math.sin(ang), base.y + bl * Math.cos(ang), Math.min(zMax - .9, base.z + Math.sin(a) * bl * Math.sin(ang))); S.bark.rod(base, tip, .065, K.bark, 8); tips.push(tip); }
    tips.push(V(px, .38 + tH + crown * .55, pz));
    for (const [ti, tp] of tips.entries()) for (let k = 0; k < 3; k++) {
      const rr = (.62 + R() * .32) * crown / 2.1, c = V(tp.x + (R() - .5) * .8, tp.y + .3 + (R() - .5) * .6, Math.min(zMax - rr, tp.z + (R() - .5) * .8)), hk = clamp((c.y - H * .45) / (H * .55));
      S.blob.add(blobG(1, seed + ti * 7 + k, 2, .2, .9), M(c.x, c.y, c.z, 0, R() * TAU, 0, rr * .9, rr * .78, rr * .9), mixc('#2f6a27', '#5d9a3a', hk));
      for (let q = 0; q < 165; q++) { const th = R() * TAU, ph = Math.acos(lerp(-.35, 1, R())), nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
        LV.add('broad', c.x + nx * rr * .93, c.y + ny * rr * .76, c.z + nz * rr * .93, Math.atan2(nx, nz), Math.asin(ny) * .7 + (R() - .5) * .6, R() * TAU, .15 + R() * .09, 1.0, tone(mixc('#3c7a2d', '#8cc04e', clamp(hk * .7 + ny * .35)), R, .09), .35); } }
  };
  const TREE = { x: 2.3, z: -2.3, r: 1.7 }, TREE2 = { x: -8.7, z: -2.6, r: 1.55 };
  tree(TREE.x, TREE.z, TREE.r, 17, 8.4, 2.2, -.45); tree(TREE2.x, TREE2.z, TREE2.r, 23, 7.6, 2.0, -.45);

  // ════ 8. SEATING (lobby by a column, atrium west and east) ═══
  { const R = rng(61); rug(-5.9, 2.3, 3.2, 2.4, C('#b5683f'), C('#d9c3a0')); sofa(-5.9, 3.25, Math.PI, 2.3, C('#2f6f73')); armchair(-7.05, 1.7, Math.PI * .62, C('#d0a03c')); armchair(-4.75, 1.65, -Math.PI * .62, C('#d0a03c'));
    table(-5.9, 2.2, .45, .42); items(-5.9, 2.2, .42, R); table(-7.35, 3.05, .22, .55); lamp(-4.5, 3.25); pot(-7.6, 3.6, 1.9, R, 'fig'); }
  { const R = rng(62); rug(-10.15, -9.4, 2.8, 3.4, K.rugB, K.rugA, Math.PI / 2); sofa(-11.25, -9.4, Math.PI / 2, 2.6, K.fabC); armchair(-9.05, -10.4, -Math.PI / 2 - .3, K.leather); armchair(-9.05, -8.4, -Math.PI / 2 + .3, K.leather);
    table(-10.1, -9.4, .42, .4); items(-10.1, -9.4, .4, R); lamp(-11.3, -11.1); pot(-11.4, -7.3, 2.0, R, 'fig'); pot(-11.4, -12.9, 1.4, R, 'snake'); }
  { const R = rng(63); rug(4.2, -13.2, 3.2, 2.6, C('#56707e'), C('#cdbfa6')); sofa(4.2, -14.35, 0, 2.4, C('#b8553f')); armchair(3.0, -12.2, Math.PI * .75, K.fabC); armchair(5.4, -12.2, -Math.PI * .75, K.fabC);
    table(4.2, -13.1, .45, .42); items(4.2, -13.1, .42, R); lamp(5.6, -14.6); pot(2.9, -15.0, 1.5, R, 'snake'); }

  // ════ 9. COFFEE BAR ═══
  const KI = { x: -6.75, z: 7.4, w: 3.4 };
  { const { x, z, w } = KI, R = rng(71), fz = z - .4;
    S.metal.box(x, 0, z, w, .1, .8, K.bronzeD, .005); S.wood.box(x, .1, z, w, .95, .8, K.oakD, .008);
    for (let lx = -w / 2 + .05; lx < w / 2 - .02; lx += .09) S.wood.box(x + lx, .1, fz - .015, .05, .95, .03, tone(K.oak, R, .05), .005);
    S.trav.box(x, 1.05, z - .03, w + .08, .045, .9, K.white, .006);
    const vx = x - 1.05; S.metal.box(vx, 1.095, z - .05, .95, .03, .48, K.bronzeD, .004); S.glass.box(vx, 1.125, z - .05, .95, .46, .48, K.white, .002);
    for (let k = 0; k < 2; k++) S.satin.box(vx, 1.26 + k * .15, z - .05, .9, .012, .44, K.chrome, .002);
    for (let k = 0; k < 18; k++) { const sx = vx - .38 + (k % 6) * .15, sy = 1.135 + Math.floor(k / 6) * .15, col = pick(['#c98d4a', '#a8682f', '#e0b46c', '#d8a0b0', '#8fbf6a', '#6b3e26'], R);
      S.blob.add(blobG(1, k, 1, .12), M(sx, sy + .025, z - .1 + (R() - .5) * .1, 0, R() * 3, 0, .055, .03, .04), C(col)); }
    const mx = x + .85; S.satin.box(mx, 1.095, z + .05, .78, .42, .5, K.chrome, .02); S.metal.box(mx, 1.515, z + .05, .8, .04, .52, K.bronzeD, .01);
    for (let k = 0; k < 2; k++) { S.metal.add(cylG(.045, .08, 12), M(mx - .18 + k * .36, 1.26, fz + .12), K.black); S.plain.add(cylG(.03, .05, 12), M(mx - .18 + k * .36, 1.12, fz + .14), K.cup); }
    S.plain.box(mx, 1.18, fz + .095, .5, .1, .01, C('#d6332b'), .003);
    for (let k = 0; k < 6; k++) S.plain.add(revolve([[0, 0], [.035, 0], [.04, .06], [0, .06]], 12), M(mx - .3 + k * .12, 1.56, z + .05), K.cup);
    S.satin.add(cylG(.08, .32, 16, .01), M(x + 1.5, 1.255, z + .1), K.black); S.glass.add(revolve([[0, 0], [.08, 0], [.11, .18], [0, .18]], 16), M(x + 1.5, 1.41, z + .1), K.white);
    for (let k = 0; k < 3; k++) for (let q = 0; q < 6; q++) SL.add(revolve([[0, 0], [.04, 0], [.05, .13], [0, .13]], 14), M(x + .1 + k * .12, 1.095 + q * .118, fz + .2), C('#ffffff'), UVcup);
    const bz = z + 1.25; S.wood.box(x, 0, bz, w, .9, .6, K.oakD, .008); S.trav.box(x, .9, bz, w + .04, .04, .62, K.white, .005);
    for (const hy of [1.55, 1.95]) S.wood.box(x, hy, bz + .15, w - .2, .04, .3, K.oak, .006);
    for (let k = 0; k < 22; k++) { const hy = k < 11 ? 1.59 : 1.99, sx = x - w / 2 + .25 + (k % 11) * .28 + (R() - .5) * .05; if (R() < .5) S.plain.add(cylG(.045, .26, 12, .01), M(sx, hy + .13, bz + .15), C(pick(['#3a5f3a', '#7a2e2e', '#c9a35a', '#2f4a6a', '#e8e2d4'], R)));
      else S.plain.box(sx, hy, bz + .15, .16, .22, .1, C(pick(['#6b4a32', '#2a2a2a', '#b8a07a', '#3f9a6e'], R)), .01); }
    S.satin.box(x + 1.2, .94, bz, .6, .5, .5, K.chrome, .01); S.glass.box(x + 1.2, .96, bz - .26, .52, .44, .01, K.white, .002);
    const y2 = 3.0, z0 = z - .55, z1 = bz + .4;
    for (const [lx, lz] of [[-w / 2 - .1, z0], [w / 2 + .1, z0], [-w / 2 - .1, z1], [w / 2 + .1, z1]]) S.metal.box(x + lx, 0, lz, .07, y2, .07, K.bronzeD, .008);
    for (const lz of [z0, z1]) S.metal.box(x, y2 - .12, lz, w + .3, .14, .08, K.bronzeD, .008); for (const s of [-1, 1]) S.metal.box(x + s * (w / 2 + .1), y2 - .12, (z0 + z1) / 2, .08, .14, z1 - z0, K.bronzeD, .008);
    for (let lx = -w / 2; lx <= w / 2 + .01; lx += .12) S.wood.box(x + lx, y2, (z0 + z1) / 2, .05, .07, z1 - z0 + .1, tone(K.oak, R, .05), .006);
    S.metal.box(x, 2.24, z0 - .05, 2.72, .76, .05, K.bronzeD, .01); label(SLG, UVmenu, x, 2.62, z0 - .078, 2.6, .7, Math.PI);
    for (let k = 0; k < 3; k++) pendant(x - 1.1 + k * 1.1, z - .05, y2 - .12, 2.05);
    for (const [tx, tz] of [[-4.35, 5.7], [-9.0, 5.6]]) { S.metal.add(cylG(.04, 1.05, 10), M(tx, .525, tz), K.bronzeD); S.metal.add(cylG(.22, .02, 20), M(tx, .01, tz), K.bronzeD); S.wood.add(cylG(.32, .035, 28, .01), M(tx, 1.07, tz), K.oak);
      S.plain.add(revolve([[0, 0], [.04, 0], [.05, .13], [0, .13]], 14), M(tx + .08, 1.09, tz), K.cup); }
  }

  // ════ 10. RECEPTION + hanging RECEPTION sign ═══
  const REC = { x: 3.3, z: 8.0, w: 3.8 };
  { const { x, z, w } = REC, R = rng(81), fz = z - .45;
    S.metal.box(x, 0, z, w, .1, .9, K.bronzeD, .005); S.wood.box(x, .1, z, w, 1.0, .9, K.oakD, .008);
    for (let lx = -w / 2 + .05; lx < w / 2 - .02; lx += .09) if (Math.abs(lx) > 1.12) S.wood.box(x + lx, .1, fz - .015, .05, 1.0, .03, tone(K.oak, R, .05), .005);
    S.metal.box(x, .44, fz - .02, 2.26, .5, .04, K.bronzeD, .006); label(SLG, UVrecFront, x, .69, fz - .042, 2.16, .34, Math.PI);
    S.trav.box(x, 1.1, z - .1, w + .1, .05, .55, K.white, .006); S.trav.box(x, .74, z + .25, w - .2, .04, .5, K.white, .005);
    for (let k = 0; k < 2; k++) { const mx = x - .7 + k * 1.3; S.metal.box(mx, .78, z + .3, .2, .02, .16, K.black, .004); S.metal.box(mx, .8, z + .32, .04, .22, .03, K.black, .004); S.plain.box(mx, .98, z + .3, .62, .38, .03, K.black, .01); }
    S.plain.add(revolve([[0, 0], [.07, 0], [.08, .12], [0, .12]], 16), M(x + 1.45, 1.15, z - .12), K.white);
    for (let k = 0; k < 3; k++) { const st = V(x + 1.45, 1.27, z - .12), tp = V(x + 1.45 + (k - 1) * .06, 1.62, z - .12 + (k - 1) * .03); S.bark.rod(st, tp, .004, C('#4a6b33'), 4);
      for (let q = 0; q < 4; q++) S.blob.add(blobG(1, k * 5 + q, 1, .1), M(tp.x + (q - 1.5) * .03, tp.y - q * .05, tp.z + .02, 0, 0, 0, .025, .02, .012), C(q % 2 ? '#f2e8f2' : '#e7c6e0')); }
    for (let k = 0; k < 4; k++) LV.add('long', x + 1.45, 1.27, z - .12, k * 1.6, .1, 0, .16, 1.2, C('#2f5f2a'), 0);
    S.satin.box(x - 1.45, 1.15, z - .18, .26, .02, .2, K.black, .004); S.plain.box(x - 1.45, 1.17, z - .18, .2, .015, .14, C('#3a6fb0'), .002);
    S.metal.box(x, .4, z + .95, .5, .1, .5, K.black, .02); S.fabric.box(x, .45, z + .95, .5, .1, .48, K.fabA, .03); S.fabric.box(x, .55, z + 1.18, .48, .5, .06, K.fabA, .03);
    for (const s of [-1, 1]) S.plain.add(cylG(.004, .5, 4), M(x + s * .9, 3.55, z - .3), K.black);
    S.metal.box(x, 2.82, z - .3, 2.2, .5, .06, K.bronzeD, .01); label(SL, UVrecSign, x, 3.07, z - .335, 2.1, .44, Math.PI);
    pot(x + w / 2 + .55, z - .1, 1.9, R, 'fig');
  }

  // ════ 11. TURNSTILES, glass partitions, hanging sign, wayfinding totem, bins, plants ═══
  { const z0 = 4.3, zl = 1.4, xs = [-4.7, -3.6, -2.5, -1.4, -.3];
    for (const x of xs) { S.satin.box(x, 0, z0 + zl / 2, .22, .98, zl, C('#b8bcc1'), .02); S.plain.box(x, .98, z0 + zl / 2, .22, .02, zl, K.black, .006);
      S.glowG.box(x, .995, z0 + .12, .16, .006, .05, K.green, .002); S.plain.box(x, .99, z0 + .35, .12, .012, .12, C('#26282c'), .003); S.glowW.box(x, 1.0, z0 + .35, .05, .004, .05, K.white, .001); }
    for (let i = 0; i < xs.length - 1; i++) for (const s of [-1, 1]) { const cx = (xs[i] + xs[i + 1]) / 2 + s * .22; S.glass.box(cx, .3, z0 + zl / 2, .4, .62, .015, K.white, .003); }
    for (const [a, b] of [[-8.3, -4.82], [-.18, 1.2]]) { S.glass.box((a + b) / 2, .06, z0 + zl / 2, b - a, 1.05, .02, K.white, .003); S.metal.box((a + b) / 2, 0, z0 + zl / 2, b - a, .06, .06, K.bronzeD, .004); S.metal.box((a + b) / 2, 1.1, z0 + zl / 2, b - a, .04, .06, K.bronzeD, .004);
      for (let x = a; x <= b + .01; x += 1.15) S.metal.box(x, 0, z0 + zl / 2, .04, 1.14, .05, K.bronzeD, .004); }
    for (const s of [-1, 1]) S.plain.add(cylG(.004, .7, 4), M(-2.5 + s * 1.6, 3.45, z0 + .2), K.black);
    S.metal.box(-2.5, 2.88, z0 + .2, 3.6, .46, .05, K.bronzeD, .01); label(SLG, UVbadge, -2.5, 3.11, z0 + .17, 3.45, .43, Math.PI);
  }
  { S.metal.box(.75, 0, 3.4, .62, .06, .2, K.bronzeD, .006); S.metal.box(.75, .06, 3.4, .56, 2.1, .14, C('#2c2a27'), .02); label(SL, UVtotem, .75, 1.1, 3.4 - .072, .5, 1.95, Math.PI); label(SL, UVtotem, .75, 1.1, 3.4 + .072, .5, 1.95, 0);
    const bin = (x, z, k) => { S.satin.add(cylG(.2, .8, 24, .015), M(x, .4, z), C('#aeb2b7')); S.plain.add(cylG(.205, .04, 24, .008), M(x, .8, z), K.black); SL.add(PLANE, M(x, .62, z - .207, 0, Math.PI, 0, .26, .087, 1), C('#ffffff'), UVbins[k % 3]); };
    bin(-5.15, 4.0, 0); bin(-4.7, 4.0, 1); bin(1.6, 4.0, 2); bin(-6.2, -1.3, 0); bin(5.6, -6.2, 1);
    const R = rng(95); pot(-8.6, 5.2, 2.1, R, 'fig'); pot(1.6, 5.2, 1.6, R, 'snake'); pot(-10.9, 11.0, 2.3, R, 'fig'); pot(5.6, 11.0, 2.2, R, 'fig'); pot(-9.3, -16.9, 1.5, R, 'snake'); pot(3.2, -16.9, 1.5, R, 'snake'); pot(-0.6, 10.9, 1.4, R, 'snake'); }

  // ── finish: soups -> meshes, leaves, signs ─
  const noCast = new Set(['glass', 'glowW', 'glowC', 'glowG', 'bulb']);
  for (const [k, s] of Object.entries(S)) { const m = s.mesh(MAT[k], { cast: !noCast.has(k), name: 'atrium_' + k }); if (m) { if (k === 'glass') m.renderOrder = 2; G.add(m); } }
  { const m1 = SL.mesh(labelM, { cast: false, name: 'atrium_labels' }), m2 = SLG.mesh(glowLabelM, { cast: false, name: 'atrium_signs' }); if (m1) G.add(m1); if (m2) G.add(m2); }
  for (const im of LV.meshes(leafM)) G.add(im);

  // ── steam over the coffee machine ─
  const steamTex = ctx.util.canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const steamM = ctx.keepAlpha(new THREE.MeshBasicMaterial({ map: steamTex, transparent: true, opacity: .35, depthWrite: false, color: '#f4f6f8' }));
  const puffs = []; for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(PLANE, steamM.clone()); s.renderOrder = 3; G.add(s); puffs.push(s); }

  // ── lights (warm practicals, scaled by U.lamps) ─
  const lights = [];
  const pl = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.8); l.position.set(x, y, z); l.userData.base = i; G.add(l); lights.push(l); return l; };
  pl(KI.x, 2.3, KI.z - .2, '#ffd2a0', 5, 7); pl(REC.x, 2.6, REC.z - .6, '#ffe0bc', 3.5, 6); pl((GW.L0 + GW.L1) / 2, 3.0, zW + 1.6, '#fff0d6', 5, 9); pl((GW.R0 + GW.R1) / 2, 3.0, zW + 1.6, '#fff0d6', 5, 9);
  pl((LW.x0 + LW.x1) / 2, 10.6, zW + 2.6, '#fff0dc', 6, 13);
  ctx.onState.push((n, S2) => { for (const l of lights) l.intensity = l.userData.base * (.35 + S2.lamps * .65); });
  { const nm = String(ctx.state() || ''), cur = L.STATES[nm.replace('_in', '')]; if (cur) for (const f of ctx.onState.slice(nOnState)) f(nm.replace('_in', ''), cur, nm.endsWith('_in')); else for (const l of lights) l.intensity = l.userData.base * .7; }

  // ── marks for characters (stable order: balconies first, then the lobby) ─
  Object.assign(spots, {
    barista: { pos: V(KI.x + .4, 0, KI.z + .55), yaw: Math.PI },                       // behind the coffee bar counter, facing the customers (north)
    customer: { pos: V(KI.x - .3, 0, KI.z - 1.25), yaw: 0 },                           // customer in front of the counter (facing it, south)
    receptionist: { pos: V(REC.x - .2, 0, REC.z + .85), yaw: Math.PI },                  // behind the reception desk, facing the lobby (north)
    walker1: { pos: V(-2.9, 0, 8.6), yaw: Math.PI },                                    // walks from the revolving door into the atrium
    walker2: { pos: V(-3.05, 0, 3.7), yaw: Math.PI },                                   // just through the turnstiles, walking into the atrium
    walker3: { pos: V(4.9, 0, -8.9), yaw: Math.PI * .9 },                               // walks past the tree to the green wall (atrium east)
    lounge1: { pos: V(-5.6, 0, 3.05), yaw: Math.PI, seated: true },                     // sits on the sofa of the lobby lounge
    lounge2: { pos: V(-9.15, 0, -10.4), yaw: -Math.PI / 2 - .3, seated: true },          // sits in an armchair (atrium west), facing the sofa
    bench1: { pos: V(TREE.x + 1.15, 0, TREE.z + 1.15), yaw: Math.PI / 4, seated: true }, // sits on the bench around the east tree, back to the tree
    bench2: { pos: V(TREE2.x + 1.1, 0, TREE2.z + 1.05), yaw: Math.atan2(1.1, 1.05), seated: true },
  });
  const cams = {
    wall: { p: [-3, 5.0, -4.7], l: [-3, 5.1, -18], fov: 50 },                // the LED wall close: the screen with the lettering and the sculpture above
    wallWide: { p: [-3, 3.4, 2.4], l: [-3, 4.4, -18], fov: 53 },             // the whole wall, the crowd from behind
    lobby: { p: [-3.6, 3.1, -15.0], l: [-2.6, 1.6, 2.0], fov: 50 },          // from the wall to the south: trees, lobby, turnstiles, the door and the street
    over: { p: [-3.0, 10.2, -1.5], l: [-3.0, 4.6, -16], fov: 58 },           // from the atrium void above the trees to the wall, the crowd and the balconies
    east: { p: [5.4, 1.8, 1.2], l: [-3.5, 3.4, -15.5], fov: 55 },            // from the east tree across the atrium to the wall
    kiosk: { p: [-1.0, 2.0, 3.6], l: [-6.6, 1.4, 7.4], fov: 46 },            // coffee bar over the turnstiles
    reception: { p: [-1.2, 1.7, 6.2], l: [3.6, 1.0, 7.9], fov: 48 },         // reception from the lobby behind the turnstiles
    top: { p: [-3, 15.2, -3.0], l: [-3, 1.0, -11.5], fov: 62 },              // from above in the atrium void
  };
  const _c = V();
  // crowd marks under the LED wall (6 x 4 grid)
  for (let i = 0; i < 24; i++) spots['crowd' + i] = { pos: V(P.lobbyCrowd.x0 + .6 + (i % 6) * 1.4, 0, P.lobbyCrowd.z0 + .6 + Math.floor(i / 6) * 1.4), yaw: Math.PI };
  placeRoot(G, o, HQ_ORIGIN); uLoc.value.copy(G.matrixWorld).invert();
  // LED wall (props/ticker_wall.js) on the plane of the north wall, bottom centre of the screen = (LW.x0 + LW.x1) / 2, LW.y0
  let ledWall = null;
  if (o.ledWall !== false) { const tw = await ctx.optional('props/ticker_wall'); if (tw && tw.build) { const b = toW(G, (LW.x0 + LW.x1) / 2, LW.y0, LW.z + .01);
    ledWall = await tw.build(ctx, { w: LW.x1 - LW.x0, ...(typeof o.ledWall === 'object' ? o.ledWall : {}), origin: [b.x, b.y, b.z], rot: o.rot || 0 }); } }
  return { group: G, object: G, spots: spotsW(G, spots, o), cams: camsW(G, cams), lights, ledWall, tree: TREE, tree2: TREE2, kiosk: KI, reception: REC,
    update(t) {
      const mx = KI.x + .85, my = 1.6, mz = KI.z + .05; _c.copy(ctx.camera.position);
      puffs.forEach((s, i) => { const k = ((t * .45 + i / puffs.length) % 1); s.position.set(mx + Math.sin(t * 1.3 + i * 2.1) * .05 * k, my + k * .55, mz + Math.cos(t * 1.1 + i) * .04 * k);
        const sc = .12 + k * .3; s.scale.set(sc, sc, 1); s.material.opacity = .32 * Math.sin(Math.PI * k); s.lookAt(_c); });
      ledWall?.update?.(t);
    } };
}
