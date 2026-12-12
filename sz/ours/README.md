# sz/ours — our work on the Segment Zero engine

Everything Cons & Coins builds on the pack lives here; `sz/pack/` stays as shipped (see `sz/SOURCE.md`).

- `setup_ws.sh` — builds the channel workspace `sz/ws/` from `sz/pack/` the way `sz-setup` does (npm deps,
  `install-engine.mjs --font`); used on the PC and in CI.
- `ci/` — CI helpers (the headless Chrome wrapper for GPU-less runners).

Rules: drive the engine (`render.mjs`, the rig, the light, the post chain); never rebuild or "simplify" a copy of
them. A new set, prop or costume starts as a copy of the closest pack module in the same style. Every motion is a
pure function of time `t`.
