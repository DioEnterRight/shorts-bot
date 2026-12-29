"""Shared helpers of the studio: paths, settings, log."""
import datetime as dt
import pathlib
import unicodedata

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODELS = ROOT / "voice_models"


def log(msg, level="INFO"):
    print(f"[{dt.datetime.now():%H:%M:%S}] {level:<5} {msg}", flush=True)


def load_config():
    return yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8"))


def is_wordchar(ch):
    return unicodedata.category(ch)[0] in "LMN"


def norm_text(s):
    return "".join(ch for ch in s.lower() if is_wordchar(ch))
