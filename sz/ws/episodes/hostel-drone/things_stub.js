// boxes instead of things, only for the dry run while things.js is being made
import * as THREE from 'three'; const b = (w, h, d) => () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial())); return g; };
export const scrapCart = b(1, .8, .6), handScale = b(.1, .1, .1), note = b(.14, .06, .01), tag = b(.2, .11, .01), pen = b(.01, .14, .01), torch = b(.05, .05, .2), remote = b(.2, .1, .05), tape = b(.1, .05, .1), teaGlass = b(.06, .09, .06), samosa = b(.2, .05, .2), pot = b(.3, .25, .3);
