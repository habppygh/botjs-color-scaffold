var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var TARGET_ACTIVITY = "com.cocos.game.AppActivity";

var BUTTON_SAMPLE_X = 270;
var BUTTON_SAMPLE_Y = 935;
var EXPECTED_BUTTON_RGB = 0x55B435;

var CLICK_X = 360;
var CLICK_Y = 925;

var EXPECTED_WIDTH = 720;
var EXPECTED_HEIGHT = 1280;

var AFTER_CLICK_WAIT_MS = 5000;

var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 1.1 - Coordinate Click Test");
log("================================");

// 1. 自动截图授权
var autoGrant = require("auto.js");
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 截图权限申请失败");
    exit();
}

sleep(500);

// 2. 启动游戏
var launchGame = require("app.js");
var launchResult = launchGame();

log("[MAIN] launchResult: " + JSON.stringify(launchResult));

if (!launchResult || launchResult.success !== true) {
    log("[MAIN] ERROR: 启动失败，停止测试，不点击");
    exit();
}

// 3. 等待 launchResult.waitMs 后检查前台状态
log("[MAIN] 等待游戏加载 " + launchResult.waitMs + " 毫秒（来自 app.js）");
sleep(launchResult.waitMs);

var foregroundPackage = currentPackage();
var foregroundActivity = currentActivity();

log("[MAIN] Package: " + foregroundPackage);
log("[MAIN] Activity: " + foregroundActivity);

if (foregroundPackage !== TARGET_PACKAGE || foregroundActivity !== TARGET_ACTIVITY) {
    log("[MAIN] ERROR: 前台状态不符合预期，停止测试，不点击");
    exit();
}

// 4. 点击前截图
log("[MAIN] 保存点击前截图");
var beforeImg = captureScreen();

if (beforeImg == null) {
    log("[MAIN] ERROR: 点击前截图返回 null");
    exit();
}

var beforePath = dir + "/phase-1.1-before-click.png";
beforeImg.saveTo(beforePath);

log("[MAIN] Before screenshot saved: " + beforePath);
log("[MAIN] Before screenshot size: " + beforeImg.getWidth() + "x" + beforeImg.getHeight());

// 5. 点击前安全门禁
var buttonPixel = images.pixel(beforeImg, BUTTON_SAMPLE_X, BUTTON_SAMPLE_Y);
var buttonRGB = buttonPixel & 0xFFFFFF;
var buttonRGBText = "#" + ("000000" + buttonRGB.toString(16)).slice(-6).toUpperCase();

log("[MAIN] 安全门禁 - 按钮采样点: (" + BUTTON_SAMPLE_X + ", " + BUTTON_SAMPLE_Y + ")");
log("[MAIN] 安全门禁 - 按钮采样 RGB: " + buttonRGBText);

var gatePackage = foregroundPackage === TARGET_PACKAGE;
var gateActivity = foregroundActivity === TARGET_ACTIVITY;
var gateSize = beforeImg.getWidth() === EXPECTED_WIDTH && beforeImg.getHeight() === EXPECTED_HEIGHT;
var gateColor = buttonRGB === EXPECTED_BUTTON_RGB;

log("[MAIN] 门禁 package: " + gatePackage);
log("[MAIN] 门禁 activity: " + gateActivity);
log("[MAIN] 门禁 size(720x1280): " + gateSize);
log("[MAIN] 门禁 color(#55B435): " + gateColor);

if (!gatePackage || !gateActivity || !gateSize || !gateColor) {
    log("[MAIN] PHASE 1.1 BLOCKED");
    exit();
}

// 6. 执行一次真实点击（严格只调用一次）
var inputClick = require("input.js");
var clickResult = inputClick(CLICK_X, CLICK_Y);

log("[MAIN] click() 返回值: " + clickResult);

// 7. 点击后等待 5 秒，再截图并检查前台状态
log("[MAIN] 点击后等待 " + AFTER_CLICK_WAIT_MS + " 毫秒");
sleep(AFTER_CLICK_WAIT_MS);

var afterPackage = currentPackage();
var afterActivity = currentActivity();

log("[MAIN] 点击后 Package: " + afterPackage);
log("[MAIN] 点击后 Activity: " + afterActivity);

log("[MAIN] 保存点击后截图");
var afterImg = captureScreen();

if (afterImg == null) {
    log("[MAIN] ERROR: 点击后截图返回 null");
    exit();
}

var afterPath = dir + "/phase-1.1-after-click.png";
afterImg.saveTo(afterPath);

log("[MAIN] After screenshot saved: " + afterPath);
log("[MAIN] After screenshot size: " + afterImg.getWidth() + "x" + afterImg.getHeight());

// 8. 成功判定（不要求点击后 Activity 不变）
var stillInGame = afterPackage === TARGET_PACKAGE;

if (clickResult === true && stillInGame) {
    log("[MAIN] PHASE 1.1 CLICK TEST SUCCESS");
} else {
    log("[MAIN] ERROR: PHASE 1.1 CLICK TEST FAILED");
}

log("================================");