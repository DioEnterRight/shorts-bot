"""Verify and cache one sound. The first call also installs the locked catalogue."""
import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_library import fetch

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("id")
    parser.add_argument("--db", type=Path)
    a = parser.parse_args()
    print(fetch(a.id, db=a.db))
