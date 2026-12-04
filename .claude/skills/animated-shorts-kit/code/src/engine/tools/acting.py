"""ENGINE: the acting director (deterministic). Measured from the 9 reference reels (4 fps strips): characters HOLD one pose
for the whole beat; at most ONE change per person per beat, landing on the word that names the action or emotion; only
the person who is quoted moves the mouth, and only while the quote is spoken; listeners stay still and look at the
speaker; a walk happens only when the line says someone walks/comes, and then they really cross the frame. No model
decides timing here: a model's acting entry is only a hint for WHICH pose, and it is dropped when it breaks these rules.

act(beat) -> per person {acts, look, talk, walk?}"""

import re
import unicodedata

HOLD_MIN = 1.0  # a pose is held at least this long (s) - no flicker
END_GUARD = 0.7  # no change in the last 0.7 s of a shot (it would be cut off)

# slot -> (hero pose, hero expression, others pose, others expression): the "resting" acting of each story beat
SLOT = {
    'hook': ('present', 'grin', 'idle', 'surprised'),
    'context': ('idle', 'neutral', 'idle', 'neutral'),
    'stakes': ('scratch', 'worried', 'idle', 'worried'),
    'hero': ('wave', 'smile', 'idle', 'neutral'),
    'offer': ('talk', 'happy', 'idle', 'surprised'),
    'taunt': ('idle', 'neutral', 'laugh', 'laugh'),
    'silence': ('idle', 'closed', 'idle', 'smug'),
    'struggle': ('tired', 'tired', 'idle', 'smirk'),
    'turn': ('eureka', 'grin', 'idle', 'surprised'),
    'process': ('present', 'determined', 'idle', 'neutral'),
    'market': ('present', 'happy', 'thumbs', 'happy'),
    'scale': ('proud', 'proud', 'idle', 'surprised'),
    'price': ('count', 'sly', 'idle', 'neutral'),
    'revenue': ('cheer', 'grin', 'clap', 'surprised'),
    'cost': ('think', 'worried', 'idle', 'neutral'),
    'net': ('cheer', 'laugh', 'idle', 'shock'),
    'mistake': ('facepalm', 'sad', 'idle', 'smirk'),
    'crisis': ('headhands', 'scared', 'idle', 'worried'),
    'insight': ('eureka', 'grin', 'idle', 'neutral'),
    'karma': ('proud', 'smug', 'slump', 'sad'),
    'explain': ('present', 'neutral', 'idle', 'neutral'),
    'contrast': ('cross', 'smug', 'idle', 'neutral'),
    'escalation': ('angry', 'angry', 'idle', 'worried'),
    'reveal': ('present', 'smug', 'idle', 'surprised'),
    'callback': ('proud', 'smug', 'idle', 'sad'),
    'moral': ('thumbs', 'proud', 'idle', 'happy'),
    'quote': ('talk', 'neutral', 'idle', 'neutral'),
    'cliff': ('scared', 'shock', 'scared', 'shock'),
    'twist': ('idle', 'surprised', 'idle', 'smug'),
}
# word that NAMES the action/feeling -> (action, expression); English line words and Roman Hinglish caption words
LEX = [
    (r'^(walk|walks|walked|walking|comes|came|enters|entered|arrives|arrived|aaya|aayi|pahuncha|pahunchi|chala|chali)$', 'walk', None),
    (r'^(runs?|ran|running|bhaga|bhagi|daud|dauda)$', 'run', 'scared'),
    (r'^(points?|pointed|pointing|ishara)$', 'point', None),
    (r'^(laugh|laughs|laughed|laughing|hansa|hansi|hansne|hans|hasne|hanse|mazak|haha)$', 'laugh', 'laugh'),
    (r'^(refuses?|refused|mana|inkaar)$', 'cross', 'angry'),
    (r'^(shrugs?|shrugged)$', 'shrug', 'confused'),
    (r'^(thinks?|thought|wonders?|socha|sochne|sochta|sochti|idea)$', 'think', 'thinking'),
    (r'^(cheers?|celebrates?|celebrated|khush|jeet|jeeta|jeeti)$', 'cheer', 'grin'),
    (r'^(pulls?|pulled|yanks?|grabs?|grabbed|kheecha|khincha|pakda|pakdi)$', 'pull', 'determined'),
    (r'^(push|pushes|pushed|dhakka)$', 'push', 'determined'),
    (r'^(waves?|waved)$', 'wave', 'smile'),
    (r'^(tired|exhausted|thak|thaka|thaki|thakaan)$', 'tired', 'tired'),
    (r'^(shows?|showed|presents?|dikhaya|dikhayi|dikhata)$', 'present', 'happy'),
    (r'^(holds?|held|lifts?|lifted|uthaya|uthayi|uthata|uthaunga|uthaoonga)$', 'hold_up', 'determined'),
    (r'^(carries|carried|carry|dhoya|dhota|laaya|laayi)$', 'carry', 'determined'),
    (r'^(writes?|wrote|signs?|signed|likha|likhi|hisaab|ledger)$', 'write', 'thinking'),
    (r'^(calls?|called|phone|phoned|rings?)$', 'phone', 'neutral'),
    (r'^(counts?|counted|gina|gini|ginti|paise|cash|money)$', 'count', 'sly'),
    (r'^(pours?|poured|daala|daali|dala)$', 'pour', 'determined'),
    (r'^(turns|turned|steers|steering|ghumaya|ghumata)$', 'wheel', 'determined'),
    (r'^(digs?|dug|digging|khoda|khodi|plants?|planted|boya)$', 'dig', 'determined'),
    (r'^(knocks?|knocked|khatkhataya)$', 'knock', 'neutral'),
    (r'^(claps?|clapped|taali|taaliyan)$', 'clap', 'grin'),
    (r'^(nods?|nodded|haan|yes|agrees?|agreed|maan|maana)$', 'nod', 'smile'),
    (r'^(no|nahi|nahin|never|kabhi)$', 'shake', 'determined'),
    (r'^(sits?|sat|baitha|baithi)$', 'sit', None),
    (r'^(kneels?|knelt)$', 'kneel', 'sad'),
    (r'^(namaste|pranam|jodkar)$', 'namaste', 'smile'),
    (r'^(salutes?|saluted)$', 'salute', 'proud'),
    (r'^(proud|garv)$', 'proud', 'proud'),
    (r'^(furious|angry|gussa|naraz|chidh)$', 'angry', 'rage'),
    (r'^(screams?|screamed|chillaya|chillayi|cheekh)$', 'headhands', 'scared'),
    (r'^(smiles?|smiled|muskuraya|muskurayi|muskuraate)$', None, 'closed'),
    (r'^(silent|chup|quiet)$', 'idle', 'closed'),
    (r'^(scared|afraid|dar|darr|dara|dari|terrified|ghabra|ghabraya)$', 'scared', 'scared'),
    (r'^(worried|pareshan|tension|chinta)$', 'scratch', 'worried'),
    (r'^(cries|cried|roya|royi|sad|udaas|dukhi)$', 'slump', 'cry'),
    (r'^(shocked|stunned|hairan|dang|unbelievable)$', 'headhands', 'shock'),
    (r'^(dance|dances|danced|nacha|nachi)$', 'dance', 'laugh'),
    (r'^(jumps?|jumped|kooda|uchhla)$', 'jump', 'grin'),
    (r'^(sneaks?|snuck|chupke|chori)$', 'sneak', 'sly'),
    (r'^(bows?|bowed|jhuka)$', 'bow', 'smile'),
    (r'^(stops?|stopped|ruko|ruka|ruki|roka)$', 'stop', 'determined'),
    (r'^(fool|foolish|pagal|bewakoof|stupid)$', 'facepalm', 'disgust'),
    (r'^(love|loves|loved|pyaar)$', None, 'love'),
    (r'^(bored|boring)$', 'idle', 'bored'),
]
QUOTE_VERB = re.compile(r'^(said|says|asked|asks|shouted|yelled|told|tells|replied|kaha|kahaa|bola|boli|bole|poocha|puchha|chillaya)$')
EXPR_OK = set(
    [
        "neutral",
        "happy",
        "smile",
        "grin",
        "laugh",
        "smug",
        "smirk",
        "proud",
        "sad",
        "cry",
        "worried",
        "scared",
        "shock",
        "surprised",
        "angry",
        "rage",
        "disgust",
        "confused",
        "bored",
        "tired",
        "closed",
        "wink",
        "love",
        "determined",
        "sly",
        "embarrassed",
        "nervous",
        "thinking",
        "dizzy",
        "fake",
    ]
)


def norm(w):
    return ''.join(c for c in unicodedata.normalize('NFKD', w.lower()) if c.isalnum())


def lexicon(words):
    """first action/emotion word of the shot -> (index, pose, expr) or None"""
    for i, (w, _, _) in enumerate(words):
        n = norm(w)
        for pat, pose, ex in LEX:
            if re.match(pat, n):
                return i, pose, ex
    return None


def direct(slot, roles, words, hints, speaker=None, quote_win=None, dur=3.0, slots=None):
    """roles: people in this shot (hero first if present); words: [[w, t0, t1]] beat-relative seconds;
    hints: {role: [(t, pose, expr)]} from the model (already mapped to kit names); speaker: role quoted in this shot;
    quote_win: (t0, t1) when the quote is spoken. -> {role: {'acts': [...], 'look': ..., 'talk': [...], 'walk': {...}}}"""
    hp, he, op, oe = SLOT.get(slot, ('idle', 'neutral', 'idle', 'neutral'))
    lx = lexicon(words)
    out = {}
    for r in roles:
        hero = r == 'hero'
        pose, expr = (hp, he) if hero else (op, oe)
        if speaker and r != speaker:
            pose = 'idle'  # listeners hold still
        if speaker and r == speaker and pose == 'idle':
            pose = 'talk'
        acts = [['start', pose, expr]]
        change = None
        h = [x for x in hints.get(r, []) if x[1] or x[2]]
        if h:  # the model's hint picks WHICH pose; code decides when it is allowed
            t, p, e = h[0]
            change = (t, p or pose, e if e in EXPR_OK else expr)
        elif lx and (hero or (speaker == r) or len(roles) == 1):
            i, p, e = lx
            change = (words[i][1], p or pose, e or expr)
        walk = None
        if change:
            t, p, e = change
            if p == 'walk':  # a walk only means something if they move: enter from the side to their slot
                if slots and r in slots and slots[r] in ('center', 'left', 'right'):
                    walk = {'from': 'far_left' if slots[r] != 'right' else 'far_right', 'start': max(0.0, t - 0.2), 'seconds': 1.4}
                change = None
            elif t < 0.35:
                acts = [['start', p, e]]
                change = None  # it lands at the start: that IS the beat's pose
            elif t > dur - END_GUARD or t < HOLD_MIN * 0.6:
                change = None
            elif (p, e) == (acts[0][1], acts[0][2]) or (p == 'idle' and acts[0][1] != 'idle'):
                change = None  # no-op or a gesture dropped back to idle mid-beat: hold the beat's pose instead
            else:
                acts.append([round(t, 2), p, e])
        tk = []
        if speaker == r and quote_win:
            a, b = max(0.0, quote_win[0]), min(dur, quote_win[1])
            if b - a > 0.3:
                tk = [[round(a, 2), round(b, 2)]]
        look = 'cam' if (slot in ('hook', 'reveal', 'moral', 'callback', 'net') and hero) or len(roles) == 1 else 'auto'
        if speaker and r != speaker and speaker in roles:
            look = speaker
        elif speaker == r and len(roles) > 1:
            look = next(x for x in roles if x != r)
        out[r] = {'acts': acts, 'look': look, 'talk': tk, 'walk': walk}
    return out


def quote_of(words, line):
    """(t0, t1) of a quoted part of the shot: text in quotes, or the words after a 'said/kaha' verb"""
    for i, (w, t0, _) in enumerate(words):
        if QUOTE_VERB.match(norm(w)) and i + 1 < len(words):
            return words[i + 1][1], words[-1][2]
    return None
