/**
 * Phase 3.4.16
 * colors 内层点数组来源逐项隔离
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 外层数组始终为手写数组字面量；每组重新构造 mixedColors；每组仅替换一个内层点数组。
 * 九组均直接调用 imageTools.findMultiColors；每组独立 images.read()、独立 try/catch、独立 recycle()。
 */

log("[P3416] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let firstColor = "#55b335";
let threshold = 50;
let region = [240, 870, 240, 110];

// 必须与历史阶段完全一致，未改动
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';

let imageTools = require("image.js");

function describeError(e) {
    let out = {
        text: String(e)
    };

    try {
        if (e != null && e.name != null) {
            out.name = String(e.name);
        }
    } catch (eName) {
        out.name = "<unavailable>";
    }

    try {
        if (e != null && e.message != null) {
            out.message = String(e.message);
        }
    } catch (eMessage) {
        out.message = "<unavailable>";
    }

    try {
        if (e != null && e.stack != null) {
            out.stack = String(e.stack);
        }
    } catch (eStack) {
        out.stack = "<unavailable>";
    }

    return out;
}

function safeJson(value) {
    try {
        return JSON.stringify(value);
    } catch (e) {
        return "{\"serializeError\":\"" + String(e).replace(/"/g, "'") + "\"}";
    }
}

function valueType(value) {
    if (value == null) {
        return "null";
    }
    if (Array.isArray(value)) {
        return "array";
    }
    return typeof value;
}

function logJson(tag, value) {
    log(tag + safeJson(value));
}

// ------------------------------------------------------------
// 1. 解析 Helper
// ------------------------------------------------------------
let parsedConfig = null;
let parseError = null;

try {
    parsedConfig = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
} catch (eParse) {
    parseError = describeError(eParse);
}

let parsedReport = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelperUnchanged: ENTER_GAME_HELPER,
    firstColor: parsedConfig != null ? parsedConfig.firstColor : null,
    firstColorType: parsedConfig != null ? valueType(parsedConfig.firstColor) : "null",
    colorsType: parsedConfig != null ? valueType(parsedConfig.colors) : "null",
    colorsLength: parsedConfig != null && Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null,
    colorsJson: parsedConfig != null ? safeJson(parsedConfig.colors) : null,
    parsedColors: parsedConfig != null ? parsedConfig.colors : null,
    region: parsedConfig != null ? parsedConfig.region : null,
    thresholdValue: parsedConfig != null ? parsedConfig.threshold : null,
    thresholdType: parsedConfig != null ? valueType(parsedConfig.threshold) : "null"
};

logJson("[P3416] PARSED: ", parsedReport);

// ------------------------------------------------------------
// 2. 每组重新构造外层手写数组与八个手写内层数组，仅按索引替换一个内层数组
// ------------------------------------------------------------
function buildMixedColors(replacedIndex) {
    let mixedColors = [
        [2, -27, "#92dd48"],
        [-87, -32, "#caf069"],
        [88, 22, "#8fcf48"],
        [-80, 36, "#127410"],
        [49, 0, "#51ab32"],
        [50, 72, "#89323a"],
        [-154, 35, "#bfb361"],
        [-112, -43, "#827542"]
    ];

    if (replacedIndex != null) {
        mixedColors[replacedIndex] = parsedConfig.colors[replacedIndex];
    }

    return mixedColors;
}

function inspectPointArray(pointArray) {
    let out = {
        isArray: Array.isArray(pointArray),
        type: valueType(pointArray),
        length: null,
        elementTypes: [],
        json: safeJson(pointArray),
        values: pointArray
    };

    if (Array.isArray(pointArray)) {
        out.length = pointArray.length;

        for (let j = 0; j < pointArray.length; j++) {
            out.elementTypes.push(valueType(pointArray[j]));
        }
    }

    return out;
}

function inspectColors(colors, replacedIndex) {
    let out = {
        outerType: valueType(colors),
        outerIsArray: Array.isArray(colors),
        outerLength: Array.isArray(colors) ? colors.length : null,
        json: safeJson(colors),
        pointSources: [],
        points: []
    };

    if (!Array.isArray(colors)) {
        return out;
    }

    for (let i = 0; i < colors.length; i++) {
        let source = "handwrittenLiteral";

        if (replacedIndex != null && i === replacedIndex) {
            source = "parsed";
        }

        let pointInfo = inspectPointArray(colors[i]);
        pointInfo.index = i;
        pointInfo.source = source;
        out.pointSources.push(source);
        out.points.push(pointInfo);
    }

    return out;
}

// ------------------------------------------------------------
// 3. 九组独立调用
// ------------------------------------------------------------
function makeBaseGroup(caseId, seq, replacedIndex, colors) {
    let colorsInspection = inspectColors(colors, replacedIndex);

    return {
        caseId: caseId,
        seq: seq,
        replacedIndex: replacedIndex,
        replacementDescription: replacedIndex == null ? "none; all inner arrays handwritten literal" : "only inner index " + replacedIndex + " replaced by parsed.colors[" + replacedIndex + "]",
        pointSources: colorsInspection.pointSources,
        colorsInspection: colorsInspection,
        actualParams: {
            firstColor: firstColor,
            firstColorType: valueType(firstColor),
            colors: colors,
            colorsType: valueType(colors),
            colorsLength: Array.isArray(colors) ? colors.length : null,
            colorsJson: safeJson(colors),
            options: {
                region: region,
                threshold: threshold
            },
            optionsRegionType: valueType(region),
            optionsRegionIsArray: Array.isArray(region),
            optionsRegionLength: Array.isArray(region) ? region.length : null,
            optionsRegionJson: safeJson(region),
            optionsThreshold: threshold,
            optionsThresholdType: valueType(threshold)
        },
        callPath: "imageTools.findMultiColors(img, firstColor, colors, {region: region, threshold: threshold})",
        imagePath: inputPath,
        imageReadOk: false,
        imageReadError: null,
        imageRecycleAttempted: false,
        imageRecycleOk: false,
        recycleError: null,
        status: "UNKNOWN",
        caughtAt: null,
        error: null,
        x: null,
        y: null,
        pointText: null
    };
}

function runGroup(group, action) {
    let img = null;

    try {
        img = images.read(inputPath);
        group.imageReadOk = (img != null);
    } catch (eRead) {
        group.imageReadOk = false;
        group.imageReadError = describeError(eRead);
    }

    if (img == null) {
        if (group.imageReadError == null) {
            group.imageReadError = {
                text: "images.read returned null"
            };
        }
        group.status = "IMAGE_READ_FAILED";
        group.caughtAt = "images.read";
        logJson("[P3416] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3416] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", name=" + (group.error.name != null ? group.error.name : "null") + ", message=" + (group.error.message != null ? group.error.message : group.error.text));
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3416] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3416] CASE: ", group);
    return group;
}

let groups = [];

function runIndexedGroup(caseId, seq, replacedIndex) {
    let colors = buildMixedColors(replacedIndex);
    let g = makeBaseGroup(caseId, seq, replacedIndex, colors);

    runGroup(g, function (img, groupArg) {
        groupArg.caughtAt = "probe wrapper around imageTools.findMultiColors (" + caseId + ")";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                colors,
                {
                    region: region,
                    threshold: threshold
                }
            );

            if (point == null) {
                groupArg.status = "RETURN_NULL";
            } else {
                groupArg.status = "RETURN_POINT";
                groupArg.x = point.x;
                groupArg.y = point.y;
                groupArg.pointText = String(point);
            }
        } catch (eCall) {
            groupArg.caughtAt = "image.js.findMultiColors (" + caseId + ")";
            throw eCall;
        }
    });

    groups.push(g);
}

if (parsedConfig == null || !Array.isArray(parsedConfig.colors)) {
    let skipIds = ["A", "B0", "B1", "B2", "B3", "B4", "B5", "B6", "B7"];

    for (let s = 0; s < skipIds.length; s++) {
        let skipped = {
            caseId: skipIds[s],
            seq: s + 1,
            status: "SKIPPED_PARSE_FAILED",
            imageReadOk: false,
            imageRecycleOk: false,
            parseError: parseError
        };
        logJson("[P3416] CASE: ", skipped);
        groups.push(skipped);
    }
} else {
    runIndexedGroup("A", 1, null);
    runIndexedGroup("B0", 2, 0);
    runIndexedGroup("B1", 3, 1);
    runIndexedGroup("B2", 4, 2);
    runIndexedGroup("B3", 5, 3);
    runIndexedGroup("B4", 6, 4);
    runIndexedGroup("B5", 7, 5);
    runIndexedGroup("B6", 8, 6);
    runIndexedGroup("B7", 9, 7);
}

log("[P3416] GROUP_COUNT: " + groups.length);
log("[P3416] STATUS: ALL_GROUPS_DONE");
log("[P3416] END");
