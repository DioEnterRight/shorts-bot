// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/transitions.js (1.2): TRANSITIONS drawn on their own 2D canvases above the WebGL image (z-index 4; captions are 5), so depth of field, bloom and motion blur never touch them.
// The render tool's grab() composites every canvas (hidden ones too), so stills and video include them. Each set() clears and redraws the canvas: a pure function of its parameters;
// a set() that turns the layer off clears it as well, so nothing of the last flash stays in the frames after it.
// With motion blur, call set with the frame-centre time; the last call in a frame wins. Typical length 0.4-0.8 s, placed between two words.
//   binocular(ctx) → { canvas, set({ r, a = 1, gap = .58 }) }: binocular mask = two overlapping circles (centres W/2 ± gap·R, R = r·W), black outside them, soft 6 % edge,
//         elliptical vignette and a thin glass glint on the outer edges. r ≥ 1.2 or a ≤ 0 → the mask disappears (at r = 1 the image corners are no longer black).
//         Film use: a binocular ring that opens or closes on a point of view; animate r from small to 1.2.
//   fade(ctx) → { canvas, set({ col = '#000', a }) }: full-frame colour layer. A dip to dark = col '#000'; a white flash = col '#fff'.
//   flash(ctx) → { canvas, set({ at: Vector3 (world), k }) }: star-shaped flash at the projection of point at (ctx.camera must already be set for that frame); it grows with k and
//         at k → 1 blows the whole image out to white (white layer from k = .55, full at k = 1). Off screen, only the blow-out remains.
//         Film use: a flash on the point of an object (a glint on a lens, a metal edge).
//   Aliases: binoc = binocular, glintFlash = flash.
// A change of place under a transition: the camera may jump to the new place on a frame the layer covers completely (flash k ≥ 1, fade a = 1), but --camcheck
//   still sees the jump between two frames: list it in the api's cuts, or camcheck fails it as a hard cut not in the plan. Example (a flash on the paper, then the station):
//     const tJump = L.T(12) + .1, FL = flash(ctx), camA = spline([ /* keys in the press hall */ ]), camB = spline([ /* keys at the station */ ]);
//     const camAt = t => t < tJump ? camA(t) : camB(t);
//     in update: FL.set({ at: paperPoint, k: Math.min(1, Math.max(0, 1.6 * (1 - Math.abs(t - tJump) / .35))) });   // full white from ~.13 s before to ~.13 s after the jump, .7 s in all
//     in the api: cuts: [{ t: tJump, why: 'place change under the flash' }]   (switch the sets on the same frame: hide one, show the other)
import * as THREE from 'three';
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// layer(): one overlay canvas. off() hides AND clears it, because grab() draws hidden canvases too.
function layer(ctx) { const c = document.createElement('canvas'); c.width = ctx.W; c.height = ctx.H; c.style.zIndex = 4; c.style.pointerEvents = 'none'; c.style.display = 'none'; document.body.appendChild(c);
  return { c, g: c.getContext('2d'), off() { c.style.display = 'none'; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, c.width, c.height); }, on() { c.style.display = 'block'; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.globalCompositeOperation = 'source-over'; this.g.globalAlpha = 1; this.g.clearRect(0, 0, c.width, c.height); } }; }

export function binocular(ctx) {
  const Lr = layer(ctx), W = ctx.W, H = ctx.H;
  return { canvas: Lr.c, set({ r = 2, a = 1, gap = .58 } = {}) {
    if (r >= 1.2 || a <= 0) { Lr.off(); return; } Lr.on(); const g = Lr.g, R = r * W, cs = [[W / 2 - gap * R, H / 2], [W / 2 + gap * R, H / 2]], soft = .06;
    g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, W, H);
    // holes: soft edge (destination-out merges both circles)
    g.globalCompositeOperation = 'destination-out';
    for (const [x, y] of cs) { const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1 - soft, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    // vignette across the whole field of view (an ellipse around both circles)
    const ex = gap * R + R, ey = R; g.save(); g.translate(W / 2, H / 2); g.scale(ex / ey, 1); const vg = g.createRadialGradient(0, 0, ey * .55, 0, 0, ey);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${.38 * a})`); g.fillStyle = vg; g.fillRect(-ex, -ey, 2 * ex, 2 * ey); g.restore();
    // glass glint: thin arcs at the top of the outer sides + a bluish rim
    g.lineCap = 'round';
    for (const [i, [x, y]] of cs.entries()) { const s = i ? 1 : -1, a0 = s < 0 ? Math.PI * 1.08 : -Math.PI * .42, a1 = s < 0 ? Math.PI * 1.42 : -Math.PI * .08;
      g.strokeStyle = `rgba(215,230,255,${.22 * a})`; g.lineWidth = Math.max(2, R * .012); g.beginPath(); g.arc(x, y, R * .86, a0, a1); g.stroke();
      g.strokeStyle = `rgba(215,230,255,${.1 * a})`; g.lineWidth = Math.max(1, R * .005); g.beginPath(); g.arc(x, y, R * .8, a0 + .1, a1 - .15); g.stroke();
      g.strokeStyle = `rgba(110,140,255,${.16 * a})`; g.lineWidth = Math.max(2, R * .01); g.beginPath(); g.arc(x, y, R * (1 - soft * .6), s < 0 ? Math.PI * .62 : -Math.PI * .38, s < 0 ? Math.PI * 1.38 : Math.PI * .38); g.stroke(); }
  } };
}

export function fade(ctx) {
  const Lr = layer(ctx);
  return { canvas: Lr.c, set({ col = '#000', a = 0 } = {}) { if (a <= 0) { Lr.off(); return; } Lr.on(); Lr.g.globalAlpha = Math.min(1, a); Lr.g.fillStyle = col; Lr.g.fillRect(0, 0, ctx.W, ctx.H); } };
}

export function flash(ctx) {
  const Lr = layer(ctx), W = ctx.W, H = ctx.H, v = new THREE.Vector3();
  return { canvas: Lr.c, set({ at, k = 0 } = {}) {
    if (k <= 0) { Lr.off(); return; } Lr.on(); const g = Lr.g;
    ctx.camera.updateMatrixWorld(); v.copy(at).project(ctx.camera); const vis = v.z < 1 && Math.abs(v.x) < 1.4 && Math.abs(v.y) < 1.4, x = (v.x * .5 + .5) * W, y = (-v.y * .5 + .5) * H;
    if (vis) { g.globalCompositeOperation = 'lighter';
      const R = W * (.05 + .85 * k * k), gl = g.createRadialGradient(x, y, 0, x, y, R); gl.addColorStop(0, `rgba(255,248,230,${Math.min(1, .5 + k)})`); gl.addColorStop(.25, `rgba(255,225,170,${.55 * Math.min(1, k * 2)})`); gl.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
      // rays: 4 long, 4 short (offset by 45°), rotating with k
      g.save(); g.translate(x, y); g.rotate(.3 + k * .8);
      for (let i = 0; i < 8; i++) { const L = W * (i % 2 ? .08 + .5 * k : .16 + 1.3 * k), w = W * (i % 2 ? .006 : .011) * (1 + k); g.rotate(Math.PI / 4);
        const lg = g.createLinearGradient(0, 0, L, 0); lg.addColorStop(0, `rgba(255,250,235,${Math.min(1, .6 + k)})`); lg.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = lg;
        g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); }
      g.restore(); }
    g.globalCompositeOperation = 'source-over'; const wa = sst(.55, 1, k); if (wa > 0) { g.fillStyle = `rgba(255,255,252,${wa})`; g.fillRect(0, 0, W, H); }
  } };
}

export const binoc = binocular, glintFlash = flash;
