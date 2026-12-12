# sz/ — source of the Segment Zero style pack

| | |
|---|---|
| Product | Coded Shorts – Segment Zero style skill pack (codedshorts.com) |
| Edition | **Public edition** (bought by the channel owner for public use) |
| Version | 1.2.0 (`pack/plugin/.claude-plugin/plugin.json`, `pack/plugin/skills/sz-visual/engine/VERSION`) |
| Shipped as | `segment-zero-style-1.2.0-public.zip`, sha256 `2b688f4f30ddb2009854a89cfc99647ec2f91f9670353496e0d48bd38e89af8a`, 460 files |
| Added | 2026-12-12 |

The public edition ships without the private edition's one-person `LICENSE.md`; its README and `CATALOG.md` say the
included characters, worlds and props can be used as they are or adapted in video projects.

## Layout

- `pack/` — the zip's `segment-zero-style/` folder **as shipped, never edited** (`.gitattributes`: `sz/pack/** -text`,
  so git keeps every byte). The engine's `install-engine.mjs --extras` compares file hashes against
  `engine-history.json`, so a changed byte would break pack updates.
- `ours/` — everything we build on the engine (setup scripts, CI helpers, modules, films). New things are a copy of
  the closest pack module in the same style; the renderer, post chain, light setup, character rig and ink outline are
  driven, never rebuilt.
- `ws/` — the channel workspace from `sz-setup` (`package.json` + lock tracked; `engine/`, `tools/`, `look_pack/`,
  `node_modules/`, renders and `qc/` are regenerated from `pack/` and stay untracked).

## Rules

- Never use the SEGMENT ZERO name or logo for the channel (Cons & Coins keeps its own name, end card and signature).
- Updating: unzip the new edition, replace `pack/` with its `segment-zero-style/` folder, commit by name, then run
  `install-engine.mjs --extras` in `ws/` (never `--update`).
