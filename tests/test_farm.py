import pytest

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
    assert farm.total_frames(tmp_path) == 1890  # core/clock.ts: Math.ceil(VOICE_END * 30)


def test_chunks_only_on_actions(monkeypatch):
    cfg = {"studio": {"render_chunks": {"Video": 6}}}
    monkeypatch.delenv("RENDER_FARM", raising=False)
    monkeypatch.setenv("GH_TOKEN", "x")
    assert farm.chunks_for(cfg, "Video") == 1  # GitHub token alone (e.g. Checks) never starts a farm
    monkeypatch.setenv("RENDER_FARM", "1")
    monkeypatch.setenv("GH_TOKEN", "x")
    assert farm.chunks_for(cfg, "Video") == 6
    assert farm.chunks_for(cfg, "Preview") == 1


def test_director_brief_carries_the_reference_blueprint_rules():
    from pipeline import studio

    rules = studio.blueprint_rules()
    assert all(f"- {r} " in rules for r in studio.DIRECTOR_RULES)
    assert "Reference look" in studio.director_brief("en") and "Reference look" in studio.director_brief("hi")


def test_gh_calls_retry_a_hiccup_then_give_up(monkeypatch):
    class R:
        def __init__(self, code):
            self.returncode, self.stdout, self.stderr = code, "", "HTTP 403: Resource not accessible by integration"

    codes, waits, undone = [1, 1, 0], [], []
    monkeypatch.setattr(farm, "run", lambda cmd, **kw: R(codes.pop(0)))
    monkeypatch.setattr(farm.time, "sleep", waits.append)
    assert farm._gh(["gh", "release", "create", "t"], undo=lambda: undone.append(1)).returncode == 0
    assert waits == [30, 90] and len(undone) == 2
    codes[:] = [1, 1, 1, 1]
    waits.clear()
    with pytest.raises(RuntimeError, match="403"):
        farm._gh(["gh", "release", "create", "t"])
    assert waits == [30, 90, 180]


def test_the_bundle_release_is_not_tagged_on_the_make_commit():
    # 12-04: `gh release create --target <the Make's sha>` got HTTP 403 twice once a workflow change had landed on main
    # (a tag on a commit whose workflow files differ from main's); render-chunks.yml checks out inputs.sha itself
    import inspect

    src = inspect.getsource(farm.render)
    assert '"--target"' not in src and "ref: ${{ inputs.sha }}" in (farm.ROOT / ".github/workflows/render-chunks.yml").read_text()


def test_the_farm_leaves_slots_for_posts_and_tickers():
    """20 slots per account: with 8 busy rendering, two days of real Post / Make / ticker jobs never waited 2 min (1e3)"""
    import yaml

    wf = yaml.safe_load((farm.ROOT / ".github" / "workflows" / "render-chunks.yml").read_text(encoding="utf-8"))
    assert wf["jobs"]["chunk"]["strategy"]["max-parallel"] == 8
