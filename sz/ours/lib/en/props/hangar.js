// props/hangar.js (Cons & Coins, on the Segment Zero engine): a small grey American AIRCRAFT HANGAR of about 1930, whole: a timber frame of 40 x 36 ft clad in corrugated iron, open plank trusses, four big doors that
// hang on two rails and stack at the sides under a hood, a small door in one of them, windows with sliding sashes, a windsock that turns on its mast. Inside: a clear floor for a small biplane, a workshop along the back wall
// (bench, vice, drawers, grinder, tool board, oil drums), a chain hoist on a beam, fire buckets, ladders, chocks, and a small office of its own with a store above it. No aircraft inside.
// Shapes: sz/ours/blender/hangar.py (and hangar_inside, hangar_office). Facts and what is assumed: sz/ours/models/proof/hangar/rounds.md. Takes the place of blend/hangar_grey.
// Units: metres, y = 0 the ground, front to +Z, the front wall at z = 0, floor at y = .10. About 15.3 (the rails' ends) x 8.7 (the mast's top) x 13.2; the hall 12.2 x 11.0, the opening 9.75 x 3.35.
//   const K = await build(ctx, { parent, scale = 1, lamps = true }) → { group, set, opens, sections, grips, anchors, walk, dims }
//   K.set({ doors: 0..1 = all four big doors, wind: 0..1 = the windsock's turn, open: { 'hangar door R1': 1, 'wicket door': 1, 'hoist trolley': .5, … } })   only the passed fields change
//   The floor is free from x -4.8 to 4.8 and from z -.3 to -7.6.
import * as THREE from 'three';
import * as MESH from './hangar_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

const Std = o => new THREE.MeshStandardMaterial(o), V = (x, y, z) => new THREE.Vector3(x, y, z), rep = (du, dv) => [1 / du, 1 / dv], RAD = Math.PI / 180;
// panes and matt metal keep their shine under their own brightness: no white glare
const calm = (m, a = .7, b = .03) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = ${a.toFixed(3)} * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + ${b.toFixed(3)}; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => `${k} calm ${a} ${b}`; return m; };

// Indoors the open sky does not shine through walls and roof (the cure found for town_hall.js): inside the hall (ROOMS, metres in the building; full up to 3 cm into the walls, none from 13 cm on) the sky's and the
// soft lights' share keeps its brightness but takes the tone of a room, and its mirror image keeps a third. Outside it is half of that: shade under the eaves stays cool,
// but not navy blue. What is only seen from outside (rooms = false) takes the outside share everywhere, so that no room's edge draws itself on the gable.
const ROOMS = [[-6.06, .10, -10.93, 6.06, 3.80, .02], [-6.06, 3.80, -10.93, 6.06, 6.75, -.03]];   // the wall room and the roof room
const ROOF = [6.747, .4167, .9231];   // the two slopes of the roof boards that cut the roof room off: height at the ridge, fall per metre, cosine
const indoors = (m, U, rooms = true) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(), v = a => `vec3(${a.map(x => x.toFixed(3)).join(', ')})`; m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.uHall = U; const at = '#include <lights_fragment_maps>';
  if (!sh.fragmentShader.includes(at)) throw new Error('hangar: no ' + at);
  sh.fragmentShader = 'uniform mat4 uHall;\n' + sh.fragmentShader.replace(at, `${at}
{ vec3 hp = ( uHall * vec4( cameraPosition - transpose( mat3( viewMatrix ) ) * vViewPosition, 1. ) ).xyz; float hd = 1e3;
${ROOMS.map(b => `hd = min( hd, length( max( max( ${v(b.slice(0, 3))} - hp, hp - ${v(b.slice(3))} ), 0. ) ) );`).join('\n')}
hd = max( hd, ( hp.y - ${ROOF[0].toFixed(3)} + ${ROOF[1].toFixed(4)} * abs( hp.x ) ) * ${ROOF[2].toFixed(4)} );
float hin = ${rooms ? 'max( .5, 1. - smoothstep( .03, .13, hd ) )' : '.5'}; vec3 hl = vec3( .2126, .7152, .0722 ), ht = vec3( 1.08, 1., .82 );
irradiance = mix( irradiance, dot( irradiance, hl ) * ht, hin ); iblIrradiance = mix( iblIrradiance, dot( iblIrradiance, hl ) * ht, hin );
radiance = mix( radiance, .33 * dot( radiance, hl ) * ht, hin ); clearcoatRadiance = mix( clearcoatRadiance, .33 * dot( clearcoatRadiance, hl ) * ht, hin ); }`); }; m.customProgramCacheKey = () => `${k} indoors2 ${rooms}`; return m; };

// boards along V, n of them in du metres
const boards = (n, du, tone, seed, { bead = false, grain = 1 } = {}) => painted(1024, 1024, (c, w, h, R) => { const s = w / n;
  for (let i = 0; i < n; i++) { const v = .88 + R() * .22; c.fillStyle = `rgb(${tone.map(q => q * v).join(',')})`; c.fillRect(i * s, 0, s + 1, h);
    for (let k = 0; k < 34 * grain; k++) { const x = i * s + 4 + R() * (s - 8); c.strokeStyle = `rgba(${R() < .6 ? '50,30,14' : '226,190,140'},${.10 + R() * .22})`; c.lineWidth = .8 + R() * 1.8; const y = R() * h, l = 80 + R() * 460; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + R() * 5, y + l * .3, x - R() * 5, y + l * .7, x, y + l); c.stroke(); }
    c.fillStyle = 'rgba(24,14,6,.8)'; c.fillRect(i * s, 0, 3.5, h); if (bead) { c.fillStyle = 'rgba(40,24,10,.35)'; c.fillRect(i * s + s * .5, 0, 2.5, h); } }
  used(c, w, h, R, { stains: 34, stain: '40,26,14', a: .12, scratches: bead ? 30 : 160 }); }, { repeat: rep(du, du), seed });

// a big picture laid mirrored beside itself: no edge shows on a wide floor
const mirrored = t => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; return t; };
// the zinc flowers of the sheets, k times smaller (about 16 mm)
const finer = (m, k) => { for (const q of ['normalMap', 'roughnessMap']) { m[q] = m[q].clone(); m[q].repeat.multiplyScalar(k); m[q].needsUpdate = true; } m.normalScale = m.normalScale.clone().multiplyScalar(.6); return m; };
const card = (w, h, draw, seed, ground = '#e9dfc2') => painted(w, h, (c, W, H, R) => { c.fillStyle = ground; c.fillRect(0, 0, W, H); draw(c, W, H, R); used(c, W, H, R, { stains: 16, a: .12, scratches: 24 }); }, { seed });
const lines = (c, x, y, w, n, dy, R, ink = '#4a4034') => { c.fillStyle = ink; for (let i = 0; i < n; i++) { let u = x; const e = x + w * (i === n - 1 ? .6 : 1); while (u < e) { const l = Math.min(e - u, 8 + R() * 34); c.fillRect(u, y + i * dy, l, Math.max(2, dy * .22)); u += l + 7; } } };
const sign = (w, h, words, ground, ink, seed, size = .56) => card(w, h, (c, W, H) => { c.strokeStyle = ink; c.lineWidth = H * .035; c.strokeRect(H * .07, H * .07, W - H * .14, H - H * .14); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * size}px "Arial Narrow", Arial, sans-serif`; c.fillText(words, W / 2, H * .53, W * .86); }, seed, ground);
// a chart of a country that never was: coast, river, rails, fields, a course drawn in pencil
const chart = () => card(824, 1024, (c, w, h, R) => { c.fillStyle = '#a9c0bd'; c.beginPath(); c.moveTo(0, 0); c.lineTo(250, 0); c.bezierCurveTo(180, 240, 330, 420, 190, 640); c.bezierCurveTo(120, 800, 240, 900, 160, h); c.lineTo(0, h); c.fill();
  c.strokeStyle = '#6f97a0'; c.lineWidth = 9; c.beginPath(); c.moveTo(200, 560); c.bezierCurveTo(420, 500, 480, 760, 824, 640); c.stroke();
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${R() < .5 ? '150,160,104' : '190,164,110'},.28)`; c.beginPath(); c.ellipse(280 + R() * 540, R() * h, 20 + R() * 70, 14 + R() * 40, R() * 3, 0, 7); c.fill(); }
  c.strokeStyle = '#3f352b'; for (const [q, ...p] of [[4, [230, 90], [520, 300], [824, 340]], [4, [520, 300], [470, 620], [600, 1024]], [3, [260, 760], [470, 620], [824, 500]]]) { c.lineWidth = q; c.beginPath(); p.forEach((a, i) => i ? c.lineTo(...a) : c.moveTo(...a)); c.stroke(); }
  c.fillStyle = '#8c3a2c'; for (const [x, y] of [[520, 300], [470, 620], [300, 760], [700, 860], [690, 150], [745, 505]]) { c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); lines(c, x + 18, y - 6, 70, 1, 20, R); }
  c.strokeStyle = '#27303a'; c.lineWidth = 3; c.setLineDash([16, 9]); c.beginPath(); c.moveTo(520, 300); c.lineTo(700, 860); c.lineTo(300, 760); c.closePath(); c.stroke(); c.setLineDash([]);
  c.strokeStyle = 'rgba(70,60,46,.35)'; c.lineWidth = 1.5; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, h); c.moveTo(0, i * h / 6); c.lineTo(w, i * h / 6); c.stroke(); }
  c.strokeStyle = '#2c241b'; c.lineWidth = 7; c.strokeRect(16, 16, w - 32, h - 32); c.fillStyle = '#e9dfc2'; c.fillRect(500, 900, 280, 84); c.lineWidth = 3; c.strokeRect(500, 900, 280, 84); c.fillStyle = '#221c16'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 38px Georgia, serif'; c.fillText('AIR CHART', 640, 944, 250); }, 21);
const calendar = () => card(384, 556, (c, w, h) => { c.fillStyle = '#2f4a5c'; c.fillRect(0, 0, w, 130); c.fillStyle = '#efe6cc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 70px Georgia, serif'; c.fillText('JUNE', w / 2, 68); c.fillStyle = '#2a231b'; c.font = '700 34px Georgia, serif';
  for (let i = 0; i < 30; i++) c.fillText(String(i + 1), 45 + (i % 7) * 49, 200 + Math.floor(i / 7) * 74); c.strokeStyle = 'rgba(42,35,27,.5)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(16, 164 + i * 74); c.lineTo(w - 16, 164 + i * 74); c.stroke(); } }, 22);
const clockface = () => card(512, 512, (c, w) => { const m = w / 2; c.fillStyle = '#1d1a17'; c.strokeStyle = '#1d1a17'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 58px Georgia, serif'; for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; c.fillText(String(i), m + Math.sin(a) * 178, m - Math.cos(a) * 178); }
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; c.lineWidth = i % 5 ? 2 : 6; c.beginPath(); c.moveTo(m + Math.sin(a) * 216, m - Math.cos(a) * 216); c.lineTo(m + Math.sin(a) * 228, m - Math.cos(a) * 228); c.stroke(); }
  c.lineCap = 'round'; for (const [a, l, q] of [[295, 108, 15], [60, 172, 9]]) { c.lineWidth = q; c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.sin(a * RAD) * l, m - Math.cos(a * RAD) * l); c.stroke(); } c.beginPath(); c.arc(m, m, 14, 0, 7); c.fill(); }, 23);
const logpage = () => card(1024, 660, (c, w, h, R) => { c.strokeStyle = 'rgba(120,60,50,.6)'; c.lineWidth = 2; for (const x of [90, 250, 330, 440, 600, 760, 850, 960]) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x, h - 30); c.stroke(); } c.strokeStyle = 'rgba(70,90,120,.45)'; for (let y = 90; y < h - 30; y += 30) { c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); }
  for (let y = 100; y < h * .72; y += 30) for (const [x, l] of [[34, 50], [100, 130], [260, 60], [345, 80], [612, 130], [770, 70], [865, 80]]) if (y < h * .5 || x < 500) lines(c, x, y, l * (.6 + R() * .4), 1, 30, R, '#2c3550'); }, 24);
const sockcloth = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#c8632c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ddd3bd'; for (const y of [.2, .6]) c.fillRect(0, h * y, w, h * .2); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${R() < .5 ? '60,34,20' : '255,240,220'},.06)`; c.fillRect(R() * w, R() * h, 40, 1); } c.fillStyle = 'rgba(60,34,20,.4)'; for (const x of [.25, .75]) c.fillRect(w * x, 0, 3, h); used(c, w, h, R, { stains: 40, stain: '70,60,50', a: .2, scratches: 0 }); }, { seed: 25 });
// dark spots of oil and pale worn ways on the hall's floor: a picture of 7.3 x 7.3 m
const slab = () => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#a39d92'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${R() < .5 ? '80,74,66' : '205,200,190'},${.05 + R() * .16})`; const q = 1 + R() * 3; c.fillRect(R() * w, R() * h, q, q); }
  used(c, w, h, R, { stains: 46, stain: '86,78,66', a: .20, scratches: 0 }); used(c, w, h, R, { stains: 16, stain: '214,208,196', a: .20, scratches: 60 });
  for (let i = 0; i < 7; i++) { const x = R() * w, y = R() * h, r = 8 + R() * 26, dark = .05 + R() * .09; for (let k = 0; k < 9; k++) { const a = R() * 7, d = R() * r * 1.5, q = r * (.35 + R() * .8); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const u = x + ox + Math.cos(a) * d, v = y + oy + Math.sin(a) * d; if (u < -q || u > w + q || v < -q || v > h + q) continue; const g = c.createRadialGradient(u, v, 0, u, v, q); g.addColorStop(0, `rgba(58,50,42,${dark})`); g.addColorStop(.6, `rgba(58,50,42,${dark * .8})`); g.addColorStop(1, 'rgba(58,50,42,0)'); c.fillStyle = g; c.fillRect(u - q, v - q, 2 * q, 2 * q); } } } }, { repeat: rep(7.3, 7.3), seed: 26 });

export async function build(ctx, { parent = null, scale = 1, lamps = true } = {}) {
  const S = await kit(ctx), plain = (color, roughness, o = {}) => Std({ color, roughness, ...o }), pic = (map, o = {}) => Std({ map, roughness: .88, ...o }), dull = (base, color, r = .72, o = {}) => own(base, { color, roughness: r, ...o });
  const glow = (e, i) => plain('#f6ecd2', .35, { emissive: new THREE.Color(e), emissiveIntensity: i }), wood = (color, r) => own(S.pine_raw, r ? { color, roughness: r } : { color }), P = (hex, gloss = .3, wear = .3) => S.paint(hex, { gloss, wear }), W = (hex, gloss = .25, wear = .4) => S.paint_wood(hex, { gloss, wear });
  const mats = {
    ironout: P('#8d9597', .15, .22), ironin: finer(dull(S.galvanized, '#9aa0a0', .8), 2.4), roofiron: plain('#7f888b', .5, { metalness: .35 }), concrete: Std({ map: mirrored(slab()), roughness: .92 }), tar: plain('#26231f', .9), rail: dull(S.steel, '#7d7e7e', .6), slot: S.slot,
    timber: wood('#7f7264'), pine: wood('#94836c', .85), truss: wood('#85766a'), boltiron: dull(S.cast_iron, '#4a4a4a', .7), deck: Std({ map: boards(6, 1.1, [138, 121, 98], 14), roughness: .85 }), trim: W('#c3c4ba'), sash: W('#c9c9bf'),
    glass: calm(own(S.glass, { opacity: .16, color: '#c3d4d2' }), 0, .5), glassware: calm(own(S.glass, { opacity: .22, color: '#dfeae6' }), 0, 1), brass: dull(S.brass, '#b08d4c', .6), leaf: W('#828c8e', .2, .28), leafframe: W('#646d6f', .2, .3), ironwork: P('#3b3c3d', .5, .3), letters: W('#24292d', .3, .3),
    enamel: own(S.enamel_white, { color: '#d9d8cc', side: THREE.DoubleSide }), globe: glow('#ffdc9a', .9), mast: P('#b7bab4', .3, .35), sock: pic(sockcloth(), { side: THREE.DoubleSide }),
    benchtop: wood('#6d5a48', .8), board: wood('#85745c', .85), tinred: P('#8a3428', .35, .4), tingreen: P('#3f5a48', .35, .4), tinplate: dull(S.galvanized, '#a5a8a4', .62), steel: dull(S.steel, '#8f9294', .55), blacksteel: P('#2b2d2f', .35, .4), ash: own(S.oak, { color: '#b99567', roughness: .7 }), rag: own(S.cotton, { color: '#a8a08c' }), paper: plain('#e4dbc2', .92), emery: plain('#4f4540', .97),
    viceiron: P('#40535c', .3, .5), stone: own(S.stone, { color: '#8b8b86' }), alu: dull(S.galvanized, '#b4b6b3', .55), rubber: S.rubber, rope: own(S.cotton, { color: '#b59a68' }), blackpaint: P('#24272a', .35, .35), drumgrey: P('#5f6a70', .3, .5), drumgreen: P('#46584a', .3, .5), drumred: P('#7c3a2e', .3, .5),
    firered: P('#a5281e', .4, .35), firewood: W('#93261d', .3, .4), signwhite: pic(sign(1040, 340, 'NO SMOKING', '#e2dcc8', '#9a261c', 31)), signred: pic(sign(720, 240, 'FIRE', '#9a261c', '#ece3cc', 32, .66)), propwood: own(S.walnut, { color: '#94603a', roughness: .42 }), chockyellow: W('#c39a35', .25, .5), bristle: plain('#4a3a28', .97), cloth: own(S.cotton, { color: '#cdc4a8' }),
    hoistbeam: P('#4d565a', .25, .45), hoistred: P('#8f3a2a', .35, .45), cable: plain('#26221e', .8),
    boardgreen: Std({ map: boards(12, 1.0, [112, 124, 106], 61, { bead: true, grain: .3 }), roughness: .72 }), boardcream: Std({ map: boards(12, 1.0, [214, 204, 176], 62, { bead: true, grain: .15 }), roughness: .75 }), officefloor: wood('#8c6a45', .7), officetrim: W('#59665a', .3, .35), signoffice: pic(sign(600, 200, 'OFFICE', '#ddd5bf', '#24292d', 33, .6)),
    deskwood: own(S.oak, { color: '#99703f', roughness: .55 }), pencil: plain('#c08a2c', .5), bookred: own(S.leather, { color: '#7d3227' }), bookgreen: own(S.leather, { color: '#3c5540' }), bookblue: own(S.leather, { color: '#35475f' }), bookbrown: own(S.leather, { color: '#6b4a30' }), logpage: pic(logpage()), chart: pic(chart()), calendar: pic(calendar()), clockface: pic(clockface()),
    leather: own(S.leather, { color: '#6e4a2c' }), cork: own(S.kraft, { color: '#a5794a' }), signwhite2: P('#dcd8cb', .4, .25),
  };
  // every material but the panes, each a copy of its own: the surfaces of the kit are shared with other models
  const hall0 = { value: new THREE.Matrix4() }; for (const n in mats) if (n !== 'glass' && n !== 'glassware') mats[n] = indoors(own(mats[n]), hall0, !['ironout', 'roofiron', 'letters'].includes(n));
  const FL = .10, quadZ = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], X0 = -2.20, HUB = 3.355, HZ = -5.49;
  // a name in these lists stands for every thing that begins with it ('oil drum' = oil drum 1 .. 3)
  const ALL = [...new Set([...MESH.HEAD.parts.map(p => p.name), ...Object.keys(MESH.HEAD.nodes)].filter(Boolean))], ex = L => [...new Set(L.flatMap(n => [n, ...ALL.filter(a => a.startsWith(n + ' '))]))];
  const hall = ['floor slab', 'floor joints', 'wall iron inside', 'studs', 'posts', 'girts', 'braces', 'truss chords', 'truss webs', 'purlins', 'roof boards', 'knee braces', 'bench top', 'bench legs', 'bench shelf', 'tool board', 'oil drum', 'spare propeller', 'office wall outside', 'office door', 'hoist beam', 'hoist trolley', 'fire bucket', 'fire board', 'long ladder', 'step ladder', 'wheel chocks', 'sawhorse', 'tail plane on the trestles', 'tool box', 'work stool', 'hall lamp', 'bench lamp', 'gable studs', 'gable chords', 'window', 'warning board', 'loft boards', 'loft ladder', 'wall sill', 'wall plate', 'engine cylinder', 'bench drawer', 'hall window sash'];
  const office = ['office floor', 'office wall inside', 'office ceiling', 'desk', 'desk drawer', 'office chair', 'telephone', 'flight log', 'letter tray', 'book cupboard', 'book shelf', 'parts book', 'wall chart', 'wall calendar', 'office lamp', 'waste basket', 'first aid tin', 'office window', 'office lookout', 'office casing', 'office skirting', 'model of a biplane', 'wall clock', 'notice board', 'flying helmet', 'coat rail', 'office door'];
  const rolls = n => [1, 2].map(i => `hangar door ${n} wheel ${i}`), slide = (n, m, q, x0, x1, z, more = {}) => ({ name: 'hangar door ' + n, key: n, m, axis: [q, 0, 0], kind: 'slide', motion: 'pushed along the rail on two rollers till it stands beside the opening', source: 'NR 100004675: four leaves on barn door rollers, two to each side, on rails that run past the building', outline: quadZ(x0, x1, .12, 3.34, z), eye: [(x0 + x1) / 2, 1.8, 6], inside: ex(hall), linked: rolls(n), ...more });
  const drawer = i => ({ name: 'bench drawer ' + i, key: 'drawer' + i, m: .36, axis: [0, 0, 1], kind: 'push', motion: 'drawn out of its case under the bench top', source: 'A' });

  const K = thing('hangar', { MESH, mats, parent, scale, plain: undefined,
    moves: [
      { name: 'windsock', key: 'wind', deg: 300, axis: [0, 1, 0], kind: 'turn', at: 'end', motion: 'swings round its mast with the wind', source: 'A' },
      slide('R2', 2.52, 1, 2.46, 4.86, .10), slide('L2', 2.52, -1, -4.86, -2.46, .10), slide('R1', 4.955, 1, .02, 2.52, .24, { linked: [...rolls('R1'), 'wicket door'] }), slide('L1', 4.955, -1, -2.52, -.02, .24),
      { name: 'wicket door', key: 'wicket', deg: 95, axis: [0, -1, 0], kind: 'hinge', min: 85, motion: 'the small door in the big leaf, swung out on its strap hinges', source: 'NRHP, Felts Field: a door for people in a sliding leaf; its make A', outline: quadZ(.18, 1.03, .34, 2.20, .24), eye: [.6, 1.6, 3.2], inside: ex(hall), seal: ['hangar door R1'] },
      drawer(1), drawer(2), drawer(3),
      { name: 'vice jaw', key: 'vice', m: .10, axis: [0, 0, 1], kind: 'push', motion: 'screwed out by its handle', source: 'A', linked: ['vice handle'], seal: ['vice body'] },
      { name: 'grinder crank', key: 'grinder', deg: 360, axis: [1, 0, 0], kind: 'turn', at: 'end', motion: 'turned by hand; the stone runs six times as fast', source: 'A', linked: ['grinder wheel'] },
      { name: 'drum tap', key: 'tap', deg: 90, axis: [0, 1, 0], kind: 'turn', at: 'middle', motion: 'a quarter turn opens it', source: 'A' },
      { name: 'hoist trolley', key: 'trolley', m: 4.0, axis: [1, 0, 0], kind: 'push', motion: 'rolled along its beam under the middle truss', source: 'A', linked: ['hoist chain wheel', 'hoist hook'] },
      { name: 'hoist hook', key: 'hook', m: 1.2, axis: [0, -1, 0], kind: 'push', motion: 'let down by the hand chain: the wheel turns and pays out the load chain', source: 'A', linked: ['hoist chain wheel'] },
      { name: 'hall window sash', key: 'hallsash', m: .55, axis: [0, 1, 0], kind: 'push', motion: 'the lower sash slid up behind the upper one', source: 'NR form, Bryce Canyon Airport Hangar: double-hung windows', seal: ['window R2', 'window R2 frame'] },
      { name: 'office door', key: 'office', deg: 92, axis: [0, 1, 0], kind: 'hinge', min: 85, motion: 'swung on its hinges, into the office', source: 'A', outline: quadZ(3.15, 3.88, .16, 2.04, -8.10), eye: [3.5, 1.6, -5.6], inside: ex(office.filter(n => n !== 'office door' && n !== 'office casing')), seal: ['office casing'] },
      { name: 'desk drawer', key: 'desk', m: .30, axis: [0, 0, 1], kind: 'push', motion: 'drawn out of the desk', source: 'A' },
      { name: 'office window sash', key: 'officesash', m: .55, axis: [0, 1, 0], kind: 'push', motion: 'the lower sash slid up behind the upper one', source: 'NR form, Bryce Canyon Airport Hangar: double-hung windows', seal: ['office window', 'office window frame'] },
    ],
    grips: [
      { name: 'big door pull R', part: 'hangar door R1', kind: 'pull', at: V(1.32, 1.18, .28) }, { name: 'big door pull L', part: 'hangar door L1', kind: 'pull', at: V(-.17, 1.18, .28) }, { name: 'wicket latch', part: 'wicket door', kind: 'pull', at: V(.991, 1.16, .278) },
      { name: 'office door knob', part: 'office door', kind: 'knob', at: V(3.82, 1.08, -8.10) }, { name: 'grinder handle', part: 'grinder crank', kind: 'crank', at: V(-2.50, 1.25, -10.22) }, { name: 'hoist hand chain', part: 'hoist trolley', kind: 'pull', at: V(X0 + .111, 1.75, HZ - .066) }, { name: 'hoist hook', part: 'hoist hook', kind: 'handle', at: V(X0 + .04, 2.70, HZ) },
    ],
    anchors: { front: [0, 3.6, .3], middle: [0, FL, -4.2], bench: [-3.9, .96, -9.9], office: [4.3, 1.5, -9.3], hook: [X0 + .04, 2.63, HZ], sock: [1.2, 8.2, -.55], wicket: [.6, FL, .9] },
    after: (st, node, home, k) => { const q = (n, ax, a) => node[n].quaternion.setFromAxisAngle(ax, a), Z = V(0, 0, 1), X = V(1, 0, 0);
      for (const [n, m, s] of [['L1', 4.955, 1], ['L2', 2.52, 1], ['R1', 4.955, -1], ['R2', 2.52, -1]]) for (const r of rolls(n)) q(r, Z, s * m * k('hangar door ' + n) / .062);
      q('vice handle', Z, -k('vice jaw') * 5 * Math.PI * 2); q('grinder wheel', X, k('grinder crank') * 6 * Math.PI * 2); const d = 1.2 * k('hoist hook'); q('hoist chain wheel', Z, d * 10 / .111); chains?.(d); },
    fixed: { 'wheel chocks': 'loose wooden wedges', window: 'sashes of the same make as the two that slide up, shut', 'office window': 'the fixed upper sash and its frame', 'door furniture': 'knob and lock of the office door' },
    drawn: { 'die box': 'a paper label', 'parts box': 'a paper label', 'fire extinguisher': 'a printed label', 'wall clock': 'a printed dial', 'emery sheets': 'sheets of emery paper', 'notice board': 'papers pinned to the cork', 'wall chart': 'a printed chart', 'wall calendar': 'a paper calendar', 'flight log': 'pages of a book' },
    sections: [
      { name: 'hall', box: [V(-5.95, FL, -10.80), V(5.95, 3.80, -.05)], eyes: [V(0, 1.7, -4.2), V(-1.5, 1.8, -7.6)], parts: ex(hall) },
      { name: 'office', box: [V(2.78, .14, -10.70), V(5.84, 2.55, -8.18)], eyes: [V(3.6, 1.6, -9.0), V(5.1, 1.65, -9.0)], parts: ex(office) },
    ],
    walk: { legs: [
      { name: 'windsock and small door', keys: [[0, 4.6, 3.4, 10.4, .6, 7.6, -.5, 42], [2.0, 3.6, 3.0, 9.2, .6, 7.4, -.5, 42], [3.8, 1.6, 2.0, 5.6, .6, 1.8, .2, 50], [6.0, .9, 1.8, 4.8, .6, 1.5, .2, 50]] },
      { name: 'the four big doors', keys: [[6.0, 5.2, 2.0, 10.6, 4.9, 2.1, 0, 46], [8.0, 5.0, 2.0, 10.4, 4.9, 2.1, 0, 46], [8.2, 3.4, 2.0, 10.6, 3.2, 2.1, 0, 46], [9.6, 3.6, 2.0, 10.4, 4.6, 2.1, 0, 46], [11.0, -5.0, 2.0, 10.8, -4.9, 2.1, 0, 46], [12.4, -5.0, 2.0, 10.4, -4.9, 2.1, 0, 46], [12.6, -3.4, 2.0, 10.6, -3.2, 2.1, 0, 46], [14.2, -3.4, 2.0, 10.2, -4.2, 2.1, 0, 46]] },
      { name: 'in through the opening, the hoist', keys: [[14.2, 0, 1.9, 6.0, 0, 2.2, -5.0, 54], [16.0, -.3, 1.9, 2.0, -1.4, 2.7, -5.5, 56], [17.2, -.2, 1.9, 1.2, -1.2, 2.8, -5.5, 58], [18.2, .2, 1.9, .9, 1.2, 2.8, -5.5, 58], [19.4, .8, 1.8, -.8, 1.8, 2.3, -5.5, 58], [21.0, .9, 1.8, -1.6, 1.8, 2.0, -5.5, 58]] },
      { name: 'the workshop', keys: [[21.0, -1.8, 1.8, -6.6, -3.4, 1.3, -10.3, 58], [22.4, -3.0, 1.9, -8.2, -4.0, .8, -10.1, 56], [23.6, -3.0, 1.9, -8.2, -3.7, .8, -10.1, 56], [24.8, -2.9, 1.9, -8.2, -3.1, .8, -10.1, 56], [26.2, -4.4, 1.6, -9.0, -5.05, 1.1, -10.05, 50], [27.6, -4.4, 1.6, -9.0, -5.05, 1.1, -10.05, 50], [29.0, -2.1, 1.6, -9.2, -2.55, 1.12, -10.2, 48], [30.4, -2.0, 1.6, -9.2, -2.55, 1.12, -10.2, 48], [32.0, -.15, 1.05, -8.8, -.4, .64, -9.7, 44], [33.2, -.1, 1.0, -8.8, -.4, .64, -9.7, 44]] },
      { name: 'the window, the office', keys: [[33.2, 2.6, 1.8, -4.0, 6.0, 1.8, -4.1, 54], [35.0, 2.9, 1.8, -4.0, 6.0, 1.8, -4.1, 54], [36.6, 3.3, 1.7, -5.4, 3.5, 1.3, -8.1, 56], [38.2, 3.5, 1.7, -6.2, 3.5, 1.3, -8.1, 58], [39.6, 3.56, 1.6, -8.1, 4.2, 1.3, -10.2, 62], [40.8, 4.4, 1.75, -8.75, 4.85, .85, -10.1, 62], [42.4, 4.5, 1.7, -8.75, 4.91, .8, -10.1, 62], [44.0, 3.75, 1.65, -8.9, 5.8, 1.6, -9.5, 60], [45.6, 3.75, 1.65, -9.0, 5.8, 1.65, -9.5, 60], [47.2, 4.9, 1.65, -8.9, 3.2, 1.6, -10.4, 62]] }],
      at: { windsock: .8, 'wicket door': 4.7, 'hangar door R2': 6.8, 'hangar door R1': 8.4, 'hangar door L2': 11.3, 'hangar door L1': 12.9, 'hoist trolley': 17.2, 'hoist hook': 19.8, 'bench drawer 1': 22.5, 'bench drawer 2': 23.6, 'bench drawer 3': 24.7, 'vice jaw': 26.4, 'grinder crank': 29.2, 'drum tap': 32.1, 'hall window sash': 33.8, 'office door': 37.0, 'desk drawer': 41.2, 'office window sash': 44.4 } } });
  // carried by runners, by the bench and by the beam: they never lie on anything, so they are no loose things (tools/stagecheck.mjs)
  for (const n of ['bench drawer 1', 'bench drawer 2', 'bench drawer 3', 'desk drawer', 'vice jaw', 'hoist trolley', 'hoist hook']) K.node[n].userData.szFixed = true;
  // the two chains: links of one shape set out along their ways; the load chain has as many as hang between the block and the hook, the hand chain is endless and runs over its wheel
  const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = V(1, 1, 1), chain = (n, max) => { const o = K.node['copy ' + n], m = o.isMesh ? o : o.getObjectByProperty('isMesh', true), I = new THREE.InstancedMesh(m.geometry, m.material, max); I.name = n; I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.position.copy(o.position); o.parent.add(I); o.removeFromParent(); delete K.node['copy ' + n]; return I; };
  const load = chain('load link', 34), hand = chain('hand link', 56), r = .111, side = (56 * .08 - 2 * Math.PI * r) / 2;
  var chains = d => { const top = 0, foot = 2.785 - d - 3.23; let n = 0;                      // from the hook's eye up into the block
    for (let y = foot + .02; y < top + .03 && n < 34; y += .05) load.setMatrixAt(n, M4.compose(V(0, y, 0), Q.setFromEuler(E.set(0, n++ % 2 ? Math.PI / 2 : 0, 0)), ONE)); load.count = n; load.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 56; i++) { let s = (i * .08 + d * 10) % (56 * .08), x, y, a; const h = Math.PI * r;                      // round: up over the wheel, down, round the bight, up; zero = the wheel's right side
      if (s < h) { a = s / r; x = Math.cos(a) * r; y = Math.sin(a) * r; } else if (s < h + side) { x = -r; y = -(s - h); a = Math.PI; } else if (s < 2 * h + side) { a = Math.PI + (s - h - side) / r; x = Math.cos(a) * r; y = -side + Math.sin(a) * r; } else { x = r; y = -side + (s - 2 * h - side); a = 0; }
      hand.setMatrixAt(i, M4.compose(V(x - r, y, 0), Q.setFromEuler(E.set(0, i % 2 ? Math.PI / 2 : 0, a, 'ZYX')), ONE)); } hand.instanceMatrix.needsUpdate = true; };
  const set0 = K.set; K.set = (p = {}) => { const { doors, ...o } = p; if (doors != null) o.open = { ...Object.fromEntries(['L1', 'L2', 'R1', 'R2'].map(n => ['hangar door ' + n, doors])), ...o.open }; set0(o); return K; }; K.set();
  const place = K.inner.updateMatrixWorld; K.inner.updateMatrixWorld = function (force) { place.call(this, force); hall0.value.copy(this.matrixWorld).invert(); };
  if (lamps) for (const [x, y, z, i, d] of [[-2.9, 2.80, -2.683, 22, 11], [2.9, 2.80, -2.683, 22, 11], [-2.9, 2.80, -8.173, 18, 9], [1.3, 2.80, -8.173, 18, 9], [-3.48, 2.32, -9.72, 7, 5], [4.3, 1.82, -9.36, 6, 5]]) { const l = new THREE.PointLight('#ffe3c0', i * scale * scale, d * scale, 2); l.position.set(x, y, z); K.inner.add(l); }
  return K;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const none = Object.fromEntries(K.opens.map(o => [o.name, 0])), st = (o = {}, doors = 0) => ({ open: { ...none, ...Object.fromEntries(['L1', 'L2', 'R1', 'R2'].map(n => ['hangar door ' + n, doors])), ...o } });
  return stage(ctx, K, { kind: 'yard', views: [
    { pos: [-12.5, 3.6, 15.5], look: [.2, 3.3, -3.0], fov: 46, set: st() }, { pos: [4.6, 2.3, 17.5], look: [0, 3.2, -2.0], fov: 50, set: st({}, 1) },
    { pos: [3.6, 1.8, 5.2], look: [.9, 1.75, .2], fov: 48, set: st({ 'wicket door': .75 }) }, { pos: [-10.8, 4.4, -18.2], look: [0, 3.0, -6.0], fov: 46, set: st({ windsock: .3 }) },
    { pos: [.6, 1.9, -.6], look: [-.5, 2.3, -10.0], fov: 78, inside: true, half: 10, set: st() }, { pos: [-1.0, 1.9, -9.0], look: [.6, 2.1, 0], fov: 80, inside: true, half: 10, set: st({}, 1) },
    { pos: [-2.4, 1.95, -7.9], look: [-3.9, 1.2, -10.4], fov: 66, inside: true, half: 8, set: st({ 'bench drawer 1': .9, 'bench drawer 2': .5, 'vice jaw': 1 }) }, { pos: [5.55, 2.0, -8.40], look: [4.15, 1.05, -10.3], fov: 88, inside: true, half: 6, set: st({ 'office door': 1, 'desk drawer': 1 }) },
    { pos: [3.4, 1.9, -2.2], look: [-1.4, 3.6, -5.6], fov: 72, inside: true, half: 10, set: st({ 'hoist trolley': .45, 'hoist hook': .6 }) }, { pos: [-3.6, 1.9, -4.6], look: [5.6, 1.5, -5.4], fov: 74, inside: true, half: 10, set: st({ 'hall window sash': 1 }) },
    { pos: [.9, 1.9, -7.2], look: [.0, 1.3, -10.6], fov: 72, inside: true, half: 8, set: st({ 'drum tap': 1 }) }, { pos: [1.6, 1.9, -5.2], look: [-5.8, 1.5, -4.6], fov: 76, inside: true, half: 10, set: st({}, 1) }] });
}
