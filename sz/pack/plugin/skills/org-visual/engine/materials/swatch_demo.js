// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// materials/swatch_demo.js: the swatch sheet of the materials library (materials/lib.js). Every material on a 0.9 × 0.9 m slab with a 0.3 m rounded cube on it,
// lying on the studio floor under the studio light with the production grade (state 'swatch' = studio + POST_HILL), seen from above with a slight tilt so normal maps and gloss read. Real scale: one slab = 0.9 m.
// Pages of 24 (4 × 6): page i is shown for t in [i, i + 1); ?page=<i> pins one. ?ids=a,b,c shows only those ids (one custom page).
// Decal materials (UV 0–1: rug, notepad, manhole_cover, gully_grate) lie on a neutral slab; glass and water lie over a striped base so the transparency reads.
// Render: node tools/render.mjs engine/index.html --q "m=materials/swatch_demo&s=1&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/materials
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as ML from './lib.js';
import { canvasTex } from '../core/util.js';
import * as L from '../core/layout.js';
// light state of the sheet: the studio light with the production exterior grade (POST_HILL), so colours read as they will in a film, not oversaturated
if (!L.STATES.swatch) Object.assign(L.STATES, { swatch: { ...L.STATES.studio, env: .8, post: { ...L.POST_HILL, expo: .95, fogH: 0, fogMax: 0, farL: 0, farA: 0 }, label: 'materials swatch sheet' } });

const COLS = 4, ROWS = 6, PER = COLS * ROWS, PX = 1.18, PZ = 1.32, SL = .9;
const DECAL = new Set(['rug', 'notepad', 'manhole_cover', 'gully_grate']), CLEAR = new Set(['water_still', 'glass_clear', 'glass_frosted', 'glass_dark']);

function label(ctx, text, sub) {
  const tex = canvasTex(512, 96, (g, w, h) => { g.fillStyle = '#1d1f24'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2efe8'; g.font = '700 40px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, sub ? 34 : h / 2, w - 20); if (sub) { g.fillStyle = '#a9a59c'; g.font = '500 24px Helvetica, Arial, sans-serif'; g.fillText(sub, w / 2, 74, w - 20); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SL, SL * 96 / 512), ctx.screenMaterial(tex)); m.rotation.x = -Math.PI / 2; return m;
}
const stripes = () => M.memo('sw_stripes', () => new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g, w) => { g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, w, w); g.fillStyle = '#2b2d33'; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 8, w); }), roughness: .8 }));

function swatch(ctx, id) {
  const g = new THREE.Group(), slab = M.G.boxUV(M.G.rbox(SL, .08, SL, .015)), cube = M.G.boxUV(M.G.rbox(.3, .3, .3, .03));
  const mat = ML.get(id, {}, ctx), add = (geo, m, x, y, z, ry = 0) => { const o = M.G.mesh(geo, m, x, y, z, 0, ry, 0); g.add(o); return o; };
  if (DECAL.has(id)) {
    add(slab, id === 'manhole_cover' || id === 'gully_grate' ? ML.asphalt() : ML.oak_floor(), 0, .04, 0);
    const geo = id === 'manhole_cover' ? new THREE.CircleGeometry(.32, 48) : id === 'gully_grate' ? new THREE.PlaneGeometry(.5, .3) : id === 'rug' ? new THREE.PlaneGeometry(.52, .82) : new THREE.PlaneGeometry(.36, .5);
    const d = new THREE.Mesh(geo, mat); d.rotation.x = -Math.PI / 2; d.position.y = .083; d.receiveShadow = true; g.add(d);
  } else if (CLEAR.has(id)) {
    add(slab, stripes(), 0, .04, 0); const p = new THREE.Mesh(new THREE.BoxGeometry(SL * .92, .02, SL * .92), mat); p.position.y = .1; p.receiveShadow = true; g.add(p);
    if (id !== 'water_still') { const pane = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .02), mat); pane.position.set(.12, .32, -.18); g.add(pane); }
  } else if (id === 'lamp_glow') {
    add(slab, ML.iron(), 0, .04, 0); add(new THREE.SphereGeometry(.14, 32, 16), mat, .12, .22, -.12);
  } else { add(slab, mat, 0, .04, 0); add(cube, mat, .2, .23, -.2, .5); }
  return g;
}

export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 4, color: '#8d8a85' });
  ctx.defaultDome.visible = false; ctx.envs.swatch = ctx.envs.studio; ctx.setState('swatch', false, true);
  const only = ctx.Q.get('ids'), ids = only ? only.split(',') : ML.LIST.map(e => e.id), pages = [];
  for (let i = 0; i < ids.length; i += PER) pages.push(ids.slice(i, i + PER));
  const groups = pages.map((pg, pi) => { const G = new THREE.Group(); G.visible = false; ctx.scene.add(G);
    pg.forEach((id, k) => { const c = k % COLS, r = Math.floor(k / COLS), x = (c - (COLS - 1) / 2) * PX, z = (r - (ROWS - 1) / 2) * PZ - .1;
      const s = swatch(ctx, id); s.position.set(x, 0, z); G.add(s);
      const e = ML.LIST.find(q => q.id === id), lb = label(ctx, id, e ? e.family : ''); lb.position.set(x, .002, z + SL / 2 + .13); G.add(lb); });
    const title = label(ctx, 'MATERIALS LIBRARY', `page ${pi + 1} / ${pages.length} · one slab = 0.9 m`); title.scale.setScalar(2.2); title.position.set(0, .002, -(ROWS / 2) * PZ - .55); G.add(title);
    return G; });
  const cam = [0, 15.2, 4.3], look = [0, 0, .25], fov = 33;
  ctx.setCam(cam, look, fov); ctx.setFocus(16, { max: 0 });
  const pin = ctx.Q.has('page') ? +ctx.Q.get('page') : null;
  return { dur: pages.length, update(t) { const p = pin ?? Math.min(pages.length - 1, Math.max(0, Math.floor(t + 1e-6))); groups.forEach((G, i) => { G.visible = i === p; }); ctx.setCam(cam, look, fov); } };
}
