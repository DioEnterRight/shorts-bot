// Character DATA shared by the 3D rig (rig3d.tsx), the camera and the checkers: the cast (LOOKS), its types, and
// the few body measures the sets use. Drawing lives in rig3d.tsx (3D body) and face3d.ts (painted face decal).
export const INK = '#241726';

// ---------- skeleton (metres, adult, before Look.scale) ----------
export const SK = {
  T: 0.18, S: 0.18, FH: 0.035,          // FACES: thigh, shin, ankle height - legs ~0.8 head heights (RC 0.6-0.9; was 0.30/0.29 = 1.3-1.6)
  HX: 0.06,                             // hip half spacing (front view; narrower body)
  NECK: 0.49, HC: 0.205,                // neck pivot above hips, head centre above neck
  SX: 0.135, SY: 0.375,                 // shoulder (front view) relative to hips (arms hug the narrower body)
  UA: 0.215, FA: 0.2,                   // upper arm, forearm (hands hang at the hip line, not the knees)
  RX: 0.258, RY: 0.252,                 // FACES: head radii - white ball, h:w ~0.96 after SHAPES (RC 0.9-1.05)
  TOP: 0.56, BOT: 0.075,                // body top above hips / bottom below hips
};
/** FACES: leg length removed vs the old rig (m) - in-car seats and props that sat on the old hip height move up/down by this */
export const LEG_DROP = 0.35;   // seat drop for the long reference legs (rig3d SK3)
/** ENGINE v1.1: props sized to the short-legged cast. Shopping cart scale (handle 1.0 m -> 0.65 m, just above the hips; heads stay above the basket) */
export const CART_K = 0.65;
/** FACES: every head is an unlit near-white ball (RC #fcf7f4, luma 0.97-1.0); Look.skin is kept for big bare arms only */
export const FACE = '#fdf9f6';

export type Who = 'goldman' | 'woman' | 'man' | 'grandma' | 'youngman' | 'youngwoman' | 'shopper' | 'shopper2' | 'kid' | 'magee' | 'preacher' | 'rancher' | 'cop'
  | 'nurse' | 'teacher' | 'banker' | 'oldman' | 'paperboy' | 'mechanic' | 'baker'   // + 7 added for the free kit (20 total)
  // Cons & Coins Hindi cast (brown faces, Indian dress) - ids = the Hindi skill's role ids
  | 'hero_hustler' | 'hero_check' | 'hero_girl' | 'chaiwala' | 'thelewala' | 'dhaba_owner' | 'contractor' | 'aadhati' | 'aunty' | 'village_women'
  | 'nursery_owner' | 'elder_farmer' | 'uncle_shirt'
  | 'kirana_owner' | 'auto_driver' | 'indian_cop' | 'bank_babu' | 'dadi' | 'sabziwali' | 'student' | 'delivery_boy' | 'bachcha' | 'bachchi'
  | 'pandit' | 'masterji' | 'doctor_sahab' | 'nurse_didi' | 'chowkidar' | 'naai' | 'darzi' | 'doodhwala' | 'sahukar' | 'makaan_malik'
  | 'mummy' | 'papa' | 'dadaji' | 'techie' | 'office_boss'
  // extra Western period cast for the English skill
  | 'captain' | 'sailor' | 'widow' | 'doctor' | 'judge' | 'salaryman' | 'showman'
  | 'robber' | 'robber2' | 'robber3' | 'detective' | 'scientist' | 'reporter' | 'teller' | 'chef' | 'executive' | 'waiter'
  | 'pirate' | 'tycoon' | 'girl'
  | 'firefighter' | 'soldier' | 'mailman' | 'lawyer' | 'accountant' | 'businessman' | 'mayor' | 'miner' | 'fisherman' | 'builder'
  | 'artist' | 'librarian' | 'guard' | 'bartender' | 'taxi_driver' | 'farmer'
  // reel cast (14_REEL_LOOK §5): WW2 / rail / space people with the reel hats
  | 'ww2_soldier' | 'ww2_soldier_green' | 'tank_crew' | 'officer' | 'soviet_soldier' | 'finn_sniper' | 'pilot' | 'train_driver' | 'conductor'
  | 'pow' | 'camp_guard' | 'astronaut' | 'kid_beanie';
export type View = 'front' | 'side' | 'back';
type HairStyle = 'part' | 'bob' | 'bun' | 'slick' | 'kid' | 'wave';
type HatKind = 'fedora' | 'cloche' | 'cap' | 'boater' | 'gandhi' | 'pagdi' | 'tophat' | 'chef' | 'tricorn' | 'hardhat' | 'bandana' | 'beret'
  | 'helmet' | 'padded' | 'ushanka' | 'furhat' | 'peaked' | 'pilot' | 'engineer' | 'beanie' | 'astronaut';   // REEL hats (14_REEL_LOOK §5)
type Outfit = 'suit' | 'vest' | 'overalls' | 'dress' | 'kid' | 'kurta' | 'saree' | 'shirt' | 'hustle';
export type Look = {
  skin: string; hair: string; hairStyle: HairStyle; hat?: HatKind; hatCol?: string; hatBand?: string;
  outfit: Outfit; main: string; second: string; accent: string; pants?: string; apron?: boolean; dots?: string; lace?: boolean;
  glasses?: boolean; mustache?: boolean; mask?: boolean; bigArms?: boolean; scale?: number; headK?: number; wide?: number; shoe?: string;
  /** head fill (default FACE = the near-white ball); the Hindi cast uses warm brown */ face?: string;
  /** checked lower wrap (lungi/dhoti) colour instead of trousers */ lungi?: string; check?: string; dupatta?: string;
};
// 1930s Oklahoma cast, palette kept to the set's oranges / teals / creams
export const LOOKS: Record<Who, Look> = {
  goldman: {skin: '#f7e4d2', hair: '#3a2a22', hairStyle: 'part', hat: 'fedora', hatCol: '#6b5240', hatBand: '#2a1f1a', outfit: 'suit', main: '#3d4a66', second: '#f4ead6', accent: '#d0532f', pants: '#2c3449', apron: true, glasses: true, shoe: '#2a1d1a'},
  woman: {skin: '#f8e6d6', hair: '#7a3b22', hairStyle: 'bob', hat: 'cloche', hatCol: '#2f6f73', hatBand: '#f2e3c0', outfit: 'dress', main: '#d0532f', second: '#f4ead6', accent: '#7a2f1c', dots: '#f2e3c0', shoe: '#4a2418'},
  man: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'part', hat: 'cap', hatCol: '#5a5866', outfit: 'overalls', main: '#ece0c6', second: '#4f7fa0', accent: '#f2b234', bigArms: true, mustache: true, wide: 1.18, shoe: '#3a2620'},
  grandma: {skin: '#f8e9dc', hair: '#dedbe4', hairStyle: 'bun', outfit: 'dress', main: '#8f6aa8', second: '#f7f0e2', accent: '#f2b234', lace: true, glasses: true, scale: 0.95, shoe: '#2a1d1a'},
  youngman: {skin: '#f0d2b6', hair: '#2a1f1a', hairStyle: 'slick', hat: 'boater', hatCol: '#e8c878', hatBand: '#d0532f', outfit: 'vest', main: '#f2b234', second: '#f4ead6', accent: '#2f6f73', pants: '#384a6b', shoe: '#3a2620'},
  youngwoman: {skin: '#fbeadb', hair: '#e0a040', hairStyle: 'wave', outfit: 'dress', main: '#3f9a8c', second: '#f4ead6', accent: '#2f6f73', dots: '#bfe3d8', scale: 0.97, shoe: '#7a3b22'},
  shopper: {skin: '#f7e4d2', hair: '#4a2a1e', hairStyle: 'bob', hat: 'cloche', hatCol: '#d0532f', hatBand: '#f2b234', outfit: 'dress', main: '#5b7fb5', second: '#f4ead6', accent: '#2c3449', dots: '#e9dcc0', shoe: '#2a1d1a'},
  shopper2: {skin: '#dcae8c', hair: '#1e1612', hairStyle: 'part', hat: 'fedora', hatCol: '#4a4a58', hatBand: '#d0532f', outfit: 'suit', main: '#a8443a', second: '#f4ead6', accent: '#2f6f73', pants: '#3a3a48', mustache: true, shoe: '#2a1d1a'},
  kid: {skin: '#f8e6d6', hair: '#7a4a2a', hairStyle: 'kid', hat: 'cap', hatCol: '#2f6f73', outfit: 'kid', main: '#f2b234', second: '#4a6a9a', accent: '#7a3b22', scale: 0.64, headK: 1.12, shoe: '#3a2620'},
  magee: {skin: '#f4dcc6', hair: '#b8b4b0', hairStyle: 'part', hat: 'fedora', hatCol: '#8a6a48', hatBand: '#3a2a1e', outfit: 'suit', main: '#6b5440', second: '#f4ead6', accent: '#b2391f', pants: '#4a3a2c', glasses: true, mustache: true, shoe: '#2a1d1a'},
  preacher: {skin: '#f2d4b8', hair: '#2a2024', hairStyle: 'part', hat: 'fedora', hatCol: '#26242c', hatBand: '#4a4650', outfit: 'suit', main: '#2b2a33', second: '#f8f4ea', accent: '#f8f4ea', pants: '#24232a', shoe: '#1a1618'},
  rancher: {skin: '#e2b48e', hair: '#6a4a2a', hairStyle: 'part', hat: 'fedora', hatCol: '#c89a5a', hatBand: '#6a3a1e', outfit: 'vest', main: '#8a5a32', second: '#e8d8b8', accent: '#b2391f', pants: '#4a5a7a', mustache: true, wide: 1.1, shoe: '#5a3a22'},
  cop: {skin: '#f0d0b2', hair: '#2a1f1a', hairStyle: 'part', hat: 'cap', hatCol: '#26324e', outfit: 'suit', main: '#2e3c62', second: '#e8eaf0', accent: '#d8b040', pants: '#26324e', mustache: true, shoe: '#16161c'},
  // ---- 7 more for the free kit ----
  nurse: {skin: '#f8e6d6', hair: '#4a2a1e', hairStyle: 'bob', hat: 'cloche', hatCol: '#f8f4ea', hatBand: '#3f9a8c', outfit: 'dress', main: '#f4f1ea', second: '#3f9a8c', accent: '#3f9a8c', shoe: '#f4f1ea'},
  teacher: {skin: '#f6e0cc', hair: '#5a3a26', hairStyle: 'bun', outfit: 'dress', main: '#e0a040', second: '#f4ead6', accent: '#7a3b22', glasses: true, shoe: '#4a2418'},
  banker: {skin: '#f0d8c2', hair: '#2a2024', hairStyle: 'slick', hat: 'fedora', hatCol: '#1e1e26', hatBand: '#6a6a78', outfit: 'suit', main: '#4a4a58', second: '#f8f4ea', accent: '#b2391f', pants: '#3a3a46', mustache: true, shoe: '#16161c'},
  oldman: {skin: '#f4dcc6', hair: '#e6e2dc', hairStyle: 'part', hat: 'cap', hatCol: '#6b5240', outfit: 'vest', main: '#8a6a48', second: '#efe2c8', accent: '#2f6f73', pants: '#5a4a3a', glasses: true, scale: 0.96, shoe: '#3a2620'},
  paperboy: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'kid', hat: 'cap', hatCol: '#b2391f', outfit: 'kid', main: '#e8d8b8', second: '#5a5866', accent: '#b2391f', scale: 0.7, headK: 1.1, shoe: '#2a1d1a'},
  mechanic: {skin: '#e8c4a4', hair: '#3a2a22', hairStyle: 'part', hat: 'cap', hatCol: '#2a5f9a', outfit: 'overalls', main: '#d8d0c0', second: '#2a5f9a', accent: '#d0532f', bigArms: true, wide: 1.12, shoe: '#2a1d1a'},
  baker: {skin: '#f8e6d6', hair: '#c89a5a', hairStyle: 'wave', outfit: 'dress', main: '#d0607a', second: '#fbf3e0', accent: '#8a3a5a', apron: true, dots: '#fbf3e0', shoe: '#7a3b22'},
  // ---- Hindi cast: the SAME character design as the English cast (white ball heads, ink); only clothes/accessories are Indian ----
  hero_hustler: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'slick', outfit: 'hustle', main: '#e8b53a', second: '#f4f1ea', accent: '#2a2630', pants: '#3a5a9a', shoe: '#3a2620'},
  hero_check: {skin: '#b4764a', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#3a78c0', second: '#f4f1ea', accent: '#d0432f', check: '#d0432f', pants: '#3a3a48', shoe: '#2a1d1a'},
  hero_girl: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'bun', outfit: 'kurta', main: '#e07a9a', second: '#f6e7b4', accent: '#f2c23a', pants: '#f4f1ea', dupatta: '#f2c23a', scale: 0.96, shoe: '#7a3b22'},
  chaiwala: {skin: '#a86a40', hair: '#1c1418', hairStyle: 'slick', hat: 'gandhi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#4a9a5a', second: '#f4f1ea', accent: '#2f6a3a', lungi: '#3a78c0', check: '#f4f1ea', mustache: true, shoe: '#3a2620'},
  thelewala: {skin: '#a06a40', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#f2c23a', second: '#f4f1ea', accent: '#5a3a24', check: '#c0643a', lungi: '#5aa04a', mustache: true, wide: 1.06, shoe: '#3a2620'},
  dhaba_owner: {skin: '#b07448', hair: '#1c1418', hairStyle: 'slick', hat: 'pagdi', hatCol: '#ef8a2a', outfit: 'kurta', main: '#f4f1ea', second: '#f4f1ea', accent: '#c9a26a', lungi: '#6a5aa0', check: '#f4f1ea', mustache: true, wide: 1.15, shoe: '#3a2620'},
  contractor: {skin: '#a86a40', hair: '#1c1418', hairStyle: 'slick', hat: 'cap', hatCol: '#f2c23a', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#3a78c0', check: '#3a78c0', pants: '#5a4a3a', mustache: true, glasses: true, wide: 1.12, shoe: '#2a1d1a'},
  aadhati: {skin: '#b4764a', hair: '#d8d4dc', hairStyle: 'part', hat: 'gandhi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#f4f1ea', second: '#f4f1ea', accent: '#c9a26a', pants: '#f4f1ea', glasses: true, mustache: true, wide: 1.18, shoe: '#5a3a24'},
  aunty: {skin: '#b4764a', hair: '#1c1418', hairStyle: 'bun', outfit: 'saree', main: '#3a9a5a', second: '#f2c23a', accent: '#f2c23a', wide: 1.08, shoe: '#7a3b22'},
  village_women: {skin: '#a06a40', hair: '#1c1418', hairStyle: 'bun', outfit: 'saree', main: '#d0432f', second: '#f2c23a', accent: '#f2c23a', scale: 0.96, shoe: '#5a3a24'},
  nursery_owner: {skin: '#b07448', hair: '#1c1418', hairStyle: 'part', hat: 'cap', hatCol: '#2f6a3a', outfit: 'kurta', main: '#5aa04a', second: '#f4f1ea', accent: '#2f6a3a', pants: '#f4f1ea', glasses: true, shoe: '#3a2620'},
  elder_farmer: {skin: '#9a5e38', hair: '#e6e2dc', hairStyle: 'part', hat: 'pagdi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#f4f1ea', second: '#f4f1ea', accent: '#c9a26a', lungi: '#f4f1ea', mustache: true, scale: 0.96, shoe: '#5a3a24'},
  uncle_shirt: {skin: '#b4764a', hair: '#2a2024', hairStyle: 'part', outfit: 'shirt', main: '#7ab0e0', second: '#f4f1ea', accent: '#2a5f9a', check: '#2a5f9a', pants: '#4a4a58', mustache: true, wide: 1.14, shoe: '#2a1d1a'},
  // ---- extra Western cast (English skill) ----
  captain: {skin: '#f0d2b6', hair: '#e6e2dc', hairStyle: 'part', hat: 'cap', hatCol: '#26324e', outfit: 'suit', main: '#26324e', second: '#f8f4ea', accent: '#d8b040', pants: '#26324e', mustache: true, wide: 1.1, shoe: '#16161c'},
  sailor: {skin: '#e8c4a4', hair: '#6a4a2a', hairStyle: 'part', hat: 'cap', hatCol: '#f4f1ea', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#3a5a9a', check: '#3a5a9a', pants: '#3a5a9a', shoe: '#2a1d1a'},
  widow: {skin: '#f8e6d6', hair: '#4a3a3a', hairStyle: 'bun', outfit: 'dress', main: '#2b2a33', second: '#f4ead6', accent: '#4a4650', lace: true, scale: 0.96, shoe: '#16161c'},
  doctor: {skin: '#f2d6bd', hair: '#5a3a26', hairStyle: 'part', outfit: 'suit', main: '#f4f1ea', second: '#f4ead6', accent: '#2f6f73', pants: '#3a3a46', glasses: true, shoe: '#2a1d1a'},
  judge: {skin: '#f4dcc6', hair: '#e6e2dc', hairStyle: 'part', outfit: 'suit', main: '#1e1e26', second: '#f8f4ea', accent: '#1e1e26', pants: '#1e1e26', glasses: true, wide: 1.1, shoe: '#16161c'},
  salaryman: {skin: '#f2dcc2', hair: '#1c1418', hairStyle: 'slick', outfit: 'suit', main: '#3a3a46', second: '#f8f4ea', accent: '#b2391f', pants: '#3a3a46', shoe: '#16161c'},
  showman: {skin: '#f0d8c2', hair: '#2a2024', hairStyle: 'slick', hat: 'boater', hatCol: '#f4f1ea', hatBand: '#d0432f', outfit: 'suit', main: '#f4f1ea', second: '#f8f4ea', accent: '#d0432f', pants: '#e8e0d0', mustache: true, shoe: '#5a3a24'},
  // ---- 13 more English (12-03): a gang of 3 robbers (dark clothes + eye mask, M06/M10), trades and types the stories name ----
  robber: {skin: '#f0d2b6', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#2e2c36', second: '#2e2c36', accent: '#4a4650', check: '#3e3c48', pants: '#1e1c24', mask: true, shoe: '#16161c'},
  robber2: {skin: '#e8c4a4', hair: '#3a2a22', hairStyle: 'part', outfit: 'shirt', main: '#2a3242', second: '#2a3242', accent: '#3e4a60', check: '#36405a', pants: '#1c2230', mask: true, wide: 1.06, shoe: '#16161c'},
  robber3: {skin: '#f4dcc6', hair: '#5a3a26', hairStyle: 'part', outfit: 'shirt', main: '#3a2c2a', second: '#3a2c2a', accent: '#5a4440', check: '#4a3836', pants: '#221a1a', mask: true, mustache: true, scale: 0.94, shoe: '#16161c'},
  detective: {skin: '#f0d2b6', hair: '#3a2a22', hairStyle: 'part', hat: 'fedora', hatCol: '#6b5240', hatBand: '#2a1f1a', outfit: 'suit', main: '#b8925e', second: '#f4ead6', accent: '#5a3a24', pants: '#4a3a2c', shoe: '#2a1d1a'},
  scientist: {skin: '#f4dcc6', hair: '#e6e2dc', hairStyle: 'wave', outfit: 'suit', main: '#f4f1ea', second: '#dfe8ee', accent: '#2f6f73', pants: '#4a4a58', glasses: true, shoe: '#2a1d1a'},
  reporter: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'slick', hat: 'fedora', hatCol: '#5a5866', hatBand: '#f4ead6', outfit: 'vest', main: '#8a8a96', second: '#f4ead6', accent: '#b2391f', pants: '#3a3a46', shoe: '#2a1d1a'},
  teller: {skin: '#f6e0cc', hair: '#2a1f1a', hairStyle: 'part', outfit: 'vest', main: '#2f6f5a', second: '#f8f4ea', accent: '#1e3a30', pants: '#3a3a46', glasses: true, shoe: '#16161c'},
  chef: {skin: '#f2d6bd', hair: '#3a2a22', hairStyle: 'part', hat: 'chef', hatCol: '#f8f4ea', outfit: 'suit', main: '#f4f1ea', second: '#f8f4ea', accent: '#d0532f', pants: '#3a3a46', apron: true, mustache: true, wide: 1.12, shoe: '#2a1d1a'},
  executive: {skin: '#f8e6d6', hair: '#2a1f1a', hairStyle: 'bob', outfit: 'suit', main: '#3a3a46', second: '#f8f4ea', accent: '#b2391f', pants: '#3a3a46', scale: 0.97, shoe: '#16161c'},
  waiter: {skin: '#f0d8c2', hair: '#1c1418', hairStyle: 'slick', outfit: 'vest', main: '#1e1e26', second: '#f8f4ea', accent: '#1e1e26', pants: '#1e1e26', mustache: true, shoe: '#16161c'},
  pirate: {skin: '#e2b48e', hair: '#2a1f1a', hairStyle: 'part', hat: 'tricorn', hatCol: '#1e1a1a', hatBand: '#d8b040', outfit: 'suit', main: '#8a2a2a', second: '#f4ead6', accent: '#d8b040', pants: '#2a2230', mustache: true, wide: 1.12, shoe: '#16161c'},
  tycoon: {skin: '#f4dcc6', hair: '#e6e2dc', hairStyle: 'part', hat: 'tophat', hatCol: '#1e1e26', hatBand: '#4a4650', outfit: 'suit', main: '#26242c', second: '#f8f4ea', accent: '#d8b040', pants: '#26242c', mustache: true, glasses: true, wide: 1.15, shoe: '#16161c'},
  girl: {skin: '#f8e6d6', hair: '#7a3b22', hairStyle: 'bob', outfit: 'dress', main: '#d0607a', second: '#f4ead6', accent: '#8a3a5a', dots: '#fbf3e0', scale: 0.64, headK: 1.12, shoe: '#7a3b22'},
  // ---- 10 more Hindi (12-03): everyday India, same character design ----
  bachcha: {skin: '#b07448', hair: '#1c1418', hairStyle: 'kid', outfit: 'kid', main: '#f4f1ea', second: '#3a5a9a', accent: '#d0432f', scale: 0.64, headK: 1.12, shoe: '#2a1d1a'},
  bachchi: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'bun', outfit: 'dress', main: '#e2683f', second: '#f4f1ea', accent: '#f2c23a', dots: '#f2c23a', scale: 0.62, headK: 1.12, shoe: '#7a3b22'},
  kirana_owner: {skin: '#b07448', hair: '#1c1418', hairStyle: 'part', hat: 'gandhi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#e8c878', second: '#f4f1ea', accent: '#7a5a24', pants: '#f4f1ea', glasses: true, mustache: true, wide: 1.12, shoe: '#3a2620'},
  auto_driver: {skin: '#9a5e38', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#c8a868', second: '#f4f1ea', accent: '#5a4a24', check: '#b0904e', pants: '#5a4a3a', mustache: true, shoe: '#3a2620'},
  indian_cop: {skin: '#a86a40', hair: '#1c1418', hairStyle: 'part', hat: 'cap', hatCol: '#b8985a', outfit: 'shirt', main: '#b8985a', second: '#f4f1ea', accent: '#5a4a24', check: '#a88a4e', pants: '#a88a4e', mustache: true, wide: 1.15, shoe: '#2a1d1a'},
  bank_babu: {skin: '#b4764a', hair: '#2a2024', hairStyle: 'part', outfit: 'suit', main: '#4a4a58', second: '#f4f1ea', accent: '#2a5f9a', pants: '#3a3a46', glasses: true, shoe: '#2a1d1a'},
  dadi: {skin: '#a86a40', hair: '#e6e2dc', hairStyle: 'bun', outfit: 'saree', main: '#f4ead6', second: '#c9a26a', accent: '#d0432f', glasses: true, scale: 0.94, shoe: '#5a3a24'},
  sabziwali: {skin: '#9a5e38', hair: '#1c1418', hairStyle: 'bun', outfit: 'saree', main: '#5aa04a', second: '#f2c23a', accent: '#d0432f', scale: 0.96, shoe: '#5a3a24'},
  student: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#3a78c0', check: '#3a78c0', pants: '#3a3a48', scale: 0.92, shoe: '#2a1d1a'},
  delivery_boy: {skin: '#a86a40', hair: '#1c1418', hairStyle: 'slick', hat: 'cap', hatCol: '#e2683f', outfit: 'shirt', main: '#e2683f', second: '#f4f1ea', accent: '#2a2630', check: '#c8542f', pants: '#3a3a48', scale: 0.95, shoe: '#2a1d1a'},
  // ---- 16 more English (12-03 goal: much more variety; costume = identity, one character design) ----
  firefighter: {skin: '#f0d2b6', hair: '#3a2a22', hairStyle: 'part', hat: 'hardhat', hatCol: '#c8322a', outfit: 'suit', main: '#3a3530', second: '#e8c040', accent: '#e8c040', pants: '#3a3530', mustache: true, wide: 1.1, shoe: '#16161c'},
  soldier: {skin: '#e8c4a4', hair: '#3a2a22', hairStyle: 'part', hat: 'cap', hatCol: '#5a6a3a', outfit: 'suit', main: '#5a6a3a', second: '#e8e0c8', accent: '#3a4428', pants: '#4a5832', shoe: '#2a1d1a'},
  mailman: {skin: '#f2d6bd', hair: '#5a3a26', hairStyle: 'part', hat: 'cap', hatCol: '#2f4f8a', outfit: 'shirt', main: '#7aa0d0', second: '#f4f1ea', accent: '#2f4f8a', check: '#6890c4', pants: '#2f4f8a', shoe: '#2a1d1a'},
  lawyer: {skin: '#f4dcc6', hair: '#2a2024', hairStyle: 'part', outfit: 'suit', main: '#2e2e3a', second: '#f8f4ea', accent: '#6a2a8a', pants: '#2e2e3a', glasses: true, shoe: '#16161c'},
  accountant: {skin: '#f8e6d6', hair: '#4a3a2a', hairStyle: 'bun', outfit: 'dress', main: '#6a7a8a', second: '#f4ead6', accent: '#2c3449', glasses: true, shoe: '#2a1d1a'},
  businessman: {skin: '#f0d8c2', hair: '#1c1418', hairStyle: 'slick', outfit: 'suit', main: '#22304e', second: '#f8f4ea', accent: '#c8a03a', pants: '#22304e', wide: 1.05, shoe: '#16161c'},
  mayor: {skin: '#f4dcc6', hair: '#d8d4dc', hairStyle: 'part', hat: 'tophat', hatCol: '#26242c', hatBand: '#b2391f', outfit: 'suit', main: '#5a2a2a', second: '#f8f4ea', accent: '#d8b040', pants: '#2a2230', mustache: true, wide: 1.18, shoe: '#16161c'},
  miner: {skin: '#e2b48e', hair: '#2a1f1a', hairStyle: 'part', hat: 'hardhat', hatCol: '#e8b030', outfit: 'overalls', main: '#c8b8a0', second: '#5a5a62', accent: '#e8b030', bigArms: true, mustache: true, wide: 1.12, shoe: '#2a1d1a'},
  fisherman: {skin: '#e2b48e', hair: '#e6e2dc', hairStyle: 'part', hat: 'bandana', hatCol: '#e8c030', outfit: 'overalls', main: '#e8d8b8', second: '#e8c030', accent: '#2f6f73', mustache: true, wide: 1.08, shoe: '#3a2620'},
  builder: {skin: '#f0d0b2', hair: '#3a2a22', hairStyle: 'part', hat: 'hardhat', hatCol: '#e8742a', outfit: 'overalls', main: '#f4ead6', second: '#3a5a9a', accent: '#e8742a', bigArms: true, wide: 1.15, shoe: '#2a1d1a'},
  artist: {skin: '#f8e6d6', hair: '#7a3b22', hairStyle: 'wave', hat: 'beret', hatCol: '#b2391f', outfit: 'shirt', main: '#f4ead6', second: '#f4ead6', accent: '#2f6f73', check: '#d8c8a8', pants: '#2c3449', shoe: '#2a1d1a'},
  librarian: {skin: '#f6e0cc', hair: '#8a8a96', hairStyle: 'bun', outfit: 'dress', main: '#4a6a5a', second: '#f4ead6', accent: '#2a4a3a', lace: true, glasses: true, scale: 0.97, shoe: '#2a1d1a'},
  guard: {skin: '#e8c4a4', hair: '#1c1418', hairStyle: 'part', hat: 'cap', hatCol: '#1e1e26', outfit: 'suit', main: '#1e1e26', second: '#f8f4ea', accent: '#1e1e26', pants: '#1e1e26', mustache: true, wide: 1.15, shoe: '#16161c'},
  bartender: {skin: '#f2d6bd', hair: '#3a2a22', hairStyle: 'slick', outfit: 'vest', main: '#7a2a2a', second: '#f8f4ea', accent: '#1e1e26', pants: '#1e1e26', shoe: '#16161c'},
  taxi_driver: {skin: '#dcae8c', hair: '#1e1612', hairStyle: 'part', hat: 'cap', hatCol: '#e8c030', outfit: 'shirt', main: '#e8d8b8', second: '#e8d8b8', accent: '#2a2630', check: '#e8c030', pants: '#3a3a48', mustache: true, shoe: '#2a1d1a'},
  farmer: {skin: '#e2b48e', hair: '#6a4a2a', hairStyle: 'part', hat: 'boater', hatCol: '#e8c878', hatBand: '#7a3b22', outfit: 'overalls', main: '#d0532f', second: '#4f7fa0', accent: '#e8c878', bigArms: true, wide: 1.08, shoe: '#5a3a22'},
  // ---- reel cast (12-06, 14_REEL_LOOK §5): costume = hat + uniform; tunics/smocks/jackets are the shirt outfit (collar, placket, belt) ----
  ww2_soldier: {skin: '#f0d2b6', hair: '#5a3a26', hairStyle: 'part', hat: 'helmet', hatCol: '#6c716f', outfit: 'shirt', main: '#6e7363', second: '#5c6152', accent: '#3a3c34', check: '#686d5d', pants: '#55594c', shoe: '#2a221c'},
  ww2_soldier_green: {skin: '#e8c4a4', hair: '#2a1f1a', hairStyle: 'part', hat: 'helmet', hatCol: '#5e6a3c', outfit: 'shirt', main: '#6a7444', second: '#58622f', accent: '#3a4428', check: '#646e3f', pants: '#545c36', wide: 1.05, shoe: '#3a2a1e'},
  tank_crew: {skin: '#f4dcc6', hair: '#2a1f1a', hairStyle: 'part', hat: 'padded', hatCol: '#222228', outfit: 'shirt', main: '#2c2c33', second: '#3c3c45', accent: '#1e1e24', check: '#323239', pants: '#25252b', shoe: '#16161c'},
  officer: {skin: '#f4dcc6', hair: '#6a5040', hairStyle: 'slick', hat: 'peaked', hatCol: '#5d6452', hatBand: '#2a3326', outfit: 'suit', main: '#5f6655', second: '#e8e0c8', accent: '#2a3326', pants: '#4a5042', glasses: true, mustache: true, wide: 1.06, shoe: '#16161c'},
  soviet_soldier: {skin: '#f0d2b6', hair: '#6a4a2a', hairStyle: 'part', hat: 'ushanka', hatCol: '#8a7f70', outfit: 'shirt', main: '#8c8a5c', second: '#76744a', accent: '#5a3a24', check: '#848254', pants: '#5c5a3e', wide: 1.08, shoe: '#2a221c'},
  finn_sniper: {skin: '#f2d6bd', hair: '#8a6a44', hairStyle: 'part', hat: 'furhat', hatCol: '#f1efe8', hatBand: '#3a6ab0', outfit: 'shirt', main: '#eeece4', second: '#dddbd0', accent: '#8a6a44', check: '#e4e2d8', pants: '#e6e4dc', mustache: true, shoe: '#4a3a2a'},
  pilot: {skin: '#f2d6bd', hair: '#6a4a2a', hairStyle: 'part', hat: 'pilot', hatCol: '#7a4a2a', outfit: 'kurta', main: '#6e4a30', second: '#5a3a24', accent: '#c9a24a', pants: '#5a4a3a', dupatta: '#f4f1ea', shoe: '#2a1d1a'},
  train_driver: {skin: '#f2d6bd', hair: '#3a2a22', hairStyle: 'part', hat: 'engineer', hatCol: '#3a5a9a', hatBand: '#e8eef8', outfit: 'overalls', main: '#e8dcc0', second: '#4a6aa8', accent: '#e8c040', wide: 1.05, shoe: '#2a1d1a'},
  conductor: {skin: '#f0d8c2', hair: '#2a2024', hairStyle: 'part', hat: 'peaked', hatCol: '#2a3350', hatBand: '#c9a23a', outfit: 'suit', main: '#2c3654', second: '#f8f4ea', accent: '#b2391f', pants: '#252d46', mustache: true, glasses: true, shoe: '#16161c'},
  pow: {skin: '#f2d6bd', hair: '#5a3a26', hairStyle: 'part', hat: 'cap', hatCol: '#4a5a7e', outfit: 'shirt', main: '#5a6e9c', second: '#4a5a84', accent: '#2a2a36', check: '#52668f', pants: '#4a4a56', scale: 0.97, shoe: '#2a1d1a'},
  camp_guard: {skin: '#e8c4a4', hair: '#1c1418', hairStyle: 'part', hat: 'gandhi', hatCol: '#62675a', outfit: 'shirt', main: '#666b5c', second: '#56594c', accent: '#3a3c34', check: '#5f6456', pants: '#4c5044', mustache: true, wide: 1.14, shoe: '#16161c'},
  astronaut: {skin: '#f2d6bd', hair: '#3a2a22', hairStyle: 'slick', hat: 'astronaut', hatCol: '#e8ebef', hatBand: '#3a78c0', outfit: 'shirt', main: '#eef0f2', second: '#d6dbe2', accent: '#3a78c0', check: '#e2e6ea', pants: '#e4e7eb', wide: 1.1, shoe: '#b8bcc4'},
  kid_beanie: {skin: '#f8e6d6', hair: '#3a2a22', hairStyle: 'kid', hat: 'beanie', hatCol: '#c8322a', hatBand: '#f4f1ea', outfit: 'kid', main: '#3a78c0', second: '#4a4a58', accent: '#e8c040', scale: 0.64, headK: 1.12, shoe: '#2a1d1a'},
  // ---- 15 more Hindi (12-03 goal): everyday India, same character design ----
  pandit: {skin: '#b07448', hair: '#1c1418', hairStyle: 'part', outfit: 'kurta', main: '#ef8a2a', second: '#f4f1ea', accent: '#c9372a', lungi: '#f4f1ea', check: '#f4f1ea', wide: 1.08, shoe: '#5a3a24'},
  masterji: {skin: '#b4764a', hair: '#d8d4dc', hairStyle: 'part', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#5a4a3a', check: '#d8d0c0', pants: '#5a4a3a', glasses: true, mustache: true, shoe: '#3a2620'},
  doctor_sahab: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'part', outfit: 'suit', main: '#f4f1ea', second: '#dfe8ee', accent: '#2f6f73', pants: '#3a3a46', glasses: true, shoe: '#2a1d1a'},
  nurse_didi: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'bun', hat: 'cloche', hatCol: '#f8f4ea', hatBand: '#3a78c0', outfit: 'dress', main: '#f4f1ea', second: '#3a78c0', accent: '#3a78c0', scale: 0.96, shoe: '#f4f1ea'},
  chowkidar: {skin: '#9a5e38', hair: '#1c1418', hairStyle: 'part', hat: 'cap', hatCol: '#2a3a5a', outfit: 'shirt', main: '#3a4a6a', second: '#f4f1ea', accent: '#c8a03a', check: '#34445f', pants: '#2a3a5a', mustache: true, wide: 1.1, shoe: '#16161c'},
  naai: {skin: '#a86a40', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#3a78c0', check: '#e8e4dc', pants: '#3a5a9a', mustache: true, shoe: '#2a1d1a'},
  darzi: {skin: '#b07448', hair: '#e6e2dc', hairStyle: 'part', hat: 'gandhi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#7ab0e0', second: '#f4f1ea', accent: '#e8c030', pants: '#f4f1ea', glasses: true, scale: 0.96, shoe: '#3a2620'},
  doodhwala: {skin: '#9a5e38', hair: '#1c1418', hairStyle: 'part', hat: 'pagdi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#f4f1ea', second: '#f4f1ea', accent: '#c9a26a', lungi: '#e8e0d0', check: '#e8e0d0', mustache: true, wide: 1.1, shoe: '#5a3a24'},
  sahukar: {skin: '#b4764a', hair: '#d8d4dc', hairStyle: 'part', hat: 'gandhi', hatCol: '#f4f1ea', outfit: 'kurta', main: '#e8c878', second: '#f4f1ea', accent: '#8a6a2a', pants: '#f4f1ea', glasses: true, mustache: true, wide: 1.22, shoe: '#5a3a24'},
  makaan_malik: {skin: '#b07448', hair: '#2a2024', hairStyle: 'part', outfit: 'kurta', main: '#a0704a', second: '#f4f1ea', accent: '#5a3a24', pants: '#f4f1ea', glasses: true, mustache: true, wide: 1.18, shoe: '#3a2620'},
  mummy: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'bun', outfit: 'saree', main: '#c9372a', second: '#f2c23a', accent: '#f2c23a', wide: 1.04, shoe: '#7a3b22'},
  papa: {skin: '#b4764a', hair: '#2a2024', hairStyle: 'part', outfit: 'shirt', main: '#f4f1ea', second: '#f4f1ea', accent: '#5a4a3a', check: '#c8d4e0', pants: '#5a4a3a', glasses: true, mustache: true, wide: 1.1, shoe: '#2a1d1a'},
  dadaji: {skin: '#a86a40', hair: '#f4f1ea', hairStyle: 'part', outfit: 'kurta', main: '#f4f1ea', second: '#f4f1ea', accent: '#c9a26a', pants: '#f4f1ea', glasses: true, mustache: true, scale: 0.95, shoe: '#5a3a24'},
  techie: {skin: '#b87a4e', hair: '#1c1418', hairStyle: 'slick', outfit: 'shirt', main: '#2a2a36', second: '#f4f1ea', accent: '#3a78c0', check: '#34343f', pants: '#3a5a9a', glasses: true, shoe: '#e8e8e8'},
  office_boss: {skin: '#b4764a', hair: '#2a2024', hairStyle: 'slick', outfit: 'suit', main: '#3a3a46', second: '#f4f1ea', accent: '#c9372a', pants: '#3a3a46', mustache: true, wide: 1.15, shoe: '#16161c'},
};
/** per-video costume: a new character id that keeps a base character's design (head, proportions) and changes only
 *  clothes / accessories (stories register them from their stage file) */
export function registerLook(id: string, base: Who, over: Partial<Look>) {
  (LOOKS as Record<string, Look>)[id] = {...LOOKS[base], ...over};
}
import type {Expr3} from './face3d';
export type Expr = Expr3 | 'neutral' | 'happy' | 'fake' | 'sad' | 'smirk' | 'worried' | 'surprised' | 'closed' | 'wink' | 'angry' | 'smug' | 'tired' | 'proud'
  | 'rage' | 'grin' | 'shock';   // FACES: peak-only expressions (teeth grid / big open mouth) - the defaults are small asymmetric mouths
