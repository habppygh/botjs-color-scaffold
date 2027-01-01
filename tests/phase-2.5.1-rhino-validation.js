/**
 * tests/phase-2.5.1-rhino-validation.js
 * Phase 2.5.1 命名模板定点比色 detectsByName · Rhino 离线验证脚本
 *
 * 说明：
 * - 本文件只做静态准备，未获明确授权前不在设备上运行。
 * - 在设备上运行时，需要把本文件、image.js 与 phase-1.1-before-click.png
 *   放在同一个 MCP 工作目录（/storage/emulated/0/botjs/mcp/）。
 * - 只通过封装函数 imageTools.detectsByName(...) 调用，不直接调用原生 API，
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
        log("[TEST] " + name + " 返回值: " + value + "，类型: " + typeof value);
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
    log("[TEST] PHASE 2.5.1 RHINO VALIDATION TEST FAILED");
    exit();
}

log("[TEST] 图片尺寸: " + img.getWidth() + "x" + img.getHeight());
check("历史截图尺寸为 720x1280", img.getWidth() === 720 && img.getHeight() === 1280);

// ============================================================
// 3. 通过命名模板定点比色封装执行一次正向测试
// ============================================================
let startX = 262;
let startY = 924;
let templateName = "登录按钮_绿";

log("[TEST] 调用参数: imageTools.detectsByName(img, " + startX + ", " + startY + ", \"" + templateName + "\")");

let positive = safeCall("正向命名模板比色", function () {
    return imageTools.detectsByName(
        img,
        startX,
        startY,
        templateName
    );
});

check("正向命名模板比色：调用未抛异常", positive.ok);
check("正向命名模板比色：返回值为 JavaScript boolean", positive.ok && typeof positive.value === "boolean");
check("正向命名模板比色：返回 true", positive.ok && positive.value === true);

// ============================================================
// 4. 释放图片并输出总结
// ============================================================
img.recycle();
log("[TEST] 已调用 img.recycle()");

log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.5.1 RHINO VALIDATION TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.5.1 RHINO VALIDATION TEST FAILED");
}
