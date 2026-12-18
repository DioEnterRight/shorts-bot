# How long a Segment Zero Short takes when every rule is followed (2026-12-13)

[M] = measured (source named) · [D] = derived from measured numbers · [A] = assumption (no measurement yet).

## Machine time per step

| step | light Short (35–45 s, 1–2 places, ≤ 4 figures, catalog models) | heavy Short (45–60 s, 2–3 places, new models, a crowd) |
|---|---|---|
| story + voice + transcript check | 10–20 min [A] (transcript check 7.5 s for a 40 s take, faster-whisper base.en on the PC CPU [M]) | same |
| look targets (pack-only route) | < 1 min [M: look-auto is a file copy] | same |
| build `film.js` (Claude) | 1.5–3 h [A; the train-robbery session built 4 shots in ~4 h without the rules, M below] | 4–8 h [A] incl. 1–3 new models |
| staging check (`stagecheck.mjs`) per run | 40 s for 12.5 s of film (town-square) [M], ~4.6 min for 38.7 s (train-robbery, 7 figures, 67 objects) [M] | ~2–3 min per 17 s with 19 figures (golden-spike) [M] → 6–10 min per 50 s [D] |
| whole animatic stage (`sz_rules --stage animatic`: staging check, framecheck, camcheck, holes + key stills at 14 sentences, lookcheck, grid) | **12 min** for the 38.7 s train-robbery on the PC [M] | ~15–20 min per 50 s [D] |
| fix rounds (≤ 3 per stage, sz-visual habit 3) | green test film (8 s, 2 figures): round 1 = 3 machine rounds + 8 checker notes; round 2 = ~10 film edits until stagecheck + framecheck + camcheck passed (one machine iteration = 6 + 10 + 10 s for 8 s of film) [M, 2026-12-13]. The edits, not the checks, take the time: 29 min wall clock from the round-1 sheet to all machine checks passing, including tool changes [M: qc file times 20:33 → 21:02 local] → expect ~1–2 h of fixing per 40 s light Short (5× the film, more figures) [D] | 2–4 h [D] |
| independent checker (3 calls: animatic, hook, final) | per call on an 8 s film: 14–28 min and ~540k–565k tokens (rounds 2–4, a separate agent reading the key stills, the strip and, from round 4, 9 grip crops) [M, 2026-12-13]; ~45–85 min per Short for 3 calls [D]; more stills for a 40 s film [A] | same |
| hook render, final quality, ~3 s | PC GTX 1650: 1.8–6.1 s/frame → 3–9 min [M: LEDGER 2026-12-13 train-robbery] | same |
| full final render | PC GTX 1650 ~1.5 h for 40 s [M]; Modal 4×T4 8.02 s/frame/T4 → ~40 min for 40 s [D: golden-spike 523 frames in 20.2 min on 4 T4, USD 1.00, M]; light 45 s on Modal USD 0.26–0.28 [M] | Modal 2×T4 1.53 h, USD 2.63 for a heavy 45 s [M]; PC Intel iGPU 8.74 s/frame → 4.4 h per 60 s [M: CHANNEL.md] |
| sound (music plan, events, mix) + final + publish checks | 20–40 min [A] | 30–60 min [A] |

Measured reference: the train-robbery session (no gates, several rules skipped) ran 06:59–12:45 UTC = **5.8 h** for a
40 s Short including ~1.5 h of PC GPU render [M: session record + LEDGER].

## Per video, every rule on

| | light | heavy |
|---|---|---|
| wall clock, one session, cloud render | **~3–5 h** [D/A] | **~7–12 h** [D/A] |
| of which render | ~0.7 h Modal (or ~1.5 h PC GTX 1650) | ~1.5 h Modal 2×T4 |
| render cost | USD 0.3 (Modal, light) [M] | USD 2.6 (Modal, heavy) [M] |

## What it means against 10 posts a day

- 10 Segment Zero Shorts a day with every rule is **not reachable**: 10 × 3–5 h of Claude work is 30–50 h of agent
  time a day, and the bot's Claude already ran out of its weekly limit at ~4 kit videos a day (napkin, 2026-12-02) [M].
- Render money: the free Modal credit (USD 30/month, 80 % cap) covers ~9 heavy or ~90 light Shorts a month [M/D].
- Realistic with every rule: **1–2 Segment Zero Shorts a day** (mostly light, packs reused so later episodes in one world
  get cheaper, sz-visual `assets.md` §9), the other slots from the existing kit pipeline, or fewer daily posts.
- The numbers marked [A] get measured on the first full gated episode; this file is updated then.
- The checker is the bottleneck: on the green test film its blocking list went 8 notes → 2 → 1 over three rounds (round 3: the
  parcel reads unheld at the lift, a library bug: the palm inside the box). After the hands rebuild, round 4 passed with 0 blocking
  and 12 notes (15 min, 541k tokens). Rounds disagree (round 3 called a hidden carrying hand blocking, round 4 a note), so one pass
  is not a stable gate: an unattended gate needs the machine checks to catch each class the checker finds.
- What the fix rounds taught (green test film): the hard part is staging for a flat puppet (which hand faces the camera, what stands
  between the camera and a seat, keeping two people in a moving frame), not running the checks. `lib/staging.js camSide`, the
  needs list and the camera simulator idea (distance change ≥ 5 % per 1.5 s, worked out before rendering) cut the rounds.

## Two heavy Shorts a day on free GitHub runners? (owner's question, 2026-12-13)

**No.** The 1e session measured it on free runners (PR #89, `sz/ours/DECISION_RENDER.md`, runs 49126434069 and
49128964422; 4 vCPU, no GPU, SwiftShader): a FULL final frame costs 310–635 s on average (golden-spike 410 s, train-robbery
310 s) [M], so one heavy 45 s Short with every stage needs 363–525 runner-hours, 32–43 h of wall clock on the free plan's
20 concurrent jobs [D, 1e], and those 20 jobs are shared by three repos (GitHub limits page: 20 concurrent standard jobs on
Free, 6 h per job, no GPU runners on Free; public repos run free). Rough and mid renders fit on GitHub (18–42 runner-hours
per Short [D, 1e]); the hook and the final need a GPU host (Modal: a heavy 45 s final 1.53 h on 2 T4s, USD 2.63 [M]).
The second limit is Claude's time: a heavy Short with every rule is 7–12 h of build and fix work [D/A above], so two a
day is 14–24 h of agent time every day, against a weekly Claude limit the bot already hit at ~4 kit videos a day [M].
