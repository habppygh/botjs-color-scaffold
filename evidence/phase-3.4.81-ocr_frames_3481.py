import sys, os, json, time
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ws), "p3479", "pylibs"))
from rapidocr_onnxruntime import RapidOCR
engine = RapidOCR()
src_dir = os.path.join(ws, "p3465-after-run")
names = ["extra-reward-before.png", "extra-reward-after-2s.png", "free-before.png", "free-after-2s.png", "free-after-9s.png"]
out = []
for name in names:
    t0 = time.time()
    result, elapse = engine(os.path.join(src_dir, name))
    items = []
    if result:
        for row in result:
            box = row[0]; text = row[1]; score = float(row[2])
            xs = [float(p[0]) for p in box]; ys = [float(p[1]) for p in box]
            items.append({
                "text": text,
                "score": round(score, 4),
                "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]
            })
    out.append({"file": name, "elapsedSec": round(time.time() - t0, 2), "count": len(items), "items": items})
    print(name, "count=", len(items))
with open(os.path.join(ws, "post-run-frames-offline-ocr.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
