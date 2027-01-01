/**
 * Phase 3.4.8
 * 真实游戏登录按钮多点找色独立验证
 * 只查找，不点击。
 */

log("[P348] START");

let expectedPackage = "com.ninestudio.qycs.cn";

let currentPkg = currentPackage();

log("[P348] CURRENT_PACKAGE: " + currentPkg);

if (currentPkg !== expectedPackage) {
    throw new Error("[P348] 游戏不在前台，停止测试");
}

// 使用与 main.js 相同的模块加载写法
let autoGrant = require("auto.js");

if (typeof autoGrant !== "function") {
    throw new Error("[P348] auto.js 模块加载失败");
}

let granted = autoGrant();

if (granted !== true) {
    throw new Error("[P348] 截图权限申请失败");
}

log("[P348] SCREEN_CAPTURE_PERMISSION_GRANTED");

// 使用 main.js 相同的 bare require 写法
let buttonTools = require("button.js");

if (buttonTools == null || typeof buttonTools.find !== "function") {
    throw new Error("[P348] button.find 模块加载失败");
}

log("[P348] BUTTON_FIND_FUNCTION_OK");

// 与 main.js 完全相同的进入游戏按钮 Helper
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';

// 与 main.js 完全相同的 threshold 覆盖
let ENTER_THRESHOLD_OVERRIDE = 50;

let captured = captureScreen();

if (captured == null) {
    throw new Error("[P348] captureScreen 返回空");
}

log("[P348] CAPTURE_SCREEN_NON_NULL");

let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let saveResult = images.save(captured, outputPath);

log("[P348] IMAGE_SAVE_RESULT: " + saveResult);

if (saveResult !== true) {
    throw new Error("[P348] 截图保存失败");
}

log("[P348] IMAGE_SAVE_PATH: " + outputPath);

let findResult = null;
let findError = null;

try {
    findResult = buttonTools.find(
        captured,
        ENTER_GAME_HELPER,
        {
            threshold: ENTER_THRESHOLD_OVERRIDE
        }
    );
} catch (eFind) {
    findError = String(eFind);
}

if (findError != null) {
    log("[P348] FIND_ERROR: " + findError);
    log("[P348] STATUS: FIND_ERROR");
} else {
    log("[P348] FIND_RESULT: " + JSON.stringify(findResult));

    if (findResult != null && findResult.found === true) {
        log("[P348] FOUND_X: " + findResult.x);
        log("[P348] FOUND_Y: " + findResult.y);
        log("[P348] STATUS: BUTTON_FOUND");
    } else {
        log("[P348] STATUS: BUTTON_NOT_FOUND");
    }
}

log("[P348] END");
