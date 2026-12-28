"""Second sound edit for the 30 fps train-robbery proof. No network or voice generation.

Usage: python sz/ours/tools/rail_mix.py <episode> <new output dir>
Keep the narration clock separate from the picture clock. Effects use the latter.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import sz_sound as sound
from pipeline.sz_loud import SR, fade, limit, lufs, make_room, place, ride, true_peak


def picture_clock(ep):
    picture = ep / 'picture_timeline.json'
    narration = sound.read(ep / 'timeline.json')
    if not picture.exists() and sound.read(ep / 'audio/voice.json')['lang'] != 'en':
        raise ValueError('Translated film needs its picture timeline')
    clock = sound.read(picture) if picture.exists() else narration
    words = clock['words']
    if len(words) < 108 or any(words[i]['w'].lower().strip('.,') != w for i, w in
                               [(15, 'glove'), (22, 'lit'), (32, 'driver'), (107, 'fingerprints')]):
        raise ValueError('Unexpected edit. Check picture anchors before using rail cues')
    return np.array([w['t0'] for w in words]), narration


def contacts(t):
    # Follow the cover, lamp fade, brake curve, .62 s sack cycle, reach and note physics in film.js.
    hits = [
        ('glove settles', t[16]+.25, 'cloth_05', -14),
        ('relay closes', t[22]+.08, 'metal_03', -16),
        ('brake linkage', t[32]-.1, 'metal_07', -17),
        ('sack transfer', t[34]+2*.62, 'cloth_04', -17),
        ('sack transfer', t[34]+4*.62, 'cloth_06', -17),
        ('sack lands', t[34]+7*.62, 'thump_03', -19),
        ('piece on board', t[82], 'coins_06', -15),
        ('notes leave hand', t[84]-.1, 'paper_01', -14),
        ('notes flutter', t[84]+.14, 'paper_04', -20),
        ('wipe across board', t[90]+.12, 'cloth_01', -16),
        ('wipe back', t[90]+.46, 'cloth_02', -19),
        ('dusting', t[105], 'cloth_03', -19),
    ]
    return sorted((round(time*30), name, key, level) for name, time, key, level in hits)


def clean_english(y):
    """Light de-essing and DC/rumble removal. No speed change, gates or syllable cuts."""
    v = sosfilt(butter(2, 58, btype='highpass', fs=SR, output='sos'), y)
    hiss = sosfilt(butter(2, 5400, btype='highpass', fs=SR, output='sos'), v)
    def power(x):
        return np.maximum(0, uniform_filter1d(x*x, SR//60))
    sibilance = power(hiss)/(power(v)+.000015)
    return v - hiss * uniform_filter1d(np.clip((sibilance-.18)*.55, 0, .24), SR//100)


def underscore(n, t):
    """Original bowed fifths and soft felt notes. One clock with the scene changes, no drum loop."""
    bed = np.zeros((n, 2))
    def phrase(start, end, notes, decay):
        for j, key in enumerate(notes):
            at = start + j*.22
            if end-at < .2:
                continue
            a = np.arange(round((end-at)*SR))/SR
            f = 440*2**((key-69)/12)
            phase = 2*np.pi*f*a + .04*np.sin(2*np.pi*.55*a+j)
            env = (1-np.exp(-a/.115))*np.exp(-a/decay)*np.minimum(1,(end-at-a)/.48)**2
            x = env*(np.sin(phase)+.19*np.sin(phase*2.001)+.054*np.sin(phase*3.002))
            pan = .13*(-1)**j
            place(bed, x[:, None]*[1-pan, 1+pan], at)
    phrase(.15, t[26]+.24, [45,52,59], 6)
    phrase(t[26], t[56]+.24, [41,48,57,64], 5)
    phrase(t[56], t[68]+.45, [48,55,62], 3)
    phrase(t[68]+.25, t[87]+.2, [50,57,65], 3)
    # Let "Almost" hang in room tone. Bring back the opening fifth at the reveal.
    phrase(t[103], n/SR-.18, [45,52,60,64], 5)
    phrase(t[107]+.4, n/SR-.12, [57,64,71], 3.8)
    return bed


def render(ep, out):
    t, tl = picture_clock(ep)
    lang = sound.read(ep/'audio/voice.json')['lang']
    y, rate = sf.read(ep/'audio/vo.wav')
    if rate != SR or y.ndim != 1:
        raise ValueError('Expected a mono 48 kHz narration')
    n = round(sound.film_end(tl)*SR)
    if n < len(y) or t[107] >= n/SR:
        raise ValueError('Narration or picture extends past the mix')
    out.mkdir(parents=True, exist_ok=True)
    original = np.repeat(np.pad(y,(0,n-len(y)))[:,None],2,axis=1)
    voice = original.copy()
    if lang == 'en':
        voice[:] = clean_english(voice[:,0])[:,None]
    vl = lufs(voice)
    idx = sound.index()['sfx']
    beds = np.zeros_like(voice)
    hits = np.zeros_like(voice)
    log = []
    for start,end,key,db in [(0,t[56]+.15,'amb_night_01',-31),
                             (t[26]-.32,t[34]+.15,'train_03',-19),
                             (t[56]-.2,t[68]+.2,'amb_birds_01',-28),
                             (t[68]-.25,n/SR,'amb_wind_01',-35)]:
        e = dict(kind='bed',event='ambience',dur=end-start,db=db,fade=.3)
        x,_ = sound.cue_sound(e,idx[key],sound.LIB,vl)
        place(beds,x,start)
    for frame,name,key,db in contacts(t):
        e = dict(kind='hit',db=db)
        x,_ = sound.cue_sound(e,idx[key],sound.LIB,vl)
        x *= min(1, .32*np.max(abs(voice))/max(np.max(abs(x)),1e-8))
        lead = sound.peak_at(x)
        place(hits,x,frame/30-lead)
        log.append(dict(frame=frame, action=name, source=key, peak_sample=round((frame/30-lead)*SR)+round(lead*SR)))
    music = make_room(underscore(n,t))
    music *= ride(n,[(0,0),(t[26],-2),(t[56],0),(t[68],-2),(t[87],-3),(n/SR,0)])[:,None]
    music *= 10**((vl-24-lufs(music))/20)
    beds = make_room(beds)
    summary = {'language':lang,'cues':log,'voice_lufs':vl,'music_lufs':lufs(music),'fx_lufs':lufs(beds+hits)}
    for stage,extra in [('rough',beds),('mid',beds+hits),('final',beds+hits+music)]:
        mix = fade(voice+extra,.04,.15)
        for _ in range(2):
            mix = limit(mix * 10**((-14-lufs(mix))/20),-2.5)
        sf.write(out/(stage+'.wav'),mix,SR,subtype='PCM_24')
        summary[stage] = dict(lufs=lufs(mix), peak=true_peak(mix), clarity=sound.clear_voice(tl,original,mix))
        print(lang, stage, summary[stage],flush=True)
    for name,x in [('score',music),('foley',hits),('room',beds),('dialogue',voice)]:
        sf.write(out/(name+'.wav'),x,SR,subtype='FLOAT')
    (out/'checks.json').write_text(json.dumps(summary,indent=2),encoding='utf8')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('episode',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    render(args.episode,args.output)
