#!/usr/bin/env python3
"""ENGINE tool: a JSON shot plan -> the story files of one video (stage.ts, takes.ts, set.tsx, solids.ts, look.ts).
usage: python3 plan.py <plan.json> <src/videos/<id>>        (timeline.ts must already be there: see timeline.py)
  -> prints PROBLEMS (must be fixed) and WARNINGS (kit rules a good plan follows); writes the files when there are no problems.

The plan is the director's shot list in data form (references/09_PLAN_FORMAT.md), so any model can write a video without
writing code. It compiles 1:1 onto the kit's own API: people = PersonP + seq(), camera = continuous TAKES of K() keys
(03_CAMERA_GRAMMAR), sets = kits/grocery + kits/downtown + KayKit models. The kit's gates (06_CHECKS) still decide."""

import json
import math
import os
import pathlib
import re
import sys
import unicodedata

CODE = pathlib.Path(__file__).resolve().parents[3]  # .../code
SKILL = CODE.parent  # .../animated-shorts-kit
ENGINE = CODE / 'src' / 'engine'

SIZES = ['ECU', 'CU', 'MCU', 'MS', 'FS', 'WS', 'EWS']
MOVES = ['arc', 'pullpush', 'pan', 'dolly', 'whip']
SFX = ['whoosh', 'pop', 'thud', 'tick', 'shutter', 'scribble', 'boom', 'ding', 'paper', 'step', 'sting']
# stage slots, in metres relative to the spot: x = to the right of frame, z = toward the camera
SLOTS = {
    'center': (0, 0),
    'left': (-1.1, 0),
    'right': (1.1, 0),
    'far_left': (-2.2, 0),
    'far_right': (2.2, 0),
    'back': (0, -1.0),
    'back_left': (-0.75, -1.0),
    'back_right': (0.75, -1.0),
    'front_left': (-0.8, 0.9),
    'front_right': (0.8, 0.9),
}
MAX_PROP_HALF = 0.75  # a prop bigger than this (half width, m) only fits a back slot
PACK_SCALE = {
    'city': 3.3,
    'furniture': 0.45,
    'restaurant': 0.45,
    'dungeon': 0.33,
    'graveyard': 1.3,
    'pirate': 0.7,
    'blend': 1.0,  # the Blender library (skill blender/), already kit metres; keep equal to Model.tsx PACK_SCALE
    'thing': 1.0,
}  # = engine/kits/models/Model.tsx (+ parametric things)


def _union(path, name):
    """string-union members of `export type <name> = 'a' | 'b' ...` in a TS file (the engine stays the single source)"""
    src = (ENGINE / path).read_text(encoding='utf-8')
    m = re.search(r'export type ' + name + r' = (.*?);', src, re.DOTALL)
    return re.findall(r"'(\w+)'", m.group(1))


ACTS = _union('chars/rig3d.tsx', 'Act3')
WHO = _union('chars/charparts.ts', 'Who')
EXPR = _union('chars/face3d.ts', 'Expr3')
SPOTS = {k: v for k, v in json.loads((SKILL / 'library' / 'environments' / 'spots.json').read_text()).items() if not k.startswith('_')}
TOWN_SPOTS = set(SPOTS)
# data-driven places (kits/places): Indian sets for the Hindi skill, pier / sea / night streets... for the English skill
PLACES = {k: v for k, v in json.loads((SKILL / 'library' / 'environments' / 'places.json').read_text(encoding='utf-8')).items() if not k.startswith('_')}
SPOTS.update({k: {'p': v['p'], 'az': v['az'], 'max': v['max'], 'what': v['what']} for k, v in PLACES.items()})
WHERE = json.loads((SKILL / 'library' / 'environments' / 'where.json').read_text(encoding='utf-8'))
for _e in WHERE['places']:
    for _w in ('en', 'hi'):
        _bad = [s for s in _e[_w] if s not in SPOTS]
        if _bad:
            raise ValueError(f'where.json: {_e["words"][0]!r} names unknown spots {_bad}')
    if _e.get('out') and _e['out'] not in SPOTS:
        raise ValueError(f'where.json: {_e["words"][0]!r} out spot {_e["out"]!r} is unknown')
THINGS = {k: v for k, v in json.loads((SKILL / 'library' / 'environments' / 'things.json').read_text()).items() if not k.startswith('_')}
WEATHERS = ('snow', 'rain', 'none')  # beat `weather`: from this beat on, at outdoor spots ('none' stops it)


def outdoor(spot):
    """weather falls here: a place not marked indoor, or a downtown spot wider than FS (the interiors stop at FS / MS)"""
    if spot in PLACES:
        return not PLACES[spot].get('indoor')
    return spot in SPOTS and SPOTS[spot]['max'] in ('WS', 'EWS')


TOP_DOWN = 80  # a key that frames props only may look down to 80 degrees (desk, bowl, grave inserts); people stay <= 45


def max_height(on):
    """steepest camera height for a key framing `on` (cards are upright drawings: from above they would flatten)"""
    return TOP_DOWN if on and all(str(s).startswith('prop:') for s in on) else 45


TODS = [
    'day',
    'golden',
    'workshop',
    'indoor',
    'dusk',
    'sunset',
    'night',
    'festive_night',
    'interior',
    'storm',
    'neon_night',
    'candle',
    'snow_day',
    'moon_snow',
    'tech_white',
    'fire',
    'space',
]  # reel rigs (14_REEL_LOOK §3)
# building parts are the sets' job, not props: as props they float as slabs (a lone wall, a window, a road tile)
MAX_MODEL_SCENES = 2  # one model in at most 2 scenes: the same crate in every shot reads as lazy
NOT_PROPS = re.compile(r'/(wall|floor|road|base|building|pillar|door|stairs|rubble|extractorhood|towelrail|kitchencounter|kitchencabinet)')
MODEL_INDEX = {k: v for k, v in json.loads((CODE / 'public' / 'models' / 'index.json').read_text()).items() if not NOT_PROPS.search(k)}


def _model_sizes():
    out, pack = {}, None
    for line in (CODE / 'public' / 'models' / 'CATALOG.md').read_text().splitlines():
        m = re.match(r'## (\w+)', line)
        if m:
            pack = m.group(1)
            continue
        if pack and line.strip() and not line.startswith('#'):
            for name, w, h, d in re.findall(r'(\w+) ([\d.]+)x([\d.]+)x([\d.]+)', line):
                out[f'{pack}/{name}'] = (float(w), float(h), float(d))
    return out


MODEL_SIZE = _model_sizes()
# parametric things (kits/places/things.tsx) are props named 'thing/<kind>' with a colour and a short Roman label
MODEL_INDEX.update({f'thing/{k}': k for k in THINGS})
# the Blender library (skill blender/ -> library/assets/ASSETS.json): words + tags per 'blend/<id>' model
_AF = SKILL / 'library' / 'assets' / 'ASSETS.json'
ASSETS = {a['name']: a for a in json.loads(_AF.read_text(encoding='utf-8'))['assets']} if _AF.exists() else {}
MODEL_SIZE.update({f'thing/{k}': tuple(v['size']) for k, v in THINGS.items()})

# ---- moving parts (blender/PARTS.md): what each model can do in a plan (props `act`) -> Model.tsx pose keyframes
PARTS = {n: a['parts'] for n, a in ASSETS.items() if a.get('parts')}
_TM = CODE / 'public' / 'models' / 'thing_models.json'  # thing kind -> its Blender variants (reel look draws the first)
for _k, _vs in json.loads(_TM.read_text(encoding='utf-8')).items() if _TM.exists() else []:
    if _vs and _vs[0] in PARTS:
        PARTS[f'thing/{_k}'] = PARTS[_vs[0]]

# ---- made models: when the library has no model for what a line names, the director may MAKE one (props `make`):
# a clamped declarative spec of primitives (no code), drawn by Model.tsx Made. Every miss is logged first (log_missing).
# Made specs are kept (KIT_MADE_DIR, + library/assets/made) and reused by name 'made/<id>' in later videos.
PACK_SCALE['made'] = 1.0
SHAPES = ('box', 'cyl', 'cone', 'sphere', 'torus', 'capsule', 'wedge')
MADE_DIRS = [SKILL / 'library' / 'assets' / 'made'] + ([pathlib.Path(os.environ['KIT_MADE_DIR'])] if os.environ.get('KIT_MADE_DIR') else [])
MADE = {}
# freedom: Claude may build richer models; a free model gets the same tools inside tighter rules (00_MASTER_SKILL §12)
MADE_LIMITS = {'claude': {'shapes': 160, 'parts': 12}, 'freellm': {'shapes': 48, 'parts': 6}}


def _director():
    return 'freellm' if os.environ.get('KIT_DIRECTOR', 'claude').startswith('free') else 'claude'


_LOGGED = set()


def log_missing(asked, then, where=''):
    """one JSON line per library miss (owner rule: record what was not found FIRST, every time). Written when
    KIT_MISSING_LOG is set (the bot: data/missing_models.jsonl; plan.py CLI: library/assets/MISSING.jsonl)."""
    path = os.environ.get('KIT_MISSING_LOG')
    key = (path, str(asked), str(then), os.environ.get('KIT_VIDEO_ID', ''))
    if not path or key in _LOGGED:  # once per miss per run (a plan is re-normalized every repair round)
        return
    _LOGGED.add(key)
    import datetime

    rec = {
        'ts': datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'video': os.environ.get('KIT_VIDEO_ID', ''),
        'by': _director(),
        'asked': str(asked)[:120],
        'then': str(then)[:120],
        'where': where,
    }
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open('a', encoding='utf-8') as fh:
        fh.write(json.dumps(rec, ensure_ascii=False) + '\n')


def _num(v, lo, hi, d):
    try:
        x = float(v)
        return min(hi, max(lo, x)) if math.isfinite(x) else d
    except (TypeError, ValueError):
        return d


def _v3(v, lo, hi, d):
    return [round(_num(x, lo, hi, dd), 3) for x, dd in zip((list(v) + [None] * 3)[:3] if isinstance(v, (list, tuple)) else [None] * 3, d)]


def _hex(c, d='#9a9a9a'):
    return c.lower() if isinstance(c, str) and re.fullmatch(r'#[0-9a-fA-F]{6}', c) else d


def made_spec(spec, fix=None, where=''):
    """clamp a director's model spec -> (clean spec, size) or (None, reason). Kit metres, Y up, floor at y = 0,
    front toward +Z (faces the camera at turn 0), drives along +X."""
    lim = MADE_LIMITS[_director()]
    if not isinstance(spec, dict):
        return None, 'make must be an object'
    mid = re.sub(r'[^a-z0-9_]', '_', str(spec.get('id') or '').lower()).strip('_')[:32]
    if not mid or not re.match(r'[a-z]', mid):
        return None, 'make needs an id like "brass_kettle"'
    shapes, parts = [], {}
    for pn, pp in list((spec.get('parts') or {}).items())[: lim['parts']]:
        pn = re.sub(r'[^a-z0-9_]', '_', str(pn).lower()).strip('_')[:20]
        if not pn or not isinstance(pp, dict) or pp.get('kind') not in ('spin', 'hinge', 'turn', 'slide'):
            continue
        ax = _v3(pp.get('axis'), -1, 1, [0, 1, 0])
        n = math.sqrt(sum(a * a for a in ax)) or 1
        parts[pn] = {
            'kind': pp['kind'],
            'pivot': _v3(pp.get('pivot'), -12, 12, [0, 0, 0]),
            'axis': [round(a / n, 4) for a in ax],
            'lo': _num(pp.get('lo'), -360, 360, 0),
            'hi': _num(pp.get('hi'), -360, 360, 90),
            'group': re.sub(r'[^a-z]', '', pn.split('_')[0]) or pn,
            'radius': _num(pp.get('radius'), 0.02, 5, 0.3),
        }
    for s in (spec.get('shapes') or [])[: lim['shapes']]:
        if not isinstance(s, dict) or s.get('s') not in SHAPES:
            continue
        q = {
            's': s['s'],
            'at': _v3(s.get('at'), -12, 12, [0, 0.5, 0]),
            'size': _v3(s.get('size'), 0.005, 12, [0.3, 0.3, 0.3]),
            'rot': _v3(s.get('rot'), -360, 360, [0, 0, 0]),
            'color': _hex(s.get('color')),
            'rough': round(_num(s.get('rough'), 0.05, 1, 0.55), 2),
            'metal': round(_num(s.get('metal'), 0, 1, 0), 2),
        }
        if s.get('glow'):
            q['glow'] = round(_num(s.get('glow'), 0, 3, 1), 2)
        if s.get('part') in parts:
            q['part'] = s['part']
        shapes.append(q)
    if len(shapes) < 3:
        return None, 'make needs at least 3 shapes (a real object has parts: body, trim, handle...)'
    if len({(q['color'], q['rough'], q['metal']) for q in shapes}) < 2:
        return None, 'make needs at least 2 materials (colour/rough/metal): never one flat colour'
    lo = [min(q['at'][i] - q['size'][i] / 2 for q in shapes) for i in range(3)]
    hi = [max(q['at'][i] + q['size'][i] / 2 for q in shapes) for i in range(3)]
    if lo[1] < -0.05:  # stand it on the floor
        for q in shapes:
            q['at'][1] = round(q['at'][1] - lo[1], 3)
        for p in parts.values():
            p['pivot'][1] = round(p['pivot'][1] - lo[1], 3)
        hi[1] -= lo[1]
        lo[1] = 0
    size = tuple(round(hi[i] - lo[i], 3) for i in range(3))
    what = str(spec.get('what') or mid.replace('_', ' '))[:120]
    words = [w for w in re.findall(r'[a-z]+', (str(spec.get('words') or '') + ' ' + mid.replace('_', ' ')).lower()) if len(w) > 2][:12]
    return {'id': mid, 'what': what, 'words': words, 'by': _director(), 'shapes': shapes, 'parts': parts}, size


def register_made(spec, size, save=True):
    """add a made model to this run's library (MODEL_INDEX, sizes, words, parts) and keep it for later videos"""
    name = 'made/' + spec['id']
    MADE[name] = spec
    MODEL_INDEX[name] = name
    MODEL_SIZE[name] = (size[0], size[1], size[2])
    ASSETS[name] = {'name': name, 'words': spec['words'], 'what': spec['what']}
    if spec['parts']:
        PARTS[name] = [{'name': k, 'kind': v['kind'], 'group': v['group'], 'range': [v['lo'], v['hi']]} for k, v in spec['parts'].items()]
    if save and os.environ.get('KIT_MADE_DIR'):
        d = pathlib.Path(os.environ['KIT_MADE_DIR'])
        d.mkdir(parents=True, exist_ok=True)
        (d / f"{spec['id']}.json").write_text(json.dumps({**spec, 'size': size}, indent=1, ensure_ascii=False), encoding='utf-8')
    return name


def load_made(d):
    """register every kept made model of a folder (the bot: data/made_models; the skill: library/assets/made)"""
    d = pathlib.Path(d)
    for f in sorted(d.glob('*.json')) if d.exists() else []:
        try:
            spec = json.loads(f.read_text(encoding='utf-8'))
            register_made(spec, tuple(spec['size']), save=False)
        except (ValueError, KeyError, TypeError):
            pass


for _d in MADE_DIRS:
    load_made(_d)


# ---- what the narration NAMES is what we see (free models add "anything anywhere"): a prop needs a word of its scene
HAND = sorted(k for k, v in THINGS.items() if v.get('hand'))  # can be held and passed hand to hand
LABELLED = {'sign', 'board'}  # in-world text the director writes
ON_FLOOR = {'bucket', 'pots', 'rangoli', 'rope', 'tarp', 'basket', 'bricks', 'drum', 'sacks', 'crates', 'pile'}
TABLE_S, TABLE_TOP = 0.75, 0.645  # a small table under small props
GENERIC = {
    'large',
    'small',
    'big',
    'decorated',
    'dirty',
    'full',
    'empty',
    'stack',
    'set',
    'single',
    'double',
    'round',
    'square',
    'tall',
    'short',
    'open',
    'closed',
    'top',
    'half',
    'side',
    'variation',
    'thing',
    'with',
    'and',
}
# a hand-over the narration states: verb + a hand item word in one line -> the beat must show it with "give"
GIVE_RE = re.compile(
    r"(?<![a-z])(gave|give|gives|giving|handed|hands|handing|hand over|passed|passes|slipped|offered|"
    r"thamaya|thamaa|thama|thamai|saunpa|saunpi|saunp|pakdaya|pakda diya|haath mein)(?![a-z])"
)


def _stem(w):
    w = w.lower()
    return w[:-2] if w.endswith('es') and len(w) > 4 else w[:-1] if w.endswith('s') and len(w) > 3 else w


STOP = {
    'with',
    'and',
    'the',
    'for',
    'from',
    'that',
    'this',
    'into',
    'onto',
    'small',
    'big',
    'colour',
    'color',
    'label',
    'place',
    'short',
    'text',
    'stand',
    'stack',
    'stacks',
    'heaped',
    'full',
    'what',
    'goods',
    'kind',
    'side',
    'front',
}


def _words_of(model):
    """the words a line uses for a prop: things.json words + the nouns of its description, else the model's name parts"""
    if model.startswith('thing/'):
        k = model[6:]
        what = {_stem(x) for x in re.findall(r'[a-z]{4,}', THINGS[k].get('what', '').lower()) if x not in STOP}
        return {_stem(w) for w in THINGS[k].get('words', [])} | {_stem(x) for x in k.split('_') if len(x) > 2} | what
    parts = {_stem(x) for x in re.split(r'[_\d]+', model.split('/')[-1].lower()) if len(x) > 2 and x not in GENERIC}
    if model in ASSETS:  # Blender library (library/assets/ASSETS.json): its words + what, like a thing
        a = ASSETS[model]
        parts |= {_stem(w) for w in a.get('words', [])} | {_stem(x) for x in re.findall(r'[a-z]{4,}', a.get('what', '').lower()) if x not in STOP}
    return parts


def _line_words(beat):
    """a line's words (stemmed); a sum of money also says 'money' (₹30,000 / $5 / 40 rupees)"""
    ws = [str(w[0]) for w in (beat.get('words') or [])]
    out = {_stem(re.sub(r"'s?$", '', norm(w))) for w in ws} - {''}
    if any(re.search(r'[₹$£€]|^rs\.?$', w.lower()) for w in ws):
        out.add('money')
    return out


def _hand_named(words):
    """the hand items a set of line words names, in HAND order"""
    return [k for k in HAND if _words_of('thing/' + k) & words]


def _label(x):
    """in-world text: Roman only (the screen-script lock), <= 18 chars"""
    t = re.sub(r'[^A-Za-z0-9 &+\-.,!%/]', '', str(x or '')).strip().upper()[:18]
    return t or None


def norm(s):
    return ''.join(c for c in s.lower() if c == "'" or unicodedata.category(c)[0] in 'LMN')


def read_timeline(vdir):
    """beats from the generated timeline.ts: [{name, start, end, words: [[w, s, e], ...]}]"""
    src = (pathlib.Path(vdir) / 'timeline.ts').read_text(encoding='utf-8')
    grab = lambda n: json.loads(re.search(r'export const ' + n + r'\b[^=]*= (.*);', src).group(1))
    words, real, end = grab('WORDS'), grab('SHOT_REAL'), float(re.search(r'END_REAL = ([\d.]+)', src).group(1))
    names = sorted(real, key=real.get)
    beats = []
    for i, n in enumerate(names):
        a, b = real[n], real[names[i + 1]] if i + 1 < len(names) else end
        beats.append({'name': n, 'start': a, 'end': b, 'words': [w for w in words if a - 0.01 <= w[1] < b - 0.01]})
    return beats


def beat_name(i):
    return f'b{i + 1:02d}'


def scenes(spots, cuts=None):
    """beat -> scene id: a new scene starts whenever the spot changes (that is a cut); with `cuts` (plan "scene_on_cut")
    a hard cut at the same spot starts a new scene too (skill videos cut between story beats in one place)"""
    out, n = [], -1
    for i, sp in enumerate(spots):
        n += i == 0 or sp != spots[i - 1] or bool(cuts and cuts[i])
        out.append(f'{sp}#{n}')
    return out


def _live(p, keys=True):
    """a prop's old-frame window in TS: from its scene's first beat to the next scene"""
    a, b = p['live']
    f0, f1 = f"S('{a}')", f"S('{b}')" if b else '1e9'
    return f'f0: {f0}, f1: {f1}' if keys else f'{f0}, {f1}'


class Plan:
    def __init__(self, plan, beats, waivers=None):
        self.plan, self.beats, self.waivers = plan, beats, waivers or []
        self.problems, self.warnings = [], []
        self.cast = {}
        self.scene = scenes([b.get('spot') for b in plan['beats']], [b.get('cut') is True for b in plan['beats']] if plan.get('scene_on_cut') else None)
        self.people_at = {}  # (scene, slot) -> prop owner: a prop stays for its scene
        self.props = []  # [{name, model, p, ry, s, size}]
        self.sfx = []  # [[seconds, name]]
        self.keyref = []  # (beat, camera key) of every emitted K(), in order
        self.keymap = {}  # take name -> [[beat, camera key], ...]: gates report keys as <take><index>
        self.held = []  # hand-overs: [{from, to, kind, t (TS old frame), live}]

    # ---------- helpers ----------
    def scene_span(self, sc):
        """[first beat name, beat name after the scene or None]: the old-frame window a scene's props exist in"""
        idx = [i for i, s in enumerate(self.scene) if s == sc]
        return [beat_name(idx[0]), beat_name(idx[-1] + 1) if idx[-1] + 1 < len(self.scene) else None]

    def bad(self, where, msg):
        self.problems.append(f'{where}: {msg}')

    def warn(self, where, msg):
        self.warnings.append(f'{where}: {msg}')

    def place(self, spot, slot):
        s = SPOTS[spot]
        x, z = SLOTS[slot]
        a = math.radians(s['az'])  # camera side; screen right = (cos a, 0, -sin a), toward camera = (sin a, 0, cos a)
        return [round(s['p'][0] + x * math.cos(a) + z * math.sin(a), 3), 0, round(s['p'][2] - x * math.sin(a) + z * math.cos(a), 3)]

    def time(self, where, t, bi, kind):
        """'start' | 'word:X' | 'word:X#2' | seconds (number) -> TS expression.
        kind 'local' = frames since the beat start (staging), 'real' = voice seconds (camera)."""
        b, name = self.beats[bi], beat_name(bi)
        if t in (None, 'start', 0):
            return '0' if kind == 'local' else f'R.{name}'
        if isinstance(t, (int, float)):
            if not 0 <= t < b['end'] - b['start']:
                self.bad(where, f'{t} s is outside this beat (it lasts {b["end"] - b["start"]:.1f} s)')
            return str(round(t * 30)) if kind == 'local' else f'R.{name} + {round(t, 2)}'
        m = re.fullmatch(r'word:(.+?)(?:#(\d+))?', str(t).strip())
        if not m:
            self.bad(where, f'time {t!r} must be "start", "word:<a word of this beat>" or seconds')
            return '0'
        w, n = m.group(1), int(m.group(2) or 1)
        hits = [x for x in b['words'] if norm(x[0]) == norm(w)]
        if len(hits) < n:
            self.bad(where, f'"{w}" is not a word of this beat (its words: {" ".join(x[0] for x in b["words"])})')
            return '0'
        if kind == 'local':
            return f"W('{name}', {json.dumps(w)})" if n == 1 else str(round((hits[n - 1][1] - b['start']) * 30))
        return f"T('{name}', {json.dumps(w)}{', ' + str(n) if n > 1 else ''})"

    def seconds(self, t, bi):
        """the same time in voice seconds (for sound cues)"""
        b = self.beats[bi]
        if t in (None, 'start', 0):
            return b['start']
        if isinstance(t, (int, float)):
            return b['start'] + t
        m = re.fullmatch(r'word:(.+?)(?:#(\d+))?', str(t).strip())
        hits = [x for x in b['words'] if m and norm(x[0]) == norm(m.group(1))]
        n = int(m.group(2) or 1) if m else 1
        return hits[n - 1][1] if len(hits) >= n else b['start']

    # ---------- passes ----------
    def check_cast(self):
        cast = self.plan.get('cast') or {}
        if not isinstance(cast, dict) or not cast:
            self.bad('cast', 'give a cast: {"role": "<character id>"}')
            return
        seen = {}
        for role, who in cast.items():
            if who not in WHO:
                self.bad(f'cast {role}', f'unknown character {who!r} (choose from: {", ".join(WHO)})')
                continue
            if who in seen:
                self.bad(f'cast {role}', f'{who} already plays {seen[who]}: every role needs its own character')
                continue
            seen[who] = role
            self.cast[role] = who

    def _act_sec(self, bi, at, where):
        """an act's time in voice seconds: 'start', seconds into the prop's beat, or 'word:X' in any beat of its scene"""
        b = self.beats[bi]
        if at in (None, 'start', 0):
            return b['start']
        if isinstance(at, (int, float)):
            return b['start'] + max(0.0, float(at))
        m = re.fullmatch(r'word:(.+?)(?:#(\d+))?', str(at).strip())
        if m:
            n = int(m.group(2) or 1)
            for j in range(bi, len(self.beats)):
                if self.scene[j] != self.scene[bi]:
                    break
                hits = [x for x in self.beats[j]['words'] if norm(x[0]) == norm(m.group(1))]
                if len(hits) >= n:
                    return hits[n - 1][1]
        self.warn(where, f'act time {at!r} is not a word of this scene: it starts with the scene')
        return b['start']

    def _pose(self, bi, acts, scale, where, model=''):
        """a prop's acts -> Model.tsx pose {key: [[set frame expr, value], ...]} + the drive range (world metres).
        A key starts from its part's rest value (as built), so a shutter built open stays open until its act."""
        t0, name = self.beats[bi]['start'], beat_name(bi)
        keys, cur, busy, path = {}, {k: _rest(model, k) for a in acts for k in [a.get('part')] if k}, {}, [0.0, 0.0]
        for a in sorted(acts, key=lambda a: self._act_sec(bi, a.get('at'), where)):
            sec = self._act_sec(bi, a.get('at'), where)
            if a['do'] == 'drive':
                ch = {'drive': (cur.get('drive', 0.0) + a['m'] / max(scale, 0.05), min(5.0, max(0.8, abs(a['m']) / 2.2)))}
            elif a['do'] == 'aim':
                ch = {'turret': (a['deg'], 1.2), 'barrel': (a['pitch'], 0.8)}
            elif a['do'] in ('open', 'close'):
                ch = {a['part']: (1.0 if a['do'] == 'open' else 0.0, 0.8)}
            elif a['do'] == 'turn':
                ch = {a['part']: (a['deg'], 1.0)}
            else:  # spin: from its time to the end of the scene at rps turns per second (spin-up over 1 s)
                end = max(self.beats[j]['end'] for j in range(len(self.beats)) if self.scene[j] == self.scene[bi])
                ch = {a['part']: (cur.get(a['part'], 0.0) + a['rps'] * max(0.5, end - sec), max(1.0, end - sec))}
            for k, (v, dur) in ch.items():
                s0 = max(sec, busy.get(k, -1e9))  # an act on a part that is still moving waits for it
                f0, f1 = round((s0 - t0) * 30), round((s0 + dur - t0) * 30)
                keys.setdefault(k, [[0, cur.get(k, 0.0)]]).extend([[f0, cur.get(k, 0.0)], [f1, round(v, 3)]])
                cur[k], busy[k] = v, s0 + dur
                if k == 'drive':
                    path = [min(path[0], v * scale), max(path[1], v * scale)]
        pose = {k: [[f"S('{name}') + {f}", v] for f, v in kv] for k, kv in keys.items()}
        return pose, path

    def check_props(self):
        """props belong to their scene (the run of beats at one spot): from its first beat to the cut away"""
        names = set()
        for bi, beat in enumerate(self.plan['beats']):
            for k, pr in enumerate(beat.get('props') or []):
                where = f'beat {bi + 1} prop {k + 1}'
                name, model, slot, spot = pr.get('name', ''), pr.get('model', ''), pr.get('at', 'back'), beat.get('spot')
                if not re.fullmatch(r'[a-z][a-z0-9_]{0,20}', name or ''):
                    self.bad(where, 'name must be a short lowercase id like "chest"')
                    continue
                if name in names:
                    self.bad(where, f'prop name {name!r} is used twice')
                    continue
                if model not in MODEL_INDEX:
                    self.bad(where, f'unknown model {model!r} (see MODELS.md)')
                    continue
                if slot not in SLOTS or spot not in SPOTS:
                    continue  # reported by the beat pass
                k_ = PACK_SCALE[model.split('/')[0]] * float(pr.get('scale', 1))
                turn, az = float(pr.get('turn', 0)), SPOTS[spot]['az']  # turn is camera-relative: 0 faces the camera
                hw, hd = _prop_extent(model, float(pr.get('scale', 1)), turn)
                lim = BACK_HALF if slot.startswith('back') else (MAX_PROP_HALF, MAX_PROP_HALF)
                if hw > lim[0] + 0.01 or hd > lim[1] + 0.01:
                    self.bad(where, f'{model} is {2 * max(hw, hd):.1f} m wide: put it in a back slot or lower its scale')
                ww, wd = _prop_extent(model, float(pr.get('scale', 1)), turn + az)
                h = MODEL_SIZE.get(model, (1, 1, 1))[1] * k_
                w, d = ww * 2, wd * 2  # world-axis footprint
                if (self.scene[bi], slot) in self.people_at:
                    self.bad(where, f'slot {slot} at {spot} already holds {self.people_at[(self.scene[bi], slot)]}')
                    continue
                self.people_at[(self.scene[bi], slot)] = 'prop ' + name
                names.add(name)
                ry = math.radians(turn + az)
                kind = model[6:] if model.startswith('thing/') else ''
                table = h <= 0.55 and max(w, d) <= 0.9 and kind not in ON_FLOOR  # small things sit on a table, never on the floor
                foot = (w, h, d)
                if table:
                    tw_, td_ = 1.4 * TABLE_S, 0.8 * TABLE_S
                    foot = (max(w, abs(tw_ * math.cos(ry)) + abs(td_ * math.sin(ry))), TABLE_TOP + h, max(d, abs(tw_ * math.sin(ry)) + abs(td_ * math.cos(ry))))
                self.props.append(
                    {
                        'name': name,
                        'model': model,
                        'p': self.place(spot, slot),
                        'ry': ry,
                        'y0': TABLE_TOP if table else 0,
                        's': float(pr.get('scale', 1)),
                        'size': (w, h, d),
                        'foot': foot,
                        'beat': bi,
                        'color': pr.get('color'),
                        'label': _label(pr.get('label')),
                        'live': self.scene_span(self.scene[bi]),
                    }
                )
                acts = [a for a in (pr.get('act') or []) if isinstance(a, dict) and a.get('do') in ACT_DO]
                if acts:
                    pose, path = self._pose(bi, acts, float(pr.get('scale', 1)), where, model)
                    P = self.props[-1]
                    P['pose'], P['path'] = pose, path
                    if path != [0.0, 0.0]:  # a driving prop: its solid and camera target cover the whole road it drives
                        dx, dz = math.cos(ry), -math.sin(ry)
                        mid, run = (path[0] + path[1]) / 2, path[1] - path[0]
                        P['c'] = [round(P['p'][0] + dx * mid, 3), round(P['p'][2] + dz * mid, 3)]
                        P['foot'] = (P['foot'][0] + abs(dx) * run, P['foot'][1], P['foot'][2] + abs(dz) * run)
                        P['size'] = (P['size'][0] + abs(dx) * run, P['size'][1], P['size'][2] + abs(dz) * run)
                if model.startswith('made/'):
                    self.props[-1]['spec'] = MADE[model]

    def stage_beat(self, bi, beat):
        where0, out, here = f'beat {bi + 1}', [], {}
        spot = beat.get('spot')
        if spot not in SPOTS:
            self.bad(where0, f'unknown spot {spot!r} (choose from: {", ".join(SPOTS)})')
            return out, here
        people = beat.get('people') or []
        if not people and not beat.get('props'):
            self.warn(where0, 'nobody and nothing to look at: give the camera a subject')
        used = {}
        g = beat.get('give') if isinstance(beat.get('give'), dict) else None
        line = ' '.join(str(w[0]) for w in self.beats[bi].get('words') or []).lower()
        named = _hand_named(_line_words(self.beats[bi]))
        if not g and len(people) >= 2 and named and GIVE_RE.search(line):
            self.bad(
                where0,
                f'the line hands something over ({GIVE_RE.search(line).group(1)!r} ... {named[0]}): show it hand to hand: '
                f'"give": {{"from": "<role>", "to": "<role>", "item": "{named[0]}", "at": "word:<the verb>"}}',
            )
        slot_of = {pp.get('role'): pp.get('at', 'center') for pp in people}
        if g and not (g.get('from') in slot_of and g.get('to') in slot_of and g.get('item') in HAND):
            self.bad(f'{where0} give', 'give = {"from": "<role here>", "to": "<another role here>", "item": "<' + '|'.join(HAND) + '>", "at": "<time>"}')
            g = None
        tg = self.time(f'{where0} give', g.get('at', 'start'), bi, 'local') if g else None
        if g:
            self.held.append(
                {
                    'from': self._who(g['from']),
                    'to': self._who(g['to']),
                    'kind': g['item'],
                    't': f"S('{beat_name(bi)}') + {tg}",
                    'f0': f"S('{beat_name(bi)}')",
                    'live': self.scene_span(self.scene[bi]),
                    'color': g.get('color'),
                    'label': _label(g.get('label')),
                }
            )
        for k, pp in enumerate(people):
            where = f'{where0} person {k + 1}'
            role, slot = pp.get('role'), pp.get('at', 'center')
            if role not in self.cast:
                self.bad(where, f'role {role!r} is not in the cast')
                continue
            if role in here:
                self.bad(where, f'{role} appears twice in one beat')
                continue
            if slot not in SLOTS:
                self.bad(where, f'unknown slot {slot!r} (choose from: {", ".join(SLOTS)})')
                continue
            owner = used.get(slot) or self.people_at.get((self.scene[bi], slot))
            if owner:
                self.bad(where, f'slot {slot} is taken by {owner}')
                continue
            used[slot] = role
            p0 = self.place(spot, slot)
            here[role] = p0
            acts = pp.get('acts') or [['start', 'idle', 'neutral']]
            items, last = [], -1
            for j, a in enumerate(acts):
                if not isinstance(a, list) or len(a) not in (2, 3):
                    self.bad(f'{where} act {j + 1}', 'each act is ["<time>", "<action>", "<expression>"]')
                    continue
                act, expr = a[1], a[2] if len(a) == 3 else 'neutral'
                if act not in ACTS:
                    self.bad(f'{where} act {j + 1}', f'unknown action {act!r} (choose from: {", ".join(ACTS)})')
                    continue
                if expr not in EXPR:
                    self.bad(f'{where} act {j + 1}', f'unknown expression {expr!r} (choose from: {", ".join(EXPR)})')
                    continue
                t = self.time(f'{where} act {j + 1}', a[0], bi, 'local')
                tv = self.seconds(a[0], bi)
                if tv < last:
                    self.bad(f'{where} act {j + 1}', 'acts must be in time order')
                last = tv
                items.append(f"[{t}, '{act}', '{expr}']")
            q = f"seq(lf, [{', '.join(items) or "[0, 'idle', 'neutral']"}])"
            extra = []
            look = pp.get('look', 'auto')
            if look == 'cam':
                extra.append("gaze: 'cam'")
            elif look not in (None, 'auto'):
                if look not in (x.get('role') for x in people):
                    self.bad(where, f'look {look!r} must be "cam", "auto" or a role in this beat')
                else:
                    tgt = next(x for x in people if x.get('role') == look)
                    if tgt.get('at', 'center') in SLOTS:
                        tp = self.place(spot, tgt.get('at', 'center'))
                        extra.append(f'gaze: [{tp[0]}, 1, {tp[2]}]')
            tk = pp.get('talk')
            if isinstance(tk, list) and tk:  # talk windows [[from s, to s], ...] (beat-relative): the mouth moves only while this person speaks
                conds = ' || '.join(f'(lf >= {round(float(a) * 30)} && lf < {round(float(b) * 30)})' for a, b in tk)
                extra.append(f'talk: {conds}')
            elif tk:
                extra.append('talk: true')
            ex = ''.join(', ' + e for e in extra)
            walk = pp.get('walk')
            if walk:
                to = walk.get('to')
                if to not in SLOTS:
                    self.bad(f'{where} walk', f'unknown slot {to!r}')
                    continue
                if to in used and used[to] != role:
                    self.bad(f'{where} walk', f'slot {to} is taken by {used[to]}')
                    continue
                p1, secs = self.place(spot, to), float(walk.get('seconds', 1.5))
                if not 0.6 <= secs <= 4:
                    self.bad(f'{where} walk', 'seconds must be 0.6-4')
                t0 = self.time(f'{where} walk', walk.get('start', 'start'), bi, 'local')
                used[to] = role
                here[role] = p1
                out.append(
                    f"{{ const [p, w] = go(lf, {p0}, {p1}, {t0}, {round(secs * 30)}); P.push({{who: '{self._who(role)}' as any, p, ...walking({q}, w){ex}}}); }}"
                )
            elif g and role in (g['from'], g['to']) and slot in SLOTS:  # hand-over: both step in, then back
                o = g['to'] if role == g['from'] else g['from']
                po = self.place(spot, slot_of[o]) if slot_of.get(o) in SLOTS else p0
                dx, dz = po[0] - p0[0], po[2] - p0[2]
                k_ = min(0.45, max(0.0, math.hypot(dx, dz) / 2 - 0.55)) / max(1e-6, math.hypot(dx, dz))
                p1 = [round(p0[0] + dx * k_, 3), 0, round(p0[2] + dz * k_, 3)]
                out.append(f"{{ const [p, w] = step(lf, {p0}, {p1}, {tg}); P.push({{who: '{self._who(role)}' as any, p, ...walking({q}, w){ex}}}); }}")
            else:
                out.append(f"P.push({{who: '{self._who(role)}' as any, p: {p0}, ...{q}{ex}}});")
        return out, here

    def camera_beat(self, bi, beat, here, new_take):
        where0, keys = f'beat {bi + 1}', []
        spot = SPOTS.get(beat.get('spot'))
        cam = beat.get('camera') or []
        if not cam:
            self.bad(where0, 'needs at least one camera key')
            return keys
        b = self.beats[bi]
        if b['end'] - b['start'] > 3.5 and len(cam) < 2:
            self.warn(where0, f'one camera key for {b["end"] - b["start"]:.1f} s: add a move on a word (kit: a move every ~2 s, never hold still)')
        props = {p['name'] for p in self.props}
        last = None
        for k, c in enumerate(cam):
            where = f'{where0} camera {k + 1}'
            at = c.get('at', 'start')
            if k == 0 and new_take and at not in (None, 'start', 0):
                self.bad(where, 'a new take (cut) starts at "start"')
                at = 'start'
            subs = []
            for s in c.get('on') or []:
                kind, _, arg = s.rpartition(':') if ':' in s else ('', '', s)
                if kind in ('', 'arms', 'hand'):
                    if arg not in here:
                        self.bad(where, f'{arg!r} is not on stage in this beat')
                        continue
                    subs.append((kind + ':' if kind else '') + self._who(arg))
                elif kind == 'prop':
                    if arg not in props:
                        self.bad(where, f'prop {arg!r} does not exist')
                        continue
                    subs.append('prop:' + arg)
                else:
                    self.bad(where, f'subject {s!r}: use a role, "arms:<role>", "hand:<role>" or "prop:<name>"')
            if not subs:
                self.bad(where, 'needs "on": [what the camera frames]')
                continue
            size = c.get('size', 'MS')
            if size not in SIZES:
                self.bad(where, f'size must be one of {SIZES}')
                continue
            if spot and SIZES.index(size) > SIZES.index(spot['max']):
                self.bad(where, f'{size} does not fit at {beat["spot"]} (widest: {spot["max"]})')
            ang, el, fov, push = float(c.get('angle', 0)), float(c.get('height', 4)), float(c.get('fov', 40)), float(c.get('push', 1.05))
            if not -75 <= ang <= 75:
                self.bad(where, 'angle must be -75..75')
            if not -10 <= el <= max_height(subs):
                self.bad(where, f'height must be -10..{max_height(subs)}' + ('' if max_height(subs) > 45 else ' (up to 80 when the key frames props only)'))
            if not 25 <= fov <= 60:
                self.bad(where, 'fov must be 25..60')
            if not 1.0 <= push <= 1.2:
                self.bad(where, 'push must be 1.0..1.2')
            t = self.time(where, at, bi, 'real')
            tv = self.seconds(at, bi)
            opts = [f'push: {push}']
            if not (new_take and k == 0):
                mv = c.get('move', 'arc')
                if mv not in MOVES:
                    self.bad(where, f'move must be one of {MOVES}')
                    mv = 'arc'
                opts += [f"move: '{mv}'", 'lead: 0.3', f"dur: {0.3 if mv == 'whip' else 0.8}"]
                if last is not None and tv - last < 0.8:
                    self.bad(where, f'only {tv - last:.2f} s after the previous key: keys need 0.8 s (one move = 0.6-1 s)')
            if c.get('roll'):
                opts.append(f"roll: {float(c['roll'])}")
            if size in ('ECU',):
                opts.append('ecu: true')
            last = tv
            az = (spot['az'] if spot else 0) + ang
            sub = json.dumps(subs[0]) if len(subs) == 1 else json.dumps(subs)
            self.keyref.append((bi + 1, k + 1))
            keys.append(f"K({t}, {sub}, '{size}', {round(az, 1)}, {round(el, 1)}, {round(fov, 1)}, {{{', '.join(opts)}}})")
        return keys

    def compile(self):
        P = self.plan
        if not isinstance(P, dict) or not isinstance(P.get('beats'), list):
            return self._fail('the plan must be {"cast": {...}, "beats": [...]}')
        if len(P['beats']) != len(self.beats):
            return self._fail(f'the plan has {len(P["beats"])} beats, the script has {len(self.beats)}: one beat per script line')
        self.check_cast()
        self.check_props()
        cases, takes, flashes, kicks = [], [], [], []
        prev_spot = None
        for bi, beat in enumerate(P['beats']):
            name = beat_name(bi)
            lines, here = self.stage_beat(bi, beat)
            cases.append(f"    case '{name}': {{\n      " + '\n      '.join(lines) + '\n      break;\n    }')
            new_take = bi == 0 or beat.get('cut') is True or beat.get('spot') != prev_spot
            n0 = len(self.keyref)
            keys = self.camera_beat(bi, beat, here, new_take)
            if new_take:
                self.keymap[name] = []
            self.keymap[list(self.keymap)[-1]] += [list(r) for r in self.keyref[n0:]]
            if new_take:
                takes.append({'name': name, 'why': str(beat.get('why', ''))[:120], 'keys': keys})
            else:
                takes[-1]['keys'] += keys
            if beat.get('flash'):
                flashes.append(f'{{t: R.{name}, a: 1}}')
            if beat.get('hit'):
                kicks.append(f"{{t: {self.time(f'beat {bi + 1} hit', beat['hit'], bi, 'real')}, a: 1, z: 0.02}}")
            for j, s in enumerate(beat.get('sfx') or []):
                if not isinstance(s, list) or len(s) != 2 or s[1] not in SFX:
                    self.bad(f'beat {bi + 1} sfx {j + 1}', f'each sound is ["<time>", "<one of {", ".join(SFX)}>"]')
                    continue
                self.time(f'beat {bi + 1} sfx {j + 1}', s[0], bi, 'real')
                self.sfx.append([round(self.seconds(s[0], bi), 3), s[1]])
            prev_spot = beat.get('spot')
        n = len(takes)
        if n and (self.beats[-1]['end'] / n) < 3.0:
            self.warn(
                'takes',
                f'{n} takes in {self.beats[-1]["end"]:.0f} s (average {self.beats[-1]["end"] / n:.1f} s): the kit aims for ~4 s, cut only on a place/time change or a punchline',
            )
        if self.problems:
            return None
        return {
            'stage.ts': self._stage(cases),
            'takes.ts': self._takes(takes, flashes, kicks),
            'set.tsx': self._set(),
            'solids.ts': self._solids(),
            'look.ts': self._look(),
            'tsconfig.json': (CODE / 'src/videos/_template/tsconfig.json').read_text(),
            'ENGINE': 'engine v1\n',
            'sfx.json': json.dumps(self.sfx),
            'keymap.json': json.dumps(self.keymap),
        }

    def _fail(self, msg):
        self.problems.append(msg)

    # ---------- writers ----------
    def _stage(self, cases):
        return f"""// GENERATED by engine/tools/plan.py from plan.json: edit the plan, not this file.
import {{TOTAL, shotAt, W, type V3}} from '../../engine/core/clock';
import {{autoGaze}} from '../../engine/core/staging';
import {{PersonP, seq}} from '../../engine/chars/person';
import {{registerLook}} from '../../engine/chars/charparts';
import type {{CarP, MeterP, Things}} from '../../engine/kits/downtown/street';
import type {{CartP}} from '../../engine/kits/grocery/store';
export {{TOTAL, shotAt}};
{self._costumes()}
export type Stage = {{people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number}};
const sm = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** walk from a to b: starts at local frame f0, takes n frames -> [position, walking now] */
const go = (lf: number, a: V3, b: V3, f0: number, n: number): [V3, boolean] => {{ const u = sm((lf - f0) / n); return [[a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u], lf > f0 && lf < f0 + n]; }};
const walking = (q: ReturnType<typeof seq>, w: boolean) => (w ? {{...q, act: 'walk' as const, from: undefined, k: 1}} : q);
/** hand-over: step from a toward b before frame t, hand it over, step back after -> [position, stepping now] */
const step = (lf: number, a: V3, b: V3, t: number): [V3, boolean] => {{ const k = lf < t + 30 ? sm((lf - (t - 28)) / 16) : 1 - sm((lf - (t + 30)) / 16);
  return [[a[0] + (b[0] - a[0]) * k, 0, a[2] + (b[2] - a[2]) * k], k > 0.03 && k < 0.97]; }};
export function stage(f: number): Stage {{
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [];
  switch (s.name) {{
{chr(10).join(cases)}
  }}
  autoGaze(P, []);
  return {{people: P, carts: [], extra: [], cars: [], meters: [], things: {{}}, clock: 9 + f / 30 / 120, nStoryCars: 0}};
}}
"""

    def _who(self, role):
        return self.cast[role] + ('_c' if role in (self.plan.get('costumes') or {}) else '')

    def _costumes(self):
        out = []
        for role, cos in (self.plan.get('costumes') or {}).items():
            if role in self.cast and isinstance(cos, dict):
                out.append(f"registerLook('{self.cast[role]}_c', '{self.cast[role]}', {json.dumps(cos)});")
        return '\n'.join(out)

    def _takes(self, takes, flashes, kicks):
        props = ',\n  '.join(
            f"{p['name']}: [[{p.get('c', p['p'])[0]}, {round(p['y0'] + p['size'][1] / 2, 3)}, {p.get('c', [0, p['p'][2]])[-1]}], [{round(p['size'][0] / 2, 3)}, {round(p['size'][1] / 2, 3)}, {round(p['size'][2] / 2, 3)}]]"
            for p in self.props
        )
        tk = ',\n  '.join(f"{{name: '{t['name']}', why: {json.dumps(t['why'])}, keys: [\n    " + ',\n    '.join(t['keys']) + ']}' for t in takes)
        return f"""// GENERATED by engine/tools/plan.py from plan.json: edit the plan, not this file.
import {{K, type Take, type Kick, type Whip, type Flash, type Props}} from '../../engine/camera/takes_api';
import {{T}} from '../../engine/core/clock';
import {{SHOT_REAL as R}} from './timeline';
export const PROPS: Props = {{
  {props}
}};
export const TAKES: Take[] = [
  {tk}
];
export const KICKS: Kick[] = [{', '.join(kicks)}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [{', '.join(flashes)}];
"""

    def _spots_used(self):
        used = []
        for b in self.plan['beats']:
            if b.get('spot') in SPOTS and b.get('spot') not in used:
                used.append(b.get('spot'))
        return [u for u in used if u in TOWN_SPOTS], [u for u in used if u in PLACES]

    def _set(self):
        town, places = self._spots_used()
        ks, last = [], None  # beat weather carries on like light, and falls only at outdoor beats
        for b in self.plan['beats']:
            last = b.get('weather') if b.get('weather') in WEATHERS else last
            ks.append(last if last in ('snow', 'rain') and outdoor(b.get('spot')) else '')
        wx = [(beat_name(i), k) for i, k in enumerate(ks) if i == 0 or k != ks[i - 1]] if any(ks) else []
        wx_ts = ', '.join(f"[S('{n}'), '{k}']" for n, k in wx)
        th = [p for p in self.props if p['model'].startswith('thing/')]
        md = [p for p in self.props if not p['model'].startswith('thing/')]
        at = lambda p: [p['p'][0], p['y0'], p['p'][2]]
        pose_ts = lambda pz: '{' + ', '.join(json.dumps(k) + ': [' + ', '.join(f'[{f}, {v}]' for f, v in kv) + ']' for k, kv in pz.items()) + '}'
        extra = lambda p: (
            (f", pose: {pose_ts(p['pose'])}" if p.get('pose') else '') + (f", spec: {json.dumps(p['spec'], ensure_ascii=False)}" if p.get('spec') else '')
        )
        ms = ',\n  '.join(f"{{name: '{p['model']}', p: {at(p)}, ry: {round(p['ry'], 3)}, s: {p['s']}{extra(p)}, {_live(p)}}}" for p in md)
        ts = [
            f"{{kind: '{p['model'][6:]}', p: {at(p)}, ry: {round(p['ry'], 3)}, s: {p['s']}, seed: {i + 1}"
            + (f", color: {json.dumps(p['color'])}" if p.get('color') else '')
            + (f", label: {json.dumps(p['label'])}" if p.get('label') else '')
            + extra(p)
            + f", {_live(p)}}}"
            for i, p in enumerate(th)
        ]
        ts += [f"{{kind: 'table', p: {p['p']}, ry: {round(p['ry'], 3)}, s: {TABLE_S}, count: 0, {_live(p)}}}" for p in self.props if p['y0']]
        ts = ',\n  '.join(ts)
        hs = ',\n  '.join(
            f"{{from: '{h['from']}', to: '{h['to']}', kind: '{h['kind']}', t: {h['t']}, f0: {h['f0']}, f1: {_live(h).split('f1: ')[1]}"
            + (f", color: {json.dumps(h['color'])}" if h.get('color') else '')
            + (f", label: {json.dumps(h['label'])}" if h.get('label') else '')
            + '}'
            for h in self.held
        )
        town_jsx = '<Set m={d} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />' if town else ''
        imports = (
            "import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';\nimport {Town, StreetClock} from '../../engine/kits/downtown/town';\n"
            if town
            else "type Mats = null;\n"
        )
        return f"""// GENERATED by engine/tools/plan.py from plan.json: edit the plan, not this file.
import React from 'react';
import * as THREE from 'three';
import type {{Tod}} from '../../engine/look/look';
{imports}import {{Models, type ModelP}} from '../../engine/kits/models/Model';
import {{Places}} from '../../engine/kits/places/places';
{"import {Fx, type FxKind} from '../../engine/kits/places/fx';" + chr(10) if wx else ''}import {{Things, type ThingP}} from '../../engine/kits/places/things';
import {{Held, type HeldP}} from '../../engine/kits/places/held';
import {{S, W}} from '../../engine/core/clock';
import type {{Stage}} from './stage';
export const AUDIO: {{voice: string | null; bed: string | null}} = {{voice: null, bed: null}};   // the pipeline mixes the sound after the render
export const useSetData = (): Mats => {'useMats()' if town else 'null'};
const MODELS: (ModelP & {{f0: number; f1: number}})[] = [   // f0-f1: old frames of the prop's scene
  {ms}
];
const THINGS: (ThingP & {{f0: number; f1: number}})[] = [
  {ts}
];
const HELD: HeldP[] = [   // hand-overs: the item rides the giver's hand, then the receiver's (old frames)
  {hs}
];
const PLACES: string[] = {json.dumps(places)};
{("const WX: [number, string][] = [" + wx_ts + "];   // beat weather (outdoor beats only), old frames" + chr(10) + "const wx = (f: number) => { let k = ''; for (const [s, w] of WX) if (f >= s) k = w; return k; };" + chr(10)) if wx else ''}type P = {{d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod}};
export const SetBefore: React.FC<P> = ({{d, f, st, cam, vel, tod}}) => (<>
  {town_jsx}<Places names={{PLACES}} tod={{tod}} f={{f}} cam={{cam}}{' weather={!!wx(f)}' if wx else ''} />{'{wx(f) ? <Fx kind={wx(f) as FxKind} f={f} origin={[cam.x, cam.y + 2, cam.z]} /> : null}' if wx else ''}<Models list={{MODELS.filter((m) => f >= m.f0 && f < m.f1)}} f={{f}} /><Things list={{THINGS.filter((m) => f >= m.f0 && f < m.f1)}} f={{f}} />
  <Held list={{HELD}} f={{f}} people={{st.people as any}} cam={{cam}} vel={{vel}} />
</>);
export const SetAfter: React.FC<P> = () => null;
"""

    def _look(self):
        tod, last, dz = [], None, []
        for bi, b in enumerate(self.plan['beats']):
            t = b.get('light') if b.get('light') in TODS else (last or 'day')
            if t != last:
                tod.append(f"[R.{beat_name(bi)}, '{t}']")
                last = t
            e = b.get('edit')
            if bi > 0 and e == 'dissolve':
                dz.append(f"[R.{beat_name(bi)}, {int(b.get('edit_frames', 4))}]")
            if bi > 0 and e == 'through':  # pass-through (G6): the old shot pushes in and fades, the new one lands from a zoom
                dz.append(f"[R.{beat_name(bi)}, 9, 1]")
            rl = b.get('relight')  # in-beat relight (blueprint G6): the light changes mid-shot over an 8-frame dissolve
            if isinstance(rl, dict) and rl.get('light') in TODS and rl['light'] != t:
                off = max(0.1, self.seconds(rl.get('at', 'start'), bi) - self.beats[bi]['start'])
                tod.append(f"[R.{beat_name(bi)} + {off:.2f}, '{rl['light']}']")
                dz.append(f"[R.{beat_name(bi)} + {off:.2f}, 8]")
                last = rl['light']
        cap = 'false' if self.plan.get('captions') is False else 'true'
        return f"""// GENERATED by engine/tools/plan.py: light per beat, soft edits, caption switch.
import type {{Tod}} from '../../engine/look/look';
import {{SHOT_REAL as R}} from './timeline';
export const TOD: [number, Tod][] = [{', '.join(tod) or "[0, 'day']"}];
export const INTERIOR = {{shots: [] as string[], centre: [0, 0] as [number, number], pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 2.3, 0] as [number, number, number], lampPt: [0, 2.25, 0] as [number, number, number], cool: [0, 2.2, 0] as [number, number, number], warm: [0, 2.7, 0] as [number, number, number]}};
export const MOOD = (_f: number) => 0;
export const DISSOLVES: [number, number, number?][] = [{', '.join(dz)}];
export const CAPTIONS = {cap};
export const STYLE = '{'reel' if self.plan.get('style') == 'reel' else 'kit'}';
"""

    def _solids(self):
        town, places = self._spots_used()
        town, places = 'true' if town else 'false', json.dumps(places)
        boxes = ',\n  '.join(
            f"[{p.get('c', p['p'])[0] - p['foot'][0] / 2:.3f}, {p.get('c', p['p'])[0] + p['foot'][0] / 2:.3f}, 0, {p['foot'][1]:.3f}, "
            f"{p.get('c', [0, p['p'][2]])[-1] - p['foot'][2] / 2:.3f}, {p.get('c', [0, p['p'][2]])[-1] + p['foot'][2] / 2:.3f}, 'prop {p['name']}', [{_live(p, False)}]]"
            for p in self.props
        )
        return f"""// GENERATED by engine/tools/plan.py from plan.json: solids for the checkers (town + the plan's props) and gate waivers.
import {{townSolids}} from '../../engine/kits/downtown/townData';
import {{storeSolids}} from '../../engine/kits/grocery/storeData';
import {{placeSolids}} from '../../engine/kits/places/places';
import {{S}} from '../../engine/core/clock';
type Box = [number, number, number, number, number, number, string, [number, number]?];   // optional: old-frame window (a scene's prop)
const PROP_SOLIDS: Box[] = [
  {boxes}
];
const SET: Box[] = [...({town} ? [...townSolids(), ...storeSolids()] : []), ...placeSolids({places})];
export const SOLIDS: Box[] = [...SET, ...PROP_SOLIDS];
export const LOGIC_SOLIDS: Box[] = SET.filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')).concat(PROP_SOLIDS);
export const GATE_WAIVERS: {{key: string; kind: string; why: string}}[] = {json.dumps(self.waivers)};
"""


# ---------------------------------------------------------------- normalizer
# The director is a language model: it misspells names, reuses slots, puts keys 0.4 s apart. Everything that has ONE
# obvious repair is repaired here and reported as a FIX (the plan stays the director's; only mistakes change). What is
# left for the director are real staging choices, which the kit's gates judge.
import copy
import difflib

FREE_ORDER = ['center', 'left', 'right', 'far_left', 'far_right', 'back', 'back_left', 'back_right', 'front_left', 'front_right']


def _closest(word, options, cutoff=0.55):
    w = str(word or '').strip().lower()
    if w in options:
        return w
    m = difflib.get_close_matches(w, list(options), n=1, cutoff=cutoff)
    return m[0] if m else None


def _words_re(words):
    return re.compile(r"(?<![a-z])(" + "|".join(re.escape(w) for w in sorted(words, key=len, reverse=True)) + r")(?![a-z])")


_PLACE_RES = [_words_re(e['words']) for e in WHERE['places']]
_OUT_RE, _STREET_RE = _words_re(WHERE['outside_words']), _words_re(WHERE['street_words'])


def place_named(line):
    """the place entry the line names first (earliest word; ties -> the more specific entry listed first), or None"""
    t, best = line.lower(), None
    for i, rx in enumerate(_PLACE_RES):
        m = rx.search(t)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), i, m.group(1))
    return {**WHERE['places'][best[1]], 'said': best[2]} if best else None


def _world_of(spot):
    """'en' for town spots, else the place's world ('hi' / 'en' / 'both')"""
    return 'en' if spot in TOWN_SPOTS else PLACES[spot].get('world', 'en')


def place_spots(line, spots_used):
    """-> (named entry or None, the spots that may show this line). A line that names a place may only be shown there;
    the world (English town or Hindi sets) is the one the plan already uses."""
    world = 'hi' if any(PLACES.get(s, {}).get('world') == 'hi' for s in spots_used) else 'en'
    e = place_named(line)
    if not e:
        return None, None
    out = e.get('out') if e.get('out') and _world_of(e['out']) in (world, 'both') else None  # the outside view of this world only
    allowed = list(e[world]) + ([out] if out else [])
    if out and _OUT_RE.search(line.lower()):
        allowed = [out] + [s for s in allowed if s != out]
    return e, allowed


def _nearest_free(want, taken, allowed=None):
    """the free slot closest to `want` (by stage distance)"""
    wx, wz = SLOTS.get(want, (0, 0))
    free = [k for k in (allowed or SLOTS) if k not in taken]
    return min(free, key=lambda k: (math.hypot(SLOTS[k][0] - wx, SLOTS[k][1] - wz), FREE_ORDER.index(k))) if free else None


ACT_DO = ('drive', 'aim', 'open', 'close', 'spin', 'turn')


def _rest(model, key):
    """the 0..1 value a hinge/slide part (by name or group) has as built: -lo / (hi - lo) for a hinge (0 = closed,
    1 = open; a shutter built open has lo -180, hi 0 -> rest 1), 0 for everything else"""
    for p in PARTS.get(model) or []:
        if key in (p['name'], p.get('group')) and p['kind'] == 'hinge':
            lo, hi = (p.get('range') or [0, 90])[:2]
            return round(min(1.0, max(0.0, -lo / (hi - lo))), 3) if hi != lo else 0.0
    return 0.0


def _acts(acts, model, fix, where):
    """clean a prop's `act` list against the parts its model really has (PARTS) -> [{do, at, ...}]"""
    parts = PARTS.get(model) or []
    names = {p['name']: p for p in parts}
    groups = {}
    for p in parts:
        groups.setdefault(p['group'], []).append(p)
    out = []
    for k, a in enumerate(acts if isinstance(acts, list) else [acts]):
        w = f'{where} act {k + 1}'
        if not isinstance(a, dict) or a.get('do') not in ACT_DO:
            fix(w, f'act {a!r}: "do" must be one of {", ".join(ACT_DO)}: dropped')
            continue
        do, at = a['do'], a.get('at', 'start')
        if do == 'drive':
            if not (groups.get('wheel') or groups.get('track')):
                fix(w, f'{model} has no wheels or tracks: drive dropped')
                continue
            out.append({'do': do, 'at': at, 'm': round(_num(a.get('m', 3), -6, 6, 3), 2)})
        elif do == 'aim':
            if not (groups.get('turret') or groups.get('barrel')):
                fix(w, f'{model} has no turret or barrel: aim dropped')
                continue
            out.append({'do': do, 'at': at, 'deg': round(_num(a.get('deg', 0), -180, 180, 0), 1), 'pitch': round(_num(a.get('pitch', 0), -15, 45, 0), 1)})
        else:
            kinds = {'open': ('hinge', 'slide'), 'close': ('hinge', 'slide'), 'spin': ('spin',), 'turn': ('turn',)}[do]
            want = str(a.get('part') or {'open': 'door', 'close': 'door'}.get(do, ''))
            hit = [p for p in ([names[want]] if want in names else groups.get(want, [])) if p['kind'] in kinds]
            if not hit:
                cand = [p for p in parts if p['kind'] in kinds and not (do == 'spin' and p['group'] == 'wheel')]
                if not cand:
                    fix(w, f'{model} has no part to {do}' + (f' (parts: {", ".join(names)})' if names else '') + ': dropped')
                    continue
                fix(w, f'part {want!r} -> {cand[0]["name"]}' if want else f'{do} part -> {cand[0]["name"]}')
                want = cand[0]['name']
            q = {'do': do, 'at': at, 'part': want}
            if do == 'spin':
                q['rps'] = round(_num(a.get('rps', 3), 0.1, 20, 3), 2)
            if do == 'turn':
                q['deg'] = round(_num(a.get('deg', 45), -360, 360, 45), 1)
            out.append(q)
    return out


def _model(name):
    name = str(name or '').strip().replace(' ', '_')
    if NOT_PROPS.search('/' + name.split('/')[-1].lower()):
        return None  # a building part: dropped, never fuzzy-matched to something else
    if name in MODEL_INDEX:
        return name
    low = {k.lower(): k for k in MODEL_INDEX}
    if name.lower() in low:
        return low[name.lower()]
    name = name.lower()
    m = _closest(name, MODEL_INDEX, 0.6)
    if m:
        return m
    base = {k.split('/')[1]: k for k in MODEL_INDEX}
    m = _closest(name.split('/')[-1], base, 0.6)
    return base[m] if m else None


def _prop_extent(model, scale, turn=0):
    """half width / half depth on the floor (metres), after scale and turn"""
    w, _, d = (v * PACK_SCALE[model.split('/')[0]] * scale / 2 for v in MODEL_SIZE.get(model, (1, 1, 1)))
    c, s_ = abs(math.cos(math.radians(turn))), abs(math.sin(math.radians(turn)))
    return c * w + s_ * d, s_ * w + c * d


def _prop_half(model, scale, turn=0):
    return max(_prop_extent(model, scale, turn))


BACK_HALF = (1.2, 0.6)  # what fits in a back slot (half width, half depth) without reaching the front row


def normalize(plan, beats):
    """-> (clean plan, fixes). Never raises on content; only a plan with no usable shape returns (None, [reason])."""
    fixes = []
    fix = lambda where, msg: fixes.append(f'{where}: {msg}')
    if isinstance(plan, list):
        plan = {'beats': plan}
    if not isinstance(plan, dict) or not isinstance(plan.get('beats'), list) or not plan['beats']:
        return None, ['the plan must be {"cast": {...}, "beats": [...]}']
    P = copy.deepcopy(plan)
    B = [b if isinstance(b, dict) else {} for b in P['beats']]
    n = len(beats)
    if len(B) > n:
        fix('beats', f'{len(B)} beats for {n} script lines: dropped the extra ones')
        B = B[:n]
    while len(B) < n:
        fix('beats', f'beat {len(B) + 1} was missing: continues the previous beat')
        prev = copy.deepcopy(B[-1]) if B else {}
        B.append(
            {
                'spot': prev.get('spot', 'street'),
                'people': prev.get('people', []),
                'camera': [{'at': 'start', 'on': [p['role'] for p in prev.get('people', []) if isinstance(p, dict) and p.get('role')][:1] or [], 'size': 'MS'}],
            }
        )

    # ---- cast: roles -> unique, real characters
    cast, used = {}, set()
    for role, who in (P.get('cast') or {}).items() if isinstance(P.get('cast'), dict) else []:
        cast[str(role)] = who
    for b in B:  # roles used in beats but missing from the cast
        for p in b.get('people') or []:
            if isinstance(p, dict) and p.get('role') and p['role'] not in cast:
                cast[p['role']] = p['role']
    clean_cast = {}
    for role, who in cast.items():
        w = who if who in WHO else _closest(who, WHO)
        if w is None or w in used:
            w2 = next((x for x in WHO if x not in used), None)
            if w2 is None:
                fix(f'cast {role}', 'no characters left: role dropped')
                continue
            fix(f'cast {role}', f'{who!r} {"is taken" if w in used else "is not a character"}: plays {w2}')
            w = w2
        elif w != who:
            fix(f'cast {role}', f'{who!r} -> {w}')
        used.add(w)
        clean_cast[role] = w

    # ---- props first pass: which slots people use at each spot (people keep their slots, props move)
    spots_of = []
    for i, b in enumerate(B):
        sp = b.get('spot')
        s2 = sp if sp in SPOTS else _closest(sp, SPOTS, 0.5) or (spots_of[-1] if spots_of else 'street')
        if s2 != sp:
            fix(f'beat {i + 1}', f'spot {sp!r} -> {s2}')
        spots_of.append(s2)
    # ---- the place the narrator names is the place we see ("in a bank" -> inside the bank, not the town square);
    #      a line naming no place stays where the story is; the open street needs a street / crowd word
    for i in range(len(B)):
        line = ' '.join(str(w[0]) for w in (beats[i].get('words') or [])) if i < len(beats) else ''
        e, allowed = place_spots(line, spots_of)
        if allowed and spots_of[i] not in allowed:
            fix(f'beat {i + 1}', f'the line names {e["said"]!r}: spot {spots_of[i]} -> {allowed[0]}')
            spots_of[i] = allowed[0]
        elif not e and i > 0 and spots_of[i] == 'street' and spots_of[i - 1] != 'street' and not _STREET_RE.search(line.lower()):
            fix(f'beat {i + 1}', f'nothing in the line is in the street: stays at {spots_of[i - 1]}')
            spots_of[i] = spots_of[i - 1]
    scene_of = scenes(
        spots_of, [b.get('cut') is True or b.get('edit') in ('cut', 'dissolve', 'through') for b in B] if plan.get('scene_on_cut') else None
    )  # props live in one scene
    person_slots = {}
    for i, b in enumerate(B):
        for p in b.get('people') or []:
            if isinstance(p, dict):
                for k in (p.get('at'), (p.get('walk') or {}).get('to') if isinstance(p.get('walk'), dict) else None):
                    if k in SLOTS:
                        person_slots.setdefault(scene_of[i], set()).add(k)

    # what each scene's lines name (a prop must be named there) and what is handed over in it (never placed in the world)
    scene_words, given = {}, {}
    for i, b in enumerate(B):
        scene_words.setdefault(scene_of[i], set()).update(_line_words(beats[i]) if i < len(beats) else set())
        g = b.get('give')
        if isinstance(g, dict):
            it = str(g.get('item') or g.get('thing') or '').replace('thing/', '')
            given.setdefault(scene_of[i], set()).add(it if it in HAND else _closest(it, HAND, 0.5) or it)

    # props first (all beats): a prop stays for its whole scene, so people of every beat of that scene must see it
    prop_at, prop_names, props_of, renames, model_scenes = {}, set(), [], [], {}
    for i, b in enumerate(B):
        where0, spot = f'beat {i + 1}', spots_of[i]
        # props
        rename, props = {}, []
        for j, pr in enumerate(b.get('props') or []):
            if not isinstance(pr, dict):
                continue
            where = f'{where0} prop {j + 1}'
            if pr.get('thing') and not pr.get('model'):
                pr = {**pr, 'model': 'thing/' + str(pr['thing'])}
            if isinstance(pr.get('make'), dict):  # the library has no such model: the director makes one (logged first)
                spec, size = made_spec(pr['make'], fix, where)
                asked = (pr['make'].get('what') or pr['make'].get('id') or pr.get('model') or '?') if isinstance(pr['make'], dict) else '?'
                if spec and 'made/' + spec['id'] in MODEL_INDEX and 'made/' + spec['id'] not in MADE:
                    spec = None
                    size = 'its id is a library model: use "model" instead'
                log_missing(asked, ('made/' + spec['id']) if spec else f'make failed: {size}', where)
                if spec:
                    pr = {**pr, 'model': register_made(spec, size)}
                    fix(where, f'made {pr["model"]} ({len(spec["shapes"])} shapes, {len(spec["parts"])} parts): reuse it by name next time')
                elif not pr.get('model'):
                    fix(where, f'make: {size}: dropped')
                    continue
            model = _model(pr.get('model'))
            if pr.get('model') not in MODEL_INDEX and not str(pr.get('model', '')).startswith('made/'):
                log_missing(pr.get('model'), model or 'dropped', where)  # a miss, even when a near name is found
            if not model:
                fix(where, f'unknown model {pr.get("model")!r}: dropped (no library model: give "make" to build one)')
                continue
            if model != pr.get('model'):
                fix(where, f'model {pr.get("model")!r} -> {model}')
            kind = model[6:] if model.startswith('thing/') else None
            if kind in given.get(scene_of[i], set()):
                fix(where, f'{model} is handed over in this scene ("give"): it is in a hand, not placed in the world')
                continue
            brand = pr.get('name') == 'brand' or (kind in LABELLED and _label(pr.get('label')))
            subject = not any(isinstance(q, dict) and q.get('role') for q in b.get('people') or []) and not props  # an insert: the object IS the shot
            if not brand and not subject and not _words_of(model) & scene_words.get(scene_of[i], set()):
                fix(where, f'{model}: no line of this scene names it: dropped (props are only the objects the lines name)')
                continue
            seen = model_scenes.setdefault(model, set())
            if (
                scene_of[i] not in seen and len(seen) >= MAX_MODEL_SCENES and not (model.startswith('thing/') and (pr.get('label') or pr.get('story')))
            ):  # the story's product / a thing the script names may recur
                fix(where, f'{model} is already in {len(seen)} scenes: dropped (vary the props)')
                continue
            seen.add(scene_of[i])
            raw = re.sub(r'[^a-z0-9_]', '_', str(pr.get('name') or model.split('/')[1]).lower()).strip('_') or 'prop'
            name = re.sub(r'^[^a-z]+', '', raw)[:18] or 'prop'
            base, c = name, 2
            while name in prop_names:
                name = f'{base}_{c}'
                c += 1
            if name != pr.get('name'):
                fix(where, f'name {pr.get("name")!r} -> {name}')
            rename[str(pr.get('name'))] = name
            try:
                scale = min(3.0, max(0.2, float(pr.get('scale', 1))))
            except (TypeError, ValueError):
                scale = 1.0
            try:
                turn = float(pr.get('turn', 0))
            except (TypeError, ValueError):
                turn = 0
            want = pr.get('at') if pr.get('at') in SLOTS else 'back'
            taken = set(prop_at.get(scene_of[i], {})) | person_slots.get(scene_of[i], set())
            big = _prop_half(model, scale, turn) > MAX_PROP_HALF
            allowed = [k for k in SLOTS if k.startswith('back')] if big else None
            slot = want if want not in taken and (not big or want.startswith('back')) else _nearest_free(want, taken, allowed)
            if slot is None and big:
                slot = _nearest_free(want, taken)
            if slot is None:
                fix(where, f'no free slot left at {spot}: {name} dropped')
                continue
            hw, hd = _prop_extent(model, scale, turn)
            lim = BACK_HALF if slot.startswith('back') else (MAX_PROP_HALF, MAX_PROP_HALF)
            if hw > lim[0] or hd > lim[1]:
                s0 = scale
                scale = round(scale * min(lim[0] / hw, lim[1] / hd), 2)
                fix(where, f'{model} is too big for slot {slot}: scale {s0} -> {scale}')
            if slot != pr.get('at'):
                fix(where, f'slot {pr.get("at")!r} -> {slot}' + (' (taken)' if pr.get('at') in taken else ''))
            prop_at.setdefault(scene_of[i], {})[slot] = name
            prop_names.add(name)
            q = {'name': name, 'model': model, 'at': slot, 'turn': turn, 'scale': scale}
            if pr.get('act'):
                q['act'] = _acts(pr['act'], model, fix, where)
            if model.startswith('made/'):
                q['make'] = {k: v for k, v in MADE[model].items() if k != 'by'}  # the spec travels with the plan (re-runs, rescue rounds)
            if model.startswith('thing/'):
                if pr.get('color'):
                    q['color'] = str(pr['color'])[:16]
                if _label(pr.get('label')):
                    q['label'] = _label(pr.get('label'))
            props.append(q)
        props_of.append(props)
        renames.append(rename)

    clean_beats = []
    for i, b in enumerate(B):
        where0, spot = f'beat {i + 1}', spots_of[i]
        b2 = {'spot': spot}
        for k in ('why',):
            if b.get(k):
                b2[k] = str(b[k])[:120]
        b2['cut'] = b.get('cut') is True
        b2['flash'] = b.get('flash') is True
        if b.get('light') in TODS:
            b2['light'] = b['light']
        if b.get('weather') in WEATHERS:
            b2['weather'] = b['weather']
        rl = b.get('relight')
        if isinstance(rl, dict) and rl.get('light') in TODS:
            b2['relight'] = {'light': rl['light'], 'at': _fix_time(rl.get('at', 'start'), beats[i], fix, where0)}
        if b.get('edit') in ('cut', 'dissolve', 'whip', 'through'):
            b2['edit'] = b['edit']
            if b['edit'] == 'cut':
                b2['cut'] = True
            if b.get('edit_frames'):
                b2['edit_frames'] = max(2, min(8, int(b['edit_frames'])))
        props, rename = props_of[i], renames[i]
        b2['props'] = props
        # people
        people, here = [], {}
        taken = set(prop_at.get(scene_of[i], {}))
        for j, p in enumerate(b.get('people') or []):
            if not isinstance(p, dict):
                continue
            where = f'{where0} person {j + 1}'
            role = p.get('role')
            if role not in clean_cast:
                fix(where, f'role {role!r} has no character: dropped')
                continue
            if role in here:
                fix(where, f'{role} twice in one beat: second one dropped')
                continue
            want = p.get('at') if p.get('at') in SLOTS else (_closest(p.get('at'), SLOTS, 0.5) or 'center')
            slot = want if want not in taken else _nearest_free(want, taken)
            if slot is None:
                fix(where, f'no free slot: {role} dropped')
                continue
            if slot != p.get('at'):
                fix(where, f'slot {p.get("at")!r} -> {slot}')
            taken.add(slot)
            q = {'role': role, 'at': slot}
            acts = []
            for a in p.get('acts') or []:
                if isinstance(a, (list, tuple)) and len(a) in (2, 3):
                    act = a[1] if a[1] in ACTS else _closest(a[1], ACTS) or 'idle'
                    ex = a[2] if len(a) == 3 else 'neutral'
                    ex = ex if ex in EXPR else _closest(ex, EXPR) or 'neutral'
                    if act != a[1] or (len(a) == 3 and ex != a[2]):
                        fix(where, f'act {list(a)} -> [{act}, {ex}]')
                    acts.append([_fix_time(a[0], beats[i], fix, where), act, ex])
            acts.sort(key=lambda a: _secs(a[0], beats[i]))
            q['acts'] = acts or [['start', 'idle', 'neutral']]
            q['look'] = p.get('look', 'auto')
            if isinstance(p.get('talk'), list):
                win = [[float(a), float(b)] for a, b in (w for w in p['talk'] if isinstance(w, (list, tuple)) and len(w) == 2) if float(b) > float(a)]
                if win:
                    q['talk'] = win
            elif p.get('talk'):
                q['talk'] = True
            w = p.get('walk')
            if isinstance(w, dict) and w.get('to'):
                to = w['to'] if w['to'] in SLOTS else _closest(w['to'], SLOTS, 0.5)
                if to is None or to in taken or to == slot:
                    fix(where, f'walk to {w.get("to")!r} is not possible here: dropped')
                else:
                    try:
                        secs = min(4.0, max(0.6, float(w.get('seconds', 1.5))))
                    except (TypeError, ValueError):
                        secs = 1.5
                    q['walk'] = {'to': to, 'start': _fix_time(w.get('start', 'start'), beats[i], fix, where), 'seconds': secs}
                    taken.add(to)
            here[role] = q
            people.append(q)
        for q in people:
            if q['look'] not in ('cam', 'auto') and q['look'] not in here:
                fix(f'{where0} {q["role"]}', f'look {q["look"]!r} -> auto')
                q['look'] = 'auto'
        g = _give(b.get('give'), here, beats[i], fix, f'{where0} give')
        if g:
            b2['give'] = g
        b2['people'] = people
        # camera
        mx = SIZES.index(SPOTS[spot]['max'])
        keys = []
        for j, c in enumerate(b.get('camera') or []):
            if not isinstance(c, dict):
                continue
            where = f'{where0} camera {j + 1}'
            on = []
            for s_ in c.get('on') or ([c['on']] if isinstance(c.get('on'), str) else []):
                s_ = str(s_)
                kind, _, arg = s_.rpartition(':') if ':' in s_ else ('', '', s_)
                if kind == 'prop':
                    arg = rename.get(arg, arg)
                    ok = arg if arg in prop_names else _closest(arg, prop_names, 0.6)
                    if ok and any(pp['name'] == ok for pp in props) or ok in prop_at.get(scene_of[i], {}).values():
                        on.append('prop:' + ok)
                    else:
                        fix(where, f'{s_!r} is not a prop here: dropped')
                elif arg in here or _closest(arg, here, 0.7):
                    r_ = arg if arg in here else _closest(arg, here, 0.7)
                    on.append((kind + ':' if kind in ('arms', 'hand') else '') + r_)
                else:
                    fix(where, f'{s_!r} is not on stage here: dropped')
            if not on:
                on = [p['role'] for p in people][:2] or [f'prop:{n_}' for n_ in prop_at.get(scene_of[i], {}).values()][:1]
                if not on:
                    fix(where, 'nothing to frame: key dropped')
                    continue
                fix(where, f'framing -> {on}')
            size = str(c.get('size', 'MS')).upper()
            size = size if size in SIZES else 'MS'
            if SIZES.index(size) > mx:
                fix(where, f'{size} does not fit at {spot}: {SPOTS[spot]["max"]}')
                size = SIZES[mx]
            num = lambda k, d, lo, hi, c=c: min(hi, max(lo, float(c.get(k, d)) if isinstance(c.get(k, d), (int, float)) else d))
            k2 = {
                'at': _fix_time(c.get('at', 'start'), beats[i], fix, where),
                'on': on,
                'size': size,
                'angle': num('angle', 0, -75, 75),
                'height': num('height', 4, -10, max_height(on)),
                'fov': num('fov', 40, 25, 60),
                'push': num('push', 1.05, 1.0, 1.2),
            }
            lying = {p_['role'] for p_ in people if any(isinstance(a, (list, tuple)) and len(a) > 1 and a[1] == 'lie' for a in p_.get('acts') or [])}
            if lying & {o_.split(':')[-1] for o_ in on} and k2['height'] < 12:
                fix(where, 'framing someone lying down: height 12 (looking down at them)')
                k2['height'] = 12.0
            mv = str(c.get('move', 'arc'))
            k2['move'] = mv if mv in MOVES else 'arc'
            if c.get('roll'):
                k2['roll'] = num('roll', 0, -20, 20)
            keys.append(k2)
        keys.sort(key=lambda k: _secs(k['at'], beats[i]))
        new_take = i == 0 or b2['cut'] or spot != spots_of[i - 1]
        kept = []
        for k in keys:
            t = _secs(k['at'], beats[i])
            if kept and t - _secs(kept[-1]['at'], beats[i]) < 0.8:
                fix(where0, f'camera key at {t - beats[i]["start"]:.1f} s is under 0.8 s after the previous one: dropped')
                continue
            kept.append(k)
        if not kept:
            on = [p['role'] for p in people][:2] or [f'prop:{n_}' for n_ in prop_at.get(scene_of[i], {}).values()][:1]
            if on:
                fix(where0, 'no camera key: added one')
                kept = [{'at': 'start', 'on': on, 'size': SIZES[min(3, mx)], 'angle': 10, 'height': 4, 'fov': 40, 'push': 1.05, 'move': 'arc'}]
        if kept and new_take and kept[0]['at'] != 'start':
            fix(where0, 'a new take starts at "start"')
            kept[0]['at'] = 'start'
        if kept and not new_take and kept[0]['at'] != 'start' and clean_beats and clean_beats[-1]['camera']:
            gone = [x for x in clean_beats[-1]['camera'][-1]['on'] if x.split(':')[-1] not in here and not x.startswith('prop:')]
            if gone:  # the camera would keep framing someone who left at the beat change
                fix(where0, f'{gone} left at the beat change: the first camera key moves to "start"')
                kept[0]['at'] = 'start'
        b2['camera'] = kept
        if not kept:
            fix(where0, 'nothing to film: the beat continues the previous one')
            if clean_beats:
                b2 = copy.deepcopy(clean_beats[-1])
                b2['props'] = []
                b2['cut'] = b2['flash'] = False
                b2.pop('edit', None)
                b2.pop('give', None)
                for q in b2['people']:  # the acting carries on as it ended (its times belonged to the other line)
                    q['acts'] = [['start', q['acts'][-1][1] if q['acts'][-1][1] not in ('give', 'take') else 'hold', q['acts'][-1][2]]]
                    q.pop('walk', None)
                    q.pop('talk', None)
                b2['camera'] = [dict(b2['camera'][-1], at='start')] if b2['camera'] else []
        # sound + hits
        sfx = []
        for s_ in b.get('sfx') or []:
            if isinstance(s_, (list, tuple)) and len(s_) == 2:
                nm = s_[1] if s_[1] in SFX else _closest(s_[1], SFX, 0.5)
                if nm and nm != s_[1]:
                    fix(where0, f'sound {s_[1]!r} -> {nm}')
                if nm:
                    sfx.append([_fix_time(s_[0], beats[i], fix, where0), nm])
                    continue
            fix(where0, f'sound {s_!r}: dropped')
        b2['sfx'] = sfx
        if b.get('hit'):
            b2['hit'] = _fix_time(b['hit'], beats[i], fix, where0)
        clean_beats.append(b2)
    out = {'cast': clean_cast, 'beats': clean_beats}
    if plan.get('scene_on_cut'):
        out['scene_on_cut'] = True
    if isinstance(plan.get('costumes'), dict):  # per-video clothes: only known Look fields, simple values
        ok = {
            'outfit',
            'hat',
            'hatCol',
            'hatBand',
            'main',
            'second',
            'accent',
            'pants',
            'apron',
            'glasses',
            'mustache',
            'mask',
            'lungi',
            'check',
            'dupatta',
            'hair',
            'hairStyle',
        }
        out['costumes'] = {
            r: {k: v for k, v in c.items() if k in ok and isinstance(v, (str, bool))}
            for r, c in plan['costumes'].items()
            if r in clean_cast and isinstance(c, dict)
        }
    if plan.get('captions') is False:
        out['captions'] = False
    if plan.get('style') == 'reel':  # the reel look (look/style.ts): no world ink, PBR library models
        out['style'] = 'reel'
    return out, fixes


def _give(g, here, beat, fix, where):
    """a hand-over -> {from, to, item, at} with the two people's acting rewritten around it: the giver holds the item,
    reaches out on the word, the receiver takes it and keeps holding it. None (with a FIX) when it cannot be shown."""
    if not isinstance(g, dict):
        return None
    it = str(g.get('item') or g.get('thing') or '').replace('thing/', '')
    item = it if it in HAND else (_hand_named({_stem(norm(it))}) or [None])[0] or _closest(it, HAND, 0.5)
    fr = g.get('from') if g.get('from') in here else _closest(g.get('from'), here, 0.6)
    to = g.get('to') if g.get('to') in here else _closest(g.get('to'), here, 0.6)
    if not item or not fr or not to or fr == to:
        fix(where, f'{g} needs two different people of this beat and a hand item ({", ".join(HAND)}): dropped')
        return None
    if item != it:
        fix(where, f'item {it!r} -> {item}')
    at = _fix_time(g.get('at', 'start'), beat, fix, where)
    dur = beat['end'] - beat['start']
    tw = min(max(_secs(at, beat) - beat['start'], min(1.0, dur / 2)), max(dur / 2, dur - 0.7))
    if abs(tw - (_secs(at, beat) - beat['start'])) > 0.01:
        at = round(tw, 2)
        fix(where, f'the hand-over needs ~1 s before and 0.7 s after it: at {at} s')
    s = lambda x: round(min(max(0.0, x), dur - 0.05), 2)
    ex = lambda acts, before: next((a[2] for a in reversed(acts) if _secs(a[0], beat) - beat['start'] <= before), acts[0][2] if acts else 'neutral')
    G, Rq = here[fr], here[to]
    for q in (G, Rq):
        if q.pop('walk', None):
            fix(where, f'{q["role"]} walks: dropped (a hand-over needs both standing)')
    eg, er = ex(G['acts'], tw), ex(Rq['acts'], tw + 0.5)
    G['acts'] = [[0, 'hold', eg], [s(tw - 0.6), 'give', eg], [s(tw + 0.7), 'idle', eg]] + [
        a for a in G['acts'] if _secs(a[0], beat) - beat['start'] > tw + 1.0 and a[1] not in ('give', 'take', 'hold')
    ]
    Rq['acts'] = [a for a in Rq['acts'] if _secs(a[0], beat) - beat['start'] < tw - 0.8] + [[s(tw - 0.4), 'take', er], [s(tw + 0.4), 'hold', er]]
    G['look'], Rq['look'] = to, fr
    out = {'from': fr, 'to': to, 'item': item, 'at': at}
    for k in ('color', 'label'):
        if g.get(k):
            out[k] = str(g[k])[:16] if k == 'color' else _label(g[k])
    return out


def _secs(t, beat):
    if t in (None, 'start', 0):
        return beat['start']
    if isinstance(t, (int, float)):
        return beat['start'] + t
    m = re.fullmatch(r'word:(.+?)(?:#(\d+))?', str(t))
    hits = [x for x in beat['words'] if m and norm(x[0]) == norm(m.group(1))]
    k = int(m.group(2) or 1) if m else 1
    return hits[k - 1][1] if len(hits) >= k else beat['start']


def _fix_time(t, beat, fix, where):
    """any time the director wrote -> a valid one of THIS beat (fuzzy word match, clamped seconds)"""
    dur = beat['end'] - beat['start']
    if t in (None, 'start', 0, '0'):
        return 'start'
    if isinstance(t, (int, float)) or re.fullmatch(r'[\d.]+', str(t)):
        v = float(t)
        if not 0 <= v < dur:
            v2 = round(min(max(v, 0), max(0, dur - 0.3)), 2)
            fix(where, f'{v} s is outside the beat ({dur:.1f} s): {v2}')
            v = v2
        return v
    m = re.fullmatch(r'\s*(?:word:)?\s*(.+?)(?:#(\d+))?\s*', str(t))
    w, k = m.group(1), int(m.group(2) or 1)
    words = [norm(x[0]) for x in beat['words']]
    if norm(w) in words:
        return f'word:{w}' + (f'#{k}' if k > 1 and words.count(norm(w)) >= k else '')
    best = difflib.get_close_matches(norm(w), words, n=1, cutoff=0.6)
    if best:
        orig = beat['words'][words.index(best[0])][0]
        fix(where, f'word {w!r} -> {orig!r}')
        return f'word:{orig}'
    fix(where, f'{w!r} is not said in this beat: at the beat start')
    return 'start'


def compile_plan(plan, vdir, waivers=None, repair=True):
    """-> (files or None, problems, warnings). Writes nothing. repair: run the normalizer first (its FIXES are warnings);
    files['plan.json'] is the plan that was compiled. waivers: [{key, kind, why}] for the kit's GATE_WAIVERS."""
    beats = read_timeline(vdir)
    fixes = []
    if repair:
        plan, fixes = normalize(plan, beats)
        if plan is None:
            return None, fixes, []
    p = Plan(plan, beats, waivers)
    files = p.compile()
    if files:
        files['plan.json'] = json.dumps(plan, indent=1, ensure_ascii=False)
    return files, p.problems, ['FIX ' + f for f in fixes] + p.warnings


def write(files, vdir):
    vdir = pathlib.Path(vdir)
    for name, text in files.items():
        (vdir / name).write_text(text, encoding='utf-8')
    (vdir / 'VERSION').write_text('v1\n')


if __name__ == '__main__':
    # a Claude session using the skill by hand: misses go to the skill's own log, made models stay in the library
    os.environ.setdefault('KIT_MISSING_LOG', str(SKILL / 'library' / 'assets' / 'MISSING.jsonl'))
    os.environ.setdefault('KIT_MADE_DIR', str(SKILL / 'library' / 'assets' / 'made'))
    plan_path, vdir = sys.argv[1], sys.argv[2]
    files, problems, warnings = compile_plan(json.loads(pathlib.Path(plan_path).read_text(encoding='utf-8')), vdir)
    for w in warnings:
        print('WARNING', w)
    for q in problems:
        print('PROBLEM', q)
    if files:
        write(files, vdir)
        print('PLAN OK: wrote', ', '.join(files))
    sys.exit(1 if problems else 0)
