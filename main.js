/**
 * main.js
 * Bot.js 第一代 Rhino
 * Phase 3.3：启动游戏 → 点击「进入游戏」→ 等待 5000ms → 裁剪 OCR → 条件点击奖励按钮
 */

let dir = engines.myEngine().cwd();

let OCR_REGION = [290, 290, 140, 50];
let OCR_KEYWORDS = ["放置", "奖励"];
let OCR_WAIT_MS = 5000;
let ENTER_THRESHOLD_OVERRIDE = 50;

// 用户提供的两组原始 Helper 数据：颜色、偏移点、region、原始 threshold 全部保持原样。
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let REWARD_HELPER = '"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}';

function stringifySafe(value) {
    try {
        if (value === undefined) {
            return "undefined";
        }
        return JSON.stringify(value);
    } catch (e) {
        return String(value);
    }
}

function runMain() {
    log("================================");
    log("Bot.js Color Scaffold");
    log("Phase 3.3 - Enter Game -> OCR -> Reward Button");
    log("[MAIN] 工作目录: " + dir);

    // 1. 截图权限：调用 auto.js 自动授权
    let autoGrant = require("auto.js");
    if (typeof autoGrant !== "function") {
        log("[MAIN] ERROR: auto.js 没有导出函数");
        return "AUTO_AUTH_FAILED";
    }

    let granted;

    try {
        granted = autoGrant();
    } catch (eAuto) {
        log("[MAIN] ERROR: 截图权限申请异常: " + eAuto);
        return "AUTO_AUTH_FAILED";
    }

    if (granted !== true) {
        log("[MAIN] ERROR: 截图权限申请失败，流程停止");
        return "AUTO_AUTH_FAILED";
    }

    log("[MAIN] 截图权限已获得");
    sleep(500);

    // 2. 调用 app.js 启动游戏（应用名称优先，包名降级）
    let launchGame = require("app.js");
    if (typeof launchGame !== "function") {
        log("[MAIN] ERROR: app.js 没有导出函数");
        return "LAUNCH_FAILED";
    }

    let launchResult;

    try {
        launchResult = launchGame();
    } catch (eLaunch) {
        log("[MAIN] ERROR: 启动游戏异常: " + eLaunch);
        return "LAUNCH_FAILED";
    }

    log("[MAIN] launchResult: " + stringifySafe(launchResult));

    if (!launchResult || launchResult.success !== true) {
        log("[MAIN] ERROR: 应用启动失败，流程停止");
        return "LAUNCH_FAILED";
    }

    // 3. 按 app.js 返回的 waitMs 等待游戏加载（不在 main.js 写死启动等待时间）
    log("[MAIN] 等待游戏加载 " + launchResult.waitMs + " 毫秒（来自 app.js）");
    sleep(launchResult.waitMs);

    // 4. 检查游戏前台包名
    let finalPackage = currentPackage();
    let finalActivity = "";

    try {
        finalActivity = currentActivity();
    } catch (eActivity) {
        log("[MAIN] ERROR: 读取当前 Activity 异常: " + eActivity);
    }

    log("[MAIN] Final package: " + finalPackage);
    log("[MAIN] Final activity: " + finalActivity);

    if (finalPackage !== launchResult.packageName) {
        log("[MAIN] ERROR: 前台包名与启动结果不一致，流程停止");
        return "PACKAGE_MISMATCH";
    }

    // 5. 步骤 A：截图，查找并点击「进入游戏」（原始 Helper 的 threshold 26 仅通过 options 覆盖为 50）
    let buttonTools = require("button.js");

    if (buttonTools == null || typeof buttonTools.click !== "function") {
        log("[MAIN] ERROR: button.js 未导出 click");
        return "ENTER_BUTTON_CLICK_FAILED";
    }

    let beforeImage;

    try {
        beforeImage = captureScreen();
    } catch (eBeforeCapture) {
        log("[MAIN] ERROR: 点击「进入游戏」前截图异常: " + eBeforeCapture);
        return "ENTER_BUTTON_NOT_FOUND";
    }

    if (beforeImage == null) {
        log("[MAIN] ERROR: 点击「进入游戏」前截图为空");
        return "ENTER_BUTTON_NOT_FOUND";
    }

    let enterResult;

    try {
        enterResult = buttonTools.click(beforeImage, ENTER_GAME_HELPER, { threshold: ENTER_THRESHOLD_OVERRIDE });
    } catch (eEnter) {
        log("[MAIN] ERROR: 查找/点击「进入游戏」异常: " + eEnter);
        return "ENTER_BUTTON_CLICK_FAILED";
    }

    log("[MAIN] 进入游戏按钮结果: " + stringifySafe(enterResult));

    if (enterResult == null || enterResult.found !== true) {
        log("[MAIN] 未找到「进入游戏」按钮，流程停止（不继续 OCR）");
        return "ENTER_BUTTON_NOT_FOUND";
    }

    if (enterResult.clicked !== true) {
        log("[MAIN] 「进入游戏」按钮点击失败，流程停止（不继续 OCR）");
        return "ENTER_BUTTON_CLICK_FAILED";
    }

    // 6. 步骤 B：点击后固定等待 5000ms，不重试、不循环
    log("[MAIN] 「进入游戏」已点击，等待 " + OCR_WAIT_MS + " 毫秒后进行 OCR 判断");
    sleep(OCR_WAIT_MS);

    // 7. 步骤 C：重新截图、裁剪 [290, 290, 140, 50]、MLKitOCR 识别
    let afterImage;

    try {
        afterImage = captureScreen();
    } catch (eAfterCapture) {
        log("[MAIN] ERROR: OCR 前重新截图异常: " + eAfterCapture);
        return "OCR_FAILED";
    }

    if (afterImage == null) {
        log("[MAIN] ERROR: OCR 前重新截图为空");
        return "OCR_FAILED";
    }

    let crop = null;
    let ocrSession = null;
    let ocrFailed = false;
    let keywordHit = false;

    try {
        log("[MAIN] OCR 裁剪区域: [" + OCR_REGION.join(", ") + "]");
        crop = images.clip(afterImage, OCR_REGION[0], OCR_REGION[1], OCR_REGION[2], OCR_REGION[3]);

        if (crop == null) {
            throw new Error("images.clip 返回空");
        }

        let ocrTools = require("ocr.js");

        if (ocrTools == null || typeof ocrTools.create !== "function") {
            throw new Error("ocr.js 未导出 create");
        }

        ocrSession = ocrTools.create();
        let ocrResults = ocrSession.detect(crop);

        if (!Array.isArray(ocrResults)) {
            throw new Error("OCR 返回不是数组");
        }

        log("[MAIN] OCR 返回项数: " + ocrResults.length);

        for (let i = 0; i < ocrResults.length; i++) {
            let item = ocrResults[i];
            let text = "";
            let confidence = null;

            if (item != null) {
                if (item.text != null) {
                    text = String(item.text);
                }
                if (item.confidence != null) {
                    confidence = item.confidence;
                }
            }

            log("[MAIN] OCR[" + i + "] text=" + text + ", confidence=" + confidence);

            for (let k = 0; k < OCR_KEYWORDS.length; k++) {
                if (text.indexOf(OCR_KEYWORDS[k]) >= 0) {
                    keywordHit = true;
                    log("[MAIN] OCR 命中关键字: " + OCR_KEYWORDS[k] + "（第 " + (i + 1) + " 项）");
                }
            }
        }
    } catch (eOcr) {
        ocrFailed = true;
        log("[MAIN] ERROR: OCR 阶段失败: " + eOcr);
    } finally {
        if (crop != null) {
            try {
                crop.recycle();
                log("[MAIN] 已释放 OCR 裁剪图片");
            } catch (eCrop) {
                log("[MAIN] ERROR: 释放裁剪图片失败: " + eCrop);
            }
            crop = null;
        }

        if (ocrSession != null) {
            try {
                ocrSession.release();
                log("[MAIN] 已释放 OCR 会话");
            } catch (eRelease) {
                log("[MAIN] ERROR: 释放 OCR 会话失败: " + eRelease);
            }
            ocrSession = null;
        }
    }

    if (ocrFailed) {
        log("[MAIN] OCR 识别失败，流程停止");
        return "OCR_FAILED";
    }

    if (!keywordHit) {
        log("[MAIN] OCR 未命中「放置」或「奖励」，不点击奖励按钮");
        return "OCR_KEYWORD_NOT_FOUND";
    }

    // 8. 步骤 D：OCR 命中后才查找并点击第二组按钮（使用原始 Helper，默认 threshold 26）
    let rewardResult;

    try {
        rewardResult = buttonTools.click(afterImage, REWARD_HELPER);
    } catch (eReward) {
        log("[MAIN] ERROR: 查找/点击奖励按钮异常: " + eReward);
        return "REWARD_BUTTON_CLICK_FAILED";
    }

    log("[MAIN] 奖励按钮结果: " + stringifySafe(rewardResult));

    if (rewardResult == null || rewardResult.found !== true) {
        log("[MAIN] 未找到奖励按钮，不点击");
        return "REWARD_BUTTON_NOT_FOUND";
    }

    if (rewardResult.clicked !== true) {
        log("[MAIN] 奖励按钮点击失败");
        return "REWARD_BUTTON_CLICK_FAILED";
    }

    log("[MAIN] 进入游戏、OCR 判断与奖励按钮点击全部完成");
    return "FLOW_SUCCESS";
}

let mainStatus = "MAIN_ERROR";

try {
    mainStatus = runMain();
} catch (eMain) {
    log("[MAIN] ERROR: 未捕获异常: " + eMain);
    mainStatus = "MAIN_ERROR";
}

log("[MAIN] STATUS: " + mainStatus);
log("================================");
