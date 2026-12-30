/**
 * main.js
 * Bot.js Rhino 第一代图色脚手架
 *
 * 主入口。
 */

log("================================");
log("Bot.js Color Scaffold");
log("================================");

// 加载自动授权模块
var autoGrant = require("auto.js");

// 执行自动授权
var granted = autoGrant();

if (!granted) {
    log("[MAIN] ERROR: 自动授权失败");
    exit();
}

// 等待截图权限初始化
sleep(500);

// 获取当前脚本目录
var dir = engines.myEngine().cwd();

// 第一张截图保存位置
var path = dir + "/first.png";

log("[MAIN] 开始截取第一张图片");

// 直接保存 PNG
captureScreen(path);

log("[MAIN] 截图保存位置: " + path);
log("[MAIN] FIRST SCREENSHOT SUCCESS");
log("================================");