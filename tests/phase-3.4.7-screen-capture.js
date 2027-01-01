/**
 * Phase 3.4.7：真实游戏画面截图可见性独立验证
 * 只启动游戏并截图，不进行游戏输入。
 */

log("[P347] START");

let autoGrant = require("./auto.js");

if (typeof autoGrant !== "function") {
    throw new Error("[P347] auto.js 未导出函数");
}

let granted = autoGrant();

if (granted !== true) {
    throw new Error("[P347] 截图权限申请失败");
}

log("[P347] SCREEN_CAPTURE_PERMISSION_GRANTED");

let launchGame = require("./app.js");

if (typeof launchGame !== "function") {
    throw new Error("[P347] app.js 未导出函数");
}

let launchResult = launchGame();

log("[P347] LAUNCH_RESULT: " + JSON.stringify(launchResult));

if (launchResult == null || launchResult.success !== true) {
    throw new Error("[P347] 游戏启动失败");
}

sleep(launchResult.waitMs);

let finalPackage = currentPackage();
let finalActivity = "";

try {
    finalActivity = currentActivity();
} catch (eActivity) {
    log("[P347] ACTIVITY_READ_ERROR: " + eActivity);
}

log("[P347] FINAL_PACKAGE: " + finalPackage);
log("[P347] FINAL_ACTIVITY: " + finalActivity);

if (finalPackage !== launchResult.packageName) {
    throw new Error("[P347] 前台包名与启动结果不一致");
}

let captured = captureScreen();

if (captured == null) {
    throw new Error("[P347] captureScreen 返回空");
}

log("[P347] CAPTURE_SCREEN_NON_NULL");

let outputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png";
let saveResult = images.save(captured, outputPath);

log("[P347] IMAGE_SAVE_RESULT: " + saveResult);
log("[P347] IMAGE_SAVE_PATH: " + outputPath);
log("[P347] STATUS: CAPTURE_SAVED");

log("[P347] END");
