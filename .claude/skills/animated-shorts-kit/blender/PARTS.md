# Moving parts, interiors, animation (owner rule 2026-12-06)

Every model is real, not a facade:
- **Inside**: a building has a real interior behind real openings (lined walls, floor, ceiling, furniture, a lamp).
  A vehicle with doors or hatches has a cabin behind them (seats, dashboard / controls). A safe has a shelf inside.
- **Parts**: every part a real object can move is a separate node: doors, lids, hatches, shutters, drawers, flaps,
  barrier arms, signal arms, gates, windows that open.
- **Animation**: every model moves the way the real thing moves: wheels and tracks roll when it drives, a turret yaws
  and a barrel pitches when it aims, propellers and rotors spin, doors swing.

## Real-object checklist per family (5th prompt, 2026-12-11)

| family | parts every model of that kind gets | inside |
|---|---|---|
| rail | wheels (spin, group wheel) incl. drivers + pony truck; side rods ride the crank (nested counter-spin, see gen_rail.py); bogies (turn); couplers (turn); doors (hinge); coach lower sashes (slide); cab regulator + reverser (turn), fire door, smokebox door, bell; tender filler + tool box lids | cab backhead + gauges + seats; coach saloon (benches, runner, lamps, stove) |
| air | props / rotors (spin, group prop / rotor, value = turns); wheels (spin, group wheel); ailerons, elevator, rudder (turn, cut from the wing at a hinge station); canopy / doors / hatches (hinge or slide) | cockpit seat + stick + panel; cabin seats behind doors |
| sea | oars (turn, nested lift), rudder (turn), props (spin), hatches (hinge), turrets + barrels (turn) | cabin / wheelhouse behind its door |
| street / things | the part that moves on the real thing: drawers (slide), lids / doors / flaps (hinge), knobs, levers, dials (turn), wheels (spin), screens (hinge) | a shelf, a drawer box, a cabinet back behind every door |

A helper that makes its own `lib.Bm()` may run inside a part block: `Bm.obj()` there tags the object with the block
(lib.py), so `lib.driver_wheel`, `car_wheel` etc. can be wrapped as they are. `bench/posecam.sh` renders a GLB posed
per entry from one fixed camera (rods, props, rudders, sashes judged in place); `REMOTION_LINEUP_PERSON=<cast id>` puts
a character beside the model in `posestrip.sh` (mini scene: real size next to a person).

gen_things.py (spec language): `Part(name, parts, pivot, axis, kind, lo, hi, group, radius)` wraps spec parts into a
part block; pivot/axis follow the enclosing `G()` frame (a mirrored frame flips the turn sense), the fit scale reaches
pivots, radii and slide lengths, and a kind with parts is rebuilt per palette (export re-parents part nodes). The
macros carry their parts: `tyre` / `spoked` = spin 'wheel'; `door(...)` = hinge 'door' about its hinge edge on the
front face (recess=True puts a dark opening plate on a solid carcass); `drawer(...)` = slide 'drawer' with a drawer
box behind the front (recess=False in a hollow carcass); `shell(...)` = an open-fronted carcass to put contents in.
A door or drawer box must never sweep through a solid body: hollow the carcass (`shell`) or open the rail it passes.

## How a generator makes a part (blender/lib.py)

```python
with lib.part("door", kind="hinge", pivot=(x, y, z), axis=(0, 0, 1), lo=0, hi=95):
    ...  # everything built here (lib primitives, bpy.ops objects, Bm/K builder calls) is the door node
```

| kind  | value the plan gives                        | what the kit does                                   | typical parts |
|-------|---------------------------------------------|-----------------------------------------------------|---------------|
| spin  | `drive` metres (group `wheel`) or turns     | angle = drive / radius + turns x 2 pi about axis    | wheels (radius = rolling radius), propellers, rotors, fans, clock hands, pedals |
| track | `drive` metres                              | morph 'roll' = frac(drive / pitch)                  | tank tracks, conveyor belts, bicycle chain |
| hinge | 0 closed .. 1 open; no value = as built     | angle = lo + v (hi - lo) degrees about axis         | doors, lids, hatches, shutters, bonnet, boot, gates, flaps, window casements |
| turn  | degrees, clamped lo..hi                     | angle = v about axis                                | turret yaw, barrel / gun pitch, steering, signal arm, barrier arm, crane jib |
| slide | 0 .. 1                                      | offset = v x hi metres along axis                   | drawers, sliding doors, rolling shutters, sash windows, bus doors, hangar doors |

- Coordinates are the generator's Blender ones (Z up). **Vehicles face +X** (front). `drive` moves the model along +X.
- `axis` = the direction a POSITIVE value turns about (right-hand rule) or slides along:
  wheel rolling forward = `(0, 1, 0)`; turret yaw left = `(0, 0, 1)`; barrel pitch UP = `(0, -1, 0)`;
  a door hinged on its -X edge opening toward +Y = `(0, 0, 1)` with hi > 0. Check every sign in a pose strip.
- **0 is closed, 1 is open, and a part with no pose stays as built.** Range the hinge so `lo` is the closed angle and
  `hi` the open one, measured from the built pose: a part built closed has `lo=0, hi=95`; a part built OPEN (shutters
  folded back on the wall, a door left ajar) has `lo` = the swing that closes it and `hi=0` (shutter `lo=-180, hi=0`,
  sentry door `lo=90, hi=0`). The plan compiler starts its keys at the rest value `-lo / (hi - lo)` (plan.py `_rest`).
- `pivot` = the hinge line / axle / turret ring centre. Omit it for spinners: the part's bounding-box centre is used.
- Nest blocks for chains: a `barrel` block inside the `turret` block turns with the turret. `parent="turret"` also works.
- `group` defaults to the name before `_` and digits (`wheel_l3` -> `wheel`, `door_back` -> `door`). The plan can address
  a part by name or by group (`{"door": 1}` opens every door). Wheels MUST be group `wheel` (they follow `drive`).
- Name parts plainly: `door`, `door_back`, `hatch_driver`, `lid`, `drawer_1`, `shutter`, `bonnet`, `boot`, `wheel_fl`,
  `steer_fl` (a turn part holding a wheel), `prop`, `rotor`, `rotor_tail`, `turret`, `barrel`, `arm`, `gate`, `flap`.
- Tracks: build the loop twice (same calls, second one every link shifted one pattern period along the drive direction)
  and `lib.shape_from(base, shifted, "roll")` inside a `kind="track"` block (see gen_military.py `track_part`).
- `lib.join` keeps part geometry out of the body; `lib.export` writes the body as the root node, parts as children with
  their origin on the pivot, glTF extras `kit_kind kit_group kit_axis kit_lo kit_hi kit_radius kit_pitch`, and adds
  `parts` to the catalog line. Size, floor origin and tris are measured over body + parts.

## Interiors (gen_buildings.py)

`room_shell(k, x0, x1, y0, y1, z0, z1, holes, plaster, floor, ceiling, rnd, boards)` lines a room behind the outer walls
with the same openings, a plank floor and a ceiling; `furnish_home(...)` fills a home. Write a `furnish_<use>` per
building type (shop counter + shelves + goods, town hall desks + benches, barracks bunks + lockers, station waiting
benches + ticket window, hangar workbench + tools + parts, tower stair + table + radio, sentry box stool + phone).
Never leave a dark core box behind a door or window that can open. Interior lamps glow only in `lit` variants.

## Check before you hand back

1. `bash hb.sh gen_<family>.py` (headless) - no errors; every variant exports.
2. `python blender/qa.py <family>` PASS (size within 15 %, tri/KB caps).
3. `python blender/parts_check.py <family>` PASS (every node valid; vehicles roll, buildings open).
4. A pose strip per kind of model (posestrip.sh): drive / aim / open over frames, signs checked by eye.
5. Do NOT run register.py (index.json and ASSETS.json are shared); no new ids in a parts pass.

## Kit side (code/src/engine/kits/models/Model.tsx)

`<Model m={{name, p, ry, s, pose}} f={f} />`; `pose` keys = part name, group or `drive`; values = a number or
keyframes `[[set frame, value], ...]` (eased, held outside the keys). Places: `{"el": "model", ..., "pose": {"door": 1}}`.
Plans: props `act` (references/09_PLAN_FORMAT.md) compile to pose keyframes.
