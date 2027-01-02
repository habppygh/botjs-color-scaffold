import sys, os, json, time
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ws, "pylibs"))
from rapidocr_onnxruntime import RapidOCR
from PIL import Image

engine = RapidOCR()
base = os.path.dirname(ws)
targets = [
    ("hist_34351_confirm_before", os.path.join(base, "p34351", "placement-reward-confirm-before.png")),
    ("hist_34351_confirm_after", os.path.join(base, "p34351", "placement-reward-confirm-after.png")),
    ("hist_3468_cooldown_post_run", r"D:\botjs\rhino\evidence\phase-3.4.68-post-run-current-adb.png"),
    ("hist_3469_g2_reappeared_post_run", r"D:\botjs\rhino\evidence\phase-3.4.69-post-run-current-adb.png"),
    ("hist_3477_after_click_1s", r"D:\botjs\rhino\evidence\phase-3.4.77-after-click-1s.png"),
]
out = {}
for name, path in targets:
    t0 = time.time()
    result, elapse = engine(path)
    items = []
    if result:
        for row in result:
            box = row[0]; text = row[1]; score = float(row[2])
            xs = [float(p[0]) for p in box]; ys = [float(p[1]) for p in box]
            items.append({"text": text, "score": round(score, 4), "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]})
    out[name] = {"path": path, "count": len(items), "items": items}
    print("====", name, "count", len(items), "elapsed", round(time.time()-t0,2))
    for it in items:
        print(it["bbox"], it["text"], it["score"])
with open(os.path.join(ws, "ocr-history-extra.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

# current screenshot pixel/color analysis for controls
im = Image.open(os.path.join(ws, "current.png")).convert("RGB")
px = im.load()
# green button ROI
pts = []
for y in range(840, 990):
    for x in range(340, 640):
        r, g, b = px[x, y]
        if g >= 180 and g - r >= 40 and g - b >= 60:
            pts.append((x, y))
xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
green_bbox = [min(xs), min(ys), max(xs), max(ys)]
# gray button ROI: neutral gray fill (low channel spread) and brightness in 120..220, exclude dark text/background
gpts = []
for y in range(840, 990):
    for x in range(90, 360):
        r, g, b = px[x, y]
        if max(r, g, b) - min(r, g, b) <= 12 and 120 <= r <= 225 and 120 <= g <= 225 and 120 <= b <= 225:
            gpts.append((x, y))
gxs = [p[0] for p in gpts]; gys = [p[1] for p in gpts]
gray_bbox = [min(gxs), min(gys), max(gxs), max(gys)]
print("PIXEL green_button_bbox", green_bbox, "pixels", len(pts), "center", [(green_bbox[0]+green_bbox[2])//2, (green_bbox[1]+green_bbox[3])//2])
print("PIXEL gray_button_bbox", gray_bbox, "pixels", len(gpts), "center", [(gray_bbox[0]+gray_bbox[2])//2, (gray_bbox[1]+gray_bbox[3])//2])
for p in [(160,885),(160,910),(230,880),(488,885),(488,912),(600,912),(359,300),(360,1036)]:
    print("RGB", p, px[p[0], p[1]])
analysis = {
    "image": os.path.join(ws, "current.png"),
    "size": list(im.size),
    "green_button_bbox_inclusive": green_bbox,
    "green_pixels": len(pts),
    "green_center": [(green_bbox[0]+green_bbox[2])//2, (green_bbox[1]+green_bbox[3])//2],
    "gray_button_neutral_fill_bbox_inclusive": gray_bbox,
    "gray_pixels": len(gpts),
    "gray_center": [(gray_bbox[0]+gray_bbox[2])//2, (gray_bbox[1]+gray_bbox[3])//2],
    "sample_rgb": {str(p): list(px[p[0], p[1]]) for p in [(160,885),(160,910),(230,880),(488,885),(488,912),(600,912),(359,300),(360,1036)]}
}
with open(os.path.join(ws, "pixel-analysis-current.json"), "w", encoding="utf-8") as f:
    json.dump(analysis, f, ensure_ascii=False, indent=2)
print("PIXEL_JSON_WRITTEN")
