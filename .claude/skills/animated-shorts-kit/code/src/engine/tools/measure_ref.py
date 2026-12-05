"""Measure a reference short: captions (position, size, words per caption, words/s), edits (hard cuts, dissolves),
camera motion (% of frame width per second), brightness/saturation, loudness and the music bed under the voice.
usage: python3 measure_ref.py video.mp4 out.json
Numbers it prints are the ones in references/00_MASTER_SKILL.md section 1 (needs opencv-python, pytesseract, ffmpeg)."""

import json
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import pytesseract

src, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(src)
if not cap.read()[0]:  # e.g. AV1 downloads OpenCV cannot decode: measure an H.264 copy
    tmp = out + ".h264.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "copy", tmp], check=True)
    src = tmp
cap.release()
cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS)
n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
W, H = int(cap.get(3)), int(cap.get(4))
small_prev, gray_prev = None, None
diffs, corr, motion = [], [], []
cap_boxes = {}  # frame -> (cx, cy, w, h, glyph_h)
cap_masks = {}
fi = 0
while True:
    ok, im = cap.read()
    if not ok:
        break
    sm = cv2.resize(im, (108, 192), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [30, 16], [0, 180, 0, 256])
    cv2.normalize(hist, hist)
    g = cv2.cvtColor(cv2.resize(im, (270, 480), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    if small_prev is not None:
        diffs.append(float(np.mean(np.abs(sm.astype(float) - small_prev[0].astype(float)))))
        corr.append(float(cv2.compareHist(hist, small_prev[1], cv2.HISTCMP_CORREL)))
        # global motion on the picture above the caption band (rows 0-55 %)
        a, b = gray_prev[:260], g[:260]
        p0 = cv2.goodFeaturesToTrack(a, 200, 0.01, 6)
        mv = None
        if p0 is not None and len(p0) > 12:
            p1, st, _ = cv2.calcOpticalFlowPyrLK(a, b, p0, None)
            gd = st.ravel() == 1
            if gd.sum() > 12:
                M, inl = cv2.estimateAffinePartial2D(p0[gd], p1[gd], method=cv2.RANSAC, ransacReprojThreshold=2)
                if M is not None:
                    s = float(np.hypot(M[0, 0], M[1, 0]))
                    tx, ty = M[0, 2], M[1, 2]
                    mv = (abs(tx) + abs(ty) + abs(s - 1) * 240) / 270 * 100 * fps  # % frame width / s
        motion.append(mv)
    small_prev = (sm, hist)
    gray_prev = g
    # caption: white glyphs with a dark outline, in the lower-middle band
    if fi % 3 == 0:
        band = im[int(H * 0.45) : int(H * 0.9)]
        white = np.all(band > 225, axis=2).astype(np.uint8)
        dark = np.all(band < 45, axis=2).astype(np.uint8)
        darkn = cv2.dilate(dark, np.ones((9, 9), np.uint8))
        glyph = white & darkn
        # keep rows with long white runs only (text), drop isolated speckles
        k = cv2.morphologyEx(glyph, cv2.MORPH_CLOSE, np.ones((5, 25), np.uint8))
        cnt, lab, stats, cent = cv2.connectedComponentsWithStats(k)
        boxes = [s for s in stats[1:] if s[4] > 800 and s[3] > 25 and s[2] > 40]
        if boxes:
            x0 = min(b[0] for b in boxes)
            y0 = min(b[1] for b in boxes)
            x1 = max(b[0] + b[2] for b in boxes)
            y1 = max(b[1] + b[3] for b in boxes)
            if (x1 - x0) < W * 0.95 and (y1 - y0) < H * 0.2:
                cap_boxes[fi] = ((x0 + x1) / 2 / W, (y0 + y1) / 2 / H + 0.45, (x1 - x0) / W, (y1 - y0) / H)
                Y0 = y0 + int(H * 0.45)
                Y1 = y1 + int(H * 0.45)
                cap_masks[fi] = im[max(0, Y0 - 10) : Y1 + 10, max(0, x0 - 10) : x1 + 10].copy()
    fi += 1
cap.release()
diffs, corr = np.array(diffs), np.array(corr)
med = np.median(diffs)
# hard cut: single-frame spike well above both neighbours and a palette change
cuts = []
for i in range(3, len(diffs) - 3):
    nb = max(np.max(diffs[i - 3 : i]), np.max(diffs[i + 1 : i + 4]))
    if diffs[i] > 2.2 * max(nb, 1) and diffs[i] > 18 and corr[i] < 0.75:
        cuts.append(round((i + 1) / fps, 2))
# dissolve-ish edits: palette correlation drop sustained 3-8 frames, not a cut
diss = []
i = 0
while i < len(corr):
    if corr[i] < 0.8 and diffs[i] < 2.2 * med + 25:
        j = i
        while j < len(corr) and corr[j] < 0.9:
            j += 1
        if 2 <= j - i <= 10 and not any(abs((i + 1) / fps - c) < 0.3 for c in cuts):
            diss.append(round((i + 1) / fps, 2))
        i = j
    i += 1
mvals = np.array([m for m in motion if m is not None])
# captions: change events + OCR at each change
frames = sorted(cap_boxes)
events, last = [], None
for f in frames:
    crop = cap_masks[f]
    key = cv2.resize(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), (64, 16)).astype(float)
    if last is None or crop.shape[1] == 0 or abs(cap_boxes[f][2] - last[1]) > 0.02 or np.mean(np.abs(key - last[0])) > 25:
        g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        _, bw = cv2.threshold(g, 200, 255, cv2.THRESH_BINARY_INV)
        txt = pytesseract.image_to_string(bw, config="--psm 7").strip()
        events.append({"t": round(f / fps, 2), "cy": round(cap_boxes[f][1], 3), "h": round(cap_boxes[f][3], 4), "w": round(cap_boxes[f][2], 3), "text": txt})
    last = (key, cap_boxes[f][2])
words = sum(len(re.findall(r"[A-Za-z0-9']+", e["text"])) for e in events)
dur = n / fps
# brightness / saturation (signalstats, limited range) at 3 fps
ss = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", src, "-vf", "fps=3,scale=270:-1,signalstats,metadata=print:file=-", "-an", "-f", "null", "-"],
    capture_output=True,
    text=True,
    check=False,
).stdout
Y = [float(x) for x in re.findall(r"YAVG=([\d.]+)", ss)]
S = [float(x) for x in re.findall(r"SATAVG=([\d.]+)", ss)]
# audio: momentary loudness distribution (speech peaks vs the bed in gaps)
eb = subprocess.run(["ffmpeg", "-nostats", "-i", src, "-filter_complex", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=False).stderr
Mo = np.array([float(x) for x in re.findall(r"M:\s*(-?[\d.]+)", eb)])
Mo = Mo[Mo > -70]
res = {
    "file": src.split("/")[-1],
    "size": [W, H],
    "fps": fps,
    "duration_s": round(dur, 2),
    "hard_cuts": cuts,
    "hard_cuts_per_10s": round(len(cuts) / dur * 10, 2),
    "dissolve_like_edits": diss,
    "edits_total": len(cuts) + len(diss),
    "avg_shot_s": round(dur / (len(cuts) + len(diss) + 1), 2),
    "camera_moving_gt10pct_share": round(float(np.mean(mvals > 10)), 2),
    "camera_fast_gt60pct_share": round(float(np.mean(mvals > 60)), 2),
    "camera_median_pct_per_s": round(float(np.median(mvals)), 1),
    "caption_events": len(events),
    "caption_words_ocr": words,
    "words_per_caption": round(words / max(1, len(events)), 2),
    "caption_words_per_s": round(words / dur, 2),
    "caption_centre_y_median": round(float(np.median([e["cy"] for e in events])), 3) if events else None,
    "caption_box_h_median_frac": round(float(np.median([e["h"] for e in events])), 4) if events else None,
    "caption_box_w_max_frac": round(float(np.max([e["w"] for e in events])), 3) if events else None,
    "caption_secs_median": round(float(np.median(np.diff([e["t"] for e in events]))), 2) if len(events) > 2 else None,
    "yavg_mean": round(float(np.mean(Y)), 1),
    "yavg_p10_p90": [round(float(np.percentile(Y, 10)), 1), round(float(np.percentile(Y, 90)), 1)],
    "satavg_mean": round(float(np.mean(S)), 1),
    "momentary_lufs_p95": round(float(np.percentile(Mo, 95)), 1),
    "momentary_lufs_p10": round(float(np.percentile(Mo, 10)), 1),
    "caption_samples": events[:25],
}
Path(out).write_text(json.dumps(res, indent=1))
print(json.dumps({k: v for k, v in res.items() if k != "caption_samples"}, indent=1))
