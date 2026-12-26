// props/domino.js (Cons & Coins, on the Segment Zero engine): an old DOMINO tile of bone on ebony with a brass pin, real size, standing on its short edge; its print is a setting. Shapes: sz/ours/blender/domino.py.
// Facts: sz/ours/models/proof/domino/rounds.md. Takes the place of made/domino_tank, made/domino_broker, made/domino_lender. Give scale 12 for the big tiles those films used.
// Units: metres, y = 0 underneath, +Z = the face. .025 x .050 x .010.
//   const K = await build(ctx, { parent, scale = 1, print = 'tank' | 'broker' | 'lender' | [upper pips, lower pips] }) → { group, set, opens, dims, anchors, walk }
//   K.set({ fall: 0..1 })   it tips over its lower front edge and lies on its face at 1. A row: stand tiles .03 apart (times scale) and start each fall when the one before it is at about .35
import * as THREE from 'three';
import * as MESH from './domino_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

export const DIM = { W: .025, H: .050, T: .010, PANEL: [.0206, .0202] };
const INK = '#17120d', RED = '#8d1f17';
const PIPS = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]]];
// line pictures in the manner of a trade card, drawn in a box from -1 to 1
const ART = {
  tank: c => { // an oil storage tank with its ladder and a plume of rust below the manhole
    c.beginPath(); c.moveTo(-.80, -.34); c.quadraticCurveTo(0, -.72, .80, -.34); c.lineTo(.80, .56); c.quadraticCurveTo(0, .80, -.80, .56); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = .035;
    for (const y of [-.12, .16, .42]) { c.beginPath(); c.moveTo(-.80, y); c.quadraticCurveTo(0, y + .24, .80, y); c.stroke(); } c.beginPath(); c.moveTo(-.80, -.34); c.quadraticCurveTo(0, -.10, .80, -.34); c.stroke();
    for (const x of [-.40, .02, .44]) for (const [a, b] of [[-.20, .04], [.10, .30], [.36, .56]]) { c.beginPath(); c.moveTo(x + (a > 0 && a < .2 ? .2 : 0), a + .02); c.lineTo(x + (a > 0 && a < .2 ? .2 : 0), b + .04); c.stroke(); }
    c.lineWidth = .05; c.beginPath(); c.moveTo(.50, -.42); c.lineTo(.50, .66); c.moveTo(.64, -.42); c.lineTo(.64, .62); c.stroke(); c.lineWidth = .03; for (let y = -.32; y < .60; y += .11) { c.beginPath(); c.moveTo(.50, y); c.lineTo(.64, y); c.stroke(); } c.globalCompositeOperation = 'source-over'; },
  broker: c => { // a stock ticker under its glass dome with the paper tape running out
    c.lineWidth = .06; c.beginPath(); c.arc(-.10, -.16, .52, Math.PI, 0); c.lineTo(.42, .34); c.lineTo(-.62, .34); c.closePath(); c.stroke(); c.fillRect(-.78, .34, 1.36, .14); c.fillRect(-.66, .48, 1.12, .14); c.beginPath(); c.arc(-.10, -.74, .08, 0, 7); c.fill();
    c.beginPath(); c.arc(-.28, -.04, .22, 0, 7); c.stroke(); c.beginPath(); c.arc(-.28, -.04, .07, 0, 7); c.fill(); c.fillRect(.02, -.28, .24, .62); c.lineWidth = .05;
    c.beginPath(); c.moveTo(.30, -.02); c.bezierCurveTo(.70, -.10, .74, .16, .88, .02); c.moveTo(.30, .16); c.bezierCurveTo(.70, .08, .74, .34, .88, .20); c.moveTo(.88, .02); c.lineTo(.88, .20); c.stroke(); for (const [x, y] of [[.42, .05], [.55, .04], [.68, .10]]) c.fillRect(x, y, .05, .07); },
  lender: c => { // a tied money bag with a coin before it
    c.beginPath(); c.moveTo(-.20, -.42); c.bezierCurveTo(-.70, -.06, -.86, .66, -.46, .72); c.lineTo(.36, .72); c.bezierCurveTo(.80, .66, .62, -.06, .14, -.42); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-.20, -.50); c.lineTo(-.36, -.82); c.quadraticCurveTo(-.03, -.66, .30, -.82); c.lineTo(.14, -.50); c.closePath(); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(.46, .48, .36, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; c.lineWidth = .06; c.beginPath(); c.arc(.46, .48, .28, 0, 7); c.stroke(); c.lineWidth = .035; c.beginPath(); c.arc(.46, .48, .20, 0, 7); c.stroke();
    c.font = '900 .34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(.46, .50); c.scale(.01, .01); c.font = '900 30px Georgia, serif'; c.fillText('$', 0, 0); c.restore(); },
};
// a sunk panel's picture: bone with its fine canals, then the engraving filled with ink. tone = the colour, else the height
function panel(draw, tone, seed) {
  return painted(1024, 1004, (c, w, h, R) => {
    c.fillStyle = tone ? '#dccfae' : '#b0b0b0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { const x = R() * w, y = R() * h, l = 6 + R() * 50; c.strokeStyle = tone ? `rgba(${R() < .7 ? '120,88,48' : '250,240,214'},${.05 + R() * .20})` : `rgba(80,80,80,${R() * .35})`; c.lineWidth = .8 + R() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 3, y + l); c.stroke(); }
    if (tone) { used(c, w, h, R, { stains: 34, a: .14, scratches: 90 }); const g = c.createRadialGradient(w / 2, h / 2, w * .34, w / 2, h / 2, w * .74); g.addColorStop(0, 'rgba(96,64,28,0)'); g.addColorStop(1, 'rgba(96,64,28,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
    draw(c, w, h, tone);
  }, { data: !tone, seed });
}
// the fine canals of bone, seen all over the tile (a height picture, 1 cm a repeat)
const canals = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#a0a0a0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, l = 8 + R() * 70; c.strokeStyle = `rgba(40,40,40,${.12 + R() * .5})`; c.lineWidth = .7 + R() * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 4, y + l); c.stroke(); } }, { repeat: [100, 100], data: true, seed: 5 });
const pips = n => (c, w, h, tone) => { for (const [x, y] of PIPS[n]) { const X = w / 2 + x * w * .29, Y = h / 2 - y * h * .29, r = w * .085, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, tone ? '#0e0a07' : '#101010'); g.addColorStop(.75, tone ? '#17100b' : '#303030'); g.addColorStop(1, tone ? '#2c1f14' : '#a0a0a0'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); } };
const picture = name => (c, w, h, tone) => { const L = document.createElement('canvas'); L.width = w; L.height = h; const q = L.getContext('2d'); q.translate(w / 2, h * .51); q.scale(w * .42, w * .42); q.fillStyle = q.strokeStyle = tone ? INK : '#202020'; q.lineJoin = q.lineCap = 'round'; ART[name](q); c.drawImage(L, 0, 0); };
const word = text => (c, w, h, tone) => { const k = tone ? RED : '#202020'; c.fillStyle = c.strokeStyle = k; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 330; c.font = `900 ${s}px Georgia, serif`; s = Math.min(330, s * w * .80 / c.measureText(text).width); c.font = `900 ${s}px Georgia, serif`; c.fillText(text, w / 2, h * .51); c.lineWidth = 9; for (const y of [.27, .75]) { c.beginPath(); c.moveTo(w * .14, h * y); c.lineTo(w * .43, h * y); c.moveTo(w * .57, h * y); c.lineTo(w * .86, h * y); c.stroke(); c.beginPath(); c.moveTo(w * .5, h * y - 17); c.lineTo(w * .5 + 17, h * y); c.lineTo(w * .5, h * y + 17); c.lineTo(w * .5 - 17, h * y); c.fill(); } };

export async function build(ctx, { parent = null, scale = 1, print = 'tank' } = {}) {
  const S = await kit(ctx), named = typeof print === 'string';
  const bone = own(S.celluloid, { color: '#bfb08c', roughness: .42, clearcoat: .35, age: { uAgK: [1, .35, .5, 5] }, bumpMap: canals(), bumpScale: .5 }), ebony = own(S.walnut, { color: '#241a15', roughness: .55 });
  const K = thing('domino', { MESH, mats: { bone, ebony, brass: S.brass }, parent, scale, plain: 'one tile: no rooms',
    moves: [{ name: 'tile', key: 'fall', deg: 90, axis: [1, 0, 0], motion: 'tips over its lower front edge and falls on its face' }],
    drawn: { 'engraved panel': 'engraving filled with ink' }, anchors: { top: [0, .050, 0], face: [0, .025, .005] },
    walk: { legs: [{ name: 'round the tile', keys: [[0, .055, .060, .130, 0, .025, 0, 32], [3, -.050, .045, .115, 0, .026, 0, 32], [5, -.100, .050, .050, 0, .024, 0, 32], [7, -.060, .055, -.100, 0, .024, 0, 32], [9.5, .100, .060, .080, 0, .018, .015, 34], [11.5, .090, .070, .120, 0, .012, .022, 34]] }], at: { tile: 9.2 } } });
  const [up, low] = named ? [picture(print), word(print.toUpperCase())] : print.map(pips), [w, h] = DIM.PANEL;
  [[up, 1, 3], [low, -1, 8]].forEach(([d, s, seed]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, .025 + s * (DIM.H / 4 - .0003), .00447), new THREE.MeshPhysicalMaterial({ map: panel(d, true, seed), bumpMap: panel(d, false, seed), bumpScale: 1.4, roughness: .46, clearcoat: .3, clearcoatRoughness: .3, envMapIntensity: .9 }));
    m.name = 'engraved panel'; m.receiveShadow = true; m.position.copy(K.node.tile.position).negate(); K.node.tile.add(m); });
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [.045, .060, .135], look: [0, .024, 0], fov: 30, set: { fall: 0 } }, { pos: [-.075, .060, -.100], look: [0, .024, 0], fov: 30, set: { fall: 0 } },
    { pos: [.135, .070, .100], look: [0, .020, .016], fov: 34, set: { fall: .45 } }, { pos: [-.075, .100, .150], look: [0, .006, .026], fov: 34, set: { fall: 1 } }] });
}
