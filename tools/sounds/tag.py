"""Create a text bank for zero-shot labels. Input is the original FSD50K ground truth zip."""
import csv
from pathlib import Path
import argparse
import json
from zipfile import ZipFile

import numpy as np

INDIA = ["Indian street", "auto rickshaw horn", "Indian train", "temple bell", "chai stall",
         "pressure cooker whistle", "monsoon rain", "Diwali crackers", "dhol", "tabla",
         "sitar", "shehnai", "harmonium", "bansuri", "crowd in Hindi"]


def tag(root, encoder, archive):
    with ZipFile(archive) as f:
        lines = f.read("FSD50K.ground_truth/vocabulary.csv").decode().splitlines()
    labels = [row[1].replace("_", " ") for row in csv.reader(lines)]
    if len(labels) != 200:
        raise ValueError("Expected FSD50K vocabulary")
    labels += INDIA
    sentences = ["the sound of " + label.lower() for label in labels]
    vectors = np.concatenate([encoder.text(sentences[i:i+32]) for i in range(0, len(labels), 32)])
    np.save(root / "label_vectors.npy", vectors, allow_pickle=False)
    (root / "labels_fsd.json").write_text(json.dumps(labels))
    print("Encoded", len(labels))


if __name__ == "__main__":
    from embed import Encoder
    p = argparse.ArgumentParser()
    p.add_argument("root", type=Path)
    p.add_argument("model", type=Path)
    p.add_argument("vocabulary", type=Path)
    a = p.parse_args()
    tag(a.root, Encoder(a.model), a.vocabulary)
