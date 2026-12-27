// A head that turns away from the camera. The pack fades the face out over the back of the head: for .3 s both are seen through each other (owner, 26 December 2026: "Chacha's head goes see
// through for a moment as he turns"). Here nothing fades: the back of the head comes round over the face with a round edge, as on a ball, and the face slides away behind the
// cheek; both are always solid. Called by cast/figure.js of an
// episode (tools/add-ours.mjs puts the call in; sz/pack stays as shipped).
//   c the figure's canvas, h the head's middle, R its radius, [fx, fy] where the face looks in the picture, back 0..1 how far it has turned away, draw(0, [dx, dy]) the front with the face pushed aside, draw(1) the back
export function headTurn(c, h, R, fx, fy, back, draw) {
  const l = Math.hypot(fx, fy) || 1, dx = fx / l, dy = fy / l, W = 9 * R, B = 1.5 * R, b = (-1.35 + 2.7 * back) * R, push = 1.5 * back * R;
  const edge = Array.from({ length: 25 }, (_, i) => { const q = -B + B * i / 12; return [b * Math.sqrt(Math.max(0, 1 - (q / B) ** 2)), q]; });
  for (const [side, far] of [[0, W], [1, -W]]) {      // the front lies a hair's breadth under the back: no seam
    const o = side ? 0 : -.01 * R;
    c.save(); c.beginPath();
    [[far, -W], [o, -W], ...edge.map(([p, q]) => [p + o, q]), [o, W], [far, W]].forEach(([p, q], i) => c[i ? 'lineTo' : 'moveTo'](h.x + dx * p - dy * q, h.y + dy * p + dx * q));
    c.closePath(); c.clip(); draw(side, side ? [0, 0] : [dx * push, dy * push]); c.restore();
  }
}
