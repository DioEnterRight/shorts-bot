"""Key-locked sound (pipeline/sz_key.py) on tones whose key and pitch are known. Offline."""
import numpy as np
import pytest

from pipeline import sz_key as K

SR = 48000
hz = lambda n, cents=0: 440 * 2 ** ((n - 69 + cents / 100) / 12)


def ring(f, s=.6, partials=(1, .4, .2)):
    t = np.arange(int(s * SR)) / SR
    x = sum(a * np.sin(2 * np.pi * f * k * t) for k, a in enumerate(partials, 1)) * np.exp(-t / .2)
    return np.stack([x, x], 1) * .3


def song(chords, cents=0):
    return np.concatenate([sum(ring(hz(n, cents), 1.0) for n in c) for c in chords * 2])


G_MAJOR = [(55, 59, 62), (64, 67, 71), (60, 64, 67), (62, 66, 69), (60, 64, 67), (55, 59, 62)]
OPEN = [(55, 59, 62), (60, 64, 67), (62, 66, 69), (55, 59, 62)]      # its D rings as loud as its G: by the profiles nearly as much D major
A_MINOR = [(57, 60, 64), (62, 65, 69), (52, 55, 59), (57, 60, 64)]


@pytest.mark.parametrize("chords, notes", [(G_MAJOR, {7, 9, 11, 0, 2, 4, 6}), (A_MINOR, {9, 11, 0, 2, 4, 5, 7})])
@pytest.mark.parametrize("up", [0, 1, 5])
def test_the_key_of_known_chords(chords, notes, up):
    k = K.key(song([tuple(n + up for n in c) for c in chords]))
    assert set(k["notes"]) == {(n + up) % 12 for n in notes} and abs(k["cents"]) < 5


def test_a_track_with_its_own_tuning_is_read_on_it():
    k = K.key(song(G_MAJOR, 30))
    assert k["root"] == 7 and abs(k["cents"] - 30) < 6
    assert abs(K.step_to(hz(79, 30), k)) < 6


def test_a_doubtful_key_is_left_open_and_never_wrong():
    k = K.key(song(OPEN))
    assert k is None or set(k["notes"]) == {7, 9, 11, 0, 2, 4, 6}


def test_no_key_in_noise_silence_or_all_twelve_notes():
    r = np.random.default_rng(1)
    assert K.key(r.normal(0, .1, (6 * SR, 2))) is None and K.key(np.zeros((6 * SR, 2))) is None
    assert K.key(song([tuple(range(60, 72))])) is None


@pytest.mark.parametrize("midi, cents", [(80, 0), (82, 35), (84, -40), (87, 0), (90, 10)])
def test_a_bell_lands_on_the_nearest_note_of_the_key(midi, cents):
    k = K.key(song(A_MINOR))
    x = np.concatenate([np.zeros((960, 2)), ring(hz(midi, cents))])
    y, lead, done = K.tune(x, .02, k)
    assert abs(done["cents"]) <= 100 and abs(K.step_to(K.note(y, lead), k)) < 6
    assert abs(int(np.argmax(np.abs(y[:, 0]) > .01)) / SR - lead) < .002        # its start is still on the word


def test_what_does_not_ring_stays_sample_for_sample():
    k, r = K.key(song(A_MINOR)), np.random.default_rng(2)
    t = np.arange(int(.5 * SR)) / SR
    glide = np.sin(2 * np.pi * (600 * t + 900 * t ** 2)) * np.exp(-t / .3)
    for x in (r.normal(0, .2, len(t)) * np.exp(-t / .1), np.sin(2 * np.pi * 70 * t) * np.exp(-t / .1), np.sin(2 * np.pi * 900 * t) * np.exp(-t / .01), glide, np.zeros(len(t))):
        x = np.stack([x, x], 1)
        y, lead, done = K.tune(x, 0.0, k)
        assert y is x and done is None and lead == 0
    bell = ring(hz(80))
    assert K.tune(bell, 0.0, None)[0] is bell           # no sure key: nothing moves


def test_the_same_input_gives_the_same_sound():
    k = K.key(song(G_MAJOR))
    assert np.array_equal(K.tune(ring(1000), 0, k)[0], K.tune(ring(1000), 0, k)[0])
