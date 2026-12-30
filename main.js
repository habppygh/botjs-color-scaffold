var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
var TARGET_ACTIVITY = "com.cocos.game.AppActivity";

var RENDER_WAIT = 30000;

var BUTTON_X = 270;
var BUTTON_Y = 935;
var OUTSIDE_X = 490;
var OUTSIDE_Y = 930;

var EXPECTED_BUTTON_RGB = 0x55B435;
var EXPECTED_OUTSIDE_RGB = 0x081D40;

var dir = engines.myEngine().cwd();

log("================================");
log("Bot.js Color Scaffold");
log("Phase 0.8 - Login Pixel Recognition Test");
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
captureScreen(dir + "/round-05-before-launch.png");

// 3. 启动游戏
var launchGame = require("app.js");
var launchResult = launchGame();

if (launchResult !== true) {
    log("[MAIN] ERROR: app.launch 返回 false");
    exit();
}

// 4. 等待游戏进入前台
var attempts = 0;
var foregroundPackage = currentPackage();

while (foregroundPackage !== TARGET_PACKAGE && attempts < 60) {
    sleep(500);
    attempts++;
    foregroundPackage = currentPackage();
}

if (foregroundPackage !== TARGET_PACKAGE) {
    log("[MAIN] ERROR: 游戏未进入前台");
    log("[MAIN] Package: " + foregroundPackage);
    exit();
}

var foregroundActivity = currentActivity();

log("[MAIN] Foreground package: " + foregroundPackage);
log("[MAIN] Foreground activity: " + foregroundActivity);

// 5. 等待游戏渲染
log("[MAIN] 等待游戏初始渲染 30 秒");
sleep(RENDER_WAIT);

// 6. 再次检查前台状态
foregroundPackage = currentPackage();
foregroundActivity = currentActivity();

log("[MAIN] Final package: " + foregroundPackage);
log("[MAIN] Final activity: " + foregroundActivity);

if (foregroundPackage !== TARGET_PACKAGE ||
    foregroundActivity !== TARGET_ACTIVITY) {
    log("[MAIN] ERROR: 最终前台状态不符合预期");
    exit();
}

// 7. 获取真实截图并保存
log("[MAIN] 获取游戏登录界面截图");

var img = captureScreen();

if (img == null) {
    log("[MAIN] ERROR: captureScreen 返回 null");
    exit();
}

var screenshotPath = dir + "/round-05-login-pixel-test.png";
img.saveTo(screenshotPath);

log("[MAIN] Screenshot saved: " + screenshotPath);

// 8. 读取按钮内部像素
var buttonPixel = images.pixel(img, BUTTON_X, BUTTON_Y);
var buttonRGB = buttonPixel & 0xFFFFFF;

log("[MAIN] Button pixel ARGB: " + buttonPixel);
log("[MAIN] Button pixel RGB: #" +
    ("000000" + buttonRGB.toString(16)).slice(-6).toUpperCase());

// 9. 读取按钮外部像素
var outsidePixel = images.pixel(img, OUTSIDE_X, OUTSIDE_Y);
var outsideRGB = outsidePixel & 0xFFFFFF;

log("[MAIN] Outside pixel ARGB: " + outsidePixel);
log("[MAIN] Outside pixel RGB: #" +
    ("000000" + outsideRGB.toString(16)).slice(-6).toUpperCase());

// 10. 正向与负向验证
var buttonMatch = buttonRGB === EXPECTED_BUTTON_RGB;
var outsideNegative = outsideRGB !== EXPECTED_BUTTON_RGB;

log("[MAIN] Button positive match: " + buttonMatch);
log("[MAIN] Outside negative check: " + outsideNegative);

if (buttonMatch && outsideNegative) {
    log("[MAIN] LOGIN BUTTON PIXEL TEST SUCCESS");
} else {
    log("[MAIN] ERROR: LOGIN BUTTON PIXEL TEST FAILED");
}

log("================================");