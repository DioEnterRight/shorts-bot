// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/ticker_wall.js: a STOCK EXCHANGE LED WALL (aluminium cassette frame, LED dot grid): a ticker strip running left, a big symbol with a falling
// percentage, a 5-day chart that drops, a "value lost" band with a running number that flips into the final number tile by tile, a news crawl.
// Units: metres; the wall is a vertical plane facing +Z of its group; width o.w (default 9 m, height = w × 0.646), bottom edge at the group origin's y.
// build(ctx, o) → { group, screen, center, normal, spots, set({ drop, flip }), update(t) }
//   o.origin [x, y, z] = bottom centre of the screen (default TICKER_ORIGIN, a far spot), o.rot (Y rotation; 0 = faces +Z), o.w (width, m)
//   o.symbol ('ABC', fictional), o.pct (final change in %, −13), o.loss (final value-lost text, '−$120,000,000,000'), o.lossBillions (the running number
//   counts up to it, 120), o.lossLabel ('MARKET VALUE LOST'), o.label ('BREAKING'), o.crawl (crawl text), o.accent (bar colour beside the symbol)
//   set({ drop: 0…1, flip: 0…1 }): drop = how far the price has fallen (eased, the film used about 1.2 s); flip > 0 = the final number flips in (1 = done,
//   the film used 0.5 s). The ticker strip and the crawl run with t. A soft red-white glow light in front follows the flip.
// Light: any interior state; the screen uses ctx.screenMaterial (exact colours, glows), so it reads the same in every state.
// Example: const w = await build(ctx, { origin: [0, 2.4, -18], symbol: 'ACME', pct: -9.5 }); w.set({ drop: 1, flip: 1 }); w.update(t);
// Demo: ?m=props/ticker_wall: the wall (4.6 m) on the back wall of the newsroom of sets/news.js, 4 views (?view=, ?drop=, ?flip=).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, easeOut, rng } from '../core/util.js';

export const TICKER_ORIGIN = [0, 0, -6200];
const W = 2048, H = 1324;
const font = (w, px) => `${w} ${px}px CapFont, Helvetica, sans-serif`;
function draw(g, t, s, o) {
  const R = rng(7), sym = o.symbol;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);
  // top strip of tickers (runs to the left)
  g.fillStyle = '#0d1218'; g.fillRect(0, 0, W, 120); const tick = [['ALPHA', '+0.4%', 1], ['BETA', '−0.8%', 0], [sym, `${s.pct.toFixed(1).replace('-', '−')}%`, 0], ['GAMMA', '+1.2%', 1], ['DELTA', '−0.3%', 0], ['INDEX', '−1.9%', 0], ['OMEGA', '+0.2%', 1]];
  g.font = font(800, 60); let x = -((t * 260) % 1700);
  for (let k = 0; k < 3; k++) for (const [n, v, up] of tick) { g.fillStyle = '#e8ecf2'; g.fillText(n, x, 84); x += g.measureText(n).width + 24; g.fillStyle = up ? '#36d17a' : '#ff4b3e'; g.fillText((up ? '▲ ' : '▼ ') + v, x, 84); x += g.measureText('▲ ' + v).width + 90; }
  // left panel: symbol and percent
  g.fillStyle = o.accent; g.fillRect(70, 190, 18, 150); g.fillStyle = '#e8ecf2'; g.font = font(900, 150); g.fillText(sym, 110, 330, 820);
  g.fillStyle = '#ff4b3e'; g.font = font(900, 120); g.fillText(`▼ ${Math.abs(s.pct).toFixed(1)}%`, 110, 480);
  // chart: the curve falls (last 5 days), red fill
  const gx = 1000, gy = 170, gw = 960, gh = 380; g.strokeStyle = '#1f2a36'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(gx, gy + i * gh / 4); g.lineTo(gx + gw, gy + i * gh / 4); g.stroke(); }
  const pts = []; for (let i = 0; i <= 60; i++) { const u = i / 60, drop = u < .55 ? 0 : (u - .55) / .45; pts.push([gx + u * gw, gy + gh * (.2 + Math.sin(i * 1.7) * .03 + R() * .03 + drop * drop * .72 * Math.min(1, s.drop + .05))]); }
  g.beginPath(); g.moveTo(gx, gy + gh); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(gx + gw, gy + gh); g.closePath(); g.fillStyle = 'rgba(255,75,62,.18)'; g.fill();
  g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.strokeStyle = '#ff4b3e'; g.lineWidth = 10; g.stroke();
  g.fillStyle = '#8a97a8'; g.font = font(700, 40); ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach((d, i) => g.fillText(d, gx + i * gw / 4 - (i === 4 ? 90 : 0), gy + gh + 52));
  // middle band: value lost; a running number while it falls, then the final number flips in on the tiles
  g.fillStyle = '#0d1218'; g.fillRect(40, 640, W - 80, 430); g.fillStyle = '#8a97a8'; g.font = font(800, 58); g.fillText(o.lossLabel, 90, 720);
  const digits = o.loss, k = s.flipK, shown = s.flip ? digits : '−$' + Math.round(s.loss / 1e9).toString() + ',000,000,000';
  const tw = Math.min(104, (W - 120) / shown.length), th = 250, x0 = (W - shown.length * tw) / 2;
  for (let i = 0; i < shown.length; i++) { const ch = shown[i], tx = x0 + i * tw, fl = s.flip ? clamp(k * 1.6 - i * .05) : 1, sq = Math.abs(Math.cos(fl * Math.PI));
    g.fillStyle = '#1a222c'; g.fillRect(tx + 4, 770, tw - 8, th); g.fillStyle = '#05070a'; g.fillRect(tx + 4, 770 + th / 2 - 3, tw - 8, 6);
    g.save(); g.translate(tx + tw / 2, 770 + th / 2); g.scale(1, fl < 1 ? Math.max(.05, sq) : 1); g.fillStyle = s.flip ? '#ff4b3e' : '#e8ecf2'; g.font = font(900, 190); const m = g.measureText(ch).width; g.fillText(ch, -m / 2, 68); g.restore(); }
  // news crawl at the bottom
  g.fillStyle = '#c8352b'; g.fillRect(0, 1130, 330, 120); g.fillStyle = '#fff'; g.font = font(900, 64); g.fillText(o.label, 28, 1212, 290);
  g.fillStyle = '#10151c'; g.fillRect(330, 1130, W - 330, 120); g.save(); g.beginPath(); g.rect(330, 1130, W - 330, 120); g.clip(); g.fillStyle = '#e8ecf2'; g.font = font(800, 62);
  const crawl = o.crawl; let cx = 360 - ((t * 300) % g.measureText(crawl).width); for (let i = 0; i < 3; i++) { g.fillText(crawl, cx, 1212); cx += g.measureText(crawl).width; } g.restore();
  // LED dots: a fine grid (close-up detail)
  g.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); for (let x2 = 0; x2 < W; x2 += 6) g.fillRect(x2, 0, 2, H);
}

// bevelled box standing on y (frame parts)
function rbox(w, h, d, m, x, y, z, r, parent) { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }

export async function build(ctx, o = {}) {
  const opt = { symbol: o.symbol || 'ABC', pct: o.pct ?? -13, loss: o.loss || '−$120,000,000,000', lossBillions: o.lossBillions ?? 120, lossLabel: o.lossLabel || 'MARKET VALUE LOST', label: o.label || 'BREAKING',
    crawl: o.crawl || 'MARKETS SLIDE AT THE OPEN  •  INDEX DOWN FOR A THIRD DAY  •  ANALYSTS URGE CALM  •  ', accent: o.accent || '#36d17a' };
  const G = new THREE.Group(); G.name = 'tickerWall'; G.position.set(...(o.origin || TICKER_ORIGIN)); G.rotation.y = o.rot || 0; ctx.scene.add(G);
  try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('ticker_wall: CapFont did not load (core/Montserrat.ttf), using Helvetica'); }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const w = o.w || 9, h = w * H / W, cy = h / 2;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ctx.screenMaterial(tex, { gain: 1.25 })); scr.position.set(0, cy, .08); G.add(scr);
  const fr = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: .5, metalness: .3 }), seam = new THREE.MeshStandardMaterial({ color: '#0c0e12', roughness: .6 });
  rbox(w + .5, h + .5, .25, fr, 0, -.25, -.05, .05, G);
  // seams between the LED cassettes
  for (let i = 1; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.012, h, .01), seam); b.position.set(-w / 2 + i * w / 8, cy, .09); G.add(b); }
  const glow = new THREE.PointLight('#ffd0c8', 0, 18 * w / 9, 1.4); glow.position.set(0, cy - 1 * w / 9, 4 * w / 9); G.add(glow);
  G.updateMatrixWorld(true);
  const st = { drop: 0, flip: 0, ...(o.state || {}) }, toW = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(G.matrixWorld);
  const spots = {}; for (let i = 0; i < 6; i++) { const r = rng(40 + i); spots['viewer' + i] = { pos: toW((r() - .5) * w * .9, 0, 3 + r() * 3), yaw: (o.rot || 0) + Math.PI }; }
  let last = '';
  return { group: G, screen: scr, center: toW(0, cy, 0), normal: new THREE.Vector3(0, 0, 1).applyQuaternion(G.quaternion), spots,
    set(v = {}) { Object.assign(st, v); },
    update(t) {
      const k = easeOut(clamp(st.drop), 2.2), s = { pct: opt.pct * k, loss: opt.lossBillions * 1e9 * k, drop: k, flip: st.flip > 0, flipK: clamp(st.flip) };
      const key = Math.round(t * 30) + '|' + k.toFixed(3) + '|' + s.flipK.toFixed(3); if (key !== last) { last = key; draw(g, t, s, opt); tex.needsUpdate = true; }
      glow.intensity = (s.flip ? 9 : 5) * (1 - ctx.U.lamps.value * .3);
    } };
}

// ── demo: the wall on the back wall of the newsroom (sets/news.js, interior alone at its far origin), 4 views; ?view=wide|medium|angle|side|tiles, ?drop=, ?flip= ─
export async function demo(ctx) {
  const Q = ctx.Q, news = await import('../sets/news.js'), stn = 'news_day';
  ctx.setState(stn, false, true);
  const sk = await ctx.optional('world/skies'); let sky;
  if (sk && sk.build) sky = await sk.build(ctx, { preset: news.NEWS_SKY[stn] }); else { sky = await (await ctx.optional('world/sky_simple')).build(ctx); sky.set(news.NEWS_SKY_SIMPLE[stn]); }
  sky.bake(stn, ctx.L.STATES[stn].env); ctx.setState(stn, true, true);
  const N = await news.build(ctx, { street: false, room: true, state: { wallPage: 1 } });
  const api = await build(ctx, { origin: N.toWorld(11.5, 7.35, 53.92).toArray(), rot: N.rot + Math.PI, w: 4.6, state: { drop: Q.has('drop') ? +Q.get('drop') : 1, flip: Q.has('flip') ? +Q.get('flip') : 1 } });
  window.SET = api;
  const V = { wide: [[10.2, 9.3, 44.6], [11.5, 8.6, 53.9], 52], medium: [[11.2, 8.9, 48.4], [11.5, 8.8, 53.9], 50], angle: [[8.6, 9.0, 47.2], [11.9, 8.7, 53.9], 44], side: [[8.2, 8.4, 50.6], [12.2, 8.9, 53.9], 50], tiles: [[11.3, 8.75, 51.4], [11.4, 8.55, 53.9], 42] };
  const names = Object.keys(V), sh = N.toWorld(11, 0, 48);
  return { dur: names.length, update(t) {
    const v = V[Q.get('view')] || V[names[Math.max(0, Math.min(3, Math.floor(t + 1e-6)))]], a = N.toWorld(...v[0]), b = N.toWorld(...v[1]);
    ctx.setShadowCenter(sh.x, sh.z); ctx.setCam(a.toArray(), b.toArray(), v[2]); N.update(t); api.update(t);
  } };
}
