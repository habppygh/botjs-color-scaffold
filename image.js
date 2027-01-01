/**
 * image.js
 * Bot.js 第一代 Rhino
 * 图像识别封装（Phase 2.0：多点找色引擎 V1；Phase 2.4：定点多点比色封装；Phase 2.5：命名模板定点比色）
 */

let SCREEN_WIDTH = 720;
let SCREEN_HEIGHT = 1280;

// ============================================================
// 颜色模板配置区
// 以后新增按钮/目标：只在 COLOR_TEMPLATES 里加一项即可。
// 格式：
// "模板名": {
//     firstColor: "#rrggbb" 或 0xRRGGBB,
//     colors: [[dx, dy, "#rrggbb"], ...],
//     region: [x, y, width, height],
//     threshold: 0~255
// }
// ============================================================
let COLOR_TEMPLATES = {
    "登录按钮_绿": {
        firstColor: "#55b435",
        colors: [
            [1, 0, "#55b435"],
            [0, 1, "#55b435"],
            [-1, 0, "#55b435"],
            [0, -1, "#55b435"]
        ],
        region: [0, 0, 720, 1280],
        threshold: 0
    }
};

// 判断是不是合法的颜色：数字 0x000000~0xFFFFFF 或字符串 #RRGGBB / RRGGBB
function isValidColor(color) {
    if (typeof color === "number") {
        return isFinite(color) &&
            Math.floor(color) === color &&
            color >= 0 &&
            color <= 0xFFFFFF;
    }

    if (typeof color === "string") {
        return /^#?[0-9a-fA-F]{6}$/.test(color);
    }

    return false;
}

// 把字符串颜色统一成小写 #rrggbb
function normalizeHexColor(color, fieldName) {
    if (typeof color !== "string") {
        throw new Error("[IMAGE] " + fieldName + " 必须是六位 RGB 颜色");
    }

    let text = color.trim();

    if (text.charAt(0) === "#") {
        text = text.substring(1);
    }

    if (!/^[0-9a-fA-F]{6}$/.test(text)) {
        throw new Error("[IMAGE] " + fieldName + " 必须是合法的六位 RGB 颜色: " + color);
    }

    return String("#" + text.toLowerCase());
}

// 严格解析整数文本（只允许可选负号 + 数字）
function parseIntStrict(text, fieldName) {
    let value = String(text).trim();

    if (!/^-?\d+$/.test(value)) {
        throw new Error("[IMAGE] " + fieldName + " 必须是整数: " + text);
    }

    return parseInt(value, 10);
}

// 检查 region：[x, y, width, height]，四个整数，且不超出 720x1280
function validateRegion(region) {
    if (!Array.isArray(region) || region.length !== 4) {
        throw new Error("[IMAGE] region 必须是四个整数 [x, y, width, height]");
    }

    for (let i = 0; i < 4; i++) {
        if (typeof region[i] !== "number" || Math.floor(region[i]) !== region[i]) {
            throw new Error("[IMAGE] region 必须是四个整数 [x, y, width, height]");
        }
    }

    let x = region[0];
    let y = region[1];
    let width = region[2];
    let height = region[3];

    if (x < 0 || y < 0 || width <= 0 || height <= 0) {
        throw new Error("[IMAGE] region 坐标或宽高不合法: " + region.join(","));
    }

    if (x + width > SCREEN_WIDTH || y + height > SCREEN_HEIGHT) {
        throw new Error("[IMAGE] region 超出 " + SCREEN_WIDTH + "x" + SCREEN_HEIGHT + " 屏幕范围: " + region.join(","));
    }
}

// 检查 threshold：0~255 的数字
function validateThreshold(threshold) {
    if (typeof threshold !== "number" || !isFinite(threshold) || threshold < 0 || threshold > 255) {
        throw new Error("[IMAGE] threshold 必须是 0~255 的数字");
    }
}

// 检查定点比色的起始坐标：有限整数，且位于 720x1280 屏幕范围内
function validatePoint(x, y) {
    if (typeof x !== "number" || !isFinite(x) || Math.floor(x) !== x) {
        throw new Error("[IMAGE] 起始点 x 必须是有限整数");
    }

    if (typeof y !== "number" || !isFinite(y) || Math.floor(y) !== y) {
        throw new Error("[IMAGE] 起始点 y 必须是有限整数");
    }

    if (x < 0 || x >= SCREEN_WIDTH || y < 0 || y >= SCREEN_HEIGHT) {
        throw new Error("[IMAGE] 起始点坐标超出 " + SCREEN_WIDTH + "x" + SCREEN_HEIGHT + " 屏幕范围: (" + x + ", " + y + ")");
    }
}

// 检查基准颜色
function validateFirstColor(firstColor) {
    if (!isValidColor(firstColor)) {
        throw new Error("[IMAGE] 基准颜色必须是合法的六位 RGB 颜色");
    }
}

// 检查偏移点数组：不能为空，每项 [整数dx, 整数dy, 合法颜色]
function validateColorPoints(colors) {
    if (!Array.isArray(colors) || colors.length === 0) {
        throw new Error("[IMAGE] 颜色点数组 colors 不能为空");
    }

    for (let i = 0; i < colors.length; i++) {
        let item = colors[i];

        if (!Array.isArray(item) || item.length !== 3) {
            throw new Error("[IMAGE] 第 " + (i + 1) + " 个偏移点必须是 [dx, dy, color]");
        }

        if (typeof item[0] !== "number" || !isFinite(item[0]) || Math.floor(item[0]) !== item[0]) {
            throw new Error("[IMAGE] 第 " + (i + 1) + " 个偏移点的 dx 必须是有限整数");
        }

        if (typeof item[1] !== "number" || !isFinite(item[1]) || Math.floor(item[1]) !== item[1]) {
            throw new Error("[IMAGE] 第 " + (i + 1) + " 个偏移点的 dy 必须是有限整数");
        }

        if (!isValidColor(item[2])) {
            throw new Error("[IMAGE] 第 " + (i + 1) + " 个偏移点的颜色不合法");
        }
    }
}

// 检查多点找色/定点比色的 options（region / threshold 可选，但传了就必须合法）
function validateOptions(options) {
    if (options == null) {
        return;
    }

    if (typeof options !== "object") {
        throw new Error("[IMAGE] options 必须是对象");
    }

    if (options.region != null) {
        validateRegion(options.region);
    }

    if (options.threshold != null) {
        validateThreshold(options.threshold);
    }
}

// 多点找色（底层统一入口）
function findMultiColors(img, firstColor, colors, options) {
    if (img == null) {
        throw new Error("[IMAGE] img 不能为空");
    }

    validateFirstColor(firstColor);
    validateColorPoints(colors);
    validateOptions(options);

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

// 定点多点比色（判断指定坐标及其偏移点是否匹配，返回原生布尔值）
function detectsMultiColors(img, x, y, firstColor, colors, options) {
    if (img == null) {
        throw new Error("[IMAGE] img 不能为空");
    }

    validatePoint(x, y);
    validateFirstColor(firstColor);
    validateColorPoints(colors);
    validateOptions(options);

    log("[IMAGE] 多点比色开始: (" + x + ", " + y + ")");

    let matched = images.detectsMultiColors(
        img,
        x,
        y,
        firstColor,
        colors,
        options
    );

    log("[IMAGE] 多点比色结果: " + matched);

    return matched;
}

// 按模板名做定点多点比色（使用模板的 firstColor、colors、threshold；不使用 region）
function detectsByName(img, x, y, name) {
    if (typeof name !== "string" || name.length === 0) {
        throw new Error("[IMAGE] 模板名称不能为空");
    }

    if (!Object.prototype.hasOwnProperty.call(COLOR_TEMPLATES, name)) {
        throw new Error("[IMAGE] 不存在的颜色模板: " + name);
    }

    let template = COLOR_TEMPLATES[name];

    return detectsMultiColors(
        img,
        x,
        y,
        template.firstColor,
        template.colors,
        {
            threshold: template.threshold
        }
    );
}

// 按模板名做多点找色
function findByName(img, name) {
    if (typeof name !== "string" || name.length === 0) {
        throw new Error("[IMAGE] 模板名称不能为空");
    }

    if (!Object.prototype.hasOwnProperty.call(COLOR_TEMPLATES, name)) {
        throw new Error("[IMAGE] 不存在的颜色模板: " + name);
    }

    let template = COLOR_TEMPLATES[name];

    validateFirstColor(template.firstColor);
    validateColorPoints(template.colors);
    validateRegion(template.region);
    validateThreshold(template.threshold);

    return findMultiColors(
        img,
        template.firstColor,
        template.colors,
        {
            region: template.region,
            threshold: template.threshold
        }
    );
}

// 解析格式 1：new array("dm/449/909","399,859,584,1001","0059c7","58|16|ffffff,...",0.9,1)
function parseFormat1(text) {
    let match = /^new\s+array\s*\(\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*([0-9]+(?:\.[0-9]+)?)\s*,\s*([^,()]+?)\s*\)$/i.exec(text);

    if (match == null) {
        throw new Error("[IMAGE] 格式 1 解析失败：不支持的 new array 格式");
    }

    let source = match[1];
    let regionText = match[2];
    let firstColor = normalizeHexColor(match[3], "基准颜色");
    let pointsText = match[4];
    let similarity = Number(match[5]);
    let extra = match[6].trim();

    if (!(similarity >= 0 && similarity <= 1)) {
        throw new Error("[IMAGE] 格式 1 解析失败：相似度必须在 0~1 之间");
    }

    let regionParts = regionText.split(",");

    if (regionParts.length !== 4) {
        throw new Error("[IMAGE] 格式 1 解析失败：region 必须是 x1,y1,x2,y2");
    }

    let x1 = parseIntStrict(regionParts[0], "region x1");
    let y1 = parseIntStrict(regionParts[1], "region y1");
    let x2 = parseIntStrict(regionParts[2], "region x2");
    let y2 = parseIntStrict(regionParts[3], "region y2");
    let region = [x1, y1, x2 - x1, y2 - y1];
    validateRegion(region);

    if (pointsText.trim().length === 0) {
        throw new Error("[IMAGE] 格式 1 解析失败：颜色点不能为空");
    }

    let pointParts = pointsText.split(",");
    let colors = [];

    for (let i = 0; i < pointParts.length; i++) {
        let segment = pointParts[i].trim();
        let subParts = segment.split("|");

        if (subParts.length !== 3) {
            throw new Error("[IMAGE] 格式 1 解析失败：偏移点格式应为 dx|dy|color，实际为 " + segment);
        }

        let dx = parseIntStrict(subParts[0], "偏移点 dx");
        let dy = parseIntStrict(subParts[1], "偏移点 dy");
        let color = normalizeHexColor(subParts[2], "偏移点颜色");
        colors.push([dx, dy, color]);
    }

    validateColorPoints(colors);

    let threshold = Math.round(255 - similarity * 255);
    validateThreshold(threshold);

    return {
        firstColor: firstColor,
        colors: colors,
        region: region,
        threshold: threshold,
        meta: {
            format: "dm",
            source: source,
            extra: extra
        }
    };
}

// 解析格式 2："#0059c7",[[58,16,"#ffffff"],...],{region:[399,859,185,142],threshold:[26]}
function parseFormat2(text) {
    let headMatch = /^"([^"]*)"\s*,\s*/.exec(text);

    if (headMatch == null) {
        throw new Error("[IMAGE] 格式 2 解析失败：缺少基准颜色");
    }

    let firstColor = normalizeHexColor(headMatch[1], "基准颜色");
    let rest = text.substring(headMatch[0].length);

    if (rest.charAt(0) !== "[") {
        throw new Error("[IMAGE] 格式 2 解析失败：缺少颜色点数组");
    }

    let depth = 0;
    let endIndex = -1;

    for (let i = 0; i < rest.length; i++) {
        let ch = rest.charAt(i);

        if (ch === "[") {
            depth++;
        } else if (ch === "]") {
            depth--;
            if (depth === 0) {
                endIndex = i;
                break;
            }
        }
    }

    if (endIndex < 0) {
        throw new Error("[IMAGE] 格式 2 解析失败：颜色点数组括号不匹配");
    }

    let pointsText = rest.substring(0, endIndex + 1);
    let tail = rest.substring(endIndex + 1).trim();

    if (tail.charAt(0) !== ",") {
        throw new Error("[IMAGE] 格式 2 解析失败：缺少 options 对象");
    }

    tail = tail.substring(1).trim();

    let inner = pointsText.substring(1, pointsText.length - 1).trim();

    if (inner.length === 0) {
        throw new Error("[IMAGE] 颜色点数组不能为空");
    }

    let pointRegex = /\[\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*"([^"]*)"\s*\]/g;
    let pointMatch = pointRegex.exec(inner);
    let colors = [];

    while (pointMatch != null) {
        colors.push([
            parseInt(pointMatch[1], 10),
            parseInt(pointMatch[2], 10),
            normalizeHexColor(pointMatch[3], "偏移点颜色")
        ]);
        pointMatch = pointRegex.exec(inner);
    }

    let leftover = inner.replace(/\[\s*-?\d+\s*,\s*-?\d+\s*,\s*"[^"]*"\s*\]/g, "");
    let commaCount = 0;

    for (let j = 0; j < leftover.length; j++) {
        if (leftover.charAt(j) === ",") {
            commaCount++;
        }
    }

    let leftoverWithoutComma = leftover.replace(/,/g, "").trim();

    if (colors.length === 0 || leftoverWithoutComma.length !== 0 || commaCount !== colors.length - 1) {
        throw new Error("[IMAGE] 格式 2 解析失败：颜色点数组格式不正确");
    }

    validateColorPoints(colors);

    let optionsRegex = /^\{\s*region\s*:\s*\[\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\]\s*,\s*threshold\s*:\s*(?:\[\s*(-?\d+(?:\.\d+)?)\s*\]|(-?\d+(?:\.\d+)?))\s*\}$/;
    let optionsMatch = optionsRegex.exec(tail);

    if (optionsMatch == null) {
        throw new Error("[IMAGE] 格式 2 解析失败：不支持的 options 格式");
    }

    let region = [
        parseInt(optionsMatch[1], 10),
        parseInt(optionsMatch[2], 10),
        parseInt(optionsMatch[3], 10),
        parseInt(optionsMatch[4], 10)
    ];
    validateRegion(region);

    let thresholdText = optionsMatch[5] != null ? optionsMatch[5] : optionsMatch[6];
    let threshold = Number(thresholdText);
    validateThreshold(threshold);

    return {
        firstColor: firstColor,
        colors: colors,
        region: region,
        threshold: threshold,
        meta: {
            format: "autojs"
        }
    };
}

// 解析综合图色助手格式（格式 1 / 格式 2），失败直接抛出明确错误，不返回半成品
function parseHelperFormat(text) {
    if (typeof text !== "string") {
        throw new Error("[IMAGE] 图色助手格式必须是字符串");
    }

    let source = text.trim();

    if (source.length === 0) {
        throw new Error("[IMAGE] 图色助手格式不能为空");
    }

    if (source.charAt(source.length - 1) === ";") {
        source = source.substring(0, source.length - 1).trim();
    }

    if (/^new\s+array\s*\(/i.test(source)) {
        return parseFormat1(source);
    }

    if (source.charAt(0) === "\"") {
        return parseFormat2(source);
    }

    throw new Error("[IMAGE] 不支持的图色助手格式");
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

// ============================================================
// Phase 3.4.28.5：统一截图权限门禁与安全截图入口
// 纯图像处理函数（findMultiColors / detectsMultiColors / findImage）
// 继续只处理调用方传入的 Image，不在这里申请系统截图权限。
// ============================================================

function isValidScreenCaptureOptions(options) {
    return options !== null && typeof options === "object" && !Array.isArray(options);
}

function queryScreenCapturePermission() {
    try {
        if (typeof $images === "undefined" || $images == null || typeof $images.getScreenCaptureOptions !== "function") {
            return {
                status: "API_UNAVAILABLE",
                options: null,
                error: null
            };
        }

        let options = $images.getScreenCaptureOptions();

        if (options === null) {
            return {
                status: "NOT_GRANTED",
                options: null,
                error: null
            };
        }

        if (isValidScreenCaptureOptions(options)) {
            return {
                status: "GRANTED",
                options: options,
                error: null
            };
        }

        return {
            status: "INVALID_RETURN",
            options: options,
            error: null
        };
    } catch (e) {
        return {
            status: "QUERY_EXCEPTION",
            options: null,
            error: e
        };
    }
}

function logPermissionQueryFailure(action, result) {
    if (result.status === "API_UNAVAILABLE") {
        log("[IMAGE] ERROR: " + action + "失败: $images.getScreenCaptureOptions 不可用");
    } else if (result.status === "QUERY_EXCEPTION") {
        log("[IMAGE] ERROR: " + action + "异常: " + result.error);
    } else if (result.status === "INVALID_RETURN") {
        log("[IMAGE] ERROR: " + action + "返回值类型非法: " + typeof result.options);
    } else {
        log("[IMAGE] ERROR: " + action + "失败: status=" + result.status);
    }
}

// 统一截图权限门禁：返回 true 才允许继续截图/图像操作，其他情况一律 false
function ensureScreenCapture() {
    let permission = queryScreenCapturePermission();

    if (permission.status === "GRANTED") {
        log("[IMAGE] 截图权限门禁: 已授权，直接继续（不调用 auto.js）");
        return true;
    }

    if (permission.status !== "NOT_GRANTED") {
        logPermissionQueryFailure("截图权限查询", permission);
        return false;
    }

    log("[IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次");

    let autoGrant = null;

    try {
        autoGrant = require("./auto.js");
    } catch (eRequire) {
        log("[IMAGE] ERROR: 加载 auto.js 失败: " + eRequire);
        return false;
    }

    if (typeof autoGrant !== "function") {
        log("[IMAGE] ERROR: auto.js 没有导出函数");
        return false;
    }

    let autoResult = false;

    try {
        autoResult = autoGrant();
    } catch (eAuto) {
        log("[IMAGE] ERROR: auto.js 执行异常: " + eAuto);
        return false;
    }

    if (autoResult !== true) {
        log("[IMAGE] ERROR: auto.js 返回非 true: " + autoResult);
        return false;
    }

    let recheck = queryScreenCapturePermission();

    if (recheck.status !== "GRANTED") {
        logPermissionQueryFailure("授权后截图权限复查", recheck);
        return false;
    }

    log("[IMAGE] 截图权限门禁: 授权后复查通过");
    return true;
}

// 安全截图入口：先过权限门禁，只有 true 才调用 captureScreen()
// 门禁失败、截图异常或截图为空统一返回 null，调用方必须立即停止后续流程
function captureScreenChecked() {
    let allowed = false;

    try {
        allowed = ensureScreenCapture();
    } catch (eEnsure) {
        log("[IMAGE] ERROR: 截图权限门禁异常: " + eEnsure);
        return null;
    }

    if (allowed !== true) {
        log("[IMAGE] ERROR: 截图权限门禁未通过，不调用 captureScreen()");
        return null;
    }

    return captureScreenOnce();
}

// Phase 3.4.28.8：单次原始截图入口（不重复权限查询/不重复申请授权）
// 仅由已通过 ensureScreenCapture() 的主流程调用；captureScreen Image 禁止手动 recycle()
function captureScreenOnce() {
    try {
        let img = captureScreen();

        if (img == null) {
            log("[IMAGE] ERROR: captureScreen() 返回空");
            return null;
        }

        log("[IMAGE] 截图成功");
        return img;
    } catch (eCapture) {
        log("[IMAGE] ERROR: captureScreen() 异常: " + eCapture);
        return null;
    }
}

module.exports = {
    findMultiColors: findMultiColors,
    detectsMultiColors: detectsMultiColors,
    detectsByName: detectsByName,
    findImage: findImage,
    findByName: findByName,
    parseHelperFormat: parseHelperFormat,
    ensureScreenCapture: ensureScreenCapture,
    captureScreenChecked: captureScreenChecked,
    captureScreenOnce: captureScreenOnce
};
