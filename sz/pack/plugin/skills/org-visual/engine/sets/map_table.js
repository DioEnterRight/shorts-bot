// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/map_table.js: a big RELIEF MAP TABLE of East and South-East Asia (an explainer prop for a newsroom, a war room, a planning office).
// Units: metres, Y up; the table top runs along X, north of the map = −Z. Size mapW × mapD = 3.4 × 2.3 m, height 0.92 m (o.W / o.D / o.H).
// Map: hand-entered country outlines (lon/lat, equirectangular, 72…163° E, 11.5° S…45.5° N); countries are raised tiles with a bevel and a dark joint,
// mountain plateaus as extra layers, mountain ranges and volcano cones (snow on the high ones), printed rivers, lakes, railways, towns, province lines;
// the sea is a matte blue surface with painted coastal lines, a graticule, the equator and tropic, wavelets, painted islets and a compass rose.
// Labels are printed on the surface (o.labels: 'all' = countries, seas and capitals, 'seas' = seas and oceans only, 'none'). City pins mark the capitals.
// Table: oak top, walnut frame with brass corners, a plan chest with 16 drawers; props on the table: a coffee mug, newspaper copies, a loupe, pencils,
// sticky notes, a ruler, coloured pins, a brass name plate (o.plaque). A ceiling spotlight above the table (o.spot, default true, soft shadow).
// Highlight (optional): o.highlight = a country code of COUNTRIES (e.g. 'TH', 'VN', 'JP') draws a red dashed outline around that country, growing from
//   o.highlightFrom = [lon, lat] (default: its first outline point) in both directions; set({ border: 0…1 }) (0 hidden, 1 closed; the film used 0.9 s).
// build(ctx, o) → { group, cams, spots, lights: { key }, toWorld(lon, lat, h), set({ border }), update(t) }
//   o.origin [x, y, z] = centre of the table on the floor (default MAP_TABLE_ORIGIN, a far spot), o.rot (Y rotation), o.paper (name on the copies, fictional).
//   cams { name: [x, y, z, tx, ty, tz, fov] } (world): room, overview, islands, coast. spots: 5 places around the table { pos, yaw } (facing its centre).
// Light: any interior state (the newsroom uses news_day inside: sets/news_kit.js); the spotlight adds the key on the map.
// Example: const t = await build(ctx, { origin: news.toWorld(4, 7, 45).toArray(), rot: news.rot, highlight: 'VN' }); t.set({ border: 1 });
// Demo: ?m=sets/map_table: the table in the newsroom of sets/news.js, 4 views (?view=, ?labels=, ?hl=<code>).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MAP_TABLE_ORIGIN = [0, 0, -5600];

// ── map window and projection: x = (lon − LONC)·KX, z = −(lat − LATC)·KZ (KX/KZ ≈ cos 19°) ─
const LON0 = 72, LON1 = 163, LAT0 = -11.5, LAT1 = 45.5, LONC = (LON0 + LON1) / 2, LATC = (LAT0 + LAT1) / 2;

// ── geography (lon, lat). Shared borders are entered once and used by both neighbours (R = reversed), so the tiles fit each other ─
const S = (...a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const R = s => s.slice().reverse();
const J = (...segs) => { const o = []; for (const s of segs) for (const p of s) { const q = o[o.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 1e-6 || Math.abs(q[1] - p[1]) > 1e-6) o.push(p); }
  const a = o[0], b = o[o.length - 1]; if (o.length > 1 && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) o.pop(); return o; };
// China and its neighbours
const CN_CA = S(82.6,45.5, 82.4,45.2, 81.4,45.2, 80.1,44.85, 80.4,44.1, 80.8,43.2, 80.3,42.9, 80.25,42.2, 79.6,42.0, 78.4,41.4, 76.9,41.05, 76.0,40.4, 74.9,40.45, 73.9,39.75, 73.6,39.4, 73.8,38.9, 74.8,38.5, 74.9,37.6, 75.1,37.3);
const CN_PK = S(75.1,37.3, 75.9,36.6, 76.8,35.7, 77.8,35.5);
const CN_INW = S(77.8,35.5, 78.2,35.3, 78.9,34.3, 79.3,33.0, 78.6,32.6, 78.8,32.1, 79.1,31.4, 80.3,30.8, 80.9,30.3);
const CN_NP = S(80.9,30.3, 81.6,30.4, 82.1,30.1, 83.3,29.5, 84.2,28.85, 85.1,28.6, 85.8,28.25, 86.5,27.95, 87.3,27.9, 88.1,27.88);
const CN_SK = S(88.1,27.88, 88.8,28.0, 88.95,27.45);
const CN_BT = S(88.95,27.45, 89.4,28.0, 89.9,28.25, 90.5,28.05, 91.2,28.05, 91.65,27.8);
const CN_INE = S(91.65,27.8, 92.5,27.85, 93.3,28.6, 94.3,29.25, 95.4,29.05, 96.1,29.4, 96.6,28.9, 97.35,28.2);
const CN_MM = S(97.35,28.2, 98.1,28.2, 98.65,27.55, 98.7,26.5, 98.2,25.6, 97.75,25.2, 97.55,24.75, 97.75,23.9, 98.7,23.95, 98.9,23.2, 99.5,22.9, 99.25,22.1, 99.95,21.85, 100.2,21.45, 100.7,21.3, 101.15,21.15);
const CN_LA = S(101.15,21.15, 101.75,21.15, 101.8,21.8, 102.15,22.4);
const CN_VN = S(102.15,22.4, 102.5,22.75, 103.3,22.8, 104.0,22.5, 104.8,23.1, 105.3,23.3, 105.9,22.95, 106.7,22.85, 106.65,22.35, 107.3,21.95, 108.0,21.55);
const CN_MN = S(90.9,45.5, 90.85,45.2, 91.6,45.05, 93.5,44.95, 94.7,44.35, 95.4,44.25, 96.4,42.75, 97.2,42.8, 99.5,42.55, 100.8,42.65, 101.8,42.5, 103.4,41.9, 104.9,41.6, 106.1,42.1, 107.5,42.45, 109.3,42.45, 110.4,42.75, 111.4,43.4, 111.95,43.75, 112.6,44.75, 113.6,44.75, 114.5,45.35, 115.0,45.5);
const CN_RU = S(133.1,45.5, 132.9,45.05, 132.0,45.25, 131.45,44.95, 131.1,44.7, 131.3,44.0, 131.0,43.5, 131.2,42.9, 130.65,42.42);
const CN_KP = S(130.65,42.42, 130.25,42.75, 129.9,42.95, 129.45,42.45, 128.9,42.05, 128.1,41.95, 127.4,41.45, 126.6,41.65, 126.0,40.95, 125.0,40.45, 124.35,40.0);
const CN_COAST = S(124.35,40.0, 123.5,39.75, 122.6,39.35, 121.65,38.95, 121.15,38.75, 121.45,39.3, 121.6,39.8, 122.15,40.45, 122.2,40.7, 121.6,40.9, 121.0,40.8, 120.4,40.3, 119.6,39.9, 119.0,39.2, 118.2,39.1, 117.75,38.95, 117.55,38.6, 117.9,38.25, 118.6,38.1, 119.15,37.75, 119.05,37.3, 119.6,37.15, 120.3,37.6, 120.8,37.8, 121.4,37.55, 122.15,37.5, 122.65,37.35, 122.45,36.9, 121.5,36.75, 120.75,36.45, 120.3,36.0, 119.65,35.6, 119.4,35.1, 119.3,34.6, 120.25,34.3, 120.45,33.6, 120.9,32.6, 121.4,32.15, 121.9,31.75, 121.95,31.1, 121.3,30.7, 120.9,30.35, 121.55,30.0, 122.0,29.75, 121.7,29.0, 121.45,28.4, 120.9,27.9, 120.4,27.2, 119.9,26.65, 119.65,26.0, 119.4,25.55, 119.0,25.1, 118.6,24.6, 118.1,24.45, 117.6,23.85, 116.95,23.4, 116.5,22.95, 115.6,22.75, 114.9,22.6, 114.3,22.3, 113.65,22.65, 113.5,22.2, 113.0,22.0, 112.3,21.75, 111.5,21.5, 110.65,21.25, 110.4,20.6, 110.25,20.25, 109.9,20.4, 109.75,21.0, 109.65,21.5, 109.1,21.45, 108.5,21.65, 108.0,21.55);
// India, Pakistan, Central Asia, Nepal, Bhutan, Bangladesh
const IN_PK = S(72.0,28.0, 72.9,28.9, 73.4,29.95, 74.0,30.4, 74.55,31.1, 74.6,31.9, 74.6,32.6, 74.0,33.3, 74.3,34.1, 75.7,34.5, 76.8,34.9, 77.8,35.5);
const IN_NP = S(80.9,30.3, 80.25,29.6, 80.05,28.8, 81.0,28.4, 82.0,27.75, 83.3,27.35, 84.6,27.0, 85.6,26.85, 86.8,26.45, 87.8,26.4, 88.15,26.6, 88.1,27.88);
const IN_BT = S(88.95,27.45, 88.75,27.1, 89.1,26.8, 90.4,26.85, 91.6,26.85, 92.1,27.3, 91.65,27.8);
const IN_MM = S(97.35,28.2, 97.0,27.7, 96.2,27.3, 95.2,26.6, 95.15,26.0, 94.6,25.2, 94.1,23.9, 93.4,23.95, 93.2,23.0, 93.0,22.2, 92.6,21.95);
const IN_BD = S(92.6,21.95, 92.3,22.8, 92.0,23.6, 91.4,23.1, 91.2,23.6, 91.9,24.2, 92.4,24.9, 92.0,25.2, 90.5,25.2, 89.8,25.3, 89.85,26.0, 89.0,26.25, 88.65,26.6, 88.25,26.15, 88.5,25.4, 88.1,24.95, 88.7,24.3, 88.75,23.4, 89.05,22.5, 89.05,21.7);
const IN_COAST = S(89.05,21.7, 88.2,21.6, 87.5,21.6, 86.9,21.0, 86.4,19.95, 85.2,19.4, 84.1,18.3, 83.0,17.6, 82.2,16.7, 81.2,15.95, 80.3,15.5, 80.1,14.0, 80.3,13.2, 79.9,11.8, 79.8,10.3, 79.2,10.2, 78.9,9.3, 78.2,8.9, 77.55,8.1, 76.9,8.6, 76.3,9.6, 75.8,11.1, 75.2,12.5, 74.7,13.6, 74.1,14.8, 73.7,15.8, 73.3,17.0, 72.95,18.5, 72.85,19.4, 72.75,20.5, 72.6,21.1, 72.0,21.3);
const CA_AF = S(75.1,37.3, 73.8,37.2, 72.0,37.1);
const BD_MM = S(92.6,21.95, 92.4,21.4, 92.3,20.7);
const BD_COAST = S(92.3,20.7, 92.0,21.2, 91.85,21.9, 91.6,22.6, 91.0,22.5, 90.6,22.6, 90.3,21.9, 89.6,21.85, 89.05,21.7);
// Indochina
const LA_MM = S(101.15,21.15, 100.6,20.8, 100.1,20.35);
const MM_TH = S(100.1,20.35, 99.5,20.15, 98.9,19.75, 98.2,19.7, 97.8,18.6, 97.4,18.5, 97.75,17.6, 98.6,16.3, 98.9,16.0, 98.55,15.1, 98.2,15.05, 99.1,13.9, 99.2,12.9, 99.45,11.8, 99.0,10.95, 98.75,10.4, 98.6,10.0);
const MM_COAST = S(98.6,10.0, 98.45,10.7, 98.7,11.9, 98.55,13.0, 98.15,13.9, 97.75,15.0, 97.6,16.2, 97.3,16.9, 96.9,17.2, 96.5,16.6, 95.7,15.8, 94.9,15.85, 94.3,16.1, 94.25,17.0, 94.5,18.3, 94.0,19.2, 93.6,19.8, 93.1,20.1, 92.7,20.4, 92.3,20.7);
const LA_TH = S(100.1,20.35, 100.5,20.15, 100.55,19.5, 101.25,19.6, 101.1,18.4, 101.15,17.5, 102.0,17.95, 102.7,17.85, 103.4,18.4, 104.0,17.9, 104.75,17.1, 104.8,16.0, 105.6,15.7, 105.5,14.8, 105.2,14.35);
const KH_TH = S(105.2,14.35, 104.3,14.4, 103.4,14.4, 102.9,14.2, 102.35,13.6, 102.6,12.7, 102.75,12.1, 102.9,11.65);
const TH_COAST_E = S(102.9,11.65, 102.3,12.2, 101.7,12.65, 101.0,12.65, 100.9,13.4, 100.6,13.5, 100.0,13.4, 99.95,12.6, 99.85,11.8, 99.2,10.5, 99.25,9.5, 99.85,9.25, 100.3,8.4, 100.45,7.3, 101.3,6.9, 102.1,6.2);
const MY_TH = S(102.1,6.2, 101.8,5.75, 101.15,5.65, 100.85,6.25, 100.15,6.45);
const TH_COAST_W = S(100.15,6.45, 99.7,6.9, 99.4,7.6, 98.95,8.2, 98.3,8.2, 98.25,9.0, 98.6,10.0);
const LA_VN = S(102.15,22.4, 102.6,21.7, 103.2,20.8, 104.1,20.95, 104.75,20.4, 104.4,19.65, 105.1,18.8, 105.55,18.3, 105.9,17.8, 106.2,17.25, 106.65,16.6, 107.2,16.1, 107.45,15.45, 107.55,14.7);
const KH_LA = S(107.55,14.7, 106.5,14.5, 106.0,13.95, 105.2,14.35);
const VN_COAST = S(108.0,21.55, 107.4,21.25, 106.75,20.75, 106.5,20.25, 106.0,19.9, 105.85,19.35, 105.75,18.7, 106.4,18.05, 106.6,17.45, 107.15,16.85, 107.6,16.45, 108.2,16.05, 108.8,15.4, 109.2,13.8, 109.45,12.85, 109.2,12.0, 109.0,11.35, 108.1,10.9, 107.1,10.35, 106.75,9.95, 106.2,9.4, 105.4,8.75, 104.75,8.6, 104.85,9.6, 104.85,10.1, 104.45,10.4);
const KH_VN = S(104.45,10.4, 105.1,10.95, 105.85,10.85, 106.15,11.3, 106.4,11.7, 107.0,12.0, 107.5,12.3, 107.55,13.5, 107.6,14.25, 107.55,14.7);
const KH_COAST = S(104.45,10.4, 104.1,10.55, 103.55,10.55, 103.15,10.95, 103.05,11.5, 102.9,11.65);
const MYP = S(102.1,6.2, 102.35,6.1, 102.8,5.75, 103.15,5.3, 103.45,4.6, 103.4,3.8, 103.45,2.9, 103.85,2.4, 104.3,1.6, 104.25,1.4, 103.75,1.55, 103.5,1.3, 103.0,1.85, 102.25,2.2, 101.8,2.5, 101.3,3.0, 100.85,3.8, 100.6,4.3, 100.35,5.4, 100.35,6.0, 100.15,6.45);
// Borneo, Indonesia
const MYB_ID = S(109.65,2.05, 110.6,0.9, 111.8,1.05, 112.6,1.5, 113.7,1.3, 114.6,1.9, 114.9,2.8, 115.6,3.5, 115.6,4.2, 116.4,4.35, 117.6,4.17);
const MY_BN = S(114.1,4.6, 114.3,4.25, 114.8,4.2, 115.15,4.55, 115.25,4.85);
const MYB_W = S(109.65,2.05, 109.95,1.75, 110.35,1.7, 111.0,1.6, 111.3,2.2, 111.6,2.85, 112.5,3.0, 113.0,3.2, 113.75,4.0, 114.05,4.55, 114.1,4.6);
const MYB_E = S(115.25,4.85, 115.4,5.3, 116.05,5.95, 116.55,6.6, 116.8,7.0, 117.25,6.55, 117.7,6.3, 118.1,5.85, 118.55,5.65, 119.25,5.2, 118.9,4.95, 118.35,4.95, 118.55,4.4, 117.9,4.25, 117.6,4.17);
const KA_COAST = S(117.6,4.17, 117.6,3.3, 117.85,2.0, 118.95,1.0, 117.9,0.4, 117.45,-0.5, 116.85,-1.25, 116.5,-2.4, 116.3,-3.5, 115.6,-3.9, 114.6,-4.15, 113.9,-3.5, 113.0,-3.2, 112.0,-3.5, 111.2,-3.05, 110.3,-2.95, 110.0,-1.85, 109.4,-0.7, 109.3,0.0, 108.9,0.9, 109.0,1.5, 109.65,2.05);
const SUMATRA = S(95.3,5.6, 96.2,5.25, 97.1,5.2, 97.9,4.6, 98.7,3.75, 99.6,3.1, 100.4,2.2, 101.3,1.7, 102.4,1.0, 103.3,0.5, 103.75,-0.6, 104.0,-1.0, 104.65,-2.0, 105.4,-2.5, 105.9,-3.7, 105.85,-4.6, 105.75,-5.85, 105.25,-5.85, 104.6,-5.95, 103.7,-4.9, 102.25,-3.8, 101.2,-2.6, 100.35,-0.95, 99.6,0.3, 98.8,1.75, 97.8,2.6, 96.1,4.15, 95.4,5.0);
const JAVA = S(105.9,-5.9, 106.8,-6.05, 107.6,-6.2, 108.55,-6.7, 109.5,-6.8, 110.4,-6.95, 110.9,-6.4, 111.4,-6.65, 112.0,-6.85, 112.75,-7.2, 113.5,-7.7, 114.4,-7.75, 114.4,-8.6, 113.0,-8.35, 111.0,-8.2, 110.3,-8.0, 109.0,-7.75, 107.5,-7.6, 106.4,-7.4, 105.2,-6.8);
const MADURA = S(112.7,-6.95, 113.5,-6.88, 114.1,-6.95, 114.0,-7.15, 113.0,-7.22, 112.75,-7.12);
const BANGKA = S(105.15,-1.6, 105.8,-1.5, 106.2,-1.95, 106.8,-2.9, 106.4,-3.05, 105.75,-2.35, 105.15,-2.05);
const BELITUNG = S(107.6,-2.6, 108.2,-2.6, 108.3,-3.05, 107.85,-3.25, 107.55,-3.0);
const BALI = S(114.5,-8.1, 115.2,-8.05, 115.7,-8.4, 115.2,-8.8, 114.6,-8.5);
const LOMBOK = S(115.85,-8.4, 116.3,-8.2, 116.7,-8.4, 116.55,-8.9, 116.0,-8.85);
const SUMBAWA = S(116.85,-8.6, 117.4,-8.3, 118.0,-8.15, 118.8,-8.3, 119.2,-8.6, 118.4,-8.8, 117.6,-9.0, 117.0,-9.05);
const FLORES = S(119.8,-8.6, 120.6,-8.25, 121.5,-8.5, 122.2,-8.4, 123.0,-8.3, 122.8,-8.6, 121.6,-8.9, 120.5,-8.85);
const SUMBA = S(118.9,-9.6, 119.7,-9.35, 120.8,-9.9, 120.4,-10.3, 119.4,-9.85);
const TIMOR_W = S(123.5,-10.3, 124.2,-9.5, 124.95,-9.0, 125.05,-9.3, 125.15,-9.5, 124.4,-10.15);
const TIMOR_E = S(124.95,-9.0, 125.5,-8.6, 126.5,-8.45, 127.3,-8.4, 126.7,-8.85, 125.9,-9.1, 125.15,-9.5, 125.05,-9.3);
const SULAWESI = S(125.2,1.6, 124.4,0.45, 123.0,0.45, 121.7,0.45, 120.6,0.5, 120.25,0.05, 121.0,-0.85, 122.4,-0.75, 123.45,-0.95, 122.6,-1.4, 121.7,-1.55, 121.35,-1.9, 122.3,-2.9, 122.8,-3.8, 123.2,-4.4, 122.7,-4.75, 122.0,-4.65, 121.5,-4.0, 121.0,-3.0, 120.8,-2.6, 120.4,-3.3, 120.3,-4.5, 120.45,-5.6, 119.6,-5.55, 119.4,-5.15, 119.6,-4.0, 118.9,-3.4, 118.9,-2.7, 119.3,-1.3, 119.85,-0.9, 119.75,0.1, 120.2,0.95, 121.0,1.15, 122.4,1.0, 123.6,0.9, 124.5,1.2);
const HALMAHERA = S(127.45,1.9, 127.95,2.1, 128.1,1.4, 128.7,1.3, 128.6,0.8, 128.0,0.6, 128.2,-0.3, 127.75,-0.65, 127.55,0.3, 127.45,1.1);
const SERAM = S(128.0,-3.0, 129.5,-2.8, 130.8,-3.1, 130.6,-3.5, 129.2,-3.4, 128.3,-3.45);
const BURU = S(126.0,-3.2, 126.6,-3.05, 127.25,-3.4, 126.9,-3.8, 126.2,-3.75);
const NG_W = S(141.0,-2.6, 140.7,-2.5, 139.0,-2.0, 137.8,-1.5, 136.6,-2.3, 135.5,-3.35, 134.9,-3.3, 134.3,-2.6, 134.2,-1.9, 134.1,-0.85, 133.4,-0.7, 132.3,-0.4, 131.25,-0.9, 130.95,-1.4, 131.8,-1.7, 132.8,-2.5, 132.3,-2.95, 133.0,-3.6, 133.7,-3.65, 134.6,-4.0, 136.0,-4.6, 137.6,-5.2, 138.0,-6.5, 138.9,-8.3, 140.4,-8.5, 141.0,-9.1);
const PNG = S(141.0,-2.6, 141.0,-9.1, 142.6,-9.3, 143.5,-8.3, 144.5,-7.6, 146.0,-8.1, 147.15,-9.45, 148.3,-10.1, 149.5,-10.4, 150.6,-10.6, 150.0,-10.0, 149.2,-9.0, 148.3,-8.3, 147.6,-7.6, 147.1,-7.0, 147.0,-6.75, 147.85,-6.6, 146.9,-5.95, 145.8,-5.2, 144.6,-3.8, 143.65,-3.55, 142.5,-3.3, 141.3,-2.7);
// Philippines, Taiwan, Hainan, Korea, Japan, Russia, Sri Lanka
const LUZON = S(120.6,18.5, 121.2,18.6, 122.25,18.5, 122.2,17.3, 122.5,16.5, 121.6,15.9, 121.55,15.3, 121.65,14.9, 122.0,14.1, 122.8,14.1, 123.3,13.8, 123.95,13.8, 124.2,13.0, 124.05,12.6, 123.6,12.7, 123.2,13.1, 122.6,13.3, 122.0,13.8, 121.5,13.65, 121.0,13.75, 120.65,14.2, 120.95,14.55, 120.6,14.45, 120.3,14.85, 119.95,15.35, 119.85,15.8, 120.25,16.15, 120.35,16.6, 120.45,17.6);
const MINDORO = S(120.3,13.5, 121.0,13.55, 121.5,13.15, 121.2,12.3, 120.9,12.2, 120.6,12.8);
const PALAWAN = S(117.2,8.35, 117.85,8.8, 118.45,9.4, 118.95,10.0, 119.45,10.6, 119.65,11.25, 119.35,11.4, 118.85,10.65, 118.25,9.95, 117.65,9.25, 117.15,8.65);
const PANAY = S(122.0,11.8, 122.6,11.55, 123.1,11.4, 122.6,10.65, 122.0,10.45, 121.95,11.0);
const NEGROS = S(123.0,10.95, 123.55,10.75, 123.3,9.75, 123.3,9.3, 123.1,9.05, 122.55,9.4, 122.4,10.2, 122.95,10.5);
const CEBU = S(123.95,11.25, 124.05,10.6, 123.95,10.3, 123.5,9.45, 123.35,9.65, 123.65,10.4, 123.85,11.0);
const BOHOL = S(123.8,10.05, 124.35,10.15, 124.6,9.9, 124.15,9.6, 123.8,9.65);
const LEYTE = S(124.3,11.55, 124.9,11.4, 125.05,10.8, 125.2,10.1, 124.8,10.05, 124.6,10.7, 124.35,11.0);
const SAMAR = S(124.2,12.55, 125.0,12.5, 125.6,12.25, 125.75,11.2, 125.0,11.25, 124.6,11.8);
const MINDANAO = S(122.0,6.9, 122.0,7.5, 122.8,8.1, 123.35,8.6, 123.85,8.5, 124.2,8.2, 124.65,8.5, 125.2,9.0, 125.5,9.8, 126.1,9.2, 126.6,7.5, 126.2,6.3, 125.75,7.0, 125.4,5.95, 124.6,5.95, 124.2,6.6, 124.25,7.2, 123.7,7.7, 123.0,7.45, 122.4,7.0);
const TAIWAN = S(121.0,25.1, 121.6,25.3, 121.95,25.0, 121.85,24.5, 121.5,23.5, 121.0,22.6, 120.85,21.95, 120.6,22.3, 120.25,22.6, 120.1,23.1, 120.15,23.7, 120.6,24.4, 120.9,24.9);
const HAINAN = S(108.65,19.1, 108.7,18.5, 109.5,18.2, 110.1,18.4, 110.6,18.9, 111.0,19.6, 110.7,20.05, 110.0,20.05, 109.3,19.9, 108.75,19.5);
const KP_COAST_E = S(130.65,42.42, 130.0,41.9, 129.7,41.2, 129.7,40.8, 128.6,40.1, 127.7,39.8, 127.5,39.3, 127.9,38.9, 128.35,38.6);
const KP_KR = S(128.35,38.6, 127.1,38.3, 126.7,37.95);
const KP_COAST_W = S(126.7,37.95, 126.0,37.7, 125.3,37.75, 124.7,38.1, 125.0,38.6, 125.2,38.9, 125.4,39.4, 124.8,39.6, 124.35,40.0);
const KR_COAST = S(128.35,38.6, 128.6,38.2, 129.05,37.6, 129.45,36.8, 129.45,36.0, 129.35,35.5, 129.0,35.1, 128.5,34.9, 127.8,34.7, 126.9,34.4, 126.3,34.5, 126.45,35.2, 126.7,36.0, 126.2,36.7, 126.75,37.3, 126.6,37.7, 126.7,37.95);
const KYUSHU = S(129.6,33.4, 130.4,33.95, 131.0,33.9, 131.7,33.6, 131.9,32.8, 131.4,31.6, 131.1,31.3, 130.7,31.0, 130.2,31.3, 130.2,32.1, 129.8,32.6, 129.7,33.1);
const SHIKOKU = S(132.0,33.3, 132.6,32.8, 133.0,32.8, 133.6,33.5, 134.2,33.3, 134.7,33.8, 134.5,34.2, 133.6,34.25, 132.9,34.05, 132.6,33.9);
const HONSHU = S(130.9,34.0, 131.5,34.4, 132.6,35.4, 133.5,35.5, 135.2,35.8, 136.0,35.7, 136.0,36.3, 136.8,37.2, 137.3,37.5, 137.2,36.85, 138.3,37.2, 139.2,38.1, 139.8,39.0, 140.0,39.9, 139.9,40.6, 140.3,41.25, 141.2,41.3, 141.4,40.6, 142.0,39.6, 141.6,38.4, 141.0,38.0, 141.0,37.0, 140.6,36.3, 140.85,35.7, 140.1,35.1, 139.85,34.95, 139.95,35.5, 139.7,35.55, 139.65,35.2, 139.2,35.25, 138.8,34.6, 138.2,34.6, 137.0,34.6, 136.8,34.3, 136.0,33.6, 135.8,33.45, 135.1,34.1, 135.4,34.6, 134.4,34.7, 133.4,34.5, 132.4,34.25, 131.9,33.98, 131.05,33.98);
const HOKKAIDO = S(140.0,41.45, 140.5,41.75, 141.2,41.8, 141.8,42.6, 143.3,42.0, 144.0,42.9, 145.5,43.3, 145.3,43.6, 144.9,44.1, 144.0,44.15, 143.0,44.5, 142.3,45.3, 141.9,45.45, 141.6,45.2, 141.6,44.3, 141.4,43.6, 140.4,43.3, 140.0,42.8, 140.3,42.3, 139.85,42.1);
const RU_COAST = S(137.3,45.5, 136.6,44.9, 135.7,44.0, 134.6,43.2, 133.2,42.75, 132.3,43.25, 131.9,43.05, 131.3,42.8, 130.65,42.42);
const SRILANKA = S(79.95,9.8, 80.3,9.6, 80.9,8.6, 81.35,8.1, 81.85,7.0, 81.7,6.4, 81.0,6.15, 80.2,5.95, 79.85,6.8, 79.8,7.8, 79.85,8.8);

// countries: tile colour (sRGB), height above the sea (m)
const COUNTRIES = {
  CN: { col: '#c8944d', h: .014, polys: [J([[82.6, 45.5]], CN_MN, CN_RU, CN_KP, CN_COAST, R(CN_VN), R(CN_LA), R(CN_MM), R(CN_INE), R(CN_BT), R(CN_SK), R(CN_NP), R(CN_INW), R(CN_PK), R(CN_CA)), HAINAN] },
  MN: { col: '#bfb393', h: .010, polys: [R(CN_MN)] },
  RU: { col: '#b7bba6', h: .010, polys: [J([[133.1, 45.5]], RU_COAST, R(CN_RU))] },
  CA: { col: '#c0b7a2', h: .010, polys: [J([[72.0, 45.5]], CN_CA, CA_AF)] },
  PK: { col: '#b7aa98', h: .010, polys: [J(R(CA_AF), CN_PK, R(IN_PK))] },
  IN: { col: '#cbb99d', h: .010, polys: [J(IN_PK, CN_INW, IN_NP, CN_SK, IN_BT, CN_INE, IN_MM, IN_BD, IN_COAST), SRILANKA] },
  NP: { col: '#bba68b', h: .010, polys: [J(CN_NP, R(IN_NP))] },
  BT: { col: '#c0a988', h: .010, polys: [J(CN_BT, R(IN_BT))] },
  BD: { col: '#b0bc98', h: .010, polys: [J(R(IN_BD), BD_MM, BD_COAST)] },
  MM: { col: '#a2b892', h: .010, polys: [J(CN_MM, LA_MM, MM_TH, MM_COAST, R(BD_MM), R(IN_MM))] },
  TH: { col: '#b9adc7', h: .010, polys: [J(LA_TH, KH_TH, TH_COAST_E, MY_TH, TH_COAST_W, R(MM_TH))] },
  LA: { col: '#cfc097', h: .010, polys: [J(CN_LA, LA_VN, KH_LA, R(LA_TH), R(LA_MM))] },
  VN: { col: '#aec493', h: .010, polys: [J(CN_VN, VN_COAST, KH_VN, R(LA_VN))] },
  KH: { col: '#d1b49c', h: .010, polys: [J(R(KH_LA), R(KH_VN), KH_COAST, R(KH_TH))] },
  MY: { col: '#6fae99', h: .010, polys: [J(R(MY_TH), MYP), J(MYB_W, MY_BN, MYB_E, R(MYB_ID))] },
  SIN: { col: '#d48a72', h: .010, polys: [S(103.62,1.33, 103.72,1.42, 103.9,1.43, 104.05,1.38, 103.98,1.29, 103.82,1.25, 103.66,1.26)] },
  BN: { col: '#c9ad8e', h: .010, polys: [J(MY_BN, S(114.65, 4.98))] },
  ID: { col: '#d9957d', h: .010, polys: [J(MYB_ID, KA_COAST), SUMATRA, JAVA, MADURA, BANGKA, BELITUNG, BALI, LOMBOK, SUMBAWA, FLORES, SUMBA, TIMOR_W, SULAWESI, HALMAHERA, SERAM, BURU, NG_W] },
  TL: { col: '#c2ab8b', h: .010, polys: [TIMOR_E] },
  PG: { col: '#b8bf9c', h: .010, polys: [PNG] },
  PH: { col: '#c9bb8e', h: .010, polys: [LUZON, MINDORO, PALAWAN, PANAY, NEGROS, CEBU, BOHOL, LEYTE, SAMAR, MINDANAO] },
  TW: { col: '#9bbccb', h: .010, polys: [TAIWAN] },
  KP: { col: '#bfac9f', h: .010, polys: [J(R(CN_KP), KP_COAST_E, KP_KR, KP_COAST_W)] },
  KR: { col: '#acc3a1', h: .010, polys: [J(R(KP_KR), KR_COAST)] },
  JP: { col: '#cbb1c6', h: .010, polys: [KYUSHU, SHIKOKU, HONSHU, HOKKAIDO] },
};
// plateaus: extra layers on a country tile (on = index of the layer below; k = lightening)
const RELIEF = [
  { c: 'CN', k: 1.07, dh: .006, poly: S(79.6,35.4, 84.0,35.9, 89.0,36.1, 93.5,36.4, 97.0,36.9, 100.5,37.2, 102.2,35.0, 103.0,33.0, 102.6,30.5, 101.4,28.3, 99.4,27.6, 98.9,28.1, 96.4,29.8, 94.5,29.7, 92.5,28.7, 91.0,28.6, 89.5,28.7, 88.0,28.4, 86.0,28.6, 84.0,29.3, 82.0,30.6, 80.6,31.2, 79.6,32.5, 79.6,34.3) },
  { c: 'CN', k: 1.14, dh: .006, on: 0, poly: S(80.9,31.6, 82.2,31.0, 84.2,29.75, 86.0,29.0, 88.0,28.75, 89.5,29.05, 91.0,28.95, 92.6,29.1, 94.5,30.05, 96.3,30.15, 96.3,30.65, 94.4,30.65, 92.5,29.6, 91.0,29.55, 89.5,29.6, 88.0,29.3, 86.0,29.5, 84.4,30.2, 82.4,31.4, 81.1,32.0) },
  { c: 'CN', k: 1.12, dh: .005, on: 0, poly: S(80.2,35.1, 84.0,35.55, 89.0,35.75, 93.5,36.05, 93.5,35.5, 89.0,35.2, 84.0,35.0, 80.2,34.55) },
  { c: 'CN', k: 1.08, dh: .006, poly: S(81.5,42.4, 83.0,42.6, 86.0,42.7, 88.5,42.9, 91.0,43.3, 94.0,43.2, 94.0,43.8, 91.0,43.9, 88.0,43.7, 85.0,43.7, 82.5,43.5, 81.5,43.05) },
  { c: 'TW', k: 1.1, dh: .005, poly: S(121.25,24.75, 121.6,24.4, 121.3,23.3, 120.95,22.5, 120.75,22.75, 120.75,23.6, 121.0,24.4) },
];
// mountain ranges (polyline lon/lat, step in degrees, peak height in m, snow)
const RANGES = [
  [S(80.5,31.3, 82.5,30.6, 84.5,29.65, 86.5,29.05, 88.5,28.95, 90.5,29.05, 92.5,29.3, 94.5,30.2, 96.0,30.35), .55, .015, 1],
  [S(80.6,35.0, 85.0,35.35, 90.0,35.55, 93.0,35.8), .9, .012, 1], [S(82.2,42.8, 86.0,43.15, 90.0,43.55, 93.5,43.5), .85, .011, 1],
  [S(98.9,29.0, 99.3,27.4, 100.2,25.8, 100.9,24.6), .7, .009, 0], [S(104.5,33.8, 108.0,33.85, 111.0,33.65), .9, .007, 0],
  [S(121.25,24.2, 120.95,22.9), .45, .009, 1], [S(136.9,35.4, 138.0,36.3, 139.2,37.6, 140.4,39.4, 140.7,40.4), .55, .009, 1], [S(128.3,38.3, 128.85,36.8), .5, .006, 0],
  [S(116.5,5.9, 115.6,3.9, 114.5,2.4, 113.0,1.5, 111.8,1.1), .65, .008, 0], [S(96.5,4.4, 98.5,2.6, 100.3,-0.2, 102.0,-2.7, 103.9,-4.7), .65, .008, 0],
  [S(107.6,-7.0, 109.2,-7.25, 110.4,-7.55, 111.5,-7.7, 112.6,-7.9, 114.0,-8.05), .75, .008, 0], [S(136.4,-3.9, 138.5,-4.2, 141.0,-5.0, 143.5,-5.8, 145.6,-6.3), .6, .009, 1],
  [S(121.0,17.6, 120.9,16.2), .45, .006, 0], [S(124.4,7.8, 125.2,7.4), .5, .006, 0], [S(104.6,19.0, 106.3,17.0, 107.6,14.9), .7, .006, 0], [S(93.9,22.6, 93.5,20.6), .6, .006, 0],
  [S(73.9,16.4, 74.9,13.2, 76.6,10.0), .7, .005, 0], [S(120.0,-2.2, 121.2,-1.3, 122.0,-3.2), .6, .006, 0], [S(91.5,44.9, 94.0,44.6), .8, .007, 0], [S(97.6,27.4, 96.5,25.6, 95.2,24.0), .7, .006, 0],
];
// rivers (printed on the land) and lakes
const RIVERS = [
  S(91.5,33.6, 93.5,33.2, 96.0,33.0, 97.6,32.0, 99.0,29.6, 99.6,27.8, 100.3,26.6, 101.6,26.4, 103.0,26.6, 104.6,28.8, 106.5,29.6, 108.4,30.6, 110.0,31.0, 111.3,30.7, 112.6,29.6, 114.3,30.6, 116.0,29.8, 117.6,30.6, 118.8,32.0, 120.2,32.0, 121.8,31.4),
  S(95.8,35.0, 98.0,34.6, 100.5,35.5, 102.5,35.9, 103.8,36.1, 105.2,37.5, 106.3,39.2, 107.0,40.5, 109.5,40.6, 111.2,40.2, 110.6,38.0, 110.4,35.6, 111.5,34.8, 113.6,34.85, 115.5,35.6, 116.8,36.6, 118.2,37.5, 119.05,37.75),
  S(94.0,33.4, 96.6,31.4, 98.7,29.2, 99.2,27.0, 99.9,24.2, 100.4,22.0, 101.0,20.4, 101.8,19.9, 102.3,18.4, 102.6,17.95, 104.0,17.6, 104.7,16.6, 105.8,15.2, 105.9,13.6, 104.9,11.6, 105.8,10.6, 106.5,9.8),
  S(97.6,26.5, 97.4,24.8, 96.4,23.4, 96.0,21.9, 95.4,20.0, 95.2,18.4, 95.4,17.2, 95.3,16.2),
  S(78.6,30.8, 78.2,29.8, 80.3,27.0, 81.9,25.4, 83.0,25.3, 85.2,25.6, 87.3,25.3, 88.1,24.4, 89.8,23.6, 90.6,22.7),
  S(82.5,30.3, 85.0,29.4, 88.0,29.2, 91.0,29.3, 94.0,29.3, 95.3,28.6, 95.4,27.8, 93.5,26.7, 91.6,26.2, 90.0,25.9, 89.7,24.6, 89.8,23.6),
  S(104.4,24.6, 106.6,23.4, 108.4,23.2, 110.4,23.4, 112.3,23.3, 113.3,23.1),
  S(102.6,23.2, 103.9,22.5, 105.2,21.4, 105.85,21.05, 106.6,20.3),
  S(100.1,17.2, 100.1,15.7, 100.5,14.4, 100.55,13.6),
  S(109.3,-0.1, 110.5,0.0, 111.5,0.2, 112.6,0.7, 113.6,0.9),
  S(114.6,-3.3, 114.8,-2.0, 114.9,-0.8),
  S(123.5,42.0, 124.3,43.6, 125.6,44.6, 126.5,45.4),
];
const PROV = [S(80.0,36.0, 86.0,36.4, 92.0,36.8, 95.5,36.3), S(89.5,34.0, 94.0,33.6, 97.5,33.2, 99.0,32.4), S(98.6,28.4, 99.2,30.5, 98.6,33.0), S(97.0,42.6, 100.0,41.0, 104.0,39.5, 107.0,39.2, 111.0,40.6, 114.0,41.8, 118.0,42.2, 120.5,41.0, 123.8,43.5, 126.0,45.0),
  S(101.8,26.3, 103.2,27.6, 104.6,28.4, 106.2,28.0, 108.6,28.6), S(104.5,24.5, 106.2,24.9, 108.6,25.3, 111.3,25.2, 114.2,24.6, 116.5,24.8), S(108.8,28.6, 110.4,31.3, 109.2,33.0, 108.8,35.0, 110.3,36.8),
  S(111.0,33.6, 113.8,32.2, 116.2,31.4, 118.8,30.2, 120.3,29.6), S(114.2,24.6, 115.4,26.8, 116.5,28.5, 118.0,29.2), S(112.8,36.0, 114.7,36.4, 115.5,38.6, 116.8,40.4)];
// railways (printed dashed lines) and smaller towns (printed dots)
const RAILS = [S(116.4,39.9, 117.2,36.7, 118.8,32.0, 121.47,31.23), S(116.4,39.9, 114.5,38.0, 113.6,34.8, 114.3,30.6, 113.0,28.2, 113.3,23.1, 114.06,22.54), S(121.47,31.23, 120.2,30.25, 119.3,26.1, 118.1,24.5, 116.7,23.4, 114.06,22.54),
  S(103.8,36.1, 108.9,34.3, 113.6,34.8), S(104.1,30.7, 106.5,29.6, 111.3,30.7, 114.3,30.6), S(102.7,25.0, 108.3,22.8, 113.3,23.1), S(87.6,43.8, 94.7,40.1, 98.5,39.7, 103.8,36.1), S(91.1,29.65, 94.9,36.4, 101.8,36.6, 103.8,36.1),
  S(125.3,43.9, 123.4,41.8, 119.6,39.9, 116.4,39.9), S(105.85,21.03, 105.7,18.7, 107.6,16.45, 108.2,16.05, 109.2,13.8, 106.7,10.8), S(100.5,13.75, 99.85,9.4, 100.47,7.0, 101.69,3.14, 103.85,1.6),
  S(77.2,28.6, 80.9,26.85, 85.1,25.6, 88.36,22.57), S(127.0,37.55, 129.0,35.1), S(139.7,35.68, 136.9,35.18, 135.5,34.7, 132.45,34.4, 130.9,33.9), S(106.85,-6.2, 110.4,-7.0, 112.75,-7.25), S(104.1,30.7, 102.7,25.0), S(108.9,34.3, 104.1,30.7)];
const TOWNS = [[113.26,23.13], [114.3,30.6], [106.5,29.6], [104.1,30.7], [108.9,34.3], [103.8,36.1], [87.6,43.8], [91.1,29.65], [102.7,25.0], [123.4,41.8], [125.3,43.9], [117.2,39.1], [120.2,30.25], [118.8,32.0], [113.6,34.8], [119.3,26.1], [118.1,24.5], [108.3,22.8], [112.9,28.2],
  [106.7,10.8], [88.36,22.57], [72.88,19.08], [80.27,13.08], [90.4,23.8], [96.15,16.8], [135.5,34.7], [129.0,35.1], [125.75,39.03], [112.75,-7.25], [98.67,3.59], [125.6,7.07], [123.9,10.3], [101.69,3.14], [110.4,-7.0], [77.6,12.97], [85.3,27.7], [94.9,36.4], [99.0,40.1]];
const LAKES = [[100.2, 36.9, .6, .35], [104.0, 12.9, .5, .25], [116.3, 29.05, .22, .4], [112.85, 29.3, .3, .2], [120.2, 31.2, .2, .2], [132.4, 44.95, .3, .22], [98.9, 2.6, .25, .14], [136.1, 35.25, .08, .2]];
// small islands only painted on the sea (lon, lat, rx, ry in degrees)
const ISLETS = [[127.9, 26.5, .3, .12], [129.4, 28.3, .25, .12], [125.3, 24.8, .15, .08], [124.2, 24.4, .2, .1], [126.55, 33.38, .32, .16], [129.3, 34.4, .1, .22], [92.75, 12.5, .12, .55], [92.6, 11.4, .1, .25], [93.8, 7.4, .12, .3], [108.2, 3.95, .25, .2], [106.25, 3.2, .12, .1], [144.8, 13.45, .1, .14], [145.7, 15.15, .07, .1], [142.2, 27.1, .07, .12], [134.5, 7.5, .14, .3], [105.7, -10.45, .12, .08], [113.0, 15.8, .05, .05], [112.6, 16.5, .06, .05], [114.3, 10.4, .05, .04], [115.8, 9.8, .05, .04], [121.6, 1.3, .08, .08], [120.55, -6.4, .22, .1], [131.6, -7.4, .3, .55], [134.5, -6.1, .25, .55], [132.7, -5.6, .18, .3], [138.9, 34.1, .05, .2], [139.5, 33.1, .05, .06], [107.0, 10.4, .03, .03], [124.4, 20.4, .08, .1], [122.0, 21.0, .05, .05], [118.7, 4.5, .08, .05]];
// cities with pins: [name, lon, lat, country, capital, label side]
const CITIES = [['BEIJING', 116.4, 39.9, 'CN', 1, 1], ['SHANGHAI', 121.47, 31.23, 'CN', 0, -1], ['SHENZHEN', 114.06, 22.54, 'CN', 0, 1], ['HANOI', 105.85, 21.03, 'VN', 1, -1],
  ['BANGKOK', 100.5, 13.75, 'TH', 1, -1], ['MANILA', 120.98, 14.6, 'PH', 1, 1], ['TAIPEI', 121.56, 25.03, 'TW', 1, 1], ['SEOUL', 127.0, 37.55, 'KR', 1, 1],
  ['TOKYO', 139.7, 35.68, 'JP', 1, 1], ['JAKARTA', 106.85, -6.2, 'ID', 1, -1], ['SINGAPORE', 103.85, 1.35, 'SIN', 1, 1], ['NEW DELHI', 77.2, 28.6, 'IN', 1, 1]];

export async function build(ctx, o = {}) {
  const { scene, util, U } = ctx, { clamp, lerp, sst, ease, easeOut, rng } = util, L = { PAL: MAP_PAL };
  const OR = o.origin || MAP_TABLE_ORIGIN, O = new THREE.Vector3(...OR), W = o.W || 3.4, D = o.D || 2.3, H = o.H || .92, labelsOpt = o.labels || 'all', paper = String(o.paper || 'THE DAILY LEDGER').toUpperCase();
  const RIM = .07, MW = W - 2 * RIM, MD = D - 2 * RIM;
  const KX = MW / (LON1 - LON0), KZ = MD / (LAT1 - LAT0);
  const SX = lon => (lon - LONC) * KX, SY = lat => (lat - LATC) * KZ;          // shape (x, y = north); world: z = −SY
  const SEA = H + .0015;                                                        // sea level (the top of the board is H)
  const group = new THREE.Group(); group.name = 'maptable'; group.position.set(O.x, O.y, O.z); group.rotation.y = o.rot || 0; scene.add(group);

  // font for the labels
  try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('map_table: CapFont did not load (core/Montserrat.ttf), using a fallback', e && e.message); }

  // ── materials ────────────────────────────────────────────────────────────────
  const mat = (col, rough = .7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, ...o });
  const M = {
    oak: mat(L.PAL.oak, .62), oakDark: mat(L.PAL.oakDark, .6), walnut: mat(L.PAL.walnut, .58), brass: mat('#b8914e', .45, .65), steel: mat(L.PAL.steel, .55, .3),
    alu: mat(L.PAL.alu, .45, .55), ink: mat('#26252b', .6), white: mat('#ece8df', .7), red: mat('#c4302a', .5), rubber: mat('#b3261f', .75), gold: mat('#d6aa45', .45, .8),
    paper: mat(L.PAL.paper, .85), dark: mat('#2c2e33', .6), plinth: mat('#3a2a1e', .7),
  };
  const shadow = (o, c = true, r = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = c; m.receiveShadow = r; } }); return o; };
  const box = (w, h, d, r, m, x = 0, y = 0, z = 0, parent = group) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * .999) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // ── drawing into canvases: lon/lat → px ──────────────────────────
  const CW = 4096, CH = Math.round(4096 * MD / MW);
  const cx = lon => (lon - LON0) / (LON1 - LON0) * CW, cy = lat => (LAT1 - lat) / (LAT1 - LAT0) * CH, PXM = CW / MW;   // px per metre
  const path = (g, poly) => { g.moveTo(cx(poly[0][0]), cy(poly[0][1])); for (let i = 1; i < poly.length; i++) g.lineTo(cx(poly[i][0]), cy(poly[i][1])); g.closePath(); };
  const allPolys = []; for (const k in COUNTRIES) for (const p of COUNTRIES[k].polys) allPolys.push(p);
  const smoothLine = (g, pts) => { g.moveTo(cx(pts[0][0]), cy(pts[0][1])); for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; g.quadraticCurveTo(cx(a[0]), cy(a[1]), (cx(a[0]) + cx(b[0])) / 2, (cy(a[1]) + cy(b[1])) / 2); } const e = pts[pts.length - 1]; g.lineTo(cx(e[0]), cy(e[1])); };

  // land colour: countries in their colours, soft painted blotches, rivers, lakes, a faint graticule
  const landTex = util.canvasTex(CW, CH, (g, w, h) => {
    g.fillStyle = '#c9bfae'; g.fillRect(0, 0, w, h);
    for (const k in COUNTRIES) { g.fillStyle = COUNTRIES[k].col; for (const p of COUNTRIES[k].polys) { g.beginPath(); path(g, p); g.fill(); } g.strokeStyle = COUNTRIES[k].col; g.lineWidth = 3; for (const p of COUNTRIES[k].polys) { g.beginPath(); path(g, p); g.stroke(); } }
    const r = rng(54);
    for (let i = 0; i < 2600; i++) {   // painted blotches: lighter and darker, soft (brush grain, not noise)
      const x = r() * w, y = r() * h, rad = 14 + r() * 70, dark = r() < .5, a = .035 + r() * .05;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, dark ? `rgba(70,45,20,${a})` : `rgba(255,250,235,${a * 1.2})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(60,40,20,.07)'; g.lineWidth = 2;
    for (let lo = 80; lo < LON1; lo += 10) { g.beginPath(); g.moveTo(cx(lo), 0); g.lineTo(cx(lo), h); g.stroke(); }
    for (let la = -10; la < LAT1; la += 10) { g.beginPath(); g.moveTo(0, cy(la)); g.lineTo(w, cy(la)); g.stroke(); }
    g.lineCap = g.lineJoin = 'round';
    for (const rv of RIVERS) { g.beginPath(); smoothLine(g, rv); g.strokeStyle = 'rgba(70,120,170,.9)'; g.lineWidth = 4.2; g.stroke(); g.strokeStyle = 'rgba(120,170,210,.8)'; g.lineWidth = 1.6; g.stroke(); }
    { const r2 = rng(17); g.lineCap = 'round';   // hachures: short strokes across the ridge of a range (engraved map)
      for (const [pts, , zParam] of RANGES) for (let i = 0; i < pts.length - 1; i++) { const x0 = cx(pts[i][0]), y0 = cy(pts[i][1]), x1 = cx(pts[i + 1][0]), y1 = cy(pts[i + 1][1]), L0 = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L0, ny = (x1 - x0) / L0;
        for (let d = 0; d < L0; d += 5.5) { const px = x0 + (x1 - x0) * d / L0, py = y0 + (y1 - y0) * d / L0;
          for (const sd of [-1, 1]) { const o = 4 + r2() * 6, l = (zParam * 2400) * (.35 + r2() * .65); g.strokeStyle = `rgba(70,46,24,${.16 + r2() * .16})`; g.lineWidth = 1.3 + r2() * .8; g.beginPath(); g.moveTo(px + nx * sd * o, py + ny * sd * o); g.lineTo(px + nx * sd * (o + l) + (r2() - .5) * 4, py + ny * sd * (o + l) + (r2() - .5) * 4); g.stroke(); } } } }
    g.setLineDash([10, 9]); g.strokeStyle = 'rgba(80,50,20,.28)'; g.lineWidth = 2.4;   // province lines (approximate, print only)
    for (const pl of PROV) { g.beginPath(); smoothLine(g, pl); g.stroke(); } g.setLineDash([]);
    for (const rl of RAILS) { g.beginPath(); smoothLine(g, rl); g.strokeStyle = 'rgba(40,32,26,.55)'; g.lineWidth = 3.4; g.stroke(); g.setLineDash([9, 9]); g.strokeStyle = 'rgba(245,238,225,.8)'; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]); }
    for (const [lo, la] of TOWNS) { g.beginPath(); g.arc(cx(lo), cy(la), 4.5, 0, 7); g.fillStyle = 'rgba(35,30,26,.8)'; g.fill(); g.beginPath(); g.arc(cx(lo), cy(la), 2, 0, 7); g.fillStyle = 'rgba(245,240,230,.9)'; g.fill(); }
    for (const [lo, la, rx, ry] of LAKES) { g.beginPath(); g.ellipse(cx(lo), cy(la), rx * CW / (LON1 - LON0), ry * CH / (LAT1 - LAT0), 0, 0, Math.PI * 2); g.fillStyle = '#6f9fca'; g.fill(); g.strokeStyle = 'rgba(40,80,120,.5)'; g.lineWidth = 2; g.stroke(); }
  });
  landTex.anisotropy = 8;

  // sea: depth (lighter shelf near the coast), coastal lines, graticule, wavelets, painted islets, compass rose; a dark joint under the land
  const seaTex = util.canvasTex(CW, CH, (g, w, h) => {
    g.fillStyle = '#4e7596'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.03)'); gr.addColorStop(1, 'rgba(0,20,60,.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 140; const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${r() < .5 ? '20,50,100' : '200,225,245'},${.025 + r() * .03})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    g.lineJoin = g.lineCap = 'round';
    // shelf: a blurred light band around the coasts
    g.save(); g.filter = 'blur(26px)'; g.strokeStyle = 'rgba(112,150,178,.55)'; g.lineWidth = 120; for (const p of allPolys) { g.beginPath(); path(g, p); g.stroke(); }
    g.strokeStyle = 'rgba(128,166,192,.55)'; g.lineWidth = 50; for (const p of allPolys) { g.beginPath(); path(g, p); g.stroke(); } g.restore();
    // coastal lines (as on old maps): rings at a distance d from the coast
    const lay = document.createElement('canvas'); lay.width = w; lay.height = h; const lg = lay.getContext('2d'); lg.lineJoin = lg.lineCap = 'round';
    for (const [d, lw, a] of [[58, 2.0, .3], [40, 2.2, .38], [26, 2.2, .48], [14, 2.4, .6]]) {   // ring = a wide stroke minus a narrower stroke (layer), the shelf stays under it
      lg.clearRect(0, 0, w, h); lg.globalCompositeOperation = 'source-over'; lg.strokeStyle = '#fff'; lg.lineWidth = 2 * d + lw; for (const p of allPolys) { lg.beginPath(); path(lg, p); lg.stroke(); }
      lg.globalCompositeOperation = 'destination-out'; lg.lineWidth = 2 * d - lw; for (const p of allPolys) { lg.beginPath(); path(lg, p); lg.stroke(); }
      lg.globalCompositeOperation = 'source-in'; lg.fillStyle = `rgba(186,210,226,${a})`; lg.fillRect(0, 0, w, h); g.drawImage(lay, 0, 0);
    }
    // graticule, equator and tropic
    g.strokeStyle = 'rgba(200,222,238,.26)'; g.lineWidth = 2;
    for (let lo = 80; lo < LON1; lo += 10) { g.beginPath(); g.moveTo(cx(lo), 0); g.lineTo(cx(lo), h); g.stroke(); }
    for (let la = -10; la < LAT1; la += 10) { g.beginPath(); g.moveTo(0, cy(la)); g.lineTo(w, cy(la)); g.stroke(); }
    g.setLineDash([22, 14]); g.strokeStyle = 'rgba(235,244,250,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, cy(0)); g.lineTo(w, cy(0)); g.stroke();
    g.lineWidth = 2.2; g.strokeStyle = 'rgba(235,244,250,.4)'; g.beginPath(); g.moveTo(0, cy(23.44)); g.lineTo(w, cy(23.44)); g.stroke(); g.setLineDash([]);
    // land mask (for the wavelets): land + a 60 px band
    const mc = document.createElement('canvas'); mc.width = w >> 2; mc.height = h >> 2; const mg = mc.getContext('2d'); mg.scale(.25, .25); mg.fillStyle = '#fff'; mg.strokeStyle = '#fff'; mg.lineWidth = 150; mg.lineJoin = 'round';
    for (const p of allPolys) { mg.beginPath(); path(mg, p); mg.fill(); mg.stroke(); }
    const md = mg.getImageData(0, 0, mc.width, mc.height).data, nearLand = (x, y) => md[((Math.floor(y / 4) * mc.width) + Math.floor(x / 4)) * 4] > 10;
    g.strokeStyle = 'rgba(176,202,222,.52)'; g.lineWidth = 2.3;
    for (let i = 0, n = 0; i < 40000 && n < 3600; i++) {   // wavelets on the open sea
      const x = 60 + r() * (w - 120), y = 60 + r() * (h - 120); if (nearLand(x, y) || (x < cx(92) && y > cy(-3) && y < cy(-11))) continue; n++;
      const s = 6 + r() * 5; g.beginPath(); g.moveTo(x - 2 * s, y); g.quadraticCurveTo(x - s, y + s * .7, x, y); g.quadraticCurveTo(x + s, y + s * .7, x + 2 * s, y); g.stroke();
    }
    // painted islets
    for (const [lo, la, rx, ry] of ISLETS) { g.beginPath(); g.ellipse(cx(lo), cy(la), rx * CW / (LON1 - LON0), ry * CH / (LAT1 - LAT0), .4, 0, Math.PI * 2); g.fillStyle = '#d9cda8'; g.fill(); g.strokeStyle = 'rgba(60,70,60,.45)'; g.lineWidth = 2; g.stroke(); }
    // compass rose in the Indian Ocean
    const rx0 = cx(89.5), ry0 = cy(-7.0), RR = 112; g.save(); g.translate(rx0, ry0);
    g.strokeStyle = 'rgba(230,240,248,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, RR * .82, 0, Math.PI * 2); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, RR * .74, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L1 = i % 2 ? RR * .55 : RR, wd = i % 2 ? 14 : 22; g.save(); g.rotate(a);
      g.beginPath(); g.moveTo(0, -L1); g.lineTo(wd, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = 'rgba(235,242,248,.92)'; g.fill(); g.beginPath(); g.moveTo(0, -L1); g.lineTo(-wd, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = 'rgba(30,55,85,.85)'; g.fill(); g.restore(); }
    g.fillStyle = 'rgba(240,245,250,.95)'; g.font = '800 54px CapFont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, -RR - 40); g.restore();
    // dark joint under the land (visible only in the gaps between the tiles)
    g.fillStyle = '#3a342e'; for (const p of allPolys) { g.beginPath(); path(g, p); g.fill(); }
  });

  // ── country tiles (extruded shape with bevel and joint) ────────────────
  const BEV = { n: { t: .0028, s: .0028, gap: .0012, seg: 2 }, sm: { t: .0018, s: .0015, gap: .0006, seg: 1 }, lay: { t: .0022, s: .0024, gap: 0, seg: 2 } };
  const areaPerim = pts => { let a = 0, p = 0; for (let i = 0; i < pts.length; i++) { const q = pts[i], r2 = pts[(i + 1) % pts.length]; a += q.x * r2.y - r2.x * q.y; p += Math.hypot(r2.x - q.x, r2.y - q.y); } return [Math.abs(a) / 2, p]; };
  function tileGeo(poly, depth, cls, y0, tint) {
    const pts = poly.map(([lo, la]) => new THREE.Vector2(SX(lo), SY(la)));
    if (!cls) { const [a, p] = areaPerim(pts); cls = 2 * a / p < .022 ? 'sm' : 'n'; }
    const b = BEV[cls], g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, steps: 1, bevelEnabled: true, bevelThickness: b.t, bevelSize: b.s, bevelOffset: -(b.s + b.gap), bevelSegments: b.seg, curveSegments: 1 });
    g.clearGroups(); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      uv[i * 2] = (pos.getX(i) + MW / 2) / MW; uv[i * 2 + 1] = .5 - pos.getZ(i) / MD;
      const k = tint * (.8 + .2 * sst(.3, .97, nor.getY(i))); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { g, top: y0 + depth + b.t };
  }
  const tileGeos = [], topOf = {};
  for (const k in COUNTRIES) { const c = COUNTRIES[k]; for (const p of c.polys) { const r = tileGeo(p, c.h - BEV.n.t, null, SEA - .001, 1); tileGeos.push(r.g); topOf[k] = r.top; } }
  const layerTop = [];
  RELIEF.forEach((rl, i) => { const base = rl.on !== undefined ? layerTop[rl.on] : topOf[rl.c]; const r = tileGeo(rl.poly, rl.dh, 'lay', base - .001, rl.k); tileGeos.push(r.g); layerTop[i] = r.top; });
  const land = new THREE.Mesh(mergeGeometries(tileGeos, false), new THREE.MeshStandardMaterial({ map: landTex, vertexColors: true, roughness: .78 }));
  land.castShadow = land.receiveShadow = true; group.add(land);
  const topAt = (k) => topOf[k] ?? SEA;

  // surface height at a point (the highest layer that contains it)
  const inPoly = (p, lo, la) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > la) !== (b[1] > la) && lo < (b[0] - a[0]) * (la - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const surf = (lo, la) => { for (let i = RELIEF.length - 1; i >= 0; i--) if (inPoly(RELIEF[i].poly, lo, la)) return { y: layerTop[i], c: RELIEF[i].c, k: RELIEF[i].k };
    for (const k in COUNTRIES) for (const p of COUNTRIES[k].polys) if (inPoly(p, lo, la)) return { y: topOf[k], c: k, k: 1 }; return null; };
  { // mountains and volcanoes: low-poly cones in the country colour, snow on the high ones
    const q = new THREE.Object3D(), r = rng(31), body = [], snow = [], cl = new THREE.Color();
    for (const [pts, step, zParam, sn] of RANGES) for (let i = 0; i < pts.length - 1; i++) {
      const [a0, b0] = pts[i], [a1, b1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / step));
      for (let j = 0; j < n; j++) { const u = (j + r()) / n, lo = a0 + (a1 - a0) * u + (r() - .5) * step * .6, la = b0 + (b1 - b0) * u + (r() - .5) * step * .6, sf = surf(lo, la); if (!sf) continue;
        const hh = zParam * (.65 + r() * .55), rr = hh * (.85 + r() * .3); q.position.set(SX(lo), sf.y - .0006, -SY(la)); q.rotation.set(0, r() * 6.28, 0); q.scale.set(rr, hh, rr); q.updateMatrix();
        cl.set(COUNTRIES[sf.c].col).multiplyScalar(sf.k * (.9 + r() * .12)); body.push([q.matrix.clone(), cl.clone()]);
        if (sn && hh > zParam * .8) { q.position.y += hh * .62; q.scale.set(rr * .4, hh * .4, rr * .4); q.updateMatrix(); snow.push(q.matrix.clone()); } }
    }
    const cg = new THREE.ConeGeometry(1, 1, 6, 1); cg.translate(0, .5, 0);
    const im = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: .75, flatShading: true }), body.length); body.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); });
    const is = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: .7, flatShading: true }), Math.max(1, snow.length)); snow.forEach((m, i) => is.setMatrixAt(i, m)); is.count = snow.length;
    shadow(im); shadow(is); group.add(im, is);
  }

  // sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(MW, MD), new THREE.MeshStandardMaterial({ map: seaTex, roughness: .8 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = SEA; sea.receiveShadow = true; group.add(sea);

  // ── table: top, frame with brass corners, plan chest with drawers ─────────────
  box(W, .05, D, .004, M.oakDark, 0, H - .025, 0);
  const RH = .085, RY = H - .05 + RH / 2;   // the frame stands 3.5 cm above the sea
  box(W, RH, RIM, .008, M.walnut, 0, RY, -D / 2 + RIM / 2); box(W, RH, RIM, .008, M.walnut, 0, RY, D / 2 - RIM / 2);
  box(RIM, RH, D - 2 * RIM + .002, .008, M.walnut, -W / 2 + RIM / 2, RY, 0); box(RIM, RH, D - 2 * RIM + .002, .008, M.walnut, W / 2 - RIM / 2, RY, 0);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) box(RIM + .012, RH + .006, RIM + .012, .006, M.brass, sx * (W / 2 - RIM / 2), RY + .002, zParam * (D / 2 - RIM / 2));
  const KW = W - .2, KD = D - .24, KY0 = .1, KY1 = H - .05;
  box(KW, KY1 - KY0, KD, .01, M.oak, 0, (KY0 + KY1) / 2, 0); box(KW - .12, KY0, KD - .12, .005, M.plinth, 0, KY0 / 2, 0);
  { // drawers (plan chest): 2 rows × 4 on the long sides, brass pulls and label frames
    const dw = (KW - .1) / 4, dh = (KY1 - KY0 - .08) / 2, fronts = [], pulls = [], tags = [], q = new THREE.Object3D();
    for (const zParam of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = -KW / 2 + .05 + dw * (i + .5), y = KY0 + .04 + dh * (j + .5), z = zParam * (KD / 2 + .006);
      q.position.set(x, y, z); q.rotation.set(0, 0, 0); q.updateMatrix(); fronts.push(q.matrix.clone());
      q.position.set(x, y - .02, z + zParam * .016); q.updateMatrix(); pulls.push(q.matrix.clone());
      q.position.set(x, y + .085, z + zParam * .008); q.updateMatrix(); tags.push(q.matrix.clone());
    }
    const inst = (geo, m, list) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((mm, i) => o.setMatrixAt(i, mm)); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    inst(new RoundedBoxGeometry(dw - .014, dh - .014, .016, 2, .004), M.oakDark, fronts);
    inst(new RoundedBoxGeometry(.13, .022, .022, 2, .009), M.brass, pulls);
    inst(new RoundedBoxGeometry(.075, .04, .006, 1, .002), M.brass, tags);
  }

  // ── labels (printed on the surface): one atlas canvas, every label is a flat quad just above the surface ─
  const LABELS = [
    { s: 'CHINA', lon: 109.6, lat: 33.3, h: .042, f: '800', col: 'rgba(92,58,18,.88)', sp: .32, lv: 'CN' },
    { s: 'MALAYSIA', lon: 109.7, lat: 5.1, h: .015, f: '800', col: 'rgba(22,40,62,.9)', sp: .22, lv: 'sea' },
    { s: 'INDONESIA', lon: 113.7, lat: -1.0, h: .017, f: '800', col: 'rgba(92,36,20,.88)', sp: .2, lv: 'ID' },
    { s: 'INDIA', lon: 79.2, lat: 22.5, h: .03, f: '700', col: 'rgba(80,60,40,.72)', sp: .3, lv: 'IN' },
    { s: 'MONGOLIA', lon: 103.0, lat: 43.95, h: .02, f: '700', col: 'rgba(80,66,40,.72)', sp: .25, lv: 'MN' },
    { s: 'MYANMAR', lon: 96.1, lat: 21.0, h: .0125, f: '700', col: 'rgba(50,70,40,.75)', sp: .18, lv: 'MM' },
    { s: 'THAILAND', lon: 101.3, lat: 15.7, h: .011, f: '700', col: 'rgba(70,55,85,.78)', sp: .16, lv: 'TH' },
    { s: 'LAOS', lon: 103.1, lat: 19.75, h: .011, f: '700', col: 'rgba(85,72,40,.75)', sp: .2, lv: 'LA' },
    { s: 'VIETNAM', lon: 105.6, lat: 21.55, h: .01, f: '700', col: 'rgba(55,75,40,.78)', sp: .16, lv: 'VN' },
    { s: 'CAMBODIA', lon: 104.85, lat: 12.75, h: .009, f: '700', col: 'rgba(90,60,40,.78)', sp: .12, lv: 'KH' },
    { s: 'JAPAN', lon: 138.4, lat: 36.3, h: .012, f: '700', col: 'rgba(85,55,80,.8)', sp: .18, lv: 'JP', rot: 38 },
    { s: 'RUSSIA', lon: 135.0, lat: 44.75, h: .011, f: '700', col: 'rgba(70,75,60,.72)', sp: .25, lv: 'RU' },
    { s: 'PHILIPPINES', lon: 127.3, lat: 13.6, h: .011, f: '700', col: 'rgba(22,40,62,.75)', sp: .16, lv: 'sea' },
    { s: 'TAIWAN', lon: 124.0, lat: 23.6, h: .009, f: '700', col: 'rgba(22,40,62,.75)', sp: .16, lv: 'sea' },
    { s: 'PACIFIC  OCEAN', lon: 150.5, lat: 12.0, h: .024, f: 'italic 600', col: 'rgba(225,238,248,.82)', sp: .3, lv: 'sea' },
    { s: 'SOUTH CHINA SEA', lon: 114.6, lat: 14.6, h: .0125, f: 'italic 600', col: 'rgba(225,238,248,.78)', sp: .2, lv: 'sea' },
    { s: 'INDIAN  OCEAN', lon: 93.5, lat: -2.6, h: .022, f: 'italic 600', col: 'rgba(225,238,248,.8)', sp: .3, lv: 'sea' },
    { s: 'BAY OF BENGAL', lon: 88.6, lat: 15.6, h: .012, f: 'italic 600', col: 'rgba(225,238,248,.78)', sp: .2, lv: 'sea' },
    { s: 'PHILIPPINE SEA', lon: 132.0, lat: 18.5, h: .012, f: 'italic 600', col: 'rgba(225,238,248,.75)', sp: .2, lv: 'sea' },
    { s: 'SEA OF JAPAN', lon: 134.6, lat: 40.0, h: .011, f: 'italic 600', col: 'rgba(225,238,248,.75)', sp: .2, lv: 'sea', rot: 30 },
    { s: 'EQUATOR', lon: 151.5, lat: .55, h: .008, f: '700', col: 'rgba(235,244,250,.75)', sp: .4, lv: 'sea' },
  ];
  // o.labels: 'seas' keeps only the sea names, 'none' drops all labels
  if (labelsOpt === 'seas') for (let i = LABELS.length - 1; i >= 0; i--) { if (!/OCEAN|SEA|BAY|EQUATOR/.test(LABELS[i].s)) LABELS.splice(i, 1); }
  if (labelsOpt === 'all') for (const [nm, lo, la, c, cap, dir] of CITIES) LABELS.push({ s: nm, lon: lo, lat: la + .05, h: .0075, f: '700', col: 'rgba(38,34,30,.85)', sp: .08, lv: c, al: dir });   // al = label to the right (1) / left (−1) of the pin
  const PPM = 4200;
  const labelMesh = labelsOpt === 'none' ? null : (() => {
    const mc = document.createElement('canvas').getContext('2d'), items = [];
    for (const d of LABELS) {
      const fpx = Math.round(d.h / .7 * PPM), sp = d.sp * fpx; mc.font = `${d.f} ${fpx}px CapFont`;
      const cw = [...d.s].map(ch => mc.measureText(ch).width); const tw = cw.reduce((a, b) => a + b, 0) + sp * (cw.length - 1), pad = Math.ceil(fpx * .12);
      items.push({ d, fpx, sp, cw, w: Math.ceil(tw) + 2 * pad, h: Math.ceil(fpx * .95) + 2 * pad, pad });
    }
    const AW = 4096; let x = 0, y = 0, rowH = 0; const order = items.slice().sort((a, b) => b.h - a.h);
    for (const it of order) { if (x + it.w > AW) { x = 0; y += rowH + 4; rowH = 0; } it.x = x; it.y = y; x += it.w + 4; rowH = Math.max(rowH, it.h); }
    const AH = y + rowH + 4;
    const tex = util.canvasTex(AW, AH, g => {
      g.textBaseline = 'alphabetic';
      for (const it of items) { g.font = `${it.d.f} ${it.fpx}px CapFont`; g.fillStyle = it.d.col; let xx = it.x + it.pad; for (let i = 0; i < it.d.s.length; i++) { g.fillText(it.d.s[i], xx, it.y + it.pad + it.fpx * .8); xx += it.cw[i] + it.sp; } }
    });
    const geos = [];
    for (const it of items) {
      const d = it.d, wm = it.w / PPM, hm = it.h / PPM, g = new THREE.PlaneGeometry(wm, hm), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (it.x + uv.getX(i) * it.w) / AW, 1 - (it.y + (1 - uv.getY(i)) * it.h) / AH);
      g.rotateX(-Math.PI / 2); g.rotateY((d.rot || 0) * Math.PI / 180);
      g.translate(SX(d.lon) + (d.al ? d.al * (.0062 + wm / 2) : 0), (d.lv === 'sea' ? SEA : topAt(d.lv)) + .0007, -SY(d.lat));
      geos.push(g);
    }
    const m = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: tex, roughness: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    const o = new THREE.Mesh(mergeGeometries(geos, false), m); o.receiveShadow = true; o.renderOrder = 2; group.add(o); return o;
  })();

  // cities: dark pin with a white centre (capitals larger)
  {
    const q = new THREE.Object3D(), a = [], b = [];
    for (const [, lo, la, c, cap] of CITIES) { const y = topAt(c), s = cap ? 1.2 : .9; q.position.set(SX(lo), y + .0008, -SY(la)); q.scale.set(s, 1, s); q.updateMatrix(); a.push(q.matrix.clone()); q.position.y = y + .0024; q.updateMatrix(); b.push(q.matrix.clone()); }
    const i1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042, .0046, .0032, 20), M.ink, a.length), i2 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0019, .0019, .0012, 16), M.white, b.length);
    a.forEach((m, i) => i1.setMatrixAt(i, m)); b.forEach((m, i) => i2.setMatrixAt(i, m)); shadow(i1); shadow(i2); group.add(i1, i2);
  }

  // highlight start point (shape coordinates: sx0 = x, zBaseLocal = world z)
  const HL = o.highlight && COUNTRIES[o.highlight] ? o.highlight : null, HF = o.highlightFrom || (HL ? COUNTRIES[HL].polys[0][0] : [0, 0]), sx0 = SX(HF[0]), zBaseLocal = -SY(HF[1]);
  // ── highlight: a red dashed outline of one country (a tape along the outline, drawn from the start point) ─
  const borderMesh = !HL ? null : (() => {
    const poly = COUNTRIES[HL].polys[0].map(([lo, la]) => [SX(lo), SY(la)]); const n = poly.length;
    let a2 = 0; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; a2 += p[0] * q[1] - q[0] * p[1]; }
    const cw = a2 < 0;   // in shape coordinates (x, y = north)
    const inward = (d) => cw ? [d[1], -d[0]] : [-d[1], d[0]];
    const onEdge = (p, q) => Math.abs(p[1] - SY(LAT1)) < 1e-4 && Math.abs(q[1] - SY(LAT1)) < 1e-4;
    // outline length and the start point (nearest to highlightFrom)
    const cum = [0]; for (let i = 1; i <= n; i++) { const p = poly[i - 1], q = poly[i % n]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
    const Ltot = cum[n]; let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(poly[i][0] - sx0, poly[i][1] + zBaseLocal); if (d < bd) { bd = d; best = i; } }
    const s0 = cum[best], O1 = .0052, O2 = .0094, yb = topOf[HL] + .0006;
    const P = [], UVa = [], Da = [], idx = [];
    for (let i = 0; i < n; i++) {
      const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n];
      let d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1; d1 = [d1[0] / l1, d1[1] / l1]; d2 = [d2[0] / l2, d2[1] / l2];
      const n1 = inward(d1), n2 = inward(d2); let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml]; const k = Math.min(2.2, 1 / Math.max(.3, m[0] * n1[0] + m[1] * n1[1]));
      for (const o of [O1, O2]) { P.push(p[0] + m[0] * o * k, yb, -(p[1] + m[1] * o * k)); }
      let dd = Math.abs(cum[i] - s0); dd = Math.min(dd, Ltot - dd); Da.push(dd, dd); UVa.push(cum[i], 0, cum[i], 1);
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (onEdge(poly[i], poly[j])) continue; const a = i * 2, b = j * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UVa, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(Da, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: '#d42f27', roughness: .6, emissive: '#ff3a2a', emissiveIntensity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const uni = { uRev: { value: -1 }, uHot: { value: new THREE.Vector3(0, 0, -9) } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying float vL; varying vec3 vWp;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvD = aD; vL = uv.x; vWp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRev; uniform vec3 uHot; varying float vD; varying float vL; varying vec3 vWp;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vD > uRev) discard; if (fract(vL / .026) > .64) discard;\ntotalEmissiveRadiance += vec3(1., .25, .18) * uHot.z * exp(-dot(vWp.xz - uHot.xy, vWp.xz - uHot.xy) / .0016);'); };
    m.customProgramCacheKey = () => 'mapTableBorder';
    const o = new THREE.Mesh(g, m); o.renderOrder = 1; o.receiveShadow = true; group.add(o); o.userData = { uni, Ltot, s0, poly, cum };
    return o;
  })();

  // ── table props (detail): mug, papers, loupe, pencils, sticky notes, ruler, pins, brass plate ─
  { // coffee mug in the Indian Ocean (south-west corner)
    const mx = SX(75.6), mz = -SY(-8.6), cup = new THREE.Group(); cup.position.set(mx, SEA, mz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.041, .037, .095, 32, 1, true), mat('#ece7de', .55)); body.position.y = .0475; cup.add(body);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(.037, .034, .093, 32, 1, true), mat('#e3ddd2', .6)); inner.material.side = THREE.BackSide; inner.position.y = .048; cup.add(inner);
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(.037, .037, .006, 32), mat('#ece7de', .55)); bot.position.y = .003; cup.add(bot);
    const cof = new THREE.Mesh(new THREE.CircleGeometry(.0365, 32), mat('#3b2416', .45)); cof.rotation.x = -Math.PI / 2; cof.position.y = .078; cup.add(cof);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.039, .0025, 8, 40), mat('#ece7de', .55)); rim.rotation.x = Math.PI / 2; rim.position.y = .095; cup.add(rim);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(.022, .0055, 10, 24, Math.PI * 1.25), mat('#ece7de', .55)); hd.position.set(.046, .05, 0); hd.rotation.z = -Math.PI * .62; cup.add(hd);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.0412, .0405, .012, 32, 1, true), mat(L.PAL.newsInk, .6)); band.position.y = .066; cup.add(band);
    shadow(cup); group.add(cup);
  }
  { // a pile of copies and notes (south-west corner, under the mug)
    const docTex = util.canvasTex(512, 680, (c, w, h) => { c.fillStyle = '#f1ece1'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1b19'; c.font = '900 44px Georgia'; c.fillText(paper, 30, 70, w - 60); c.fillRect(30, 86, w - 60, 4);
      c.font = '700 30px Georgia'; c.fillText('Trade Routes', 30, 140); c.fillText('of the Region', 30, 176); const r = rng(9); c.fillStyle = 'rgba(30,28,25,.55)';
      for (let i = 0; i < 26; i++) c.fillRect(30, 210 + i * 17, 200 + r() * 250 * (i % 7 ? 1 : .4), 6); c.fillStyle = '#9fb3c8'; c.fillRect(270, 210, 210, 150); c.fillStyle = '#c3221b'; c.beginPath(); c.arc(375, 285, 34, 0, 7); c.fill(); });
    const dm = new THREE.MeshStandardMaterial({ map: docTex, roughness: .85 });
    [[-1.38, .93, .3], [-1.35, .9, -.12], [-1.22, .95, .05]].forEach(([x, z, r], i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(.21, .0012, .28), [M.paper, M.paper, dm, M.paper, M.paper, M.paper]); o.position.set(x, SEA + .0006 + i * .0013, z - .04); o.rotation.y = r; o.receiveShadow = o.castShadow = true; group.add(o); });
  }
  { // loupe in the Arafura Sea
    const lx = SX(133.2), lz = -SY(-9.6), g = new THREE.Group(); g.position.set(lx, SEA + .006, lz); g.rotation.y = .6;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.045, .005, 10, 40), M.brass); ring.rotation.x = Math.PI / 2; g.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.045, 40), ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#dff0f5', roughness: .2, transparent: true, opacity: .18, depthWrite: false }))); lens.rotation.x = -Math.PI / 2; lens.position.y = .001; g.add(lens);
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(.0075, .0085, .11, 14), mat('#2a2321', .6)); hd.rotation.z = Math.PI / 2; hd.position.set(.105, 0, 0); g.add(hd);
    const fe = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0085, .012, 14), M.brass); fe.rotation.z = Math.PI / 2; fe.position.set(.054, 0, 0); g.add(fe);
    ring.castShadow = hd.castShadow = fe.castShadow = true; group.add(g);
  }
  { // pencils and a marker on the frame, sticky notes, ruler
    const pen = (x, z, r, col, len = .17) => { const g = new THREE.Group(); g.position.set(x, RY + RH / 2 + .0045, z); g.rotation.y = r;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.0042, .0042, len, 6), mat(col, .6)); b.rotation.z = Math.PI / 2; g.add(b);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(.0042, .018, 6), mat('#d9b88a', .7)); tip.rotation.z = -Math.PI / 2; tip.position.x = len / 2 + .009; g.add(tip);
      const lead = new THREE.Mesh(new THREE.ConeGeometry(.0013, .005, 6), M.ink); lead.rotation.z = -Math.PI / 2; lead.position.x = len / 2 + .0175; g.add(lead); shadow(g); group.add(g); };
    pen(-.9, D / 2 - RIM / 2 + .006, .04, '#f2c230'); pen(-.62, D / 2 - RIM / 2 - .008, -.05, '#2f5f8f', .15); pen(1.2, -D / 2 + RIM / 2, Math.PI + .03, '#f2c230');
    const ruler = util.canvasTex(1024, 64, (c, w, h) => { c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2722'; for (let i = 0; i <= 100; i++) c.fillRect(8 + i * 10, 0, 2, i % 10 ? (i % 5 ? 14 : 22) : 32); c.font = '700 16px CapFont'; for (let i = 0; i <= 10; i++) c.fillText(String(i * 10), 4 + i * 100, 54); });
    const rl = new THREE.Mesh(new THREE.BoxGeometry(.5, .003, .032), [M.paper, M.paper, new THREE.MeshStandardMaterial({ map: ruler, roughness: .6 }), M.paper, M.paper, M.paper]); rl.position.set(.3, RY + RH / 2 + .0015, -D / 2 + RIM / 2); shadow(rl); group.add(rl);
    const note = mat('#f4d75e', .85), notes = [[-1.66, .5, .2], [-1.66, .62, -.15], [1.665, .7, .1], [-.3, 1.115, .05]];
    for (const [x, z, r] of notes) { const o = new THREE.Mesh(new THREE.BoxGeometry(.062, .0012, .062), note); o.position.set(x, RY + RH / 2 + .0006, z); o.rotation.y = r; shadow(o); group.add(o); }
    // brass plate on the south frame
    const pl = util.canvasTex(1024, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d8b46a'); gr.addColorStop(1, '#a8823e'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#3b2a12'; c.font = '800 54px CapFont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.plaque || paper + '  ·  MAP DESK', w / 2, h / 2 + 3, w - 40); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.3, .0375), new THREE.MeshStandardMaterial({ map: pl, roughness: .45, metalness: .6 })); p.position.set(0, RY + .002, D / 2 + .0006); p.receiveShadow = true; group.add(p);
    // pins with coloured heads at a few cities
    const pinCols = ['#f3f0ea', '#f2c230', '#3d77c4', '#f3f0ea', '#3d77c4'], pinAt = [[139.9, 35.4, 'JP'], [127.2, 37.3, 'KR'], [121.3, 25.25, 'TW'], [100.7, 13.5, 'TH'], [106.1, 21.2, 'VN']];
    pinAt.forEach(([lo, la, c], i) => { const g = new THREE.Group(); g.position.set(SX(lo), topAt(c), -SY(la)); g.rotation.set(.18, i * 1.7, .12);
      const n = new THREE.Mesh(new THREE.CylinderGeometry(.0007, .0007, .02, 6), M.alu); n.position.y = .008; g.add(n); const hd = new THREE.Mesh(new THREE.SphereGeometry(.0042, 14, 10), mat(pinCols[i], .5)); hd.position.y = .019; g.add(hd); shadow(g); group.add(g); });
  }

  // ── light over the map: a spotlight from the ceiling (behind the map, soft shadow); the room light fills in ─
  const key = new THREE.SpotLight(new THREE.Color(1.0, .95, .86), 30, 0, .9, .45, 2);
  key.position.set(-.3, H + 2.8, -.95); key.target.position.set(.25, H, .2); if (o.spot !== false) group.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0003; key.shadow.normalBias = .006; key.shadow.camera.near = 1.4; key.shadow.camera.far = 5.5;

  // set({ border }): progress of the highlight outline (0 hidden … 1 closed); update(t) has nothing to animate (kept for the module contract)
  const state = { border: 0, ...(o.state || {}) };
  function update(t) {
    if (!borderMesh) return; const b = clamp(state.border), bu = borderMesh.userData.uni;
    bu.uRev.value = b <= 0 ? -1 : easeOut(b, 2.4) * (borderMesh.userData.Ltot / 2 + .01); borderMesh.material.emissiveIntensity = b <= 0 ? 0 : 1.6 * Math.exp(-b * 2.25);
  }
  // ── places for characters (around the table) and cameras, in world coordinates after o.origin / o.rot ─
  group.updateMatrixWorld(true);
  const MWG = group.matrixWorld, wv = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(MWG), rot = o.rot || 0;
  const spotsL = { south1: [-.75, D / 2 + .42], south2: [.55, D / 2 + .42], east: [W / 2 + .42, .05], west: [-W / 2 - .42, -.15], north: [.25, -D / 2 - .42] }, spots = {};
  for (const [k, [x, z]] of Object.entries(spotsL)) spots[k] = { pos: wv(x, 0, z), yaw: Math.atan2(-x, -z) + rot };
  const A = (lo, la) => [SX(lo), -SY(la)];
  const camL = {
    room: [[-4.6, 2.5, 3.2], [-.1, .8, .1], 44],   // the table with people around it (eye under a 3.6 m ceiling)
    overview: [[-.12, H + 2.05, 1.5], [-.14, H, -.1], 46],   // China, Korea, Japan, South-East Asia
    islands: [[-.4, H + .95, 1.45], [-.41, H, .62], 42],   // Malay peninsula, Borneo, Java
    coast: [[-.17, H + .5, .3], [A(113.5, 22.6)[0], H + .01, A(113.5, 22.6)[1]], 38],   // close view over the south coast of China
  };
  const cams = {}; for (const [k, [p, l, fov]] of Object.entries(camL)) { const a = wv(...p), b = wv(...l); cams[k] = [a.x, a.y, a.z, b.x, b.y, b.z, fov]; }
  update(0);
  return { group, cams, spots, lights: { key }, set(v = {}) { Object.assign(state, v); }, update, toWorld: (lon, lat, h = 0) => wv(SX(lon), SEA + h, -SY(lat)) };
}

// palette of the table (sRGB)
const MAP_PAL = { oak: '#c2a07a', oakDark: '#8a6a4a', walnut: '#5e3f2a', alu: '#b9bdc2', steel: '#2b2d31', paper: '#efe9dc', newsInk: '#1d1b19' };

// ── demo: the table in the newsroom of sets/news.js (interior alone at its far origin), 4 views; ?view=<cam>, ?labels=all|seas|none, ?hl=<country code> ─
export async function demo(ctx) {
  const Q = ctx.Q, news = await import('./news.js'), st = 'news_day';
  ctx.setState(st, false, true);
  const sk = await ctx.optional('world/skies'); let sky;
  if (sk && sk.build) sky = await sk.build(ctx, { preset: news.NEWS_SKY[st] }); else { sky = await (await ctx.optional('world/sky_simple')).build(ctx); sky.set(news.NEWS_SKY_SIMPLE[st]); }
  sky.bake(st, ctx.L.STATES[st].env); ctx.setState(st, true, true);
  const N = await news.build(ctx, { street: false, state: { headline: 1, wallPage: 1 } });
  const api = await build(ctx, { origin: N.toWorld(4, 7, 45).toArray(), rot: N.rot, labels: Q.get('labels') || 'all', highlight: Q.get('hl') || null, state: { border: 1 } });
  window.SET = api;
  const views = ['room', 'overview', 'islands', 'coast'], c0 = N.toWorld(4, 0, 45);
  return { dur: views.length, update(t) {
    const name = api.cams[Q.get('view')] ? Q.get('view') : views[Math.max(0, Math.min(3, Math.floor(t + 1e-6)))], c = api.cams[name];
    ctx.setShadowCenter(c0.x, c0.z); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); N.update(t); api.update(t);
  } };
}
