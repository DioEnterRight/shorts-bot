// Five directed inserts. Work in the carried mesh's coordinates (-Z faces the camera).
// Keep the handle, grip origin, base and crate tops untouched. All motion is seekable.
import * as THREE from 'three';

const smooth = (t, lo, hi) => {
  const u = Math.max(0, Math.min(1, (t - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
};
const paint = (color, metalness = 0, roughness = .68) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });
function part(parent, name, geo, material, x, y, z) {
  const p = new THREE.Mesh(geo, material);
  p.position.set(x, y, z);
  p.name = name;
  p.castShadow = p.receiveShadow = true;
  parent.add(p);
  return p;
}
const box = (p, name, m, x, y, z, w, h, d) =>
  part(p, name, new THREE.BoxGeometry(w, h, d), m, x, y, z);
const ring = (p, name, m, y, r, thickness) =>
  part(p, name, new THREE.TorusGeometry(r, thickness, 6, 32).rotateX(Math.PI / 2), m, 0, y, 0);
const disc = (p, name, m, y, r, h) =>
  part(p, name, new THREE.CylinderGeometry(r, r, h, 32), m, 0, y, 0);

function dressCrate(p, trim, iron) {
  // Vertical rails bridge the existing two battens, with the bolts proud of the face.
  const height = p.children[2].position.y + .1;
  for (const side of [-1, 1]) {
    box(p, 'rail', trim, -.204, height / 2, side * .155, .009, height - .25, .04);
    for (const y of [.1, height - .1]) {
      part(p, 'bolt', new THREE.CylinderGeometry(.012, .012, .006, 6).rotateZ(Math.PI / 2),
        iron, -.211, y, side * .155);
    }
  }
}

function water(g, brass, paper) {
  // A red maple leaf on a cream shipping label. The blue reflection contradicts the seal.
  const blue = paint('#53c9ed', .12, .2);
  blue.emissive.set('#125575');
  const surface = disc(g, 'water', blue, -.158, .12, .004);
  ring(g, 'tin hoop', brass, -.35, .105, .005);
  const seal = box(g, 'label', paper, 0, -.25, -.116, .124, .118, .005);
  seal.rotation.x = -.1;
  const leaf = new THREE.Shape();
  leaf.moveTo(0, .05);
  for (const [x, y] of [[.014,.021],[.027,.03],[.021,.004],[.048,.014],[.04,-.008],
    [.05,-.013],[.008,-.03],[.005,-.046],[-.005,-.046],[-.008,-.03],[-.05,-.013],
    [-.04,-.008],[-.048,.014],[-.021,.004],[-.027,.03],[-.014,.021]]) leaf.lineTo(x,y);
  leaf.closePath();
  part(seal, 'maple', new THREE.ShapeGeometry(leaf).rotateY(Math.PI), paint('#c11912'), 0, 0, -.003);
  const ripple = ring(g, 'meniscus', paint('#cdfaff'), -.155, .064, .003);
  return t => {
    const dt = Math.max(0, t);
    surface.rotation.z = .045 * Math.sin(17 * dt) * Math.exp(-2 * dt);
    ripple.scale.setScalar(.4 + 1.35 * smooth(dt, 0, .65));
    ripple.position.y = -.16 + .008 * Math.sin(Math.PI * smooth(dt, 0, .75));
  };
}

function basket(g, paper, ink) {
  const reed = paint('#e0aa5e');
  for (let i = 0; i < 14; ++i) {
    const a = i * Math.PI / 7;
    const rib = part(g, 'wicker', new THREE.CylinderGeometry(.008, .008, .18, 7), reed,
      .128 * Math.sin(a), -.285, .128 * Math.cos(a));
    rib.rotation.order = 'YXZ';
    rib.rotation.set(.174, a, 0);
  }
  // A folded newspaper liner, visible between the weave and the mouth.
  const liner = part(g, 'paper', new THREE.CylinderGeometry(.115, .09, .17, 12), paper, 0, -.257, 0);
  liner.rotation.z = -.1;
  for (const y of [-.177, -.188, -.199]) ring(g, 'print', ink, y, .114, .002);
}

function cup(g, brass, paper, ink) {
  basket(g, paper, ink);
  const gold = paint('#ffbf22', .55, .22);
  gold.emissive.set('#834508');
  // Wrapped prize with one flared gold lip peeking out above the paper.
  part(g, 'cup', new THREE.CylinderGeometry(.073, .024, .072, 16), gold, 0, -.16, 0);
  ring(g, 'rim', gold, -.124, .072, .007);
  for (const s of [-1, 1]) {
    const fold = box(g, 'newsprint', paper, s * .073, -.174, -.025, .049, .075, .09);
    fold.rotation.z = -s * .38;
    for (const y of [-.01, 0, .01]) box(fold, 'headline', ink, 0, y, -.046, .039, .004, .001);
  }
  return t => { gold.emissiveIntensity = 1 + 2.7 * Math.exp(-(((t - .34) / .12) ** 2)); };
}

function treasury(g, brass, paper, ink) {
  // The stock latch faces away from the lens. Give the lock a readable silhouette.
  for (const s of [-1, 1]) {
    box(g, 'strap', brass, .105 * s, -.25, -.096, .018, .162, .012);
    box(g, 'corner', brass, .124 * s, -.311, -.096, .033, .041, .01);
  }
  box(g, 'plate', brass, 0, -.238, -.101, .081, .085, .009);
  part(g, 'keyhole', new THREE.CircleGeometry(.013, 12).rotateY(Math.PI), ink, 0, -.23, -.107);
  box(g, 'keyhole', ink, 0, -.249, -.107, .013, .025, .002);
  box(g, 'receipt', paper, .068, -.236, -.115, .047, .066, .002).rotation.x = .32;
}

function corn(g, brass, paper, ink) {
  basket(g, paper, ink);
  const cream = paint('#fff0bd'), kernel = paint('#f4a124');
  disc(g, 'corn', kernel, -.169, .106, .012);
  // Each kernel's origin lies on the corn bed under it: it swells up from the bed and never leaves the basket's other corn.
  const sphere = new THREE.IcosahedronGeometry(.021, 1).translate(0, .03, 0);
  const pops = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4, x = .078 * Math.sin(a), z = .078 * Math.cos(a);
    const seed = part(g, 'kernel', sphere, kernel, x, -.169, z);
    for (const s of [-1, 1]) part(seed, 'puff', sphere, cream, .015 * s, .012, -.007);
    return seed;
  });
  return t => pops.forEach((p, i) => {
    // Stagger the bursts from the instant of landing: past full size, then back. Stay under the bail and inside the rim.
    const u = Math.min(1, Math.max(0, (t - i * .115) / .26));
    p.scale.setScalar(.36 + .64 * smooth(u, 0, .35) + .35 * 4 * u * (1 - u));
    p.rotation.z = u * (i % 2 ? 1 : -1) * .3;
  });
}

function tea(g, brass, paper, ink) {
  ring(g, 'seam', brass, -.291, .125, .004);
  ring(g, 'lid', brass, -.203, .058, .006);
  // String over the lid to a tea label that hangs from its end: still on the crate, swinging while the kettle is carried, settling once it stands.
  const path = new THREE.CatmullRomCurve3([[0,-.196,-.054],[0,-.221,-.098],[0,-.274,-.135]]
    .map(v => new THREE.Vector3(...v)));
  part(g, 'string', new THREE.TubeGeometry(path, 12, .004, 5, false), paper, 0, 0, 0);
  const swing = new THREE.Group();
  swing.name = 'kettle';
  swing.position.set(0, -.274, -.136);
  g.add(swing);
  const tag = box(swing, 'tea label', paper, 0, -.041, 0, .071, .085, .004);
  const leaf = part(tag, 'tea leaf', new THREE.SphereGeometry(.016, 10, 6), paint('#087247'), 0, 0, -.004);
  leaf.scale.set(.75, 1.7, .2);
  leaf.rotation.z = -.55;
  return (t, lift) => {
    swing.rotation.z = .3 * smooth(lift, 0, .3) * Math.sin(11 * lift) * Math.exp(-2.4 * Math.max(t, 0));
  };
}

// Lens change, first face to read the room, second face to land the joke.
const TAKES = {
  syrup:      ['bucket', water,    .09, 'gulp', 'surprise'],
  'world-cup':['basket', cup,      .02, 'surprise', 'grin'],
  koepenick:  ['cashbox', treasury,.20, 'worry', 'smug'],
  microwave:  ['basket', corn,     .17, 'proud', 'surprise'],
  'tea-bag':  ['kettle', tea,      .03, 'surprise', 'smile'],
};

export function direct(sc, made, c1, c2, rig) {
  const [prop, build, gain, giver, taker] = TAKES[sc.detail];
  if (sc.prop !== prop) throw new Error('Wrong prop for ' + sc.detail);
  const brass = paint('#e4a743', .5, .35), paper = paint('#fff1cf'), ink = paint('#30251e');
  const trim = paint('#b47945'), iron = paint('#51433a', .4);
  for (const c of [c1, c2]) dressCrate(c, trim, iron);
  const animate = build(made, brass, paper, ink);
  return {
    // The item's rest is 4 cm behind the crate centre. Come from the open side,
    // above the lip for contents, near level for details on the front panel.
    insert(W, mirror, base, height, down) {
      const [rise, tilt, side, lens] = {
        syrup: [.20, .68, .23, 42],
        'world-cup': [.235, .54, .37, 40],
        microwave: [.22, .79, .32, 41],
        koepenick: [.13, .25, .24, 43],
        'tea-bag': [.145, .23, .40, 42],
      }[sc.detail];
      const target = base.clone().add(W.dir(.04, height + rise, 0));
      return { target, camAt(t) {
        const u = smooth(t - down, -.12, 1.22);
        const angle = mirror * (side - .18 * u);
        const d = 1.18 - .12 * u, r = d * Math.cos(tilt);
        const pos = target.clone().add(W.dir(-r * Math.cos(angle), d * Math.sin(tilt), r * Math.sin(angle)));
        return [...pos.toArray(), ...target.toArray(), lens];
      } };
    },
    camera(cam, u, W, mirror) {
      const k = smooth(u, .54, .94);
      const shift = W.dir(0, -.04 * k, .068 * mirror * k);
      const shot = cam.slice();
      shot[3] += shift.x;
      shot[4] += shift.y;
      shot[5] += shift.z;
      shot[6] *= 1 - gain * k;
      return shot;
    },
    // dt = seconds since the thing stands on crate 2, lift = seconds since it left crate 1
    act(a, b, dt, eye, lift = dt + 4) {
      if (animate) animate(dt, lift);
      // Let the receiver spot it first. The giver reads it a beat later.
      if (dt >= -.16) b.lookAt = eye;
      if (dt >= .17) a.lookAt = eye;
      for (const [pose, face, delay] of [[a, giver, .38], [b, taker, .06]]) {
        const k = smooth(dt, delay, delay + .24);
        if (k) pose.E = rig.mixE(pose.E, rig.expr(face), k);
      }
    },
  };
}
