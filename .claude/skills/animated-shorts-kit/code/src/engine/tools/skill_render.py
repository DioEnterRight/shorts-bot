#!/usr/bin/env python3
"""ENGINE tool: a Cons & Coins skill video (timeline.json + script.json from cons-coins-hindi / cons-coins-english) -> the
kit's 3D picture, then the skill's caption/overlay/brand layer and mix on top -> final mp4.

  python3 skill_render.py <timeline.json> <script.json> <out dir> [--layer layer.mov] [--audio mix.wav] [--full] [--id cc_001]

What code decides (no model involved): kit beats = the skill's shots (the skill already cut them on words at the
reference's rhythm), cast -> kit characters, slots, camera keys -> kit keys (size, angle variety, height, push), poses ->
kit actions, props from the beat's `props` field or - when a model left it out - from keywords in its `visual` text,
light per shot, edits (Hindi: hard cuts; English: dissolves / whips / travel). The kit's gates + the deterministic solver
(solve.py) then repair framing. Nothing here invents story: it only stages what the script says."""

import json
import os
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import acting as director
import plan as planc
import solve as solver

CODE = planc.CODE

# ---------------------------------------------------------------- vocab maps (skill -> kit)
# one step wider than the skill's word: the 3D cast has big heads, and the references show the world around people
SIZE = {'EWS': 'EWS', 'WS': 'EWS', 'FS': 'WS', 'MS': 'FS', 'MCU': 'MS', 'CU': 'MCU', 'ECU': 'CU', 'insert': 'CU', 'aerial': 'WS', 'pov': 'MS'}
TIGHT = {'MS', 'MCU', 'CU', 'ECU'}
HEIGHT = {'EWS': 14, 'WS': 10, 'FS': 7, 'MS': 4, 'MCU': 3, 'CU': 2, 'ECU': 2}
POSE = {  # skill pose -> kit action
    'idle': 'idle',
    'wave': 'wave',
    'arms_up': 'cheer',
    'hand_hip': 'proud',
    'point': 'point',
    'head_scratch': 'scratch',
    'talk': 'talk',
    'arms_crossed': 'cross',
    'hold_up': 'hold_up',
    'walk': 'walk',
    'run': 'run',
    'shrug': 'shrug',
    'hands_up': 'headhands',
    'grab': 'pull',
    'pour': 'pour',
    'sit': 'sit',
    'lean': 'lookSide',
}
EXPR = {  # skill expression -> kit expression
    'smile': 'smile',
    'calm_closed': 'closed',
    'shout': 'surprised',
    'worried': 'worried',
    'confused': 'confused',
    'sad': 'sad',
    'laugh': 'laugh',
    'shock': 'shock',
    'proud': 'proud',
    'neutral': 'neutral',
    'smug': 'smug',
    'angry': 'angry',
    'furious': 'rage',
    'scream': 'scared',
    'grin': 'grin',
    'sly': 'sly',
    'calm': 'closed',
}
EN_ROLE = {
    'owner': 'man',
    'rival': 'showman',
    'boss': 'banker',
    'worker': 'mechanic',
    'clerk': 'youngman',
    'cop': 'cop',
    'captain': 'captain',
    'cook': 'chef',
    'pirate': 'pirate',
    'widow': 'widow',
    'doctor': 'doctor',
    'neighbour': 'woman',
    'kid': 'kid',
    'official': 'judge',
    'banker': 'banker',
    'robber': 'robber',
    'customer': 'shopper',
    'narrator_you': 'youngman',
}
ROBBER_ROLES = {'robber', 'thief', 'burglar', 'gang', 'chor', 'daku', 'lutera'}
ROBBER_LOOK = {
    'outfit': 'suit',
    'main': '#3a3a48',
    'second': '#e8e0d0',
    'accent': '#2a2630',
    'pants': '#2a2a34',
    'hat': 'beret',
    'hatCol': '#2a2630',
    'mask': True,
}
SPARE = ['youngman', 'woman', 'oldman', 'shopper', 'teacher', 'mechanic', 'nurse', 'paperboy', 'rancher', 'magee']
SPARE_HI = ['uncle_shirt', 'thelewala', 'chaiwala', 'contractor', 'nursery_owner', 'village_women', 'aunty', 'elder_farmer', 'dhaba_owner', 'aadhati']
FALLBACK_SPOT = {'hi': 'bazaar_street', 'en': 'street'}
EN_SET = {'office': 'office', 'ship_deck': 'ship_deck'}  # skill set id -> spot (identity unless listed)
# script-aware sub-places: the beat's visual text picks the room inside a set (first match wins; else the default)
SUBPLACE = {
    'bank': (
        [
            (r'vault|combination|\bdial\b|\bbolt|clockwork|handle|safe-deposit', 'bank_vault'),
            (r"office|banker'?s? desk|at his desk", 'bank_office'),
            (r'outside|sidewalk|street|front of|exterior|queues? outside', 'bank'),
            (r'lobby|teller|counter|queue|cashier|inside', 'bank_lobby'),
        ],
        'bank_lobby',
    )
}
# plural groups in the visual text -> that many distinct people for the role (each its own character, same costume)
NUMW = {'two': 2, 'three': 3, 'four': 4, 'pair': 2, 'couple': 2}
GROUPW = r'gang|group|crowd|line|men|robbers|thieves|bankers|workers|customers|people|shadows|pirates|sailors|kids|women'

# visual-text keywords -> parametric thing (first match wins per keyword; colour from colour words / product words)
KEYWORDS = [
    (r'heap|pile|mound|dher|mountain', 'pile'),
    (r'sack|bori|bag', 'sacks'),
    (r'crate|peti', 'crates'),
    (r'basket|tokri', 'basket'),
    (r'thela|handcart|\bcart\b|vendor cart', 'thela'),
    (r'stall|counter|dukaan', 'stall'),
    (r'shredder|machine|grinder|mixer|packing', 'machine'),
    (r'press', 'press'),
    (r'drum|barrel', 'drum'),
    (r'\bpots?\b|plants?|gamla', 'pots'),
    (r'tarp|drying|spread', 'tarp'),
    (r'table', 'table'),
    (r'tempo|van|three-wheeler|auto', 'tempo'),
    (r'bricks?|blocks?|packets?|boxes', 'bricks'),
    (r'\bcash\b|\bnotes\b|\bmoney\b|rupee', 'cash'),
    (r'chalkboard|blackboard|notice', 'board'),
    (r'sign ?board|signboard', 'sign'),
    (r'scale|taraju|weigh', 'scale'),
    (r'tandoor|oven', 'tandoor'),
    (r'charpai|\bcot\b', 'charpai'),
    (r'bucket|balti', 'bucket'),
    (r'shelf|rack', 'shelf'),
    (r'cycle|bicycle', 'cycle'),
    (r'vault door|round (?:steel )?door|vault', 'vault_door'),
    (r'clockwork|clocks?\b|timer', 'clock'),
    (r'\bbolt', 'bolt'),
    (r'bags? of cash|money ?bags?|sacks? of money|loot', 'money_bag'),
    (r'\block\b|padlock', 'padlock'),
    (r'teller', 'teller_counter'),
    (r'safe-deposit|deposit boxes', 'deposit_wall'),
    (r'coffin', 'coffin'),
    (r'telephone|\bphone', 'phone'),
    (r'\bcar\b', 'car'),
    (r'safe|strongbox', 'safe'),
    (r'desk|ledger|bahi', 'desk'),
    (r'lantern|lamp', 'lamp'),
    (r'\bbell\b', 'bell'),
    (r'rope|chain', 'rope'),
    (r'boat', 'boat'),
]
COLORWORDS = [
    (r'marigold|gende|genda', 'marigold'),
    (r'coconut|husk|nariyal', 'husk'),
    (r'\bash\b|charcoal|\bcoal\b|raakh|rakh', 'ash'),
    (r'onion|pyaaz', 'purple'),
    (r'sand|ret', 'tan'),
    (r'cement|grey|gravel', 'grey'),
    (r'flower|phool', 'pink'),
    (r'gold', 'gold'),
    (r'green', 'green'),
    (r'red|tomato', 'red'),
    (r'yellow|turmeric|haldi', 'yellow'),
    (r'blue', 'blue'),
    (r'brown|cocopeat', 'brown'),
    (r'white|milk|rice', 'white'),
    (r'orange', 'orange'),
]
BIG = {k for k, v in planc.THINGS.items() if v.get('big')}


COLOR_HEX = {
    'red': '#d0432f',
    'orange': '#ef8a2a',
    'yellow': '#f2c23a',
    'green': '#4a9a5a',
    'darkgreen': '#2f6a3a',
    'blue': '#3a78c0',
    'navy': '#26324e',
    'brown': '#7a5440',
    'tan': '#c9a26a',
    'white': '#f4f1ea',
    'black': '#2a2630',
    'grey': '#8a8a94',
    'gray': '#8a8a94',
    'pink': '#e07a9a',
    'purple': '#7a4aa0',
    'gold': '#e9b64a',
    'cream': '#f6e7b4',
    'teal': '#2f8a86',
    'maroon': '#7a2a3a',
}


def color_hex(c):
    c = str(c).strip().lower()
    return c if c.startswith('#') else COLOR_HEX.get(c, '#8a8a94')


def _secs(f):
    return round(f / 30.0, 3)


def words_of(tl):
    out = []
    for c in tl['captions']:
        for w in c['words']:
            out.append([w['w'], _secs(w['start_f']), _secs(max(w['end_f'], w['start_f'] + 2))])
    out.sort(key=lambda x: x[1])
    return out


def timeline_ts(tl, shots, words):
    sr = {planc.beat_name(i): _secs(s['start_f']) for i, s in enumerate(shots)}
    sr[planc.beat_name(0)] = 0.0
    end = round(tl['duration_f'] / 30.0, 3)
    caps = []
    for c in tl['captions']:
        idx = [i for i, w in enumerate(words) if any(abs(w[1] - _secs(x['start_f'])) < 1e-6 and w[0] == x['w'] for x in c['words'])]
        if idx:
            caps.append([min(idx), max(idx)])
    return f"""// GENERATED by engine/tools/skill_render.py from the skill's timeline.json (real voice timings)
export const FPS = 30;
export const WORDS: [string, number, number][] = {json.dumps(words, ensure_ascii=False)};
export const CAPS: [number, number][] = {json.dumps(caps)};
export const SHOT_START: Record<string, number> = {json.dumps({k: round(v * 30) for k, v in sr.items()})};
export const SHOT_REAL: Record<string, number> = {json.dumps(sr)};
export const OLD_TOTAL = {tl['duration_f']};
export const WORDS_REAL = WORDS;
export const END_REAL = {end};
export const VOICE_END = {end};
export const WARP: [number, number][] = [[0, 0], [{end}, {end}]];
export const warp = (t: number) => t;
"""


def cast_map(script, lang):
    used, out = set(), {}
    for c in script.get('cast', []):
        want = c.get('kit_id') if lang == 'en' else c.get('role_id')
        if lang == 'en' and want not in planc.WHO:
            want = EN_ROLE.get(c.get('role_id'), 'youngman')
        if want not in planc.WHO or want in used:
            want = next(w for w in (SPARE_HI if lang == 'hi' else SPARE) if w not in used)
        used.add(want)
        out[c['role']] = want
    vis = ' '.join((b.get('visual') or '') for b in (script.get('scenes') or script.get('beats') or []))
    for c in list(script.get('cast', [])):
        for k in range(2, group_size(c['role'], vis) + 1):
            gang = ['robber2', 'robber3'] if out.get(c['role']) == 'robber' else []  # a robber gang: the masked robber ids first
            pool = [w for w in gang + (SPARE_HI if lang == 'hi' else SPARE) if w not in used and w in planc.WHO]
            if pool:
                used.add(pool[0])
                out[f"{c['role']}_{k}"] = pool[0]
    return out


def place_of(set_id, visual, lang):
    sp = EN_SET.get(set_id, set_id)
    if sp in SUBPLACE:
        rules, dflt = SUBPLACE[sp]
        t = (visual or '').lower()
        sp = next((pl for pat, pl in rules if re.search(pat, t)), dflt)
    return sp if sp in planc.SPOTS else FALLBACK_SPOT[lang]


def group_size(role, visual):
    """how many people a role stands for in this beat: 'three masked shadows' -> 3, 'robbers'/'masked men' -> 3, else 1"""
    t = (visual or '').lower()
    for m in re.finditer(r'\b(two|three|four|pair|couple|a line|a gang|a group|a crowd)\b(?: of)?(?:\s+\w+){0,2}?\s+(' + GROUPW + r')\b', t):
        n = NUMW.get(m.group(1), 3)
        if role in m.group(0) or m.group(2).rstrip('s') in role or role.rstrip('s') in m.group(2):
            return n
        if m.group(2) in ('men', 'shadows', 'people') and role in ('robber', 'thief', 'pirate'):
            return n
    if re.search(r'\b' + re.escape(role) + r's\b', t) or (role in ('robber', 'thief') and re.search(r'masked men|\bgang\b', t)):
        return 3
    return 1


def place_kinds(spot):
    P = planc.PLACES.get(spot, {})
    return {e.get('kind') for e in P.get('els', []) if e.get('el') == 'thing'}


def things_from(beat, lang):
    """the beat's own `props` (model-chosen) or, if absent, keyword props from its visual text (max 2)"""
    if isinstance(beat.get('props'), list) and beat['props']:
        out = []
        for p in beat['props'][:3]:
            if isinstance(p, dict) and p.get('thing') in planc.THINGS:
                out.append({'thing': p['thing'], 'color': p.get('color'), 'label': p.get('label')})
        return out
    text = (beat.get('visual') or '').lower()
    out, seen = [], set()
    for pat, kind in KEYWORDS:
        m = re.search(pat, text)
        if m and kind not in seen:
            seen.add(kind)
            window = text[max(0, m.start() - 40) : m.end() + 40]
            color = next((c for p, c in COLORWORDS if re.search(p, window)), None)
            out.append({'thing': kind, 'color': color, '_pos': m.start()})
    out.sort(key=lambda x: x['_pos'])
    for o in out:
        o.pop('_pos')
    labels = beat.get('diegetic_text') or []
    if labels and out:
        out[0]['label'] = labels[0]
    elif labels:
        out.append({'thing': 'sign', 'label': labels[0]})
    return out[:2]


SLOTS_FOR = {1: ['center'], 2: ['left', 'right'], 3: ['left', 'center', 'right'], 4: ['far_left', 'left', 'right', 'far_right']}
ANGLES = [12, -18, 6, -12, 20, -4, 15, -22]


def build_plan(tl, script, lang):
    scenes = script.get('scenes') or script.get('beats')
    shots = tl['shots']
    cast = cast_map(script, lang)
    global WORDS_ALL
    WORDS_ALL = words_of(tl)
    beats_tl = tl['beats']
    acting = sorted(tl.get('acting', []), key=lambda a: a['f'])
    spots, plan_beats = [], []
    for i, s in enumerate(shots):
        spots.append(place_of(s.get('set'), scenes[s['beat']].get('visual', ''), lang))
    scene_first = {}
    for i, sp in enumerate(spots):
        tin = (shots[i].get('transition_in') or {}).get('kind', 'none')
        if i == 0 or sp != spots[i - 1] or lang == 'hi' or tin in ('cut', 'dissolve'):
            scene_first[i] = True
    for i, s in enumerate(shots):
        b = beats_tl[s['beat']]
        sc = scenes[s['beat']]
        spot = spots[i]
        f0, f1 = s['start_f'], s['end_f']
        roles = [r for r in (b.get('people') or sc.get('people') or []) if r in cast][:4]
        insert = spot == 'desk_insert' or s.get('shot') == 'insert'
        if spot == 'desk_insert':
            roles = []  # money insert: ledger, cash, calculator on the desk - no person
        elif not roles and sc.get('people') == [] and things_from(sc, lang):
            roles = []  # an object beat (a bolt, a clock): the camera shows the object, not a person (spec 4.2)
        elif not roles and 'hero' in cast:
            roles = ['hero']
        grown = []
        for r in roles:  # a plural role in the visual text becomes that many distinct people (clones keep the role's costume)
            grown.append(r)
            for k in range(2, group_size(r, sc.get('visual', '')) + 1):
                if f'{r}_{k}' in cast and len(grown) < 4:
                    grown.append(f'{r}_{k}')
        roles = grown
        slots = SLOTS_FOR[max(1, len(roles))] if roles else []
        if 'hero' in roles and len(roles) == 2:  # hero keeps screen right in two-shots (refs: hero listens, the other talks)
            roles = [r for r in roles if r != 'hero'] + ['hero']
        # acting: code decides (acting.py) - one held pose, <= 1 change on the action word, mouths only for the quoted speaker
        dur = (f1 - f0) / 30.0
        wl = [[w[0], round(w[1] - f0 / 30.0, 3), round(w[2] - f0 / 30.0, 3)] for w in WORDS_ALL if f0 / 30.0 - 0.01 <= w[1] < f1 / 30.0 - 0.01]
        hints = {}
        for a in acting:
            if a['who'] in roles and f0 <= a['f'] < f1:
                hints.setdefault(a['who'], []).append(
                    (
                        round((a['f'] - f0) / 30.0, 2),
                        POSE.get(a.get('pose'), a.get('pose') if a.get('pose') in planc.ACTS else None),
                        EXPR.get(a.get('expression'), a.get('expression') if a.get('expression') in planc.EXPR else None),
                    )
                )
        speaker, qwin = None, None
        for o in tl.get('overlays', []):
            if o.get('kind') == 'bubble' and o['enter_f'] < f1 and o.get('exit_f', f1) > f0:
                speaker = o.get('speaker') or (next((r for r in roles if r != 'hero'), None) if b.get('slot') in ('taunt', 'mockery') else 'hero')
                qwin = ((o['enter_f'] - f0) / 30.0, (min(o.get('exit_f', f1), f1) - f0) / 30.0)
        if speaker not in roles:
            speaker, qwin = None, None
        if not speaker:
            q = director.quote_of(wl, sc.get('line', ''))
            if q and b.get('slot') in ('offer', 'taunt', 'quote', 'stakes', 'escalation'):
                speaker = next((r for r in roles if r != 'hero'), 'hero') if b.get('slot') in ('taunt', 'stakes', 'escalation') else 'hero'
                speaker, qwin = (speaker, q) if speaker in roles else (None, None)
        slot_of = dict(zip(roles, slots))
        acted = director.direct(b.get('slot', ''), roles, wl, hints, speaker, qwin, dur, slot_of)
        people = []
        taken_slots = set(slots)
        for r, slot in zip(roles, slots):
            d = acted[r]
            p = {'role': r, 'at': slot, 'look': d['look'], 'acts': d['acts']}
            if d['talk']:
                p['talk'] = d['talk']
            if d['walk'] and d['walk']['from'] not in taken_slots and i in scene_first:
                p['at'] = d['walk']['from']
                taken_slots.add(d['walk']['from'])
                p['walk'] = {'to': slot, 'start': d['walk']['start'], 'seconds': d['walk']['seconds']}
            people.append(p)
        # props: declared once per scene (they stay until the cut away)
        props = []
        if i in scene_first:
            taken = set(slots)
            free = [
                k for k in (['center', 'left', 'right'] if not roles else []) + ['back_left', 'back_right', 'back', 'far_left', 'far_right'] if k not in taken
            ]  # an object shot: the object stands front and centre
            j = i
            things = []
            while j < len(shots) and (j == i or j not in scene_first):
                for t in things_from(scenes[shots[j]['beat']], lang):
                    if t['thing'] not in [x['thing'] for x in things]:
                        things.append(t)
                j += 1
            have = place_kinds(spot)
            things = [t for t in things if t['thing'] not in have and not (t['thing'] == 'safe' and 'vault_door' in have)]
            if spot == 'desk_insert':
                things = [{'thing': 'desk'}]
            for k, t in enumerate(things[:3]):
                if not free:
                    break
                slot = (
                    'center' if spot == 'desk_insert' else next((x for x in free if x.startswith('back')), free[0]) if t['thing'] in BIG and roles else free[0]
                )
                if slot in free:
                    free.remove(slot)
                q = {'name': f"{t['thing']}{i + 1}", 'thing': t['thing'], 'at': slot, 'story': True}  # named by the script: may recur
                if t.get('color'):
                    q['color'] = t['color']
                if t.get('label'):
                    q['label'] = t['label']
                props.append(q)
        # camera keys
        keys, last = [], -9
        size0 = SIZE.get(s.get('shot', 'MS'), 'MS')
        base_angle = ANGLES[i % len(ANGLES)]
        ck = s.get('camera_keys') or [{'f': f0, 'shot': s.get('shot', 'MS')}]
        for k, c in enumerate(ck):
            t = (c['f'] - f0) / 30.0
            if c['f'] >= f1 - 6 and k > 0:
                continue
            if t - last < 0.8:
                continue
            size = SIZE.get(c.get('shot') or size0, size0)
            if qwin and size in TIGHT | {'FS'}:  # a speech bubble needs room above/beside the speaker's big head
                size = 'WS'
            subj = c.get('on') or c.get('subject') or 'hero'
            on = [subj] if subj in roles else roles[:1]
            if (k == 0 or qwin) and len(roles) > 1 and size in ('MS', 'FS', 'WS', 'EWS'):
                on = roles[:3]  # a quoted line stays a group shot: heads small enough to leave the bubble room
            if spot == 'desk_insert':
                on = ['prop:' + props[0]['name']] if props else on
                size = 'CU'
            elif insert and props:
                on = [roles[0], 'prop:' + props[0]['name']] if roles else ['prop:' + props[0]['name']]
            if not on:
                on = ['prop:' + props[0]['name']] if props else []
            if not on:
                continue
            mv = c.get('move') or s.get('move') or 'push'
            key = {
                'at': 'start' if k == 0 or t < 0.05 else round(t, 2),
                'on': on,
                'size': size,
                'angle': base_angle + (0 if k == 0 else (-10 if k % 2 else 10)),
                'height': 38 if (s.get('shot') == 'aerial' and k == 0) or spot == 'desk_insert' else HEIGHT[size] + (6 if mv == 'crane' else 0),
                'push': 1.0 if mv == 'static' else 1.08 if mv in ('push', 'creep', 'travel') else 1.04,
            }
            if mv in ('pull',):
                key['move'] = 'pullpush'
            elif mv in ('pan', 'truck', 'track'):
                key['move'] = 'pan'
            elif mv == 'whip' and k > 0:
                key['move'] = 'whip'
            keys.append(key)
            last = t
        dur = (f1 - f0) / 30.0
        if len(keys) == 1 and dur > 3.2:  # never hold still: a slow drift key lands mid-shot (kit grammar: a move every ~2 s)
            k2 = dict(keys[0], at=round(dur * 0.55, 2), angle=keys[0]['angle'] + (8 if i % 2 else -8), push=1.06)
            k2.pop('move', None)
            keys.append(k2)
        beat = {
            'spot': spot,
            'why': f"{b.get('slot', '')}: {(sc.get('visual') or '')[:90]}",
            'light': s.get('light', 'day'),
            'people': people,
            'props': props,
            'camera': keys,
        }
        tin = (s.get('transition_in') or {}).get('kind', 'none')
        if i > 0:
            if lang == 'hi':
                beat['cut'] = True  # Hindi refs: hard cuts only (R5 whips are camera keys)
            elif tin == 'dissolve':
                beat['edit'] = 'dissolve'
                beat['edit_frames'] = (s.get('transition_in') or {}).get('frames', 4)
                beat['cut'] = True
            elif tin == 'cut':
                beat['cut'] = True
            elif tin == 'whip':
                beat['cut'] = False
                if keys:
                    keys[0]['move'] = 'whip'
        plan_beats.append(beat)
    ou = tl.get('outro') or {}
    if ou.get('start_f') and ou['start_f'] < tl['duration_f'] and shots[-1]['end_f'] <= ou['start_f'] + 1:
        # outro: back to the opening place with nobody in it - the end card sits over the world, never over a face
        shots = shots + [{'start_f': ou['start_f'], 'end_f': tl['duration_f'], 'set': shots[0].get('set'), 'light': shots[0].get('light', 'day'), 'shot': 'WS'}]
        plan_beats.append(
            {
                'spot': spots[0],
                'why': 'outro: the opening place, empty, under the end card',
                'light': shots[0].get('light', 'day'),
                'people': [],
                'props': [{'name': 'brand', 'thing': 'sign', 'at': 'center', 'label': 'CONS & COINS'}],
                'cut': True,
                'camera': [{'at': 'start', 'on': ['prop:brand'], 'size': 'WS', 'angle': 14, 'height': 9, 'push': 1.06}],
            }
        )
    costumes = {}
    for c in script.get('cast', []):
        cos = c.get('costume')
        if isinstance(cos, dict) and c.get('role') in cast:
            q = {}
            for k_in, k_out in (
                ('outfit', 'outfit'),
                ('main', 'main'),
                ('second', 'second'),
                ('accent', 'accent'),
                ('pants', 'pants'),
                ('hat_color', 'hatCol'),
            ):
                if cos.get(k_in):
                    q[k_out] = cos[k_in] if k_in == 'outfit' else color_hex(cos[k_in])
            if cos.get('hat'):
                q['hat'] = cos['hat'] if cos['hat'] != 'none' else ''
            for b_ in ('glasses', 'mustache', 'apron', 'mask'):
                if isinstance(cos.get(b_), bool):
                    q[b_] = cos[b_]
            costumes[c['role']] = q
    for c in script.get('cast', []):  # a robber nobody dressed still reads as a robber: dark clothes, cap, eye mask
        if c.get('role') in cast and c['role'] in ROBBER_ROLES and c['role'] not in costumes and not cast[c['role']].startswith('robber'):
            costumes[c['role']] = dict(ROBBER_LOOK)
    for r in list(cast):
        base = re.sub(r'_\d$', '', r)
        if base != r and base in costumes:
            costumes[r] = dict(costumes[base])
    return {'cast': cast, 'beats': plan_beats, 'captions': False, 'scene_on_cut': True, 'costumes': costumes}, shots


def render(vid, comp, out, frames=None):
    env = dict(os.environ, VIDEO=vid)
    cmd = [
        'npx',
        'remotion',
        'render',
        'src/index.ts',
        comp,
        str(out),
        '--gl=swangle',
        '--codec',
        'h264',
        '--crf',
        '16',
        '--concurrency=100%',
        '--timeout=240000',
        '--log=error',
    ]
    if frames:
        cmd += ['--frames', frames]
    subprocess.run(cmd, cwd=CODE, env=env, check=True)


def composite(pic, layer, audio, out):
    cmd = ['ffmpeg', '-y', '-v', 'error', '-i', str(pic)]
    fc, maps = None, ['-map', '0:v']
    if layer:
        cmd += ['-i', str(layer)]
        fc = '[1:v]scale={w}:-1[l];[0:v][l]overlay=0:0:format=auto[v]'
    if audio:
        cmd += ['-i', str(audio)]
    w = (
        subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', str(pic)])
        .decode()
        .strip()
        .strip(',')
    )
    if fc:
        cmd += ['-filter_complex', fc.format(w=w)]
        maps = ['-map', '[v]']
    if audio:
        maps += ['-map', f'{2 if layer else 1}:a']
    cmd += maps + ['-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
    if audio:
        cmd += ['-c:a', 'aac', '-b:a', '192k', '-shortest']
    subprocess.run(cmd + [str(out)], check=True)


def main(a):
    tl_p, sc_p, outdir = pathlib.Path(a[0]), pathlib.Path(a[1]), pathlib.Path(a[2])
    opt = {a[i]: (a[i + 1] if i + 1 < len(a) and not a[i + 1].startswith('--') else True) for i in range(3, len(a)) if a[i].startswith('--')}
    tl, script = json.loads(tl_p.read_text(encoding='utf-8')), json.loads(sc_p.read_text(encoding='utf-8'))
    lang = script.get('lang') or ('hi' if str(tl.get('reference', '')).startswith('R') else 'en')
    vid = opt.get('--id') or f"cc_{lang}_{tl.get('reference', 'x')}".lower()
    vdir = CODE / 'src' / 'videos' / vid
    vdir.mkdir(parents=True, exist_ok=True)
    words = words_of(tl)
    plan, shots = build_plan(tl, script, lang)
    (vdir / 'timeline.ts').write_text(timeline_ts(tl, shots, words), encoding='utf-8')
    (vdir / 'plan.in.json').write_text(json.dumps(plan, indent=1, ensure_ascii=False), encoding='utf-8')
    keep = [
        ln
        for ln in ((vdir / 'set.tsx').read_text(encoding='utf-8').splitlines() if (vdir / 'set.tsx').exists() else [])
        if ln.startswith(('export const AUDIO', 'export const LAYER'))
    ]  # the composite's layer/mix survive a re-plan
    res = solver.solve(vid, vdir, plan, vid, rounds=int(opt.get('--rounds', 24)))
    if keep and (vdir / 'set.tsx').exists():
        st = (vdir / 'set.tsx').read_text(encoding='utf-8')
        st = '\n'.join(ln for ln in st.splitlines() if not ln.startswith(('export const AUDIO', 'export const LAYER'))) + '\n' + '\n'.join(keep) + '\n'
        (vdir / 'set.tsx').write_text(st, encoding='utf-8')
    outdir.mkdir(parents=True, exist_ok=True)
    (outdir / 'gates.txt').write_text(
        (res.get('report') or '') + '\n' + '\n'.join(res.get('problems') or []) + '\n' + '\n'.join('WARNING ' + w for w in res.get('warnings') or []),
        encoding='utf-8',
    )
    (outdir / 'plan.json').write_text(json.dumps(res['plan'], indent=1, ensure_ascii=False), encoding='utf-8')
    if not res.get('files'):
        sys.exit('PLAN FAILED:\n' + '\n'.join(res.get('problems') or []))
    if not res['ok']:
        print(f"WARNING: {len(res['fails'])} gate failure(s) left after the solver (see gates.txt)", file=sys.stderr)
    faces = subprocess.run(
        ['npx', 'tsx', '--tsconfig', f'src/videos/{vid}/tsconfig.json', 'src/engine/check/faces.ts'],
        cwd=CODE,
        env=dict(os.environ, VIDEO=vid),
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    inv = {w: r for r, w in res['plan'].get('cast', {}).items()}
    fj = json.loads(faces)
    fj['frames'] = [[b[:4] + [inv.get(re.sub(r'_c$', '', str(b[4])), str(b[4]))] for b in fr] for fr in fj['frames']]  # kit id -> script role
    (outdir / 'faces.json').write_text(json.dumps(fj, separators=(',', ':')))  # for the skill's layer: pop-ups avoid faces, bubbles follow the speaker
    if opt.get('--plan-only'):
        return
    pic = outdir / ('picture_full.mp4' if opt.get('--full') else 'picture.mp4')
    render(vid, 'Video' if opt.get('--full') else 'Preview', pic, opt.get('--frames'))
    layer, audio = opt.get('--layer'), opt.get('--audio')
    composite(pic, layer, audio, outdir / 'video.mp4')
    print('OK', outdir / 'video.mp4')


if __name__ == '__main__':
    main(sys.argv[1:])
