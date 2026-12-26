# Install on Windows 10/11 (64-bit)

Use **PowerShell** (Start → type "PowerShell"). Windows 11 and recent Windows 10 have `winget`; check with `winget --version`. If it is missing, the user installs "App Installer" from the Microsoft Store.

Claude Code on Windows: the CLI runs in PowerShell (it uses Git Bash for its shell tool, so install Git first), or the user works in the Claude desktop app's Code tab. Paths in commands below are PowerShell syntax.

## 1. Tools (Claude may run these after the user's OK; each may show a UAC prompt the user accepts)

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Gyan.FFmpeg -e
winget install --id Python.Python.3.12 -e
winget install --id Google.Chrome -e
```
Then **close and reopen PowerShell** (and restart Claude Code) so the new PATH is picked up. Check:
```powershell
node -v; git --version; ffmpeg -version; py -3 --version
```
If `ffmpeg` is still not found, sign out and in once, or add its `bin` folder (shown by `winget list Gyan.FFmpeg` / the install log) to the user PATH in Settings → System → About → Advanced system settings → Environment Variables.

## 2. Workspace packages

```powershell
npm install
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install --upgrade pip numpy scipy soundfile pyloudnorm
.venv\Scripts\python.exe -m pip install faster-whisper     # only for local word timestamps
```
If PowerShell refuses to run scripts (`npm.ps1 cannot be loaded`), the user runs once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## 3. GPU

Renders use Chrome with `--use-angle=d3d11`. The test render prints the WebGL renderer: it should name the graphics card (NVIDIA, AMD or Intel). "Microsoft Basic Render Driver" or "SwiftShader" means software rendering: update the graphics driver from the card maker's site, make sure Chrome's "Use graphics acceleration when available" is on, and on laptops with two GPUs set Chrome to "High performance" in Settings → System → Display → Graphics.

## 4. Windows specifics

- Keep the workspace path short and without OneDrive (e.g. `D:\shorts\my-channel`). OneDrive sync locks files during renders.
- Long paths: if npm reports path errors, the user enables long paths once (`git config --system core.longpaths true` in an admin PowerShell, plus Windows' "Enable Win32 long paths" policy).
- Line endings do not matter for this pack.
- Windows Defender may slow the first `npm install`; that is normal.
- Disk: keep ≥ 10 GB free on `C:` (session logs and browser temp files go there).

## 5. Status

Windows support is new in this pack. If a step here does not match what the user sees, solve it with them, then add one line to `LESSONS.md` so the next session knows.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
