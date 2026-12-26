"""The scans of sz/ours/lib/aged.js: each file is the one the table names, and the folder stays small. (The model hash of the director sees only .js files.)"""
import hashlib
import re
from pathlib import Path

LIB = Path(__file__).resolve().parents[1] / "sz" / "ours" / "lib"


def table():
    body = re.search(r"export const TEX = \{(.*?)\};", (LIB / "aged.js").read_text(encoding="utf-8"), re.S).group(1)
    return dict(re.findall(r"'([\w.]+)': '([0-9a-f]{12})'", body))


def test_every_texture_matches_its_hash():
    files = {f.name: hashlib.sha256(f.read_bytes()).hexdigest()[:12] for f in (LIB / "tex").glob("*.jpg")}
    assert files and files == table()


def test_textures_are_small_and_have_a_source():
    files = list((LIB / "tex").glob("*.jpg"))
    sources = (LIB / "tex" / "SOURCES.md").read_text(encoding="utf-8")
    assert not [f.name for f in files if f.stat().st_size > 350_000]
    assert sum(f.stat().st_size for f in files) <= 9_000_000
    assert not [f.name for f in files if f"`{f.name}`" not in sources]
