import os, sys, json, re, time, subprocess, hashlib, shutil
from datetime import datetime, timezone, timedelta
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ws), "p3479", "pylibs"))
from rapidocr_onnxruntime import RapidOCR

adb = r"C:\Program Files\Netease\MuMu\nx_main\adb.exe"
serial = "127.0.0.1:16384"
polls_dir = os.path.join(ws, "polls")
os.makedirs(polls_dir, exist_ok=True)

def now_utc():
    return datetime.now(timezone.utc)

def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"

def parse_iso(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))

phase_start = parse_iso(open(os.path.join(ws, "phase-start-utc.txt"), encoding="utf-8").read().strip())
deadline = phase_start + timedelta(minutes=30)
print("POLLER_START", iso(now_utc()), "phase_start", iso(phase_start), "deadline", iso(deadline), flush=True)
engine = RapidOCR()

def capture(path):
    proc = subprocess.run([adb, "-s", serial, "exec-out", "screencap", "-p"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
    if proc.returncode != 0 or not proc.stdout.startswith(b"\x89PNG"):
        return {"ok": False, "error": "screencap_failed", "returncode": proc.returncode, "stderr": proc.stderr.decode("utf-8", "replace")[:300]}
    with open(path, "wb") as f:
        f.write(proc.stdout)
    im = Image.open(path)
    return {"ok": True, "path": path, "captured_at_utc": iso(now_utc()), "width": im.width, "height": im.height, "bytes": len(proc.stdout), "sha256": hashlib.sha256(proc.stdout).hexdigest()}

def get_foreground():
    proc = subprocess.run([adb, "-s", serial, "shell", "dumpsys", "activity", "activities"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
    text = proc.stdout.decode("utf-8", "replace")
    lines = [ln.strip() for ln in text.splitlines() if "topResumedActivity=" in ln]
    return {"ok": proc.returncode == 0 and len(lines) > 0, "top": lines[0] if lines else None, "returncode": proc.returncode}

def ocr_image(path, out_json):
    t0 = time.time()
    result, elapse = engine(path)
    items = []
    if result:
        for row in result:
            box = row[0]; text = row[1]; score = float(row[2])
            xs = [float(p[0]) for p in box]; ys = [float(p[1]) for p in box]
            items.append({"text": text, "score": round(score, 4), "bbox": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))], "polygon": [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in box]})
    out = {"path": path, "elapsedSec": round(time.time() - t0, 2), "count": len(items), "items": items}
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    return out

def classify(items, foreground):
    texts = [it["text"] for it in items]
    aliases = ["获得额外奖励", "获得额外奖动", "获得颜外奖励"]
    g2_hits = [it for it in items if any(a in it["text"] for a in aliases)]
    popup_title = any("放置奖励" in t for t in texts)
    confirm = any(t.strip() == "确定" for t in texts)
    next_extra = any("下次额外领奖" in t for t in texts)
    countdown_hits = []
    for it in items:
        # 只认弹窗左下倒计时按钮区域（y>=850 且 y<=980），排除上方「收集NN分钟」
        if "分钟" in it["text"] and "收集" not in it["text"] and it["bbox"][1] >= 850 and it["bbox"][3] <= 980:
            m = re.search(r"(\d+)\s*分钟", it["text"])
            if m:
                countdown_hits.append({"text": it["text"], "minutes": int(m.group(1)), "bbox": it["bbox"]})
    fg_top = foreground.get("top") or ""
    fg_ok = ("com.ninestudio.qycs.cn/com.cocos.game.AppActivity" in fg_top)
    status = "CONTINUE"
    reason = ""
    if not foreground.get("ok") or not fg_ok:
        status = "BLOCKED_DEVICE_OR_STATE_CHANGED"
        reason = "foreground_not_expected"
    elif not popup_title or not confirm:
        status = "BLOCKED_DEVICE_OR_STATE_CHANGED"
        reason = "placement_popup_not_confirmed"
    elif g2_hits:
        status = "G2_VISIBLE_AFTER_COOLDOWN"
        reason = "g2_text_and_popup_visible"
    return {"status": status, "reason": reason, "popup_title": popup_title, "confirm": confirm, "next_extra": next_extra, "countdown_hits": countdown_hits, "countdown_minutes": countdown_hits[0]["minutes"] if countdown_hits else None, "g2_hits": g2_hits, "raw_texts": texts, "foreground_top": fg_top}

log_path = os.path.join(ws, "poll-log.jsonl")
zero_seen_at = None
result = None
poll_index = 0
# first scheduled poll ~60s after start; if restart is late, poll immediately then every 60s
next_time = max(phase_start + timedelta(seconds=60), now_utc())
while now_utc() < deadline:
    sleep_secs = (next_time - now_utc()).total_seconds()
    if sleep_secs > 0:
        time.sleep(sleep_secs)
    poll_index += 1
    img_path = os.path.join(polls_dir, "poll-%02d.png" % poll_index)
    ocr_path = os.path.join(polls_dir, "poll-%02d-ocr.json" % poll_index)
    rec = {"poll_index": poll_index, "poll_started_at_utc": iso(now_utc())}
    try:
        cap = capture(img_path)
    except Exception as e:
        cap = {"ok": False, "error": "screencap_exception", "exception": str(e)}
    rec["capture"] = cap
    if not cap.get("ok"):
        rec["status"] = "BLOCKED_DEVICE_OR_STATE_CHANGED"
        rec["reason"] = "screencap_failed"
        result = rec
        with open(log_path, "a", encoding="utf-8") as lf:
            lf.write(json.dumps(rec, ensure_ascii=False) + "\n")
        print("POLL", poll_index, rec["status"], rec["reason"], flush=True)
        break
    fg = get_foreground()
    rec["foreground"] = fg
    ocr = ocr_image(img_path, ocr_path)
    rec["ocr_path"] = ocr_path
    rec["ocr_count"] = ocr["count"]
    cls = classify(ocr["items"], fg)
    rec.update(cls)
    rec["poll_completed_at_utc"] = iso(now_utc())
    if cls["status"] == "CONTINUE":
        if cls["countdown_minutes"] is None and not cls["next_extra"]:
            if zero_seen_at is None:
                zero_seen_at = now_utc()
            rec["zero_seen_at_utc"] = iso(zero_seen_at)
            elapsed_zero = (now_utc() - zero_seen_at).total_seconds()
            rec["elapsed_since_zero_sec"] = round(elapsed_zero, 1)
            if elapsed_zero >= 300:
                rec["status"] = "COOLDOWN_EXPIRED_BUT_G2_NOT_VISIBLE"
                rec["reason"] = "no_g2_after_5min_post_zero"
                result = rec
        else:
            zero_seen_at = None
    else:
        result = rec
    with open(log_path, "a", encoding="utf-8") as lf:
        lf.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print("POLL", poll_index, iso(now_utc()), "minutes=", rec.get("countdown_minutes"), "next_extra=", rec.get("next_extra"), "g2=", len(rec.get("g2_hits", [])), "status=", rec.get("status"), flush=True)
    if result is not None:
        break
    next_time = next_time + timedelta(seconds=60)

if result is None:
    # deadline reached
    last = None
    if os.path.exists(log_path):
        lines = [ln for ln in open(log_path, encoding="utf-8").read().splitlines() if ln.strip()]
        if lines:
            last = json.loads(lines[-1])
    result = {"status": "BLOCKED_DEVICE_OR_STATE_CHANGED", "reason": "max_wait_30min_exceeded_without_terminal_state", "last_poll": last}

# finalize: write final copies
final_result = {
    "phase": "3.4.80",
    "status": result.get("status"),
    "reason": result.get("reason"),
    "phase_start_utc": iso(phase_start),
    "phase_deadline_utc": iso(deadline),
    "finished_at_utc": iso(now_utc()),
    "poll_count": poll_index,
    "terminal_poll": result,
    "log_path": log_path
}
if result.get("capture", {}).get("ok"):
    final_img = os.path.join(ws, "final.png")
    final_ocr = os.path.join(ws, "final-ocr.json")
    shutil.copyfile(result["capture"]["path"], final_img)
    shutil.copyfile(result["ocr_path"], final_ocr)
    final_result["final_png"] = final_img
    final_result["final_ocr_json"] = final_ocr
with open(os.path.join(ws, "poller-result.json"), "w", encoding="utf-8") as f:
    json.dump(final_result, f, ensure_ascii=False, indent=2)
print("POLLER_DONE", json.dumps({"status": final_result["status"], "reason": final_result["reason"], "poll_count": poll_index, "finished_at_utc": final_result["finished_at_utc"]}, ensure_ascii=False), flush=True)
