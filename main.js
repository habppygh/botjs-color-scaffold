/**
 * main.js
 * Bot.js Color Scaffold
 *
 * Phase 0.6.1 - App Launch Render Wait Test
 */

var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var MAX_WAIT = 60;
var RENDER_WAIT = 30000;
var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 0.6.1 - App Launch Render Wait Test");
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
captureScreen(dir + "/round-03-1-before-launch.png");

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
captureScreen(dir + "/round-03-1-during-launch.png");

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

var foregroundActivity = currentActivity();

log("[MAIN] Launch attempts: " + attempts);
log("[MAIN] Foreground package: " + foregroundPackage);
log("[MAIN] Foreground activity: " + foregroundActivity);

if (foregroundPackage !== TARGET_PACKAGE) {
    log("[MAIN] ERROR: 目标游戏未进入前台");
    exit();
}

// 6. 等待游戏引擎完成初始渲染
log("[MAIN] 等待游戏初始渲染 30 秒");
sleep(RENDER_WAIT);

// 7. 重新检查前台状态
foregroundPackage = currentPackage();
foregroundActivity = currentActivity();

log("[MAIN] Final foreground package: " + foregroundPackage);
log("[MAIN] Final foreground activity: " + foregroundActivity);

// 8. 保存启动后截图
log("[MAIN] 保存启动后截图");
captureScreen(dir + "/round-03-1-after-launch.png");

// 9. 最终检查
if (
    foregroundPackage === TARGET_PACKAGE &&
    foregroundActivity === "com.cocos.game.AppActivity"
) {
    log("[MAIN] APP LAUNCH RENDER WAIT TEST SUCCESS");
} else {
    log("[MAIN] ERROR: 最终前台状态不符合预期");
}

log("================================");