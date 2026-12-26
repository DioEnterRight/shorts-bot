import json
import pathlib
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline import common
from sz.ours.tools import lib_film

lib_film.install()   # the library models that take the generic test film: director.model_rows knows them in every test


@pytest.fixture(autouse=True)
def _offline_github(monkeypatch):
    """CI runs the tests inside GitHub Actions: code that talks to the real repo only there (issues) stays quiet"""
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    monkeypatch.delenv("GITHUB_REPOSITORY", raising=False)


@pytest.fixture(autouse=True)
def _own_look_history(tmp_path, monkeypatch):
    """The looks of the channel's last films (sz/ours/look_history.json) and their sounds (sz/ours/sound/history.json) are never written, or read, by a test."""
    monkeypatch.setenv("SZ_LOOK_HISTORY", str(tmp_path / "look_history.json"))
    monkeypatch.setenv("SZ_SOUND_HISTORY", str(tmp_path / "sound_history.json"))


@pytest.fixture
def cfg():
    return common.load_config()


@pytest.fixture
def tmp_state(tmp_path, monkeypatch):
    """Point every state file at a temp dir so tests never touch data/."""
    from pipeline import analytics, ideas

    monkeypatch.setattr(common, "DATA", tmp_path)
    monkeypatch.setattr(common, "HISTORY", tmp_path / "history.json")
    monkeypatch.setattr(analytics, "PATH", tmp_path / "analytics.json")
    monkeypatch.setattr(ideas, "PATH", tmp_path / "ideas.json")
    return tmp_path


@pytest.fixture
def sample(cfg):
    def load(code):
        return json.loads((ROOT / "prompts" / f"sample_script_{code}.json").read_text(encoding="utf-8"))

    return load


def models_present():
    return (ROOT / "models" / "kokoro.onnx").exists() and (ROOT / "models" / "voices.bin").exists()
