/**
 * tests/phase-2.4-detects-multicolors.js
 * Phase 2.4 定点多点比色封装测试脚本（静态验证用）
 *
 * 说明：
 * - 本文件只做静态验证，未获明确授权前不在设备上运行。
 * - 所有参数校验测试都先临时替换 images.detectsMultiColors 为桩函数，
 *   确保不合法参数在进入原生 API 前就被拦截，不会调用真实图像识别 API。
 * - 合法参数传递测试同样使用桩函数，只验证调用参数和返回值原样透传。
 */

let imageTools = require("image.js");

let passCount = 0;
let failCount = 0;

function check(name, condition) {
    if (condition) {
        passCount++;
        log("[TEST] PASS: " + name);
    } else {
        failCount++;
        log("[TEST] FAIL: " + name);
    }
}

function throwsImageError(fn) {
    try {
        fn();
        return false;
    } catch (e) {
        return e != null && String(e.message).indexOf("[IMAGE]") === 0;
    }
}

// ============================================================
// 1. 模块加载与导出接口检查
// ============================================================
check("模块加载：require('image.js') 成功", imageTools != null);
check("新导出接口：detectsMultiColors 存在且为 function", typeof imageTools.detectsMultiColors === "function");
check("原有导出接口：findMultiColors 存在", typeof imageTools.findMultiColors === "function");
check("原有导出接口：findImage 存在", typeof imageTools.findImage === "function");
check("原有导出接口：findByName 存在", typeof imageTools.findByName === "function");
check("原有导出接口：parseHelperFormat 存在", typeof imageTools.parseHelperFormat === "function");

// ============================================================
// 2. 临时替换原生 API，隔离真实图像识别
// ============================================================
let originalNative = images.detectsMultiColors;
let nativeCallCount = 0;
let nativeReturnValue = true;
let capturedArgs = null;
let fakeNative = function (img, x, y, firstColor, colors, options) {
    nativeCallCount++;
    capturedArgs = {
        img: img,
        x: x,
        y: y,
        firstColor: firstColor,
        colors: colors,
        options: options
    };
    return nativeReturnValue;
};

let nativePatched = false;
try {
    images.detectsMultiColors = fakeNative;
    nativePatched = (images.detectsMultiColors === fakeNative);
} catch (patchError) {
    nativePatched = false;
}

function checkRejected(name, fn) {
    let before = nativeCallCount;
    let rejected = throwsImageError(fn);
    check(name + "：抛出 [IMAGE] 错误", rejected);
    check(name + "：未调用原生 API", nativeCallCount === before);
}

log("[TEST] 临时替换 images.detectsMultiColors: " + nativePatched);
check("可临时替换 images.detectsMultiColors 以隔离真实识别", nativePatched);

if (nativePatched) {
    try {
        let fakeImg = { marker: "fake-image" };
        let validFirstColor = "#55B435";
        let validColors = [
            [1, 0, "#55B435"],
            [0, 1, "#55B435"],
            [-1, 0, "#55B435"],
            [0, -1, "#55B435"]
        ];
        let validOptions = { threshold: 0 };

        // ============================================================
        // 3. 参数校验测试（全部在进入原生 API 前拦截）
        // ============================================================
        checkRejected("空图片对象 null", function () {
            imageTools.detectsMultiColors(null, 262, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("空图片对象 undefined", function () {
            imageTools.detectsMultiColors(undefined, 262, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("x 非整数 1.5", function () {
            imageTools.detectsMultiColors(fakeImg, 1.5, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 非整数 924.5", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924.5, validFirstColor, validColors, validOptions);
        });

        checkRejected("x 非数字字符串", function () {
            imageTools.detectsMultiColors(fakeImg, "262", 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 非数字字符串", function () {
            imageTools.detectsMultiColors(fakeImg, 262, "924", validFirstColor, validColors, validOptions);
        });

        checkRejected("x 为 Infinity", function () {
            imageTools.detectsMultiColors(fakeImg, Infinity, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("x 为 -Infinity", function () {
            imageTools.detectsMultiColors(fakeImg, -Infinity, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 为 Infinity", function () {
            imageTools.detectsMultiColors(fakeImg, 262, Infinity, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 为 -Infinity", function () {
            imageTools.detectsMultiColors(fakeImg, 262, -Infinity, validFirstColor, validColors, validOptions);
        });

        checkRejected("x 超出屏幕下界 -1", function () {
            imageTools.detectsMultiColors(fakeImg, -1, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 超出屏幕下界 -1", function () {
            imageTools.detectsMultiColors(fakeImg, 262, -1, validFirstColor, validColors, validOptions);
        });

        checkRejected("x 超出屏幕上界 720", function () {
            imageTools.detectsMultiColors(fakeImg, 720, 924, validFirstColor, validColors, validOptions);
        });

        checkRejected("y 超出屏幕上界 1280", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 1280, validFirstColor, validColors, validOptions);
        });

        checkRejected("非法基准颜色 #12345", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, "#12345", validColors, validOptions);
        });

        checkRejected("非法基准颜色数字 0x1000000", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, 0x1000000, validColors, validOptions);
        });

        checkRejected("空颜色点数组", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, [], validOptions);
        });

        checkRejected("非法偏移点格式 [1, 0]", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, [[1, 0]], validOptions);
        });

        checkRejected("非法偏移点 dx 1.5", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, [[1.5, 0, "#55B435"]], validOptions);
        });

        checkRejected("非法偏移点 dy Infinity", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, [[0, Infinity, "#55B435"]], validOptions);
        });

        checkRejected("非法偏移点颜色", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, [[1, 0, "#12345"]], validOptions);
        });

        checkRejected("非法 threshold 300", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, validColors, { threshold: 300 });
        });

        checkRejected("非法 threshold -1", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, validColors, { threshold: -1 });
        });

        checkRejected("非法 threshold 非数字", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, validColors, { threshold: "10" });
        });

        checkRejected("非法 options 非对象", function () {
            imageTools.detectsMultiColors(fakeImg, 262, 924, validFirstColor, validColors, "bad-options");
        });

        log("[TEST] 参数校验阶段原生 API 调用次数: " + nativeCallCount);
        check("参数校验阶段原生 API 调用次数为 0", nativeCallCount === 0);

        // ============================================================
        // 4. 合法参数传递测试（仅进入桩函数，不调用真实原生 API）
        // ============================================================
        let colorsSnapshot = JSON.stringify(validColors);
        let optionsSnapshot = JSON.stringify(validOptions);
        let validResult = null;
        let validError = null;

        nativeReturnValue = true;
        capturedArgs = null;
        try {
            validResult = imageTools.detectsMultiColors(
                fakeImg,
                262,
                924,
                validFirstColor,
                validColors,
                validOptions
            );
        } catch (validCallError) {
            validError = validCallError;
        }

        check("合法参数调用未抛异常", validError == null);
        check("合法参数返回原生 true", validResult === true);
        check("原生 API 被调用一次", nativeCallCount === 1);
        check("img 原样传给原生 API", capturedArgs != null && capturedArgs.img === fakeImg);
        check("x 原样传给原生 API", capturedArgs != null && capturedArgs.x === 262);
        check("y 原样传给原生 API", capturedArgs != null && capturedArgs.y === 924);
        check("firstColor 原样传给原生 API", capturedArgs != null && capturedArgs.firstColor === validFirstColor);
        check("colors 原样传给原生 API", capturedArgs != null && capturedArgs.colors === validColors);
        check("options 原样传给原生 API", capturedArgs != null && capturedArgs.options === validOptions);
        check("colors 未被修改", JSON.stringify(validColors) === colorsSnapshot);
        check("options 未被修改", JSON.stringify(validOptions) === optionsSnapshot);

        // 验证返回 false 时也不做转换，并验证含 region 的合法 options 可透传
        let regionOptions = {
            region: [0, 0, 720, 1280],
            threshold: 4
        };
        let regionOptionsSnapshot = JSON.stringify(regionOptions);
        let falseResult = null;
        let falseError = null;

        nativeReturnValue = false;
        capturedArgs = null;
        try {
            falseResult = imageTools.detectsMultiColors(
                fakeImg,
                262,
                924,
                validFirstColor,
                validColors,
                regionOptions
            );
        } catch (regionCallError) {
            falseError = regionCallError;
        }

        check("含 region 的 options 合法调用未抛异常", falseError == null);
        check("原生返回 false 时封装返回 false", falseResult === false);
        check("原生 API 第二次被调用", nativeCallCount === 2);
        check("region options 原样传给原生 API", capturedArgs != null && capturedArgs.options === regionOptions);
        check("region options 未被修改", JSON.stringify(regionOptions) === regionOptionsSnapshot);
    } finally {
        images.detectsMultiColors = originalNative;
    }

    check("临时替换已恢复为原生 API", images.detectsMultiColors === originalNative);
} else {
    log("[TEST] 无法临时替换 images.detectsMultiColors，跳过调用测试（不冒险调用真实原生 API）");
}

// ============================================================
// 5. 总结
// ============================================================
log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    log("[TEST] PHASE 2.4 DETECTS MULTICOLORS TEST SUCCESS");
} else {
    log("[TEST] PHASE 2.4 DETECTS MULTICOLORS TEST FAILED");
}
