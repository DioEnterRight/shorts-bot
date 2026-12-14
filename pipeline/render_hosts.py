"""CLOUD GPU RENDER HOSTS: one Segment Zero final render (full settings, never reduced) sent to Modal, the only default
host (owner, 13 Dec: cloud only, the laptop never renders; Modal free credits first, Vast.ai later in prompt 1d).
Lightning, Kaggle and the PC stay in code but off: Lightning and Kaggle carry their blocker, the PC is a dev host only
(SZ_RENDER_DEV_PC=1).

  queue -> credit guard (pipeline/modal_credits.py: Modal's own billing figures, 80 % of the month's credit, per-video
  cap, billed must stay 0) -> pick host (quota left, fits the wall limit) -> containers per video = the fewest GPU
  containers that finish the video inside 2.5 h -> split the frame range into one chunk per container
  (each runs procs_per_gpu render processes) -> render the chunks in parallel (a preempted chunk is retried, then the
  rest moves to the next host) -> ffmpeg concat (stream copy) -> frame count checked -> every attempt charged to the
  host's quota ledger (lost ones too: their credits were burned). A chunk file already on disk with the right frame count
  is kept and not rendered again, so a re-run after a failure pays only for the missing chunks.

Every SZ frame is a pure function of its time (RULES 10), so chunks may run anywhere in any order.

Cost model: MEASURED seconds per frame per GPU container (all its render processes together) for each film class
the proof runs rendered at FULL final settings on that host: the pack's demo shot, the town-square example, the
golden-spike example (the heaviest real film measured) and golden-spike with every frame forced to 32 sub-frames
(a stress bound, `STRESS` classes). Cost does not follow the sub-frame count alone (town-square at 13.4 sub-frames per
frame renders far faster than golden-spike at 10.6), so the planner never extrapolates: a job names its class
(`film_class`) when it is known, and without one it is planned as the heaviest real film (DEFAULT_CLASS). The stress
bound is planned only when a job names it: on Modal it needs more than 10 T4s for 2.5 h and more than the per-video
credit cap, so such a film is refused, not rendered slowly. Proof: C:/Users/Asus/shorts-bot-local/proof/
2026-12-13_modal1c/REPORT.md (and 2026-12-12_cloudfarm).

Spend guards (Modal): each call gets a timeout from its own estimate, only a lost container or connection is retried
(a render error or a timeout fails at once), and a call still running when this process ends is cancelled (a dead
client does not stop a Modal input: Modal re-runs it).

Quota ledger: data/render_hosts.json (bot data; tests and test Makes pass their own path). Tokens: from files into
GitHub secrets (set_secrets), never printed.

  python -m pipeline.render_hosts capacity          # capacity per measured film class (demo ... golden-spike at 32)
  python -m pipeline.render_hosts render --page engine/index.html --frames 30 --class demo --out out/x.mp4 --ledger /tmp/l.json
  python -m pipeline.render_hosts set-secrets       # Modal token (~/.modal.toml) -> GitHub secrets
"""

import argparse
import atexit
import datetime as dt
import json
import math
import os
import signal
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from .common import DATA, ROOT, log
from .modal_credits import BLOCKED, MONTH_CREDIT_USD, CreditsLow, Guard, Watchdog, container_rate
from .modal_credits import LEDGER as CREDITS_LEDGER

FPS = 30
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"   # owner: final settings stay FULL, never reduced
CAP = 0.80                   # use at most 80 % of each free quota
WALL_LIMIT_H = 2.5           # owner: each video done in <= 2.5 h, worst case included
WALL_TARGET_H = 2.5          # owner (13 Dec): the fewest T4s that finish a video in <= 2.5 h
PLAN_MARGIN = 1.2            # [A] plan with 20 % head-room on the measured s/frame, so a chunk planned at the limit
                             # still ends inside it and inside Modal's 3 h function timeout
LEDGER = DATA / "render_hosts.json"
DEFAULT_CLASS = "golden"     # a film with no measured class is planned as the heaviest real film measured
STRESS = {"golden32", "demo32"}   # stress bounds (every frame forced to 32 sub-frames): planned only when named
DEV_PC_ENV = "SZ_RENDER_DEV_PC"   # "1" = the PC may render too (dev / tests only, never the daily loop)


class Preempted(Exception):
    """the host lost the chunk (interruptible GPU taken back, container lost); the chunk may be retried"""


@dataclass
class Rendered:
    """a backend's result when it knows what the chunk really cost (quota hours, cold start included)"""
    path: Path
    used_h: float | None = None


class HostUnavailable(Exception):
    """the host cannot take work now (no token, quota gone, offline)"""


class RenderFailed(Exception):
    """the render itself failed (page error, timeout): retrying the same chunk would only burn credits again"""


@dataclass
class Host:
    name: str
    procs_per_gpu: int              # parallel Chrome render processes in one GPU container (measured best)
    spf: dict                       # film class -> measured s/frame per container (all its processes together)
    startup_s: float                # measured container start + GPU test + page load before the first frame
    quota_h: float | None           # free container hours per period (None = no quota, e.g. the PC)
    period: str = "month"           # "week" or "month"
    max_sessions: int = 1           # GPU containers one video may use at once
    gpu_h_per_session_h: float = 1  # quota charged per container hour
    hours_per_day: float | None = None   # only for the PC: hours it is on per day
    preemptible: bool = False
    blocked: str = ""               # non-empty = not usable now, and why

    def usable(self):
        return not self.blocked and bool(self.spf)

    def s_frame(self, film_class=None):
        """measured s/frame per container for a film class; unknown or None = the heaviest real film measured
        (DEFAULT_CLASS), else the slowest class that is not a stress bound"""
        real = [v for c, v in self.spf.items() if c not in STRESS] or list(self.spf.values())
        return self.spf.get(film_class) or self.spf.get(DEFAULT_CLASS) or max(real)

    def wall_h(self, frames, film_class=None, k=1):
        """wall hours for one video on k containers: frames split over the containers, plus start-up"""
        return (math.ceil(frames / k) * self.s_frame(film_class) + self.startup_s) / 3600

    def quota_cost_h(self, frames, film_class=None, k=1):
        """container hours billed: every container's start-up + all frames"""
        return (k * self.startup_s + frames * self.s_frame(film_class)) / 3600 * self.gpu_h_per_session_h

    def sessions(self, frames, film_class=None, target=WALL_TARGET_H):
        """fewest containers whose planned wall (measured s/frame x PLAN_MARGIN) meets the target, else the owner's
        limit; None when even max_sessions containers cannot"""
        for lim in (target, WALL_LIMIT_H):
            for k in range(1, self.max_sessions + 1):
                if self.wall_h(frames, film_class, k) * PLAN_MARGIN <= lim:
                    return k
        return None


# Numbers: 12-13 Dec measurements (proof/2026-12-12_gpufarm, _cloudfarm, 2026-12-13_modal1c).
MODAL_RATE = round(container_rate("T4", cpu=4, mem_gib=16), 4)   # USD per container hour (list price, floor)
HOSTS = [
    # Modal T4 (deployed app sz-render, sz/ours/gpu/modal_render.py): ANGLE Vulkan, PROCS render processes per T4 (the
    # GPU idles at <= 20 %: the cost sits in Chrome's GPU process on the CPU, so more processes scale; 16 processes
    # broke WebGL programs on 12 Dec). s/frame per container at 8 processes, FULL final: demo 0.727 (139 frames),
    # town-square 0.789 (375), golden-spike whole film 8.02 (523 frames on 4 T4s, 13 Dec: chunks 7.1-9.3; the 1.2
    # planning margin covers the slowest chunk),
    # golden-spike frames 380-396 with every frame at 32 sub-frames 81.2 (3 of 8 processes failed and were re-run
    # alone: the stress bound as it really ran).
    # Quota: USD 30 credits a month (owner) / MODAL_RATE container hours; the credit guard checks Modal's own figure.
    Host("modal", procs_per_gpu=8, spf={"demo": 0.727, "town": 0.789, "golden": 8.02, "golden32": 81.2},
         startup_s=110, quota_h=round(MONTH_CREDIT_USD / MODAL_RATE, 1), period="month", max_sessions=10),
]
# Free GitHub runners (4 vCPU, no GPU, SwiftShader) were measured in prompt 1e: FULL final 310-635 s for a film's mean
# frame, so a heavy 45 s final is 159-230 runner-h a pass; they take the cheap stages, never a final. Mesa lavapipe
# is 4.1-5.2x faster (2 heavy a day would fit) but its sky fails the picture check against SwiftShader fixed before the
# run, so SwiftShader stays (sz/ours/DECISION_RENDER.md, pipeline/runner_capacity.py).
# In code but off (owner, 13 Dec): never picked by the daily loop.
OFF_HOSTS = [
    # Lightning: CLI login works (12 Dec), but the free account has no credits (a T4 job was refused: "organization ran
    # out of credits") and its terms 2.5(iv) need Lightning's prior written consent for commercial activities.
    Host("lightning", procs_per_gpu=1, spf={}, startup_s=0, quota_h=None, period="month", preemptible=True,
         blocked="Lightning: free account has 0 credits (T4 job refused 12 Dec) and its terms need written consent for "
                 "commercial use (owner: credits/phone verification + consent)"),
    # Kaggle: its terms allow personal, non-commercial use and its AUP bans server farming (read 12 Dec); the account's
    # sessions also had no GPU and no internet. sz/ours/gpu/kaggle_kernel.py stays as the probe.
    Host("kaggle", procs_per_gpu=1, spf={}, startup_s=0, quota_h=30, period="week",
         blocked="Kaggle: terms (personal, non-commercial; AUP bans server farming)"),
]
# Dev only: the PC (GTX 1650 via render_gpu.mjs, 1 process): demo 1.339 s/frame, demo forced to 32 ~7.75.
DEV_HOSTS = [
    Host("pc", procs_per_gpu=1, spf={"demo": 1.339, "demo32": 7.75}, startup_s=60, quota_h=None, hours_per_day=4),
]


def daily_hosts(env=None):
    """the hosts the daily loop may use: Modal only; the PC only behind the dev flag (never in the daily loop)"""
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


def pick_host(frames, hosts, ledger, now, skip=(), film_class=None):
    """first host in order that is usable, fits the wall limit with its containers and has quota left: (host, k)"""
    for h in hosts:
        if h.name in skip or not h.usable():
            continue
        k = h.sessions(frames, film_class)
        if k is None:
            continue
        if ledger.left(h, now) < h.quota_cost_h(frames, film_class, k):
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


def chunk_path(job, a):
    """the file of the chunk that starts at frame a (deterministic, so a re-run finds the chunks already rendered)"""
    o = Path(job["out"])
    return o.with_name(f"{o.stem}_c{a:05d}.mp4")


def frame_count(path):
    """frames in an MP4 (ffprobe), None when the file is missing or unreadable"""
    if not Path(path).is_file():
        return None
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                            "stream=nb_read_frames", "-of", "csv=p=0", str(path)], capture_output=True, text=True, timeout=300,
                           check=False)
        return int(r.stdout.strip())
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def _used(hours, est):
    """hours a backend reported (0.0 = nothing ran, e.g. a call that never started); the estimate only when unknown"""
    return est if hours is None else hours


def render_video(job, backends, hosts=None, ledger=None, now=None, retries=2, join=concat, guard=None,
                 probe=frame_count):
    """job = {"id", "frames", "out", "page", optional "film_class" (a measured class; none = plan as the worst)};
    backends = {host name: callable(job, chunk (a, b), host) -> chunk file or Rendered}.
    The frames are split into one chunk per container of the host, rendered in parallel, joined in order. A chunk file
    already on disk with the right frame count (probe) is kept, not rendered again.
    A Preempted chunk is retried on the same host up to `retries` times, then the whole video moves to the next host;
    HostUnavailable moves on at once. Returns (out path, host name); job["stats"] gets containers, chunks kept, wall
    and cost.
    guard (modal_credits.Guard) for Modal: checks the credits before the render (CreditsLow stops the video, nothing is
    rendered), a Watchdog cancels the Modal calls once the video's own cost passes the per-video cap (CreditsLow), and
    the run is logged in USD + INR with Modal's own figures afterwards, done or failed."""
    hosts = daily_hosts() if hosts is None else hosts
    ledger = ledger or Ledger()
    now = now or dt.datetime.now(dt.UTC)
    cls = job.get("film_class")
    skip, lock = set(), threading.Lock()
    while True:
        pick = pick_host(job["frames"], hosts, ledger, now, skip, cls)
        if pick is None:
            raise HostUnavailable(f"{job['id']}: no host with quota left and wall <= {WALL_LIMIT_H} h "
                                  f"(tried {sorted(skip) or 'none usable'})")
        host, k = pick
        run = backends.get(host.name)
        if run is None:
            skip.add(host.name)
            continue
        k = min(max(k, job.get("min_containers") or 1), host.max_sessions)   # a caller may ask for more, never fewer
        chunks = split(job["frames"], k)
        done = {c: chunk_path(job, c[0]) for c in chunks if probe(chunk_path(job, c[0])) == c[1] - c[0]}
        todo = [c for c in chunks if c not in done]
        est = host.quota_cost_h(job["frames"], cls, k) / len(chunks)
        rate = MODAL_RATE if host.name == "modal" else 0.0
        log(f"render_hosts: {job['id']} -> {host.name}, {len(chunks)} container(s) ({len(done)} chunk(s) already on "
            f"disk), est. wall {host.wall_h(job['frames'], cls, len(chunks)):.2f} h, est. USD {est * len(todo) * rate:.2f} "
            f"(class {cls or 'worst'})")
        guarded = guard is not None and rate > 0
        before = guard.allow(est * len(todo) * rate, now) if guarded else None   # CreditsLow: nothing rendered
        spent, live, stop = {"h": 0.0}, {}, threading.Event()
        t_start = time.time()

        def charge(hours, host=host, spent=spent):
            with lock:
                ledger.charge(host, hours, now)
                spent["h"] += hours

        def cost_now(rate=rate, spent=spent, live=live):
            with lock:
                return (spent["h"] + sum(time.time() - t for t in live.values()) / 3600) * rate

        def one(chunk, host=host, run=run, est=est, live=live, stop=stop, charge=charge):
            for attempt in range(retries + 1):
                if stop.is_set():
                    raise CreditsLow(f"{BLOCKED} (render of {job['id']} stopped by the per-video cap)")
                with lock:
                    live[chunk] = time.time()
                try:
                    r = run(job, chunk, host)
                except RenderFailed as e:
                    charge(_used(getattr(e, "used_h", None), est))
                    raise
                except Preempted as e:
                    charge(_used(getattr(e, "used_h", None), est))
                    log(f"render_hosts: {host.name} chunk {chunk} preempted ({e}), try {attempt + 1}", "WARN")
                    if attempt == retries or stop.is_set():
                        raise
                    continue
                finally:
                    with lock:
                        live.pop(chunk, None)
                charge(_used(r.used_h if isinstance(r, Rendered) else None, est))
                return r.path if isinstance(r, Rendered) else r
            return None

        def stop_all(stop=stop):
            stop.set()
            cancel_live()

        wd = Watchdog(guard.video_cap, cost_now, stop_all) if guarded else None
        ok = False
        try:
            if wd:
                wd.__enter__()
            try:
                with ThreadPoolExecutor(max_workers=max(1, len(todo))) as pool:
                    got = dict(zip(todo, pool.map(one, todo), strict=True))
            except (Preempted, RenderFailed) as e:
                if wd and wd.tripped:
                    raise CreditsLow(wd.tripped) from e
                raise
            if wd and wd.tripped:
                raise CreditsLow(wd.tripped)
            parts = [done.get(c) or got[c] for c in chunks]
            out = join(parts, job["out"], job["frames"])
            ok = True
            return out, host.name
        except (Preempted, HostUnavailable) as e:
            log(f"render_hosts: {host.name} gave up on {job['id']} ({e}); next host", "WARN")
            skip.add(host.name)
        finally:
            if wd:
                wd.__exit__(None, None, None)
            job["stats"] = {"host": host.name, "containers": len(chunks), "chunks_kept": len(done),
                            "procs_per_gpu": host.procs_per_gpu, "wall_s": round(time.time() - t_start, 1),
                            "container_h": round(spent["h"], 4), "usd": round(spent["h"] * rate, 4), "ok": ok}
            if guarded:
                guard.record(job["id"], before, spent["h"] * rate, {k2: v for k2, v in job["stats"].items()
                                                                     if k2 != "usd"} | {"frames": job["frames"]}, now)


def pc_backend(job, chunk, host, ws=None, runner=subprocess.run):
    """DEV ONLY: render frames [a, b) of job["page"] on this PC's NVIDIA GPU with the pack's render.mjs through
    sz/ours/gpu/render_gpu.mjs, FULL final settings; returns the chunk file"""
    ws = Path(ws or ROOT / "sz" / "ws")
    a, b = chunk
    out = chunk_path(job, a)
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


CLIENT_LOST = {"ConnectionError", "ClientClosed"}   # this machine lost Modal, the call itself still runs: get again
GET_TRIES, GET_BACKOFF_S = 12, 30
LOST = {"ConnectionError", "InternalFailure", "ClientClosed", "InputCancellation", "ServiceError"}   # retry these
TIMED_OUT = {"FunctionTimeoutError", "TimeoutError", "OutputExpiredError"}
_LIVE, _LIVE_LOCK = set(), threading.Lock()   # Modal calls in flight from this process


def cancel_live():
    """cancel every Modal call this process still waits for (a dead client does not stop an input: Modal re-runs it)"""
    with _LIVE_LOCK:
        calls = list(_LIVE)
        _LIVE.clear()
    for c in calls:
        try:
            c.cancel()
            log(f"render_hosts: cancelled Modal call {getattr(c, 'object_id', '?')}", "WARN")
        except Exception as e:  # noqa: BLE001 - any failure to cancel is logged, the other calls still get cancelled
            log(f"render_hosts: could not cancel a Modal call ({type(e).__name__})", "WARN")


atexit.register(cancel_live)


def _get(call, timeout):
    """the call's result; a lost connection on this side (DNS, network) asks again with back-off instead of giving the
    chunk up, because the render keeps running (and billing) on Modal"""
    end = time.time() + timeout
    for i in range(GET_TRIES):
        try:
            return call.get(timeout=max(1, end - time.time()))
        except Exception as e:
            if type(e).__name__ not in CLIENT_LOST or i == GET_TRIES - 1 or time.time() >= end:
                raise
            log(f"render_hosts: lost Modal while waiting ({type(e).__name__}); asking again, try {i + 2}", "WARN")
            time.sleep(min(GET_BACKOFF_S, 2 ** i))
    return None


def chunk_timeout_s(host, frames, cls, k):
    """per-call Modal timeout: 1.5 x this chunk's estimated wall (worst class when unknown), 20 min .. 3 h"""
    return int(min(3 * 3600, max(1200, 1.5 * host.wall_h(frames, cls, k) * 3600)))


def modal_backend(job, chunk, host, ws=None, fn=None):
    """render frames [a, b) on one Modal T4 container (sz/ours/gpu/modal_render.py, deployed as app sz-render) with
    host.procs_per_gpu processes. A lost container or connection = Preempted (retried); a render error or a timeout =
    RenderFailed (no retry: it would burn the same credits again); a missing deploy/token = HostUnavailable."""
    ws = Path(ws or ROOT / "sz" / "ws")
    a, b = chunk
    timeout = chunk_timeout_s(host, b - a, job.get("film_class"), 1)
    if fn is None:
        try:
            import modal
            fn = modal.Function.from_name("sz-render", "render_chunk").with_options(timeout=timeout)
        except Exception as e:  # no modal package, no token, app not deployed
            raise HostUnavailable(f"modal: {type(e).__name__}") from e
    t = time.time()
    try:
        call = fn.spawn(job["page"], a, b, _page_tar(job["page"], ws), host.procs_per_gpu, FPS)
    except Exception as e:  # mapped below: nothing ran yet, so nothing was billed
        if type(e).__name__ in LOST:   # network / DNS lost before the call started: retried like a lost container
            lost = Preempted(f"modal chunk {chunk}: spawn {type(e).__name__}: {str(e)[:200]}")
            lost.used_h = 0.0
            raise lost from e
        raise HostUnavailable(f"modal spawn: {type(e).__name__}: {str(e)[:200]}") from e
    with _LIVE_LOCK:
        _LIVE.add(call)
    log(f"render_hosts: modal chunk {chunk} call {getattr(call, 'object_id', '?')}")   # FunctionCall.from_id recovers it
    try:
        res = _get(call, timeout + 600)
    except Exception as e:
        used = (time.time() - t) / 3600 * host.gpu_h_per_session_h   # billed until it failed
        name = type(e).__name__
        if name not in LOST:
            try:
                call.cancel()
            except Exception as ce:  # noqa: BLE001 - the render already failed; a failed cancel is only logged
                log(f"render_hosts: could not cancel Modal call for {chunk} ({type(ce).__name__})", "WARN")
            err = RenderFailed(f"modal chunk {chunk}: {name}: {str(e)[:300]}")
            err.used_h = used
            raise err from e
        lost = Preempted(f"modal chunk {chunk}: {name}: {str(e)[:200]}")
        lost.used_h = used
        raise lost from e
    finally:
        with _LIVE_LOCK:
            _LIVE.discard(call)
    out = chunk_path(job, a)
    out.write_bytes(res["mp4"])
    log(f"render_hosts: modal chunk {chunk} {res.get('seconds')} s (set-up {res.get('setup_s')} s, render "
        f"{res.get('render_s')} s), {res.get('renderer')}")
    return Rendered(out, (time.time() - t) / 3600 * host.gpu_h_per_session_h)   # wall incl. cold start


BACKENDS = {"pc": pc_backend, "modal": modal_backend}


# ---------------------------------------------------------------- capacity

def capacity(hosts=None, seconds=60, days=30, film_class=None):
    """videos per month per host at <= 80 % quota for films of one measured class; returns (rows, total)"""
    hosts = HOSTS if hosts is None else hosts
    frames = seconds * FPS
    rows, total = [], 0
    for h in hosts:
        if not h.usable():
            rows.append({"host": h.name, "videos_month": 0, "wall_h": None, "containers": None,
                         "cost_h": None, "note": h.blocked or "not measured"})
            continue
        k = h.sessions(frames, film_class)
        if k is None:
            rows.append({"host": h.name, "videos_month": 0, "wall_h": round(h.wall_h(frames, film_class, h.max_sessions), 2),
                         "containers": h.max_sessions, "cost_h": None,
                         "note": f"wall > {WALL_LIMIT_H} h even on {h.max_sessions} container(s)"})
            continue
        cost = h.quota_cost_h(frames, film_class, k)
        hours = (h.hours_per_day or 0) * days if h.quota_h is None else \
            h.quota_h * CAP * (days / 7 if h.period == "week" else 1)
        n = int(hours // cost)
        usd = round(cost * MODAL_RATE, 2) if h.name == "modal" else None
        rows.append({"host": h.name, "videos_month": n, "wall_h": round(h.wall_h(frames, film_class, k), 2),
                     "containers": k, "cost_h": round(cost, 3), "usd": usd, "note": ""})
        total += n
    return rows, total


def table(rows, total, title=""):
    out = ([f"**{title}**", ""] if title else []) + [
        "| host | videos/month (<= 80 % quota) | containers / video | wall h / video | quota h / video | USD / video | note |",
        "|---|---|---|---|---|---|---|"]
    f = lambda v: "-" if v is None else v
    out += [f"| {r['host']} | {r['videos_month']} | {f(r['containers'])} | {f(r['wall_h'])} | {f(r['cost_h'])} | "
            f"{f(r.get('usd'))} | {r['note']} |" for r in rows]
    out.append(f"| **total** | **{total}** | | | | | owner: 2 a day |")
    return "\n".join(out)


CASES = [("demo-like (the pack's demo shot)", "demo"), ("town-square-like (example film)", "town"),
         ("golden-spike-like (heavy example film)", "golden"),
         ("worst case (golden-spike, every frame forced to 32 sub-frames)", "golden32")]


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


RULES_GATE = ROOT / "sz" / "ours" / "tools" / "sz_rules.py"   # Segment Zero rules gate (PR #90)


def rules_gate(page, ws=None, script=RULES_GATE, runner=subprocess.run):
    """Gate B before a full render of one of our episodes (as sz/ours/tools/render_chunks.sh does): sz_rules.py
    <episode dir> --assert gate-b must pass. Returns (ok, why). Pages outside episodes/ (the engine demo) have no gate;
    without the gate script installed the render is refused unless the caller turns the gate off."""
    rel = Path(page).parent
    if rel.parts[:1] != ("episodes",):
        return True, "no episode, no gate"
    if not Path(script).exists():
        return False, f"rules gate {script} not installed"
    ep = Path(ws or ROOT / "sz" / "ws") / rel
    r = runner([sys.executable, str(script), str(ep), "--assert", "gate-b"], capture_output=True, text=True,
               encoding="utf-8", errors="replace", check=False)
    return r.returncode == 0, ((r.stdout or "") + (r.stderr or ""))[-600:]


def main(argv=None):
    a = argparse.ArgumentParser()
    a.add_argument("cmd", choices=["capacity", "render", "set-secrets"])
    a.add_argument("--seconds", type=int, default=60)
    a.add_argument("--names", nargs="*", help="only these secrets (default: all found)")
    a.add_argument("--page", default="engine/index.html", help="page in sz/ws (render)")
    a.add_argument("--frames", type=int, help="frames to render from t=0 (render)")
    a.add_argument("--class", dest="film_class", help="measured film class of the page (render; default: worst)")
    a.add_argument("--out", help="output MP4 (render)")
    a.add_argument("--ledger", help="quota ledger path (render; default data/render_hosts.json)")
    a.add_argument("--min-containers", type=int, help="at least this many GPU containers (render; default: the fewest "
                                                       "that finish inside 2.5 h)")
    a.add_argument("--rules-gate", choices=["on", "off"], default="on",
                   help="render: Gate B (sz_rules.py --assert gate-b) before an episode renders; 'off' only for the "
                        "pack's own example films and measurements")
    a.add_argument("--credits-ledger", help="credit guard ledger (render; default data/modal_credits.json; 'none' = "
                                            "Modal's own figures only, e.g. on a CI runner)")
    x = a.parse_args(argv)
    if x.cmd == "capacity":
        for title, cls in CASES:
            print(table(*capacity(seconds=x.seconds, film_class=cls), title=f"{title}, {x.seconds} s film"))
            print()
    elif x.cmd == "render":
        if not (x.frames and x.out):
            a.error("render needs --frames and --out")
        Path(x.out).parent.mkdir(parents=True, exist_ok=True)
        job = {"id": Path(x.out).stem, "frames": x.frames, "out": x.out, "page": x.page, "film_class": x.film_class,
               "min_containers": x.min_containers}
        if x.rules_gate == "on":
            ok, why = rules_gate(x.page)
            if not ok:
                print(f"full render refused: Gate B is closed for {x.page}: {why}")
                raise SystemExit(4)
        signal.signal(signal.SIGTERM, lambda *_: (cancel_live(), os._exit(143)))   # a cancelled Make stops its calls
        t = time.time()
        guard = Guard(None if x.credits_ledger == "none" else (x.credits_ledger or CREDITS_LEDGER))
        try:
            out, host = render_video(job, BACKENDS, ledger=Ledger(x.ledger) if x.ledger else None, guard=guard)
        except CreditsLow as e:
            print(f"BLOCKED: {e}")
            raise SystemExit(3) from e
        print(f"rendered {out} on {host}: {x.frames} frames in {time.time() - t:.1f} s wall; {json.dumps(job.get('stats'))}")
    else:
        print("secrets set:", ", ".join(set_secrets(names=x.names)) or "none")


if __name__ == "__main__":
    main()
