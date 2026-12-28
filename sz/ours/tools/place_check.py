"""place_check.py <id> [<id> ...]: is the model's film place right? Loads the film's page once with ?place=1 (its own rays: hangs, sunk, camera through the set) and draws one small still. About a minute, on this PC,
before a film goes to a free runner; start it through the card queue (render_turn.sh): it shares the film folder with the finals. (three runs of the letter box died on its place, 26 December). Still: sz/ws/qc/ex-lib-test/place/<id>.jpg"""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from sz.ours.tools import lib_film as L   # noqa: E402

if __name__ == "__main__":
    lib = {e["id"]: e for e in L.director.library()}
    bad = 0
    for mid in sys.argv[1:]:
        L.episode([lib[mid]])
        out = f"qc/ex-lib-test/place/{mid}"
        r = subprocess.run(["node", "tools/render.mjs", f"episodes/{L.SLUG}/index.html", "--q", f"s=.3&nocap=1&part={mid}&place=1", "--stills", "1", "--dir", out], cwd=L.WS, capture_output=True, text=True, encoding="utf-8", timeout=600)
        said = [x.strip() for x in (r.stdout + r.stderr).splitlines() if "lib_test" in x or "Error" in x]
        bad += bool(said) or r.returncode != 0
        print(f"{mid}: " + ("ok" if not said and r.returncode == 0 else "; ".join(dict.fromkeys(said))[:600] or f"exit {r.returncode}"), flush=True)
    sys.exit(1 if bad else 0)
