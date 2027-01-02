// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_station.js: a small station on every crest of the hill line (sets/hill_line.js): timber platform on the +Z side, wooden stairs down the hump to the
// valley, a station hut beyond the platform end, a painted name board between two lamps, a number board on a post, barrels and a flag mast.
// Units: metres, Y up. Each station is a group inside line.group at (crest x, formation height, 0): local origin = track axis at the crest, y = 0 formation plane,
//   the platform runs along X (length ST.W) from z = ST.z0 to ST.z0 + ST.D at deck height ST.deckH; the stairs run down the +Z slope at x = -13.6.
// API: build(ctx, line, o) -> { list: [{ g, c, F, i }], ST, deckY(i) (world y of the deck of station i) }
//   o.name = 'HILLTOP' (big board), o.sub(i) = 'STATION No. ' + (i + 1) (line under it), o.num(i) = 'No. ' + (i + 1) (small board), o.flag = '#c0222b', o.crests = line.CRESTS (subset allowed)
// Light: the line's states ('hill' ...). Parts from sets/depot_kit.js (platform, office, lampPost, barrel) and the boards from sets/hill_signs.js.
// Example: const ST = await (await import('./hill_station.js')).build(ctx, line, { name: 'HILLTOP' });
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as YK from './depot_kit.js';
import * as L from '../core/layout.js';
import * as SN from './hill_signs.js';
export const ST = { deckH: .85, z0: 1.75, D: 3.0, W: 18, officeX: 12.6 };
// painted board: green paint on planks, gold frame, gold shaded letters, wooden edge
const board = (text, sub, w = 3.4, h = .9) => SN.stationBoard(text, sub, w, h, text.length * 3 + (sub ? sub.charCodeAt(sub.length - 1) : 0));
export async function build(ctx, line, o = {}) {
  const list = [], post = M.timber('#5a4634'), sh = q => { q.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return q; };
  const NAME = o.name || 'HILLTOP', SUB = o.sub || (i => 'STATION No. ' + (i + 1)), NUM = o.num || (i => 'No. ' + (i + 1)), crests = o.crests || line.CRESTS;
  crests.forEach(c => { const i = line.CRESTS.indexOf(c), g = new THREE.Group(), F = line.trackY(c) - L.RAIL_TOP, zb = ST.z0 + ST.D; g.name = 'hill_station' + (i + 1); g.position.set(c, F, 0);
    const pf = YK.platform(ctx, { W: ST.W, D: ST.D, h: ST.deckH, sacks: 0, stair: false, seed: 11 + i }); pf.position.set(0, 0, ST.z0 + ST.D / 2); g.add(pf);
    for (const x of [-4.5, 4.5]) for (const z of [ST.z0 + .12, zb - .12]) { const p = new THREE.Mesh(M.G.rbox(.18, ST.deckH - .23, .18, .016), post); p.position.set(x, (ST.deckH - .23) / 2, z); g.add(p); }
    // wooden stairs from the valley to the crest (+Z side, at the platform end): the steps follow the slope, handrails on both sides
    { const sx = -13.6, w = 1.5, parts = [], rail = [], N = 62; for (let k = 0; k <= N; k++) { const z = 9.3 + k * (20.6 / N), y = line.groundY(c + sx, z) - F; parts.push(M.G.rbox(w, .06, .36, .01).translate(sx, y + .09, z));
        if (k % 6 === 0) for (const s of [-1, 1]) { rail.push(M.G.rbox(.07, 1.0, .07, .01).translate(sx + s * (w / 2 + .02), y + .55, z)); if (k + 6 <= N) { const z2 = 9.3 + (k + 6) * (20.6 / N), y2 = line.groundY(c + sx, z2) - F, len = Math.hypot(z2 - z, y2 - y), b = M.G.rbox(.06, .06, len, .01); b.rotateX(-Math.atan2(y2 - y, z2 - z)); b.translate(sx + s * (w / 2 + .02), (y + y2) / 2 + 1.02, (z + z2) / 2); rail.push(b); } } }
      const st = new THREE.Mesh(M.G.merge(parts), M.timber('#8a6a44')), rl = new THREE.Mesh(M.G.merge(rail), post); st.castShadow = st.receiveShadow = rl.castShadow = rl.receiveShadow = true; g.add(st, rl); }
    const of = YK.office(ctx); of.position.set(ST.officeX, 0, zb + 1.2); of.rotation.y = -Math.PI / 2; g.add(of);
    // name board between the lamps, facing the track
    const nb = new THREE.Group(), b = board(NAME, SUB(i)); b.position.y = 2.75; nb.add(b); for (const x of [-1.5, 1.5]) { const p = new THREE.Mesh(M.G.rbox(.12, 3.2, .12, .012), post); p.position.set(x, 1.6, -.02); nb.add(p); }
    nb.position.set(-3.5, ST.deckH, zb - .3); nb.rotation.y = Math.PI; g.add(sh(nb));
    // number board on a post, facing the arrival along the platform (-X)
    const hb = board(NUM(i), null, 1.5, .62); hb.position.set(8.7, ST.deckH + 2.9, zb - 1.2); hb.rotation.y = -Math.PI / 2; g.add(hb);
    const hp = new THREE.Mesh(M.G.rbox(.1, 3.4, .1, .01), post); hp.position.set(8.74, ST.deckH + 1.7, zb - .35); g.add(hp); const ha = new THREE.Mesh(M.G.rbox(.07, .07, 1.7, .01), post); ha.position.set(8.74, ST.deckH + 3.3, zb - 1.1); g.add(ha);
    for (const x of [-7.6, .4]) { const lp = YK.lampPost(ctx); lp.position.set(x, ST.deckH, zb - .28); lp.rotation.y = Math.PI; g.add(lp); }
    for (const [x, z, ry] of [[-8.2, zb - .7, .3], [-7.5, zb - .62, 1.1], [7.2, zb - .65, 2]]) { const br = YK.barrel(ctx, { seed: i * 3 + x }); br.position.set(x, ST.deckH, z); br.rotation.y = ry; g.add(br); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 12, 10), M.matte('#e9e2d2', .6)); pole.position.set(9.9, 6, zb + .9); g.add(pole);
    const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(4.4, -1.05); fs.lineTo(0, -2.1); fs.closePath(); const flag = new THREE.Mesh(new THREE.ShapeGeometry(fs), new THREE.MeshStandardMaterial({ color: o.flag || '#c0222b', roughness: .8, side: THREE.DoubleSide })); flag.position.set(9.95, 11.9, zb + .9); flag.rotation.y = .5; g.add(flag);
    sh(g); line.group.add(g); list.push({ g, c, F, i }); });
  return { list, ST, deckY: k => line.toWorld(list[k].c, list[k].F + ST.deckH, 0).y };
}
