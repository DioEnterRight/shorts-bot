# Render host decision: can free GitHub runners render 2 heavy 45 s videos a day? (prompt 1e, 2026-12-13)

**Decision: No.** Free GitHub runners cannot render 2 heavy 45 s Segment Zero videos a day at full final quality,
and not even one in the planning case. They stay in the pipeline for the cheap stages: **rough and mid on GitHub,
hook (Gate B) and final on a GPU host**. Host order stays **GitHub → Modal (free credits) → Vast.ai (prompt 1d)**. No
`github` final backend is built, and render_hosts keeps Modal as the final host.

[M] measured · [D] derived from measured numbers · [A] assumption.

## What was measured

`.github/workflows/sz-runner-bench.yml` with `sz/ours/ci/runner_bench.mjs` (the pack's render path, unedited: the
engine's own `window.render(t)` + `window.grab()`, same Chrome launch as `render.mjs`), one `ubuntu-latest` job per
film, runs 49126434069 (smoke) and 49128964422 (full), 2026-12-13.

- Runner [M]: 4 vCPU, 15.3-15.6 GiB RAM, no GPU. CPUs seen: AMD EPYC 9V74, AMD EPYC 7763, Intel Xeon 6975P-C, Intel
  Xeon Platinum 8370C. WebGL: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader
  driver)`. Peak RAM 2.1-7.0 GiB (train-robbery final the most).
- Seconds per frame [M] (one job each; the final at FULL `s=2&mb=6&mbmax=32&sh=.7`; no frame came near the 2 h cut):

| film (CPU of the full run) | rough `s=.6&sm=2048` | mid `s=1` | mid2 `s=1.5&mb=4&mbmax=16` | final: light / mean / heavy frame (sub-frames) | final mean frame of the film [D] |
|---|---|---|---|---|---|
| demo shot (Xeon 8370C) | 16.9 | 34.5 | 257.8 | 623.4 (6) / 630.5 (6) / 650.3 (6) | 634.7 |
| town-square (EPYC 9V74) | 5.8 | 13.5 | 231.4 | 195.4 (6) / 478.8 (13) / 1170.2 (32) | 483.0 |
| golden-spike (EPYC 9V74) | 8.4 | 15.0 | 201.0 | 227.3 (6) / 435.1 (11) / 1041.2 (27) | 409.8 |
| train-robbery, PR #90 (EPYC 7763) | 7.5 | 17.0 | 153.4 | 241.2 (6) / 358.0 (7) / 1517.1 (32) | 309.9 |

- A final frame costs about **36-47 s per motion-blur sub-frame** on the episode films and ~105 s on the demo shot
  (a full-screen close-up: SwiftShader is pixel-bound, where the T4 was draw-call-bound) [M]. The film's mean frame =
  a linear fit over its three frames read at its mean sub-frame count (6.0 / 13.36 / 10.57 / 6.59) [D].
- **Runner CPUs differ up to 1.73x** [D]: the same rough and mid frames on two CPUs give 8370C/9V74 1.46 and 1.41,
  7763/9V74 1.29 and 1.25, 8370C/6975P-C 1.74 and 1.64, 7763/6975P-C 1.56 and 1.55. A chunk farm gets whatever CPU
  each job lands on, so the **planning case** scales every stage to the slowest CPU seen (Xeon 8370C, x1.435 vs EPYC 9V74).
- Set-up per job: 0.5-0.6 min to the first render step (npm ci + engine install from `sz/pack`) [M]; page load 25-253 s;
  each chunk also draws one extra frame at page load (`main.js` draws `?t=` before READY) [M].
- Queueing [M]: the bench jobs waited 5-24 min for a slot. The account's 20 concurrent jobs are shared by shorts-bot,
  FlatFrameDocs and roblox-stories-bot; at 15:40 UTC the kit render farm held 12 jobs, plus 2 Makes and 3 Tickers.

## Capacity per 45 s video (1350 frames)

Model `pipeline/runner_capacity.py` (tests `tests/test_runner_capacity.py`): Gate B hook (3 s at final [A]), rough,
mid, final; each rendered twice (the render + one fix re-render); a Claude director check + fix of 1 h after each
render [A]; at most 15 of the 20 concurrent jobs; jobs of ≤ 6 h incl. 3 min set-up + one page-load frame; 24 h per video.
360 runner-h a day. Full tables: `C:\Users\Asus\shorts-bot-local\proof\2026-12-13_github1e\capacity_45s.md`.

| per 45 s video, planning case (slowest CPU) | runner-h | wall h | videos a day |
|---|---|---|---|
| heavy (golden-spike-like), every stage on GitHub | 524.5 | 43.0 | **0** |
| town-like, every stage on GitHub | 614.9 | 49.8 | 0 |
| demo-like, every stage on GitHub | 576.9 | 46.5 | 0 |
| light (train-robbery-like), every stage on GitHub | 317.3 | 29.2 | 0 |
| heavy, final rendered once (its fix re-renders only changed shots) | 294.4 | 26.6 | 0 |
| light, final rendered once | 181.6 | 19.1 | 1 |
| heavy, **rough + mid only** on GitHub | 28.5 | 5.9 | 12 |
| light, **rough + mid only** on GitHub | 24.0 | 5.6 | 15 |

As measured (each film on the CPU it got) the heavy video needs 363.3 runner-h and 32.2 h of wall with every stage on
GitHub, and 204.7 runner-h / 20.6 h with the final rendered once: one heavy a day at best, never two (2 x 204.7 = 409 >
360 runner-h), and the slowest runner breaks even that one.

## What GitHub can do per day

- **Rough + mid for every video**: 18-42 runner-h and 5-7 h wall per 45 s video (two renders each, director checks
  included) → 8-20 videos a day of room; 2 a day use 15-23 % of the 360 runner-h. Mid at the skill's cheaper-path
  quality (`s=1.5&mb=4&mbmax=16`) costs 7-17x `s=1` and does not pay on a runner.
- **A whole light video** (≈ 6.6 sub-frames per frame, like train-robbery) only if the final renders once and its fix
  re-renders only the changed shots: 1 a day, 19 h wall in the planning case, ~50 % of the day's slots.
- **Hook and final of a heavy video: no**: the 3 s hook alone is 25-42 runner-h (two renders), the heavy final
  159-230 runner-h per pass (as measured / planning case).

## Consequences

- Host order: rough and mid → GitHub (free, no GPU); hook (Gate B) and final → Modal T4 through `render_hosts`
  (golden-spike 8.02 s/frame per T4, USD 2.63 per heavy 45 s final, 1c) → Vast.ai once Modal's credits run out (1d).
- Money (for 1d): 2 heavy a day with the hook (≈ USD 0.20 a render: 90 frames x 8.02 s + 110 s start on one T4 [D]) and the final on Modal ≈ USD 340 a month with a
  full fix re-render of the final, ≈ USD 180 with a single pass [D] — far above Modal's ~USD 24 of usable free credit
  and the ₹4,000 (≈ USD 44 at ₹90) monthly cap. 2 heavy a day at full final need a GPU host about 4-8x cheaper per frame
  than Modal's T4, or partial fix re-renders; 1d measures Vast.ai against this.
- The cheap stages need a `github` backend for the whole-film rough and mid renders (chunks as matrix jobs, frames as
  artifacts, concat): next step for the prompt that wires SZ into the Make (3rd prompt). Rough and mid frames (6-35 s)
  render fine through `render.mjs` as shipped; a final or mid2 frame on a runner (150-1500 s) would hit Puppeteer's
  180 s protocol timeout inside `render.mjs` (default `protocolTimeout` 180 000 ms in puppeteer-core 24.43.1).
- The 15 slots assume the kit render farm (12 jobs at 15:40 UTC) retires when SZ replaces the kit pipeline. Until then
  ~5 slots are free: rough + mid of a heavy 45 s video still fit in a day on 5 slots (28.5 runner-h ≈ 6 h + checks) [D].
- Terms: GitHub's Actions terms forbid "Any activity that places a burden on our servers, where that burden is
  disproportionate to the benefits provided to users" and say "excessive usage may result in the restriction of access to
  GitHub-hosted runners from your account" (docs.github.com, Terms for Additional Products and Features, Actions,
  effective 2026-08-27). Hundreds of runner-hours of rendering a day on one account is the kind of use that clause
  covers; rough and mid (~50 runner-h a day for 2 videos) are a small, steady load.

## Not measured

- More than one Chrome per runner (RAM allows ~2; SwiftShader already uses the 4 vCPUs, so little gain is expected) [A].
- The real hook length and the real fix re-render share of a gated episode (sz/ours/ESTIMATE.md [A] values used).
