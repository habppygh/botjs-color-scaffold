/**
 * tests/phase-2.4.1-rhino-validation.js
 * Phase 2.4.1 定点多点比色封装 · Rhino 离线验证脚本
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件、image.js 与 phase-1.1-before-click.png
 *   放在同一个 MCP 工作目录（/storage/emulated/0/botjs/mcp/）。
 * - 通过封装函数 imageTools.detectsMultiColors(...) 调用，不直接调用原生 API，
 *   不临时替换 images.detectsMultiColors。
 * - 只读取既有历史 PNG；不启动游戏、不申请截图权限、不重新截图、不点击。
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

function safeCall(name, fn) {
    try {
        let value = fn();
        log("[TEST] " + name + " 返回值: " + value + "，类型: " + typeof value);
        return { ok: true, value: value };
    } catch (e) {
        log("[TEST] " + name + " 异常: " + e);
        return { ok: false, error: e };
    }
}

// ============================================================
// 1. 模块加载与五个导出接口检查
// ============================================================
check("模块加载：require('image.js') 成功", imageTools != null);
check("导出接口：findMultiColors 存在", typeof imageTools.findMultiColors === "function");
check("导出接口：detectsMultiColors 存在", typeof imageTools.detectsMultiColors === "function");
check("导出接口：findImage 存在", typeof imageTools.findImage === "function");
check("导出接口：findByName 存在", typeof imageTools.findByName === "function");
check("导出接口：parseHelperFormat 存在", typeof imageTools.parseHelperFormat === "function");

// ============================================================
// 2. 读取既有历史截图（不得用其他截图冒充）
// ============================================================
let dir = engines.myEngine().cwd();
let imgPath = dir + "/phase-1.1-before-click.png";
log("[TEST] 历史截图路径: " + imgPath);

let img = images.read(imgPath);
if (img == null) {
    log("[TEST] ERROR: 读取历史截图失败: " + imgPath);
    log("[TEST] PHASE 2.4.1 RHINO VALIDATION TEST FAILED");
    exit();
}

log("[TEST] 图片尺寸: " + img.getWidth() + "x" + img.getHeight());
check("历史截图尺寸为 720x1280", img.getWidth() === 720 && img.getHeight() === 1280);

// ============================================================
// 3. 通过封装函数执行三组测试
// ============================================================
let startX = 262;
let startY = 924;

let positiveColors = [
    [1, 0, "#55B435"],
    [0, 1, "#55B435"],
    [-1, 0, "#55B435"],
    [0, -1, "#55B435"]
];

let negativeColors = [
    [1, 0, "#FF00FF"],
    [0, 1, "#FF00FF"],
    [-1, 0, "#FF00FF"],
    [0, -1, "#FF00FF"]
];

// 3.1 正向匹配
log("[TEST] 正向调用参数: imageTools.detectsMultiColors(img, 262, 924, \"#55B435\", positiveColors, { threshold: 0 })");
let positive = safeCall("正向匹配 threshold=0", function () {
    return imageTools.detectsMultiColors(
        img,
        startX,
        startY,
        "#55B435",
        positiveColors,
        { threshold: 0 }
    );
});
check("正向匹配：调用未抛异常", positive.ok);
check("正向匹配：返回值为 JavaScript boolean", positive.ok && typeof positive.value === "boolean");
check("正向匹配：返回 true", positive.ok && positive.value === true);

// 3.2 反向匹配
log("[TEST] 反向调用参数: imageTools.detectsMultiColors(img, 262, 924, \"#FF00FF\", negativeColors, { threshold: 0 })");
let negative = safeCall("反向匹配 threshold=0", function () {
    return imageTools.detectsMultiColors(
        img,
        startX,
        startY,
        "#FF00FF",
        negativeColors,
        { threshold: 0 }
    );
});
check("反向匹配：调用未抛异常", negative.ok);
check("反向匹配：返回值为 JavaScript boolean", negative.ok && typeof negative.value === "boolean");
check("反向匹配：返回 false", negative.ok && negative.value === false);

// 3.3 threshold 验证
log("[TEST] threshold 调用参数: imageTools.detectsMultiColors(img, 262, 924, \"#55B435\", positiveColors, { threshold: 10 })");
let thresholdCheck = safeCall("threshold 正向匹配 threshold=10", function () {
    return imageTools.detectsMultiColors(
        img,
        startX,
        startY,
        "#55B435",
        positiveColors,
        { threshold: 10 }
    );
});
check("threshold 验证：调用未抛异常", thresholdCheck.ok);
check("threshold 验证：返回值为 JavaScript boolean", thresholdCheck.ok && typeof thresholdCheck.value === "boolean");
check("threshold 验证：返回 true", thresholdCheck.ok && thresholdCheck.value === true);

// ============================================================
// 4. 释放图片并输出总结
// ============================================================
img.recycle();
log("[TEST] 已调用 img.recycle()");

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.4.1 RHINO VALIDATION TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.4.1 RHINO VALIDATION TEST FAILED");
}
