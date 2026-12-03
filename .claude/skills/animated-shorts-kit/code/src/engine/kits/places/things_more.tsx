// ENGINE kits/places: more parametric things for the Indian world (homes, kirana, sarkari office, school, clinic, halwai,
// railway, rooftop) and the English rooms that were missing (living room, kitchen, diner inside, hospital, station).
// Same contract as things.tsx: built at the origin standing on y = 0, front facing +z, ~1.5 m cast, sizes in things.json.
import React from 'react';
import * as THREE from 'three';
import {Box, BoxC, Cyl, CylC, Cone, Sph, Hemi, Torus, Card, signTex, canvasTex, R, shade, type V3} from './prims';
import type {ThingP} from './things';

const COLS: Record<string, string> = {
  red: '#d0432f', orange: '#ef8a2a', yellow: '#f2c23a', green: '#5aa04a', darkgreen: '#2f6a3a', blue: '#3a78c0', brown: '#7a4a2a',
  tan: '#c9a26a', white: '#f4f1ea', black: '#2a2630', grey: '#8a8a94', pink: '#e07a9a', purple: '#7a4aa0', gold: '#e9b64a',
  cream: '#f6e7b4', terracotta: '#c0643a', teal: '#2f8a86', ash: '#5a5660', husk: '#7aa04a', marigold: '#f29a1a', maroon: '#8a2a3a', skyblue: '#7ab8e0',
};
const col = (c: string | undefined, d: string) => (!c ? d : c.startsWith('#') ? c : COLS[c.toLowerCase()] ?? d);
const STEEL = '#c8ccd4', STEEL_D = '#9aa0aa';
const Label: React.FC<{text?: string; p: V3; w?: number; h?: number; bg?: string; fg?: string}> = ({text, p, w = 0.8, h = 0.24, bg = '#f6e7b4', fg}) =>
  text ? <Card p={p} w={w} h={h} tex={signTex(text.slice(0, 18), bg, fg)} /> : null;
const wheel = (p: V3, r = 0.28, k = 0) => <group key={'w' + k} position={p}><CylC s={[r * 2, 0.16, r * 2]} r={[Math.PI / 2, 0, 0]} c="#2a2630" /><CylC p={[0, 0, 0.09]} s={[r, 0.02, r]} r={[Math.PI / 2, 0, 0]} c="#c8ccd4" ink={false} /></group>;

export const MORE: Record<string, (t: ThingP) => React.ReactNode> = {
  // hero props the asset packs would have brought (13_REFERENCE_BLUEPRINT G2, built procedurally)
  pachinko: (t) => { const c = col(t.color, '#d0432f'); return <>
    <Box s={[0.72, 1.85, 0.5]} c={c} /><Box p={[0, 1.85, 0]} s={[0.76, 0.12, 0.54]} c="#f2c23a" />
    <Card p={[0, 1.2, 0.26]} w={0.6} h={0.78} basic tex={canvasTex('pachi', 96, 128, (g) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 96, 128);
      for (let y = 8; y < 120; y += 9) for (let x = 6 + (y % 18 ? 4 : 0); x < 92; x += 9) { g.fillStyle = '#9aa0aa'; g.fillRect(x, y, 2, 2); }
      g.strokeStyle = '#3a78c0'; g.lineWidth = 3; g.beginPath(); g.arc(48, 64, 38, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      for (const [x, y, k] of [[30, 70, '#ff4ad0'], [62, 58, '#4ae0ff'], [48, 92, '#ffe04a']] as [number, number, string][]) { g.fillStyle = k; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } })} />
    <Box p={[0, 0.62, 0.22]} s={[0.66, 0.2, 0.16]} c="#2a2630" /><Sph p={[0.22, 0.74, 0.3]} s={[0.07, 0.07, 0.07]} c="#c8ccd4" ink={false} />
    <Card p={[0, 1.74, 0.26]} w={0.62} h={0.16} basic tex={signTex(t.label ?? 'FEVER', '#1a1a2a', '#ffe04a')} />
    <Cyl p={[0, 0, 0.75]} s={[0.36, 0.5, 0.36]} c="#5a5660" /><CylC p={[0, 0.52, 0.75]} s={[0.4, 0.06, 0.4]} c="#d0432f" /></>; },
  cubicle: (t) => { const c = col(t.color, '#8a96a4'); return <>
    <Box p={[0, 0, -0.75]} s={[1.6, 1.35, 0.06]} c={c} /><Box p={[-0.8, 0, -0.35]} s={[0.06, 1.35, 0.85]} c={shade(c, 0.92)} /><Box p={[0.8, 0, -0.35]} s={[0.06, 1.35, 0.85]} c={shade(c, 0.92)} />
    <Box p={[0, 0.72, -0.4]} s={[1.5, 0.05, 0.7]} c="#d8c8a8" /><Box p={[-0.68, 0, -0.4]} s={[0.06, 0.72, 0.6]} c="#9a8a6a" /><Box p={[0.68, 0, -0.4]} s={[0.06, 0.72, 0.6]} c="#9a8a6a" />
    <Box p={[0, 0.77, -0.58]} s={[0.5, 0.36, 0.04]} c="#2a2630" /><Card p={[0, 0.95, -0.555]} w={0.44} h={0.3} basic tex={canvasTex('cubiscr', 64, 44, (g) => { g.fillStyle = '#9ad0f0'; g.fillRect(0, 0, 64, 44); g.fillStyle = '#f4f1ea'; for (let i = 0; i < 4; i++) g.fillRect(6, 6 + i * 9, 30 + (i * 13) % 22, 4); })} />
    <BoxC p={[0, 0.77, -0.33]} s={[0.42, 0.02, 0.14]} c="#e8e0d0" /><Label text={t.label} p={[0, 1.45, -0.71]} w={0.7} h={0.18} /></>; },
  vending_machine: (t) => { const c = col(t.color, '#3a78c0'); return <>
    <Box s={[0.95, 1.85, 0.75]} c={c} /><Card p={[-0.12, 1.15, 0.38]} w={0.6} h={1.05} basic tex={canvasTex('vend', 64, 112, (g) => { g.fillStyle = '#dff0f8'; g.fillRect(0, 0, 64, 112);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { g.fillStyle = ['#d0432f', '#f2c23a', '#5aa04a', '#e07a9a', '#ef8a2a'][(r + i) % 5]; g.fillRect(5 + i * 15, 8 + r * 26, 10, 18); g.fillStyle = '#2a2630'; g.fillRect(5 + i * 15, 28 + r * 26, 10, 2); } })} />
    <BoxC p={[0.33, 1.1, 0.385]} s={[0.12, 0.5, 0.02]} c="#2a2630" /><BoxC p={[-0.12, 0.3, 0.385]} s={[0.55, 0.16, 0.02]} c="#1a1a2a" />
    <pointLight position={[0, 1.2, 0.8]} intensity={0.8} distance={2.5} color="#dff0ff" /></>; },
  maneki_neko: (t) => { const c = col(t.color, '#f4f1ea'); const wave = Math.sin((t.seed ?? 1) * 7.1);   // waving paw
    return <><Sph p={[0, 0.16, 0]} s={[0.26, 0.3, 0.22]} c={c} /><Sph p={[0, 0.4, 0]} s={[0.22, 0.2, 0.2]} c={c} />
    {[-1, 1].map((x) => <Cone key={x} p={[x * 0.065, 0.48, 0]} s={[0.06, 0.07, 0.05]} c={c} />)}
    <BoxC p={[0, 0.3, 0.1]} s={[0.12, 0.025, 0.02]} c="#d0432f" ink={false} /><Sph p={[0, 0.27, 0.11]} s={[0.04, 0.04, 0.03]} c="#e9b64a" ink={false} />
    <Sph p={[0.12, 0.38 + 0.02 * wave, 0.02]} s={[0.06, 0.12, 0.06]} c={c} /><Sph p={[-0.07, 0.43, 0.1]} s={[0.02, 0.025, 0.01]} c="#2a2630" ink={false} /><Sph p={[0.07, 0.43, 0.1]} s={[0.02, 0.025, 0.01]} c="#2a2630" ink={false} /></>; },

  shopping_cart: (t) => { const c = col(t.color, '#c8ccd4'), out: React.ReactNode[] = [];
    out.push(<BoxC key="b" p={[0, 0.72, 0]} s={[0.9, 0.5, 0.55]} c={shade(c, 0.95)} ink={0.006} />);
    for (let i = 0; i < 7; i++) out.push(<BoxC key={'v' + i} p={[-0.39 + i * 0.13, 0.72, 0.28]} s={[0.018, 0.48, 0.018]} c="#8a8f9a" ink={false} />);
    out.push(<BoxC key="h" p={[-0.55, 1.05, 0]} s={[0.05, 0.05, 0.6]} c="#d0432f" ink={0.004} />, <BoxC key="hp" p={[-0.5, 0.95, 0]} s={[0.12, 0.25, 0.04]} r={[0, 0, 0.5]} c={c} ink={false} />);
    out.push(<BoxC key="f" p={[0, 0.3, 0]} s={[0.85, 0.04, 0.5]} c="#8a8f9a" ink={false} />);
    [[-0.38, 0.22], [0.38, 0.22], [-0.38, -0.22], [0.38, -0.22]].forEach(([x, z], i) => out.push(wheel([x, 0.08, z], 0.08, 10 + i)));
    return <>{out}</>; },
  // ---------------- hand items (plan "give": passed hand to hand; real size, thin ink) ----------------
  envelope: (t) => { const c = col(t.color, '#f6e7b4');
    return <><Box s={[0.26, 0.17, 0.012]} c={c} ink={0.004} /><BoxC p={[0, 0.115, 0.008]} s={[0.18, 0.012, 0.004]} r={[0, 0, 0.55]} c={shade(c, 0.8)} ink={false} />
      <BoxC p={[0, 0.115, 0.008]} s={[0.18, 0.012, 0.004]} r={[0, 0, -0.55]} c={shade(c, 0.8)} ink={false} />
      {t.label && <Card p={[0, 0.05, 0.008]} w={0.2} h={0.06} tex={signTex(t.label.slice(0, 12), c)} />}</>; },
  key: (t) => { const c = col(t.color, '#e0b84a');
    return <><Torus p={[0, 0.2, 0]} s={[0.09, 0.09, 0.5]} c={c} ink={0.004} /><Box p={[0, 0.02, 0]} s={[0.022, 0.14, 0.012]} c={c} ink={0.004} />
      <Box p={[0.02, 0.03, 0]} s={[0.035, 0.018, 0.012]} c={c} ink={false} /><Box p={[0.02, 0.065, 0]} s={[0.025, 0.018, 0.012]} c={c} ink={false} /></>; },
  coin: (t) => { const c = col(t.color, '#e9b64a');
    return <><CylC p={[0, 0.06, 0]} s={[0.12, 0.018, 0.12]} r={[Math.PI / 2, 0, 0]} c={c} ink={0.004} /><CylC p={[0, 0.06, 0.011]} s={[0.085, 0.004, 0.085]} r={[Math.PI / 2, 0, 0]} c={shade(c, 0.85)} ink={false} /></>; },
  banknote: (t) => { const c = col(t.color, '#7ab86a');
    return <>{[-0.18, 0, 0.18].map((a, i) => <BoxC key={i} p={[a * 0.25, 0.08, i * 0.004]} s={[0.24, 0.11, 0.004]} r={[0, 0, a]} c={i % 2 ? shade(c, 0.9) : c} ink={0.003} />)}
      <Card p={[0, 0.08, 0.014]} w={0.08} h={0.06} tex={canvasTex('note:' + (t.label ?? '$'), 64, 48, (g) => { g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(32, 24, 22, 18, 0, 0, 7); g.fill(); g.fillStyle = '#2f6a3a'; g.font = '900 30px Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((t.label ?? '$').slice(0, 2), 32, 26); })} /></>; },
  gift_box: (t) => { const c = col(t.color, '#d0432f');
    return <><Box s={[0.26, 0.2, 0.22]} c={c} ink={0.005} /><Box p={[0, 0.2, 0]} s={[0.29, 0.05, 0.25]} c={shade(c, 0.9)} ink={0.005} />
      <BoxC p={[0, 0.125, 0.112]} s={[0.04, 0.25, 0.004]} c="#f2c23a" ink={false} /><BoxC p={[0, 0.27, 0]} s={[0.16, 0.06, 0.04]} r={[0, 0, 0.5]} c="#f2c23a" ink={0.003} /></>; },
  packet: (t) => { const c = col(t.color, '#ef8a2a');
    return <><Box s={[0.18, 0.26, 0.06]} c={c} ink={0.004} /><Card p={[0, 0.13, 0.031]} w={0.16} h={0.08} tex={signTex((t.label ?? 'MASALA').slice(0, 10), '#f6e7b4')} /></>; },
  ticket: (t) => { const c = col(t.color, '#f2c23a');
    return <><Box s={[0.2, 0.09, 0.006]} c={c} ink={0.003} /><Card p={[0, 0.045, 0.004]} w={0.17} h={0.06} tex={signTex((t.label ?? 'TICKET').slice(0, 10), c)} /></>; },
  bank_card: (t) => { const c = col(t.color, '#3a78c0');
    return <><Box s={[0.17, 0.11, 0.006]} c={c} ink={0.003} /><BoxC p={[-0.045, 0.06, 0.004]} s={[0.035, 0.026, 0.002]} c="#e9b64a" ink={false} /><BoxC p={[0, 0.025, 0.004]} s={[0.13, 0.01, 0.002]} c="#f4f1ea" ink={false} /></>; },
  garland: (t) => { const c = col(t.color, '#f29a1a'), out: React.ReactNode[] = [];
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; out.push(<Sph key={i} p={[Math.sin(a) * 0.15, 0.2 - Math.cos(a) * 0.19, 0]} s={[0.06, 0.06, 0.06]} c={i % 3 ? c : '#d0432f'} ink={0.003} />); }
    return <>{out}</>; },
  chai_glass: (t) => <><Cyl s={[0.075, 0.11, 0.075]} c="#e8eef0" ink={0.004} /><Cyl p={[0, 0.005, 0]} s={[0.066, 0.085, 0.066]} c={col(t.color, '#b0703a')} ink={false} /></>,
  book: (t) => { const c = col(t.color, '#8a2a3a');
    return <><Box s={[0.22, 0.29, 0.05]} c={c} ink={0.004} /><BoxC p={[0.004, 0.145, 0]} s={[0.2, 0.27, 0.042]} c="#f4f1ea" ink={false} />
      {t.label && <Card p={[0, 0.17, 0.027]} w={0.17} h={0.06} tex={signTex(t.label.slice(0, 10), c, '#f4f1ea')} />}</>; },
  // ---------------- Indian street / transport ----------------
  auto_rickshaw: (t) => { const c = col(t.color, '#f2c23a'), g = '#2f7a3a';
    return <>
      <Box p={[0, 0.3, 0]} s={[2.3, 0.5, 1.25]} c="#2a2630" />
      <Box p={[0.15, 0.8, 0]} s={[1.9, 0.08, 1.25]} c={g} />
      <BoxC p={[-0.1, 1.55, 0]} s={[2.2, 0.12, 1.35]} c={c} />
      <BoxC p={[-0.6, 1.2, 0]} s={[1.2, 0.75, 1.3]} c={c} />
      <BoxC p={[0.95, 1.2, 0]} s={[0.06, 0.62, 1.1]} r={[0, 0, -0.25]} c="#bfe0f0" ink={0.005} />
      <BoxC p={[0.3, 1.18, 0.66]} s={[0.9, 0.62, 0.03]} c="#2a2630" />
      <BoxC p={[-0.6, 1.05, 0.66]} s={[1.0, 0.5, 0.02]} c={shade(c, 0.85)} ink={false} />
      <Card p={[-0.6, 0.62, 0.64]} w={0.9} h={0.18} tex={signTex(t.label ?? 'HORN OK PLEASE', '#f2c23a', '#2a2630')} />
      <CylC p={[1.08, 0.95, 0]} s={[0.04, 0.9, 0.04]} r={[0, 0, -0.3]} c="#2a2630" ink={false} />
      <Sph p={[1.16, 0.62, 0]} s={[0.16, 0.16, 0.16]} c="#fff6c8" />
      {wheel([1.05, 0.28, 0]) }{wheel([-0.8, 0.28, 0.66], 0.28, 1)}{wheel([-0.8, 0.28, -0.66], 0.28, 2)}
    </>; },
  train_coach: (t) => { const c = col(t.color, '#2a5a9a'), stripe = t.color === 'red' ? '#f2c23a' : '#f4f1ea', L = 12;
    const win: React.ReactNode[] = [];
    for (let i = 0; i < 10; i++) { const x = -5.2 + i * 1.08; if (i === 0 || i === 9) continue;
      win.push(<BoxC key={'w' + i} p={[x, 2.05, 1.52]} s={[0.72, 0.62, 0.04]} c="#2a3040" ink={0.006} />);
      for (let b = 0; b < 4; b++) win.push(<BoxC key={`b${i}${b}`} p={[x - 0.27 + b * 0.18, 2.05, 1.55]} s={[0.025, 0.6, 0.02]} c="#c8ccd4" ink={false} />); }
    return <>
      <Box p={[0, 0.65, 0]} s={[L, 2.7, 3.0]} c={c} />
      <BoxC p={[0, 3.4, 0]} s={[L, 0.3, 2.8]} c="#5a5e6a" />
      <BoxC p={[0, 1.5, 1.51]} s={[L, 0.14, 0.02]} c={stripe} ink={false} />
      <BoxC p={[0, 2.5, 1.51]} s={[L, 0.1, 0.02]} c={stripe} ink={false} />
      {win}
      {[-5.6, 5.6].map((x) => <BoxC key={x} p={[x, 1.85, 1.52]} s={[0.7, 2.0, 0.04]} c={shade(c, 0.8)} />)}
      <Card p={[0, 1.1, 1.53]} w={2.0} h={0.3} tex={signTex(t.label ?? 'SLEEPER S4', stripe, '#2a2630')} />
      <Box p={[0, 0, 0]} s={[L - 1, 0.65, 2.2]} c="#2a2630" />
      {[-4.5, -3.6, 3.6, 4.5].map((x, i) => wheel([x, 0.35, 1.0], 0.35, i))}
    </>; },
  platform_bench: () => <>{[-0.85, 0.85].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.08, 0.45, 0.5]} c="#3a3a44" />)}
    <Box p={[0, 0.45, 0]} s={[2.0, 0.07, 0.55]} c="#2f6a8a" /><Box p={[0, 0.5, -0.24]} s={[2.0, 0.45, 0.06]} c="#2f6a8a" /></>,
  plastic_chair: (t) => { const c = col(t.color, '#d0432f');
    return <><Box p={[0, 0.42, 0]} s={[0.5, 0.06, 0.48]} c={c} /><Box p={[0, 0.48, -0.22]} s={[0.5, 0.42, 0.05]} c={c} />
      {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => <Cyl key={x + ',' + z} p={[x, 0, z]} s={[0.05, 0.42, 0.05]} c={shade(c, 0.85)} ink={false} />)}</>; },
  water_tank: (t) => { const c = col(t.color, '#2a2630');
    return <><Box s={[1.5, 0.3, 1.5]} c="#9a9aa4" /><Cyl p={[0, 0.3, 0]} s={[1.3, 1.25, 1.3]} c={c} />
      {[0.55, 0.85, 1.15].map((y) => <CylC key={y} p={[0, 0.3 + y * 0.9, 0]} s={[1.32, 0.04, 1.32]} c={shade(c, 1.4)} ink={false} />)}
      <Hemi p={[0, 1.55, 0]} s={[1.3, 0.2, 1.3]} c={c} /><Cyl p={[0, 1.7, 0]} s={[0.3, 0.1, 0.3]} c={shade(c, 1.3)} /></>; },
  clothesline: (t) => { const r = R(t.seed ?? 5), out: React.ReactNode[] = [];
    const cl = ['#d0432f', '#f2c23a', '#3a78c0', '#e07a9a', '#5aa04a', '#f4f1ea', '#7a4aa0'];
    for (let i = 0; i < 7; i++) { const x = -1.6 + i * 0.52, w = 0.32 + r() * 0.12, h = 0.45 + r() * 0.35; out.push(<BoxC key={i} p={[x, 1.75 - h / 2, 0]} s={[w, h, 0.02]} c={cl[i % cl.length]} ink={0.004} />); }
    return <>{[-2, 2].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.06, 1.85, 0.06]} c="#7a4a2a" ink={false} />)}<BoxC p={[0, 1.8, 0]} s={[4, 0.015, 0.015]} c="#2a2630" ink={false} />{out}</>; },
  rangoli: (t) => { const s = t.seed ?? 3;
    return <Card p={[0, 0.01, 0]} r={[-Math.PI / 2, 0, 0]} w={1.4} h={1.4} transparent tex={canvasTex('rangoli' + s, 256, 256, (g) => {
      const cs = ['#d0432f', '#f2c23a', '#2f8a86', '#e07a9a', '#f4f1ea', '#7a4aa0'];
      for (let k = 6; k >= 1; k--) { g.fillStyle = cs[(k + s) % cs.length]; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, rr = k * 20 * (i % 2 ? 0.78 : 1); g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.fill(); }
      g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(128, 128, 12, 0, 7); g.fill(); })} />; },
  // ---------------- Indian home ----------------
  sofa: (t) => { const c = col(t.color, '#8a2a3a');
    return <><Box p={[0, 0.12, 0]} s={[2.0, 0.32, 0.85]} c={shade(c, 0.85)} /><Box p={[0, 0.44, 0.05]} s={[1.7, 0.14, 0.7]} c={c} />
      <Box p={[0, 0.44, -0.33]} s={[2.0, 0.55, 0.2]} c={shade(c, 0.9)} />{[-0.92, 0.92].map((x) => <Box key={x} p={[x, 0.44, 0]} s={[0.18, 0.32, 0.85]} c={shade(c, 0.9)} />)}
      {[-0.45, 0.45].map((x) => <BoxC key={'c' + x} p={[x, 0.72, -0.15]} s={[0.4, 0.34, 0.12]} r={[-0.2, 0, x > 0 ? 0.15 : -0.15]} c={col(t.label, '#f2c23a')} ink={0.005} />)}
      {[-0.85, 0.85].map((x) => <Cyl key={'l' + x} p={[x, 0, 0.3]} s={[0.06, 0.12, 0.06]} c="#5a3a24" ink={false} />)}</>; },
  tv: (t) => <>
    <Box s={[1.0, 0.55, 0.5]} c="#7a4a2a" /><Box p={[0, 0.55, 0]} s={[0.78, 0.6, 0.55]} c="#3a3a44" />
    <BoxC p={[0, 0.86, 0.28]} s={[0.62, 0.46, 0.02]} c={t.glow ? '#8ac8f0' : '#2a3a4a'} ink={0.005} />
    <Card p={[0, 0.86, 0.295]} w={0.56} h={0.4} tex={canvasTex('tvscreen', 128, 96, (g) => { const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#9ad0f0'); gr.addColorStop(1, '#3a78c0'); g.fillStyle = gr; g.fillRect(0, 0, 128, 96); g.fillStyle = '#f2c23a'; g.beginPath(); g.arc(96, 30, 12, 0, 7); g.fill(); g.fillStyle = '#5aa04a'; g.fillRect(0, 70, 128, 26); })} basic />
    <CylC p={[-0.15, 1.22, 0]} s={[0.02, 0.4, 0.02]} r={[0, 0, 0.5]} c="#2a2630" ink={false} /><CylC p={[0.15, 1.22, 0]} s={[0.02, 0.4, 0.02]} r={[0, 0, -0.5]} c="#2a2630" ink={false} />
    <BoxC p={[0, 0.3, 0.26]} s={[0.7, 0.1, 0.02]} c="#c9a26a" ink={false} />
  </>,
  ceiling_fan: () => <>
    <Cyl p={[0, 0.0, 0]} s={[0.04, 0.4, 0.04]} c="#5a5660" ink={false} />
    <CylC p={[0, -0.02, 0]} s={[0.22, 0.12, 0.22]} c="#f4f1ea" />
    {[0, 2.094, 4.189].map((a) => <BoxC key={a} p={[Math.cos(a) * 0.4, -0.02, Math.sin(a) * 0.4]} s={[0.62, 0.02, 0.14]} r={[0, -a, 0.06]} c="#e8e4da" ink={0.004} />)}
  </>,
  calendar: (t) => <>
    <BoxC p={[0, 0, 0]} s={[0.46, 0.66, 0.02]} c="#f4f1ea" ink={0.004} />
    <Card p={[0, 0.0, 0.012]} w={0.44} h={0.64} tex={canvasTex('cal:' + (t.label ?? '') + (t.color ?? ''), 128, 184, (g) => {
      g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 128, 184); const gr = g.createLinearGradient(0, 0, 0, 100); gr.addColorStop(0, col(t.color, '#ef8a2a')); gr.addColorStop(1, '#f2c23a'); g.fillStyle = gr; g.fillRect(6, 6, 116, 96);
      g.fillStyle = '#d0432f'; g.beginPath(); g.arc(64, 60, 26, 0, 7); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(64, 60, 34, 0, 7); g.lineWidth = 4; g.strokeStyle = '#ffd27a'; g.stroke();
      g.fillStyle = '#2a2630'; g.font = '800 15px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText((t.label ?? 'JANUARY').slice(0, 10), 64, 120);
      g.fillStyle = '#5a5660'; for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) g.fillRect(10 + c * 16, 130 + r * 12, 10, 7); })} />
  </>,
  pooja_shelf: (t) => <>
    <BoxC p={[0, 0, 0]} s={[0.8, 0.06, 0.35]} c="#7a4a2a" />
    <BoxC p={[0, 0.4, -0.15]} s={[0.8, 0.8, 0.05]} c="#f2c23a" ink={0.004} />
    <Hemi p={[0, 0.8, -0.1]} s={[0.8, 0.25, 0.3]} c="#d0432f" />
    <Sph p={[0, 0.25, 0]} s={[0.16, 0.26, 0.12]} c="#ef8a2a" />
    {[-0.25, 0.25].map((x) => <group key={x}><Hemi p={[x, 0.04, 0.08]} s={[0.08, 0.04, 0.08]} c="#c0643a" /><Sph p={[x, 0.09, 0.08]} s={[0.03, 0.06, 0.03]} c="#ffd27a" ink={false} /></group>)}
    {Array.from({length: 9}, (_, i) => <Sph key={'m' + i} p={[-0.36 + i * 0.09, 0.66 - Math.sin((i / 8) * Math.PI) * 0.12, 0.0]} s={[0.07, 0.07, 0.07]} c={i % 2 ? '#f29a1a' : '#f2c23a'} ink={0.003} />)}
    <pointLight position={[0, 0.2, 0.3]} intensity={(t.glow ?? 1) * 1.4} distance={2.2} color="#ffb060" />
  </>,
  almirah: (t) => { const c = col(t.color, '#7a8a8a');
    return <><Box s={[1.0, 1.9, 0.6]} c={c} /><BoxC p={[0, 0.95, 0.305]} s={[0.012, 1.8, 0.01]} c={shade(c, 0.6)} ink={false} />
      {[-0.07, 0.07].map((x) => <BoxC key={x} p={[x, 1.0, 0.32]} s={[0.03, 0.18, 0.03]} c={STEEL} ink={0.003} />)}
      <BoxC p={[0, 1.6, 0.31]} s={[0.12, 0.08, 0.01]} c={STEEL} ink={false} /></>; },
  gas_stove: () => <>
    <Box s={[1.1, 0.85, 0.6]} c="#c9b89a" /><Box p={[0, 0.85, 0]} s={[1.15, 0.05, 0.65]} c="#3a3a44" />
    <Box p={[0, 0.9, 0]} s={[0.75, 0.1, 0.4]} c={STEEL} />
    {[-0.2, 0.2].map((x) => <CylC key={x} p={[x, 1.01, 0]} s={[0.14, 0.02, 0.14]} c="#2a2630" ink={false} />)}
    <Cyl p={[-0.2, 1.02, 0]} s={[0.26, 0.24, 0.26]} c={STEEL} /><Hemi p={[-0.2, 1.26, 0]} s={[0.26, 0.06, 0.26]} c={STEEL_D} /><Cyl p={[-0.2, 1.3, 0]} s={[0.05, 0.09, 0.05]} c="#2a2630" ink={false} />
    <Hemi p={[0.2, 1.08, 0]} s={[0.34, -0.12, 0.34]} c={STEEL_D} />
    <Cyl p={[0.55, 0, 0.0]} s={[0.3, 0.6, 0.3]} c="#d0432f" />
  </>,
  steel_rack: () => { const out: React.ReactNode[] = [<Box key="b" s={[1.2, 1.8, 0.06]} p={[0, 0, -0.17]} c="#8a8a94" />];
    for (let k = 0; k < 3; k++) { out.push(<Box key={'s' + k} p={[0, 0.4 + k * 0.5, 0]} s={[1.2, 0.03, 0.36]} c={STEEL_D} ink={0.004} />);
      for (let i = 0; i < 5; i++) out.push(k === 1 ? <CylC key={`p${k}${i}`} p={[-0.45 + i * 0.22, 0.6 + k * 0.5 - 0.06, -0.05]} s={[0.2, 0.02, 0.2]} r={[Math.PI / 2.3, 0, 0]} c={STEEL} ink={0.003} />
        : <Cyl key={`g${k}${i}`} p={[-0.45 + i * 0.22, 0.43 + k * 0.5, 0]} s={[0.12, k === 0 ? 0.28 : 0.16, 0.12]} c={STEEL} ink={0.003} />); }
    return <>{out}</>; },
  matka: () => <><Cyl s={[0.05, 0.55, 0.05]} p={[-0.18, 0, 0]} c="#2a2630" ink={false} /><Cyl s={[0.05, 0.55, 0.05]} p={[0.18, 0, 0]} c="#2a2630" ink={false} />
    <CylC p={[0, 0.55, 0]} s={[0.46, 0.03, 0.46]} c="#2a2630" ink={false} /><Sph p={[0, 0.78, 0]} s={[0.5, 0.48, 0.5]} c="#b8653a" /><Cyl p={[0, 0.98, 0]} s={[0.22, 0.08, 0.22]} c="#a0552e" />
    <CylC p={[0, 0.82, 0]} s={[0.51, 0.03, 0.51]} c="#8a4224" ink={false} /></>,
  // ---------------- shops / offices / school / clinic ----------------
  sweets_counter: (t) => { const r = R(t.seed ?? 11), cs = ['#f2c23a', '#ef8a2a', '#f4f1ea', '#e07a9a', '#5aa04a', '#c0643a'], out: React.ReactNode[] = [];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) { const c = cs[Math.floor(r() * cs.length)], x = -0.85 + i * 0.34, y = 0.35 + row * 0.38;
      out.push(<Box key={`t${row}${i}`} p={[x, y, 0.02]} s={[0.3, 0.03, 0.5]} c={STEEL} ink={0.003} />);
      for (let k = 0; k < 4; k++) out.push(<Sph key={`m${row}${i}${k}`} p={[x - 0.08 + (k % 2) * 0.16, y + 0.06, -0.08 + Math.floor(k / 2) * 0.17]} s={[0.1, 0.07, 0.1]} c={c} ink={0.003} />); }
    return <><Box s={[2.2, 0.3, 0.8]} c="#7a4a2a" /><Box p={[0, 1.1, 0]} s={[2.25, 0.06, 0.85]} c="#c9a26a" />
      {out}<BoxC p={[0, 0.7, 0.41]} s={[2.2, 0.8, 0.02]} c="#cfe8f0" ink={0.004} />
      {[-1.1, 1.1].map((x) => <Box key={x} p={[x, 0.3, 0]} s={[0.04, 0.8, 0.8]} c="#7a4a2a" ink={false} />)}
      <Label text={t.label} p={[0, 0.15, 0.41]} w={1.2} h={0.22} bg="#d0432f" fg="#f6e7b4" /></>; },
  kadhai: (t) => <><Cyl s={[0.6, 0.6, 0.6]} c="#3a3a44" /><Hemi p={[0, 0.9, 0]} s={[0.9, -0.3, 0.9]} c="#2a2630" />
    <CylC p={[0, 0.84, 0]} s={[0.82, 0.02, 0.82]} c="#e9a43a" ink={false} />{[-0.46, 0.46].map((x) => <Torus key={x} p={[x, 0.9, 0]} s={[0.12, 0.12, 0.3]} r={[0, Math.PI / 2, 0]} c="#2a2630" />)}
    <pointLight position={[0, 0.5, 0.4]} intensity={(t.glow ?? 1) * 2.5} distance={2.5} color="#ff8a3a" /></>,
  file_stack: (t) => { const r = R(t.seed ?? 4), out: React.ReactNode[] = [];
    for (let s = 0; s < 3; s++) { let y = 0; const n = 4 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const h = 0.08 + r() * 0.05; out.push(<BoxC key={`${s}-${i}`} p={[-0.2 + s * 0.2 + (r() - 0.5) * 0.03, y + h / 2, (r() - 0.5) * 0.04]} s={[0.22, h, 0.32]} r={[0, (r() - 0.5) * 0.3, 0]} c={r() < 0.5 ? '#e8d8a8' : '#c9a26a'} ink={0.003} />); y += h; }
      out.push(<BoxC key={'tape' + s} p={[-0.2 + s * 0.2, y / 2, 0.165]} s={[0.02, y, 0.01]} c="#d0432f" ink={false} />); }
    return <>{out}</>; },
  blackboard: (t) => <>
    <BoxC p={[0, 0, 0]} s={[2.7, 1.45, 0.08]} c="#7a4a2a" />
    <Card p={[0, 0, 0.045]} w={2.55} h={1.3} tex={canvasTex(`bb:${t.label}`, 512, 260, (g) => { g.fillStyle = '#2d4a3a'; g.fillRect(0, 0, 512, 260);
      g.strokeStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(Math.random() * 512, Math.random() * 260); g.lineTo(Math.random() * 512, Math.random() * 260); g.stroke(); }
      g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 44px "Poppins", sans-serif';
      const words = (t.label ?? 'A + B = ?').split(' '), lines: string[] = []; let cur = '';
      for (const w of words) { if (g.measureText(cur + ' ' + w).width > 470 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur);
      lines.slice(0, 3).forEach((l, i, a) => g.fillText(l, 256, 130 + (i - (a.length - 1) / 2) * 56)); })} />
    <BoxC p={[0, -0.72, 0.1]} s={[2.5, 0.04, 0.12]} c="#7a4a2a" /><BoxC p={[0.6, -0.68, 0.12]} s={[0.12, 0.03, 0.03]} c="#f4f1ea" ink={false} />
  </>,
  school_bench: (t) => { const c = col(t.color, '#8a5a32');
    return <><Box p={[0, 0.68, 0.12]} s={[1.4, 0.05, 0.42]} c={c} /><Box p={[0, 0.4, 0.3]} s={[1.4, 0.3, 0.05]} c={shade(c, 0.85)} />
      <Box p={[0, 0.4, -0.3]} s={[1.4, 0.05, 0.32]} c={c} />
      {[-0.65, 0.65].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.06, 0.7, 0.75]} c="#3a3a44" />)}
      <BoxC p={[-0.3, 0.73, 0.15]} s={[0.24, 0.03, 0.32]} c="#f4f1ea" ink={0.003} /><BoxC p={[0.3, 0.74, 0.1]} s={[0.26, 0.05, 0.2]} c="#3a78c0" ink={0.003} /></>; },
  hospital_bed: (t) => { const c = col(t.color, '#7ab8e0');
    return <><Box p={[0, 0.25, 0]} s={[1.0, 0.1, 2.0]} r={[0, 0, 0]} c="#e8eaf0" /><Box p={[0, 0.35, 0]} s={[0.95, 0.18, 1.95]} c="#f4f1ea" />
      <Box p={[0, 0.53, 0.15]} s={[0.97, 0.12, 1.4]} c={c} /><BoxC p={[0, 0.6, -0.75]} s={[0.6, 0.14, 0.32]} c="#f8f8fa" ink={0.004} />
      <Box p={[0, 0.25, -1.0]} s={[1.0, 0.75, 0.05]} c="#c8ccd4" /><Box p={[0, 0.25, 1.0]} s={[1.0, 0.45, 0.05]} c="#c8ccd4" />
      {[[-0.45, -0.9], [0.45, -0.9], [-0.45, 0.9], [0.45, 0.9]].map(([x, z]) => <Cyl key={x + ',' + z} p={[x, 0, z]} s={[0.05, 0.25, 0.05]} c="#8a8a94" ink={false} />)}
      <Cyl p={[0.75, 0, -0.7]} s={[0.04, 1.8, 0.04]} c="#8a8a94" ink={false} /><BoxC p={[0.75, 1.55, -0.7]} s={[0.16, 0.24, 0.06]} c="#cfe8f0" ink={0.003} /></>; },
  // ---------------- English rooms ----------------
  fridge: (t) => { const c = col(t.color, '#e8eef0');
    return <><Box s={[0.8, 1.8, 0.7]} c={c} /><BoxC p={[0, 1.22, 0.355]} s={[0.78, 0.012, 0.01]} c={shade(c, 0.7)} ink={false} />
      {[0.95, 1.45].map((y) => <BoxC key={y} p={[0.3, y, 0.37]} s={[0.04, 0.24, 0.04]} c={STEEL} ink={0.003} />)}
      <Card p={[-0.15, 0.8, 0.36]} w={0.18} h={0.22} tex={canvasTex('fridgenote', 32, 40, (g) => { g.fillStyle = '#f2c23a'; g.fillRect(0, 0, 32, 40); g.fillStyle = '#d0432f'; g.fillRect(4, 8, 24, 3); g.fillRect(4, 16, 18, 3); })} /></>; },
  kitchen_counter: (t) => { const c = col(t.color, '#3a78c0');
    return <><Box s={[2.4, 0.88, 0.65]} c={c} /><Box p={[0, 0.88, 0]} s={[2.45, 0.06, 0.7]} c="#f4f1ea" />
      {[-0.6, 0, 0.6].map((x) => <BoxC key={x} p={[x, 0.45, 0.33]} s={[0.55, 0.7, 0.02]} c={shade(c, 1.12)} ink={0.004} />)}
      <BoxC p={[0.65, 0.92, 0.0]} s={[0.55, 0.04, 0.4]} c={STEEL_D} ink={0.003} /><Cyl p={[0.65, 0.94, -0.22]} s={[0.04, 0.3, 0.04]} c={STEEL} ink={false} />
      <BoxC p={[0, 1.55, -0.33]} s={[2.4, 1.2, 0.03]} c="#f4f1ea" ink={0.004} />
      <Card p={[0, 1.55, -0.31]} w={2.35} h={1.15} tex={canvasTex('tiles_bs', 256, 128, (g) => { g.fillStyle = '#e8f0f0'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#a8c0c8'; g.lineWidth = 2; for (let x = 0; x <= 256; x += 21) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } for (let y = 0; y <= 128; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } })} />
      <Cyl p={[-0.7, 0.91, 0]} s={[0.22, 0.25, 0.22]} c="#d0432f" /><Sph p={[-0.2, 0.98, 0.05]} s={[0.18, 0.14, 0.18]} c="#f2c23a" /></>; },
  bookshelf: (t) => { const r = R(t.seed ?? 6), cs = ['#d0432f', '#3a78c0', '#f2c23a', '#5aa04a', '#7a4aa0', '#f4f1ea', '#2f8a86'], out: React.ReactNode[] = [<Box key="b" s={[1.4, 2.0, 0.38]} c="#6a4426" />];
    for (let k = 0; k < 4; k++) { let x = -0.6; out.push(<Box key={'s' + k} p={[0, 0.08 + k * 0.48, 0.02]} s={[1.3, 0.03, 0.36]} c="#8a5a32" ink={0.003} />);
      while (x < 0.58) { const w = 0.05 + r() * 0.05, h = 0.28 + r() * 0.12; out.push(<Box key={`k${k}${x}`} p={[x + w / 2, 0.11 + k * 0.48, 0.04]} s={[w, h, 0.28]} c={cs[Math.floor(r() * cs.length)]} ink={0.002} />); x += w + 0.008; } }
    return <>{out}</>; },
  bar_counter: (t) => { const c = col(t.color, '#d0432f');
    return <><Box s={[3.5, 1.0, 0.7]} c={c} /><Box p={[0, 1.0, 0]} s={[3.6, 0.06, 0.8]} c="#f4f1ea" />
      <BoxC p={[0, 0.5, 0.36]} s={[3.5, 0.08, 0.02]} c={STEEL} ink={false} />
      {[-1.2, -0.4, 0.4, 1.2].map((x) => <group key={x} position={[x, 0, 0.7]}><Cyl s={[0.06, 0.65, 0.06]} c={STEEL_D} ink={false} /><Cyl p={[0, 0.65, 0]} s={[0.4, 0.1, 0.4]} c={c} /></group>)}
      <Hemi p={[-1.0, 1.06, 0]} s={[0.4, 0.3, 0.4]} c="#cfe8f0" /><Cyl p={[-1.0, 1.06, 0]} s={[0.32, 0.06, 0.32]} c="#e9b64a" />
      <Cyl p={[1.1, 1.06, 0]} s={[0.12, 0.25, 0.12]} c="#f2c23a" /><Cyl p={[1.3, 1.06, 0]} s={[0.12, 0.25, 0.12]} c="#d0432f" /></>; },
  diner_booth: (t) => { const c = col(t.color, '#d0432f');
    return <><Box p={[0, 0, -0.55]} s={[1.6, 0.45, 0.5]} c={c} /><Box p={[0, 0.45, -0.75]} s={[1.6, 0.75, 0.15]} c={c} />
      <Box p={[0, 0, 0.55]} s={[1.6, 0.45, 0.5]} c={c} /><Box p={[0, 0.45, 0.75]} s={[1.6, 0.75, 0.15]} c={c} />
      <Cyl p={[0, 0, 0]} s={[0.1, 0.72, 0.1]} c={STEEL_D} ink={false} /><Box p={[0, 0.72, 0]} s={[1.3, 0.05, 0.7]} c="#f4f1ea" />
      <Cyl p={[-0.3, 0.77, 0]} s={[0.1, 0.18, 0.1]} c="#f2c23a" /><CylC p={[0.25, 0.78, 0.05]} s={[0.28, 0.02, 0.28]} c="#f4f1ea" ink={0.003} /></>; },
};
void THREE;
