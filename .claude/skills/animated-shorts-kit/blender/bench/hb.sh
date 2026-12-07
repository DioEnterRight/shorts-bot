#!/bin/bash
# hb.sh <gen_file.py> [args...] : run a generator in headless Blender (e.g. hb.sh gen_road.py --only car_police).
# Safe to run several at once (each its own process). Prints the generator's OK/CATALOG lines and any error.
# env: HB_TIMEOUT seconds (default 900), plus env.sh settings.
source "$(dirname "$0")/env.sh"
G=$1; shift
blender_bg "${HB_TIMEOUT:-900}" -P "$KIT/blender/$G" -- "$@" 2>&1   | grep -E "^OK|^CATALOG|^WARN|Error|Traceback|line [0-9]+|^  File" | grep -v "bl_extension" | head -60
