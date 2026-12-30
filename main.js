/**
 * main.js
 * Bot.js Color Scaffold
 *
 * Phase 0.6 - App Launch Test
 */

var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var MAX_WAIT = 60;
var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 0.6 - App Launch Test");
log("================================");

// 1. 自动申请截图权限
var autoGrant = require("auto.js");
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 截图权限申请失败");
    exit();
}

sleep(500);

// 2. 启动前截图
log("[MAIN] 保存启动前桌面截图");

captureScreen(dir + "/round-03-before-launch.png");

// 3. 调用 App 启动封装
var launchGame = require("app.js");
var launchResult = launchGame();

if (launchResult !== true) {
    log("[MAIN] ERROR: app.launch 返回 false");
    exit();
}

// 4. 启动过程截图
sleep(500);

log("[MAIN] 保存启动过程截图");

captureScreen(dir + "/round-03-during-launch.png");

// 5. 等待目标游戏进入前台
var attempts = 0;
var foregroundPackage = currentPackage();

while (
    foregroundPackage !== TARGET_PACKAGE &&
    attempts < MAX_WAIT
) {
    sleep(500);
    attempts++;
    foregroundPackage = currentPackage();
}

// 6. 读取前台 Activity
var foregroundActivity = currentActivity();

log("[MAIN] Launch attempts: " + attempts);
log("[MAIN] Foreground package: " + foregroundPackage);
log("[MAIN] Foreground activity: " + foregroundActivity);

// 7. 启动后截图
sleep(500);

log("[MAIN] 保存启动后截图");

captureScreen(dir + "/round-03-after-launch.png");

// 8. 最终验收
if (foregroundPackage === TARGET_PACKAGE) {
    log("[MAIN] APP LAUNCH TEST SUCCESS");
} else {
    log("[MAIN] ERROR: APP LAUNCH TEST FAILED");
}

log("================================");