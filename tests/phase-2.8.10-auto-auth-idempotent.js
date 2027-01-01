/**
 * tests/phase-2.8.10-auto-auth-idempotent.js
 * Phase 2.8.10 自动授权幂等性与主流程接入验证
 *
 * 验证：
 * - 第一次调用 auto.js：无权限时自动触发系统授权并点击「立即开始」；
 * - 第二次调用 auto.js：识别当前引擎已有权限，直接返回 true，不重复申请；
 * - 两次调用后仍可正常截图并读取 720x1280 图片；
 * - 图片对象正确 recycle。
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

log("[TEST] 开始 Phase 2.8.10 auto.js 授权幂等性验证");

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
    log("[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_FAILED");
} else {
    log("[TEST] 第一次调用 auto.js");
    let firstResult = autoAuth();

    check("第一次授权返回 true", firstResult === true);

    let optionsAfterFirst = $images.getScreenCaptureOptions();

    check("第一次调用后 getScreenCaptureOptions 返回 object", optionsAfterFirst !== null && typeof optionsAfterFirst === "object");

    log("[TEST] 第二次调用 auto.js");
    let secondResult = autoAuth();

    check("第二次调用返回 true", secondResult === true);

    let optionsAfterSecond = $images.getScreenCaptureOptions();

    check("第二次调用后 getScreenCaptureOptions 返回 object", optionsAfterSecond !== null && typeof optionsAfterSecond === "object");

    let shotPath = "/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-idempotent-shot.png";
    let captureOk = false;

    try {
        captureScreen(shotPath);
        let img = images.read(shotPath);

        if (img == null) {
            log("[TEST] FAIL: captureScreen 后 images.read 返回 null");
        } else {
            let width = img.getWidth();
            let height = img.getHeight();

            log("[TEST] 幂等验证截图尺寸: " + width + "x" + height);

            captureOk = width === 720 && height === 1280;

            img.recycle();
            log("[TEST] 已调用 img.recycle()");
        }
    } catch (e) {
        log("[TEST] captureScreen 或 images.read 异常: " + e);
    }

    check("截图非 null 且尺寸为 720x1280", captureOk);

    log("[TEST] 通过: " + passCount + "，失败: " + failCount);

    if (failCount === 0) {
        log("[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS");
    } else {
        log("[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_FAILED");
    }
}
