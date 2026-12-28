// props/pier.js (Cons & Coins, on the Segment Zero engine): one section of an American seaside pleasure PIER of about 1905, 12.80 m long and 6.1 m wide, of timber.
import * as THREE from 'three';
import * as MESH from './pier_mesh.js';
import { kit, own, finer, painted, used, thing } from '../lib/thing.js';

export const WATER = 2.30, DECK = 5.50, LENGTH = 12.80;
const V3 = (...a) => new THREE.Vector3(...a);
// what stands in the tide: dark and slimy up to the high-water mark, a pale line of salt over it, dry wood above
const tide = m => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTide;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4( transformed, 1. );\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvTide = q.xyz; }');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTide;').replace('#include <color_fragment>', `#include <color_fragment>
{ float a = sin( vTide.x * 9. + vTide.z * 7. ) * .5 + sin( vTide.x * 23. - vTide.z * 31. + vTide.y * 6. ) * .3 + sin( vTide.x * 61. + vTide.z * 53. ) * .2, y = vTide.y + a * .09;
  float wet = 1. - smoothstep( 2.95, 3.30, y ), slime = ( 1. - smoothstep( 2.55, 2.95, y ) ) * ( .7 + .3 * a ), deep = 1. - smoothstep( 1.5, 2.1, y ), salt = smoothstep( 3.18, 3.30, y ) * ( 1. - smoothstep( 3.32, 3.62, y ) );
  diffuseColor.rgb *= mix( 1., .42, wet ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .050, .072, .024 ), slime * .72 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .060, .062, .040 ), deep * .5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .42, .40, .34 ), salt * .26 ); }`); }; m.customProgramCacheKey = () => `${k} tide`; return m; };

export async function build(ctx, { parent = null, scale = 1, lights = 1, lamps = 0, end = 1, booth = 1 } = {}) {
  const S = await kit(ctx), wood = (base, color, o = {}) => own(base, { color, roughness: .88, ...o }), dull = (base, color, r = .72, o = {}) => own(base, { color, roughness: r, envMapIntensity: .7, ...o });
  const mats = { deck: wood(S.timber_weathered, '#c9bca6', { roughness: .93 }), tar: tide(wood(S.oak_dark, '#6b5a48', { roughness: .92 })), pile: tide(wood(S.oak_dark, '#6a5a49', { roughness: .94 })), rung: tide(wood(S.oak, '#8d7a60')), white: S.paint_wood('#e4e0d2', { wear: .45, gloss: .12 }),
    rust: S.rusty_iron, iron: dull(S.cast_iron, '#2b2f33', .7), barnacle: new THREE.MeshStandardMaterial({ color: '#b9b4a2', roughness: .95 }), weed: new THREE.MeshStandardMaterial({ color: '#4c4f1f', roughness: .55 }) };
  const moves = [{ name: 'gate', deg: 95, axis: [0, -1, 0], at: 'end', motion: 'swings in over the deck', linked: ['gate hook'], seal: ['gate hook', 'rail post', 'kerb beam', 'gate hinge'] }];
  const K = thing('pier', { MESH, mats, parent, scale, moves, state: { lights, lamps, end, booth },
    after: (st, node, home, k) => { node['gate hook'].rotation.set(0, 0, 0); node['gate hook'].rotation.x = -1.9 * Math.min(1, k('gate') * 6); node['end rail'].visible = !!st.end; },
    walk: { legs: [{ name: 'along the deck', keys: [[0, 0, 7.1, 9.5, 0, 6.4, 0, 52], [5, 1.4, 7.1, 1.6, 3.05, 6.0, 2.2, 52]] }], at: { gate: 2 } } });
  copies(K);
  delete K.plain;
  return K;
}
// one shape, many places: every 'copy …' node of the pack becomes instanced meshes with a tone of their own
function copies(K) {
  const M4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const [shape, list] of Object.entries(MESH.PLACES)) { const n = K.node['copy ' + shape]; for (const m of [...n.children]) { const I = new THREE.InstancedMesh(m.geometry, m.material, list.length); I.name = m.name;
    list.forEach(([x, y, z, qx, qy, qz, qw, sx, sy, sz, tone], i) => { I.setMatrixAt(i, M4.compose(V3(x, y, z), new THREE.Quaternion(qx, qy, qz, qw), V3(sx, sy, sz))); I.setColorAt(i, c.setScalar(tone)); });
    I.castShadow = I.receiveShadow = true; n.parent.add(I); } n.removeFromParent(); delete K.node['copy ' + shape]; }
  K.group.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(K.group, true).getSize(V3()); K.dims = { W: +s.x.toFixed(4), H: +s.y.toFixed(4), D: +s.z.toFixed(4) };
}
