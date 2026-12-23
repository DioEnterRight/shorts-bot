"""Where finished packs go: a local folder for proofs, or the releases of the sounds repo on a runner."""
import json
from pathlib import Path
import shutil
import subprocess
import time

from .net import digest

REPO = "DioEnterRight/shorts-bot-sounds"
BASE = f"https://github.com/{REPO}/releases/download"


class Folder:
    """Same layout as the releases: <root>/<release>/<file>. Uploads nothing."""

    def __init__(self, root):
        self.root = Path(root)

    def names(self, release):
        folder = self.root / release
        return sorted(p.name for p in folder.iterdir()) if folder.is_dir() else []

    def get(self, release, name):
        return self.root / release / name

    def put(self, release, files):
        (self.root / release).mkdir(parents=True, exist_ok=True)
        for f in files:
            if (self.root / release / f.name).exists():
                raise FileExistsError(f.name)
            part = self.root / release / (f.name + ".part")
            shutil.copyfile(f, part)
            part.replace(self.root / release / f.name)


class Releases:
    """GitHub releases through the gh tool and the job's own token. Existing files are never replaced."""

    def __init__(self, cache, repo=REPO, notes=None):
        self.cache, self.repo, self.notes = Path(cache), repo, notes or {}
        self._assets = {}

    def _gh(self, *args, check=True):
        for attempt in range(5):
            done = subprocess.run(["gh", *args], capture_output=True, text=True, encoding="utf8", timeout=1800)
            if not done.returncode:
                return done.stdout
            if "HTTP 404" in done.stderr or "not found" in done.stderr:
                break
            time.sleep(10 * 2 ** attempt)
        if check:
            raise RuntimeError(done.stderr.strip()[-600:])
        return None

    def assets(self, release, fresh=False):
        if fresh or release not in self._assets:
            found = self._gh("api", f"repos/{self.repo}/releases/tags/{release}", "--jq", ".id", check=False)
            if found is None:
                self._assets[release] = None
            else:
                lines = self._gh("api", "--paginate", f"repos/{self.repo}/releases/{found.strip()}/assets?per_page=100",
                                 "--jq", '.[] | select(.state=="uploaded") | [.name, .size, .digest] | @json')
                self._assets[release] = {n: (size, sha) for n, size, sha in map(json.loads, lines.splitlines())}
        return self._assets[release] or {}

    def names(self, release):
        return sorted(self.assets(release))

    def get(self, release, name):
        size, sha = self.assets(release)[name]
        path = self.cache / release / name
        if not path.exists() or path.stat().st_size != size or f"sha256:{digest(path, 'sha256')}" != sha:
            path.parent.mkdir(parents=True, exist_ok=True)
            self._gh("release", "download", release, "-R", self.repo, "-p", name, "-D", str(path.parent), "--clobber")
            if f"sha256:{digest(path, 'sha256')}" != sha:
                raise ValueError("Release file failed its check: " + name)
        return path

    def put(self, release, files):
        taken = self.assets(release, fresh=True)
        if self._assets[release] is None:
            self._gh("release", "create", release, "-R", self.repo, "--title", release, "--latest=false",
                     "--notes", self.notes.get(release, "Free sounds. Licence and source per file are in the receipts."))
        if len(taken) + len(files) > 990:
            raise RuntimeError("Release is full: " + release)
        for f in files:
            if f.name in taken:
                raise FileExistsError(f.name)
        # One by one and in order: the receipt comes last and is what marks a pack as finished.
        for f in files:
            self._gh("release", "upload", release, str(f), "-R", self.repo)
        now = self.assets(release, fresh=True)
        for f in files:
            if now.get(f.name) != (f.stat().st_size, "sha256:" + digest(f, "sha256")):
                raise RuntimeError("Upload failed its check: " + f.name)
