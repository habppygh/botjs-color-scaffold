/**
 * resume.js
 * Bot.js 第一代 Rhino
 * Phase 3.4.71 专用续测入口：当前设备已停在放置奖励弹窗时，仅续做 G2「获得额外奖励」→ G3「免费」。
 *
 * 明确禁止（本文件不执行，也不回退到完整流程）：
 *   - 不加载 app.js、不触发起始游戏启动函数，不启动/重启游戏；
 *   - 不调用 image.js 的授权封装、不加载 auto 授权模块，不发起截图授权；
 *   - 不查找/点击「进入游戏」，不执行 G1；
 *   - 不等待「适龄提示」，不执行 G2 的 30 秒慢加载等待；
 *   - 不自动回退到 main.js 完整流程。
 * 所有点击门禁与 G2/G3 逻辑来自共享模块 flow-core.js，与 main.js 使用同一份实现。
 */

let TARGET_PACKAGE = "com.ninestudio.qycs.cn";
let EVIDENCE_DIR = "/storage/emulated/0/botjs/mcp/.p3465";
let RESULT_FILE = EVIDENCE_DIR + "/flow-result.json";

let EXPECTED_WIDTH = 720;
let EXPECTED_HEIGHT = 1280;
let AFTER_CLICK_SHOT_MS = 2000;
let EXTRA_REWARD_WAIT_MAX_SECONDS = 30;
let EXTRA_REWARD_POLL_INTERVAL_MS = 1000;
let FREE_RETRY_COUNT = 3;
let FREE_RETRY_INTERVAL_MS = 1000;

let flowResult = {
    entry: "resume",
    status: "STARTED",
    startedAt: new Date().toISOString(),
    endedAt: null,
    steps: [],
    screenshots: [],
    ocr: [],
    gates: [],
    businessState: {
        enterAgeTipGone: false,
        extraPopupConfirmed: false,
        freePostRewardConfirmed: false,
        freePostReceivedRewardText: false,
        freePostCurrencyTexts: [],
        requiresManualReview: false
    },
    counts: {
        enterClickCount: 0,
        extraClickCount: 0,
        freeClickCount: 0,
        screenshotsSaved: 0,
        ocrDetectCalls: 0,
        inputToolsCallCount: 0,
        clicksBlockedByGate: 0
    },
    errors: []
};

let imageTools = null;
let buttonTools = null;
let ocrTools = null;
let inputTools = null;
let flowCore = null;

function logStep(message) {
    log("[RESUME] " + message);
    flowResult.steps.push(message);
}

function logError(message, e) {
    let text = message + (e != null ? (": " + e) : "");
    flowResult.errors.push(text);
    log("[RESUME] ERROR: " + text);
}

// 只读查询截图权限是否已经可用：不调用 requestScreenCapture，不调用 auto.js，不弹系统授权。
function queryScreenCapturePermissionReadOnly() {
    try {
        if (typeof $images === "undefined" || $images == null || typeof $images.getScreenCaptureOptions !== "function") {
            return { status: "API_UNAVAILABLE", granted: false, error: null };
        }

        let options = $images.getScreenCaptureOptions();

        if (options === null) {
            return { status: "NOT_GRANTED", granted: false, error: null };
        }

        if (options !== null && typeof options === "object" && !Array.isArray(options)) {
            return { status: "GRANTED", granted: true, error: null };
        }

        return { status: "INVALID_RETURN", granted: false, error: null };
    } catch (eQuery) {
        return { status: "QUERY_EXCEPTION", granted: false, error: eQuery };
    }
}

function runResume() {
    imageTools = require("image.js");
    buttonTools = require("button.js");
    ocrTools = require("ocr.js");
    inputTools = require("input.js");

    let flowCoreModule = require("flow-core.js");
    flowCore = flowCoreModule.create({
        targetPackage: TARGET_PACKAGE,
        evidenceDir: EVIDENCE_DIR,
        resultFile: RESULT_FILE,
        expectedWidth: EXPECTED_WIDTH,
        expectedHeight: EXPECTED_HEIGHT,
        afterClickShotMs: AFTER_CLICK_SHOT_MS,
        extraWaitMaxSeconds: EXTRA_REWARD_WAIT_MAX_SECONDS,
        extraPollIntervalMs: EXTRA_REWARD_POLL_INTERVAL_MS,
        freeRetryCount: FREE_RETRY_COUNT,
        freeRetryIntervalMs: FREE_RETRY_INTERVAL_MS,
        imageTools: imageTools,
        buttonTools: buttonTools,
        ocrTools: ocrTools,
        inputTools: inputTools,
        flowResult: flowResult,
        logStep: logStep,
        logError: logError
    });

    try {
        logStep("步骤 R1: 只读检查截图权限已经可用（不主动发起授权）");
        let permission = queryScreenCapturePermissionReadOnly();
        if (permission.granted !== true) {
            logStep("截图权限不可用: status=" + permission.status + "，停止且不发起授权");
            flowResult.status = "SCREEN_CAPTURE_PERMISSION_FAILED";
            return flowResult.status;
        }
        logStep("截图权限只读检查通过: " + permission.status);

        logStep("步骤 R2: 检查前台包名");
        let packageNow = null;
        let packageError = null;
        try {
            packageNow = currentPackage();
        } catch (ePackage) {
            packageError = ePackage;
        }
        logStep("当前前台包名: " + packageNow);
        if (packageError != null || packageNow !== TARGET_PACKAGE) {
            flowResult.errors.push("前台包名不符: package=" + packageNow + " error=" + packageError);
            flowResult.status = "PACKAGE_MISMATCH";
            return flowResult.status;
        }

        logStep("步骤 R3: 续测 G2→G3（不启动游戏、不执行 G1、不等待适龄提示、不做 G2 30 秒等待）");
        return flowCore.runExtraRewardAndFree(false);
    } catch (eResume) {
        logError("续测流程未捕获异常", eResume);
        if (flowCore != null && flowCore.isGateError(eResume)) {
            flowResult.counts.clicksBlockedByGate++;
            flowResult.status = "SAFETY_GATE_BLOCKED";
        } else {
            flowResult.status = "MAIN_ERROR";
        }
        return flowResult.status;
    } finally {
        flowResult.endedAt = new Date().toISOString();
        if (flowCore != null) {
            flowCore.writeResultFile();
        }
        log("[RESUME] FLOW_RESULT: " + JSON.stringify(flowResult));
    }
}

let resumeStatus = "MAIN_ERROR";

try {
    resumeStatus = runResume();
} catch (eOuter) {
    log("[RESUME] ERROR: 外层异常: " + eOuter);
    resumeStatus = "MAIN_ERROR";
}

log("[RESUME] STATUS: " + resumeStatus);
