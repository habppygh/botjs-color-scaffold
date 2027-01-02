import sys, os, json, time
ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ws, "pylibs"))
from rapidocr_onnxruntime import RapidOCR

engine = RapidOCR()
targets = [
    ("current", os.path.join(ws, "current.png")),
    ("hist_3474_pre_deploy", r"D:\botjs\rhino\evidence\phase-3.4.74-pre-deploy-adb.png"),
    ("hist_3474_pre_run", r"D:\botjs\rhino\evidence\phase-3.4.74-pre-run-adb.png"),
    ("hist_3474_g2_before", r"D:\botjs\rhino\evidence\phase-3.4.74-extra-reward-before.png"),
    ("hist_3474_g2_after2s", r"D:\botjs\rhino\evidence\phase-3.4.74-extra-reward-after-2s.png"),
    ("hist_3474_g3_free_before", r"D:\botjs\rhino\evidence\phase-3.4.74-free-before.png"),
    ("hist_3474_g3_free_after2s", r"D:\botjs\rhino\evidence\phase-3.4.74-free-after-2s.png"),
    ("hist_3474_post_run_adb", r"D:\botjs\rhino\evidence\phase-3.4.74-post-run-adb.png"),
    ("hist_3473_g2_before", r"D:\botjs\rhino\evidence\phase-3.4.73-extra-reward-before.png"),
    ("hist_3474_74_extra_reward_before", r"D:\botjs\rhino\evidence\phase-3.4.74-extra-reward-before.png"),
]
all_out = {}
for name, path in targets:
    if name == "hist_3474_74_extra_reward_before":
        continue
    t0 = time.time()
    result, elapse = engine(path)
    items = []
    if result:
        for row in result:
            box = row[0]
            text = row[1]
            score = float(row[2])
            xs = [float(p[0]) for p in box]
            ys = [float(p[1]) for p in box]
            items.append({
                "text": text,
                "score": round(score, 4),
                "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))],
                "polygon": [[round(float(p[0])), round(float(p[1]))] for p in box]
            })
    all_out[name] = {
        "path": path,
        "elapsedSec": round(time.time() - t0, 2),
        "count": len(items),
        "items": items
    }
    print("====", name, path, "count", len(items), "elapsed", round(time.time()-t0,2))
    for it in items:
        print(it["bbox"], it["text"], it["score"])
out_path = os.path.join(ws, "ocr-all.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(all_out, f, ensure_ascii=False, indent=2)
print("WROTE", out_path)
