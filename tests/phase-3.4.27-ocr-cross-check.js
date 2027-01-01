/**
 * Phase 3.4.27
 * 五点找色结果与 OCR 按钮语义交叉验证（只验证，不点击）
 * 生产模块：auto.js / button.js / image.js / ocr.js
 * 固定流程：包名门禁 -> 自动授权 -> 再次包名门禁 -> captureScreen 一次 -> buttonTools.find 一次（五点 Helper，原始 threshold 26）
 * 若找色命中：对按钮文字裁剪区域 [260,890,200,76] 调用一次 MLKitOCR detect；保存唯一截图；释放 crop 与 OCR 会话。
 * captureScreen 返回的 Image 属于自动回收资源，禁止手动 recycle。
 */

log("[P3427] START");

let EXPECTED_PACKAGE = "com.ninestudio.qycs.cn";
let EXPECTED_ACTIVITY = "com.cocos.game.AppActivity";
let ENTER_GAME_HELPER_5PT_CANDIDATE = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}';
let THRESHOLD_ORIGINAL_EXPECTED = 26;
let OCR_TARGET_TEXT = "进入游戏";
let OCR_CROP_X = 260;
let OCR_CROP_Y = 890;
let OCR_CROP_W = 200;
let OCR_CROP_H = 76;
let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.27-screen.png";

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

    log("[P3427] " + label + "_PACKAGE: " + pkgValue);
    log("[P3427] " + label + "_ACTIVITY: " + activityValue);
    log("[P3427] " + label + "_PACKAGE_ERROR: " + (pkgError == null ? "none" : String(pkgError)));
    log("[P3427] " + label + "_ACTIVITY_ERROR: " + (activityError == null ? "none" : String(activityError)));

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

function readNumberProperty(obj, key) {
    try {
        let value = obj[key];
        if (typeof value === "number" && isFinite(value)) {
            return value;
        }
        return null;
    } catch (eRead) {
        return null;
    }
}

function logFindResult(label, result, error) {
    if (error != null) {
        log("[P3427] " + label + "_EXCEPTION: true");
        log("[P3427] " + label + "_ERROR: " + String(error));
        log("[P3427] " + label + "_RESULT_JSON: null");
        return;
    }

    log("[P3427] " + label + "_EXCEPTION: false");
    log("[P3427] " + label + "_ERROR: none");
    log("[P3427] " + label + "_RESULT_JSON: " + stringifySafe(result));

    if (result == null) {
        log("[P3427] " + label + "_FOUND: null");
        log("[P3427] " + label + "_CLICKED: null");
        log("[P3427] " + label + "_X: null");
        log("[P3427] " + label + "_Y: null");
        log("[P3427] " + label + "_POINT_IS_NULL: true");
        log("[P3427] " + label + "_POINT_X: null");
        log("[P3427] " + label + "_POINT_Y: null");
        return;
    }

    let pointIsNull = result.point == null;
    let pointX = null;
    let pointY = null;

    if (!pointIsNull) {
        try {
            pointX = result.point.x;
        } catch (ePointX) {
            log("[P3427] " + label + "_POINT_X_ERROR: " + String(ePointX));
        }

        try {
            pointY = result.point.y;
        } catch (ePointY) {
            log("[P3427] " + label + "_POINT_Y_ERROR: " + String(ePointY));
        }
    }

    log("[P3427] " + label + "_FOUND: " + result.found);
    log("[P3427] " + label + "_CLICKED: " + result.clicked);
    log("[P3427] " + label + "_X: " + result.x);
    log("[P3427] " + label + "_Y: " + result.y);
    log("[P3427] " + label + "_POINT_IS_NULL: " + pointIsNull);
    log("[P3427] " + label + "_POINT_X: " + pointX);
    log("[P3427] " + label + "_POINT_Y: " + pointY);
}

function runPhase3427() {
    log("[P3427] HELPER_RAW: " + ENTER_GAME_HELPER_5PT_CANDIDATE);
    log("[P3427] HELPER_RAW_LENGTH: " + ENTER_GAME_HELPER_5PT_CANDIDATE.length);
    log("[P3427] THRESHOLD_ORIGINAL_EXPECTED: " + THRESHOLD_ORIGINAL_EXPECTED);
    log("[P3427] EXPECTED_PACKAGE: " + EXPECTED_PACKAGE);
    log("[P3427] EXPECTED_ACTIVITY: " + EXPECTED_ACTIVITY);
    log("[P3427] OCR_TARGET_TEXT: " + OCR_TARGET_TEXT);
    log("[P3427] OCR_CROP_REGION_XYWH: [" + OCR_CROP_X + "," + OCR_CROP_Y + "," + OCR_CROP_W + "," + OCR_CROP_H + "]");
    log("[P3427] OCR_CROP_SCREEN_COORDS: left=" + OCR_CROP_X + ", top=" + OCR_CROP_Y + ", right=" + (OCR_CROP_X + OCR_CROP_W) + ", bottom=" + (OCR_CROP_Y + OCR_CROP_H));

    // 1. 只读包名门禁；currentActivity 仅作诊断，不阻塞
    let beforeForeground = readForeground("BEFORE_AUTH");

    if (beforeForeground.packageError != null) {
        return "FOREGROUND_READ_ERROR";
    }

    if (!isTargetPackage(beforeForeground)) {
        log("[P3427] PACKAGE_GATE_BEFORE_AUTH: NOT_TARGET_GAME");
        return "FOREGROUND_MISMATCH";
    }

    log("[P3427] PACKAGE_GATE_BEFORE_AUTH: TARGET_GAME");
    log("[P3427] ACTIVITY_DIAGNOSTIC_BEFORE_AUTH: " + beforeForeground.activityName + " | activityError=" + (beforeForeground.activityError == null ? "none" : String(beforeForeground.activityError)) + " | diagnostic only, not blocking");

    // 2. 既有的生产 auto.js 自动授权
    let autoGrant = null;
    let autoLoadError = null;

    try {
        autoGrant = require("./auto.js");
    } catch (eAutoLoad) {
        autoLoadError = eAutoLoad;
        log("[P3427] AUTO_LOAD_ERROR: " + String(eAutoLoad));
    }

    if (autoLoadError != null || typeof autoGrant !== "function") {
        log("[P3427] AUTO_EXPORT_TYPE: " + typeof autoGrant);
        return "AUTO_EXPORT_NOT_FUNCTION";
    }

    log("[P3427] AUTO_EXPORT_TYPE: function");

    let granted = null;
    let autoError = null;

    try {
        granted = autoGrant();
    } catch (eAutoCall) {
        autoError = eAutoCall;
        log("[P3427] AUTH_ERROR: " + String(eAutoCall));
    }

    log("[P3427] AUTH_RESULT: " + granted);
    log("[P3427] AUTH_RESULT_TYPE: " + typeof granted);

    if (autoError != null) {
        return "AUTH_ERROR";
    }

    if (granted !== true) {
        return "AUTH_NOT_STRICT_TRUE";
    }

    log("[P3427] AUTH_OK");

    // 3. 授权后等待并再次检查包名；Activity 仍只作诊断
    sleep(1000);
    log("[P3427] WAIT_AFTER_AUTH_MS: 1000");

    let afterAuthForeground = readForeground("AFTER_AUTH");

    if (afterAuthForeground.packageError != null) {
        return "AFTER_AUTH_PACKAGE_READ_ERROR";
    }

    if (!isTargetPackage(afterAuthForeground)) {
        log("[P3427] PACKAGE_GATE_AFTER_AUTH: NOT_TARGET_GAME");
        return "FOREGROUND_CHANGED_AFTER_AUTH";
    }

    log("[P3427] PACKAGE_GATE_AFTER_AUTH: TARGET_GAME");
    log("[P3427] ACTIVITY_DIAGNOSTIC_AFTER_AUTH: " + afterAuthForeground.activityName + " | activityError=" + (afterAuthForeground.activityError == null ? "none" : String(afterAuthForeground.activityError)) + " | diagnostic only, not blocking");

    // 4. 唯一一次 captureScreen
    let captured = null;
    let captureError = null;

    try {
        captured = captureScreen();
    } catch (eCapture) {
        captureError = eCapture;
        log("[P3427] CAPTURE_ERROR: " + String(eCapture));
    }

    if (captureError != null) {
        return "CAPTURE_ERROR";
    }

    if (captured == null) {
        log("[P3427] CAPTURE_SCREEN_NULL");
        return "CAPTURE_NULL";
    }

    let captureWidth = captured.getWidth();
    let captureHeight = captured.getHeight();

    log("[P3427] CAPTURE_WIDTH: " + captureWidth);
    log("[P3427] CAPTURE_HEIGHT: " + captureHeight);

    if (captureWidth !== 720 || captureHeight !== 1280) {
        return "CAPTURE_DIMENSION_MISMATCH";
    }

    log("[P3427] CAPTURE_SCREEN_NON_NULL");
    log("[P3427] CAPTURE_DIMENSION_OK: 720x1280");

    // 5. 保存唯一截图（在查找与 OCR 之前保存，确保即使 OCR 异常也有证据）
    let saveResult = null;
    let saveError = null;

    try {
        saveResult = images.save(captured, outputPath);
    } catch (eSave) {
        saveError = eSave;
        log("[P3427] SAVE_ERROR: " + String(eSave));
    }

    log("[P3427] IMAGE_SAVE_RESULT: " + saveResult);
    log("[P3427] IMAGE_SAVE_PATH: " + outputPath);

    let savedFile = new java.io.File(outputPath);
    let savedFileExists = savedFile.exists();
    let savedFileBytes = savedFileExists ? savedFile.length() : -1;

    log("[P3427] SAVED_FILE_EXISTS: " + savedFileExists);
    log("[P3427] SAVED_FILE_BYTES: " + savedFileBytes);

    let saveOk = saveError == null && saveResult === true && savedFileExists && savedFileBytes > 0;

    // 6. 一次生产 buttonTools.find()（不传 options，使用 Helper 原始 threshold 26）
    let buttonTools = null;
    let buttonLoadError = null;

    try {
        buttonTools = require("./button.js");
    } catch (eButtonLoad) {
        buttonLoadError = eButtonLoad;
        log("[P3427] BUTTON_LOAD_ERROR: " + String(eButtonLoad));
    }

    let buttonReady = buttonLoadError == null && buttonTools != null && typeof buttonTools.find === "function";

    if (!buttonReady) {
        log("[P3427] BUTTON_EXPORT_FIND_TYPE: " + (buttonTools == null ? "null" : typeof buttonTools.find));
        log("[P3427] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; no other recyclable resources created");
        return "BUTTON_MODULE_ERROR";
    }

    log("[P3427] BUTTON_EXPORT_FIND_TYPE: function");

    let findResult = null;
    let findError = null;
    let findCalled = false;

    log("[P3427] FIND_CALL_START: original threshold " + THRESHOLD_ORIGINAL_EXPECTED);
    findCalled = true;

    try {
        findResult = buttonTools.find(captured, ENTER_GAME_HELPER_5PT_CANDIDATE);
    } catch (eFind) {
        findError = eFind;
    }

    logFindResult("FIND", findResult, findError);
    log("[P3427] FIND_CALLED: " + findCalled);

    // 7. 仅当找色命中时执行 OCR 交叉验证；否则跳过 OCR，不调整参数或重试
    let ocrAttempted = false;
    let ocrStatus = "NOT_RUN";

    if (findError != null) {
        log("[P3427] OCR_SKIPPED: find threw exception");
        ocrStatus = "OCR_SKIPPED_FIND_ERROR";
    } else if (findResult == null) {
        log("[P3427] OCR_SKIPPED: find result is null");
        ocrStatus = "OCR_SKIPPED_FIND_NULL";
    } else if (findResult.found !== true) {
        log("[P3427] OCR_SKIPPED: find found is not true");
        ocrStatus = "FIND_NOT_FOUND_OCR_SKIPPED";
    } else {
        ocrAttempted = true;
        log("[P3427] OCR_BLOCK_START");
        log("[P3427] OCR_FIND_FOUND: true");

        let crop = null;
        let ocrTools = null;
        let ocrSession = null;
        let cropClipError = null;
        let cropWidth = null;
        let cropHeight = null;
        let ocrToolsLoadError = null;
        let ocrCreateError = null;
        let ocrDetectException = false;
        let ocrDetectError = null;
        let ocrReleaseError = null;
        let cropRecycleError = null;
        let cropCreated = false;
        let cropRecycled = false;
        let ocrSessionCreated = false;
        let ocrSessionReleased = false;
        let ocrResult = null;
        let ocrResultIsArray = null;
        let ocrCount = null;
        let ocrExactHitCount = 0;
        let ocrFirstExactIndex = -1;
        let ocrFirstExactConfidence = null;
        let ocrFirstExactBoundsLocal = null;
        let ocrFirstExactBoundsScreen = null;
        let ocrDetectDurationMs = null;

        try {
            // 7.1 裁剪按钮文字区域（覆盖完整按钮文字，不裁剪锚点附近几像素）
            try {
                crop = images.clip(captured, OCR_CROP_X, OCR_CROP_Y, OCR_CROP_W, OCR_CROP_H);
            } catch (eClip) {
                cropClipError = eClip;
                log("[P3427] OCR_CROP_CLIP_ERROR: " + String(eClip));
            }

            if (cropClipError != null) {
                ocrStatus = "OCR_CROP_ERROR";
            } else if (crop == null) {
                log("[P3427] OCR_CROP_NULL");
                ocrStatus = "OCR_CROP_NULL";
            } else {
                cropCreated = true;
                cropWidth = crop.getWidth();
                cropHeight = crop.getHeight();

                log("[P3427] OCR_CROP_CLIP_OK: width=" + cropWidth + ", height=" + cropHeight);
                log("[P3427] OCR_CROP_REGION_CHECK: expected=" + OCR_CROP_W + "x" + OCR_CROP_H + ", actual=" + cropWidth + "x" + cropHeight + ", ok=" + (cropWidth === OCR_CROP_W && cropHeight === OCR_CROP_H));

                if (cropWidth !== OCR_CROP_W || cropHeight !== OCR_CROP_H) {
                    ocrStatus = "OCR_CROP_DIMENSION_MISMATCH";
                } else {
                    // 7.2 加载生产 ocr.js 并创建 MLKitOCR 会话
                    try {
                        ocrTools = require("./ocr.js");
                    } catch (eOcrLoad) {
                        ocrToolsLoadError = eOcrLoad;
                        log("[P3427] OCR_MODULE_LOAD_ERROR: " + String(eOcrLoad));
                    }

                    if (ocrToolsLoadError != null || ocrTools == null || typeof ocrTools.create !== "function") {
                        log("[P3427] OCR_MODULE_CREATE_TYPE: " + (ocrTools == null ? "null" : typeof ocrTools.create));
                        ocrStatus = "OCR_MODULE_ERROR";
                    } else {
                        log("[P3427] OCR_MODULE_CREATE_TYPE: function");

                        try {
                            ocrSession = ocrTools.create();
                            ocrSessionCreated = ocrSession != null;
                        } catch (eOcrCreate) {
                            ocrCreateError = eOcrCreate;
                            log("[P3427] OCR_CREATE_ERROR: " + String(eOcrCreate));
                        }

                        if (ocrCreateError != null) {
                            ocrStatus = "OCR_SESSION_ERROR";
                        } else if (ocrSession == null) {
                            log("[P3427] OCR_SESSION_NULL");
                            ocrStatus = "OCR_SESSION_NULL";
                        } else {
                            log("[P3427] OCR_SESSION_CREATED: true");

                            // 7.3 唯一一次 MLKitOCR detect（同一裁剪图）
                            let detectStart = Date.now();

                            try {
                                ocrResult = ocrSession.detect(crop);
                            } catch (eDetect) {
                                ocrDetectException = true;
                                ocrDetectError = eDetect;
                                log("[P3427] OCR_DETECT_ERROR: " + String(eDetect));
                            }

                            ocrDetectDurationMs = Date.now() - detectStart;
                            log("[P3427] OCR_DETECT_CALLED: true");
                            log("[P3427] OCR_DETECT_EXCEPTION: " + ocrDetectException);
                            log("[P3427] OCR_DETECT_ERROR_MESSAGE: " + (ocrDetectError == null ? "none" : String(ocrDetectError)));
                            log("[P3427] OCR_DETECT_DURATION_MS: " + ocrDetectDurationMs);

                            if (ocrDetectException) {
                                ocrStatus = "OCR_DETECT_ERROR";
                            } else {
                                ocrResultIsArray = Array.isArray(ocrResult);
                                log("[P3427] OCR_RESULT_IS_ARRAY: " + ocrResultIsArray);
                                log("[P3427] OCR_RESULT_TYPE: " + (ocrResult === null ? "null" : typeof ocrResult));

                                if (!ocrResultIsArray) {
                                    ocrStatus = "OCR_RESULT_NOT_ARRAY";
                                } else {
                                    ocrCount = ocrResult.length;
                                    log("[P3427] OCR_COUNT: " + ocrCount);

                                    let allTexts = [];

                                    for (let i = 0; i < ocrResult.length; i++) {
                                        let item = ocrResult[i];
                                        let itemText = null;
                                        let itemConfidence = null;
                                        let itemRotation = null;
                                        let itemRotationConfidence = null;
                                        let boundsLeft = null;
                                        let boundsTop = null;
                                        let boundsRight = null;
                                        let boundsBottom = null;
                                        let boundsLocal = null;
                                        let boundsScreen = null;
                                        let boundsText = null;

                                        try {
                                            itemText = item.text;
                                        } catch (eItemText) {
                                            log("[P3427] OCR_ITEM_" + i + "_TEXT_ERROR: " + String(eItemText));
                                        }

                                        try {
                                            itemConfidence = item.confidence;
                                        } catch (eItemConf) {
                                            log("[P3427] OCR_ITEM_" + i + "_CONFIDENCE_ERROR: " + String(eItemConf));
                                        }

                                        try {
                                            itemRotation = item.rotation;
                                        } catch (eItemRot) {
                                            log("[P3427] OCR_ITEM_" + i + "_ROTATION_ERROR: " + String(eItemRot));
                                        }

                                        try {
                                            itemRotationConfidence = item.rotationConfidence;
                                        } catch (eItemRotConf) {
                                            log("[P3427] OCR_ITEM_" + i + "_ROTATION_CONFIDENCE_ERROR: " + String(eItemRotConf));
                                        }

                                        try {
                                            let bounds = item.bounds;
                                            if (bounds != null) {
                                                boundsLeft = readNumberProperty(bounds, "left");
                                                boundsTop = readNumberProperty(bounds, "top");
                                                boundsRight = readNumberProperty(bounds, "right");
                                                boundsBottom = readNumberProperty(bounds, "bottom");
                                                try {
                                                    boundsText = String(bounds);
                                                } catch (eBoundsString) {
                                                    boundsText = null;
                                                }
                                            }
                                        } catch (eBounds) {
                                            log("[P3427] OCR_ITEM_" + i + "_BOUNDS_ERROR: " + String(eBounds));
                                        }

                                        if (boundsLeft != null && boundsTop != null && boundsRight != null && boundsBottom != null) {
                                            boundsLocal = {
                                                left: boundsLeft,
                                                top: boundsTop,
                                                right: boundsRight,
                                                bottom: boundsBottom
                                            };
                                            boundsScreen = {
                                                left: OCR_CROP_X + boundsLeft,
                                                top: OCR_CROP_Y + boundsTop,
                                                right: OCR_CROP_X + boundsRight,
                                                bottom: OCR_CROP_Y + boundsBottom
                                            };
                                        }

                                        let itemRecord = {
                                            index: i,
                                            text: itemText,
                                            confidence: itemConfidence,
                                            boundsTextLocal: boundsText,
                                            boundsLocal: boundsLocal,
                                            boundsScreen: boundsScreen,
                                            coordinateRule: "boundsScreen = cropOrigin + boundsLocal; local bounds are relative to crop image; screen bounds are mapped with crop origin (260,890)",
                                            rotation: itemRotation,
                                            rotationConfidence: itemRotationConfidence
                                        };

                                        log("[P3427] OCR_ITEM: " + stringifySafe(itemRecord));

                                        if (typeof itemText === "string") {
                                            allTexts.push(itemText);
                                        }

                                        if (itemText === OCR_TARGET_TEXT) {
                                            ocrExactHitCount++;

                                            if (ocrFirstExactIndex < 0) {
                                                ocrFirstExactIndex = i;
                                                ocrFirstExactConfidence = itemConfidence;
                                                ocrFirstExactBoundsLocal = boundsLocal;
                                                ocrFirstExactBoundsScreen = boundsScreen;
                                            }
                                        }
                                    }

                                    log("[P3427] OCR_ALL_TEXTS_JSON: " + stringifySafe(allTexts));
                                    log("[P3427] OCR_TEXT_JOINED: " + allTexts.join(" | "));
                                    log("[P3427] OCR_TARGET_TEXT_EXACT: " + OCR_TARGET_TEXT);
                                    log("[P3427] OCR_TARGET_EXACT_HIT: " + (ocrExactHitCount > 0));
                                    log("[P3427] OCR_TARGET_HIT_COUNT: " + ocrExactHitCount);
                                    log("[P3427] OCR_TARGET_FIRST_INDEX: " + ocrFirstExactIndex);
                                    log("[P3427] OCR_TARGET_FIRST_CONFIDENCE: " + ocrFirstExactConfidence);
                                    log("[P3427] OCR_TARGET_FIRST_BOUNDS_LOCAL_JSON: " + stringifySafe(ocrFirstExactBoundsLocal));
                                    log("[P3427] OCR_TARGET_FIRST_BOUNDS_SCREEN_JSON: " + stringifySafe(ocrFirstExactBoundsScreen));

                                    if (ocrExactHitCount > 0) {
                                        ocrStatus = "OCR_CROSS_CHECK_COMPLETED_TARGET_FOUND";
                                    } else {
                                        ocrStatus = "OCR_TARGET_NOT_FOUND";
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } catch (eOcrOuter) {
            log("[P3427] OCR_BLOCK_UNEXPECTED_ERROR: " + String(eOcrOuter));
            ocrStatus = "OCR_BLOCK_ERROR";
        } finally {
            // 8. 资源释放：先释放 OCR 会话，再回收裁剪图；captureScreen 原图不手动回收
            if (ocrSession != null) {
                try {
                    ocrSession.release();
                    ocrSessionReleased = true;
                    log("[P3427] OCR_RELEASE_OK: true");
                } catch (eOcrRelease) {
                    ocrReleaseError = eOcrRelease;
                    log("[P3427] OCR_RELEASE_ERROR: " + String(eOcrRelease));
                }
            } else {
                log("[P3427] OCR_RELEASE_SKIPPED: session not created");
            }

            if (crop != null) {
                try {
                    crop.recycle();
                    cropRecycled = true;
                    log("[P3427] CROP_RECYCLE_OK: true");
                } catch (eCropRecycle) {
                    cropRecycleError = eCropRecycle;
                    log("[P3427] CROP_RECYCLE_ERROR: " + String(eCropRecycle));
                }
            } else {
                log("[P3427] CROP_RECYCLE_SKIPPED: crop not created");
            }

            log("[P3427] OCR_RESOURCE_STATE: cropCreated=" + cropCreated + ", cropRecycled=" + cropRecycled + ", ocrSessionCreated=" + ocrSessionCreated + ", ocrSessionReleased=" + ocrSessionReleased + ", cropRecycleError=" + (cropRecycleError == null ? "none" : String(cropRecycleError)) + ", ocrReleaseError=" + (ocrReleaseError == null ? "none" : String(ocrReleaseError)));
            log("[P3427] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; crop and OCR session handled in OCR block");

            if (ocrReleaseError != null || cropRecycleError != null) {
                ocrStatus = "RESOURCE_RELEASE_ERROR";
            }
        }
    }

    if (!ocrAttempted) {
        log("[P3427] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; no crop or OCR session resources created");
    }

    log("[P3427] OCR_ATTEMPTED: " + ocrAttempted);
    log("[P3427] OCR_STATUS: " + ocrStatus);
    log("[P3427] FIND_WAS_FOUND: " + (findError == null && findResult != null && findResult.found === true));
    log("[P3427] SAVE_OK: " + saveOk);

    if (!saveOk) {
        return "SAVE_ERROR";
    }

    if (findError != null) {
        return "FIND_API_ERROR";
    }

    if (findResult == null) {
        return "FIND_RESULT_NULL";
    }

    if (findResult.found !== true) {
        return "FIND_NOT_FOUND_OCR_SKIPPED";
    }

    return ocrStatus;
}

let finalStatus = "RUN_ERROR";

try {
    finalStatus = runPhase3427();
} catch (eRun) {
    log("[P3427] RUN_ERROR: " + String(eRun));
    finalStatus = "RUN_ERROR";
}

log("[P3427] STATUS: " + finalStatus);
log("[P3427] END");
