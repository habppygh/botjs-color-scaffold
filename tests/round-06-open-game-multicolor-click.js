/**
 * tests/round-06-open-game-multicolor-click.js
 * Round 06：重启模拟器后完整验证
 *
 * 流程：
 * 1. auto.js 自动申请截图权限并自动点击系统弹窗「立即开始」；
 * 2. app.js 按部分名称「光之觉醒」启动游戏（失败才降级包名）；
 * 3. 按 app.js 返回的 waitMs 等待 20000ms；
 * 4. 截图并用给定图色助手数组做多点找色；
 * 5. input.js 点击找到的坐标；
 * 6. 点击后再次截图并输出结果。
 */

let testTag = "[ROUND6]";

log(testTag + " 开始：重启模拟器后打开光之觉醒 + 自动授权 + 多点找色点击");

// 1. 自动授权
let autoGrant = require("auto.js");
let granted = autoGrant();

if (granted !== true) {
    log(testTag + " ERROR: 自动授权失败，流程停止");
    log(testTag + " ROUND6_FAILED");
    exit();
}

log(testTag + " 自动授权成功");

// 2. 启动游戏
let launchGame = require("app.js");
let launchResult = launchGame();

log(testTag + " launchResult: " + JSON.stringify(launchResult));

if (!launchResult || launchResult.success !== true) {
    log(testTag + " ERROR: 启动游戏失败，流程停止");
    log(testTag + " ROUND6_FAILED");
    exit();
}

// 3. 等待游戏加载（app.js 中 LAUNCH_WAIT_MS = 20000）
let waitMs = launchResult.waitMs;
log(testTag + " 等待游戏加载 " + waitMs + "ms");
sleep(waitMs);
log(testTag + " 等待结束");

let dir = "/storage/emulated/0/botjs/mcp/tests";
let beforeClickPath = dir + "/round-06-before-click.png";
let afterClickPath = dir + "/round-06-after-click.png";

// 4. 20 秒等待后轮询找色（冷启动可能还在检查更新，额外最多等 30 秒）
let imageTools = require("image.js");
let inputClick = require("input.js");
let extraWaitMs = 30000;
let pollIntervalMs = 3000;

let config = {
    firstColor: "#55b335",
    colors: [
        [2, -27, "#92dd48"],
        [-87, -32, "#caf069"],
        [88, 22, "#8fcf48"],
        [-80, 36, "#127410"],
        [49, 0, "#51ab32"],
        [50, 72, "#89323a"],
        [-154, 35, "#bfb361"],
        [-112, -43, "#827542"]
    ],
    region: [240, 870, 240, 110],
    threshold: 50
};

log(testTag + " 图色配置（使用用户数据，颜色/偏移/区域原样保留；Bot.js 原生实测阈值 26 不命中、最低 50 命中按钮内）: firstColor=" + config.firstColor + ", colors=" + config.colors.length + ", region=" + config.region.join(",") + ", threshold=" + config.threshold);

let point = null;
let findError = null;
let extraWaited = 0;
let attempt = 0;

while (point == null && findError == null) {
    attempt++;
    captureScreen(beforeClickPath);
    log(testTag + " 第 " + attempt + " 次截图（20秒等待后额外等了 " + extraWaited + "ms）: " + beforeClickPath);

    let img = images.read(beforeClickPath);

    if (img == null) {
        log(testTag + " ERROR: 读取等待后截图失败");
        break;
    }

    try {
        point = imageTools.findMultiColors(
            img,
            config.firstColor,
            config.colors,
            {
                region: config.region,
                threshold: config.threshold
            }
        );
    } catch (eFind) {
        findError = eFind;
        log(testTag + " ERROR: 多点找色异常: " + eFind);
    } finally {
        img.recycle();
        log(testTag + " 已调用 img.recycle()");
    }

    if (point != null || findError != null) {
        break;
    }

    if (extraWaited >= extraWaitMs) {
        log(testTag + " 额外等待 " + extraWaitMs + "ms 后仍未找到");
        break;
    }

    log(testTag + " 暂未找到「进入游戏」按钮，等待 " + pollIntervalMs + "ms 后重试");
    sleep(pollIntervalMs);
    extraWaited += pollIntervalMs;
}

if (findError != null) {
    log(testTag + " ROUND6_FAILED");
    exit();
}

if (point == null) {
    log(testTag + " 多点找色未找到，不执行点击");
    log(testTag + " ROUND6_FAILED");
    exit();
}

log(testTag + " 多点找色成功: (" + point.x + ", " + point.y + ")");

// 5. 点击找到的坐标
let clickResult = inputClick(point.x, point.y);

log(testTag + " 点击结果: " + clickResult);

// 6. 点击后复查截图
sleep(2000);
captureScreen(afterClickPath);
log(testTag + " 已保存点击后截图: " + afterClickPath);
log(testTag + " 当前前台包名: " + currentPackage());

if (clickResult === true) {
    log(testTag + " ROUND6_SUCCESS");
} else {
    log(testTag + " ROUND6_FAILED");
}
