"""Where finished packs go: a local folder for proofs, or the releases of the sounds repo on a runner."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import time

from .net import digest, save

REPO = "DioEnterRight/shorts-bot-sounds"
BASE = f"https://github.com/{REPO}/releases/download"


class Folder:
    """Same layout as the releases: <root>/<release>/<file>. Uploads nothing."""

    def __init__(self, root):
        self.root, self.prefix = Path(root), ""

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
    """GitHub releases through the gh tool and the job's own token. Existing files are never replaced.

    A trial name, such as "trial-12", goes in front of every release name. Those releases are marked as
    pre-releases, hold their own packs, receipts and catalogue, and can be deleted without touching the library.
    """

    def __init__(self, cache, repo=REPO, trial=""):
        if trial and not re.fullmatch(r"trial-[0-9]+", trial):
            raise ValueError("Bad trial name")
        self.cache, self.repo, self.prefix = Path(cache), repo, trial + "-" if trial else ""
        self._assets = {}

    def _gh(self, *args, missing=False):
        """Run gh, with patience. With missing=True a plain "not found" gives None; any other failure raises."""
        for attempt in range(5):
            done = subprocess.run(["gh", *args], capture_output=True, text=True, encoding="utf8", timeout=1800)
            if not done.returncode:
                return done.stdout
            if missing and "HTTP 404" in done.stderr:
                return None
            if "already exists" in done.stderr:
                break
            time.sleep(10 * 2 ** attempt)
        raise RuntimeError(done.stderr.strip()[-600:])

    def assets(self, release, fresh=False):
        if fresh or release not in self._assets:
            found = self._gh("api", f"repos/{self.repo}/releases/tags/{self.prefix}{release}", "--jq", ".id",
                             missing=True)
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
        # The public address, because the job token allows only 1,000 API calls an hour.
        size, sha = self.assets(release)[name]
        return save(f"https://github.com/{self.repo}/releases/download/{self.prefix}{release}/{name}",
                    self.cache / release / name, size=size, own=True, sha256=sha.removeprefix("sha256:"))

    def put(self, release, files):
        taken = self.assets(release, fresh=True)
        if self._assets[release] is None:
            text = "Free sounds. Source, licence and evidence for each file are in the receipts."
            if self.prefix:
                text = "A trial run. Not part of the library, may be deleted. " + text
            try:
                self._gh("release", "create", self.prefix + release, "-R", self.repo, "--title", self.prefix + release,
                         "--latest=false", "--notes", text, *(["--prerelease"] if self.prefix else []))
            except RuntimeError as exc:
                if "already exists" not in str(exc):  # The other job may have been a moment faster.
                    raise
        if len(taken) + len(files) > 990:
            raise RuntimeError("Release is full: " + release)
        for f in files:
            if f.name in taken:
                raise FileExistsError(f.name)
        # One by one and in order: the receipt comes last and is what marks a pack as finished.
        for f in files:
            self._gh("release", "upload", self.prefix + release, str(f), "-R", self.repo)
        now = self.assets(release, fresh=True)
        for f in files:
            if now.get(f.name) != (f.stat().st_size, "sha256:" + digest(f, "sha256")):
                raise RuntimeError("Upload failed its check: " + f.name)
