/**
 * tests/phase-2.8.5-permission-status.js
 * Phase 2.8.5 截图权限状态查询 API 准备脚本：只读调用一次 $images.getScreenCaptureOptions()
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 只调用一次 $images.getScreenCaptureOptions()，用于判断当前引擎截图权限状态。
 * - 不调用 requestScreenCapture()、$images.requestScreenCapture()、stopScreenCapture()、captureScreen()、
 *   automator.takeScreenshot()，也不调用 ADB、Root、input 或任何点击操作。
 * - 返回 null 是官方定义的有效状态结果，不判为失败。
 * - 返回值不是 null 且不是 object 时，记录为异常返回类型并判 FAIL。
 * - API 不存在或调用异常时，正常输出 FAILED，脚本不直接崩溃。
 * - 不打印或保存设备隐私信息，只读取文档已明确的截图配置字段。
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

// ============================================================
// 1. 检查 $images 与 getScreenCaptureOptions 接口
// ============================================================
let imagesExists = typeof $images !== "undefined" && $images != null;
let apiExists = false;
let apiCheckError = null;

if (imagesExists) {
    try {
        apiExists = typeof $images.getScreenCaptureOptions === "function";
    } catch (e) {
        apiCheckError = e;
        log("[TEST] 读取 getScreenCaptureOptions 接口异常: " + e);
    }
}

check("全局对象 $images 存在", imagesExists);
check("接口 $images.getScreenCaptureOptions 存在且为 function", apiCheckError == null && apiExists);

// ============================================================
// 2. 只有接口检查通过才调用一次 $images.getScreenCaptureOptions()
// ============================================================
let apiReady = imagesExists && apiCheckError == null && apiExists;
let apiCallCount = 0;

if (!apiReady) {
    log("[TEST] 门禁未通过: $images 或 getScreenCaptureOptions 不可用，不调用 $images.getScreenCaptureOptions()");
} else {
    let callOk = false;
    let optionsValue = null;
    let callError = null;

    log("[TEST] 开始调用 $images.getScreenCaptureOptions()（只调用一次）");

    try {
        apiCallCount++;
        optionsValue = $images.getScreenCaptureOptions();
        callOk = true;
    } catch (e) {
        callError = e;
        log("[TEST] $images.getScreenCaptureOptions() 调用异常: " + e);
    }

    check("$images.getScreenCaptureOptions() 调用未抛异常", callError == null && callOk);

    if (callOk) {
        if (optionsValue === null) {
            // null 是官方定义的“未申请截图权限”有效状态
            log("[TEST] 当前引擎未申请截图权限");
            check("返回值符合官方定义：null（未申请截图权限）或 object（截图配置对象）", true);
        } else if (typeof optionsValue === "object") {
            log("[TEST] 返回了截图配置对象");
            log("[TEST] 返回对象标签: " + Object.prototype.toString.call(optionsValue));

            let fields = ["width", "height", "orientation", "density", "async"];
            for (let i = 0; i < fields.length; i++) {
                let key = fields[i];
                let fieldValue = optionsValue[key];
                log("[TEST] 配置字段 " + key + ": " + String(fieldValue) + "，类型: " + typeof fieldValue);
            }

            check("返回值符合官方定义：null（未申请截图权限）或 object（截图配置对象）", true);
        } else {
            log("[TEST] 异常返回类型: " + typeof optionsValue);
            log("[TEST] 异常返回类型标签: " + Object.prototype.toString.call(optionsValue));
            check("返回值符合官方定义：null（未申请截图权限）或 object（截图配置对象）", false);
        }
    } else {
        log("[TEST] 调用异常，跳过返回值类型判断");
    }
}

// ============================================================
// 3. 记录调用次数与测试汇总
// ============================================================
log("[TEST] getScreenCaptureOptions 调用次数: " + apiCallCount);
log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.8.5 PERMISSION STATUS SUCCESS");
} else {
    log("[TEST] PHASE 2.8.5 PERMISSION STATUS FAILED");
}
