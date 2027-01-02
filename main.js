/**
 * main.js
 * Bot.js 第一代 Rhino
 * Phase 3.4.66 实战流程 + Phase 3.4.67 点击安全门禁 + Phase 3.4.70 G2 等待窗口/OCR 别名
 *
 * 流程：
 *   1. 截图权限门禁 → 启动游戏 → 核对前台包名；
 *   2. 找到并点击「进入游戏」；
 *   3. 等待 5 秒后每秒轮询，直到左上角「适龄提示」蓝色背景消失；
 *   4. 查找并点击「获得额外奖励」；未出现时从适龄提示消失起最多只读轮询等待 30 秒（每秒新截图一次）；
 *   5. 确认「额外奖励」弹窗与「免费」按钮出现，再点击「免费」；
 *   6. 每次点击前：本次新鲜截图(720×1280) + 找色只读定位 + OCR 精确文字/文字框门禁
 *      + OCR 资源释放 + 点击前前台包名门禁；全部通过后只调用 inputTools 一次。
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

// 每个按钮的硬边界：点击区域为屏幕 xyxy；OCR 裁剪区域为 [x,y,w,h]。
// allowedTexts 只允许精确匹配："获得额外奖动"（Phase 3.4.66）与 "获得颜外奖励"
// （Phase 3.4.69 真机观察）是 MLKitOCR 对「获得额外奖励」的已知精确误识别别名，
// 仅在原有多点找色模板命中且文字框位于按钮内区时作为双重确认，不做模糊扩展。
let BUTTON_RULES = {
    "进入游戏": {
        clickRegion: [256, 887, 464, 964],
        ocrRegion: [260, 890, 200, 76],
        allowedTexts: ["进入游戏"],
        clickCountKey: "enterClickCount"
    },
    "获得额外奖励": {
        clickRegion: [130, 883, 332, 952],
        ocrRegion: [100, 850, 250, 120],
        allowedTexts: ["获得额外奖励", "获得额外奖动", "获得颜外奖励"],
        clickCountKey: "extraClickCount"
    },
    "免费": {
        clickRegion: [263, 833, 456, 893],
        ocrRegion: [280, 820, 160, 90],
        allowedTexts: ["免费"],
        clickCountKey: "freeClickCount"
    }
};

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

function makeGateError(message) {
    return new Error("[GATE] " + message);
}

function logStep(message) {
    log("[MAIN] " + message);
    flowResult.steps.push(message);
}

function logError(message, e) {
    let text = message + (e != null ? (": " + e) : "");
    flowResult.errors.push(text);
    log("[MAIN] ERROR: " + text);
}

function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
}

function isFiniteInteger(value) {
    return isFiniteNumber(value) && Math.floor(value) === value;
}

function validateScreenshotSize(img, label) {
    if (img == null || typeof img.getWidth !== "function" || typeof img.getHeight !== "function") {
        throw makeGateError("截图对象不可用 @" + label);
    }

    let width = img.getWidth();
    let height = img.getHeight();

    if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
        throw makeGateError("截图尺寸不是 720x1280，实际 " + width + "x" + height + " @" + label);
    }

    return { width: width, height: height };
}

function isPointInsideRegion(x, y, region) {
    return isFiniteInteger(x) && isFiniteInteger(y) &&
        x >= region[0] && x <= region[2] &&
        y >= region[1] && y <= region[3];
}

function isRectInsideRegion(left, top, right, bottom, region) {
    return isFiniteInteger(left) && isFiniteInteger(top) &&
        isFiniteInteger(right) && isFiniteInteger(bottom) &&
        left < right && top < bottom &&
        left >= region[0] && top >= region[1] &&
        right <= region[2] && bottom <= region[3];
}

function readBoundsLocal(bounds) {
    if (bounds == null) {
        return null;
    }

    try {
        let left = bounds.left;
        let top = bounds.top;
        let right = bounds.right;
        let bottom = bounds.bottom;

        if (!isFiniteNumber(left) || !isFiniteNumber(top) ||
            !isFiniteNumber(right) || !isFiniteNumber(bottom)) {
            return null;
        }

        return {
            left: Math.floor(left),
            top: Math.floor(top),
            right: Math.floor(right),
            bottom: Math.floor(bottom)
        };
    } catch (eBounds) {
        return null;
    }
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
        throw makeGateError("截图返回空");
    }
    return img;
}

function observeOcrCrop(img, region, label) {
    let session = null;
    let crop = null;
    let texts = [];
    let detectError = null;
    let releaseErrors = [];

    try {
        if (ocrTools == null || typeof ocrTools.create !== "function") {
            throw new Error("OCR 模块不可用");
        }
        session = ocrTools.create();
        crop = images.clip(img, region[0], region[1], region[2], region[3]);
        if (crop == null) {
            throw new Error("images.clip 返回空");
        }
        flowResult.counts.ocrDetectCalls++;
        let results = session.detect(crop);
        if (!Array.isArray(results)) {
            throw new Error("OCR 返回值不是数组");
        }
        for (let i = 0; i < results.length; i++) {
            texts.push(String(results[i].text));
        }
        log("[MAIN] OCR " + label + " count=" + results.length + " texts=" + texts.join(" | "));
    } catch (eOcr) {
        detectError = eOcr;
        logError("OCR 裁剪识别失败 " + label, eOcr);
    } finally {
        if (crop != null) {
            try {
                crop.recycle();
            } catch (eCropRelease) {
                releaseErrors.push("crop.recycle: " + eCropRelease);
            }
        }
        if (session != null) {
            try {
                session.release();
            } catch (eSessionRelease) {
                releaseErrors.push("session.release: " + eSessionRelease);
            }
        }
    }

    if (releaseErrors.length > 0) {
        logError("OCR 资源释放失败 " + label, releaseErrors.join("; "));
    }

    flowResult.ocr.push({
        label: label,
        region: region,
        texts: texts,
        detectError: detectError != null ? String(detectError) : null,
        releaseErrors: releaseErrors
    });

    return {
        texts: texts,
        detectError: detectError,
        releaseErrors: releaseErrors
    };
}

// 统一的按钮安全门禁：只读定位 + OCR 精确文本/文字框 + 资源释放；不点击。
function gateButtonByFreshImage(img, buttonName, label) {
    let rule = BUTTON_RULES[buttonName];

    if (rule == null) {
        throw makeGateError("按钮规则不存在: " + buttonName);
    }

    validateScreenshotSize(img, label);

    let found = buttonTools.find(img, buttonName);

    if (found == null || found.found !== true) {
        throw makeGateError("找色未命中 [" + buttonName + "] @" + label);
    }

    if (found.clicked !== false) {
        throw makeGateError("buttonTools.find 返回了非只读 clicked=" + found.clicked + " [" + buttonName + "]");
    }

    if (!isFiniteInteger(found.x) || !isFiniteInteger(found.y)) {
        throw makeGateError("找色坐标不是整数 [" + buttonName + "] x=" + found.x + " y=" + found.y);
    }

    if (!isPointInsideRegion(found.x, found.y, rule.clickRegion)) {
        throw makeGateError("找色坐标越界 [" + buttonName + "] (" + found.x + "," + found.y + ") 不在 " + rule.clickRegion.join(","));
    }

    let session = null;
    let crop = null;
    let ocrResults = null;
    let detectError = null;
    let releaseErrors = [];

    try {
        session = ocrTools.create();
        crop = images.clip(img, rule.ocrRegion[0], rule.ocrRegion[1], rule.ocrRegion[2], rule.ocrRegion[3]);
        if (crop == null) {
            throw new Error("images.clip 返回空");
        }
        flowResult.counts.ocrDetectCalls++;
        ocrResults = session.detect(crop);
        if (!Array.isArray(ocrResults)) {
            throw new Error("OCR 返回值不是数组");
        }
    } catch (eDetect) {
        detectError = eDetect;
    } finally {
        if (crop != null) {
            try {
                crop.recycle();
            } catch (eCropRelease) {
                releaseErrors.push("crop.recycle: " + eCropRelease);
            }
        }
        if (session != null) {
            try {
                session.release();
            } catch (eSessionRelease) {
                releaseErrors.push("session.release: " + eSessionRelease);
            }
        }
    }

    if (detectError != null) {
        throw makeGateError("点击前 OCR 失败 [" + buttonName + "]: " + detectError);
    }

    if (releaseErrors.length > 0) {
        throw makeGateError("点击前 OCR 资源释放失败 [" + buttonName + "]: " + releaseErrors.join("; "));
    }

    let rawTexts = [];
    let matched = [];

    for (let i = 0; i < ocrResults.length; i++) {
        let item = ocrResults[i];
        let text = String(item.text);
        rawTexts.push(text);

        if (rule.allowedTexts.indexOf(text) >= 0) {
            let local = readBoundsLocal(item.bounds);
            if (local == null) {
                throw makeGateError("OCR 目标文字框异常 [" + buttonName + "] text=" + text);
            }
            let screenLeft = rule.ocrRegion[0] + local.left;
            let screenTop = rule.ocrRegion[1] + local.top;
            let screenRight = rule.ocrRegion[0] + local.right;
            let screenBottom = rule.ocrRegion[1] + local.bottom;

            if (!isRectInsideRegion(screenLeft, screenTop, screenRight, screenBottom, rule.clickRegion)) {
                throw makeGateError("OCR 文字框不在按钮内部 [" + buttonName + "] bounds=" +
                    screenLeft + "," + screenTop + "," + screenRight + "," + screenBottom);
            }

            matched.push({
                text: text,
                screenBounds: [screenLeft, screenTop, screenRight, screenBottom]
            });
        }
    }

    log("[MAIN] 点击前 OCR [" + label + "] count=" + ocrResults.length + " texts=" + rawTexts.join(" | "));
    flowResult.ocr.push({
        label: "gate-" + label,
        region: rule.ocrRegion,
        texts: rawTexts,
        detectError: null,
        releaseErrors: []
    });

    if (matched.length !== 1) {
        throw makeGateError("OCR 目标文字精确唯一命中失败 [" + buttonName + "] matchCount=" + matched.length +
            " rawTexts=" + rawTexts.join(" | "));
    }

    logStep("安全门禁通过: 按钮=" + buttonName + " 找色=(" + found.x + "," + found.y + ") OCR=" + matched[0].text +
        " 文字框=" + matched[0].screenBounds.join(","));

    return {
        buttonName: buttonName,
        label: label,
        x: found.x,
        y: found.y,
        ocrText: matched[0].text,
        ocrScreenBounds: matched[0].screenBounds,
        imageWidth: img.getWidth(),
        imageHeight: img.getHeight()
    };
}

// 唯一受控点击入口：先通过按钮安全门禁，再核对前台包名，最后只调用 inputTools 一次。
function controlledClick(img, buttonName, label) {
    let gate = gateButtonByFreshImage(img, buttonName, label);
    let rule = BUTTON_RULES[buttonName];
    let packageNow = null;
    let packageError = null;

    try {
        packageNow = currentPackage();
    } catch (ePackage) {
        packageError = ePackage;
    }

    if (packageError != null || packageNow !== TARGET_PACKAGE) {
        throw makeGateError("点击前前台包名门禁失败 [" + buttonName + "] package=" + packageNow +
            " error=" + packageError);
    }

    let clickResult = null;
    let clickError = null;

    try {
        flowResult.counts.inputToolsCallCount++;
        clickResult = inputTools(gate.x, gate.y);
    } catch (eClick) {
        clickError = eClick;
    }

    flowResult.counts[rule.clickCountKey]++;

    flowResult.gates.push({
        button: buttonName,
        label: label,
        x: gate.x,
        y: gate.y,
        ocrText: gate.ocrText,
        ocrScreenBounds: gate.ocrScreenBounds,
        imageSize: gate.imageWidth + "x" + gate.imageHeight,
        packageAtClick: packageNow,
        clickResult: clickResult,
        clickError: clickError != null ? String(clickError) : null
    });

    logStep("受控点击 [" + buttonName + "] x=" + gate.x + " y=" + gate.y +
        " package=" + packageNow + " result=" + clickResult +
        " error=" + (clickError != null ? String(clickError) : "null"));

    return {
        clicked: clickError == null && clickResult === true,
        clickResult: clickResult,
        clickError: clickError,
        x: gate.x,
        y: gate.y,
        ocrText: gate.ocrText
    };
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

// G2 慢加载等待：从适龄提示消失起立即开始，最多只读轮询等待 30 秒。
// 每次轮询都重新截图，只调用 buttonTools.find（clicked=false 的只读语义）；
// 等待循环内不调用 inputTools，不点击「确定」或其他入口，也不存在输入重试/补点。
function findExtraRewardWithWait() {
    let attempt = 0;

    while (true) {
        let img = takeShot();
        validateScreenshotSize(img, "extra-find-" + attempt);
        let found = buttonTools.find(img, "获得额外奖励");

        if (found != null && found.found === true) {
            logStep("找到「获得额外奖励」: (" + found.x + ", " + found.y + "), 轮询=" + attempt +
                " 已等待约=" + (attempt * EXTRA_REWARD_POLL_INTERVAL_MS) + "ms");
            return { img: img, found: found };
        }

        if (attempt >= EXTRA_REWARD_WAIT_MAX_SECONDS) {
            logStep("「获得额外奖励」等待 " + EXTRA_REWARD_WAIT_MAX_SECONDS + " 秒仍未出现，保存最后截图并停止");
            saveShot(img, "extra-reward-not-found");
            return { img: null, found: null };
        }

        attempt++;
        logStep("未找到「获得额外奖励」，1 秒后第 " + attempt + " 次只读轮询（不输入）");
        sleep(EXTRA_REWARD_POLL_INTERVAL_MS);
    }
}

function findFreeWithRetries() {
    for (let i = 0; i <= FREE_RETRY_COUNT; i++) {
        let img = takeShot();
        validateScreenshotSize(img, "free-find-" + i);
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

function isGateError(e) {
    return e != null && String(e).indexOf("[GATE]") >= 0;
}

function runMain() {
    imageTools = require("image.js");
    buttonTools = require("button.js");
    ocrTools = require("ocr.js");
    inputTools = require("input.js");
    launchGame = require("app.js");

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
        let enterClick = controlledClick(enterState.img, "进入游戏", "enter-before");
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

        logStep("「适龄提示」已消失，开始最多 30 秒只读等待并查找「获得额外奖励」");
        let extraState = findExtraRewardWithWait();

        if (extraState.found == null) {
            flowResult.status = "EXTRA_REWARD_NOT_FOUND";
            return flowResult.status;
        }

        saveShot(extraState.img, "extra-reward-before");
        let extraClick = controlledClick(extraState.img, "获得额外奖励", "extra-reward-before");
        if (extraClick.clicked !== true) {
            flowResult.status = "EXTRA_REWARD_CLICK_FAILED";
            return flowResult.status;
        }

        sleep(AFTER_CLICK_SHOT_MS);
        let extraAfterImg = takeShot();
        saveShot(extraAfterImg, "extra-reward-after-2s");
        let extraAfterObs = observeOcrCrop(extraAfterImg, [70, 280, 580, 700], "extra-reward-after-2s");

        let extraPopupTextConfirmed = false;
        for (let i = 0; i < extraAfterObs.texts.length; i++) {
            let t = String(extraAfterObs.texts[i]);
            if (t.indexOf("额外奖励") >= 0 || t === "免费") {
                extraPopupTextConfirmed = true;
            }
        }

        let extraPopupConfirmed = extraAfterObs.detectError == null &&
            extraAfterObs.releaseErrors.length === 0 &&
            extraPopupTextConfirmed;

        flowResult.businessState.extraPopupConfirmed = extraPopupConfirmed;
        logStep("点击「获得额外奖励」后弹窗确认: " + extraPopupConfirmed);

        if (extraPopupConfirmed !== true) {
            flowResult.status = "EXTRA_REWARD_POPUP_UNCONFIRMED";
            return flowResult.status;
        }

        logStep("步骤 5: 查找并确认「免费」按钮");
        let freeState = findFreeWithRetries();

        if (freeState.found == null) {
            flowResult.status = "FREE_BUTTON_NOT_FOUND";
            return flowResult.status;
        }

        saveShot(freeState.img, "free-before");
        let freeClick = controlledClick(freeState.img, "免费", "free-before");
        if (freeClick.clicked !== true) {
            flowResult.status = "FREE_CLICK_FAILED";
            return flowResult.status;
        }

        sleep(AFTER_CLICK_SHOT_MS);
        let freeAfterImg = takeShot();
        saveShot(freeAfterImg, "free-after-2s");
        let freeAfterObs = observeOcrCrop(freeAfterImg, [0, 150, 720, 1080], "free-after-2s");

        let receivedRewardText = false;
        let currencyTexts = [];

        for (let i = 0; i < freeAfterObs.texts.length; i++) {
            let t = String(freeAfterObs.texts[i]).trim();
            if (t === "收到了奖励") {
                receivedRewardText = true;
            }
            if (/^[0-9.]+[AB]$/.test(t)) {
                currencyTexts.push(t);
            }
        }

        let postFreeConfirmed = freeAfterObs.detectError == null &&
            freeAfterObs.releaseErrors.length === 0 &&
            receivedRewardText === true;

        flowResult.businessState.freePostRewardConfirmed = postFreeConfirmed;
        flowResult.businessState.freePostReceivedRewardText = receivedRewardText;
        flowResult.businessState.freePostCurrencyTexts = currencyTexts;
        flowResult.businessState.requiresManualReview = postFreeConfirmed !== true;

        if (postFreeConfirmed === true) {
            flowResult.status = "FLOW_SUCCESS";
        } else {
            flowResult.status = "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW";
            logStep("免费点击后 OCR 未能确认「收到了奖励」，标记待人工复核");
        }

        return flowResult.status;
    } catch (eMain) {
        logError("流程未捕获异常", eMain);
        if (isGateError(eMain)) {
            flowResult.counts.clicksBlockedByGate++;
            flowResult.status = "SAFETY_GATE_BLOCKED";
        } else {
            flowResult.status = "MAIN_ERROR";
        }
        return flowResult.status;
    } finally {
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
