# Manual runs while GitHub's timer is down (shorts-bot, roblox-stories-bot, FlatFrameDocs)
Reference. Claude starts these runs itself (gh / API calls below); the phone steps are just the same thing by hand.

**Since 2026-12-03 each repo runs its own stand-in timer: `.github/workflows/ticker.yml` + `tools/ticker.py`.** It starts
Make (chain) and Post (scheduled) at their cron times whenever GitHub's cron did not, and starts nothing while the cron
works. It keeps one free runner busy per repo and re-queues itself every ~5.75 h. Is it alive:
`gh run list -R DioEnterRight/<repo> -w ticker.yml -L 3`. Start it: `gh workflow run ticker.yml -R DioEnterRight/<repo>`.
Stop it: `gh workflow disable ticker.yml -R DioEnterRight/<repo>`, then cancel its running + pending runs. Section B
below is then only a backup.

All 6 Make/Post workflows have `workflow_dispatch` (a "Run workflow" button). Checked on main 2026-12-03.

| repo | Make inputs | Post inputs |
|---|---|---|
| shorts-bot | test (default ON), language, chain | scheduled |
| roblox-stories-bot | test (default ON), language, chain | scheduled |
| FlatFrameDocs | test (default ON), force, chain | scheduled |

What the boxes do:
- Make, `test` ticked = sample video only, nothing queued. Untick it for a real video.
- Make, `chain` ticked = timer-like: makes a video only if the next slots need one.
  `chain` unticked (and test unticked) = always makes 1 real video now.
- Post, `scheduled` ticked = timer-like: posts only if a schedule slot is due (an already-posted slot is skipped).
  `scheduled` unticked = posts the oldest ready video right now.

## A. From your phone: 1 Make + 1 Post

1. Open the phone browser, logged in to GitHub (the browser is the sure way; use "Desktop site" if a button is missing).
2. Make: open `https://github.com/DioEnterRight/shorts-bot/actions/workflows/make-video.yml`
   - Tap **Run workflow** (right side, above the run list).
   - Branch: `main`. **Untick** "Test mode". Language: `auto`. Leave "chain" unticked (= 1 real video now).
   - Tap the green **Run workflow**. Wait for the green tick (shorts-bot kit video: about 45-60 min).
3. Post: open `https://github.com/DioEnterRight/shorts-bot/actions/workflows/post-video.yml`
   - Tap **Run workflow**, branch `main`.
   - Tick **scheduled** to follow the schedule (posts only if a slot is due), or leave it unticked to post now.
   - Tap the green **Run workflow**.
4. Other repos: same pages, swap `shorts-bot` for `roblox-stories-bot` or `FlatFrameDocs` in the URL.

## B. Free external cron (cron-job.org) — backup only, NOT set up (the ticker covers it)

1. Token (GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate):
   - Resource owner `DioEnterRight`; Repository access: Only select > the 3 repos.
   - Repository permissions: **Actions: Read and write** (Metadata read is added automatically). Nothing else.
   - Expiry: e.g. 90 days (renew before it ends). Copy it; keep it only in cron-job.org, never in a repo or chat.
2. cron-job.org: free account > **Create cronjob** for each row below:
   - URL from the table, schedule = "Custom" with the minutes shown, every hour, every day.
   - Advanced: Request method **POST**; headers:
     `Authorization: Bearer <TOKEN>` / `Accept: application/vnd.github+json` / `X-GitHub-Api-Version: 2022-11-28` /
     `Content-Type: application/json`; request body from the table.
   - Success = HTTP **204**. Turn on "notify me on failure".

| job | minutes | URL | body |
|---|---|---|---|
| shorts-bot Make | 13 | `https://api.github.com/repos/DioEnterRight/shorts-bot/actions/workflows/make-video.yml/dispatches` | `{"ref":"main","inputs":{"test":"false","chain":"true"}}` |
| shorts-bot Post | 7, 37 | `https://api.github.com/repos/DioEnterRight/shorts-bot/actions/workflows/post-video.yml/dispatches` | `{"ref":"main","inputs":{"scheduled":"true"}}` |
| roblox Make | 17 | `https://api.github.com/repos/DioEnterRight/roblox-stories-bot/actions/workflows/make-video.yml/dispatches` | `{"ref":"main","inputs":{"test":"false","chain":"true"}}` |
| roblox Post | 7, 37 | `https://api.github.com/repos/DioEnterRight/roblox-stories-bot/actions/workflows/post-video.yml/dispatches` | `{"ref":"main","inputs":{"scheduled":"true"}}` |
| FFD Make | 17 | `https://api.github.com/repos/DioEnterRight/FlatFrameDocs/actions/workflows/make-video.yml/dispatches` | `{"ref":"main","inputs":{"test":"false","chain":"true"}}` |
| FFD Post | 7, 37 | `https://api.github.com/repos/DioEnterRight/FlatFrameDocs/actions/workflows/post-video.yml/dispatches` | `{"ref":"main","inputs":{"scheduled":"true"}}` |

Exact call to test once from a computer (prints nothing on success; HTTP 204):
```
curl -sS -o /dev/null -w "%{http_code}\n" -X POST \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  https://api.github.com/repos/DioEnterRight/shorts-bot/actions/workflows/post-video.yml/dispatches \
  -d '{"ref":"main","inputs":{"scheduled":"true"}}'
```

Notes:
- When GitHub's own timer comes back, both will fire. Safe (Make gate and Post slot check skip work already done) but it
  doubles idle runs: pause the cron-job.org jobs then.
- Anyone holding the token can start these workflows (including an immediate Post): Actions-only, 3 repos, with an expiry.
- Public repos: Actions minutes are free.
