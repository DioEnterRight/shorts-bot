// ENGINE kits/places/things: parametric story objects (library/environments/things.json). Each is built at the origin,
// standing on y = 0, front facing +z, sized for the kit's ~1.5 m cast. A model names the kind + colour + label; code builds it.
import React from 'react';
import * as THREE from 'three';
import {Box, BoxC, Cyl, CylC, Cone, Sph, Hemi, Torus, Card, signTex, canvasTex, R, shade, INK, type V3} from './prims';
import {MORE} from './things_more';
import {Model, type Pose} from '../models/Model';
import {STYLE} from '../../look/style';
import THING_MODELS from '../../../../public/models/thing_models.json';

export const COLORS: Record<string, string> = {
  red: '#d0432f', orange: '#ef8a2a', yellow: '#f2c23a', green: '#5aa04a', darkgreen: '#2f6a3a', blue: '#3a78c0', brown: '#7a4a2a',
  tan: '#c9a26a', white: '#f4f1ea', black: '#2a2630', grey: '#8a8a94', pink: '#e07a9a', purple: '#7a4aa0', gold: '#e9b64a',
  cream: '#f6e7b4', terracotta: '#c0643a', teal: '#2f8a86', ash: '#5a5660', husk: '#7aa04a', marigold: '#f29a1a',
};
export const col = (c: string | undefined, d: string) => (!c ? d : c.startsWith('#') ? c : COLORS[c.toLowerCase()] ?? d);

export type ThingP = {kind: string; p: V3; ry?: number; s?: number; color?: string; label?: string; count?: number; seed?: number; glow?: number; pose?: Pose};

const Label: React.FC<{text?: string; p: V3; w?: number; h?: number; bg?: string}> = ({text, p, w = 0.7, h = 0.22, bg = '#f6e7b4'}) =>
  text ? <Card p={p} w={w} h={h} tex={signTex(text.slice(0, 18), bg)} /> : null;

/** a heap of many small items (coconuts, flowers, coal...) on a low core: reads as "a pile of X", not a blob */
const Heap: React.FC<{c: string; w: number; h: number; d: number; seed: number; bits?: string}> = ({c, w, h, d, seed, bits}) => {
  const r = R(seed * 97 + 13), out: React.ReactNode[] = [<Hemi key="core" p={[0, 0, 0]} s={[w * 0.92, h * 1.5, d * 0.92]} c={shade(c, 0.8)} ink={0.01} />];
  const n = 34, item = Math.min(w, d) * 0.17;
  for (let i = 0; i < n; i++) { const u = r(), a = r() * Math.PI * 2, rr = Math.sqrt(u) * 0.46, y = h * 0.75 * Math.sqrt(Math.max(0, 1 - (rr / 0.46) ** 2));
    const k = item * (0.8 + r() * 0.45);
    out.push(<Sph key={i} p={[Math.cos(a) * w * rr, y, Math.sin(a) * d * rr]} s={[k, k * 0.85, k]} c={i % 4 === 0 ? shade(c, 0.82) : i % 7 === 0 ? (bits ?? shade(c, 1.15)) : c} ink={0.006} />); }
  return <>{out}</>;
};

const Goods: React.FC<{c: string; w: number; d: number; y: number; seed: number; rows?: number}> = ({c, w, d, y, seed, rows = 3}) => {
  const r = R(seed), out: React.ReactNode[] = [];
  for (let k = 0; k < rows; k++) { const n = rows - k, sz = Math.min(w / (rows + 0.5), 0.22);
    for (let i = 0; i < n; i++) for (let j = 0; j < Math.max(1, n - 1); j++) out.push(<Sph key={`${k}-${i}-${j}`} p={[(i - (n - 1) / 2) * sz, y + sz * 0.45 + k * sz * 0.75, (j - (Math.max(1, n - 1) - 1) / 2) * sz * 0.9]} s={[sz, sz * 0.9, sz]} c={r() < 0.3 ? shade(c, 0.85) : c} ink={0.006} />); }
  return <>{out}</>;
};

const BUILD: Record<string, (t: ThingP) => React.ReactNode> = {
  pile: (t) => <Heap c={col(t.color, '#7aa04a')} w={1.5} h={0.8} d={1.2} seed={t.seed ?? 1} bits={t.color === 'gold' ? '#f6d46a' : undefined} />,
  sacks: (t) => { const c = col(t.color, '#c9a26a'), n = Math.min(3, Math.max(1, t.count ?? 3)), out: React.ReactNode[] = [];
    const pos: V3[] = [[-0.32, 0, 0], [0.32, 0, 0], [0, 0.42, 0]];
    for (let i = 0; i < n; i++) out.push(<group key={i} position={pos[i]}><Sph p={[0, 0.24, 0]} s={[0.62, 0.48, 0.55]} c={c} /><Sph p={[0, 0.46, 0]} s={[0.36, 0.14, 0.3]} c={shade(c, 0.9)} ink={0.008} /></group>);
    return <>{out}<Label text={t.label} p={[0, 0.3, 0.29]} w={0.5} h={0.16} /></>; },
  crates: (t) => { const g = col(t.color, '#ef8a2a'), n = Math.min(3, Math.max(1, t.count ?? 3)), out: React.ReactNode[] = [];
    const pos: V3[] = [[-0.26, 0, 0], [0.26, 0, 0], [0, 0.48, 0]];
    for (let i = 0; i < n; i++) out.push(<group key={i} position={pos[i]}><Box s={[0.5, 0.46, 0.66]} c="#b8864e" /><Goods c={g} w={0.45} d={0.6} y={0.3} seed={(t.seed ?? 1) + i} rows={2} /></group>);
    return <>{out}<Label text={t.label} p={[0, 0.22, 0.34]} w={0.5} h={0.16} /></>; },
  basket: (t) => <><Cyl s={[0.7, 0.3, 0.7]} c="#b8864e" /><Hemi p={[0, 0.28, 0]} s={[0.62, 0.34, 0.62]} c={col(t.color, '#ef8a2a')} /></>,
  thela: (t) => { const g = col(t.color, '#5aa04a');
    return <>
      <Box p={[0, 0.55, 0]} s={[1.6, 0.12, 0.85]} c="#3a78c0" />
      {[-0.55, 0.55].map((x) => <CylC key={x} p={[x, 0.32, 0.46]} s={[0.6, 0.06, 0.6]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />)}
      {[-0.55, 0.55].map((x) => <CylC key={'b' + x} p={[x, 0.32, -0.46]} s={[0.6, 0.06, 0.6]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />)}
      <Goods c={g} w={1.3} d={0.7} y={0.67} seed={t.seed ?? 3} rows={4} />
      <Cyl p={[0.6, 0.67, -0.3]} s={[0.04, 1.3, 0.04]} c="#5a5660" ink={false} />
      <Cone p={[0.6, 1.85, -0.3]} s={[1.9, 0.45, 1.9]} c="#d0432f" />
      <Label text={t.label} p={[0, 0.72, 0.44]} w={0.9} h={0.2} />
    </>; },
  stall: (t) => { const g = col(t.color, '#ef8a2a');
    return <>
      <Box s={[2.1, 0.95, 0.9]} c="#c0643a" />
      <Goods c={g} w={1.6} d={0.6} y={0.95} seed={t.seed ?? 5} rows={3} />
      {[-1, 1].map((sx) => <Cyl key={sx} p={[sx * 1.0, 0.95, -0.4]} s={[0.05, 1.3, 0.05]} c="#5a3a24" ink={false} />)}
      <BoxC p={[0, 2.28, 0.05]} s={[2.3, 0.06, 1.2]} r={[0.25, 0, 0]} c="#f2c23a" tex={canvasTex('awnstripe', 256, 64, (q) => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#f6e7b4' : '#d0432f'; q.fillRect(i * 32, 0, 32, 64); } })} />
      <Label text={t.label} p={[0, 0.6, 0.46]} w={1.4} h={0.32} />
    </>; },
  machine: (t) => { const c = col(t.color, '#3a78c0');
    return <>
      <Box s={[1.0, 0.85, 0.75]} c={c} />
      <Box p={[0, 0.85, 0]} s={[0.55, 0.12, 0.45]} c={shade(c, 0.8)} />
      <Cone p={[0, 0.97, 0]} s={[0.7, 0.42, 0.7]} r={[Math.PI, 0, 0]} c="#9a9aa4" />
      <CylC p={[0.56, 0.5, 0]} s={[0.5, 0.08, 0.5]} r={[0, 0, Math.PI / 2]} c="#2a2630" />
      <Box p={[-0.62, 0, 0.1]} s={[0.25, 0.35, 0.4]} c="#c9a26a" />
      <Label text={t.label ?? 'MACHINE'} p={[0, 0.48, 0.38]} w={0.7} h={0.2} bg="#f4f1ea" />
    </>; },
  press: (t) => { const c = col(t.color, '#d0432f');
    return <>
      <Box s={[0.9, 0.35, 0.7]} c={c} />
      {[-0.38, 0.38].map((x) => <Box key={x} p={[x, 0.35, 0]} s={[0.12, 1.35, 0.12]} c={shade(c, 0.85)} />)}
      <Box p={[0, 1.6, 0]} s={[0.95, 0.2, 0.3]} c={c} />
      <Cyl p={[0, 1.1, 0]} s={[0.14, 0.5, 0.14]} c="#9a9aa4" ink={false} />
      <Box p={[0, 0.88, 0]} s={[0.5, 0.22, 0.4]} c="#9a9aa4" />
      <Box p={[0, 0.35, 0]} s={[0.38, 0.28, 0.3]} c={col(t.label ? undefined : undefined, '#7a4a2a')} />
      <Label text={t.label ?? 'PRESS'} p={[0, 0.18, 0.36]} w={0.6} h={0.18} bg="#f4f1ea" />
    </>; },
  drum: (t) => <><Cyl s={[0.6, 0.9, 0.6]} c={col(t.color, '#3a78c0')} />{[0.25, 0.6].map((y) => <Cyl key={y} p={[0, y, 0]} s={[0.62, 0.04, 0.62]} c={shade(col(t.color, '#3a78c0'), 0.75)} ink={false} />)}</>,
  pots: (t) => { const r = R(t.seed ?? 7), out: React.ReactNode[] = [];
    [[-0.45, 0], [0.1, 0.1], [0.5, -0.1], [-0.1, -0.25]].forEach(([x, z], i) => { const s = 0.75 + r() * 0.4;
      out.push(<group key={i} position={[x, 0, z]} scale={[s, s, s]}><Cone p={[0, 0, 0]} s={[0.42, 0.38, 0.42]} r={[Math.PI, 0, 0]} c="#c0643a" />
        <Sph p={[0, 0.55, 0]} s={[0.5, 0.42, 0.5]} c={col(t.color, i % 2 ? '#5aa04a' : '#2f6a3a')} />{i % 2 === 0 && <Sph p={[0.1, 0.72, 0.1]} s={[0.12, 0.12, 0.12]} c="#f29a1a" ink={0.006} />}</group>); });
    return <>{out}</>; },
  tarp: (t) => { const r = R(t.seed ?? 9), c = col(t.color, '#7a4a2a'), out: React.ReactNode[] = [<Box key="t" s={[2.4, 0.03, 1.6]} c="#3a78c0" ink={false} />];
    for (let i = 0; i < 22; i++) out.push(<Sph key={i} p={[(r() - 0.5) * 2.1, 0.05, (r() - 0.5) * 1.35]} s={[0.22 + r() * 0.1, 0.07, 0.2 + r() * 0.1]} c={i % 3 ? c : shade(c, 0.8)} ink={0.006} />);
    return <>{out}</>; },
  table: (t) => <><Box p={[0, 0.78, 0]} s={[1.4, 0.08, 0.8]} c="#b8864e" />{[[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]].map(([x, z]) => <Box key={x + ',' + z} p={[x, 0, z]} s={[0.07, 0.78, 0.07]} c="#7a4a2a" ink={false} />)}
    {t.count !== 0 && <Goods c={col(t.color, '#f4f1ea')} w={0.8} d={0.5} y={0.86} seed={t.seed ?? 11} rows={2} />}</>,
  tempo: (t) => { const c = col(t.color, '#f2c23a');
    return <>
      <Box p={[0.85, 0.35, 0]} s={[0.9, 1.15, 1.2]} c={c} />
      <BoxC p={[1.15, 1.05, 0]} s={[0.4, 0.5, 1.05]} c="#bfe0f0" />
      <Box p={[-0.45, 0.35, 0]} s={[1.75, 0.12, 1.3]} c="#3a3a44" />
      {[-1, 1].map((s) => <Box key={s} p={[-0.45, 0.47, s * 0.62]} s={[1.75, 0.5, 0.06]} c="#2f6a3a" />)}
      <Goods c={col(t.label ? undefined : undefined, '#c9a26a')} w={1.4} d={1.0} y={0.5} seed={4} rows={3} />
      {[[1.0, 0], [-0.9, 0.62], [-0.9, -0.62]].map(([x, z]) => <CylC key={x + ',' + z} p={[x, 0.26, z]} s={[0.52, 0.16, 0.52]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />)}
      <Label text={t.label} p={[0.85, 0.85, 0.61]} w={0.8} h={0.22} />
    </>; },
  bricks: (t) => { const c = col(t.color, '#7a4a2a'), out: React.ReactNode[] = [];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) out.push(<Box key={`${x}${y}`} p={[(x - 1) * 0.32 + (y % 2) * 0.04, y * 0.2, 0]} s={[0.3, 0.19, 0.56]} c={(x + y) % 3 ? c : shade(c, 0.88)} ink={0.006} />);
    return <>{out}<Label text={t.label} p={[0, 0.4, 0.29]} w={0.6} h={0.18} /></>; },
  cash: (t) => { const c = col(t.color, '#6aaa5a'), out: React.ReactNode[] = [];
    for (let i = 0; i < 6; i++) out.push(<Box key={i} p={[(i % 3 - 1) * 0.17, Math.floor(i / 3) * 0.13, (i % 2) * 0.02]} s={[0.16, 0.12, 0.3]} c={i % 2 ? c : shade(c, 0.9)} ink={0.005} />);
    out.push(<Box key="band" p={[0, 0.255, 0]} s={[0.17, 0.02, 0.08]} c="#f6e7b4" ink={false} />);
    return <>{out}</>; },
  board: (t) => <>{[-0.5, 0.5].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.06, 1.6, 0.06]} c="#7a4a2a" ink={false} />)}
    <BoxC p={[0, 1.05, 0.04]} s={[1.15, 0.85, 0.05]} c="#2d4036" />
    <Card p={[0, 1.05, 0.07]} w={1.05} h={0.75} tex={canvasTex(`board:${t.label}`, 512, 360, (g) => { g.fillStyle = '#2d4036'; g.fillRect(0, 0, 512, 360); g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const words = (t.label ?? '').split(' '); let fs = 84; g.font = `800 ${fs}px "Poppins", sans-serif`; const lines: string[] = []; let cur = '';
      for (const w of words) { if (g.measureText(cur + ' ' + w).width > 460 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur);
      lines.slice(0, 3).forEach((l, i, a) => g.fillText(l, 256, 180 + (i - (a.length - 1) / 2) * 96)); })} /></>,
  sign: (t) => <>{[-0.7, 0.7].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.08, 2.0, 0.08]} c="#5a5660" ink={false} />)}
    <BoxC p={[0, 1.6, 0]} s={[1.6, 0.6, 0.06]} c="#f6e7b4" /><Card p={[0, 1.6, 0.035]} w={1.5} h={0.5} tex={signTex(t.label ?? 'SHOP', col(t.color, '#f6e7b4'))} /></>,
  scale: () => <><Box s={[0.5, 0.05, 0.3]} c="#7a4a2a" /><Cyl p={[0, 0.05, 0]} s={[0.05, 0.85, 0.05]} c="#5a5660" ink={false} /><BoxC p={[0, 0.9, 0]} s={[0.55, 0.03, 0.03]} c="#5a5660" />
    {[-0.25, 0.25].map((x) => <Hemi key={x} p={[x, 0.55, 0]} s={[0.22, -0.08, 0.22]} c="#e9b64a" />)}</>,
  tandoor: (t) => <><Cyl s={[0.8, 0.85, 0.8]} c="#c0643a" /><Cyl p={[0, 0.85, 0]} s={[0.5, 0.05, 0.5]} c="#2a2630" ink={false} />
    <pointLight position={[0, 1.2, 0]} intensity={(t.glow ?? 1) * 3} distance={3} color="#ff9a3a" /><Sph p={[0, 0.88, 0]} s={[0.35, 0.08, 0.35]} c="#ff7a2a" ink={false} /></>,
  charpai: () => <><Box p={[0, 0.38, 0]} s={[1.8, 0.07, 0.9]} c="#e8d8b0" />{[[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]].map(([x, z]) => <Cyl key={x + ',' + z} p={[x, 0, z]} s={[0.08, 0.42, 0.08]} c="#7a4a2a" ink={false} />)}</>,
  bucket: (t) => <Cone s={[0.35, 0.4, 0.35]} r={[Math.PI, 0, 0]} c={col(t.color, '#3a78c0')} />,
  shelf: (t) => { const g = col(t.color, '#ef8a2a'), out: React.ReactNode[] = [<Box key="b" s={[1.6, 2.0, 0.08]} p={[0, 0, -0.2]} c="#7a4a2a" />];
    for (let k = 0; k < 4; k++) { out.push(<Box key={'s' + k} p={[0, 0.1 + k * 0.5, 0]} s={[1.6, 0.05, 0.45]} c="#b8864e" ink={0.006} />);
      for (let i = 0; i < 6; i++) out.push(<Box key={`g${k}${i}`} p={[(i - 2.5) * 0.25, 0.15 + k * 0.5, 0]} s={[0.18, 0.28, 0.3]} c={[g, shade(g, 0.8), '#f6e7b4'][(i + k) % 3]} ink={0.005} />); }
    return <>{out}<Label text={t.label} p={[0, 2.12, 0]} w={1.2} h={0.25} /></>; },
  truck: (t) => { const c = col(t.color, '#d0432f');
    return <>
      <Box p={[1.5, 0.4, 0]} s={[1.3, 1.6, 1.9]} c={c} /><BoxC p={[2.17, 1.55, 0]} s={[0.04, 0.6, 1.6]} c="#bfe0f0" ink={false} />
      <Box p={[-0.65, 0.5, 0]} s={[3.0, 1.8, 2.0]} c="#f2c23a" />
      {[[1.5, 1], [1.5, -1], [-1.3, 1], [-1.3, -1]].map(([x, z]) => <CylC key={x + ',' + z} p={[x, 0.42, z]} s={[0.84, 0.3, 0.84]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />)}
      <Label text={t.label} p={[-0.65, 1.4, 1.01]} w={2.2} h={0.5} />
    </>; },
  cycle: () => <>{[-0.55, 0.55].map((x) => <Torus key={x} p={[x, 0.36, 0]} s={[0.72, 0.72, 0.72]} c="#2a2630" />)}
    <BoxC p={[0, 0.62, 0]} s={[1.0, 0.05, 0.05]} r={[0, 0, 0.1]} c="#3a78c0" /><BoxC p={[-0.2, 0.5, 0]} s={[0.05, 0.5, 0.05]} r={[0, 0, 0.3]} c="#3a78c0" />
    <BoxC p={[-0.55, 0.72, 0]} s={[0.45, 0.04, 0.3]} c="#5a5660" /><BoxC p={[0.5, 0.9, 0]} s={[0.05, 0.05, 0.5]} c="#2a2630" /></>,
  tree: (t) => <><Cyl s={[0.28, 2.0, 0.28]} c="#7a4a2a" />{[[0, 2.6, 0, 1.9], [-0.6, 2.2, 0.2, 1.3], [0.65, 2.3, -0.1, 1.3], [0, 3.3, 0, 1.3]].map(([x, y, z, s], i) =>
    <Sph key={i} p={[x, y, z]} s={[s, s * 0.85, s]} c={col(t.color, i % 2 ? '#4a8a3a' : '#5aa04a')} />)}</>,
  safe: () => <><Box s={[0.8, 1.0, 0.7]} c="#5a5a66" /><CylC p={[0.1, 0.55, 0.36]} s={[0.22, 0.04, 0.22]} r={[Math.PI / 2, 0, 0]} c="#e9b64a" /><Box p={[0.28, 0.4, 0.36]} s={[0.06, 0.3, 0.03]} c="#2a2630" ink={false} /></>,
  desk: () => <><Box s={[1.6, 0.76, 0.8]} c="#7a4a2a" /><Box p={[-0.4, 0.76, 0]} s={[0.5, 0.03, 0.36]} c="#f4f1ea" ink={false} />
    <Box p={[-0.05, 0.76, 0.12]} s={[0.42, 0.025, 0.3]} c="#c0392b" ink={0.004} /><Box p={[-0.05, 0.785, 0.12]} s={[0.38, 0.01, 0.27]} c="#fbf3e0" ink={0.003} />
    {[0, 1, 2].map((k) => <Box key={k} p={[0.62 - k * 0.04, 0.76 + k * 0.05, 0.22]} s={[0.17, 0.05, 0.09]} c={k % 2 ? '#6aaa5a' : '#7aba6a'} ink={0.003} />)}<Box p={[0.3, 0.76, 0.05]} s={[0.25, 0.1, 0.18]} c="#2a2630" />
    <Cyl p={[0.6, 0.76, -0.2]} s={[0.04, 0.35, 0.04]} c="#2a2630" ink={false} /><Cone p={[0.6, 1.05, -0.2]} s={[0.26, 0.2, 0.26]} c="#2f8a86" /></>,
  lamp: (t) => <><Cyl s={[0.1, 1.8, 0.1]} c="#2a2630" ink={false} /><BoxC p={[0.18, 1.75, 0]} s={[0.4, 0.04, 0.04]} c="#2a2630" />
    <Sph p={[0.34, 1.55, 0]} s={[0.18, 0.24, 0.18]} c="#ffd27a" ink={0.006} /><pointLight position={[0.34, 1.5, 0.2]} intensity={(t.glow ?? 1) * 2.2} distance={5} color="#ffc070" /></>,
  bell: () => <><Box s={[0.08, 2.0, 0.08]} c="#5a3a24" /><BoxC p={[0.25, 1.95, 0]} s={[0.55, 0.07, 0.07]} c="#5a3a24" /><Cone p={[0.45, 1.5, 0]} s={[0.32, 0.34, 0.32]} c="#c9a24a" /><Sph p={[0.45, 1.48, 0]} s={[0.07, 0.07, 0.07]} c="#5a3a24" ink={false} /></>,
  rope: () => <>{[0, 0.07, 0.14].map((y, i) => <Torus key={i} p={[0, y + 0.05, 0]} s={[0.7 - i * 0.12, 0.7 - i * 0.12, 0.7]} r={[Math.PI / 2, 0, 0]} c="#c9a26a" />)}</>,
  boat: (t) => <><Hemi p={[0, 0.75, 0]} s={[3.2, -1.3, 1.2]} c={col(t.color, '#a8443a')} /><BoxC p={[0, 0.72, 0]} s={[2.9, 0.05, 1.0]} c="#b8864e" /></>,
  vault_door: () => <>
    <Box p={[0, 0, -0.25]} s={[3.2, 3.2, 0.3]} c="#7a7e88" />
    <CylC p={[0, 1.4, 0.05]} s={[2.5, 0.45, 2.5]} r={[Math.PI / 2, 0, 0]} c="#a8aeb8" />
    <CylC p={[0, 1.4, 0.3]} s={[2.1, 0.08, 2.1]} r={[Math.PI / 2, 0, 0]} c="#bcc2cc" />
    {Array.from({length: 8}, (_, i) => { const a = (i / 8) * Math.PI * 2; return <CylC key={i} p={[Math.cos(a) * 1.0, 1.4 + Math.sin(a) * 1.0, 0.36]} s={[0.12, 0.08, 0.12]} r={[Math.PI / 2, 0, 0]} c="#6a6e78" />; })}
    <Torus p={[0.0, 1.4, 0.42]} s={[0.9, 0.9, 1]} c="#d8b04a" />
    {[0, 1, 2].map((i) => <BoxC key={i} p={[0, 1.4, 0.44]} s={[0.9, 0.07, 0.07]} r={[0, 0, (i * Math.PI) / 3]} c="#d8b04a" />)}
    <CylC p={[0, 1.4, 0.46]} s={[0.22, 0.08, 0.22]} r={[Math.PI / 2, 0, 0]} c="#d8b04a" />
    <CylC p={[0.75, 2.05, 0.4]} s={[0.26, 0.06, 0.26]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />
  </>,
  clock: () => <><Box s={[0.08, 0.25, 0.08]} c="#5a3a24" /><CylC p={[0, 0.5, 0]} s={[0.5, 0.1, 0.5]} r={[Math.PI / 2, 0, 0]} c="#c9a24a" />
    <Card p={[0, 0.5, 0.06]} w={0.4} h={0.4} tex={canvasTex('clockface', 128, 128, (g) => { g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 5;
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); g.stroke(); }
      g.lineWidth = 7; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(94, 72); g.stroke(); })} transparent /></>,
  bolt: () => <><CylC p={[0, 0.15, 0]} s={[0.24, 1.2, 0.24]} r={[0, 0, Math.PI / 2]} c="#9aa0aa" /><CylC p={[0.62, 0.15, 0]} s={[0.3, 0.08, 0.3]} r={[0, 0, Math.PI / 2]} c="#6a6e78" /></>,
  money_bag: (t) => <><Sph p={[0, 0.3, 0]} s={[0.6, 0.6, 0.55]} c="#c9a26a" /><Cone p={[0, 0.55, 0]} s={[0.25, 0.2, 0.25]} c="#c9a26a" /><Torus p={[0, 0.6, 0]} s={[0.22, 0.22, 0.6]} r={[Math.PI / 2, 0, 0]} c="#7a4a2a" />
    <Card p={[0, 0.3, 0.29]} w={0.3} h={0.3} tex={canvasTex('bag:' + (t.label ?? '$'), 64, 64, (g) => { g.fillStyle = '#2f6a3a'; g.font = `900 54px ${'Arial Black'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((t.label ?? '$').slice(0, 2), 32, 36); })} transparent /></>,
  padlock: () => <><Box s={[0.42, 0.36, 0.16]} c="#d8b04a" /><Torus p={[0, 0.42, 0]} s={[0.28, 0.32, 0.6]} c="#9aa0aa" /><CylC p={[0, 0.18, 0.09]} s={[0.07, 0.03, 0.07]} r={[Math.PI / 2, 0, 0]} c="#2a2630" /></>,
  teller_counter: (t) => <>
    <Box s={[3.0, 1.05, 0.9]} c="#7a4a2a" /><Box p={[0, 1.05, 0]} s={[3.1, 0.08, 1.0]} c="#c9a26a" />
    {Array.from({length: 13}, (_, i) => <Cyl key={i} p={[-1.45 + i * 0.24, 1.13, -0.3]} s={[0.035, 0.75, 0.035]} c="#d8b04a" ink={false} />)}
    <BoxC p={[0, 1.9, -0.3]} s={[3.0, 0.08, 0.08]} c="#d8b04a" />
    <Card p={[0, 1.6, -0.27]} w={0.7} h={0.24} tex={signTex(t.label ?? 'TELLER', '#2f4a3a', '#f6e7b4')} />
  </>,
  deposit_wall: () => { const out: React.ReactNode[] = [<Box key="b" s={[3.0, 2.4, 0.3]} c="#8a8e98" />];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) out.push(<BoxC key={`${x}${y}`} p={[-1.3 + x * 0.372, 0.25 + y * 0.37, 0.16]} s={[0.34, 0.33, 0.03]} c={(x + y) % 2 ? '#b8bcc6' : '#a8acb6'} ink={0.004} />);
    return <>{out}</>; },
  wheel: () => <><Box s={[0.15, 0.9, 0.15]} c="#5a3a24" /><Torus p={[0, 1.0, 0.1]} s={[0.8, 0.8, 1]} c="#7a4a2a" />
    {Array.from({length: 8}, (_, i) => <BoxC key={i} p={[0, 1.0, 0.1]} s={[1.05, 0.05, 0.05]} r={[0, 0, (i * Math.PI) / 8]} c="#7a4a2a" />)}</>,
  barrel_oil: (t) => <><Cyl s={[0.7, 1.0, 0.7]} c={col(t.color, '#7a4a2a')} />{[0.15, 0.5, 0.85].map((y) => <Cyl key={y} p={[0, y - 0.03, 0]} s={[0.72, 0.06, 0.72]} c="#5a5660" ink={false} />)}<Label text={t.label} p={[0, 0.55, 0.36]} w={0.5} h={0.16} /></>,
  coffin: () => <><Box s={[0.75, 0.5, 2.0]} c="#6a4426" /><Box p={[0, 0.5, 0]} s={[0.8, 0.08, 2.05]} c="#7a5432" /><BoxC p={[0, 0.56, 0.3]} s={[0.06, 0.02, 0.5]} c="#d8b04a" /><BoxC p={[0, 0.56, 0.4]} s={[0.3, 0.02, 0.06]} c="#d8b04a" /></>,
  phone: () => <><Box s={[0.4, 0.15, 0.3]} c="#2a2630" /><BoxC p={[0, 0.22, 0]} s={[0.42, 0.08, 0.1]} c="#2a2630" /><CylC p={[0, 0.16, 0.12]} s={[0.14, 0.02, 0.14]} r={[Math.PI / 2, 0, 0]} c="#e8e0d0" /></>,
  car: (t) => { const c = col(t.color, '#3a5a9a'); return <><Box p={[0, 0.3, 0]} s={[3.4, 0.6, 1.6]} c={c} /><Box p={[-0.2, 0.9, 0]} s={[1.8, 0.6, 1.4]} c={c} /><BoxC p={[-0.2, 1.2, 0]} s={[1.7, 0.4, 1.42]} c="#bfe0f0" ink={false} />
    {[[1.1, 0.8], [1.1, -0.8], [-1.1, 0.8], [-1.1, -0.8]].map(([x, z]) => <CylC key={x + ',' + z} p={[x, 0.32, z]} s={[0.64, 0.22, 0.64]} r={[Math.PI / 2, 0, 0]} c="#2a2630" />)}</>; },
};
export const THING_KINDS = Object.keys(BUILD);

/** 'reel' look: a thing with Blender variants (blender/gen_things.py) is drawn by its model. The variant is the one whose
 *  name (after '__') equals the thing's colour word; no colour = the first variant; a colour no variant has (a hex, 'tan')
 *  keeps the procedural build so the director's colour is never lost. Labelled / counted things and things whose
 *  procedural origin is their centre (wall / ceiling mounted) stay procedural too. */
const CENTRED = new Set(['ceiling_fan', 'calendar', 'pooja_shelf', 'blackboard']);
function blendOf(t: ThingP): string | null {
  const vs = (THING_MODELS as Record<string, string[]>)[t.kind];
  if (STYLE !== 'reel' || !vs || !vs.length || t.label || (t.count ?? 1) > 1 || CENTRED.has(t.kind)) return null;
  const c = (t.color ?? '').trim().toLowerCase();
  if (!c) return vs[0];
  return vs.find((n) => n.split('__')[1]?.toLowerCase() === c) ?? null;
}

export const Thing: React.FC<{t: ThingP; f?: number}> = ({t, f}) => {
  const bl = blendOf(t);
  if (bl) return <Model m={{name: bl, p: t.p, ry: t.ry, s: t.s, pose: t.pose}} f={f} />;
  const b = BUILD[t.kind] ?? MORE[t.kind]; if (!b) throw new Error(`unknown thing ${t.kind} (library/environments/things.json)`);
  const s = t.s ?? 1;
  return <group position={t.p} rotation={[0, t.ry ?? 0, 0]} scale={[s, s, s]}>{b(t)}</group>;
};
export const Things: React.FC<{list: ThingP[]; f?: number}> = ({list, f}) => <>{list.map((t, i) => <Thing key={i + t.kind} t={t} f={f} />)}</>;
export {INK};
