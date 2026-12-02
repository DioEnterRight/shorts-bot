from pipeline import farm


def test_split_covers_every_frame_once():
    for frames in (1, 7, 1890, 1891):
        for n in (1, 3, 6, 50):
            r = farm.split(frames, n)
            got = [f for a, b in r for f in range(a, b + 1)]
            assert got == list(range(frames))
            assert len(r) <= n


def test_total_frames_matches_clock(tmp_path):
    (tmp_path / "timeline.ts").write_text("export const VOICE_END = 62.987;\n", encoding="utf-8")
    assert farm.total_frames(tmp_path) == 1890   # core/clock.ts: Math.ceil(VOICE_END * 30)


def test_chunks_only_on_actions(monkeypatch):
    cfg = {"studio": {"render_chunks": {"Video": 6}}}
    monkeypatch.delenv("RENDER_FARM", raising=False)
    monkeypatch.setenv("GH_TOKEN", "x")
    assert farm.chunks_for(cfg, "Video") == 1   # GitHub token alone (e.g. Checks) never starts a farm
    monkeypatch.setenv("RENDER_FARM", "1")
    monkeypatch.setenv("GH_TOKEN", "x")
    assert farm.chunks_for(cfg, "Video") == 6
    assert farm.chunks_for(cfg, "Preview") == 1


def test_director_brief_carries_the_reference_blueprint_rules():
    from pipeline import studio
    rules = studio.blueprint_rules()
    assert all(f"- {r} " in rules for r in studio.DIRECTOR_RULES)
    assert "Reference look" in studio.director_brief("en") and "Reference look" in studio.director_brief("hi")
