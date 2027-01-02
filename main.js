/**
 * main.js
 * Bot.js 第一代 Rhino
 * Phase 3.4.66 实战流程 + Phase 3.4.67 点击安全门禁 + Phase 3.4.70 G2 等待窗口/OCR 别名
 * Phase 3.4.71 共享核心抽出到 flow-core.js（完整流程入口仍为 main.js）
 *
 * 流程：
 *   1. 截图权限门禁 → 启动游戏 → 核对前台包名；
 *   2. 找到并点击「进入游戏」；
 *   3. 等待 5 秒后每秒轮询，直到左上角「适龄提示」蓝色背景消失；
 *   4. 查找并点击「获得额外奖励」；未出现时从适龄提示消失起最多只读轮询等待 30 秒（每秒新截图一次）；
 *   5. 确认「额外奖励」弹窗与「免费」按钮出现，再点击「免费」；
 *   6. 每次点击前：本次新鲜截图(720×1280) + 找色只读定位 + OCR 精确文字/文字框门禁
 *      + OCR 资源释放 + 点击前前台包名门禁；全部通过后只调用 inputTools 一次。
 *
 * 本入口始终执行完整流程（启动游戏 → G1 → 适龄提示 → G2 → G3）。
 * 若设备已停在放置奖励弹窗、只想续测 G2/G3，请直接运行 resume.js，不要运行本文件。
 */

let TARGET_PACKAGE = "com.ninestudio.qycs.cn";
let EVIDENCE_DIR = "/storage/emulated/0/botjs/mcp/.p3465";
let RESULT_FILE = EVIDENCE_DIR + "/flow-result.json";

let EXPECTED_WIDTH = 720;
let EXPECTED_HEIGHT = 1280;

let ENTER_POST_WAIT_MS = 5000;
let AFTER_CLICK_SHOT_MS = 2000;
let AGE_POLL_INTERVAL_MS = 1000;
let AGE_POLL_MAX = 90;
let EXTRA_REWARD_WAIT_MAX_SECONDS = 30;
let EXTRA_REWARD_POLL_INTERVAL_MS = 1000;
let FREE_RETRY_COUNT = 3;
let FREE_RETRY_INTERVAL_MS = 1000;
let ENTER_BUTTON_WAIT_POLLS = 30;
let ENTER_BUTTON_WAIT_INTERVAL_MS = 1000;

let flowResult = {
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
let launchGame = null;
let flowCore = null;

function logStep(message) {
    log("[MAIN] " + message);
    flowResult.steps.push(message);
}

function logError(message, e) {
    let text = message + (e != null ? (": " + e) : "");
    flowResult.errors.push(text);
    log("[MAIN] ERROR: " + text);
}

function takeShot() {
    return flowCore.takeShot();
}

function validateScreenshotSize(img, label) {
    return flowCore.validateScreenshotSize(img, label);
}

function saveShot(img, label) {
    return flowCore.saveShot(img, label);
}

function isAgeTipBluePixel(pixel) {
    let r = (pixel >> 16) & 255;
    let g = (pixel >> 8) & 255;
    let b = pixel & 255;
    return r >= 8 && r <= 55 && g >= 125 && g <= 185 && b >= 190 && b <= 245;
}

function isAgeTipVisible(img) {
    let points = [
        [40, 78],
        [40, 88],
        [40, 108],
        [40, 120],
        [40, 132],
        [42, 78]
    ];
    let hits = 0;

    for (let i = 0; i < points.length; i++) {
        let pixel = images.pixel(img, points[i][0], points[i][1]);
        if (isAgeTipBluePixel(pixel)) {
            hits++;
        }
    }

    return hits >= 4;
}

function waitForEnterButton() {
    for (let i = 0; i <= ENTER_BUTTON_WAIT_POLLS; i++) {
        let img = takeShot();
        validateScreenshotSize(img, "enter-wait-" + i);
        let found = buttonTools.find(img, "进入游戏");

        if (found.found === true) {
            logStep("找到「进入游戏」: (" + found.x + ", " + found.y + "), 等待轮次=" + i);
            return { img: img, found: found };
        }

        if (i < ENTER_BUTTON_WAIT_POLLS) {
            logStep("暂未找到「进入游戏」，1 秒后重试，轮次=" + (i + 1));
            sleep(ENTER_BUTTON_WAIT_INTERVAL_MS);
        }
    }

    return { img: null, found: null };
}

function waitForAgeTipGone() {
    for (let i = 1; i <= AGE_POLL_MAX; i++) {
        let img = takeShot();
        validateScreenshotSize(img, "age-poll-" + i);
        let visible = isAgeTipVisible(img);
        logStep("适龄提示轮询 #" + i + " visible=" + visible);

        if (visible !== true) {
            saveShot(img, "age-tip-gone");
            flowResult.businessState.enterAgeTipGone = true;
            return img;
        }

        sleep(AGE_POLL_INTERVAL_MS);
    }

    return null;
}

function runMain() {
    imageTools = require("image.js");
    buttonTools = require("button.js");
    ocrTools = require("ocr.js");
    inputTools = require("input.js");
    launchGame = require("app.js");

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
        logStep("步骤 1: 截图权限门禁");
        if (imageTools.ensureScreenCapture() !== true) {
            flowResult.status = "SCREEN_CAPTURE_PERMISSION_FAILED";
            return flowResult.status;
        }

        logStep("步骤 2: 启动游戏");
        let launchResult = launchGame();

        if (launchResult == null || launchResult.success !== true) {
            flowResult.status = "LAUNCH_FAILED";
            return flowResult.status;
        }

        logStep("启动成功，等待 " + launchResult.waitMs + "ms");
        sleep(launchResult.waitMs);

        let packageNow = currentPackage();
        logStep("启动后前台包名: " + packageNow);
        if (packageNow !== TARGET_PACKAGE) {
            flowResult.status = "PACKAGE_MISMATCH";
            return flowResult.status;
        }

        logStep("步骤 3: 等待并查找「进入游戏」");
        let enterState = waitForEnterButton();

        if (enterState.found == null) {
            flowResult.status = "ENTER_BUTTON_NOT_FOUND";
            return flowResult.status;
        }

        let enterAfter2sImg = null;
        saveShot(enterState.img, "enter-before");
        let enterClick = flowCore.controlledClick(enterState.img, "进入游戏", "enter-before");
        if (enterClick.clicked !== true) {
            flowResult.status = "ENTER_CLICK_FAILED";
            return flowResult.status;
        }

        let clickStartMs = Date.now();
        sleep(AFTER_CLICK_SHOT_MS);
        enterAfter2sImg = takeShot();
        saveShot(enterAfter2sImg, "enter-after-2s");

        let elapsed = Date.now() - clickStartMs;
        if (elapsed < ENTER_POST_WAIT_MS) {
            sleep(ENTER_POST_WAIT_MS - elapsed);
        }

        logStep("步骤 4: 等待「适龄提示」消失");
        let goneImg = waitForAgeTipGone();

        if (goneImg == null) {
            flowResult.status = "AGE_TIP_STILL_VISIBLE";
            return flowResult.status;
        }

        return flowCore.runExtraRewardAndFree(true);
    } catch (eMain) {
        logError("流程未捕获异常", eMain);
        if (flowCore != null && flowCore.isGateError(eMain)) {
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
        log("[MAIN] FLOW_RESULT: " + JSON.stringify(flowResult));
    }
}

let mainStatus = "MAIN_ERROR";

try {
    mainStatus = runMain();
} catch (eOuter) {
    log("[MAIN] ERROR: 外层异常: " + eOuter);
    mainStatus = "MAIN_ERROR";
}

log("[MAIN] STATUS: " + mainStatus);
