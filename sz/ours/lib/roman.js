// lib/roman.js: Roman captions for a Hindi episode (owner: Devanagari voice, Roman Hinglish on screen).
// The pack's caption layer (core/captions.js) draws each voice word's `w`. timeline.json keeps `w` in Devanagari (the transcript and
// timeline checks read it) and carries the caption spelling in `roman` (tools/vo_edge.py fills it from each line's "roman" in lines.json).
// Call it first thing in build(ctx) of a Hindi film; the captions are made after build, so they draw the Roman words:
//   import * as L from './core/layout.js'; import { romanCaptions } from './lib/roman.js';  …  export async function build(ctx) { romanCaptions(L); …
// tools/sz_rules.py (animatic stage) fails a Hindi film that does not call it. Returns how many words now show their Roman spelling.
export function romanCaptions(L) {
  let n = 0;
  for (const w of L.WORDS) if (w.roman) { if (w.dev === undefined) w.dev = w.w; w.w = w.roman; n++; }
  return n;
}
