"""tools/save_state.sh: a dead net while saving is tried again (18 Dec 2026: one failed connection threw away a finished
3 h film as a "Rebase conflict"); a real conflict still stops at once."""

import os
import shutil
import subprocess

import pytest

from pipeline import common

pytestmark = pytest.mark.skipif(os.name == "nt", reason="the script runs on GitHub's Linux machines")


def git(d, *a):
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=d, check=True, capture_output=True, text=True).stdout


@pytest.fixture
def clone(tmp_path):
    git(tmp_path, "init", "-q", "--bare", "-b", "main", "hub.git")
    git(tmp_path, "clone", "-q", "hub.git", "a")
    a = tmp_path / "a"
    (a / "data").mkdir()
    (a / "tools").mkdir()
    (a / "data" / "note.txt").write_text("0\n")
    for f in ("save_state.sh", "merge_state.py"):
        shutil.copy(common.ROOT / "tools" / f, a / "tools" / f)
    git(a, "add", ".")
    git(a, "commit", "-qm", "start")
    git(a, "push", "-q", "origin", "HEAD:main")
    return a


def save(a, tmp_path, dead_pulls):
    """run the script with a git whose first `dead_pulls` pulls find no net"""
    b, real = tmp_path / "bin", shutil.which("git")
    b.mkdir()
    (b / "left").write_text(str(dead_pulls))
    (b / "git").write_text(
        f'''#!/bin/bash
n=$(cat "{b}/left")
if [ "$1" = pull ] && [ "$n" -gt 0 ]; then echo $((n - 1)) > "{b}/left"; echo "fatal: Failed to connect to github.com port 443" >&2; exit 1; fi
exec "{real}" "$@"
'''
    )
    (b / "git").chmod(0o755)
    env = {**os.environ, "PATH": f"{b}{os.pathsep}{os.environ['PATH']}", "GITHUB_REF_NAME": "main", "SAVE_WAIT": "0"}
    return subprocess.run(["bash", "tools/save_state.sh", "bot: data"], cwd=a, env=env, capture_output=True, text=True, check=False)


def test_a_dead_net_is_tried_again(clone, tmp_path):
    (clone / "data" / "note.txt").write_text("film\n")
    r = save(clone, tmp_path, dead_pulls=3)
    assert r.returncode == 0, r.stdout + r.stderr
    assert git(clone, "show", "origin/main:data/note.txt") == "film\n"


def test_a_net_that_stays_dead_fails_loudly(clone, tmp_path):
    (clone / "data" / "note.txt").write_text("film\n")
    r = save(clone, tmp_path, dead_pulls=99)
    assert r.returncode == 1 and "::error::" in r.stdout and "conflict" not in r.stdout.lower()


def test_a_real_conflict_stops_at_once(clone, tmp_path):
    git(tmp_path, "clone", "-q", "hub.git", "b")
    (tmp_path / "b" / "data" / "note.txt").write_text("other\n")
    git(tmp_path / "b", "commit", "-qam", "other")
    git(tmp_path / "b", "push", "-q", "origin", "HEAD:main")
    (clone / "data" / "note.txt").write_text("mine\n")
    r = save(clone, tmp_path, dead_pulls=0)
    assert r.returncode == 1 and "Rebase conflict" in r.stdout
    assert git(clone, "show", "origin/main:data/note.txt") == "other\n"
