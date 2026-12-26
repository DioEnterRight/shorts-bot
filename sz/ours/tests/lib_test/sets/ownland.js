// ownland.js: for a whole place that brings its own ground, trees and hills (mill_yard): no set of the pack may stand in it. Only the sky and light of the 'hill' state, and a floor of earth
// under the model's own land, which the model's lowest point stands on. at = [x, y, z] in world metres, the floor is y 0. The shadow window is a yard's size, not the whole land's.
import * as THREE from 'three';
export async function build(ctx) {
  ctx.setRange(.1, 4000);
  const L = await import('../core/layout.js'), sky = await (await import('../world/sky_simple.js')).build(ctx, { state: 'mid' });
  ctx.setState('hill', false, true); sky.set(L.STATES.hill?.skyPreset || 'mid'); ctx.scene.environment = null; sky.bake('hill', L.STATES.hill?.env); ctx.setState('hill', false, true);
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .34));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a7350', roughness: 1 })); floor.name = 'earth under the land'; floor.receiveShadow = true; ctx.scene.add(floor);
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), ground: () => 0, light: c => ctx.setShadow({ cx: c.x, cz: c.z - 4, half: 34, dist: 90 }) };
}
