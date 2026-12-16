# Render host decision: can free GitHub runners render 2 heavy 45 s videos a day? (prompt 1e, 2026-12-13/14)

**Decision: No for the final, as the rules stand.** On SwiftShader (what Chrome uses on a runner) free GitHub runners
cannot render 2 heavy 45 s Segment Zero videos a day at full final quality, not even one heavy video in the planning
case. **They can do the cheap stages: the Gate B hook, rough and mid for every video** (46-64 runner-h and 9-10 h wall
per heavy 45 s video, 5-7 such videos a day of room). No `github` final backend is built; `render_hosts` is left as it is.

Mesa lavapipe, a second CPU rasteriser, is 4.1-5.2x faster on a final frame on the same runner, and with it 2 heavy
videos a day **would fit** (131 runner-h and 17 h per heavy video in the planning case; 2 a day holds while a heavy
video stays under 180 runner-h). It is not used because it gives different pixels and fails the picture check fixed
before the run (SSIM ≥ 0.99 against SwiftShader on every frame; 0.970 on golden-spike): its procedural sky clouds take
another shape. That check compared with SwiftShader, which is not the final's picture either: the real final rendered on
a T4 GPU draws a third sky that both CPU rasterisers miss by the same margin. In the stills looked at (worst-difference
crops of four films) characters, sets and props match and nothing looks broken; lavapipe's sky is as stable as
SwiftShader's and the same on every runner CPU model seen (no chunk seams). Stills only: no video was compared. **It
flips to Yes if the owner accepts runner renders whose sky differs from SwiftShader's** (as the GPU final's already
does). Paid hosts were not checked, timed or estimated in this prompt (owner: "only check the free run"; they will ask
for the paid ones).

[M] measured · [D] derived from measured numbers · [A] assumption.

## What was measured

`.github/workflows/sz-runner-bench.yml` with `sz/ours/ci/runner_bench.mjs` (the pack's render path, unedited: the
engine's own `window.render(t)` + `window.grab()`, same Chrome launch as `render.mjs`), one `ubuntu-latest` job per
film. Runs 49126434069 (smoke), 49128964422 (full), 49139153675 (Chrome processes per runner), 49144889716,
49171659109, 49173611553 and 49183508363 (WebGL rasterisers), 2026-12-13/14. Every job of every run finished green
except 49139153675's town-square job (lost its runner at 4 Chromes); 49144889716 ran green but measured nothing (see below).

- Runner [M]: image `ubuntu-26.04` 20261129.15.1 (that is what `ubuntu-latest` is now), Google Chrome 158.0.8127.88,
  4 vCPU, 15.3-15.6 GiB RAM, no GPU. CPUs seen: AMD EPYC 9V74, AMD EPYC 7763, Intel Xeon 6975P-C, Intel Xeon Platinum
  8370C and 8573C, AMD EPYC 9V45. WebGL: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Peak
  RAM with one Chrome 2.1-7.0 GiB (train-robbery final the most).
- Seconds per frame [M] (one job each; the final at FULL `s=2&mb=6&mbmax=32&sh=.7`; no frame came near the 2 h cut):

| film (CPU of the full run) | rough `s=.6&sm=2048` | mid `s=1` | mid2 `s=1.5&mb=4&mbmax=16` | final: light / mean / heavy frame (sub-frames) | final mean frame of the film [D] |
|---|---|---|---|---|---|
| demo shot (Xeon 8370C) | 16.9 | 34.5 | 257.8 | 623.4 (6) / 630.5 (6) / 650.3 (6) | 634.7 |
| town-square (EPYC 9V74) | 5.8 | 13.5 | 231.4 | 195.4 (6) / 478.8 (13) / 1170.2 (32) | 483.0 |
| golden-spike (EPYC 9V74) | 8.4 | 15.0 | 201.0 | 227.3 (6) / 435.1 (11) / 1041.2 (27) | 409.8 |
| train-robbery, PR #90 (EPYC 7763) | 7.5 | 17.0 | 153.4 | 241.2 (6) / 358.0 (7) / 1517.1 (32) | 309.9 |

- A final frame costs about **36-47 s per motion-blur sub-frame** on the episode films and ~105 s on the demo shot
  (a full-screen close-up: SwiftShader is pixel-bound) [M]. The film's mean frame = a linear fit over its three frames
  read at its mean sub-frame count (6.0 / 13.36 / 10.57 / 6.59) [D].
- Repeatable [M]: town-square frame 0 took 195.4 s in the full run and 194.3 s in run 49144889716 (both EPYC 9V74);
  golden-spike frame 211 (11 sub-frames) took 564.6 s on an EPYC 7763 and 369.1 s on a Xeon 6975P-C, in line with the
  CPU factors below.
- **Runner CPUs differ up to 1.73x** [D]: the same rough and mid frames on two CPUs give 8370C/9V74 1.46 and 1.41,
  7763/9V74 1.29 and 1.25, 8370C/6975P-C 1.74 and 1.64, 7763/6975P-C 1.56 and 1.55. A chunk farm gets whatever CPU
  each job lands on, so the **planning case** scales every stage to the slowest CPU seen (Xeon 8370C, x1.435 vs EPYC 9V74).
- Set-up per job: 0.5-0.6 min to the first render step (npm ci + engine install from `sz/pack`) [M]; page load 25-591 s
  (the cold first frame, shader compile included); each chunk also draws that one extra frame at page load (`main.js`
  draws `?t=` before READY) [M].
- Queueing [M]: the bench jobs waited 5-24 min for a slot. The account's 20 concurrent jobs are shared by shorts-bot,
  FlatFrameDocs and roblox-stories-bot; at 15:40 UTC on 13 Dec the kit render farm held 12 jobs, plus 2 Makes and 3 Tickers.

### More Chrome processes per runner: no gain [M]

Run 49139153675, golden-spike frame 211 (11 sub-frames), EPYC 7763, the same FULL final frame in P parallel Chromes:

| Chromes on one runner | s per frame (each) | throughput vs one | CPU busy | peak RAM GiB |
|---|---|---|---|---|
| 1 | 564.6 | 1.00x | 94 % | 4.98 |
| 2 | 1140.4 / 1135.3 | 0.99x | 99 % | 9.56 |
| 4 | 2362.8-2450.0 | 0.95x | 100 % | 15.49 (of 15.6) |

One Chrome already keeps the 4 vCPUs 94 % busy: SwiftShader is CPU-bound and splits its raster over every core. The
town-square job of the same run lost its runner during the P = 4 step ("The hosted runner lost communication with the
server"): four Chromes fill the RAM. One Chrome per runner stays.

### Other WebGL rasterisers (Mesa llvmpipe / lavapipe) [M]

How to get them on the runner (headless Chrome 158, Mesa 26.2.4, LLVM 22.1.2): apt `mesa-vulkan-drivers`, env
`VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json LP_NUM_THREADS=4`, Chrome flags `--no-sandbox
--disable-gpu-sandbox --use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan
--disable-vulkan-surface` → `ANGLE (Mesa, Vulkan 1.4.354 (llvmpipe (LLVM 22.1.2 256 bits) (0x00000000)), llvmpipe)`
(lavapipe). Without `--disable-vulkan-surface` there is no context. llvmpipe over GL works only headful under Xvfb
(`--ozone-platform=x11 --use-gl=angle --use-angle=gl`). Run 49144889716 got no context at all: the harness dropped the
Chrome flags (fixed in 3d367ff; about 6 idle runner-h).

Run 49171659109, town-square frame 0 at FULL final on a Xeon Platinum 8573C: SwiftShader 214.2 s, lavapipe 43.6 s
(4.9x), llvmpipe GL 54.7 s (3.9x). Lavapipe went on to the paired test.

Run 49173611553, paired on the same runner (the same 5 FULL final frames per film, plus one rough and one mid frame):

| film (CPU) | final frame SwiftShader → lavapipe, s | final speed-up | rough | mid | SSIM vs SwiftShader, lowest frame | pixels off > 24/255, worst frame |
|---|---|---|---|---|---|---|
| demo (EPYC 9V74) | 460-483 → 100-104 | 4.63x | 2.46x | 3.44x | 0.991 | 0.009 % |
| golden-spike (EPYC 9V74) | 228-1040 → 54-240 | 4.14x | 1.93x | 2.70x | **0.970** | **12.0 %** |
| town-square (Xeon 8573C) | 213-1269 → 44-258 | 4.78x | 2.28x | 3.45x | **0.988** | 0.030 % |
| train-robbery (Xeon 8573C) | 206-1303 → 42-270 | 5.22x | 4.19x | 5.00x | **0.981** | **6.6 %** |

Final speed-up = the film's 5 SwiftShader frame times over its 5 lavapipe ones. Peak RAM 3.9-5.4 GiB on lavapipe,
3.6-7.1 GiB on SwiftShader. Lavapipe page load 29-133 s.

**Picture.** The pass rules were written before the run
(`C:\Users\Asus\shorts-bot-local\proof\2026-12-13_github1e\lavapipe_pass_criteria.md`, results and an addendum
appended there). Against SwiftShader, SSIM ≥ 0.99 on every frame fails on three films: the procedural sky clouds take
another shape (golden-spike frames 0 and 211, the train-robbery night cloud at frame 296) and motion-blur streak edges
differ (golden-spike frame 123, up to 48/255); elsewhere only anti-aliasing and 8-bit rounding differ (p99 6-9/255).
Lavapipe matches SwiftShader byte for byte on no frame. But SwiftShader is not the real final either: the golden-spike
final rendered on a Tesla T4 GPU in prompt 1c (`ANGLE (NVIDIA, Vulkan 1.4.357 (NVIDIA Tesla T4 (0x00001EB8)), NVIDIA)`)
draws a third sky, and both CPU rasterisers miss it by the same margin (SSIM frame 0 / 211: SwiftShader 0.951 / 0.945,
lavapipe 0.945 / 0.944; the sky-free frame 123 is 0.978 for both, the video codec's floor). Likely cause, not isolated:
golden-spike's sky (preset `desert_day`, `world/sky_desert.js:53`) hashes with `fract(sin(dot(p, ...)) * 43758.5453)`,
and each rasteriser computes `sin` of large arguments differently. Lavapipe's sky does not boil: frame-to-frame change in
the sky band, and its high-frequency part, match SwiftShader within 3 % on all four films.

**Same picture on every runner CPU model seen.** Run 49183508363 (golden-spike frames 0 and 211, 6 jobs): byte-identical
on every AMD runner (EPYC 7763 x3, EPYC 9V45, and EPYC 9V74 in run 49173611553) and on both Intel Xeon 8573C runners; AMD
vs Intel mean 0.004/255, max 6/255, SSIM 0.99998. The clouds are the same on these CPUs, so chunks rendered on them would
not seam. SwiftShader is byte-identical across CPUs (town-square frame 0 f687785d99dec2f7 on EPYC 9V74 and Xeon 8573C).

**Stills looked at** (`proof/2026-12-13_github1e/lavapipe/cmp/`: side-by-side sheets with diff maps for golden-spike 0,
123, 211, train-robbery 296, town-square 238, the T4 triptychs for golden-spike 0 and 211, and 1.5x crops of the
worst-difference 300 px window of train-robbery 296, town-square 238, demo 138 and golden-spike 211): characters, sets,
props and captions match; the sky clouds differ in shape between all three rasterisers; nothing looks broken. No video
was compared.

**Capacity on lavapipe** (`C:\Users\Asus\shorts-bot-local\proof\2026-12-13_github1e\capacity_lavapipe.md`, the same
model with the paired rates; the planning case uses lavapipe's own CPU factors measured on golden-spike frames 0 and 211:
EPYC 9V74 1.0, EPYC 7763 1.38, Xeon 8573C 1.15, EPYC 9V45 0.80; Xeon 8370C and 6975P-C were not seen on lavapipe):

| per 45 s video, every stage on GitHub | lavapipe runner-h / wall h / a day, as measured | planning case (EPYC 7763) | SwiftShader in the same paired run, planning case |
|---|---|---|---|
| heavy (golden-spike-like) | 96.7 / 14.4 / 3 | 131.2 / 16.7 / **2** | 530.1 / 43.3 / 0 |
| town-like | 103.8 / 14.9 / 3 | 123.4 / 16.2 / 2 | 625.4 / 50.5 / 0 |
| demo-like | 99.5 / 14.6 / 3 | 135.0 / 17.0 / 2 | 619.7 / 49.3 / 0 |
| light (train-robbery-like) | 51.5 / 11.4 / 6 | 60.6 / 12.0 / 5 | 321.4 / 29.4 / 0 |

2 heavy a day holds while a heavy video stays under 180 runner-h (360 / 2): 37 % headroom over the planning case.
So lavapipe is not turned down for speed or seams, but because its pixels differ from SwiftShader's and the check fixed
before the run required them to match. SwiftShader stays the rasteriser on runners.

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
| heavy, **hook + rough + mid** on GitHub | 64.3 | 10.3 | 5 |
| light, **hook + rough + mid** on GitHub | 45.9 | 9.1 | 7 |
| heavy, rough + mid only | 28.5 | 5.9 | 12 |

As measured (each film on the CPU it got) the heavy video needs 363.3 runner-h and 32.2 h of wall with every stage on
GitHub, and 204.7 runner-h / 20.6 h with the final rendered once: one heavy a day at best, never two (2 x 204.7 = 409 >
360 runner-h), and the slowest runner breaks even that one. A light video with the final rendered once is 161.4
runner-h / 17.8 h as measured (2 a day) and 181.6 / 19.1 h in the planning case (1 a day). Hook + rough + mid of a heavy
video: 46.1 runner-h / 9.1 h as measured, 64.3 / 10.3 h planning.

## What GitHub can do per day

- **Hook (Gate B) + rough + mid for every video**: 41-80 runner-h and 9-11 h wall per 45 s video (two renders each,
  director checks included) → 4-8 videos a day of room; 2 heavy a day use 26-36 % of the 360 runner-h.
- **Rough + mid only**: 18-42 runner-h and 5-7 h wall → 8-20 videos a day. Mid at the skill's cheaper-path quality
  (`s=1.5&mb=4&mbmax=16`) costs 7-17x `s=1` and does not pay on a runner.
- **A whole light video** (≈ 6.6 sub-frames per frame, like train-robbery) only if the final renders once and its fix
  re-renders only the changed shots: 1 a day in the planning case (19 h wall, ~50 % of the day's slots).
- **The final of a heavy video on SwiftShader: no**: 159-230 runner-h per pass (as measured / planning case).

## The owner's CPU-only fast-render ideas: do they help?

**Answer: one idea really helps, the rasteriser swap: Mesa lavapipe is 4.1-5.2x faster on a final frame, and with it
2 heavy videos a day would fit on free runners. It is a "not exact" change (different pixels; the brief's other item
asks for hash-identical changes only), and its picture check against SwiftShader, fixed before the run, fails on the
sky, so it is held back; SwiftShader does not match the GPU final either. The other ideas save under 3 % each, nothing,
or were not measured.** The relayed list holds both "backend bake-off" and "only hash-identical changes"; a different
rasteriser can never be hash-identical, so it was judged by the picture check instead (the 14 Dec research session
classes it the same way: "Not exact: different pixels. Needs picture-match evidence"). The master prompt itself is not on disk; this answers the idea
list as relayed (the same 8 ideas the 14 Dec free-render research session was given). Rule kept: no quality cut;
byte-identical, or checked against the SwiftShader frame.

| idea | status | cuts runner time? | evidence |
|---|---|---|---|
| backend bake-off (SwiftShader / lavapipe / llvmpipe) | measured | **yes**: lavapipe 4.1-5.2x final, 1.9-5.0x rough/mid; 2 heavy a day fit | fails the picture check against SwiftShader (sky), so held back; "Other WebGL rasterisers" above |
| more Chrome per runner | measured | no | 0.99x with 2, 0.95x with 4; 4 fill the RAM and can lose the runner [M] |
| persistent browser, compile once + warm-up | bounded from measured numbers | ≤ 3 %, and already done | `render.mjs` keeps one browser per chunk; the page load (cold frame + shader compile) is 25-591 s once per chunk, ≤ 3 % of a 6 h chunk [M/D] |
| raw pixels to ffmpeg instead of screenshots/PNG | bounded from measured numbers | < 0.02 % for the transfer | the engine already reads its own canvas (`grab()`), not a page screenshot; transfer 0.01-0.04 s of a 195-1517 s frame [M]; the JPEG encode inside `grab()` was not timed |
| lossless intermediate (libx264rgb / FFV1) | not measured | not a speed item | drops one lossy JPEG generation: a quality item for the final encode; changes output bytes [A] |
| sharding with a seam check | derived | wall time only | already how the farm works (chunks); runner-hours per video stay the same; the seam check is a QC step worth keeping |
| pinned runner image | measured (image drift) | not a speed item | `ubuntu-latest` already moved to `ubuntu-26.04` (Chrome 158, Mesa 26.2.4) [M]; pin the bot's render jobs to the image that was measured |
| hash-identical changes only | rule | - | kept for the exact ideas; the rasteriser swap cannot meet it and was judged by the picture check |

The time sits in the rasteriser: a FULL final sub-frame is 36-47 s of SwiftShader work at 94 % CPU [M], and JS,
page load, transfer and encode are each under a few percent. Only fewer pixels or sub-frames (a quality cut, not
allowed) or a faster rasteriser can cut it; the one on offer draws a different sky.

## Consequences

- Rough, mid and the Gate B hook can run on GitHub: they need a `github` backend for whole-film renders (chunks as
  matrix jobs, frames as artifacts, concat), next step for the prompt that wires SZ into the Make. Rough and mid frames
  (6-35 s) render fine through `render.mjs` as shipped; a hook or final frame on a runner (195-1517 s) would hit
  Puppeteer's 180 s protocol timeout inside `render.mjs` (default `protocolTimeout` 180 000 ms in puppeteer-core
  24.43.1), so the hook needs the timeout lifted in our wrapper (the pack stays unedited).
- The sky depends on the rasteriser: a hook, rough or mid rendered on a runner (SwiftShader or lavapipe) never shows
  the sky of a final rendered on a GPU. Which rasteriser the cheap stages use is open; SwiftShader stays (`render.mjs`
  as shipped picks it on a runner). Lavapipe would cut hook + rough + mid of a heavy video from 64.3 to 23.0 runner-h
  (planning case). Pin the render jobs' runner image so Chrome and Mesa do not drift under them.
- On SwiftShader, the final has no free host that does 2 heavy a day at full quality. Paid hosts: not checked in this prompt; the
  owner will ask. `render_hosts` keeps its current final host until then.
- The 15 slots assume the kit render farm (12 jobs at 15:40 UTC) retires when SZ replaces the kit pipeline. Until then
  ~5 slots are free: rough + mid of a heavy 45 s video still fit in a day on 5 slots (28.5 runner-h ≈ 6 h + checks) [D].
- Terms: GitHub's Actions terms forbid "Any activity that places a burden on our servers, where that burden is
  disproportionate to the benefits provided to users" and say "excessive usage may result in the restriction of access to
  GitHub-hosted runners from your account" (docs.github.com, Terms for Additional Products and Features, Actions,
  effective 2026-08-27). Hundreds of runner-hours of rendering a day on one account is the kind of use that clause
  covers; hook + rough + mid (~90-130 runner-h a day for 2 videos) is a smaller, steady load. The 14 Dec free-render
  research (`proof/2026-12-14_free-render-research/REPORT.md`) flags a further clause for the owner.

## Not measured

- The real hook length and the real fix re-render share of a gated episode (sz/ours/ESTIMATE.md [A] values used).
- JPEG encode time inside `grab()` on its own.
- A GPU render of town-square, train-robbery or the demo shot (only golden-spike's T4 final exists to compare).
- Lavapipe on the train-robbery night sky across CPUs (golden-spike's day sky was checked).

## Addendum: prompt 1e2 (14-15 Dec 2026)

**Still No.** The `github` backend now exists (`sz/ours/ci/film_render.mjs`, `pipeline/github_render.py`,
`.github/workflows/sz-render.yml`), but no free renderer is both fast enough and equal to SwiftShader's picture.

- **Lavapipe failed the full-film check** (golden-spike, all 523 frames, sky masked, run 49331793204): p99 colour difference
  above 8/255 on 432 frames, SSIM below 0.99 on 54. Flicker and the capability report pass. Shiny metal reflects lavapipe's
  different clouds. It is not the default. Accepting those reflections, like the sky itself, is the owner's call.
- **Runner-hours per heavy 45 s video** (every stage, 20 % of the frames redrawn once, with the replay below and the plan
  jobs): SwiftShader 235, lavapipe 56.
- **2 heavy videos a day: no-go.** The render queue may use 8 of the account's 20 slots, 173 slot-hours a day with 10 % kept
  for retries, and the daily kit farm already uses 98 of them.
- **The slot test failed.** While the full film rendered, Post waited up to 61 minutes (up to 12 without the kit farm running
  beside it). The first cap, 11, had missed a fourth repo on the account.
- **The frame cache works, hash-proven on lavapipe** (one expression edited near the end of golden-spike, runs 49541078508 and
  49560681254): of 36 frames, 27 were reused and 9 drawn. All 27 match a fresh uncached draw byte for byte on the same CPU
  vendor (AMD), and the 9 new ones match the other uncached draw (Intel). Across vendors no frame is byte-equal, so a film
  fixed with the cache can mix both. Not tested on SwiftShader.
- **A frame depends on the frames before it.** A shard that loads the page just before its first frame draws ghost shadows of
  figures that were never posed. Shards now load at the film's start and replay the skipped frames undrawn. The Modal GPU
  final has the same fault (its processes also start mid-film), so it is no reference for shadows until that is fixed.

## Addendum: prompt 1e3 (15-16 Dec 2026)

- **The sky was one function.** The engine's noise is `fract(sin(x) * 43758.5)`, which turns the last bits of `sin` into another
  random pattern. With SwiftShader's own sine in every shader (`sz/ours/ci/glsl_sin.js`) lavapipe draws SwiftShader's clouds and
  reflections. On a local PC 18 of 18 FULL frames spread over golden-spike pass without a sky mask (worst SSIM 0.9941, worst p99 7
  of 255), and a blind judge calls the skies the same. The port costs no time.
- **Posting comes first.** The kit farm and the Segment Zero renders share a cap of 8 of the account's 20 slots, and a Segment
  Zero shard gives its slot back when the farm starts or another job waits. Every matrix in a workflow needs a cap (tested).
- **2 heavy videos a day: still no on this account.** About 58 slot-hours a day are free beside the kit farm: 1 heavy video on
  lavapipe (56 h), none on SwiftShader (235 h). A second account with its own 20 slots has 432: 7 on lavapipe, 1 on SwiftShader.
