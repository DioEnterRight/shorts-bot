// zz_hero: reel-quality test bench (scratch, untracked). One place + the r1 framing.
import React from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {useMats, type Mats} from '../../engine/kits/grocery/store';
import {Places} from '../../engine/kits/places/places';
import type {Stage} from './stage';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: null, bed: null};
export const useSetData = () => useMats();
type P = {d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
const PLACE = process.env.REMOTION_ZZ_PLACE || 'reel_rail_yard';
export const SetBefore: React.FC<P> = ({f, tod, cam}) => <Places names={[PLACE]} tod={tod} f={f} cam={cam} />;
export const SetAfter: React.FC<P> = () => null;
