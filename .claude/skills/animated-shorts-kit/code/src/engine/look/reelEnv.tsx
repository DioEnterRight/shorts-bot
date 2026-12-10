// ENGINE look/reelEnv: 'reel' style image-based light. A real CC0 Poly Haven HDRI per time of day (public/textures/hdri,
// SOURCES.md; picked with the polyhaven-hdri-showcase skill) is pre-filtered once (PMREM) and set as scene.environment, so
// glossy paint, gold and glass of the Blender library reflect a real sky and get its soft fill (the reels are lit like
// this). The HDRI is turned so its sun sits where the kit's key light is. The visible sky stays the reel sky dome
// (places.tsx ReelSky). Kit style never mounts this.
import React from 'react';
import * as THREE from 'three';
import {useThree, useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {staticFile} from 'remotion';
import {LOOK_LIGHTS, type Tod} from './look';

/** time of day -> HDRI file (public/textures/hdri/<id>.hdr) + strength */
const HDRI: Record<string, [string, number]> = {
  day: ['kloofendal_48d_partly_cloudy_puresky', 0.75], storm: ['kloofendal_48d_partly_cloudy_puresky', 0.45],
  golden: ['venice_sunset', 0.8], sunset: ['venice_sunset', 0.8], dusk: ['venice_sunset', 0.55], fire: ['venice_sunset', 0.6],
  snow_day: ['snowy_park_01', 0.8],
  night: ['moonless_golf', 1.4], moon_snow: ['moonless_golf', 1.4], festive_night: ['moonless_golf', 1.2], neon_night: ['moonless_golf', 1.2],
  candle: ['moonless_golf', 1.0], space: ['moonless_golf', 0.8],
  interior: ['studio_small_09', 0.6], indoor: ['studio_small_09', 0.6], workshop: ['studio_small_09', 0.55], tech_white: ['studio_small_09', 0.8],
};
export const hdriOf = (tod: Tod) => HDRI[tod] ?? HDRI.day;

const cache = new WeakMap<THREE.WebGLRenderer, Map<string, {tex: THREE.Texture; sunAz: number}>>();   // per renderer: a dissolve mounts a second canvas

/** azimuth phi = atan2(z, x) of the brightest texel in the upper half = the HDRI's sun (three's equirect: u = phi / 2pi + 0.5) */
function sunAzimuth(t: THREE.DataTexture): number {
  const {width: w, height: h, data} = t.image as {width: number; height: number; data: Float32Array | Uint16Array};
  const f = data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (x: number) => x;
  let best = -1, bu = 0;
  for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 4, l = f(data[i]) * 0.2126 + f(data[i + 1]) * 0.7152 + f(data[i + 2]) * 0.0722;
    if (l > best) { best = l; bu = x / w; }
  }
  return (bu - 0.5) * 2 * Math.PI;
}

/** mount inside the canvas (reel style only): sets scene.environment for this time of day */
export const ReelEnv: React.FC<{tod: Tod}> = ({tod}) => {
  const {gl, scene} = useThree();
  const [id, k] = hdriOf(tod);
  const src = useLoader(HDRLoader, staticFile(`textures/hdri/${id}.hdr`)) as THREE.DataTexture;
  React.useLayoutEffect(() => {
    if (!cache.has(gl)) cache.set(gl, new Map());
    const own = cache.get(gl)!;
    if (!own.has(id)) {
      src.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(gl), rt = pm.fromEquirectangular(src); pm.dispose();
      own.set(id, {tex: rt.texture, sunAz: sunAzimuth(src)});
    }
    const e = own.get(id)!, L = LOOK_LIGHTS[tod] ?? LOOK_LIGHTS.day;
    // turn the HDRI about Y so its sun lands on the kit's key light direction (sunOff), keeping shadows and reflections in agreement
    // (a Y rotation by r moves an env direction's phi to phi - r, so r = phi_sun - phi_key)
    const keyAz = Math.atan2(L.sunOff[2], L.sunOff[0]);
    scene.environment = e.tex; (scene as any).environmentIntensity = k;
    (scene as any).environmentRotation?.set(0, e.sunAz - keyAz, 0);
  }, [gl, scene, tod, id, k, src]);
  return null;
};
