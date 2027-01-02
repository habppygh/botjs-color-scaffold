import sys, os, json
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ws), "p3479", "pylibs"))
from PIL import Image

run_dir = os.path.join(ws, "p3465-after-run")

def load(p):
    return Image.open(p).convert("RGB")

def compare(path_a, path_b, threshold=15):
    a = load(path_a); b = load(path_b)
    if a.size != b.size:
        return {"error": "size mismatch", "a": a.size, "b": b.size}
    pa = a.load(); pb = b.load()
    w, h = a.size
    total_abs = 0
    changed = 0
    count = w * h
    for y in range(h):
        for x in range(w):
            ra, ga, ba = pa[x, y]
            rb, gb, bb = pb[x, y]
            da = abs(ra - rb); dg = abs(ga - gb); db = abs(ba - bb)
            total_abs += da + dg + db
            if da > threshold or dg > threshold or db > threshold:
                changed += 1
    return {
        "a": os.path.basename(path_a),
        "b": os.path.basename(path_b),
        "width": w,
        "height": h,
        "mae_rgb_channels_0_255": round(total_abs / (count * 3.0), 3),
        "changed_pixel_ratio_threshold_gt15_any_channel": round(changed / float(count), 4),
        "changed_pixels": changed
    }

def mask_stats(path, roi, rule):
    im = load(path); px = im.load()
    x0, y0, x1, y1 = roi
    xs = []; ys = []
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            r, g, b = px[x, y]
            ok = False
            if rule == "cyan":
                ok = (g > 170 and b > 170 and r < 140 and abs(g - b) < 60)
            if ok:
                xs.append(x); ys.append(y)
    if not xs:
        return None
    return {
        "file": os.path.basename(path),
        "roi_inclusive": roi,
        "rule": rule,
        "bbox_inclusive": [min(xs), min(ys), max(xs), max(ys)],
        "pixels": len(xs),
        "center": [int(round((min(xs) + max(xs)) / 2.0)), int(round((min(ys) + max(ys)) / 2.0))],
        "sample_rgb_center": list(px[int(round((min(xs) + max(xs)) / 2.0)), int(round((min(ys) + max(ys)) / 2.0))])
    }

out = {
    "comparisons": [
        compare(os.path.join(ws, "pre-run.png"), os.path.join(run_dir, "extra-reward-before.png")),
        compare(os.path.join(run_dir, "extra-reward-before.png"), os.path.join(run_dir, "extra-reward-after-2s.png")),
        compare(os.path.join(run_dir, "extra-reward-after-2s.png"), os.path.join(run_dir, "free-before.png")),
        compare(os.path.join(run_dir, "free-before.png"), os.path.join(run_dir, "free-after-2s.png")),
        compare(os.path.join(run_dir, "free-after-2s.png"), os.path.join(run_dir, "free-after-9s.png")),
        compare(os.path.join(run_dir, "free-after-9s.png"), os.path.join(ws, "post-run-final-confirmed.png"))
    ],
    "color_masks": {
        "g2_button_in_extra_reward_before": mask_stats(os.path.join(run_dir, "extra-reward-before.png"), [90, 850, 390, 975], "cyan"),
        "free_button_in_extra_reward_after_2s": mask_stats(os.path.join(run_dir, "extra-reward-after-2s.png"), [200, 790, 520, 950], "cyan"),
        "free_button_in_free_before": mask_stats(os.path.join(run_dir, "free-before.png"), [200, 790, 520, 950], "cyan")
    }
}
with open(os.path.join(ws, "comparisons.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(json.dumps(out, ensure_ascii=False, indent=2))
