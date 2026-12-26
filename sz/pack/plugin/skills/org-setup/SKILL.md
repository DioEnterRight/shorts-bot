---
name: org-setup
description: Installer and environment check for the Outrichguy style skill pack. Use when the user sets up a new channel workspace, installs the production engine, installs or repairs the tools (Node, git, ffmpeg, Python, Chrome, three.js, Puppeteer, Remotion) on macOS or Windows, connects or tests the ElevenLabs or Epidemic Sound connectors, runs the doctor check or the 2-second test render, when a render, voice or music step fails because something is missing, or when the user updated the pack and wants the new extras in an existing channel (never a reinstall).
---

> **Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.**
>
> Channel: @outrichguy | https://outrichguy.com · https://www.youtube.com/@outrichguy

# Setup: from an empty folder to the first frame in the style

## 0. An existing channel after a pack update: add the extras, never reinstall

If the workspace already has `engine/` (a channel set up with an earlier pack, e.g. 1.1.0), **do not run the setup path again**: Node, Chrome, three.js, the engine, the look pack and every episode stay as they are. Say it first: "Your channel and your episodes keep working exactly as they are. The update only adds new things."
1. `node "<skill>/scripts/doctor.mjs"`: the row "pack extras in this channel" says whether the extras are in.
2. If not (or the user says "add the new extras" / "update the engine and tools"): `node "<skill>/scripts/install-engine.mjs" --extras` (a few seconds). It adds new engine files, updates the engine files the user never changed (checked against `scripts/engine-history.json`), keeps every engine file the user changed (the new version goes next to it as `<file>.new`; tell the user which and offer to merge by hand only if they want), refreshes `tools/`, adds new look-pack images. It never touches `episodes/`, `packs/` or `qc/`.
3. Tell the user in plain words what it did, run the doctor once more (the row is OK now), and continue where they were. Existing episodes render exactly as before (each has its own engine copy); new episodes start with `node tools/new-episode.mjs <slug>` and get the new defaults. `render.mjs --camcheck` only reports (never fails) on episodes made before the camera and focus rules.
Never use `--update` (a full engine swap) for a pack update unless the user asks for it.

Goal: in one session the user has a channel workspace, every tool installed and checked, **the production engine installed and its example hook frame rendered on their GPU** (the first frame in the Outrichguy style, minutes after the install), and the connectors tested (or a manual fallback written down). Typical time: 20–45 minutes, mostly downloads.

**The path is always the same, in this order:** direction interview → workspace → **preflight** (the doctor) → install what is missing → project tools → GPU test → engine → **the demo shot** → connectors → a green **READY** summary. Say at the start: "This takes 30–60 minutes, mostly downloads. At the end you will see a finished 5-second shot in our style, rendered on your own computer." In beginner mode (`org-start`), after every numbered step say what the user should now see.

Rules for this step:
- **The user runs anything that needs their password or a sign-in** (the Homebrew installer, system dialogs, connector sign-ins, accepting terms). Claude gives the exact command or click path and waits.
- **Never ask for API keys, passwords or tokens in chat.** Connectors sign in through their own windows. If a key is pasted, tell the user to revoke it.
- Ask before each install command group ("I'll install Node, ffmpeg and Python with Homebrew, about 5 minutes. OK?"). Read-only checks need no question.
- Explain in one line what each tool is for. Never skip the test render.

## 1. Direction interview (ask, then write the answers into `CHANNEL.md` → `Setup`)

Ask these one or two at a time, with the default in brackets:
0. **Experience:** "Have you used Claude Code or made videos with code before?" (beginner / some experience) [beginner]. Beginner mode is described in `org-start`.
1. **Where do you want to start?** (a) niche selector first: find and brand a channel with `org-niche` [default for new channels]; (b) straight to step 1: you already have a niche/channel, go to `org-story` with a minimal `CHANNEL.md`.
2. **Operating system:** macOS 15 or newer, or Windows 10/11 (64-bit). Detect it yourself, confirm with the user.
3. **Claude plan:** Pro, Max or Ultra (explain the model guidance from `org-start` → `references/models-and-usage.md`).
4. **Budget mode:** full quality or cheaper path; a rough monthly budget for voice, images and music.
5. **Voice:** ElevenLabs connector [recommended] or manual (ElevenLabs website downloads).
6. **Images for look targets (Step 1 of the visual work, the most important images of the whole video):** A) by hand in Google's Nano Banana (Gemini app or AI Studio; Claude writes the prompts) [default, no key], B) Gemini API with the user's own key in their shell profile, C) the full ElevenLabs connector or another image tool. Details: `references/connectors.md` §images.
7. **Music and sound effects:** Epidemic Sound connector (needs the user's own plan) [recommended], or manual (YouTube Audio Library + CC0 libraries).
8. **Auto-upload:** no [default: Claude fills everything, the user drags the MP4 into YouTube Studio], or yes (the optional YouTube Data API module in `org-publish`, set up later).

## 2. Workspace

1. The user creates or picks one folder per channel (not inside Downloads or a cloud-synced folder; an SSD with ≥ 20 GB free is ideal) and opens it in Claude Code (`cd` into it and run `claude`, or open it in the desktop app's Code tab).
2. Create the layout from `references/workspace.md` (folders, `CHANNEL.md` skeleton, `LESSONS.md`, `.gitignore`).
3. Copy `scripts/test-render/package.json` to the workspace root as `package.json` (rename the `name` field to the channel slug) and `scripts/test-render/` to `tools/test-render/`. The engine is installed in §5 after the tools.

The scripts live next to this file. Find their absolute path once (`ls` the skill folder; in a plugin install it is under `~/.claude/plugins/…/skills/org-setup/`) and use quotes, because paths may contain spaces.

## 3. Preflight and the doctor ("check my setup")

The doctor is also what runs whenever the user says "check my setup", "something is broken" or a step failed twice. It writes `qc/doctor_report.md`; keep the report and screenshots private. Website: https://outrichguy.com.

### Running it

Run from the workspace: `node "<skill>/scripts/doctor.mjs"`. Explain every non-OK line **in plain words, one sentence each** (what the tool is for, what is wrong, what you will do), ask before installing, and fix what you can (installs, the engine, the font, the demo shot). It reads only and prints OK / WARN / MISSING with the fix for each line: OS version, Node ≥ 20, git, ffmpeg + ffprobe (with libx264, aac, loudnorm, ebur128), Python ≥ 3.11 and the workspace venv, Chrome, npm packages, Remotion, free space on the workspace disk **and the system disk**, RAM. Show the user the table in plain words and install what is missing:

- macOS: `references/install-macos.md`
- Windows: `references/install-windows.md`

Run the doctor again until there is no MISSING line. WARN lines are explained to the user and either fixed or accepted (write accepted warnings into `CHANNEL.md`).

## 4. Project tools (both systems)

In the workspace:
```bash
npm install                      # three@0.170.0 (pinned: the engine is written against it) + puppeteer-core
python3.12 -m venv .venv         # the doctor names the Python it found (macOS python3 is 3.9: use python3.12 from brew, or uv venv --python 3.12); Windows: py -3 -m venv .venv
.venv/bin/python3 -m pip install --upgrade pip numpy scipy soundfile pyloudnorm   # Windows: .venv\Scripts\python.exe -m pip …
```
Word timestamps (only if the user does not transcribe through the ElevenLabs connector): `mlx-whisper` on Apple silicon Macs, `faster-whisper` on Windows and Intel Macs.

**Remotion** (post layer: watermark and end card; thumbnail): create `studio/` with its own `package.json` (`remotion`, `@remotion/cli`, `react`, `react-dom`, all pinned to exact versions; the pack is tested with `"remotion": "4.0.532", "@remotion/cli": "4.0.532", "react": "19.2.3", "react-dom": "19.2.3"`) and run `npm install` there. The picture needs no Remotion at all: without it the engine draws the post layer itself. Tell the user: Remotion is free for individuals and companies with up to 3 employees; bigger companies need a company licence. If Remotion will not install, the engine draws the post layer itself and thumbnails are made with the engine + ffmpeg (`org-publish`).

## 5. The GPU test, then the engine and its first frame

**5a. GPU test (2 seconds of video):**
```bash
node tools/test-render/render.mjs          # writes out/test_render.mp4, prints the WebGL renderer and seconds per frame
```
Pass when: the MP4 is 1080×1920, 30 fps, 60 frames; the renderer line names the GPU (Apple / ANGLE Metal on Mac; NVIDIA, AMD or Intel through D3D11 on Windows), **not** SwiftShader or another software renderer; no page errors. If it fails: `references/troubleshooting.md`.

**5b. Install the engine** (the production engine for this edition; `org-visual` → `references/engine.md`). Ask once: "The captions use the free font Montserrat (SIL Open Font License). May I download it from the Google Fonts repository (0.7 MB), or do you want to use your own caption font?"
```bash
node "<skill>/scripts/install-engine.mjs" --font      # without --font if the user brings their own TTF (save it as engine/core/Montserrat.ttf)
```
It copies `engine/`, `tools/` and `look_pack/` from `org-visual` into the workspace and creates `episodes/`, `packs/`, `qc/`. It never overwrites an existing `engine/`. For a channel that already has one, use `--extras` (§0); `--update` (a full swap that keeps the old engine as `engine_<date>/`) only when the user asks.

**5c. The demo shot (the first finished shot, within the first 15 minutes after the install).**
```bash
node tools/render.mjs engine/index.html --q "s=1" --stills "1,2.5,4" --dir qc/smoke
node tools/lookcheck.mjs qc/smoke/*.jpg
node tools/render.mjs engine/index.html --q "s=2&mb=6&mbmax=32&sh=.7" --out qc/demo/demo.mp4
```
The last command renders the whole 4.6-second example shot in final quality (about 1–3 minutes on a recent Mac or a PC with a dedicated GPU; tell the user it is running). Open `qc/demo/demo.mp4` for the user (macOS `open`, Windows `start`) and say: "This is the quality bar. Your first Short will be built on this world, these characters and this light."
Pass when: `render ok` (no page errors, no missing files), the look check passes, and the stills show a moonlit limestone wall with a lit stone tunnel portal, the red-and-gold express entering the tunnel with steam, snow, two characters (the builder in a red striped cap waving, the stoker with arms up) and a caption. **Show the user the 2.5 s still**: this is the quality bar the whole pack works to. Write the GPU line and the seconds per frame of the demo render into `CHANNEL.md` → `Setup` and tell the user what a 60 s film costs in render time (seconds per frame × 1800). If the frame is black, flat or the caption is missing: `references/troubleshooting.md`.

## 6. Connectors

Walk through `references/connectors.md`:
- **ElevenLabs, full custom connector** (`https://api.elevenlabs.io/v1/mcp`): voice, transcription with word times, and images. Detect the restricted directory version (voice only) and tell the user how to add the full one.
- **Epidemic Sound**: music, stems, sound effects. Needs the user's own subscription; channels must be connected (safelisted) in the Epidemic account so Content ID claims clear.
- Two routes for each: the Claude app (Settings → Connectors, also visible in Claude Code with the same account) or Claude Code's own `claude mcp add` (ElevenLabs with a browser sign-in; Epidemic with a personal key the user puts into an environment variable themselves). Details and exact commands in `references/connectors.md`.
- For each: one free test call (list voices, a search) to prove it works. Paid calls are never part of setup.
- Each connector is optional. If the user declines one, write the manual fallback into `CHANNEL.md` and say plainly that it is **not recommended**: it is slower, every file has to be downloaded and named by hand, and a missed licence or wrong file reaches the video more easily.

## 7. Done: the READY summary

Run the doctor once more and show a short summary in this shape (green ticks for OK lines, one line per warning with what it means):

```
READY ✓  Tools installed · Engine installed · Demo shot rendered (qc/demo/demo.mp4, 1.9 s/frame)
         Voice: ElevenLabs connector · Music: manual (YouTube Audio Library) · Images: Gemini app by hand
Next:    your channel's niche and look (org-niche), about 1–2 hours
Help:    https://outrichguy.com (keep diagnostic files private)
```

Write `CHANNEL.md` → `Setup` (date, OS, plan, GPU line, seconds per frame, engine installed + demo shot rendered, caption font source, experience level, connectors or fallbacks, accepted warnings), add a line to `LESSONS.md`, and tell the user the next step: `org-niche` (or `org-story` if they chose to go straight to step 1). Every episode starts as a copy of `engine/` (`org-visual`).
