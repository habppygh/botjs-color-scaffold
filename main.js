/**
 * main.js
 * Bot.js 第一代 Rhino
 * 实战流程：
 *   1. 自动处理截图权限并启动游戏；
 *   2. 找到并点击「进入游戏」；
 *   3. 等待 5 秒后每秒轮询，直到左上角「适龄提示」蓝色背景消失；
 *   4. 查找并点击「获得额外奖励」；未出现时每秒重试，最多 3 次；
 *   5. 找到并点击「免费」；
 *   6. 每次关键点击前截图、点击后 2 秒截图，并用 OCR 记录识别文字。
 */

let TARGET_PACKAGE = "com.ninestudio.qycs.cn";
let EVIDENCE_DIR = "/storage/emulated/0/botjs/mcp/.p3465";
let RESULT_FILE = EVIDENCE_DIR + "/flow-result.json";

let ENTER_POST_WAIT_MS = 5000;
let AFTER_CLICK_SHOT_MS = 2000;
let AGE_POLL_INTERVAL_MS = 1000;
let AGE_POLL_MAX = 90;
let EXTRA_NOT_FOUND_RETRIES = 3;
let EXTRA_RETRY_INTERVAL_MS = 1000;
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
    counts: {
        enterClickCount: 0,
        extraClickCount: 0,
        freeClickCount: 0,
        screenshotsSaved: 0,
        ocrDetectCalls: 0
    },
    errors: []
};

let imageTools = null;
let buttonTools = null;
let ocrTools = null;
let launchGame = null;

function logStep(message) {
    log("[MAIN] " + message);
    flowResult.steps.push(message);
}

function logError(message, e) {
    let text = message + (e != null ? (": " + e) : "");
    flowResult.errors.push(text);
    log("[MAIN] ERROR: " + text);
}

function writeResultFile() {
    try {
        let text = JSON.stringify(flowResult, null, 2);
        let bytes = new java.lang.String(text).getBytes("UTF-8");
        java.nio.file.Files.write(java.nio.file.Paths.get(RESULT_FILE), bytes);
        log("[MAIN] 结果文件已写入: " + RESULT_FILE);
    } catch (eWrite) {
        log("[MAIN] ERROR: 结果文件写入失败: " + eWrite);
    }
}

function saveShot(img, label) {
    try {
        let path = EVIDENCE_DIR + "/" + label + ".png";
        let saved = images.save(img, path);
        if (saved === true || saved === false) {
            flowResult.screenshots.push({ label: label, path: path, saved: saved });
        }
        if (saved !== false) {
            flowResult.counts.screenshotsSaved++;
        }
        log("[MAIN] 截图 " + label + " -> " + path + " saveResult=" + saved);
        return saved;
    } catch (eSave) {
        logError("保存截图失败 " + label, eSave);
        return false;
    }
}

function takeShot() {
    let img = imageTools.captureScreenOnce();
    if (img == null) {
        throw new Error("截图返回空");
    }
    return img;
}

function ocrCrop(session, img, region, label) {
    if (session == null || img == null) {
        return [];
    }

    let crop = null;
    let texts = [];

    try {
        crop = images.clip(img, region[0], region[1], region[2], region[3]);
        if (crop == null) {
            throw new Error("images.clip 返回空");
        }
        flowResult.counts.ocrDetectCalls++;
        let results = session.detect(crop);
        for (let i = 0; i < results.length; i++) {
            texts.push(String(results[i].text));
        }
        flowResult.ocr.push({ label: label, region: region, texts: texts });
        log("[MAIN] OCR " + label + " count=" + results.length + " texts=" + texts.join(" | "));
    } catch (eOcr) {
        logError("OCR 裁剪识别失败 " + label, eOcr);
    } finally {
        if (crop != null) {
            crop.recycle();
        }
    }

    return texts;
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
        let visible = isAgeTipVisible(img);
        logStep("适龄提示轮询 #" + i + " visible=" + visible);

        if (visible !== true) {
            saveShot(img, "age-tip-gone");
            return img;
        }

        sleep(AGE_POLL_INTERVAL_MS);
    }

    return null;
}

function findExtraRewardWithRetries() {
    for (let i = 0; i <= EXTRA_NOT_FOUND_RETRIES; i++) {
        let img = takeShot();
        let found = buttonTools.find(img, "获得额外奖励");

        if (found.found === true) {
            logStep("找到「获得额外奖励」: (" + found.x + ", " + found.y + "), 尝试=" + i);
            return { img: img, found: found };
        }

        if (i < EXTRA_NOT_FOUND_RETRIES) {
            logStep("未找到「获得额外奖励」，1 秒后第 " + (i + 1) + " 次重试");
            sleep(EXTRA_RETRY_INTERVAL_MS);
        } else {
            saveShot(img, "extra-reward-not-found");
        }
    }

    return { img: null, found: null };
}

function findFreeWithRetries() {
    for (let i = 0; i <= FREE_RETRY_COUNT; i++) {
        let img = takeShot();
        let found = buttonTools.find(img, "免费");

        if (found.found === true) {
            logStep("找到「免费」: (" + found.x + ", " + found.y + "), 尝试=" + i);
            return { img: img, found: found };
        }

        if (i < FREE_RETRY_COUNT) {
            logStep("未找到「免费」，1 秒后重试，轮次=" + (i + 1));
            sleep(FREE_RETRY_INTERVAL_MS);
        }
    }

    return { img: null, found: null };
}

function runMain() {
    imageTools = require("image.js");
    buttonTools = require("button.js");
    ocrTools = require("ocr.js");
    launchGame = require("app.js");
    let ocrSession = null;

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

        try {
            ocrSession = ocrTools.create();
        } catch (eCreateOcr) {
            logError("OCR 会话创建失败", eCreateOcr);
        }

        logStep("步骤 3: 等待并查找「进入游戏」");
        let enterState = waitForEnterButton();

        if (enterState.found == null) {
            flowResult.status = "ENTER_BUTTON_NOT_FOUND";
            return flowResult.status;
        }

        saveShot(enterState.img, "enter-before");
        ocrCrop(ocrSession, enterState.img, [260, 890, 200, 76], "enter-before");

        let enterClick = buttonTools.click(enterState.img, "进入游戏");
        flowResult.counts.enterClickCount++;
        logStep("点击「进入游戏」结果: clicked=" + enterClick.clicked + ", x=" + enterClick.x + ", y=" + enterClick.y);

        if (enterClick.clicked !== true) {
            flowResult.status = "ENTER_CLICK_FAILED";
            return flowResult.status;
        }

        let clickStartMs = Date.now();
        sleep(AFTER_CLICK_SHOT_MS);
        let enterAfterImg = takeShot();
        saveShot(enterAfterImg, "enter-after-2s");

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

        logStep("「适龄提示」已消失，查找「获得额外奖励」");
        let extraState = findExtraRewardWithRetries();

        if (extraState.found == null) {
            flowResult.status = "EXTRA_REWARD_NOT_FOUND";
            return flowResult.status;
        }

        saveShot(extraState.img, "extra-reward-before");
        ocrCrop(ocrSession, extraState.img, [100, 850, 250, 120], "extra-reward-before");

        let extraClick = buttonTools.click(extraState.img, "获得额外奖励");
        flowResult.counts.extraClickCount++;
        logStep("点击「获得额外奖励」结果: clicked=" + extraClick.clicked + ", x=" + extraClick.x + ", y=" + extraClick.y);

        if (extraClick.clicked !== true) {
            flowResult.status = "EXTRA_REWARD_CLICK_FAILED";
            return flowResult.status;
        }

        sleep(AFTER_CLICK_SHOT_MS);
        let extraAfterImg = takeShot();
        saveShot(extraAfterImg, "extra-reward-after-2s");
        ocrCrop(ocrSession, extraAfterImg, [70, 280, 580, 700], "extra-reward-after-2s");

        logStep("步骤 5: 查找「免费」按钮");
        let freeState = findFreeWithRetries();

        if (freeState.found == null) {
            saveShot(extraAfterImg, "extra-reward-free-not-found");
            flowResult.status = "FREE_BUTTON_NOT_FOUND";
            return flowResult.status;
        }

        saveShot(freeState.img, "free-before");
        ocrCrop(ocrSession, freeState.img, [280, 820, 160, 90], "free-before");

        let freeClick = buttonTools.click(freeState.img, "免费");
        flowResult.counts.freeClickCount++;
        logStep("点击「免费」结果: clicked=" + freeClick.clicked + ", x=" + freeClick.x + ", y=" + freeClick.y);

        if (freeClick.clicked !== true) {
            flowResult.status = "FREE_CLICK_FAILED";
            return flowResult.status;
        }

        sleep(AFTER_CLICK_SHOT_MS);
        let freeAfterImg = takeShot();
        saveShot(freeAfterImg, "free-after-2s");
        ocrCrop(ocrSession, freeAfterImg, [0, 250, 720, 850], "free-after-2s");

        flowResult.status = "FLOW_SUCCESS";
        return flowResult.status;
    } catch (eMain) {
        logError("流程未捕获异常", eMain);
        flowResult.status = "MAIN_ERROR";
        return flowResult.status;
    } finally {
        if (ocrSession != null) {
            try {
                ocrSession.release();
                logStep("OCR 会话已释放");
            } catch (eRelease) {
                logError("OCR 释放失败", eRelease);
            }
        }
        flowResult.endedAt = new Date().toISOString();
        writeResultFile();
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
