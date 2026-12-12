"""Modal credit guard (pipeline/modal_credits.py): billing parse, fail-closed reads, 80 % month cap, per-video cap,
billed-must-stay-0, USD + INR ledger, watchdog. Offline: fake billing readers, no Modal call."""

import datetime as dt
import json
import subprocess
import time

import pytest

from pipeline import modal_credits as mc

NOW = dt.datetime(2026, 12, 13, 12, tzinfo=dt.UTC)


def reader(metered=7.0, billed=0.0):
    return lambda: mc.Billing(metered, metered, billed)


def test_read_billing_parses_modal_json():
    out = json.dumps({"metered_cost": "7.22741938", "billed_cost": "0E-8",
                      "adjustments": {"credits": "-7.22000000", "network_egress_allowance": "-0.0074"}})
    b = mc.read_billing(runner=lambda *a, **k: subprocess.CompletedProcess(a, 0, out, ""))
    assert b == mc.Billing(7.22741938, 7.22, 0.0)


@pytest.mark.parametrize("runner", [
    lambda *a, **k: subprocess.CompletedProcess(a, 1, "", "Token missing"),
    lambda *a, **k: subprocess.CompletedProcess(a, 0, "not json", ""),
    lambda *a, **k: (_ for _ in ()).throw(FileNotFoundError("modal")),
])
def test_unreadable_billing_fails_closed(runner):
    with pytest.raises(mc.CreditsLow, match="Modal credits low: run 1d"):
        mc.read_billing(runner=runner)


def test_allow_inside_cap_returns_before_figures(tmp_path):
    g = mc.Guard(tmp_path / "c.json", reader=reader(7.0))
    assert g.allow(2.5, NOW).metered == 7.0


def test_stops_at_80_percent_of_month_credit(tmp_path):
    g = mc.Guard(tmp_path / "c.json", reader=reader(22.0))      # 80 % of 30 = 24 -> room 2.0
    g.allow(1.9, NOW)
    with pytest.raises(mc.CreditsLow, match=r"Modal credits low: run 1d \(Vast.ai\).*room USD 2.00"):
        g.allow(2.1, NOW)


def test_per_video_cap(tmp_path):
    g = mc.Guard(tmp_path / "c.json", reader=reader(0.0), video_cap=4.0)
    with pytest.raises(mc.CreditsLow, match="per-video cap"):
        g.allow(4.5, NOW)


def test_any_billed_cost_stops(tmp_path):
    g = mc.Guard(tmp_path / "c.json", reader=reader(3.0, billed=0.01))
    with pytest.raises(mc.CreditsLow, match="billed must stay 0"):
        g.allow(0.1, NOW)


def test_ledger_spend_counts_when_modal_lags(tmp_path):
    """Modal's figure can lag the runs: the larger of Modal and the ledger is the month spend"""
    g = mc.Guard(tmp_path / "c.json", reader=reader(5.0))
    for i in range(5):
        g.record(f"v{i}", mc.Billing(5.0, 5.0, 0.0), 4.5, now=NOW)   # 22.5 USD in the ledger, Modal still shows 5
    assert g.own_usd(NOW) == 22.5
    with pytest.raises(mc.CreditsLow, match="month spend USD 22.50"):
        g.allow(2.0, NOW)


def test_record_usd_inr_and_modal_delta(tmp_path):
    p = tmp_path / "c.json"
    figures = iter([mc.Billing(7.0, 7.0, 0.0), mc.Billing(8.1, 8.1, 0.0)])
    g = mc.Guard(p, reader=lambda: next(figures))
    before = g.allow(1.0, NOW)
    e = g.record("gs", before, 1.05, {"frames": 523, "containers": 2}, now=NOW)
    assert e["own_inr"] == round(1.05 * mc.USD_INR, 1) and e["modal_delta_usd"] == 1.1 and e["billed_usd"] == 0.0
    saved = json.loads(p.read_text())["2026-12"][0]
    assert saved["frames"] == 523 and saved["own_usd"] == 1.05
    assert mc.Guard(p, reader=reader(0.0)).own_usd(NOW) == 1.05   # survives a restart


def test_record_survives_unreadable_after(tmp_path):
    def bad():
        raise mc.CreditsLow("x")
    e = mc.Guard(tmp_path / "c.json", reader=bad).record("v", mc.Billing(1, 1, 0), 0.5, now=NOW)
    assert e["modal_after_usd"] is None and e["own_usd"] == 0.5


def test_ci_without_ledger_uses_modal_only():
    g = mc.Guard(None, reader=reader(10.0))
    assert g.room(g.reader(), NOW) == 14.0
    g.record("ci", mc.Billing(10, 10, 0), 0.02, now=NOW)   # nothing written, no crash


def test_container_rate_t4_and_l4():
    assert mc.container_rate("T4") == pytest.approx(0.54 + 4 * 0.0473 + 16 * 0.008)
    assert mc.container_rate("L4") > mc.container_rate("T4")


def test_watchdog_stops_over_cap_once():
    stops = []
    cost = iter([0.5, 1.0, 9.0, 9.0, 9.0])
    with mc.Watchdog(4.0, lambda: next(cost), lambda: stops.append(1), every=0.01) as w:
        time.sleep(0.3)
    assert stops == [1] and "per-video cap" in w.tripped


def test_watchdog_quiet_under_cap():
    stops = []
    with mc.Watchdog(4.0, lambda: 1.0, lambda: stops.append(1), every=0.01) as w:
        time.sleep(0.05)
    assert not stops and w.tripped is None
