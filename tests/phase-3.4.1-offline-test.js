/**
 * tests/phase-3.4.1-offline-test.js
 * Phase 3.4.1 模块依赖路径静态修正与离线回归（仅本机 Node，不是设备实测）
 *
 * 说明：
 * - 使用 Node 内置 fs/path/vm 加载生产 button.js；
 * - 只提供 ./image.js 与 ./input.js 两个 mock 模块；
 * - 不连接设备、不运行 Bot.js/Rhino、不执行 ADB、不启动游戏；
 * - Node mock 通过只证明静态依赖关系和封装逻辑符合预期，不代表设备运行时加载已通过。
 */

let fs = require("fs");
let path = require("path");
let vm = require("vm");

let repoRoot = path.resolve(__dirname, "..");
let passCount = 0;
let failCount = 0;

let firstData = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let secondData = '"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}';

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

function makeFirstConfig() {
    return {
        firstColor: "#55b335",
        colors: [
            [2, -27, "#92dd48"],
            [-87, -32, "#caf069"],
            [88, 22, "#8fcf48"],
            [-80, 36, "#127410"],
            [49, 0, "#51ab32"],
            [50, 72, "#89323a"],
            [-154, 35, "#bfb361"],
            [-112, -43, "#827542"]
        ],
        region: [240, 870, 240, 110],
        threshold: 26
    };
}

function makeSecondConfig() {
    return {
        firstColor: "#2a3d3e",
        colors: [
            [0, 1, "#2a3e40"],
            [-88, -33, "#82fede"],
            [86, -27, "#48e0c6"],
            [87, 21, "#3ad4b6"],
            [-98, 23, "#3ad4b6"],
            [-89, 9, "#25a8b2"],
            [-72, 33, "#114576"],
            [-25, 29, "#3ad4b6"],
            [52, 38, "#114576"]
        ],
        region: [117, 859, 228, 110],
        threshold: 26
    };
}

function createRuntime() {
    let state = {
        logs: [],
        requireCalls: [],
        parseCalls: [],
        parseError: null,
        parsedConfig: makeFirstConfig(),
        findCalls: [],
        findError: null,
        findResult: { x: 345, y: 934 },
        clickCalls: [],
        clickError: null,
        clickResult: true
    };

    let mockImageTools = {
        parseHelperFormat: function (data) {
            state.parseCalls.push(data);

            if (state.parseError != null) {
                throw state.parseError;
            }

            return state.parsedConfig;
        },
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
    };

    function mockInputTools(x, y) {
        state.clickCalls.push({ x: x, y: y });

        if (state.clickError != null) {
            throw state.clickError;
        }

        return state.clickResult;
    }

    let sandbox = {
        log: function (message) {
            state.logs.push(String(message));
        }
    };

    vm.createContext(sandbox);

    let filename = path.resolve(repoRoot, "button.js");
    let source = fs.readFileSync(filename, "utf8");
    let wrapped = "(function (exports, require, module, __filename, __dirname) {\n" + source + "\n})";
    let moduleObj = { exports: {} };
    let fn = new vm.Script(wrapped, { filename: filename }).runInContext(sandbox);

    function localRequire(request) {
        state.requireCalls.push(request);

        if (request === "./image.js") {
            return mockImageTools;
        }

        if (request === "./input.js") {
            return mockInputTools;
        }

        throw new Error("Unexpected require in Phase 3.4.1 offline test: " + request);
    }

    fn(moduleObj.exports, localRequire, moduleObj, filename, path.dirname(filename));

    return {
        state: state,
        source: source,
        button: moduleObj.exports
    };
}

test("R01 button.js 本地依赖路径已改为显式相对路径 ./image.js 和 ./input.js", function () {
    let rt = createRuntime();

    assert(rt.source.indexOf('require("./image.js")') >= 0, "must contain require(\"./image.js\")");
    assert(rt.source.indexOf('require("./input.js")') >= 0, "must contain require(\"./input.js\")");
    assert(!/require\s*\(\s*["']image\.js["']\s*\)/.test(rt.source), "must not contain bare require(\"image.js\")");
    assert(!/require\s*\(\s*["']input\.js["']\s*\)/.test(rt.source), "must not contain bare require(\"input.js\")");
});

test("R02 运行时只请求 ./image.js 与 ./input.js，顺序正确", function () {
    let rt = createRuntime();

    assert(rt.state.requireCalls.length === 2, "expected exactly 2 requires, got " + rt.state.requireCalls.length);
    assert(rt.state.requireCalls[0] === "./image.js", "first require must be ./image.js");
    assert(rt.state.requireCalls[1] === "./input.js", "second require must be ./input.js");
});

test("R03 button.js 仍导出 find 和 click 两个函数", function () {
    let rt = createRuntime();
    let keys = Object.keys(rt.button).sort();

    assert(typeof rt.button.find === "function", "find must be function");
    assert(typeof rt.button.click === "function", "click must be function");
    assert(keys.join(",") === "click,find", "exports keys changed: " + keys.join(","));
});

test("R04 Helper 字符串仍通过 imageTools.parseHelperFormat 解析", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeFirstConfig();
    rt.state.findResult = { x: 345, y: 934 };

    let result = rt.button.find({ id: "before-image" }, firstData);

    assert(rt.state.parseCalls.length === 1, "parseHelperFormat should be called once");
    assert(rt.state.parseCalls[0] === firstData, "parseHelperFormat must receive original Helper string unchanged");
    assert(result.found === true && result.clicked === false, "find result flags mismatch");
    assert(result.x === 345 && result.y === 934, "find coordinates mismatch");
});

test("R05 找到按钮时仍正确调用 imageTools.findMultiColors，参数不变", function () {
    let rt = createRuntime();
    let config = makeFirstConfig();
    let snapshot = JSON.stringify(config);
    rt.state.parsedConfig = config;
    rt.state.findResult = { x: 345, y: 934 };
    let img = { id: "img-1" };

    let result = rt.button.find(img, firstData);

    assert(rt.state.findCalls.length === 1, "findMultiColors should be called once");
    let call = rt.state.findCalls[0];
    assert(call.img === img, "img object mismatch");
    assert(call.firstColor === "#55b335", "firstColor mismatch");
    assert(call.colors.length === 8, "colors length mismatch");
    assert(call.colors[0].join(",") === "2,-27,#92dd48", "first offset point changed");
    assert(call.colors[7].join(",") === "-112,-43,#827542", "last offset point changed");
    assert(call.options.region.join(",") === "240,870,240,110", "region mismatch");
    assert(call.options.threshold === 26, "original threshold 26 mismatch");
    assert(result.found === true && result.clicked === false, "find flags mismatch");
    assert(JSON.stringify(config) === snapshot, "input config object must not be mutated");
});

test("R06 第二组 Helper 数据解析与 region/threshold 26 原样传递", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeSecondConfig();
    rt.state.findResult = { x: 200, y: 900 };

    let result = rt.button.find({ id: "after-image" }, secondData);

    assert(rt.state.parseCalls[0] === secondData, "second Helper string changed");
    let call = rt.state.findCalls[0];
    assert(call.firstColor === "#2a3d3e", "second firstColor mismatch");
    assert(call.colors.length === 9, "second colors length mismatch");
    assert(call.colors[0].join(",") === "0,1,#2a3e40", "second first offset changed");
    assert(call.colors[8].join(",") === "52,38,#114576", "second last offset changed");
    assert(call.options.region.join(",") === "117,859,228,110", "second region mismatch");
    assert(call.options.threshold === 26, "second threshold must remain 26");
    assert(result.found === true, "second find should succeed");
});

test("R07 显式覆盖 threshold=50 只影响本次 findMultiColors，原始配置仍为 26", function () {
    let rt = createRuntime();
    let config = makeFirstConfig();
    let snapshot = JSON.stringify(config);
    rt.state.parsedConfig = config;
    rt.state.findResult = { x: 345, y: 934 };

    rt.button.click({ id: "img" }, firstData, { threshold: 50 });

    assert(rt.state.findCalls.length === 1, "findMultiColors should be called once");
    assert(rt.state.findCalls[0].options.threshold === 50, "override threshold should be 50");
    assert(config.threshold === 26, "original config threshold must remain 26");
    assert(JSON.stringify(config) === snapshot, "config must not be mutated by threshold override");
    let logText = rt.state.logs.join("|");
    assert(logText.indexOf("原始 threshold: 26") >= 0, "original threshold log missing");
    assert(logText.indexOf("实际 threshold: 50") >= 0, "actual threshold log missing");
});

test("R08 点击仍调用 inputTools(x, y)，严格返回 true 时 clicked=true", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeFirstConfig();
    rt.state.findResult = { x: 345, y: 934 };
    rt.state.clickResult = true;

    let result = rt.button.click({ id: "img" }, firstData);

    assert(rt.state.clickCalls.length === 1, "inputTools should be called once");
    assert(rt.state.clickCalls[0].x === 345 && rt.state.clickCalls[0].y === 934, "click coordinates mismatch");
    assert(result.found === true, "found should be true");
    assert(result.clicked === true, "clicked should be true");
    assert(result.clickResult === true, "clickResult mismatch");
});

test("R09 未找到按钮时不调用 inputTools，返回 found=false/clicked=false", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeFirstConfig();
    rt.state.findResult = null;

    let result = rt.button.click({ id: "img" }, firstData);

    assert(result.found === false, "found should be false");
    assert(result.clicked === false, "clicked should be false");
    assert(result.x === null && result.y === null && result.point === null, "not-found coordinates must be null");
    assert(rt.state.clickCalls.length === 0, "inputTools must not be called when not found");
});

test("R10 点击返回值非严格 true（1、字符串、对象、false）时 clicked 仍然为 false", function () {
    let values = [1, "true", {}, false, null, undefined];

    for (let i = 0; i < values.length; i++) {
        let rt = createRuntime();
        rt.state.parsedConfig = makeFirstConfig();
        rt.state.findResult = { x: 10, y: 20 };
        rt.state.clickResult = values[i];

        let result = rt.button.click({ id: "img" }, firstData);

        assert(rt.state.clickCalls.length === 1, "inputTools should be called for case " + i);
        assert(result.clicked === false, "clicked must be false for non-true value case " + i + "; got " + String(values[i]));
        assert(result.clickResult === values[i], "clickResult must be preserved for case " + i);
    }
});

test("R11 options 非法额外字段仍明确抛 [BUTTON] 错误，行为不变", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeFirstConfig();

    assertThrows(function () {
        rt.button.click({ id: "img" }, firstData, { threshold: 50, region: [0, 0, 10, 10] });
    }, /\[BUTTON\].*options 只允许覆盖 threshold/, "extra options field should throw");

    assert(rt.state.findCalls.length === 0, "findMultiColors must not run when options invalid");
    assert(rt.state.clickCalls.length === 0, "inputTools must not run when options invalid");
});

test("R12 点击与解析异常仍按原行为包装为 [BUTTON] 错误", function () {
    let rt = createRuntime();
    rt.state.parsedConfig = makeFirstConfig();
    rt.state.clickError = new Error("mock click failure");

    assertThrows(function () {
        rt.button.click({ id: "img" }, firstData);
    }, /\[BUTTON\].*坐标点击失败.*mock click failure/, "click error should be wrapped");

    let rt2 = createRuntime();
    rt2.state.parseError = new Error("mock parse failure");

    assertThrows(function () {
        rt2.button.find({ id: "img" }, firstData);
    }, /\[BUTTON\].*解析 Helper 数据失败.*mock parse failure/, "parse error should be wrapped");
});

test("R13 button.js 不含禁用关键字、Node.js 生产依赖或硬编码 Helper 数据", function () {
    let rt = createRuntime();
    let forbiddenKeyword = new RegExp("\\bcon" + "st\\b");

    assert(!forbiddenKeyword.test(rt.source), "button.js must not contain forbidden keyword");
    assert(!/require\s*\(\s*["'](fs|path|vm|os|child_process)["']\s*\)/.test(rt.source), "button.js must not require Node.js modules");
    assert(rt.source.indexOf("#55b335") < 0, "button.js must not hard-code first Helper data");
    assert(rt.source.indexOf("#2a3d3e") < 0, "button.js must not hard-code second Helper data");
    assert(rt.source.indexOf("240, 870, 240, 110") < 0 && rt.source.indexOf("240,870,240,110") < 0, "button.js must not hard-code first region");
    assert(rt.source.indexOf("117, 859, 228, 110") < 0 && rt.source.indexOf("117,859,228,110") < 0, "button.js must not hard-code second region");
});

console.log("================================");
console.log("[PHASE34.1] offline test summary: " + passCount + " PASS / " + failCount + " FAIL");
console.log("================================");

if (failCount > 0) {
    process.exitCode = 1;
}
