# Camera plan: <slug> (vN)

One camera idea for the whole film: <…>
Standard: continuous camera (default, full quality; the hook is one take) | clean cuts (cheaper path)

| words | place, light | who and how big | action on words | camera (start → move → end, speed, reveals) | focus (sharp on → pull on word) | props and state | sound |
|---|---|---|---|---|---|---|---|
| s1 w0–9 | | hero + <object>, medium, place visible | <act> on w3 | frame 0 medium; fast push-in to <object> by 1.0 s (growth ≥ 1.15); drift | hero's face → pull to <object> on w3 (soft foreground: <thing>) | | bed: <place>; hit on w3 |
| s2 w10–18 | | | | continues from s1 (no cut) | | | |

Cuts: none (one continuous camera). A hard cut only if a move cannot carry the change, one line each: `Cut at s<n> w<i> "<word>": <reason>` (the same list goes into `film.js` → `cuts`).
No DOF: none. Only on purpose, one line each: `No DOF s<n>–s<m>: <reason>` (→ `film.js` → `noDof`).

Checks planned: `render.mjs --camcheck` (0 standing spans, 0 unlisted cuts, DOF on everywhere else), stills at key words, guides 10/90 %, caption band clear.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
