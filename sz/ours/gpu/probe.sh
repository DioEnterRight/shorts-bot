#!/usr/bin/env bash
# Which Chrome flag set gives WebGL on the NVIDIA GPU of this host? Runs the org-setup GPU test page (tools/test-render)
# once per flag set and prints the WebGL renderer string + s/frame. Usage: bash probe.sh <sz/ws dir>
# Prints "BEST_FLAGS=<flags>" for the first set whose renderer names NVIDIA (none: BEST_FLAGS= empty).
cd "$1" || exit 2
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; export CHROME_PATH="$HERE/chrome.sh"; chmod +x "$CHROME_PATH"
best=""
while IFS= read -r f; do
  [ -z "$f" ] && continue
  echo "--- SZ_GPU_FLAGS='$f'"
  out="$(SZ_GPU_FLAGS="$f" timeout 300 node tools/test-render/render.mjs --out "qc/probe.mp4" 2>&1)"; echo "$out" | grep -iE "renderer|per frame|error|software|swiftshader" | head -6
  if [ -z "$best" ] && echo "$out" | grep -qi nvidia; then best="$f"; fi
done <<'SETS'
--use-angle=vulkan --enable-features=Vulkan
--use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan --disable-vulkan-surface
--use-gl=angle --use-angle=gl-egl
--use-gl=angle --use-angle=gl
--use-gl=egl
SETS
echo "BEST_FLAGS=$best"
