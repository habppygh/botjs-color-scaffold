import sys, os, json
base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(base, "p3479", "pylibs"))
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))
path = os.path.join(ws, "final.png")
im = Image.open(path).convert("RGB")
w, h = im.size
px = im.load()

def bbox_stats(mask):
    xs = []
    ys = []
    count = 0
    for (x, y) in mask:
        count += 1
        xs.append(x)
        ys.append(y)
    if not xs:
        return None
    return {
        "bbox_inclusive": [min(xs), min(ys), max(xs), max(ys)],
        "pixels": count,
        "center": [int(round((min(xs) + max(xs)) / 2.0)), int(round((min(ys) + max(ys)) / 2.0))],
    }

cyan = []
green = []
for y in range(850, 975):
    for x in range(90, 630):
        r, g, b = px[x, y]
        if g > 170 and b > 170 and r < 140 and abs(g - b) < 60:
            cyan.append((x, y))
        if g > 170 and r < 190 and b < 130 and g - r > 30:
            green.append((x, y))

out = {
    "image": path,
    "size": [w, h],
    "g2_cyan_button": bbox_stats(cyan),
    "confirm_green_button": bbox_stats(green),
    "sample_rgb": {},
}
for pt in [(140, 905), (200, 880), (229, 911), (360, 911), (488, 885), (488, 911), (600, 911), (360, 300), (360, 1036)]:
    out["sample_rgb"]["(%d, %d)" % pt] = list(px[pt[0], pt[1]])
out_path = os.path.join(ws, "pixel-analysis-final.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(json.dumps(out, ensure_ascii=False, indent=2))
