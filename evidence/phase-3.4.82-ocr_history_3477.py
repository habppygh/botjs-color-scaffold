import sys, os, json, time
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ws), "p3479", "pylibs"))
from rapidocr_onnxruntime import RapidOCR
engine = RapidOCR()
repo = r"D:\botjs\rhino"
ev = os.path.join(repo, "evidence")
files = [
    ("3.4.77_pre_click", os.path.join(ev, "phase-3.4.77-pre-click-adb.png")),
    ("3.4.77_after_click_1s", os.path.join(ev, "phase-3.4.77-after-click-1s.png")),
    ("3.4.77_after_click_observed", os.path.join(ev, "phase-3.4.77-after-click-observed.png")),
    ("3.4.77_final_state", os.path.join(ev, "phase-3.4.77-final-state.png")),
]
out = []
for label, path in files:
    t0 = time.time()
    result, elapse = engine(path)
    items = []
    if result:
        for row in result:
            box = row[0]; text = row[1]; score = float(row[2])
            xs = [float(p[0]) for p in box]; ys = [float(p[1]) for p in box]
            items.append({"text": text, "score": round(score, 4), "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]})
    out.append({"label": label, "file": os.path.relpath(path, repo).replace("\\", "/"), "elapsedSec": round(time.time() - t0, 2), "count": len(items), "items": items})
    print(label, len(items))
with open(os.path.join(ws, "history-3477-ocr.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
