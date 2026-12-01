// The story-facing expression vocabulary (30 expressions the director may use) and which eyes / brows / mouth each one
// means. The drawn card characters (chars/card) translate these to the kit's painted faces.
export type Expr3 = 'neutral' | 'happy' | 'smile' | 'grin' | 'laugh' | 'smug' | 'smirk' | 'proud' | 'sad' | 'cry' | 'worried' | 'scared'
  | 'shock' | 'surprised' | 'angry' | 'rage' | 'disgust' | 'confused' | 'bored' | 'tired' | 'closed' | 'wink' | 'love' | 'determined'
  | 'sly' | 'embarrassed' | 'nervous' | 'thinking' | 'dizzy' | 'fake';
type Eye = 'dot' | 'wide' | 'happy' | 'closed' | 'line' | 'wink' | 'x' | 'heart' | 'half' | 'up' | 'tear';
type Brow = 'flat' | 'up' | 'angry' | 'worried' | 'smug' | 'none' | 'knit';
export type Mouth = 'line' | 'smile' | 'grin' | 'teeth' | 'frown' | 'o' | 'smirk' | 'wavy' | 'open' | 'laugh' | 'flat' | 'tongue';
export const FACE3: Record<Expr3, {e: Eye; b: Brow; m: Mouth; blush?: boolean; sweat?: boolean}> = {
  neutral: {e: 'dot', b: 'flat', m: 'line'}, happy: {e: 'dot', b: 'up', m: 'smile'}, smile: {e: 'happy', b: 'up', m: 'smile'},
  grin: {e: 'happy', b: 'up', m: 'grin'}, laugh: {e: 'closed', b: 'up', m: 'laugh'}, smug: {e: 'half', b: 'smug', m: 'smirk'},
  smirk: {e: 'dot', b: 'smug', m: 'smirk'}, proud: {e: 'closed', b: 'up', m: 'smile'}, sad: {e: 'dot', b: 'worried', m: 'frown'},
  cry: {e: 'tear', b: 'worried', m: 'wavy'}, worried: {e: 'wide', b: 'worried', m: 'wavy', sweat: true}, scared: {e: 'wide', b: 'worried', m: 'teeth', sweat: true},
  shock: {e: 'wide', b: 'up', m: 'o'}, surprised: {e: 'wide', b: 'up', m: 'open'}, angry: {e: 'dot', b: 'angry', m: 'frown'},
  rage: {e: 'dot', b: 'angry', m: 'teeth'}, disgust: {e: 'half', b: 'knit', m: 'wavy'}, confused: {e: 'dot', b: 'smug', m: 'wavy'},
  bored: {e: 'line', b: 'flat', m: 'flat'}, tired: {e: 'half', b: 'worried', m: 'open', sweat: true}, closed: {e: 'closed', b: 'flat', m: 'smile'},
  wink: {e: 'wink', b: 'smug', m: 'grin'}, love: {e: 'heart', b: 'up', m: 'smile', blush: true}, determined: {e: 'dot', b: 'angry', m: 'line'},
  sly: {e: 'half', b: 'smug', m: 'smirk'}, embarrassed: {e: 'happy', b: 'worried', m: 'wavy', blush: true, sweat: true},
  nervous: {e: 'dot', b: 'worried', m: 'teeth', sweat: true}, thinking: {e: 'up', b: 'smug', m: 'flat'}, dizzy: {e: 'x', b: 'none', m: 'wavy'},
  fake: {e: 'wide', b: 'up', m: 'grin'},
};
