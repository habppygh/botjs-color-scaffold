/**
 * Phase 3.4.22
 * 截图授权流程后的真实游戏画面采集验证
 * 只调用当前生产 auto.js 获取截图授权并保存一次当前画面，不进行任何游戏输入。
 */

log("[P3422] START");

let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png";
let autoGrant = require("./auto.js");
let autoGrantType = typeof autoGrant;

log("[P3422] AUTO_EXPORT_TYPE: " + autoGrantType);

if (autoGrantType !== "function") {
    log("[P3422] ERROR: auto.js 未导出函数");
    log("[P3422] STATUS: AUTO_EXPORT_NOT_FUNCTION");
} else {
    let granted = null;
    let autoError = null;

    try {
        granted = autoGrant();
    } catch (eAuth) {
        autoError = eAuth;
        log("[P3422] AUTH_ERROR: " + eAuth);
    }

    log("[P3422] AUTH_RESULT: " + granted);
    log("[P3422] AUTH_RESULT_TYPE: " + typeof granted);

    if (autoError != null) {
        log("[P3422] STATUS: AUTH_ERROR");
    } else if (granted !== true) {
        log("[P3422] STATUS: AUTH_NOT_STRICT_TRUE");
    } else {
        log("[P3422] AUTH_OK");
        sleep(1000);
        log("[P3422] WAIT_AFTER_AUTH_MS: 1000");

        let captured = null;
        let captureError = null;

        try {
            captured = captureScreen();
        } catch (eCapture) {
            captureError = eCapture;
            log("[P3422] CAPTURE_ERROR: " + eCapture);
        }

        if (captureError != null) {
            log("[P3422] STATUS: CAPTURE_ERROR");
        } else if (captured == null) {
            log("[P3422] STATUS: CAPTURE_NULL");
        } else {
            let width = captured.getWidth();
            let height = captured.getHeight();

            log("[P3422] CAPTURE_WIDTH: " + width);
            log("[P3422] CAPTURE_HEIGHT: " + height);

            if (width !== 720 || height !== 1280) {
                log("[P3422] STATUS: CAPTURE_DIMENSION_MISMATCH");
            } else {
                log("[P3422] CAPTURE_SCREEN_NON_NULL");
                log("[P3422] CAPTURE_DIMENSION_OK: 720x1280");

                let saveResult = null;
                let saveError = null;

                try {
                    saveResult = images.save(captured, outputPath);
                } catch (eSave) {
                    saveError = eSave;
                    log("[P3422] SAVE_ERROR: " + eSave);
                }

                log("[P3422] IMAGE_SAVE_RESULT: " + saveResult);
                log("[P3422] IMAGE_SAVE_PATH: " + outputPath);

                let savedFile = new java.io.File(outputPath);
                let fileExists = savedFile.exists();
                let fileBytes = fileExists ? savedFile.length() : -1;

                log("[P3422] SAVED_FILE_EXISTS: " + fileExists);
                log("[P3422] SAVED_FILE_BYTES: " + fileBytes);

                if (saveError != null) {
                    log("[P3422] STATUS: SAVE_ERROR");
                } else if (saveResult === true && fileExists && fileBytes > 0) {
                    log("[P3422] STATUS: CAPTURE_SAVED");
                } else {
                    log("[P3422] STATUS: SAVE_VERIFY_FAILED");
                }
            }
        }
    }
}

log("[P3422] END");
