#!/usr/bin/env bash
# ZONOS3-Mini (code MIT, weights Apache-2.0, github.com/Zyphra/ZONOS3-Mini) built for CPU, plus the model files the bot's voice needs.
#   bash sz/ours/sound/zonos_setup.sh [dir = models/zonos3]     -> <dir>/bin/zonos3-cli, <dir>/gguf/...   (Linux; needs git, cmake, g++, cargo, curl)
# Pinned commit and file hashes. Only the stock voices' shipped speaker embeddings are fetched: no speaker encoder, so nothing here can clone a voice.
set -euo pipefail
DIR=$(realpath -m "${1:-$(dirname "$0")/../../../models/zonos3}")
COMMIT=77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74
HF=https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/main/gguf
mkdir -p "$DIR/bin" "$DIR/gguf/voices"
if [ ! -x "$DIR/bin/zonos3-cli" ]; then
  SRC=$(mktemp -d)
  git init -q "$SRC" && git -C "$SRC" fetch -q --depth 1 https://github.com/Zyphra/ZONOS3-Mini "$COMMIT" && git -C "$SRC" checkout -q FETCH_HEAD
  git -C "$SRC" submodule update -q --init --depth 1 servers/ggml/ggml third_party/zyphra-textnorm
  # no -march=native: the cached binary must run on every runner CPU (ggml picks AVX2 by its x86-64-v3 flags below)
  cmake -S "$SRC/servers/ggml" -B "$SRC/b" -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=OFF -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DBUILD_SHARED_LIBS=OFF
  cmake --build "$SRC/b" -j "$(nproc)" --target zonos3-cli
  cp "$SRC/b/zonos3-cli" "$DIR/bin/" 2>/dev/null || cp "$(find "$SRC/b" -name zonos3-cli -type f | head -1)" "$DIR/bin/"
  cp "$SRC/LICENSE" "$DIR/LICENSE" && rm -rf "$SRC"
fi
get() { [ -s "$DIR/gguf/$2" ] || { curl -fsSL --retry 8 --retry-all-errors -o "$DIR/gguf/$2.part" "$HF/$1" && mv "$DIR/gguf/$2.part" "$DIR/gguf/$2"; }; }
for f in backbone-ptq.gguf zac-keep2.gguf steer.gguf; do get "$f" "$f"; done
VOICES="English/Cillian_en-Irish_M_1 English/Jett_en-energetic_M_1 English/Rupert_en-British_M_1 English/Thaddeus_en-announcervoice_M_1 English/Wyatt_en-American_M_1"
for v in $VOICES; do get "voices/$v.embedding.npy" "voices/$(basename "$v" | cut -d_ -f1).npy"; done
[ -f "$(dirname "$0")/zonos.sha256" ] && (cd "$DIR/gguf" && sha256sum -c --quiet "$(realpath "$(dirname "$0")/zonos.sha256")")
"$DIR/bin/zonos3-cli" 2>&1 | head -2 || true
