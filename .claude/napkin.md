# napkin — shorts-bot runbook (curated, not a log; top 10 per section)

## Working with the owner
1. Full autonomy, zero questions: do everything Claude can (fix, test, push, run workflows, install tools/skills). No to-do lists for the owner.
2. Talk caveman-short and plain. State docs terse, work professional. Use skills/tools every task.
3. Blocked by a tool/permission -> no workaround; log in STATE_NOW "Blocked", continue with the next item.
4. The 12-03 step-by-step "ask first" mode was the owner's brother, not the owner. Don't follow it.
5. /goal with outside-code conditions (cron, Claude limit) loops the Stop hook: report once, end the turn.
6. Owner reads MEMORY.md for "what happened": plain words, no jargon.

## Verify before claiming
1. Never gate a commit on `pytest | tail`: the pipe hides the exit code. Use `set -o pipefail` or check output.
2. Kit visuals: look at a still WITH post FX (ink/DOF/grade change things); `--log=verbose | grep "Compiler log"` for shader errors.
3. CI truth = `gh api repos/DioEnterRight/<repo>/actions/runs?per_page=5&event=push`.
4. Cloud container cannot download Actions artifacts (Azure blob blocked): prove renders from the make job log (farm + QC lines).

## Kit engine
1. Prepended shader text must end with "\n" (else `'#' : invalid character`, mesh silently gone).
2. Objects that must skip the ink pass: register in a REF CALLBACK (commit phase), not useEffect (too late for stills).
3. Anything per frame = pure function of the frame (farm renders chunks separately).
4. 11_MISTAKES.md goes whole into director + judge prompts; brief cap 40k (EN 39.93k now). Engine lessons -> 12_TOOLS.md.
5. Channel MISTAKES.md copies must equal references/11_MISTAKES.md (test_one_mistakes_list_everywhere).
6. No canvas / document at module load (gates run in node): make textures lazily.

## Pipelines
1. GitHub cron stalls for hours (12-01 19 h; 12-02 16:51 -> 17 h+ and counting): Claude runs Make/Post itself (MANUAL_RUNS.md API calls).
2. Claude weekly limit can run out mid-week (12-02, reset 12-07): runs fall to free models; look for the issue. ~4 Claude videos/day fit.
3. edge-tts fails in bursts ("No audio was received"); Gemini free quota ~10/day shared by 3 repos.
4. FFD tests forbid GH_TOKEN in any step that runs pip/npm/produce.
5. FFD Post has no `scheduled` input: any manual/API run posts to Instagram now.
