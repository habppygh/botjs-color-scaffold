/**
 * button.js
 * Bot.js 第一代 Rhino
 * 按钮级封装：复用 image.js 多点找色 + input.js 坐标点击
 */

let imageTools = require("./image.js");
let inputTools = require("./input.js");

// 命名按钮模板：已按 720×1280 实测画面标定。
// 新增按钮时，只在这里补一条 Helper 原文，然后可直接用按钮名调用：
// buttonTools.find(img, "获得额外奖励") / buttonTools.click(img, "免费")
let BUTTON_TEMPLATES = {
    "进入游戏": '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}',
    "获得额外奖励": '"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}',
    "免费": '"#2d1e1d",[[0,1,"#2d1e1d"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[255,825,210,90],threshold:[26]}'
};

function isFiniteInteger(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value;
}

function makeError(message) {
    return new Error("[BUTTON] " + message);
}

function validateButtonConfig(config) {
    if (config == null || typeof config !== "object" || Array.isArray(config)) {
        throw makeError("按钮数据必须是对象");
    }

    if (config.firstColor == null) {
        throw makeError("按钮数据缺少 firstColor");
    }

    if (typeof config.firstColor !== "string" && typeof config.firstColor !== "number") {
        throw makeError("按钮数据的 firstColor 必须是颜色字符串或数字");
    }

    if (!Array.isArray(config.colors) || config.colors.length === 0) {
        throw makeError("按钮数据的 colors 必须是非空数组");
    }

    for (let i = 0; i < config.colors.length; i++) {
        let item = config.colors[i];

        if (!Array.isArray(item) || item.length !== 3) {
            throw makeError("按钮数据的第 " + (i + 1) + " 个偏移点必须是 [dx, dy, color]");
        }

        if (!isFiniteInteger(item[0]) || !isFiniteInteger(item[1])) {
            throw makeError("按钮数据的第 " + (i + 1) + " 个偏移点 dx/dy 必须是整数");
        }

        if (item[2] == null) {
            throw makeError("按钮数据的第 " + (i + 1) + " 个偏移点缺少颜色");
        }
    }

    if (!Array.isArray(config.region) || config.region.length !== 4) {
        throw makeError("按钮数据的 region 必须是 [x, y, width, height]");
    }

    for (let j = 0; j < 4; j++) {
        if (!isFiniteInteger(config.region[j])) {
            throw makeError("按钮数据的 region 必须是四个整数");
        }
    }

    if (config.region[0] < 0 || config.region[1] < 0 || config.region[2] <= 0 || config.region[3] <= 0) {
        throw makeError("按钮数据的 region 坐标或宽高不合法");
    }

    if (typeof config.threshold !== "number" || !isFinite(config.threshold) || config.threshold < 0 || config.threshold > 255) {
        throw makeError("按钮数据的 threshold 必须是 0~255 的数字");
    }
}

function resolveConfig(data) {
    let config = data;

    if (typeof data === "string") {
        let source = data.trim();

        if (Object.prototype.hasOwnProperty.call(BUTTON_TEMPLATES, source)) {
            source = BUTTON_TEMPLATES[source];
        }

        try {
            config = imageTools.parseHelperFormat(source);
        } catch (eParse) {
            throw makeError("解析 Helper 数据失败: " + eParse);
        }
    }

    validateButtonConfig(config);
    return config;
}

function resolveThreshold(config, options) {
    let originalThreshold = config.threshold;
    let actualThreshold = originalThreshold;

    if (options != null) {
        if (typeof options !== "object" || Array.isArray(options)) {
            throw makeError("options 必须是对象");
        }

        for (let key in options) {
            if (Object.prototype.hasOwnProperty.call(options, key) && key !== "threshold") {
                throw makeError("options 只允许覆盖 threshold，不允许字段: " + key);
            }
        }

        if (options.threshold != null) {
            if (typeof options.threshold !== "number" || !isFinite(options.threshold) || options.threshold < 0 || options.threshold > 255) {
                throw makeError("覆盖 threshold 必须是 0~255 的数字");
            }

            actualThreshold = options.threshold;
        }
    }

    return {
        original: originalThreshold,
        actual: actualThreshold
    };
}

function findButton(img, data, options) {
    if (img == null) {
        throw makeError("img 不能为空");
    }

    let config = resolveConfig(data);
    let thresholds = resolveThreshold(config, options);

    log("[BUTTON] 原始 threshold: " + thresholds.original + ", 实际 threshold: " + thresholds.actual);

    let point;

    try {
        point = imageTools.findMultiColors(
            img,
            config.firstColor,
            config.colors,
            {
                region: config.region,
                threshold: thresholds.actual
            }
        );
    } catch (eFind) {
        throw makeError("多点找色失败: " + eFind);
    }

    if (point == null) {
        return {
            found: false,
            clicked: false,
            x: null,
            y: null,
            point: null
        };
    }

    return {
        found: true,
        clicked: false,
        x: point.x,
        y: point.y,
        point: point
    };
}

function clickButton(img, data, options) {
    let result = findButton(img, data, options);

    if (result.found !== true) {
        return result;
    }

    let clickResult;

    try {
        clickResult = inputTools(result.x, result.y);
    } catch (eClick) {
        throw makeError("坐标点击失败: " + eClick);
    }

    result.clickResult = clickResult;
    result.clicked = clickResult === true;

    return result;
}

module.exports = {
    find: findButton,
    click: clickButton
};
