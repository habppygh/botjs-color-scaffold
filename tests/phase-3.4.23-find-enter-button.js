/**
 * Phase 3.4.23
 * 真实登录按钮多点找色验证（只查找，不点击）
 * 使用当前生产 auto.js 授权、当前生产 button.js 的 find() 路径与原始八点 Helper。
 */

log("[P3423] START");

let autoGrant = require("./auto.js");
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let ENTER_THRESHOLD_OVERRIDE = 50;
let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.23-screen.png";

log("[P3423] HELPER_RAW: " + ENTER_GAME_HELPER);
log("[P3423] THRESHOLD_ORIGINAL_EXPECTED: 26");
log("[P3423] THRESHOLD_OVERRIDE: " + ENTER_THRESHOLD_OVERRIDE);
log("[P3423] AUTO_EXPORT_TYPE: " + typeof autoGrant);

function runCaptureAndFind() {
    let captured = null;
    let captureError = null;

    log("[P3423] WAIT_AFTER_AUTH_MS: 1000");
    sleep(1000);

    try {
        captured = captureScreen();
    } catch (eCapture) {
        captureError = eCapture;
        log("[P3423] CAPTURE_ERROR: " + eCapture);
    }

    if (captureError != null) {
        return "CAPTURE_ERROR";
    }

    if (captured == null) {
        log("[P3423] STATUS: CAPTURE_NULL");
        return "CAPTURE_NULL";
    }

    let width = captured.getWidth();
    let height = captured.getHeight();

    log("[P3423] CAPTURE_WIDTH: " + width);
    log("[P3423] CAPTURE_HEIGHT: " + height);

    if (width !== 720 || height !== 1280) {
        return "CAPTURE_DIMENSION_MISMATCH";
    }

    log("[P3423] CAPTURE_SCREEN_NON_NULL");
    log("[P3423] CAPTURE_DIMENSION_OK: 720x1280");

    let buttonTools = null;
    let buttonLoadError = null;

    try {
        buttonTools = require("./button.js");
    } catch (eLoad) {
        buttonLoadError = eLoad;
        log("[P3423] BUTTON_LOAD_ERROR: " + eLoad);
    }

    let findResult = null;
    let findError = null;
    let findCalled = false;

    if (buttonLoadError == null && buttonTools != null && typeof buttonTools.find === "function") {
        log("[P3423] BUTTON_EXPORT_FIND_TYPE: " + typeof buttonTools.find);
        log("[P3423] FIND_CALL_START");
        findCalled = true;

        try {
            findResult = buttonTools.find(
                captured,
                ENTER_GAME_HELPER,
                { threshold: ENTER_THRESHOLD_OVERRIDE }
            );
        } catch (eFind) {
            findError = eFind;
            log("[P3423] FIND_ERROR: " + eFind);
        }
    } else {
        findError = buttonLoadError != null ? buttonLoadError : new Error("button.js 未导出 find 函数");
    }

    log("[P3423] FIND_CALLED: " + findCalled);
    log("[P3423] FIND_EXCEPTION_OCCURRED: " + (findError != null));

    if (findError != null) {
        log("[P3423] FIND_ERROR_MESSAGE: " + findError);
        log("[P3423] FIND_FOUND: null");
        log("[P3423] FIND_CLICKED: null");
        log("[P3423] FIND_X: null");
        log("[P3423] FIND_Y: null");
        log("[P3423] FIND_POINT_IS_NULL: true");
    } else if (findResult == null) {
        log("[P3423] FIND_ERROR_MESSAGE: none");
        log("[P3423] FIND_FOUND: null");
        log("[P3423] FIND_CLICKED: null");
        log("[P3423] FIND_X: null");
        log("[P3423] FIND_Y: null");
        log("[P3423] FIND_POINT_IS_NULL: true");
        log("[P3423] FIND_RESULT_IS_NULL: true");
    } else {
        let pointIsNull = findResult.point == null;
        let pointX = pointIsNull ? null : findResult.point.x;
        let pointY = pointIsNull ? null : findResult.point.y;

        log("[P3423] FIND_ERROR_MESSAGE: none");
        log("[P3423] FIND_FOUND: " + findResult.found);
        log("[P3423] FIND_CLICKED: " + findResult.clicked);
        log("[P3423] FIND_X: " + findResult.x);
        log("[P3423] FIND_Y: " + findResult.y);
        log("[P3423] FIND_POINT_IS_NULL: " + pointIsNull);
        log("[P3423] FIND_POINT_X: " + pointX);
        log("[P3423] FIND_POINT_Y: " + pointY);
    }

    let saveResult = null;
    let saveError = null;

    try {
        saveResult = images.save(captured, outputPath);
    } catch (eSave) {
        saveError = eSave;
        log("[P3423] SAVE_ERROR: " + eSave);
    }

    log("[P3423] IMAGE_SAVE_RESULT: " + saveResult);
    log("[P3423] IMAGE_SAVE_PATH: " + outputPath);

    let savedFile = new java.io.File(outputPath);
    let fileExists = savedFile.exists();
    let fileBytes = fileExists ? savedFile.length() : -1;

    log("[P3423] SAVED_FILE_EXISTS: " + fileExists);
    log("[P3423] SAVED_FILE_BYTES: " + fileBytes);

    if (findError != null) {
        return "FIND_API_ERROR";
    }

    if (findResult == null) {
        return "FIND_RESULT_NULL";
    }

    if (findResult.clicked !== false) {
        return "UNEXPECTED_CLICKED_RESULT";
    }

    if (saveError != null) {
        return "SAVE_ERROR";
    }

    if (saveResult !== true || !fileExists || fileBytes <= 0) {
        return "SAVE_VERIFY_FAILED";
    }

    if (findResult.found === true) {
        return "FIND_FOUND_NOT_CLICKED";
    }

    if (findResult.found === false) {
        return "FIND_NOT_FOUND";
    }

    return "UNEXPECTED_FIND_RESULT";
}

let finalStatus = "AUTO_EXPORT_NOT_FUNCTION";
let granted = null;
let autoError = null;

if (typeof autoGrant === "function") {
    try {
        granted = autoGrant();
    } catch (eAuto) {
        autoError = eAuto;
        log("[P3423] AUTH_ERROR: " + eAuto);
    }

    log("[P3423] AUTH_RESULT: " + granted);
    log("[P3423] AUTH_RESULT_TYPE: " + typeof granted);

    if (autoError != null) {
        finalStatus = "AUTH_ERROR";
    } else if (granted !== true) {
        finalStatus = "AUTH_NOT_STRICT_TRUE";
    } else {
        log("[P3423] AUTH_OK");

        try {
            finalStatus = runCaptureAndFind();
        } catch (eRun) {
            log("[P3423] RUN_ERROR: " + eRun);
            finalStatus = "RUN_ERROR";
        }
    }
}

log("[P3423] STATUS: " + finalStatus);
log("[P3423] END");
