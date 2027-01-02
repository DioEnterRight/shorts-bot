# Builders, briefs and models

## Default: one session, one module at a time

Parallel building sessions look fast and usually are not: each one reloads context and writes interfaces for the others, and interfaces cost more than content. In real production five parallel sessions used half a weekly limit in an hour without producing a second of film, and four builders emptied a 5-hour window in about 45 minutes. One session that builds one module, then the next, is the default.

**Reading other modules is the most expensive part of a session.** Read status files and headers, not whole modules; cut long lines when grepping (`cut -c1-300`).

## When to use builders (subagents, or ultracode)

Use a builder for a self-contained module (a vehicle, a set, the cast's costumes) when the director has other work in the meantime, and the user agreed to the usage. At most 2–3 at once on Max, 1 on Pro.

- **Ultracode** (`/effort ultracode`; on Pro enable Dynamic workflows in `/config` first) runs such parts as a workflow with a checker per part. Warn the user before each run with a rough size.
- Each builder: Opus 5.5 at xhigh (or Fable 5.2 on Max), its own brief, **one owner per file**.
- A builder saves a **runnable module first**, then iterates (an interruption still leaves something usable).
- At most **two still rounds and ~8 images** per builder; fine-tuning against the target stays with the director.
- A second round goes to the **same** builder (continue it with its context) with a concrete list from the film's cameras, not from the studio view.
- While builders work, the director wires finished modules into the film and renders with placeholders (`ph=`) or frozen copies (`mod=`) for modules in progress.
- Copy targets into the episode (`refs/`) **before** starting builders and give the paths in the brief.

## The brief (`templates/brief.md`, keep it under ~3 KB)

```markdown
# Brief: props/boat.js (only this file and props/boat_*.js may be changed)
Contract: build(ctx) → { group, set({ sail, wet, tilt }), anchors: { helm, bow } }, demo(ctx); placeholder props/boat_ph.js stays.
Size: 11.4 m long, 3.1 m beam, mast 9 m; origin at the waterline centre, bow toward −z.
Targets: refs/M03_boat_sheet.jpg (shape, four views), refs/K02_frame0.jpg (look in the film light).
Detail (everything the camera can read): planks with seams, nails, rope coils, cleats, a patched sail, worn paint edges, a wet dark band at the waterline, three tones of one paint, bare wood, rope, rusty iron.
Cameras to check: film cameras at w12, w40, w77 (film.js → camAt).
Deliver: runnable module first, then at most two still rounds; sheet qc/boat/r2/sheet.jpg with the target next to each still.
Do not: change layout.js, post, light states or other modules; do not read other modules beyond their headers.
```
Write the detail density in words. "Simple", "clean", "background" produce soulless blocks.

## Models and effort (summary; full table in `org-start`)

| | Max / Ultra | Pro |
|---|---|---|
| director (camera, look decisions, checking stills, gates) | Fable 5.2, xhigh | Opus 5.5, xhigh |
| builders | Opus 5.5 xhigh or Fable 5.2 | Opus 5.5 xhigh, one at a time |
| checker subagent | Opus 5.5 high | Opus 5.5 high |

Claude cannot see the effort setting; if the user is not on xhigh for this step, say what they lose (more rounds, simpler models, more errors reaching them).

## Usage hygiene

- Before a long build, write `STATUS.md` (what is done, what is next, which files are in progress).
- Prefer one small round with stills over a long render.
- Don't re-read big files; keep briefs short; stop builders that drift outside their files.
- If the 5-hour window is close to empty, finish the current module to a runnable state and stop cleanly.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
