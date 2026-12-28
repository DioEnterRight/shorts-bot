// props/pier.js (Cons & Coins, on the Segment Zero engine): one section of an American seaside pleasure PIER of about 1905, timber, 12.80 x 6.1 m: nine round piles in three bents with crossed braces, beams,
// stringers and a plank deck 3.20 m over the water at half tide; tide line, weed and barnacles; white rails with a gate over a ladder to the water; two benches, two lamp posts, a life ring, rope, a litter barrel;
// a ticket booth to walk into: ticket window that slides up, door, counter with a cash drawer, three ticket rolls that turn, stool, price board, lamp.
// The two roller coasters of the old place 'pier' are not in it. Shapes: sz/ours/blender/pier.py (pier_kit, pier_booth, pier_things). Facts: sz/ours/models/proof/pier/rounds.md.
// Units: metres, y = 0 the sea bed (foot of the piles), WATER the water at half tide, DECK the top of the planks; +Z to the shore, x = z = 0 the middle of the section.
//   const K = await build(ctx, { parent, scale = 1, lights = 1, lamps = 0, end = 1, booth = 1 }) → { group, set, opens, sections, anchors, walk, dims }
//   K.set({ open: { gate, 'booth door', 'ticket window', 'cash drawer', 'ticket roll 1' (one turn) … }, lights: 0..1 (lamp in the booth), lamps: 0..1 (the globes on the deck), end: 0 | 1 (the rail across the sea end) })
//   A longer pier: a second build with { booth: 0 } at z -LENGTH, and end: 0 on the one nearer the shore; planks, beams, rails and bents go on at the same distances.
import * as THREE from 'three';
import * as MESH from './pier_mesh.js';
import { kit, own, finer, painted, used, thing } from '../lib/thing.js';

export const WATER = 2.30, DECK = 5.50, LENGTH = 12.80;
const F = DECK + .10, CX = -1.55, CZ = 1.00, H = 1.22, V3 = (...a) => new THREE.Vector3(...a), T2 = Math.PI * 2;   // the booth: floor, middle, half side

// a smooth surface keeps a soft shine: the low sun put a white star on it
const calm = (m, a = .7, b = .03) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = ${a.toFixed(3)} * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + ${b.toFixed(3)}; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => `${k} calm ${a} ${b}`; return m; };
// what stands in the tide: slime below the half-tide mark, dark and wet up to high water, a pale line of salt over it, dry wood above (heights over the sea bed)
const tide = m => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTide;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4( transformed, 1. );\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvTide = q.xyz; }');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTide;').replace('#include <color_fragment>', `#include <color_fragment>
{ float a = sin( vTide.x * 9. + vTide.z * 7. ) * .5 + sin( vTide.x * 23. - vTide.z * 31. + vTide.y * 6. ) * .3 + sin( vTide.x * 61. + vTide.z * 53. ) * .2, y = vTide.y + a * .09;
  float wet = 1. - smoothstep( 2.95, 3.30, y ), slime = ( 1. - smoothstep( 2.55, 2.95, y ) ) * ( .7 + .3 * a ), deep = 1. - smoothstep( 1.5, 2.1, y ), salt = smoothstep( 3.18, 3.30, y ) * ( 1. - smoothstep( 3.32, 3.62, y ) );
  diffuseColor.rgb *= mix( 1., .42, wet ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .034, .056, .020 ), slime * .85 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .060, .062, .040 ), deep * .5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .42, .40, .34 ), salt * .26 ); }`); }; m.customProgramCacheKey = () => `${k} tide`; return m; };

const SERIF = 'Georgia, "Times New Roman", serif';
const line = (c, s, x, y, px, o = {}) => { c.font = `${o.bold ? 'bold ' : ''}${px}px ${SERIF}`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
const prices = () => painted(832, 1344, (c, w, h, R) => { c.fillStyle = '#e9dfc3'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8e2a20'; c.lineWidth = 14; c.strokeRect(34, 34, w - 68, h - 68); c.lineWidth = 4; c.strokeRect(56, 56, w - 112, h - 112);
  c.fillStyle = '#8e2a20'; line(c, 'PRICES', w / 2, 170, 150, { bold: 1 }); c.fillStyle = '#26303a'; c.fillRect(150, 268, w - 300, 6);
  [['ADULTS', '10c'], ['CHILDREN', '5c'], ['ANY RIDE', '10c'], ['ALL RIDES', '50c']].forEach(([a, b], i) => { const y = 390 + i * 170; line(c, a, 100, y, 68, { align: 'left', bold: 1 }); line(c, b, w - 100, y, 88, { align: 'right', bold: 1 }); c.fillStyle = 'rgba(38,48,58,.45)'; for (let x = 100; x < w - 100; x += 22) c.fillRect(x, y + 72, 8, 4); c.fillStyle = '#26303a'; });
  c.fillStyle = '#8e2a20'; line(c, 'PAY HERE', w / 2, 1150, 116, { bold: 1 }); used(c, w, h, R, { stains: 26, scratches: 160 }); });
const hours = () => painted(800, 560, (c, w, h, R) => { c.fillStyle = '#22384a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e6dcc0'; c.lineWidth = 8; c.strokeRect(26, 26, w - 52, h - 52); c.fillStyle = '#e6dcc0'; line(c, 'OPEN DAILY', w / 2, 150, 104, { bold: 1 }); line(c, '10 A.M.', w / 2, 290, 96); line(c, 'TO 10 P.M.', w / 2, 410, 96); used(c, w, h, R, { stains: 16, scratches: 140 }); });
const calendar = () => painted(480, 680, (c, w, h, R) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#34566b'; c.fillRect(30, 30, w - 60, 250); c.fillStyle = '#d8c79c'; c.fillRect(30, 200, w - 60, 80); c.fillStyle = '#f3ead2'; c.beginPath(); c.arc(330, 110, 34, 0, 7); c.fill(); c.fillStyle = '#8e2a20'; line(c, 'JULY', w / 2, 330, 62, { bold: 1 });
  c.fillStyle = '#2a2622'; for (let i = 0; i < 7; i++) line(c, 'SMTWTFS'[i], 62 + i * 60, 392, 26, { bold: 1 }); for (let d = 1; d < 32; d++) { const q = d + 5; line(c, String(d), 62 + (q % 7) * 60, 392 + 46 * (Math.floor(q / 7) + 1), 30); } used(c, w, h, R, { stains: 18, scratches: 60 }); });

export async function build(ctx, { parent = null, scale = 1, lights = 1, lamps = 0, end = 1, booth = 1 } = {}) {
  const S = await kit(ctx), wood = (base, color, o = {}) => own(base, { color, roughness: .88, ...o }), dull = (base, color, r = .72, o = {}) => own(base, { color, roughness: r, envMapIntensity: .7, ...o }), coat = (hex, wear = .4) => S.paint_wood(hex, { wear, gloss: .13 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffdca0', emissiveIntensity: .7, roughness: .5 }), globe = new THREE.MeshStandardMaterial({ color: '#ece8da', emissive: '#ffd9a0', emissiveIntensity: 0, roughness: .45 });
  const mats = {
    deck: wood(S.timber_weathered, '#c9bca6', { roughness: .93 }), tar: tide(wood(S.oak_dark, '#54483b', { roughness: .92 })), pile: tide(wood(S.oak_dark, '#5d4f41', { roughness: .94 })), rung: tide(wood(S.oak, '#8d7a60')), white: coat('#e4e0d2', .45), rust: S.rusty_iron, iron: dull(S.cast_iron, '#2b2f33', .74), barnacle: new THREE.MeshStandardMaterial({ color: '#b9b4a2', roughness: .95 }), weed: new THREE.MeshStandardMaterial({ color: '#3f4a1c', roughness: .6 }),
    match: own(S.planks(coat('#cbceb4', .12), { w: .085, len: 0, gap: .003, bevel: .005, tone: .10 }), { age: { uAgT: [.03, .03, 0, .3], uAgK: [.03, .06, .3, 1] } }), clap: coat('#e3d7b8', .3), trim: coat('#2f5a4c', .35), trim_in: coat('#8f9d84', .3), trim_red: coat('#97352a', .35), sash: coat('#e4e0d2', .4), sill: wood(S.timber_weathered, '#a89a80'), door: coat('#3b6b5a', .45), sign: coat('#97352a', .25), gilt: coat('#ecdba6', .15), shelf: wood(S.oak, '#a98a5e', { roughness: .8 }), counter: wood(S.oak, '#a87d4c', { roughness: .78 }), floor: wood(S.pine_raw, '#98794f', { roughness: .94 }), shingle: wood(S.timber_weathered, '#9a8f80', { roughness: .95 }),
    glass: calm(own(S.glass, { opacity: .035, color: '#e8f2ee', envMapIntensity: .4 }), 0, 3), glass_jar: own(S.glass, { opacity: .2, color: '#cfe0d8', envMapIntensity: .6 }), knob: dull(S.enamel_white, '#d9d2c0', .5), brass: dull(S.brass, '#b08a45', .72), steel: dull(S.steel, '#a9adb0', .72), slot: S.slot, coin: dull(S.nickel, '#b9b8b0', .72), cent: dull(S.copper, '#8e5836', .74), bowl: wood(S.oak, '#b48753'), note: own(S.paper, { color: '#8fae84' }), box: wood(S.oak_dark, '#8c5f38', { roughness: .74 }),
    ticket_red: own(S.paper, { color: '#c0492f' }), ticket_blue: own(S.paper, { color: '#5b86a3' }), ticket_buff: own(S.paper, { color: '#dcb565' }), paper_edge: own(S.paper, { color: '#8d7a5d' }), kraft: S.kraft, label: own(S.paper, { color: '#e2d8bd' }), page: own(S.paper, { color: '#e6dec8' }), book: dull(S.leather, '#4a2f26', .8), book_dark: dull(S.leather, '#20302c', .8), pencil: coat('#b8862f', .1), canvas: own(S.cotton, { color: '#b7a986' }), string: own(S.cotton, { color: '#8c7850' }), enamel: own(S.enamel_white, { color: '#d9dce0', roughness: .5 }), coffee: dull(S.leather, '#2a1a10', .6), stool: wood(S.oak_dark, '#8a6440', { roughness: .8 }), straw: dull(S.kraft, '#d6b873', .92), ribbon: own(S.cotton, { color: '#23303c' }), red: S.paint('#a02f22', { wear: .4, gloss: .14 }), sand: dull(S.kraft, '#cdb68a', .97), tin: dull(S.galvanized, '#9b9c97', .76), shade: S.paint('#2d5a45', { wear: .15, gloss: .14 }), bulb,
    slat: coat('#5b8a70', .5), post: S.paint('#2c4238', { wear: .25, gloss: .14 }), globe, ring: own(S.cotton, { color: '#ded7c4' }), ring_band: own(S.cotton, { color: '#a5372a' }), rope: finer(own(S.cotton, { color: '#a98e5f' }), 3), barrel: wood(S.oak_dark, '#86664a', { roughness: .88 }), slat_raw: wood(S.pine_raw, '#c19a65', { roughness: .92 }), bottle: calm(dull(S.enamel_black, '#3d5a38', .35), 1.2, .05),
    prices: own(S.paper, { roughness: .8 }, prices()), hours: own(S.paper, { roughness: .8 }, hours()), calendar: own(S.paper, {}, calendar()) };
  const Y = v => F + v, zf = CZ + H, moves = [
    { name: 'gate', deg: 95, axis: [0, -1, 0], at: 'end', motion: 'swings in over the deck', linked: ['gate hook'], seal: ['gate hook', 'rail post', 'kerb beam', 'gate hinge'] },
    { name: 'ticket window', kind: 'slide', m: .46, axis: [0, 1, 0], motion: 'its lower sash slides up', outline: [[CX - .34, Y(1.00), zf - .05], [CX - .34, Y(1.52), zf - .05], [CX + .34, Y(1.52), zf - .05], [CX + .34, Y(1.00), zf - .05]], eye: [CX, Y(1.30), zf + 1.3], inside: ['ticket counter', 'booth wall', 'ticket roll 1', 'ticket holder', 'booth door', 'spike file', 'ledger', 'stool', 'peg rail', 'booth ceiling'] },
    { name: 'booth door', kind: 'hinge', deg: 100, axis: [0, 1, 0], motion: 'swings out over the deck', outline: [[CX + .20, Y(.02), -.225], [CX + .96, Y(.02), -.225], [CX + .96, Y(1.98), -.225], [CX + .20, Y(1.98), -.225]], eye: [CX + .58, Y(1.5), -2.1], inside: ['booth floor', 'booth wall', 'ticket counter', 'counter side', 'counter apron', 'cash drawer', 'booth ceiling', 'ticket roll 1', 'ticket holder', 'stool', 'hanging lamp', 'ticket window'] },
    { name: 'cash drawer', m: .30, axis: [0, 0, -1], motion: 'drawn out', linked: [], seal: ['counter side', 'counter apron', 'ticket counter', 'drawer rail'] },
    ...[1, 2, 3].map(i => ({ name: `ticket roll ${i}`, deg: 360, axis: [-1, 0, 0], at: 'middle', motion: 'turns as tickets are pulled off', linked: [], seal: ['ticket holder', `ticket strip ${i}`] }))];
  const inBooth = [], deckLamps = [], turn = new THREE.Quaternion(), out = V3(0, -1, 0);
  const K = thing('pier', { MESH, mats, parent, scale, moves, state: { lights, lamps, end },
    after: (st, node, home, k) => { const g = k('gate'), up = Math.min(1, g / .12), sw = Math.max(0, (g - .12) / .88);   // first the hook goes up and lies back, then the gate swings
      node['gate hook'].rotation.set(up * 1.95, 0, 0); node.gate.quaternion.copy(turn.setFromAxisAngle(out, sw * 95 * Math.PI / 180)); node['end rail'].visible = !!st.end;
      for (const l of inBooth) l.intensity = l.userData.full * st.lights; bulb.emissiveIntensity = .1 + .6 * st.lights; for (const l of deckLamps) l.intensity = l.userData.full * st.lamps; globe.emissiveIntensity = 1.6 * st.lamps; },
    sections: [{ name: 'ticket booth', box: [[CX - 1.10, Y(.02), CZ - 1.09], [CX + 1.10, Y(2.32), CZ + 1.09]], eye: [CX + .35, Y(1.55), CZ - .35], parts: ['booth floor', 'booth wall', 'booth ceiling', 'ticket counter', 'cash drawer', 'ticket holder', 'ticket roll 1', 'stool', 'ledger', 'money bag', 'straw hat', 'wall calendar', 'wall shelf', 'oil lantern', 'hanging lamp', 'fire bucket', 'broom', 'booth door', 'ticket window', 'side window'] }],
    fixed: { 'side window': 'its frame is nailed in', 'side window pane': 'set in its frame', 'upper sash': 'only the lower sash slides', 'upper sash pane': 'set in its sash', 'window sill': 'built', 'window board': 'built', 'door sill': 'built', 'drawer rail': 'the drawer runs on it' },
    drawn: { 'bank notes': 'paper', 'spiked slips': 'paper', 'waste paper': 'paper', 'ticket strip 1': 'paper', 'ticket strip 2': 'paper', 'ticket strip 3': 'paper', 'ticket box': 'its label is paper' },
    anchors: { shore_end: [0, DECK, 6.4], sea_end: [0, DECK, -6.4], next: [0, 0, -LENGTH], water: [0, WATER, 0], gate: [2.5, DECK, 2.2], ladder_foot: [3.285, WATER, 2.2], buyer: [CX, DECK, zf + .75], seller: [CX, F, CZ + .15], door: [CX + .58, DECK, -.9], bench_1: [2.53, DECK + .45, -2.05], bench_2: [-2.53, DECK + .45, -3.05] },
    walk: { legs: [
      { name: 'along the deck to the gate and the ladder', keys: [[0, .7, 7.15, 11.2, .1, 6.75, 0, 52], [3.0, 1.0, 7.12, 6.6, 1.6, 6.3, 1.2, 52], [5.0, 1.15, 7.08, 4.1, 2.9, 5.95, 2.15, 52], [6.6, 1.35, 7.06, 3.6, 2.95, 5.95, 2.1, 54], [8.6, 1.75, 7.10, 2.75, 3.35, 5.0, 2.2, 56]] },
      { name: 'the ticket window', keys: [[8.7, -1.0, 7.15, 5.3, CX + .1, 7.2, zf, 50], [10.6, -1.4, 7.12, 4.2, CX, 7.0, zf, 50], [12.6, CX - .45, 7.20, 2.95, CX + .50, 6.66, 1.9, 54]] },
      { name: 'round the corner and in at the door', keys: [[12.7, .75, 7.1, 1.6, .55, 6.5, -2.6, 58], [14.4, .75, 7.1, -.7, -.55, 6.6, -1.0, 56], [15.8, .35, 7.1, -1.75, CX + .6, 6.7, -.1, 54], [17.4, -.75, 7.1, -1.75, CX + .55, 6.75, .3, 56], [19.0, CX + .58, 7.12, -.55, CX + .1, 6.7, 1.7, 58], [20.6, CX + .52, 7.12, .42, CX, 6.55, 1.65, 58],
        [21.8, CX + .34, 7.42, .72, CX - .02, 6.42, 1.46, 60], [23.4, CX + .30, 7.44, .80, CX, 6.42, 1.46, 58], [25.0, CX + .60, 7.02, .95, CX + .66, 6.60, 1.88, 52], [27.4, CX + .62, 6.98, 1.05, CX + .66, 6.60, 1.88, 50], [29.2, CX - .30, 7.16, 1.02, CX + 1.05, 6.85, .20, 62], [31.4, CX - .02, 7.18, 1.12, CX - .42, 6.42, -.1, 70]] },
      { name: 'over the water, piles and ladder', keys: [[31.5, 7.6, 3.55, 7.2, 1.2, 4.0, 1.2, 50], [34.0, 6.6, 3.3, 5.0, 2.6, 3.7, 1.6, 48], [36.5, 5.7, 3.0, 3.3, 2.7, 3.1, 1.0, 46]] }],
      at: { gate: 5.2, 'ticket window': 10.9, 'booth door': 16.0, 'cash drawer': 21.0, 'ticket roll 1': 25.3, 'ticket roll 2': 26.0, 'ticket roll 3': 26.7 } } });
  delete K.plain; copies(K, booth);
  const l = new THREE.SpotLight('#ffdfb0', 0, 5, 1.3, .7, 1.7); l.userData.full = 5; l.position.set(CX, Y(1.64), CZ + .18); l.target.position.set(CX, F, CZ + .18); K.node['ticket booth'].add(l, l.target); inBooth.push(l);
  for (const [x, z] of [[2.63, 4.35], [-2.63, -5.10]]) { const p = new THREE.PointLight('#ffdcaa', 0, 11, 1.8); p.userData.full = 9; p.position.set(x - Math.sign(x) * .45, DECK + 2.45, z + .30); K.inner.add(p); deckLamps.push(p); }
  for (const n of ['cash drawer', 'ticket window', 'booth door', 'gate', 'gate hook', 'ticket roll 1', 'ticket roll 2', 'ticket roll 3', 'ticket strip 1', 'ticket strip 2', 'ticket strip 3', 'life ring', 'straw hat', 'ticket booth', 'end rail']) K.node[n].userData.szFixed = true;   // carried by the booth, the posts or the rail
  if (!booth) { K.node['ticket booth'].removeFromParent(); size(K); }
  K.set({}); return K;
}
const size = K => { K.group.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(K.group, true).getSize(V3()); K.dims = { W: +s.x.toFixed(4), H: +s.y.toFixed(4), D: +s.z.toFixed(4) }; };
// one shape, many places: every 'copy …' node of the pack becomes instanced meshes, each copy with a tone of its own
function copies(K) {
  const M4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const [shape, list] of Object.entries(MESH.PLACES)) { const n = K.node['copy ' + shape]; for (const m of [...n.children]) { const I = new THREE.InstancedMesh(m.geometry, m.material, list.length); I.name = m.name;
    list.forEach(([x, y, z, qx, qy, qz, qw, sx, sy, sz, tone], i) => { I.setMatrixAt(i, M4.compose(V3(x, y, z), new THREE.Quaternion(qx, qy, qz, qw), V3(sx, sy, sz))); I.setColorAt(i, c.setScalar(tone)); });
    I.castShadow = I.receiveShadow = true; n.parent.add(I); } n.removeFromParent(); delete K.node['copy ' + shape]; }
  size(K);
}

export async function demo(ctx) {
  // in the sea: the pack's own sea and sky; the section stands turned so that the morning sun comes over its land end from the right
  const SEA = await import('../sets/sea.js'), { roomLight, shadowAt } = await import('../lib/stage.js');
  const W = await SEA.world(ctx, 'sea_day', { center: [0, 0], half: 11, near: .04, far: 26000 }), K = await build(ctx, { parent: ctx.scene }), more = await build(ctx, { parent: ctx.scene, booth: 0 }), base = K.group, RY = Math.PI / 3;
  base.position.y = more.group.position.y = -WATER; base.rotation.y = more.group.rotation.y = RY; more.group.position.x = -LENGTH * Math.sin(RY); more.group.position.z = -LENGTH * Math.cos(RY);
  const none = Object.fromEntries(K.opens.map(o => [o.name, 0])), SUN = [.55, .42, .72], fill = new THREE.HemisphereLight('#dfe9f2', '#b9ab92', .8), views = [
    { pos: [11.5, 8.6, 16.5], look: [-.2, 5.3, 0], fov: 40 }, { pos: [3.2, 7.4, 8.4], look: [-1.0, 6.75, 1.6], fov: 46, set: { 'ticket window': .8 } }, { pos: [6.4, 4.1, 6.6], look: [1.6, 3.7, .6], fov: 46, set: { gate: 1 } }, { pos: [1.2, 7.1, 4.2], look: [3.1, 5.9, 2.1], fov: 52, set: { gate: .55 } },
    { pos: [1.4, 7.2, -4.3], look: [-1.3, 6.65, -.4], fov: 50, set: { 'booth door': .9 } }, { pos: [CX + .34, Y0(1.92), CZ - .32], look: [CX - .08, Y0(.86), 1.62], fov: 78, inside: true, set: { 'cash drawer': 1, 'ticket window': .7 } }, { pos: [CX + .42, Y0(1.50), 1.02], look: [CX + .62, Y0(1.0), 1.9], fov: 50, inside: true, set: { 'ticket roll 2': .3 } }, { pos: [CX + .55, Y0(1.60), 1.35], look: [CX - .5, Y0(1.05), -.2], fov: 74, inside: true },
    { pos: [2.6, 3.15, 9.5], look: [-.4, 3.6, 0], fov: 50 }, { pos: [16.5, 9.4, 11.5], look: [-.2, 5.0, -6.0], fov: 46, set: { join: 1 } }, { pos: [-.6, 7.15, -1.1], look: [2.2, 5.9, -2.4], fov: 56 }, { pos: [-10.5, 7.6, -12.5], look: [0, 5.4, -.5], fov: 40 }];
  let cur = -1; ctx.defaultDome.visible = false; ctx.scene.add(fill);   // the same soft fill as in its film: the sides away from the sun
  return { dur: views.length, views, model: K.group, api: K, group: W.sea.group, show() {}, update(t) { const i = Math.max(0, Math.min(views.length - 1, Math.floor(t + 1e-6))), v = views[i]; W.sea.set({ state: 'sea_day', t: 3 });
    if (i !== cur) { cur = i; const { join = 0, ...open } = v.set || {}; more.group.visible = !!join; K.set({ open: { ...none, ...open }, end: join ? 0 : 1 }); base.updateMatrixWorld(true); const w = a => base.localToWorld(V3(...a)), pos = w(v.pos), look = w(v.look), S3 = V3(...SUN).applyQuaternion(base.quaternion);
      if (v.inside) { ctx.setState(roomLight(ctx, { size: 3, sun: S3.toArray(), name: 'pier_booth_day' }), false, true); shadowAt(ctx, look.toArray(), 4, { deep: 4 }); } else { ctx.setState('sea_day', false, true); shadowAt(ctx, w(join ? [0, 4, -6] : [0, 4, 0]).toArray(), join ? 17 : 10, { deep: 8 }); }
      ctx.setCam(pos.toArray(), look.toArray(), v.fov); ctx.setFocus(pos.distanceTo(look), { range: 30, max: 1, farK: .5, nearK: .5, sky: .2 }); } } };
}
const Y0 = v => F + v;
