/**
 * tests/phase-3.1-offline-test.js
 * Phase 3.1 离线模拟验证（仅本机执行，不是设备实测）
 *
 * 说明：
 * - 使用 Node 内置 fs/path/vm 加载生产 JS 文件；
 * - 通过轻量 mock 提供 images / click / $plugins 全局对象；
 * - 不调用 Bot.js 设备 API，不执行 engines.run_file，不进行 ADB 操作。
 */

let fs = require("fs");
let path = require("path");
let vm = require("vm");

let repoRoot = path.resolve(__dirname, "..");
let passCount = 0;
let failCount = 0;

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

function createRuntime() {
    let state = {
        logs: [],
        findCalls: [],
        findResult: null,
        findError: null,
        clickCalls: [],
        clickResult: true,
        clickError: null,
        pluginLoadCalls: [],
        pluginLoadError: null,
        pluginModule: null,
        nativeDetectCalls: 0,
        nativeReleaseCalls: 0
    };

    let sandbox = {
        log: function (message) {
            state.logs.push(String(message));
        },
        images: {
            findMultiColors: function (img, firstColor, colors, options) {
                state.findCalls.push({
                    img: img,
                    firstColor: firstColor,
                    colors: colors,
                    options: options
                });

                if (state.findError != null) {
                    throw state.findError;
                }

                return state.findResult;
            }
        },
        click: function (x, y) {
            state.clickCalls.push({ x: x, y: y });

            if (state.clickError != null) {
                throw state.clickError;
            }

            return state.clickResult;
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
            if (request === "image.js" || request === "./image.js") {
                return loadModule("image.js");
            }

            if (request === "input.js" || request === "./input.js") {
                return loadModule("input.js");
            }

            if (request === "button.js" || request === "./button.js") {
                return loadModule("button.js");
            }

            if (request === "ocr.js" || request === "./ocr.js") {
                return loadModule("ocr.js");
            }

            throw new Error("Unexpected require in offline test: " + request);
        }

        fn(moduleObj.exports, localRequire, moduleObj, filename, path.dirname(filename));
        return moduleObj.exports;
    }

    return {
        state: state,
        load: loadModule
    };
}

let firstData = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let secondData = '"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}';

function makePoint(x, y) {
    return { x: x, y: y };
}

test("B01 button.js 模块可加载，导出 find 和 click", function () {
    let rt = createRuntime();
    let button = rt.load("button.js");
    assert(typeof button.find === "function", "find must be function");
    assert(typeof button.click === "function", "click must be function");
});

test("B02 Helper 字符串解析后调用正确的找色接口，默认 threshold=26", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    let button = rt.load("button.js");

    let result = button.find({}, firstData);

    assert(rt.state.findCalls.length === 1, "findMultiColors should be called once");
    let call = rt.state.findCalls[0];
    assert(call.firstColor === "#55b335", "firstColor mismatch");
    assert(call.colors.length === 8, "colors length mismatch");
    assert(call.options.region.join(",") === "240,870,240,110", "region mismatch");
    assert(call.options.threshold === 26, "default threshold mismatch");
    assert(result.found === true && result.clicked === false, "find result flags mismatch");
    assert(result.x === 345 && result.y === 934, "point coords mismatch");
    assert(rt.state.logs.join("|").indexOf("原始 threshold: 26") >= 0, "original threshold log missing");
    assert(rt.state.logs.join("|").indexOf("实际 threshold: 26") >= 0, "actual threshold log missing");
});

test("B03 第一组原始数据解析后颜色、偏移、region、threshold 均原样保留", function () {
    let rt = createRuntime();
    let imageTools = rt.load("image.js");
    let config = imageTools.parseHelperFormat(firstData);

    assert(config.firstColor === "#55b335", "firstColor changed");
    assert(config.colors.length === 8, "colors length changed");
    assert(config.colors[0][0] === 2 && config.colors[0][1] === -27 && config.colors[0][2] === "#92dd48", "first offset changed");
    assert(config.colors[7][0] === -112 && config.colors[7][1] === -43 && config.colors[7][2] === "#827542", "last offset changed");
    assert(config.region.join(",") === "240,870,240,110", "region changed");
    assert(config.threshold === 26, "threshold changed");
});

test("B04 第二组原始数据解析后颜色、偏移、region、threshold 均原样保留", function () {
    let rt = createRuntime();
    let imageTools = rt.load("image.js");
    let config = imageTools.parseHelperFormat(secondData);

    assert(config.firstColor === "#2a3d3e", "firstColor changed");
    assert(config.colors.length === 9, "colors length changed");
    assert(config.colors[0][0] === 0 && config.colors[0][1] === 1 && config.colors[0][2] === "#2a3e40", "first offset changed");
    assert(config.colors[8][0] === 52 && config.colors[8][1] === 38 && config.colors[8][2] === "#114576", "last offset changed");
    assert(config.region.join(",") === "117,859,228,110", "region changed");
    assert(config.threshold === 26, "threshold changed");
});

test("B05 已解析对象输入不修改调用方原对象", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(100, 200);
    let button = rt.load("button.js");
    let config = {
        firstColor: "#2a3d3e",
        colors: [[0, 1, "#2a3e40"]],
        region: [117, 859, 228, 110],
        threshold: 26
    };
    let snapshot = JSON.stringify(config);

    let result = button.find({}, config);

    assert(result.found === true, "should find");
    assert(JSON.stringify(config) === snapshot, "input config was mutated");
    assert(rt.state.findCalls[0].firstColor === "#2a3d3e", "object firstColor mismatch");
});

test("B06 找到后 click 调用 input.js 并保留严格 true 点击结果", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    rt.state.clickResult = true;
    let button = rt.load("button.js");

    let result = button.click({}, firstData);

    assert(rt.state.clickCalls.length === 1, "input should be called once");
    assert(rt.state.clickCalls[0].x === 345 && rt.state.clickCalls[0].y === 934, "click coords mismatch");
    assert(result.found === true && result.clicked === true, "click flags mismatch");
    assert(result.clickResult === true, "clickResult mismatch");
});

test("B07 未找到不点击，返回 found=false", function () {
    let rt = createRuntime();
    rt.state.findResult = null;
    rt.state.clickResult = true;
    let button = rt.load("button.js");

    let result = button.click({}, firstData);

    assert(rt.state.clickCalls.length === 0, "input must not be called when not found");
    assert(result.found === false && result.clicked === false, "not-found flags mismatch");
    assert(result.x === null && result.y === null && result.point === null, "not-found fields mismatch");
});

test("B08 底层点击返回 false 时如实反映，不伪装成未找到或成功", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    rt.state.clickResult = false;
    let button = rt.load("button.js");

    let result = button.click({}, firstData);

    assert(rt.state.clickCalls.length === 1, "input should be called once");
    assert(result.found === true, "found must remain true");
    assert(result.clicked === false, "clicked must be false");
    assert(result.x === 345 && result.y === 934, "coords must remain");
    assert(result.clickResult === false, "raw click result must be preserved");
});

test("B09 显式 threshold=50 只覆盖 threshold，不修改原配置", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    let button = rt.load("button.js");
    let config = {
        firstColor: "#55b335",
        colors: [[2, -27, "#92dd48"]],
        region: [240, 870, 240, 110],
        threshold: 26
    };
    let snapshot = JSON.stringify(config);

    let result = button.click({}, config, { threshold: 50 });

    assert(result.found === true && result.clicked === true, "click result mismatch");
    assert(rt.state.findCalls[0].options.threshold === 50, "override threshold mismatch");
    assert(rt.state.findCalls[0].options.region.join(",") === "240,870,240,110", "region must not change");
    assert(config.threshold === 26, "original config threshold was mutated");
    assert(JSON.stringify(config) === snapshot, "original config was mutated");
    assert(rt.state.logs.join("|").indexOf("原始 threshold: 26") >= 0, "original threshold log missing");
    assert(rt.state.logs.join("|").indexOf("实际 threshold: 50") >= 0, "actual threshold log missing");
});

test("B10 options 不允许覆盖 region 或颜色", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    let button = rt.load("button.js");

    assertThrows(function () {
        button.click({}, firstData, { region: [0, 0, 10, 10] });
    }, /\[BUTTON\].*只允许覆盖 threshold/, "options.region should be rejected");

    assert(rt.state.findCalls.length === 0, "findMultiColors must not be called after invalid options");
    assert(rt.state.clickCalls.length === 0, "input must not be called after invalid options");
});

test("B11 非法输入能明确报错", function () {
    let rt = createRuntime();
    let button = rt.load("button.js");

    assertThrows(function () {
        button.find(null, firstData);
    }, /\[BUTTON\].*img/, "null img should throw");

    assertThrows(function () {
        button.find({}, "not a helper format");
    }, /\[BUTTON\].*解析 Helper 数据失败/, "invalid helper string should throw");

    assertThrows(function () {
        button.find({}, { firstColor: "#fff" });
    }, /\[BUTTON\].*colors/, "invalid config should throw");
});

test("B12 底层找色异常会被发现，且不会点击", function () {
    let rt = createRuntime();
    rt.state.findError = new Error("find boom");
    let button = rt.load("button.js");

    assertThrows(function () {
        button.click({}, firstData);
    }, /\[BUTTON\].*多点找色失败.*find boom/, "find error should be wrapped");

    assert(rt.state.clickCalls.length === 0, "input must not be called after find error");
});

test("B13 底层点击异常会被发现", function () {
    let rt = createRuntime();
    rt.state.findResult = makePoint(345, 934);
    rt.state.clickError = new Error("click boom");
    let button = rt.load("button.js");

    assertThrows(function () {
        button.click({}, firstData);
    }, /\[BUTTON\].*坐标点击失败.*click boom/, "click error should be wrapped");
});

test("O01 ocr.js 模块可加载，导出 create", function () {
    let rt = createRuntime();
    let ocr = rt.load("ocr.js");
    assert(typeof ocr.create === "function", "create must be function");
});

test("O02 插件缺失时 create 抛出明确 [OCR] 错误", function () {
    let rt = createRuntime();
    rt.state.pluginLoadError = new Error("plugin not found");
    let ocr = rt.load("ocr.js");

    assertThrows(function () {
        ocr.create();
    }, /\[OCR\].*MLKitOCR 插件加载失败/, "missing plugin should throw [OCR] error");
});

test("O03 插件加载调用正确的包名，且不会访问内置 $ocr", function () {
    let rt = createRuntime();

    function FakeMLKitOCR() {
        this.detect = function () {
            rt.state.nativeDetectCalls++;
        };
        this.release = function () {
            rt.state.nativeReleaseCalls++;
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();

    assert(rt.state.pluginLoadCalls.length === 1, "plugin load should be called once");
    assert(rt.state.pluginLoadCalls[0] === "org.autojs.autojspro.plugin.mlkit.ocr", "plugin package mismatch");
    assert(typeof session.detect === "function" && typeof session.release === "function", "session API mismatch");
});

test("O04 插件导出不是构造函数时 create 报错", function () {
    let rt = createRuntime();
    rt.state.pluginModule = {};
    let ocr = rt.load("ocr.js");

    assertThrows(function () {
        ocr.create();
    }, /\[OCR\].*不是构造函数/, "non-function plugin export should throw");
});

test("O05 插件构造函数抛错时 create 报错", function () {
    let rt = createRuntime();

    rt.state.pluginModule = function () {
        throw new Error("ctor boom");
    };

    let ocr = rt.load("ocr.js");

    assertThrows(function () {
        ocr.create();
    }, /\[OCR\].*创建 MLKitOCR 实例失败.*ctor boom/, "constructor error should be wrapped");
});

test("O06 release 调用原生释放一次，重复调用安全", function () {
    let rt = createRuntime();

    function FakeMLKitOCR() {
        this.detect = function () {
            rt.state.nativeDetectCalls++;
        };
        this.release = function () {
            rt.state.nativeReleaseCalls++;
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();

    session.release();
    session.release();
    session.release();

    assert(rt.state.nativeReleaseCalls === 1, "native release should be called once");
});

test("O07 release 后再次 detect 明确报错", function () {
    let rt = createRuntime();

    function FakeMLKitOCR() {
        this.detect = function () {
            rt.state.nativeDetectCalls++;
        };
        this.release = function () {
            rt.state.nativeReleaseCalls++;
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();

    session.release();

    assertThrows(function () {
        session.detect({ getWidth: function () { return 720; }, getHeight: function () { return 1280; } }, {
            region: [290, 290, 140, 50],
            keywords: ["放置", "奖励"]
        });
    }, /\[OCR\].*已释放/, "detect after release should throw");

    assert(rt.state.nativeDetectCalls === 0, "native detect must not be called");
});

test("O08 detect 有效参数下调用原生 detect；原生返回非数组时明确报错且不伪造结果", function () {
    let rt = createRuntime();

    function FakeMLKitOCR() {
        this.detect = function () {
            rt.state.nativeDetectCalls++;
        };
        this.release = function () {
            rt.state.nativeReleaseCalls++;
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();
    let fakeImg = { getWidth: function () { return 720; }, getHeight: function () { return 1280; } };

    assertThrows(function () {
        session.detect(fakeImg);
    }, /\[OCR\].*MLKitOCR 返回值不是数组（实际类型: undefined）/, "non-array native OCR result should throw");

    assert(rt.state.nativeDetectCalls === 1, "native detect should be called once for valid image");
});

test("O09 detect 校验空 img 参数，并包装原生 detect 异常", function () {
    let rt = createRuntime();
    let nativeError = null;

    function FakeMLKitOCR() {
        this.detect = function () {
            rt.state.nativeDetectCalls++;

            if (nativeError != null) {
                throw nativeError;
            }
        };
        this.release = function () {
            rt.state.nativeReleaseCalls++;
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();
    let fakeImg = { getWidth: function () { return 720; }, getHeight: function () { return 1280; } };

    assertThrows(function () {
        session.detect(null);
    }, /\[OCR\].*img 不能为空/, "null img should throw");

    assertThrows(function () {
        session.detect(undefined);
    }, /\[OCR\].*img 不能为空/, "undefined img should throw");

    assert(rt.state.nativeDetectCalls === 0, "native detect must not be called for empty img");

    nativeError = new Error("native detect boom");
    assertThrows(function () {
        session.detect(fakeImg);
    }, /\[OCR\].*MLKitOCR 识别失败.*native detect boom/, "native detect error should be wrapped");

    assert(rt.state.nativeDetectCalls === 1, "native detect should be called once for valid image");
});

test("O10 release 原生抛错时给出 [OCR] 错误，后续重复 release 仍安全", function () {
    let rt = createRuntime();

    function FakeMLKitOCR() {
        this.detect = function () {};
        this.release = function () {
            rt.state.nativeReleaseCalls++;
            throw new Error("release boom");
        };
    }

    rt.state.pluginModule = FakeMLKitOCR;
    let ocr = rt.load("ocr.js");
    let session = ocr.create();

    assertThrows(function () {
        session.release();
    }, /\[OCR\].*释放 OCR 实例失败.*release boom/, "native release error should be wrapped");

    session.release();
    assert(rt.state.nativeReleaseCalls === 1, "native release must not be retried after failure");
});

console.log("PHASE 3.1 OFFLINE TEST SUMMARY: " + passCount + " PASS / " + failCount + " FAIL");

if (failCount > 0) {
    process.exit(1);
}
