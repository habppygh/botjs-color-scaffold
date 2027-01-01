/**
 * tests/phase-2.0-color-engine.js
 * Phase 2.0 多点找色引擎 V1 测试脚本
 *
 * 说明：
 * - 本文件只准备测试逻辑，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件、image.js、phase-1.1-before-click.png
 *   放在同一个 MCP 工作目录（/storage/emulated/0/botjs/mcp/）。
 */

let imageTools = require("image.js");

let passCount = 0;
let failCount = 0;

function check(name, condition) {
    if (condition) {
        passCount++;
        log("[TEST] PASS: " + name);
    } else {
        failCount++;
        log("[TEST] FAIL: " + name);
    }
}

function throwsError(fn) {
    try {
        fn();
        return false;
    } catch (e) {
        return true;
    }
}

function passes(fn) {
    try {
        fn();
        return true;
    } catch (e) {
        return false;
    }
}

function sameArray(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

// ============================================================
// 0. 模块加载与导出接口检查
// ============================================================
check("模块加载：require('image.js') 成功", imageTools != null);
check("导出接口：findMultiColors 存在", typeof imageTools.findMultiColors === "function");
check("导出接口：findImage 存在", typeof imageTools.findImage === "function");
check("导出接口：findByName 存在", typeof imageTools.findByName === "function");
check("导出接口：parseHelperFormat 存在", typeof imageTools.parseHelperFormat === "function");

// ============================================================
// 1. 综合图色助手格式解析测试
// ============================================================
let expectedFirstColor = "#0059c7";
let expectedColors = [
    [58, 16, "#ffffff"],
    [5, 38, "#0059c7"],
    [85, 42, "#f1f0fa"]
];
let expectedRegion = [399, 859, 185, 142];
let expectedThreshold = 26;

let format1 = 'new array("dm/449/909","399,859,584,1001","0059c7","58|16|ffffff,5|38|0059c7,85|42|f1f0fa",0.9,1)';
let config1 = imageTools.parseHelperFormat(format1);

check("格式1 基准颜色", config1.firstColor === expectedFirstColor);
check("格式1 颜色点", sameArray(config1.colors, expectedColors));
check("格式1 region 换算 (x2-x1, y2-y1)", sameArray(config1.region, expectedRegion));
check("格式1 threshold 0.9 -> 26", config1.threshold === expectedThreshold);
check("格式1 meta.source 保留", config1.meta.source === "dm/449/909");
check("格式1 meta.extra 保留最后参数 1", config1.meta.extra === "1");

let format2 = '"#0059c7",[[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]],{region:[399,859,185,142],threshold:[26]}';
let config2 = imageTools.parseHelperFormat(format2);

check("格式2 基准颜色", config2.firstColor === expectedFirstColor);
check("格式2 颜色点", sameArray(config2.colors, expectedColors));
check("格式2 region 直接使用", sameArray(config2.region, expectedRegion));
check("格式2 threshold:[26] -> 26", config2.threshold === expectedThreshold);
check("格式2 meta.format = autojs", config2.meta.format === "autojs");

check(
    "格式1 与 格式2 标准化结果一致",
    config1.firstColor === config2.firstColor &&
    sameArray(config1.colors, config2.colors) &&
    sameArray(config1.region, config2.region) &&
    config1.threshold === config2.threshold
);

check("错误格式拒绝：乱码", throwsError(function () {
    imageTools.parseHelperFormat("not a color format");
}));

check("错误格式拒绝：region 超出 720x1280", throwsError(function () {
    imageTools.parseHelperFormat('"#0059c7",[[1,0,"#ffffff"]],{region:[700,1200,100,100],threshold:[26]}');
}));

check("错误格式拒绝：非法颜色", throwsError(function () {
    imageTools.parseHelperFormat('"#12345",[[1,0,"#ffffff"]],{region:[0,0,100,100],threshold:[26]}');
}));

check("错误格式拒绝：颜色点为空", throwsError(function () {
    imageTools.parseHelperFormat('"#0059c7",[],{region:[0,0,720,1280],threshold:[26]}');
}));

check("错误格式拒绝：非字符串输入", throwsError(function () {
    imageTools.parseHelperFormat(123);
}));

// ============================================================
// 2. 读取既有验证截图（不得拿其他截图冒充）
// ============================================================
let dir = engines.myEngine().cwd();
let imgPath = dir + "/phase-1.1-before-click.png";
let img = images.read(imgPath);

if (img == null) {
    log("[TEST] ERROR: 读取截图失败: " + imgPath);
    log("[TEST] PHASE 2.0 COLOR ENGINE TEST FAILED");
    exit();
}

log("[TEST] 截图路径: " + imgPath);
log("[TEST] 截图尺寸: " + img.getWidth() + "x" + img.getHeight());
check("验证截图尺寸为 720x1280", img.getWidth() === 720 && img.getHeight() === 1280);

// ============================================================
// 3. 原始参数多点找色测试（沿用此前验证过的登录按钮绿色样本）
// ============================================================
let loginColors = [
    [1, 0, 0x55B435],
    [0, 1, 0x55B435],
    [-1, 0, 0x55B435],
    [0, -1, 0x55B435]
];

let rawPositive = imageTools.findMultiColors(img, 0x55B435, loginColors, { threshold: 0 });
check("原始参数正向匹配：找到", rawPositive != null);
check("原始参数正向匹配：坐标 (262,924)", rawPositive != null && rawPositive.x === 262 && rawPositive.y === 924);

let rawNegative = imageTools.findMultiColors(
    img,
    0xFF00FF,
    [
        [1, 0, 0xFF00FF],
        [0, 1, 0xFF00FF],
        [-1, 0, 0xFF00FF],
        [0, -1, 0xFF00FF]
    ],
    { threshold: 0 }
);
check("原始参数反向匹配：返回 null", rawNegative == null);

// ============================================================
// 4. 命名模板读取测试
// ============================================================
let namedPositive = imageTools.findByName(img, "登录按钮_绿");
check("命名模板读取：找到", namedPositive != null);
check("命名模板读取：坐标与原始参数一致 (262,924)", namedPositive != null && namedPositive.x === 262 && namedPositive.y === 924);

check("不存在的模板明确报错", throwsError(function () {
    imageTools.findByName(img, "__不存在的模板__");
}));

// ============================================================
// 5. 参数检查测试
// ============================================================
check("参数检查：非法基准颜色报错", throwsError(function () {
    imageTools.findMultiColors(img, "#12345", [[1, 0, "#ffffff"]], { threshold: 10 });
}));

check("参数检查：空颜色点数组报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [], { threshold: 10 });
}));

check("参数检查：threshold 超过 255 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[1, 0, "#ffffff"]], { threshold: 300 });
}));

check("参数检查：region 超出屏幕报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[1, 0, "#ffffff"]], {
        region: [700, 1200, 100, 100],
        threshold: 10
    });
}));

check("参数检查：dx=Infinity 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[Infinity, 0, "#55b435"]], { threshold: 0 });
}));

check("参数检查：dx=-Infinity 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[-Infinity, 0, "#55b435"]], { threshold: 0 });
}));

check("参数检查：dy=Infinity 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[0, Infinity, "#55b435"]], { threshold: 0 });
}));

check("参数检查：dy=-Infinity 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[0, -Infinity, "#55b435"]], { threshold: 0 });
}));

check("参数检查：dx=1.5 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[1.5, 0, "#55b435"]], { threshold: 0 });
}));

check("参数检查：dy=1.5 报错", throwsError(function () {
    imageTools.findMultiColors(img, "#55b435", [[0, 1.5, "#55b435"]], { threshold: 0 });
}));

// dx/dy = -1 通过 parseHelperFormat 验证（内部复用 validateColorPoints），不触发真实图像识别 API
check("参数检查：dx=-1 正常通过参数校验", passes(function () {
    let config = imageTools.parseHelperFormat('new array("test","0,0,20,20","55b435","-1|0|55b435",1,0)');
    if (config.colors[0][0] !== -1) {
        throw new Error("dx 不等于 -1");
    }
}));

check("参数检查：dy=-1 正常通过参数校验", passes(function () {
    let config = imageTools.parseHelperFormat('new array("test","0,0,20,20","55b435","0|-1|55b435",1,0)');
    if (config.colors[0][1] !== -1) {
        throw new Error("dy 不等于 -1");
    }
}));

// ============================================================
// 6. 释放图片并输出总结
// ============================================================
img.recycle();
log("[TEST] 已调用 img.recycle()");

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.0 COLOR ENGINE TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.0 COLOR ENGINE TEST FAILED");
}
