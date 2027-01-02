/**
 * tests/phase-3.4.67-offline-safety-gates.js
 * Phase 3.4.67 三按钮点击安全门禁离線回归（仅 Node vm + mock，不连接设备）
 */

let fs = require("fs");
let path = require("path");
let vm = require("vm");

let repoRoot = path.resolve(__dirname, "..");
let mainSource = fs.readFileSync(path.join(repoRoot, "main.js"), "utf8");
let flowCoreSource = fs.readFileSync(path.join(repoRoot, "flow-core.js"), "utf8");
let resumeSource = fs.readFileSync(path.join(repoRoot, "resume.js"), "utf8");

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
    if (!condition) {
        throw new Error(message || "assert failed");
    }
}

function test(name, fn) {
    try {
        fn();
        passCount++;
        console.log("[PASS] " + name);
    } catch (e) {
        failCount++;
        console.log("[FAIL] " + name + " -> " + String(e && e.message ? e.message : e));
    }
}

function makeImage(width, height) {
    return {
        getWidth: function () { return width; },
        getHeight: function () { return height; }
    };
}

function makeRuntime(options) {
    let opts = options || {};
    let state = {
        logs: [],
        events: [],
        inputCalls: [],
        sleepCalls: [],
        ocrCreateCalls: 0,
        ocrReleaseCalls: 0,
        cropRecycleCalls: 0,
        packageCalls: 0,
        result: null,
        shotCounter: 0
    };

    let packageSequence = opts.packageSequence || ["com.ninestudio.qycs.cn"];
    let inputResult = opts.inputResult !== undefined ? opts.inputResult : true;
    let inputThrow = opts.inputThrow || null;
    let findOverride = opts.findOverride || null;
    let screenshotSize = opts.screenshotSize || [720, 1280];
    let ocrTextByRegion = opts.ocrTextByRegion || null;
    let ocrBoundsByRegion = opts.ocrBoundsByRegion || null;
    let ocrThrowRegion = opts.ocrThrowRegion || null;
    let cropRecycleThrow = opts.cropRecycleThrow === true;
    let sessionReleaseThrow = opts.sessionReleaseThrow === true;
    let freePostTexts = opts.freePostTexts || ["收到了奖励", "71.28A"];
    let extraPostTexts = opts.extraPostTexts || ["|额外奖励", "1.28A", "免费"];

    let defaultOcrTexts = {
        "260,890,200,76": ["进入游戏"],
        "100,850,250,120": ["获得额外奖励"],
        "280,820,160,90": ["免费"],
        "70,280,580,700": extraPostTexts,
        "0,150,720,1080": freePostTexts
    };

    let defaultOcrBounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        "100,850,250,120": [[137, 897, 313, 930]],
        "280,820,160,90": [[324, 851, 396, 879]]
    };

    let textsMap = ocrTextByRegion || defaultOcrTexts;
    let boundsMap = ocrBoundsByRegion || defaultOcrBounds;

    let fakeImage = makeImage(screenshotSize[0], screenshotSize[1]);

    let mockImageTools = {
        ensureScreenCapture: function () { return true; },
        captureScreenOnce: function () {
            state.shotCounter++;
            return fakeImage;
        }
    };

    let mockButtonTools = {
        find: function (img, buttonName) {
            state.events.push("find:" + buttonName);
            if (findOverride != null) {
                return findOverride(buttonName);
            }
            if (buttonName === "进入游戏") {
                return { found: true, clicked: false, x: 357, y: 928, point: null };
            }
            if (buttonName === "获得额外奖励") {
                return { found: true, clicked: false, x: 229, y: 922, point: null };
            }
            if (buttonName === "免费") {
                return { found: true, clicked: false, x: 358, y: 869, point: null };
            }
            return { found: false, clicked: false, x: null, y: null, point: null };
        },
        click: function () {
            state.events.push("UNEXPECTED_buttonTools_click");
            throw new Error("buttonTools.click 不应被调用");
        }
    };

    let mockOcrTools = {
        create: function () {
            state.ocrCreateCalls++;
            state.events.push("ocrCreate");
            let released = false;
            return {
                detect: function (crop) {
                    let key = crop.region.join(",");
                    state.events.push("ocrDetect:" + key);
                    if (ocrThrowRegion === key) {
                        throw new Error("mock OCR detect failure");
                    }
                    let texts = textsMap[key];
                    if (texts == null) {
                        return [];
                    }
                    let boundsList = boundsMap[key] || [];
                    let out = [];
                    for (let i = 0; i < texts.length; i++) {
                        let sb = boundsList[i] || null;
                        let lb = null;
                        if (sb != null) {
                            lb = {
                                left: sb[0] - crop.region[0],
                                top: sb[1] - crop.region[1],
                                right: sb[2] - crop.region[0],
                                bottom: sb[3] - crop.region[1]
                            };
                        } else {
                            lb = { left: 0, top: 0, right: 10, bottom: 10 };
                        }
                        out.push({ text: texts[i], bounds: lb });
                    }
                    return out;
                },
                release: function () {
                    state.ocrReleaseCalls++;
                    state.events.push("ocrRelease");
                    if (sessionReleaseThrow) {
                        throw new Error("mock OCR release failure");
                    }
                }
            };
        }
    };

    let mockInputTools = function (x, y) {
        state.inputCalls.push([x, y]);
        state.events.push("input:" + x + "," + y);
        if (inputThrow != null) {
            throw inputThrow;
        }
        return inputResult;
    };

    let mockLaunch = function () {
        return { success: true, waitMs: 0, packageName: "com.ninestudio.qycs.cn" };
    };

    function mockImagesClip(img, x, y, w, h) {
        state.events.push("clip:" + x + "," + y + "," + w + "," + h);
        return {
            region: [x, y, w, h],
            recycle: function () {
                state.cropRecycleCalls++;
                state.events.push("cropRecycle");
                if (cropRecycleThrow) {
                    throw new Error("mock crop recycle failure");
                }
            }
        };
    }

    let javaStub = {
        lang: {
            String: function (s) { this.value = String(s); }
        },
        nio: {
            file: {
                Files: {
                    write: function () {}
                },
                Paths: {
                    get: function (p) { return p; }
                }
            }
        }
    };

    let sandbox = {
        log: function (msg) {
            state.logs.push(String(msg));
            let prefix = "[MAIN] FLOW_RESULT: ";
            let text = String(msg);
            if (text.indexOf(prefix) === 0) {
                try {
                    state.result = JSON.parse(text.substring(prefix.length));
                } catch (e) {
                    state.result = null;
                }
            }
        },
        sleep: function (ms) { state.sleepCalls.push(ms); },
        currentPackage: function () {
            let idx = state.packageCalls;
            state.packageCalls++;
            let val = packageSequence[Math.min(idx, packageSequence.length - 1)];
            state.events.push("package:" + val);
            return val;
        },
        images: {
            save: function () { return true; },
            pixel: function () { return 0; },
            clip: mockImagesClip
        },
        java: javaStub
    };

    let context = vm.createContext(sandbox);
    let coreModule = { exports: {} };
    sandbox.module = coreModule;
    vm.runInContext(flowCoreSource, context, { filename: "flow-core.js" });
    let realFlowCore = coreModule.exports;
    sandbox.module = undefined;

    sandbox.require = function (name) {
        if (name === "image.js") return mockImageTools;
        if (name === "button.js") return mockButtonTools;
        if (name === "ocr.js") return mockOcrTools;
        if (name === "input.js") return mockInputTools;
        if (name === "app.js") return mockLaunch;
        if (name === "flow-core.js") return realFlowCore;
        throw new Error("unexpected require: " + name);
    };

    vm.runInContext(mainSource, context, { filename: "main.js" });

    let status = null;
    for (let i = state.logs.length - 1; i >= 0; i--) {
        let m = /^\[MAIN\] STATUS: (.+)$/.exec(state.logs[i]);
        if (m) {
            status = m[1];
            break;
        }
    }

    return {
        state: state,
        status: status
    };
}

test("静态唯一输入点：全部生产代码只有一处 inputTools 调用，且不存在 buttonTools.click", function () {
    let productionSource = mainSource + "\n" + flowCoreSource + "\n" + resumeSource;
    let inputMatches = productionSource.match(/inputTools\s*\(/g) || [];
    assert(inputMatches.length === 1, "全部生产代码 inputTools 调用点数量应为 1，实际 " + inputMatches.length);
    assert(productionSource.indexOf("buttonTools.click") < 0, "生产代码不应出现 buttonTools.click");
});

test("正向全流程：三次点击各一次，OCR 与资源释放全部通过，业务状态确认成功", function () {
    let rt = makeRuntime();
    assert(rt.status === "FLOW_SUCCESS", "状态应为 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 3, "inputTools 应调用 3 次，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.enterClickCount === 1, "enterClickCount 应为 1");
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.result.counts.freeClickCount === 1, "freeClickCount 应为 1");
    assert(rt.state.result.counts.inputToolsCallCount === 3, "inputToolsCallCount 应为 3");
    assert(rt.state.ocrCreateCalls === 5, "OCR 会话应创建 5 次（3 次门禁 + 2 次观察），实际 " + rt.state.ocrCreateCalls);
    assert(rt.state.ocrReleaseCalls === 5, "OCR 会话应释放 5 次，实际 " + rt.state.ocrReleaseCalls);
    assert(rt.state.cropRecycleCalls === 5, "裁剪图应回收 5 次，实际 " + rt.state.cropRecycleCalls);
    assert(rt.state.result.businessState.extraPopupConfirmed === true, "额外奖励弹窗应确认成功");
    assert(rt.state.result.businessState.freePostRewardConfirmed === true, "免费后奖励应确认成功");
    assert(rt.state.result.businessState.requiresManualReview === false, "不应标记人工复核");

    let firstInputIndex = rt.state.events.indexOf("input:357,928");
    let firstReleaseIndex = rt.state.events.indexOf("ocrRelease");
    assert(firstReleaseIndex >= 0 && firstReleaseIndex < firstInputIndex, "首次点击前必须先释放 OCR 会话");
});

test("OCR 已知单一别名：获得额外奖动 允许通过", function () {
    let rt = makeRuntime({
        ocrTextByRegion: {
            "260,890,200,76": ["进入游戏"],
            "100,850,250,120": ["获得额外奖动"],
            "280,820,160,90": ["免费"],
            "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
            "0,150,720,1080": ["收到了奖励", "71.28A"]
        }
    });
    assert(rt.status === "FLOW_SUCCESS", "别名应允许通过，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 3, "应完成 3 次点击");
});

test("OCR 文字不匹配：门禁阻止点击，不调用 inputTools", function () {
    let rt = makeRuntime({
        ocrTextByRegion: {
            "260,890,200,76": ["错误文字"],
            "100,850,250,120": ["获得额外奖励"],
            "280,820,160,90": ["免费"],
            "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
            "0,150,720,1080": ["收到了奖励", "71.28A"]
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应为 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "inputTools 不应被调用，实际 " + rt.state.inputCalls.length);
});

test("OCR 多条命中：门禁阻止点击", function () {
    let rt = makeRuntime({
        ocrTextByRegion: {
            "260,890,200,76": ["进入游戏", "进入游戏"],
            "100,850,250,120": ["获得额外奖励"],
            "280,820,160,90": ["免费"],
            "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
            "0,150,720,1080": ["收到了奖励", "71.28A"]
        },
        ocrBoundsByRegion: {
            "260,890,200,76": [[294, 908, 426, 945], [300, 910, 420, 940]],
            "100,850,250,120": [[137, 897, 313, 930]],
            "280,820,160,90": [[324, 851, 396, 879]]
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "多命中应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "多命中不应点击");
});

test("OCR 文字框越界：门禁阻止点击", function () {
    let rt = makeRuntime({
        ocrBoundsByRegion: {
            "260,890,200,76": [[100, 908, 426, 945]],
            "100,850,250,120": [[137, 897, 313, 930]],
            "280,820,160,90": [[324, 851, 396, 879]]
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "文字框越界应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "文字框越界不应点击");
});

test("找色坐标越界：门禁阻止点击", function () {
    let rt = makeRuntime({
        findOverride: function (name) {
            if (name === "进入游戏") return { found: true, clicked: false, x: 10, y: 10, point: null };
            return { found: true, clicked: false, x: 360, y: 869, point: null };
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "坐标越界应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "坐标越界不应点击");
});

test("找色返回 clicked=true：非只读结果立即阻断", function () {
    let rt = makeRuntime({
        findOverride: function (name) {
            if (name === "进入游戏") return { found: true, clicked: true, x: 357, y: 928, point: null };
            return { found: true, clicked: false, x: 360, y: 869, point: null };
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "clicked=true 应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应点击");
});

test("截图尺寸不是 720x1280：门禁阻止点击", function () {
    let rt = makeRuntime({ screenshotSize: [1080, 1920] });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "尺寸不符应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "尺寸不符不应点击");
});

test("首次点击前包名不符：0 次 inputTools", function () {
    let rt = makeRuntime({
        packageSequence: ["com.ninestudio.qycs.cn", "com.other.app"]
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "包名不符应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "包名不符不应点击，实际 " + rt.state.inputCalls.length);
});

test("免费点击前包名不符：只发生前两次点击，免费点击被门禁阻断", function () {
    let rt = makeRuntime({
        packageSequence: [
            "com.ninestudio.qycs.cn",
            "com.ninestudio.qycs.cn",
            "com.ninestudio.qycs.cn",
            "com.other.app"
        ]
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "包名不符应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 2, "只应发生进入游戏+获得额外奖励两次点击，实际 " + rt.state.inputCalls.length);
});

test("OCR 采集异常：不点击", function () {
    let rt = makeRuntime({ ocrThrowRegion: "260,890,200,76" });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "OCR 异常应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "OCR 异常不应点击");
});

test("OCR 裁剪图回收异常：不点击", function () {
    let rt = makeRuntime({ cropRecycleThrow: true });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "回收异常应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "回收异常不应点击");
});

test("OCR 会话释放异常：不点击", function () {
    let rt = makeRuntime({ sessionReleaseThrow: true });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "释放异常应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "释放异常不应点击");
});

test("inputTools 返回 false：不重试、不补点，仅调用一次", function () {
    let rt = makeRuntime({ inputResult: false });
    assert(rt.status === "ENTER_CLICK_FAILED", "状态应为 ENTER_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "inputTools 只能调用 1 次，实际 " + rt.state.inputCalls.length);
});

test("inputTools 抛异常：不重试、不换 API，仅调用一次", function () {
    let rt = makeRuntime({ inputThrow: new Error("mock input failure") });
    assert(rt.status === "ENTER_CLICK_FAILED", "状态应为 ENTER_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "inputTools 只能调用 1 次，实际 " + rt.state.inputCalls.length);
});

test("免费点击后 OCR 未确认奖励：标记人工复核，不谎报 FLOW_SUCCESS", function () {
    let rt = makeRuntime({ freePostTexts: ["71.28A"] });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "应标记人工复核，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 3, "三次点击仍应完成");
    assert(rt.state.result.businessState.requiresManualReview === true, "requiresManualReview 应为 true");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "freePostRewardConfirmed 应为 false");
});

test("额外奖励点击后弹窗 OCR 未确认：不继续点击免费", function () {
    let rt = makeRuntime({ extraPostTexts: ["1.28A"] });
    assert(rt.status === "EXTRA_REWARD_POPUP_UNCONFIRMED", "应停止并返回未确认，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 2, "只应点击进入游戏和获得额外奖励，实际 " + rt.state.inputCalls.length);
});

console.log("SUMMARY: " + passCount + " PASS / " + failCount + " FAIL");
process.exit(failCount === 0 ? 0 : 1);
