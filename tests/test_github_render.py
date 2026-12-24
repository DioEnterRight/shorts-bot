import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

from pipeline import github_render as gr


def test_kit_farm_and_sz_renders_share_one_cap():
    """the cap is a number in two workflows: the same one, and it leaves Post, Make and the tickers the 12 slots that
    proof/2026-12-15_github1e3/lane_sim2.txt says they need"""
    wf = Path(__file__).parents[1] / ".github/workflows"
    farm = yaml.safe_load((wf / "render-chunks.yml").read_text(encoding="utf-8"))["jobs"]["chunk"]["strategy"]["max-parallel"]
    assert farm == gr.RENDER_CAP == 8 and gr.TOTAL_SLOTS - gr.RENDER_CAP >= 12
    sz = yaml.safe_load((wf / "sz-render.yml").read_text(encoding="utf-8"))
    assert sz["concurrency"]["group"] == "sz-render"            # one SZ render at a time, or two would add up past the cap
    t = {"renders": [{"label": "l", "film": "f", "arm": "lavapipe"}], "max_parallel": 15}
    assert gr.plan(t, {"f": [6] * 30})["max_parallel"] == gr.RENDER_CAP   # a ticket cannot ask for more


def test_every_matrix_job_has_a_cap():
    """15 Dec 2026: one 24-job matrix without max-parallel held every free slot and a post waited over 20 minutes for a runner"""
    for f in sorted((Path(__file__).parents[1] / ".github/workflows").glob("*.yml")):
        for name, job in yaml.safe_load(f.read_text(encoding="utf-8"))["jobs"].items():
            st = job.get("strategy") or {}
            if "matrix" in st:
                cap = st.get("max-parallel")
                assert cap, f"{f.name} job {name}: a matrix needs max-parallel (at most {gr.RENDER_CAP})"
                assert not isinstance(cap, int) or cap <= gr.RENDER_CAP, f"{f.name} job {name}: max-parallel {cap} > {gr.RENDER_CAP}"


def node(expr, *args):
    """an expression over sz/ours/ci/lane.mjs (as `m`) and the JSON arguments (as `a`)"""
    js = "import * as m from %s; const a = process.argv.slice(1).map(x => JSON.parse(x)); console.log(JSON.stringify(%s))" % (
        json.dumps((Path(__file__).parents[1] / "sz/ours/ci/lane.mjs").as_uri()), expr)
    r = subprocess.run(["node", "--input-type=module", "-e", js, *map(json.dumps, args)], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def lanes(cases):
    """[(runs, newer, shards, farm jobs left)] -> why each shard must stop (None = goes on), in one node start"""
    return node("a[0].map(([r, n, s, f]) => m.verdict(r, Date.parse('2026-12-15T12:00:00Z'), { newer: n, shards: s }, f))", cases)


def a_run(name, status, at, **more):
    return {"name": name, "status": status, "created_at": f"2026-12-15T{at}Z", **more}


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_kit_farm_and_shards_never_hold_more_than_the_cap():
    farm = [a_run("Render chunks render-v-1", "in_progress", "11:59:59")]
    cases = [(shards, left) for shards in range(1, gr.RENDER_CAP + 1) for left in (0, 1, 3, 7, 8, 24)]
    got = iter(lanes([(farm, n, shards, left) for shards, left in cases for n in range(shards)]))
    for shards, left in cases:
        go = [n for n in range(shards) if next(got) is None]
        assert len(go) == min(shards, gr.RENDER_CAP - min(left, gr.RENDER_CAP)), (shards, left)
        assert go == list(range(shards - len(go), shards))      # the oldest go on, they have the most to lose
    assert node("m.CAP") == gr.RENDER_CAP


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_shards_give_way_to_waiting_jobs():
    post = [a_run("Post video", "queued", "11:59:15")]          # 45 s in the queue
    late = [a_run("Post video", "queued", "11:58:15")]          # 105 s: under the owner's 2 min even with 8 shards running
    got = lanes([([a_run("SZ render ticket", "in_progress", "11:00:00"), a_run("Make video", "in_progress", "11:00:00")], 0, 8, 0),
                 (post, 0, 8, 0), (post, 2, 8, 0), (late, 7, 8, 0),
                 ([a_run("Post video", "queued", "11:59:45")], 0, 8, 0),      # a normal start takes a few seconds
                 ([a_run("SZ render x", "queued", "11:50:00")], 0, 8, 0),     # renders never make room for renders
                 ([a_run("Post video", "queued", "00:00:00")], 0, 8, 0),      # a run GitHub lost
                 ([a_run("Post video", "queued", "00:00:00", run_started_at="2026-12-15T11:59:00Z")], 0, 8, 0)])   # a re-run
    assert got[0] is None and "Post video" in got[1] and got[2] is None and "Post video" in got[3]
    assert got[4:7] == [None] * 3 and "Post video" in got[7]


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_a_late_runner_stops_no_shard_while_slots_are_free():
    """24 Dec 2026: Checks waited 46 s for a runner with most slots free, and the uncut run was thrown away for it"""
    wait = [a_run("Checks", "queued", "11:59:14")]
    long = [a_run("Checks", "queued", "11:51:00")]
    farm = [a_run("Render chunks x", "in_progress", "11:59:59")]
    got = node("a[0].map(([r, f, b]) => m.verdict(r, Date.parse('2026-12-15T12:00:00Z'), { newer: 0, shards: 5 }, f, b ?? Infinity))",
               [(wait, 0, 15), (wait, 0, 16), (wait, 0, None), (long, 0, 3), (farm, 24, 3)])
    assert got[0] is None and "Checks" in got[1] and "Checks" in got[2] and "Checks" in got[3] and "kit farm" in got[4]


BUSY = """
import * as m from %s;
const [running, broken] = process.argv.slice(1).map(Number), old = new Date(Date.now() - 60000).toISOString();
globalThis.fetch = async url => { const u = String(url), at = u.includes('/shorts-bot/');
  if (broken && u.includes('/kratos/')) return { ok: false, status: 500 };
  const runs = at && u.includes('status=queued') ? [{ id: 1, name: 'Checks', status: 'queued', created_at: old }] : u.includes('/kratos/') && u.includes('status=in_progress') ? [{ id: 9, name: 'CI', status: 'in_progress', created_at: old }] : [];
  const jobs = u.includes('/runs/9/jobs') ? Array.from({ length: running }, (_, i) => ({ id: i, name: 'x', status: 'in_progress', started_at: old })) : [];
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ workflow_runs: runs, jobs }) }; };
console.log(JSON.stringify(await m.check()));
"""


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("running, broken, stops", [(4, 0, False), (18, 0, True), (4, 1, True)])
def test_the_slots_of_every_repo_are_counted_and_unknown_means_full(running, broken, stops):
    js = BUSY % json.dumps((Path(__file__).parents[1] / "sz/ours/ci/lane.mjs").as_uri())
    env = {**os.environ, "GITHUB_REPOSITORY_OWNER": "o", "GITHUB_RUN_ID": "1", "RUNNER_NAME": "r"}
    r = subprocess.run(["node", "--input-type=module", "-e", js, str(running), str(broken)], capture_output=True, text=True, check=True, env=env)
    assert bool(json.loads(r.stdout)) == stops


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_place_is_among_the_running_shards_not_the_matrix_number():
    def job(i, name, runner, status="in_progress"):
        return {"id": i, "name": name, "runner_name": runner, "status": status, "started_at": f"2026-12-15T11:0{i}:00Z"}
    jobs = [job(1, "plan", "r1", "completed"), job(2, "render (film-00)", "r2", "completed"), job(3, "render (film-14)", "r3"),
            job(4, "render (film-15)", "r4"), job(5, "render (film-16)", None, "queued")]
    assert node("[m.place(a[0], 'r3'), m.place(a[0], 'r4'), m.place(a[0], 'r9')]", jobs) == [
        {"newer": 1, "shards": 2}, {"newer": 0, "shards": 2}, {"newer": 0, "shards": 2}]


def test_a_resumed_shard_keeps_the_cpu_brand_of_each_frame():
    """a re-run may land on another CPU and rewrites shard.json: its first try's frames stay under their own brand"""
    intel = shard()
    intel["host"]["cpu"] = "Intel(R) Xeon(R) 6975P-C"
    rows = [{"frame": f, "key": f"k{f}", "raw_sha": "r", "jpg_sha": "j", "noreuse": [], "cpu": c}
            for f, c in ((0, "AMD EPYC 7763"), (1, "Intel(R) Xeon(R) 6975P-C"))]
    idx = gr.build_index([("szf-1-a-00", intel, rows)])
    assert set(idx) == {gr.cache_key("k0", gr.renderer_fp(shard())[0]), gr.cache_key("k1", gr.renderer_fp(intel)[0])}


def test_coverage_counts_the_frames_the_ticket_asked_for(tmp_path):
    """a render of a part is complete when its own frames are there; the workflow step must fail when they are not"""
    d = tmp_path / "szf-9-h-00"
    d.mkdir()
    (d / "shard.json").write_text(json.dumps(shard(label="h")))
    (d / "manifest.jsonl").write_text(json.dumps({"frame": 4, "key": "k", "raw_sha": "r", "jpg_sha": "j", "cpu": "x"}) + "\n")
    (d / "f00004.jpg").write_bytes(b"jpg")
    calls = []

    def cov(frames):
        return gr.assemble({"shards": [{"label": "h", "frames": frames}]}, [d], {}, tmp_path / "out", {"h": 9}, runner=lambda *a, **k: calls.append(a))["h"]
    assert cov("4")["missing"] == "" and cov("4-5")["missing"] == "5" and not calls   # a part of a film is no video
    wf = yaml.safe_load((Path(__file__).parents[1] / ".github/workflows/sz-render.yml").read_text(encoding="utf-8"))
    step = next(s for s in wf["jobs"]["assemble"]["steps"] if "assemble" in s.get("run", ""))
    assert step["shell"] == "bash" and "| tee" in step["run"]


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


def test_cache_key_depends_on_renderer_and_cpu_brand():
    a, b, c = shard(), shard(), shard()
    b["host"]["cpu"], c["host"]["cpu"] = "Intel(R) Xeon(R) 6975P-C", "AMD EPYC 9V74 80-Core Processor"
    assert gr.renderer_fp(a)[0] != gr.renderer_fp(b)[0]         # AMD and Intel pictures differ (0 of 315 equal in 1e2)
    assert gr.renderer_fp(a)[0] == gr.renderer_fp(c)[0]         # two AMD models do not (109 of 109 equal)
    assert gr.renderer_fp(a)[0] != gr.renderer_fp(shard(mesa="26.3.0"))[0]
    assert gr.renderer_fp(a)[0] != gr.renderer_fp(shard(chrome="159.0.1.1"))[0]
    assert gr.renderer_fp(a)[0] != gr.renderer_fp({**shard(), "glsl": "swsin-1"})[0]


def test_plan_reuses_one_cpu_brand_only():
    amd, intel = shard(), shard()
    intel["host"]["cpu"] = "Intel(R) Xeon(R) 6975P-C"

    def rows(fs):
        return [{"frame": f, "key": f"k{f}", "raw_sha": "r", "jpg_sha": "j", "noreuse": []} for f in fs]
    idx = gr.build_index([("szf-1-a-00", amd, rows(range(0, 4))), ("szf-1-a-01", intel, rows(range(4, 10)))])
    census = {"f": [{"frame": f, "key": f"k{f}", "noreuse": []} for f in range(10)]}
    t = {"renders": [{"label": "l", "film": "f", "arm": "lavapipe", "cache": True,
                      "rfp": {"amd": gr.renderer_fp(amd)[0], "intel": gr.renderer_fp(intel)[0]}}]}
    p = gr.plan(t, {"f": [6] * 10}, index=idx, census=census)
    assert sorted(p["reuse"]["l"]["reuse"]) == [4, 5, 6, 7, 8, 9]   # Intel has more frames; the AMD ones are drawn again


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
    (sp / "manifest.jsonl").write_text(json.dumps({"frame": 0, "key": "k0", "raw_sha": "rX", "jpg_sha": "jX", "cpu": "Intel y"}) + "\n")
    cov = gr.assemble(plan_doc, [d, sp], {"szf-1-hook-00": src}, tmp_path / "out3", {"final": 4}, runner=lambda *a, **k: None)["final"]
    assert not cov["cache_ok"] and cov["spot_byte_compared"] == 0   # the redraw landed on the other brand: not proven = fail
    res = gr.assemble(plan_doc, [d], {}, tmp_path / "out2", {"final": 4}, runner=lambda *a, **k: calls.append(a))
    assert res["final"]["missing"] == "0-1"                     # a lost cache source = missing frames, no video


def test_single_shard_for_bake_off_arms():
    t = {"renders": [{"label": "bo", "film": "f", "arm": "warp", "frames": "0-1,121-124,209-213", "single": True}]}
    p = gr.plan(t, {"f": [6] * 300})
    assert len(p["shards"]) == 1 and p["shards"][0]["frames"] == "0-1,121-124,209-213" and p["shards"][0]["runs_on"] == "windows-2025"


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


def test_jump_needs_one_job_without_the_cache():
    """the run without a gap and its mid-film restarts must be one job, or there is nothing to compare with"""
    r = {"label": "h", "film": "f", "arm": "lavapipe", "frames": "0-99", "jump": "64-90", "single": True}
    counts = {"f": [6] * 100}
    sh = gr.plan({"renders": [r]}, counts)["shards"]
    assert len(sh) == 1 and sh[0]["jump"] == "64-90"
    for bad in ({"single": False}, {"cache": True}):
        with pytest.raises(ValueError, match="jump"):
            gr.plan({"renders": [{**r, **bad}]}, counts)


def test_restart_parts_are_drawn_in_one_go_and_only_one_part_is_kept():
    r = {"label": "h", "film": "f", "arm": "swiftshader", "frames": "0-9", "single": True, "keep": True, "whole": True}
    part = {"label": "ha", "film": "f", "arm": "swiftshader", "frames": "4-9", "single": True, "restart_of": "h"}
    film = {"label": "v", "film": "f", "arm": "lavapipe"}
    counts = {"f": [6] * 10}
    sh = {s["id"]: s for s in gr.plan({"renders": [r, part, film]}, counts)["shards"]}
    assert [sh[k]["whole"] for k in ("keep-h-00", "ha-00", "v-00")] == [True, True, False]
    assert sh["keep-h-00"]["label"] == "h"
    for bad in ({"single": False}, {"cache": True}):
        with pytest.raises(ValueError, match="one go"):
            gr.plan({"renders": [{**part, **bad}]}, counts)
    with pytest.raises(ValueError, match="only one"):
        gr.plan({"renders": [r, {**r, "label": "h2"}]}, counts)


def test_spot_check_asks_for_the_cached_brand_and_comes_first():
    census = {"f": [{"frame": f, "key": f"k{f}", "noreuse": []} for f in range(10)]}
    rfp = {"amd": gr.renderer_fp(shard())[0]}
    idx = gr.build_index([("szf-1-a-00", shard(), [{"frame": f, "key": f"k{f}", "raw_sha": "r", "jpg_sha": "j", "noreuse": []} for f in range(8)])])
    r = {"label": "v", "film": "f", "arm": "lavapipe", "cache": True, "rfp": rfp}
    sh = gr.plan({"renders": [r]}, {"f": [6] * 10}, index=idx, census=census)["shards"]
    assert [s["id"] for s in sh] == ["v-spot", "v-00"] and sh[0]["brand"] == "amd" and sh[1]["frames"] == "8-9"


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_the_uncut_run_gives_way_last():
    """it cannot resume, so it counts as the oldest shard whatever second its runner started"""
    def job(i, name, runner):
        return {"id": i, "name": f"render ({name}, x", "runner_name": runner, "status": "in_progress", "started_at": f"2026-12-15T11:0{i}:00Z"}
    jobs = [job(1, "film-00", "r1"), job(2, "film-01", "r2"), job(3, "keep-h1s-00", "r3")]
    assert [p["newer"] for p in node("a[1].map(r => m.place(a[0], r))", jobs, ["r3", "r1", "r2"])] == [2, 1, 0]


def steps():
    wf = yaml.safe_load((Path(__file__).parents[1] / ".github/workflows/sz-render.yml").read_text(encoding="utf-8"))
    return wf["jobs"]["render"]["steps"]


def test_a_re_run_resumes_film_parts_only():
    old = next(s for s in steps() if s.get("id") == "old")
    assert "github.run_attempt != '1'" in old["if"] and "!matrix.shard.whole" in old["if"]
    names = [s.get("name", "") for s in steps()]
    guard = next(i for i, n in enumerate(names) if n.startswith("Stored frames that did not come down"))
    assert steps()[guard]["if"] == "steps.old.outcome == 'failure'" and steps()[guard - 1].get("id") == "old"
    assert guard < next(i for i, n in enumerate(names) if n.startswith("Render frames"))


@pytest.mark.skipif(not shutil.which("bash"), reason="needs bash")
@pytest.mark.parametrize("gh, code", [("echo 0", 0), ("echo 1", 1), ("false", 1)])
def test_a_failed_download_never_replaces_stored_frames(tmp_path, gh, code):
    """a film part whose stored frames exist but did not arrive must stop with nothing to upload, not start over"""
    run = next(s for s in steps() if s.get("name", "").startswith("Stored frames"))["run"].replace("${{ needs.plan.outputs.run }}", "1")
    d = tmp_path / "sz/ws/qc/film-00"
    d.mkdir(parents=True)
    (d / "half.jpg").write_text("x")
    r = subprocess.run(["bash", "-e", "-c", f"gh() {{ {gh}; }}; GITHUB_REPOSITORY=o/r SHARD=film-00; {run}"], cwd=tmp_path, capture_output=True, text=True)
    assert r.returncode == code, r.stderr
    assert d.exists() == (code == 0)


WATCH = """
import * as m from %s;
const [farmFrom, every, quick] = process.argv.slice(1).map(Number), t0 = Date.now(), farm = () => Date.now() - t0 >= farmFrom;
let calls = 0;
globalThis.fetch = async url => { calls++; const u = String(url);
  const runs = u.includes('/shorts-bot/actions/runs?status=in_progress') && farm() ? [{ id: 7, name: 'Render chunks x', status: 'in_progress', created_at: new Date().toISOString() }] : [];
  const jobs = u.includes('/runs/7/jobs') ? Array.from({ length: 24 }, (_, i) => ({ id: i, name: 'chunk', status: 'queued' })) : [];
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ workflow_runs: runs, jobs }) }; };
const end = setTimeout(() => { console.log(JSON.stringify({ why: null, calls })); process.exit(0); }, 3000);
m.watch(why => { console.log(JSON.stringify({ why, ms: Date.now() - t0 - farmFrom, calls })); process.exit(0); }, every, quick);
"""


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("farm_from, stops", [(400, True), (10**6, False)])
def test_a_new_farm_run_is_seen_before_the_next_full_check(farm_from, stops):
    """22 Dec 2026: 8 farm jobs started beside 5 of our parts, which looked only every 20 s: 13 render jobs at once"""
    js = WATCH % json.dumps((Path(__file__).parents[1] / "sz/ours/ci/lane.mjs").as_uri())
    env = {**os.environ, "GITHUB_REPOSITORY_OWNER": "o", "GITHUB_RUN_ID": "1", "RUNNER_NAME": "r"}
    r = subprocess.run(["node", "--input-type=module", "-e", js, str(farm_from), "60000", "50"], capture_output=True, text=True, check=True, env=env)
    got = json.loads(r.stdout)
    assert bool(got["why"]) == stops, got
    if stops:
        assert "kit farm" in got["why"] and got["ms"] < 2000   # not after the 60 s of the full check
