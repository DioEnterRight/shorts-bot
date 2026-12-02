# INSTRUCTIONS — how to work here. Local only. Short.

## New session: paste this
```
Read C:\Users\Asus\shorts-bot\INSTRUCTIONS.md, STATE_NOW.md, LEDGER.md, HANDOFF.md. Then do the top open loop in STATE_NOW.md.
```

## Cloud session (moved 2026-12-03)
- This session runs on branch `claude-state` of shorts-bot = main + these state files + `session-files/clips/`
  (voice clips) + user skills copied into `.claude/skills/` + project hook.
- Code changes for the pipelines: `git switch main`, `git pull --rebase`, change, test, commit, push main.
  Never merge claude-state into main (state files + extra skills stay off main).
- State files: update on claude-state, commit, push claude-state.
- Other repos: `gh repo clone DioEnterRight/FlatFrameDocs` / `DioEnterRight/roblox-stories-bot` (public).
- Plugins on this branch (`.claude/settings.json`, project scope, loaded by cloud sessions on claude-state): watch@claude-video
  (bradautomates/claude-video), emil@emilkowalski (emilkowalski/skills, incl. apple-design), founder-skill@founder-skill
  (Jakeschincariol/founder-skill), unslop-design@unslop (marcosnovo/unslop-design), marketing-skills@marketingskills
  (coreyhaines31/marketingskills), ui-ux-pro-max@ui-ux-pro-max-skill (nextlevelbuilder/ui-ux-pro-max-skill). Never on main
  (the bots run `claude` there). Hooks: watch = setup check at start; unslop = local UI-slop scan after edits (UNSLOP_HOOK=off).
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
- Claude pushes itself. Always `git pull --rebase` before push. Never commit data/ or these .md state files.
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
| post like the timer (only a due slot; cover for a dead cron) | `gh workflow run post-video.yml -R DioEnterRight/<shorts-bot or roblox-stories-bot> -f scheduled=true` |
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
- Auto mode blocks Claude from dispatching Post/Make loops by itself (posting). Ask the user first.
- Blocked hosts here: kenney.nl, quaternius.com, githubstatus.com, speech.platform.bing.com (edge-tts), remotion.media.

## Code graph
`python -m graphify update .` in shorts-bot -> `graphify-out/` (gitignored). Query: `python -m graphify query "<q>"`.

## Your manual jobs (only you can)
- FlatFrameDocs IG token: Graph API Explorer -> long-lived -> Page token "Expires: Never" -> `python tools/add_tokens.py` in C:\Users\Asus\FlatFrameDocs.
- Post the 3 waiting FlatFrameDocs videos by hand.
- claude-mem setup: `npx claude-mem install --setup browser`.
