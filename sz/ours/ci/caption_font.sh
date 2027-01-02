#!/usr/bin/env bash
# The caption font (Montserrat, SIL OFL) into engine/core/ of the workspace in the current folder. The font server answers 503 now and then:
# two sources of the same file, asked again with a pause, and only the known file is taken.   Run after install-engine.mjs, from sz/ws
set -euo pipefail
F=engine/core/Montserrat.ttf; SHA=0f7b311b2f3279e4eef9b2f968bcdbab6e28f4daeb1f049f4f278a902bcd82f7
[ -s "$F" ] && { echo "caption font: present"; exit 0; }
for pause in 5 15 30 60 0; do
  for u in "https://github.com/google/fonts/raw/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf" "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/montserrat/Montserrat%5Bwght%5D.ttf"; do
    if curl -fsSL --max-time 60 -o "$F.part" "$u" && echo "$SHA  $F.part" | sha256sum -c --quiet -; then mv "$F.part" "$F"; echo "caption font: ${u#https://}"; exit 0; fi
  done
  sleep "$pause"
done
rm -f "$F.part"; echo "caption font: no source gave the known file" >&2; exit 1
