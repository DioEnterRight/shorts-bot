// props/town_hall.js (Cons & Coins, on the Segment Zero engine): a small brick American (New England) TOWN HALL of about 1898, whole: granite foot, round-arched door and windows, slate hip roof, a front tower with a
// clock that runs and an open belfry with a bell. Inside: the entrance hall with a U-shaped stair, the town clerk's office with a records vault, the meeting hall (platform, long table, benches, ballot box, stove),
// a gallery over the front rooms, and the clock room in the tower with the clock's movement behind the dial.
// Shapes: sz/ours/blender/town_hall.py (and town_hall_inside, _things, _top). Facts and what is assumed: sz/ours/models/proof/town_hall/rounds.md. Takes the place of blend/town_hall_brick.
// Units: metres, y = 0 the ground, front to +Z, the main front wall at z = 0, the tower's face at z = .9, the steps to z = 2.95. About 10.2 x 15.6 x 18.0.
//   const K = await build(ctx, { parent, scale = 1, lamps = true, time = 10.15 }) → { group, set, tick, opens, sections, grips, anchors, walk, dims }
//   K.set({ time: hours (3.5 = half past three), swing: -1..1 of the pendulum, open: { 'front door L': 1, 'hall door L': 1, bell: .5, … } })   only the passed fields change
//   K.tick(t, hours) = the clock running at film time t: hands, wheels and the pendulum (2 s there and back)
import * as THREE from 'three';
import * as MESH from './town_hall_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

const Std = o => new THREE.MeshStandardMaterial(o), V = (x, y, z) => new THREE.Vector3(x, y, z), rep = (du, dv) => [1 / du, 1 / dv];
// matt metal and panes keep their shine under their own brightness: no white glare
const calm = (m, a = .7, b = .03) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = ${a.toFixed(3)} * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + ${b.toFixed(3)}; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => `${k} calm ${a} ${b}`; return m; };

// Indoors the open sky does not shine: the engine lights every face with the whole sky, through walls and roof, and paint, plaster and metal in the rooms turned blue. (envMapIntensity of a
// material does nothing here: three reads it only for a material with its own envMap.) Inside the rooms (ROOMS, metres in the building; full up to 3 cm into the walls, none from 13 cm on)
// the sky's and the soft lights' share keeps its brightness but takes the tone of a room, and its mirror image keeps a third. Outside nothing changes.
const ROOMS = [[-4.22, .60, -13.05, 4.22, 6.45, -.35], [-1.35, .60, -2.10, 1.35, 9.72, .60]];
const indoors = (m, U) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(), v = a => `vec3(${a.map(x => x.toFixed(3)).join(', ')})`; m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.uHall = U; const at = '#include <lights_fragment_maps>';
  if (!sh.fragmentShader.includes(at)) throw new Error('town_hall: no ' + at);
  sh.fragmentShader = 'uniform mat4 uHall;\n' + sh.fragmentShader.replace(at, `${at}
{ vec3 hp = ( uHall * vec4( cameraPosition - transpose( mat3( viewMatrix ) ) * vViewPosition, 1. ) ).xyz; float hd = 1e3;
${ROOMS.map(b => `hd = min( hd, length( max( max( ${v(b.slice(0, 3))} - hp, hp - ${v(b.slice(3))} ), 0. ) ) );`).join('\n')}
float hin = 1. - smoothstep( .03, .13, hd ); vec3 hl = vec3( .2126, .7152, .0722 ), ht = vec3( 1.17, 1., .70 );
irradiance = mix( irradiance, dot( irradiance, hl ) * ht, hin ); iblIrradiance = mix( iblIrradiance, dot( iblIrradiance, hl ) * ht, hin );
radiance = mix( radiance, .33 * dot( radiance, hl ) * ht, hin ); clearcoatRadiance = mix( clearcoatRadiance, .33 * dot( clearcoatRadiance, hl ) * ht, hin ); }`); }; m.customProgramCacheKey = () => `${k} indoors`; return m; };

// brick in common bond, eight bricks and sixteen courses in 1.8 x 1.2 m: every eighth course is headers
const bricks = (tone, data, seed) => painted(1024, 1024, (c, w, h, R) => {
  c.fillStyle = data ? '#383838' : '#a89a88'; c.fillRect(0, 0, w, h); const ch = h / 16, bw = w / 8, m = 6;
  for (let j = 0; j < 16; j++) { const heads = j % 8 === 0, n = heads ? 16 : 8, l = heads ? bw / 2 : bw, off = heads ? bw / 4 : (j % 2) * bw / 2;
    for (let i = -1; i <= n; i++) { const x = i * l + off + m / 2, y = j * ch + m / 2, q = R(), v = .82 + R() * .34;
      c.fillStyle = data ? `rgb(${190 + q * 40},${190 + q * 40},${190 + q * 40})` : `rgb(${tone[0] * v + (q < .12 ? -30 : 0)},${tone[1] * v},${tone[2] * v})`; c.beginPath(); c.roundRect(x, y, l - m, ch - m, 3); c.fill();
      for (let k = 0; k < 22; k++) { c.fillStyle = data ? `rgba(${R() < .5 ? '40,40,40' : '255,255,255'},${.15 + R() * .3})` : `rgba(${R() < .65 ? '52,24,18' : '224,180,150'},${.12 + R() * .26})`; c.fillRect(x + R() * (l - m - 8), y + R() * (ch - m - 6), 1 + R() * 7, 1 + R() * 4); } } }
  if (!data) used(c, w, h, R, { stains: 26, stain: '50,34,28', a: .2, scratches: 40 });
}, { data, repeat: rep(1.8, 1.2), seed });

// eight courses of eight slates (2.4 m along the eave): the relief of the courses is in the shape, the picture gives the joints and every slate its own tone
const slates = data => painted(1024, 1024, (c, w, h, R) => { const sw = w / 8, sh = h / 8;
  for (let j = 0; j < 8; j++) for (let i = 0; i <= 8; i++) { const x = i * sw - (j % 2) * sw / 2, v = .80 + R() * .36, t = R() < .14 ? [92, 84, 96] : R() < .16 ? [86, 98, 88] : [84, 90, 98]; c.fillStyle = data ? `rgb(${150 + R() * 80},${150 + R() * 80},${150 + R() * 80})` : `rgb(${t.map(q => q * v).join(',')})`; c.fillRect(x, j * sh, sw, sh);
    for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(${R() < .5 ? '30,32,38' : '170,176,180'},${.05 + R() * .14})`; c.fillRect(x + R() * sw, j * sh + R() * sh, 4 + R() * 40, 1 + R() * 3); }
    c.fillStyle = data ? '#000' : 'rgba(14,16,20,.9)'; c.fillRect(x - 2.5, j * sh, 5, sh); }
  if (!data) used(c, w, h, R, { stains: 40, stain: '150,140,96', a: .10, scratches: 0 }); }, { data, seed: 7 });

// boards along V, n of them in du metres
const boards = (n, du, tone, seed, { bead = false, grain = 1, data = false } = {}) => painted(1024, 1024, (c, w, h, R) => { const s = w / n;
  for (let i = 0; i < n; i++) { const v = .88 + R() * .22; c.fillStyle = data ? '#c0c0c0' : `rgb(${tone.map(q => q * v).join(',')})`; c.fillRect(i * s, 0, s + 1, h);
    for (let k = 0; k < 34 * grain; k++) { const x = i * s + 4 + R() * (s - 8); c.strokeStyle = data ? `rgba(${R() < .5 ? 60 : 250},${R() < .5 ? 60 : 250},120,.12)` : `rgba(${R() < .6 ? '50,30,14' : '226,190,140'},${.10 + R() * .22})`; c.lineWidth = .8 + R() * 1.8; const y = R() * h, l = 80 + R() * 460; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 8, y + l); c.stroke(); }
    c.fillStyle = data ? '#000' : 'rgba(24,14,6,.8)'; c.fillRect(i * s, 0, 3.5, h); if (bead) { c.fillStyle = data ? '#444' : 'rgba(40,24,10,.35)'; c.fillRect(i * s + s * .5, 0, 2.5, h); } else { const y = R() * h; c.fillRect(i * s, y, s, 3); } }
  if (!data) used(c, w, h, R, { stains: 34, stain: '40,26,14', a: .12, scratches: bead ? 30 : 160 }); }, { repeat: rep(du, du), seed, data });

// the entrance floor: red and buff tiles laid on the diagonal with small dark ones between
const tiles = () => painted(1024, 1024, (c, w, h, R) => { const n = 4, s = w / n; c.fillStyle = '#3b3430'; c.fillRect(0, 0, w, h); const V = Array.from({ length: 2 * n * n }, () => .86 + R() * .24);      // one shade for a tile and for its other half over the picture's edge
  for (let j = -1; j <= 2 * n; j++) for (let i = -1; i <= n; i++) { const x = i * s + (((j % 2) + 2) % 2) * s / 2 + s / 2, y = j * s / 2, v = V[(j + 2 * n) % (2 * n) * n + (i + n) % n], t = j % 2 ? [190, 168, 128] : [140, 66, 48]; c.fillStyle = `rgb(${t.map(q => q * v).join(',')})`; const r = s / 2 - 4; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.fill(); }
  used(c, w, h, R, { stains: 60, stain: '70,54,40', a: .16, scratches: 160 }); }, { repeat: rep(1.2, 1.2), seed: 12 });

const card = (w, h, draw, seed) => painted(w, h, (c, W, H, R) => { c.fillStyle = '#e9dfc2'; c.fillRect(0, 0, W, H); draw(c, W, H, R); used(c, W, H, R, { stains: 16, a: .12, scratches: 24 }); }, { seed });
const lines = (c, x, y, w, n, dy, R, ink = '#4a4034') => { c.fillStyle = ink; for (let i = 0; i < n; i++) { let u = x; const e = x + w * (i === n - 1 ? .6 : 1); while (u < e) { const l = Math.min(e - u, 8 + R() * 34); c.fillRect(u, y + i * dy, l, Math.max(2, dy * .22)); u += l + 7; } } };
const notice = (head, sub, seed) => card(384, 512, (c, w, h, R) => { c.strokeStyle = '#3a3026'; c.lineWidth = 3; c.strokeRect(16, 16, w - 32, h - 32); c.fillStyle = '#221c16'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 58px Georgia, serif'; c.fillText(head, w / 2, 74, w - 60); c.font = '700 30px Georgia, serif'; c.fillText(sub, w / 2, 126, w - 60); lines(c, 44, 170, w - 88, 13, 23, R); }, seed);
// a plan of a town that never was: river, roads, lots
const townMap = () => card(1536, 1130, (c, w, h, R) => { c.strokeStyle = '#7ea0a8'; c.lineWidth = 44; c.beginPath(); c.moveTo(-20, 260); c.bezierCurveTo(400, 180, 520, 620, 900, 640); c.bezierCurveTo(1200, 660, 1300, 960, 1600, 980); c.stroke();
  c.strokeStyle = '#6d5a42'; for (const [q, p] of [[11, [[0, 760], [620, 520], [1000, 330], [1536, 210]]], [11, [[560, 0], [700, 480], [760, 800], [690, 1130]]], [6, [[1000, 330], [1080, 760], [1180, 1130]]], [6, [[200, 0], [260, 500], [120, 1130]]], [6, [[700, 480], [1100, 900], [1536, 820]]], [5, [[1536, 520], [1040, 560], [640, 280], [0, 420]]]]) { c.lineWidth = q; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
  for (let i = 0; i < 150; i++) { const a = R() * 6.3, r = 60 + R() * R() * 560, x = 740 + Math.cos(a) * r * 1.2, y = 500 + Math.sin(a) * r * .8; c.fillStyle = R() < .3 ? '#8c4a38' : '#4b4136'; c.save(); c.translate(x, y); c.rotate(R()); c.fillRect(-8, -6, 16 + R() * 10, 12); c.restore(); }
  c.strokeStyle = 'rgba(90,74,52,.45)'; c.lineWidth = 2; for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(R() * w, R() * h); c.lineTo(R() * w, R() * h); c.stroke(); }
  c.strokeStyle = '#2c241b'; c.lineWidth = 9; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 3; c.strokeRect(36, 36, w - 72, h - 72); c.fillStyle = '#e9dfc2'; c.fillRect(70, 850, 470, 200); c.strokeRect(70, 850, 470, 200); c.fillStyle = '#221c16'; c.textAlign = 'center'; c.font = '800 66px Georgia, serif'; c.fillText('MAP OF THE TOWN', 305, 930, 430); c.font = '600 34px Georgia, serif'; c.fillText('roads, lots and water', 305, 990, 420); }, 33);
const calendar = () => card(384, 540, (c, w, h) => { c.fillStyle = '#7c2f26'; c.fillRect(0, 0, w, 130); c.fillStyle = '#efe6cc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 70px Georgia, serif'; c.fillText('MARCH', w / 2, 68); c.fillStyle = '#2a231b'; c.font = '700 34px Georgia, serif'; for (let i = 0; i < 31; i++) c.fillText(i + 1, 40 + (i + 3) % 7 * 51, 190 + Math.floor((i + 3) / 7) * 64); }, 8);

export async function build(ctx, { parent = null, scale = 1, lamps = true, time = 10.15 } = {}) {
  const S = await kit(ctx), plain = (color, roughness, o = {}) => Std({ color, roughness, ...o }), pic = (map, o = {}) => Std({ map, roughness: .88, ...o }), dull = (base, color, r = .72, o = {}) => own(base, { color, roughness: r, envMapIntensity: .7, ...o });
  const brick = (tone, seed) => Std({ map: bricks(tone, false, seed), bumpMap: bricks(tone, true, seed), bumpScale: 2.2, roughness: .9, envMapIntensity: .6 });
  const glow = (e, i) => plain('#f6ecd2', .35, { emissive: new THREE.Color(e), emissiveIntensity: i }), pane = calm(own(S.glass, { opacity: .16, color: '#c3d4d2', envMapIntensity: .7 }), 0, .5);
  const mats = {
    brick: brick([152, 70, 50], 31), brickdark: brick([138, 62, 45], 41), granite: own(S.stone, { color: '#a7a49e' }), rock: own(S.stone, { color: '#8f8d89', roughness: .95 }), limestone: own(S.stone, { color: '#d8cfb8', roughness: .9 }), letters: plain('#2a2019', .6),
    slate: Std({ map: slates(false), bumpMap: slates(true), bumpScale: 1.2, roughness: .72, envMapIntensity: .7 }), sheath: own(S.pine_raw, { color: '#9c8566' }), lead: dull(S.galvanized, '#6e7478', .8), terracotta: S.clay,
    trim: S.paint('#e3dcc9', { gloss: .3, wear: .25 }), cream2: S.paint('#d2c8ae', { gloss: .3, wear: .2 }), door: S.paint('#2f4a3c', { gloss: .3, wear: .3 }), glass: pane, glassware: calm(own(S.glass, { opacity: .22, color: '#dfeae6' }), 0, 1),
    plaster: own(S.plaster, { color: '#d9d2ba' }), ceiling: Std({ map: boards(12, 1.0, [226, 219, 198], 61, { bead: true, grain: .15 }), roughness: .75, envMapIntensity: .5 }), tile: Std({ map: tiles(), roughness: .55, envMapIntensity: .7 }),
    boards: Std({ map: boards(10, 1.1, [150, 106, 64], 14), roughness: .58, envMapIntensity: .7 }), wainscot: Std({ map: boards(12, 1.0, [146, 96, 54], 17, { bead: true }), roughness: .5, envMapIntensity: .7 }), joist: own(S.pine_raw, { color: '#a5855a' }), stud: own(S.pine_raw, { color: '#b18d5e', roughness: .85 }),
    oak: own(S.oak, { color: '#b98a55', roughness: .5 }), oakdark: own(S.oak_dark, { color: '#8a5f3a', roughness: .5 }), oakdoor: own(S.oak, { color: '#a97845', roughness: .46 }), walnut: own(S.walnut, { color: '#6d452b' }),
    brass: dull(S.brass, '#c09a52', .6), nickel: dull(S.nickel, '#c3c5c4', .6), iron: S.cast_iron, stoveiron: dull(S.cast_iron, '#74777a', .62), firebrick: plain('#c9a27a', .9, { emissive: new THREE.Color('#ff6a1e'), emissiveIntensity: .28 }), embers: plain('#5a1c0c', .8, { emissive: new THREE.Color('#e23a0c'), emissiveIntensity: .55 }), embers2: plain('#6b2a10', .8, { emissive: new THREE.Color('#ff7a22'), emissiveIntensity: .85 }), ironpaint: S.paint('#4b6459', { gloss: .25, wear: .25 }), tin: dull(S.galvanized, '#8d918f', .8, { metalness: .35 }), pipe: dull(S.cast_iron, '#3d3f41', .7), japan: S.paint('#22262a', { gloss: .3, wear: .3 }), slot: S.slot, coal: plain('#17171a', .7), concrete: own(S.concrete, { color: '#b9b3a6' }),
    globe: glow('#ffdc9a', .9), shade: plain('#1d5a3a', .3, { emissive: new THREE.Color('#0d3a22'), emissiveIntensity: .5 }), paper: plain('#e9e0c6', .9), bookred: own(S.leather, { color: '#7d3227' }), bookgreen: own(S.leather, { color: '#3c5540' }), bookblue: own(S.leather, { color: '#35475f' }), leather: own(S.leather, { color: '#8b6440' }), ink: plain('#1b1d22', .35),
    china: own(S.enamel_white, { color: '#dcd8cb' }), felt: plain('#33302d', .95), felt2: plain('#6b5a46', .95), cork: own(S.kraft, { color: '#a5794a' }), mat: own(S.kraft, { color: '#6b5236' }),
    notice1: pic(notice('TOWN', 'MEETING', 3)), notice2: pic(notice('NOTICE', 'to all voters', 4)), notice3: pic(notice('TAXES', 'are now due', 5)), map: pic(townMap()), calendar: pic(calendar()),
    dial: S.paint('#e9e3d0', { gloss: .3, wear: .15 }), figures: plain('#1a1714', .6), hands: plain('#17171a', .55), clockbrass: dull(S.brass, '#c4a058', .6), clockgreen: S.paint('#34523f', { gloss: .35, wear: .25 }), steel: dull(S.steel, '#a9adb0', .6), cable: dull(S.steel, '#75777a', .8), bellmetal: plain('#b8a468', .5, { metalness: .15, emissive: new THREE.Color('#b8a468'), emissiveIntensity: .22 }), gilt: dull(S.brass, '#d2a74e', .55),
  };
  // every material but the panes, each a copy of its own: the surfaces of the kit are shared with other models
  const hall0 = { value: new THREE.Matrix4() }; for (const n in mats) if (n !== 'glass' && n !== 'glassware') mats[n] = indoors(own(mats[n]), hall0);
  const FL = .60, GF = 3.73, CE = 6.45, CF = 6.70, DY = 8.30;
  const quadZ = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  // a name in these lists stands for every thing that begins with it ('bench' = bench 1 .. 8)
  const ALL = [...new Set(MESH.HEAD.parts.map(p => p.name).filter(Boolean))], ex = L => [...new Set(L.flatMap(n => [n, ...ALL.filter(a => a.startsWith(n + ' '))]))];
  const entrance = ['entrance floor', 'inner walls', 'notice board', 'entrance bench', 'umbrella stand', 'hall door L', 'hall door R', 'office door', 'entrance lamp', 'dado entrance', 'lower ceiling', 'front plaster', 'stair steps', 'stair sides', 'stair rail', 'wall L plaster', 'entrance mat', 'hall door frame', 'office door frame', 'notice 1'];
  const office = ['office floor', 'clerk desk', 'clerk chair', 'records vault', 'vault door', 'bookcase', 'shelf book', 'clerk lamp', 'minute book', 'tax roll', 'wall R plaster', 'front plaster', 'office lamp', 'lower ceiling', 'stamp press', 'office door', 'inner walls', 'dado office', 'wall R dado office', 'office calendar', 'casing office'];
  const hall = ['hall floor', 'platform', 'long table', 'armchair', 'speaker desk', 'bench', 'stove', 'town map', 'town map frame', 'wall L plaster', 'wall R plaster', 'back plaster', 'gallery front', 'gallery posts', 'gallery rail', 'trusses', 'ceiling', 'hall lamp', 'ballot table', 'ballot box', 'coat rail', 'wall L dado hall', 'wall R dado hall', 'dado back', 'town ledger', 'casing hall'];
  const gallery = ['gallery floor', 'gallery bench', 'gallery rail', 'stairwell rail', 'ladder', 'gallery beam', 'gallery lamp', 'ceiling', 'trusses', 'front plaster', 'wall R plaster', 'wall L plaster', 'alcove lamp', 'inner walls', 'hatch', 'casing gallery', 'back plaster', 'gallery front'];
  const loft = ['clock stand', 'clock frame', 'great wheel', 'strike wheel', 'minute wheel', 'pendulum', 'clock weights', 'weight shaft', 'clock room floor', 'clock room ceiling', 'tower wall L', 'tower wall R', 'tower back', 'tower front', 'minute shaft', 'tool shelf', 'clock room lamp', 'oil can'];
  const hinge = 'swung on its hinges';

  const K = thing('town hall', { MESH, mats, parent, scale, plain: undefined, state: { time, swing: 0 },
    moves: [
      { name: 'front door L', key: 'front', deg: 92, axis: [0, 1, 0], kind: 'hinge', min: 85, motion: 'the two leaves swung together into the entrance hall', source: 'NRHP 96000257: two doors under a round arch with arched lights', outline: quadZ(-.74, .74, FL + .01, 2.60, .71), eye: [0, 1.7, 3.3], inside: ex(entrance), linked: ['front door R'] },
      { name: 'hall door L', key: 'hall', deg: 92, axis: [0, 1, 0], kind: 'hinge', min: 85, motion: 'the two leaves swung together into the hall', source: 'NRHP 96000257: double doors behind the entrance hall', outline: quadZ(-.77, .77, FL + .01, 2.74, -4.20), eye: [0, 1.9, -1.8], inside: ex(hall), linked: ['hall door R'] },
      { name: 'office door', key: 'office', deg: 92, axis: [0, 1, 0], kind: 'hinge', min: 85, motion: hinge + ', into the office', source: 'NRHP 96000257: panelled doors; one leaf A', outline: [[1.58, FL + .01, -3.08], [1.58, FL + .01, -3.88], [1.58, 2.66, -3.88], [1.58, 2.66, -3.08]], eye: [-.6, 1.9, -3.4], inside: ex(office.filter(n => n !== 'office door')) },
      { name: 'back door', key: 'back', deg: 92, axis: [0, 1, 0], kind: 'hinge', min: 85, motion: hinge + ', into the hall', source: 'A', outline: [[3.88, FL + .01, -13.20], [3.06, FL + .01, -13.20], [3.06, 2.66, -13.20], [3.88, 2.66, -13.20]], eye: [3.4, 1.8, -15.8], inside: ex(hall) },
      { name: 'vault door', key: 'vault', deg: 100, axis: [0, 1, 0], kind: 'hinge', min: 90, motion: 'the iron door of the records vault, swung out into the office', source: 'NRHP 96000257: a built-in fireproof records vault; its door A', outline: quadZ(3.06, 3.82, FL + .09, FL + 1.94, -3.41), eye: [3.3, 1.7, -2.2], inside: ex(['vault inside', 'ledger', 'deed box']) },
      { name: 'hatch', key: 'hatch', deg: 95, axis: [-1, 0, 0], kind: 'hinge', min: 85, motion: 'the hatch over the ladder, pushed up into the clock room', source: 'Holley Hall, Bristol VT: stairs and ladders up to the clock; the hatch A', outline: [[-1.25, CF, -.95], [-.61, CF, -.95], [-.61, CF, -1.59], [-1.25, CF, -1.59]], eye: [-.62, 4.9, -1.9], inside: ex(loft.filter(n => n !== 'clock room floor')) },
      { name: 'desk drawer', key: 'drawer', m: .25, axis: [-1, 0, 0], kind: 'push', motion: 'drawn out of the clerk\u2019s desk', source: 'A' },
      { name: 'office window sash', key: 'sash', m: .60, axis: [0, 1, 0], kind: 'push', motion: 'the lower sash slid up behind the upper one', source: 'NRHP 96000257: double-hung sash', seal: ['window office side', 'casing office side'] },
      { name: 'hall window sash', key: 'hallsash', m: 1.10, axis: [0, 1, 0], kind: 'push', motion: 'the lower sash slid up behind the upper one', source: 'NRHP 96000257: double-hung sash', seal: ['window hall R2', 'casing hall R2'] },
      { name: 'ballot box lid', key: 'ballot', deg: 105, axis: [1, 0, 0], kind: 'turn', at: 'end', motion: 'lifted on its two hinges', source: 'A' },
      { name: 'stove door', key: 'stove', deg: 110, axis: [0, 1, 0], kind: 'turn', at: 'end', motion: 'swung on its hinge pin', source: 'A' },
      { name: 'minute hand', key: 'hour', deg: 360, axis: [0, 0, -1], kind: 'turn', at: 'end', motion: 'one turn is an hour; the hour hand and the wheels go with it', source: 'NRHP 83001129: a wooden clock face with Roman figures; the gearing A', linked: ['hour hand', 'great wheel', 'minute wheel', 'escape wheel'] },
      { name: 'pendulum', deg: 4, axis: [0, 0, 1], kind: 'turn', at: 'end', min: 3, motion: 'swings, two seconds there and back', source: 'A' },
      { name: 'bell', key: 'bell', deg: 38, axis: [1, 0, 0], kind: 'turn', at: 'end', motion: 'swung on its axle by the rope', source: 'A', linked: ['strike wheel', 'strike pinion', 'strike fan'] },
      { name: 'weather arrow', key: 'wind', deg: 300, axis: [0, 1, 0], kind: 'turn', at: 'middle', motion: 'turns with the wind', source: 'Holley Hall: a pierced arrow over the four letters of the compass' },
    ],
    grips: [
      { name: 'front door handle L', part: 'front door L', kind: 'pull', at: V(-.052, FL + .95, .762) }, { name: 'front door handle R', part: 'front door R', kind: 'pull', at: V(.052, FL + .95, .762) },
      { name: 'hall door handle L', part: 'hall door L', kind: 'pull', at: V(-.052, FL + .95, -4.124) }, { name: 'hall door handle R', part: 'hall door R', kind: 'pull', at: V(.052, FL + .95, -4.124) },
      { name: 'office door knob', part: 'office door', kind: 'knob', at: V(1.49, FL + .96, -3.15) }, { name: 'back door handle', part: 'back door', kind: 'pull', at: V(3.11, FL + .95, -13.12) },
      { name: 'vault turnstile', part: 'vault door', kind: 'knob', at: V(3.27, FL + 1.02, -3.34) }, { name: 'hatch ring', part: 'hatch', kind: 'pull', at: V(-.93, CF - .085, -1.12) }, { name: 'gavel handle', part: 'gavel', kind: 'handle', at: V(-.43, FL + 1.14, -11.70) },
    ],
    anchors: { front: [0, 4.06, .95], dial: [0, DY, .9], bell: [0, 11.2, -.75], platform: [-.8, 1.72, -11.85], speaker: [1.75, 2.05, -11.35], ballot: [2.8, 1.56, -4.7], vault: [3.44, 1.6, -3.7], gallery: [0, 4.6, -5.5], movement: [0, 8.1, -.4] },
    // the right leaves go with the left ones the other way round; the hands, the wheels of the clock and of the strike follow the time and the bell
    after: (st, node, home, k) => { const q = (n, ax, a) => node[n].quaternion.setFromAxisAngle(ax, a), Z = V(0, 0, 1), T2 = Math.PI * 2, h = st.time + k('minute hand');
      q('front door R', V(0, -1, 0), 92 * Math.PI / 180 * k('front door L')); q('hall door R', V(0, -1, 0), 92 * Math.PI / 180 * k('hall door L'));
      q('minute hand', Z, -h * T2); q('hour hand', Z, -h * T2 / 12); q('minute wheel', Z, -h * T2); q('great wheel', Z, h * T2 * 44 / 54); q('escape wheel', Z, -Math.floor(h * 3600 + 1e-6) * T2 / 60);
      q('pendulum', Z, (Math.max(-1, Math.min(1, st.swing)) * 2.2 + 4 * k('pendulum')) * Math.PI / 180); const b = k('bell'); q('strike wheel', Z, -b * .5); q('strike pinion', Z, b * 2); q('strike fan', Z, -b * 14); },
    fixed: { window: 'sash of the same make as the two that slide up, shut', 'front door frame': 'the frame', 'hall door frame': 'the frame', 'front door L frame': 'the fixed half of its hinges', 'front door R frame': 'the fixed half of its hinges', 'hall door L frame': 'the fixed half of its hinges', 'hall door R frame': 'the fixed half of its hinges', 'office door frame': 'the frame', 'back door frame': 'the frame', 'vault door frame': 'the frame', 'hatch frame': 'the frame', 'winding crank': 'it hangs on its nail until the clock is wound' },
    drawn: { 'table papers': 'loose sheets of paper', 'warrant sheet': 'a sheet of paper', 'clerk papers': 'loose sheets of paper', 'speech sheets': 'paper', 'blank ballots': 'paper', notice: 'printed notices', 'town map': 'a printed map', 'office calendar': 'a paper calendar', 'dial figures': 'painted figures on the dial' },
    sections: [
      { name: 'entrance hall', box: [V(-4.20, FL, -4.10), V(1.34, GF + 3, .58)], eyes: [V(-.2, 2.1, -1.6), V(-2.3, 2.0, -3.75)], parts: ex(entrance) },
      { name: 'clerk\u2019s office', box: [V(1.66, FL, -4.10), V(4.20, 3.49, -.36)], eyes: [V(2.5, 2.1, -1.9), V(2.3, 2.0, -3.0)], parts: ex(office) },
      { name: 'meeting hall', box: [V(-4.20, FL, -13.03), V(4.20, CE, -4.26)], eyes: [V(0, 2.3, -6.2), V(1.0, 2.6, -10.2)], parts: ex(hall) },
      { name: 'gallery', box: [V(-4.20, GF, -5.6), V(4.20, CE, .58)], eyes: [V(.2, 5.3, -3.2), V(2.2, 5.2, -2.6)], parts: ex(gallery) },
      { name: 'clock room', box: [V(-1.34, CF, -2.09), V(1.34, 9.72, .58)], eyes: [V(.6, 8.35, -1.6), V(-.7, 8.3, -1.4)], parts: ex(loft) },
    ],
    walk: { legs: [
      { name: 'tower, bell and dial', keys: [[0, 5.2, 13.6, 9.0, 0, 14.4, -.75, 44], [1.8, 4.2, 12.6, 7.4, 0, 12.6, -.75, 44], [3.6, 2.4, 11.5, 5.0, 0, 11.4, -.75, 42], [5.6, 1.0, 9.2, 5.0, 0, 8.4, .9, 42], [7.6, 0, 5.6, 8.0, 0, 4.4, .9, 48], [9.4, 0, 2.4, 6.4, 0, 2.0, .7, 50]] },
      { name: 'in at the front door, the office', keys: [[9.4, 0, 2.4, 6.4, 0, 2.0, .7, 50], [11.4, 0, 2.2, 3.4, 0, 1.9, -1.0, 54], [13.4, 0, 2.2, .2, .1, 1.9, -4.0, 60], [15.2, -.75, 2.2, -2.3, 1.6, 1.7, -3.5, 60], [16.8, -.2, 2.2, -3.0, 1.9, 1.8, -3.45, 60], [18.4, 1.5, 2.15, -3.45, 3.4, 1.7, -2.6, 62], [20, 2.25, 2.15, -2.6, 3.6, 1.6, -3.3, 60], [22, 2.35, 2.1, -1.7, 3.45, 1.5, -3.6, 58], [24, 2.35, 2.2, -.95, 3.5, 1.2, -2.0, 58], [25.6, 2.45, 2.2, -1.2, 4.4, 2.2, -2.2, 58], [27, 2.4, 2.2, -1.4, 4.4, 2.3, -2.2, 58]] },
      { name: 'the meeting hall', keys: [[27, -.1, 2.25, -1.0, 0, 1.9, -4.2, 56], [29, 0, 2.2, -2.7, 0, 1.9, -5.0, 58], [31, 0, 2.2, -5.4, 0, 2.1, -9.0, 62], [32.6, .9, 2.25, -5.75, 2.8, 1.4, -4.72, 58], [34.4, .9, 2.25, -5.9, 2.8, 1.4, -4.72, 58], [36, 0, 2.3, -6.9, 2.6, 2.6, -8.9, 62], [38, 0, 2.4, -8.0, 4.4, 3.2, -8.95, 60], [40, 1.0, 1.95, -10.1, 3.2, 1.2, -10.05, 54], [42, 1.75, 1.42, -10.2, 3.2, 1.12, -10.05, 46], [43.6, 2.2, 2.3, -10.95, 3.4, 1.7, -13.1, 58], [45.4, 2.75, 2.2, -11.3, 3.4, 1.7, -13.1, 60], [47.4, 1.0, 2.7, -10.6, -.8, 1.8, -12.0, 60], [49.6, -2.4, 2.9, -11.4, -.4, 2.6, -5.6, 66]] },
      { name: 'up the stair to the gallery', keys: [[49.6, -.4, 2.2, -3.55, -2.6, 2.1, -3.5, 62], [51.4, -2.2, 2.2, -3.65, -2.3, 2.6, -1.4, 64], [53.2, -2.25, 3.75, -1.25, -1.6, 3.5, -.45, 66], [54.2, -2.65, 3.8, -.95, -1.35, 3.3, -1.3, 66], [55.2, -3.0, 3.85, -.9, -2.6, 3.95, -2.6, 64], [57, -3.62, 5.0, -3.0, -3.0, 4.9, -5.6, 64], [58.6, -2.6, 5.35, -4.15, 0, 4.0, -10, 66], [60.2, -.1, 5.2, -2.8, -.4, 5.3, 0, 62], [61.8, .1, 4.95, -.9, -.95, 6.3, -1.35, 62], [64, .15, 4.9, -.35, -.95, 6.45, -1.35, 58]] },
      { name: 'the clock room', keys: [[64, .85, 8.55, -1.75, 0, 8.0, -.3, 64], [66, .3, 8.35, -1.8, 0, 7.9, -.4, 62], [67.4, .28, 8.33, -1.78, .15, 7.87, -.4, 62], [68.7, .62, 8.25, -1.78, .96, 7.72, -.4, 60], [70, .74, 8.2, -1.76, 1.0, 7.68, -.4, 58]] }],
      at: { 'weather arrow': .6, bell: 2.9, 'minute hand': 5.0, 'front door L': 10.0, 'office door': 15.4, 'vault door': 20.6, 'desk drawer': 23.6, 'office window sash': 25.8, 'hall door L': 27.4, 'ballot box lid': 33.2, 'hall window sash': 37.4, 'stove door': 41.0, 'back door': 44.0, hatch: 62.4, pendulum: 67.4 } } });
  const place = K.inner.updateMatrixWorld; K.inner.updateMatrixWorld = function (force) { place.call(this, force); hall0.value.copy(this.matrixWorld).invert(); };
  K.tick = (t, hours = 10.15) => K.set({ time: hours + t / 3600, swing: Math.sin(t * Math.PI) });
  if (lamps) for (const [x, y, z, i, d] of [[-1.6, 4.0, -7.9, 26, 11], [1.6, 4.0, -7.9, 26, 11], [-.8, 4.1, -11.0, 22, 9], [0, 2.28, -2.2, 8, 6], [2.95, 2.33, -2.2, 9, 6], [-2.10, 2.60, -5.05, 6, 5], [2.0, 2.63, -5.1, 6, 5], [1.5, 4.96, -3.7, 13, 8], [-2.9, 4.6, -1.9, 9, 6], [.45, 8.70, -1.45, 7, 5]]) { const l = new THREE.PointLight('#ffd7a4', i * scale * scale, d * scale, 2); l.position.set(x, y, z); K.inner.add(l); }
  return K;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const none = Object.fromEntries(K.opens.map(o => [o.name, 0])), st = o => ({ open: { ...none, ...o } });
  const { seeInside } = await import('../lib/see_inside.js'); let X = null;      // made only for the last picture: its edge meshes are not the model's
  const F = await stage(ctx, K, { kind: 'yard', views: [
    { pos: [-12.5, 3.4, 20.0], look: [0, 6.6, -2.0], fov: 44, set: st() }, { pos: [-1.9, 1.9, 8.6], look: [0, 2.75, .9], fov: 50, set: st({ 'front door L': 1 }) },
    { pos: [4.6, 9.6, 9.6], look: [0, 10.9, -.4], fov: 44, set: st({ bell: .6 }) }, { pos: [-14.5, 5.5, -15.8], look: [-2.4, 4.9, -6.5], fov: 56, set: st() },
    { pos: [.2, 2.55, -4.75], look: [-.35, 2.5, -12.0], fov: 74, inside: true, half: 10, set: st() }, { pos: [1.9, 3.3, -12.6], look: [-.9, 3.0, -5.5], fov: 72, inside: true, half: 10, set: st({ 'hall door L': 1 }) },
    { pos: [2.45, 2.5, -.6], look: [4.0, 1.35, -2.55], fov: 84, inside: true, half: 10, set: st({ 'vault door': .9, 'desk drawer': 1 }) }, { pos: [1.25, 2.35, -.95], look: [-1.5, 1.75, -3.6], fov: 78, inside: true, half: 10, set: st() },
    { pos: [.95, 8.75, -1.85], look: [-.1, 8.0, -.25], fov: 66, inside: true, half: 10, set: st() }, { pos: [17.0, 13.5, 5.0], look: [.2, 4.2, -5.8], fov: 46, set: st() },
    { pos: [-1.86, 2.3, -3.95], look: [-3.35, 2.25, -1.6], fov: 86, inside: true, half: 10, set: st() }, { pos: [1.15, 2.15, -9.75], look: [3.42, 1.45, -10.1], fov: 72, inside: true, half: 10, set: st({ 'stove door': 1 }) }] });
  const up = F.update.bind(F);
  return { ...F, update(t) { up(t); const on = Math.floor(t + 1e-6) === 9; if (on && !X) X = seeInside(THREE, K, { shell: ['roof', 'ceiling', 'wall R', 'arch bricks hall R1', 'arch bricks hall R2', 'arch bricks hall R3', 'arch bricks gallery R', 'arch bricks office side', 'hood R1', 'hood R2', 'hood R3', 'hood x1 2.2', 'brick fields', 'window hall R1', 'window hall R2', 'window hall R3', 'window gallery R', 'window office side', 'hall window sash', 'office window sash', 'casing hall R1', 'casing hall R2', 'casing hall R3', 'casing gallery R', 'casing office side', 'chimney', 'trusses', 'eave courses'] }); if (X) X.set({ xray: on ? 1 : 0 }); } };
}
