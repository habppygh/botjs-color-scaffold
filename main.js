var dir = engines.myEngine().cwd();
var IMAGE_PATH = dir + "/phase-1.1-before-click.png";
var TEMPLATE_PATH = dir + "/phase-1.3-login-button-template.png";

var EXPECTED_WIDTH = 720;
var EXPECTED_HEIGHT = 1280;

var CLIP_X = 256;
var CLIP_Y = 889;
var CLIP_W = 208;
var CLIP_H = 74;

log("================================");
log("Bot.js Color Scaffold");
log("Phase 1.3 - Template Match Test");
log("================================");

log("[MAIN] 原始截图: " + IMAGE_PATH);

// 1. 读取原始图片
var img = images.read(IMAGE_PATH);

if (img == null) {
    log("[MAIN] ERROR: 原始图片读取失败，停止测试");
    exit();
}

log("[MAIN] 原始图片尺寸: " + img.getWidth() + "x" + img.getHeight());

if (img.getWidth() !== EXPECTED_WIDTH || img.getHeight() !== EXPECTED_HEIGHT) {
    log("[MAIN] ERROR: 原始图片尺寸不是 720x1280，停止测试");
    img.recycle();
    exit();
}

// 2. 裁剪并保存模板（固定区域，不移动、不扩大）
var template = images.clip(img, CLIP_X, CLIP_Y, CLIP_W, CLIP_H);

if (template == null) {
    log("[MAIN] ERROR: images.clip 返回 null，停止测试");
    img.recycle();
    exit();
}

log("[MAIN] 模板裁剪区域: x=" + CLIP_X + ", y=" + CLIP_Y + ", w=" + CLIP_W + ", h=" + CLIP_H);
log("[MAIN] 模板尺寸: " + template.getWidth() + "x" + template.getHeight());

if (template.getWidth() !== CLIP_W || template.getHeight() !== CLIP_H) {
    log("[MAIN] ERROR: 模板尺寸不是 208x74，停止测试");
    template.recycle();
    img.recycle();
    exit();
}

template.saveTo(TEMPLATE_PATH);
log("[MAIN] 模板已保存: " + TEMPLATE_PATH);

// 3. 模板匹配（只调用一次，threshold 固定 0.9）
var imageTools = require("image.js");
var options = { threshold: 0.9 };

log("[MAIN] 调用 image.findImage(img, template, {threshold:0.9})");

var result = imageTools.findImage(img, template, options);

if (result != null) {
    log("[MAIN] 模板匹配返回坐标: (" + result.x + ", " + result.y + ")");
    log("[MAIN] 模板匹配返回是否为 null: false");
} else {
    log("[MAIN] 模板匹配返回是否为 null: true");
}

// 4. 释放图片对象（先模板，后原图）
template.recycle();
log("[MAIN] 已调用 template.recycle()");

img.recycle();
log("[MAIN] 已调用 img.recycle()");

// 5. 最终判定
if (result != null) {
    log("[MAIN] PHASE 1.3 TEMPLATE MATCH TEST SUCCESS");
} else {
    log("[MAIN] ERROR: PHASE 1.3 TEMPLATE MATCH TEST FAILED");
}

log("================================");