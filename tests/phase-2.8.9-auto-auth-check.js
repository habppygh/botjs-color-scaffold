/**
 * tests/phase-2.8.9-auto-auth-check.js
 * Phase 2.8.9 auto.js 自动点击系统授权弹窗验证
 *
 * 验证 auto.js 能在新引擎无截图权限时：
 * - 触发系统截图授权弹窗；
 * - 自动找到并点击「立即开始」；
 * - requestScreenCapture() 返回 true；
 * - 申请后 $images.getScreenCaptureOptions() 返回 object；
 * 全程不依赖人工点击或 ADB 点击。
 */

let passCount = 0;
let failCount = 0;

function check(name, condition) {
    if (condition) {
        passCount++;
        log("[TEST] PASS: " + name);
    } else {
        failCount++;
        log("[TEST] FAIL: " + name);
    }
}

log("[TEST] 开始 auto.js 自动授权验证");

let autoAuth = null;
let loadError = null;

try {
    autoAuth = require("auto.js");
} catch (e) {
    loadError = e;
}

check("模块加载：require('auto.js') 成功", autoAuth != null && typeof autoAuth === "function");

if (autoAuth == null) {
    log("[TEST] FAILED: require('auto.js') 加载失败: " + loadError);
    log("[TEST] PHASE 2.8.9 AUTO_AUTH_FAILED");
} else {
    let granted = autoAuth();

    check("auto.js 返回值严格等于 true", granted === true);

    let opts = $images.getScreenCaptureOptions();

    check("申请后 getScreenCaptureOptions 返回 object", opts !== null && typeof opts === "object");

    // 自动授权后实际截图一次，确认确实拿到可读画面
    let shotPath = "/storage/emulated/0/botjs/mcp/tests/phase-2.8.9-auto-auth-shot.png";
    let captureOk = false;

    try {
        captureScreen(shotPath);
        let img = images.read(shotPath);
        if (img == null) {
            log("[TEST] FAIL: captureScreen 后 images.read 返回 null");
        } else {
            let width = img.getWidth();
            let height = img.getHeight();
            log("[TEST] 自动授权后截图尺寸: " + width + "x" + height);
            captureOk = width > 0 && height > 0;
            img.recycle();
            log("[TEST] 已调用 img.recycle()");
        }
    } catch (e) {
        log("[TEST] captureScreen 异常: " + e);
    }

    check("auto.js 授权后 captureScreen 截图可读", captureOk);

    log("[TEST] 通过: " + passCount + "，失败: " + failCount);

    if (failCount === 0) {
        log("[TEST] PHASE 2.8.9 AUTO_AUTH_SUCCESS");
    } else {
        log("[TEST] PHASE 2.8.9 AUTO_AUTH_FAILED");
    }
}
