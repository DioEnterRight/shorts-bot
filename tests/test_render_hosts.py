"""Scheduler for the cloud GPU render hosts (pipeline/render_hosts.py): host order (no PC in the daily loop), quota
ledger, containers per video, chunk split, preemption retry, concat order, per-class cost model, Modal spend guards.
Offline: fake hosts, fake Modal calls and a fake join, no GPU, no network."""

import datetime as dt
import subprocess

import pytest

from pipeline import modal_credits as mc
from pipeline import render_hosts as rh

NOW = dt.datetime(2026, 12, 12, 12, tzinfo=dt.UTC)


def hosts(**over):
    hs = [rh.Host("modal", procs_per_gpu=1, spf={"a": 3.0}, startup_s=60, quota_h=50, max_sessions=2),
          rh.Host("lightning", procs_per_gpu=1, spf={"a": 3.0}, startup_s=60, quota_h=80, preemptible=True),
          rh.Host("pc", procs_per_gpu=1, spf={"a": 3.0}, startup_s=60, quota_h=None, hours_per_day=8)]
    for h in hs:
        for k, v in over.get(h.name, {}).items():
            setattr(h, k, v)
    return hs


def fake_join(parts, out, n):
    return list(parts)


def test_split_covers_range_once():
    for frames, n in [(1800, 2), (1800, 7), (139, 4), (5, 9)]:
        ch = rh.split(frames, n)
        assert ch[0][0] == 0 and ch[-1][1] == frames
        assert all(a < b for a, b in ch) and all(ch[i][1] == ch[i + 1][0] for i in range(len(ch) - 1))
        assert max(b - a for a, b in ch) - min(b - a for a, b in ch) <= 1


def test_daily_hosts_modal_only_others_in_code_but_off():
    assert [h.name for h in rh.daily_hosts({})] == ["modal"]                         # owner 13 Dec: Modal only
    off = {h.name: h for h in rh.OFF_HOSTS}
    assert set(off) == {"lightning", "kaggle"} and all(h.blocked and not h.usable() for h in off.values())
    assert [h.name for h in rh.daily_hosts({rh.DEV_PC_ENV: "1"})][-1] == "pc"        # PC: dev flag only
    assert "KAGGLE_API_TOKEN" not in rh.SECRETS


def test_order_modal_first_then_next_when_quota_gone(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts()
    assert rh.pick_host(1800, hs, led, NOW)[0].name == "modal"
    led.charge(hs[0], 50 * rh.CAP, NOW)                      # monthly cap used up
    assert rh.pick_host(1800, hs, led, NOW)[0].name == "lightning"
    assert rh.pick_host(1800, hs, led, NOW + dt.timedelta(days=31))[0].name == "modal"   # new month


def test_fewest_containers_that_finish_in_2_5_h_with_margin():
    assert rh.WALL_TARGET_H == rh.WALL_LIMIT_H == 2.5
    h = rh.Host("m", procs_per_gpu=1, spf={"a": 6.0}, startup_s=60, quota_h=50, max_sessions=10)
    # 1800 frames x 6 s = 3 h > 2.5 h -> 2 containers: 1.52 h, x 1.2 margin = 1.82 h <= 2.5 h
    assert h.sessions(1800) == 2 and h.wall_h(1800, k=2) * rh.PLAN_MARGIN <= rh.WALL_TARGET_H
    assert h.sessions(600) == 1
    # 1350 frames x 6 s = 2.25 h fits 2.5 h, but not with the margin (2.72 h) -> 2 containers
    assert h.sessions(1350) == 2
    # more containers cost only their start-up
    assert h.quota_cost_h(1800, k=2) == pytest.approx(h.quota_cost_h(1800, k=1) + 60 / 3600)
    slow = rh.Host("s", procs_per_gpu=1, spf={"a": 30.0}, startup_s=60, quota_h=50, max_sessions=2)
    assert slow.sessions(1800) is None                      # 7.5 h even on 2 containers > 2.5 h limit


def test_cost_per_measured_class_and_unknown_is_the_heaviest_real_film():
    h = rh.Host("m", procs_per_gpu=8, spf={"demo": 0.2, "golden": 5.0, "golden32": 20.0}, startup_s=0, quota_h=None,
                max_sessions=10)
    assert h.s_frame("demo") == 0.2 and h.s_frame("golden") == 5.0 and h.s_frame("golden32") == 20.0
    assert h.s_frame(None) == 5.0 and h.s_frame("never-measured") == 5.0     # heaviest real film, not the stress bound
    assert h.sessions(1800, "demo") == 1 and h.sessions(1800, "golden32") > h.sessions(1800)
    other = rh.Host("m", procs_per_gpu=1, spf={"demo": 0.2, "town": 0.9, "demo32": 9.0}, startup_s=0, quota_h=None)
    assert other.s_frame(None) == 0.9                                         # no golden: slowest non-stress class


def test_blocked_unmeasured_and_too_slow_hosts_skipped(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts(modal={"spf": {}}, lightning={"spf": {"a": 9.0}})
    assert rh.pick_host(1800, hs, led, NOW)[0].name == "pc"   # lightning: 1800*9 s = 4.5 h > 2.5 h on 1 container
    assert rh.pick_host(1800, hosts(modal={"blocked": "x"}), led, NOW)[0].name == "lightning"


def test_ledger_persists_and_caps_at_80_percent(tmp_path):
    p = tmp_path / "l.json"
    h = hosts()[0]
    rh.Ledger(p).charge(h, 10, NOW)
    led = rh.Ledger(p)
    assert led.used(h, NOW) == 10
    assert led.left(h, NOW) == pytest.approx(50 * 0.8 - 10)


def test_render_chunks_in_order_and_charges(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    calls = []
    backends = {"modal": lambda job, ch, h: calls.append(ch) or f"c{ch[0]}.mp4"}
    hs = hosts(modal={"spf": {"a": 6.0}})
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o.mp4"}, backends, hs, led, NOW, join=fake_join)
    assert name == "modal" and sorted(calls) == [(0, 900), (900, 1800)] and out == ["c0.mp4", "c900.mp4"]
    assert led.used(hs[0], NOW) == pytest.approx(hs[0].quota_cost_h(1800, None, 2), abs=1e-3)


def test_preempted_chunk_retried_then_succeeds(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def flaky(job, ch, h):
        if ch[0] == 900 and n["x"] < 2:
            n["x"] += 1
            raise rh.Preempted("taken back")
        return f"c{ch[0]}"
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"modal": flaky}, hosts(modal={"spf": {"a": 6.0}}),
                                led, NOW, retries=2, join=fake_join)
    assert name == "modal" and out == ["c0", "c900"] and n["x"] == 2


def test_preempted_too_often_moves_to_next_host(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")

    import threading

    both, met = threading.Barrier(2, timeout=60), set()

    def always(job, ch, h):
        if ch not in met:      # on a busy PC the first chunk could give up before the second had begun: that one is then rightly not charged
            met.add(ch)
            both.wait()
        raise rh.Preempted("gone")
    hs = hosts(modal={"spf": {"a": 6.0}})
    _, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"},
                              {"modal": always, "lightning": lambda j, c, h: "m"}, hs, led, NOW, join=fake_join)
    m = hs[0]   # lost attempts are charged too: 2 chunks x 3 attempts x half a video's estimate
    assert name == "lightning" and led.used(m, NOW) == pytest.approx(3 * m.quota_cost_h(1800, None, 2), abs=1e-3)


def test_no_host_left_raises(tmp_path):
    hs = hosts(modal={"blocked": "x"}, lightning={"blocked": "x"}, pc={"blocked": "x"})
    with pytest.raises(rh.HostUnavailable):
        rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {}, hs, rh.Ledger(tmp_path / "l.json"), NOW)


def test_capacity_counts_quota_containers_and_wall_limit():
    rows, total = rh.capacity(hosts(), seconds=60)
    by = {r["host"]: r for r in rows}
    # modal: 1 container (1800 x 3 s + 60 s = 1.52 h, x 1.2 = 1.82 h <= 2.5 h); cost 1.52 h; 40 h -> 26
    assert by["modal"]["containers"] == 1 and by["modal"]["wall_h"] == round(5460 / 3600, 2)
    assert by["modal"]["videos_month"] == int(40 // (5460 / 3600))
    # pc: one container 1.52 h <= 2.5 h; 8 h a day * 30 = 240 h -> 156 videos
    assert by["pc"]["containers"] == 1 and by["pc"]["videos_month"] == int(240 // (5460 / 3600))
    slow = hosts(pc={"spf": {"a": 8.74}})
    assert {r["host"]: r for r in rh.capacity(slow)[0]}["pc"]["videos_month"] == 0   # 4.4 h > 2.5 h
    assert total == sum(r["videos_month"] for r in rows)


def test_set_secrets_sends_values_by_stdin_never_argv(tmp_path):
    tok = tmp_path / "tok"
    tok.write_text("SECRET-VALUE")
    toml = tmp_path / "modal.toml"
    toml.write_text('[p1]\ntoken_id = "ak-ID"\ntoken_secret = "as-SEC"\nactive = true\n')
    seen = []

    def runner(cmd, input, **kw):
        seen.append((cmd, input))
    src = {"OTHER_TOKEN": rh._file(tok), "MISSING": rh._file(tmp_path / "no"),
           "MODAL_TOKEN_ID": rh._modal("token_id", toml), "MODAL_TOKEN_SECRET": rh._modal("token_secret", toml)}
    assert rh.set_secrets(sources=src, runner=runner) == ["OTHER_TOKEN", "MODAL_TOKEN_ID", "MODAL_TOKEN_SECRET"]
    assert [i for _, i in seen] == [b"SECRET-VALUE", b"ak-ID", b"as-SEC"]
    assert not any(v in " ".join(c) for c, _ in seen for v in ("SECRET-VALUE", "ak-ID", "as-SEC"))
    assert rh.set_secrets(sources=src, names=["MODAL_TOKEN_ID"], runner=runner) == ["MODAL_TOKEN_ID"]


def test_every_attempt_is_charged_even_lost_ones(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def flaky(job, ch, h):
        if n["x"] == 0:
            n["x"] = 1
            e = rh.Preempted("lost")
            e.used_h = 0.1
            raise e
        return rh.Rendered("c.mp4", 0.25)
    hs = hosts(modal={"max_sessions": 1, "spf": {"a": 1.0}})
    out, _ = rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"modal": flaky}, hs, led, NOW, join=fake_join)
    assert out == ["c.mp4"] and led.used(hs[0], NOW) == pytest.approx(0.35)


def test_final_settings_full_and_pc_backend_uses_them(tmp_path):
    assert rh.FINAL_Q == "s=2&mb=6&mbmax=32&sh=.7"
    seen = {}

    class R:
        returncode = 0
        stdout = stderr = ""

    def runner(cmd, **kw):
        seen["cmd"] = cmd
        return R()
    out = rh.pc_backend({"id": "v", "page": "episodes/x/index.html", "out": str(tmp_path / "v.mp4")}, (900, 1800),
                        rh.DEV_HOSTS[0], ws=tmp_path, runner=runner)
    c = seen["cmd"]
    assert c[c.index("--q") + 1] == rh.FINAL_Q and c[c.index("--t0") + 1] == "30.000000" and c[c.index("--t1") + 1] == "60.000000"
    assert c[1].endswith("render_gpu.mjs") and out.name == "v_c00900.mp4"


def test_modal_app_refuses_lower_settings():
    pytest.importorskip("modal")
    import importlib.util
    spec = importlib.util.spec_from_file_location("mr", rh.ROOT / "sz" / "ours" / "gpu" / "modal_render.py")
    mr = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mr)
    assert mr.FINAL_Q == rh.FINAL_Q and mr.not_lower(rh.FINAL_Q) and mr.not_lower("s=2&mb=32&mbmax=32&sh=.7")
    assert not mr.not_lower("s=1.5&mb=6&mbmax=32&sh=.7") and not mr.not_lower("s=2&mb=4&mbmax=16&sh=.7")
    assert not mr.not_lower("s=2&mb=6")


def test_measured_hosts_carry_numbers_or_blocker():
    for h in rh.HOSTS + rh.OFF_HOSTS + rh.DEV_HOSTS:
        assert h.usable() or h.blocked       # a host is either measured or carries its blocker
    modal = rh.HOSTS[0]
    assert modal.name == "modal" and modal.usable()
    assert set(modal.spf) >= {"demo", "town", "golden", "golden32"} and all(v and v > 0 for v in modal.spf.values())
    # every real film class of a 45 s video (owner: 1,350 frames) finishes inside 2.5 h on Modal, unknown included
    for cls in [c for c in modal.spf if c not in rh.STRESS] + [None]:
        k = modal.sessions(45 * rh.FPS, cls)
        assert k is not None and modal.wall_h(45 * rh.FPS, cls, k) * rh.PLAN_MARGIN <= rh.WALL_LIMIT_H
    # the stress bound (every frame at 32 sub-frames) does not fit 10 T4s: refused, never planned by default
    assert modal.sessions(45 * rh.FPS, "golden32") is None


class FakeCall:
    def __init__(self, result=None, exc=None):
        self.result, self.exc, self.cancelled = result, exc, False

    def get(self, timeout=None):
        assert self in rh._LIVE                # the call is registered while it runs
        if self.exc:
            raise self.exc
        return self.result

    def cancel(self):
        self.cancelled = True


class FakeFn:
    def __init__(self, call):
        self.call, self.args = call, None

    def spawn(self, *args):
        self.args = args
        return self.call


def test_modal_backend_sends_page_and_procs_and_maps_failures(tmp_path, monkeypatch):
    monkeypatch.setattr(rh, "GET_BACKOFF_S", 0)
    ep = tmp_path / "episodes" / "e1"
    ep.mkdir(parents=True)
    (ep / "index.html").write_text("x")
    h = rh.HOSTS[0]
    ok = FakeFn(FakeCall({"mp4": b"mp4", "seconds": 1, "renderer": ["NVIDIA"]}))
    r = rh.modal_backend({"page": "episodes/e1/index.html", "out": str(tmp_path / "v.mp4")}, (0, 900), h, ws=tmp_path,
                         fn=ok)
    page, a, b, tar, procs, fps = ok.args
    assert isinstance(r, rh.Rendered) and r.used_h is not None and r.path.read_bytes() == b"mp4"
    assert page == "episodes/e1/index.html" and fps == rh.FPS
    assert procs == h.procs_per_gpu and len(tar) > 0 and (a, b) == (0, 900) and not rh._LIVE

    class ConnectionError(Exception):   # named like Modal's: a lost connection / container
        pass
    lost = FakeFn(FakeCall(exc=ConnectionError("container lost")))
    with pytest.raises(rh.Preempted) as e:
        rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "w.mp4")}, (0, 9), h, ws=tmp_path, fn=lost)
    assert e.value.used_h is not None and not lost.call.cancelled

    class FunctionTimeoutError(Exception):
        pass
    for exc in (FunctionTimeoutError("3600 s"), RuntimeError("render failed: page error")):
        bad = FakeFn(FakeCall(exc=exc))
        with pytest.raises(rh.RenderFailed):    # no retry: the same chunk would burn the same credits again
            rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "x.mp4")}, (0, 9), h, ws=tmp_path,
                             fn=bad)
        assert bad.call.cancelled and not rh._LIVE


def test_render_failed_is_charged_and_not_retried(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def broken(job, ch, h):
        n["x"] += 1
        e = rh.RenderFailed("page error")
        e.used_h = 0.2
        raise e
    hs = hosts(modal={"max_sessions": 1, "spf": {"a": 1.0}})
    with pytest.raises(rh.RenderFailed):
        rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"modal": broken, "lightning": broken}, hs, led, NOW,
                        join=fake_join)
    assert n["x"] == 1 and led.used(hs[0], NOW) == pytest.approx(0.2)


def test_cancel_live_cancels_calls_still_running():
    c = FakeCall()
    rh._LIVE.add(c)
    rh.cancel_live()
    assert c.cancelled and not rh._LIVE


def test_chunk_timeout_follows_the_estimate():
    h = rh.Host("m", procs_per_gpu=8, spf={"demo": 0.2, "golden": 20.0, "golden32": 80.0}, startup_s=100, quota_h=None)
    assert rh.chunk_timeout_s(h, 100, "demo", 1) == 1200                    # floor 20 min
    assert rh.chunk_timeout_s(h, 300, None, 1) == int(1.5 * (300 * 20 + 100))   # heaviest real film when unknown
    assert rh.chunk_timeout_s(h, 9000, None, 1) == 3 * 3600                 # Modal function cap


def test_render_cli_runs_the_scheduler(tmp_path, monkeypatch):
    seen = {}

    def fake(job, backends, ledger=None, guard=None, **kw):
        seen.update(job=job, ledger=ledger.path, guard=guard)
        return job["out"], "modal"
    monkeypatch.setattr(rh, "render_video", fake)
    rh.main(["render", "--frames", "30", "--out", str(tmp_path / "x.mp4"), "--ledger", str(tmp_path / "l.json"),
             "--credits-ledger", "none"])                     # engine demo: no episode, no gate
    assert seen["job"]["frames"] == 30 and seen["job"]["page"] == "engine/index.html" and seen["job"]["film_class"] is None
    assert seen["ledger"] == tmp_path / "l.json"
    assert isinstance(seen["guard"], mc.Guard) and seen["guard"].path is None     # CI: Modal's own figures only

    def refused(job, backends, **kw):
        raise mc.CreditsLow(mc.BLOCKED + " (room USD 0.10)")
    monkeypatch.setattr(rh, "render_video", refused)
    with pytest.raises(SystemExit) as e:
        rh.main(["render", "--frames", "30", "--out", str(tmp_path / "y.mp4"), "--credits-ledger", "none"])
    assert e.value.code == 3


def test_chunks_already_on_disk_are_kept_not_rendered_again(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    job = {"id": "v", "frames": 1800, "out": str(tmp_path / "v.mp4")}
    have = {str(rh.chunk_path(job, 0)): 900, str(rh.chunk_path(job, 900)): 17}   # second chunk cut short
    calls = []
    out, _ = rh.render_video(job, {"modal": lambda j, c, h: calls.append(c) or f"new{c[0]}"}, hosts(modal={"spf": {"a": 6.0}}),
                             led, NOW, join=fake_join, probe=lambda p: have.get(str(p)))
    assert calls == [(900, 1800)] and out == [rh.chunk_path(job, 0), "new900"]
    assert job["stats"]["chunks_kept"] == 1 and job["stats"]["containers"] == 2


def fake_guard(tmp_path, metered=7.0, video_cap=4.0):
    return mc.Guard(tmp_path / "c.json", reader=lambda: mc.Billing(metered, metered, 0.0), video_cap=video_cap)


def test_guard_refuses_before_anything_renders(tmp_path):
    calls = []
    g = fake_guard(tmp_path, metered=23.9)       # 80 % of USD 30 = 24: no room for a 1800-frame render
    with pytest.raises(mc.CreditsLow, match="Modal credits low: run 1d"):
        rh.render_video({"id": "v", "frames": 1800, "out": str(tmp_path / "v.mp4")},
                        {"modal": lambda j, c, h: calls.append(c)}, hosts(), rh.Ledger(tmp_path / "l.json"), NOW,
                        join=fake_join, guard=g)
    assert calls == [] and g.data == {}


def test_guard_logs_the_run_in_usd_and_inr(tmp_path):
    g = fake_guard(tmp_path)
    job = {"id": "v", "frames": 1800, "out": str(tmp_path / "v.mp4")}
    rh.render_video(job, {"modal": lambda j, c, h: rh.Rendered(f"c{c[0]}", 0.5)}, hosts(modal={"spf": {"a": 6.0}}),
                    rh.Ledger(tmp_path / "l.json"), NOW, join=fake_join, guard=g)
    e = g.data["2026-12"][0]
    assert e["id"] == "v" and e["own_usd"] == pytest.approx(1.0 * rh.MODAL_RATE, abs=1e-3)
    assert e["own_inr"] == pytest.approx(e["own_usd"] * mc.USD_INR, abs=0.1) and e["containers"] == 2 and e["ok"]


def test_watchdog_stops_a_video_over_its_cap(tmp_path, monkeypatch):
    import threading
    import time as _t
    released = threading.Event()
    monkeypatch.setattr(rh, "cancel_live", released.set)          # the watchdog's stop cancels the Modal calls

    def slow(job, chunk, host):
        released.wait(5)                                          # a call that only ends when it is cancelled
        raise rh.Preempted("cancelled")

    class FastDog(mc.Watchdog):
        def __init__(self, cap, cost_now, stop, every=0.01):
            super().__init__(cap, lambda: cost_now() + 99.0, stop, every=0.01)   # cost already past any cap
    monkeypatch.setattr(rh, "Watchdog", FastDog)
    g = fake_guard(tmp_path)
    t = _t.time()
    with pytest.raises(mc.CreditsLow, match="per-video cap"):
        rh.render_video({"id": "v", "frames": 300, "out": str(tmp_path / "v.mp4")}, {"modal": slow}, hosts(),
                        rh.Ledger(tmp_path / "l.json"), NOW, join=fake_join, guard=g)
    assert released.is_set() and _t.time() - t < 4 and g.data["2026-12"][0]["ok"] is False


def test_min_containers_raises_the_split_never_lowers_it(tmp_path):
    calls = []
    job = {"id": "v", "frames": 1800, "out": str(tmp_path / "v.mp4"), "min_containers": 4}
    rh.render_video(job, {"modal": lambda j, c, h: calls.append(c) or "x"}, hosts(modal={"max_sessions": 10}),
                    rh.Ledger(tmp_path / "l.json"), NOW, join=fake_join)
    assert sorted(calls) == [(0, 450), (450, 900), (900, 1350), (1350, 1800)]
    calls.clear()
    job.update(min_containers=1, out=str(tmp_path / "w.mp4"))
    rh.render_video(job, {"modal": lambda j, c, h: calls.append(c) or "x"}, hosts(modal={"spf": {"a": 6.0}}),
                    rh.Ledger(tmp_path / "l2.json"), NOW, join=fake_join)
    assert len(calls) == 2                       # the planner's 2 stay


def test_modal_spawn_lost_connection_is_retried_not_a_crash(tmp_path):
    class ConnectionError(Exception):   # named like Modal's: DNS / network lost before the call starts
        pass

    class BadSpawn:
        def spawn(self, *a):
            raise ConnectionError("getaddrinfo failed")
    with pytest.raises(rh.Preempted) as e:
        rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "v.mp4")}, (0, 9), rh.HOSTS[0], ws=tmp_path,
                         fn=BadSpawn())
    assert e.value.used_h == 0.0 and not rh._LIVE


def test_lost_connection_while_waiting_asks_the_same_call_again(tmp_path, monkeypatch):
    monkeypatch.setattr(rh, "GET_BACKOFF_S", 0)
    monkeypatch.setattr(rh.time, "sleep", lambda s: None)

    class ConnectionError(Exception):   # named like Modal's
        pass

    class Flaky(FakeCall):
        n = 0

        def get(self, timeout=None):
            Flaky.n += 1
            if Flaky.n < 4:
                raise ConnectionError("getaddrinfo failed")
            return {"mp4": b"ok"}
    fn = FakeFn(Flaky())
    r = rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "v.mp4")}, (0, 9), rh.HOSTS[0], ws=tmp_path,
                         fn=fn)
    assert r.path.read_bytes() == b"ok" and Flaky.n == 4 and not fn.call.cancelled


def test_a_call_that_never_started_charges_nothing(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def flaky(job, ch, h):
        n["x"] += 1
        if n["x"] == 1:
            e = rh.Preempted("spawn lost")
            e.used_h = 0.0
            raise e
        return rh.Rendered("c.mp4", 0.25)
    hs = hosts(modal={"max_sessions": 1, "spf": {"a": 1.0}})
    rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"modal": flaky}, hs, led, NOW, join=fake_join)
    assert led.used(hs[0], NOW) == pytest.approx(0.25)


def test_rules_gate_b_before_an_episode_renders(tmp_path, monkeypatch):
    script = tmp_path / "sz_rules.py"
    script.write_text("x")
    seen = []

    def runner(cmd, **kw):
        seen.append(cmd)
        return subprocess.CompletedProcess(cmd, 1 if "bad" in cmd[2] else 0, "rule x failed", "")
    walked = lambda ep: (True, "director: script, look, rough, mid passed")
    assert rh.rules_gate("engine/index.html", tmp_path, script, runner) == (True, "no episode, no gate")
    assert rh.rules_gate("episodes/good/index.html", tmp_path, script, runner, walked)[0]
    assert seen[-1][2:] == [str(tmp_path / "episodes" / "good"), "--assert", "gate-b"]
    ok, why = rh.rules_gate("episodes/good/index.html", tmp_path, script, runner, lambda ep: (False, "director: steps without a pass: ['mid']"))
    assert not ok and "without a pass" in why   # Gate B alone does not render: the director walks every step first
    ok, why = rh.rules_gate("episodes/bad/index.html", tmp_path, script, runner, walked)
    assert not ok and "rule x failed" in why
    assert not rh.rules_gate("episodes/good/index.html", tmp_path, tmp_path / "missing.py", runner, walked)[0]

    calls = []
    monkeypatch.setattr(rh, "render_video", lambda *a, **k: calls.append(1))
    monkeypatch.setattr(rh, "rules_gate", lambda page: (False, "story: no lines.json"))
    with pytest.raises(SystemExit) as e:
        rh.main(["render", "--page", "episodes/bad/index.html", "--frames", "30", "--out", str(tmp_path / "y.mp4")])
    assert e.value.code == 4 and not calls                    # refused before any Modal call
