// rail.js: for rail vehicles: the pack's hill line (sets/hill_line.js) with its meadow. at = [x along the line (0..900, flat crests at 90, 270, 450, 630, 810), height over the
// rail head, 0]. The model's origin is on the rail head, its length along x.
export async function build(ctx) {
  ctx.setRange(.03, 4000); const line = await (await import('../sets/hill_line.js')).build(ctx); line.state('hill');
  const MD = ctx.Q.get('grass') === '0' ? null : await (await import('../sets/hill_meadow.js')).build(ctx, line); let x0 = 0;
  return { byOrigin: true, stand(x, y) { x0 = x; const f = line.frame(x); f.position.y += y; return { p: f.position, ry: f.rotationY, rz: f.rotationZ }; }, light: (c, half) => line.shadowAt(x0, { half, z: 0 }), update: t => MD?.update(t) };
}
