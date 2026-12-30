/**
 * image.js
 * Bot.js 第一代 Rhino
 * 图像识别封装
 */

// 多点找色
function findMultiColors(img, firstColor, colors, options) {
    log("[IMAGE] 多点找色开始");

    let point = images.findMultiColors(
        img,
        firstColor,
        colors,
        options
    );

    if (point != null) {
        log("[IMAGE] 多点找色找到坐标: (" + point.x + ", " + point.y + ")");
    } else {
        log("[IMAGE] 多点找色未找到");
    }

    return point;
}

// 模板找图
function findImage(img, template, options) {
    log("[IMAGE] 模板找图开始");

    let point = images.findImage(img, template, options);

    if (point != null) {
        log("[IMAGE] 模板找到坐标: (" + point.x + ", " + point.y + ")");
    } else {
        log("[IMAGE] 模板未找到");
    }

    return point;
}

module.exports = {
    findMultiColors: findMultiColors,
    findImage: findImage
};