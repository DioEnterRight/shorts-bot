#!/usr/bin/env bash
# Starts a free gateway (FreeLLMAPI, pinned) inside this GitHub job: it spreads the questions over every provider whose free key stands in the secret FREE_KEYS
# ([{"platform":"google","key":"..."}, ...], guide/free_keys.md) and goes to the next one when one is used up. It lives only as long as the job, and no key is ever printed.
set -euo pipefail
if [ -z "${FREE_KEYS:-}" ]; then echo "::error::The secret FREE_KEYS is missing: guide/free_keys.md says how to make it."; exit 1; fi
IMAGE="{{IMAGE}}"
PORT=3001 EMAIL="bot@example.com" PASS="$(openssl rand -hex 16)"
export ENCRYPTION_KEY="$(openssl rand -hex 32)"

FREEAPI_CONFIG_JSON="$(EMAIL="$EMAIL" PASS="$PASS" python3 - <<'PY'
import json, os, sys
form = 'FREE_KEYS must be one line like [{"platform":"google","key":"your key"}]'
try:
    keys = json.loads(os.environ["FREE_KEYS"])
except ValueError:
    sys.exit(form)      # never the text itself: a key could stand in it
if not isinstance(keys, list) or not keys or not all(isinstance(k, dict) and k.get("platform") and k.get("key") for k in keys):
    sys.exit(form)
print(json.dumps({"admin": {"email": os.environ["EMAIL"], "password": os.environ["PASS"]}, "keys": keys}))
PY
)"
export FREEAPI_CONFIG_JSON
docker run -d --name free-models -p "127.0.0.1:${PORT}:${PORT}" -e ENCRYPTION_KEY -e FREEAPI_CONFIG_JSON "$IMAGE" >/dev/null

for i in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/ping" >/dev/null 2>&1; then break; fi
  if [ "$i" = 60 ]; then echo "::error::The free models did not start in 2 minutes."; docker logs free-models 2>&1 | tail -40; exit 1; fi
  sleep 2
done
TOKEN="$(curl -fsS -X POST "http://127.0.0.1:${PORT}/api/auth/login" -H 'Content-Type: application/json' -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')"
echo "::add-mask::$TOKEN"
KEY="$(curl -fsS "http://127.0.0.1:${PORT}/api/settings/api-key" -H "Authorization: Bearer $TOKEN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["apiKey"])')"
echo "::add-mask::$KEY"
{ echo "FREELLM_BASE_URL=http://127.0.0.1:${PORT}/v1"; echo "FREELLM_API_KEY=$KEY"; } >> "${GITHUB_ENV:-/dev/null}"
echo "the free models are ready, keys of $(python3 -c 'import json,os; print(len(json.loads(os.environ["FREE_KEYS"])))') provider(s)"
