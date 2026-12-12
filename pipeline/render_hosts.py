"""CLOUD GPU RENDER HOSTS: one Segment Zero final render (full settings, never reduced) sent to the cloud GPU host that
still has quota, in the owner's order Modal -> Lightning. Owner (12 Dec): no laptop/PC rendering in the daily loop;
the PC is a dev host only (SZ_RENDER_DEV_PC=1).

  queue -> pick host (quota left after the 80 % cap, fits the per-video wall limit) -> sessions per video = the fewest
  GPU containers that keep the render inside the wall target -> split the frame range into one chunk per container
  (each runs procs_per_gpu render processes) -> render the chunks in parallel (a preempted chunk is retried, then the
  rest moves to the next host) -> ffmpeg concat (stream copy) -> frame count checked -> every attempt charged to the
  host's quota ledger (lost ones too: their credits were burned).

Every SZ frame is a pure function of its time (RULES 10), so chunks may run anywhere in any order.

Cost model: the engine's adaptive motion blur draws 6..32 sub-frames per frame (camera speed, film mbMin/mbMax,
dissolves). s/frame per render process is MEASURED at 6 sub-frames (every demo frame) and at 32 (every frame forced to
32: the worst case) and taken as linear in between (draw ~ sub-frames, capture ~ constant). A job may carry its mean
sub-frames per frame (sz/ours/gpu/subframes.mjs counts them exactly without drawing); without it the measured mean of
the real example films is used. Proof: C:/Users/Asus/shorts-bot-local/proof/2026-12-12_cloudfarm/REPORT.md.

Quota ledger: data/render_hosts.json (bot data; tests and test Makes pass their own path). Tokens: from files into
GitHub secrets (set_secrets), never printed.

  python -m pipeline.render_hosts capacity          # capacity per sub-frame case (demo-like, real mix, worst)
  python -m pipeline.render_hosts render --page engine/index.html --frames 30 --out out/x.mp4 --ledger /tmp/l.json
  python -m pipeline.render_hosts set-secrets       # Modal token (~/.modal.toml) -> GitHub secrets
"""

import argparse
import datetime as dt
import json
import math
import os
import subprocess
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from .common import DATA, ROOT, log

FPS = 30
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"   # owner: final settings stay FULL, never reduced
MB_MIN, MB_MAX = 6, 32       # sub-frames per frame the final settings allow (adaptive motion blur)
CAP = 0.80                   # use at most 80 % of each free quota
WALL_LIMIT_H = 2.5           # owner: each video done in <= 2.5 h, worst case included
WALL_TARGET_H = 1.0          # [A] aim: render wall <= 1 h, so one Make (serial, 330 min job cap, Modal function
                             # timeout 3 h) stays short; an extra Modal container only adds its start-up to the bill
LEDGER = DATA / "render_hosts.json"
DEV_PC_ENV = "SZ_RENDER_DEV_PC"   # "1" = the PC may render too (dev / tests only, never the daily loop)
REAL_MIX_SUB = 6.0           # mean sub-frames per frame of the real example films (set from the measurement)


class Preempted(Exception):
    """the host lost the chunk (interruptible GPU taken back, container lost); the chunk may be retried"""


@dataclass
class Rendered:
    """a backend's result when it knows what the chunk really cost (quota hours, cold start included)"""
    path: Path
    used_h: float | None = None


class HostUnavailable(Exception):
    """the host cannot take work now (no token, quota gone, offline)"""


@dataclass
class Host:
    name: str
    procs_per_gpu: int              # parallel Chrome render processes on one GPU (measured best)
    s_per_frame: float | None       # measured s/frame of ONE process at that parallelism, 6 sub-frames per frame
    startup_s: float                # measured container start + GPU test + page load before the first frame
    quota_h: float | None           # free GPU-container hours per period (None = no quota, e.g. the PC)
    period: str = "month"           # "week" or "month"
    s_per_frame_32: float | None = None   # same, every frame at 32 sub-frames (worst case); None = scale draw only
    max_sessions: int = 1           # GPU containers one video may use at once
    gpu_h_per_session_h: float = 1  # quota charged per container hour
    hours_per_day: float | None = None   # only for the PC: hours it is on per day
    preemptible: bool = False
    blocked: str = ""               # non-empty = not usable now, and why

    def usable(self):
        return not self.blocked and self.s_per_frame is not None

    def s_frame(self, sub=MB_MIN):
        """s/frame of one process at `sub` mean sub-frames per frame (linear between the 6 and 32 measurements)"""
        s32 = self.s_per_frame_32 if self.s_per_frame_32 is not None else self.s_per_frame * MB_MAX / MB_MIN
        return self.s_per_frame + (s32 - self.s_per_frame) * (sub - MB_MIN) / (MB_MAX - MB_MIN)

    def wall_h(self, frames, sub=MB_MIN, k=1):
        """wall hours for one video on k containers: frames split over all processes, plus start-up"""
        return (math.ceil(frames / (k * self.procs_per_gpu)) * self.s_frame(sub) + self.startup_s) / 3600

    def quota_cost_h(self, frames, sub=MB_MIN, k=1):
        """container hours billed: every container's start-up + the render shared by k * procs processes"""
        return (k * self.startup_s + frames * self.s_frame(sub) / self.procs_per_gpu) / 3600 * self.gpu_h_per_session_h

    def sessions(self, frames, sub=MB_MIN, target=WALL_TARGET_H):
        """fewest containers that meet the wall target; else the fewest that meet the owner's limit; else None"""
        for lim in (target, WALL_LIMIT_H):
            for k in range(1, self.max_sessions + 1):
                if self.wall_h(frames, sub, k) <= lim:
                    return k
        return None


# Owner's order for the daily loop. Numbers: 12 Dec measurements (proof/2026-12-12_gpufarm and _cloudfarm).
# Kaggle is gone for good (its terms: personal non-commercial use, no server farming; owner: never use it).
HOSTS = [
    # Modal T4 (deployed app sz-render, sz/ours/gpu/modal_render.py): ANGLE Vulkan on the T4, 3 render processes per
    # GPU. Quota: USD 30 credits a month (owner) / USD 0.86 per container hour (T4 + 4 CPU + 16 GiB) = 34.9 h.
    Host("modal", procs_per_gpu=3, s_per_frame=1.105, s_per_frame_32=None, startup_s=110,
         quota_h=round(30 / 0.86, 1), period="month", max_sessions=10),
    # Lightning: CLI login works (12 Dec), but the free account has no credits (a T4 job was refused: "organization ran
    # out of credits") and its terms 2.5(iv) need Lightning's prior written consent for commercial activities.
    Host("lightning", procs_per_gpu=1, s_per_frame=None, startup_s=0, quota_h=None, period="month", preemptible=True,
         blocked="Lightning: free account has 0 credits (T4 job refused 12 Dec) and its terms need written consent for "
                 "commercial use (owner: credits/phone verification + consent)"),
]
# Dev only: the PC (GTX 1650 via render_gpu.mjs, 1 process, 1.339 s/frame at 6 sub-frames, ~7.75 at 32).
DEV_HOSTS = [
    Host("pc", procs_per_gpu=1, s_per_frame=1.339, s_per_frame_32=7.75, startup_s=60, quota_h=None, hours_per_day=4),
]


def daily_hosts(env=None):
    """the hosts the daily loop may use: the cloud ones; the PC only behind the dev flag"""
    env = os.environ if env is None else env
    return HOSTS + (DEV_HOSTS if env.get(DEV_PC_ENV) == "1" else [])


# ---------------------------------------------------------------- quota ledger

def period_key(period, now):
    if period == "week":
        y, w, _ = now.isocalendar()
        return f"{y}-W{w:02d}"
    return now.strftime("%Y-%m")


class Ledger:
    def __init__(self, path=LEDGER):
        self.path = Path(path)
        self.data = json.loads(self.path.read_text()) if self.path.exists() else {}

    def used(self, host, now):
        return self.data.get(host.name, {}).get(period_key(host.period, now), 0.0)

    def left(self, host, now):
        if host.quota_h is None:
            return math.inf
        return max(0.0, host.quota_h * CAP - self.used(host, now))

    def charge(self, host, hours, now):
        k = period_key(host.period, now)
        d = self.data.setdefault(host.name, {})
        d[k] = round(d.get(k, 0.0) + hours, 4)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(self.data, indent=1, sort_keys=True))


# ---------------------------------------------------------------- planning

def split(frames, n):
    """frame range 0..frames split into n contiguous [a, b) chunks, sizes differ by at most 1, none empty"""
    n = max(1, min(n, frames))
    return [(frames * i // n, frames * (i + 1) // n) for i in range(n)]


def pick_host(frames, hosts, ledger, now, skip=(), sub=REAL_MIX_SUB):
    """first host in order that is usable, fits the wall limit with its containers and has quota left: (host, k)"""
    for h in hosts:
        if h.name in skip or not h.usable():
            continue
        k = h.sessions(frames, sub)
        if k is None:
            continue
        if ledger.left(h, now) < h.quota_cost_h(frames, sub, k):
            continue
        return h, k
    return None


# ---------------------------------------------------------------- running

def concat(parts, out, expect_frames):
    """ffmpeg concat (stream copy) of the chunk files in order; the frame count must equal the planned total"""
    out = Path(out)
    lst = out.with_suffix(".txt")
    lst.write_text("".join(f"file '{Path(p).resolve().as_posix()}'\n" for p in parts))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy",
                    str(out)], check=True)
    n = int(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                            "stream=nb_read_frames", "-of", "csv=p=0", str(out)], check=True, capture_output=True,
                           text=True).stdout.strip())
    if n != expect_frames:
        raise RuntimeError(f"concat: {n} frames, expected {expect_frames}")
    return out


def render_video(job, backends, hosts=None, ledger=None, now=None, retries=2, join=concat):
    """job = {"id", "frames", "out", "page", optional "subframes" (mean per frame)};
    backends = {host name: callable(job, chunk (a, b), host) -> chunk file or Rendered}.
    The frames are split into one chunk per container of the host, rendered in parallel, joined in order.
    A Preempted chunk is retried on the same host up to `retries` times, then the whole video moves to the next host;
    HostUnavailable moves on at once. Returns (out path, host name)."""
    hosts = daily_hosts() if hosts is None else hosts
    ledger = ledger or Ledger()
    now = now or dt.datetime.now(dt.UTC)
    sub = job.get("subframes") or REAL_MIX_SUB
    skip, lock = set(), threading.Lock()
    while True:
        pick = pick_host(job["frames"], hosts, ledger, now, skip, sub)
        if pick is None:
            raise HostUnavailable(f"{job['id']}: no host with quota left and wall <= {WALL_LIMIT_H} h "
                                  f"(tried {sorted(skip) or 'none usable'})")
        host, k = pick
        run = backends.get(host.name)
        if run is None:
            skip.add(host.name)
            continue
        chunks = split(job["frames"], k)
        est = host.quota_cost_h(job["frames"], sub, k) / len(chunks)
        log(f"render_hosts: {job['id']} -> {host.name}, {len(chunks)} container(s), est. wall "
            f"{host.wall_h(job['frames'], sub, len(chunks)):.2f} h")

        def one(chunk, host=host, run=run, est=est):
            for attempt in range(retries + 1):
                try:
                    r = run(job, chunk, host)
                except Preempted as e:
                    with lock:
                        ledger.charge(host, getattr(e, "used_h", None) or est, now)
                    log(f"render_hosts: {host.name} chunk {chunk} preempted ({e}), try {attempt + 1}", "WARN")
                    if attempt == retries:
                        raise
                    continue
                with lock:
                    ledger.charge(host, r.used_h if isinstance(r, Rendered) and r.used_h else est, now)
                return r.path if isinstance(r, Rendered) else r
            return None

        try:
            with ThreadPoolExecutor(max_workers=len(chunks)) as pool:
                parts = list(pool.map(one, chunks))
            out = join(parts, job["out"], job["frames"])
            return out, host.name
        except (Preempted, HostUnavailable) as e:
            log(f"render_hosts: {host.name} gave up on {job['id']} ({e}); next host", "WARN")
            skip.add(host.name)


def pc_backend(job, chunk, host, ws=None, runner=subprocess.run):
    """DEV ONLY: render frames [a, b) of job["page"] on this PC's NVIDIA GPU with the pack's render.mjs through
    sz/ours/gpu/render_gpu.mjs, FULL final settings; returns the chunk file"""
    ws = Path(ws or ROOT / "sz" / "ws")
    a, b = chunk
    out = Path(job["out"]).with_name(f"{Path(job['out']).stem}_c{a:05d}.mp4")
    cmd = ["node", str(ROOT / "sz" / "ours" / "gpu" / "render_gpu.mjs"), job["page"], "--q", FINAL_Q,
           "--t0", f"{a / FPS:.6f}", "--t1", f"{b / FPS:.6f}", "--out", str(out.resolve())]
    res = runner(cmd, cwd=ws, capture_output=True, text=True)
    if res.returncode != 0:
        raise HostUnavailable(f"pc render {chunk} rc {res.returncode}: {(res.stderr or res.stdout)[-300:]}")
    return out


def _page_tar(page, ws):
    """the page's own folder (an episode under episodes/) as tar.gz bytes; the engine demo needs nothing"""
    import io
    import tarfile
    rel = Path(page).parent
    if rel.parts[:1] != ("episodes",):
        return b""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        tf.add(Path(ws) / rel, arcname=rel.as_posix())
    return buf.getvalue()


def modal_backend(job, chunk, host, ws=None, fn=None):
    """render frames [a, b) on one Modal T4 container (sz/ours/gpu/modal_render.py, deployed as app sz-render) with
    host.procs_per_gpu processes; a lost container counts as preempted (retried), a missing deploy/token as unavailable"""
    ws = Path(ws or ROOT / "sz" / "ws")
    if fn is None:
        try:
            import modal
            fn = modal.Function.from_name("sz-render", "render_chunk")
        except Exception as e:  # no modal package, no token, app not deployed
            raise HostUnavailable(f"modal: {type(e).__name__}") from e
    a, b = chunk
    t = time.time()
    try:
        res = fn.remote(job["page"], a, b, _page_tar(job["page"], ws), host.procs_per_gpu, FPS)
    except Exception as e:
        lost = Preempted(f"modal chunk {chunk}: {type(e).__name__}: {str(e)[:200]}")
        lost.used_h = (time.time() - t) / 3600 * host.gpu_h_per_session_h   # billed until it failed
        raise lost from e
    out = Path(job["out"]).with_name(f"{Path(job['out']).stem}_c{a:05d}.mp4")
    out.write_bytes(res["mp4"])
    log(f"render_hosts: modal chunk {chunk} {res.get('seconds')} s (set-up {res.get('setup_s')} s, render "
        f"{res.get('render_s')} s, peak {res.get('peak_mem_mib')} MiB), {res.get('renderer')}")
    return Rendered(out, (time.time() - t) / 3600 * host.gpu_h_per_session_h)   # wall incl. cold start


BACKENDS = {"pc": pc_backend, "modal": modal_backend}


# ---------------------------------------------------------------- capacity

def capacity(hosts=None, seconds=60, days=30, sub=REAL_MIX_SUB):
    """videos per month per host at <= 80 % quota for films of `sub` mean sub-frames; returns (rows, total)"""
    hosts = HOSTS if hosts is None else hosts
    frames = seconds * FPS
    rows, total = [], 0
    for h in hosts:
        if not h.usable():
            rows.append({"host": h.name, "videos_month": 0, "wall_h": None, "containers": None,
                         "cost_h": None, "note": h.blocked or "not measured"})
            continue
        k = h.sessions(frames, sub)
        if k is None:
            rows.append({"host": h.name, "videos_month": 0, "wall_h": round(h.wall_h(frames, sub, h.max_sessions), 2),
                         "containers": h.max_sessions, "cost_h": None,
                         "note": f"wall > {WALL_LIMIT_H} h even on {h.max_sessions} container(s)"})
            continue
        cost = h.quota_cost_h(frames, sub, k)
        hours = (h.hours_per_day or 0) * days if h.quota_h is None else \
            h.quota_h * CAP * (days / 7 if h.period == "week" else 1)
        n = int(hours // cost)
        rows.append({"host": h.name, "videos_month": n, "wall_h": round(h.wall_h(frames, sub, k), 2),
                     "containers": k, "cost_h": round(cost, 3), "note": ""})
        total += n
    return rows, total


def table(rows, total, title=""):
    out = ([f"**{title}**", ""] if title else []) + [
        "| host | videos/month (<= 80 % quota) | containers / video | wall h / video | quota h / video | note |",
        "|---|---|---|---|---|---|"]
    f = lambda v: "-" if v is None else v   # noqa: E731
    out += [f"| {r['host']} | {r['videos_month']} | {f(r['containers'])} | {f(r['wall_h'])} | {f(r['cost_h'])} | "
            f"{r['note']} |" for r in rows]
    out.append(f"| **total** | **{total}** | | | | target 150 |")
    return "\n".join(out)


CASES = [("demo-like (every frame 6 sub-frames)", MB_MIN), ("real mix (example films' mean)", None),
         ("worst case (every frame 32 sub-frames)", MB_MAX)]


# ---------------------------------------------------------------- secrets

def _file(path):
    return lambda: Path(path).read_bytes() if Path(path).exists() else None


def _modal(key, path=None):
    """token_id / token_secret of the active profile in ~/.modal.toml"""
    def get():
        import tomllib
        f = Path(path) if path else Path.home() / ".modal.toml"
        if not f.exists():
            return None
        prof = tomllib.loads(f.read_text())
        act = next((v for v in prof.values() if isinstance(v, dict) and v.get("active")), None) or \
            next((v for v in prof.values() if isinstance(v, dict)), {})
        v = act.get(key)
        return v.encode() if v else None
    return get


SECRETS = {"MODAL_TOKEN_ID": _modal("token_id"), "MODAL_TOKEN_SECRET": _modal("token_secret")}


def set_secrets(repo="DioEnterRight/shorts-bot", sources=SECRETS, names=None, runner=subprocess.run):
    """token files -> GitHub Actions secrets through gh's stdin; the value is never printed, logged or put in argv"""
    done = []
    for name, get in sources.items():
        if names and name not in names:
            continue
        val = get()
        if not val:
            log(f"render_hosts: {name}: no token found", "WARN")
            continue
        runner(["gh", "secret", "set", name, "-R", repo], input=val, check=True, capture_output=True)
        done.append(name)
    return done


def main(argv=None):
    a = argparse.ArgumentParser()
    a.add_argument("cmd", choices=["capacity", "render", "set-secrets"])
    a.add_argument("--seconds", type=int, default=60)
    a.add_argument("--names", nargs="*", help="only these secrets (default: all found)")
    a.add_argument("--page", default="engine/index.html", help="page in sz/ws (render)")
    a.add_argument("--frames", type=int, help="frames to render from t=0 (render)")
    a.add_argument("--subframes", type=float, help="mean sub-frames per frame of the page (render)")
    a.add_argument("--out", help="output MP4 (render)")
    a.add_argument("--ledger", help="quota ledger path (render; default data/render_hosts.json)")
    x = a.parse_args(argv)
    if x.cmd == "capacity":
        for title, sub in CASES:
            print(table(*capacity(seconds=x.seconds, sub=sub or REAL_MIX_SUB), title=f"{title}, {x.seconds} s film"))
            print()
    elif x.cmd == "render":
        if not (x.frames and x.out):
            a.error("render needs --frames and --out")
        Path(x.out).parent.mkdir(parents=True, exist_ok=True)
        job = {"id": Path(x.out).stem, "frames": x.frames, "out": x.out, "page": x.page, "subframes": x.subframes}
        t = time.time()
        out, host = render_video(job, BACKENDS, ledger=Ledger(x.ledger) if x.ledger else None)
        print(f"rendered {out} on {host}: {x.frames} frames in {time.time() - t:.1f} s wall")
    else:
        print("secrets set:", ", ".join(set_secrets(names=x.names)) or "none")


if __name__ == "__main__":
    main()
