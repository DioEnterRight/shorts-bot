"""Scheduler for the cloud GPU render hosts (pipeline/render_hosts.py): host order (no PC in the daily loop), quota
ledger, containers per video, chunk split, preemption retry, concat order, cost model. Offline: fake hosts and a fake
join, no GPU, no network."""

import datetime as dt

import pytest

from pipeline import render_hosts as rh

NOW = dt.datetime(2026, 12, 12, 12, tzinfo=dt.UTC)


def hosts(**over):
    hs = [rh.Host("modal", procs_per_gpu=1, s_per_frame=3.0, s_per_frame_32=3.0, startup_s=60, quota_h=50,
                  max_sessions=2),
          rh.Host("lightning", procs_per_gpu=1, s_per_frame=3.0, s_per_frame_32=3.0, startup_s=60, quota_h=80,
                  preemptible=True),
          rh.Host("pc", procs_per_gpu=1, s_per_frame=3.0, s_per_frame_32=3.0, startup_s=60, quota_h=None,
                  hours_per_day=8)]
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


def test_daily_hosts_cloud_only_pc_behind_dev_flag():
    assert [h.name for h in rh.daily_hosts({})] == ["modal", "lightning"]           # owner order, no PC
    assert "pc" not in [h.name for h in rh.HOSTS] and "kaggle" not in [h.name for h in rh.HOSTS + rh.DEV_HOSTS]
    assert [h.name for h in rh.daily_hosts({rh.DEV_PC_ENV: "1"})][-1] == "pc"
    assert "KAGGLE_API_TOKEN" not in rh.SECRETS


def test_order_modal_first_then_next_when_quota_gone(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts()
    assert rh.pick_host(1800, hs, led, NOW)[0].name == "modal"
    led.charge(hs[0], 50 * rh.CAP, NOW)                      # monthly cap used up
    assert rh.pick_host(1800, hs, led, NOW)[0].name == "lightning"
    assert rh.pick_host(1800, hs, led, NOW + dt.timedelta(days=31))[0].name == "modal"   # new month


def test_fewest_containers_that_meet_the_wall_target():
    h = rh.Host("m", procs_per_gpu=1, s_per_frame=3.0, s_per_frame_32=3.0, startup_s=60, quota_h=50, max_sessions=10)
    # 1800 frames x 3 s = 1.5 h on one container > 1 h target -> 2 containers (0.77 h)
    assert h.sessions(1800) == 2 and h.wall_h(1800, k=2) <= rh.WALL_TARGET_H
    assert h.sessions(600) == 1
    # more containers cost only their start-up
    assert h.quota_cost_h(1800, k=2) == pytest.approx(h.quota_cost_h(1800, k=1) + 60 / 3600)
    slow = rh.Host("s", procs_per_gpu=1, s_per_frame=30.0, s_per_frame_32=30.0, startup_s=60, quota_h=50, max_sessions=2)
    assert slow.sessions(1800) is None                      # 7.5 h even on 2 containers > 2.5 h limit


def test_cost_model_linear_in_subframes():
    h = rh.Host("m", procs_per_gpu=3, s_per_frame=1.0, s_per_frame_32=4.0, startup_s=0, quota_h=None)
    assert h.s_frame(6) == 1.0 and h.s_frame(32) == 4.0 and h.s_frame(19) == pytest.approx(2.5)
    unmeasured = rh.Host("u", procs_per_gpu=1, s_per_frame=1.0, startup_s=0, quota_h=None)
    assert unmeasured.s_frame(32) == pytest.approx(32 / 6)    # without a 32 measurement: draw scales, pessimistic


def test_blocked_unmeasured_and_too_slow_hosts_skipped(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts(modal={"s_per_frame": None}, lightning={"s_per_frame": 9.0, "s_per_frame_32": 9.0})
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
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o.mp4"}, backends, hosts(), led, NOW, join=fake_join)
    assert name == "modal" and sorted(calls) == [(0, 900), (900, 1800)] and out == ["c0.mp4", "c900.mp4"]
    assert led.used(hosts()[0], NOW) == pytest.approx(hosts()[0].quota_cost_h(1800, rh.REAL_MIX_SUB, 2), abs=1e-3)


def test_preempted_chunk_retried_then_succeeds(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def flaky(job, ch, h):
        if ch[0] == 900 and n["x"] < 2:
            n["x"] += 1
            raise rh.Preempted("taken back")
        return f"c{ch[0]}"
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"modal": flaky}, hosts(), led, NOW,
                                retries=2, join=fake_join)
    assert name == "modal" and out == ["c0", "c900"] and n["x"] == 2


def test_preempted_too_often_moves_to_next_host(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")

    def always(job, ch, h):
        raise rh.Preempted("gone")
    _, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"},
                              {"modal": always, "lightning": lambda j, c, h: "m"}, hosts(), led, NOW, join=fake_join)
    m = hosts()[0]   # lost attempts are charged too: 2 chunks x 3 attempts x half a video's estimate
    assert name == "lightning" and led.used(m, NOW) == pytest.approx(3 * m.quota_cost_h(1800, rh.REAL_MIX_SUB, 2),
                                                                       abs=1e-3)


def test_no_host_left_raises(tmp_path):
    hs = hosts(modal={"blocked": "x"}, lightning={"blocked": "x"}, pc={"blocked": "x"})
    with pytest.raises(rh.HostUnavailable):
        rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {}, hs, rh.Ledger(tmp_path / "l.json"), NOW)


def test_capacity_counts_quota_containers_and_wall_limit():
    rows, total = rh.capacity(hosts(), seconds=60)
    by = {r["host"]: r for r in rows}
    # modal: 2 containers, 900 frames x 3 s + 60 s = 0.77 h wall; cost 2 x 60 s + 1800 x 3 s = 1.53 h; 40 h -> 26
    assert by["modal"]["containers"] == 2 and by["modal"]["wall_h"] == round(2760 / 3600, 2)
    assert by["modal"]["videos_month"] == int(40 // ((120 + 5400) / 3600))
    # pc: one container 1.52 h <= 2.5 h; 8 h a day * 30 = 240 h -> 156 videos
    assert by["pc"]["containers"] == 1 and by["pc"]["videos_month"] == int(240 // (5460 / 3600))
    slow = hosts(pc={"s_per_frame": 8.74, "s_per_frame_32": 8.74})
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
    hs = hosts(modal={"max_sessions": 1, "s_per_frame": 1.0, "s_per_frame_32": 1.0})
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
    for h in rh.HOSTS + rh.DEV_HOSTS:
        assert h.usable() or h.blocked       # a host is either measured or carries its blocker
    modal = rh.HOSTS[0]
    assert modal.name == "modal" and modal.usable() and modal.s_per_frame_32 is not None
    # the cloud alone keeps every video, worst case included, inside the owner's wall limit
    for sub in (rh.MB_MIN, rh.REAL_MIX_SUB, rh.MB_MAX):
        k = modal.sessions(60 * rh.FPS, sub)
        assert k is not None and modal.wall_h(60 * rh.FPS, sub, k) <= rh.WALL_LIMIT_H


def test_modal_backend_sends_page_and_procs_and_maps_failures(tmp_path):
    ep = tmp_path / "episodes" / "e1"
    ep.mkdir(parents=True)
    (ep / "index.html").write_text("x")
    got = {}

    class Fn:
        def remote(self, page, a, b, tar, procs, fps):
            got.update(page=page, a=a, b=b, tar=len(tar), procs=procs)
            return {"mp4": b"mp4", "seconds": 1, "renderer": ["NVIDIA"]}
    h = rh.HOSTS[0]
    r = rh.modal_backend({"page": "episodes/e1/index.html", "out": str(tmp_path / "v.mp4")}, (0, 900), h, ws=tmp_path,
                         fn=Fn())
    assert isinstance(r, rh.Rendered) and r.used_h is not None and r.path.read_bytes() == b"mp4"
    assert got["procs"] == h.procs_per_gpu and got["tar"] > 0 and got["b"] == 900

    class Lost:
        def remote(self, *a):
            raise RuntimeError("container lost")
    with pytest.raises(rh.Preempted) as lost:
        rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "w.mp4")}, (0, 9), h, ws=tmp_path, fn=Lost())
    assert lost.value.used_h is not None


def test_render_cli_runs_the_scheduler(tmp_path, monkeypatch):
    seen = {}

    def fake(job, backends, ledger=None, **kw):
        seen.update(job=job, ledger=ledger.path)
        return job["out"], "modal"
    monkeypatch.setattr(rh, "render_video", fake)
    rh.main(["render", "--frames", "30", "--out", str(tmp_path / "x.mp4"), "--ledger", str(tmp_path / "l.json")])
    assert seen["job"]["frames"] == 30 and seen["job"]["page"] == "engine/index.html"
    assert seen["ledger"] == tmp_path / "l.json"
