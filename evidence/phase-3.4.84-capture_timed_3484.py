import os, sys, json, time, hashlib, subprocess
from datetime import datetime, timezone
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))
structured_path = sys.argv[1]
adb = r"C:\Program Files\Netease\MuMu\nx_main\adb.exe"
serial = "127.0.0.1:16384"
sc = json.load(open(structured_path, encoding='utf-8'))
console = sc.get('console', [])

def parse_iso_ms(s):
    return int(datetime.strptime(s, '%Y-%m-%dT%H:%M:%S.%fZ').replace(tzinfo=timezone.utc).timestamp() * 1000)

t0 = None
t0_source = None
result_obj = None
for item in console:
    txt = item.get('text', '')
    if txt.startswith('[P3484_RESULT] '):
        try:
            result_obj = json.loads(txt[len('[P3484_RESULT] '):])
        except Exception:
            result_obj = None
    if '[INPUT] 点击结果' in txt and t0 is None:
        t0 = item.get('time')
        t0_source = 'console_click_result_log_time'
if t0 is None and result_obj:
    t0 = parse_iso_ms(result_obj['endedAt'])
    t0_source = 'result_endedAt_fallback'
if t0 is None:
    raise SystemExit('NO_CLICK_TIME_FOUND')

targets = [(1000, 'after-click-1s.png'), (5000, 'after-click-5s.png'), (10000, 'after-click-10s.png')]
captures = []
for offset_ms, name in targets:
    target_epoch = t0 + offset_ms
    now_ms = int(time.time() * 1000)
    if now_ms < target_epoch:
        time.sleep((target_epoch - now_ms) / 1000.0)
    invoked_epoch = int(time.time() * 1000)
    invoked_utc = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3] + 'Z'
    proc = subprocess.run([adb, '-s', serial, 'exec-out', 'screencap', '-p'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
    completed_epoch = int(time.time() * 1000)
    completed_utc = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3] + 'Z'
    if proc.returncode != 0 or not proc.stdout.startswith(b'\x89PNG'):
        raise SystemExit('CAPTURE_FAILED ' + name + ' rc=' + str(proc.returncode))
    out_path = os.path.join(ws, name)
    open(out_path, 'wb').write(proc.stdout)
    im = Image.open(out_path)
    captures.append({
        'name': name,
        'target_offset_ms': offset_ms,
        'target_epoch_ms': target_epoch,
        'adb_invoked_epoch_ms': invoked_epoch,
        'adb_invoked_at_utc': invoked_utc,
        'captured_at_epoch_ms': completed_epoch,
        'captured_at_utc': completed_utc,
        'invoke_elapsed_ms_from_click': invoked_epoch - t0,
        'completion_elapsed_ms_from_click': completed_epoch - t0,
        'completion_late_by_ms': completed_epoch - target_epoch,
        'width': im.width,
        'height': im.height,
        'bytes': len(proc.stdout),
        'sha256': hashlib.sha256(proc.stdout).hexdigest()
    })
out = {'t0_epoch_ms': t0, 't0_source': t0_source, 'captures': captures}
json.dump(out, open(os.path.join(ws, 'post-captures.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(json.dumps(out, ensure_ascii=False, indent=2))
