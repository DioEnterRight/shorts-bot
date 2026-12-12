#!/usr/bin/env bash
# Full-final render of the pack's demo shot (139 frames) on this host, split into P parallel render.mjs processes
# (the pack's tool, unchanged), each with its own Chrome. Settings stay FULL: s=2&mb=6&mbmax=32&sh=.7.
# Usage: bash bench.sh <sz/ws dir> <out dir> <P list, e.g. "1 2 4"> [frames=139]
# Writes <out>/demo_final_P<p>.mp4 and prints wall time and s/frame per P (wall / frames = throughput of the host).
set -uo pipefail
WS="$1"; OUT="$2"; PLIST="${3:-1}"; NF="${4:-139}"; Q="s=2&mb=6&mbmax=32&sh=.7"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; export CHROME_PATH="$HERE/chrome.sh"
mkdir -p "$OUT"; cd "$WS"
for P in $PLIST; do
  rm -rf "qc/bench$P"; mkdir -p "qc/bench$P"; start=$(date +%s.%N); pids=()
  for ((i = 0; i < P; i++)); do
    a=$(( NF * i / P )); b=$(( NF * (i + 1) / P ))
    t0=$(awk -v a=$a 'BEGIN{printf "%.6f", a/30}'); t1=$(awk -v b=$b 'BEGIN{printf "%.6f", b/30}')
    node tools/render.mjs engine/index.html --q "$Q" --t0 "$t0" --t1 "$t1" --out "qc/bench$P/c$i.mp4" > "qc/bench$P/c$i.log" 2>&1 &
    pids+=($!)
  done
  ( while kill -0 "${pids[0]}" 2>/dev/null; do nvidia-smi --query-gpu=index,utilization.gpu,memory.used --format=csv,noheader | tr '\n' ' '; echo; sleep 15; done ) > "qc/bench$P/gpu_util.txt" &
  for p in "${pids[@]}"; do wait "$p"; done
  wall=$(awk -v s=$start -v e=$(date +%s.%N) 'BEGIN{printf "%.1f", e-s}')
  for ((i = 0; i < P; i++)); do echo "file 'c$i.mp4'"; done > "qc/bench$P/list.txt"
  ffmpeg -y -loglevel error -f concat -safe 0 -i "qc/bench$P/list.txt" -c copy "$OUT/demo_final_P$P.mp4"
  n=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$OUT/demo_final_P$P.mp4")
  cat qc/bench$P/c*.log | grep -E "s/frame|render ok|rror"; mkdir -p "$OUT/P$P"; cp qc/bench$P/*.log qc/bench$P/gpu_util.txt "$OUT/P$P/" 2>/dev/null
  echo "BENCH P=$P frames=$n wall=${wall}s host_s_per_frame=$(awk -v w=$wall -v n=$n 'BEGIN{printf "%.3f", w/n}')"
done
