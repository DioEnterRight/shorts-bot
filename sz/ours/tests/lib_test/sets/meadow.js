// meadow.js: open country for what stands on grass or earth: the pack's hill line (sets/hill_line.js) and its meadow. at = [x, height over the ground, z] of the line's frame (the track runs
// along x at z = 0; keep clear of it by 9 m on the +z side). The ground must be nearly level under the model: ?place=1 measures it.
import * as THREE from 'three';
export async function build(ctx) {
  ctx.setRange(.03, 4000); const line = await (await import('../sets/hill_line.js')).build(ctx); line.state('hill');
  const MD = ctx.Q.get('grass') === '0' ? null : await (await import('../sets/hill_meadow.js')).build(ctx, line); let at = [0, 0];
  return { stand(x, y, z) { at = [x, z]; return { p: line.toWorld(x, line.groundY(x, z) + y, z), ry: line.rot }; }, light: (c, half) => line.shadowAt(at[0], { half, z: at[1] }), update: t => MD?.update(t),
    ground(x, z) { const p = line.group.worldToLocal(new THREE.Vector3(x, 0, z)); return line.toWorld(p.x, line.groundY(p.x, p.z), p.z).y; } };
}
