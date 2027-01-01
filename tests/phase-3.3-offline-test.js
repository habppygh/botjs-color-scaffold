/**
 * tests/phase-3.3-offline-test.js
 * Phase 3.3 离线模拟验证（仅本机 Node 执行，不是设备实测）
 *
 * 说明：
 * - 使用 Node 内置 fs/path/vm 加载生产 JS 文件；
 * - 通过轻量 mock 提供全局对象与 require 模块；
 * - 不调用 Bot.js 设备 API，不执行 engines.run_file，不进行 ADB 操作；
 * - 不运行真实游戏流程，不点击真实按钮。
 */

let fs = require("fs");
let path = require("path");
let vm = require("vm");

let repoRoot = path.resolve(__dirname, "..");
let passCount = 0;
let failCount = 0;

let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let REWARD_HELPER = '"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}';

function assert(condition, message) {
    if (!condition) {
        throw new Error(message || "assert failed");
    }
}

function assertThrows(fn, pattern, message) {
    let thrown = null;

    try {
        fn();
    } catch (e) {
        thrown = e;
    }

    assert(thrown != null, message || "expected exception was not thrown");
    assert(pattern.test(String(thrown.message || thrown)), (message || "unexpected error") + ": " + String(thrown.message || thrown));
}

function test(name, fn) {
    try {
        fn();
        passCount++;
        console.log("[PASS] " + name);
    } catch (e) {
        failCount++;
        console.log("[FAIL] " + name + " -> " + String(e.message || e));
    }
}

// ==================== OCR 模块离线测试环境 ====================

function createOcrRuntime() {
    let state = {
        logs: [],
        pluginLoadCalls: [],
        pluginLoadError: null,
        pluginModule: null,
        nativeDetectCalls: [],
        nativeDetectResult: [],
        nativeDetectError: null,
        nativeReleaseCalls: 0,
        nativeReleaseError: null
    };

    function MockMLKitOCR() {
        state.instanceCount = (state.instanceCount || 0) + 1;
    }

    MockMLKitOCR.prototype.detect = function (img) {
        state.nativeDetectCalls.push(img);

        if (state.nativeDetectError != null) {
            throw state.nativeDetectError;
        }

        return state.nativeDetectResult;
    };

    MockMLKitOCR.prototype.release = function () {
        state.nativeReleaseCalls++;

        if (state.nativeReleaseError != null) {
            throw state.nativeReleaseError;
        }
    };

    state.pluginModule = MockMLKitOCR;

    let sandbox = {
        log: function (message) {
            state.logs.push(String(message));
        },
        $plugins: {
            load: function (packageName) {
                state.pluginLoadCalls.push(packageName);

                if (state.pluginLoadError != null) {
                    throw state.pluginLoadError;
                }

                return state.pluginModule;
            }
        }
    };

    vm.createContext(sandbox);
    let cache = {};

    function loadModule(name) {
        let filename = path.isAbsolute(name) ? name : path.resolve(repoRoot, name);

        if (cache[filename] != null) {
            return cache[filename].exports;
        }

        let moduleObj = { exports: {} };
        cache[filename] = moduleObj;

        let source = fs.readFileSync(filename, "utf8");
        let wrapped = "(function (exports, require, module, __filename, __dirname) {\n" + source + "\n})";
        let script = new vm.Script(wrapped, { filename: filename });
        let fn = script.runInContext(sandbox);

        function localRequire(request) {
            throw new Error("Unexpected require in ocr offline test: " + request);
        }

        fn(moduleObj.exports, localRequire, moduleObj, filename, path.dirname(filename));
        return moduleObj.exports;
    }

    return {
        state: state,
        sandbox: sandbox,
        load: loadModule
    };
}

// ==================== main.js 离线测试环境 ====================

function makeEnterSuccess() {
    return { found: true, clicked: true, x: 345, y: 934, point: { x: 345, y: 934 }, clickResult: true };
}

function makeEnterNotFound() {
    return { found: false, clicked: false, x: null, y: null, point: null };
}

function makeEnterClickFailed() {
    return { found: true, clicked: false, x: 345, y: 934, point: { x: 345, y: 934 }, clickResult: false };
}

function makeRewardSuccess() {
    return { found: true, clicked: true, x: 200, y: 900, point: { x: 200, y: 900 }, clickResult: true };
}

function makeRewardNotFound() {
    return { found: false, clicked: false, x: null, y: null, point: null };
}

function makeRewardClickFailed() {
    return { found: true, clicked: false, x: 200, y: 900, point: { x: 200, y: 900 }, clickResult: false };
}

function createMainRuntime(options) {
    let opts = options || {};

    let state = {
        logs: [],
        sleepCalls: [],
        buttonCalls: [],
        clipCalls: [],
        captureCalls: [],
        cropRecycleCalls: 0,
        cropRecycleObjects: [],
        ocrCreateCalls: 0,
        ocrDetectCalls: 0,
        ocrDetectArgs: [],
        ocrReleaseCalls: 0,
        ocrReleaseObjects: [],
        autoGrantCalls: 0,
        launchCalls: 0,
        autoGranted: opts.autoGranted !== undefined ? opts.autoGranted : true,
        autoGrantError: opts.autoGrantError || null,
        launchResult: opts.launchResult !== undefined ? opts.launchResult : {
            success: true,
            packageName: "com.test.game",
            waitMs: 20000,
            launchMethod: "name"
        },
        launchError: opts.launchError || null,
        currentPackage: opts.currentPackage !== undefined ? opts.currentPackage : "com.test.game",
        buttonResults: opts.buttonResults ? opts.buttonResults.slice() : [],
        buttonErrorOnCall: opts.buttonErrorOnCall !== undefined ? opts.buttonErrorOnCall : -1,
        ocrResults: opts.ocrResults !== undefined ? opts.ocrResults : [{ text: "放置", confidence: 0.8 }],
        ocrDetectError: opts.ocrDetectError || null,
        ocrCreateError: opts.ocrCreateError || null,
        clipError: opts.clipError || null,
        clipNull: opts.clipNull === true,
        recycleError: opts.recycleError || null,
        releaseError: opts.releaseError || null
    };

    let cropObject = {
        id: "crop",
        recycled: false,
        recycle: function () {
            state.cropRecycleCalls++;
            state.cropRecycleObjects.push(this);
            this.recycled = true;

            if (state.recycleError != null) {
                throw state.recycleError;
            }
        }
    };

    let ocrSession = {
        id: "ocr-session",
        detect: function (img) {
            state.ocrDetectCalls++;
            state.ocrDetectArgs.push(img);

            if (state.ocrDetectError != null) {
                throw state.ocrDetectError;
            }

            return state.ocrResults;
        },
        release: function () {
            state.ocrReleaseCalls++;
            state.ocrReleaseObjects.push(this);

            if (state.releaseError != null) {
                throw state.releaseError;
            }
        }
    };

    let sandbox = {
        log: function (message) {
            state.logs.push(String(message));
        },
        sleep: function (ms) {
            state.sleepCalls.push(ms);
        },
        engines: {
            myEngine: function () {
                return {
                    cwd: function () {
                        return "/mock/workspace";
                    }
                };
            }
        },
        currentPackage: function () {
            return state.currentPackage;
        },
        currentActivity: function () {
            return "com.test.Activity";
        },
        captureScreen: function () {
            let index = state.captureCalls.length;
            state.captureCalls.push({ index: index });
            return { id: "screen-" + index };
        },
        images: {
            clip: function (img, x, y, width, height) {
                state.clipCalls.push({
                    img: img,
                    x: x,
                    y: y,
                    width: width,
                    height: height
                });

                if (state.clipError != null) {
                    throw state.clipError;
                }

                if (state.clipNull) {
                    return null;
                }

                return cropObject;
            }
        }
    };

    vm.createContext(sandbox);

    let source = fs.readFileSync(path.resolve(repoRoot, "main.js"), "utf8");
    let wrapped = "(function (exports, require, module, __filename, __dirname) {\n" + source + "\n})";
    let moduleObj = { exports: {} };
    let fn = new vm.Script(wrapped, { filename: "main.js" }).runInContext(sandbox);

    function localRequire(request) {
        if (request === "auto.js") {
            return function () {
                state.autoGrantCalls++;

                if (state.autoGrantError != null) {
                    throw state.autoGrantError;
                }

                return state.autoGranted;
            };
        }

        if (request === "app.js") {
            return function () {
                state.launchCalls++;

                if (state.launchError != null) {
                    throw state.launchError;
                }

                return state.launchResult;
            };
        }

        if (request === "button.js") {
            return {
                click: function (img, data, options) {
                    let callIndex = state.buttonCalls.length;
                    let optionsSnapshot = null;

                    if (options != null) {
                        optionsSnapshot = { threshold: options.threshold };
                    }

                    state.buttonCalls.push({
                        img: img,
                        data: data,
                        hasOptions: options !== undefined,
                        options: optionsSnapshot
                    });

                    if (state.buttonErrorOnCall === callIndex) {
                        throw new Error("mock button error on call " + callIndex);
                    }

                    if (state.buttonResults.length > 0) {
                        return state.buttonResults.shift();
                    }

                    if (callIndex === 0) {
                        return makeEnterSuccess();
                    }

                    return makeRewardSuccess();
                }
            };
        }

        if (request === "ocr.js") {
            return {
                create: function () {
                    state.ocrCreateCalls++;

                    if (state.ocrCreateError != null) {
                        throw state.ocrCreateError;
                    }

                    return ocrSession;
                }
            };
        }

        throw new Error("Unexpected require in main offline test: " + request);
    }

    fn(moduleObj.exports, localRequire, moduleObj, "main.js", path.dirname("main.js"));

    return {
        state: state,
        load: function () {
            return moduleObj.exports;
        }
    };
}

function statusLines(state) {
    let lines = [];

    for (let i = 0; i < state.logs.length; i++) {
        if (state.logs[i].indexOf("[MAIN] STATUS: ") === 0) {
            lines.push(state.logs[i].substring("[MAIN] STATUS: ".length));
        }
    }

    return lines;
}

function runMain(options) {
    let rt = createMainRuntime(options);
    let lines = statusLines(rt.state);
    assert(lines.length === 1, "expected exactly one STATUS line, got " + lines.length);
    rt.state.status = lines[0];
    return rt.state;
}

// ==================== OCR 模块测试 ====================

test("O01 ocr.js 模块可加载并导出 create", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    assert(ocrTools != null && typeof ocrTools.create === "function", "create must be function");
});

test("O02 create() 加载官方包名并构造实例；detect(img) 原样返回原生数组", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();
    let image = { id: "crop-image" };
    let nativeArray = [{ text: "放置", confidence: 0.75, bounds: { left: 7, top: 16 } }];
    rt.state.nativeDetectResult = nativeArray;

    let result = session.detect(image);

    assert(rt.state.pluginLoadCalls.length === 1, "plugin load should be called once");
    assert(rt.state.pluginLoadCalls[0] === "org.autojs.autojspro.plugin.mlkit.ocr", "plugin package mismatch");
    assert(rt.state.instanceCount === 1, "native OCR instance should be constructed once");
    assert(rt.state.nativeDetectCalls.length === 1, "native detect should be called once");
    assert(rt.state.nativeDetectCalls[0] === image, "native detect must receive same image object");
    assert(result === nativeArray, "detect must return the original native array reference");
    assert(rt.sandbox.$ocr === undefined, "ocr.js must not require built-in $ocr");
});

test("O03 detect(img) 对空 img 明确报错且不调用原生 detect", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();

    assertThrows(function () {
        session.detect(null);
    }, /\[OCR\].*img 不能为空/, "null img should throw");

    assertThrows(function () {
        session.detect(undefined);
    }, /\[OCR\].*img 不能为空/, "undefined img should throw");

    assert(rt.state.nativeDetectCalls.length === 0, "native detect must not be called for empty img");
});

test("O04 detect(img) 遇到原生返回非数组时明确报错，不伪装成功", function () {
    let values = [{}, null, "not-array", 123, true];
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();

    for (let i = 0; i < values.length; i++) {
        rt.state.nativeDetectResult = values[i];
        assertThrows(function () {
            session.detect({ id: "img-" + i });
        }, /\[OCR\].*返回值不是数组/, "non-array result should throw");
    }

    assert(rt.state.nativeDetectCalls.length === values.length, "each non-array case should call native detect");
});

test("O05 原生 detect 抛异常时包装为明确的 [OCR] 错误", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();
    rt.state.nativeDetectError = new Error("native crash");

    assertThrows(function () {
        session.detect({ id: "crop" });
    }, /\[OCR\].*MLKitOCR 识别失败.*native crash/, "native exception should be wrapped");
});

test("O06 release() 幂等，重复调用只释放原生实例一次", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();

    session.release();
    session.release();
    session.release();

    assert(rt.state.nativeReleaseCalls === 1, "native release should be called once");
});

test("O07 已释放会话不能继续 detect，且重复 release 仍安全", function () {
    let rt = createOcrRuntime();
    let ocrTools = rt.load("ocr.js");
    let session = ocrTools.create();
    rt.state.nativeDetectResult = [];

    session.release();

    assertThrows(function () {
        session.detect({ id: "crop-after-release" });
    }, /\[OCR\].*已释放/, "detect after release should throw");

    session.release();
    assert(rt.state.nativeReleaseCalls === 1, "second release must not call native release again");
    assert(rt.state.nativeDetectCalls.length === 0, "native detect must not run after release");
});

test("O08 插件加载失败、导出非函数、构造异常均明确报 [OCR] 错误", function () {
    let rt1 = createOcrRuntime();
    rt1.state.pluginLoadError = new Error("load failed");
    assertThrows(function () {
        rt1.load("ocr.js").create();
    }, /\[OCR\].*加载失败/, "plugin load failure should throw");

    let rt2 = createOcrRuntime();
    rt2.state.pluginModule = { notAFunction: true };
    assertThrows(function () {
        rt2.load("ocr.js").create();
    }, /\[OCR\].*不是构造函数/, "non-function plugin should throw");

    let rt3 = createOcrRuntime();
    function BadOCR() {
        throw new Error("constructor failed");
    }
    rt3.state.pluginModule = BadOCR;
    assertThrows(function () {
        rt3.load("ocr.js").create();
    }, /\[OCR\].*创建 MLKitOCR 实例失败.*constructor failed/, "constructor failure should throw");
});

test("O09 缺少 $plugins.load 环境时明确报错", function () {
    let sandbox = { log: function () {} };
    vm.createContext(sandbox);
    let source = fs.readFileSync(path.resolve(repoRoot, "ocr.js"), "utf8");
    let wrapped = "(function (exports, require, module, __filename, __dirname) {\n" + source + "\n})";
    let moduleObj = { exports: {} };
    let fn = new vm.Script(wrapped, { filename: "ocr.js" }).runInContext(sandbox);
    fn(moduleObj.exports, function () { throw new Error("no require"); }, moduleObj, "ocr.js", ".");

    assertThrows(function () {
        moduleObj.exports.create();
    }, /\[OCR\].*不支持 \$plugins\.load/, "missing $plugins should throw");
});

// ==================== main.js 流程测试 ====================

test("M01 完整流程：放置命中 + 第一组实际 threshold 50 + 第二组默认 26 + 等待 5000ms + 清理", function () {
    let state = runMain({
        ocrResults: [{ text: "放置", confidence: 0.71 }]
    });

    assert(state.status === "FLOW_SUCCESS", "status should be FLOW_SUCCESS, got " + state.status);
    assert(state.buttonCalls.length === 2, "should click enter then reward, got calls=" + state.buttonCalls.length);

    let enterCall = state.buttonCalls[0];
    assert(enterCall.data === ENTER_GAME_HELPER, "enter helper must equal original user data");
    assert(ENTER_GAME_HELPER.indexOf("threshold:[26]") >= 0, "enter helper original threshold must remain 26");
    assert(enterCall.hasOptions === true, "enter click must pass options");
    assert(enterCall.options.threshold === 50, "enter actual threshold passed must be 50");

    let rewardCall = state.buttonCalls[1];
    assert(rewardCall.data === REWARD_HELPER, "reward helper must equal original user data");
    assert(REWARD_HELPER.indexOf("threshold:[26]") >= 0, "reward helper original threshold must remain 26");
    assert(rewardCall.hasOptions === false, "reward click must not pass threshold override");

    assert(state.sleepCalls.indexOf(20000) >= 0, "launch wait 20000ms must remain");
    assert(state.sleepCalls.indexOf(5000) >= 0, "OCR wait must include 5000ms");
    assert(state.clipCalls.length === 1, "clip must be called once");
    assert(state.clipCalls[0].x === 290 && state.clipCalls[0].y === 290 && state.clipCalls[0].width === 140 && state.clipCalls[0].height === 50, "clip region must be [290,290,140,50]");
    assert(state.clipCalls[0].img.id === "screen-1", "clip must use second screenshot");
    assert(state.ocrDetectCalls === 1, "OCR detect must be called once");
    assert(state.ocrDetectArgs[0] === state.clipCalls[0].img || state.ocrDetectArgs[0].id === "crop", "OCR detect must receive crop image");
    assert(state.cropRecycleCalls === 1, "crop must be recycled once");
    assert(state.ocrReleaseCalls === 1, "OCR session must be released once");
    assert(state.logs.join("|").indexOf("OCR[0] text=放置") >= 0, "OCR text should be logged");
    assert(state.logs.join("|").indexOf("confidence=0.71") >= 0, "OCR confidence should be logged");
});

test("M02 仅命中「奖励」也允许点击第二按钮（OR 判断）", function () {
    let state = runMain({
        ocrResults: [{ text: "奖励", confidence: 0.88 }]
    });

    assert(state.status === "FLOW_SUCCESS", "status should be FLOW_SUCCESS, got " + state.status);
    assert(state.buttonCalls.length === 2, "reward click should run when 奖励 matches");
    assert(state.cropRecycleCalls === 1 && state.ocrReleaseCalls === 1, "crop and OCR must be cleaned up");
});

test("M03 两个关键词都不命中时不点击第二按钮，状态 OCR_KEYWORD_NOT_FOUND", function () {
    let state = runMain({
        ocrResults: [{ text: "确定", confidence: 0.9 }, { text: "取消", confidence: 0.8 }]
    });

    assert(state.status === "OCR_KEYWORD_NOT_FOUND", "status should be OCR_KEYWORD_NOT_FOUND, got " + state.status);
    assert(state.buttonCalls.length === 1, "reward button must not be clicked");
    assert(state.cropRecycleCalls === 1, "crop must be recycled");
    assert(state.ocrReleaseCalls === 1, "OCR must be released");
    assert(state.logs.join("|").indexOf("不点击奖励按钮") >= 0, "should log no reward click");
});

test("M04 进入游戏按钮找不到时立即停止，不等待 5000ms、不 OCR、不点第二按钮", function () {
    let state = runMain({
        buttonResults: [makeEnterNotFound()],
        ocrResults: [{ text: "放置", confidence: 0.9 }]
    });

    assert(state.status === "ENTER_BUTTON_NOT_FOUND", "status should be ENTER_BUTTON_NOT_FOUND, got " + state.status);
    assert(state.buttonCalls.length === 1, "must stop after enter button not found");
    assert(state.sleepCalls.indexOf(5000) < 0, "must not sleep 5000ms after enter failure");
    assert(state.clipCalls.length === 0, "must not clip/OCR after enter failure");
    assert(state.ocrCreateCalls === 0 && state.ocrDetectCalls === 0 && state.ocrReleaseCalls === 0, "must not create/use OCR after enter failure");
    assert(state.cropRecycleCalls === 0, "no crop to recycle");
});

test("M05 进入游戏点击失败时立即停止，不等待 5000ms、不 OCR、不点第二按钮", function () {
    let state = runMain({
        buttonResults: [makeEnterClickFailed()],
        ocrResults: [{ text: "放置", confidence: 0.9 }]
    });

    assert(state.status === "ENTER_BUTTON_CLICK_FAILED", "status should be ENTER_BUTTON_CLICK_FAILED, got " + state.status);
    assert(state.buttonCalls.length === 1, "must stop after enter click failed");
    assert(state.sleepCalls.indexOf(5000) < 0, "must not sleep 5000ms after enter click fail");
    assert(state.clipCalls.length === 0, "must not clip/OCR after enter click fail");
    assert(state.ocrCreateCalls === 0 && state.ocrDetectCalls === 0 && state.ocrReleaseCalls === 0, "must not create/use OCR after enter click fail");
});

test("M06 OCR 命中但第二按钮找不到时不报成功，返回 REWARD_BUTTON_NOT_FOUND", function () {
    let state = runMain({
        buttonResults: [makeEnterSuccess(), makeRewardNotFound()],
        ocrResults: [{ text: "放置奖励", confidence: 0.76 }]
    });

    assert(state.status === "REWARD_BUTTON_NOT_FOUND", "status should be REWARD_BUTTON_NOT_FOUND, got " + state.status);
    assert(state.status !== "FLOW_SUCCESS", "must not report success");
    assert(state.buttonCalls.length === 2, "reward find/click attempt should be exactly one");
    assert(state.cropRecycleCalls === 1 && state.ocrReleaseCalls === 1, "crop and OCR must be cleaned up");
});

test("M07 OCR 命中但第二按钮点击失败时不报成功，返回 REWARD_BUTTON_CLICK_FAILED", function () {
    let state = runMain({
        buttonResults: [makeEnterSuccess(), makeRewardClickFailed()],
        ocrResults: [{ text: "奖励", confidence: 0.76 }]
    });

    assert(state.status === "REWARD_BUTTON_CLICK_FAILED", "status should be REWARD_BUTTON_CLICK_FAILED, got " + state.status);
    assert(state.status !== "FLOW_SUCCESS", "must not report success");
    assert(state.buttonCalls.length === 2, "reward click should be attempted exactly once");
    assert(state.cropRecycleCalls === 1 && state.ocrReleaseCalls === 1, "crop and OCR must be cleaned up");
});

test("M08 OCR 返回非数组时失败为 OCR_FAILED，并释放 crop 与 OCR", function () {
    let state = runMain({
        ocrResults: { text: "放置", confidence: 0.9 }
    });

    assert(state.status === "OCR_FAILED", "status should be OCR_FAILED, got " + state.status);
    assert(state.buttonCalls.length === 1, "must not click reward after OCR failure");
    assert(state.cropRecycleCalls === 1, "crop must be recycled on OCR non-array failure");
    assert(state.ocrReleaseCalls === 1, "OCR session must be released on OCR non-array failure");
});

test("M09 OCR 原生异常时失败为 OCR_FAILED，并尝试释放 crop 与 OCR", function () {
    let state = runMain({
        ocrDetectError: new Error("native boom")
    });

    assert(state.status === "OCR_FAILED", "status should be OCR_FAILED, got " + state.status);
    assert(state.buttonCalls.length === 1, "must not click reward after OCR exception");
    assert(state.cropRecycleCalls === 1, "crop must be recycled on OCR exception");
    assert(state.ocrReleaseCalls === 1, "OCR session must be released on OCR exception");
    assert(state.logs.join("|").indexOf("native boom") >= 0, "OCR exception should be logged");
});

test("M10 OCR create 抛异常时仍回收已创建的 crop，且不点击第二按钮", function () {
    let state = runMain({
        ocrCreateError: new Error("create boom")
    });

    assert(state.status === "OCR_FAILED", "status should be OCR_FAILED, got " + state.status);
    assert(state.buttonCalls.length === 1, "must not click reward after OCR create failure");
    assert(state.clipCalls.length === 1, "clip should have been attempted before create");
    assert(state.cropRecycleCalls === 1, "crop must be recycled when OCR create throws");
    assert(state.ocrDetectCalls === 0, "detect must not run when create throws");
    assert(state.ocrReleaseCalls === 0, "no session to release when create throws");
});

test("M11 images.clip 抛异常时返回 OCR_FAILED，不调用第二按钮、不创建 OCR 会话", function () {
    let state = runMain({
        clipError: new Error("clip boom")
    });

    assert(state.status === "OCR_FAILED", "status should be OCR_FAILED, got " + state.status);
    assert(state.buttonCalls.length === 1, "must not click reward after clip failure");
    assert(state.ocrCreateCalls === 0, "must not create OCR session when clip fails");
    assert(state.ocrDetectCalls === 0 && state.ocrReleaseCalls === 0, "must not detect/release when clip fails");
    assert(state.cropRecycleCalls === 0, "no crop object to recycle when clip fails");
});

test("M12 crop.recycle 与 OCR release 都抛异常时仍分别尝试清理", function () {
    let state = runMain({
        ocrDetectError: new Error("detect boom"),
        recycleError: new Error("recycle boom"),
        releaseError: new Error("release boom")
    });

    assert(state.status === "OCR_FAILED", "status should remain OCR_FAILED");
    assert(state.cropRecycleCalls === 1, "crop recycle must be attempted once even if it throws");
    assert(state.ocrReleaseCalls === 1, "OCR release must be attempted once even if recycle throws");
    assert(state.logs.join("|").indexOf("recycle boom") >= 0, "recycle error should be logged");
    assert(state.logs.join("|").indexOf("release boom") >= 0, "release error should be logged");
});

test("M13 OCR 返回空数组时视为未命中关键词，不点击第二按钮", function () {
    let state = runMain({
        ocrResults: []
    });

    assert(state.status === "OCR_KEYWORD_NOT_FOUND", "status should be OCR_KEYWORD_NOT_FOUND, got " + state.status);
    assert(state.buttonCalls.length === 1, "reward button must not be clicked for empty OCR result");
    assert(state.cropRecycleCalls === 1 && state.ocrReleaseCalls === 1, "crop and OCR must be cleaned up");
});

test("M14 前台包名不一致时停止流程，不截图、不点击按钮、不 OCR", function () {
    let state = runMain({
        currentPackage: "com.other.app"
    });

    assert(state.status === "PACKAGE_MISMATCH", "status should be PACKAGE_MISMATCH, got " + state.status);
    assert(state.buttonCalls.length === 0, "must not click buttons when package mismatches");
    assert(state.captureCalls.length === 0, "must not capture after package mismatch");
    assert(state.ocrCreateCalls === 0, "must not create OCR after package mismatch");
});

test("M15 app 启动失败时停止流程，不等待启动时间、不截图、不点击按钮", function () {
    let state = runMain({
        launchResult: { success: false, packageName: "com.test.game", waitMs: 20000 }
    });

    assert(state.status === "LAUNCH_FAILED", "status should be LAUNCH_FAILED, got " + state.status);
    assert(state.sleepCalls.indexOf(20000) < 0, "must not sleep launch wait when launch fails");
    assert(state.buttonCalls.length === 0 && state.captureCalls.length === 0, "must not capture/click after launch failure");
});

test("M16 截图授权失败时停止流程，不启动游戏", function () {
    let state = runMain({
        autoGranted: false
    });

    assert(state.status === "AUTO_AUTH_FAILED", "status should be AUTO_AUTH_FAILED, got " + state.status);
    assert(state.launchCalls === 0, "must not launch game when auto auth fails");
    assert(state.buttonCalls.length === 0, "must not click buttons when auto auth fails");
});

console.log("================================");
console.log("[PHASE33] offline test summary: " + passCount + " PASS / " + failCount + " FAIL");
console.log("================================");

if (failCount > 0) {
    process.exitCode = 1;
}
