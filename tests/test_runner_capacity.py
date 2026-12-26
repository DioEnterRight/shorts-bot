"""Capacity of free GitHub runners (pipeline/runner_capacity.py): rates from runner_bench.mjs JSON, chunking under the
6 h job limit, videos a day on 15 jobs. Offline, synthetic bench files."""

import json

import pytest

from pipeline import runner_capacity as rc


def write_film(root, name, final_frames, mean=10.0, counts=None, rough=2.0, mid=20.0, load=None):
    d = root / name
    d.mkdir()
    counts = counts or [6] * 10 + [10] * 10 + [27] * 10
    (d / "count.json").write_text(json.dumps({"stage": "count", "mean": mean, "counts": counts, "frames": len(counts)}))
    (d / "final.json").write_text(json.dumps({"stage": "final", "frames": final_frames, "load": load or {"status": "ok"}}))
    (d / "rough.json").write_text(json.dumps({"stage": "rough", "frames": [{"frame": 10, "status": "ok", "s": rough}]}))
    (d / "mid.json").write_text(json.dumps({"stage": "mid", "frames": [{"frame": 10, "status": "ok", "s": mid}]}))
    return d


def test_final_rate_fits_sub_frames(tmp_path):
    # s = 100 + 50 x sub-frames, exactly
    fr = [{"frame": 0, "status": "ok", "s": 400, "mbn": 6}, {"frame": 10, "status": "ok", "s": 600, "mbn": 10},
          {"frame": 20, "status": "ok", "s": 1450, "mbn": 27}]
    f = rc.load_film(write_film(tmp_path, "film", fr, mean=12.0))
    assert f["rates"]["final"].s == pytest.approx(100 + 50 * 12)
    assert f["rates"]["final"].lo is None


def test_one_frame_scales_and_cut_frames_give_a_lower_bound(tmp_path):
    fr = [{"frame": 0, "status": "ok", "s": 600, "mbn": 6},
          {"frame": 10, "status": "timeout", "limit_s": 7200, "subs_done": 3, "of": 10, "sub_s": [900, 800, 800]},
          {"frame": 20, "status": "not_run"}]
    r = rc.load_film(write_film(tmp_path, "film", fr, mean=9.0))["rates"]["final"]
    assert r.s == pytest.approx(600 * 9 / 6)
    assert r.lo == 7200


def test_cut_first_frame_gives_only_a_lower_bound_for_the_mean(tmp_path):
    fr = [{"frame": 0, "status": "timeout", "limit_s": 7200, "subs_done": 6, "of": 6},
          {"frame": 10, "status": "not_run"}, {"frame": 20, "status": "not_run"}]
    r = rc.load_film(write_film(tmp_path, "heavy", fr, mean=9.0))["rates"]["final"]
    assert r.s is None
    assert r.lo == pytest.approx(7200 * 9 / 6)   # 6 sub-frames already past 2 h -> the mean frame past 3 h


def test_no_finished_frame_is_unknown_and_blocks_the_stage(tmp_path):
    fr = [{"frame": 0, "status": "timeout", "limit_s": 7200, "subs_done": 0, "of": 10}]
    f = rc.load_film(write_film(tmp_path, "heavy", fr, load={"status": "timeout", "ready_s": 7200}))
    assert f["rates"]["final"].s is None and f["rates"]["final"].lo == 7200
    p = rc.video_plan(f["rates"])
    assert p["blocked"] == ["hook", "final"] and p["per_day"] == 0 and p["runner_h"] is None
    # without the final stages the rest still plans
    q = rc.video_plan(f["rates"], ("rough", "mid"))
    assert q["blocked"] == [] and q["runner_h"] > 0


def test_stage_cost_chunks_inside_the_job_limit():
    # 1350 frames at 60 s: 22.5 runner-h of frames; 15 chunks of 90 frames, each + set-up + one page-load frame
    rh, wall = rc.stage_cost(1350, 60, slots=15, job_h=6, setup_h=0.15)
    o = 0.15 + 60 / 3600
    assert rh == pytest.approx(15 * o + 22.5)
    assert wall == pytest.approx(o + 90 * 60 / 3600)
    # 1350 frames at 1800 s: 10 frames per job ((6 - 0.65) / 0.5) -> 135 chunks in 9 waves of 15
    rh, wall = rc.stage_cost(1350, 1800, slots=15, job_h=6, setup_h=0.15)
    assert rh == pytest.approx(135 * 0.65 + 1350 * 0.5)
    assert wall == pytest.approx(9 * (0.65 + 10 * 0.5))
    # 1350 frames at 310 s: at most 68 per job -> 20 chunks need 2 waves, so 30 chunks of 45 keep both waves full
    rh, wall = rc.stage_cost(1350, 310, slots=15, job_h=6, setup_h=0.05)
    o = 0.05 + 310 / 3600
    assert rh == pytest.approx(30 * o + 1350 * 310 / 3600)
    assert wall == pytest.approx(2 * (o + 45 * 310 / 3600))
    # a frame longer than half a job cannot run (page-load frame + the frame itself)
    assert rc.stage_cost(10, 3.1 * 3600, job_h=6) is None


def test_videos_a_day_from_runner_hours_and_the_24_h_wall(tmp_path):
    fr = [{"frame": 0, "status": "ok", "s": 3.0, "mbn": 6}, {"frame": 10, "status": "ok", "s": 5.0, "mbn": 10}]
    f = rc.load_film(write_film(tmp_path, "light", fr, mean=10.0, rough=1.0, mid=2.0))
    p = rc.video_plan(f["rates"])
    assert p["blocked"] == [] and p["wall_h"] <= rc.DAY_H
    assert p["per_day"] == int(rc.SLOTS * rc.DAY_H // p["runner_h"])
    # a heavy final: too slow for a day
    fr = [{"frame": 0, "status": "ok", "s": 3000, "mbn": 6}, {"frame": 10, "status": "ok", "s": 5000, "mbn": 10}]
    g = rc.load_film(write_film(tmp_path, "heavy", fr, mean=10.0))
    assert rc.video_plan(g["rates"])["per_day"] == 0


def test_report_names_every_film_and_scenario(tmp_path):
    fr = [{"frame": 0, "status": "ok", "s": 600, "mbn": 6}]
    write_film(tmp_path, "demo", fr, mean=6.0)
    films = [rc.load_film(tmp_path / "demo")]
    md = rc.report(films)
    assert "| demo |" in md and "every stage on GitHub" in md and "rough + mid on GitHub" in md


def test_slowest_runner_scales_each_stage_from_its_own_cpu(tmp_path):
    d = write_film(tmp_path, "film", [{"frame": 0, "status": "ok", "s": 100, "mbn": 6}], mean=6.0, rough=10.0)
    for name, cpu in (("final", "AMD EPYC 9V74 80-Core Processor"), ("rough", "Intel(R) Xeon(R) Platinum 8370C CPU"),
                      ("mid", "some new CPU"), ("count", "AMD EPYC 9V74 80-Core Processor")):
        p = d / f"{name}.json"
        doc = json.loads(p.read_text())
        doc["host"] = {"cpu": cpu}
        p.write_text(json.dumps(doc))
    r = rc.load_film(d, slowest=True)["rates"]
    assert r["final"].s == pytest.approx(100 * rc.SLOWEST)   # measured on the fastest CPU class
    assert r["rough"].s == pytest.approx(10.0)               # already on the slowest
    assert r["mid"].s == pytest.approx(20.0)                 # unknown CPU counts as the slowest: unchanged
    assert r["hook"].s == r["final"].s
    assert rc.load_film(d)["rates"]["final"].s == pytest.approx(100)
