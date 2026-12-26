"""MODAL CREDIT GUARD: Modal renders run on the owner's free monthly credits (USD 30, Starter plan), never on billed money.

Before every render the guard reads Modal's own figures for this month (`modal billing summary --json`: metered cost,
credits used, billed cost) and this machine's run ledger, and refuses the render (CreditsLow) when
  - Modal reports any billed cost (billed must stay 0),
  - Modal's figures cannot be read (fail closed: no figure, no render),
  - the video's own estimate is above the per-video cap, or
  - the month's spend (the larger of Modal's metered figure and the ledger) plus the estimate passes 80 % of the credit.
After every render it reads Modal again and logs the run in USD and INR: the own estimate (container seconds x list
price) and Modal's delta (Modal's figure can lag the run by minutes; the next run's "before" reading catches it up).
While a render runs, a Watchdog stops it (cancels its Modal calls) once its own cost passes the per-video cap.

A refusal's text starts with BLOCKED, the line for STATE_NOW "Blocked": the next host is Vast.ai (master prompt 1d).
Ledger: data/modal_credits.json (bot data, local only, never committed). CI has no ledger: Modal's figure only.

  python -m pipeline.modal_credits          # this month: Modal figures, ledger total, room left, USD + INR
"""

import argparse
import datetime as dt
import json
import os
import subprocess
import threading
from dataclasses import dataclass
from pathlib import Path

from .common import DATA, log

MONTH_CREDIT_USD = 30.0   # owner: Modal Starter credits per month
CAP = 0.80                # owner: stop new renders at 80 % of the month's credit
VIDEO_CAP_USD = 4.0       # [A] one video may cost at most this; a heavy 45 s film is ~USD 2.5 at the 13 Dec P8 numbers
USD_INR = 90.0            # [A] report rate (owner's caps are in INR); only for display, every guard decision is in USD
BLOCKED = "Modal credits low: run 1d (Vast.ai)"
LEDGER = DATA / "modal_credits.json"
# Modal list prices (`modal billing rates`, 13 Dec 2026): USD per hour
GPU_H = {"T4": 0.54, "L4": 0.74}
CPU_CORE_H = 0.0473
MEM_GIB_H = 0.008


def container_rate(gpu="T4", cpu=4, mem_gib=16):
    """USD per hour of one render container (GPU + reserved cores + memory); Modal bills cores above the reservation
    when a container uses more, so this is a floor, checked against Modal's own figure after every run"""
    return GPU_H[gpu] + cpu * CPU_CORE_H + mem_gib * MEM_GIB_H


class CreditsLow(Exception):
    """the guard refused a Modal render (credit cap, per-video cap, billed cost, or Modal's figures unreadable)"""


@dataclass
class Billing:
    metered: float   # USD metered this month (Modal's figure)
    credits: float   # USD taken from credits this month (positive)
    billed: float    # USD billed to the owner this month: must stay 0


def read_billing(runner=subprocess.run, timeout=120):
    """Modal's own figures for this month; raises CreditsLow when they cannot be read (fail closed)"""
    try:
        res = runner(["modal", "billing", "summary", "--json"], capture_output=True, text=True, timeout=timeout,
                     env={**os.environ, "PYTHONUTF8": "1"})
        if res.returncode != 0:
            raise RuntimeError(f"rc {res.returncode}: {(res.stderr or res.stdout)[-200:]}")
        j = json.loads(res.stdout)
        return Billing(float(j["metered_cost"]), -float(j.get("adjustments", {}).get("credits", 0)), float(j["billed_cost"]))
    except Exception as e:
        raise CreditsLow(f"{BLOCKED} (Modal billing unreadable, fail closed: {type(e).__name__}: {str(e)[:200]})") from e


def month_key(now):
    return now.strftime("%Y-%m")


class Guard:
    """credit checks around Modal renders; `reader` returns a Billing (tests pass a fake), `ledger` a JSON path or None"""

    def __init__(self, ledger=LEDGER, reader=read_billing, credit=MONTH_CREDIT_USD, cap=CAP, video_cap=VIDEO_CAP_USD):
        self.path = Path(ledger) if ledger else None
        self.reader, self.credit, self.cap, self.video_cap = reader, credit, cap, video_cap
        self.data = json.loads(self.path.read_text()) if self.path and self.path.exists() else {}

    def own_usd(self, now):
        """USD this ledger charged this month (own estimates of every logged run)"""
        return round(sum(r["own_usd"] for r in self.data.get(month_key(now), [])), 4)

    def spent(self, billing, now):
        """month spend for the cap: the larger of Modal's metered figure and the ledger (either may miss something)"""
        return max(billing.metered, self.own_usd(now))

    def room(self, billing, now):
        return round(self.credit * self.cap - self.spent(billing, now), 4)

    def allow(self, est_usd, now=None):
        """check before a render; returns Modal's 'before' figures, raises CreditsLow with the reason"""
        now = now or dt.datetime.now(dt.UTC)
        b = self.reader()
        if b.billed > 0:
            raise CreditsLow(f"{BLOCKED} (Modal billed USD {b.billed:.2f} this month: billed must stay 0)")
        if est_usd > self.video_cap:
            raise CreditsLow(f"{BLOCKED} (video estimate USD {est_usd:.2f} > per-video cap USD {self.video_cap:.2f})")
        room = self.room(b, now)
        if est_usd > room:
            raise CreditsLow(f"{BLOCKED} (month spend USD {self.spent(b, now):.2f} + estimate USD {est_usd:.2f} > "
                             f"{self.cap:.0%} of USD {self.credit:.0f}; room USD {max(room, 0):.2f})")
        log(f"modal_credits: ok, estimate USD {est_usd:.2f} (INR {est_usd * USD_INR:.0f}), month spend USD "
            f"{self.spent(b, now):.2f}, room USD {room:.2f}, billed USD {b.billed:.2f}")
        return b

    def record(self, run_id, before, own_usd, info=None, now=None):
        """after a render (done or failed): read Modal again and log the run in USD + INR; returns the entry"""
        now = now or dt.datetime.now(dt.UTC)
        try:
            after = self.reader()
        except CreditsLow as e:
            after = None
            log(f"modal_credits: after-run reading failed ({e})", "WARN")
        e = {"id": run_id, "at": now.isoformat(timespec="seconds"), "own_usd": round(own_usd, 4),
             "own_inr": round(own_usd * USD_INR, 1), "modal_before_usd": before.metered if before else None,
             "modal_after_usd": after.metered if after else None,
             "modal_delta_usd": round(after.metered - before.metered, 4) if (after and before) else None,
             "billed_usd": after.billed if after else None, **(info or {})}
        self.data.setdefault(month_key(now), []).append(e)
        if self.path:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            self.path.write_text(json.dumps(self.data, indent=1, sort_keys=True))
        log(f"modal_credits: {run_id} own USD {own_usd:.3f} (INR {own_usd * USD_INR:.0f}), Modal delta "
            f"{e['modal_delta_usd']} USD (can lag), billed {e['billed_usd']}")
        if after and after.billed > 0:
            log(f"modal_credits: Modal billed USD {after.billed:.2f}: {BLOCKED}", "ERROR")
        return e


class Watchdog:
    """stops a running render once its own cost passes the cap: polls cost_now() (USD so far) every `every` s and calls
    stop() once; `tripped` tells the caller to fail the render with CreditsLow"""

    def __init__(self, cap_usd, cost_now, stop, every=15.0):
        self.cap, self.cost_now, self.stop, self.every = cap_usd, cost_now, stop, every
        self.tripped = None
        self._done = threading.Event()
        self._t = threading.Thread(target=self._run, daemon=True)

    def _run(self):
        while not self._done.wait(self.every):
            c = self.cost_now()
            if c > self.cap:
                self.tripped = f"{BLOCKED} (render stopped at USD {c:.2f} > per-video cap USD {self.cap:.2f})"
                log(f"modal_credits: {self.tripped}", "ERROR")
                self.stop()
                return

    def __enter__(self):
        self._t.start()
        return self

    def __exit__(self, *exc):
        self._done.set()
        self._t.join(timeout=5)
        return False


def main(argv=None):
    argparse.ArgumentParser(description="this month's Modal credit figures").parse_args(argv)
    g, now = Guard(), dt.datetime.now(dt.UTC)
    b = read_billing()
    room = g.room(b, now)
    print(f"Modal {month_key(now)}: metered USD {b.metered:.2f} (INR {b.metered * USD_INR:.0f}), credits used USD "
          f"{b.credits:.2f}, billed USD {b.billed:.2f}; ledger USD {g.own_usd(now):.2f}; cap {g.cap:.0%} of USD "
          f"{g.credit:.0f} -> room USD {room:.2f} (INR {room * USD_INR:.0f})")


if __name__ == "__main__":
    main()
