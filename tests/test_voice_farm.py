"""The voice farm (pipeline/voice_farm.py), offline: a fake gh holds the release, the machines run in this process with a
tone instead of a model. openssl is the real one (Git Bash and the runners have it)."""
import json
import shutil
import tarfile
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf
import yaml

from pipeline import common, farm, voice, voice_farm

ROOT = Path(__file__).resolve().parent.parent
LINES = ["first line here", "a much much much longer second line of the script", "third", "the fourth one is medium", "five",
         "six six six six", "seven"]
SCRIPT = {"scenes": [{"line": x} for x in LINES]}
KEY = "part-key-1234567890"
SAID = "these words are the private transcript"
SOURCE = "hf:someone-private/hidden-voice"


def _cfg(**farm_keys):
    cfg = common.load_config()
    cfg["voice"]["farm"].update({"enabled": True, "allow_public": True, "machines": 3, "languages": ["hi", "en"], **farm_keys})
    return cfg


def _tone(seconds, sr=48000):
    x = np.zeros(int((seconds + 0.2) * sr), dtype=np.float32)  # 0.1 s of silence on both sides
    x[int(0.1 * sr) : int(0.1 * sr) + int(seconds * sr)] = 0.5 * np.sin(np.arange(int(seconds * sr)) * 0.05)
    return x


def _fake_speak(pack, texts, settings, work):
    wavs = {}
    for i, text in texts.items():
        wavs[i] = work / f"line_{i}.wav"
        sf.write(wavs[i], _tone(0.3 + len(text) / 100), 48000, subtype="PCM_16")
    return wavs


class FakeGitHub:
    """gh release create/upload/download/delete + workflow run: the dispatched parts are spoken at once"""

    def __init__(self, tmp, broken=(), garbage=()):
        self.tmp, self.broken, self.garbage = tmp, set(broken), set(garbage)  # {(part, round)} that fail / arrive damaged
        self.release, self.dispatched, self.deleted, self.seen = None, [], 0, []

    def __call__(self, cmd, **kw):
        class R:
            returncode, stdout, stderr = 0, "", ""

        cmd = [str(c) for c in cmd]
        if cmd[1:3] == ["release", "create"]:
            self.release = self.tmp / "release"
            self.release.mkdir()
            shutil.copy(cmd[4], self.release)
        elif cmd[1:3] == ["release", "view"]:
            R.stdout = "\n".join(p.name for p in self.release.iterdir())
        elif cmd[1:3] == ["release", "download"]:
            shutil.copy(self.release / cmd[cmd.index("-p") + 1], cmd[cmd.index("-D") + 1])
        elif cmd[1:3] == ["release", "delete"]:
            if self.release:
                self.seen = sorted(p.name for p in self.release.iterdir())
                self.deleted += 1
                shutil.rmtree(self.release)
                self.release = None
        elif cmd[1:3] == ["workflow", "run"]:
            args = dict(a.split("=", 1) for a in cmd if "=" in a)
            parts, rnd = json.loads(args["parts"]), int(args["round"])
            self.dispatched.append((rnd, parts))
            for k in parts:
                if (k, rnd) in self.broken:
                    (self.release / f"part_{k}.r{rnd}.failed").write_text("failed")
                else:
                    voice_farm.say(self.release / "job.json", k, self.release)
                    if (k, rnd) in self.garbage:
                        (self.release / f"part_{k}.tgz.enc").write_bytes(b"not a part")
        elif cmd[1:3] == ["release", "delete-asset"]:
            (self.release / cmd[4]).unlink()
        return R


@pytest.fixture
def github(tmp_path, monkeypatch):
    def make(broken=(), key=KEY, garbage=()):
        gh = FakeGitHub(tmp_path, broken, garbage)
        monkeypatch.setattr(voice_farm, "run", gh)
        monkeypatch.setattr(farm, "run", gh)
        monkeypatch.setattr(farm, "POLL_SECONDS", 0)
        monkeypatch.setitem(voice_farm.SPEAK, "en", _fake_speak)
        for name in voice_farm.SECRETS:
            monkeypatch.delenv(name, raising=False)
        monkeypatch.setenv("RENDER_FARM", "1")
        monkeypatch.setenv("GH_TOKEN", "token-abcdefgh")
        monkeypatch.setenv("VOICE_PRIVATE", "")
        if key:
            monkeypatch.setenv("VOICE_PART_KEY", key)
        return gh

    return make


def test_lines_are_shared_by_length():
    parts = voice_farm.share(LINES, 3)
    assert sorted(i for p in parts for i in p) == list(range(len(LINES))) and len(parts) == 3
    load = [sum(len(LINES[i].replace(" ", "")) + 1 for i in p) for p in parts]
    assert max(load) - min(load) <= max(len(x) for x in LINES) // 2
    assert voice_farm.share(["a", "b"], 5) == [[0], [1]]


def test_the_farm_speaks_and_joins_in_script_order(github, tmp_path):
    gh = github()
    cfg = _cfg()
    work = tmp_path / "20261225-en-some topic!"
    work.mkdir()
    path, timeline, seconds, engine = voice.synthesize(cfg, SCRIPT, {"code": "en"}, work)
    assert engine == "chatterbox" and path.name == "voice.wav" and sf.info(path).samplerate == voice.SR
    assert [" ".join(w["word"] for w in t["words"]) for t in timeline] == LINES
    for line, t in zip(LINES, timeline):
        assert t["end"] - t["start"] == pytest.approx(0.3 + len(line) / 100 + 0.06, abs=0.02)  # trimmed, 0.03 s pads
    gaps = [b["start"] - a["end"] for a, b in zip(timeline, timeline[1:])]
    assert gaps == pytest.approx([cfg["voice"]["gap_seconds"]] * (len(LINES) - 1), abs=1e-3)
    assert timeline[0]["start"] == 0.15 and seconds == pytest.approx(timeline[-1]["end"] + cfg["voice"]["gap_seconds"], abs=1e-3)
    assert gh.dispatched == [(1, [0, 1, 2])] and gh.deleted == 1 and gh.release is None
    assert [n for n in gh.seen if n.startswith("part_")] == [f"part_{k}.tgz.enc" for k in range(3)]
    assert not (work / "voice_farm").exists()


def test_join_is_the_gemini_layout(monkeypatch, tmp_path):
    from pipeline import gemini_tts

    cfg = _cfg()
    cfg["voice"]["gemini"] = {"voice": "Puck"}
    segs = [np.asarray(_tone(0.5, voice.SR)), np.asarray(_tone(0.9, voice.SR))]
    monkeypatch.setattr(gemini_tts, "api_key", lambda: "k")
    monkeypatch.setattr(gemini_tts, "speak_script", lambda *a, **k: segs)
    wavs = {}
    for i, x in enumerate(segs):
        wavs[i] = tmp_path / f"{i}.wav"
        sf.write(wavs[i], x, voice.SR, subtype="FLOAT")
    (tmp_path / "g").mkdir()
    lines = ["one two", "three four five"]
    _, want, want_s = voice._synthesize_gemini(cfg, {"scenes": [{"line": x} for x in lines]}, {"code": "en"}, tmp_path / "g")
    _, got, got_s = voice_farm.join(cfg, lines, wavs, tmp_path)
    assert got_s == want_s and got == want


def test_a_failed_part_is_spoken_once_more(github, tmp_path):
    gh = github(broken={(1, 1)})
    *_, engine = voice_farm.synthesize(_cfg(), SCRIPT, {"code": "en"}, tmp_path)
    assert engine == "chatterbox" and gh.dispatched == [(1, [0, 1, 2]), (2, [1])] and gh.deleted == 1


def test_a_damaged_part_is_spoken_once_more(github, tmp_path):
    gh = github(garbage={(2, 1)})
    voice_farm.synthesize(_cfg(), SCRIPT, {"code": "en"}, tmp_path)
    assert gh.dispatched == [(1, [0, 1, 2]), (2, [2])]


@pytest.mark.parametrize("case", ["twice", "no key", "public only"])
def test_any_gap_gives_the_whole_script_to_the_usual_voice(github, tmp_path, monkeypatch, case):
    gh = github(broken={(1, 1), (1, 2)} if case == "twice" else (), key=None if case == "no key" else KEY)
    cfg = _cfg(allow_public=case == "twice")
    cfg["voice"].update(engine="edge")
    calls = []
    monkeypatch.setattr(voice, "_synthesize_edge", lambda c, script, *a: calls.append(script) or ("v.wav", [], 1.0))
    assert voice.synthesize(cfg, SCRIPT, {"code": "en", "edge_voice": "x"}, tmp_path)[3] == "edge"
    assert calls == [SCRIPT] and gh.release is None
    if case == "no key":
        assert not gh.dispatched


def test_machines_must_use_the_same_voice(github, tmp_path, monkeypatch):
    github()
    seen = []

    def changing(job, part, out):
        seen.append(part)
        monkeypatch.setattr(voice_farm, "CHATTERBOX", ("x/y", f"rev{len(seen)}"))
        return real(job, part, out)

    real = voice_farm.say
    monkeypatch.setattr(voice_farm, "say", changing)
    with pytest.raises(voice_farm.VoiceError, match="same voice"):
        voice_farm.synthesize(_cfg(), SCRIPT, {"code": "en"}, tmp_path)


def test_switch_off_or_test_mode_never_touches_the_farm(github, tmp_path, monkeypatch):
    github()
    assert common.load_config()["voice"]["farm"]["enabled"] is False
    monkeypatch.setattr(voice_farm, "synthesize", lambda *a: pytest.fail("farm called"))
    monkeypatch.setattr(voice, "_synthesize_edge", lambda *a: ("v.wav", [], 1.0))
    monkeypatch.setattr(voice, "_synthesize_kokoro", lambda *a: ("k.wav", [{"words": [1] * 9, "end": 2.0}], 2.0))
    lp = {"code": "en", "edge_voice": "x", "speed": 1}
    off = _cfg(enabled=False)
    off["voice"]["engine"] = "edge"
    assert voice.synthesize(off, SCRIPT, lp, tmp_path)[3] == "edge"
    assert voice.synthesize(_cfg(), SCRIPT, lp, tmp_path, allow_edge=False)[3] == "kokoro"
    monkeypatch.delenv("RENDER_FARM")
    on = _cfg()
    on["voice"]["engine"] = "edge"
    assert voice.synthesize(on, SCRIPT, lp, tmp_path)[3] == "edge"


def test_encryption_round_trip(tmp_path):
    plain = tmp_path / "a.bin"
    plain.write_bytes(bytes(range(256)) * 50)
    sealed = voice_farm._openssl(plain, tmp_path / "a.enc", KEY)
    assert sealed.read_bytes().startswith(b"Salted__") and plain.read_bytes()[:64] not in sealed.read_bytes()
    assert voice_farm._openssl(sealed, tmp_path / "b.bin", KEY, decrypt=True).read_bytes() == plain.read_bytes()
    with pytest.raises(voice_farm.VoiceError, match="decrypt"):
        voice_farm._openssl(sealed, tmp_path / "c.bin", "another key", decrypt=True)


class Store:
    """requests.get of a private store"""

    def __init__(self, status=200):
        self.status, self.urls = status, []

    def __call__(self, url, **kw):
        self.urls.append((url, kw.get("headers"), kw.get("auth")))
        if self.status == "boom":
            raise OSError(f"cannot reach {url} {kw}")
        body = SAID.encode() if url.endswith(".txt") else b"voice bytes"
        status = self.status

        class R:
            status_code = status

            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def iter_content(self, n):
                return [body]

        return R()


def _private(monkeypatch, status=200, source=SOURCE):
    import requests

    store = Store(status)
    monkeypatch.setattr(requests, "get", store)
    monkeypatch.setattr(voice_farm.time, "sleep", lambda s: None)
    monkeypatch.setenv("VOICE_PACK_SOURCE", source)
    monkeypatch.setenv("VOICE_HF_TOKEN", "hf_secret_token_value")
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    return store


def test_private_pack_is_fetched_and_never_shown(monkeypatch, tmp_path, capsys):
    store = _private(monkeypatch)
    pack = voice_farm.voice_pack("hi", tmp_path / "p")
    assert pack["private"] and pack["transcript"] == SAID and pack["lora"] == tmp_path / "p"
    assert [u.rsplit("/", 1)[1] for u, _, _ in store.urls] == list(voice_farm.PACK_FILES["hi"])
    assert all(h == {"Authorization": "Bearer hf_secret_token_value"} for _, h, _ in store.urls)
    out = capsys.readouterr().out
    assert not any(s in out for s in (SAID, "someone-private", "hidden-voice", "hf_secret"))


def test_one_github_key_is_enough(monkeypatch, tmp_path, capsys):
    """VOICE_GH_TOKEN alone: address from the config, files from the private repo, a part key made from it"""
    store = _private(monkeypatch)
    monkeypatch.delenv("VOICE_PACK_SOURCE")
    monkeypatch.delenv("VOICE_PART_KEY", raising=False)
    monkeypatch.setenv("VOICE_GH_TOKEN", "github_pat_secret_value")
    assert voice_farm.voice_pack("hi", tmp_path / "p")["private"]
    assert all(u.startswith("https://api.github.com/repos/") and "/contents/voice/" in u for u, _, _ in store.urls)
    assert all(h["Authorization"] == "Bearer github_pat_secret_value" for _, h, _ in store.urls)
    key = voice_farm.part_key()
    assert len(key) == 64 and "github_pat" not in key
    monkeypatch.setenv("VOICE_PART_KEY", "own")
    assert voice_farm.part_key() == "own"
    assert "github_pat" not in capsys.readouterr().out


@pytest.mark.parametrize("status", [401, "boom"])
def test_a_store_error_names_no_address(monkeypatch, tmp_path, capsys, status):
    _private(monkeypatch, status)
    monkeypatch.setattr(voice_farm.sys, "argv", ["voice_farm", "say", "--job", str(tmp_path / "job.json"), "--part", "0", "--out", str(tmp_path / "out")])
    monkeypatch.setenv("VOICE_PART_KEY", KEY)
    (tmp_path / "job.json").write_text(json.dumps({"lang": "en", "lines": ["a b"], "parts": [[0]]}), encoding="utf-8")
    with pytest.raises(SystemExit):
        voice_farm.main()
    got = capsys.readouterr()
    shown = got.out + got.err
    assert "voice farm: download" in shown
    assert not any(s in shown for s in ("someone-private", "hidden-voice", "hf_secret", KEY))


def test_a_private_voice_without_a_key_is_not_spoken(github, monkeypatch, tmp_path):
    github(key=None)
    _private(monkeypatch)
    monkeypatch.setitem(voice_farm.SPEAK, "en", lambda *a: pytest.fail("spoken"))
    (tmp_path / "job.json").write_text(json.dumps({"lang": "en", "lines": ["a b"], "parts": [[0]]}), encoding="utf-8")
    with pytest.raises(voice_farm.VoiceError, match="VOICE_PART_KEY"):
        voice_farm.say(tmp_path / "job.json", 0, tmp_path / "out")
    assert not list((tmp_path / "out").iterdir())


def test_private_run_the_model_gets_no_secrets_and_nothing_stays(github, monkeypatch, tmp_path, capsys):
    github()
    _private(monkeypatch)
    monkeypatch.setenv("RUNNER_TEMP", str(tmp_path))
    held = []

    def speak(pack, texts, settings, work):
        held.append([n for n in voice_farm.SECRETS if n in voice_farm.os.environ])
        return _fake_speak(pack, texts, settings, work)

    monkeypatch.setitem(voice_farm.SPEAK, "en", speak)
    (tmp_path / "job.json").write_text(json.dumps({"lang": "en", "lines": ["a b"], "parts": [[0]]}), encoding="utf-8")
    made = voice_farm.say(tmp_path / "job.json", 0, tmp_path / "out")
    assert held == [[]] and made.name == "part_0.tgz.enc" and not list(tmp_path.glob("voice-*"))
    with pytest.raises(tarfile.ReadError):
        tarfile.open(made)
    meta, wavs = voice_farm._open_part(made, KEY, [0], tmp_path / "open")
    assert meta["private"] and list(wavs) == [0]
    shown = capsys.readouterr().out
    assert not any(s in shown for s in ("someone-private", "hidden-voice", "hf_secret", KEY))


def test_audio_cpp_output_and_transcript_stay_silent(monkeypatch, tmp_path, capsys):
    class Done:
        returncode, stdout, stderr = 3, SAID, SAID

    seen = {}

    def download(url, dest, **kw):
        dest = Path(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if url == voice_farm.ACPP_BIN[0]:
            with tarfile.open(dest, "w:gz") as t:
                (tmp_path / "audiocpp_cli").write_text("x")
                t.add(tmp_path / "audiocpp_cli", arcname="audiocpp_cli")
        return dest

    def program(cmd, **kw):
        seen.update(cmd=cmd, env=kw["env"], text=(tmp_path / "work" / "lines.txt").read_text(encoding="utf-8"))
        return Done

    monkeypatch.setattr(voice_farm, "_download", download)
    monkeypatch.setattr(voice_farm.subprocess, "run", program)
    monkeypatch.setenv("VOICE_PACK_SOURCE", SOURCE)
    (tmp_path / "work").mkdir()
    pack = {"private": True, "sample": tmp_path / "s.wav", "transcript": SAID, "lora": tmp_path / "lora"}
    settings = common.load_config()["voice"]["farm"]
    with pytest.raises(voice_farm.VoiceError, match="code 3"):
        voice_farm._speak_hi(pack, {4: "पहली", 1: "दूसरी"}, settings, tmp_path / "work")
    assert seen["text"] == "दूसरी\nपहली\n" and f"voxcpm2.lora={tmp_path / 'lora'}" in seen["cmd"]
    assert "VOICE_PACK_SOURCE" not in seen["env"] and SAID not in capsys.readouterr().out


def test_the_render_bundle_leaves_a_private_voice_out(monkeypatch, tmp_path):
    info = tarfile.TarInfo("vid/voice.wav")
    monkeypatch.delenv("VOICE_PRIVATE", raising=False)
    assert farm._bundle_filter(info) is info
    monkeypatch.setenv("VOICE_PRIVATE", "1")
    assert farm._bundle_filter(info) is None and farm._bundle_filter(tarfile.TarInfo("vid/timeline.ts"))


def test_workflow_keeps_the_secrets_in_one_step():
    text = (ROOT / ".github/workflows/voice-chunks.yml").read_text(encoding="utf-8")
    wf = yaml.safe_load(text)
    on = wf[True]
    assert "pull_request" not in on and "pull_request_target" not in on
    steps = [s for job in wf["jobs"].values() for s in job["steps"]]
    assert not any("${{" in s.get("run", "") for s in steps)
    with_pack = [s for s in steps if "VOICE_PACK_SOURCE" in s.get("env", {})]
    assert [s["name"] for s in with_pack] == ["Speak"] and "GH_TOKEN" not in with_pack[0]["env"]
    assert "env" not in wf and all("secrets." not in json.dumps(j.get("env", {})) for j in wf["jobs"].values())
    cached = {s["with"]["path"] for s in steps if "actions/cache" in s.get("uses", "")}
    assert cached == {voice_farm.Q8_PATH.relative_to(ROOT).as_posix()}
    # a new model file needs a new cache name: change both lines here together (no hash in the name, gitleaks takes it for a key)
    assert {s["with"]["key"] for s in steps if "actions/cache" in s.get("uses", "")} == {"voxcpm2-q8-model-v1"}
    assert voice_farm.Q8[1].startswith("8df1faf2")
