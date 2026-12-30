var dir = engines.myEngine().cwd();
var IMAGE_PATH = dir + "/phase-1.1-before-click.png";
var EXPECTED_WIDTH = 720;
var EXPECTED_HEIGHT = 1280;

log("================================");
log("Bot.js Color Scaffold");
log("Phase 1.2 - Multi-Color Detection Test");
log("================================");

log("[MAIN] 测试图片: " + IMAGE_PATH);

// 1. 读取已有截图（不重新截图、不启动游戏、不点击）
var img = images.read(IMAGE_PATH);

if (img == null) {
    log("[MAIN] ERROR: 图片读取失败，停止测试");
    exit();
}

log("[MAIN] 图片尺寸: " + img.getWidth() + "x" + img.getHeight());

if (img.getWidth() !== EXPECTED_WIDTH || img.getHeight() !== EXPECTED_HEIGHT) {
    log("[MAIN] ERROR: 图片尺寸不是 720x1280，停止测试");
    img.recycle();
    exit();
}

var findMultiColors = require("image.js");

// 2. 正向多点找色：按钮内部纯色点 #55B435 及上下左右相邻点
var firstColor = 0x55B435;
var colors = [
    [1, 0, 0x55B435],
    [0, 1, 0x55B435],
    [-1, 0, 0x55B435],
    [0, -1, 0x55B435]
];
var options = { threshold: 0 };

log("[MAIN] 正向测试: firstColor=0x55B435, colors=[[1,0,#55B435],[0,1,#55B435],[-1,0,#55B435],[0,-1,#55B435]], threshold=0");

var positiveResult = findMultiColors(img, firstColor, colors, options);
var positiveFound = positiveResult != null;

if (positiveResult != null) {
    log("[MAIN] 正向测试返回坐标: (" + positiveResult.x + ", " + positiveResult.y + ")");
}

log("[MAIN] 正向测试返回是否为 null: " + (positiveResult == null));

// 3. 反向多点找色：预期不存在的颜色 #FF00FF
var negativeFirstColor = 0xFF00FF;
var negativeColors = [
    [1, 0, 0xFF00FF]
];
var negativeOptions = { threshold: 0 };

log("[MAIN] 反向测试: firstColor=0xFF00FF, colors=[[1,0,#FF00FF]], threshold=0");

var negativeResult = findMultiColors(img, negativeFirstColor, negativeColors, negativeOptions);
var negativeIsNull = negativeResult == null;

log("[MAIN] 反向测试返回是否为 null: " + negativeIsNull);

// 4. 释放本地读取的图片
img.recycle();
log("[MAIN] 已调用 img.recycle()");

// 5. 最终判定
if (positiveFound && negativeIsNull) {
    log("[MAIN] PHASE 1.2 MULTI-COLOR TEST SUCCESS");
} else {
    log("[MAIN] ERROR: PHASE 1.2 MULTI-COLOR TEST FAILED");
}

log("================================");