import json

from pipeline import github_render as gr


def test_render_cap_never_all_slots_and_at_most_15():
    assert gr.render_cap(0) == min(15, 20 - gr.NONRENDER_PEAK)
    assert gr.render_cap(0, nonrender_peak=2) == 15            # never above 15
    assert gr.render_cap(5) == gr.render_cap(0) - 5            # the kit farm's live jobs come off the cap
    assert gr.render_cap(99) == 1                               # a render always moves
    assert gr.render_cap(0) + gr.NONRENDER_PEAK <= gr.TOTAL_SLOTS


def test_shard_budget_fits_job_on_slowest_cpu():
    b = gr.shard_budget("swiftshader")
    per_sub = gr.SUBFRAME_S["swiftshader"] * gr.SLOWEST_CPU["swiftshader"]
    assert b * per_sub + gr.SETUP_S <= gr.JOB_PLAN_H * 3600
    assert gr.shard_budget("lavapipe") > 3 * b                  # lavapipe is ~4x faster per sub-frame
    assert gr.shard_budget("lavapipe", target_h=1.5) < gr.shard_budget("lavapipe")
    assert gr.backend_of("lavapipe-arm64") == "lavapipe"


def test_plan_shards_contiguous_by_subframes():
    counts = [6] * 10 + [32] * 4 + [6] * 10
    sh = gr.plan_shards(range(24), counts, budget=70)
    assert [f for s in sh for f in s] == list(range(24))       # every frame once, in order
    assert all(s == list(range(s[0], s[-1] + 1)) for s in sh)  # contiguous
    assert all(sum(counts[f] + .3 for f in s) <= 70 or len(s) == 1 for s in sh)
    assert len(sh[1]) < len(sh[0])                             # heavy frames get shorter shards
    assert gr.plan_shards([0, 1, 5, 6], [6] * 7, budget=1e9) == [[0, 1], [5, 6]]   # a gap starts a new shard


def test_ranges():
    assert gr.ranges([3, 4, 5, 9, 11, 12]) == "3-5,9,11-12"
    assert gr.ranges([]) == ""


def shard(arm="lavapipe", chrome="158.0.8127.88", mesa="26.2.4", label="lvp"):
    return {"backend": arm, "arm": arm, "label": label, "chrome_version": f"HeadlessChrome/{chrome}", "renderer": "llvmpipe",
            "engine": "1.2.0", "host": {"mesa": mesa, "cpu": "AMD EPYC 7763"}}


def test_cache_key_depends_on_renderer_not_cpu():
    a, b = shard(), shard()
    b["host"]["cpu"] = "Intel Xeon 8573C"
    assert gr.renderer_fp(a)[0] == gr.renderer_fp(b)[0]
    assert gr.renderer_fp(a)[0] != gr.renderer_fp(shard(mesa="26.3.0"))[0]
    assert gr.renderer_fp(a)[0] != gr.renderer_fp(shard(chrome="159.0.1.1"))[0]


def test_index_skips_noreuse_and_plan_reuses_with_spot_checks():
    rows = [{"frame": f, "key": f"k{f}", "raw_sha": f"r{f}", "jpg_sha": f"j{f}", "noreuse": [] if f != 3 else ["video texture"]}
            for f in range(10)]
    idx = gr.build_index([("szf-1-lvp-00", shard(), rows)])
    assert len(idx) == 9
    rfp = gr.renderer_fp(shard())[0]
    census = [{"frame": f, "key": f"k{f}" if f < 6 else f"new{f}", "noreuse": []} for f in range(10)]
    reuse, render, spot = gr.plan_reuse(census, idx, rfp)
    assert sorted(reuse) == [0, 1, 2, 3, 4, 5] or sorted(reuse) == [0, 1, 2, 4, 5]
    assert 3 not in reuse                                       # never indexed: no-reuse frame is rendered
    assert render == [3, 6, 7, 8, 9]
    assert len(spot) >= 2 and set(spot) <= set(reuse)
    # another renderer build never reuses
    assert gr.plan_reuse(census, idx, "otherfp")[0] == {}


def test_plan_hook_frames_reused_in_final():
    counts = [6] * 30
    rows = [{"frame": f, "key": f"k{f}", "raw_sha": "r", "jpg_sha": "j", "noreuse": []} for f in range(9)]   # the hook: frames 0-8
    idx = gr.build_index([("szf-7-hook-00", shard(), rows)])
    census = {"f": [{"frame": f, "key": f"k{f}", "noreuse": []} for f in range(30)]}
    t = {"renders": [{"label": "final", "film": "f", "arm": "lavapipe", "cache": True, "rfp": gr.renderer_fp(shard())[0]}], "max_parallel": 4}
    p = gr.plan(t, {"f": counts}, index=idx, census=census)
    rendered = sorted(f for s in p["shards"] if not s.get("spot") for p_ in s["frames"].split(",") for f in
                      (range(int(p_.split("-")[0]), int(p_.split("-")[1]) + 1) if "-" in p_ else [int(p_)]))
    assert rendered == list(range(9, 30))                       # only the frames after the hook are drawn
    assert sorted(int(f) for f in p["reuse"]["final"]["reuse"]) == list(range(9))
    assert any(s.get("spot") for s in p["shards"])
    assert p["max_parallel"] <= 4


def test_assemble_coverage_spot_and_video(tmp_path):
    d = tmp_path / "szf-9-final-00"
    d.mkdir()
    sh = shard(label="final")
    (d / "shard.json").write_text(json.dumps(sh))
    (d / "manifest.jsonl").write_text("".join(json.dumps({"frame": f, "key": f"k{f}", "raw_sha": "r", "jpg_sha": "j", "cpu": "x"}) + "\n" for f in (2, 3)))
    for f in (2, 3):
        (d / f"f{f:05d}.jpg").write_bytes(b"jpg")
    sp = tmp_path / "szf-9-final-spot"
    sp.mkdir()
    (sp / "shard.json").write_text(json.dumps(sh))
    (sp / "manifest.jsonl").write_text(json.dumps({"frame": 0, "key": "k0", "raw_sha": "r0", "jpg_sha": "j0", "cpu": "x"}) + "\n")
    src = tmp_path / "szf-1-hook-00"
    src.mkdir()
    for f in (0, 1):
        (src / f"f{f:05d}.jpg").write_bytes(b"old")
    plan_doc = {"reuse": {"final": {"reuse": {"0": {"artifact": "szf-1-hook-00", "frame": 0, "raw_sha": "r0", "jpg_sha": "j0", "cpu": "x"},
                                              "1": {"artifact": "szf-1-hook-00", "frame": 1, "raw_sha": "r1", "jpg_sha": "j1", "cpu": "x"}}}}}
    calls = []
    res = gr.assemble(plan_doc, [d, sp], {"szf-1-hook-00": src}, tmp_path / "out", {"final": 4}, runner=lambda *a, **k: calls.append(a))
    cov = res["final"]
    assert cov["have"] == 4 and cov["missing"] == "" and cov["reused"] == 2 and cov["rendered"] == 2
    assert cov["cache_ok"] and cov["spot"][0]["raw_equal"]
    assert calls and "libx264" in calls[0][0]
    res = gr.assemble(plan_doc, [d], {}, tmp_path / "out2", {"final": 4}, runner=lambda *a, **k: calls.append(a))
    assert res["final"]["missing"] == "0-1"                     # a lost cache source = missing frames, no video


def test_single_shard_for_bake_off_arms():
    t = {"renders": [{"label": "bo", "film": "f", "arm": "warp", "frames": "0-1,121-124,209-213", "single": True}]}
    p = gr.plan(t, {"f": [6] * 300})
    assert len(p["shards"]) == 1 and p["shards"][0]["frames"] == "0-1,121-124,209-213" and p["shards"][0]["runs_on"] == "windows-2025"


def test_kit_farm_takes_the_render_queue_cap_minus_live_sz_jobs(monkeypatch):
    from types import SimpleNamespace

    from pipeline import farm
    answers = iter(["1", "4242", "3"])   # one SZ render run in progress, 3 of its jobs running
    monkeypatch.setattr(farm, "run", lambda *a, **k: SimpleNamespace(stdout=next(answers)))
    assert farm.queue_cap("o/r") == gr.render_cap(3)
    monkeypatch.setattr(farm, "run", lambda *a, **k: SimpleNamespace(stdout="0"))
    assert farm.queue_cap("o/r") == gr.render_cap(0)


def test_live_render_jobs_counts_jobs_of_render_runs_by_run_name(monkeypatch):
    import json as _j
    from types import SimpleNamespace
    runs = {"in_progress": [{"id": 1, "name": "Render chunks render-v-x-video-blender"}, {"id": 2, "name": "Post video"},
                            {"id": 3, "name": "SZ render ticket"}], "queued": []}
    jobs = {1: [{"status": "in_progress"}] * 12, 2: [{"status": "in_progress"}], 3: [{"status": "in_progress"}] * 4}

    def fake(cmd, **k):
        p = cmd[2]
        if "/jobs" in p:
            return SimpleNamespace(returncode=0, stdout=_j.dumps({"jobs": jobs[int(p.split("/runs/")[1].split("/")[0])]}))
        return SimpleNamespace(returncode=0, stdout=_j.dumps({"workflow_runs": runs[p.split("status=")[1].split("&")[0]]}))
    assert gr.live_render_jobs("o/r", exclude_run=3, runner=fake) == 12
    assert gr.live_render_jobs("o/r", runner=fake) == 16


def test_index_uses_the_runs_census_keys_not_render_keys(tmp_path):
    # render-mode keys carry drawing leftovers; the index files each frame under its own run's census key
    sh = {**shard(), "page": "episodes/gs/index.html", "q": "s=2"}
    rows = [{"frame": f, "key": f"render{f}", "raw_sha": f"r{f}", "jpg_sha": f"j{f}", "noreuse": []} for f in range(4)]
    (tmp_path / "counts").mkdir()
    (tmp_path / "counts" / "gs.json").write_text(json.dumps({"mode": "census", "q": "s=2", "rows": [
        {"frame": f, "key": f"c{f}", "noreuse": ["2d: x"] if f == 2 else []} for f in range(4)]}))
    census = {"77": gr.read_census_dir(tmp_path)}
    idx = gr.build_index([("szf-77-gs-00", sh, rows), ("szf-78-gs-00", sh, rows)], census)
    rfp = gr.renderer_fp(sh)[0]
    assert set(idx) == {gr.cache_key(f"c{f}", rfp) for f in (0, 1, 3)}   # run 78 has no census; census no-reuse skipped
    assert idx[gr.cache_key("c1", rfp)]["raw_sha"] == "r1"
    other_q = {"77": {("gs", "s=1"): {0: ("c0", False)}}}
    assert gr.build_index([("szf-77-gs-00", sh, rows)], other_q) == {}


def test_capacity_skips_the_load_frame_and_finds_the_job_of_a_manifest_dir():
    import importlib.util
    from pathlib import Path
    spec = importlib.util.spec_from_file_location("capacity", Path(__file__).parents[1] / "sz/ours/ci/capacity.py")
    cap = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cap)
    jobs = [{"name": f"render (gs-lvp-{i:02d}, gs-lvp, film)", "started_at": "2026-12-14T10:00:00Z", "completed_at": f"2026-12-14T1{i + 1}:00:00Z"} for i in range(2)]
    assert cap.job_hours(jobs, "szm-123-gs-lvp-01") == 2 and cap.job_hours(jobs, "gs-lvp-00") == 1
    rows = [{"frame": 0, "n": 6, "s": 0.8, "fp_s": 1.2}, {"frame": 1, "n": 6, "s": 1800.0, "fp_s": 0.0}]   # frame 0: drawn at load
    r = cap.rates([("szm-123-gs-lvp-00", {"arm": "lavapipe", "host": {"cpu": "c"}}, rows)], jobs)["lavapipe"]
    assert r["s_per_sub_mean"] == 300
    assert abs(r["setup_h"] - 0.5) < 0.001                      # measured, not the 0.25 h default
    sh = {"arm": "lavapipe", "host": {"cpu": "c"}, "loads": [{"frame": 0, "load_s": 90}, {"replay": "1-385", "s": 900.0}]}
    assert abs(cap.rates([("szm-123-gs-lvp-00", sh, rows)], jobs)["lavapipe"]["setup_h"] - 0.25) < 0.001   # replay counted on its own
    v = cap.video({"s_per_sub_mean": 10, "s_per_sub_slowest": 10, "fp_s_frame": 0, "setup_h": 0}, 10, "heavy", 0.2, False)
    assert v["setup"] > 5 and abs(v["total"] - sum(v[k] for k in ("rough", "mid", "hook", "final", "setup"))) < 0.3   # replay + plan jobs


def test_frames_of_another_history_rule_are_never_reused(tmp_path):
    import io
    import re
    import zipfile
    from pathlib import Path
    js = (Path(__file__).parents[1] / "sz/ours/ci/film_render.mjs").read_text(encoding="utf-8")
    assert re.search(r"const HISTORY = '([^']+)'", js).group(1) == gr.HISTORY      # renderer and index agree on the rule
    assert gr.renderer_fp({**shard(), "history": gr.HISTORY})[0] != gr.renderer_fp(shard())[0]

    def zipped(files):
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            for n, t in files.items():
                z.writestr(n, t)
        return b.getvalue()

    row = json.dumps({"frame": 0, "key": "render0", "raw_sha": "r0", "jpg_sha": "j0", "noreuse": []})
    plan_zip = zipped({"counts/gs.json": json.dumps({"mode": "census", "q": "s=2", "rows": [{"frame": 0, "key": "c0", "noreuse": []}]})})

    def fake(history):
        sh = {**shard(), "page": "episodes/gs/index.html", "q": "s=2", "arm": "lavapipe", "history": history}
        blobs = {1: plan_zip, 2: zipped({"shard.json": json.dumps(sh), "manifest.jsonl": row})}

        def run(cmd, **kw):
            class R:
                returncode, stderr = 0, ""
            r = R()
            m = re.search(r"artifacts/(\d+)/zip", cmd[-1])
            r.stdout = blobs[int(m.group(1))] if m else json.dumps({"artifacts": [
                {"id": 1, "name": "szplan-77", "expired": False, "created_at": "1"},
                {"id": 2, "name": "szm-77-gs-00", "expired": False, "created_at": "2"}]})
            return r
        return run

    idx, rfps = gr.fetch_index("o/r", tmp_path / "new", runner=fake(gr.HISTORY))
    assert len(idx) == 1 and "lavapipe" in rfps
    assert gr.fetch_index("o/r", tmp_path / "old", runner=fake(None)) == ({}, {})   # a shard stored before the rule
    assert gr.fetch_index("o/r", tmp_path / "prev", runner=fake("prev")) == ({}, {})
