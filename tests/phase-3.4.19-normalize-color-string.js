/**
 * Phase 3.4.19
 * normalizeHexColor 字符串返回值规范化与真实解析调用验证
 * 只读 Phase 3.4.8 已有截图；只调用 button.find(img, HELPER)，不点击、不输入。
 * 探测脚本不自行转换任何颜色；颜色只由生产代码 image.js 解析与传递。
 */

log("[P3419] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';

let buttonTools = require("button.js");
let imageTools = require("image.js");

function safeJson(value) {
    try {
        return JSON.stringify(value);
    } catch (eJson) {
        return "{\"serializeError\":\"" + String(eJson).replace(/"/g, "'") + "\"}";
    }
}

function describeError(e) {
    let out = {};

    try {
        out.name = e == null || e.name == null ? null : String(e.name);
    } catch (eName) {
        out.name = "<unavailable>";
    }

    try {
        out.message = e == null || e.message == null ? null : String(e.message);
    } catch (eMessage) {
        out.message = "<unavailable>";
    }

    try {
        out.stack = e == null || e.stack == null ? null : String(e.stack);
    } catch (eStack) {
        out.stack = "<unavailable>";
    }

    try {
        out.text = e == null ? null : String(e);
    } catch (eText) {
        out.text = "<unavailable>";
    }

    return out;
}

function buildParsedSummary(config) {
    let out = {
        parseOk: config != null,
        firstColor: config == null ? null : config.firstColor,
        firstColorType: config == null ? null : typeof config.firstColor,
        firstColorLength: config == null || typeof config.firstColor !== "string" ? null : config.firstColor.length,
        colorsIsArray: config != null && Array.isArray(config.colors),
        colorsLength: config != null && Array.isArray(config.colors) ? config.colors.length : null,
        colorsJson: config == null ? null : safeJson(config.colors),
        region: config == null ? null : config.region,
        threshold: config == null ? null : config.threshold,
        pointDetails: []
    };

    if (config != null && Array.isArray(config.colors)) {
        for (let i = 0; i < config.colors.length; i++) {
            let point = config.colors[i];
            let detail = {
                index: i,
                isArray: Array.isArray(point),
                length: point != null && Array.isArray(point) ? point.length : null,
                dx: point == null ? null : point[0],
                dxType: point == null ? null : typeof point[0],
                dy: point == null ? null : point[1],
                dyType: point == null ? null : typeof point[1],
                color: point == null ? null : point[2],
                colorType: point == null ? null : typeof point[2],
                colorLength: point != null && typeof point[2] === "string" ? point[2].length : null,
                pointJson: point == null ? null : safeJson(point)
            };
            out.pointDetails.push(detail);
        }
    }

    return out;
}

function buildFindSummary(result) {
    if (result == null) {
        return null;
    }

    let out = {
        found: result.found,
        clicked: result.clicked,
        x: result.x,
        y: result.y,
        pointIsNull: result.point == null,
        pointType: result.point == null ? null : typeof result.point,
        pointX: result.point == null ? null : result.point.x,
        pointY: result.point == null ? null : result.point.y,
        resultKeys: Object.keys(result),
        rawJson: safeJson(result)
    };

    return out;
}

log("[P3419] HELPER: " + ENTER_GAME_HELPER);

let parsedForEvidence = null;
let parseError = null;

try {
    parsedForEvidence = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
} catch (eParse) {
    parseError = describeError(eParse);
}

if (parseError != null) {
    log("[P3419] PARSE_EXCEPTION: " + safeJson(parseError));
} else {
    log("[P3419] PARSED: " + safeJson(buildParsedSummary(parsedForEvidence)));
}

let img = null;
let imageReadOk = false;
let imageReadError = null;

try {
    img = images.read(inputPath);
    imageReadOk = img != null;
} catch (eRead) {
    imageReadError = describeError(eRead);
    imageReadOk = false;
}

log("[P3419] IMAGE_READ: " + safeJson({
    path: inputPath,
    imageReadOk: imageReadOk,
    imageNull: img == null,
    imageReadError: imageReadError
}));

let buttonFindCalled = false;
let buttonFindResult = null;
let buildFindResultSummary = null;
let buttonFindError = null;

if (imageReadOk) {
    buttonFindCalled = true;

    try {
        buttonFindResult = buttonTools.find(img, ENTER_GAME_HELPER);
        buildFindResultSummary = buildFindSummary(buttonFindResult);
    } catch (eFind) {
        buttonFindError = describeError(eFind);
    }
}

if (buttonFindError != null) {
    log("[P3419] FIND_EXCEPTION: " + safeJson(buttonFindError));
} else if (buttonFindCalled) {
    log("[P3419] FIND_RESULT: " + safeJson(buildFindResultSummary));
} else {
    log("[P3419] FIND_SKIPPED: imageReadOk=false");
}

let imageRecycleOk = false;
let imageRecycleError = null;

if (img != null) {
    try {
        img.recycle();
        imageRecycleOk = true;
    } catch (eRecycle) {
        imageRecycleError = describeError(eRecycle);
        imageRecycleOk = false;
    }
}

log("[P3419] IMAGE_RECYCLE: " + safeJson({
    imageRecycleOk: imageRecycleOk,
    imageRecycleError: imageRecycleError
}));

let status = "UNKNOWN";

if (!imageReadOk) {
    status = "READ_FAILED";
} else if (buttonFindError != null) {
    status = "FIND_EXCEPTION";
} else if (buildFindResultSummary != null && buildFindResultSummary.found === true) {
    status = "BUTTON_FOUND_NO_CLICK";
} else if (buildFindResultSummary != null && buildFindResultSummary.found === false) {
    status = "BUTTON_NOT_FOUND";
} else {
    status = "FIND_RESULT_INVALID";
}

log("[P3419] SUMMARY: " + safeJson({
    helper: ENTER_GAME_HELPER,
    buttonFindCalled: buttonFindCalled,
    imageReadOk: imageReadOk,
    imageRecycleOk: imageRecycleOk,
    findError: buttonFindError,
    findResult: buildFindResultSummary,
    parsed: parseError == null ? buildParsedSummary(parsedForEvidence) : null,
    parseError: parseError,
    status: status,
    clicked: false
}));

log("[P3419] STATUS: " + status);
log("[P3419] END");
