# Optional advanced module: upload through the YouTube Data API

Only if the user chose auto-upload in setup and wants it now. It saves a few minutes per video; it costs a one-time setup of about 30–60 minutes that the **user** does in their own Google account.

## What the user does (Claude explains, the user clicks)

1. Google Cloud Console → create a project (their own; never share one between people).
2. Enable **YouTube Data API v3**.
3. OAuth consent screen: type External, app name of their choice, their own email; add their Google account as a test user; scope `https://www.googleapis.com/auth/youtube.upload` (add `youtube` only if they also want Claude to set thumbnails or playlists).
4. Credentials → Create OAuth client ID → **Desktop app** → download the JSON as `secrets/client_secret.json` in the workspace. This file and the token created later are secrets: add `secrets/` to `.gitignore`, never paste them into chat, never upload them anywhere.
5. Accepting Google's terms and any verification steps is the user's job.

## What Claude writes (`tools/upload.py`, once)

- Python with `google-api-python-client`, `google-auth-oauthlib` in the venv.
- First run opens the browser for the user to sign in and approve (installed-app flow, local loopback redirect); the refresh token is stored in `secrets/token.json`.
- `videos.insert` with `part=snippet,status`, a resumable upload of `out/final.mp4`, snippet from `UPLOAD.md` (title, description, tags, categoryId, defaultLanguage), status `privacyStatus: "private"` and, when the user chose a schedule, `publishAt` (ISO 8601, UTC) and `selfDeclaredMadeForKids` as answered. Then `thumbnails.set` if the channel is allowed custom thumbnails.
- Prints the video id and Studio link; writes them into `UPLOAD.md`.
- **Always uploads as private or scheduled.** Making a video public is a separate, explicit decision of the user (in Studio or with a confirmed command).

## Limits and rules to verify on the user's project

- **Unverified projects:** for years, uploads from API projects that had not passed YouTube's audit were locked to private. That rule reportedly ended on 2026-11-02. **Verify on the user's project:** upload a short test video as private, then check in Studio whether it can be set to public or scheduled. If it stays locked, use the default upload path and note it in `CHANNEL.md`.
- **Quota:** the default daily quota allows only a handful of uploads per day (an upload costs a large block of units). Check the current numbers in the Cloud Console.
- The altered/synthetic content question may not be settable through the API; check after upload in Studio and set it there if needed.

## If anything fails

Fall back to the default path (`upload.md`). Never retry an upload in a loop: a failed resumable upload is resumed, not restarted, and repeated inserts create duplicate videos.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
