/**
 * tests/phase-3.4.71-resume-g2-g3.js
 * Phase 3.4.71 安全续测入口（flow-core.js + resume.js + main.js）离线回归
 * 仅 Node vm + mock，不连接设备，不执行任何真实游戏输入。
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

let TARGET = "com.ninestudio.qycs.cn";
let EXTRA_KEY = "100,850,250,120";
let FREE_KEY = "280,820,160,90";

function makeRuntime(options) {
    let opts = options || {};
    let mode = opts.mode || "resume";
    let state = {
        logs: [],
        events: [],
        requireNames: [],
        inputCalls: [],
        inputCallsDetailed: [],
        sleeps: [],
        saves: [],
        findRecords: [],
        findCounts: {},
        ocrCreateCalls: 0,
        ocrReleaseCalls: 0,
        cropRecycleCalls: 0,
        packageCalls: 0,
        permissionQueries: 0,
        ensureScreenCaptureCalls: 0,
        launchCalls: 0,
        shotCounter: 0,
        result: null
    };

    let packageSequence = opts.packageSequence || [TARGET];
    let screenshotSize = opts.screenshotSize || [720, 1280];
    let findHandler = opts.findHandler || null;
    let sessionReleaseThrowOnCall = opts.sessionReleaseThrowOnCall || -1;
    let inputResult = opts.inputResult !== undefined ? opts.inputResult : true;
    let inputResults = opts.inputResults || null;
    let inputThrow = opts.inputThrow || null;

    let defaultTexts = {
        "260,890,200,76": ["进入游戏"],
        [EXTRA_KEY]: ["获得额外奖励"],
        [FREE_KEY]: ["免费"],
        "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
        "0,150,720,1080": ["收到了奖励", "71.28A"]
    };
    let defaultBounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[137, 897, 313, 930]],
        [FREE_KEY]: [[324, 851, 396, 879]]
    };
    let textsMap = opts.ocrTextByRegion || defaultTexts;
    let boundsMap = opts.ocrBoundsByRegion || defaultBounds;
    if (opts.extraPostTexts != null) {
        textsMap["70,280,580,700"] = opts.extraPostTexts;
    }
    if (opts.freePostTexts != null) {
        textsMap["0,150,720,1080"] = opts.freePostTexts;
    }

    let mockImageTools = {
        ensureScreenCapture: function () {
            state.ensureScreenCaptureCalls++;
            state.events.push("ensureScreenCapture");
            return true;
        },
        captureScreenOnce: function () {
            state.shotCounter++;
            let id = state.shotCounter;
            state.events.push("capture:" + id);
            return {
                id: id,
                getWidth: function () { return screenshotSize[0]; },
                getHeight: function () { return screenshotSize[1]; }
            };
        }
    };

    let mockButtonTools = {
        find: function (img, buttonName) {
            let nth = (state.findCounts[buttonName] || 0) + 1;
            state.findCounts[buttonName] = nth;
            let rec = {
                button: buttonName,
                nth: nth,
                imgId: img && img.id !== undefined ? img.id : null,
                inputCallsBefore: state.inputCalls.length
            };
            state.findRecords.push(rec);
            state.events.push("find:" + buttonName + ":" + nth + "@" + rec.imgId);
            if (findHandler != null) {
                return findHandler(buttonName, nth, img, state);
            }
            if (buttonName === "进入游戏") {
                return { found: true, clicked: false, x: 357, y: 928, point: null };
            }
            if (buttonName === "获得额外奖励") {
                return { found: true, clicked: false, x: 231, y: 917, point: null };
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
            let myCall = state.ocrCreateCalls;
            state.events.push("ocrCreate:" + myCall);
            return {
                detect: function (crop) {
                    let key = crop.region.join(",");
                    state.events.push("ocrDetect:" + myCall + ":" + key);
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
                    state.events.push("ocrRelease:" + myCall);
                    if (myCall === sessionReleaseThrowOnCall) {
                        throw new Error("mock OCR release failure on call " + myCall);
                    }
                }
            };
        }
    };

    let mockInputTools = function (x, y) {
        let idx = state.inputCalls.length;
        state.inputCalls.push([x, y]);
        state.events.push("input:" + x + "," + y + "#" + state.inputCalls.length);
        if (inputThrow != null && inputThrow.atIndex === undefined) {
            throw inputThrow.error;
        }
        if (inputThrow != null && inputThrow.atIndex === idx) {
            throw inputThrow.error;
        }
        if (inputResults != null) {
            return inputResults[Math.min(idx, inputResults.length - 1)];
        }
        return inputResult;
    };

    let mockLaunch = function () {
        state.launchCalls++;
        state.events.push("launchGame");
        return { success: true, waitMs: 0, packageName: TARGET };
    };

    function mockImagesClip(img, x, y, w, h) {
        state.events.push("clip:" + x + "," + y + "," + w + "," + h);
        return {
            region: [x, y, w, h],
            recycle: function () {
                state.cropRecycleCalls++;
                state.events.push("cropRecycle");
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
            let text = String(msg);
            let flowPrefix = "[MAIN] FLOW_RESULT: ";
            let resumePrefix = "[RESUME] FLOW_RESULT: ";
            let payload = null;
            if (text.indexOf(flowPrefix) === 0) {
                payload = text.substring(flowPrefix.length);
            } else if (text.indexOf(resumePrefix) === 0) {
                payload = text.substring(resumePrefix.length);
            }
            if (payload != null) {
                try {
                    state.result = JSON.parse(payload);
                } catch (eParse) {
                    state.result = null;
                }
            }
        },
        sleep: function (ms) {
            state.sleeps.push(ms);
            state.events.push("sleep:" + ms);
        },
        currentPackage: function () {
            let idx = state.packageCalls;
            state.packageCalls++;
            let val = packageSequence[Math.min(idx, packageSequence.length - 1)];
            state.events.push("package:" + val);
            return val;
        },
        images: {
            save: function (img, pathOrLabel) {
                let id = img && img.id !== undefined ? img.id : null;
                let parts = String(pathOrLabel).split("/");
                let label = parts[parts.length - 1].replace(/\.png$/, "");
                state.saves.push({ label: label, imgId: id });
                state.events.push("save:" + label + "@" + id);
                return true;
            },
            pixel: function () { return 0; },
            clip: mockImagesClip
        },
        java: javaStub
    };

    if (opts.screenCaptureApiMissing === true) {
        sandbox.$images = undefined;
    } else if (opts.screenCaptureThrows === true) {
        sandbox.$images = {
            getScreenCaptureOptions: function () {
                state.permissionQueries++;
                throw new Error("mock permission query failure");
            }
        };
    } else if (opts.screenCaptureInvalid === true) {
        sandbox.$images = {
            getScreenCaptureOptions: function () {
                state.permissionQueries++;
                return "INVALID";
            }
        };
    } else if (mode === "resume") {
        let defaultOptions = { width: 720, height: 1280, type: "mock" };
        let optionsToReturn = opts.screenCaptureOptions !== undefined ? opts.screenCaptureOptions : defaultOptions;
        sandbox.$images = {
            getScreenCaptureOptions: function () {
                state.permissionQueries++;
                state.events.push("getScreenCaptureOptions");
                return optionsToReturn;
            }
        };
    }

    let context = vm.createContext(sandbox);
    let coreModule = { exports: {} };
    sandbox.module = coreModule;
    vm.runInContext(flowCoreSource, context, { filename: "flow-core.js" });
    let realFlowCore = coreModule.exports;
    sandbox.module = undefined;

    sandbox.require = function (name) {
        state.requireNames.push(name);
        if (name === "image.js") return mockImageTools;
        if (name === "button.js") return mockButtonTools;
        if (name === "ocr.js") return mockOcrTools;
        if (name === "input.js") return mockInputTools;
        if (name === "app.js") return mockLaunch;
        if (name === "flow-core.js") return realFlowCore;
        throw new Error("unexpected require: " + name);
    };

    let entryFilename = mode === "resume" ? "resume.js" : "main.js";
    let entrySource = mode === "resume" ? resumeSource : mainSource;
    vm.runInContext(entrySource, context, { filename: entryFilename });

    let status = null;
    let statusRegex = /^\[(MAIN|RESUME)\] STATUS: (.+)$/;
    for (let i = state.logs.length - 1; i >= 0; i--) {
        let m = statusRegex.exec(state.logs[i]);
        if (m) {
            status = m[2];
            break;
        }
    }

    return { state: state, status: status };
}

function countSleepsOf(state, ms) {
    let count = 0;
    for (let i = 0; i < state.sleeps.length; i++) {
        if (state.sleeps[i] === ms) {
            count++;
        }
    }
    return count;
}

function extraFindRecords(state) {
    return state.findRecords.filter(function (r) { return r.button === "获得额外奖励"; });
}

function makeTexts(extraText, freeText, extraPost, freePost) {
    return {
        "260,890,200,76": ["进入游戏"],
        [EXTRA_KEY]: [extraText || "获得额外奖励"],
        [FREE_KEY]: [freeText || "免费"],
        "70,280,580,700": extraPost || ["|额外奖励", "1.28A", "免费"],
        "0,150,720,1080": freePost || ["收到了奖励", "71.28A"]
    };
}

test("静态：全部生产代码只有一处 inputTools 调用入口且不存在 buttonTools.click，resume 不引用 app/auto", function () {
    let productionSource = mainSource + "\n" + flowCoreSource + "\n" + resumeSource;
    let inputMatches = productionSource.match(/inputTools\s*\(/g) || [];
    assert(inputMatches.length === 1, "全部生产代码 inputTools 调用点应为 1，实际 " + inputMatches.length);
    assert(productionSource.indexOf("buttonTools.click") < 0, "生产代码不应出现 buttonTools.click");
    assert(resumeSource.indexOf("require(\"app.js\")") < 0, "resume.js 不应 require app.js");
    assert(resumeSource.indexOf("require(\"auto.js\")") < 0, "resume.js 不应 require auto.js");
    assert(resumeSource.indexOf("ensureScreenCapture") < 0, "resume.js 不应调用 ensureScreenCapture");
});

test("完整流程 main.js 仍执行 G1→G2→G3，共享核心后行为保持 FLOW_SUCCESS", function () {
    let rt = makeRuntime({ mode: "main" });
    assert(rt.status === "FLOW_SUCCESS", "完整流程应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.launchCalls === 1, "完整流程应调用 launchGame 1 次");
    assert(rt.state.ensureScreenCaptureCalls === 1, "完整流程应调用 ensureScreenCapture 1 次");
    assert((rt.state.findCounts["进入游戏"] || 0) >= 1, "完整流程应查找进入游戏");
    assert(rt.state.inputCalls.length === 3, "完整流程应 3 次输入，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.enterClickCount === 1, "enterClickCount 应为 1");
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.result.counts.freeClickCount === 1, "freeClickCount 应为 1");
    assert(rt.state.result.counts.inputToolsCallCount === 3, "inputToolsCallCount 应为 3");
});

test("续测 resume.js：不调用 launchGame/ensureScreenCapture/G1，仅 G2→G3 各一次并 FLOW_SUCCESS", function () {
    let rt = makeRuntime({ mode: "resume" });
    assert(rt.status === "FLOW_SUCCESS", "续测应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.launchCalls === 0, "续测不得调用 launchGame，实际 " + rt.state.launchCalls);
    assert(rt.state.ensureScreenCaptureCalls === 0, "续测不得调用 ensureScreenCapture，实际 " + rt.state.ensureScreenCaptureCalls);
    assert(rt.state.requireNames.indexOf("app.js") < 0, "续测不得 require app.js");
    assert(rt.state.requireNames.indexOf("auto.js") < 0, "续测不得 require auto.js");
    assert((rt.state.findCounts["进入游戏"] || 0) === 0, "续测不得查找进入游戏");
    assert(rt.state.result.counts.enterClickCount === 0, "续测 enterClickCount 必须为 0");
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.result.counts.freeClickCount === 1, "freeClickCount 应为 1");
    assert(rt.state.result.counts.inputToolsCallCount === 2, "inputToolsCallCount 应为 2");
    assert(rt.state.inputCalls.length === 2, "续测应只有 2 次输入，实际 " + rt.state.inputCalls.length);
    assert(rt.state.inputCalls[0][0] === 231 && rt.state.inputCalls[0][1] === 917, "第 1 次输入应为获得额外奖励 (231,917)");
    assert(rt.state.inputCalls[1][0] === 358 && rt.state.inputCalls[1][1] === 869, "第 2 次输入应为免费 (358,869)");
    assert(rt.state.result.gates[0].button === "获得额外奖励" && rt.state.result.gates[1].button === "免费", "门禁记录应依次为获得额外奖励、免费");
    assert(rt.state.result.businessState.extraPopupConfirmed === true, "应确认额外奖励弹窗");
    assert(rt.state.result.businessState.freePostRewardConfirmed === true, "应确认收到了奖励");
    assert(rt.state.result.businessState.requiresManualReview === false, "不应标记人工复核");
    assert(rt.state.permissionQueries === 1, "应只读查询截图权限 1 次");
    assert(countSleepsOf(rt.state, 1000) === 0, "续测不得执行 G2 30 秒等待或其它 1000ms 轮询 sleep");
    assert(countSleepsOf(rt.state, 2000) === 2, "续测应只有 G2/G3 点击后各 1 次 sleep(2000)");
    assert(rt.state.shotCounter === 4, "应 4 次新鲜截图（G2 查找、G2 点击后、G3 查找、G3 点击后），实际 " + rt.state.shotCounter);
    assert(rt.state.events.indexOf("UNEXPECTED_buttonTools_click") < 0, "不得调用 buttonTools.click");
    assert(rt.state.result.entry === "resume", "结果 entry 应为 resume");
});

let resumeAllowedTexts = ["获得额外奖励", "获得额外奖动", "获得颜外奖励"];
for (let i = 0; i < resumeAllowedTexts.length; i++) {
    let t = resumeAllowedTexts[i];
    test("续测 G2 OCR 精确允许文本「" + t + "」：双重确认后通过并完成 G2→G3", function () {
        let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts(t) });
        assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
        assert(rt.state.inputCalls.length === 2, "应 2 次输入");
        assert(rt.state.result.gates[0].ocrText === t, "G2 门禁记录 OCR 应为 " + t);
    });
}

let resumeBlockedTexts = ["获得额外奖励啊", "额外奖励", "获得颜外奖", "获得额外奖利"];
for (let j = 0; j < resumeBlockedTexts.length; j++) {
    let bt = resumeBlockedTexts[j];
    test("续测 G2 OCR 其他近似文本「" + bt + "」：阻断，0 输入", function () {
        let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts(bt) });
        assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
        assert(rt.state.inputCalls.length === 0, "不应有任何输入，实际 " + rt.state.inputCalls.length);
        assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
        assert(rt.state.result.counts.clicksBlockedByGate === 1, "clicksBlockedByGate 应为 1");
    });
}

test("续测 G2 OCR 文字框越界：阻断，0 输入", function () {
    let bounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[300, 897, 340, 930]],
        [FREE_KEY]: [[324, 851, 396, 879]]
    };
    let rt = makeRuntime({ mode: "resume", ocrBoundsByRegion: bounds });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
});

test("续测 G2 找色未命中：只查 1 次不等待立即停止，0 输入", function () {
    let rt = makeRuntime({
        mode: "resume",
        findHandler: function (name, nth) {
            if (name === "获得额外奖励") return { found: false, clicked: false, x: null, y: null, point: null };
            return { found: true, clicked: false, x: 358, y: 869, point: null };
        }
    });
    assert(rt.status === "EXTRA_REWARD_NOT_FOUND", "应 EXTRA_REWARD_NOT_FOUND，实际 " + rt.status);
    assert(extraFindRecords(rt.state).length === 1, "续测 find 未命中时不得等待重试，实际 find 次数 " + extraFindRecords(rt.state).length);
    assert(countSleepsOf(rt.state, 1000) === 0, "不得出现 1000ms 等待");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    let saves = rt.state.saves.filter(function (s) { return s.label === "extra-reward-not-found"; });
    assert(saves.length === 1, "应保存 extra-reward-not-found 一张");
});

test("续测 G2 门禁复核找色未命中：阻断，0 输入", function () {
    let rt = makeRuntime({
        mode: "resume",
        findHandler: function (name, nth) {
            if (name === "获得额外奖励") {
                if (nth === 1) return { found: true, clicked: false, x: 231, y: 917, point: null };
                return { found: false, clicked: false, x: null, y: null, point: null };
            }
            return { found: true, clicked: false, x: 358, y: 869, point: null };
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
});

test("续测前台包名错误：PACKAGE_MISMATCH，0 输入，不查询截图后继续", function () {
    let rt = makeRuntime({ mode: "resume", packageSequence: ["com.other.app"] });
    assert(rt.status === "PACKAGE_MISMATCH", "应 PACKAGE_MISMATCH，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.shotCounter === 0, "包名错误应在截图前停止");
    assert(rt.state.permissionQueries === 1, "应已做只读权限检查");
});

test("续测截图权限未授权：只读检查拒绝并停止，不发起授权、不截图、0 输入", function () {
    let rt = makeRuntime({ mode: "resume", screenCaptureOptions: null });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.permissionQueries === 1, "应只读查询 1 次");
    assert(rt.state.ensureScreenCaptureCalls === 0, "不得调用 ensureScreenCapture/auto.js");
    assert(rt.state.shotCounter === 0, "不得截图");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.packageCalls === 0, "权限失败应在包名/截图前停止");
});

test("续测截图权限 API 缺失：fail-closed，不发起授权、0 输入", function () {
    let rt = makeRuntime({ mode: "resume", screenCaptureApiMissing: true });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.ensureScreenCaptureCalls === 0, "不得调用 ensureScreenCapture");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
});

test("续测截图权限查询异常：fail-closed，不发起授权、0 输入", function () {
    let rt = makeRuntime({ mode: "resume", screenCaptureThrows: true });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.permissionQueries === 1, "应记录一次查询异常");
    assert(rt.state.ensureScreenCaptureCalls === 0, "不得调用 ensureScreenCapture");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
});

test("续测截图权限 API 返回非法类型：fail-closed，不发起授权、0 输入", function () {
    let rt = makeRuntime({ mode: "resume", screenCaptureInvalid: true });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.ensureScreenCaptureCalls === 0, "不得调用 ensureScreenCapture");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
});

test("续测 G2 OCR 资源释放失败：阻断，0 输入", function () {
    let rt = makeRuntime({ mode: "resume", sessionReleaseThrowOnCall: 1 });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.counts.clicksBlockedByGate === 1, "clicksBlockedByGate 应为 1");
});

test("续测 G2 点击失败：不重试、不补点，仅 1 次输入", function () {
    let rt = makeRuntime({ mode: "resume", inputResults: [false] });
    assert(rt.status === "EXTRA_REWARD_CLICK_FAILED", "应 EXTRA_REWARD_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不得重试或补点，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1（只尝试一次）");
    assert(rt.state.result.counts.freeClickCount === 0, "freeClickCount 应为 0");
    assert((rt.state.findCounts["免费"] || 0) === 0, "G2 失败后不得继续 G3");
});

test("续测 G2 点击抛异常：不重试、不换 API，仅 1 次输入", function () {
    let rt = makeRuntime({ mode: "resume", inputThrow: { atIndex: 0, error: new Error("mock G2 input throw") } });
    assert(rt.status === "EXTRA_REWARD_CLICK_FAILED", "应 EXTRA_REWARD_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不得重试或补点，实际 " + rt.state.inputCalls.length);
});

test("续测 G3 点击失败：不重试、不补点，总输入 2 次", function () {
    let rt = makeRuntime({ mode: "resume", inputResults: [true, false] });
    assert(rt.status === "FREE_CLICK_FAILED", "应 FREE_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 2, "应仅额外奖励+免费各尝试 1 次，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.result.counts.freeClickCount === 1, "freeClickCount 应为 1");
});

test("续测 G2 后弹窗未确认：不继续 G3，免费点击 0 次", function () {
    let rt = makeRuntime({ mode: "resume", extraPostTexts: ["1.28A"] });
    assert(rt.status === "EXTRA_REWARD_POPUP_UNCONFIRMED", "应 EXTRA_REWARD_POPUP_UNCONFIRMED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "只应发生 G2 1 次输入，实际 " + rt.state.inputCalls.length);
    assert((rt.state.findCounts["免费"] || 0) === 0, "弹窗未确认后不得查找免费");
    assert(rt.state.result.counts.freeClickCount === 0, "freeClickCount 应为 0");
    assert(rt.state.result.businessState.extraPopupConfirmed === false, "extraPopupConfirmed 应为 false");
});

test("续测 G3 后奖励未确认：不能报告 FLOW_SUCCESS，标记人工复核且不补点", function () {
    let rt = makeRuntime({ mode: "resume", freePostTexts: ["71.28A"] });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "应人工复核状态，实际 " + rt.status);
    assert(rt.status !== "FLOW_SUCCESS", "未确认奖励不得报告 FLOW_SUCCESS");
    assert(rt.state.inputCalls.length === 2, "不得为获得成功而补点，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "freePostRewardConfirmed 应为 false");
    assert(rt.state.result.businessState.requiresManualReview === true, "requiresManualReview 应为 true");
    assert(rt.state.result.counts.inputToolsCallCount === 2, "inputToolsCallCount 应为 2");
});

test("续测 G2 点击后 2 秒截图/OCR 顺序与门禁记录完整", function () {
    let rt = makeRuntime({ mode: "resume" });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS");
    let labels = [];
    for (let i = 0; i < rt.state.saves.length; i++) {
        labels.push(rt.state.saves[i].label);
    }
    assert(labels.join(",") === "extra-reward-before,extra-reward-after-2s,free-before,free-after-2s", "截图顺序应为 G2前/G2后/G3前/G3后，实际 " + labels.join(","));
    let events = rt.state.events;
    let idxExtraInput = events.indexOf("input:231,917#1");
    let idxFreeInput = events.indexOf("input:358,869#2");
    let idxExtraGateOcr = events.indexOf("ocrDetect:1:" + EXTRA_KEY);
    let idxExtraPostOcr = events.indexOf("ocrDetect:2:70,280,580,700");
    let idxFreeGateOcr = events.indexOf("ocrDetect:3:" + FREE_KEY);
    let idxFreePostOcr = events.indexOf("ocrDetect:4:0,150,720,1080");
    assert(idxExtraGateOcr >= 0 && idxExtraGateOcr < idxExtraInput, "G2 点击前必须先完成 OCR 门禁识别");
    assert(idxExtraInput >= 0 && idxExtraPostOcr > idxExtraInput, "G2 点击后必须 2 秒截图再 OCR 确认弹窗");
    assert(idxExtraPostOcr < idxFreeGateOcr && idxFreeGateOcr < idxFreeInput, "G2 弹窗确认后才可进入 G3 并先 OCR 门禁");
    assert(idxFreeInput >= 0 && idxFreePostOcr > idxFreeInput, "G3 点击后必须 2 秒截图再 OCR 确认收到了奖励");
    assert(events.indexOf("save:extra-reward-before@1") >= 0, "G2 点击前截图应来自 G2 查找那张新鲜截图");
    assert(events.indexOf("save:extra-reward-after-2s@2") >= 0, "G2 点击后 2 秒截图应为新截图 #2");
    assert(events.indexOf("save:free-before@3") >= 0, "G3 点击前截图应来自 G3 查找那张新鲜截图");
    assert(events.indexOf("save:free-after-2s@4") >= 0, "G3 点击后 2 秒截图应为新截图 #4");
});

test("续测截图尺寸异常：立即阻断，0 输入", function () {
    let rt = makeRuntime({ mode: "resume", screenshotSize: [1080, 1920] });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "尺寸异常应阻断为 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.counts.clicksBlockedByGate === 1, "clicksBlockedByGate 应为 1");
    assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
});

console.log("SUMMARY: " + passCount + " PASS / " + failCount + " FAIL");
process.exit(failCount === 0 ? 0 : 1);
