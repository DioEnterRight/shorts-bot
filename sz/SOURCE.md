# sz/: where the style pack comes from

| | |
|---|---|
| Pack | ORG 2.5D skill pack, `outrichguy-style` 1.2.0 (engine `1.2.0-org.1` in `engine-history.json`) |
| Shipped as | `ORG-2.5DSKILL.zip`, sha256 `73e7679f7ab60e1c0ec44f8ce5c35d13ac16fea6f70e154bfadefd801a618f8d`, 483 files |
| Terms | `pack/LICENSE.txt` and `pack/CREDITS.txt`, as shipped |
| Swapped in | 25 December 2026; what stood here before is in the git history of this file |

## Layout

- `pack/`: the zip's `outrichguy-style/` folder as shipped (`.gitattributes`: `sz/pack/** -text`, so git keeps every byte). One line differs: `org-setup/scripts/doctor.mjs`
  looks for the guide file under its present name only. The engine's `install-engine.mjs --extras` compares file hashes against `engine-history.json`: never edit an engine file.
- `ours/`: everything we build on the engine (setup scripts, CI helpers, modules, films). New things are a copy of the closest pack module in the same style; the renderer, post
  chain, light setup, character rig and ink outline are driven, never rebuilt.
- `ws/`: the channel workspace from `org-setup` (`package.json` and lock tracked; `engine/`, `tools/`, `look_pack/`, `node_modules/`, renders and `qc/` are made from `pack/`, untracked).

## Rules

- The channel (Cons & Coins) keeps its own name, end card and signature.
- The page's global is `window.ORG` ({ ctx, api, L }).
- Updating: unzip the new edition, replace `pack/` with its `outrichguy-style/` folder, commit by name, then run `install-engine.mjs --extras` in `ws/` (never `--update`).
