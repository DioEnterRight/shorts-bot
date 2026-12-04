"""YouTube safety controller: rolling cap, uploadLimitExceeded pause (no retry), quota pause, cross-repo reconciliation."""

import datetime as dt
import json

import pytest

from pipeline import common, publish, yt_guard

UTC = dt.timezone.utc
NOW = dt.datetime(2026, 11, 26, 12, 0, tzinfo=UTC)


@pytest.fixture
def state(tmp_path, monkeypatch):
    monkeypatch.setattr(common, "DATA", tmp_path)
    monkeypatch.setattr(common, "HISTORY", tmp_path / "history.json")
    return tmp_path


class LimitError(Exception):
    def __init__(self, reason="uploadLimitExceeded", status=400):
        self.resp = type("R", (), {"status": status})()
        self.content = json.dumps({"error": {"errors": [{"reason": reason}]}}).encode()


def test_rolling_cap_and_pause(cfg, state):
    cfg["publish"]["youtube_channel_daily_cap"] = 1
    led = yt_guard.empty_ledger()
    led["uploads"].append({"ts": (NOW - dt.timedelta(hours=23)).isoformat(), "video_id": "x", "local_id": "a"})
    assert not yt_guard.Guard(cfg, led, NOW).clearance({"id": "b"})[0]
    assert yt_guard.Guard(cfg, led, NOW + dt.timedelta(hours=2)).clearance({"id": "b"})[0]
    g = yt_guard.Guard(cfg, yt_guard.empty_ledger(), NOW)
    g.begin({"id": "b"})
    pause = g.failure({"id": "b"}, "upload_limit", "uploadLimitExceeded")
    assert yt_guard._utc(pause["until"]) - NOW >= dt.timedelta(hours=24)


def test_quota_pause_until_pacific_midnight(cfg, state):
    g = yt_guard.Guard(cfg, yt_guard.empty_ledger(), NOW)
    g.begin({"id": "b"})
    assert g.failure({"id": "b"}, "quota", "quotaExceeded")["until"].startswith("2026-11-27T08:10")


def test_classify():
    assert yt_guard.classify(LimitError()) == "upload_limit"
    assert yt_guard.classify(LimitError("quotaExceeded", 403)) == "quota"


def test_other_repo_uploads_count(cfg, state):
    cfg["publish"]["youtube_channel_daily_cap"] = 1
    g = yt_guard.Guard(cfg, yt_guard.empty_ledger(), NOW)
    g.reconcile("UC" + "x" * 22, [{"video_id": "o", "title": "posted elsewhere", "published_at": "2026-11-26T09:00:00Z"}], {"videos": []})
    assert not g.clearance({"id": "b"})[0]
    with pytest.raises(PermissionError):
        g.reconcile("UC" + "y" * 22, [], {"videos": []})


def test_upload_limit_is_never_retried(cfg, state, monkeypatch):
    cfg["publish"]["youtube_mode"] = "api"
    calls = {"upload": 0, "issues": []}
    monkeypatch.setattr(publish.youtube, "_client", lambda: object())
    monkeypatch.setattr(publish.youtube, "channel_state", lambda yt: ("UC" + "x" * 22, []))
    monkeypatch.setattr(publish, "open_issue_once", lambda t, b: calls["issues"].append(t))

    def boom(video, meta):
        calls["upload"] += 1
        raise LimitError()

    monkeypatch.setattr(publish.youtube, "upload", boom)
    hist = {"videos": [{"id": f"v{i}", "tag": "t", "title": f"Video {i}"} for i in range(4)]}
    meta = {"title": "Video 0", "description": "", "hashtags": []}
    err = publish.post_youtube(hist["videos"][0], meta, "f.mp4", cfg, hist)
    assert "upload_limit" in err and calls["upload"] == 1 and calls["issues"]
    assert hist["videos"][0]["yt_state"] == "skipped_limit"
    for v in hist["videos"][1:]:
        publish.post_youtube(v, dict(meta, title=v["title"]), "f.mp4", cfg, hist)
        assert v["yt_state"] == "skipped_limit"
    assert calls["upload"] == 1
    assert yt_guard.load()["pause"]["reason"] == "uploadLimitExceeded"


IST = common.IST


def _cap_cfg(cfg, cap=10, wait=60):
    cfg["publish"].update(youtube_mode="api", youtube_channel_daily_cap=cap, youtube_cap_wait_minutes=wait)
    cfg["schedule"]["every_minutes"] = 144
    return cfg


def _full_ledger(first, cap=10):
    """cap uploads in the last 24 h, the oldest at `first`, one every 144 min"""
    led = yt_guard.empty_ledger()
    for i in range(cap):
        led["uploads"].append({"ts": yt_guard._iso(first + dt.timedelta(minutes=144 * i)), "video_id": f"y{i}", "local_id": f"old{i}"})
    return led


def test_cap_frees_at_names_when_the_oldest_upload_leaves_the_window(cfg):
    _cap_cfg(cfg)
    first = NOW - dt.timedelta(hours=23, minutes=40)
    g = yt_guard.Guard(cfg, _full_ledger(first), NOW)
    assert g.cap_frees_at() == first + dt.timedelta(hours=24)
    assert yt_guard.Guard(cfg, _full_ledger(first, cap=9), NOW).cap_frees_at() is None


def _post_once(cfg, v, hist, now, monkeypatch, uploads):
    """one Post run's YouTube step at `now`"""
    real = _post_once.guard
    monkeypatch.setattr(publish.yt_guard, "Guard", lambda c, repo="": real(c, now=now, repo=repo))
    return publish.post_youtube(v, {"title": v["title"], "description": "", "hashtags": []}, "f.mp4", cfg, hist)


_post_once.guard = yt_guard.Guard


@pytest.fixture
def fake_youtube(monkeypatch):
    uploads = []
    monkeypatch.setattr(publish.youtube, "_client", lambda: object())
    monkeypatch.setattr(publish.youtube, "channel_state", lambda yt: ("UC" + "x" * 22, []))
    monkeypatch.setattr(publish, "open_issue_once", lambda t, b: None)
    monkeypatch.setattr(publish.youtube, "upload", lambda video, meta: (uploads.append(meta["title"]) or f"id{len(uploads)}", "public"))
    return uploads


def test_a_video_waits_for_the_channel_cap_when_it_frees_soon(cfg, state, monkeypatch, fake_youtube):
    """yesterday's same slot went up 18 min later than today's run: wait for it to leave the window, then upload"""
    _cap_cfg(cfg)
    slot = dt.datetime(2026, 12, 4, 19, 12, tzinfo=IST)
    now = slot + dt.timedelta(minutes=7)
    yt_guard.save(_full_ledger(now - dt.timedelta(hours=24) + dt.timedelta(minutes=18)))
    v = {"id": "hi1", "tag": "t", "title": "Reply guilt", "slot": slot.strftime("%Y-%m-%d %H:%M")}
    hist = {"videos": [v]}
    assert _post_once(cfg, v, hist, now, monkeypatch, fake_youtube) is None
    assert "yt_state" not in v and not fake_youtube and not yt_guard.load()["rejected"]  # waits, not skipped
    later = now + dt.timedelta(minutes=12)
    assert _post_once(cfg, v, hist, later, monkeypatch, fake_youtube) is None  # still full (frees at +18 min)
    assert "yt_state" not in v
    assert _post_once(cfg, v, hist, later + dt.timedelta(minutes=12), monkeypatch, fake_youtube) is None
    assert v["yt_state"] == "posted" and fake_youtube == ["Reply guilt"]


def test_a_video_is_skipped_when_the_cap_frees_too_late(cfg, state, monkeypatch, fake_youtube):
    _cap_cfg(cfg)
    slot = dt.datetime(2026, 12, 4, 19, 12, tzinfo=IST)
    now = slot + dt.timedelta(minutes=7)
    yt_guard.save(_full_ledger(now - dt.timedelta(hours=24) + dt.timedelta(minutes=90)))  # frees 97 min after the slot
    for v in ({"id": "a", "tag": "t", "title": "A", "slot": slot.strftime("%Y-%m-%d %H:%M")}, {"id": "b", "tag": "t", "title": "B"}):
        assert _post_once(cfg, v, {"videos": [v]}, now, monkeypatch, fake_youtube) is None
        assert v["yt_state"] == "skipped_limit"  # too late for its slot / no slot (manual button) -> no waiting
    assert not fake_youtube and len(yt_guard.load()["rejected"]) == 2


def _simulate(cfg, days=14, seed=7):
    """10 slots a day, posted 3-14 min after the slot (cron delay, Instagram first), sometimes 15-120 min late
    (video not ready). Post runs every 12 min. -> (skips per day after the first 2 days, worst YouTube lateness in min)"""
    import random

    rnd, led = random.Random(seed), yt_guard.empty_ledger()
    start = dt.datetime(2026, 12, 1, tzinfo=IST)
    skips, worst = [0] * days, 0.0
    for d in range(days):
        for k in range(10):
            slot = start + dt.timedelta(days=d, minutes=144 * k)
            t = slot + dt.timedelta(minutes=2 + min(rnd.expovariate(1 / 5), 10) + rnd.uniform(1, 2.5))
            if rnd.random() < 0.05:
                t += dt.timedelta(minutes=rnd.uniform(15, 120))
            v = {"id": f"{d}-{k}", "slot": slot.strftime("%Y-%m-%d %H:%M")}
            while True:
                g = yt_guard.Guard(cfg, led, t)
                ok, reasons = g.clearance(v)
                if ok:
                    g.begin(v)
                    g.success(v, v["id"])
                    worst = max(worst, (t - slot).total_seconds() / 60)
                    break
                if not publish.cap_wait(cfg, v, g, reasons):
                    skips[d] += 1
                    break
                t += dt.timedelta(minutes=12)
    return sum(skips[2:]) / (days - 2), worst


def test_two_weeks_of_posting_rarely_skip_youtube(cfg):
    """a strict rolling cap equal to the slots per day skipped ~1 video a day (a post a few minutes earlier than
    yesterday's); waiting up to youtube_cap_wait_minutes for room keeps most of them on YouTube"""
    no_wait, _ = _simulate(_cap_cfg(cfg, wait=0))
    with_wait, worst = _simulate(_cap_cfg(cfg, wait=60))
    assert no_wait >= 0.6 and with_wait <= 0.4 and with_wait < no_wait / 2
    assert worst <= 60 + 125  # a waiting upload is at most the wait late, on top of a late video
