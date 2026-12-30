var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var TARGET_ACTIVITY = "com.cocos.game.AppActivity";

var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 1.0 - Configurable App Launch Test");
log("================================");

// 1. 申请截图权限
var autoGrant = require("auto.js");
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 截图权限申请失败");
    exit();
}

sleep(500);

// 2. 保存启动前截图
log("[MAIN] 保存启动前桌面截图");
captureScreen(dir + "/phase-1.0-before-launch.png");

// 3. 调用 app.js 启动游戏
var launchGame = require("app.js");
var launchResult = launchGame();

log("[MAIN] launchResult: " + JSON.stringify(launchResult));

if (!launchResult || typeof launchResult.waitMs !== "number") {
    log("[MAIN] ERROR: app.js 未返回有效的 waitMs");
    exit();
}

// 4. 使用 app.js 返回的等待时间（不在 main.js 写死固定值）
var waitMs = launchResult.waitMs;

log("[MAIN] 等待游戏加载 " + waitMs + " 毫秒（来自 app.js 的 LAUNCH_WAIT_MS）");
sleep(waitMs);

// 5. 读取最终前台状态
var finalPackage = currentPackage();
var finalActivity = currentActivity();

log("[MAIN] Final package: " + finalPackage);
log("[MAIN] Final activity: " + finalActivity);

// 6. 保存启动后截图
log("[MAIN] 保存启动后截图");
var afterImg = captureScreen();

if (afterImg == null) {
    log("[MAIN] ERROR: captureScreen 返回 null");
    exit();
}

var afterPath = dir + "/phase-1.0-after-launch.png";
afterImg.saveTo(afterPath);

log("[MAIN] Screenshot saved: " + afterPath);
log("[MAIN] Screenshot size: " + afterImg.getWidth() + "x" + afterImg.getHeight());

// 7. 最终成功或失败日志
var finalSuccess = launchResult.success === true &&
    finalPackage === TARGET_PACKAGE &&
    finalActivity === TARGET_ACTIVITY;

if (finalSuccess) {
    log("[MAIN] PHASE 1.0 APP LAUNCH TEST SUCCESS");
} else {
    log("[MAIN] ERROR: PHASE 1.0 APP LAUNCH TEST FAILED");
}

log("================================");