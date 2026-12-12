#!/usr/bin/env bash
# One-time setup of a rented Linux GPU box (Kaggle, Modal, Lightning) for the Segment Zero engine:
# Google Chrome, Node 22, the repo at a given ref, the channel workspace (sz/ours/setup_ws.sh), and the NVIDIA
# graphics user-space (EGL/GLX/Vulkan) when the container only mounted the compute libraries.
# Usage: bash host_setup.sh <workdir> [git ref]      (needs root or sudo, internet)
# Leaves <workdir>/shorts-bot with sz/ws ready and <workdir>/env.sh (PATH for node). The pack is never edited.
set -uo pipefail
WORK="${1:-/tmp/szwork}"; REF="${2:-Dio/advisor-fable-1d80b0}"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
mkdir -p "$WORK"; cd "$WORK"; : > "$WORK/env.sh"
export DEBIAN_FRONTEND=noninteractive

echo "== GPU"; nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv || echo "no nvidia-smi"
DRV="$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | head -1 | tr -d ' ')"
have_nv_gl() { ls /usr/share/glvnd/egl_vendor.d/*nvidia* >/dev/null 2>&1 && ldconfig -p | grep -q libEGL_nvidia; }
echo "== NVIDIA graphics libs before"; ldconfig -p | grep -E "libEGL_nvidia|libGLX_nvidia|libnvidia-glcore|libcuda.so" | head
ls /usr/share/glvnd/egl_vendor.d/ /usr/share/vulkan/icd.d/ /etc/vulkan/icd.d/ 2>/dev/null
$SUDO apt-get -qq update >/dev/null 2>&1
$SUDO apt-get -qq install -y kmod libglvnd0 libegl1 libgl1 libgles2 libvulkan1 xz-utils >/dev/null 2>&1
if [ -n "$DRV" ] && ! have_nv_gl; then
  # same version as the kernel driver, from NVIDIA's own download server, user-space only (no kernel module)
  echo "== installing NVIDIA $DRV user-space graphics libs"
  RUN="NVIDIA-Linux-x86_64-$DRV.run"
  if curl -fsSLo "$RUN" "https://us.download.nvidia.com/tesla/$DRV/$RUN" || curl -fsSLo "$RUN" "https://us.download.nvidia.com/XFree86/Linux-x86_64/$DRV/$RUN"; then
    $SUDO sh "$RUN" --silent --no-kernel-module --no-nouveau-check --no-nvidia-modprobe --no-x-check --no-systemd \
      --no-check-for-alternate-installs --no-backup --skip-depmod >/tmp/nv_install.log 2>&1 || { echo "nvidia installer rc (tail):"; tail -15 /tmp/nv_install.log; }
    $SUDO ldconfig
  else echo "driver $DRV .run not downloadable"; fi
fi
echo "== NVIDIA graphics libs after"; ldconfig -p | grep -E "libEGL_nvidia|libGLX_nvidia|libnvidia-glcore" | head
ls /usr/share/glvnd/egl_vendor.d/ /usr/share/vulkan/icd.d/ /etc/vulkan/icd.d/ 2>/dev/null

echo "== Chrome"
if ! command -v google-chrome >/dev/null; then
  curl -fsSLo chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  $SUDO apt-get -qq install -y ./chrome.deb >/dev/null 2>&1 || $SUDO apt-get -qq install -y -f >/dev/null 2>&1
fi
google-chrome --version
command -v ffmpeg >/dev/null || $SUDO apt-get -qq install -y ffmpeg >/dev/null 2>&1
ffmpeg -version | head -1

echo "== Node"
if ! node -v 2>/dev/null | grep -q '^v2[2-9]'; then
  NV=v22.12.0; curl -fsSL "https://nodejs.org/dist/$NV/node-$NV-linux-x64.tar.xz" | tar -xJ -C "$WORK"
  export PATH="$WORK/node-$NV-linux-x64/bin:$PATH"; echo "export PATH=$WORK/node-$NV-linux-x64/bin:\$PATH" > "$WORK/env.sh"
fi
node -v

echo "== repo $REF"
[ -d shorts-bot ] || git clone -q --depth 1 -b "$REF" https://github.com/DioEnterRight/shorts-bot.git
git -C shorts-bot log -1 --format='%h %s'
bash shorts-bot/sz/ours/setup_ws.sh >/tmp/setup_ws.log 2>&1; echo "setup_ws rc $?"; tail -4 /tmp/setup_ws.log
