#!/usr/bin/env bash
# Headless Chrome for GPU-less Linux CI runners, used through CHROME_PATH by the pack's render.mjs (left as shipped).
# render.mjs passes no Linux GPU flags, and current Chrome no longer falls back to software WebGL by itself, so
# SwiftShader is opted in here. The sandbox is off because Ubuntu 24.04 blocks Chrome's user-namespace sandbox for
# unprivileged users; the renderer only opens our own pages on 127.0.0.1.
exec google-chrome --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader "$@"
