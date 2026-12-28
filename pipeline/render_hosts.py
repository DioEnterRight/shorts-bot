"""FREE GPU RENDER HOSTS: one Segment Zero final render (full settings, never reduced) sent to the free GPU host that
still has quota, in the owner's order Kaggle -> Modal -> Lightning -> PC.

  queue -> pick host (quota left after the 80 % cap, fits the per-video wall limit) -> split the frame range into chunks
  (one per GPU process of that host) -> render each chunk (a preempted chunk is retried, then moved to the next host)
  -> ffmpeg concat (stream copy) -> frame count checked -> GPU hours charged to the host's quota ledger.

Every SZ frame is a pure function of its time (RULES 10), so chunks may run anywhere in any order.

Host numbers (s/frame per process, processes per GPU, set-up time) are MEASURED values from the proof runs
(C:/Users/Asus/shorts-bot-local/proof/2026-12-12_gpufarm/REPORT.md); a host without a measurement is not used.
Quota ledger: data/render_hosts.json (bot data; tests pass their own path). Tokens: from files into GitHub secrets
(set_secrets), never printed.

  python -m pipeline.render_hosts capacity          # the capacity table from the measured numbers
  python -m pipeline.render_hosts set-secrets       # Kaggle token file -> GitHub secret (value never printed)
"""

import argparse
import datetime as dt
import json
import math
import subprocess
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from .common import DATA, ROOT, log

FPS = 30
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"   # owner: final settings stay FULL, never reduced
CAP = 0.80                 # use at most 80 % of each free quota
WALL_LIMIT_H = 2.5         # owner: each video done in <= 2.5 h
LEDGER = DATA / "render_hosts.json"


class Preempted(Exception):
    """the host lost the chunk (interruptible GPU taken back, session killed); the chunk may be retried"""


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
    gpus: int                       # GPUs one session gets
    procs_per_gpu: int              # parallel Chrome render processes per GPU (measured best)
    s_per_frame: float | None       # measured full-final seconds per frame of ONE process at that parallelism
    startup_s: float                # measured session start + set-up before the first frame
    quota_h: float | None           # free GPU-hours per period (None = no quota, e.g. the PC)
    period: str = "week"            # "week" (Kaggle) or "month"
    gpu_h_per_session_h: int = 1    # quota charged per session hour (Kaggle T4 x2 charges 1 h per wall hour)
    max_session_h: float = 12.0
    hours_per_day: float | None = None   # only for the PC: hours it is on per day
    preemptible: bool = False
    blocked: str = ""               # non-empty = not usable now, and why

    @property
    def slots(self):
        return self.gpus * self.procs_per_gpu

    def usable(self):
        return not self.blocked and self.s_per_frame is not None

    def wall_h(self, frames):
        """wall hours for one video on this host: frames split over all slots, plus set-up"""
        return (math.ceil(frames / self.slots) * self.s_per_frame + self.startup_s) / 3600

    def quota_cost_h(self, frames):
        return self.wall_h(frames) * self.gpu_h_per_session_h


# Owner's order. Numbers are the 12 Dec measurements (proof/2026-12-12_gpufarm/REPORT.md); None = not measured.
# Lightning: its CLI login (official binary, github.com/Lightning-AI/sdk releases) waited 15 min for the owner's sign-in.
# PC: GTX 1650 via render_gpu.mjs (--force_high_performance_gpu), 1 process (2 or 3 in parallel were slower),
# 1.339 s/frame full final on the demo shot, ~55 s page load before the first frame. hours_per_day is the time the PC
# is on and free for renders [A]: 150 videos/month at 60 s need about 3.5 h a day.
HOSTS = [
    Host("kaggle", gpus=2, procs_per_gpu=1, s_per_frame=None, startup_s=0, quota_h=30, period="week",
         blocked="Kaggle terms: personal non-commercial use only, AUP bans server farming and non-ML work; "
                 "and the account's sessions get no GPU and no internet (owner: phone verification)"),
    # Modal T4 (deployed app sz-render, sz/ours/gpu/modal_render.py): ANGLE Vulkan on the T4, 3 render processes per
    # GPU = 1.105 s/frame each (0.374 s/frame per GPU; 1 process 0.769), ~110 s cold start + GPU test + page load.
    # Quota: Starter credits USD 30/month [A: USD 5 without a card] / USD 0.86 per container hour (T4 0.54 + 4 CPU
    # + 16 GiB, modal billing rates 12 Dec) = 34.9 h.
    Host("modal", gpus=1, procs_per_gpu=3, s_per_frame=1.105, startup_s=110, quota_h=round(30 / 0.86, 1),
         period="month"),
    Host("lightning", gpus=1, procs_per_gpu=1, s_per_frame=None, startup_s=0, quota_h=80, period="month",
         preemptible=True, blocked="owner: Lightning account + token (lightning login needs the owner's sign-in); terms: free plan, commercial activity needs consent"),
    Host("pc", gpus=1, procs_per_gpu=1, s_per_frame=1.339, startup_s=60, quota_h=None, period="month",
         hours_per_day=4),
]


# ---------------------------------------------------------------- quota ledger

def period_key(period, now):
    if period == "week":   # Kaggle resets weekly (Saturday 00:00 UTC); ISO week is close enough as a bucket key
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


def pick_host(frames, hosts, ledger, now, skip=()):
    """first host in order that is usable, has quota left for this video and fits the wall limit"""
    for h in hosts:
        if h.name in skip or not h.usable():
            continue
        if h.wall_h(frames) > WALL_LIMIT_H:
            continue
        if ledger.left(h, now) < h.quota_cost_h(frames):
            continue
        return h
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


def render_video(job, backends, hosts=HOSTS, ledger=None, now=None, retries=2, join=concat):
    """job = {"id", "frames", "out", "page"}; backends = {host name: callable(job, chunk (a, b), host) -> chunk file}.
    The frames are split into one chunk per GPU of the host, rendered in parallel, joined in order.
    A Preempted chunk is retried on the same host up to `retries` times, then the whole remaining work moves to the
    next host; HostUnavailable moves on at once. Returns (out path, host name)."""
    ledger = ledger or Ledger()
    now = now or dt.datetime.now(dt.UTC)
    skip, lock = set(), threading.Lock()
    while True:
        host = pick_host(job["frames"], hosts, ledger, now, skip)
        if host is None:
            raise HostUnavailable(f"{job['id']}: no host with quota left and wall <= {WALL_LIMIT_H} h "
                                  f"(tried {sorted(skip) or 'none usable'})")
        run = backends.get(host.name)
        if run is None:
            skip.add(host.name)
            continue
        chunks = split(job["frames"], host.gpus)   # one chunk per GPU session; procs_per_gpu run inside it
        est = host.quota_cost_h(job["frames"]) / len(chunks)

        def one(chunk, host=host, run=run, est=est):
            # every attempt is charged, a lost one too (credits were burned): the hours the backend reports
            # (Rendered / Preempted.used_h), else the estimate for a whole chunk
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
    """render frames [a, b) of job["page"] (a page in sz/ws, e.g. episodes/<slug>/index.html) on this PC's NVIDIA GPU
    with the pack's render.mjs through sz/ours/gpu/render_gpu.mjs, FULL final settings; returns the chunk file"""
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
    log(f"render_hosts: modal chunk {chunk} {res.get('seconds')} s, {res.get('renderer')}")
    return Rendered(out, (time.time() - t) / 3600 * host.gpu_h_per_session_h)   # wall incl. cold start


BACKENDS = {"pc": pc_backend, "modal": modal_backend}


# ---------------------------------------------------------------- capacity

def capacity(hosts=HOSTS, seconds=60, days=30):
    """videos per month per host at <= 80 % quota, wall hours per video; returns (rows, total)"""
    frames = seconds * FPS
    rows, total = [], 0
    for h in hosts:
        if not h.usable():
            rows.append({"host": h.name, "videos_month": 0, "wall_h": None, "note": h.blocked or "not measured"})
            continue
        wall = h.wall_h(frames)
        if h.quota_h is None:
            hours = (h.hours_per_day or 0) * days
        else:
            hours = h.quota_h * CAP * (days / 7 if h.period == "week" else 1) / h.gpu_h_per_session_h
        n = int(hours // wall) if wall <= WALL_LIMIT_H else 0
        note = "" if wall <= WALL_LIMIT_H else f"wall {wall:.2f} h > {WALL_LIMIT_H} h limit"
        rows.append({"host": h.name, "videos_month": n, "wall_h": round(wall, 2), "note": note})
        total += n
    return rows, total


def table(rows, total):
    out = ["| host | videos/month (<= 80 % quota) | wall h / video | note |", "|---|---|---|---|"]
    out += [f"| {r['host']} | {r['videos_month']} | {r['wall_h'] if r['wall_h'] is not None else '-'} | {r['note']} |"
            for r in rows]
    out.append(f"| **total** | **{total}** | | target 150 |")
    return "\n".join(out)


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


SECRETS = {"KAGGLE_API_TOKEN": _file(Path.home() / ".kaggle" / "access_token"),
           "MODAL_TOKEN_ID": _modal("token_id"), "MODAL_TOKEN_SECRET": _modal("token_secret")}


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
    a.add_argument("cmd", choices=["capacity", "set-secrets"])
    a.add_argument("--seconds", type=int, default=60)
    a.add_argument("--names", nargs="*", help="only these secrets (default: all found)")
    x = a.parse_args(argv)
    if x.cmd == "capacity":
        print(table(*capacity(seconds=x.seconds)))
    else:
        print("secrets set:", ", ".join(set_secrets(names=x.names)) or "none")


if __name__ == "__main__":
    main()
