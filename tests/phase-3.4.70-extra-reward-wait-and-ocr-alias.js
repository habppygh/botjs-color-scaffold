/**
 * tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js
 * Phase 3.4.70 G2 慢加载等待窗口与 OCR 已知变体精确白名单离线回归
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

function makeRuntime(options) {
    let opts = options || {};
    let state = {
        logs: [],
        events: [],
        inputCalls: [],
        sleeps: [],
        saves: [],
        findRecords: [],
        findCounts: {},
        ocrCreateCalls: 0,
        ocrReleaseCalls: 0,
        cropRecycleCalls: 0,
        packageCalls: 0,
        shotCounter: 0,
        result: null
    };

    let packageSequence = opts.packageSequence || [TARGET];
    let screenshotSize = opts.screenshotSize || [720, 1280];
    let findHandler = opts.findHandler || null;
    let sessionReleaseThrowOnCall = opts.sessionReleaseThrowOnCall || -1;
    let inputResult = opts.inputResult !== undefined ? opts.inputResult : true;
    let inputThrow = opts.inputThrow || null;

    let defaultTexts = {
        "260,890,200,76": ["进入游戏"],
        [EXTRA_KEY]: ["获得额外奖励"],
        "280,820,160,90": ["免费"],
        "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
        "0,150,720,1080": ["收到了奖励", "71.28A"]
    };
    let defaultBounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[137, 897, 313, 930]],
        "280,820,160,90": [[324, 851, 396, 879]]
    };
    let textsMap = opts.ocrTextByRegion || defaultTexts;
    let boundsMap = opts.ocrBoundsByRegion || defaultBounds;

    let mockImageTools = {
        ensureScreenCapture: function () { return true; },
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
        let call = [x, y];
        state.inputCalls.push(call);
        state.events.push("input:" + x + "," + y + "#" + state.inputCalls.length);
        if (inputThrow != null) {
            throw inputThrow;
        }
        return inputResult;
    };

    let mockLaunch = function () {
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

    return { state: state, status: status };
}

function extraFindRecords(state) {
    return state.findRecords.filter(function (r) { return r.button === "获得额外奖励"; });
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

test("静态唯一输入点：全部生产代码只有一处 inputTools 调用，不存在 buttonTools.click，30 秒常量明确", function () {
    let productionSource = mainSource + "\n" + flowCoreSource + "\n" + resumeSource;
    let inputMatches = productionSource.match(/inputTools\s*\(/g) || [];
    assert(inputMatches.length === 1, "全部生产代码 inputTools 调用点数量应为 1，实际 " + inputMatches.length);
    assert(productionSource.indexOf("buttonTools.click") < 0, "生产代码不应出现 buttonTools.click");
    assert(mainSource.indexOf("EXTRA_REWARD_WAIT_MAX_SECONDS = 30") >= 0, "完整流程应使用明确常量表达 30 秒上限");
});

test("G2 第一次找色命中：立即返回，不继续等待，3 次点击各一次", function () {
    let rt = makeRuntime();
    assert(rt.status === "FLOW_SUCCESS", "状态应为 FLOW_SUCCESS，实际 " + rt.status);
    let extraRecs = extraFindRecords(rt.state);
    assert(extraRecs.length === 2, "首次等待命中 + 点击门禁复核应共 2 次找色，实际 " + extraRecs.length);
    assert(countSleepsOf(rt.state, 1000) === 0, "首次命中后不应再有 G2 每秒等待 sleep(1000)");
    assert(rt.state.inputCalls.length === 3, "应完成 3 次点击，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    assert(rt.state.events.indexOf("UNEXPECTED_buttonTools_click") < 0, "不得调用 buttonTools.click");
});

test("G2 延迟第 6 次命中：返回该次新鲜截图，等待期间真实输入始终为 0", function () {
    let failCount = 5;
    let rt = makeRuntime({
        findHandler: function (name, nth) {
            if (name === "进入游戏") return { found: true, clicked: false, x: 357, y: 928, point: null };
            if (name === "获得额外奖励") {
                if (nth <= failCount) return { found: false, clicked: false, x: null, y: null, point: null };
                return { found: true, clicked: false, x: 231, y: 917, point: null };
            }
            if (name === "免费") return { found: true, clicked: false, x: 358, y: 869, point: null };
            return { found: false, clicked: false, x: null, y: null, point: null };
        }
    });
    assert(rt.status === "FLOW_SUCCESS", "延迟命中后应 FLOW_SUCCESS，实际 " + rt.status);
    let extraRecs = extraFindRecords(rt.state);
    assert(extraRecs.length === failCount + 2, "应有 5 次未命中 + 1 次命中 + 1 次门禁复核 = 7 次，实际 " + extraRecs.length);
    assert(countSleepsOf(rt.state, 1000) === failCount, "5 次未命中应 sleep(1000) 5 次");
    let waitRecs = extraRecs.slice(0, failCount + 1);
    let hitRec = waitRecs[waitRecs.length - 1];
    for (let i = 0; i < waitRecs.length; i++) {
        assert(waitRecs[i].inputCallsBefore === 1, "等待期间不得发生额外真实输入，第 " + (i + 1) + " 次找色前 input=" + waitRecs[i].inputCallsBefore);
    }
    for (let i = 1; i < waitRecs.length; i++) {
        assert(waitRecs[i].imgId > waitRecs[i - 1].imgId, "每次轮询必须使用新的新鲜截图");
    }
    let extraBeforeSave = rt.state.saves.filter(function (s) { return s.label === "extra-reward-before"; });
    assert(extraBeforeSave.length === 1, "应保存 extra-reward-before");
    assert(extraBeforeSave[0].imgId === hitRec.imgId, "门禁应处理命中那一次的新鲜截图");
    assert(rt.state.inputCalls.length === 3, "最终仅 3 次真实输入，实际 " + rt.state.inputCalls.length);
});

test("G2 30 秒内始终未命中：31 次新鲜截图只读轮询，30 次 sleep(1000) 后超时停止，0 新增输入", function () {
    let rt = makeRuntime({
        findHandler: function (name) {
            if (name === "进入游戏") return { found: true, clicked: false, x: 357, y: 928, point: null };
            if (name === "获得额外奖励") return { found: false, clicked: false, x: null, y: null, point: null };
            return { found: false, clicked: false, x: null, y: null, point: null };
        }
    });
    assert(rt.status === "EXTRA_REWARD_NOT_FOUND", "超时应返回 EXTRA_REWARD_NOT_FOUND，实际 " + rt.status);
    let extraRecs = extraFindRecords(rt.state);
    assert(extraRecs.length === 31, "应进行 31 次只读查找（0s..30s），实际 " + extraRecs.length);
    assert(countSleepsOf(rt.state, 1000) === 30, "应发生 30 次 sleep(1000)，实际 " + countSleepsOf(rt.state, 1000));
    let totalWait = countSleepsOf(rt.state, 1000) * 1000;
    assert(totalWait === 30000, "等待窗口必须为 30000ms，实际 " + totalWait);
    for (let i = 0; i < extraRecs.length; i++) {
        assert(extraRecs[i].inputCallsBefore === 1, "等待期间不得新增真实输入，第 " + (i + 1) + " 次轮询前 input=" + extraRecs[i].inputCallsBefore);
    }
    for (let i = 1; i < extraRecs.length; i++) {
        assert(extraRecs[i].imgId > extraRecs[i - 1].imgId, "超时轮询每次必须重新截图");
    }
    let notFoundSaves = rt.state.saves.filter(function (s) { return s.label === "extra-reward-not-found"; });
    assert(notFoundSaves.length === 1, "超时应保存一次 extra-reward-not-found");
    assert(notFoundSaves[0].imgId === extraRecs[extraRecs.length - 1].imgId, "超时保存的应为最后一次新鲜截图");
    assert(rt.state.inputCalls.length === 1, "超时停止后真实输入只能有此前的进入游戏 1 次，实际 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.extraClickCount === 0 && rt.state.result.counts.freeClickCount === 0, "G2/G3 点击应为 0");
    assert(rt.state.events.indexOf("UNEXPECTED_buttonTools_click") < 0, "不得调用 buttonTools.click");
});

let allowedCases = ["获得额外奖励", "获得额外奖动", "获得颜外奖励"];
for (let ai = 0; ai < allowedCases.length; ai++) {
    let allowedText = allowedCases[ai];
    test("OCR 精确文本「" + allowedText + "」：找色双重确认后允许通过并完成三按钮", function () {
        let texts = {
            "260,890,200,76": ["进入游戏"],
            [EXTRA_KEY]: [allowedText],
            "280,820,160,90": ["免费"],
            "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
            "0,150,720,1080": ["收到了奖励", "71.28A"]
        };
        let rt = makeRuntime({ ocrTextByRegion: texts });
        assert(rt.status === "FLOW_SUCCESS", "允许文本应 FLOW_SUCCESS，实际 " + rt.status);
        assert(rt.state.inputCalls.length === 3, "应完成 3 次点击，实际 " + rt.state.inputCalls.length);
        assert(rt.state.result.gates[1].ocrText === allowedText, "额外奖励门禁应记录 OCR=" + allowedText);
        assert(rt.state.result.counts.extraClickCount === 1, "extraClickCount 应为 1");
    });
}

let blockedTexts = ["获得额外奖励啊", "额外奖励", "获得额外", "获得颜外奖", "获得额外奖利"];
for (let bi = 0; bi < blockedTexts.length; bi++) {
    let blockedText = blockedTexts[bi];
    test("OCR 其他近似文本「" + blockedText + "」：阻断，不点击获得额外奖励", function () {
        let texts = {
            "260,890,200,76": ["进入游戏"],
            [EXTRA_KEY]: [blockedText],
            "280,820,160,90": ["免费"],
            "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
            "0,150,720,1080": ["收到了奖励", "71.28A"]
        };
        let rt = makeRuntime({ ocrTextByRegion: texts });
        assert(rt.status === "SAFETY_GATE_BLOCKED", "近似文本应阻断，实际 " + rt.status);
        assert(rt.state.inputCalls.length === 1, "只允许此前进入游戏 1 次输入，实际 " + rt.state.inputCalls.length);
        assert(rt.state.result.counts.extraClickCount === 0, "extraClickCount 应为 0");
    });
}

test("OCR 命中多个允许文本：唯一性失败，阻断不点击", function () {
    let texts = {
        "260,890,200,76": ["进入游戏"],
        [EXTRA_KEY]: ["获得额外奖励", "获得颜外奖励"],
        "280,820,160,90": ["免费"],
        "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
        "0,150,720,1080": ["收到了奖励", "71.28A"]
    };
    let bounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[137, 897, 313, 930], [141, 895, 316, 924]],
        "280,820,160,90": [[324, 851, 396, 879]]
    };
    let rt = makeRuntime({ ocrTextByRegion: texts, ocrBoundsByRegion: bounds });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "多命中应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不应发生额外奖励点击，实际输入 " + rt.state.inputCalls.length);
});

test("OCR 文字框越出按钮内区：别名为颜外奖励也阻断", function () {
    let texts = {
        "260,890,200,76": ["进入游戏"],
        [EXTRA_KEY]: ["获得颜外奖励"],
        "280,820,160,90": ["免费"],
        "70,280,580,700": ["|额外奖励", "1.28A", "免费"],
        "0,150,720,1080": ["收到了奖励", "71.28A"]
    };
    let bounds = {
        "260,890,200,76": [[294, 908, 426, 945]],
        [EXTRA_KEY]: [[300, 897, 340, 930]],
        "280,820,160,90": [[324, 851, 396, 879]]
    };
    let rt = makeRuntime({ ocrTextByRegion: texts, ocrBoundsByRegion: bounds });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "文字框越界应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不应点击获得额外奖励");
});

test("找色未命中：等待命中后门禁复核未命中仍阻断，不点击", function () {
    let rt = makeRuntime({
        findHandler: function (name, nth) {
            if (name === "进入游戏") return { found: true, clicked: false, x: 357, y: 928, point: null };
            if (name === "获得额外奖励") {
                if (nth === 1) return { found: true, clicked: false, x: 231, y: 917, point: null };
                return { found: false, clicked: false, x: null, y: null, point: null };
            }
            if (name === "免费") return { found: true, clicked: false, x: 358, y: 869, point: null };
            return { found: false, clicked: false, x: null, y: null, point: null };
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "门禁找色未命中应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不应点击获得额外奖励，实际输入 " + rt.state.inputCalls.length);
});

test("找色返回 clicked=true：非只读结果门禁阻断，不点击", function () {
    let rt = makeRuntime({
        findHandler: function (name) {
            if (name === "进入游戏") return { found: true, clicked: false, x: 357, y: 928, point: null };
            if (name === "获得额外奖励") return { found: true, clicked: true, x: 231, y: 917, point: null };
            if (name === "免费") return { found: true, clicked: false, x: 358, y: 869, point: null };
            return { found: false, clicked: false, x: null, y: null, point: null };
        }
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "clicked=true 应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不应点击获得额外奖励，实际输入 " + rt.state.inputCalls.length);
});

test("点击前包名不正确：G2 门禁阻断，不点击", function () {
    let rt = makeRuntime({
        packageSequence: [TARGET, TARGET, "com.other.app"]
    });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "包名不符应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "只发生进入游戏 1 次输入，实际 " + rt.state.inputCalls.length);
});

test("OCR 资源释放失败：G2 门禁阻断，不点击", function () {
    let rt = makeRuntime({ sessionReleaseThrowOnCall: 2 });
    assert(rt.status === "SAFETY_GATE_BLOCKED", "OCR 释放失败应阻断，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "不应点击获得额外奖励，实际输入 " + rt.state.inputCalls.length);
    assert(rt.state.result.counts.ocrDetectCalls === 2, "应已进入 G2 门禁 OCR（进入会话 + 额外奖励会话）");
});

test("inputTools 返回 false 不重试、不补点：总输入仍只有 1 次", function () {
    let rt = makeRuntime({
        inputResult: false
    });
    assert(rt.status === "ENTER_CLICK_FAILED", "状态应为 ENTER_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "失败后不得重试或补点，实际 " + rt.state.inputCalls.length);
});

test("inputTools 抛异常不重试、不换 API：总输入仍只有 1 次", function () {
    let rt = makeRuntime({
        inputThrow: new Error("mock input failure")
    });
    assert(rt.status === "ENTER_CLICK_FAILED", "状态应为 ENTER_CLICK_FAILED，实际 " + rt.status);
    assert(rt.state.inputCalls.length === 1, "异常后不得重试或补点，实际 " + rt.state.inputCalls.length);
});

console.log("SUMMARY: " + passCount + " PASS / " + failCount + " FAIL");
process.exit(failCount === 0 ? 0 : 1);
