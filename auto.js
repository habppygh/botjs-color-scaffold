/**
 * auto.js
 * Bot.js Rhino 第一代 API
 *
 * 自动点击 Android 截屏授权弹窗（如「立即开始」）。
 * Phase 3.4.28.5：授权流程权限预检查 fail-closed；
 * 单锁保护 SEARCHING / CLICKING / DONE / CANCELLED 状态机；
 * 所有路径统一 cleanup（设置 cancel -> join(0) -> isAlive()）。
 */

let AUTH_WAIT_MS = 20000;
let AUTH_POLL_INTERVAL_MS = 100;
let AUTH_WORKER_HEAD_START_MS = 300;
let CONFIRM_TIMEOUT_MS = 3000;
let CONFIRM_INTERVAL_MS = 150;
let CONFIRM_REQUIRED_NULL_COUNT = 2;

let PHASE_SEARCHING = "SEARCHING";
let PHASE_CLICKING = "CLICKING";
let PHASE_DONE = "DONE";
let PHASE_CANCELLED = "CANCELLED";

function isValidScreenCaptureOptions(options) {
    return options !== null && typeof options === "object" && !Array.isArray(options);
}

function queryScreenCapturePermission() {
    try {
        if (typeof $images === "undefined" || $images == null || typeof $images.getScreenCaptureOptions !== "function") {
            return {
                status: "API_UNAVAILABLE",
                options: null,
                error: null
            };
        }

        let options = $images.getScreenCaptureOptions();

        if (options === null) {
            return {
                status: "NOT_GRANTED",
                options: null,
                error: null
            };
        }

        if (isValidScreenCaptureOptions(options)) {
            return {
                status: "GRANTED",
                options: options,
                error: null
            };
        }

        return {
            status: "INVALID_RETURN",
            options: options,
            error: null
        };
    } catch (e) {
        return {
            status: "QUERY_EXCEPTION",
            options: null,
            error: e
        };
    }
}

function logPermissionQueryFailure(action, result) {
    if (result.status === "API_UNAVAILABLE") {
        log("[AUTO] ERROR: " + action + "失败: $images.getScreenCaptureOptions 不可用");
    } else if (result.status === "QUERY_EXCEPTION") {
        log("[AUTO] ERROR: " + action + "异常: " + result.error);
    } else if (result.status === "INVALID_RETURN") {
        log("[AUTO] ERROR: " + action + "返回值类型非法: " + typeof result.options);
    } else {
        log("[AUTO] ERROR: " + action + "失败: status=" + result.status);
    }
}

function waitForAuthDialogGone() {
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
    return true;
}

function cleanupWorker(lock, state, worker) {
    let result = {
        cancelSet: false,
        joined: false,
        aliveChecked: false,
        terminated: false,
        error: "",
        phase: null,
        clickDone: false,
        clickError: null,
        workerFinished: false
    };

    try {
        lock.lock();
        try {
            state.cancel = true;
            result.cancelSet = true;
        } finally {
            lock.unlock();
        }
    } catch (eCancel) {
        result.error = "SET_CANCEL_FAILED: " + eCancel;
        log("[AUTO] ERROR: 设置取消标志失败: " + eCancel);
    }

    if (worker == null) {
        if (result.error === "") {
            result.error = "WORKER_NULL";
        } else {
            result.error = result.error + "; WORKER_NULL";
        }
        log("[AUTO] ERROR: worker 为 null: WORKER_NULL，无法确认线程终止");
        return result;
    }

    let joinAvailable = false;
    let aliveAvailable = false;

    try {
        joinAvailable = typeof worker.join === "function";
    } catch (eJoinCheck) {
        joinAvailable = false;
    }

    try {
        aliveAvailable = typeof worker.isAlive === "function";
    } catch (eAliveCheck) {
        aliveAvailable = false;
    }

    if (joinAvailable) {
        try {
            worker.join(0);
            result.joined = true;
        } catch (eJoin) {
            if (result.error === "") {
                result.error = "JOIN_FAILED: " + eJoin;
            } else {
                result.error = result.error + "; JOIN_FAILED: " + eJoin;
            }
            log("[AUTO] ERROR: worker.join(0) 异常: " + eJoin);
        }
    } else {
        if (result.error === "") {
            result.error = "WORKER_MISSING_JOIN";
        } else {
            result.error = result.error + "; WORKER_MISSING_JOIN";
        }
        log("[AUTO] ERROR: worker 缺少 join() 方法: WORKER_MISSING_JOIN，无法确认线程终止");
    }

    if (aliveAvailable) {
        try {
            let alive = worker.isAlive();
            result.aliveChecked = true;
            if (alive === false && result.joined && result.cancelSet && result.error === "" && joinAvailable && aliveAvailable) {
                result.terminated = true;
            } else if (alive !== false) {
                if (result.error === "") {
                    result.error = "THREAD_STILL_ALIVE: isAlive=" + alive;
                } else {
                    result.error = result.error + "; THREAD_STILL_ALIVE: isAlive=" + alive;
                }
                log("[AUTO] ERROR: worker 仍存活: isAlive=" + alive);
            }
        } catch (eAlive) {
            if (result.error === "") {
                result.error = "IS_ALIVE_FAILED: " + eAlive;
            } else {
                result.error = result.error + "; IS_ALIVE_FAILED: " + eAlive;
            }
            log("[AUTO] ERROR: worker.isAlive() 异常: " + eAlive);
        }
    } else {
        if (result.error === "") {
            result.error = "WORKER_MISSING_IS_ALIVE";
        } else {
            result.error = result.error + "; WORKER_MISSING_IS_ALIVE";
        }
        log("[AUTO] ERROR: worker 缺少 isAlive() 方法: WORKER_MISSING_IS_ALIVE，无法确认线程终止");
    }

    if (result.terminated) {
        try {
            lock.lock();
            try {
                result.phase = state.phase;
                result.clickDone = state.clickDone === true;
                result.clickError = state.clickError;
                result.workerFinished = state.workerFinished === true;
            } finally {
                lock.unlock();
            }
        } catch (eSnapshot) {
            result.terminated = false;
            result.error = "STATE_SNAPSHOT_FAILED: " + eSnapshot;
            log("[AUTO] ERROR: 读取 worker 收尾状态失败: " + eSnapshot);
        }
    }

    return result;
}

module.exports = function () {

    log("[AUTO] 开始自动授权");

    let precheck = queryScreenCapturePermission();

    if (precheck.status === "GRANTED") {
        log("[AUTO] 当前引擎已有截图权限，跳过申请");
        log("[AUTO] 最终返回: true");
        return true;
    }

    if (precheck.status !== "NOT_GRANTED") {
        logPermissionQueryFailure("权限状态预检查", precheck);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 权限状态预检查: 未授权，进入自动授权流程");

    try {
        // 等待无障碍服务可用
        auto.waitFor();

        // 搜索所有窗口，包括系统弹窗
        auto.setWindowFilter(function (w) {
            return true;
        });
    } catch (eSetup) {
        log("[AUTO] ERROR: 初始化自动授权环境异常: " + eSetup);
        log("[AUTO] 最终返回: false");
        return false;
    }

    let lock;

    try {
        lock = threads.lock();
    } catch (eLock) {
        log("[AUTO] ERROR: 创建状态锁异常: " + eLock);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (lock == null || typeof lock.lock !== "function" || typeof lock.unlock !== "function") {
        log("[AUTO] ERROR: 创建状态锁返回值非法");
        log("[AUTO] 最终返回: false");
        return false;
    }

    let state = {
        cancel: false,
        phase: PHASE_SEARCHING,
        clickDone: false,
        clickError: null,
        workerFinished: false
    };

    let worker = null;

    try {
        worker = threads.start(function () {
            let workerError = null;

            try {
                log("[AUTO] 等待系统授权按钮（最多 " + AUTH_WAIT_MS + "ms，pollMs=" + AUTH_POLL_INTERVAL_MS + "）");

                let pollStart = Date.now();

                while (true) {
                    let shouldStop = false;
                    let shouldCancel = false;
                    let phaseAtStop = null;

                    lock.lock();
                    try {
                        if (state.cancel === true) {
                            if (state.phase === PHASE_SEARCHING) {
                                state.phase = PHASE_CANCELLED;
                            }
                            shouldStop = true;
                            shouldCancel = true;
                        } else if (state.phase !== PHASE_SEARCHING) {
                            shouldStop = true;
                        }
                        phaseAtStop = state.phase;
                    } finally {
                        lock.unlock();
                    }

                    if (shouldStop) {
                        log("[AUTO] worker 轮询停止: cancelled=" + shouldCancel + ", phase=" + phaseAtStop);
                        return;
                    }

                    // findOnce() 不持有状态锁
                    let btn = textMatches(/允许|立即开始|统一/).findOnce();

                    if (btn != null) {
                        let mayClick = false;
                        let phaseAfterDecision = null;

                        lock.lock();
                        try {
                            if (state.cancel === true || state.phase !== PHASE_SEARCHING) {
                                if (state.cancel === true && state.phase === PHASE_SEARCHING) {
                                    state.phase = PHASE_CANCELLED;
                                }
                                mayClick = false;
                            } else {
                                state.phase = PHASE_CLICKING;
                                mayClick = true;
                            }
                            phaseAfterDecision = state.phase;
                        } finally {
                            lock.unlock();
                        }

                        if (!mayClick) {
                            log("[AUTO] 已取消或状态不允许点击，跳过点击: phase=" + phaseAfterDecision);
                            return;
                        }

                        let btnText = "";
                        try {
                            btnText = btn.text();
                        } catch (eText) {
                            btnText = "<text_error>";
                        }

                        log("[AUTO] 找到授权按钮: " + btnText);

                        let clicked = false;
                        let clickException = null;

                        // 实际按钮点击不持有状态锁
                        try {
                            // 优先使用控件点击
                            clicked = btn.click();

                            // click 失败时尝试点击控件中心
                            if (!clicked) {
                                log("[AUTO] click失败，尝试clickCenter");
                                clicked = btn.clickCenter();
                            }
                        } catch (eClick) {
                            clickException = eClick;
                        }

                        lock.lock();
                        try {
                            if (clickException != null) {
                                state.clickDone = false;
                                state.clickError = clickException;
                            } else {
                                state.clickDone = clicked === true;
                                state.clickError = null;
                            }
                            state.phase = PHASE_DONE;
                        } finally {
                            lock.unlock();
                        }

                        if (clickException != null) {
                            log("[AUTO] ERROR: 自动点击授权按钮异常: " + clickException);
                        }
                        log("[AUTO] 点击结果: " + clicked);
                        return;
                    }

                    let elapsedMs = Date.now() - pollStart;

                    if (elapsedMs >= AUTH_WAIT_MS) {
                        log("[AUTO] ERROR: " + AUTH_WAIT_MS + "ms 内没有找到授权按钮");

                        lock.lock();
                        try {
                            if (state.phase === PHASE_SEARCHING) {
                                state.phase = PHASE_DONE;
                            }
                            state.clickDone = false;
                        } finally {
                            lock.unlock();
                        }
                        return;
                    }

                    // 短轮询等待不持有状态锁
                    sleep(AUTH_POLL_INTERVAL_MS);
                }
            } catch (eWorker) {
                workerError = eWorker;
                log("[AUTO] ERROR: 授权 worker 异常: " + eWorker);

                try {
                    lock.lock();
                    try {
                        state.clickError = workerError;
                        if (state.phase !== PHASE_CANCELLED) {
                            state.phase = PHASE_DONE;
                        }
                    } finally {
                        lock.unlock();
                    }
                } catch (eRecord) {
                    log("[AUTO] ERROR: 记录 worker 异常状态失败: " + eRecord);
                }
            } finally {
                try {
                    lock.lock();
                    try {
                        state.workerFinished = true;
                    } finally {
                        lock.unlock();
                    }
                } catch (eFinish) {
                    log("[AUTO] ERROR: 记录 worker 结束状态失败: " + eFinish);
                }
                log("[AUTO] worker 退出");
            }
        });
    } catch (eStart) {
        log("[AUTO] ERROR: 启动授权 worker 异常: " + eStart);

        let startCleanup = null;

        try {
            startCleanup = cleanupWorker(lock, state, null);
        } catch (eStartCleanup) {
            log("[AUTO] ERROR: WORKER_HANDLE_UNAVAILABLE: threads.start 异常且设置取消状态失败: " + eStartCleanup);
            log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: WORKER_HANDLE_UNAVAILABLE");
            log("[AUTO] 最终返回: false");
            return false;
        }

        log("[AUTO] ERROR: WORKER_HANDLE_UNAVAILABLE: threads.start 异常，未取得 worker 句柄，cancelSet=" + startCleanup.cancelSet + ", cleanupError=" + startCleanup.error);
        log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: WORKER_HANDLE_UNAVAILABLE");
        log("[AUTO] 最终返回: false");
        return false;
    }

    let workerHandleError = "";

    if (worker == null) {
        workerHandleError = "WORKER_NULL";
    } else {
        try {
            if (typeof worker.join !== "function") {
                workerHandleError = "WORKER_MISSING_JOIN";
            } else if (typeof worker.isAlive !== "function") {
                workerHandleError = "WORKER_MISSING_IS_ALIVE";
            }
        } catch (eWorkerHandle) {
            workerHandleError = "WORKER_HANDLE_CHECK_EXCEPTION: " + eWorkerHandle;
        }
    }

    if (workerHandleError !== "") {
        log("[AUTO] ERROR: 启动授权 worker 返回句柄不合法: " + workerHandleError);

        let invalidCleanup = null;

        try {
            invalidCleanup = cleanupWorker(lock, state, worker);
        } catch (eInvalidCleanup) {
            log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: 句柄不合法且 cleanup 异常: " + eInvalidCleanup);
            log("[AUTO] 最终返回: false");
            return false;
        }

        log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: " + invalidCleanup.error + ", cancelSet=" + invalidCleanup.cancelSet + ", joined=" + invalidCleanup.joined + ", aliveChecked=" + invalidCleanup.aliveChecked);
        log("[AUTO] 最终返回: false");
        return false;
    }

    let requestGranted = false;
    let requestException = null;
    let requestSkipped = false;
    let preRequestFlowError = null;

    try {
        // 给子线程一点时间进入轮询，然后主线程触发系统授权弹窗
        sleep(AUTH_WORKER_HEAD_START_MS);

        let workerAliveBeforeRequest = false;

        try {
            workerAliveBeforeRequest = worker.isAlive() === true;
        } catch (ePreAlive) {
            preRequestFlowError = ePreAlive;
            log("[AUTO] ERROR: 请求前检查 worker 存活状态异常: " + ePreAlive);
        }

        if (preRequestFlowError == null) {
            if (!workerAliveBeforeRequest) {
                requestSkipped = true;
                log("[AUTO] ERROR: 授权 worker 在请求截屏权限前已退出，跳过 requestScreenCapture");
            } else {
                log("[AUTO] 请求截屏权限");
                try {
                    // 主线程请求权限；系统授权弹窗由子线程自动点击
                    requestGranted = requestScreenCapture();
                } catch (eRequest) {
                    requestException = eRequest;
                    log("[AUTO] ERROR: requestScreenCapture 异常: " + eRequest);
                }
            }
        }
    } catch (eFlow) {
        preRequestFlowError = eFlow;
        log("[AUTO] ERROR: 请求截屏权限流程异常: " + eFlow);
    }

    let cleanup;

    try {
        cleanup = cleanupWorker(lock, state, worker);
    } catch (eCleanup) {
        log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: worker 收尾流程异常: " + eCleanup);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (cleanup.terminated !== true || cleanup.error !== "") {
        log("[AUTO] ERROR: THREAD_TERMINATION_UNCONFIRMED: " + cleanup.error);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] worker 已确认退出: cancelSet=" + cleanup.cancelSet + ", joined=" + cleanup.joined + ", isAlive=false, phase=" + cleanup.phase + ", clickDone=" + cleanup.clickDone + ", workerFinished=" + cleanup.workerFinished);

    if (preRequestFlowError != null) {
        log("[AUTO] ERROR: 请求截屏权限流程异常: " + preRequestFlowError);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (requestSkipped) {
        log("[AUTO] ERROR: 授权 worker 在请求截屏权限前已退出");
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (requestException != null) {
        log("[AUTO] ERROR: 截屏权限请求异常: " + requestException);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (requestGranted !== true) {
        log("[AUTO] ERROR: 截屏权限请求失败");
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (cleanup.clickError != null) {
        log("[AUTO] ERROR: 授权点击线程异常: " + cleanup.clickError);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 子线程点击状态: " + cleanup.clickDone);

    if (cleanup.phase !== PHASE_DONE) {
        log("[AUTO] ERROR: worker 结束状态不是 DONE: phase=" + cleanup.phase);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (cleanup.clickDone !== true) {
        log("[AUTO] ERROR: 授权按钮点击未成功");
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (cleanup.workerFinished !== true) {
        log("[AUTO] ERROR: worker 结束状态未确认: workerFinished=" + cleanup.workerFinished);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 截屏权限请求成功");

    let dialogGone = false;

    try {
        dialogGone = waitForAuthDialogGone();
    } catch (eConfirm) {
        log("[AUTO] ERROR: 授权弹窗消失确认异常: " + eConfirm);
        log("[AUTO] 最终返回: false");
        return false;
    }

    if (!dialogGone) {
        log("[AUTO] 最终返回: false");
        return false;
    }

    let finalPermission = queryScreenCapturePermission();

    if (finalPermission.status !== "GRANTED") {
        logPermissionQueryFailure("最终截图权限复查", finalPermission);
        log("[AUTO] 最终返回: false");
        return false;
    }

    log("[AUTO] 最终截图权限复查: 已授权且返回有效对象");
    log("[AUTO] 最终返回: true");
    return true;
};
