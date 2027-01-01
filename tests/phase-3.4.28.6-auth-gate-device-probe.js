/**
 * tests/phase-3.4.28.6-auth-gate-device-probe.js
 * Phase 3.4.28.6 受控设备截图授权门禁与线程收尾验证（不操作游戏）
 *
 * 验证流程：
 * - T2：初始未授权状态预检查（要求 getScreenCaptureOptions() 返回 null）
 * - T3：调用现有生产 auto.js 自动识别并处理系统截图授权按钮
 * - T4：auto.js worker 取消 / join / isAlive 收尾（由生产日志与严格 true 返回值核验）
 * - T5：授权弹窗消失确认（由生产日志核验）
 * - T6：授权后最终权限复查
 * - T1：已授权状态下再次调用 auto.js，应跳过申请、不重复授权
 * - T7：image.js 的 ensureScreenCapture() 与 captureScreenChecked() 已授权门禁及受控截图
 * - T8：不回收 captureScreen() 返回的截图 Image（遵守既有资源规则）
 *
 * 不加载/不执行 app.js、main.js、input.js、button.js、ocr.js；
 * 不启动游戏、不点击游戏按钮、不执行游戏输入或 OCR 点击。
 */

function safeText(err) {
    if (err == null) {
        return "none";
    }
    try {
        return String(err);
    } catch (eText) {
        return "unknown-error";
    }
}

function queryPermission() {
    try {
        let opts = $images.getScreenCaptureOptions();
        if (opts === null) {
            return {
                status: "NOT_GRANTED",
                type: "null",
                summary: "null"
            };
        }
        if (typeof opts === "object" && !Array.isArray(opts)) {
            return {
                status: "GRANTED",
                type: "object",
                summary: String(opts)
            };
        }
        return {
            status: "INVALID_RETURN",
            type: typeof opts,
            summary: String(opts)
        };
    } catch (eQuery) {
        return {
            status: "QUERY_EXCEPTION",
            type: "exception",
            summary: safeText(eQuery)
        };
    }
}

function runProbe() {
    log("[P34286] START");
    log("[P34286] GAME_INPUT_COUNT=0 GAME_CLICK_COUNT=0 OCR_BIZ_CLICK_COUNT=0");

    let autoGrant = null;
    let imageTools = null;
    let autoLoadError = "none";
    let imageLoadError = "none";

    try {
        autoGrant = require("./auto.js");
    } catch (eAutoLoad) {
        autoLoadError = safeText(eAutoLoad);
    }

    try {
        imageTools = require("./image.js");
    } catch (eImageLoad) {
        imageLoadError = safeText(eImageLoad);
    }

    let autoType = typeof autoGrant;
    let imageType = typeof imageTools;
    let ensureType = imageTools == null ? "undefined" : typeof imageTools.ensureScreenCapture;
    let captureCheckedType = imageTools == null ? "undefined" : typeof imageTools.captureScreenChecked;

    log("[P34286] MODULE_LOAD auto=" + autoType + " autoError=" + autoLoadError +
        " image=" + imageType + " imageError=" + imageLoadError +
        " ensureScreenCapture=" + ensureType + " captureScreenChecked=" + captureCheckedType);

    if (autoType !== "function" || imageTools == null || ensureType !== "function" || captureCheckedType !== "function") {
        log("[P34286] ABORT: 模块或门禁接口加载失败");
        log("[P34286] END");
        return;
    }

    let initial = queryPermission();
    log("[P34286] T2_PRECHECK_INITIAL status=" + initial.status + " type=" + initial.type + " summary=" + initial.summary);

    if (initial.status !== "NOT_GRANTED") {
        log("[P34286] ABORT: 初始状态不是未授权 NOT_GRANTED，T2 未授权路径无法验证；不申请授权、不截图");
        log("[P34286] END");
        return;
    }

    log("[P34286] T2_RESULT=PASS");

    log("[P34286] STEP_AUTO_CALL_START");
    let autoReturn = false;
    let autoError = "none";
    let autoStart = Date.now();

    try {
        autoReturn = autoGrant();
    } catch (eAutoCall) {
        autoError = safeText(eAutoCall);
    }

    let autoDurationMs = Date.now() - autoStart;
    log("[P34286] STEP_AUTO_CALL_END return=" + autoReturn + " error=" + autoError + " durationMs=" + autoDurationMs);

    let postAuto = queryPermission();
    log("[P34286] T6_AFTER_AUTO_QUERY status=" + postAuto.status + " type=" + postAuto.type + " summary=" + postAuto.summary);

    if (autoReturn !== true) {
        log("[P34286] ABORT: auto.js 返回非 true；停止后续，不重试、不补点、不截图");
        log("[P34286] END");
        return;
    }

    if (postAuto.status !== "GRANTED") {
        log("[P34286] ABORT: auto.js 返回 true 但权限复查非 GRANTED；停止后续，不截图");
        log("[P34286] END");
        return;
    }

    log("[P34286] T3_AUTO_RETURN=true");
    log("[P34286] T6_POST_AUTO_PERMISSION=GRANTED");

    log("[P34286] STEP_T1_GRANTED_RECHECK_START");
    let secondReturn = false;
    let secondError = "none";

    try {
        secondReturn = autoGrant();
    } catch (eSecondCall) {
        secondError = safeText(eSecondCall);
    }

    let afterSecond = queryPermission();
    log("[P34286] STEP_T1_GRANTED_RECHECK_END return=" + secondReturn + " error=" + secondError +
        " permissionStatus=" + afterSecond.status + " permissionType=" + afterSecond.type + " summary=" + afterSecond.summary);

    if (secondReturn !== true || afterSecond.status !== "GRANTED") {
        log("[P34286] ABORT: 已授权状态再次门禁调用失败；停止后续，不截图");
        log("[P34286] END");
        return;
    }

    log("[P34286] T1_RESULT=PASS");

    log("[P34286] STEP_T7_ENSURE_START");
    let ensureResult = false;
    let ensureError = "none";

    try {
        ensureResult = imageTools.ensureScreenCapture();
    } catch (eEnsure) {
        ensureError = safeText(eEnsure);
    }

    log("[P34286] STEP_T7_ENSURE_END result=" + ensureResult + " error=" + ensureError);

    if (ensureResult !== true) {
        log("[P34286] ABORT: ensureScreenCapture() 未返回 true；不调用 captureScreenChecked()");
        log("[P34286] END");
        return;
    }

    log("[P34286] STEP_T7_CAPTURE_CHECKED_START");
    let shot = null;
    let captureError = "none";

    try {
        shot = imageTools.captureScreenChecked();
    } catch (eCapture) {
        captureError = safeText(eCapture);
    }

    let shotNonNull = shot != null;
    let width = -1;
    let height = -1;
    let pixelSummary = "none";
    let imageReadable = false;
    let inspectError = "none";

    if (shotNonNull) {
        try {
            width = shot.getWidth();
            height = shot.getHeight();
            let px = images.pixel(shot, 360, 640);
            pixelSummary = String(px);
            imageReadable = typeof px === "number";
        } catch (eInspect) {
            inspectError = safeText(eInspect);
        }
    }

    log("[P34286] T7_CAPTURE_RESULT nonNull=" + shotNonNull + " width=" + width + " height=" + height +
        " readable=" + imageReadable + " pixelCenter=" + pixelSummary +
        " captureError=" + captureError + " inspectError=" + inspectError);

    let t7Pass = shotNonNull && width === 720 && height === 1280 && imageReadable;
    log("[P34286] T7_RESULT=" + (t7Pass ? "PASS" : "FAIL"));

    // T8: captureScreen() 返回的 Image 按既有 API 规则禁止 recycle。
    // 本探针不调用 shot.recycle()，只读取尺寸和一个像素验证对象仍有效。
    let recycleCalled = false;
    log("[P34286] T8_RESOURCE_NOT_RECYCLED recycleCalled=" + recycleCalled +
        " objectStillValid=" + imageReadable + " reason=captureScreen_Image_must_not_be_recycled");
    log("[P34286] T8_RESULT=" + (imageReadable ? "PASS" : "FAIL"));

    log("[P34286] SUMMARY T1=" + (secondReturn === true && afterSecond.status === "GRANTED" ? "PASS" : "FAIL") +
        " T2=PASS T3=" + (autoReturn === true ? "PASS" : "FAIL") +
        " T6=" + (postAuto.status === "GRANTED" ? "PASS" : "FAIL") +
        " T7=" + (t7Pass ? "PASS" : "FAIL") +
        " T8=" + (imageReadable ? "PASS" : "FAIL"));
    log("[P34286] END");
}

runProbe();
