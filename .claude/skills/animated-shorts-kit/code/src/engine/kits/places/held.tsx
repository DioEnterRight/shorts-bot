// ENGINE kits/places: things held in a character's hand and passed hand to hand (plan "give"). The item rides the drawn
// hand of the card character (the joint projected onto the card plane, exactly where CardChar draws the hand), so
// "he gave her the money" shows the money leaving one hand and arriving in the other, never lying in the world.
import React from 'react';
import * as THREE from 'three';
import {jointsOf, type P3} from '../../chars/rig3d';
import {Thing} from './things';
import THINGS from '../../../../../library/environments/things.json';

/** from / to = the characters' look ids in the stage; t = old frame of the hand-over; f0-f1 = old frames it exists */
export type HeldP = {from: string; to: string; kind: string; t: number; f0: number; f1: number; color?: string; label?: string};
const HAND_MAX = 0.26;   // the biggest side of a held item (m): a person is ~1.5 m
const PASS = 12;         // frames the item takes from one hand to the other
const sm = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const size = (kind: string): number[] => ((THINGS as Record<string, {size?: number[]}>)[kind]?.size ?? [0.3, 0.3, 0.3]);

/** a hand on the card plane (where it is drawn), a little toward the camera; the hand nearer the partner */
function handOf(c: P3, partner: P3 | undefined, f: number, cam: THREE.Vector3, vel?: THREE.Vector3 | null) {
  const J = jointsOf(c, f, cam, vel), o = new THREE.Vector3(c.p[0], c.p[1], c.p[2]);
  const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), xa = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), za = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const card = (h: THREE.Vector3) => o.clone().addScaledVector(xa, h.clone().sub(o).dot(xa)).setY(h.y).addScaledVector(za, 0.09);
  const L = card(J.hdL), R = card(J.hdR);
  if (!partner) return R;
  const px = new THREE.Vector3(partner.p[0], 0, partner.p[2]);
  return L.clone().setY(0).distanceTo(px) < R.clone().setY(0).distanceTo(px) ? L : R;
}

export const Held: React.FC<{list: HeldP[]; f: number; people: P3[]; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]}> = ({list, f, people, cam, vel}) => <>
  {list.filter((h) => f >= h.f0 && f < h.f1).map((h, i) => {
    const gi = people.findIndex((p) => p.who === h.from), ri = people.findIndex((p) => p.who === h.to);
    const g = people[gi], r = people[ri], u = sm((f - h.t) / PASS);
    let at: THREE.Vector3 | null = null;
    if (u <= 0 && g) at = handOf(g, r, f, cam, vel[gi]);
    else if (u >= 1 && r) at = handOf(r, g, f, cam, vel[ri]);
    else if (g && r) { const a = handOf(g, r, f, cam, vel[gi]), b = handOf(r, g, f, cam, vel[ri]); at = a.lerp(b, u); at.y += 0.06 * Math.sin(Math.PI * u); }
    if (!at) return null;   // the holder is not on stage in this beat
    const s0 = size(h.kind), s = Math.min(1, HAND_MAX / Math.max(...s0)), yaw = Math.atan2(cam.x - at.x, cam.z - at.z);
    return <Thing key={i} t={{kind: h.kind, p: [at.x, at.y - (s0[1] * s) / 2, at.z], ry: yaw, s, color: h.color, label: h.label, seed: i + 1}} />;
  })}
</>;
