/**
 * Phase 3.4.18
 * parsed 颜色字符串的重新构造与运行时来源隔离
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 六组：A、P、S1、S2、S3、S4。
 * 每组重新构造完整八点数组；只在索引 0 的颜色来源上使用不同 JavaScript 字符串构造。
 * 六组均直接调用 imageTools.findMultiColors；每组独立 images.read()、独立 try/catch、独立 recycle()。
 * 只使用 JavaScript 标准字符串操作，不使用 Java 反射、getClass() 或未确认 API。
 */

log("[P3418] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let firstColor = "#55b335";
let threshold = 50;
let region = [240, 870, 240, 110];
let expectedTopColor = "#92dd48";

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

function safeString(value) {
    try {
        return String(value);
    } catch (e) {
        return "<unavailable>";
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

function safeObjectTag(value) {
    try {
        return Object.prototype.toString.call(value);
    } catch (eTag) {
        return "<unavailable>";
    }
}

function logJson(tag, value) {
    log(tag + safeJson(value));
}

function getCharCodes(value) {
    let out = [];

    try {
        for (let i = 0; i < value.length; i++) {
            out.push(value.charCodeAt(i));
        }
    } catch (eCodes) {
        out.push("<unavailable>");
    }

    return out;
}

function inspectColor(value) {
    let out = {
        value: value,
        type: valueType(value),
        objectTag: safeObjectTag(value),
        json: safeJson(value),
        stringValue: safeString(value),
        strictEqualsExpected: false,
        strictEqualsParsedColor: false,
        length: null,
        charCodes: []
    };

    try {
        out.strictEqualsExpected = (value === expectedTopColor);
        out.strictEqualsParsedColor = (value === parsedColor);
        out.length = value.length;
        out.charCodes = getCharCodes(value);
    } catch (eInspect) {
        out.inspectError = describeError(eInspect);
    }

    return out;
}

function inspectPointArray(pointArray) {
    let out = {
        isArray: Array.isArray(pointArray),
        type: valueType(pointArray),
        objectTag: safeObjectTag(pointArray),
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

// ------------------------------------------------------------
// 1. 解析 Helper 并验证 parsed 颜色原始值
// ------------------------------------------------------------
let parsedConfig = null;
let parseError = null;

try {
    parsedConfig = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
} catch (eParse) {
    parseError = describeError(eParse);
}

let parsedColor = null;

if (parsedConfig != null && Array.isArray(parsedConfig.colors) && parsedConfig.colors.length > 0 && Array.isArray(parsedConfig.colors[0])) {
    parsedColor = parsedConfig.colors[0][2];
}

let parsedBeforeJson = parsedConfig != null ? safeJson(parsedConfig.colors) : null;
let parsedPoint0BeforeJson = parsedConfig != null && Array.isArray(parsedConfig.colors) && parsedConfig.colors.length > 0 ? safeJson(parsedConfig.colors[0]) : null;

let parsedReport = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelperUnchanged: ENTER_GAME_HELPER,
    colorsType: parsedConfig != null ? valueType(parsedConfig.colors) : "null",
    colorsLength: parsedConfig != null && Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null,
    colorsJson: parsedBeforeJson,
    point0Json: parsedPoint0BeforeJson,
    parsedColor: parsedColor,
    parsedColorType: valueType(parsedColor),
    parsedColorObjectTag: safeObjectTag(parsedColor),
    parsedColorJson: safeJson(parsedColor),
    parsedColorStringValue: safeString(parsedColor),
    parsedColorStrictEqualsExpected: parsedColor === expectedTopColor,
    parsedColorLength: parsedColor != null ? parsedColor.length : null,
    parsedColorCharCodes: parsedColor != null ? getCharCodes(parsedColor) : []
};

logJson("[P3418] PARSED: ", parsedReport);

// ------------------------------------------------------------
// 2. 六组颜色来源与字符串重新构造（只使用 JS 标准字符串操作）
// ------------------------------------------------------------
let CASE_DEFINITIONS = [
    {
        caseId: "A",
        colorSource: "handwrittenLiteral",
        colorConstruction: "handwritten string literal \"#92dd48\"",
        colorSourceDescription: "颜色为手写字面量 \"#92dd48\"，作为正常基准"
    },
    {
        caseId: "P",
        colorSource: "parsedColorDirect",
        colorConstruction: "parsedColor (parsedConfig.colors[0][2] direct value)",
        colorSourceDescription: "直接使用 parsedColor，不经过任何字符串构造"
    },
    {
        caseId: "S1",
        colorSource: "String(parsedColor)",
        colorConstruction: "String(parsedColor)",
        colorSourceDescription: "显式字符串转换"
    },
    {
        caseId: "S2",
        colorSource: "parsedColor + emptyString",
        colorConstruction: "parsedColor + \"\"",
        colorSourceDescription: "字符串拼接重新构造"
    },
    {
        caseId: "S3",
        colorSource: "parsedColor.substring(0)",
        colorConstruction: "parsedColor.substring(0)",
        colorSourceDescription: "子字符串重新构造"
    },
    {
        caseId: "S4",
        colorSource: "String.fromCharCode(charCodeAt...)",
        colorConstruction: "String.fromCharCode(parsedColor.charCodeAt(0), ... charCodeAt(6))",
        colorSourceDescription: "按字符编码逐字重建，尽量脱离原始字符串对象来源"
    }
];

function getDefinition(caseId) {
    for (let d = 0; d < CASE_DEFINITIONS.length; d++) {
        if (CASE_DEFINITIONS[d].caseId === caseId) {
            return CASE_DEFINITIONS[d];
        }
    }
    return null;
}

function buildColorForCase(caseId) {
    if (caseId === "A") {
        return "#92dd48";
    }
    if (caseId === "P") {
        return parsedColor;
    }
    if (caseId === "S1") {
        return String(parsedColor);
    }
    if (caseId === "S2") {
        return parsedColor + "";
    }
    if (caseId === "S3") {
        return parsedColor.substring(0);
    }
    if (caseId === "S4") {
        return String.fromCharCode(
            parsedColor.charCodeAt(0),
            parsedColor.charCodeAt(1),
            parsedColor.charCodeAt(2),
            parsedColor.charCodeAt(3),
            parsedColor.charCodeAt(4),
            parsedColor.charCodeAt(5),
            parsedColor.charCodeAt(6)
        );
    }
    return null;
}

function buildColorsForCase(caseId) {
    let colorValue = buildColorForCase(caseId);
    let colors = [
        [2, -27, colorValue],
        [-87, -32, "#caf069"],
        [88, 22, "#8fcf48"],
        [-80, 36, "#127410"],
        [49, 0, "#51ab32"],
        [50, 72, "#89323a"],
        [-154, 35, "#bfb361"],
        [-112, -43, "#827542"]
    ];

    return {
        colors: colors,
        colorForIndex0: colorValue
    };
}

function inspectColors(colors, caseId) {
    let definition = getDefinition(caseId);
    let index0Source = definition != null ? definition.colorSource : "unknown";
    let out = {
        outerType: valueType(colors),
        outerIsArray: Array.isArray(colors),
        outerLength: Array.isArray(colors) ? colors.length : null,
        json: safeJson(colors),
        pointSources: [],
        points: [],
        index0SameReferenceAsParsedPoint0: false,
        index0ColorInspection: null
    };

    if (!Array.isArray(colors)) {
        return out;
    }

    try {
        out.index0SameReferenceAsParsedPoint0 = (colors[0] === parsedConfig.colors[0]);
    } catch (eSameRef) {
        out.index0SameReferenceAsParsedPoint0 = "<unavailable>";
    }

    out.index0ColorInspection = inspectColor(colors[0][2]);

    for (let i = 0; i < colors.length; i++) {
        let source = "handwrittenLiteral";

        if (i === 0) {
            source = index0Source;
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
// 3. 六组独立调用
// ------------------------------------------------------------
function makeBaseGroup(caseId, seq, built) {
    let definition = getDefinition(caseId);
    let colors = built.colors;
    let colorsInspection = inspectColors(colors, caseId);

    return {
        caseId: caseId,
        seq: seq,
        colorSource: definition != null ? definition.colorSource : null,
        colorConstruction: definition != null ? definition.colorConstruction : null,
        colorSourceDescription: definition != null ? definition.colorSourceDescription : null,
        colorForIndex0: built.colorForIndex0,
        colorInspection: colorsInspection.index0ColorInspection,
        index0SameReferenceAsParsedPoint0: colorsInspection.index0SameReferenceAsParsedPoint0,
        index0CoordinatesAreHandwritten: true,
        otherSevenPointsAllHandwritten: true,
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
        logJson("[P3418] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3418] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", name=" + (group.error.name != null ? group.error.name : "null") + ", message=" + (group.error.message != null ? group.error.message : group.error.text));
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3418] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3418] CASE: ", group);
    return group;
}

let groups = [];

function runCase(caseId, seq) {
    let built = buildColorsForCase(caseId);
    let g = makeBaseGroup(caseId, seq, built);

    runGroup(g, function (img, groupArg) {
        groupArg.caughtAt = "probe wrapper around imageTools.findMultiColors (" + caseId + ")";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                built.colors,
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

let parsedColorVerified = (parsedConfig != null && Array.isArray(parsedConfig.colors) && parsedConfig.colors.length > 0 && Array.isArray(parsedConfig.colors[0]) && parsedConfig.colors[0].length >= 3 && parsedColor === expectedTopColor);

if (!parsedColorVerified) {
    let skipIds = ["A", "P", "S1", "S2", "S3", "S4"];

    for (let s = 0; s < skipIds.length; s++) {
        let skipped = {
            caseId: skipIds[s],
            seq: s + 1,
            status: "SKIPPED_PARSED_COLOR_INVALID",
            parsedColorVerified: false,
            parsedColor: parsedColor,
            imageReadOk: false,
            imageRecycleOk: false,
            parseError: parseError
        };
        logJson("[P3418] CASE: ", skipped);
        groups.push(skipped);
    }
} else {
    runCase("A", 1);
    runCase("P", 2);
    runCase("S1", 3);
    runCase("S2", 4);
    runCase("S3", 5);
    runCase("S4", 6);
}

// ------------------------------------------------------------
// 4. 结束后确认 parsed 未被修改
// ------------------------------------------------------------
let parsedAfterJson = null;
let parsedPoint0AfterJson = null;
let parsedColorAfter = null;
let parsedUnchangedAfter = false;

try {
    if (parsedConfig != null && Array.isArray(parsedConfig.colors)) {
        parsedAfterJson = safeJson(parsedConfig.colors);
        parsedPoint0AfterJson = safeJson(parsedConfig.colors[0]);
        parsedColorAfter = parsedConfig.colors[0][2];
        parsedUnchangedAfter = (parsedBeforeJson === parsedAfterJson && parsedPoint0BeforeJson === parsedPoint0AfterJson && parsedColorAfter === parsedColor);
    }
} catch (eAfter) {
    parsedUnchangedAfter = false;
    parsedAfterJson = "{\"error\":\"" + String(eAfter).replace(/"/g, "'") + "\"}";
}

logJson("[P3418] PARSED_AFTER: ", {
    parsedUnchangedAfter: parsedUnchangedAfter,
    colorsJson: parsedAfterJson,
    point0Json: parsedPoint0AfterJson,
    parsedColorAfter: parsedColorAfter,
    parsedColorAfterType: valueType(parsedColorAfter),
    parsedColorAfterObjectTag: safeObjectTag(parsedColorAfter)
});

log("[P3418] GROUP_COUNT: " + groups.length);
log("[P3418] STATUS: ALL_GROUPS_DONE");
log("[P3418] END");
