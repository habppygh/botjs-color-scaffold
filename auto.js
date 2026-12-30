/**
 * auto.js
 * Bot.js Rhino 第一代 API
 *
 * 自动点击 Android 截屏授权弹窗。
 */

module.exports = function () {

    log("[AUTO] 开始自动授权");

    // 等待无障碍服务可用
    auto.waitFor();

    // 搜索所有窗口，包括系统弹窗
    auto.setWindowFilter(function (w) {
        return true;
    });

    // 启动子线程，等待系统授权按钮
    let worker = threads.start(function () {

        log("[AUTO] 等待系统授权按钮");

        let btn = textMatches(/允许|立即开始|统一/)
            .findOne(10000);

        if (btn == null) {
            log("[AUTO] ERROR: 10秒内没有找到授权按钮");
            return;
        }

        log("[AUTO] 找到授权按钮");

        // 优先使用控件点击
        let clicked = btn.click();

        // click 失败时尝试点击控件中心
        if (!clicked) {
            log("[AUTO] click失败，尝试clickCenter");
            clicked = btn.clickCenter();
        }

        log("[AUTO] 点击结果: " + clicked);
    });

    // 确认子线程已经启动
    worker.waitFor();

    // 给子线程一点时间进入选择器等待
    sleep(300);

    log("[AUTO] 请求截屏权限");

    // 主线程请求权限，等待系统授权弹窗处理
    let granted = requestScreenCapture();

    // 等待授权点击线程结束
    worker.join(1500);

    if (!granted) {
        log("[AUTO] ERROR: 截屏权限请求失败");
        return false;
    }

    log("[AUTO] 截屏权限请求成功");

    return true;
};