# INSTRUCTIONS — how to work here. Local only. Short.

## New session: paste this
Full prompt = HANDOFF.md "Next session: paste this". Short form:
```
cd C:\Users\Asus\shorts-bot; git switch main; git pull --rebase. Read INSTRUCTIONS.md, STATE_NOW.md, LEDGER.md (last 25),
HANDOFF.md (top), MEMORY.md, MANUAL_RUNS.md, .claude/napkin.md. Then do every open item in STATE_NOW.md yourself.
```

## How Claude works here (OWNER's rules — these win)
- Full autonomy, zero questions. Do everything Claude can do itself: fix, test, commit, push, run workflows, install
  skills/tools/plugins, use subagents when they really help. Don't hand the owner to-do lists or instructions.
- Only stop where a tool/permission blocks it. Then: no workaround, log it in STATE_NOW "Blocked", move on to the next item.
- Talk: caveman-short, plain words. Docs (state/handoff): terse. Work: professional, test-first.
- Note (12-03): a brother ran a step-by-step session (ask before each step). That is NOT the owner's way; ignore it.
- /goal loops: if a goal's condition depends on things outside code (GitHub cron, Claude limits), report once and end
  the turn; the Stop hook re-checks forever otherwise.

## Branches (owner merged claude-state into main: #54/#55, 2026-12-02)
- main = code + state files + project plugins/hook. Code AND state changes: `git switch main`, `git pull --rebase`, change,
  test, commit, push main. Then keep `claude-state` (+ `claude-state-souu69`) equal to main: merge main into them, push.
- The bots run `claude` on main, so their Claude calls use `--setting-sources user --disable-slash-commands` (BOT_ISOLATION
  in pipeline/brain.py): the owner's plugins/skills in `.claude/` never reach the bot.
- Other repos: `gh repo clone DioEnterRight/FlatFrameDocs` / `DioEnterRight/roblox-stories-bot` (public).
- Plugins on this branch (`.claude/settings.json`, project scope, loaded by cloud sessions on claude-state): watch@claude-video
  (bradautomates/claude-video), emil@emilkowalski (emilkowalski/skills, incl. apple-design), founder-skill@founder-skill
  (Jakeschincariol/founder-skill), unslop-design@unslop (marcosnovo/unslop-design), marketing-skills@marketingskills
  (coreyhaines31/marketingskills), ui-ux-pro-max@ui-ux-pro-max-skill (nextlevelbuilder/ui-ux-pro-max-skill). Now on main
  too (bots isolated, see above). Hooks: watch = setup check at start; unslop = local UI-slop scan after edits (UNSLOP_HOOK=off).
- Private files: `gh repo clone DioEnterRight/claude-session-files` (PRIVATE) = 4 reference videos, user's
  Memory.txt + tools list, Claude memory notes. Kept out of the public repos (third-party videos, personal notes).
  If the clone is refused: user adds that repo to the Claude GitHub app's access.

## Repos
| repo | local | channel | brains | posts |
|---|---|---|---|---|
| shorts-bot | C:\Users\Asus\shorts-bot | Cons & Coins | Claude writes+directs, FreeLLMAPI judges | YT API + IG, 10/day |
| FlatFrameDocs | C:\Users\Asus\FlatFrameDocs | FlatFrameDocs | free models only | IG (token!), YT manual, 8 slots/day |
| roblox-stories-bot | C:\Users\Asus\roblox-stories-bot | Dio's Stories | free models only | IG, YT off, 8/day EN/HI |

All: GitHub Actions only. Public repo, all-rights-reserved licence. Bots commit `data/` hourly.

## Rules
- Claude commits + pushes itself (state/docs any time; code after tests pass). Always `git pull --rebase` before push. Never commit data/.
- Install any skill/tool needed. No asking.
- Use skills/tools every task (hook reminds). Head skill shorts-bot: `.claude/skills/animated-shorts-kit/SKILL.md`. Read `references/11_MISTAKES.md` first.
- Free models only in FlatFrameDocs + roblox. Claude only in shorts-bot.
- Voice: Gemini `Puck` first (1 request/video, key inside FREELLMAPI_KEYS, free ~10/day), edge-tts when used up. Never per-line Gemini calls.
- Minimal changes. 3 live pipelines. Test first.
- Docs (state/handoff): terse. Work: professional.

## Tests (Windows, PowerShell)
```
$env:PYTHONUTF8='1'
python -m pytest -q -m "not slow"
```
Local-only fails = no `python3` / `ffprobe` / ffmpeg. CI (ubuntu) = truth. Push -> check `Checks`/`CI` run.

## Useful Actions
| what | command |
|---|---|
| test video, no posting | `gh workflow run make-video.yml -R DioEnterRight/shorts-bot -f test=true` |
| post like the timer (only a due slot; cover for a dead cron) | `gh workflow run post-video.yml -R DioEnterRight/<shorts-bot or roblox-stories-bot> -f scheduled=true` (FFD Post has no `scheduled`: a run posts NOW) |
| make like the cron (gate decides, real) | `gh workflow run make-video.yml -R DioEnterRight/<repo> -f chain=true -f test=false` |
| cron alive? | `gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=5&event=schedule" --jq '.workflow_runs[]\|.created_at'` |
| real voice check (2 Gemini requests) | `gh workflow run tts-ab.yml -R DioEnterRight/shorts-bot -f voice_check=true` |
| voice lineup | `gh workflow run tts-ab.yml -R DioEnterRight/shorts-bot -f lineup="Puck,Charon"` |
| run status | `gh run list -R DioEnterRight/<repo> -L 10` |
| failed log | `gh run view <id> -R DioEnterRight/<repo> --log-failed` |
| PRs | `gh pr list -R DioEnterRight/<repo>` |

## Cloud container notes
- Kit stills here: `npm ci` in the kit's code/, then point Remotion at the preinstalled shell:
  `D=node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3; mkdir -p $D/linux64; ln -s /opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64 $D/linux64/; echo 158.0.8127.2-remotion-v3 > $D/VERSION`
  `VIDEO=<id> npx remotion still src/index.ts Preview out.png --frame=N --gl=swangle`. Test videos: tests/test_kit.py `_timeline` + `planc.compile_plan` -> src/videos/zz_* (gitignored).
- toon2d tests need `apt-get install -y libegl1 libgl1`. Kokoro: `python -m pipeline.fetch_models`.
- Auto mode denied Claude's Post/Make dispatches on 12-03 (a loop and a single scheduled Post). Try again when needed; if denied, log + move on.
- Also blocked here: Actions artifact zip downloads (Azure blob host), actions/permissions API. Use job logs as proof.
- Blocked hosts here: kenney.nl, quaternius.com, githubstatus.com, speech.platform.bing.com (edge-tts), remotion.media.

## Code graph
`python -m graphify update .` in shorts-bot -> `graphify-out/` (gitignored). Query: `python -m graphify query "<q>"`.

## Dead GitHub timer
- Since 12-02 16:45-16:51 UTC no scheduled runs on all 3 repos (GitHub side). Check: `gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=1&event=schedule" --jq '.workflow_runs[0].created_at'`.
- While dead: Claude runs Make (`chain=true test=false`) + Post (`scheduled=true`) itself (Useful Actions above). API calls +
  cron-job.org stand-in: MANUAL_RUNS.md.

## Needs the owner's accounts (Claude can't reach) — status only
- FlatFrameDocs Instagram Page token expired -> FFD Instagram posts fail; 3 FFD videos wait. Saved via `tools/add_tokens.py`.
- A fine-grained GitHub token is needed for any outside timer (cron-job.org).
- claude-mem lives on the owner's PC (`npx claude-mem install --setup browser`).
