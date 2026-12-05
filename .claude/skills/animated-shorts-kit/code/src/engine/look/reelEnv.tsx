// ENGINE look/reelEnv: 'reel' style image-based light. A small procedural sky (zenith -> horizon -> ground gradient, a hot
// sun disc, a few soft cloud panels) is pre-filtered once per time of day (PMREM, synchronous: no async load in Remotion)
// and set as scene.environment, so glossy paint, gold and glass of the Blender library get real reflections and the
// soft sky fill the reels have. Kit style never mounts this.
import React from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {LOOK_LIGHTS, LOOK_SKY, type Tod} from './look';

const cache = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();   // per renderer: a dissolve mounts a second canvas
const V = new THREE.Vector3();

function buildEnv(gl: THREE.WebGLRenderer, tod: Tod): THREE.Texture {
  const L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day, S = LOOK_SKY[tod] ?? LOOK_SKY.day;
  const zen = new THREE.Color(S.stops[0][1]), hor = new THREE.Color(S.stops[S.stops.length - 1][1]), gnd = new THREE.Color(L.groundFill);
  const sc = new THREE.Scene();
  // sky dome: per-vertex gradient (soft horizon band = the bright rim on every rounded toy surface)
  const g = new THREE.SphereGeometry(40, 48, 24), pos = g.attributes.position, col: number[] = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 40;
    if (y >= 0) c.copy(hor).lerp(zen, Math.pow(y, 0.55)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3)).multiplyScalar(0.55);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, depthWrite: false})));
  // the sun: small and hot, so the highlight on gold / paint is a crisp spot, not a wash
  V.set(L.sunOff[0], L.sunOff[1], L.sunOff[2]).normalize();
  const sun = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(L.sun).multiplyScalar(tod === 'night' ? 6 : 28)}));
  sun.position.copy(V).multiplyScalar(34); sc.add(sun);
  // soft cloud / softbox panels: long gentle streaks on cylinders (boilers, car bodies) like the reels' studio-ish gloss
  const cloud = new THREE.MeshBasicMaterial({color: new THREE.Color('#ffffff').multiplyScalar(tod === 'night' ? 0.25 : 1.6), side: THREE.DoubleSide});
  for (const [az, el, w, h] of [[2.4, 0.35, 18, 6], [-1.9, 0.5, 14, 5], [0.6, 1.1, 22, 9]] as [number, number, number, number][]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloud);
    p.position.set(Math.sin(az) * Math.cos(el) * 36, Math.sin(el) * 36, Math.cos(az) * Math.cos(el) * 36); p.lookAt(0, 0, 0); sc.add(p);
  }
  const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(sc, 0.03);
  pm.dispose(); sc.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt.texture;
}

/** mount inside the canvas (reel style only): sets scene.environment for this time of day */
export const ReelEnv: React.FC<{tod: Tod; intensity?: number}> = ({tod, intensity = 0.85}) => {
  const {gl, scene} = useThree();
  React.useLayoutEffect(() => {
    if (!cache.has(gl)) cache.set(gl, new Map());
    const own = cache.get(gl)!; if (!own.has(tod)) own.set(tod, buildEnv(gl, tod));
    scene.environment = own.get(tod)!; (scene as any).environmentIntensity = intensity;
  }, [gl, scene, tod, intensity]);
  return null;
};
