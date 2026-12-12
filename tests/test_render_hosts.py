"""Scheduler for the free GPU render hosts (pipeline/render_hosts.py): host order, quota ledger, chunk split,
preemption retry, concat order. Offline: fake hosts and a fake join, no GPU, no network."""

import datetime as dt

import pytest

from pipeline import render_hosts as rh

NOW = dt.datetime(2026, 12, 12, 12, tzinfo=dt.UTC)


def hosts(**over):
    hs = [rh.Host("kaggle", gpus=2, procs_per_gpu=1, s_per_frame=3.0, startup_s=600, quota_h=30, period="week"),
          rh.Host("modal", gpus=1, procs_per_gpu=1, s_per_frame=3.0, startup_s=60, quota_h=50, period="month"),
          rh.Host("lightning", gpus=1, procs_per_gpu=1, s_per_frame=3.0, startup_s=60, quota_h=80, period="month",
                  preemptible=True),
          rh.Host("pc", gpus=1, procs_per_gpu=1, s_per_frame=3.0, startup_s=60, quota_h=None, hours_per_day=8)]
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


def test_order_kaggle_first_then_next_when_quota_gone(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts()
    assert rh.pick_host(1800, hs, led, NOW).name == "kaggle"
    led.charge(hs[0], 30 * rh.CAP, NOW)                      # weekly cap used up
    assert rh.pick_host(1800, hs, led, NOW).name == "modal"
    assert rh.pick_host(1800, hs, led, NOW + dt.timedelta(days=7)).name == "kaggle"   # new week


def test_blocked_unmeasured_and_too_slow_hosts_skipped(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    hs = hosts(kaggle={"blocked": "no token"}, modal={"s_per_frame": None}, lightning={"s_per_frame": 9.0})
    assert rh.pick_host(1800, hs, led, NOW).name == "pc"     # lightning: 1800*9 s = 4.5 h > 2.5 h


def test_ledger_persists_and_caps_at_80_percent(tmp_path):
    p = tmp_path / "l.json"
    h = hosts()[1]
    rh.Ledger(p).charge(h, 10, NOW)
    led = rh.Ledger(p)
    assert led.used(h, NOW) == 10
    assert led.left(h, NOW) == pytest.approx(50 * 0.8 - 10)


def test_render_chunks_in_order_and_charges(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    calls = []
    backends = {"kaggle": lambda job, ch, h: calls.append(ch) or f"c{ch[0]}.mp4"}
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o.mp4"}, backends, hosts(), led, NOW, join=fake_join)
    assert name == "kaggle" and calls == [(0, 900), (900, 1800)] and out == ["c0.mp4", "c900.mp4"]
    assert led.used(hosts()[0], NOW) == pytest.approx(hosts()[0].quota_cost_h(1800), abs=1e-3)


def test_preempted_chunk_retried_then_succeeds(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")
    n = {"x": 0}

    def flaky(job, ch, h):
        if ch[0] == 900 and n["x"] < 2:
            n["x"] += 1
            raise rh.Preempted("taken back")
        return f"c{ch[0]}"
    out, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"kaggle": flaky}, hosts(), led, NOW,
                                retries=2, join=fake_join)
    assert name == "kaggle" and out == ["c0", "c900"] and n["x"] == 2


def test_preempted_too_often_moves_to_next_host(tmp_path):
    led = rh.Ledger(tmp_path / "l.json")

    def always(job, ch, h):
        raise rh.Preempted("gone")
    _, name = rh.render_video({"id": "v", "frames": 1800, "out": "o"},
                                {"kaggle": always, "modal": lambda j, c, h: "m"}, hosts(), led, NOW, join=fake_join)
    k = hosts()[0]   # lost kaggle attempts are charged too: 2 chunks x 3 attempts x half a video's estimate
    assert name == "modal" and led.used(k, NOW) == pytest.approx(3 * k.quota_cost_h(1800), abs=1e-3)


def test_no_host_left_raises(tmp_path):
    hs = hosts(kaggle={"blocked": "x"}, modal={"blocked": "x"}, lightning={"blocked": "x"}, pc={"blocked": "x"})
    with pytest.raises(rh.HostUnavailable):
        rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {}, hs, rh.Ledger(tmp_path / "l.json"), NOW)


def test_capacity_counts_quota_and_wall_limit():
    rows, total = rh.capacity(hosts(), seconds=60)
    by = {r["host"]: r for r in rows}
    # kaggle: 900 frames per slot * 3 s + 600 s = 3300 s; 24 GPU-h a week * 30/7 = 102.9 h -> 112 videos
    assert by["kaggle"]["wall_h"] == round(3300 / 3600, 2) and by["kaggle"]["videos_month"] == 112
    # pc: 1800 * 3 s + 60 s = 1.52 h <= 2.5 h; 8 h a day * 30 = 240 h -> 157 videos
    assert by["pc"]["videos_month"] == int(240 // (5460 / 3600))
    slow = hosts(pc={"s_per_frame": 8.74})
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
    src = {"KAGGLE_API_TOKEN": rh._file(tok), "MISSING": rh._file(tmp_path / "no"),
           "MODAL_TOKEN_ID": rh._modal("token_id", toml), "MODAL_TOKEN_SECRET": rh._modal("token_secret", toml)}
    assert rh.set_secrets(sources=src, runner=runner) == ["KAGGLE_API_TOKEN", "MODAL_TOKEN_ID", "MODAL_TOKEN_SECRET"]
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
    hs = hosts(kaggle={"gpus": 1})
    out, _ = rh.render_video({"id": "v", "frames": 1800, "out": "o"}, {"kaggle": flaky}, hs, led, NOW,
                                join=fake_join)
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
                        rh.HOSTS[-1], ws=tmp_path, runner=runner)
    c = seen["cmd"]
    assert c[c.index("--q") + 1] == rh.FINAL_Q and c[c.index("--t0") + 1] == "30.000000" and c[c.index("--t1") + 1] == "60.000000"
    assert c[1].endswith("render_gpu.mjs") and out.name == "v_c00900.mp4"


def test_measured_hosts_meet_owner_limits():
    pc = next(h for h in rh.HOSTS if h.name == "pc")
    assert pc.usable() and pc.wall_h(1800) <= rh.WALL_LIMIT_H
    for h in rh.HOSTS:
        assert h.usable() or h.blocked       # a host is either measured or carries its blocker


def test_modal_backend_sends_page_and_procs_and_maps_failures(tmp_path):
    ep = tmp_path / "episodes" / "e1"
    ep.mkdir(parents=True)
    (ep / "index.html").write_text("x")
    got = {}

    class Fn:
        def remote(self, page, a, b, tar, procs, fps):
            got.update(page=page, a=a, b=b, tar=len(tar), procs=procs)
            return {"mp4": b"mp4", "seconds": 1, "renderer": ["NVIDIA"]}
    h = next(x for x in rh.HOSTS if x.name == "modal")
    r = rh.modal_backend({"page": "episodes/e1/index.html", "out": str(tmp_path / "v.mp4")}, (0, 900), h, ws=tmp_path,
                         fn=Fn())
    assert isinstance(r, rh.Rendered) and r.used_h is not None and r.path.read_bytes() == b"mp4" and got["procs"] == h.procs_per_gpu and got["tar"] > 0 and got["b"] == 900

    class Lost:
        def remote(self, *a):
            raise RuntimeError("container lost")
    with pytest.raises(rh.Preempted) as lost:
        rh.modal_backend({"page": "engine/index.html", "out": str(tmp_path / "w.mp4")}, (0, 9), h, ws=tmp_path, fn=Lost())
    assert lost.value.used_h is not None


def test_capacity_from_measured_numbers_reaches_150():
    rows, total = rh.capacity()
    by = {r["host"]: r for r in rows}
    assert by["modal"]["wall_h"] <= rh.WALL_LIMIT_H and by["pc"]["wall_h"] <= rh.WALL_LIMIT_H
    assert total >= 150
