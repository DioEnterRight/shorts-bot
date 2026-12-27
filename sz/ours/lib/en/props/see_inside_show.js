// props/see_inside_show.js: shows lib/see_inside.js on our own models (no model of its own): ?m=props/see_inside_show&part=old_telephone   0 as it is · 1 half clear · 2 x-ray · 3 cut open by a plane
export async function demo(ctx) {
  const THREE = await import('three'), { stage } = await import('../lib/stage.js'), { seeInside } = await import('../lib/see_inside.js'), id = ctx.Q.get('part') || 'old_telephone';
  const SHOW = { old_telephone: { shell: ['telephone cover'], kind: 'counter', pos: [.34, .24, .56], look: [.01, .062, -.01], fov: 28, cut: { normal: [1, 0, 0], at: .012 } }, toaster: { shell: ['chrome shell', 'chrome top', 'slot collar'], kind: 'counter', pos: [.42, .34, .66], look: [0, .085, 0], fov: 30, cut: { normal: [0, 0, 1], at: .030 } },
    ship_cannon: { shell: ['barrel'], kind: 'yard', pos: [2.4, 1.3, 1.9], look: [0, .45, -.1], fov: 32, cut: { normal: [1, 0, 0], at: 0 } } }[id];
  const K = await (await import(`./${id}.js`)).build(ctx, { parent: ctx.scene }), X = seeInside(THREE, K, { shell: SHOW.shell }), at = [{}, { xray: .5 }, { xray: 1 }, { cut: SHOW.cut }]; ctx.renderer && (ctx.renderer.localClippingEnabled = true);
  const F = await stage(ctx, K, { kind: SHOW.kind, views: at.map(() => ({ pos: SHOW.pos, look: SHOW.look, fov: SHOW.fov })) }), up = F.update.bind(F);
  return { ...F, update(t) { up(t); X.set(at[Math.max(0, Math.min(3, Math.floor(t + 1e-6)))]); } };
}
