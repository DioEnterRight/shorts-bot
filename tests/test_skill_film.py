"""pipeline/skill_film.py: a finished film of a skill -> release -> queue -> both platforms, once."""

import hashlib
import json
import os
import shutil
import sys
from pathlib import Path

import pytest

from pipeline import common, instagram, publish, skill_film, youtube


@pytest.fixture
def github(tmp_state, monkeypatch, tmp_path):
    """a GitHub of folders: releases/<tag>/<files>"""
    hub = tmp_path / "hub"
    hub.mkdir()
    fails = []

    def run(cmd, check=True, capture=False, **kw):
        cmd = [str(c) for c in cmd]
        R = type("R", (), {"returncode": 0, "stdout": "[]", "stderr": ""})
        if cmd[:3] == ["gh", "release", "create"]:
            if fails and fails.pop():
                raise RuntimeError("HTTP 502")
            (hub / cmd[3]).mkdir()
            for f in cmd[4:6]:
                shutil.copy(f, hub / cmd[3] / Path(f).name)
        elif cmd[:3] == ["gh", "release", "view"]:
            R.returncode = 0 if (hub / cmd[3]).exists() else 1
        elif cmd[:3] == ["gh", "release", "download"]:
            for f in (hub / cmd[3]).iterdir():
                if f.name in cmd:
                    shutil.copy(f, Path(cmd[cmd.index("-D") + 1]) / f.name)
        elif cmd[:2] == ["gh", "api"]:
            R.stdout = json.dumps(
                [{"tag_name": d.name, "draft": False, "assets": [{"name": f.name, "state": "uploaded"} for f in d.iterdir()]} for d in hub.iterdir()]
            )
        return R

    monkeypatch.setattr(skill_film, "run", run)
    monkeypatch.setattr(publish, "run", run)
    monkeypatch.setattr(skill_film.qc, "check", lambda f: 48.2)
    monkeypatch.setattr(skill_film.time, "sleep", lambda s: None)
    monkeypatch.setattr(skill_film, "load_config", common.load_config)
    monkeypatch.setenv("GITHUB_REPOSITORY", "o/r")
    common.save_history({"videos": []})
    return type("G", (), {"hub": hub, "fails": fails})


@pytest.fixture
def studio(tmp_path):
    """a skill folder after `studio.py package`, in a path with a space and Hindi letters"""
    s = tmp_path / "मेरा skill" / "studio"
    ep, out = s / "org/ws/episodes/drone-film", s / "OUTPUT/drone-film"
    (ep / "out").mkdir(parents=True)
    out.mkdir(parents=True)
    (s / "studio.py").write_text("")
    (s / "config.yaml").write_text("# The only settings\nskill: org-claude-hindi\nlang: hi\n", encoding="utf-8")
    (ep / "out/final.mp4").write_bytes(b"the film")
    (ep / "out/final_channel.mp4").write_bytes(b"the film with the name")
    shutil.copy(ep / "out/final_channel.mp4", out / "final.mp4")
    (out / "thumbnail.png").write_bytes(b"png")
    meta(ep)
    (ep / "approvals.json").write_text(json.dumps({"final": {"words": "haan", "film": hashlib.sha256(b"the film").hexdigest()[:16]}}))
    return s


def meta(ep, **kw):
    m = {
        "title": "Drone Wala Kisan",
        "description": "Ek kisan. Ek drone.",
        "hashtags": ["#kisan", "drone", "#shorts", "#a", "#b", "#c"],
        "language": "hi",
        "comment_hook": "?",
    }
    (ep / "meta.json").write_text(json.dumps(m | kw, ensure_ascii=False), encoding="utf-8")


def test_from_the_skill_folder_to_both_platforms_once(github, studio, monkeypatch):
    github.fails.append(True)  # one GitHub hiccup while sending
    skill_film.send(str(studio.parent), "drone-film")  # the skill folder or its studio folder
    skill_film.take()
    skill_film.take()  # every Post run looks again
    (v,) = common.load_history()["videos"]
    assert v["id"] == v["tag"] == "org-hi-drone-film" and v["status"] == "queued" and v["language"] == "hi" and v["duration"] == 48.2

    posted = []
    cfg = common.load_config()
    cfg["paused"] = False
    monkeypatch.setattr(publish, "load_config", lambda: cfg)
    monkeypatch.setattr(publish, "OUT", studio.parent.parent / "out")
    monkeypatch.setattr(instagram, "find_existing", lambda c: None)
    monkeypatch.setattr(instagram, "publish", lambda f, c, video_url=None, ai_label=True: posted.append((f.read_bytes(), c, video_url)) or ("IG", "link"))
    monkeypatch.setattr(youtube, "_client", object)
    monkeypatch.setattr(youtube, "channel_state", lambda yt: ("UCx", []))
    monkeypatch.setattr(youtube, "upload", lambda f, m: posted.append((f.read_bytes(), youtube.shorts_title(m["title"]), m["hashtags"])) or ("YT", "public"))
    monkeypatch.setattr(sys, "argv", ["publish", "--now"])
    publish.main()
    assert posted[0] == (
        b"the film with the name",
        "Drone Wala Kisan\n\nEk kisan. Ek drone.\n\n#kisan #drone #shorts #a #b",
        "https://github.com/o/r/releases/download/org-hi-drone-film/final.mp4",
    )
    assert posted[1][1] == "Drone Wala Kisan #shorts" and len(posted[1][2]) == 5
    skill_film.take()
    (v,) = common.load_history()["videos"]
    assert v["status"] == "published" and v["ig_state"] == v["yt_state"] == "posted"


def test_only_a_packed_film_with_a_yes_is_sent(github, studio):
    ep, out = studio / "org/ws/episodes/drone-film", studio / "OUTPUT/drone-film"

    def stops(why):
        with pytest.raises(SystemExit, match=why):
            skill_film.send(str(studio), "drone-film")

    for bad in ({"title": "x" * 101}, {"title": "a < b"}, {"hashtags": []}, {"description": ""}):
        meta(ep, **bad)
        stops("1-100 letters")
    meta(ep)
    common.save_history({"videos": [{"id": "1", "title": "drone wala kisan!"}]})
    stops("posted before")
    common.save_history({"videos": []})
    os.utime(out / "thumbnail.png", (1, 1))  # drawn again after packing
    stops("package drone-film")
    os.utime(out / "thumbnail.png")
    (out / "final.mp4").write_bytes(b"something else")
    stops("package drone-film")
    (ep / "out/final.mp4").write_bytes(b"another film")
    stops("nobody said yes")
    with pytest.raises(SystemExit, match="is missing"):
        skill_film.send(str(studio), "no-such-film")
    assert not list(github.hub.iterdir())


def test_sent_twice_stops(github, studio):
    skill_film.send(str(studio), "drone-film")
    with pytest.raises(SystemExit, match="sent before"):
        skill_film.send(str(studio), "drone-film")


def test_a_long_description_never_loses_the_hashtags(github, studio):
    meta(studio / "org/ws/episodes/drone-film", description="Ek baat. " * 400)
    _, m = skill_film.film(studio, "drone-film", common.load_config(), {"videos": []})
    assert len(m["caption"]) <= skill_film.CAPTION and m["caption"].endswith("…\n\n#kisan #drone #shorts #a #b") and len(m["description"]) > 3000


def test_other_releases_are_left_alone(github):
    for tag, text in (("vid-1", "{}"), ("org-broken", "{}"), ("org-junk", "no json")):
        (github.hub / tag).mkdir()
        (github.hub / tag / "final.mp4").write_bytes(b"x")
        (github.hub / tag / "meta.json").write_text(text)
    (github.hub / "org-half").mkdir()
    (github.hub / "org-half" / "meta.json").write_text("{}")
    skill_film.take()
    assert common.load_history()["videos"] == []
