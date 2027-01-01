/**
 * Phase 3.4.26.1
 * 前台门禁误拦截修正与五点候选模板单次原生验证（只查找，不点击）
 * 保留脚本内目标包名检查；currentActivity() 仅作诊断，不作为阻塞判据。
 * 使用当前生产 auto.js 授权与 button.js 的 find() 路径；同一张截图分别以原始 threshold 26 与覆盖 threshold 50 各查找一次。
 */

log("[P3426.1] START");

let EXPECTED_PACKAGE = "com.ninestudio.qycs.cn";
let EXPECTED_ACTIVITY = "com.cocos.game.AppActivity";
let ENTER_GAME_HELPER_5PT_CANDIDATE = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}';
let THRESHOLD_ORIGINAL_EXPECTED = 26;
let THRESHOLD_OVERRIDE = 50;
let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png";

function stringifySafe(value) {
    try {
        if (value === undefined) {
            return "undefined";
        }
        return JSON.stringify(value);
    } catch (eStringify) {
        return String(value);
    }
}

function readForeground(label) {
    let pkgValue = null;
    let activityValue = "";
    let pkgError = null;
    let activityError = null;

    try {
        pkgValue = currentPackage();
    } catch (ePkg) {
        pkgError = ePkg;
    }

    try {
        activityValue = currentActivity();
    } catch (eActivity) {
        activityError = eActivity;
    }

    log("[P3426.1] " + label + "_PACKAGE: " + pkgValue);
    log("[P3426.1] " + label + "_ACTIVITY: " + activityValue);
    log("[P3426.1] " + label + "_PACKAGE_ERROR: " + (pkgError == null ? "none" : String(pkgError)));
    log("[P3426.1] " + label + "_ACTIVITY_ERROR: " + (activityError == null ? "none" : String(activityError)));

    return {
        packageName: pkgValue,
        activityName: activityValue,
        packageError: pkgError,
        activityError: activityError
    };
}

function isTargetPackage(fg) {
    if (fg.packageError != null) {
        return false;
    }

    return fg.packageName === EXPECTED_PACKAGE;
}

function logFindResult(label, result, error) {
    if (error != null) {
        log("[P3426.1] " + label + "_EXCEPTION: true");
        log("[P3426.1] " + label + "_ERROR: " + String(error));
        log("[P3426.1] " + label + "_RESULT_JSON: null");
        return;
    }

    log("[P3426.1] " + label + "_EXCEPTION: false");
    log("[P3426.1] " + label + "_ERROR: none");
    log("[P3426.1] " + label + "_RESULT_JSON: " + stringifySafe(result));

    if (result == null) {
        log("[P3426.1] " + label + "_FOUND: null");
        log("[P3426.1] " + label + "_CLICKED: null");
        log("[P3426.1] " + label + "_X: null");
        log("[P3426.1] " + label + "_Y: null");
        log("[P3426.1] " + label + "_POINT_IS_NULL: true");
        log("[P3426.1] " + label + "_POINT_X: null");
        log("[P3426.1] " + label + "_POINT_Y: null");
        return;
    }

    let pointIsNull = result.point == null;
    let pointX = null;
    let pointY = null;

    if (!pointIsNull) {
        try {
            pointX = result.point.x;
        } catch (ePointX) {
            log("[P3426.1] " + label + "_POINT_X_ERROR: " + String(ePointX));
        }

        try {
            pointY = result.point.y;
        } catch (ePointY) {
            log("[P3426.1] " + label + "_POINT_Y_ERROR: " + String(ePointY));
        }
    }

    log("[P3426.1] " + label + "_FOUND: " + result.found);
    log("[P3426.1] " + label + "_CLICKED: " + result.clicked);
    log("[P3426.1] " + label + "_X: " + result.x);
    log("[P3426.1] " + label + "_Y: " + result.y);
    log("[P3426.1] " + label + "_POINT_IS_NULL: " + pointIsNull);
    log("[P3426.1] " + label + "_POINT_X: " + pointX);
    log("[P3426.1] " + label + "_POINT_Y: " + pointY);
}

function runPhase3426() {
    log("[P3426.1] HELPER_RAW: " + ENTER_GAME_HELPER_5PT_CANDIDATE);
    log("[P3426.1] HELPER_RAW_LENGTH: " + ENTER_GAME_HELPER_5PT_CANDIDATE.length);
    log("[P3426.1] THRESHOLD_ORIGINAL_EXPECTED: " + THRESHOLD_ORIGINAL_EXPECTED);
    log("[P3426.1] THRESHOLD_OVERRIDE: " + THRESHOLD_OVERRIDE);
    log("[P3426.1] EXPECTED_PACKAGE: " + EXPECTED_PACKAGE);
    log("[P3426.1] EXPECTED_ACTIVITY: " + EXPECTED_ACTIVITY);

    // 1. 只读检查前台包名；Activity 仅作诊断，不作为阻塞判据（Phase 3.4.26.1 修订）
    let beforeForeground = readForeground("BEFORE_AUTH");

    if (beforeForeground.packageError != null) {
        return "FOREGROUND_READ_ERROR";
    }

    if (!isTargetPackage(beforeForeground)) {
        log("[P3426.1] PACKAGE_GATE_BEFORE_AUTH: NOT_TARGET_GAME");
        return "FOREGROUND_MISMATCH";
    }

    log("[P3426.1] PACKAGE_GATE_BEFORE_AUTH: TARGET_GAME");
    log("[P3426.1] ACTIVITY_DIAGNOSTIC_BEFORE_AUTH: " + beforeForeground.activityName + " | activityError=" + (beforeForeground.activityError == null ? "none" : String(beforeForeground.activityError)) + " | diagnostic only, not blocking");

    // 2. 使用当前生产 auto.js 自动处理截图授权（必要时自动点击系统授权按钮）
    let autoGrant = null;
    let autoLoadError = null;

    try {
        autoGrant = require("./auto.js");
    } catch (eAutoLoad) {
        autoLoadError = eAutoLoad;
        log("[P3426.1] AUTO_LOAD_ERROR: " + String(eAutoLoad));
    }

    if (autoLoadError != null || typeof autoGrant !== "function") {
        log("[P3426.1] AUTO_EXPORT_TYPE: " + typeof autoGrant);
        return "AUTO_EXPORT_NOT_FUNCTION";
    }

    log("[P3426.1] AUTO_EXPORT_TYPE: function");

    let granted = null;
    let autoError = null;

    try {
        granted = autoGrant();
    } catch (eAutoCall) {
        autoError = eAutoCall;
        log("[P3426.1] AUTH_ERROR: " + String(eAutoCall));
    }

    log("[P3426.1] AUTH_RESULT: " + granted);
    log("[P3426.1] AUTH_RESULT_TYPE: " + typeof granted);

    if (autoError != null) {
        return "AUTH_ERROR";
    }

    if (granted !== true) {
        return "AUTH_NOT_STRICT_TRUE";
    }

    log("[P3426.1] AUTH_OK");

    // 3. 授权后等待并再次只读确认前台包名仍为目标游戏；Activity 仍仅作诊断
    sleep(1000);
    log("[P3426.1] WAIT_AFTER_AUTH_MS: 1000");

    let afterAuthForeground = readForeground("AFTER_AUTH");

    if (afterAuthForeground.packageError != null) {
        return "AFTER_AUTH_PACKAGE_READ_ERROR";
    }

    if (!isTargetPackage(afterAuthForeground)) {
        log("[P3426.1] PACKAGE_GATE_AFTER_AUTH: NOT_TARGET_GAME");
        return "FOREGROUND_CHANGED_AFTER_AUTH";
    }

    log("[P3426.1] PACKAGE_GATE_AFTER_AUTH: TARGET_GAME");
    log("[P3426.1] ACTIVITY_DIAGNOSTIC_AFTER_AUTH: " + afterAuthForeground.activityName + " | activityError=" + (afterAuthForeground.activityError == null ? "none" : String(afterAuthForeground.activityError)) + " | diagnostic only, not blocking");

    // 4. 只截图一次；后续两次查找与保存都使用同一个 Image 对象
    let captured = null;
    let captureError = null;

    try {
        captured = captureScreen();
    } catch (eCapture) {
        captureError = eCapture;
        log("[P3426.1] CAPTURE_ERROR: " + String(eCapture));
    }

    if (captureError != null) {
        return "CAPTURE_ERROR";
    }

    if (captured == null) {
        log("[P3426.1] CAPTURE_SCREEN_NULL");
        return "CAPTURE_NULL";
    }

    let width = captured.getWidth();
    let height = captured.getHeight();

    log("[P3426.1] CAPTURE_WIDTH: " + width);
    log("[P3426.1] CAPTURE_HEIGHT: " + height);

    if (width !== 720 || height !== 1280) {
        return "CAPTURE_DIMENSION_MISMATCH";
    }

    log("[P3426.1] CAPTURE_SCREEN_NON_NULL");
    log("[P3426.1] CAPTURE_DIMENSION_OK: 720x1280");

    // 5. 加载生产 button.js，只调用 find() 两次（不调用 click()）
    let buttonTools = null;
    let buttonLoadError = null;

    try {
        buttonTools = require("./button.js");
    } catch (eButtonLoad) {
        buttonLoadError = eButtonLoad;
        log("[P3426.1] BUTTON_LOAD_ERROR: " + String(eButtonLoad));
    }

    let buttonReady = buttonLoadError == null && buttonTools != null && typeof buttonTools.find === "function";

    if (!buttonReady) {
        log("[P3426.1] BUTTON_EXPORT_FIND_TYPE: " + (buttonTools == null ? "null" : typeof buttonTools.find));
    } else {
        log("[P3426.1] BUTTON_EXPORT_FIND_TYPE: function");
    }

    let find1Result = null;
    let find1Error = null;
    let find1Called = false;
    let find2Result = null;
    let find2Error = null;
    let find2Called = false;

    if (buttonReady) {
        log("[P3426.1] FIND_1_CALL_START: original threshold");
        find1Called = true;

        try {
            find1Result = buttonTools.find(captured, ENTER_GAME_HELPER_5PT_CANDIDATE);
        } catch (eFind1) {
            find1Error = eFind1;
        }

        logFindResult("FIND_1", find1Result, find1Error);

        if (find1Error == null) {
            log("[P3426.1] FIND_2_CALL_START: override threshold " + THRESHOLD_OVERRIDE);
            find2Called = true;

            try {
                find2Result = buttonTools.find(captured, ENTER_GAME_HELPER_5PT_CANDIDATE, { threshold: THRESHOLD_OVERRIDE });
            } catch (eFind2) {
                find2Error = eFind2;
            }

            logFindResult("FIND_2", find2Result, find2Error);
        } else {
            log("[P3426.1] FIND_2_SKIPPED: first find threw exception");
        }
    } else {
        log("[P3426.1] FIND_CALLS_SKIPPED: button module unavailable");
    }

    log("[P3426.1] FIND_1_CALLED: " + find1Called);
    log("[P3426.1] FIND_2_CALLED: " + find2Called);

    // 6. 保存本次唯一截图作为证据
    let saveResult = null;
    let saveError = null;

    try {
        saveResult = images.save(captured, outputPath);
    } catch (eSave) {
        saveError = eSave;
        log("[P3426.1] SAVE_ERROR: " + String(eSave));
    }

    log("[P3426.1] IMAGE_SAVE_RESULT: " + saveResult);
    log("[P3426.1] IMAGE_SAVE_PATH: " + outputPath);

    let savedFile = new java.io.File(outputPath);
    let fileExists = savedFile.exists();
    let fileBytes = fileExists ? savedFile.length() : -1;

    log("[P3426.1] SAVED_FILE_EXISTS: " + fileExists);
    log("[P3426.1] SAVED_FILE_BYTES: " + fileBytes);

    // 7. 资源说明：captureScreen 返回的 Image 属于自动回收资源，禁止手动 recycle；本脚本未创建其他可回收 Image 或会话
    log("[P3426.1] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; no other recyclable resources created");

    if (!buttonReady) {
        return "BUTTON_MODULE_ERROR";
    }

    if (find1Error != null) {
        return "FIND_1_API_ERROR";
    }

    if (find2Error != null) {
        return "FIND_2_API_ERROR";
    }

    if (find1Result == null || find2Result == null) {
        return "FIND_RESULT_NULL";
    }

    if (find1Result.clicked !== false || find2Result.clicked !== false) {
        return "UNEXPECTED_CLICKED_RESULT";
    }

    if (saveError != null) {
        return "SAVE_ERROR";
    }

    if (saveResult !== true || !fileExists || fileBytes <= 0) {
        return "SAVE_VERIFY_FAILED";
    }

    return "TEST_COMPLETED";
}

let finalStatus = "RUN_ERROR";

try {
    finalStatus = runPhase3426();
} catch (eRun) {
    log("[P3426.1] RUN_ERROR: " + String(eRun));
    finalStatus = "RUN_ERROR";
}

log("[P3426.1] STATUS: " + finalStatus);
log("[P3426.1] END");
