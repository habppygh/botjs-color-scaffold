/**
 * image.js
 * Bot.js 第一代 Rhino
 * 多点找色封装
 */
module.exports = function (img, firstColor, colors, options) {
    log("[IMAGE] 多点找色开始");

    var point = images.findMultiColors(img, firstColor, colors, options);

    if (point != null) {
        log("[IMAGE] 找到坐标: (" + point.x + ", " + point.y + ")");
    } else {
        log("[IMAGE] 未找到，返回 null");
    }

    return point;
};