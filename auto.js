/**
 * auto.js
 * Bot.js Rhino 第一代 API
 *
 * 自动点击 Android 截屏授权弹窗（如「立即开始」）。
 */

let AUTH_WAIT_MS = 20000;
let CONFIRM_TIMEOUT_MS = 3000;
let CONFIRM_INTERVAL_MS = 150;
let CONFIRM_REQUIRED_NULL_COUNT = 2;

module.exports = function () {

    log("[AUTO] 开始自动授权");

    // 等待无障碍服务可用
    auto.waitFor();

    // 搜索所有窗口，包括系统弹窗
    auto.setWindowFilter(function (w) {
        return true;
    });

    // 当前引擎已有截图权限时直接返回，避免重复申请抛异常
    if (typeof $images !== "undefined" && $images != null && typeof $images.getScreenCaptureOptions === "function") {
        try {
            let existing = $images.getScreenCaptureOptions();
            if (existing !== null && typeof existing === "object") {
                log("[AUTO] 当前引擎已有截图权限，跳过申请");
                log("[AUTO] 最终返回: true");
                return true;
            }
        } catch (e) {
            log("[AUTO] 查询权限状态异常，继续尝试申请: " + e);
        }
    }

    let clickDone = false;
    let clickError = null;

    // 关键：启动子线程后不能 waitFor() 等它结束。
    // 子线程会在 requestScreenCapture() 弹出系统授权窗后查找并点击授权按钮。
    let worker = threads.start(function () {
        try {
            log("[AUTO] 等待系统授权按钮（最多 " + AUTH_WAIT_MS + "ms）");

            let btn = textMatches(/允许|立即开始|统一/)
                .findOne(AUTH_WAIT_MS);

            if (btn == null) {
                log("[AUTO] ERROR: " + AUTH_WAIT_MS + "ms 内没有找到授权按钮");
                return;
            }

            log("[AUTO] 找到授权按钮: " + btn.text());

            // 优先使用控件点击
            let clicked = btn.click();

            // click 失败时尝试点击控件中心
            if (!clicked) {
                log("[AUTO] click失败，尝试clickCenter");
                clicked = btn.clickCenter();
            }

            clickDone = clicked === true;
            log("[AUTO] 点击结果: " + clicked);
        } catch (e) {
            clickError = e;
            log("[AUTO] ERROR: 自动点击授权按钮异常: " + e);
        }
    });

    // 给子线程一点时间进入选择器等待，然后主线程触发系统授权弹窗
    sleep(300);

    log("[AUTO] 请求截屏权限");

    // 主线程请求权限；系统授权弹窗由子线程自动点击
    let granted = requestScreenCapture();

    // 弹窗关闭后等待子线程收尾
    worker.join(3000);

    if (clickError != null) {
        log("[AUTO] ERROR: 授权点击线程异常: " + clickError);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 子线程点击状态: " + clickDone);

    if (!granted) {
        log("[AUTO] ERROR: 截屏权限请求失败");
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (!clickDone) {
        log("[AUTO] ERROR: 授权按钮点击未成功");
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 截屏权限请求成功");
    log("[AUTO] 授权弹窗消失确认开始: maxWaitMs=" + CONFIRM_TIMEOUT_MS + ", intervalMs=" + CONFIRM_INTERVAL_MS + ", requiredConsecutiveNull=" + CONFIRM_REQUIRED_NULL_COUNT);

    let confirmStart = Date.now();
    let confirmQueryIndex = 0;
    let consecutiveNull = 0;
    let dialogGone = false;

    while ((Date.now() - confirmStart) <= CONFIRM_TIMEOUT_MS) {
        confirmQueryIndex = confirmQueryIndex + 1;
        let queryStart = Date.now();
        let elapsedMs = queryStart - confirmStart;
        let currentBtn = textMatches(/允许|立即开始|统一/).findOnce();
        let queryCostMs = Date.now() - queryStart;

        if (currentBtn == null) {
            consecutiveNull = consecutiveNull + 1;
            log("[AUTO] CONFIRM_QUERY: index=" + confirmQueryIndex + ", elapsedMs=" + elapsedMs + ", result=null, consecutiveNull=" + consecutiveNull + ", queryCostMs=" + queryCostMs);
            if (consecutiveNull >= CONFIRM_REQUIRED_NULL_COUNT) {
                dialogGone = true;
                break;
            }
        } else {
            consecutiveNull = 0;
            let btnText = "";
            try {
                btnText = currentBtn.text();
            } catch (eText) {
                btnText = "<text_error>";
            }
            log("[AUTO] CONFIRM_QUERY: index=" + confirmQueryIndex + ", elapsedMs=" + elapsedMs + ", result=FOUND, text=" + btnText + ", consecutiveNull=0, queryCostMs=" + queryCostMs);
        }

        if ((Date.now() - confirmStart) + CONFIRM_INTERVAL_MS > CONFIRM_TIMEOUT_MS) {
            break;
        }
        sleep(CONFIRM_INTERVAL_MS);
    }

    let confirmElapsedMs = Date.now() - confirmStart;
    if (!dialogGone) {
        log("[AUTO] ERROR: 授权弹窗消失确认超时: elapsedMs=" + confirmElapsedMs + ", queries=" + confirmQueryIndex + ", consecutiveNull=" + consecutiveNull + ", finalReturn=false");
        return false;
    }

    log("[AUTO] 授权弹窗已消失确认: elapsedMs=" + confirmElapsedMs + ", queries=" + confirmQueryIndex + ", consecutiveNull=" + consecutiveNull + ", requiredConsecutiveNull=" + CONFIRM_REQUIRED_NULL_COUNT);
    log("[AUTO] 最终返回: true");
    return true;
};
