/**
 * tests/phase-2.5-named-point-color.js
 * Phase 2.5 命名模板定点比色 detectsByName 静态测试
 *
 * 说明：
 * - 本文件只在本地 Node.js 中运行，使用 vm 加载 image.js 并用桩函数替换 images API。
 * - 不写入设备，不运行设备脚本，不调用真实截图/识别 API。
 * - Node.js 仅用于开发测试，不进入 Bot.js 运行代码。
 */

let fs = require("fs");
let path = require("path");
let vm = require("vm");

let passCount = 0;
let failCount = 0;

function check(name, condition) {
    if (condition) {
        passCount++;
        console.log("[TEST] PASS: " + name);
    } else {
        failCount++;
        console.log("[TEST] FAIL: " + name);
    }
}

function catchError(fn) {
    try {
        fn();
        return null;
    } catch (e) {
        return e;
    }
}

function isImageError(error) {
    return error != null && String(error.message).indexOf("[IMAGE]") === 0;
}

function isNormalizedColorPointArray(colors) {
    if (!Array.isArray(colors)) {
        return false;
    }

    for (let i = 0; i < colors.length; i++) {
        let point = colors[i];

        if (!Array.isArray(point) || point.length !== 3) {
            return false;
        }

        if (typeof point[0] !== "number" || typeof point[1] !== "number") {
            return false;
        }

        if (typeof point[2] !== "string" || point[2].length !== 7 || point[2].charAt(0) !== "#" || point[2] !== point[2].toLowerCase()) {
            return false;
        }
    }

    return true;
}

let imagePath = path.join(__dirname, "..", "image.js");
let imageSource = fs.readFileSync(imagePath, "utf8");

let logs = [];
let capturedDetects = [];
let capturedFindColors = [];
let capturedFindImage = [];
let nativeDetectsReturn = true;
let nativeFindColorsReturn = { x: 111, y: 222 };
let nativeFindImageReturn = { x: 33, y: 44 };

let stubImages = {
    detectsMultiColors: function (img, x, y, firstColor, colors, options) {
        capturedDetects.push({
            img: img,
            x: x,
            y: y,
            firstColor: firstColor,
            colors: colors,
            options: options
        });
        return nativeDetectsReturn;
    },
    findMultiColors: function (img, firstColor, colors, options) {
        capturedFindColors.push({
            img: img,
            firstColor: firstColor,
            colors: colors,
            options: options
        });
        return nativeFindColorsReturn;
    },
    findImage: function (img, template, options) {
        capturedFindImage.push({
            img: img,
            template: template,
            options: options
        });
        return nativeFindImageReturn;
    }
};

let sandbox = {
    module: { exports: {} },
    exports: {},
    images: stubImages,
    log: function (message) {
        logs.push(String(message));
    }
};

vm.createContext(sandbox);
vm.runInContext(imageSource, sandbox, { filename: imagePath });

let imageTools = sandbox.module.exports;
let templates = vm.runInContext("COLOR_TEMPLATES", sandbox);
let templatesSnapshot = JSON.stringify(templates);
let template = templates["登录按钮_绿"];

let expectedFirstColor = "#55b435";
let expectedColors = [
    [1, 0, "#55b435"],
    [0, 1, "#55b435"],
    [-1, 0, "#55b435"],
    [0, -1, "#55b435"]
];
let expectedThreshold = 0;

// ============================================================
// 1. 模块加载、导出与现有模板数据检查
// ============================================================
check("模块加载成功", imageTools != null);
check("detectsByName 导出存在且为 function", typeof imageTools.detectsByName === "function");
check("原有导出 detectsMultiColors 存在", typeof imageTools.detectsMultiColors === "function");
check("原有导出 findMultiColors 存在", typeof imageTools.findMultiColors === "function");
check("原有导出 findImage 存在", typeof imageTools.findImage === "function");
check("原有导出 findByName 存在", typeof imageTools.findByName === "function");
check("原有导出 parseHelperFormat 存在", typeof imageTools.parseHelperFormat === "function");
check("模板 登录按钮_绿 存在", template != null);
check("模板 登录按钮_绿 的 firstColor 为 #55b435", template.firstColor === expectedFirstColor);
check("模板 登录按钮_绿 的 colors 与预期一致", JSON.stringify(template.colors) === JSON.stringify(expectedColors));
check("模板 登录按钮_绿 的 threshold 为 0", template.threshold === expectedThreshold);

let fakeImg = { marker: "fake-image" };

// ============================================================
// 2. 使用 登录按钮_绿 的正常调用
// ============================================================
let validError = null;
let validResult = null;
capturedDetects.length = 0;
nativeDetectsReturn = true;

try {
    validResult = imageTools.detectsByName(fakeImg, 262, 924, "登录按钮_绿");
} catch (e) {
    validError = e;
}

check("正常调用未抛异常", validError == null);
check("底层返回 true 时包装函数返回 true", validResult === true);
check("正常调用原生 API 被调用一次", capturedDetects.length === 1);

let firstCall = capturedDetects.length > 0 ? capturedDetects[0] : null;

check("img 原样传递", firstCall != null && firstCall.img === fakeImg);
check("坐标 (262,924) 原样传递", firstCall != null && firstCall.x === 262 && firstCall.y === 924);
check("firstColor 与模板一致", firstCall != null && firstCall.firstColor === template.firstColor);
check("firstColor 值为 #55b435", firstCall != null && firstCall.firstColor === expectedFirstColor);
check("colors 与模板一致", firstCall != null && firstCall.colors === template.colors);
check("colors 内容与预期一致", firstCall != null && JSON.stringify(firstCall.colors) === JSON.stringify(expectedColors));
check("options 只包含 threshold", firstCall != null && firstCall.options != null && Object.keys(firstCall.options).length === 1 && Object.prototype.hasOwnProperty.call(firstCall.options, "threshold"));
check("threshold 与模板一致", firstCall != null && firstCall.options.threshold === template.threshold);
check("threshold 值为 0", firstCall != null && firstCall.options.threshold === expectedThreshold);
check("不传递 region", firstCall != null && firstCall.options.region === undefined);
check("日志包含多点比色开始", logs.join("\n").indexOf("[IMAGE] 多点比色开始: (262, 924)") >= 0);
check("日志包含多点比色结果 true", logs.join("\n").indexOf("[IMAGE] 多点比色结果: true") >= 0);

capturedDetects.length = 0;
nativeDetectsReturn = false;
let falseError = null;
let falseResult = null;

try {
    falseResult = imageTools.detectsByName(fakeImg, 262, 924, "登录按钮_绿");
} catch (e2) {
    falseError = e2;
}

check("底层返回 false 时调用未抛异常", falseError == null);
check("底层返回 false 时包装函数返回 false", falseResult === false);
check("false 调用原生 API 被调用一次", capturedDetects.length === 1);
check("false 调用后模板数据未被修改", JSON.stringify(templates) === templatesSnapshot);

// ============================================================
// 3. 模板名称校验（非法名称不得触发原生 API）
// ============================================================
function checkRejectedName(label, nameValue) {
    let beforeCount = capturedDetects.length;
    let error = catchError(function () {
        imageTools.detectsByName(fakeImg, 262, 924, nameValue);
    });

    check(label + "：抛出 [IMAGE] 错误", isImageError(error));
    check(label + "：未触发原生 API", capturedDetects.length === beforeCount);
    return error;
}

checkRejectedName("空模板名称", "");
checkRejectedName("非字符串模板名称 null", null);
checkRejectedName("非字符串模板名称 undefined", undefined);
checkRejectedName("非字符串模板名称数字", 123);
let missingTemplateError = checkRejectedName("不存在的模板名称", "不存在的模板");
check("不存在模板的错误信息包含模板名", missingTemplateError != null && String(missingTemplateError.message).indexOf("不存在的模板") >= 0);

// ============================================================
// 4. 非法坐标/图片由现有校验拒绝（不得触发原生 API）
// ============================================================
function checkRejectedCall(label, fn) {
    let beforeCount = capturedDetects.length;
    let error = catchError(fn);
    check(label + "：抛出 [IMAGE] 错误", isImageError(error));
    check(label + "：未触发原生 API", capturedDetects.length === beforeCount);
}

checkRejectedCall("非法图片 null", function () {
    imageTools.detectsByName(null, 262, 924, "登录按钮_绿");
});
checkRejectedCall("非法坐标 x=-1", function () {
    imageTools.detectsByName(fakeImg, -1, 924, "登录按钮_绿");
});
checkRejectedCall("非法坐标 x=720", function () {
    imageTools.detectsByName(fakeImg, 720, 924, "登录按钮_绿");
});
checkRejectedCall("非法坐标 y=-1", function () {
    imageTools.detectsByName(fakeImg, 262, -1, "登录按钮_绿");
});
checkRejectedCall("非法坐标 y=1280", function () {
    imageTools.detectsByName(fakeImg, 262, 1280, "登录按钮_绿");
});
checkRejectedCall("非法坐标 x=1.5", function () {
    imageTools.detectsByName(fakeImg, 1.5, 924, "登录按钮_绿");
});
checkRejectedCall("非法坐标 y 为字符串", function () {
    imageTools.detectsByName(fakeImg, 262, "924", "登录按钮_绿");
});
checkRejectedCall("非法坐标 x=Infinity", function () {
    imageTools.detectsByName(fakeImg, Infinity, 924, "登录按钮_绿");
});

// ============================================================
// 5. 非法颜色参数与非法 threshold 由现有 detectsMultiColors 校验拒绝
//    现有唯一模板数据合法且不能修改模板数据，因此直接验证现有校验入口。
// ============================================================
let colorSnapshot = JSON.stringify(template.colors);
let optionsSnapshot = JSON.stringify({ threshold: template.threshold });

checkRejectedCall("非法基准颜色（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#12345", template.colors, { threshold: 0 });
});
checkRejectedCall("空颜色点数组（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", [], { threshold: 0 });
});
checkRejectedCall("非法偏移点颜色（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", [[1, 0, "#12345"]], { threshold: 0 });
});
checkRejectedCall("非法偏移点格式（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", [[1, 0]], { threshold: 0 });
});
checkRejectedCall("非法 threshold 300（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", template.colors, { threshold: 300 });
});
checkRejectedCall("非法 threshold -1（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", template.colors, { threshold: -1 });
});
checkRejectedCall("非法 threshold 非数字（现有校验入口）", function () {
    imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", template.colors, { threshold: "10" });
});

// ============================================================
// 6. 不修改传入参数与模板原始数据
// ============================================================
let localColors = [
    [1, 0, "#55b435"],
    [0, 1, "#55b435"]
];
let localColorsSnapshot = JSON.stringify(localColors);
let localOptions = { threshold: 4 };
let localOptionsSnapshot = JSON.stringify(localOptions);
capturedDetects.length = 0;
nativeDetectsReturn = true;

let localResult = imageTools.detectsMultiColors(fakeImg, 262, 924, "#55b435", localColors, localOptions);

check("现有 detectsMultiColors 正常返回 true", localResult === true);
check("传入 colors 未被修改", JSON.stringify(localColors) === localColorsSnapshot);
check("传入 options 未被修改", JSON.stringify(localOptions) === localOptionsSnapshot);
check("模板 colors 未被修改", JSON.stringify(template.colors) === colorSnapshot);
check("模板 threshold 未被修改", JSON.stringify({ threshold: template.threshold }) === optionsSnapshot);
check("全部测试后模板数据未被修改", JSON.stringify(templates) === templatesSnapshot);

// ============================================================
// 7. 旧接口回归测试
// ============================================================
let findByNameError = null;
let findByNameResult = null;
capturedFindColors.length = 0;

try {
    findByNameResult = imageTools.findByName(fakeImg, "登录按钮_绿");
} catch (e3) {
    findByNameError = e3;
}

check("findByName 正常调用未抛异常", findByNameError == null);
check("findByName 返回底层 Point", findByNameResult === nativeFindColorsReturn);
check("findByName 调用底层 findMultiColors 一次", capturedFindColors.length === 1);
check("findByName 传递模板 firstColor", capturedFindColors.length > 0 && capturedFindColors[0].firstColor === template.firstColor);
check("findByName 传递模板 colors", capturedFindColors.length > 0 && capturedFindColors[0].colors === template.colors);
check("findByName 传递模板 region 和 threshold", capturedFindColors.length > 0 && JSON.stringify(capturedFindColors[0].options) === JSON.stringify({ region: template.region, threshold: template.threshold }));

let findByNameError2 = catchError(function () {
    imageTools.findByName(fakeImg, "不存在的模板");
});
check("findByName 不存在模板仍抛出 [IMAGE] 错误", isImageError(findByNameError2));

let findMultiColorsError = null;
let findMultiColorsResult = null;
capturedFindColors.length = 0;

try {
    findMultiColorsResult = imageTools.findMultiColors(fakeImg, "#55b435", template.colors, { threshold: 0 });
} catch (e4) {
    findMultiColorsError = e4;
}

check("findMultiColors 正常调用未抛异常", findMultiColorsError == null);
check("findMultiColors 返回底层 Point", findMultiColorsResult === nativeFindColorsReturn);
check("findMultiColors 调用底层一次", capturedFindColors.length === 1);

let findImageError = null;
let findImageResult = null;
let fakeTemplate = { marker: "fake-template" };
capturedFindImage.length = 0;

try {
    findImageResult = imageTools.findImage(fakeImg, fakeTemplate, { threshold: 0.9 });
} catch (e5) {
    findImageError = e5;
}

check("findImage 正常调用未抛异常", findImageError == null);
check("findImage 返回底层 Point", findImageResult === nativeFindImageReturn);
check("findImage 调用底层一次", capturedFindImage.length === 1);
check("findImage 参数原样传递", capturedFindImage.length > 0 && capturedFindImage[0].img === fakeImg && capturedFindImage[0].template === fakeTemplate && capturedFindImage[0].options.threshold === 0.9);

let format1 = 'new array("dm/449/909","399,859,584,1001","0059c7","58|16|ffffff,5|38|0059c7,85|42|f1f0fa",0.9,1)';
let format2 = '"#0059c7",[[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]],{region:[399,859,185,142],threshold:[26]}';
let parsed1 = imageTools.parseHelperFormat(format1);
let parsed2 = imageTools.parseHelperFormat(format2);

check("parseHelperFormat 格式 1 基准色正确", parsed1.firstColor === "#0059c7");
check("parseHelperFormat 格式 1 颜色点数量正确", parsed1.colors.length === 3);
check("parseHelperFormat 格式 1 region 正确", JSON.stringify(parsed1.region) === JSON.stringify([399, 859, 185, 142]));
check("parseHelperFormat 格式 1 threshold 正确", parsed1.threshold === 26);
check("parseHelperFormat 格式 1 meta 正确", parsed1.meta.format === "dm" && parsed1.meta.source === "dm/449/909" && parsed1.meta.extra === "1");
check("parseHelperFormat 格式 2 基准色正确", parsed2.firstColor === "#0059c7");
check("parseHelperFormat 格式 2 颜色点数量正确", parsed2.colors.length === 3);
check("parseHelperFormat 格式 2 region 正确", JSON.stringify(parsed2.region) === JSON.stringify([399, 859, 185, 142]));
check("parseHelperFormat 格式 2 threshold 正确", parsed2.threshold === 26);
check("parseHelperFormat 格式 2 meta 正确", parsed2.meta.format === "autojs");

let expectedFormat1Colors = [[58, 16, "#ffffff"], [5, 38, "#0059c7"], [85, 42, "#f1f0fa"]];
let expectedFormat2Colors = [[58, 16, "#ffffff"], [5, 38, "#0059c7"], [85, 42, "#f1f0fa"]];
check("Phase 3.4.19 格式 1 完整 colors 值与顺序不变", JSON.stringify(parsed1.colors) === JSON.stringify(expectedFormat1Colors));
check("Phase 3.4.19 格式 1 颜色点结构与颜色类型/小写/长度正确", isNormalizedColorPointArray(parsed1.colors));
check("Phase 3.4.19 格式 1 基准色类型/长度/小写/前缀正确", typeof parsed1.firstColor === "string" && parsed1.firstColor.length === 7 && parsed1.firstColor === parsed1.firstColor.toLowerCase() && parsed1.firstColor.charAt(0) === "#");
check("Phase 3.4.19 格式 2 完整 colors 值与顺序不变", JSON.stringify(parsed2.colors) === JSON.stringify(expectedFormat2Colors));
check("Phase 3.4.19 格式 2 颜色点结构与颜色类型/小写/长度正确", isNormalizedColorPointArray(parsed2.colors));
check("Phase 3.4.19 格式 2 基准色类型/长度/小写/前缀正确", typeof parsed2.firstColor === "string" && parsed2.firstColor.length === 7 && parsed2.firstColor === parsed2.firstColor.toLowerCase() && parsed2.firstColor.charAt(0) === "#");

let badFormatError = catchError(function () {
    imageTools.parseHelperFormat("not a helper format");
});
check("parseHelperFormat 非法格式抛出 [IMAGE] 错误", isImageError(badFormatError));

// ============================================================
// 8. 总结
// ============================================================
console.log("[TEST] 通过: " + passCount + "，失败: " + failCount);

if (failCount === 0) {
    console.log("[TEST] PHASE 2.5 NAMED POINT COLOR TEST SUCCESS");
} else {
    console.log("[TEST] PHASE 2.5 NAMED POINT COLOR TEST FAILED");
    process.exitCode = 1;
}
