/**
 * Phase 3.4.28.4
 * Rhino 第一代线程同步与安全收尾原语设备验证（无输入最小验证）
 *
 * 只验证 threads.lock()/lock()/unlock()、threads.start()、Thread.join(0)、
 * Thread.isAlive()、sleep() 及取消状态/CLICKING 竞态/异常收尾。
 * 不调用任何截图权限申请、截图、自动授权、UI 点击或游戏输入 API，
 * 不触发系统授权弹窗，不执行任何游戏输入或真实点击，不修改生产代码。
 */

log("[P34284] START");

let testResults = [];

function safeErrorText(err) {
    if (err == null) {
        return "none";
    }
    try {
        return String(err);
    } catch (eString) {
        return "unknown-error";
    }
}

function tryLockAcquireRelease(lockObj) {
    let locked = false;
    let errorText = "none";
    try {
        lockObj.lock();
        locked = true;
    } catch (eLock) {
        errorText = safeErrorText(eLock);
    } finally {
        if (locked) {
            try {
                lockObj.unlock();
            } catch (eUnlock) {
                errorText = safeErrorText(eUnlock);
            }
        }
    }
    return {
        ok: locked && errorText === "none",
        error: errorText
    };
}

function recordResult(id, name, expected, actual, workerState, lockReleased, exceptionText, pass) {
    let record = {
        id: id,
        name: name,
        executions: 1,
        expected: expected,
        actual: actual,
        workerState: workerState,
        lockReleased: lockReleased,
        exception: exceptionText == null ? "none" : exceptionText,
        pass: pass === true
    };
    testResults.push(record);
    log("[P34284] TEST_RESULT_JSON: " + JSON.stringify(record));
}

// T1: threads.lock() 创建
let t1Lock = null;
let t1Error = null;
let t1Pass = false;
let t1Actual = "";
try {
    t1Lock = threads.lock();
    let lockObjType = typeof t1Lock;
    let lockMethodType = t1Lock == null ? "undefined" : typeof t1Lock.lock;
    let unlockMethodType = t1Lock == null ? "undefined" : typeof t1Lock.unlock;
    t1Actual = "type=" + lockObjType + ", nonNull=" + (t1Lock != null) +
        ", lockMethod=" + lockMethodType + ", unlockMethod=" + unlockMethodType +
        ", string=" + String(t1Lock);
    t1Pass = t1Lock != null && lockMethodType === "function" && unlockMethodType === "function";
} catch (eT1) {
    t1Error = eT1;
    t1Actual = "exception=" + safeErrorText(eT1);
    t1Pass = false;
}
recordResult(
    "T1",
    "threads.lock() 创建",
    "能正常创建锁对象，且 lock()/unlock() 为可调用方法",
    t1Actual,
    "not-applicable",
    "not-applicable",
    safeErrorText(t1Error),
    t1Pass
);

// T2: 锁的获取与释放
let t2Error = null;
let t2Pass = false;
let t2Actual = "";
let t2LockReleased = false;
try {
    let t2Lock = threads.lock();
    t2Lock.lock();
    let acquired = true;
    t2Lock.unlock();
    let released = true;
    let reacquire = tryLockAcquireRelease(t2Lock);
    t2LockReleased = released && reacquire.ok;
    t2Actual = "acquired=" + acquired + ", unlockCalled=" + released +
        ", reacquireOk=" + reacquire.ok + ", reacquireError=" + reacquire.error;
    t2Pass = acquired && released && reacquire.ok;
} catch (eT2) {
    t2Error = eT2;
    t2Actual = "exception=" + safeErrorText(eT2);
    t2Pass = false;
}
recordResult(
    "T2",
    "锁的获取与释放",
    "lock()、unlock() 调用正常且释放后可再次获取",
    t2Actual,
    "not-applicable",
    t2LockReleased ? "true" : "false",
    safeErrorText(t2Error),
    t2Pass
);

// T3: 多线程互斥（两个 worker 竞争共享计数器）
let t3Lock = threads.lock();
let t3Counter = 0;
let t3IterationsPerWorker = 300;
let t3ExpectedCounter = t3IterationsPerWorker * 2;
let t3Error = null;
let t3Pass = false;
let t3Actual = "";
let t3LockReleased = false;
let t3WorkerA = null;
let t3WorkerB = null;
let t3AliveA = null;
let t3AliveB = null;
try {
    t3WorkerA = threads.start(function () {
        for (let i = 0; i < t3IterationsPerWorker; i++) {
            t3Lock.lock();
            try {
                t3Counter = t3Counter + 1;
            } finally {
                t3Lock.unlock();
            }
        }
    });
    t3WorkerB = threads.start(function () {
        for (let j = 0; j < t3IterationsPerWorker; j++) {
            t3Lock.lock();
            try {
                t3Counter = t3Counter + 1;
            } finally {
                t3Lock.unlock();
            }
        }
    });
    t3WorkerA.join(0);
    t3WorkerB.join(0);
    t3AliveA = t3WorkerA.isAlive();
    t3AliveB = t3WorkerB.isAlive();
    let t3Reacquire = tryLockAcquireRelease(t3Lock);
    t3LockReleased = t3Reacquire.ok;
    t3Actual = "counter=" + t3Counter + ", expectedCounter=" + t3ExpectedCounter +
        ", iterationsPerWorker=" + t3IterationsPerWorker +
        ", aliveA=" + t3AliveA + ", aliveB=" + t3AliveB +
        ", lockReacquireOk=" + t3Reacquire.ok + ", lockReacquireError=" + t3Reacquire.error;
    t3Pass = t3Counter === t3ExpectedCounter && t3AliveA === false &&
        t3AliveB === false && t3Reacquire.ok;
} catch (eT3) {
    t3Error = eT3;
    t3Actual = "exception=" + safeErrorText(eT3);
    t3Pass = false;
}
recordResult(
    "T3",
    "多线程互斥",
    "两个 worker 各执行 300 次加锁自增，最终 counter=600 且两 worker 均已结束",
    t3Actual,
    JSON.stringify({ workerAAlive: t3AliveA, workerBAlive: t3AliveB }),
    t3LockReleased ? "true" : "false",
    safeErrorText(t3Error),
    t3Pass
);

// T4: worker 自然结束
let t4Error = null;
let t4Pass = false;
let t4Actual = "";
let t4StartFlag = false;
let t4EndFlag = false;
let t4AliveAfterJoin = null;
try {
    let t4Worker = threads.start(function () {
        t4StartFlag = true;
        sleep(120);
        t4EndFlag = true;
    });
    t4Worker.join(0);
    t4AliveAfterJoin = t4Worker.isAlive();
    t4Actual = "startFlag=" + t4StartFlag + ", endFlag=" + t4EndFlag +
        ", isAliveAfterJoin=" + t4AliveAfterJoin;
    t4Pass = t4StartFlag === true && t4EndFlag === true && t4AliveAfterJoin === false;
} catch (eT4) {
    t4Error = eT4;
    t4Actual = "exception=" + safeErrorText(eT4);
    t4Pass = false;
}
recordResult(
    "T4",
    "worker 自然结束",
    "worker 执行完毕后 isAlive() === false",
    t4Actual,
    JSON.stringify({ started: t4StartFlag, endFlag: t4EndFlag, isAliveAfterJoin: t4AliveAfterJoin }),
    "not-applicable",
    safeErrorText(t4Error),
    t4Pass
);

// T5: join(0) 等待
let t5Error = null;
let t5Pass = false;
let t5Actual = "";
let t5Done = false;
let t5AliveAfterJoin = null;
let t5ElapsedMs = -1;
let t5WorkerEndTime = -1;
let t5JoinReturnTime = -1;
try {
    let t5StartTime = Date.now();
    let t5Worker = threads.start(function () {
        sleep(450);
        t5Done = true;
        t5WorkerEndTime = Date.now();
    });
    t5Worker.join(0);
    t5JoinReturnTime = Date.now();
    t5ElapsedMs = t5JoinReturnTime - t5StartTime;
    t5AliveAfterJoin = t5Worker.isAlive();
    let waitedUntilWorkerEnd = t5WorkerEndTime > 0 && t5JoinReturnTime >= t5WorkerEndTime;
    t5Actual = "done=" + t5Done + ", elapsedMs=" + t5ElapsedMs +
        ", workerEndTime=" + t5WorkerEndTime + ", joinReturnTime=" + t5JoinReturnTime +
        ", waitedUntilWorkerEnd=" + waitedUntilWorkerEnd +
        ", isAliveAfterJoin=" + t5AliveAfterJoin;
    t5Pass = t5Done === true && t5AliveAfterJoin === false &&
        t5ElapsedMs >= 300 && waitedUntilWorkerEnd;
} catch (eT5) {
    t5Error = eT5;
    t5Actual = "exception=" + safeErrorText(eT5);
    t5Pass = false;
}
recordResult(
    "T5",
    "join(0) 等待",
    "主线程等待 worker 完成（sleep 450ms），而不是立即返回；join 返回时 worker 已完成且 isAlive()===false",
    t5Actual,
    JSON.stringify({ done: t5Done, isAliveAfterJoin: t5AliveAfterJoin }),
    "not-applicable",
    safeErrorText(t5Error),
    t5Pass
);

// T6: worker 存活观察
let t6Error = null;
let t6Pass = false;
let t6Actual = "";
let t6ObservedAlive = false;
let t6Done = false;
let t6AliveAfterJoin = null;
let t6ObserveElapsedMs = -1;
try {
    let t6Worker = threads.start(function () {
        sleep(700);
        t6Done = true;
    });
    let t6Start = Date.now();
    while (Date.now() - t6Start < 1500) {
        if (t6Worker.isAlive() === true) {
            t6ObservedAlive = true;
            t6ObserveElapsedMs = Date.now() - t6Start;
            break;
        }
        sleep(20);
    }
    t6Worker.join(0);
    t6AliveAfterJoin = t6Worker.isAlive();
    t6Actual = "observedAliveDuringRun=" + t6ObservedAlive +
        ", observeElapsedMs=" + t6ObserveElapsedMs +
        ", done=" + t6Done + ", isAliveAfterJoin=" + t6AliveAfterJoin;
    t6Pass = t6ObservedAlive === true && t6Done === true && t6AliveAfterJoin === false;
} catch (eT6) {
    t6Error = eT6;
    t6Actual = "exception=" + safeErrorText(eT6);
    t6Pass = false;
}
recordResult(
    "T6",
    "worker 存活观察",
    "worker 确实运行期间能够观察到 isAlive() === true，结束后为 false",
    t6Actual,
    JSON.stringify({ observedAlive: t6ObservedAlive, done: t6Done, isAliveAfterJoin: t6AliveAfterJoin }),
    "not-applicable",
    safeErrorText(t6Error),
    t6Pass
);

// T7: 取消发生在点击决策之前
let t7Lock = threads.lock();
let t7State = {
    cancel: false,
    gate: false,
    started: false,
    done: false,
    sawCancel: false,
    simulatedClickCount: 0
};
let t7Error = null;
let t7Pass = false;
let t7Actual = "";
let t7AliveAfterJoin = null;
let t7LockReleased = false;
try {
    let t7Worker = threads.start(function () {
        t7State.started = true;
        while (true) {
            let gateOpen = false;
            t7Lock.lock();
            try {
                gateOpen = t7State.gate === true;
            } finally {
                t7Lock.unlock();
            }
            if (gateOpen) {
                break;
            }
            sleep(10);
        }
        t7Lock.lock();
        try {
            t7State.sawCancel = t7State.cancel === true;
            if (!t7State.cancel) {
                t7State.simulatedClickCount = t7State.simulatedClickCount + 1;
            }
        } finally {
            t7Lock.unlock();
        }
        t7State.done = true;
    });

    let t7WaitStart = Date.now();
    while (t7State.started !== true && Date.now() - t7WaitStart < 1500) {
        sleep(10);
    }

    t7Lock.lock();
    try {
        t7State.cancel = true;
        t7State.gate = true;
    } finally {
        t7Lock.unlock();
    }

    t7Worker.join(0);
    t7AliveAfterJoin = t7Worker.isAlive();
    let t7Reacquire = tryLockAcquireRelease(t7Lock);
    t7LockReleased = t7Reacquire.ok;
    t7Actual = "started=" + t7State.started + ", sawCancel=" + t7State.sawCancel +
        ", simulatedClickCount=" + t7State.simulatedClickCount +
        ", done=" + t7State.done + ", isAliveAfterJoin=" + t7AliveAfterJoin +
        ", lockReacquireOk=" + t7Reacquire.ok + ", lockReacquireError=" + t7Reacquire.error;
    t7Pass = t7State.started === true && t7State.sawCancel === true &&
        t7State.simulatedClickCount === 0 && t7State.done === true &&
        t7AliveAfterJoin === false && t7Reacquire.ok;
} catch (eT7) {
    t7Error = eT7;
    t7Actual = "exception=" + safeErrorText(eT7);
    t7Pass = false;
}
recordResult(
    "T7",
    "取消发生在点击决策之前",
    "worker 在点击决策前观察到 cancel=true 后不执行模拟动作，simulatedClickCount=0，线程结束且锁释放",
    t7Actual,
    JSON.stringify({ done: t7State.done, isAliveAfterJoin: t7AliveAfterJoin }),
    t7LockReleased ? "true" : "false",
    safeErrorText(t7Error),
    t7Pass
);

// T8: 已进入 CLICKING 状态，主线程取消后仍等待 worker 完成，不能提前返回
let t8Lock = threads.lock();
let t8State = {
    cancel: false,
    gate: false,
    started: false,
    phase: "SEARCHING",
    simulatedClickCount: 0,
    done: false,
    workerFinishedAt: -1
};
let t8Error = null;
let t8Pass = false;
let t8Actual = "";
let t8ObservedClicking = false;
let t8AliveAfterJoin = null;
let t8LockReleased = false;
let t8CancelTime = -1;
let t8ReturnTime = -1;
let t8WaitAfterCancelMs = -1;
try {
    let t8Worker = threads.start(function () {
        t8State.started = true;
        while (true) {
            let gateOpen = false;
            t8Lock.lock();
            try {
                gateOpen = t8State.gate === true;
            } finally {
                t8Lock.unlock();
            }
            if (gateOpen) {
                break;
            }
            sleep(10);
        }

        t8Lock.lock();
        try {
            if (t8State.cancel === true) {
                t8State.phase = "CANCELLED";
            } else {
                t8State.phase = "CLICKING";
            }
        } finally {
            t8Lock.unlock();
        }

        if (t8State.phase === "CLICKING") {
            sleep(550);
            t8Lock.lock();
            try {
                t8State.simulatedClickCount = t8State.simulatedClickCount + 1;
                t8State.phase = "DONE";
            } finally {
                t8Lock.unlock();
            }
        }
        t8State.done = true;
        t8State.workerFinishedAt = Date.now();
    });

    let t8WaitStart = Date.now();
    while (t8State.started !== true && Date.now() - t8WaitStart < 1500) {
        sleep(10);
    }

    t8Lock.lock();
    try {
        t8State.gate = true;
    } finally {
        t8Lock.unlock();
    }

    let t8PhaseWaitStart = Date.now();
    while (Date.now() - t8PhaseWaitStart < 1500) {
        let phaseNow = "";
        t8Lock.lock();
        try {
            phaseNow = t8State.phase;
        } finally {
            t8Lock.unlock();
        }
        if (phaseNow === "CLICKING") {
            t8ObservedClicking = true;
            break;
        }
        sleep(10);
    }

    t8Lock.lock();
    try {
        t8State.cancel = true;
        t8CancelTime = Date.now();
    } finally {
        t8Lock.unlock();
    }

    t8Worker.join(0);
    t8ReturnTime = Date.now();
    t8WaitAfterCancelMs = t8ReturnTime - t8CancelTime;
    t8AliveAfterJoin = t8Worker.isAlive();
    let t8ClickCountAtReturn = t8State.simulatedClickCount;
    let t8ReturnedAfterWorkerEnd = t8State.workerFinishedAt > 0 && t8ReturnTime >= t8State.workerFinishedAt;
    let t8Reacquire = tryLockAcquireRelease(t8Lock);
    t8LockReleased = t8Reacquire.ok;
    t8Actual = "observedClicking=" + t8ObservedClicking +
        ", cancelSetAt=" + t8CancelTime + ", workerFinishedAt=" + t8State.workerFinishedAt +
        ", joinReturnAt=" + t8ReturnTime + ", waitAfterCancelMs=" + t8WaitAfterCancelMs +
        ", returnedAfterWorkerEnd=" + t8ReturnedAfterWorkerEnd +
        ", simulatedClickCountAtReturn=" + t8ClickCountAtReturn +
        ", done=" + t8State.done + ", isAliveAfterJoin=" + t8AliveAfterJoin +
        ", lockReacquireOk=" + t8Reacquire.ok + ", lockReacquireError=" + t8Reacquire.error;
    t8Pass = t8ObservedClicking === true && t8State.done === true &&
        t8ClickCountAtReturn === 1 && t8ReturnedAfterWorkerEnd === true &&
        t8WaitAfterCancelMs >= 250 && t8AliveAfterJoin === false && t8Reacquire.ok;
} catch (eT8) {
    t8Error = eT8;
    t8Actual = "exception=" + safeErrorText(eT8);
    t8Pass = false;
}
recordResult(
    "T8",
    "已进入 CLICKING 状态",
    "主线程在 CLICKING 期间取消后仍等待 worker 完成模拟动作再返回；simulatedClickCountAtReturn=1，返回时间晚于 worker 完成时间",
    t8Actual,
    JSON.stringify({ done: t8State.done, isAliveAfterJoin: t8AliveAfterJoin, phase: t8State.phase }),
    t8LockReleased ? "true" : "false",
    safeErrorText(t8Error),
    t8Pass
);

// T9: 异常收尾
let t9Lock = threads.lock();
let t9State = {
    caught: "none",
    released: false,
    done: false
};
let t9Error = null;
let t9Pass = false;
let t9Actual = "";
let t9AliveAfterJoin = null;
let t9LockReleased = false;
try {
    let t9Worker = threads.start(function () {
        let locked = false;
        try {
            t9Lock.lock();
            locked = true;
            sleep(80);
            throw new Error("P3428.4 controlled worker exception");
        } catch (eWorker) {
            t9State.caught = safeErrorText(eWorker);
        } finally {
            if (locked) {
                t9Lock.unlock();
                t9State.released = true;
            }
            t9State.done = true;
        }
    });
    t9Worker.join(0);
    t9AliveAfterJoin = t9Worker.isAlive();
    let t9Reacquire = tryLockAcquireRelease(t9Lock);
    t9LockReleased = t9Reacquire.ok;
    t9Actual = "caught=" + t9State.caught + ", released=" + t9State.released +
        ", done=" + t9State.done + ", isAliveAfterJoin=" + t9AliveAfterJoin +
        ", lockReacquireOk=" + t9Reacquire.ok + ", lockReacquireError=" + t9Reacquire.error;
    t9Pass = t9State.caught !== "none" && t9State.released === true &&
        t9State.done === true && t9AliveAfterJoin === false && t9Reacquire.ok;
} catch (eT9) {
    t9Error = eT9;
    t9Actual = "exception=" + safeErrorText(eT9);
    t9Pass = false;
}
recordResult(
    "T9",
    "异常收尾",
    "worker 内部发生受控异常后，能够释放锁并结束线程；锁可被主线程再次获取",
    t9Actual,
    JSON.stringify({ done: t9State.done, isAliveAfterJoin: t9AliveAfterJoin }),
    t9LockReleased ? "true" : "false",
    safeErrorText(t9Error),
    t9Pass
);

let passedCount = 0;
let failedIds = [];
for (let index = 0; index < testResults.length; index++) {
    let item = testResults[index];
    if (item.pass === true) {
        passedCount = passedCount + 1;
    } else {
        failedIds.push(item.id);
    }
}

log("[P34284] SUMMARY_JSON: " + JSON.stringify({
    total: testResults.length,
    passed: passedCount,
    failed: testResults.length - passedCount,
    failedIds: failedIds,
    allPassed: passedCount === 9 && testResults.length === 9
}));
log("[P34284] ALL_PASSED: " + (passedCount === 9 && testResults.length === 9));
log("[P34284] END");
