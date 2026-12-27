// Enclosed square sentry hut. +Z is the entry. The fire and lamp may be dimmed separately.
// set({door, latch, sash, stove, light, embers}) accepts fractions from zero to one.
import * as THREE from 'three';
import * as MESH from './sentry_box_mesh.js';
import { kit, own, painted, used, thing, finer } from '../lib/thing.js';

function boards() {
  return painted(1024,1024,(c,w,h,R)=>{
    c.fillStyle='#e4deca';
    c.fillRect(0,0,w,h);
    for (let j=-1;j<=1;j++) {
      for (const [start,color] of [[0,'#a63029'],[.5,'#243e56']]) {
        c.fillStyle=color;
        c.beginPath();
        const y=h*(j+start);
        c.moveTo(0,y);
        c.lineTo(w,y+h);
        c.lineTo(w,y+h*1.215);
        c.lineTo(0,y+h*.215);
        c.fill();
      }
    }
    for(let i=0;i<2150;i++) {
      c.fillStyle=R()<.57?'rgba(66,38,18,.06)':'rgba(246,229,188,.085)';
      c.fillRect(R()*w,R()*h,.4+R()*2,R()**2*165);
    }
    used(c,w,h,R,{stains:85,stain:'88,64,35',a:.11,scratches:250});
  },{repeat:[1.3,1.3],seed:183});
}

const room=['floorboards','back lining','left lining','right lining','entry lining','ceiling',
  'rafter','bench slats','bench legs','writing shelf','peg rail','coat hooks','lamp','stove pipe',
  'heat shield','log covers','fire surround','hearth','stove side','skirting','stretcher','brackets'];
const front=(xl,xr,yl,yr,z)=>[[xl,yl,z],[xr,yl,z],[xr,yr,z],[xl,yr,z]];
export async function build(ctx,{parent=null,scale=1,light=1,embers=.55}={}) {
  const S=await kit(ctx);
  const fixture=new THREE.PointLight('#ffdfaa',0,2.9,1.6);
  fixture.position.set(0,1.746,.269);
  const glow=new THREE.PointLight('#ff8739',0,.6,1.6);
  glow.position.set(.29,.273,-.204);
  const mats={
    pine:own(S.pine_raw,{color:'#ccac7c'}),oak:S.oak,walnut:S.walnut,
    bands:own(S.timber_weathered,{roughness:.68},boards()),
    blue:own(S.paint('#203853',{wear:.36,gloss:.2}),{clearcoat:.12,roughness:.56}),cream:S.paint('#e9dfc8',{wear:.38,gloss:.38}),
    zinc:own(S.galvanized,{roughness:.49,normalMap:null,metalness:.56}),iron:own(S.cast_iron,{metalness:.42,roughness:.48,normalScale:new THREE.Vector2(.34,.34)}),blued:S.blued,steel:S.steel,slot:S.slot,
    bronze:own(S.brass,{roughness:.42}),brass:S.brass,ochre:S.paint('#cf9134'),
    tar:own(S.timber_weathered,{color:'#37291f'}),felt:finer(own(S.rubber,{color:'#393c38',roughness:.96}),2),
    glass:own(S.glass,{opacity:.042,color:'#e2ecea',envMapIntensity:.33}),
    mica:own(S.glass,{opacity:.06,color:'#916542',envMapIntensity:.28}),
    grip:S.enamel_black,slate:own(S.pavement,{color:'#625952'}),brick:own(S.clay,{color:'#88533a'}),
    opal:new THREE.MeshStandardMaterial({color:'#fcf3dc',emissive:'#ffdc9c',roughness:.48}),
    coal:own(S.cast_iron,{color:'#2f2925',metalness:.06,roughness:.86,emissive:'#9d2612'}), ash:own(S.clay,{color:'#988277'}), ember:own(S.clay,{color:'#8b3823',emissive:'#f9621b',emissiveMap:painted(256,256,(c,w,h,R)=>{c.fillStyle='#f5cfab';c.fillRect(0,0,w,h);for(let i=0;i<1450;i++){c.fillStyle='rgba(30,17,10,.72)';c.beginPath();c.ellipse(w*R(),h*R(),1+R()*8,1+R()*4,R()*6,0,7);c.fill();}},{repeat:[15,15],seed:48})}),
    paper:S.paper,book:own(S.cotton,{color:'#304b41'})
  };
  const K=thing('sentry box',{MESH,parent,scale,mats,state:{light,embers},
    moves:[
      {name:'latch spindle',key:'latch',deg:45,axis:[0,0,1],at:'end',motion:'turn both handles down on the through spindle'},
      {name:'entry door',key:'door',kind:'hinge',deg:100,axis:[0,-1,0],motion:'swing outward on two strap hinges',
       outline:front(-.355,.355,.092,1.682,.6),eye:[.10,1.29,2.14],inside:room},
      {name:'side casement',key:'sash',kind:'hinge',deg:82,axis:[0,-1,0],motion:'swing the sash out from the front stile',
       outline:[[.60,1.055,.2665],[.60,1.055,-.1665],[.60,1.635,-.1665],[.60,1.635,.2665]],
       eye:[1.52,1.57,.18],inside:room},
      {name:'firebox door',key:'stove',kind:'hinge',deg:85,axis:[0,-1,0],motion:'swing the glazed iron leaf towards the room',
       outline:front(.206,.374,.1855,.3345,-.142),eye:[.322,.31,.165],inside:['firebrick','grate','baffle','ash bed','stove back','stove side','charcoal','cinders']}
    ],
    after(st) {
      fixture.intensity=1.67*st.light;
      glow.intensity=.116*st.embers;
      mats.opal.emissiveIntensity=.64*st.light;
      mats.coal.emissiveIntensity=.13*st.embers; mats.ember.emissiveIntensity=1.22*st.embers;
    },
    sections:[{name:'guard room',box:[[-.524,.065,-.524],[.524,1.838,.524]],eye:[.015,1.26,.131],parts:room}],
    anchors:{step:[0,.072,.57],seat:[-.362,.52,.02],shelf:[-.205,1.059,-.418],hearth:[.29,.09,-.24]},
    walk:{legs:[{name:'side light and entry',keys:[
      [0,2.65,1.65,2.8,0,1.16,0,48],
      [1.6,2.46,1.67,.03,.49,1.31,.04,44],
      [3,2.72,1.51,-.45,.67,1.32,0,43],
      [5,2.32,1.47,2.49,0,1,0,49],
      [7,.58,1.19,1.53,.233,.96,.603,48],
      [8.3,.49,1.21,1.69,.239,.934,.608,48],
      [9.6,.37,1.3,2.78,.01,.89,.69,54],
      [11,.44,1.42,2.45,-.076,1.06,.49,56],
      [13,.11,1.38,.9,-.10,1.10,-.44,62],
      [14.5,.04,1.22,.23,-.24,.94,-.36,66],
      [16,.20,.98,.17,-.39,.57,-.07,63],
      [17.8,.076,.66,.323,.28,.36,-.21,58],
      [19,.32,.422,.326,.285,.25,-.155,51],
      [20.5,.409,.359,.249,.297,.26,-.168,56],
      [22,.04,1.05,.326,.29,1.1,-.355,61]
    ]}],at:{'side casement':1.76,'latch spindle':7.02,'entry door':9.62,'firebox door':19.08}}
  });
  delete K.plain;
  K.inner.add(fixture,glow);
  return K;
}

export async function demo(ctx) {
  const {stage}=await import('../lib/stage.js'), K=await build(ctx,{parent:ctx.scene});
  const closed={door:0,latch:0,sash:0,stove:0};
  return stage(ctx,K,{kind:'yard',sun:[.54,.68,.69],views:[
    {pos:[2.58,1.65,4.53],look:[0,1.19,0],fov:39,set:closed},
    {pos:[-.19,1.38,4.46],look:[0,1.11,.12],fov:44,set:{...closed,latch:1,door:1,sash:.68}},
    {pos:[.188,1.35,.81],look:[-.13,.99,-.24],fov:73,inside:true,set:{...closed,door:1}},
    {pos:[.391,.472,.49],look:[.247,.279,-.17],fov:66,inside:true,set:{...closed,door:1,stove:1}},
    {pos:[-.16,1.31,-.38],look:[.13,1.37,.4],fov:82,inside:true,set:{...closed,sash:1}}
  ]});
}
