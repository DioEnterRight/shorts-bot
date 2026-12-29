#!/usr/bin/env bash
# What does the free gateway really give today? The pinned image and the newest release, one after the other: its own time limit, which listed models answer a one-word question, and whether a
# long answer (over a minute) comes through, whole and streamed. Prints names, codes and seconds, never a key.   (in CI: .github/workflows/skill-proof.yml, "gate")
set -euo pipefail
START="$1"      # github/start_free_models.sh of the built skill
REPO=tashfeenahmed/freellmapi
NEW="$(python3 - "$REPO" <<'PY'
import json, re, sys, urllib.request
get = lambda u, h=None: urllib.request.urlopen(urllib.request.Request(u, headers=h or {}), timeout=60)
h, last, tags = {"Authorization": "Bearer " + json.load(get(f"https://ghcr.io/token?scope=repository:{sys.argv[1]}:pull"))["token"]}, "", []
while True:
    page = json.load(get(f"https://ghcr.io/v2/{sys.argv[1]}/tags/list?n=1000" + (f"&last={last}" if last else ""), h)).get("tags") or []
    tags += page
    if len(page) < 1000:
        break
    last = page[-1]
print(max((t for t in tags if re.fullmatch(r"v\d+\.\d+\.\d+", t)), key=lambda t: [int(x) for x in t[1:].split(".")]))
PY
)"
for image in pinned "ghcr.io/$REPO:$NEW"; do
  echo "GATE == $image"
  S="$(mktemp)"; cp "$START" "$S"
  [ "$image" = pinned ] || sed -i "s#^IMAGE=.*#IMAGE=\"$image\"#" "$S"
  docker rm -f free-models >/dev/null 2>&1 || true
  : > "$S.env"; GITHUB_ENV="$S.env" bash "$S" || { echo "GATE it does not start"; continue; }
  I="$(docker inspect -f '{{.Config.Image}}' free-models)"
  docker run --rm --entrypoint sh "$I" -c "grep -rhoE '.{0,70}process\.env\.[A-Z_]*TIMEOUT[A-Z_]*.{0,70}|.{0,50}AbortSignal\.timeout\(.{0,40}|.{0,40}[tT]imeoutMs *[=:?].{0,50}' /app --include=*.js --exclude-dir=node_modules | sort -u | head -40" | sed 's/^/GATE time: /' | cut -c1-240 || true
  (set -a; . "$S.env"; python3 - <<'PY'
import json, os, time, urllib.error, urllib.request
base, h = os.environ["FREELLM_BASE_URL"], {"Content-Type": "application/json", "Authorization": "Bearer " + os.environ["FREELLM_API_KEY"]}
def ask(m, text, room, stream=False):
    t = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(base + "/chat/completions", data=json.dumps({"model": m, "messages": [{"role": "user", "content": text}], "max_tokens": room, "stream": stream}).encode(), headers=h), timeout=400) as r:
            raw = r.read().decode("utf-8", "replace")
        if stream:
            parts = [json.loads(x[6:]) for x in raw.splitlines() if x.startswith("data: {")]
            said, end = "".join((c.get("delta") or {}).get("content") or "" for p in parts for c in p.get("choices") or []), next((c.get("finish_reason") for p in reversed(parts) for c in p.get("choices") or [] if c.get("finish_reason")), None)
        else:
            c = json.loads(raw)["choices"][0]
            said, end = c["message"].get("content") or "", c.get("finish_reason")
        return True, f"{len(said)} letters, end {end}, {time.time() - t:.0f} s"
    except urllib.error.HTTPError as x:
        return False, f"HTTP {x.code} {time.time() - t:.0f} s {x.read()[:170].decode('utf-8', 'replace')}"
    except (OSError, ValueError, KeyError, IndexError) as x:
        return False, f"{type(x).__name__} {time.time() - t:.0f} s"
ms = json.load(urllib.request.urlopen(urllib.request.Request(base + "/models?available=true", headers=h), timeout=60))["data"]
good = []
for m in ms:
    if any(w in m["id"].lower() for w in ("gpt", "embed", "tts", "image", "audio", "live", "whisper", "guard", "rerank")):
        continue
    ok, said = ask(m["id"], "Answer with the one word OK.", 1500)
    print("GATE", "yes" if ok else "no ", m["id"], m.get("owned_by", ""), said.replace("\n", " "), flush=True)
    good += [m["id"]] if ok else []
long = "Write a story of about 5000 words about a chai seller who finds a watch. Think it through first. Send the whole story."
for m in [x for w in ("gemini-3", "glm", "qwen3", "deepseek", "nemotron", "mistral") for x in good if w in x and "lite" not in x][:4]:
    for stream in (False, True):
        print("GATE long", m, "streamed" if stream else "whole", ask(m, long, 32000, stream), flush=True)
PY
  ) || echo "GATE the questions failed"
done
