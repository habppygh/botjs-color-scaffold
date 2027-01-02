/**
 * main.js
 * Bot.js 第一代 Rhino
 * Phase 3.4.28.8：进入游戏按钮单次点击安全门禁 G0–G9 生产代码实现（仅静态实现阶段，禁止设备测试与真实游戏点击）
 *
 * 硬边界：
 * - 恢复并保持已验证的五点 Helper、region [240,870,240,110] 与原始 threshold 26，不传 options 覆盖；
 * - 找色只调用按钮封装的只读定位入口，进入游戏路径禁止调用按钮封装的组合点击入口；
 * - 点击前必须同时通过截图权限/尺寸、五点找色、单条精确 OCR「进入游戏」、bounds 局部/屏幕几何、资源释放和点击前包名门禁；
 * - 整次 runMain() 只有唯一一处真实点击调用点，不重试、不补点、不循环点击；
 * - 删除奖励按钮 Helper 与奖励 OCR/奖励点击路径；点击后只读观察一次并结束。
 */

let dir = engines.myEngine().cwd();

let TARGET_PACKAGE = "com.ninestudio.qycs.cn";

// 已验证五点 Helper 原文：不得修改颜色、偏移点、region 或 threshold。
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}';

// OCR 裁剪固定区域 [x, y, width, height]，对应屏幕 [260,890,460,966]。
let OCR_CROP_REGION = [260, 890, 200, 76];
let OCR_TARGET_TEXT = "进入游戏";

// 已验证按钮内区（屏幕 xyxy）：仅用于几何确认，不是 Helper region。
let BUTTON_INNER_LEFT = 256;
let BUTTON_INNER_TOP = 887;
let BUTTON_INNER_RIGHT = 464;
let BUTTON_INNER_BOTTOM = 964;

let EXPECTED_SCREEN_WIDTH = 720;
let EXPECTED_SCREEN_HEIGHT = 1280;
let CLICK_POST_WAIT_MS = 5000;

// Phase 3.4.28.9：默认无点击预检安全锁（必须保持 true；本阶段禁止改为允许点击状态）
let PREFLIGHT_ONLY = true;
let PREFLIGHT_MODE_NAME = "PREFLIGHT_ONLY";
let REAL_CLICK_ONCE_AUTHORIZED = false;
let lastStructuredPreflightResult = null;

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

function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
}

function isFiniteInteger(value) {
    return isFiniteNumber(value) && Math.floor(value) === value;
}

function numbersEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
        return false;
    }

    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }

    return true;
}

function validateStaticConfig(imageTools, buttonTools, ocrTools, inputTools, launchGame) {
    if (typeof launchGame !== "function") {
        return "app.js 未导出可调用函数";
    }

    if (imageTools == null ||
        typeof imageTools.ensureScreenCapture !== "function" ||
        typeof imageTools.captureScreenOnce !== "function" ||
        typeof imageTools.parseHelperFormat !== "function") {
        return "image.js 缺少 ensureScreenCapture/captureScreenOnce/parseHelperFormat";
    }

    if (buttonTools == null || typeof buttonTools.find !== "function") {
        return "button.js 缺少 find()";
    }

    if (ocrTools == null || typeof ocrTools.create !== "function") {
        return "ocr.js 缺少 create()";
    }

    if (typeof inputTools !== "function") {
        return "input.js 未导出函数";
    }

    if (PREFLIGHT_ONLY !== true || PREFLIGHT_MODE_NAME !== "PREFLIGHT_ONLY") {
        return "无点击预检安全锁配置非法：默认必须 PREFLIGHT_ONLY=true";
    }

    if (typeof REAL_CLICK_ONCE_AUTHORIZED !== "boolean") {
        return "一次性真实点击授权开关配置非法：必须是布尔值";
    }

    let parsed;

    try {
        parsed = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
    } catch (eParse) {
        return "五点 Helper 解析失败: " + eParse;
    }

    if (parsed == null || typeof parsed !== "object") {
        return "五点 Helper 解析结果不是对象";
    }

    if (parsed.firstColor !== "#55b335") {
        return "Helper 基准色不是 #55b335: " + parsed.firstColor;
    }

    let expectedColors = [
        [2, -27, "#92dd48"],
        [-87, -32, "#caf069"],
        [88, 22, "#8fcf48"],
        [-80, 36, "#127410"],
        [49, 0, "#51ab32"]
    ];

    if (!Array.isArray(parsed.colors) || parsed.colors.length !== 5) {
        return "Helper 偏移点数量不是 5";
    }

    for (let i = 0; i < expectedColors.length; i++) {
        let actual = parsed.colors[i];
        let expected = expectedColors[i];

        if (!Array.isArray(actual) || actual.length !== 3 ||
            actual[0] !== expected[0] || actual[1] !== expected[1] || actual[2] !== expected[2]) {
            return "Helper 第 " + (i + 1) + " 个偏移点与已验证数据不一致";
        }
    }

    if (!numbersEqual(parsed.region, [240, 870, 240, 110])) {
        return "Helper region 不是 [240,870,240,110]: " + stringifySafe(parsed.region);
    }

    if (parsed.threshold !== 26) {
        return "Helper 原始 threshold 不是 26: " + parsed.threshold;
    }

    if (!numbersEqual(OCR_CROP_REGION, [260, 890, 200, 76])) {
        return "OCR 裁剪区域不是 [260,890,200,76]";
    }

    if (OCR_TARGET_TEXT !== "进入游戏") {
        return "OCR 目标文本不是 进入游戏";
    }

    if (BUTTON_INNER_LEFT !== 256 || BUTTON_INNER_TOP !== 887 ||
        BUTTON_INNER_RIGHT !== 464 || BUTTON_INNER_BOTTOM !== 964) {
        return "按钮内区常量不一致";
    }

    if (EXPECTED_SCREEN_WIDTH !== 720 || EXPECTED_SCREEN_HEIGHT !== 1280) {
        return "期望屏幕尺寸常量不一致";
    }

    if (CLICK_POST_WAIT_MS !== 5000) {
        return "点击后等待时间不是 5000ms";
    }

    return "";
}

function readCurrentPackageSafe() {
    try {
        let pkg = currentPackage();
        return {
            ok: true,
            packageName: pkg,
            error: null
        };
    } catch (ePkg) {
        return {
            ok: false,
            packageName: null,
            error: ePkg
        };
    }
}

function readCurrentActivitySafe() {
    try {
        return String(currentActivity());
    } catch (eAct) {
        return "<currentActivity_error: " + eAct + ">";
    }
}

function validateButtonPoint(result) {
    if (result == null || result.found !== true) {
        return {
            ok: false,
            status: "STOPPED_NO_CLICK_COLOR_NOT_FOUND",
            reason: "未找到按钮或结果为空"
        };
    }

    if (result.clicked !== false) {
        return {
            ok: false,
            status: "STOPPED_NO_CLICK_COLOR_ERROR",
            reason: "find 结果 clicked 不是 false"
        };
    }

    let x = result.x;
    let y = result.y;

    if (!isFiniteInteger(x) || !isFiniteInteger(y)) {
        return {
            ok: false,
            status: "STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON",
            reason: "找色坐标不是有限整数: (" + x + ", " + y + ")"
        };
    }

    if (x < 0 || x >= EXPECTED_SCREEN_WIDTH || y < 0 || y >= EXPECTED_SCREEN_HEIGHT) {
        return {
            ok: false,
            status: "STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON",
            reason: "找色坐标超出屏幕范围: (" + x + ", " + y + ")"
        };
    }

    if (x < BUTTON_INNER_LEFT || x > BUTTON_INNER_RIGHT ||
        y < BUTTON_INNER_TOP || y > BUTTON_INNER_BOTTOM) {
        return {
            ok: false,
            status: "STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON",
            reason: "找色坐标不在按钮内区: (" + x + ", " + y + ")"
        };
    }

    return {
        ok: true,
        status: "",
        reason: ""
    };
}

function readBoundsLocal(bounds) {
    if (bounds == null || typeof bounds !== "object") {
        return {
            ok: false,
            error: "bounds 不是对象",
            left: null,
            top: null,
            right: null,
            bottom: null
        };
    }

    let left = null;
    let top = null;
    let right = null;
    let bottom = null;

    try {
        left = bounds.left;
        top = bounds.top;
        right = bounds.right;
        bottom = bounds.bottom;
    } catch (eBounds) {
        return {
            ok: false,
            error: "bounds 属性读取异常: " + eBounds,
            left: null,
            top: null,
            right: null,
            bottom: null
        };
    }

    if (!isFiniteNumber(left) || !isFiniteNumber(top) ||
        !isFiniteNumber(right) || !isFiniteNumber(bottom)) {
        return {
            ok: false,
            error: "bounds 字段不是有限数值",
            left: left,
            top: top,
            right: right,
            bottom: bottom
        };
    }

    if (left < 0 || top < 0 || right > OCR_CROP_REGION[2] || bottom > OCR_CROP_REGION[3]) {
        return {
            ok: false,
            error: "bounds 局部坐标超出裁剪范围",
            left: left,
            top: top,
            right: right,
            bottom: bottom
        };
    }

    if (!(right > left) || !(bottom > top)) {
        return {
            ok: false,
            error: "bounds 局部宽高不正",
            left: left,
            top: top,
            right: right,
            bottom: bottom
        };
    }

    return {
        ok: true,
        error: "",
        left: left,
        top: top,
        right: right,
        bottom: bottom
    };
}

function validateBoundsScreen(boundsLocal) {
    let screenLeft = OCR_CROP_REGION[0] + boundsLocal.left;
    let screenTop = OCR_CROP_REGION[1] + boundsLocal.top;
    let screenRight = OCR_CROP_REGION[0] + boundsLocal.right;
    let screenBottom = OCR_CROP_REGION[1] + boundsLocal.bottom;

    if (!(screenRight > screenLeft) || !(screenBottom > screenTop)) {
        return {
            ok: false,
            left: screenLeft,
            top: screenTop,
            right: screenRight,
            bottom: screenBottom,
            error: "屏幕 bounds 宽高不正"
        };
    }

    if (screenLeft < BUTTON_INNER_LEFT || screenTop < BUTTON_INNER_TOP ||
        screenRight > BUTTON_INNER_RIGHT || screenBottom > BUTTON_INNER_BOTTOM) {
        return {
            ok: false,
            left: screenLeft,
            top: screenTop,
            right: screenRight,
            bottom: screenBottom,
            error: "屏幕 bounds 超出按钮内区"
        };
    }

    return {
        ok: true,
        left: screenLeft,
        top: screenTop,
        right: screenRight,
        bottom: screenBottom,
        error: ""
    };
}

function evaluateOcrResults(ocrResults) {
    let evaluation = {
        status: "STOPPED_NO_CLICK_OCR_ERROR",
        passed: false,
        resultCount: 0,
        exactMatchCount: 0,
        targetIndex: null,
        targetText: "",
        confidence: null,
        boundsLocal: null,
        boundsScreen: null,
        reason: ""
    };

    if (!Array.isArray(ocrResults)) {
        evaluation.reason = "OCR 返回不是数组";
        return evaluation;
    }

    evaluation.resultCount = ocrResults.length;

    let invalidItem = false;
    let targetItem = null;
    let targetIndex = null;

    for (let i = 0; i < ocrResults.length; i++) {
        let item = ocrResults[i];
        let textValue = null;
        let confidenceValue = null;
        let boundsSummary = null;

        if (item == null || typeof item !== "object") {
            log("[MAIN] OCR[" + i + "] 非对象结果: " + stringifySafe(item));
            invalidItem = true;
            continue;
        }

        try {
            textValue = item.text;
        } catch (eTextRead) {
            log("[MAIN] OCR[" + i + "] 读取 text 异常: " + eTextRead);
            invalidItem = true;
            continue;
        }

        try {
            confidenceValue = item.confidence;
        } catch (eConfRead) {
            log("[MAIN] OCR[" + i + "] 读取 confidence 异常: " + eConfRead);
            invalidItem = true;
            continue;
        }

        if (item.bounds != null) {
            boundsSummary = readBoundsLocal(item.bounds);
        }

        log("[MAIN] OCR[" + i + "] text=" + stringifySafe(textValue) +
            ", confidence=" + stringifySafe(confidenceValue) +
            ", boundsLocal=" + stringifySafe(boundsSummary));

        if (typeof textValue === "string" && textValue === OCR_TARGET_TEXT) {
            evaluation.exactMatchCount = evaluation.exactMatchCount + 1;
            targetItem = item;
            targetIndex = i;
            evaluation.targetText = textValue;
            evaluation.confidence = confidenceValue;
        }
    }

    if (invalidItem) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_ERROR";
        evaluation.reason = "OCR 结果中存在非法项";
        return evaluation;
    }

    if (evaluation.exactMatchCount === 0) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_TARGET_NOT_FOUND";
        evaluation.reason = "OCR 未识别出恰好一条完整「进入游戏」";
        return evaluation;
    }

    if (evaluation.exactMatchCount > 1) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_AMBIGUOUS";
        evaluation.reason = "OCR 精确命中「进入游戏」多于一条";
        return evaluation;
    }

    evaluation.targetIndex = targetIndex;

    if (targetItem == null) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_ERROR";
        evaluation.reason = "目标 OCR 项为空";
        return evaluation;
    }

    let boundsLocal = readBoundsLocal(targetItem.bounds);

    evaluation.boundsLocal = {
        left: boundsLocal.left,
        top: boundsLocal.top,
        right: boundsLocal.right,
        bottom: boundsLocal.bottom
    };

    if (!boundsLocal.ok) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_BOUNDS_OUTSIDE_BUTTON";
        evaluation.reason = boundsLocal.error;
        return evaluation;
    }

    let boundsScreen = validateBoundsScreen(boundsLocal);

    evaluation.boundsScreen = {
        left: boundsScreen.left,
        top: boundsScreen.top,
        right: boundsScreen.right,
        bottom: boundsScreen.bottom
    };

    if (!boundsScreen.ok) {
        evaluation.status = "STOPPED_NO_CLICK_OCR_BOUNDS_OUTSIDE_BUTTON";
        evaluation.reason = boundsScreen.error;
        return evaluation;
    }

    evaluation.status = "OCR_GATE_PASSED";
    evaluation.passed = true;
    evaluation.reason = "单条精确文本与按钮内区几何校验通过";
    return evaluation;
}

function runMain() {
    log("================================");
    log("Bot.js Color Scaffold");
    log("Phase 3.4.28.9 - Single Click Safety Gate (Preflight Lock Static Implementation)");
    log("[MAIN] 工作目录: " + dir);

    let gateStatus = {
        G0: false,
        G1: false,
        G2: false,
        G3: false,
        G4: false,
        G5: false,
        G6: false,
        G7: false
    };

    let imageTools = null;
    let buttonTools = null;
    let ocrTools = null;
    let inputTools = null;
    let launchGame = null;

    // G0：静态配置与模块完整性校验（只读加载现有生产模块）
    try {
        imageTools = require("image.js");
        buttonTools = require("button.js");
        ocrTools = require("ocr.js");
        inputTools = require("input.js");
        launchGame = require("app.js");
    } catch (eRequire) {
        log("[MAIN] ERROR: G0 加载生产模块异常: " + eRequire);
        return "STOPPED_NO_CLICK_CONFIG_INVALID";
    }

    let configError = validateStaticConfig(imageTools, buttonTools, ocrTools, inputTools, launchGame);

    if (configError !== "") {
        log("[MAIN] ERROR: G0 静态配置校验失败: " + configError);
        return "STOPPED_NO_CLICK_CONFIG_INVALID";
    }

    log("[MAIN] G0 静态配置校验通过: 5 点 Helper、region=[240,870,240,110]、threshold=26、OCR=[260,890,200,76]、目标文本=进入游戏、PREFLIGHT_ONLY=true");
    gateStatus.G0 = true;

    // 启动游戏（沿用 app.js，等待时间来自 launchResult.waitMs）
    let launchResult;

    try {
        launchResult = launchGame();
    } catch (eLaunch) {
        log("[MAIN] ERROR: 启动游戏异常: " + eLaunch);
        return "LAUNCH_FAILED";
    }

    log("[MAIN] launchResult: " + stringifySafe(launchResult));

    if (!launchResult || launchResult.success !== true || launchResult.packageName !== TARGET_PACKAGE) {
        log("[MAIN] ERROR: 应用启动失败或启动包名不是目标包名，流程停止");
        return "LAUNCH_FAILED";
    }

    log("[MAIN] 等待游戏加载 " + launchResult.waitMs + " 毫秒（来自 app.js）");
    sleep(launchResult.waitMs);

    // G1：首次前台包名门禁（currentActivity 仅诊断）
    let g1Package = readCurrentPackageSafe();
    let g1Activity = readCurrentActivitySafe();

    log("[MAIN] G1 package=" + stringifySafe(g1Package.packageName) +
        ", activity=" + g1Activity +
        ", packageError=" + stringifySafe(g1Package.error != null ? String(g1Package.error) : null));

    if (!g1Package.ok || g1Package.packageName !== TARGET_PACKAGE) {
        log("[MAIN] ERROR: G1 首次前台包名门禁失败");
        return "STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR";
    }

    gateStatus.G1 = true;

    // G2：沿用已验证的 image.js 统一截图权限门禁，调用恰好 1 次
    let authAllowed = false;

    try {
        authAllowed = imageTools.ensureScreenCapture();
    } catch (eAuth) {
        log("[MAIN] ERROR: G2 截图权限门禁异常: " + eAuth);
        return "STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED";
    }

    log("[MAIN] G2 ensureScreenCapture 返回: " + stringifySafe(authAllowed));

    if (authAllowed !== true) {
        log("[MAIN] ERROR: G2 截图权限门禁未通过，流程停止（不再申请授权、不截图、不点击）");
        return "STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED";
    }

    let g2Package = readCurrentPackageSafe();

    log("[MAIN] G2 授权后包名复核 package=" + stringifySafe(g2Package.packageName) +
        ", packageError=" + stringifySafe(g2Package.error != null ? String(g2Package.error) : null));

    if (!g2Package.ok || g2Package.packageName !== TARGET_PACKAGE) {
        log("[MAIN] ERROR: G2 授权后前台包名复核失败，流程停止");
        return "STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED";
    }

    gateStatus.G2 = true;

    // G3：新鲜截图恰好 1 次（captureScreenOnce 只调用 captureScreen，不重复权限门禁）
    let beforeImage = null;

    try {
        beforeImage = imageTools.captureScreenOnce();
    } catch (eCapture) {
        log("[MAIN] ERROR: G3 截图异常: " + eCapture);
        return "STOPPED_NO_CLICK_CAPTURE_FAILED";
    }

    if (beforeImage == null) {
        log("[MAIN] ERROR: G3 截图为空，流程停止");
        return "STOPPED_NO_CLICK_CAPTURE_FAILED";
    }

    let imageWidth = null;
    let imageHeight = null;

    try {
        if (typeof beforeImage.getWidth !== "function" || typeof beforeImage.getHeight !== "function") {
            throw new Error("截图对象缺少 getWidth/getHeight");
        }
        imageWidth = beforeImage.getWidth();
        imageHeight = beforeImage.getHeight();
    } catch (eSize) {
        log("[MAIN] ERROR: G3 读取截图尺寸异常: " + eSize);
        return "STOPPED_NO_CLICK_CAPTURE_FAILED";
    }

    log("[MAIN] G3 截图尺寸: " + stringifySafe(imageWidth) + "x" + stringifySafe(imageHeight));

    if (imageWidth !== EXPECTED_SCREEN_WIDTH || imageHeight !== EXPECTED_SCREEN_HEIGHT) {
        log("[MAIN] ERROR: G3 截图尺寸不符合预期 720x1280，流程停止");
        return "STOPPED_NO_CLICK_CAPTURE_FAILED";
    }

    gateStatus.G3 = true;

    // G4：只查找按钮，不点击；不传 options，保留原始 threshold 26
    let enterResult = null;
    let findError = null;

    try {
        enterResult = buttonTools.find(beforeImage, ENTER_GAME_HELPER);
    } catch (eFind) {
        findError = eFind;
    }

    log("[MAIN] G4 找色结果: " + stringifySafe(enterResult) +
        ", findError=" + stringifySafe(findError != null ? String(findError) : null));

    if (findError != null) {
        log("[MAIN] ERROR: G4 找色异常，不进入 OCR、不点击");
        return "STOPPED_NO_CLICK_COLOR_ERROR";
    }

    let pointCheck = validateButtonPoint(enterResult);

    if (!pointCheck.ok) {
        log("[MAIN] ERROR: G4 按钮定位门禁失败: " + pointCheck.reason + " -> " + pointCheck.status);
        return pointCheck.status;
    }

    let clickX = enterResult.x;
    let clickY = enterResult.y;
    gateStatus.G4 = true;

    log("[MAIN] G4 按钮定位通过: clickX=" + clickX + ", clickY=" + clickY);

    // G5 + G6：固定裁剪一次、OCR 一次、精确文本与 bounds 几何校验，finally 释放资源
    let crop = null;
    let ocrSession = null;
    let ocrGatePassed = false;
    let ocrStatus = "STOPPED_NO_CLICK_OCR_ERROR";
    let ocrEvaluation = null;
    let releaseErrors = [];
    let cropRecycleStatus = "NOT_ATTEMPTED";
    let ocrSessionReleaseStatus = "NOT_ATTEMPTED";

    try {
        try {
            crop = images.clip(beforeImage, OCR_CROP_REGION[0], OCR_CROP_REGION[1], OCR_CROP_REGION[2], OCR_CROP_REGION[3]);
        } catch (eClip) {
            log("[MAIN] ERROR: G5 images.clip 异常: " + eClip);
            ocrStatus = "STOPPED_NO_CLICK_CROP_FAILED";
        }

        if (crop == null) {
            if (ocrStatus === "STOPPED_NO_CLICK_OCR_ERROR") {
                log("[MAIN] ERROR: G5 images.clip 返回空");
                ocrStatus = "STOPPED_NO_CLICK_CROP_FAILED";
            }
        } else {
            try {
                ocrSession = ocrTools.create();
            } catch (eOcrCreate) {
                log("[MAIN] ERROR: G5 OCR 会话创建异常: " + eOcrCreate);
                ocrStatus = "STOPPED_NO_CLICK_OCR_ERROR";
            }

            if (ocrSession == null || typeof ocrSession.detect !== "function") {
                log("[MAIN] ERROR: G5 OCR 会话不可用");
                ocrStatus = "STOPPED_NO_CLICK_OCR_ERROR";
            } else {
                let ocrResults = null;

                try {
                    ocrResults = ocrSession.detect(crop);
                } catch (eDetect) {
                    log("[MAIN] ERROR: G5 OCR detect 异常: " + eDetect);
                    ocrStatus = "STOPPED_NO_CLICK_OCR_ERROR";
                    ocrResults = null;
                }

                if (ocrResults != null) {
                    ocrEvaluation = evaluateOcrResults(ocrResults);
                    log("[MAIN] G5 OCR 判定结果: " + stringifySafe(ocrEvaluation));
                    ocrStatus = ocrEvaluation.status;
                    ocrGatePassed = ocrEvaluation.passed === true;
                }
            }
        }
    } catch (eOcrBlock) {
        log("[MAIN] ERROR: G5 OCR 门禁异常: " + eOcrBlock);
        ocrStatus = "STOPPED_NO_CLICK_OCR_ERROR";
        ocrGatePassed = false;
    } finally {
        // G6：点击前释放 crop 与 OCR 会话；任一释放异常都阻止点击
        if (crop != null) {
            let cropToRecycle = crop;
            crop = null;
            try {
                if (typeof cropToRecycle.recycle !== "function") {
                    throw new Error("crop 缺少 recycle()");
                }
                cropToRecycle.recycle();
                cropRecycleStatus = "RELEASED_OK";
                log("[MAIN] G6 已释放 OCR 裁剪图片");
            } catch (eCropRecycle) {
                cropRecycleStatus = "ERROR: " + eCropRecycle;
                releaseErrors.push("crop.recycle: " + eCropRecycle);
                log("[MAIN] ERROR: G6 释放裁剪图片失败: " + eCropRecycle);
            }
        }

        if (ocrSession != null) {
            let sessionToRelease = ocrSession;
            ocrSession = null;
            try {
                if (typeof sessionToRelease.release !== "function") {
                    throw new Error("ocrSession 缺少 release()");
                }
                sessionToRelease.release();
                ocrSessionReleaseStatus = "RELEASED_OK";
                log("[MAIN] G6 已释放 OCR 会话");
            } catch (eOcrRelease) {
                ocrSessionReleaseStatus = "ERROR: " + eOcrRelease;
                releaseErrors.push("ocrSession.release: " + eOcrRelease);
                log("[MAIN] ERROR: G6 释放 OCR 会话失败: " + eOcrRelease);
            }
        }
    }

    if (releaseErrors.length > 0) {
        log("[MAIN] ERROR: G6 资源释放门禁失败: " + stringifySafe(releaseErrors));
        return "STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED";
    }

    if (!ocrGatePassed) {
        log("[MAIN] ERROR: G5 裁剪/OCR/几何门禁未通过: " + ocrStatus);
        return ocrStatus;
    }

    gateStatus.G5 = true;
    gateStatus.G6 = true;

    // G7：紧邻点击前再次 currentPackage() 门禁
    let g7Package = readCurrentPackageSafe();

    log("[MAIN] G7 点击前包名复核 package=" + stringifySafe(g7Package.packageName) +
        ", packageError=" + stringifySafe(g7Package.error != null ? String(g7Package.error) : null));

    if (!g7Package.ok || g7Package.packageName !== TARGET_PACKAGE) {
        log("[MAIN] ERROR: G7 点击前包名门禁失败，不点击");
        return "STOPPED_NO_CLICK_FINAL_PACKAGE_GATE_FAILED";
    }

    gateStatus.G7 = true;

    // Phase 3.4.28.13：默认仍为预检锁定；只有显式一次性授权开关为 true 才允许通过 G7 进入 G8。
    // 默认预检模式不执行 G8、不调用 inputTools、不执行 G9 等待/观察。
    if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {
        let preflightResult = {
            mode: PREFLIGHT_MODE_NAME,
            status: "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK",
            realClickAuthorized: false,
            realClickOnceAuthorized: false,
            gameClickCount: 0,
            g8Attempted: false,
            gates: {
                G0: { passed: gateStatus.G0 === true },
                G1: { passed: gateStatus.G1 === true },
                G2: { passed: gateStatus.G2 === true },
                G3: { passed: gateStatus.G3 === true },
                G4: { passed: gateStatus.G4 === true },
                G5: { passed: gateStatus.G5 === true },
                G6: { passed: gateStatus.G6 === true },
                G7: { passed: gateStatus.G7 === true }
            },
            screenshotSize: {
                width: imageWidth,
                height: imageHeight
            },
            findColor: {
                found: enterResult.found === true,
                clicked: enterResult.clicked,
                x: clickX,
                y: clickY
            },
            ocr: {
                targetText: ocrEvaluation != null ? ocrEvaluation.targetText : "",
                resultCount: ocrEvaluation != null ? ocrEvaluation.resultCount : null,
                exactMatchCount: ocrEvaluation != null ? ocrEvaluation.exactMatchCount : null,
                confidence: ocrEvaluation != null ? ocrEvaluation.confidence : null,
                boundsLocal: ocrEvaluation != null ? ocrEvaluation.boundsLocal : null,
                boundsScreen: ocrEvaluation != null ? ocrEvaluation.boundsScreen : null
            },
            resources: {
                cropRecycleStatus: cropRecycleStatus,
                ocrSessionReleaseStatus: ocrSessionReleaseStatus,
                cropReleased: cropRecycleStatus === "RELEASED_OK",
                ocrSessionReleased: ocrSessionReleaseStatus === "RELEASED_OK",
                releaseErrors: releaseErrors
            },
            g7PackageRecheck: {
                passed: true,
                packageName: g7Package.packageName,
                expectedPackage: TARGET_PACKAGE
            },
            g8Executed: false,
            g9Executed: false
        };

        lastStructuredPreflightResult = preflightResult;
        log("[MAIN] G7 后进入无点击预检安全锁 PREFLIGHT_ONLY=true：不执行 G8、不调用 inputTools、不执行 G9");
        log("[MAIN] STRUCTURED_PREFLIGHT_RESULT: " + stringifySafe(preflightResult));
        return "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK";
    }

    // G8：唯一一次真实点击调用点；坐标只来自本次 G4；不重试、不补点
    let clickAttempted = false;
    let clickResult = null;
    let clickError = null;

    log("[MAIN] G8 调用 inputTools 唯一一次: clickX=" + clickX + ", clickY=" + clickY);

    try {
        clickAttempted = true;
        clickResult = inputTools(clickX, clickY);
    } catch (eClick) {
        clickError = eClick;
    }

    let clickCount = clickAttempted === true ? 1 : 0;
    log("[MAIN] G8 clickCount=" + clickCount +
        ", clickResult=" + stringifySafe(clickResult) +
        ", clickError=" + stringifySafe(clickError != null ? String(clickError) : null));

    // G9：固定等待 5000ms 后只读观察，不再点击、不进入奖励流程
    log("[MAIN] G9 点击后固定等待 " + CLICK_POST_WAIT_MS + "ms，随后只读观察");
    sleep(CLICK_POST_WAIT_MS);

    let g9Package = readCurrentPackageSafe();
    let g9Activity = readCurrentActivitySafe();
    let observeCaptureStatus = "SKIPPED";

    try {
        let observeImage = imageTools.captureScreenOnce();

        if (observeImage == null) {
            observeCaptureStatus = "NULL";
        } else {
            let obsWidth = null;
            let obsHeight = null;

            try {
                if (typeof observeImage.getWidth === "function" && typeof observeImage.getHeight === "function") {
                    obsWidth = observeImage.getWidth();
                    obsHeight = observeImage.getHeight();
                }
            } catch (eObsSize) {
                log("[MAIN] G9 只读观察截图尺寸读取异常: " + eObsSize);
            }

            observeCaptureStatus = "CAPTURED_ONCE_NOT_RECYCLED size=" + stringifySafe(obsWidth) + "x" + stringifySafe(obsHeight);
            log("[MAIN] G9 只读观察截图: " + observeCaptureStatus);
        }
    } catch (eObsCapture) {
        observeCaptureStatus = "ERROR: " + eObsCapture;
        log("[MAIN] G9 只读观察截图异常: " + eObsCapture);
    }

    log("[MAIN] G9 只读观察 package=" + stringifySafe(g9Package.packageName) +
        ", packageError=" + stringifySafe(g9Package.error != null ? String(g9Package.error) : null) +
        ", activity=" + g9Activity +
        ", observeCapture=" + observeCaptureStatus);

    let finalStatus = "CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED";

    if (clickAttempted !== true || clickError != null || clickResult !== true) {
        finalStatus = "CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR";
    }

    log("[MAIN] STRUCTURED_RESULT: " + stringifySafe({
        status: finalStatus,
        realClickOnceAuthorized: true,
        g8Attempted: clickAttempted === true,
        clickCount: clickCount,
        clickX: clickX,
        clickY: clickY,
        imageWidth: imageWidth,
        imageHeight: imageHeight,
        ocrResultCount: ocrEvaluation != null ? ocrEvaluation.resultCount : null,
        ocrExactMatchCount: ocrEvaluation != null ? ocrEvaluation.exactMatchCount : null,
        ocrTargetText: ocrEvaluation != null ? ocrEvaluation.targetText : "",
        ocrConfidence: ocrEvaluation != null ? ocrEvaluation.confidence : null,
        boundsLocal: ocrEvaluation != null ? ocrEvaluation.boundsLocal : null,
        boundsScreen: ocrEvaluation != null ? ocrEvaluation.boundsScreen : null,
        clickResult: clickResult,
        clickError: clickError != null ? String(clickError) : null,
        postPackage: g9Package.packageName,
        postActivity: g9Activity,
        postObserveCapture: observeCaptureStatus
    }));

    return finalStatus;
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
