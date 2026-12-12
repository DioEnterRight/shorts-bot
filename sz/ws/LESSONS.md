# Lessons (newest first, one line each)
- 2026-12-12 setup: GitHub's Ubuntu runners have no GPU and the pack's render.mjs passes no Linux GPU flags → CI points CHROME_PATH at sz/ours/ci/chrome.sh (SwiftShader opted in), never edits sz/pack.
- 2026-12-12 setup: core.autocrlf is on for this repo on the PC → sz/pack is marked `-text` so install-engine --extras hash checks keep matching.
