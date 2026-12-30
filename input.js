/**
 * input.js
 * Bot.js 第一代 Rhino
 * 坐标点击封装
 */
module.exports = function (x, y) {
    log("[INPUT] 点击坐标: (" + x + ", " + y + ")");

    var result = click(x, y);

    log("[INPUT] 点击结果: " + result);

    return result;
};