#!/usr/bin/env bash
# Commit bot state (data/) and push it, retrying on races. FAILS LOUDLY:
# losing a push after posting would make the next run post the same video again.
set -euo pipefail
msg="$1"
git config user.name "shorts-bot"
git config user.email "shorts-bot@users.noreply.github.com"
git config merge.jsonstate.driver "python3 tools/merge_state.py %O %A %B"   # Make + Post may save at once (.gitattributes)
git add data
if git diff --cached --quiet; then
  echo "No state changes to save."
  exit 0
fi
git commit -q -m "$msg"
for attempt in 1 2 3 4 5 6 7; do   # ~5 min of tries: a finished 3 h video hangs on this push
  if git pull --rebase -q origin "${GITHUB_REF_NAME:-main}"; then
    if git push -q origin "HEAD:${GITHUB_REF_NAME:-main}"; then
      echo "State saved (attempt $attempt)."
      exit 0
    fi
  elif git rebase --abort 2>/dev/null; then   # a rebase was open: a real conflict
    echo "::error::Rebase conflict while saving bot state. Someone edited data/ at the same time."
    exit 1
  else
    echo "::warning::GitHub did not answer while saving (try $attempt)"
  fi
  sleep $((attempt * ${SAVE_WAIT:-15}))
done
echo "::error::Could not push bot state after 7 attempts. GitHub was down, or check Settings > Actions > Workflow permissions (Read and write)."
exit 1
