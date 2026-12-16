"""Picture check of a whole film rendered by two rasterisers (prompt 1e2): lavapipe (candidate) vs SwiftShader
(reference), frame by frame, sky masked. Criteria fixed before the run: proof/2026-12-14_github1e2/video_pass_criteria.md.

  python sz/ours/ci/picture_check.py --cand <frames dir> --ref <frames dir> --masks <dir with m*.pgm>
      --cand-shards <dir of candidate shard artifacts> --out report.json [--t4 <video.mp4>] [--frames 0-522]

Metrics per frame (luma BT.601, frames as rendered: the engine's grab() JPEG):
  ssim_masked   Gaussian SSIM (11x11, sigma 1.5) averaged over pixels outside the dilated sky mask only
  p99           99th percentile of the per-pixel max-channel |difference| outside the mask (0-255)
  ssim_full     whole-frame Gaussian SSIM, not judged (continuity with 1e's ffmpeg SSIM)
Flicker per consecutive pair: mean |F(i+1) - F(i)| and its high-frequency part (minus a 9x9 box blur) outside the
union of both masks, for each renderer; sky band likewise inside the (undilated) mask. Seams: the change ratio at shard
boundaries vs inside shards. Capability: the effective values of every shard's report.
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

DILATE = 24          # px: bloom, sun rays and depth of field bleed sky into nearby pixels
MIN_UNMASKED = 0.10  # below this share of unmasked pixels a frame is reported, not judged
SSIM_BAR = 0.99      # the 1e bar
P99_BAR = 8          # the 1e bar (/255)
FLICKER_BAR = 1.05
BOIL_FLAG = 1.25
SEAM_K = 1.05


def luma(a):
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def load(p):
    return np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def mask_of(p, shape=(1920, 1080)):
    """sky mask 270x480 (255 = sky) -> full size, nearest; returns (sky, dilated sky)"""
    m = np.asarray(Image.open(p)) > 127
    big = np.repeat(np.repeat(m, shape[0] // m.shape[0], axis=0), shape[1] // m.shape[1], axis=1)
    return big, ndimage.maximum_filter(big, size=2 * DILATE + 1)


def ssim_map(x, y):
    C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    g = lambda z: ndimage.gaussian_filter(z, 1.5, truncate=3.5)   # 11x11 window
    mx, my = g(x), g(y)
    sxx, syy, sxy = g(x * x) - mx * mx, g(y * y) - my * my, g(x * y) - mx * my
    return ((2 * mx * my + C1) * (2 * sxy + C2)) / ((mx * mx + my * my + C1) * (sxx + syy + C2))


def hf(d):
    return d - ndimage.uniform_filter(d, size=9)


def frames_of(spec, n):
    if not spec:
        return list(range(n))
    out = []
    for p in spec.split(","):
        a, _, b = p.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    return out


def shard_starts(shards_dir):
    """first frame of every candidate shard (from each artifact's manifest) and its CPU"""
    starts = {}
    for d in sorted(Path(shards_dir).iterdir()):
        if not (d / "manifest.jsonl").exists() or d.name.endswith("-spot"):
            continue
        rows = [json.loads(x) for x in (d / "manifest.jsonl").read_text().splitlines() if x.strip()]
        if rows:
            starts[min(r["frame"] for r in rows)] = {"shard": d.name, "cpu": rows[0].get("cpu")}
    return starts


def caps_of(shards_dir):
    out = {}
    for d in sorted(Path(shards_dir).iterdir()):
        f = d / "caps.json"
        if f.exists():
            c = json.loads(f.read_text())
            out[d.name] = (c.get("caps") or {}).get("effective")
    return out


def t4_frames(video, n, workdir):
    """the T4 GPU final (prompt 1c) as frames, for a third column (reported only)"""
    import subprocess
    workdir.mkdir(parents=True, exist_ok=True)
    if not any(workdir.glob("t*.png")):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(video), "-vf", "scale=1080:1920", str(workdir / "t%05d.png")], check=True)
    return {i: workdir / f"t{i + 1:05d}.png" for i in range(n) if (workdir / f"t{i + 1:05d}.png").exists()}


def run(a):
    cand, ref, masks = Path(a.cand), Path(a.ref), Path(a.masks)
    n = len(list(cand.glob("f*.jpg")))
    fs = frames_of(a.frames, n)
    t4 = t4_frames(Path(a.t4), n, Path(a.out).parent / "t4frames") if a.t4 else {}
    rows, prev = [], None
    for f in fs:
        name = f"f{f:05d}"
        A, B = load(cand / f"{name}.jpg"), load(ref / f"{name}.jpg")
        mp = masks / f"m{f:05d}.pgm"
        sky, skyd = mask_of(mp) if mp.exists() else (np.zeros(A.shape[:2], bool), np.zeros(A.shape[:2], bool))
        keep = ~skyd
        ya, yb = luma(A), luma(B)
        sm = ssim_map(ya, yb)
        diff = np.abs(A - B).max(axis=2)
        r = {"frame": f, "unmasked": round(float(keep.mean()), 4), "sky": round(float(sky.mean()), 4),
             "ssim_full": round(float(sm.mean()), 5)}
        if keep.any():
            r["ssim_masked"] = round(float(sm[keep].mean()), 5)
            r["p99"] = int(np.percentile(diff[keep], 99))
            r["mean_abs"] = round(float(np.abs(A - B)[keep].mean()), 3)
        if f in t4:
            T = luma(load(t4[f]))
            r["ssim_t4_cand"], r["ssim_t4_ref"] = round(float(ssim_map(ya, T).mean()), 5), round(float(ssim_map(yb, T).mean()), 5)
        if prev is not None and prev[0] == f - 1:
            _, pa, pb, psky, pskyd = prev
            k2 = keep & ~pskyd
            s2 = sky & psky
            da, db = ya - pa, yb - pb
            if k2.any():
                r["d_cand"], r["d_ref"] = float(np.abs(da)[k2].mean()), float(np.abs(db)[k2].mean())
                r["hf_cand"], r["hf_ref"] = float(np.abs(hf(da))[k2].mean()), float(np.abs(hf(db))[k2].mean())
            if s2.any():
                r["sky_hf_cand"], r["sky_hf_ref"] = float(np.abs(hf(da))[s2].mean()), float(np.abs(hf(db))[s2].mean())
                r["sky_d_cand"], r["sky_d_ref"] = float(np.abs(da)[s2].mean()), float(np.abs(db)[s2].mean())
        prev = (f, ya, yb, sky, skyd)
        rows.append(r)
        if f % 50 == 0:
            print(f"frame {f}: {r.get('ssim_masked')} p99 {r.get('p99')}", flush=True)
    return rows, fs


def verdict(rows, fs, starts, caps_c, caps_r, n_expected):
    judged = [r for r in rows if r["unmasked"] >= MIN_UNMASKED and "ssim_masked" in r]
    worst = min(judged, key=lambda r: r["ssim_masked"]) if judged else None
    c1 = bool(judged) and all(r["ssim_masked"] >= SSIM_BAR and r["p99"] <= P99_BAR for r in judged)
    fail1 = [r["frame"] for r in judged if r["ssim_masked"] < SSIM_BAR or r["p99"] > P99_BAR]
    pairs = [r for r in rows if "d_cand" in r]
    S = lambda k: sum(r[k] for r in pairs)
    fl = {"d_ratio": S("d_cand") / max(S("d_ref"), 1e-9), "hf_ratio": S("hf_cand") / max(S("hf_ref"), 1e-9)}
    sp = [r for r in rows if "sky_hf_cand" in r]
    fl["sky_hf_ratio"] = sum(r["sky_hf_cand"] for r in sp) / max(sum(r["sky_hf_ref"] for r in sp), 1e-9) if sp else None
    fl["sky_d_ratio"] = sum(r["sky_d_cand"] for r in sp) / max(sum(r["sky_d_ref"] for r in sp), 1e-9) if sp else None
    c2 = fl["d_ratio"] <= FLICKER_BAR and fl["hf_ratio"] <= FLICKER_BAR
    boil = fl["sky_hf_ratio"] is not None and fl["sky_hf_ratio"] > BOIL_FLAG
    ratio = {r["frame"]: (r["d_cand"] + .05) / (r["d_ref"] + .05) for r in pairs}
    bounds = sorted(b for b in starts if b > 0)
    inside = [v for f, v in ratio.items() if f not in bounds]
    p99 = float(np.percentile(inside, 99)) if inside else None
    seams = [{"frame": b, "shard": starts[b]["shard"], "cpu": starts[b]["cpu"], "prev_cpu": starts[max(x for x in starts if x < b)]["cpu"],
              "ratio": round(ratio.get(b, float("nan")), 4)} for b in bounds]
    c3 = p99 is not None and all(s["ratio"] <= p99 * SEAM_K for s in seams)
    eff_c = {json.dumps(v, sort_keys=True) for v in caps_c.values() if v}
    eff_r = {json.dumps(v, sort_keys=True) for v in caps_r.values() if v}
    c4 = len(eff_c) == 1 and eff_c == eff_r
    c5 = len(fs) == n_expected and all("ssim_masked" in r or r["unmasked"] < MIN_UNMASKED for r in rows)
    return {"pass": bool(c1 and c2 and c3 and c4 and c5),
            "1_picture": {"pass": c1, "judged_frames": len(judged), "not_judged": [r["frame"] for r in rows if r not in judged],
                          "worst": worst, "failing_frames": fail1[:200], "n_failing": len(fail1),
                          "ssim_masked_min": worst and worst["ssim_masked"], "p99_max": max((r["p99"] for r in judged), default=None)},
            "2_flicker": {"pass": c2, **{k: (round(v, 4) if v is not None else None) for k, v in fl.items()}, "sky_boiling_flag": boil},
            "3_seams": {"pass": c3, "inside_ratio_p99": p99 and round(p99, 4), "seams": seams},
            "4_capability": {"pass": c4, "candidate": sorted(eff_c), "reference": sorted(eff_r)},
            "5_coverage": {"pass": c5, "frames": len(fs), "expected": n_expected}}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--cand", required=True)
    ap.add_argument("--ref", required=True)
    ap.add_argument("--masks", required=True)
    ap.add_argument("--cand-shards", required=True)
    ap.add_argument("--ref-shards", required=True)
    ap.add_argument("--expected", type=int, required=True)
    ap.add_argument("--frames")
    ap.add_argument("--t4")
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    rows, fs = run(a)
    v = verdict(rows, fs, shard_starts(a.cand_shards), caps_of(a.cand_shards), caps_of(a.ref_shards), a.expected)
    t4 = [r for r in rows if "ssim_t4_cand" in r]
    if t4:
        v["t4_column"] = {"frames": len(t4), "ssim_t4_cand_mean": round(float(np.mean([r["ssim_t4_cand"] for r in t4])), 5),
                          "ssim_t4_ref_mean": round(float(np.mean([r["ssim_t4_ref"] for r in t4])), 5)}
    v["ssim_full_mean"] = round(float(np.mean([r["ssim_full"] for r in rows])), 5)
    Path(a.out).write_text(json.dumps({"verdict": v, "rows": rows}, indent=1))
    print(json.dumps(v, indent=1)[:4000])
    return 0 if v["pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
