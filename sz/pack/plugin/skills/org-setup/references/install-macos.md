# Install on macOS 15 or newer

Apple silicon (M1 and later) and Intel both work; Apple silicon renders much faster. Check the version first: Apple menu → About This Mac. Older than macOS 15 → the user updates first (System Settings → General → Software Update).

## 1. Command line tools and Homebrew (the user runs these)

Homebrew needs the user's password, so the **user** pastes this into Terminal (Applications → Utilities → Terminal), not Claude:

```bash
xcode-select --install
```
A dialog appears; click Install and wait (5–15 min). Then:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```
At the end Homebrew prints two or three "Next steps" lines (`echo … >> ~/.zprofile`, `eval …`). The user runs them too, then opens a new Terminal window. Check: `brew --version`.

If the user prefers not to use Homebrew: Node from nodejs.org (LTS .pkg), Python from python.org (3.12 .pkg), ffmpeg as a static build from a trusted source (evermeet.cx or ffmpeg.org links) put on the PATH. Homebrew is simpler and easier to update.

## 2. Tools (Claude may run these after the user's OK)

```bash
brew install node git ffmpeg python@3.12
```
- Node: the brew formula tracks the current release; LTS (`brew install node@22` then follow brew's PATH note) is the safest choice if anything misbehaves.
- Check: `node -v` (≥ 20), `ffmpeg -version`, `python3.12 --version`.

## 3. Google Chrome

Download from google.com/chrome and drag it to Applications (the user does this; it is a normal app install). Renders drive the installed Chrome headless with the GPU (`--use-angle=metal`).

Alternative without Chrome: `npx @puppeteer/browsers install chrome-headless-shell@stable --path ~/.org-browsers`, then set `CHROME_PATH` to the printed binary in `~/.zprofile`. The full Chrome is preferred because its GPU path is the most reliable on macOS.

## 4. Workspace packages

Back in the workspace (see `SKILL.md` §4): `npm install`, Python venv with numpy, scipy, soundfile, pyloudnorm; `mlx-whisper` on Apple silicon if transcribing locally.

`mlx-whisper` needs Metal. If it fails with a "metallib" or Metal error, run it outside any sandbox; if it still fails, transcribe through the ElevenLabs connector instead (`org-story` → `references/timeline.md`).

## 5. Permissions you may see

- "Terminal would like to access files on a removable volume": allow, if the workspace is on an external disk.
- Chrome may ask to be the default browser: irrelevant, decline.
- Gatekeeper warnings appear only for apps from outside the App Store / identified developers; Homebrew packages do not trigger them.

## 6. Disk

Session logs (`~/.claude/projects`) and Chrome's temporary files always go to the **system disk**, even with the workspace on an SSD. Keep ≥ 10 GB free there: `df -h /System/Volumes/Data`. When it gets tight, tell the user before it fills; never delete their files without asking.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
