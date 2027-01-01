/**
 * tests/phase-2.8-live-screen-recognition.js
 * Phase 2.8 真实游戏画面识别验证脚本：当前屏幕 findByName
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件与 image.js 放在同一个 MCP 工作目录。
 * - 只调用一次 captureScreen() 获取当前屏幕，只调用一次 imageTools.findByName(img, "登录按钮_绿")。
 * - 不调用输入类接口，不启动游戏，不申请截图权限，不处理系统权限弹窗，
 *   不执行 ADB/Root，不循环搜索，不重复截图，不修改模板。
 * - captureScreen() 返回的图片按规则不需要调用 recycle()。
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
        log("[TEST] " + name + " 返回值: " + String(value));
        log("[TEST] " + name + " 返回值类型: " + typeof value);
        return { ok: true, value: value };
    } catch (e) {
        log("[TEST] " + name + " 异常: " + e);
        return { ok: false, error: e };
    }
}

// ============================================================
// 1. 模块加载与 findByName 接口检查
// ============================================================
check("模块加载：require('image.js') 成功", imageTools != null);
check("导出接口：findByName 存在且为 function", typeof imageTools.findByName === "function");

// ============================================================
// 2. 只调用一次 captureScreen() 获取当前屏幕
// ============================================================
log("[TEST] 开始调用 captureScreen()（只调用一次）");
let screenCall = safeCall("captureScreen", function () {
    return captureScreen();
});

let img = screenCall.ok ? screenCall.value : null;
check("captureScreen 调用未抛异常", screenCall.ok);
check("截图对象有效（不是 null 或 undefined）", img != null);

let width = null;
let height = null;
let sizeError = null;

if (img != null) {
    try {
        width = img.getWidth();
        height = img.getHeight();
    } catch (e) {
        sizeError = e;
    }
}

if (sizeError != null) {
    log("[TEST] 读取截图尺寸异常: " + sizeError);
} else {
    log("[TEST] 截图尺寸: " + width + "x" + height);
}

check("截图尺寸为 720x1280", img != null && sizeError == null && width === 720 && height === 1280);

// ============================================================
// 3. 只调用一次 findByName 搜索当前屏幕
// ============================================================
let templateName = "登录按钮_绿";
log("[TEST] 模板名称: " + templateName);
log("[TEST] 调用参数: imageTools.findByName(img, \"" + templateName + "\")");

let search = safeCall("当前屏幕命名模板搜索", function () {
    return imageTools.findByName(img, templateName);
});

let point = search.ok ? search.value : null;

if (point != null) {
    log("[TEST] 识别结果: 非 null");
    log("[TEST] 返回对象类型: " + typeof point);
    log("[TEST] 返回对象标签: " + Object.prototype.toString.call(point));
    log("[TEST] 返回坐标 x: " + point.x + "，类型: " + typeof point.x);
    log("[TEST] 返回坐标 y: " + point.y + "，类型: " + typeof point.y);
} else {
    log("[TEST] 识别结果: null 或调用失败，无法读取坐标");
}

check("当前屏幕搜索：调用未抛异常", search.ok);
check("当前屏幕搜索：返回值为有效 Point 对象（非 null 且类型为 object）", search.ok && point != null && typeof point === "object");
check("当前屏幕搜索：返回对象包含 x 属性且为数字", search.ok && point != null && typeof point.x === "number");
check("当前屏幕搜索：返回对象包含 y 属性且为数字", search.ok && point != null && typeof point.y === "number");
check("当前屏幕搜索：x 为有限整数", search.ok && point != null && typeof point.x === "number" && isFinite(point.x) && Math.floor(point.x) === point.x);
check("当前屏幕搜索：y 为有限整数", search.ok && point != null && typeof point.y === "number" && isFinite(point.y) && Math.floor(point.y) === point.y);
check("当前屏幕搜索：x 位于 0~719 屏幕范围", search.ok && point != null && typeof point.x === "number" && point.x >= 0 && point.x < 720);
check("当前屏幕搜索：y 位于 0~1279 屏幕范围", search.ok && point != null && typeof point.y === "number" && point.y >= 0 && point.y < 1280);

// ============================================================
// 4. 记录资源释放规则与测试汇总
// ============================================================
log("[TEST] 是否调用 img.recycle(): 否（captureScreen() 返回的图片不需要 recycle）");
log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS");
} else {
    log("[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED");
}
