"""Restart proofs must cover every requested frame on the same runner."""
import json

import pytest

from sz.ours.ci.check_restarts import audit, frames, verify, verify_parts


@pytest.fixture
def evidence():
    request = dict(label="h", arm="lavapipe", q="s=2", film="test", frames="60-62", jump="61-62", single=True)
    rows = [dict(frame=f, cpu="cpu", raw_sha=f"{f:064x}", key="a" * 64) for f in range(60, 63)]
    comparisons = [dict(frame=r["frame"], part="61-62", raw_equal=True, key_equal=True,
                        raw=r["raw_sha"], raw_full_run=r["raw_sha"]) for r in rows[1:]]
    shard = dict(request, page="episodes/test/index.html", host={"cpu": "cpu"}, done=3,
                 jump=dict(frames=comparisons, equal=2, compared=2))
    return request, shard, rows


def test_full_evidence(evidence):
    assert verify(*evidence) == 2


@pytest.mark.parametrize("spec", ["", "64-90,90-92", "117-109", "-1"])
def test_invalid_range(spec):
    with pytest.raises(ValueError):
        frames(spec)


@pytest.mark.parametrize("change", [{"frame": 62}, {"part": "60-62"}, {"key_equal": False},
                                    {"raw": "b" * 64}, {"raw_full_run": "c" * 64}])
def test_summary_cannot_override_bad_frame_evidence(evidence, change):
    evidence[1]["jump"]["frames"][0].update(change)
    with pytest.raises(ValueError):
        verify(*evidence)


@pytest.mark.parametrize("change", [{"cpu": "other"}, {"frame": 61}, {"key": ""}, {"raw_sha": ""}])
def test_invalid_baseline(evidence, change):
    evidence[2][0].update(change)
    with pytest.raises(ValueError):
        verify(*evidence)


def test_stopped_or_missing_run_is_never_a_pass(evidence, tmp_path):
    req, shard, rows = evidence
    shard["stopped"] = "lane yielded"
    with pytest.raises(ValueError, match="lane yielded"):
        verify(req, shard, rows)
    result = audit({"renders": [req]}, tmp_path)
    assert "failure" in result[0] and "verified" not in result[0]


@pytest.fixture
def parts():
    base = dict(film="test", arm="swiftshader", q="s=.25", single=True)
    ref, req = dict(base, label="h", frames="0-9", whole=True, keep=True), dict(base, label="ha", frames="5-7", restart_of="h")
    same = dict(page="episodes/test/index.html", resumed=False, renderer="SwiftShader", chrome_version="c", engine="1", history="replay-1")
    row = lambda f: dict(frame=f, cpu="cpu", raw_sha=f"{f:064x}", key=f"{f + 99:064x}")
    return [ref, dict(ref, **same, done=10, loads=[{"frame": 0}]), [row(f) for f in range(10)],
            req, dict(req, **same, done=3, loads=[{"frame": 0}, {"replay": "1-3"}]), [row(f) for f in range(5, 8)]]


def test_restart_in_a_job_of_its_own(parts):
    assert verify_parts(*parts) == 3


@pytest.mark.parametrize("which, change", [
    (1, {"stopped": "lane"}), (1, {"resumed": True}), (1, {"resumed": None}), (1, {"done": 9}), (1, {"loads": [{"frame": 0}, {"replay": "1-3"}]}),
    (1, {"chrome_version": "d"}), (4, {"stopped": "lane"}), (4, {"resumed": True}), (4, {"q": "s=2"}), (4, {"renderer": "llvmpipe"}),
    (4, {"loads": [{"frame": 0}]}), (4, {"errors": ["x"]}), (3, {"arm": "lavapipe"}), (3, {"cache": True}), (3, {"restart_of": "other"})])
def test_a_weak_part_is_never_a_pass(parts, which, change):
    parts[which].update(change)
    with pytest.raises(ValueError):
        verify_parts(*parts)


@pytest.mark.parametrize("side", [2, 5])
def test_one_wrong_or_missing_frame_fails(parts, side):
    good = dict(parts[side][1])
    for bad in ({"raw_sha": "b" * 64}, {"key": "b" * 64}, {"frame": 9}):
        parts[side][1 if side == 5 else 6] = {**(good if side == 5 else parts[2][6]), **bad}
        with pytest.raises(ValueError):
            verify_parts(*parts)
    parts[side].pop()
    with pytest.raises(ValueError):
        verify_parts(*parts)


def test_audit_reads_the_parts_of_the_ticket(parts, tmp_path):
    for stem, i in (("keep-h-00", 1), ("ha-00", 4)):
        (tmp_path / f"{stem}.shard.json").write_text(json.dumps(parts[i]))
        (tmp_path / f"{stem}.manifest.jsonl").write_text("\n".join(map(json.dumps, parts[i + 1])))
    assert [r["verified"] for r in audit({"renders": [parts[0], parts[3]]}, tmp_path)] == [3]
    (tmp_path / "keep-h-00.shard.json").unlink()
    assert "failure" in audit({"renders": [parts[0], parts[3]]}, tmp_path)[0]
