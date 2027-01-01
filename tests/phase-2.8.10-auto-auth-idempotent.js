/**
 * tests/phase-2.8.10-auto-auth-idempotent.js
 * Phase 2.8.10 / 2.8.10.1 自动授权幂等性与主流程接入验证
 *
 * 验证：
 * - 第一次调用 auto.js：无权限时自动触发系统授权并点击「立即开始」；
 * - 第一次严格返回 true 且权限状态为 object 后，才允许第二次调用；
 * - 第二次调用 auto.js：识别当前引擎已有权限，直接返回 true，不重复申请；
 * - 两次调用均通过门禁后，截图并读取 720x1280 图片；
 * - 无论成功或失败都输出统一汇总与最终标记；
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

log("[TEST] 开始 Phase 2.8.10.1 auto.js 授权幂等性验证");

let autoAuth = null;
let loadError = null;

try {
    autoAuth = require("auto.js");
} catch (e) {
    loadError = e;
}

let moduleOk = typeof autoAuth === "function";

if (!moduleOk) {
    log("[TEST] require('auto.js') 加载失败或返回值不是函数: " + loadError);
}

check("模块加载：require('auto.js') 成功且为 function", moduleOk);

if (moduleOk) {
    log("[TEST] 第一次调用 auto.js");

    let firstResult = null;
    let firstError = null;

    try {
        firstResult = autoAuth();
    } catch (e1) {
        firstError = e1;
        log("[TEST] 第一次 autoAuth 调用异常: " + e1);
    }

    check("第一次授权返回严格 true", firstError == null && firstResult === true);

    let optionsAfterFirstObject = false;
    let firstOptionsError = null;

    try {
        let optionsAfterFirst = $images.getScreenCaptureOptions();
        optionsAfterFirstObject = optionsAfterFirst !== null && typeof optionsAfterFirst === "object";
    } catch (e2) {
        firstOptionsError = e2;
        log("[TEST] 第一次调用后查询权限状态异常: " + e2);
    }

    check("第一次调用后 getScreenCaptureOptions 返回 object", firstOptionsError == null && optionsAfterFirstObject);

    let firstGateOk = firstError == null && firstResult === true && firstOptionsError == null && optionsAfterFirstObject;

    if (!firstGateOk) {
        log("[TEST] 第一次授权门禁未通过，停止后续授权，不执行第二次 autoAuth 调用");
    } else {
        log("[TEST] 第二次调用 auto.js");

        let secondResult = null;
        let secondError = null;

        try {
            secondResult = autoAuth();
        } catch (e3) {
            secondError = e3;
            log("[TEST] 第二次 autoAuth 调用异常: " + e3);
        }

        check("第二次调用返回严格 true", secondError == null && secondResult === true);

        let optionsAfterSecondObject = false;
        let secondOptionsError = null;

        try {
            let optionsAfterSecond = $images.getScreenCaptureOptions();
            optionsAfterSecondObject = optionsAfterSecond !== null && typeof optionsAfterSecond === "object";
        } catch (e4) {
            secondOptionsError = e4;
            log("[TEST] 第二次调用后查询权限状态异常: " + e4);
        }

        check("第二次调用后 getScreenCaptureOptions 返回 object", secondOptionsError == null && optionsAfterSecondObject);

        let secondGateOk = secondError == null && secondResult === true && secondOptionsError == null && optionsAfterSecondObject;

        if (!secondGateOk) {
            log("[TEST] 第二次授权门禁未通过，停止截图");
        } else {
            let shotPath = "/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-idempotent-shot.png";
            let captureOk = false;
            let captureError = null;

            try {
                captureScreen(shotPath);
                let img = images.read(shotPath);

                if (img == null) {
                    log("[TEST] FAIL: captureScreen 后 images.read 返回 null");
                } else {
                    let width = 0;
                    let height = 0;

                    try {
                        width = img.getWidth();
                        height = img.getHeight();
                    } finally {
                        img.recycle();
                        log("[TEST] 已调用 img.recycle()");
                    }

                    log("[TEST] 幂等验证截图尺寸: " + width + "x" + height);

                    captureOk = width === 720 && height === 1280;
                }
            } catch (e5) {
                captureError = e5;
                log("[TEST] captureScreen 或 images.read 异常: " + e5);
            }

            check("截图非 null 且尺寸为 720x1280", captureError == null && captureOk);
        }
    }
}

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (passCount === 6 && failCount === 0) {
    log("[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS");
} else {
    log("[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_FAILED");
}
