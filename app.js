/**
 * app.js
 * Bot.js Rhino 第一代
 *
 * 职责：可配置的应用启动模块
 * 用法：以后换游戏，只改下面「用户配置区」即可。
 */

// ==================== 用户配置区（换游戏改这里） ====================
let APP_NAME = "光之觉醒";                      // 应用名（可只写一部分，如「光之觉醒」匹配「次神：光之觉醒」）
let PACKAGE_NAME = "com.ninestudio.qycs.cn";     // 包名（用于查完整应用名，以及名称启动失败时降级启动）
let LAUNCH_WAIT_MS = 30000;                      // 启动后等待画面加载的时间（毫秒），main.js 会读取使用
// ==================================================================

// 内部参数：名称启动后等待进入前台的最长时间
let NAME_START_CHECK_MS = 10000;
let CHECK_INTERVAL_MS = 500;

/**
 * 在限定时间内反复检查当前前台包名，是否已进入目标包。
 */
function waitForTargetPackage(timeoutMs) {
    let startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
        let pkg = currentPackage();
        if (pkg === PACKAGE_NAME) {
            return true;
        }
        sleep(CHECK_INTERVAL_MS);
    }

    return currentPackage() === PACKAGE_NAME;
}

/**
 * 组装统一返回结果
 */
function buildResult(success, appName, launchMethod, nameLaunchResult, packageLaunchResult, message) {
    return {
        success: success,
        appName: appName,
        packageName: PACKAGE_NAME,
        launchMethod: launchMethod,
        waitMs: LAUNCH_WAIT_MS,
        nameLaunchResult: nameLaunchResult,
        packageLaunchResult: packageLaunchResult,
        message: message
    };
}

module.exports = function () {
    log("================================");
    log("[APP] 可配置应用启动模块");
    log("[APP] 配置 APP_NAME: " + APP_NAME);
    log("[APP] 配置 PACKAGE_NAME: " + PACKAGE_NAME);
    log("[APP] 配置 LAUNCH_WAIT_MS: " + LAUNCH_WAIT_MS);

    // 步骤 1：用包名查完整应用名，并检查是否包含配置的部分名称
    let fullAppName = null;

    try {
        fullAppName = app.getAppName(PACKAGE_NAME);
    } catch (e) {
        log("[APP] ERROR: app.getAppName 异常: " + e);
    }

    log("[APP] 完整应用名: " + fullAppName);

    if (!fullAppName) {
        log("[APP] ERROR: 找不到包名对应的应用，停止启动（不误启动其他应用）");
        return buildResult(false, fullAppName, "none", false, false, "getAppName 返回空");
    }

    if (fullAppName.indexOf(APP_NAME) < 0) {
        log("[APP] ERROR: 完整应用名不包含配置的 APP_NAME，停止启动（不误启动其他应用）");
        return buildResult(false, fullAppName, "none", false, false, "APP_NAME 与完整应用名不匹配");
    }

    log("[APP] 部分名称匹配成功: " + APP_NAME + " -> " + fullAppName);

    // 步骤 2：优先按完整应用名启动
    let nameLaunchResult = false;
    let nameException = null;

    log("[APP] 步骤 2: 按完整名称启动 app.launchApp(" + fullAppName + ")");

    try {
        nameLaunchResult = app.launchApp(fullAppName);
    } catch (e) {
        nameException = e;
        log("[APP] launchApp 异常: " + e);
    }

    log("[APP] Name launch result: " + nameLaunchResult);

    // 步骤 3：不能只看 launchApp 返回值，限定 10 秒检查前台包名
    if (nameLaunchResult === true && !nameException) {
        log("[APP] 步骤 3: 等待进入目标包名，最多 " + NAME_START_CHECK_MS + "ms");
        let enteredByName = waitForTargetPackage(NAME_START_CHECK_MS);

        log("[APP] 名称启动进入目标包: " + enteredByName);

        if (enteredByName) {
            log("[APP] 名称启动成功，不调用包名降级");
            log("[APP] LAUNCH_METHOD: name");
            return buildResult(true, fullAppName, "name", nameLaunchResult, false, "名称启动成功");
        }

        log("[APP] 名称启动未进入目标包，准备降级");
    } else {
        log("[APP] 名称启动返回 false 或异常，准备降级");
    }

    // 步骤 4：包名降级启动
    log("[APP] 步骤 4: 包名降级启动 app.launch(" + PACKAGE_NAME + ")");

    let packageLaunchResult = false;

    try {
        packageLaunchResult = app.launch(PACKAGE_NAME);
    } catch (e2) {
        log("[APP] launch 异常: " + e2);
    }

    log("[APP] Package launch result: " + packageLaunchResult);

    let enteredByPackage = false;

    if (packageLaunchResult === true) {
        enteredByPackage = waitForTargetPackage(NAME_START_CHECK_MS);
    } else {
        enteredByPackage = currentPackage() === PACKAGE_NAME;
    }

    log("[APP] 包名启动进入目标包: " + enteredByPackage);

    if (enteredByPackage) {
        log("[APP] 包名降级启动成功");
        log("[APP] LAUNCH_METHOD: package");
        return buildResult(true, fullAppName, "package", nameLaunchResult, packageLaunchResult, "名称启动未成功，包名降级启动成功");
    }

    log("[APP] ERROR: 名称启动和包名降级启动均未进入目标包");
    return buildResult(false, fullAppName, "failed", nameLaunchResult, packageLaunchResult, "名称启动与包名降级启动均失败");
};