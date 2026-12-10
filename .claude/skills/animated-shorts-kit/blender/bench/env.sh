#!/bin/bash
# env.sh: shared settings for the bench scripts (sourced, never run). Machine paths come from environment variables,
# with this PC's defaults:
#   BLENDER_EXE      Blender 5.3 executable            (default: C:/Program Files/Blender Foundation/Blender 5.3/blender.exe)
#   KIT_RENDER_LOCK  lock folder that serialises Remotion stills (default: <kit>/code/out/.render.lock)
#   KIT_PYFIX        folder put on PYTHONPATH for headless Blender and pytest (default: <bench>/pyfix: WMI-hang fix)
BENCH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIT="$(cd "$BENCH/../.." && pwd)"
CODE="$KIT/code"
BLENDER_EXE="${BLENDER_EXE:-C:/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
KIT_RENDER_LOCK="${KIT_RENDER_LOCK:-$CODE/out/.render.lock}"
KIT_PYFIX="${KIT_PYFIX:-$BENCH/pyfix}"

# blender_bg <timeout s> <blender args...>: headless Blender; --python-use-system-env lets the pyfix sitecustomize load
# (platform.system() hangs on a stuck WMI on this PC)
blender_bg() { local t=$1; shift; PYTHONPATH="$KIT_PYFIX" timeout "$t" "$BLENDER_EXE" -b --factory-startup --python-use-system-env "$@"; }

# the kit's bench videos are gitignored (code/src/videos/zz_*): install them from bench/videos when missing
ensure_video() { [ -d "$CODE/src/videos/$1" ] || cp -r "$BENCH/videos/$1" "$CODE/src/videos/$1"; }

# one Remotion still at a time (several at once run out of memory and fight over the GPU)
lock_take() { mkdir -p "$(dirname "$KIT_RENDER_LOCK")"; until mkdir "$KIT_RENDER_LOCK" 2>/dev/null; do sleep 2; done; }
lock_free() { rmdir "$KIT_RENDER_LOCK" 2>/dev/null; }
