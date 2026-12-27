"""Instagram that never finishes processing must not eat the 30 minutes of the Post job (YouTube comes after it)."""

import pytest

from pipeline import instagram


def test_a_hanging_instagram_leaves_time_for_youtube(monkeypatch, tmp_path):
    clock = [0.0]
    monkeypatch.setattr(instagram.time, "sleep", lambda s: clock.__setitem__(0, clock[0] + s))
    monkeypatch.setattr(instagram.time, "monotonic", lambda: clock[0])
    for k in ("IG_USER_ID", "IG_PAGE_TOKEN"):
        monkeypatch.setenv(k, "test-value")
    for f in ("_ig_copy", "_branch_public_url", "_temp_public_url"):
        monkeypatch.setattr(instagram, f, lambda p: p)
    monkeypatch.setattr(instagram, "_upload_url", lambda *a: "c1")
    monkeypatch.setattr(instagram, "_upload_file", lambda *a: "c1")
    monkeypatch.setattr(instagram, "_delete_media_branch", lambda: None)
    monkeypatch.setattr(instagram.requests, "get", lambda *a, **k: None)
    monkeypatch.setattr(instagram, "_check", lambda r, what: {"status_code": "IN_PROGRESS"})
    with pytest.raises(RuntimeError, match="all Instagram ways failed"):
        instagram.publish(tmp_path / "f.mp4", "c", video_url="https://x/y.mp4")
    assert clock[0] < 22 * 60, f"{clock[0] / 60:.0f} min"
