/**
 * tests/phase-2.6-rhino-validation.js
 * Phase 2.6 命名模板搜索入口 findByName · Rhino 离线验证脚本
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件、image.js 与 phase-1.1-before-click.png
 *   放在同一个 MCP 工作目录（/storage/emulated/0/botjs/mcp/）。
 * - 只通过封装函数 imageTools.findByName(...) 调用，不直接调用原生 API，
 *   不临时替换任何原生 API，不修改模板数据。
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
        log("[TEST] " + name + " 返回值: " + String(value));
        log("[TEST] " + name + " 返回值类型: " + typeof value);
        log("[TEST] " + name + " 对象标签: " + Object.prototype.toString.call(value));
        return { ok: true, value: value };
    } catch (e) {
        log("[TEST] " + name + " 异常: " + e);
        return { ok: false, error: e };
    }
}

// ============================================================
// 1. 模块加载与六个导出接口检查
// ============================================================
check("模块加载：require('image.js') 成功", imageTools != null);
check("导出接口：findMultiColors 存在", typeof imageTools.findMultiColors === "function");
check("导出接口：detectsMultiColors 存在", typeof imageTools.detectsMultiColors === "function");
check("导出接口：detectsByName 存在", typeof imageTools.detectsByName === "function");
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
    log("[TEST] PHASE 2.6 RHINO VALIDATION TEST FAILED");
    exit();
}

log("[TEST] 图片尺寸: " + img.getWidth() + "x" + img.getHeight());
check("历史截图尺寸为 720x1280", img.getWidth() === 720 && img.getHeight() === 1280);

// ============================================================
// 3. 执行一次命名模板搜索（不硬编码预期坐标）
// ============================================================
let templateName = "登录按钮_绿";
log("[TEST] 模板名称: " + templateName);
log("[TEST] 调用参数: imageTools.findByName(img, \"" + templateName + "\")");

let search = safeCall("命名模板搜索", function () {
    return imageTools.findByName(
        img,
        templateName
    );
});

let point = search.ok ? search.value : null;

if (point != null) {
    log("[TEST] 返回坐标 x: " + point.x + "，类型: " + typeof point.x);
    log("[TEST] 返回坐标 y: " + point.y + "，类型: " + typeof point.y);
} else {
    log("[TEST] 返回坐标: 无法读取（调用失败或返回 null）");
}

check("命名模板搜索：调用未抛异常", search.ok);
check("命名模板搜索：返回值不是 null", search.ok && point != null);
check("命名模板搜索：返回对象类型为 object", search.ok && point != null && typeof point === "object");
check("命名模板搜索：返回对象包含 x 属性且为数字", search.ok && point != null && typeof point.x === "number");
check("命名模板搜索：返回对象包含 y 属性且为数字", search.ok && point != null && typeof point.y === "number");
check("命名模板搜索：x 为有限整数", search.ok && point != null && typeof point.x === "number" && isFinite(point.x) && Math.floor(point.x) === point.x);
check("命名模板搜索：y 为有限整数", search.ok && point != null && typeof point.y === "number" && isFinite(point.y) && Math.floor(point.y) === point.y);
check("命名模板搜索：x 位于 0~719 屏幕范围", search.ok && point != null && typeof point.x === "number" && point.x >= 0 && point.x < 720);
check("命名模板搜索：y 位于 0~1279 屏幕范围", search.ok && point != null && typeof point.y === "number" && point.y >= 0 && point.y < 1280);

// ============================================================
// 4. 释放图片并输出总结
// ============================================================
img.recycle();
log("[TEST] 已调用 img.recycle()");

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.6 RHINO VALIDATION TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.6 RHINO VALIDATION TEST FAILED");
}
