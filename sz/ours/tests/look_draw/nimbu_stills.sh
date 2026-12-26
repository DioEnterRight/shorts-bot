#!/usr/bin/env bash
# on the runner: our episode's own files over a fresh engine copy, then stills (nimbu_stills.sh <times> [scale]) or the machine checks (nimbu_stills.sh check)
set -e; E=sz/ws/episodes/nimbu; mkdir -p /tmp/own out; cp -r $E/* /tmp/own/ 2>/dev/null || true; rm -rf $E
(cd sz/ws && node tools/new-episode.mjs nimbu > /dev/null && node ../ours/tools/add-ours.mjs nimbu > /dev/null); cp -r /tmp/own/* $E/
Q=sz/ws/qc/nimbu; mkdir -p $Q
case "$1" in      # the three machine checks, each a job of its own: they do not need one another
  stage) (cd sz/ws && node ../ours/tools/stagecheck.mjs episodes/nimbu/index.html --q "s=.25" --strict --json qc/nimbu/stagecheck.json > qc/nimbu/stagecheck.log 2>&1) || true; tail -40 $Q/stagecheck.log; cp $Q/stagecheck.* out/; exit 0;;
  frame) (cd sz/ws && node tools/framecheck.mjs episodes/nimbu/index.html > qc/nimbu/framecheck.log 2>&1) || true; tail -40 $Q/framecheck.log; cp $Q/framecheck.log out/; exit 0;;
  cam) (cd sz/ws && node tools/render.mjs episodes/nimbu/index.html --q "s=.25" --camcheck --strict > qc/nimbu/camcheck.log 2>&1) || true; tail -40 $Q/camcheck.log; cp $Q/camcheck.log out/; exit 0;;
esac
cd sz/ws && node tools/render.mjs episodes/nimbu/index.html --q "s=${2:-.5}${3:-&nocap=1}" --stills "$1" --dir qc/nimbu/st && cp qc/nimbu/st/*.jpg ../../out/
