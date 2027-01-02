"""YouTube watch time for every film, not only for the first 200 (from the 201st on it was missing: 122 of 322 on 27 Dec)."""

import pytest

from pipeline import youtube


class Api:
    """stands in for both Google clients: a chain of calls, the last question answered by execute()"""

    def __getattr__(self, name):
        def call(**kw):
            self.kw = kw or getattr(self, "kw", {})
            return self

        return call

    def execute(self):
        if "filters" in self.kw:
            return {"rows": [[i, 71.23, 40, 0] for i in self.kw["filters"].removeprefix("video==").split(",")]}
        return {"items": [{"id": i, "statistics": {"viewCount": "5"}} for i in self.kw["id"].split(",")]}


def test_watch_time_for_more_than_200_films(monkeypatch):
    discovery = pytest.importorskip("googleapiclient.discovery")
    monkeypatch.setattr(discovery, "build", lambda *a, **k: Api())
    monkeypatch.setattr(youtube, "_creds", lambda: "x")
    monkeypatch.setattr(youtube, "recent_uploads", lambda yt: [])
    out = youtube.stats([{"title": f"t{i}", "yt_video_id": f"v{i}"} for i in range(322)])
    assert len(out) == 322 and all(m["yt_avg_view_pct"] == 71.2 and m["yt_views"] == 5 for m in out.values())
