"""GITHUB RENDER BACKEND (prompt 1e2): Segment Zero frames rendered on the account's free GitHub runners with a CPU
rasteriser (the ticket names it: SwiftShader is the reference; Mesa lavapipe failed the full-film picture check, so it is no default;
Windows WARP, macOS Metal and arm64 arms for the bake-off), planned here and run by
.github/workflows/sz-render.yml with sz/ours/ci/film_render.mjs.

  ticket (JSON) -> plan: per render, frames split into contiguous shards by MOTION-BLUR SUB-FRAMES (a heavy frame costs
  up to 6x a light one; runner CPUs differ up to 1.73x), never by frame count; one renderer per shard and per shot (a
  shard never mixes renderers; a render names one renderer for the whole film) -> frame cache: frames whose scene key +
  renderer fingerprint are already stored (an earlier render, the hook, a run cut by the 6 h limit) are reused, a random
  share of them is rendered again and must match byte for byte -> one capped render queue: at most RENDER_CAP render jobs
  at once across the kit render farm and these renders, so Post, Make and the tickers always find free slots.

Every frame is a pure function of its time (RULES 10) given the frame drawn before it: puppet cards keep 2D-canvas state
from the frame before (sz/ours/ci/film_render.mjs), so each shard draws one lead-in frame first.

  python -m pipeline.github_render plan --ticket t.json --counts dir --index idx.json --out plan.json
  python -m pipeline.github_render cap [--live N]          # the render queue cap now
  python -m pipeline.github_render slots                   # live jobs per repo of the account (needs gh)
"""

import argparse
import hashlib
import json
import math
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PINS = ROOT / "sz" / "ours" / "ci" / "render_pins.json"
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"   # owner: final settings stay FULL, never reduced
ACCOUNT_REPOS = ("DioEnterRight/shorts-bot", "DioEnterRight/FlatFrameDocs", "DioEnterRight/roblox-stories-bot",
                 "DioEnterRight/Couple-reels")
TOTAL_SLOTS = 20                      # GitHub Free: 20 concurrent jobs per account (5 of them macOS)
HARD_MAX = 15                         # owner: the render queue never takes more than 15
# Slots kept free for non-render jobs (tickers, Make, Post, Checks, Couple-reels): the 99th percentile of their
# concurrent count per minute over all four repos on 13 Dec (proof/2026-12-14_github1e2/slots_budget.txt; the burst
# maximum was 16). The first value, 9, missed Couple-reels: with a cap of 11 the account filled up and Post waited
# up to 12 min with no other render running (slots_split.txt).
NONRENDER_PEAK = 12
JOB_H = 6.0                           # GitHub: a job ends after 6 h
JOB_PLAN_H = 5.5                      # plan a shard to end inside this (set-up, artifact upload and margin after it)
SETUP_S = 600                         # per shard: checkout, Chrome + Mesa install, workspace, page load + lead-in frame
# Seconds per motion-blur sub-frame at FULL final on the measured CPUs (1e run 49173611553, golden-spike mean frame
# 211: SwiftShader 435 s / 11 sub-frames on EPYC 9V74; lavapipe 4.14x faster on the same runner), and the slowest
# CPU factor seen for each rasteriser (1e: SwiftShader 8370C 1.435; lavapipe 7763 1.38). Fingerprinting the scene adds
# a per-frame cost (puppet-card canvases are hashed after every redraw), measured on the runner by film_render.mjs.
SUBFRAME_S = {"swiftshader": 39.5, "lavapipe": 9.55, "warp": None, "metal": None}
SLOWEST_CPU = {"swiftshader": 1.435, "lavapipe": 1.38}
FINGERPRINT_S = 10.0                  # [A] per frame, until the runner measurement replaces it
SPOT_SHARE = 0.03                     # share of reused frames rendered again and compared byte for byte (>= 2)
ARMS = {   # renderer -> runner label (one renderer per shard; the bake-off adds the other arms)
    "lavapipe": "ubuntu-latest", "swiftshader": "ubuntu-latest", "lavapipe-arm64": "ubuntu-24.04-arm",
    "swiftshader-arm64": "ubuntu-24.04-arm", "warp": "windows-2025", "metal": "macos-15",
}


def backend_of(arm):
    """film_render.mjs --backend for a bake-off arm ('lavapipe-arm64' -> 'lavapipe')"""
    return arm.split("-")[0]


def render_cap(live_other_renders=0, nonrender_peak=NONRENDER_PEAK, hard_max=HARD_MAX, total=TOTAL_SLOTS):
    """max render jobs this render may run at once: the queue's cap (never all 20 slots, never above 15) minus the
    render jobs already running (the kit farm or another SZ render); at least 1 so a render always moves"""
    cap = min(hard_max, total - nonrender_peak)
    return max(1, cap - max(0, live_other_renders))


def shard_budget(arm, job_h=JOB_PLAN_H, setup_s=SETUP_S, fingerprint_s=FINGERPRINT_S, mean_n=10.6, target_h=None):
    """sub-frames one shard may take so it ends inside the job limit on the slowest CPU seen (or inside target_h)"""
    sps = SUBFRAME_S.get(backend_of(arm)) or SUBFRAME_S["swiftshader"]
    slow = SLOWEST_CPU.get(backend_of(arm), max(SLOWEST_CPU.values()))
    hours = min(job_h, target_h) if target_h else job_h
    per_sub = sps * slow + fingerprint_s / mean_n
    return max(1, int((hours * 3600 - setup_s) / per_sub))


def plan_shards(frames, counts, budget, extra=0.3):
    """contiguous shards of the given frames (sorted, any gaps start a new shard) whose sub-frame sum + extra per frame
    stays within budget; a frame heavier than the budget gets a shard of its own"""
    out, cur, used, prev = [], [], 0.0, None
    for f in sorted(frames):
        w = counts[f] + extra
        if cur and (used + w > budget or f != prev + 1):
            out.append(cur)
            cur, used = [], 0.0
        cur.append(f)
        used += w
        prev = f
    if cur:
        out.append(cur)
    return out


def ranges(fs):
    """[3, 4, 5, 9] -> '3-5,9'"""
    out, a, p = [], None, None
    for f in sorted(fs):
        if a is None:
            a = p = f
        elif f == p + 1:
            p = f
        else:
            out.append(f"{a}-{p}" if p > a else str(a))
            a = p = f
    if a is not None:
        out.append(f"{a}-{p}" if p > a else str(a))
    return ",".join(out)


# film_render.mjs HISTORY: how a shard rebuilds the frames before its first one. Shards of any other rule are not indexed.
HISTORY = "replay-1"


def renderer_fp(shard_json):
    """the renderer part of a frame's cache key: what decides the pixels besides the scene (backend, Chrome build,
    Mesa build, WebGL renderer string, engine version); the runner CPU is logged, not keyed (lavapipe is byte-identical
    within a CPU vendor and within 6/255 across vendors, 1e run 49183508363; SwiftShader is identical across CPUs)"""
    h = shard_json.get("host", {})
    parts = {"backend": shard_json.get("backend"), "chrome": shard_json.get("chrome_version"), "mesa": h.get("mesa"),
             "renderer": shard_json.get("renderer"), "engine": shard_json.get("engine"), "history": shard_json.get("history")}
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:16], parts


def cache_key(scene_key, rfp):
    return hashlib.sha256(f"{scene_key}|{rfp}".encode()).hexdigest()


def film_of(shard_json):
    """'episodes/<film>/index.html' -> film ('demo' for the engine page)"""
    pg = (shard_json.get("page") or "").split("/")
    return pg[1] if len(pg) > 2 and pg[0] == "episodes" else "demo"


def build_index(manifests, census=None):
    """[(artifact, shard_json, rows)] -> {cache key: {artifact, frame, raw_sha, jpg_sha, cpu}}; frames marked no-reuse
    are never indexed.
    census {run: {(film, q): {frame: (census key, noreuse)}}}: a frame is indexed under the CENSUS key its run's plan
    computed for it (same film source, same query), never under the key taken while drawing: the drawing leaves state
    behind (onBeforeRender hooks, the shadow map, puppet-card 2D state) that a census cannot reproduce, so render-mode
    keys only ever match other render-mode keys (logged in the manifest as a diagnostic). Without census, render keys
    are used (tests, legacy)."""
    idx = {}
    for art, shard, rows in manifests:
        rfp, _ = renderer_fp(shard)
        cmap = None
        if census is not None:
            run = art.split("-")[1] if art.count("-") >= 2 else ""
            cmap = census.get(run, {}).get((film_of(shard), shard.get("q", "")))
            if cmap is None:
                continue   # no census for this run / film / query: not indexable
        for r in rows:
            if r.get("noreuse"):
                continue
            if cmap is not None:
                c = cmap.get(r["frame"])
                if not c or c[1]:
                    continue
                key = c[0]
            else:
                key = r["key"]
            idx.setdefault(cache_key(key, rfp), {"artifact": art, "frame": r["frame"], "raw_sha": r["raw_sha"],
                                                 "jpg_sha": r["jpg_sha"], "cpu": r.get("cpu")})
    return idx


def read_census_dir(d):
    """an unpacked szplan artifact -> {(film, q): {frame: (key, noreuse)}} for its census-mode films"""
    out = {}
    for f in sorted(Path(d).glob("counts/*.json")):
        doc = json.loads(f.read_text(encoding="utf-8"))
        if doc.get("mode") != "census":
            continue
        out[(f.stem, doc.get("q", ""))] = {r["frame"]: (r["key"], bool(r.get("noreuse"))) for r in doc["rows"] if r.get("key")}
    return out


def plan_reuse(census_rows, index, rfp, spot_share=SPOT_SHARE, seed=0):
    """split frames into (reuse {frame: entry}, render [frames], spot [frames]) for one renderer fingerprint;
    spot = reused frames rendered again anyway and compared byte for byte (a mismatch turns the cache off for the film)"""
    reuse, render = {}, []
    for r in census_rows:
        e = None if r.get("noreuse") else index.get(cache_key(r["key"], rfp))
        if e:
            reuse[r["frame"]] = e
        else:
            render.append(r["frame"])
    k = max(2, math.ceil(len(reuse) * spot_share)) if reuse else 0
    spot = sorted(random.Random(seed).sample(sorted(reuse), min(k, len(reuse))))
    return reuse, sorted(render), spot


def plan(ticket, counts_by_film, index=None, census=None, live_other_renders=0):
    """ticket {renders: [{label, film, arm, frames ('all' | '0-89,...'), q, target_h, cache}], max_parallel} ->
    {shards: [...], max_parallel, reuse: {label: {...}}}"""
    shards, reuse_out = [], {}
    for r in ticket["renders"]:
        counts = counts_by_film[r["film"]]
        n = len(counts)
        fs = list(range(n)) if r.get("frames", "all") == "all" else sorted({f for p in r["frames"].split(",") for f in (
            range(int(p.split("-")[0]), int(p.split("-")[1]) + 1) if "-" in p else [int(p)]) if 0 <= f < n})
        todo, spot = fs, []
        if r.get("cache") and index is not None and census is not None and r.get("rfp"):
            rows = [x for x in census[r["film"]] if x["frame"] in set(fs)]
            reuse, todo, spot = plan_reuse(rows, index, r["rfp"], seed=r.get("seed", 0))
            reuse_out[r["label"]] = {"reuse": reuse, "spot": spot}
        budget = r.get("budget") or shard_budget(r["arm"], target_h=r.get("target_h"))
        groups = [sorted(todo)] if r.get("single") and todo else plan_shards(todo, counts, budget)   # single: one job (bake-off arms)
        for i, sh in enumerate(groups):
            shards.append({"id": f"{r['label']}-{i:02d}", "label": r["label"], "film": r["film"], "arm": r["arm"],
                           "backend": backend_of(r["arm"]), "runs_on": ARMS[r["arm"]], "frames": ranges(sh),
                           "n": sum(counts[f] for f in sh), "q": r.get("q", FINAL_Q), "repeat": bool(r.get("repeat")),
                           "mask": r.get("mask", True), "deadline_min": r.get("deadline_min", ""), "patch": ticket.get("patch") or [], "nofp": bool(r.get("nofp"))})
        if spot:
            shards.append({"id": f"{r['label']}-spot", "label": r["label"], "film": r["film"], "arm": r["arm"],
                           "backend": backend_of(r["arm"]), "runs_on": ARMS[r["arm"]], "frames": ranges(spot),
                           "n": sum(counts[f] for f in spot), "q": r.get("q", FINAL_Q), "repeat": False,
                           "mask": r.get("mask", True), "deadline_min": "", "patch": ticket.get("patch") or [], "nofp": False, "spot": True})
    maxp = min(int(ticket.get("max_parallel", HARD_MAX)), render_cap(live_other_renders))
    return {"shards": shards, "max_parallel": max(1, maxp), "reuse": reuse_out}


def gh_json(args, runner=subprocess.run):
    r = runner(["gh", *args], capture_output=True, text=True, timeout=120, check=False)
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[:300])
    return json.loads(r.stdout or "null")


RENDER_WORKFLOWS = ("Render chunks", "SZ render")


def live_render_jobs(repo, exclude_run=None, runner=subprocess.run):
    """render jobs (kit farm, SZ renders) running or queued now in one repo, this run excluded"""
    n = 0
    for status in ("in_progress", "queued"):
        for run in gh_json(["api", f"repos/{repo}/actions/runs?status={status}&per_page=100"], runner)["workflow_runs"]:
            if run["name"].startswith(RENDER_WORKFLOWS) and str(run["id"]) != str(exclude_run):
                jobs = gh_json(["api", f"repos/{repo}/actions/runs/{run['id']}/jobs?per_page=100"], runner)["jobs"]
                n += sum(1 for j in jobs if j["status"] in ("in_progress", "queued"))
    return n


def live_jobs(repos=ACCOUNT_REPOS, runner=subprocess.run):
    """{repo: {'render': n, 'other': n}} of queued + in-progress jobs right now (the token must read each repo)"""
    out = {}
    for repo in repos:
        cnt = {"render": 0, "other": 0}
        try:
            for status in ("in_progress", "queued"):
                runs = gh_json(["api", f"repos/{repo}/actions/runs?status={status}&per_page=100"], runner)["workflow_runs"]
                for run in runs:
                    jobs = gh_json(["api", f"repos/{repo}/actions/runs/{run['id']}/jobs?per_page=100"], runner)["jobs"]
                    k = "render" if run["name"].startswith(RENDER_WORKFLOWS) else "other"   # run names carry run-name suffixes
                    cnt[k] += sum(1 for j in jobs if j["status"] in ("in_progress", "queued"))
        except RuntimeError as e:
            cnt["error"] = str(e)
        out[repo] = cnt
    return out


def vendor(cpu):
    """CPU vendor class: lavapipe pictures are byte-identical within a vendor, not across (1e run 49183508363)"""
    c = (cpu or "").upper()
    return "amd" if "AMD" in c else "intel" if "INTEL" in c else "arm" if ("NEOVERSE" in c or "COBALT" in c or not c) else c


def read_shard_dir(d):
    """an unpacked shard artifact -> (shard_json, manifest rows)"""
    d = Path(d)
    shard = json.loads((d / "shard.json").read_text(encoding="utf-8")) if (d / "shard.json").exists() else {}
    rows = [json.loads(x) for x in (d / "manifest.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()] \
        if (d / "manifest.jsonl").exists() else []
    return shard, rows


def fetch_index(repo, workdir, runner=subprocess.run):
    """every stored shard manifest of the repo (artifacts named szm-<run>-<shard>) -> (index, {arm: rfp}); the
    matching frames live in the artifact of the same name with szf- (frames are downloaded only when reused)"""
    import zipfile
    workdir = Path(workdir)
    workdir.mkdir(parents=True, exist_ok=True)
    arts, page = [], 1
    while True:
        j = gh_json(["api", f"repos/{repo}/actions/artifacts?per_page=100&page={page}"], runner)
        arts += [a for a in j["artifacts"] if a["name"].startswith(("szm-", "szplan-")) and not a["expired"]]
        if len(j["artifacts"]) < 100:
            break
        page += 1
    manifests, rfps, census = [], {}, {}
    runs = {a["name"].split("-")[1] for a in arts if a["name"].startswith("szm-")}
    for a in arts:
        if not a["name"].startswith("szplan-") or a["name"].split("-")[1] not in runs:
            continue
        z = workdir / f"{a['name']}.zip"
        r = runner(["gh", "api", f"repos/{repo}/actions/artifacts/{a['id']}/zip"], capture_output=True, timeout=300, check=False)
        if r.returncode:
            continue
        z.write_bytes(r.stdout)
        d = workdir / a["name"]
        with zipfile.ZipFile(z) as zf:
            zf.extractall(d)
        census[a["name"].split("-")[1]] = read_census_dir(d)
    for a in sorted((x for x in arts if x["name"].startswith("szm-")), key=lambda x: x["created_at"]):
        z = workdir / f"{a['name']}.zip"
        r = runner(["gh", "api", f"repos/{repo}/actions/artifacts/{a['id']}/zip"], capture_output=True, timeout=300, check=False)
        if r.returncode:
            continue
        z.write_bytes(r.stdout)
        d = workdir / a["name"]
        with zipfile.ZipFile(z) as zf:
            zf.extractall(d)
        shard, rows = read_shard_dir(d)
        if shard.get("cache_ok") is False:
            continue   # a shard whose spot check failed never feeds the cache
        if shard.get("history") != HISTORY:
            continue   # drawn without the film's history (or under an older rule): wrong shadows possible, never reused
        manifests.append(("szf-" + a["name"][4:], shard, rows))
        rfps[shard.get("arm")] = renderer_fp(shard)[0]
    return build_index(manifests, census), rfps


def assemble(plan_doc, shard_dirs, reuse_dirs, out, n_frames, runner=subprocess.run):
    """frames of every render label from its shards + reused frames -> out/<label>/ (frames, video.mp4, coverage.json,
    fingerprints.json); returns {label: coverage}"""
    import shutil
    out = Path(out)
    res = {}
    by_label = {}
    for d in shard_dirs:
        shard, rows = read_shard_dir(d)
        by_label.setdefault(shard.get("label") or Path(d).name.split("-")[0], []).append((Path(d), shard, rows))
    for label, items in by_label.items():
        dst = out / label / "frames"
        dst.mkdir(parents=True, exist_ok=True)
        have, fps, spot = {}, [], []
        for d, shard, rows in items:
            fps.append({"dir": d.name, "arm": shard.get("arm"), "cpu": shard.get("host", {}).get("cpu"),
                        "chrome": shard.get("chrome_version"), "mesa": shard.get("host", {}).get("mesa"),
                        "image": shard.get("host", {}).get("image"), "renderer": shard.get("renderer"),
                        "cft_zip_sha256": shard.get("cft_zip_sha256"), "frames": ranges([r["frame"] for r in rows]),
                        "missing": shard.get("missing"), "stopped": shard.get("stopped"), "caps": (shard.get("caps") or {}).get("effective")})
            for r in rows:
                if d.name.endswith("-spot"):
                    spot.append(r)
                    continue
                have[r["frame"]] = r
                shutil.copyfile(d / f"f{r['frame']:05d}.jpg", dst / f"f{r['frame']:05d}.jpg")
                m = d / f"m{r['frame']:05d}.pgm"
                if m.exists():
                    shutil.copyfile(m, dst / m.name)
        reuse = plan_doc.get("reuse", {}).get(label, {}).get("reuse", {})
        for f, e in reuse.items():
            f = int(f)
            src = Path(reuse_dirs.get(e["artifact"], "")) / f"f{e['frame']:05d}.jpg"
            if src.exists():
                shutil.copyfile(src, dst / f"f{f:05d}.jpg")
                have[f] = {"frame": f, "reused_from": e["artifact"], **{k: e[k] for k in ("raw_sha", "jpg_sha", "cpu")}}
        checks = []
        for r in spot:
            e = reuse.get(str(r["frame"]), reuse.get(r["frame"], {}))
            same = vendor(r.get("cpu")) == vendor(e.get("cpu"))
            checks.append({"frame": r["frame"], "raw_equal": r["raw_sha"] == e.get("raw_sha"), "same_cpu_vendor": same,
                           "cpu_now": r.get("cpu"), "cpu_cached": e.get("cpu")})
        missing = [f for f in range(n_frames[label]) if f not in have]
        cov = {"label": label, "frames": n_frames[label], "have": len(have), "missing": ranges(missing),
               "rendered": sum(1 for v in have.values() if "reused_from" not in v), "reused": sum(1 for v in have.values() if "reused_from" in v),
               "spot": checks, "cache_ok": all(c["raw_equal"] for c in checks if c["same_cpu_vendor"]),
               "spot_byte_compared": sum(1 for c in checks if c["same_cpu_vendor"])}
        (out / label / "coverage.json").write_text(json.dumps(cov, indent=1), encoding="utf-8")
        (out / label / "fingerprints.json").write_text(json.dumps(fps, indent=1), encoding="utf-8")
        (out / label / "manifest.json").write_text(json.dumps([have[f] for f in sorted(have)], indent=0), encoding="utf-8")
        if not missing:
            runner(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", str(dst / "f%05d.jpg"), "-c:v", "libx264",
                    "-crf", "12", "-pix_fmt", "yuv420p", str(out / label / "video.mp4")], check=True)
        res[label] = cov
    return res


def main(argv=None):
    ap = argparse.ArgumentParser(prog="github_render")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--ticket", required=True)
    p.add_argument("--counts", required=True, help="dir with <film>.json census or count files")
    p.add_argument("--index", help="frame-cache index JSON (key -> entry)")
    p.add_argument("--rfp", help="renderer fingerprint per arm JSON {arm: fp}")
    p.add_argument("--live-renders", type=int, default=0)
    p.add_argument("--out", required=True)
    c = sub.add_parser("cap")
    c.add_argument("--live", type=int, default=0)
    sub.add_parser("slots")
    lr = sub.add_parser("live-renders")
    lr.add_argument("--repo", required=True)
    lr.add_argument("--exclude-run")
    i = sub.add_parser("index")
    i.add_argument("--repo", required=True)
    i.add_argument("--work", required=True)
    i.add_argument("--out", required=True)
    i.add_argument("--rfp-out", required=True)
    s_ = sub.add_parser("assemble")
    s_.add_argument("--plan", required=True)
    s_.add_argument("--shards", required=True, help="dir holding one unpacked artifact dir per shard of this run")
    s_.add_argument("--reuse", help="dir holding unpacked source artifacts of reused frames")
    s_.add_argument("--counts", required=True)
    s_.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    if a.cmd == "index":
        idx, rfps = fetch_index(a.repo, a.work)
        Path(a.out).write_text(json.dumps(idx), encoding="utf-8")
        Path(a.rfp_out).write_text(json.dumps(rfps), encoding="utf-8")
        print(f"index: {len(idx)} cached frames; renderer fingerprints {rfps}")
        return 0
    if a.cmd == "assemble":
        pd = json.loads(Path(a.plan).read_text(encoding="utf-8"))
        n = {}
        for sh in pd["shards"]:
            doc = json.loads((Path(a.counts) / f"{sh['film']}.json").read_text(encoding="utf-8"))
            n[sh["label"]] = doc["frames"]
        dirs = sorted(d for d in Path(a.shards).iterdir() if d.is_dir())
        rd = {d.name: d for d in Path(a.reuse).iterdir() if d.is_dir()} if a.reuse and Path(a.reuse).exists() else {}
        res = assemble(pd, dirs, rd, a.out, n)
        for k, v in res.items():
            print(f"{k}: {v['have']}/{v['frames']} frames ({v['rendered']} rendered, {v['reused']} reused), missing [{v['missing']}], "
                  f"spot {sum(c['raw_equal'] for c in v['spot'])}/{len(v['spot'])} byte-equal "
                  f"({v['spot_byte_compared']} on the same CPU vendor)")
        return 0 if all(not v["missing"] and v["cache_ok"] for v in res.values()) else 1
    if a.cmd == "cap":
        print(render_cap(a.live))
        return 0
    if a.cmd == "live-renders":
        try:
            print(live_render_jobs(a.repo, a.exclude_run))
        except RuntimeError:
            print(0)
        return 0
    if a.cmd == "slots":
        print(json.dumps(live_jobs(), indent=1))
        return 0
    ticket = json.loads(Path(a.ticket).read_text(encoding="utf-8"))
    counts, census = {}, {}
    for r in ticket["renders"]:
        doc = json.loads((Path(a.counts) / f"{r['film']}.json").read_text(encoding="utf-8"))
        rows = sorted(doc["rows"], key=lambda x: x["frame"])
        counts[r["film"]] = [x["n"] for x in rows]
        census[r["film"]] = rows
    index = json.loads(Path(a.index).read_text(encoding="utf-8")) if a.index and Path(a.index).exists() else None
    rfps = json.loads(Path(a.rfp).read_text(encoding="utf-8")) if a.rfp and Path(a.rfp).exists() else {}
    for r in ticket["renders"]:
        r.setdefault("rfp", rfps.get(r["arm"]))
    out = plan(ticket, counts, index=index, census=census, live_other_renders=a.live_renders)
    Path(a.out).write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(f"plan: {len(out['shards'])} shards, max-parallel {out['max_parallel']}; " + "; ".join(
        f"{k}: reuse {len(v['reuse'])}, spot {len(v['spot'])}" for k, v in out["reuse"].items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
