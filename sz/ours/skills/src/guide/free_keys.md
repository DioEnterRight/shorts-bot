<!-- only:free -->
# Free keys: more keys, faster video

A whole video asks the free models many times. One key's free quota can end in the middle. That is no harm: **nothing is lost, the video goes on from the last finished step.** More keys from different providers = fewer days.

Read on 28 December 2026. Free limits change often: your own limits page counts, not this table. "Not official" = told by users. Seen on 29 December 2026 with real keys: Google (Flash-Lite at once; the big Flash models were overloaded at 2 PM India time and said "try later"), OpenRouter (a long text in 93 seconds), Groq, NVIDIA (slow) and OVH answer. One Google key gave 21 answers of its big Flash models together (3.8, 3.7, 3.6, 3 and "latest") before they were used up for the day. Script, voice and camera plan of one Hindi short took 17 answers of all models and 28 minutes; the pictures come after that, so count on two days or more with one Google key.

| order | provider | free per day | a minute | reads pictures | new quota (India) | days for one video (counted, not measured) |
|---|---|---|---|---|---|---|
| 1 | Google AI Studio | Flash-Lite about 500 calls, the big Flash about 20 (not official) | 15 | yes | 1:30 PM | about 1 |
| 2 | Cloudflare Workers AI | 10,000 "neurons" (official) | not known to us | yes (Gemma 4) | 5:30 AM | about 2 to 3 |
| 3 | OpenRouter, only names that end in `:free` | 50 calls | 20 | some | 5:30 AM | about 3 to 4 |
| 4 | Z.ai, only `glm-4.7-flash` and `glm-4.6v-flash` | not stated | not stated | yes (4.6v) | not stated | not known |
| - | OVHcloud, **needs no key** | no daily limit named | 2 | yes (Qwen3.8-27B) | - | about 1, slow |

Good to know:
- Google may learn from what you send with a free key, and OpenRouter's free models may too. Send nothing private. Cloudflare says it does not.
- Groq: only small pieces a minute, too small for our long questions; good for short ones only.
- NVIDIA's free access is a trial, its terms do not allow real production. We do not count on it.

## Make the keys (you do it yourself, no money, no card)
Read the terms yourself before you agree. Add no billing anywhere. Never paste a key into a chat or a file.

**Google AI Studio** (18 years or older)
1. Open https://aistudio.google.com and sign in.
2. "Get API key", then "Create API key". Do not click "Set up billing".
3. Copy the key. The page "Rate limits" there shows your real daily numbers.

**Cloudflare**
1. Open https://dash.cloudflare.com/sign-up, take the free plan, confirm your e-mail.
2. Open "Workers AI", then "REST API", make a Workers AI token.
3. Copy the token and the "Account ID". Together they are one key: `accountid:token`.

**OpenRouter**
1. Open https://openrouter.ai and sign up.
2. Open https://openrouter.ai/settings/keys, make a key, copy it. Buy no credits.

**Z.ai**
1. Open https://z.ai/model-api and sign up. Whether an Indian phone number works is not known to us.
2. Make a key on the API keys page. Add no money. Your limits: https://z.ai/manage-apikey/rate-limits

## Where the keys go
On GitHub: your repository, "Settings", "Secrets and variables", "Actions", "New repository secret", name `FREE_KEYS`, value one line (your own keys between the quotes):

`[{"platform":"google","key":"..."},{"platform":"cloudflare","key":"accountid:token"},{"platform":"openrouter","key":"..."},{"platform":"zhipu","key":"..."}]`

The program asks each provider itself which free models it has today, so a new model is used at once and an old one is no harm. It knows these names: google, cloudflare, openrouter, zhipu (= Z.ai), groq, cerebras, mistral, nvidia, ovh. With OpenRouter it uses only names that end in `:free`. OVHcloud is asked too, without a key.

Leave out what you do not have. Nobody can read a secret again after you saved it, you can only write a new one.

## The quota ended in the middle of a video
Do nothing. Or add one more provider. Do not begin the video anew: the finished steps count. "Per minute" in a message = wait a minute. "Per day" = it goes on after the time in the table.
<!-- /only -->
