#!/usr/bin/env bash
# A small free model that runs on this machine itself: no key, no quota. It answers only the small questions (which sketch, the second reader of the script), and only while the other small models rest.
# Tested on 28 December 2026 with planted faults: qwen3.5:9b named 14 of 16 and accused 3 of 65 right lines, chose the good sketch 6 of 6 times, at most 3 minutes an answer. gemma4:e4b, qwen3.5:4b, qwen3:8b and
# gemma3:12b were not good enough. It needs about 7 GB to load and 14 GB of memory: a smaller machine goes without it.
set -euo pipefail
MODEL="qwen3.5:9b"
[ "$(awk '/MemTotal/{print int($2/1048576)}' /proc/meminfo)" -ge 14 ] || { echo "no small model on this machine: it has too little memory"; exit 0; }
docker run -d --name small-model -e OLLAMA_CONTEXT_LENGTH=12000 -p 127.0.0.1:11434:11434 ollama/ollama:0.40.26 >/dev/null
nohup docker exec small-model ollama pull "$MODEL" >/dev/null 2>&1 &      # loads beside the work; until it is there the question goes to somebody else
echo "FREE_ENDPOINTS=[{\"base_url\": \"http://127.0.0.1:11434/v1\", \"key\": \"none\", \"models\": [\"$MODEL\"], \"small\": true}]" >> "${GITHUB_ENV:-/dev/null}"
echo "a small model loads on this machine: $MODEL"
