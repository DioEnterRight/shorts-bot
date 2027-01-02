# When something fails: what to tell the user

Never leave the user at a stack trace. For every failure say **one sentence of what happened** (the middle column, in the user's language) and **the next step** (the last column; do it yourself when you can, ask before installing). If the same thing fails twice: run the doctor (`node "<skill>/scripts/doctor.mjs"`, it writes `qc/doctor_report.md`), then show the help line: "See https://outrichguy.com. Keep reports, screenshots and skill files private." Do not keep guessing.

## Setup and tools

| what you see | say | next step |
|---|---|---|
| `command not found: node / ffmpeg / python3` right after installing | "The tool is installed, but this terminal window doesn't know it yet." | open a new terminal window (Windows: also restart Claude Code); macOS: run Homebrew's "Next steps" lines |
| `Chrome not found; set CHROME_PATH` | "The renderer uses Google Chrome in the background and can't find it." | install Chrome, or set `CHROME_PATH` to the binary (macOS `~/.zprofile`: `export CHROME_PATH="…"`; Windows: user environment variable) |
| WebGL renderer says SwiftShader / llvmpipe / Basic Render | "Chrome is drawing without your graphics card, so renders would be very slow and may look wrong." | Windows: update the GPU driver, enable hardware acceleration in Chrome, force "High performance" GPU for Chrome; macOS: use the full Chrome, not the headless shell; remote desktops and VMs often have no GPU |
| `npm install` fails with EACCES (macOS) | "npm tried to write to a system folder." | install packages locally in the workspace (the pack never needs global packages, never `sudo`) |
| `npm.ps1 cannot be loaded` (Windows) | "Windows blocks the npm script by default." | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (the user runs it) |
| Python "externally managed environment" | "The system Python is protected; we use our own copy in the project." | always use the workspace venv (`.venv/bin/python3 -m pip …`) |
| "No space left on device" although the project disk has space | "The computer's main disk is full; renders and logs write there even when the project is elsewhere." | macOS `df -h /System/Volumes/Data`; tell the user how much is free; ask before deleting anything; Chrome temp can move with `TMPDIR` to a short path on another disk |
| `mlx_whisper` crashes with a Metal error | "The local speech-to-text tool can't use the graphics chip in this window." | run outside any sandbox; reinstall in a fresh venv; or transcribe through the ElevenLabs connector |
| `npm install` prints "vulnerabilities" (e.g. `basic-ftp` through puppeteer-core) | "npm lists a known issue in a part of the renderer helper we never use (its proxy/FTP code)." | nothing to do; never run `npm audit fix --force` (it upgrades puppeteer-core past the tested version) |
| Remotion install fails | "The optional title-card tool didn't install; we don't need it." | skip Remotion (the engine draws the post layer) or use Node LTS |

## Engine and renders

| what you see | say | next step |
|---|---|---|
| `HTTP 404 …/Montserrat.ttf` | "The caption font is missing." | `node "<skill>/scripts/install-engine.mjs" --font` (asks first), or save the user's own TTF as `engine/core/Montserrat.ttf` |
| `HTTP 404 …/<some module>.js` | "A file the scene needs doesn't exist yet or has a typo in its name." | create the file or fix the import; render a still again |
| `Page errors: ReferenceError / TypeError …` | "A piece of the scene code has a bug; nothing is broken on your computer." | read the first error line, fix that file, render one still; if it came after an edit, undo that edit first |
| `timeout waiting for READY` | "The scene didn't finish loading within two minutes." | close other renders (one final render at a time); render with `s=.6`; check the page errors printed above it |
| still or demo frame black, flat grey or without the train | "Chrome drew without the graphics card, or an engine file was changed." | GPU test (`org-setup` §5a); reinstall a fresh engine copy with `install-engine.mjs --update` |
| `ISSUES … camera: standing` | "The camera stands still for more than half a second, which reads as a frozen video." | add a slow move to that span (`org-visual` → camera) |
| a render is much slower than the demo | "This shot has more motion blur or a bigger scene." | preview at `s=1` without `mb`; final only for approved shots |

## Claude, models and limits

| what you see | say | next step |
|---|---|---|
| "You've reached your usage limit" / "5-hour limit" | "Your Claude plan's usage window is used up; nothing is lost." | write where you are into `STATUS.md` (step, last files, next action) and tell the user when to continue ("in a new session say: continue my Short") |
| "rate limit" / "overloaded" / 429 / 529 | "Claude's servers are busy for a moment." | wait a minute and continue; never restart a long build from zero |
| "You've reached your Fable limit" or the model is missing from `/model` | "The recommended model isn't available on your plan right now." | continue on Opus 5.5 with `/effort xhigh`; note it in `STATUS.md` |
| a permission prompt was declined | "You said no to that step, so I didn't do it." | explain in one sentence why the step is needed; ask once; never work around it |
| connector tools missing | "The voice/music connection isn't active in this Claude session." | `/mcp` shows connected servers; sign in with the same account; re-enable the connector in Settings → Connectors; or use the manual route |
| ElevenLabs image request refused | "The restricted connector can't make images." | add the full custom connector `https://api.elevenlabs.io/v1/mcp`, or use route A (Gemini app) |
| Epidemic download link fails | "The download link expired." | request it again and fetch at once; if it says "retry later", wait the given seconds |

## The method

| what you see | say | next step |
|---|---|---|
| `GATE: closed` | "We skipped a step that makes the look: the reference images (or their character check)." | do what the gate lists (`org-visual` Step 1) |
| the user dislikes the first preview | "A rough first preview is normal; it gets good through note rounds." | ask for one concrete note (time + what is wrong + what you want), show the demo frame as the bar, fix, show again |
| generated reference people look like 3D clay or eggs | "The image tool ignored our character style." | regenerate with the pack's character images first (`org-visual` → `references/look-targets.md`) |

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
