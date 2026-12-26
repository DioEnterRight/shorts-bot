#!/usr/bin/env bash
# Pinned render stack for one shard of the github backend (prompt 1e2): Chrome for Testing at the pinned build from
# Google's own bucket (render_pins.json), and on Linux Mesa (lavapipe) at the pinned package version from the runner's
# Ubuntu archive. Any other version fails the shard before a frame is drawn (the capability-parity gate follows in
# film_render.mjs --caps). Writes CHROME_PATH (+ VK_ICD_FILENAMES, LP_NUM_THREADS for lavapipe) to $GITHUB_ENV.
#   bash sz/ours/ci/renderer_setup.sh <backend> <runner label>
set -euo pipefail
BACKEND="$1"; LABEL="$2"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; PINS="$HERE/render_pins.json"
PY=$(command -v python3 || command -v python)
pin() { "$PY" -c "import json,sys;d=json.load(open(sys.argv[1]));v=d$1;print('' if v is None else v)" "$PINS"; }
CHROME_V=$(pin "['chrome']")
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) PLAT=linux64 ;; Linux-aarch64) PLAT=linux-arm64 ;;
  Darwin-arm64) PLAT=mac-arm64 ;; Darwin-x86_64) PLAT=mac-x64 ;;
  MINGW*|MSYS*|CYGWIN*) PLAT=win64 ;; *) echo "renderer_setup: unknown platform $(uname -s)-$(uname -m)"; exit 2 ;;
esac
DEST="${RUNNER_TEMP:-/tmp}/cft"; mkdir -p "$DEST"
URL="https://storage.googleapis.com/chrome-for-testing-public/$CHROME_V/$PLAT/chrome-$PLAT.zip"
curl -fsSL --retry 4 -o "$DEST/chrome.zip" "$URL"
ZSHA=$(sha256sum "$DEST/chrome.zip" 2>/dev/null | cut -d' ' -f1 || shasum -a 256 "$DEST/chrome.zip" | cut -d' ' -f1)
ZSHA=${ZSHA#\\}   # Windows: sha256sum marks an escaped file name with a leading backslash
WANT=$(pin "['chrome_sha256'].get('$PLAT')")
if [ "$ZSHA" != "$WANT" ]; then echo "::error::chrome-$PLAT.zip is not the pinned file: sha256 $ZSHA, pinned ${WANT:-none}"; exit 3; fi
if command -v unzip > /dev/null; then (cd "$DEST" && unzip -q -o chrome.zip)   # keeps the symlinks a macOS .app needs
else "$PY" -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$DEST/chrome.zip" "$DEST"; fi   # Windows runners: no unzip
case "$PLAT" in
  linux*) CP="$DEST/chrome-$PLAT/chrome" ;;
  mac*) CP="$DEST/chrome-$PLAT/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" ;;
  win64) CP="$DEST/chrome-win64/chrome.exe" ;;
esac
GOT=$("$CP" --version 2>/dev/null || powershell -NoProfile -Command "(Get-Item '$(cygpath -w "$CP" 2>/dev/null || echo "$CP")').VersionInfo.ProductVersion" 2>/dev/null || echo "?")
echo "chrome: $URL sha256 $ZSHA -> $GOT"
case "$GOT" in *"$CHROME_V"*) ;; *) echo "::error::Chrome is not the pinned $CHROME_V: $GOT"; exit 3 ;; esac
if [ "$PLAT" = win64 ]; then CP=$(cygpath -m "$CP"); fi
{ echo "CHROME_PATH=$CP"; echo "CFT_ZIP_SHA256=$ZSHA"; } >> "${GITHUB_ENV:-/dev/null}"
if [ "$(uname -s)" = Linux ]; then
  sudo apt-get update -qq || echo "::warning::apt-get update: one source failed"   # a source we do not use may be down; the pinned Mesa below still fails closed
  MESA=$(pin "['images'].get('$LABEL',{}).get('mesa')")
  if [ "$BACKEND" = lavapipe ]; then
    if [ -n "$MESA" ]; then sudo apt-get install -y -qq --allow-downgrades "mesa-vulkan-drivers=$MESA" > /dev/null
    else sudo apt-get install -y -qq mesa-vulkan-drivers > /dev/null; fi
    GOTM=$(dpkg-query -W -f='${Version}' mesa-vulkan-drivers)
    echo "mesa-vulkan-drivers: $GOTM (pin: ${MESA:-none})"
    if [ -n "$MESA" ] && [ "$GOTM" != "$MESA" ]; then echo "::error::Mesa is not the pinned $MESA: $GOTM"; exit 3; fi
    LVP=$(ls /usr/share/vulkan/icd.d/lvp_icd*.json | head -1)
    { echo "VK_ICD_FILENAMES=$LVP"; echo "LP_NUM_THREADS=$(nproc)"; } >> "${GITHUB_ENV:-/dev/null}"
  fi
  PREFIX=$(pin "['images'].get('$LABEL',{}).get('image_prefix')")
  echo "runner image: ${ImageOS:-?} ${ImageVersion:-?} (label $LABEL)"
  if [ -n "$PREFIX" ] && [[ "${ImageOS:-}/" != "$PREFIX"* ]]; then echo "::error::runner image ${ImageOS:-?} is not $PREFIX"; exit 3; fi
fi
