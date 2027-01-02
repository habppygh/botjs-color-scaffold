import os, json, hashlib
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))
repo = r"D:\botjs\rhino"
ev = os.path.join(repo, "evidence")
files = {
    "3.4.82_current": os.path.join(ws, "final-reward-screen.png"),
    "3.4.81_final": os.path.join(ev, "phase-3.4.81-post-run-final-confirmed.png"),
    "3.4.77_pre_click": os.path.join(ev, "phase-3.4.77-pre-click-adb.png"),
    "3.4.77_after_click_1s": os.path.join(ev, "phase-3.4.77-after-click-1s.png"),
    "3.4.77_after_click_observed": os.path.join(ev, "phase-3.4.77-after-click-observed.png"),
    "3.4.77_final_state": os.path.join(ev, "phase-3.4.77-final-state.png"),
}

def sha256_file(p):
    b = open(p, "rb").read()
    return hashlib.sha256(b).hexdigest(), len(b)

imgs = {}
meta = {}
for k, p in files.items():
    im = Image.open(p).convert("RGB")
    imgs[k] = im
    h, n = sha256_file(p)
    try:
        relpath = os.path.relpath(p, repo).replace("\\", "/")
    except ValueError:
        relpath = "p3482/" + os.path.basename(p)
    meta[k] = {"path": relpath, "width": im.width, "height": im.height, "bytes": n, "sha256": h}

def green_mask(im):
    px = im.load()
    xs = []; ys = []; count = 0
    for y in range(930, 1130):
        for x in range(150, 570):
            r, g, b = px[x, y]
            if g >= 180 and (g - r) >= 40 and (g - b) >= 60:
                count += 1; xs.append(x); ys.append(y)
    if count == 0:
        return {"pixels": 0, "bbox_inclusive": None, "center": None}
    bbox = [min(xs), min(ys), max(xs), max(ys)]
    cx = int((bbox[0] + bbox[2]) / 2); cy = int((bbox[1] + bbox[3]) / 2)
    return {"roi_inclusive": [150, 930, 569, 1129], "rule": "g>=180 && g-r>=40 && g-b>=60", "pixels": count, "bbox_inclusive": bbox, "bbox_center": [cx, cy]}

pixel_masks = {}
for k in ("3.4.82_current", "3.4.81_final", "3.4.77_pre_click"):
    pixel_masks[k] = green_mask(imgs[k])

def compare(a, b):
    ia = imgs[a]; ib = imgs[b]
    pm_a = ia.load(); pm_b = ib.load()
    total = ia.width * ia.height
    changed = 0; s = 0
    for y in range(ia.height):
        for x in range(ia.width):
            ra, ga, ba = pm_a[x, y]; rb, gb, bb = pm_b[x, y]
            da = abs(ra - rb); dg = abs(ga - gb); db = abs(ba - bb)
            s += da + dg + db
            if da > 15 or dg > 15 or db > 15:
                changed += 1
    return {"a": a, "b": b, "width": ia.width, "height": ia.height, "mae_rgb_channels_0_255": round(s / (total * 3), 3), "changed_pixel_ratio_threshold_gt15_any_channel": round(changed / total, 4), "changed_pixels": changed}

pairs = [
    ("3.4.81_final", "3.4.82_current"),
    ("3.4.77_pre_click", "3.4.82_current"),
    ("3.4.77_pre_click", "3.4.77_after_click_1s"),
    ("3.4.77_after_click_1s", "3.4.77_after_click_observed"),
    ("3.4.77_after_click_observed", "3.4.77_final_state"),
    ("3.4.77_after_click_1s", "3.4.77_final_state"),
]
comps = [compare(a, b) for a, b in pairs]
out = {"files": meta, "green_confirm_mask": pixel_masks, "comparisons": comps, "comparisons_note": "MAE 为 RGB 三通道 0-255 平均绝对差；changed 为任一通道差 >15 的像素占比。"}
with open(os.path.join(ws, "comparisons-3482.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(json.dumps({"green": pixel_masks, "comparisons": comps}, ensure_ascii=False, indent=2))
