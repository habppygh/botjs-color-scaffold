/**
 * tests/phase-2.8.7-request-permission.js
 * Phase 2.8.7 截图权限申请流程静态准备脚本
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 只读查询 $images.getScreenCaptureOptions()；仅当查询返回 null 且 API 检查通过时，
 *   调用一次 $images.requestScreenCapture({orientation: 1, async: false})。
 * - 已有截图权限（返回 object）时跳过申请，输出 ALREADY_GRANTED。
 * - 状态查询异常、API 不存在或返回异常类型时不申请权限，输出 FAILED。
 * - 申请次数最多一次，不重试；不自动处理系统授权弹窗，不自动点击或确认。
 * - 不调用 $images.stopScreenCapture()、全局 requestScreenCapture()、captureScreen()、
 *   $images.captureScreen()、$automator.takeScreenshot()，也不调用 ADB、Root、shell、input、click。
 * - 不截图，不启动游戏，不操作设备输入。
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
// 1. 检查 $images 与两个允许使用的 API
// ============================================================
let imagesExists = typeof $images !== "undefined" && $images != null;
let getOptionsApiOk = false;
let requestApiOk = false;

if (imagesExists) {
    try {
        getOptionsApiOk = typeof $images.getScreenCaptureOptions === "function";
    } catch (e) {
        log("[TEST] 读取 getScreenCaptureOptions 接口异常: " + e);
    }

    try {
        requestApiOk = typeof $images.requestScreenCapture === "function";
    } catch (e) {
        log("[TEST] 读取 requestScreenCapture 接口异常: " + e);
    }
}

check("全局对象 $images 存在", imagesExists);
check("接口 $images.getScreenCaptureOptions 存在且为 function", getOptionsApiOk);
check("接口 $images.requestScreenCapture 存在且为 function", requestApiOk);

let apiReady = imagesExists && getOptionsApiOk && requestApiOk;

let statusQueryCalls = 0;
let requestCalls = 0;
let queryResultLabel = "未执行（API 检查未通过）";
let requestResultLabel = "未申请";

// ============================================================
// 2. 查询权限状态；只有 API 检查通过才执行
// ============================================================
if (!apiReady) {
    log("[TEST] 门禁未通过: API 检查失败，不查询权限状态，不申请截图权限");
} else {
    log("[TEST] 开始调用 $images.getScreenCaptureOptions()（只调用一次）");

    let queryCallOk = false;
    let optionsValue = null;
    let queryError = null;

    try {
        statusQueryCalls++;
        optionsValue = $images.getScreenCaptureOptions();
        queryCallOk = true;
    } catch (e) {
        queryError = e;
        log("[TEST] $images.getScreenCaptureOptions() 调用异常: " + e);
    }

    check("$images.getScreenCaptureOptions() 调用未抛异常", queryError == null && queryCallOk);

    if (queryCallOk) {
        if (optionsValue === null) {
            queryResultLabel = "null";
            log("[TEST] 查询结果: null（当前引擎未申请截图权限）");
            check("查询结果符合预期（null 或 object）", true);

            // ============================================================
            // 3. 仅在查询结果为 null 时申请一次截图权限（不重试）
            // ============================================================
            log("[TEST] 开始调用 $images.requestScreenCapture(options)（只调用一次）");
            log("[TEST] 申请参数: orientation=1（竖屏）, async=false（非异步）");

            let requestCallOk = false;
            let requestValue = null;
            let requestError = null;

            try {
                requestCalls++;
                let options = {
                    orientation: 1,
                    async: false
                };
                requestValue = $images.requestScreenCapture(options);
                requestCallOk = true;
            } catch (e) {
                requestError = e;
                log("[TEST] $images.requestScreenCapture() 调用异常: " + e);
            }

            if (requestError != null || !requestCallOk) {
                requestResultLabel = "异常";
                check("$images.requestScreenCapture() 调用未抛异常并返回 boolean", false);
            } else if (requestValue === true) {
                requestResultLabel = "true";
                log("[TEST] 申请 API 返回 true（请求成功）");
                check("$images.requestScreenCapture() 返回 boolean true", true);
            } else if (requestValue === false) {
                requestResultLabel = "false";
                log("[TEST] 申请 API 返回 false（请求失败）");
                check("$images.requestScreenCapture() 返回 boolean true", false);
            } else {
                requestResultLabel = "异常";
                log("[TEST] 申请 API 异常返回类型: " + typeof requestValue);
                log("[TEST] 申请 API 异常返回类型标签: " + Object.prototype.toString.call(requestValue));
                check("$images.requestScreenCapture() 返回 boolean true", false);
            }
        } else if (typeof optionsValue === "object") {
            queryResultLabel = "object";
            log("[TEST] 查询结果: object（当前引擎已有截图权限）");
            check("查询结果符合预期（null 或 object）", true);
            log("[TEST] 已有截图权限，跳过申请，不调用 $images.requestScreenCapture()");
        } else {
            queryResultLabel = "异常";
            log("[TEST] 查询结果异常类型: " + typeof optionsValue);
            log("[TEST] 查询结果异常类型标签: " + Object.prototype.toString.call(optionsValue));
            check("查询结果符合预期（null 或 object）", false);
            log("[TEST] 查询返回异常类型，不调用 $images.requestScreenCapture()");
        }
    } else {
        queryResultLabel = "异常";
        log("[TEST] 查询调用异常，不调用 $images.requestScreenCapture()");
    }
}

// ============================================================
// 4. 输出汇总与最终状态
// ============================================================
let finalStatus = "PHASE 2.8.7 FAILED";

if (apiReady) {
    if (queryResultLabel === "object") {
        finalStatus = "PHASE 2.8.7 ALREADY_GRANTED";
    } else if (queryResultLabel === "null") {
        if (requestResultLabel === "true") {
            finalStatus = "PHASE 2.8.7 REQUEST_SUCCESS";
        } else {
            finalStatus = "PHASE 2.8.7 REQUEST_FAILED";
        }
    }
}

log("[TEST] 状态查询 API 调用次数: " + statusQueryCalls);
log("[TEST] 权限申请 API 调用次数: " + requestCalls);
log("[TEST] 查询结果: " + queryResultLabel);
log("[TEST] 申请结果: " + requestResultLabel);
log("[TEST] 通过: " + passCount + "，失败: " + failCount);
log("[TEST] " + finalStatus);
