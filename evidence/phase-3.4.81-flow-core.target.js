/**
 * flow-core.js
 * Bot.js 第一代 Rhino
 * Phase 3.4.71 共享流程核心（完整流程 main.js 与续测入口 resume.js 共用）
 * Phase 3.4.75 G3 点击后奖励确认改为点击成功起算最多 30 秒的有限只读多帧观察（首次 2 秒，其后每秒一帧）。
 *
 * 只集中放置共享能力：
 *   - 新鲜截图与 720x1280 尺寸门禁；
 *   - buttonTools.find() 只读找色；
 *   - OCR 精确文字/文字框/资源释放门禁；
 *   - 点击前后包名门禁与唯一受控输入入口 inputTools；
 *   - G2 30 秒慢加载只读等待、G3 查找，以及 G2 弹窗确认与 G3 点击后多帧奖励确认。
 * 不包含启动游戏、截图权限申请、G1「进入游戏」或适龄提示轮询。
 */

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

let EXTRA_OCR_POST_REGION = [70, 280, 580, 700];
let FREE_OCR_POST_REGION = [0, 150, 720, 1080];
// Phase 3.4.75: G3 点击成功后的只读奖励确认窗口（从点击成功起算，包含首次 2 秒等待）。
let FREE_POST_OBSERVE_MAX_MS = 30000;
let FREE_POST_OBSERVE_INTERVAL_MS = 1000;

function makeGateError(message) {
    return new Error("[GATE] " + message);
}

function isGateError(e) {
    return e != null && String(e).indexOf("[GATE]") >= 0;
}

function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
}

function isFiniteInteger(value) {
    return isFiniteNumber(value) && Math.floor(value) === value;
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

function createFlowCore(options) {
    let opts = options || {};
    let targetPackage = opts.targetPackage;
    let evidenceDir = opts.evidenceDir;
    let resultFile = opts.resultFile;
    let expectedWidth = opts.expectedWidth;
    let expectedHeight = opts.expectedHeight;
    let afterClickShotMs = opts.afterClickShotMs;
    let extraWaitMaxSeconds = opts.extraWaitMaxSeconds;
    let extraPollIntervalMs = opts.extraPollIntervalMs;
    let freeRetryCount = opts.freeRetryCount;
    let freeRetryIntervalMs = opts.freeRetryIntervalMs;

    let imageTools = opts.imageTools;
    let buttonTools = opts.buttonTools;
    let ocrTools = opts.ocrTools;
    let inputTools = opts.inputTools;
    let flowResult = opts.flowResult;
    let logStep = opts.logStep;
    let logError = opts.logError;

    function validateScreenshotSize(img, label) {
        if (img == null || typeof img.getWidth !== "function" || typeof img.getHeight !== "function") {
            throw makeGateError("截图对象不可用 @" + label);
        }

        let width = img.getWidth();
        let height = img.getHeight();

        if (width !== expectedWidth || height !== expectedHeight) {
            throw makeGateError("截图尺寸不是 720x1280，实际 " + width + "x" + height + " @" + label);
        }

        return { width: width, height: height };
    }

    function writeResultFile() {
        try {
            let text = JSON.stringify(flowResult, null, 2);
            let bytes = new java.lang.String(text).getBytes("UTF-8");
            java.nio.file.Files.write(java.nio.file.Paths.get(resultFile), bytes);
            log("[MAIN] 结果文件已写入: " + resultFile);
        } catch (eWrite) {
            log("[MAIN] ERROR: 结果文件写入失败: " + eWrite);
        }
    }

    function saveShot(img, label) {
        try {
            let path = evidenceDir + "/" + label + ".png";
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
        let normalizedTexts = [];
        let matched = [];

        for (let i = 0; i < ocrResults.length; i++) {
            let item = ocrResults[i];
            let text = String(item.text);
            rawTexts.push(text);

            let normalizedText = text;
            // Phase 3.4.74：仅对 G2 已实测出现的唯一精确变体「获得颜外奖励,」做定向规范化，其余文本原样保留。
            if (buttonName === "获得额外奖励" && text === "获得颜外奖励,") {
                normalizedText = "获得颜外奖励";
            }
            normalizedTexts.push(normalizedText);

            if (rule.allowedTexts.indexOf(normalizedText) >= 0) {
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
                    text: normalizedText,
                    rawText: text,
                    screenBounds: [screenLeft, screenTop, screenRight, screenBottom]
                });
            }
        }

        log("[MAIN] 点击前 OCR [" + label + "] count=" + ocrResults.length + " texts=" + rawTexts.join(" | ") +
            " normalized=" + normalizedTexts.join(" | "));
        flowResult.ocr.push({
            label: "gate-" + label,
            region: rule.ocrRegion,
            texts: rawTexts,
            normalizedTexts: normalizedTexts,
            detectError: null,
            releaseErrors: []
        });

        if (matched.length !== 1) {
            throw makeGateError("OCR 目标文字精确唯一命中失败 [" + buttonName + "] matchCount=" + matched.length +
                " rawTexts=" + rawTexts.join(" | "));
        }

        logStep("安全门禁通过: 按钮=" + buttonName + " 找色=(" + found.x + "," + found.y + ") OCR=" + matched[0].text +
            " rawOCR=" + matched[0].rawText + " 文字框=" + matched[0].screenBounds.join(","));

        return {
            buttonName: buttonName,
            label: label,
            x: found.x,
            y: found.y,
            ocrText: matched[0].text,
            ocrRawText: matched[0].rawText,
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

        if (packageError != null || packageNow !== targetPackage) {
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
            ocrRawText: gate.ocrRawText,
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
                    " 已等待约=" + (attempt * extraPollIntervalMs) + "ms");
                return { img: img, found: found };
            }

            if (attempt >= extraWaitMaxSeconds) {
                logStep("「获得额外奖励」等待 " + extraWaitMaxSeconds + " 秒仍未出现，保存最后截图并停止");
                saveShot(img, "extra-reward-not-found");
                return { img: null, found: null };
            }

            attempt++;
            logStep("未找到「获得额外奖励」，1 秒后第 " + attempt + " 次只读轮询（不输入）");
            sleep(extraPollIntervalMs);
        }
    }

    // G2 续测立即查找：当前设备已停在放置奖励弹窗，只取一张新鲜截图做一次只读 find，
    // 不做 30 秒慢加载等待；未命中直接停止。
    function findExtraRewardOnce() {
        let img = takeShot();
        validateScreenshotSize(img, "extra-resume-find");
        let found = buttonTools.find(img, "获得额外奖励");

        if (found != null && found.found === true) {
            logStep("续测找到「获得额外奖励」: (" + found.x + ", " + found.y + ")");
            return { img: img, found: found };
        }

        logStep("续测未找到「获得额外奖励」，保存当前截图并停止（不等待、不输入）");
        saveShot(img, "extra-reward-not-found");
        return { img: null, found: null };
    }

    function findFreeWithRetries() {
        for (let i = 0; i <= freeRetryCount; i++) {
            let img = takeShot();
            validateScreenshotSize(img, "free-find-" + i);
            let found = buttonTools.find(img, "免费");

            if (found.found === true) {
                logStep("找到「免费」: (" + found.x + ", " + found.y + "), 尝试=" + i);
                return { img: img, found: found };
            }

            if (i < freeRetryCount) {
                logStep("未找到「免费」，1 秒后重试，轮次=" + (i + 1));
                sleep(freeRetryIntervalMs);
            }
        }

        return { img: null, found: null };
    }

    // 执行 G2「获得额外奖励」→ 弹窗确认 → G3「免费」→ 奖励确认。
    // waitForExtra === true：完整流程使用 30 秒慢加载只读等待；
    // waitForExtra === false：续测入口使用一次即时只读查找，不执行 30 秒等待。
    function runExtraRewardAndFree(waitForExtra) {
        try {
            if (waitForExtra === true) {
                logStep("「适龄提示」已消失，开始最多 30 秒只读等待并查找「获得额外奖励」");
            } else {
                logStep("从当前放置奖励弹窗续测 G2→G3：不启动游戏、不执行 G1、不等待适龄提示、不做 G2 30 秒等待");
            }

            let extraState = waitForExtra === true ? findExtraRewardWithWait() : findExtraRewardOnce();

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

            sleep(afterClickShotMs);
            let extraAfterImg = takeShot();
            saveShot(extraAfterImg, "extra-reward-after-2s");
            let extraAfterObs = observeOcrCrop(extraAfterImg, EXTRA_OCR_POST_REGION, "extra-reward-after-2s");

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

            logStep("步骤 G3: 查找并确认「免费」按钮");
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

            // Phase 3.4.75: G3 点击成功后仅做有限时长多帧只读观察（最多 30 秒，含首次 2 秒等待）。
            // 首次 2 秒后观察第 1 帧；未确认则每隔 1 秒取一张全新截图；观察阶段不产生任何输入。
            let freePostObserveStartMs = new Date().getTime();
            let freePostObserveDeadlineMs = freePostObserveStartMs + FREE_POST_OBSERVE_MAX_MS;
            let firstObserveSecond = Math.floor(afterClickShotMs / 1000);
            let maxFreePostObservationFrames = Math.floor((FREE_POST_OBSERVE_MAX_MS - afterClickShotMs) / FREE_POST_OBSERVE_INTERVAL_MS) + 1;
            if (maxFreePostObservationFrames < 1) {
                maxFreePostObservationFrames = 1;
            }

            flowResult.businessState.freePostObservationFrames = [];
            flowResult.businessState.freePostObservationCount = 0;
            flowResult.businessState.freePostObservationStopReason = null;
            flowResult.businessState.freePostObservationElapsedMs = 0;

            let freePostObservationSeq = 0;
            let freePostObservationStopReason = null;
            let freePostReceivedRewardText = false;
            let freePostCurrencyTexts = [];
            let freePostConfirmed = false;

            sleep(afterClickShotMs);

            while (true) {
                let nowBeforeShotMs = new Date().getTime();
                if (freePostObservationSeq > 0 && nowBeforeShotMs > freePostObserveDeadlineMs) {
                    freePostObservationStopReason = "WINDOW_TIMEOUT_30S";
                    break;
                }

                freePostObservationSeq++;
                let freeAfterImg = takeShot();
                let frameCapturedAtMs = new Date().getTime();
                let frameElapsedMs = frameCapturedAtMs - freePostObserveStartMs;
                let elapsedSecond = Math.floor(frameElapsedMs / 1000);
                let scheduledSecond = firstObserveSecond + freePostObservationSeq - 1;
                if (elapsedSecond < scheduledSecond) {
                    elapsedSecond = scheduledSecond;
                }
                let frameLabel = "free-after-" + elapsedSecond + "s";
                let framePath = evidenceDir + "/" + frameLabel + ".png";
                let frameSaveResult = saveShot(freeAfterImg, frameLabel);
                let freeAfterObs = observeOcrCrop(freeAfterImg, FREE_OCR_POST_REGION, frameLabel);

                let frameReceivedRewardText = false;
                let frameCurrencyTexts = [];
                for (let i = 0; i < freeAfterObs.texts.length; i++) {
                    let t = String(freeAfterObs.texts[i]).trim();
                    if (t === "收到了奖励") {
                        frameReceivedRewardText = true;
                        freePostReceivedRewardText = true;
                    }
                    if (/^[0-9.]+[AB]$/.test(t)) {
                        frameCurrencyTexts.push(t);
                        if (freePostCurrencyTexts.indexOf(t) < 0) {
                            freePostCurrencyTexts.push(t);
                        }
                    }
                }

                flowResult.businessState.freePostObservationFrames.push({
                    seq: freePostObservationSeq,
                    elapsedMs: frameElapsedMs,
                    screenshotLabel: frameLabel,
                    screenshotPath: framePath,
                    screenshotSaved: frameSaveResult === true ? true : (frameSaveResult === false ? false : null),
                    ocrRawTexts: freeAfterObs.texts.slice(),
                    ocrCurrencyTexts: frameCurrencyTexts,
                    ocrDetectError: freeAfterObs.detectError != null ? String(freeAfterObs.detectError) : null,
                    ocrReleaseErrors: freeAfterObs.releaseErrors.slice(),
                    receivedRewardText: frameReceivedRewardText
                });

                logStep("免费点击后第 " + freePostObservationSeq + " 帧只读观察: elapsed=" + frameElapsedMs +
                    "ms label=" + frameLabel + " 收到了奖励=" + frameReceivedRewardText);

                if (freeAfterObs.detectError != null) {
                    freePostObservationStopReason = "OCR_DETECT_ERROR";
                    break;
                }
                if (freeAfterObs.releaseErrors.length > 0) {
                    freePostObservationStopReason = "OCR_RELEASE_ERROR";
                    break;
                }
                if (frameReceivedRewardText === true) {
                    freePostObservationStopReason = "CONFIRMED";
                    freePostConfirmed = true;
                    break;
                }

                let nowAfterObsMs = new Date().getTime();
                if (freePostObservationSeq >= maxFreePostObservationFrames || nowAfterObsMs >= freePostObserveDeadlineMs) {
                    freePostObservationStopReason = "WINDOW_TIMEOUT_30S";
                    break;
                }

                let remainingMs = freePostObserveDeadlineMs - nowAfterObsMs;
                let waitMs = remainingMs < FREE_POST_OBSERVE_INTERVAL_MS ? remainingMs : FREE_POST_OBSERVE_INTERVAL_MS;
                sleep(waitMs);
            }

            let freePostObservationElapsedMs = new Date().getTime() - freePostObserveStartMs;
            flowResult.businessState.freePostObservationCount = freePostObservationSeq;
            flowResult.businessState.freePostObservationStopReason = freePostObservationStopReason;
            flowResult.businessState.freePostObservationElapsedMs = freePostObservationElapsedMs;
            flowResult.businessState.freePostRewardConfirmed = freePostConfirmed;
            flowResult.businessState.freePostReceivedRewardText = freePostReceivedRewardText;
            flowResult.businessState.freePostCurrencyTexts = freePostCurrencyTexts;
            flowResult.businessState.requiresManualReview = freePostConfirmed !== true;

            if (freePostConfirmed === true) {
                flowResult.status = "FLOW_SUCCESS";
                logStep("免费点击后第 " + freePostObservationSeq + " 帧精确确认「收到了奖励」，观察耗时 " + freePostObservationElapsedMs + "ms");
            } else {
                flowResult.status = "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW";
                logStep("免费点击后 " + freePostObservationElapsedMs + "ms 内共观察 " + freePostObservationSeq +
                    " 帧仍未确认「收到了奖励」或观察异常（" + freePostObservationStopReason + "），标记待人工复核");
            }

            return flowResult.status;
        } catch (eFlow) {
            logError("流程未捕获异常", eFlow);
            if (isGateError(eFlow)) {
                flowResult.counts.clicksBlockedByGate++;
                flowResult.status = "SAFETY_GATE_BLOCKED";
            } else {
                flowResult.status = "MAIN_ERROR";
            }
            return flowResult.status;
        }
    }

    return {
        takeShot: takeShot,
        validateScreenshotSize: validateScreenshotSize,
        writeResultFile: writeResultFile,
        saveShot: saveShot,
        observeOcrCrop: observeOcrCrop,
        gateButtonByFreshImage: gateButtonByFreshImage,
        controlledClick: controlledClick,
        findExtraRewardWithWait: findExtraRewardWithWait,
        findExtraRewardOnce: findExtraRewardOnce,
        findFreeWithRetries: findFreeWithRetries,
        runExtraRewardAndFree: runExtraRewardAndFree,
        isGateError: isGateError
    };
}

module.exports = {
    create: createFlowCore
};
