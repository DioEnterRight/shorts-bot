"""Run a generator inside an already-running Blender (Blender MCP execute_blender_code):
    P = r"<skill>/blender/run.py"; g = {"__file__": P}; exec(open(P).read(), g); result = g["run"]("gen_rail.py", "--only", "a,b")
Generators: gen_rail gen_military gen_air gen_road gen_sea gen_nature gen_buildings gen_street gen_things (one family each).
or headless:  blender -b -P blender/gen_rail.py -- [--preview DIR] [--only ids]
Prints are swallowed (short MCP replies); the return value lists what was made.
"""

import contextlib
import importlib
import io
import logging
import runpy
import sys
from pathlib import Path

BL_DIR = str(Path(__file__).resolve().parent)


def run(gen, *args):
    d = BL_DIR
    if d not in sys.path:
        sys.path.insert(0, d)
    import lib

    importlib.reload(lib)
    sys.argv = ["blender", "--", *args]
    logging.disable(logging.INFO)
    with contextlib.redirect_stdout(io.StringIO()):
        runpy.run_path(str(Path(d) / gen), run_name="__main__")
    return {"made": list(lib.LOG)}
