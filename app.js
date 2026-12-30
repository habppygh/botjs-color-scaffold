/**
 * app.js
 * Bot.js Rhino 第一代
 *
 * 职责：启动指定游戏
 */

module.exports = function () {
    var packageName = "com.ninestudio.qycs.cn";

    log("[APP] 开始启动次神：光之觉醒");
    log("[APP] Package: " + packageName);

    var result = app.launch(packageName);

    log("[APP] Launch result: " + result);

    return result;
};