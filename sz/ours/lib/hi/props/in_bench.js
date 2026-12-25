// props/in_bench.js (Cons & Coins, on the Segment Zero engine): the bench of the four Indian hand props of cast/in_props.js, one module per prop (props/in_tiffin.js, in_kettle.js, in_chai_rack.js,
// in_jhola.js), so that opencheck.mjs, walkcheck.mjs and model_probe.mjs can open each one alone: demo(ctx) returns { model, api }.
//   build(ctx, name) → the prop as cast/in_props.js returns it: { group, set, anchors, dims, grips, opens, sections, fixed, drawn }, origin = the top of the handle (the grip)
//   demo: ?m=props/in_tiffin — world/showcase.js sheet in studio light: four angles, then shut, half open and open through the prop's own look-in camera (anchors.look)
import { IN_PROPS } from '../cast/in_props.js';
export const build = (ctx, name) => IN_PROPS[name](ctx);
export async function demo(ctx, name) {
  const { THREE } = await import('../kit/mat.js'), { showcase } = await import('../world/showcase.js'), P = build(ctx, name);
  P.group.updateMatrixWorld(true); P.group.position.y = -new THREE.Box3().setFromObject(P.group).min.y; ctx.scene.add(P.group);
  const up = p => [p[0], p[1] + P.group.position.y, p[2]], L = P.anchors && P.anchors.look, view = L ? { pos: up(L.eye), look: up(L.at), fov: L.fov || 30, state: 'studio' } : null;
  const S = await showcase(ctx, P.group, { front: 'x', state: 'studio', figure: false, strip: [], views: view ? [0, .5, 1].map(k => ({ ...view, set: () => P.set({ open: k }) })) : [], onView: () => P.set({ open: 0 }) });
  return { ...S, model: P.group, api: P };
}
