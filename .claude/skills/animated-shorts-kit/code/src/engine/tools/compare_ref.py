"""Compare one of our stills (or a frame of our video) with a matched reference-reel frame: side by side + metric deltas.
Every later prompt scores its pictures with this tool (references/14_REEL_LOOK.md).

  python compare_ref.py OURS [--ref v10@37.4 | --auto] [--our-video V.mp4] [--name label] [--out DIR]
    OURS          a PNG/JPG still, or VIDEO@seconds (a frame of one of our renders)
    --ref         the reel frame to compare with: <reel id>@<seconds> (reel files: $REEL_REF_DIR or
                  C:/Users/Asus/shorts-bot-local/reel_ref/segmentzerostories/<id>.mp4)
    --auto        pick the reel segment whose look numbers are closest (reference/reels/INDEX.json; the choice is logged)
    --our-video   our whole video: adds cut rate and loudness (integrated LUFS, LRA) vs the reel; else those are "n/a"
  -> DIR/<date>/<name>_side.jpg (ours left, reel right), <name>_hist.png, <name>.json, <name>.md
     (DIR default: code/out/compare, gitignored: reel frames never go into the repo)

Metrics are measure.frame_metrics (the same definition the reel specs use) on both frames at 540 px width, picture rows
only (brand strip and caption band cut out of both). Two scores (0-100): the band score is the share of the look numbers that sit inside
the 15 reels' p10-p90 band (library/style_spec.json "reels_2026_12"), with partial credit up to one band width outside
(a wide net: any plausible frame passes); the match score is how close each number is to the matched reel frame, in
band widths (1 - |delta| / width). Loops should drive the match score up.
numpy + PIL + ffmpeg only (runs in CI).
"""

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import measure  # the one definition of the look numbers (reel specs use it too)

KIT = HERE.parents[3]
CODE = HERE.parents[2]
INDEX = KIT / "reference" / "reels" / "INDEX.json"
STYLE_SPEC = KIT / "library" / "style_spec.json"
REEL_DIR = Path(os.environ.get("REEL_REF_DIR", "C:/Users/Asus/shorts-bot-local/reel_ref/segmentzerostories"))
WIDTH = 540
SCORED = ["luma_mean", "luma_contrast_std", "sat_mean", "cct_k", "edge_density", "sharpness", "dof_ratio", "highlight_frac", "vignette", "haze"]


def grab(path, t, w=WIDTH):
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1", "-vf", f"scale={w}:-2", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    )
    return np.frombuffer(raw, np.uint8).reshape(-1, w, 3)


def load_still(spec, w=WIDTH):
    """'file.png' or 'video.mp4@12.5' -> RGB array w px wide"""
    m = re.fullmatch(r"(.+\.(?:mp4|mov|webm|mkv))@([\d.]+)", spec)
    if m:
        return grab(m.group(1), float(m.group(2)), w)
    im = Image.open(spec).convert("RGB")
    h = round(im.height * w / im.width / 2) * 2
    return np.asarray(im.resize((w, h), Image.LANCZOS))


def to_aspect(a, ref):
    """crop ours to the reel's aspect (centre) so the picture rows line up"""
    ar = ref.shape[0] / ref.shape[1]
    h = round(a.shape[1] * ar)
    if h <= a.shape[0]:
        y0 = (a.shape[0] - h) // 2
        return a[y0 : y0 + h]
    w = round(a.shape[0] / ar)
    x0 = (a.shape[1] - w) // 2
    out = a[:, x0 : x0 + w]
    return np.asarray(Image.fromarray(out).resize((ref.shape[1], ref.shape[0]), Image.LANCZOS))


def band(spec_block, key):
    s = (spec_block or {}).get("look", {}).get(key)
    return (s["p10"][0], s["p90"][0], s["p10"][1], s["p90"][1]) if s else None


def score(ours, spec_block):
    """per metric: 1 inside the reels' p10-p90 band, falling to 0 one band width outside -> (0-100, details)"""
    det, got = {}, []
    for k in SCORED:
        b, v = band(spec_block, k), ours.get(k)
        if b is None or v is None:
            continue
        lo, hi = b[0], b[1]
        wdt = max(1e-6, hi - lo)
        d = 0.0 if lo <= v <= hi else (lo - v if v < lo else v - hi) / wdt
        s = max(0.0, 1 - d)
        det[k] = {"ours": v, "reel_p10": [lo, b[2]], "reel_p90": [hi, b[3]], "points": round(s, 3)}
        got.append(s)
    return (round(100 * float(np.mean(got)), 1) if got else None), det


def match(ours, reel, spec_block):
    """per metric: 1 when ours equals the matched reel frame, falling to 0 one reel band width (p10-p90) away -> (0-100, points).
    The band score above only asks 'inside the 15 reels' range'; this one asks 'how close to THIS frame'."""
    pts = {}
    for k in SCORED:
        b, v, r = band(spec_block, k), ours.get(k), reel.get(k)
        if b is None or v is None or r is None:
            continue
        pts[k] = round(max(0.0, 1 - abs(v - r) / max(1e-6, b[1] - b[0])), 3)
    return (round(100 * float(np.mean(list(pts.values()))), 1) if pts else None), pts


def hist_l1(a, b):
    return round(float(np.abs(np.array(a) - np.array(b)).sum()) / 2, 3)  # 0 = same histogram, 1 = no overlap


def cuts_per_10s(video):
    """hard cuts from ffmpeg's scene score (> 0.4) per 10 s"""
    log = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(video), "-vf", "scale=270:-2,select='gt(scene,0.4)',showinfo", "-an", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    ).stderr
    n = len(re.findall(r"pts_time:", log))
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)]).decode().strip())
    return round(n / dur * 10, 2), n, round(dur, 2)


def loudness(video):
    eb = subprocess.run(
        ["ffmpeg", "-nostats", "-i", str(video), "-filter_complex", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=False
    ).stderr
    summ = eb[eb.rfind("Summary:") :]
    i = re.search(r"I:\s*(-?[\d.]+)", summ)
    lra = re.search(r"LRA:\s*(-?[\d.]+)", summ)
    return (float(i.group(1)) if i else None), (float(lra.group(1)) if lra else None)


def auto_match(ours):
    """the reel segment (not in the end-card tail) nearest in normalised look space -> 'vNN@t', distance"""
    idx = json.loads(INDEX.read_text(encoding="utf-8"))
    segs = [s for s in idx["segments"] if not s.get("tail")]
    keys = ["luma_mean", "sat_mean", "cct_k", "edge_density", "luma_contrast_std"]
    cols = {k: np.array([s[k] if s.get(k) is not None else np.nan for s in segs], float) for k in keys}
    d = np.zeros(len(segs))
    for k in keys:
        sd = np.nanstd(cols[k]) or 1
        d += np.nan_to_num(((cols[k] - (ours.get(k) or np.nanmedian(cols[k]))) / sd) ** 2, nan=4)
    i = int(np.argmin(d))
    return segs[i]["at"], round(float(np.sqrt(d[i])), 2)


def side_by_side(a, b, la, lb, path):
    h = max(a.shape[0], b.shape[0])
    canvas = Image.new("RGB", (a.shape[1] + b.shape[1] + 12, h + 34), (20, 20, 24))
    canvas.paste(Image.fromarray(a), (0, 34))
    canvas.paste(Image.fromarray(b), (a.shape[1] + 12, 34))
    d = ImageDraw.Draw(canvas)
    d.text((8, 10), la, fill=(255, 255, 255))
    d.text((a.shape[1] + 20, 10), lb, fill=(255, 255, 255))
    canvas.save(path, quality=88)


def hist_png(mo, mr, path):
    """luma and saturation histograms, ours (orange) over the reel (blue)"""
    w, h = 520, 300
    im = Image.new("RGB", (w, h), (250, 250, 250))
    d = ImageDraw.Draw(im)
    for row, key, title in ((0, "luma_hist16", "luma"), (1, "sat_hist16", "saturation")):
        y0 = 20 + row * 140
        d.text((8, y0 - 16), title + "  (orange = ours, blue = reel)", fill=(40, 40, 40))
        top = max(max(mo[key]), max(mr[key]), 1e-6)
        for k in range(16):
            x = 10 + k * 31
            for off, m, col in ((0, mr, (70, 120, 200)), (14, mo, (230, 140, 40))):
                bh = int(110 * m[key][k] / top)
                d.rectangle([x + off, y0 + 112 - bh, x + off + 12, y0 + 112], fill=col)
    im.save(path)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("ours")
    p.add_argument("--ref", default="")
    p.add_argument("--auto", action="store_true")
    p.add_argument("--our-video", default="")
    p.add_argument("--name", default="")
    p.add_argument("--out", default=str(CODE / "out" / "compare"))
    a = p.parse_args(argv)
    ours_full = load_still(a.ours)
    spec_block = json.loads(STYLE_SPEC.read_text(encoding="utf-8")).get("reels_2026_12") if STYLE_SPEC.exists() else None
    if a.ref:
        ref_at, how = a.ref, "given"
    elif a.auto:
        ref_at, dist = auto_match(measure.frame_metrics(measure.picture(ours_full)))
        how = f"auto: nearest reel segment in look space (distance {dist})"
    else:
        sys.exit("compare_ref: give --ref <id>@<seconds> or --auto")
    rid, t = ref_at.split("@")
    reel = grab(REEL_DIR / f"{rid}.mp4", float(t))
    ours = to_aspect(ours_full, reel)
    mo, mr = measure.frame_metrics(measure.picture(ours)), measure.frame_metrics(measure.picture(reel))
    deltas = {k: round(mo[k] - mr[k], 4) for k in mo if isinstance(mo.get(k), (int, float)) and isinstance(mr.get(k), (int, float))}
    sc, det = score(mo, spec_block)
    mt, mpts = match(mo, mr, spec_block)
    video = {"cuts_per_10s": "n/a", "integrated_lufs": "n/a", "lra_lu": "n/a"}
    if a.our_video:
        cr, n, dur = cuts_per_10s(a.our_video)
        rcr, rn, rdur = cuts_per_10s(REEL_DIR / f"{rid}.mp4")
        li, lra = loudness(a.our_video)
        ri, rlra = loudness(REEL_DIR / f"{rid}.mp4")
        video = {
            "cuts_per_10s": {"ours": cr, "reel": rcr, "ours_cuts": n, "reel_cuts": rn, "ours_s": dur, "reel_s": rdur},
            "integrated_lufs": {"ours": li, "reel": ri},
            "lra_lu": {"ours": lra, "reel": rlra},
        }
    name = a.name or Path(a.ours.split("@")[0]).stem
    out = Path(a.out) / dt.date.today().isoformat()
    out.mkdir(parents=True, exist_ok=True)
    side_by_side(ours, reel, f"OURS {Path(a.ours).name}", f"REEL {ref_at} ({how.split(':')[0]})", out / f"{name}_side.jpg")
    hist_png(mo, mr, out / f"{name}_hist.png")
    rep = {
        "ours": a.ours,
        "reel": ref_at,
        "match": how,
        "score_0_100": sc,
        "score_rule": "share of look numbers inside the 15 reels' p10-p90 band (style_spec reels_2026_12), partial credit up to one band width outside",
        "score_detail": det,
        "match_0_100": mt,
        "match_rule": "closeness to the matched reel frame: per look number 1 - |ours - reel| / reels' p10-p90 width (floor 0), averaged",
        "match_points": mpts,
        "metrics": {"ours": {k: v for k, v in mo.items() if "hist" not in k}, "reel": {k: v for k, v in mr.items() if "hist" not in k}},
        "deltas_ours_minus_reel": deltas,
        "hist_l1": {"luma": hist_l1(mo["luma_hist16"], mr["luma_hist16"]), "sat": hist_l1(mo["sat_hist16"], mr["sat_hist16"])},
        "video": video,
        "files": [f"{name}_side.jpg", f"{name}_hist.png"],
    }
    (out / f"{name}.json").write_text(json.dumps(rep, indent=1))
    lines = [
        f"# compare {name}",
        f"ours `{a.ours}` vs reel `{ref_at}` ({how}); band score **{sc}** / 100 (inside the 15 reels' range), match **{mt}** / 100 (close to this frame)",
        "",
        "| metric | ours | reel | delta | reels p10-p90 | band points | match points |",
        "|---|---|---|---|---|---|---|",
    ]
    for k in [*SCORED, "warm_cool", "value_mean", "luma_p05", "luma_p95", "sat_p90"]:
        if k in deltas:
            b = det.get(k)
            lines.append(
                f"| {k} | {mo[k]} | {mr[k]} | {deltas[k]:+g} | {f'{b["reel_p10"][0]}-{b["reel_p90"][0]}' if b else '-'} | {b['points'] if b else '-'} | {mpts.get(k, '-')} |"
            )
    lines += ["", f"histogram L1 (0 same, 1 disjoint): luma {rep['hist_l1']['luma']}, saturation {rep['hist_l1']['sat']}", f"video: {json.dumps(video)}"]
    (out / f"{name}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"compare_ref: band score {sc}, match {mt} vs {ref_at} -> {out / (name + '.md')}")
    return rep


if __name__ == "__main__":
    main()
