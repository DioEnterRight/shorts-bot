#!/usr/bin/env bash
# Chrome for Linux GPU hosts (Kaggle, Modal, Lightning), used through CHROME_PATH by the pack's render.mjs (as shipped).
# render.mjs passes no Linux GPU flags, so the GPU path is chosen here from SZ_GPU_FLAGS (default: ANGLE on Vulkan).
# The flags come after the caller's, so they win over a caller's --use-angle. The sandbox is off (containers run as
# root); the renderer only opens our own pages on 127.0.0.1. A SwiftShader/llvmpipe renderer string = a failed host.
exec google-chrome "$@" --no-sandbox --ignore-gpu-blocklist --enable-gpu ${SZ_GPU_FLAGS:---use-angle=vulkan --enable-features=Vulkan}
