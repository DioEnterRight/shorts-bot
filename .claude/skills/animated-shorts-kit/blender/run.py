"""Run a generator inside an already-running Blender (Blender MCP execute_blender_code):
    exec(open(r"<skill>/blender/run.py").read()); result = run("gen_rail.py", "--preview", PREVIEW_DIR, "--only", "a,b")
or headless:  blender -b -P blender/gen_rail.py -- [--preview DIR] [--only ids]
"""
import importlib
import runpy
import sys
from pathlib import Path

BL_DIR = r"C:\Users\Asus\shorts-bot\.claude\worktrees\advisor-fable-1d80b0\.claude\skills\animated-shorts-kit\blender"


def run(gen, *args):
    d = BL_DIR
    if d not in sys.path:
        sys.path.insert(0, d)
    import lib
    importlib.reload(lib)
    sys.argv = ["blender", "--", *args]
    import contextlib
    import io
    import logging
    logging.disable(logging.INFO)
    with contextlib.redirect_stdout(io.StringIO()):  # keep MCP replies short (tokens)
        runpy.run_path(str(Path(d) / gen), run_name="__main__")
    return {"made": list(lib.LOG)}
