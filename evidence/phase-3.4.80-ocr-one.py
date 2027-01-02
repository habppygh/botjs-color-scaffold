import sys, os, json, time
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ws), "p3479", "pylibs"))
from rapidocr_onnxruntime import RapidOCR

image_path = sys.argv[1]
out_path = sys.argv[2]
t0 = time.time()
engine = RapidOCR()
result, elapse = engine(image_path)
items = []
if result:
    for row in result:
        box = row[0]; text = row[1]; score = float(row[2])
        xs = [float(p[0]) for p in box]; ys = [float(p[1]) for p in box]
        items.append({
            "text": text,
            "score": round(score, 4),
            "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))],
            "polygon": [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in box]
        })
out = {"path": image_path, "elapsedSec": round(time.time() - t0, 2), "count": len(items), "items": items}
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print("OCR_COUNT", len(items), "OUT", out_path)
for it in items:
    print(it["bbox"], it["text"], it["score"])
