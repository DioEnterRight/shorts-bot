// props/ward_part.js (Cons & Coins, on the Segment Zero engine): every loose or fitted thing of the hospital ward on its own. No shape is made here: a thing is taken out of the ward's own modules, so a change there is a
// change here. (Bed, stool, table, tray, tea glass, cupboard, drip stand, fan, clock, screen, water pot and bin are models of their own already: props/ward_*.js; the board's pieces: props/carrom_*.js.)
//   import { build } from './props/ward_kidney_dish.js';   one small module per thing (written by sz/ours/tools/spares.mjs from the table PARTS below); or part(ctx, 'kidney_dish', { parent })
//   → { group, dims, anchors { middle, top }, set, opens, sections, fixed, drawn, grips, walk }    metres, real size, y = 0 under it, x = z = 0 in its middle, front to +Z; how the table is read: lib/spare_kit.js
import { spares } from '../lib/spare_kit.js';
const PI = Math.PI, own = f => async (ctx, o) => (await import(f)).build(ctx, o);
const sources = { room: async (ctx, o) => (await import('../sets/hospital_ward.js')).build(ctx, o), tray: own('./ward_tray.js'), locker: own('./ward_locker.js'), table: own('./ward_table.js'), bed: own('./ward_bed.js'), drip: own('./ward_drip.js'), water: own('./ward_water.js') };

const syrup = (name, x, z, r, h, y) => ({ what: `brown medicine bottle: ${name}`, kind: 'medicine bottle', from: 'locker', cut: { 'syrup bottles': [x - r - .004, y - .002, z - r - .004, x + r + .004, y + h + .02, z + r + .004] }, take: ['printed label'], at: [x - .012, y, z - .012, x + .012, y + h, z + .012] });
const carton = (i, what, at) => ({ what: `medicine carton: ${what}`, kind: 'medicine carton', from: 'locker', take: [`carton ${i}`, 'printed label'], at });
export const PARTS = {
  // the room
  tube_light: { what: 'tube light on its batten; it can be lit', kind: 'lamp', from: 'room', take: ['tube light', 'tube'], lamp: 'tube' },
  switchboard: { what: 'wooden switchboard with three switches and a socket', kind: 'switchboard', from: 'room', take: ['switchboard', 'switch bases', 'socket', 'switch 1', 'switch 2', 'switch 3'], opens: ['switch 1', 'switch 2', 'switch 3'] },
  silence_notice: { what: 'framed notice in Hindi and English: silence please', kind: 'notice', from: 'room', take: ['notice frame', 'silence notice'], ry: -PI / 2 },
  health_poster: { what: 'Hindi health poster: wash your hands', kind: 'poster', from: 'room', take: ['health poster'], ry: -PI / 2 },
  bed_number: { what: 'bed number plate', kind: 'sign', from: 'room', take: ['bed number'], at: [-.1, 1.5, -2.7, .1, 1.8, -2.5] },
  curtain: { what: 'faded cotton curtain, gathered', kind: 'curtain', from: 'room', take: ['window curtains'], at: [-2.3, .8, -2.7, -1.9, 2.7, -2.4], hang: true },
  window: { what: 'barred window with two glazed leaves that open', kind: 'window', from: 'room', cut: { 'window frames': [-2.0, .9, -2.8, -.75, 2.52, -2.66], 'window sills': [-2.05, .86, -2.75, -.72, .94, -2.5], 'window bars': [-2.0, .95, -2.82, -.75, 2.47, -2.76] }, take: ['window 1 leaf left', 'window 1 leaf right'], opens: ['window 1 leaf left', 'window 1 leaf right'], alone: true },
  swing_door: { what: 'double ward door with glazed leaves, steel kick plates and fanlight', kind: 'door', from: 'room', take: ['door frame', 'fanlight', 'ward door far leaf', 'ward door near leaf'], opens: ['ward door far leaf', 'ward door near leaf'], alone: true, ry: PI / 2 },
  // the tray
  kidney_dish: { what: 'steel kidney dish with cotton balls', kind: 'kidney dish', from: 'tray', take: ['kidney dish'] },
  glass_syringe: { what: 'all-glass syringe, 10 ml; the piston slides', kind: 'syringe', from: 'tray', take: ['glass syringe'], opens: ['syringe plunger'] },
  artery_forceps: { what: 'steel artery forceps that open', kind: 'forceps', from: 'tray', take: ['steel forceps'], opens: ['forceps arm'] },
  lotion_bottle_1: { what: 'small brown lotion bottle with a black cap', kind: 'medicine bottle', from: 'tray', take: ['medicine bottle 1'], opens: ['bottle cap 1'] },
  lotion_bottle_2: { what: 'small brown lotion bottle with a white cap', kind: 'medicine bottle', from: 'tray', take: ['medicine bottle 2'], opens: ['bottle cap 2'] },
  // the cupboard
  folded_towel: { what: 'three folded hospital towels', kind: 'towel', from: 'locker', take: ['folded towel'] },
  steel_tumbler: { what: 'steel tumbler', kind: 'tumbler', from: 'locker', take: ['steel tumbler'] },
  thermometer: { what: 'clinical glass thermometer', kind: 'thermometer', from: 'locker', take: ['thermometer'] },
  bandage_roll: { what: 'roll of bandage', kind: 'bandage', from: 'locker', take: ['bandage roll'] },
  ointment_tin: { what: 'blue ointment tin', kind: 'tin', from: 'locker', take: ['ointment tin'] },
  tablet_strips: { what: 'three strips of tablets', kind: 'tablets', from: 'locker', take: ['strips on the shelf'] },
  carton_paracetamol: carton(1, 'paracetamol tablets', [-.19, .13, -.14, -.07, .29, -.06]), carton_b_complex: carton(2, 'B-complex', [-.18, .13, -.06, -.06, .26, .02]), carton_ors: carton(3, 'rehydration salts', [-.18, .13, .03, -.05, .1795, .13]), carton_calcium: carton(4, 'calcium tablets', [-.16, .18, .04, -.06, .22, .13]),
  carton_iron: carton(5, 'iron and folic acid', [-.19, .37, -.14, -.08, .52, -.075]), carton_antacid: carton(6, 'antacid tablets', [-.085, .37, -.15, .001, .48, -.085]), carton_cotton: carton(7, 'cotton wool', [.02, .37, -.14, .12, .49, -.065]), carton_gauze: carton(8, 'gauze swabs', [-.175, .37, -.02, -.035, .4125, .09]), carton_syringes: carton(9, 'syringes', [-.15, .4126, -.01, -.05, .46, .075]),
  cough_syrup: syrup('cough syrup', .060, -.090, .030, .150, .134), tonic: syrup('tonic', .130, -.060, .030, .150, .134), antacid_gel: syrup('antacid gel', .150, .045, .026, .122, .134), paracetamol_syrup: syrup('paracetamol syrup', .070, .030, .026, .122, .134), linctus: syrup('linctus', .005, -.100, .028, .136, .134), iodine: syrup('iodine', .158, -.085, .024, .105, .3725), spirit: syrup('spirit', .150, .010, .022, .095, .3725), zinc_syrup: syrup('zinc syrup', .020, -.040, .022, .100, .3725),
  // the table's drawer
  score_book: { what: 'blue score book for carrom', kind: 'book', from: 'table', take: ['score book', 'printed label'], at: [-.18, .62, .26, -.03, .66, .45] }, pencil: { what: 'pencil', kind: 'pencil', from: 'table', take: ['pencil'] }, chalk: { what: 'sticks of chalk', kind: 'chalk', from: 'table', take: ['chalk'] },
  card_pack: { what: 'pack of playing cards', kind: 'playing cards', from: 'table', take: ['card pack', 'printed label'], at: [.07, .62, .33, .16, .67, .43] }, matchbox: { what: 'matchbox', kind: 'matchbox', from: 'table', take: ['matchbox', 'printed label'], at: [.11, .62, .4305, .19, .67, .50] },
  chalk_box: { what: 'yellow chalk box', kind: 'box', from: 'table', take: ['chalk box'] }, wax_tin: { what: 'blue tin of wax', kind: 'tin', from: 'table', take: ['wax tin'] }, ink_bottle: { what: 'ink bottle', kind: 'ink bottle', from: 'table', take: ['ink bottle'] }, spare_net: { what: 'spare cotton net for a carrom pocket', kind: 'net', from: 'table', take: ['spare net'] },
  // the bed
  pillow: { what: 'ward pillow with a blue stripe', kind: 'pillow', from: 'bed', take: ['pillow', 'pillow seam'] }, blanket: { what: 'folded red ward blanket', kind: 'blanket', from: 'bed', take: ['blanket'] }, mattress: { what: 'green ward mattress with piping', kind: 'mattress', from: 'bed', take: ['mattress', 'mattress piping'] },
  chart_board: { what: 'temperature chart on a clip board with hooks', kind: 'chart', from: 'bed', take: ['chart board'] },
  // the drip stand, the water pot
  saline_bottle: { what: 'inverted saline bottle on its hanger with the drip chamber', kind: 'saline bottle', from: 'drip', take: ['bottle hanger', 'bottle stopper', 'chamber ends', 'saline bottle', 'bottle label', 'saline', 'saline surface', 'drip chamber', 'chamber pool', 'drip nozzle', 'drop'] },
  clay_pot: { what: 'clay water pot with a brass tap, plate and tumbler on top', kind: 'water pot', from: 'water', take: ['clay pot', 'pot tap', 'tap key', 'pot lid'], opens: ['pot lid', 'tap key'] }, pot_stand: { what: 'iron stand for a water pot', kind: 'pot stand', from: 'water', take: ['pot stand'] },
};
export const { part, show, build, demo } = spares({ from: 'hospital_ward', title: 'ward_part', sources, PARTS });
