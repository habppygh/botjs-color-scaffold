var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var TARGET_ACTIVITY = "com.cocos.game.AppActivity";

var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 1.4 - Final Integrated Flow");
log("================================");

// 1. 截图权限：调用 auto.js 自动授权
var autoGrant = require("auto.js");
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 截图权限申请失败，流程停止");
    exit();
}

sleep(500);

// 2. 启动前截图（captureScreen(path) 直接保存，不创建 Image 对象）
var beforePath = dir + "/phase-1.4-before.png";
log("[MAIN] 保存启动前截图: " + beforePath);
captureScreen(beforePath);

// 3. 调用 app.js 启动游戏（应用名称优先，包名降级）
var launchGame = require("app.js");
var launchResult = launchGame();

log("[MAIN] launchResult: " + JSON.stringify(launchResult));

if (!launchResult || launchResult.success !== true) {
    log("[MAIN] ERROR: 应用启动失败，流程停止");
    exit();
}

// 4. 按 app.js 返回的 waitMs 等待游戏加载（不在 main.js 写死等待时间）
log("[MAIN] 等待游戏加载 " + launchResult.waitMs + " 毫秒（来自 app.js）");
sleep(launchResult.waitMs);

// 5. 启动后截图（captureScreen(path) 直接保存 PNG，不需要也不可以 recycle）
var afterPath = dir + "/phase-1.4-after.png";
log("[MAIN] 保存启动后截图: " + afterPath);
captureScreen(afterPath);

// 6. 用 images.read 重新读取截图，验证文件可读并记录宽高
var img = images.read(afterPath);

if (img == null) {
    log("[MAIN] ERROR: 启动后截图读取失败");
    exit();
}

var width = img.getWidth();
var height = img.getHeight();

log("[MAIN] 启动后截图实际尺寸: " + width + "x" + height);

// 记录当前前台状态
var finalPackage = currentPackage();
var finalActivity = currentActivity();

log("[MAIN] Final package: " + finalPackage);
log("[MAIN] Final activity: " + finalActivity);

// 7. 释放 images.read 创建的图片对象（只释放 img，不释放 captureScreen 对象）
img.recycle();
log("[MAIN] 已调用 img.recycle()");

// 8. 最终成功或失败日志
var finalSuccess = launchResult.success === true &&
    finalPackage === TARGET_PACKAGE &&
    finalActivity === TARGET_ACTIVITY &&
    width > 0 && height > 0;

if (finalSuccess) {
    log("[MAIN] PHASE 1.4 FINAL FLOW SUCCESS");
} else {
    log("[MAIN] ERROR: PHASE 1.4 FINAL FLOW FAILED");
}

log("================================");