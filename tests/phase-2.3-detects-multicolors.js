/**
 * tests/phase-2.3-detects-multicolors.js
 * Phase 2.3 detectsMultiColors · Rhino 1.0.4 离线兼容性验证测试脚本
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件与 phase-1.1-before-click.png
 *   放在同一个 MCP 工作目录（/storage/emulated/0/botjs/mcp/）。
 * - 只读取既有历史 PNG；不启动游戏、不申请截图权限、不重新截图、不点击。
 * - 只验证原生 images.detectsMultiColors，不修改 image.js，不扩展功能。
 */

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
// 1. 读取既有历史截图
// ============================================================
let dir = engines.myEngine().cwd();
let imgPath = dir + "/phase-1.1-before-click.png";
log("[TEST] 历史截图路径: " + imgPath);

let img = images.read(imgPath);
if (img == null) {
    log("[TEST] ERROR: 读取历史截图失败: " + imgPath);
    log("[TEST] PHASE 2.3 DETECTS MULTICOLORS TEST FAILED");
    exit();
}

log("[TEST] 图片尺寸: " + img.getWidth() + "x" + img.getHeight());
check("历史截图尺寸为 720x1280", img.getWidth() === 720 && img.getHeight() === 1280);

// ============================================================
// 2. API 存在性检查
// ============================================================
let apiType = typeof images.detectsMultiColors;
log("[TEST] typeof images.detectsMultiColors = " + apiType);
check("images.detectsMultiColors 存在且为 function", apiType === "function");

// ============================================================
// 3. 正向匹配、反向匹配、threshold 选项验证
//    颜色统一使用官方示例采用的字符串格式；不传 region、不传 algorithm
// ============================================================
let startX = 262;
let startY = 924;
let firstColor = "#55B435";
let colors = [
    [1, 0, "#55B435"],
    [0, 1, "#55B435"],
    [-1, 0, "#55B435"],
    [0, -1, "#55B435"]
];

log("[TEST] 验证坐标: (" + startX + ", " + startY + ")");
log("[TEST] firstColor: " + firstColor);
log("[TEST] colors: " + JSON.stringify(colors));

let positive = { ok: false, value: null };
let negative = { ok: false, value: null };
let thresholdCheck = { ok: false, value: null };

if (apiType === "function") {
    // 3.1 正向匹配：options 传 { threshold: 0 }
    log("[TEST] 正向调用参数: images.detectsMultiColors(img, 262, 924, \"#55B435\", colors, { threshold: 0 })");
    positive = safeCall("正向匹配 threshold=0", function () {
        return images.detectsMultiColors(img, startX, startY, firstColor, colors, { threshold: 0 });
    });
    check("正向匹配：调用未抛异常", positive.ok);
    check("正向匹配：返回值为 JavaScript boolean", positive.ok && typeof positive.value === "boolean");
    check("正向匹配：返回 true", positive.ok && positive.value === true);

    // 3.2 反向匹配：使用明显不匹配的洋红色，options 传 { threshold: 0 }
    let mismatchColors = [
        [1, 0, "#FF00FF"],
        [0, 1, "#FF00FF"],
        [-1, 0, "#FF00FF"],
        [0, -1, "#FF00FF"]
    ];
    log("[TEST] 反向调用参数: images.detectsMultiColors(img, 262, 924, \"#FF00FF\", mismatchColors, { threshold: 0 })");
    negative = safeCall("反向匹配 threshold=0", function () {
        return images.detectsMultiColors(img, startX, startY, "#FF00FF", mismatchColors, { threshold: 0 });
    });
    check("反向匹配：调用未抛异常", negative.ok);
    check("反向匹配：返回值为 JavaScript boolean", negative.ok && typeof negative.value === "boolean");
    check("反向匹配：返回 false", negative.ok && negative.value === false);

    // 3.3 threshold 选项验证：同一正向样本传 { threshold: 10 }
    log("[TEST] threshold 选项调用参数: images.detectsMultiColors(img, 262, 924, \"#55B435\", colors, { threshold: 10 })");
    thresholdCheck = safeCall("threshold 选项正向匹配 threshold=10", function () {
        return images.detectsMultiColors(img, startX, startY, firstColor, colors, { threshold: 10 });
    });
    check("threshold 选项：调用未抛异常", thresholdCheck.ok);
    check("threshold 选项：返回值为 JavaScript boolean", thresholdCheck.ok && typeof thresholdCheck.value === "boolean");
    check("threshold 选项：返回 true", thresholdCheck.ok && thresholdCheck.value === true);
} else {
    log("[TEST] images.detectsMultiColors 不是 function，跳过调用（不重试、不换 API）");
}

// ============================================================
// 4. 释放图片并输出总结
// ============================================================
img.recycle();
log("[TEST] 已调用 img.recycle()");

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.3 DETECTS MULTICOLORS TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.3 DETECTS MULTICOLORS TEST FAILED");
}
