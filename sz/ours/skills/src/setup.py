#!/usr/bin/env python3
"""Sets the studio up in an empty folder and checks the computer.

  python "<skill folder>/setup.py" --check             what is there, what is missing (installs nothing)
  python "<skill folder>/setup.py" <empty folder>      copies the studio there, installs its own Python packages, the engine and the caption font
  python "<skill folder>/setup.py" --install-tools     installs the missing programs (Windows: winget, macOS: brew). Ask the buyer first
  python setup.py --offline-voice                      (in the studio) the offline voice, about 120 MB
  add --words-only to a setup for a first script without the drawing engine
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):      # a test catches the output in something else
        _s.reconfigure(encoding="utf-8", errors="replace")      # Windows: a folder with Hindi letters stopped the last line of a finished setup
WIN, MAC = os.name == "nt", sys.platform == "darwin"
PROGRAMS = {   # program: (what for, Windows, macOS, Linux)
    "python": ("3.11, 3.12 or 3.13: runs the studio", "Python.Python.3.12", "python@3.13", "python3.12"),
    "node": ("draws the film", "OpenJS.NodeJS.LTS", "node", "nodejs"),
    "ffmpeg": ("joins picture and sound", "Gyan.FFmpeg", "ffmpeg", "ffmpeg"),
    "chrome": ("the drawing window", "Google.Chrome", "--cask google-chrome", "google-chrome-stable"),
}


def python():
    """A Python for the studio: 3.11, 3.12 or 3.13. The free listener and the offline voice have no package for a newer one yet (tried 27 December 2026: nothing on 3.15, no offline voice on 3.14)."""
    if (3, 11) <= sys.version_info[:2] <= (3, 13):
        return sys.executable
    for v in ("3.13", "3.12", "3.11"):
        ask = ["py", f"-{v}"] if WIN else [f"python{v}"]
        if at := shutil.which(ask[0]):
            r = subprocess.run([at, *ask[1:], "-c", "import sys; print(sys.executable)"], capture_output=True, text=True, check=False)
            if not r.returncode and r.stdout.strip():
                return r.stdout.strip()
    return None


def chrome():
    spots = [os.environ.get("CHROME_PATH", ""), *(str(Path(os.environ.get(v, "C:/")) / "Google/Chrome/Application/chrome.exe") for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")),
             "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    return next((s for s in spots if s and Path(s).exists()), None) or shutil.which("google-chrome") or shutil.which("chromium")


RENDER_NODES = lambda: list(Path("/dev/dri").glob("renderD*"))


def drawing_device():
    """(what draws, is it a real graphics card: True, False, or None = this computer does not say). Without one everything works, only much slower."""
    ask = ["powershell", "-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController).Name"] if WIN else ["system_profiler", "SPDisplaysDataType"] if MAC else ["lspci"]
    try:
        t = subprocess.run(ask, capture_output=True, text=True, check=True, timeout=60).stdout
    except (OSError, subprocess.SubprocessError):
        return "this computer does not say", None
    if not WIN and not MAC:      # "Non-VGA unclassified device" is no card; a real one has a render node, the screen of a rented machine (Amazon, 29 Dec: taken for a card, no picture could be drawn) has none
        t = "\n".join(x for x in t.splitlines() if any(w in x.lower() for w in ("vga compatible", "3d controller", "display controller")))
        if not RENDER_NODES():
            return ", ".join(x.split(":")[-1].strip() for x in t.splitlines()) or "none found", False
    names = [x.split(":")[-1].strip() for x in t.splitlines() if x.strip() and (not MAC or "Chipset Model" in x)]
    real = [n for n in names if not any(w in n.lower() for w in ("basic", "virtual", "hyper-v", "vmware", "parsec", "remote", "cirrus", "qxl", "llvmpipe"))]
    return ", ".join(real or names) or "none found", bool(real)


def missing(out=print, target=None):
    rows, bad = [], []
    for p, (why, *_rest) in PROGRAMS.items():
        at = chrome() if p == "chrome" else python() if p == "python" else shutil.which(p)
        ok = bool(at)
        if p == "node" and ok:
            v = subprocess.run([at, "--version"], capture_output=True, text=True, check=False).stdout.strip()
            ok, at = int((v.lstrip("v").split(".") or ["0"])[0] or 0) >= 20, v
        rows.append((f"{p} ({why})", ok, at or f"not found{', this one is ' + sys.version.split()[0] if p == 'python' else ''}"))
        bad += [] if ok else [p]
    free = shutil.disk_usage(next(p for p in (target or Path.cwd(), *(target or Path.cwd()).parents) if p.exists())).free / 1e9
    rows.append(("10 GB free disk", free >= 10, f"{free:.0f} GB"))
    for n, ok, d in rows:
        out(f"{'OK     ' if ok else 'MISSING'} {n}: {d}")
    name, real = drawing_device()
    out(f"{'SLOW   ' if real is False else 'OK     ' if real else 'UNSURE '} graphics card (draws the pictures): {name}")
    if real is False:
        out("        No graphics card: the processor draws. Script, voice, camera plan and single pictures are fine; a whole final can take many hours. What to do: use a computer with a"
            " graphics card for the drawing steps (copy the whole studio folder there), update the graphics driver if the computer has a card, or let the final run overnight: it can be stopped and goes on.")
    return bad, all(r[1] for r in rows)


def install_tools(bad):
    for p in bad:
        _, w, m, lx = PROGRAMS[p]
        if WIN:
            subprocess.run(["winget", "install", "-e", "--id", w, "--accept-source-agreements", "--accept-package-agreements"], check=False)
        elif MAC:
            subprocess.run(["brew", "install", *m.split()], check=False)
        else:
            print(f"install it with your package manager: {lx}")
    print("Close this window and open a new one, so that the new programs are found.")


LISTS = ("org/ours/lib/INDEX.json", "org/ours/models/INDEX.json")      # the library's tables: the buyer's own saved things stand in them too


def bring(ships: dict, target: Path) -> list[str]:
    """Lays the skill's files into the studio. A newer skill replaces what an earlier setup laid there (.shipped.json knows its mark); what the buyer changed is never touched. -> the files that stay"""
    book, own = target / ".shipped.json", []
    was = json.loads(book.read_text(encoding="utf-8")) if book.exists() else {}
    mark = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()[:16]
    for rel, f in sorted(ships.items()):
        d, k, new = target / rel, rel.as_posix(), mark(f)
        if d.exists() and k in LISTS and was.get(k) != mark(d) != new:      # one own thing saved: without this no new model of ours would ever stand in the buyer's table
            ours, theirs = (json.loads(x.read_text(encoding="utf-8")) for x in (f, d))
            have = {e["id"] for e in ours["entries"]}
            ours["entries"] += [e for e in theirs["entries"] if e["id"] not in have and (e["id"].startswith("own:") or str(e.get("source", "")).startswith("own work, made for "))]
            d.write_text(json.dumps(ours, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
            continue
        if d.exists() and (now := mark(d)) != new and was.get(k) != now:
            own.append(k)
            continue
        if not d.exists() or now != new:
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(f, d)
        was[k] = new
    book.write_text(json.dumps(was, indent=0), encoding="utf-8")
    return own


def studio(target: Path, words_only: bool):
    target.mkdir(parents=True, exist_ok=True)
    if (target / "studio.py").exists():
        print("the studio is there already: its own programs are brought up to date, your videos and everything you changed stay as they are")
    elif any(p.name not in (".claude", ".git") for p in target.iterdir()):
        raise SystemExit(f"{target} is not empty: use a new empty folder")
    ships = {f.relative_to(HERE / "studio"): f for f in (HERE / "studio").rglob("*") if f.is_file()}
    for n in ("guide", "setup.py", "LICENSE.txt", "CREDITS.txt"):
        ships.update({f.relative_to(HERE): f for f in ([HERE / n] if (HERE / n).is_file() else (HERE / n).rglob("*")) if f.is_file()})
    if own := bring(ships, target):
        print(f"{len(own)} files are not the ones an earlier setup laid there, so they stay: " + ", ".join(own[:12]) + (" ..." if len(own) > 12 else ""))
    venv = target / ".venv"
    py = venv / ("Scripts/python.exe" if WIN else "bin/python")
    if not py.exists() or subprocess.run([str(py), "-m", "pip", "--version"], capture_output=True, check=False).returncode:      # also one that was stopped half made
        subprocess.run([python(), "-m", "venv", "--clear", str(venv)], check=True)
    print("Python packages (a few minutes the first time) ...")
    subprocess.run([str(py), "-m", "pip", "install", "-q", "--no-cache-dir", "--disable-pip-version-check", "-r", str(target / "requirements.txt")], check=True)
    ears = "large-v3-turbo" if "lang: hi" in (target / "config.yaml").read_text(encoding="utf-8") else "small.en"
    print(f"the listener that checks the voice against the script ({'1.6 GB' if ears != 'small.en' else '460 MB'}, once) ...")
    if subprocess.run([str(py), "-c", f"import sys\nfrom faster_whisper import download_model\ntry:\n    download_model('{ears}')\nexcept Exception as e:\n    sys.exit(str(e)[:200])"], check=False, cwd=target).returncode:
        print("not loaded now: the voice step loads it")
    if words_only:
        print("words only: the engine is not installed yet. Run the setup again without --words-only before the look step.")
    else:
        ws, skills = target / "org" / "ws", target / "org" / "pack" / "plugin" / "skills"
        npm = shutil.which("npm") or "npm"
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=ws, check=True)
        shutil.copytree(skills / "org-setup" / "scripts" / "test-render", ws / "tools" / "test-render", dirs_exist_ok=True)
        subprocess.run(["node", str(skills / "org-setup" / "scripts" / "install-engine.mjs"), "--font"], cwd=ws, check=True)
    print(f"\nREADY: {target}\nWork in that folder. First: python studio.py voices, python studio.py styles")


def offline_voice():
    d = HERE / "voice_models"
    d.mkdir(exist_ok=True)
    for local, remote in (("kokoro.onnx", "kokoro-v1.0.int8.onnx"), ("voices.bin", "voices-v1.0.bin")):
        if not (d / local).exists():
            part = d / f"{local}.part"      # a download that breaks off never gets the real name
            urllib.request.urlretrieve("https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/" + remote, part)
            part.replace(d / local)
    py = HERE / ".venv" / ("Scripts/python.exe" if WIN else "bin/python")
    subprocess.run([str(py), "-m", "pip", "install", "-q", "--no-cache-dir", "kokoro-onnx==0.6.1"], check=True)
    print("offline voice ready: python studio.py voices")


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    if "--offline-voice" in argv:
        offline_voice()
        return 0
    where = next((Path(a).resolve() for a in argv if not a.startswith("--")), None)
    bad, ok = missing(target=where)
    if "--check" in argv:
        return 0 if ok else 1
    if "--install-tools" in argv:
        install_tools(bad)
        return 0
    words = "--words-only" in argv
    if all(a.startswith("--") for a in argv):
        print("name the empty folder for the studio: python setup.py \"<folder>\"" + (" --words-only" if words else ""))
        return 2
    if [b for b in bad if not (words and b in ("node", "chrome"))]:
        print("First the missing programs: ask the buyer, then run setup.py --install-tools")
        return 1
    if not (HERE / "studio").exists():
        print("run the setup from the skill's own folder")
        return 1
    studio(Path(next(a for a in argv if not a.startswith("--"))).resolve(), words)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
