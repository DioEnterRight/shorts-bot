// props/workshop_part.js (Cons & Coins, on the Segment Zero engine): every tool and loose or fitted thing of the workshop on its own. No shape is made here: a thing is taken out of props/workshop.js, so a change there
// is a change here.
//   import { build } from './props/workshop_hand_saw.js';   one small module per thing (written by sz/ours/tools/spares.mjs from the table PARTS below); or part(ctx, 'hand_saw', { parent })
//   → { group, dims, anchors { middle, top }, set, opens, sections, fixed, drawn, grips, walk }    metres, real size, y = 0 under it, x = z = 0 in its middle, front to +Z; how the table is read: lib/spare_kit.js
import { spares } from '../lib/spare_kit.js';
const PI = Math.PI, sources = { shop: async (ctx, o) => (await import('./workshop.js')).build(ctx, o) };
const one = (what, kind, name, o = {}) => ({ what, kind, from: 'shop', take: [name], ...o });
export const PARTS = {
  // the tool board
  rip_saw: one('rip saw, 26 in, with an open beech handle', 'saw', 'rip saw'), hand_saw: one('panel hand saw, 22 in', 'saw', 'hand saw'), tenon_saw: one('tenon saw, 12 in, with a brass back', 'saw', 'tenon saw'), coping_saw: one('coping saw', 'saw', 'coping saw'),
  claw_hammer: one('claw hammer with an ash shaft', 'hammer', 'claw hammer'), try_square: one('try square, rosewood stock with brass', 'square', 'try square'), brace: one('carpenter\'s brace with a 10 in sweep', 'drill', 'brace'), spokeshave: one('iron spokeshave', 'plane', 'spokeshave'),
  pincers: one('pincers', 'pincers', 'pincers'), chalk_line: one('chalk line on a wooden reel', 'chalk line', 'chalk line'), chisel_1in: one('bevel-edged chisel, 1 in', 'chisel', 'chisel 1 in'), chisel_34in: one('bevel-edged chisel, 3/4 in', 'chisel', 'chisel three quarter in'),
  chisel_12in: one('bevel-edged chisel, 1/2 in', 'chisel', 'chisel half in'), chisel_14in: one('bevel-edged chisel, 1/4 in', 'chisel', 'chisel quarter in'), firmer_chisel: one('firmer chisel with a long handle', 'chisel', 'firmer chisel'), screwdriver_large: one('large screwdriver', 'screwdriver', 'screwdriver large'), screwdriver_small: one('small screwdriver', 'screwdriver', 'screwdriver small'),
  // the bench and the chest top
  jack_plane: one('iron jack plane, 14 in', 'plane', 'jack plane'), smoothing_plane: one('iron smoothing plane, 9 3/4 in', 'plane', 'smoothing plane'), mallet: one('joiner\'s beech mallet', 'mallet', 'mallet'), marking_gauge: one('marking gauge', 'marking gauge', 'marking gauge'), folding_rule: one('folding boxwood rule, shut', 'rule', 'folding rule'),
  glue_pot: one('cast-iron glue kettle with its brush', 'glue pot', 'glue pot'), oil_can: one('long-spouted oil can', 'oil can', 'oil can'), oilstone: one('oilstone in its wooden box', 'sharpening stone', 'oilstone'),
  // the drawers
  auger_bits: one('six auger bits in a wooden rest', 'drill bits', 'auger bits'), files: one('four files with ash handles', 'file', 'files'), screw_tins: one('five round tins of screws and nails, three of them open', 'screws', 'screw tins'), glass_paper: one('glass paper, cork block and pencils', 'sandpaper', 'glass paper'), sash_cord: one('two hanks of sash cord and a ball of string', 'rope', 'sash cord'), drawing_knife: one('drawing knife and a green tool case', 'drawing knife', 'drawing knife'),
  // shelves, rail, floor
  tin_red: one('red paint tin', 'tin', 'tin red'), tin_green: one('green paint tin', 'tin', 'tin green'), tin_blue: one('blue paint tin', 'tin', 'tin blue'), tin_plain: one('plain tin', 'tin', 'tin plain'), screw_jar: one('glass jar of screws', 'jar', 'screw jar 1'),
  g_cramp_large: one('G-cramp, 6 in', 'clamp', 'g-cramp 1', { ry: -PI / 2 }), g_cramp_small: one('G-cramp, 4 in', 'clamp', 'g-cramp 2'), sawing_trestle: one('sawing trestle', 'trestle', 'sawing trestle'), offcut_crate: one('slatted crate of offcuts', 'crate', 'offcut crate'),
  tool_box: one('open wooden tool box with a carrying bar', 'tool box', 'joiner\'s tool box'), hanging_lamp: one('enamelled hanging lamp', 'lamp', 'hanging lamp', { take: ['hanging lamp', 'lamp bulb'] }),
  broom: one('broom with an ash handle', 'broom', 'broom', { ry: -PI / 2 }), apron: one('canvas work apron', 'apron', 'canvas apron', { ry: PI / 2 }), stool: one('three-legged wooden stool', 'stool', 'three-legged stool'),
  // things that work
  grindstone: one('treadle grindstone in its stand with a water trough; it turns', 'grindstone', 'grindstone', { take: ['grindstone', 'grindstone stand', 'treadle', 'treadle rod'], opens: ['grindstone'], ry: -PI / 2, see: [.9, .5, .7] }),
  bench: one('joiner\'s bench with a quick-release vice that opens and turns', 'workbench', 'bench top', { take: ['bench top', 'bench apron', 'bench leg', 'bench shelf', 'bench stop', 'vice body', 'vice jaw'], opens: ['vice jaw', 'vice handle'], ry: PI, see: [-.35, .55, 1] }),
  drawer_chest: one('chest of six drawers with their contents', 'chest of drawers', 'drawer chest', { take: ['drawer chest', 'drawer 1', 'drawer 2', 'drawer 3', 'drawer 4', 'drawer 5', 'drawer 6'], opens: ['drawer 5', 'drawer 6', 'drawer 3', 'drawer 4', 'drawer 1', 'drawer 2'], see: [.2, .9, .9] }),
};
export const { part, show, build, demo } = spares({ from: 'workshop', title: 'workshop_part', sources, PARTS });
