// props/desk_kit.js: the helpers the five things on a ticket clerk's counter share (hand_stamp, card_ticket, ticket_tray, ink_pad, wall_calendar).
// Only helpers that do not change: every model's hash covers this file.
import * as THREE from 'three';

export const K = 1.4;   // what a film enlarges the counter's small things by (1.3-1.5x)
export const mesh = (geo, mat, name, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const paint = (w, h, draw, o = {}) => new THREE.MeshStandardMaterial({ map: sheet(w, h, draw), roughness: .78, envMapIntensity: .6, ...o });
// seeded dots: paper fibres, weave, wear (no Math.random: the same picture every render)
export const specks = (c, w, h, n, col, size = 2, seed = 1) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = Math.sin((i + seed) * 12.9898) * 43758.5453, b = Math.sin((i + seed) * 78.233) * 24634.6345; c.fillRect((a - Math.floor(a)) * w, (b - Math.floor(b)) * h, size, size); } };
// a model as its callers get it: the outer group (they place and turn it) and the inner one that carries the scale (tools/model_probe.mjs resets the outer one)
export const rig = (name, scale, parent) => { const group = new THREE.Group(); group.name = name; const inner = new THREE.Group(); inner.name = name; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group); return { group, inner }; };
