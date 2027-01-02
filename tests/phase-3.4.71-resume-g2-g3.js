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
        freePostOcrCalls: 0,
        packageCalls: 0,
        ensureScreenCaptureCalls: 0,
        autoAuthCalls: 0,
        launchCalls: 0,
        shotCounter: 0,
        result: null
    };

    // 离线虚拟时钟：sleep / 可选 OCR 延迟会推进它，避免测试真的等待 30 秒。
    let RealDate = Date;
    let fakeNowMs = opts.initialNowMs !== undefined ? opts.initialNowMs : 1760000000000;
    function MockDate() {
        let args = Array.prototype.slice.call(arguments);
        if (!(this instanceof MockDate)) {
            return new RealDate(fakeNowMs).toString();
        }
        if (args.length === 0) {
            return new RealDate(fakeNowMs);
        }
        return new (Function.prototype.bind.apply(RealDate, [null].concat(args)))();
    }
    MockDate.now = function () { return fakeNowMs; };
    MockDate.parse = RealDate.parse;
    MockDate.UTC = RealDate.UTC;
    MockDate.prototype = RealDate.prototype;
    state.getNowMs = function () { return fakeNowMs; };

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

            if (opts.ensureThrows === true) {
                throw new Error("mock ensureScreenCapture exception");
            }

            if (opts.ensureBehavior === "not_granted_fail") {
                return false;
            }

            if (opts.ensureBehavior === "auto_fail") {
                state.autoAuthCalls++;
                state.events.push("autoAuthScreenCaptureDialog");
                return false;
            }

            if (opts.ensureBehavior === "return_truthy_non_true") {
                return "true";
            }

            if (opts.ensureBehavior === "return_one") {
                return 1;
            }

            if (opts.ensureBehavior === "auto_success") {
                state.autoAuthCalls++;
                state.events.push("autoAuthScreenCaptureDialog");
            }

            return true;
        },
        captureScreenOnce: function () {
            state.shotCounter++;
            let id = state.shotCounter;
            if (opts.captureDelayMs) {
                fakeNowMs += opts.captureDelayMs;
            }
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
                    if (opts.ocrDetectDelayMs) {
                        fakeNowMs += opts.ocrDetectDelayMs;
                    }
                    if (opts.ocrDetectThrowKey === key) {
                        throw new Error("mock OCR detect failure @" + key);
                    }
                    let texts = textsMap[key];
                    if (key === "0,150,720,1080" && Array.isArray(opts.freePostTextsSequence)) {
                        let seqIdx = state.freePostOcrCalls;
                        state.freePostOcrCalls++;
                        texts = opts.freePostTextsSequence[Math.min(seqIdx, opts.freePostTextsSequence.length - 1)];
                    }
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
                if (opts.cropRecycleThrowOnCall === state.cropRecycleCalls) {
                    throw new Error("mock crop recycle failure on call " + state.cropRecycleCalls);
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
            fakeNowMs += ms;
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
        java: javaStub,
        Date: MockDate
    };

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
    let ensureMatches = resumeSource.match(/imageTools\.ensureScreenCapture\s*\(/g) || [];
    assert(ensureMatches.length === 1, "resume.js 必须恰好有 1 处 imageTools.ensureScreenCapture() 调用，实际 " + ensureMatches.length);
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

test("续测 resume.js：权限已存在时 ensureScreenCapture 返回 true 不触发 auto 授权，不调用 launchGame/G1，仅 G2→G3 各一次并 FLOW_SUCCESS", function () {
    let rt = makeRuntime({ mode: "resume" });
    assert(rt.status === "FLOW_SUCCESS", "续测应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.launchCalls === 0, "续测不得调用 launchGame，实际 " + rt.state.launchCalls);
    assert(rt.state.ensureScreenCaptureCalls === 1, "续测应调用 ensureScreenCapture 恰好 1 次，实际 " + rt.state.ensureScreenCaptureCalls);
    assert(rt.state.autoAuthCalls === 0, "权限已存在时不得触发 auto 授权流程，实际 " + rt.state.autoAuthCalls);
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
    let firstPackageIdx = -1;
    let firstCaptureIdx = -1;
    for (let i = 0; i < rt.state.events.length; i++) {
        if (firstPackageIdx < 0 && rt.state.events[i].indexOf("package:") === 0) firstPackageIdx = i;
        if (firstCaptureIdx < 0 && rt.state.events[i].indexOf("capture:") === 0) firstCaptureIdx = i;
    }
    assert(rt.state.events.indexOf("ensureScreenCapture") >= 0 && rt.state.events.indexOf("ensureScreenCapture") < firstPackageIdx, "R1 权限处理必须先于 R2 包名检查");
    assert(firstPackageIdx >= 0 && firstPackageIdx < firstCaptureIdx, "R2 包名检查必须先于任何截图/G2");
    assert(countSleepsOf(rt.state, 1000) === 0, "续测不得执行 G2 30 秒等待或其它 1000ms 轮询 sleep");
    assert(countSleepsOf(rt.state, 2000) === 2, "续测应只有 G2/G3 点击后各 1 次 sleep(2000)");
    assert(rt.state.shotCounter === 4, "应 4 次新鲜截图（G2 查找、G2 点击后、G3 查找、G3 点击后），实际 " + rt.state.shotCounter);
    assert(rt.state.events.indexOf("UNEXPECTED_buttonTools_click") < 0, "不得调用 buttonTools.click");
    assert(rt.state.result.entry === "resume", "结果 entry 应为 resume");
});

test("同引擎权限不存在但 ensureScreenCapture 内部自动授权成功：auto 流程 1 次后进入 R2 并完成 G2→G3", function () {
    let rt = makeRuntime({ mode: "resume", ensureBehavior: "auto_success" });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.ensureScreenCaptureCalls === 1, "ensureScreenCapture 应调用 1 次");
    assert(rt.state.autoAuthCalls === 1, "auto 系统授权流程应触发 1 次");
    assert(rt.state.inputCalls.length === 2, "游戏输入应仅 G2/G3 各 1 次共 2 次，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.enterClickCount === 0, "不得执行 G1");
    let idxEnsure = rt.state.events.indexOf("ensureScreenCapture");
    let idxAuto = rt.state.events.indexOf("autoAuthScreenCaptureDialog");
    let firstPackageIdx = -1;
    let firstCaptureIdx = -1;
    for (let i = 0; i < rt.state.events.length; i++) {
        if (firstPackageIdx < 0 && rt.state.events[i].indexOf("package:") === 0) firstPackageIdx = i;
        if (firstCaptureIdx < 0 && rt.state.events[i].indexOf("capture:") === 0) firstCaptureIdx = i;
    }
    assert(idxEnsure >= 0 && idxAuto > idxEnsure && firstPackageIdx > idxAuto, "自动授权成功后必须先完成 R1 复查再进入 R2");
    assert(firstPackageIdx >= 0 && firstPackageIdx < firstCaptureIdx, "R2 包名检查必须先于 G2 截图");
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

test("续测 G2 OCR 定向规范化「获得颜外奖励,」：通过并完成 G2→G3，原始与规范化文本均留证", function () {
    let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts("获得颜外奖励,") });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 2, "应 2 次输入，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.gates[0].button === "获得额外奖励", "G2 门禁记录按钮应为获得额外奖励");
    assert(rt.state.result.gates[0].ocrText === "获得颜外奖励", "G2 门禁规范化文本应为 获得颜外奖励");
    assert(rt.state.result.gates[0].ocrRawText === "获得颜外奖励,", "G2 门禁原始 OCR 应保留为 获得颜外奖励,");
    assert(rt.state.result.gates[0].ocrScreenBounds.join(",") === "137,897,313,930", "文字框应为按钮内区坐标");
    let gateOcr = rt.state.result.ocr.filter(function (o) { return o.label === "gate-extra-reward-before"; });
    assert(gateOcr.length === 1, "应记录 1 条 G2 门禁 OCR 证据");
    assert(gateOcr[0].texts.length === 1 && gateOcr[0].texts[0] === "获得颜外奖励,", "OCR 证据原始 texts 必须保留 获得颜外奖励,");
    assert(gateOcr[0].normalizedTexts.length === 1 && gateOcr[0].normalizedTexts[0] === "获得颜外奖励", "OCR 证据应记录规范化 normalizedTexts=获得颜外奖励");
});

let strictBlockedPunctuationTexts = [
    "获得颜外奖励，",
    "获得颜外奖励,,",
    "获得颜外奖励。",
    "获得颜外奖励!",
    "获得颜外奖励！",
    " 获得颜外奖励",
    "获得颜外奖励 ",
    " 获得颜外奖励, ",
    "获得颜外奖励,。"
];
for (let k = 0; k < strictBlockedPunctuationTexts.length; k++) {
    let ptxt = strictBlockedPunctuationTexts[k];
    test("续测 G2 OCR 严格阻断未批准标点/空格变体「" + ptxt + "」：0 输入且原样保留", function () {
        let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts(ptxt) });
        assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
        assert(rt.state.inputCalls.length === 0, "不应有任何输入，实际 " + rt.state.inputCalls.length);
        assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
        assert(rt.state.result.counts.clicksBlockedByGate === 1, "clicksBlockedByGate 应为 1");
        let gateOcr = rt.state.result.ocr.filter(function (o) { return o.label === "gate-extra-reward-before"; });
        assert(gateOcr.length === 1 && gateOcr[0].texts[0] === ptxt, "原始 OCR 文本必须原样保留");
        assert(gateOcr[0].normalizedTexts[0] === ptxt, "未批准变体不得被规范化");
    });
}

test("续测 G2 OCR 定向规范化后仍必须唯一命中：目标出现两次（含带逗号）阻断，0 输入", function () {
    let texts = makeTexts("获得颜外奖励,");
    texts[EXTRA_KEY] = ["获得颜外奖励,", "获得额外奖励"];
    let bounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[137, 897, 313, 930], [137, 897, 313, 930]],
        [FREE_KEY]: [[324, 851, 396, 879]]
    };
    let rt = makeRuntime({ mode: "resume", ocrTextByRegion: texts, ocrBoundsByRegion: bounds });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "唯一命中失败不得输入");
    assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
    let gateOcr = rt.state.result.ocr.filter(function (o) { return o.label === "gate-extra-reward-before"; });
    assert(gateOcr.length === 1 && gateOcr[0].texts.length === 2, "原始 OCR 证据应保留 2 条结果");
    assert(gateOcr[0].normalizedTexts[0] === "获得颜外奖励" && gateOcr[0].normalizedTexts[1] === "获得额外奖励", "规范化结果应同时保留两条");
});

test("续测 G2 OCR 规范化后的文字框越出按钮内区：阻断，0 输入", function () {
    let bounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[137, 897, 340, 930]],
        [FREE_KEY]: [[324, 851, 396, 879]]
    };
    let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts("获得颜外奖励,"), ocrBoundsByRegion: bounds });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
});

test("续测 OCR 识别异常：阻断，0 输入", function () {
    let rt = makeRuntime({ mode: "resume", ocrDetectThrowKey: EXTRA_KEY });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.counts.clicksBlockedByGate === 1, "clicksBlockedByGate 应为 1");
});

test("续测 G3 OCR 不套用 G2 定向规范化：「免费,」阻断，仅 G2 1 次输入", function () {
    let rt = makeRuntime({ mode: "resume", ocrTextByRegion: makeTexts("获得颜外奖励,", "免费,") });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "应 SAFETY_GATE_BLOCKED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "只应发生 G2 的 1 次输入，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.result.counts.freeClickCount === 0, "G3 门禁阻断后 freeClickCount 应为 0");
});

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

test("续测前台包名错误：R1 ensureScreenCapture 已通过但 R2 PACKAGE_MISMATCH，0 输入", function () {
    let rt = makeRuntime({ mode: "resume", packageSequence: ["com.other.app"] });
    assert(rt.status === "PACKAGE_MISMATCH", "应 PACKAGE_MISMATCH，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.shotCounter === 0, "包名错误应在截图前停止");
    assert(rt.state.ensureScreenCaptureCalls === 1, "应先完成 R1 ensureScreenCapture 1 次");
    assert(rt.state.packageCalls === 1, "R2 应检查包名 1 次");
});

test("续测 ensureScreenCapture 自动授权失败返回 false：0 输入、0 截图、不进入 R2", function () {
    let rt = makeRuntime({ mode: "resume", ensureBehavior: "auto_fail" });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.ensureScreenCaptureCalls === 1, "ensureScreenCapture 应只调用 1 次，不重试");
    assert(rt.state.autoAuthCalls === 1, "auto 系统授权流程应只尝试 1 次");
    assert(rt.state.packageCalls === 0, "权限失败不得进入 R2 包名检查");
    assert(rt.state.shotCounter === 0, "不得截图");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
});

test("续测 ensureScreenCapture 抛异常：fail-closed，仅 1 次调用、0 输入、不进入 R2", function () {
    let rt = makeRuntime({ mode: "resume", ensureThrows: true });
    assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", "应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
    assert(rt.state.ensureScreenCaptureCalls === 1, "ensureScreenCapture 应只调用 1 次，不重试");
    assert(rt.state.packageCalls === 0, "异常后不得进入 R2");
    assert(rt.state.shotCounter === 0, "不得截图");
    assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    assert(rt.state.result.errors.length === 1, "应记录 1 条授权异常");
});

test("续测 ensureScreenCapture 返回非 true（'true' / 1）：fail-closed，0 输入、不进入 R2", function () {
    let behaviors = ["return_truthy_non_true", "return_one"];
    for (let i = 0; i < behaviors.length; i++) {
        let rt = makeRuntime({ mode: "resume", ensureBehavior: behaviors[i] });
        assert(rt.status === "SCREEN_CAPTURE_PERMISSION_FAILED", behaviors[i] + " 应 SCREEN_CAPTURE_PERMISSION_FAILED，实际 " + rt.status);
        assert(rt.state.ensureScreenCaptureCalls === 1, "ensureScreenCapture 应只调用 1 次");
        assert(rt.state.packageCalls === 0, "返回非 true 不得进入 R2");
        assert(rt.state.shotCounter === 0, "不得截图");
        assert(rt.state.inputCalls.length === 0, "不应有任何输入");
    }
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

// ===== Phase 3.4.75: G3 点击后 30 秒只读多帧确认（离线虚拟时钟）=====

function freePostFrames(rt) {
    return rt.state.result.businessState.freePostObservationFrames || [];
}

function freeAfterOcrRecords(rt) {
    return rt.state.result.ocr.filter(function (o) {
        return String(o.label).indexOf("free-after-") === 0;
    });
}

function freePostSleepBudgetMs(rt) {
    // 去掉 G2/G3 各一次 sleep(2000) 的点击后等待，只统计 G3 观察窗口内的 sleep。
    let total = 0;
    let seenTwoThousand = 0;
    for (let i = 0; i < rt.state.sleeps.length; i++) {
        let ms = rt.state.sleeps[i];
        if (ms === 2000) {
            seenTwoThousand++;
            if (seenTwoThousand <= 2) {
                continue;
            }
        }
        total += ms;
    }
    return total;
}

test("Phase 3.4.75 首次 2 秒即精确识别「收到了奖励」：FLOW_SUCCESS，仅 1 帧 free-after-2s", function () {
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: [["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 1, "应只观察 1 帧，实际 " + frames.length);
    assert(frames[0].seq === 1 && frames[0].elapsedMs === 2000, "第 1 帧应 seq=1 elapsedMs=2000，实际 " + JSON.stringify(frames[0]));
    assert(frames[0].screenshotLabel === "free-after-2s", "第 1 帧命名应为 free-after-2s，实际 " + frames[0].screenshotLabel);
    assert(frames[0].screenshotSaved === true, "第 1 帧截图应保存成功");
    assert(frames[0].receivedRewardText === true, "第 1 帧应精确识别到收到了奖励");
    assert(rt.state.result.businessState.freePostObservationStopReason === "CONFIRMED", "停止原因应为 CONFIRMED");
    assert(rt.state.result.businessState.freePostObservationElapsedMs === 2000, "观察耗时应为 2000ms");
    assert(countSleepsOf(rt.state, 2000) === 2 && countSleepsOf(rt.state, 1000) === 0, "只应有 G2/G3 两次 sleep(2000)，无额外 1000ms 等待");
    assert(rt.state.inputCalls.length === 2, "输入仍仅 G2+G3 两次");
});

test("Phase 3.4.75 第 3 秒精确识别：2 帧成功，第 2 帧 free-after-3s", function () {
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: [["71.28A"], ["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 2, "应观察 2 帧，实际 " + frames.length);
    assert(frames[0].screenshotLabel === "free-after-2s" && frames[0].elapsedMs === 2000, "第 1 帧应为 2 秒");
    assert(frames[1].screenshotLabel === "free-after-3s" && frames[1].elapsedMs === 3000, "第 2 帧应为 3 秒");
    assert(frames[0].receivedRewardText === false && frames[1].receivedRewardText === true, "首帧未确认、第 2 帧确认");
    assert(rt.state.result.businessState.freePostObservationStopReason === "CONFIRMED", "停止原因应为 CONFIRMED");
    assert(countSleepsOf(rt.state, 1000) === 1, "应只多 1 次 sleep(1000)");
    assert(rt.state.inputCalls.length === 2, "观察期间不得新增输入");
});

test("Phase 3.4.75 第 10 秒精确识别：9 帧成功，最后 elapsedMs=10000ms", function () {
    let seq = [];
    for (let i = 0; i < 8; i++) seq.push(["71.28A"]);
    seq.push(["收到了奖励", "71.28A"]);
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: seq });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 9, "2 秒到 10 秒应共 9 帧，实际 " + frames.length);
    assert(frames[8].screenshotLabel === "free-after-10s" && frames[8].elapsedMs === 10000, "最后帧应为 10 秒");
    assert(frames[8].receivedRewardText === true, "最后帧应确认");
    assert(rt.state.result.businessState.freePostObservationStopReason === "CONFIRMED", "停止原因应为 CONFIRMED");
    assert(countSleepsOf(rt.state, 1000) === 8, "2→10 应 8 次 sleep(1000)");
});

test("Phase 3.4.75 第 30 秒精确识别：29 帧成功，窗口边界仍允许确认", function () {
    let seq = [];
    for (let i = 0; i < 28; i++) seq.push(["71.28A"]);
    seq.push(["收到了奖励", "71.28A"]);
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: seq });
    assert(rt.status === "FLOW_SUCCESS", "第 30 秒确认应 FLOW_SUCCESS，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 29, "2 秒到 30 秒应共 29 帧，实际 " + frames.length);
    assert(frames[28].screenshotLabel === "free-after-30s" && frames[28].elapsedMs === 30000, "第 29 帧应为 30 秒");
    assert(rt.state.result.businessState.freePostObservationElapsedMs === 30000, "总观察耗时 30000ms");
    assert(rt.state.result.businessState.freePostObservationStopReason === "CONFIRMED", "停止原因应为 CONFIRMED");
    assert(freePostSleepBudgetMs(rt) + 2000 === 30000, "等待预算（含首次 2 秒）应恰好 30000ms，不是 2+30 秒");
    assert(countSleepsOf(rt.state, 1000) === 28, "2→30 应 28 次 sleep(1000)");
});

test("Phase 3.4.75 30 秒内始终未识别：29 帧后 WINDOW_TIMEOUT_30S，人工复核，不补点", function () {
    let rt = makeRuntime({ mode: "resume", freePostTexts: ["71.28A"] });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "应人工复核，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 29, "应观察 29 帧（2s..30s），实际 " + frames.length);
    assert(frames[0].elapsedMs === 2000 && frames[0].screenshotLabel === "free-after-2s", "首帧 2 秒");
    assert(frames[28].elapsedMs === 30000 && frames[28].screenshotLabel === "free-after-30s", "末帧 30 秒");
    assert(rt.state.result.businessState.freePostObservationStopReason === "WINDOW_TIMEOUT_30S", "停止原因应为 WINDOW_TIMEOUT_30S");
    assert(rt.state.result.businessState.freePostObservationElapsedMs === 30000, "观察耗时 30000ms");
    assert(rt.state.result.businessState.freePostObservationCount === 29, "计数应为 29");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "不得确认成功");
    assert(rt.state.result.businessState.requiresManualReview === true, "应标记人工复核");
    assert(rt.state.inputCalls.length === 2, "超时后不得补点，总输入应仍为 2");
    assert(rt.state.result.counts.freeClickCount === 1, "G3 点击次数必须仍为 1");
    assert(rt.state.result.counts.inputToolsCallCount === 2, "inputToolsCallCount 必须仍为 2");
    assert(freePostSleepBudgetMs(rt) + 2000 === 30000, "总等待预算应 30000ms");
});

test("Phase 3.4.75 OCR 仅出现近似文本（含标点/多字/少字/倒序）：不得成功，30 秒超时转人工", function () {
    let approxTexts = [["收到了奖励!", "71.28A"], ["收到了奖励。", "71.28A"], ["收到奖励", "71.28A"], ["奖励收到了", "71.28A"]];
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: approxTexts });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "近似文本不得成功，实际 " + rt.status);
    assert(rt.status !== "FLOW_SUCCESS", "近似文本绝不能报告 FLOW_SUCCESS");
    let frames = freePostFrames(rt);
    assert(frames.length === 29, "近似文本应一直观察到 30 秒共 29 帧，实际 " + frames.length);
    for (let i = 0; i < frames.length; i++) {
        assert(frames[i].receivedRewardText === false, "第 " + (i + 1) + " 帧近似文本不应记为精确命中");
    }
    assert(rt.state.result.businessState.freePostReceivedRewardText === false, "freePostReceivedRewardText 应为 false");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "freePostRewardConfirmed 应为 false");
    assert(rt.state.result.businessState.freePostObservationStopReason === "WINDOW_TIMEOUT_30S", "应观察满 30 秒");
});

test("Phase 3.4.75 OCR detect 异常：立即停止观察转人工，不继续后续帧、不补点", function () {
    let rt = makeRuntime({ mode: "resume", ocrDetectThrowKey: "0,150,720,1080" });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "OCR 异常应转人工复核，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 1, "首帧 OCR 异常应立即停止，实际帧数 " + frames.length);
    assert(frames[0].ocrDetectError != null && frames[0].ocrDetectError.indexOf("mock OCR detect failure") >= 0, "帧记录应保留 detect 错误");
    assert(frames[0].ocrRawTexts.length === 0, "异常帧不应有成功 OCR 文本");
    assert(rt.state.result.businessState.freePostObservationStopReason === "OCR_DETECT_ERROR", "停止原因应为 OCR_DETECT_ERROR");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false && rt.state.result.businessState.requiresManualReview === true, "必须人工复核");
    assert(rt.state.inputCalls.length === 2 && rt.state.result.counts.freeClickCount === 1, "不得补点，G3 仍只点 1 次");
    assert(rt.state.ocrCreateCalls === 4 && rt.state.ocrReleaseCalls === 4, "即使 detect 异常，该帧 OCR session 仍必须释放");
});

test("Phase 3.4.75 OCR session 释放失败：即使已识别到文字也不得确认，立即转人工", function () {
    // OCR session 调用序号：G2 门禁=1，G2 后观察=2，G3 门禁=3，G3 后第 1 帧=4。
    let rt = makeRuntime({
        mode: "resume",
        freePostTextsSequence: [["收到了奖励", "71.28A"]],
        sessionReleaseThrowOnCall: 4
    });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "session 释放失败应转人工，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 1, "释放失败应立即停止，实际帧数 " + frames.length);
    assert(frames[0].receivedRewardText === true, "用于验证失败前置条件：本帧文字确实命中");
    assert(frames[0].ocrReleaseErrors.length === 1 && frames[0].ocrReleaseErrors[0].indexOf("session.release") >= 0, "帧记录应保留 session.release 错误");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "释放失败不得确认成功");
    assert(rt.state.result.businessState.freePostObservationStopReason === "OCR_RELEASE_ERROR", "停止原因应为 OCR_RELEASE_ERROR");
    assert(rt.state.result.businessState.requiresManualReview === true, "应人工复核");
    assert(rt.state.inputCalls.length === 2, "不得补点");
});

test("Phase 3.4.75 裁剪图释放失败：即使已识别到文字也不得确认，立即转人工", function () {
    // crop.recycle 调用序号：G2 门禁=1，G2 后观察=2，G3 门禁=3，G3 后第 1 帧=4。
    let rt = makeRuntime({
        mode: "resume",
        freePostTextsSequence: [["收到了奖励", "71.28A"]],
        cropRecycleThrowOnCall: 4
    });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "裁剪图释放失败应转人工，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 1, "释放失败应立即停止，实际帧数 " + frames.length);
    assert(frames[0].ocrReleaseErrors.length === 1 && frames[0].ocrReleaseErrors[0].indexOf("crop.recycle") >= 0, "帧记录应保留 crop.recycle 错误");
    assert(rt.state.result.businessState.freePostRewardConfirmed === false, "释放失败不得确认成功");
    assert(rt.state.result.businessState.freePostObservationStopReason === "OCR_RELEASE_ERROR", "停止原因应为 OCR_RELEASE_ERROR");
    assert(rt.state.result.businessState.requiresManualReview === true, "应人工复核");
    assert(rt.state.inputCalls.length === 2, "不得补点");
});

test("Phase 3.4.75 多帧观察每帧全新截图：3 帧分别使用 3 张不同 capture、独立标签与 OCR 记录", function () {
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: [["71.28A"], ["71.28A"], ["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length === 3, "应 3 帧，实际 " + frames.length);
    assert(frames[0].screenshotLabel === "free-after-2s" && frames[1].screenshotLabel === "free-after-3s" && frames[2].screenshotLabel === "free-after-4s", "标签应依次为 2s/3s/4s");
    assert(frames[0].elapsedMs === 2000 && frames[1].elapsedMs === 3000 && frames[2].elapsedMs === 4000, "elapsedMs 应依次为 2000/3000/4000");
    // 截图 imgId：G2 查找=1，G2 后=2，G3 查找=3，G3 后三帧=4/5/6。
    assert(rt.state.shotCounter === 6, "共应有 6 次新截图，实际 " + rt.state.shotCounter);
    let freeSaves = rt.state.saves.filter(function (s) { return String(s.label).indexOf("free-after-") === 0; });
    assert(freeSaves.length === 3, "应保存 3 张 free-after 截图，实际 " + freeSaves.length);
    assert(freeSaves[0].imgId === 4 && freeSaves[1].imgId === 5 && freeSaves[2].imgId === 6, "3 帧必须分别来自新截图 #4/#5/#6，实际 " + JSON.stringify(freeSaves));
    let freeOcr = freeAfterOcrRecords(rt);
    assert(freeOcr.length === 3, "应记录 3 条 free-after OCR，实际 " + freeOcr.length);
    assert(freeOcr[0].label === "free-after-2s" && freeOcr[1].label === "free-after-3s" && freeOcr[2].label === "free-after-4s", "OCR 记录标签应与帧一致");
    assert(frames[0].screenshotPath === "/storage/emulated/0/botjs/mcp/.p3465/free-after-2s.png", "帧记录应包含完整截图路径");
});

test("Phase 3.4.75 每帧观察都释放资源：门禁+多帧 OCR session/crop 成对释放且无 release 错误", function () {
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: [["71.28A"], ["71.28A"], ["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS");
    // 3 次门禁/观察（G2 门禁、G2 后观察、G3 门禁）+ 3 帧 G3 后观察 = 6 次 OCR。
    assert(rt.state.ocrCreateCalls === 6, "OCR session 应创建 6 次，实际 " + rt.state.ocrCreateCalls);
    assert(rt.state.ocrReleaseCalls === 6, "OCR session 应释放 6 次，实际 " + rt.state.ocrReleaseCalls);
    assert(rt.state.cropRecycleCalls === 6, "裁剪图应回收 6 次，实际 " + rt.state.cropRecycleCalls);
    let freeOcr = freeAfterOcrRecords(rt);
    for (let i = 0; i < freeOcr.length; i++) {
        assert(freeOcr[i].releaseErrors.length === 0, "第 " + (i + 1) + " 帧 OCR 证据不应有 releaseErrors");
    }
    let freeframes = freePostFrames(rt);
    for (let j = 0; j < freeframes.length; j++) {
        assert(freeframes[j].ocrReleaseErrors.length === 0, "第 " + (j + 1) + " 帧记录不应有 releaseErrors");
    }
});

test("Phase 3.4.75 G3 点击后观察期间真实输入始终为 0：最后一次输入后只有截图/OCR/sleep", function () {
    let rt = makeRuntime({ mode: "resume", freePostTextsSequence: [["71.28A"], ["71.28A"], ["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS");
    let events = rt.state.events;
    let idxG3Input = events.indexOf("input:358,869#2");
    assert(idxG3Input >= 0, "应存在 G3 点击 input:358,869#2");
    assert(rt.state.inputCalls.length === 2, "总输入应仅 G2/G3 两次，实际 " + rt.state.inputCalls.length);
    for (let i = idxG3Input + 1; i < events.length; i++) {
        assert(events[i].indexOf("input:") !== 0, "G3 点击后观察期间不得出现任何输入事件: " + events[i]);
    }
    assert(events.indexOf("save:free-after-2s@4") > idxG3Input, "第 1 帧截图应在 G3 点击之后");
    assert(events.indexOf("save:free-after-3s@5") > idxG3Input, "第 2 帧截图应在 G3 点击之后");
    assert(events.indexOf("save:free-after-4s@6") > idxG3Input, "第 3 帧截图应在 G3 点击之后");
});

test("Phase 3.4.75 慢 OCR 漂移仍受点击后 30 秒窗口限制：不会按帧数拖成 2+30 秒", function () {
    // 每次 OCR 额外耗时 1200ms：帧数会少于 29，但所有帧捕获时间都不得超过点击后 30000ms。
    let rt = makeRuntime({ mode: "resume", freePostTexts: ["71.28A"], ocrDetectDelayMs: 1200 });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "应人工复核，实际 " + rt.status);
    let frames = freePostFrames(rt);
    assert(frames.length > 1 && frames.length < 29, "慢 OCR 下帧数应少于 29 且多帧观察，实际 " + frames.length);
    for (let i = 0; i < frames.length; i++) {
        assert(frames[i].elapsedMs <= 30000, "第 " + (i + 1) + " 帧捕获耗时 " + frames[i].elapsedMs + "ms 不应超过 30000ms");
    }
    assert(frames[frames.length - 1].elapsedMs === 30000, "最后一帧应在 30000ms 边界捕获，实际 " + frames[frames.length - 1].elapsedMs);
    assert(frames[frames.length - 1].screenshotLabel === "free-after-30s", "30 秒边界帧应命名 free-after-30s，实际 " + frames[frames.length - 1].screenshotLabel);
    assert(rt.state.result.businessState.freePostObservationStopReason === "WINDOW_TIMEOUT_30S", "停止原因应为 WINDOW_TIMEOUT_30S");
    assert(rt.state.result.businessState.freePostObservationElapsedMs <= 31200, "总观察耗时仅允许最后一帧 OCR 尾差，不应超过 31200ms，实际 " + rt.state.result.businessState.freePostObservationElapsedMs);
    assert(rt.state.inputCalls.length === 2 && rt.state.result.counts.freeClickCount === 1, "慢 OCR 超时不得补点，G3 仍只点 1 次");
});

test("Phase 3.4.75 G3 观察超时情况下 G3 点击次数仍为 1，且免费查找/门禁只在点击前发生一次流程", function () {
    let rt = makeRuntime({ mode: "resume", freePostTexts: ["71.28A"] });
    assert(rt.status === "POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW", "应人工复核");
    assert(rt.state.result.counts.freeClickCount === 1, "freeClickCount 必须为 1");
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 必须为 1");
    // 免费按钮只读查找 2 次：findFreeWithRetries 1 次 + 门禁对同一张新鲜截图复核 1 次；G3 点击/观察期间不得再查找。
    assert((rt.state.findCounts["免费"] || 0) === 2, "免费按钮查找应仅在点击前发生 2 次（查找1+同图门禁复核1），实际 " + (rt.state.findCounts["免费"] || 0));
    let freeGateRecords = rt.state.result.gates.filter(function (g) { return g.button === "免费"; });
    assert(freeGateRecords.length === 1, "免费门禁记录应只有 1 条，实际 " + freeGateRecords.length);
    let idxG3Input = rt.state.events.indexOf("input:358,869#2");
    assert(idxG3Input >= 0, "应存在 G3 点击 input:358,869#2");
    for (let i = idxG3Input + 1; i < rt.state.events.length; i++) {
        assert(rt.state.events[i].indexOf("find:免费") !== 0, "G3 点击后不得再次查找免费: " + rt.state.events[i]);
    }
    assert(rt.state.inputCalls.length === 2 && rt.state.inputCalls[1][0] === 358 && rt.state.inputCalls[1][1] === 869, "唯一 G3 输入仍是 (358,869)");
    assert(rt.state.result.counts.ocrDetectCalls === 3 + 29, "OCR 次数应为 3 次门禁/观察 + 29 帧 = 32，实际 " + rt.state.result.counts.ocrDetectCalls);
});

test("Phase 3.4.75 保留 G2 原有确认逻辑：G2 弹窗未确认仍立即停止，不进入 G3、不启动多帧观察", function () {
    let rt = makeRuntime({ mode: "resume", extraPostTexts: ["1.28A"] });
    assert(rt.status === "EXTRA_REWARD_POPUP_UNCONFIRMED", "应 EXTRA_REWARD_POPUP_UNCONFIRMED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "只应发生 G2 的 1 次输入，实际 " + rt.state.inputCalls.length);
    assert((rt.state.findCounts["免费"] || 0) === 0, "G2 未确认不得查找免费");
    assert(rt.state.result.businessState.freePostObservationFrames === undefined || rt.state.result.businessState.freePostObservationFrames.length === 0, "不应启动 G3 后观察帧");
    assert(rt.state.result.businessState.extraPopupConfirmed === false, "extraPopupConfirmed 应为 false");
});

test("Phase 3.4.75 保留 G2 精确 OCR 规范化：带逗号变体仍通过并可在第 3 秒确认 G3 奖励", function () {
    let texts = makeTexts("获得颜外奖励,");
    let rt = makeRuntime({ mode: "resume", ocrTextByRegion: texts, freePostTextsSequence: [["71.28A"], ["收到了奖励", "71.28A"]] });
    assert(rt.status === "FLOW_SUCCESS", "应 FLOW_SUCCESS，实际 " + rt.status);
    assert(rt.state.result.gates[0].ocrText === "获得颜外奖励" && rt.state.result.gates[0].ocrRawText === "获得颜外奖励,", "G2 定向规范化与原始留证必须保持不变");
    let frames = freePostFrames(rt);
    assert(frames.length === 2 && frames[1].elapsedMs === 3000, "应在第 3 秒确认为 FLOW_SUCCESS");
});

console.log("SUMMARY: " + passCount + " PASS / " + failCount + " FAIL");
process.exit(failCount === 0 ? 0 : 1);
