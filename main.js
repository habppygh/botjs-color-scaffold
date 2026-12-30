/**
 * main.js
 * Bot.js Rhino 第一代图色脚手架
 *
 * Phase 0.4:
 * 1. 自动申请截图权限
 * 2. 获取 Image 对象
 * 3. 保存本轮截图
 * 4. 读取固定坐标像素
 * 5. 读取 RGB 通道
 * 6. 使用 detectsColor 验证正向和负向匹配
 */

// 固定测试坐标
var TEST_X = 360;
var TEST_Y = 640;

log("================================");
log("Bot.js Color Scaffold");
log("Phase 0.4 - Pixel Test");
log("================================");

// 加载自动授权模块
var autoGrant = require("auto.js");

// 自动申请截图权限
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 自动授权失败");
    exit();
}

// 等待截图权限初始化
sleep(500);

// 获取当前脚本目录
var dir = engines.myEngine().cwd();

// 获取一张截图
log("[COLOR] 开始获取截图");

var img = captureScreen();

if (img == null) {
    log("[COLOR] ERROR: captureScreen 返回 null");
    exit();
}

// 获取截图尺寸
var width = img.getWidth();
var height = img.getHeight();

log("[COLOR] Image width: " + width);
log("[COLOR] Image height: " + height);

// 检查坐标是否在图片范围内
if (
    TEST_X < 0 ||
    TEST_Y < 0 ||
    TEST_X >= width ||
    TEST_Y >= height
) {
    log("[COLOR] ERROR: 测试坐标超出图片范围");
    exit();
}

// 保存本轮截图
var path = dir + "/round-02-color-test.png";

img.saveTo(path);

log("[COLOR] Screenshot saved: " + path);

// 读取指定坐标的像素颜色
var pixelColor = images.pixel(img, TEST_X, TEST_Y);

log("[COLOR] Pixel coordinate: (" + TEST_X + ", " + TEST_Y + ")");
log("[COLOR] Pixel ARGB: " + colors.toString(pixelColor));

// 提取 RGB 通道
var red = colors.red(pixelColor);
var green = colors.green(pixelColor);
var blue = colors.blue(pixelColor);
var alpha = colors.alpha(pixelColor);

log("[COLOR] Alpha: " + alpha);
log("[COLOR] Red: " + red);
log("[COLOR] Green: " + green);
log("[COLOR] Blue: " + blue);

// 使用刚刚读取的像素颜色建立测试目标
var expectedColor = colors.rgb(red, green, blue);

log("[COLOR] Expected RGB: " + colors.toString(expectedColor));

// 正向匹配：当前坐标应该匹配刚刚读取的颜色
var match = images.detectsColor(
    img,
    expectedColor,
    TEST_X,
    TEST_Y,
    0,
    "equal"
);

log("[COLOR] Positive match: " + match);

// 负向匹配：使用 RGB 反色，应该不匹配
var negativeColor = colors.rgb(
    255 - red,
    255 - green,
    255 - blue
);

log("[COLOR] Negative test RGB: " + colors.toString(negativeColor));

var negativeMatch = images.detectsColor(
    img,
    negativeColor,
    TEST_X,
    TEST_Y,
    0,
    "equal"
);

log("[COLOR] Negative match: " + negativeMatch);

// 最终验收
if (match === true && negativeMatch === false) {
    log("[MAIN] COLOR API TEST SUCCESS");
} else {
    log("[MAIN] ERROR: COLOR API TEST FAILED");
}

log("================================");