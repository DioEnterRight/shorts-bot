// Four metre counterbalanced barrier. +Z faces the operator, Y=0 at the feet.
// set({release:1}) draws the index bolt. set({lift:1}) lifts the arm to vertical.
// The pin can engage only in the two radial bores. See models/proof/border_barrier.
import * as THREE from 'three';
import * as MESH from './border_barrier_mesh.js';
import { kit, own, painted, used, thing, finer, RAD } from '../lib/thing.js';

const X = -1.75, Y = .99, travel = .032;
function tape() {
  // Longitudinal u is in metres on all four faces. Wrap the reflector across both radii.
  return painted(2048, 512, (c, w, h, R) => {
    c.fillStyle = '#e0dece';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) {
      const x = w * (.095 + i * .5);
      c.fillStyle = '#aa2421';
      c.fillRect(x, 0, w * .245, h);
      c.fillStyle = '#871b1e';
      c.fillRect(x, 0, 2, h);
      for (let j = 0; j < 65; j++) {
        const u = x + (R() > .5 ? w * .245 : 0);
        c.fillStyle = 'rgba(240,223,189,.65)';
        c.fillRect(u - R()*3, R()*h, 1+R()*5, 1+R()*3);
      }
    }
    used(c,w,h,R,{stains:50, a:.075, scratches:155});
  }, {repeat:[.625, 2.5], seed:52});
}

export async function build(ctx, {parent=null, scale=1}={}) {
  const S = await kit(ctx);
  const mats = {
    paint: own(S.paint('#862824',{wear:.51,gloss:.45}), {roughness:.46,clearcoatRoughness:.33,age:{uAgK:[.95,.53,.62,1.4],uAgT:[.24,.28,.15,0]}}),
    balance: own(S.paint('#a83024',{wear:.58,gloss:.48}), {roughness:.45,age:{uAgK:[.39,.51,.57,1.5],uAgT:[.21,.36,.18,0]}}),
    shaft: own(S.nickel,{roughness:.49,metalness:.56,roughnessMap:null,normalMap:null}),
    weld: S.paint('#841e19', {wear:.42,gloss:.34}),
    stripe: own(S.enamel_white, {roughness:.39,clearcoat:.32,clearcoatRoughness:.31}, tape()),
    iron: own(S.cast_iron,{color:'#423e39'}), rubber:S.rubber, slot:S.slot,
    zinc: finer(own(S.galvanized,{roughness:.48}),2),
    steel: own(S.steel,{normalMap:null,roughness:.39}),
    bronze: own(S.brass,{color:'#a27a44',roughness:.45}),
    grip: finer(own(S.rubber,{color:'#262322',roughness:.58}),2)
  };
  const K = thing('border barrier', {MESH,mats,parent,scale,
    plain:'Single outdoor mechanism on a pivot and a landing post',
    moves:[
      {name:'locking pin', key:'release', axis:[0,0,1], m:travel, motion:'pull axially clear of the balance cheek'},
      {name:'boom', key:'lift', axis:[0,0,1], deg:90, at:'end', motion:'press the counterweight handle down until the arm is vertical',
       source:'Manual Arm Barrier installation instructions, pages 4 and 5'}
    ],
    after(st,node,home,k) {
      // With the pin engaged, the first and last tenth of the stroke
      // withdraw and seat it. Hold the cheek stationary for both operations.
      const t = k('boom'), dwell = .10;
      const slide = THREE.MathUtils.smoothstep(Math.min(t, 1-t), 0, dwell);
      node['locking pin'].position.z = home['locking pin'].z + travel * Math.max(k('locking pin'), slide);
      node.boom.rotation.z = 90 * RAD * THREE.MathUtils.smoothstep(t, dwell, 1-dwell);
    },
    anchors:{pivot:[X,Y,0], handle:[X-.445,1.186,0], lock:[X-.06,.93,.15], rest:[2.332,.948,0]},
    grips:[{name:'operating grip',part:'boom',kind:'bar',at:new THREE.Vector3(X-.445,1.186,0),along:[1,0,0],palm:[0,-1,0],from:[0,1,.5]}],
    walk:{legs:[{name:'from the landing shoe to the release and the rise',keys:[
      [0,2.94,1.37,1.2,2.24,.96,0,36],
      [2,1.6,1.65,3.2,.85,.88,0,38],
      [4,-1.38,1.65,2.1,-1.64,.88,0,37],
      [5.6,-2.12,1.12,.69,-1.84,.97,.07,32],
      [7,-1.61,1.06,.61,-1.79,.965,.07,34],
      [8.6,-3.04,1.82,2.7,-1.53,1.11,0,40],
      [10.1,-4.85,2.18,6.3,-.9,2.19,0,48],
      [12,-3.55,2.12,7.35,-1.34,2.52,0,46],
      [14,-2.55,1.2,2.0,-1.77,.85,0,42]
    ]}],at:{'locking pin':5.7,boom:10.15}}
  });
  return K;
}

export async function demo(ctx) {
  const {stage} = await import('../lib/stage.js'), K = await build(ctx,{parent:ctx.scene});
  return stage(ctx,K,{kind:'yard',sun:[.32,.63,.82],views:[
    {pos:[-6.6,2.35,5.45],look:[-.48,.74,0],fov:46,set:{release:0,lift:0}},
    {pos:[-3.04,1.53,1.96],look:[-1.914,.715,0],fov:48,set:{release:1,lift:0}},
    {pos:[-4.9,2.5,6.38],look:[-.7,1.97,0],fov:47,set:{release:1,lift:.49}},
    {pos:[-4.76,2.42,6.91],look:[-1.70,2.55,0],fov:44,set:{release:0,lift:1}},
    {pos:[2.81,1.26,.59],look:[2.324,.94,0],fov:37,set:{release:0,lift:0}}
  ]});
}
