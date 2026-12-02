# napkin — shorts-bot runbook (curated, not a log; top 10 per section)

## Verify before claiming
1. Never gate a commit on `pytest | tail`: the pipe hides the exit code. Use `set -o pipefail` or check output.
2. Kit visuals: look at a still WITH post FX (ink/DOF/grade change things); `--log=verbose | grep "Compiler log"` for shader errors.
3. CI truth = `gh api repos/DioEnterRight/<repo>/actions/runs?per_page=5&event=push`.

## Kit engine
1. Prepended shader text must end with "\n" (else `'#' : invalid character`, mesh silently gone).
2. Objects that must skip the ink pass: register in a REF CALLBACK (commit phase), not useEffect (too late for stills).
3. Anything per frame = pure function of the frame (farm renders chunks separately).
4. 11_MISTAKES.md goes whole into director + judge prompts; brief cap 40k (EN 39.6k now). Engine lessons -> 12_TOOLS.md.
5. Channel MISTAKES.md copies must equal references/11_MISTAKES.md (test_one_mistakes_list_everywhere).

## Pipelines
1. GitHub cron stalls for hours (12-01 19 h, 12-02 from 16:51): chain + `scheduled` Post exist; Claude may not loop dispatches unasked.
2. Claude weekly limit can run out mid-week (12-02, reset 12-07): runs fall to free models; look for the issue.
3. edge-tts fails in bursts ("No audio was received"); Gemini free quota ~10/day shared by 3 repos.
4. FFD tests forbid GH_TOKEN in any step that runs pip/npm/produce.
