import os, sys, json, subprocess, hashlib, time
from datetime import datetime, timezone
from PIL import Image

adb = r"C:\Program Files\Netease\MuMu\nx_main\adb.exe"
serial = "127.0.0.1:16384"
out_path = sys.argv[1]
proc = subprocess.run([adb, "-s", serial, "exec-out", "screencap", "-p"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
if proc.returncode != 0 or not proc.stdout.startswith(b"\x89PNG"):
    print(json.dumps({"ok": False, "returncode": proc.returncode, "stderr": proc.stderr.decode("utf-8", "replace")[:500], "stdout_head": proc.stdout[:16].hex()}, ensure_ascii=False))
    sys.exit(2)
with open(out_path, "wb") as f:
    f.write(proc.stdout)
im = Image.open(out_path)
meta = {
    "ok": True,
    "path": out_path,
    "captured_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
    "width": im.width,
    "height": im.height,
    "bytes": len(proc.stdout),
    "sha256": hashlib.sha256(proc.stdout).hexdigest()
}
print(json.dumps(meta, ensure_ascii=False))
