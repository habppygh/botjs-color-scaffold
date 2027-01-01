/**
 * Phase 3.4.17
 * parsed 内层点数组的容器与元素来源隔离
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 六组：A、P0、C0、D0、D1、D2。
 * 每组重新构造外层手写数组；除索引 0 外其余七个点始终手写；仅改变索引 0 的构造方式。
 * 六组均直接调用 imageTools.findMultiColors；每组独立 images.read()、独立 try/catch、独立 recycle()。
 */

log("[P3417] START");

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

function safeObjectTag(value) {
    try {
        return Object.prototype.toString.call(value);
    } catch (eTag) {
        return "<unavailable>";
    }
}

function describeElement(value) {
    let out = {
        type: valueType(value),
        objectTag: safeObjectTag(value),
        json: safeJson(value)
    };

    try {
        out.text = String(value);
    } catch (eText) {
        out.text = "<unavailable>";
    }

    return out;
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

function inspectPointArray(pointArray) {
    let out = {
        isArray: Array.isArray(pointArray),
        type: valueType(pointArray),
        objectTag: safeObjectTag(pointArray),
        length: null,
        elementTypes: [],
        elements: [],
        json: safeJson(pointArray),
        values: pointArray
    };

    if (Array.isArray(pointArray)) {
        out.length = pointArray.length;

        for (let j = 0; j < pointArray.length; j++) {
            out.elementTypes.push(valueType(pointArray[j]));
            out.elements.push(describeElement(pointArray[j]));
        }
    }

    return out;
}

let parsedPoint0Before = null;

if (parsedConfig != null && Array.isArray(parsedConfig.colors)) {
    parsedPoint0Before = inspectPointArray(parsedConfig.colors[0]);
}

let parsedBeforeJson = parsedConfig != null ? safeJson(parsedConfig.colors) : null;

let parsedReport = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelperUnchanged: ENTER_GAME_HELPER,
    firstColor: parsedConfig != null ? parsedConfig.firstColor : null,
    firstColorType: parsedConfig != null ? valueType(parsedConfig.firstColor) : "null",
    colorsType: parsedConfig != null ? valueType(parsedConfig.colors) : "null",
    colorsLength: parsedConfig != null && Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null,
    colorsJson: parsedBeforeJson,
    point0Before: parsedPoint0Before,
    region: parsedConfig != null ? parsedConfig.region : null,
    thresholdValue: parsedConfig != null ? parsedConfig.threshold : null,
    thresholdType: parsedConfig != null ? valueType(parsedConfig.threshold) : "null"
};

logJson("[P3417] PARSED: ", parsedReport);

// ------------------------------------------------------------
// 2. 每组重新构造外层手写数组与八个手写内层数组，仅改变索引 0
// ------------------------------------------------------------
function buildLiteralOuterColors() {
    return [
        [2, -27, "#92dd48"],
        [-87, -32, "#caf069"],
        [88, 22, "#8fcf48"],
        [-80, 36, "#127410"],
        [49, 0, "#51ab32"],
        [50, 72, "#89323a"],
        [-154, 35, "#bfb361"],
        [-112, -43, "#827542"]
    ];
}

function buildColorsForCase(caseId) {
    let colors = buildLiteralOuterColors();

    if (caseId === "P0") {
        // 直接引用 parsed.colors[0]，不能复制
        colors[0] = parsedConfig.colors[0];
    } else if (caseId === "C0") {
        // 使用 parsed 全部元素，但重新创建字面量容器
        colors[0] = [
            parsedConfig.colors[0][0],
            parsedConfig.colors[0][1],
            parsedConfig.colors[0][2]
        ];
    } else if (caseId === "D0") {
        // 只使用 parsed dx，dy 与 color 为手写字面量
        colors[0] = [
            parsedConfig.colors[0][0],
            -27,
            "#92dd48"
        ];
    } else if (caseId === "D1") {
        // 只使用 parsed dy，dx 与 color 为手写字面量
        colors[0] = [
            2,
            parsedConfig.colors[0][1],
            "#92dd48"
        ];
    } else if (caseId === "D2") {
        // 只使用 parsed color，dx 与 dy 为手写字面量
        colors[0] = [
            2,
            -27,
            parsedConfig.colors[0][2]
        ];
    }

    return colors;
}

let CASE_DEFINITIONS = [
    {
        caseId: "A",
        purpose: "全手写基准；索引 0 为 [2,-27,\"#92dd48\"]",
        index0Construction: "handwrittenLiteral",
        index0Source: "handwrittenLiteral",
        index0Description: "new handwritten literal [2,-27,\"#92dd48\"]",
        changesParsedContainer: false
    },
    {
        caseId: "P0",
        purpose: "直接引用 parsed.colors[0]，确认 parsed 数组异常可复现",
        index0Construction: "parsedReference",
        index0Source: "parsedContainerReference",
        index0Description: "colors[0] = parsedConfig.colors[0] (direct reference, no copy)",
        changesParsedContainer: true
    },
    {
        caseId: "C0",
        purpose: "使用 parsed 全部元素，但重新创建字面量容器",
        index0Construction: "newLiteralAllParsedElements",
        index0Source: "newArrayLiteralAllParsedElements",
        index0Description: "new literal [parsedConfig.colors[0][0], parsedConfig.colors[0][1], parsedConfig.colors[0][2]]",
        changesParsedContainer: true
    },
    {
        caseId: "D0",
        purpose: "只使用 parsed dx",
        index0Construction: "newLiteralParsedDxOnly",
        index0Source: "newArrayLiteralParsedDxOnly",
        index0Description: "new literal [parsedConfig.colors[0][0], -27, \"#92dd48\"]",
        changesParsedContainer: true
    },
    {
        caseId: "D1",
        purpose: "只使用 parsed dy",
        index0Construction: "newLiteralParsedDyOnly",
        index0Source: "newArrayLiteralParsedDyOnly",
        index0Description: "new literal [2, parsedConfig.colors[0][1], \"#92dd48\"]",
        changesParsedContainer: true
    },
    {
        caseId: "D2",
        purpose: "只使用 parsed color",
        index0Construction: "newLiteralParsedColorOnly",
        index0Source: "newArrayLiteralParsedColorOnly",
        index0Description: "new literal [2, -27, parsedConfig.colors[0][2]]",
        changesParsedContainer: true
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

function inspectColors(colors, caseId) {
    let definition = getDefinition(caseId);
    let index0Source = definition != null ? definition.index0Source : "unknown";
    let out = {
        outerType: valueType(colors),
        outerIsArray: Array.isArray(colors),
        outerLength: Array.isArray(colors) ? colors.length : null,
        json: safeJson(colors),
        pointSources: [],
        points: [],
        index0SameReferenceAsParsedPoint0: false
    };

    if (!Array.isArray(colors)) {
        return out;
    }

    try {
        out.index0SameReferenceAsParsedPoint0 = (colors[0] === parsedConfig.colors[0]);
    } catch (eSameRef) {
        out.index0SameReferenceAsParsedPoint0 = "<unavailable>";
    }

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
function makeBaseGroup(caseId, seq, colors) {
    let definition = getDefinition(caseId);
    let colorsInspection = inspectColors(colors, caseId);

    return {
        caseId: caseId,
        seq: seq,
        purpose: definition != null ? definition.purpose : null,
        index0Construction: definition != null ? definition.index0Construction : null,
        index0Source: definition != null ? definition.index0Source : null,
        index0Description: definition != null ? definition.index0Description : null,
        changedIndexes: [0],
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
        logJson("[P3417] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3417] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", name=" + (group.error.name != null ? group.error.name : "null") + ", message=" + (group.error.message != null ? group.error.message : group.error.text));
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3417] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3417] CASE: ", group);
    return group;
}

let groups = [];

function runCase(caseId, seq) {
    let colors = buildColorsForCase(caseId);
    let g = makeBaseGroup(caseId, seq, colors);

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

if (parsedConfig == null || !Array.isArray(parsedConfig.colors) || parsedConfig.colors.length < 1) {
    let skipIds = ["A", "P0", "C0", "D0", "D1", "D2"];

    for (let s = 0; s < skipIds.length; s++) {
        let skipped = {
            caseId: skipIds[s],
            seq: s + 1,
            status: "SKIPPED_PARSE_FAILED",
            imageReadOk: false,
            imageRecycleOk: false,
            parseError: parseError
        };
        logJson("[P3417] CASE: ", skipped);
        groups.push(skipped);
    }
} else {
    runCase("A", 1);
    runCase("P0", 2);
    runCase("C0", 3);
    runCase("D0", 4);
    runCase("D1", 5);
    runCase("D2", 6);
}

// ------------------------------------------------------------
// 4. 结束后确认 parsed 对象/数组未被修改
// ------------------------------------------------------------
let parsedAfterJson = null;
let parsedPoint0After = null;
let parsedUnchangedAfter = false;

try {
    if (parsedConfig != null && Array.isArray(parsedConfig.colors)) {
        parsedAfterJson = safeJson(parsedConfig.colors);
        parsedPoint0After = inspectPointArray(parsedConfig.colors[0]);
        parsedUnchangedAfter = (parsedBeforeJson === parsedAfterJson);
    }
} catch (eAfter) {
    parsedUnchangedAfter = false;
    parsedAfterJson = "{\"error\":\"" + String(eAfter).replace(/"/g, "'") + "\"}";
}

logJson("[P3417] PARSED_AFTER: ", {
    parsedUnchangedAfter: parsedUnchangedAfter,
    colorsJson: parsedAfterJson,
    point0After: parsedPoint0After
});

log("[P3417] GROUP_COUNT: " + groups.length);
log("[P3417] STATUS: ALL_GROUPS_DONE");
log("[P3417] END");
