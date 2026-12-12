"""Measure a reference short.

  python measure_ref.py video.mp4 out.json
      captions (position, size, words per caption, words/s), edits (hard cuts, dissolves), camera motion (% of frame
      width per second), brightness/saturation, loudness and the music bed under the voice: the numbers in
      references/00_MASTER_SKILL.md section 1. Caption text is never stored (only counts and boxes).
  python measure_ref.py sheets video.mp4 measured.json DIR      (the keyframe sheets again, from a measured file)
  python measure_ref.py spec video.mp4 --id v10 --topic tank --out measured.json --sheets DIR
      the MEASURED half of a reel spec (reference/reels/<nn_topic>/spec.json): shots and move segments with timecodes,
      per-segment camera move (pan / tilt / zoom / roll rates from the frame-to-frame affine), motion blur, look numbers
      of the middle frame (measure.frame_metrics: luma, saturation, colour temperature, edge density, sharpness, depth
      of field, highlights, vignette, haze), audio (integrated loudness, loudness range, 1 s loudness curve, bed level per
      5 s, percussive onsets). --sheets writes timecode-burned keyframe sheets (one tile per segment) and 4-frame
      strips at every edit, for the SEEN half of the spec (people look at them). Sheets hold reel frames: keep them
      outside the repo.

Needs opencv-python(-headless) and ffmpeg; spec mode also librosa (onsets); legacy mode uses pytesseract when installed.
"""

import argparse
import itertools
import json
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import measure  # the one definition of the look numbers, shared with the compare tool

AW, AH = 270, 480  # analysis size for motion / edits
MOTION_ROWS = 260  # rows of the analysis frame above the caption band (0-54 %)
TAIL_S = 5.0  # the reels' end-card overlay sits on the last seconds: no look numbers from there


def ffprobe_duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).decode().strip())


def decode_h264(src, out):
    """OpenCV cannot decode e.g. AV1 downloads: measure an H.264 copy"""
    cap = cv2.VideoCapture(str(src))
    ok = cap.read()[0]
    cap.release()
    if ok:
        return str(src)
    tmp = str(out) + ".h264.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "copy", tmp], check=True)
    return tmp


def scan(src):
    """every frame at the analysis size -> per-frame arrays: diff, palette correlation, affine (tx, ty, scale, rot),
    motion (% width / s), luma (all against the previous frame; index i = the change INTO frame i+1)"""
    cap = cv2.VideoCapture(src)
    fps = cap.get(cv2.CAP_PROP_FPS)
    W, H = int(cap.get(3)), int(cap.get(4))
    prev = None
    rows = []  # (diff, corr, tx, ty, scale, rot, motion)
    luma, hists = [], []
    while True:
        ok, im = cap.read()
        if not ok:
            break
        sm = cv2.resize(im, (108, 192), interpolation=cv2.INTER_AREA)
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [30, 16], [0, 180, 0, 256])
        cv2.normalize(hist, hist)
        g = cv2.cvtColor(cv2.resize(im, (AW, AH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        luma.append(float(g[:MOTION_ROWS].mean()))
        hists.append(hist.ravel().copy())
        if prev is not None:
            psm, phist, pg = prev
            diff = float(np.mean(np.abs(sm.astype(float) - psm.astype(float))))
            corr = float(cv2.compareHist(hist, phist, cv2.HISTCMP_CORREL))
            tx = ty = rot = 0.0
            sc, mv = 1.0, None
            p0 = cv2.goodFeaturesToTrack(pg[:MOTION_ROWS], 200, 0.01, 6)
            if p0 is not None and len(p0) > 12:
                p1, st, _ = cv2.calcOpticalFlowPyrLK(pg[:MOTION_ROWS], g[:MOTION_ROWS], p0, None)
                gd = st.ravel() == 1
                if gd.sum() > 12:
                    M, _ = cv2.estimateAffinePartial2D(p0[gd], p1[gd], method=cv2.RANSAC, ransacReprojThreshold=2)
                    if M is not None:
                        sc = float(np.hypot(M[0, 0], M[1, 0]))
                        rot = float(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
                        tx, ty = float(M[0, 2]), float(M[1, 2])
                        mv = (abs(tx) + abs(ty) + abs(sc - 1) * 240) / AW * 100 * fps
            rows.append((diff, corr, tx, ty, sc, rot, mv))
        prev = (sm, hist, g)
    cap.release()
    return fps, (W, H), rows, np.array(hists)


def edits(rows, fps):
    """hard cuts (one-frame spike + palette change) and dissolve-like edits (palette drifts over 2-10 frames) -> seconds"""
    diffs = np.array([r[0] for r in rows])
    corr = np.array([r[1] for r in rows])
    med = np.median(diffs)
    cuts = []
    for i in range(3, len(diffs) - 3):
        nb = max(np.max(diffs[i - 3 : i]), np.max(diffs[i + 1 : i + 4]))
        if diffs[i] > 2.2 * max(nb, 1) and diffs[i] > 18 and corr[i] < 0.75:
            cuts.append(round((i + 1) / fps, 2))
    diss, i = [], 0
    while i < len(corr):
        if corr[i] < 0.8 and diffs[i] < 2.2 * med + 25:
            j = i
            while j < len(corr) and corr[j] < 0.9:
                j += 1
            if 2 <= j - i <= 10 and not any(abs((i + 1) / fps - c) < 0.3 for c in cuts):
                diss.append(round((i + 1) / fps, 2))
            i = j
        i += 1
    return cuts, diss


MOVE_MIN_S = 2.0  # a move segment lasts at least this long
SPLIT_SHOT_S = 6.0  # shots longer than this are split into move segments
DRIFT_CORR = 0.55  # inside a continuous take: the palette moved this far from the segment's first frame = a new place
MAX_SEG_S = 12.0  # no segment longer than this (the keyframe has to stand for it)


def _corr(a, b):
    a, b = a - a.mean(), b - b.mean()
    return float((a * b).sum() / max(1e-9, np.sqrt((a * a).sum() * (b * b).sum())))


def split_drift(a, b, hists, fps):
    """[a, b) -> pieces where the picture travelled to a new place (palette drift) and none longer than MAX_SEG_S"""
    cuts, anchor = [a], a
    for i in range(a + 1, b):
        if (i - anchor) / fps >= MOVE_MIN_S and _corr(hists[i], hists[anchor]) < DRIFT_CORR and (b - i) / fps >= MOVE_MIN_S:
            cuts.append(i)
            anchor = i
    out = []
    for s, e in itertools.pairwise([*cuts, b]):
        k = max(1, int(np.ceil((e - s) / fps / MAX_SEG_S)))
        out += [(s + (e - s) * j // k, s + (e - s) * (j + 1) // k) for j in range(k)]
    return out


def move_class(tx, ty, zoom, rot, fps):
    """one frame's camera move (rates per second): the dominant component above a small threshold"""
    pan, tilt = tx / AW * 100 * fps, ty / AH * 100 * fps  # % of the frame width / height per second
    zm = (zoom - 1) * 100 * fps  # % scale change per second
    rl = rot * fps  # degrees per second
    cand = {"pan": abs(pan) / 4, "tilt": abs(tilt) / 4, "zoom": abs(zm) / 2, "roll": abs(rl) / 2}
    k = max(cand, key=cand.get)
    if cand[k] < 1:
        return "hold"
    return {
        "pan": "pan_left" if pan > 0 else "pan_right",  # content moves right = camera pans left
        "tilt": "tilt_up" if ty > 0 else "tilt_down",
        "zoom": "push_in" if zm > 0 else "pull_out",
        "roll": "roll",
    }[k]


def segments(rows, fps, n_frames, bounds, hists):
    """shots between edits; a shot longer than SPLIT_SHOT_S is split where the smoothed camera move changes, then where
    the take travels to a new place (palette drift) or runs past MAX_SEG_S"""
    cut_f = sorted({int(round(t * fps)) for t in bounds})
    edges = [0, *[f for f in cut_f if 0 < f < n_frames], n_frames]
    win = max(1, int(fps))
    arr = np.array([(r[2], r[3], r[4], r[5]) for r in rows] or [(0, 0, 1, 0)], dtype=float)
    out = []
    for a, b in itertools.pairwise(edges):
        if b - a < 2:
            continue
        if (b - a) / fps <= SPLIT_SHOT_S:
            out.append((a, b, "shot"))
            continue
        sl = arr[max(0, a) : max(a + 1, b - 1)]
        sm = np.array([sl[max(0, i - win // 2) : i + win // 2 + 1].mean(0) for i in range(len(sl))])
        cls = [move_class(*x, fps) for x in sm]
        runs, s0 = [], 0
        for i in range(1, len(cls) + 1):
            if i == len(cls) or cls[i] != cls[s0]:
                runs.append([s0, i, cls[s0]])
                s0 = i
        merged = []  # fold runs shorter than MOVE_MIN_S into the previous one
        for r in runs:
            if merged and ((r[1] - r[0]) / fps < MOVE_MIN_S or merged[-1][2] == r[2]):
                merged[-1][1] = r[1]
            else:
                merged.append(r)
        if len(merged) > 1 and (merged[0][1] - merged[0][0]) / fps < MOVE_MIN_S:
            merged[1][0] = merged[0][0]
            merged.pop(0)
        for k, (s, e, _) in enumerate(merged):
            e = a + e if k < len(merged) - 1 else b
            for j, (p, q) in enumerate(split_drift(a + s, e, hists, fps)):
                out.append((p, q, "shot" if k == 0 and j == 0 else ("move" if j == 0 else "travel")))
    return out


def grab(src, t, w=540):
    """one RGB frame at t seconds, w px wide"""
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", "-vf", f"scale={w}:-2", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    )
    return np.frombuffer(raw, np.uint8).reshape(-1, w, 3)


def segment_numbers(src, rows, fps, a, b):
    """measured fields of one segment [a, b) in frames"""
    sl = [r for r in rows[a : max(a + 1, b - 1)] if r[6] is not None]
    mid_t = (a + b) / 2 / fps
    rec = {"in": round(a / fps, 2), "out": round(b / fps, 2), "dur_s": round((b - a) / fps, 2), "key_t": round(mid_t, 2)}
    if sl:
        tx = np.array([r[2] for r in sl])
        ty = np.array([r[3] for r in sl])
        sc = np.array([r[4] for r in sl])
        ro = np.array([r[5] for r in sl])
        mv = np.array([r[6] for r in sl])
        move = move_class(np.median(tx), np.median(ty), np.median(sc), np.median(ro), fps)
        if move == "hold" and np.median(mv) > 12:  # moving but no steady direction (orbit / arc with parallax, drift)
            move = "arc_or_complex"
        rec.update(
            move=move,
            speed_pct_w_s=round(float(np.median(mv)), 1),
            pan_pct_w_s=round(float(np.median(tx)) / AW * 100 * fps, 1),
            tilt_pct_h_s=round(float(np.median(ty)) / AH * 100 * fps, 1),
            zoom_pct_s=round((float(np.median(sc)) - 1) * 100 * fps, 2),
            roll_deg_s=round(float(np.median(ro)) * fps, 2),
            speed_peak_pct_w_s=round(float(np.percentile(mv, 95)), 1),
        )
    a540 = grab(src, mid_t)
    m = measure.frame_metrics(measure.picture(a540))
    rec["look"] = m
    return rec


def audio(src):
    """loudness (ffmpeg ebur128) + percussive onsets (librosa) -> dict"""
    eb = subprocess.run(
        ["ffmpeg", "-nostats", "-i", src, "-filter_complex", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, check=False
    ).stderr
    rows = re.findall(r"t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)", eb)
    t = np.array([float(r[0]) for r in rows])
    M = np.array([float(r[1]) for r in rows])
    summ = eb[eb.rfind("Summary:") :]

    def num(key):
        m = re.search(key + r":\s*(-?[\d.]+)", summ)
        return float(m.group(1)) if m else None

    dur = float(t[-1]) if len(t) else 0.0
    curve = [round(float(np.mean(M[(t >= s) & (t < s + 1)])), 1) if np.any((t >= s) & (t < s + 1)) else None for s in range(int(dur) + 1)]
    bed = []
    for s in range(0, int(dur), 5):
        w = M[(t >= s) & (t < s + 5) & (M > -70)]
        bed.append(
            {
                "t": s,
                "p20_lufs": round(float(np.percentile(w, 20)), 1) if len(w) else None,
                "p90_lufs": round(float(np.percentile(w, 90)), 1) if len(w) else None,
            }
        )
    res = {
        "integrated_lufs": num("I"),
        "lra_lu": num("LRA"),
        "true_peak_dbfs": num("Peak"),
        "momentary_1s_lufs": curve,
        "bed_per_5s": bed,
        "note": "every reel sits at about -14 LUFS (platform loudness normalisation): use LRA, the 1 s curve and the bed, not I",
    }
    try:
        import librosa

        wav = subprocess.check_output(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "22050", "-f", "f32le", "-"])
        y = np.frombuffer(wav, np.float32)
        _, perc = librosa.effects.hpss(y)
        env = librosa.onset.onset_strength(y=perc, sr=22050)
        on = librosa.onset.onset_detect(onset_envelope=env, sr=22050, units="frames")
        tt = librosa.frames_to_time(on, sr=22050)
        st = env[on] / max(1e-6, float(env.max()))
        top = sorted(zip(tt, st), key=lambda x: -x[1])[:40]
        res["onsets_per_s"] = round(len(on) / max(1.0, dur), 2)
        res["percussive_onsets_top"] = [{"t": round(float(a), 2), "strength": round(float(b), 3)} for a, b in sorted(top)]
        rms = librosa.feature.rms(y=y, frame_length=22050, hop_length=22050)[0]
        res["rms_1s_dbfs"] = [round(float(20 * np.log10(max(x, 1e-6))), 1) for x in rms]
        res["onset_tool"] = f"librosa {librosa.__version__} (onset_strength on the HPSS percussive part)"
    except ImportError:
        res["onset_tool"] = "librosa not installed: no onsets"
    return res


def label(im, text):
    out = im.copy()
    cv2.rectangle(out, (0, 0), (out.shape[1], 26), (0, 0, 0), -1)
    cv2.putText(out, text, (6, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
    return out


def sheets(src, vid, segs, edits_t, folder, per=12, cols=4):
    """keyframe sheets (one labelled tile per segment) + 4-frame strips at every edit -> files"""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    tiles = [label(cv2.cvtColor(grab(src, s["key_t"], 240), cv2.COLOR_RGB2BGR), f"{vid} s{k + 1} t={s['key_t']:.1f}") for k, s in enumerate(segs)]
    files = []
    for p in range(0, len(tiles), per):
        chunk = tiles[p : p + per]
        while len(chunk) % cols:
            chunk.append(np.zeros_like(tiles[0]))
        grid = np.vstack([np.hstack(chunk[r : r + cols]) for r in range(0, len(chunk), cols)])
        f = folder / f"{vid}_keys_{p // per + 1:02d}.jpg"
        cv2.imwrite(str(f), grid, [cv2.IMWRITE_JPEG_QUALITY, 82])
        files.append(f.name)
    strips = []
    for t in edits_t:
        row = [label(cv2.cvtColor(grab(src, max(0, t + d), 180), cv2.COLOR_RGB2BGR), f"{t + d:.2f}") for d in (-0.2, -0.07, 0.07, 0.2)]
        strips.append(np.hstack(row))
    for p in range(0, len(strips), 6):
        f = folder / f"{vid}_edits_{p // 6 + 1:02d}.jpg"
        cv2.imwrite(str(f), np.vstack(strips[p : p + 6]), [cv2.IMWRITE_JPEG_QUALITY, 82])
        files.append(f.name)
    return files


def spec(a):
    src = decode_h264(a.video, a.out)
    fps, size, rows, hists = scan(src)
    n = len(rows) + 1
    dur = ffprobe_duration(src)
    cuts, diss = edits(rows, fps)
    segs_f = segments(rows, fps, n, cuts + diss, hists)
    segs = []
    for k, (s, e, kind) in enumerate(segs_f):
        rec = segment_numbers(src, rows, fps, s, e)
        t_in = round(s / fps, 2)
        rec["i"] = k + 1
        rec["starts_with"] = "start" if s == 0 else ("cut" if t_in in cuts else "dissolve" if t_in in diss else "continuous")
        rec["kind"] = kind
        rec["in_end_card_tail"] = rec["key_t"] > dur - TAIL_S
        segs.append(rec)
    sharp_med = float(np.median([s["look"]["sharpness"] for s in segs])) if segs else 1.0
    for s in segs:  # a fast segment whose middle frame is much softer than the reel's typical frame = motion blur
        s["look"]["motion_blur"] = bool(s.get("speed_peak_pct_w_s", 0) > 60 and s["look"]["sharpness"] < 0.5 * sharp_med)
    mv = np.array([r[6] for r in rows if r[6] is not None])
    shots_n = 1 + len(cuts) + len(diss)
    res = {
        "id": a.id,
        "topic": a.topic,
        "measured_with": "code/src/engine/tools/measure_ref.py spec (OpenCV " + cv2.__version__ + ", ffmpeg)",
        "duration_s": round(dur, 2),
        "size": list(size),
        "fps": round(fps, 3),
        "edit": {
            "hard_cuts_t": cuts,
            "dissolve_like_t": diss,
            "shots": shots_n,
            "median_shot_s": round(float(np.median(np.diff([0, *sorted(cuts + diss), dur]))), 2),
            "cuts_per_10s": round(len(cuts) / dur * 10, 2),
        },
        "camera": {
            "moving_gt10pct_share": round(float(np.mean(mv > 10)), 2) if len(mv) else None,
            "fast_gt60pct_share": round(float(np.mean(mv > 60)), 2) if len(mv) else None,
            "median_pct_w_s": round(float(np.median(mv)), 1) if len(mv) else None,
        },
        "segments": segs,
        "audio": audio(src),
    }
    if a.sheets:
        res["sheet_files"] = sheets(src, a.id, segs, sorted(cuts + diss), a.sheets)
    Path(a.out).write_text(json.dumps(res, indent=1))
    print(json.dumps({k: res[k] for k in ("id", "duration_s", "edit", "camera")}))


def legacy(src, out):
    """the original caption / edit / motion / loudness summary (00_MASTER_SKILL section 1); caption text never stored"""
    try:
        import pytesseract
    except ImportError:
        pytesseract = None
    src = decode_h264(src, out)
    fps, (W, H), rows, _ = scan(src)
    cuts, diss = edits(rows, fps)
    cap = cv2.VideoCapture(src)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap_boxes, cap_masks, fi = {}, {}, 0
    while True:
        ok, im = cap.read()
        if not ok:
            break
        if fi % 3 == 0:  # caption: white glyphs with a dark outline, in the lower-middle band
            band = im[int(H * 0.45) : int(H * 0.9)]
            white = np.all(band > 225, axis=2).astype(np.uint8)
            dark = np.all(band < 45, axis=2).astype(np.uint8)
            glyph = white & cv2.dilate(dark, np.ones((9, 9), np.uint8))
            k = cv2.morphologyEx(glyph, cv2.MORPH_CLOSE, np.ones((5, 25), np.uint8))
            _, _, st, _ = cv2.connectedComponentsWithStats(k)
            boxes = [s for s in st[1:] if s[4] > 800 and s[3] > 25 and s[2] > 40]
            if boxes:
                x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
                x1, y1 = max(b[0] + b[2] for b in boxes), max(b[1] + b[3] for b in boxes)
                if (x1 - x0) < W * 0.95 and (y1 - y0) < H * 0.2:
                    cap_boxes[fi] = ((x0 + x1) / 2 / W, (y0 + y1) / 2 / H + 0.45, (x1 - x0) / W, (y1 - y0) / H)
                    Y0, Y1 = y0 + int(H * 0.45), y1 + int(H * 0.45)
                    cap_masks[fi] = im[max(0, Y0 - 10) : Y1 + 10, max(0, x0 - 10) : x1 + 10].copy()
        fi += 1
    cap.release()
    mvals = np.array([r[6] for r in rows if r[6] is not None])
    events, last = [], None
    for f in sorted(cap_boxes):
        crop = cap_masks[f]
        key = cv2.resize(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), (64, 16)).astype(float)
        if last is None or crop.shape[1] == 0 or abs(cap_boxes[f][2] - last[1]) > 0.02 or np.mean(np.abs(key - last[0])) > 25:
            words = None
            if pytesseract is not None:
                _, bw = cv2.threshold(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), 200, 255, cv2.THRESH_BINARY_INV)
                words = len(re.findall(r"[A-Za-z0-9']+", pytesseract.image_to_string(bw, config="--psm 7")))
            events.append(
                {"t": round(f / fps, 2), "cy": round(cap_boxes[f][1], 3), "h": round(cap_boxes[f][3], 4), "w": round(cap_boxes[f][2], 3), "words": words}
            )
        last = (key, cap_boxes[f][2])
    words = sum(e["words"] or 0 for e in events) if pytesseract is not None else None
    dur = n / fps
    ss = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", src, "-vf", "fps=3,scale=270:-1,signalstats,metadata=print:file=-", "-an", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    ).stdout
    Y = [float(x) for x in re.findall(r"YAVG=([\d.]+)", ss)]
    S = [float(x) for x in re.findall(r"SATAVG=([\d.]+)", ss)]
    eb = subprocess.run(["ffmpeg", "-nostats", "-i", src, "-filter_complex", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=False).stderr
    Mo = np.array([float(x) for x in re.findall(r"M:\s*(-?[\d.]+)", eb)])
    Mo = Mo[Mo > -70]
    res = {
        "file": Path(src).name,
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
        "words_per_caption": round(words / max(1, len(events)), 2) if words is not None else None,
        "caption_words_per_s": round(words / dur, 2) if words is not None else None,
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


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if argv and argv[0] == "spec":
        p = argparse.ArgumentParser(prog="measure_ref.py spec")
        p.add_argument("video")
        p.add_argument("--id", required=True)
        p.add_argument("--topic", required=True)
        p.add_argument("--out", required=True)
        p.add_argument("--sheets", default="")
        return spec(p.parse_args(argv[1:]))
    if argv and argv[0] == "sheets" and len(argv) == 4:  # sheets again from a measured file: video measured.json DIR
        m = json.loads(Path(argv[2]).read_text())
        src = decode_h264(argv[1], argv[2])
        return sheets(src, m["id"], m["segments"], sorted(m["edit"]["hard_cuts_t"] + m["edit"]["dissolve_like_t"]), argv[3])
    if len(argv) != 2:
        sys.exit(__doc__)
    return legacy(*argv)


if __name__ == "__main__":
    main()
