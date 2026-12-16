"""Restart proofs must cover every requested frame on the same runner."""
import pytest

from sz.ours.ci.check_restarts import audit, frames, verify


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
