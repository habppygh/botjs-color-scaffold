/**
 * Phase 3.4.13
 * Helper 解析结果与 button.js 调用层隔离验证
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 先解析原始 Helper 并记录完整结构；A/B/C/D 每组独立 images.read()、独立 Image、独立 try/catch、独立 recycle()。
 */

log("[P3413] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let literalFirstColor = "#55b335";
let literalColors = [
    [2, -27, "#92dd48"],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
];
let literalRegion = [240, 870, 240, 110];
let literalThreshold = 50;

// 必须与 Phase 3.4.8 / Phase 3.4.12 完全一致
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';

let imageTools = require("image.js");
let buttonTools = require("button.js");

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

function offsetTypeSummary(colors) {
    let summary = [];

    if (!Array.isArray(colors)) {
        return summary;
    }

    for (let i = 0; i < colors.length; i++) {
        let item = colors[i];
        let one = {
            index: i,
            itemType: valueType(item)
        };

        if (Array.isArray(item)) {
            one.length = item.length;
            one.dxType = valueType(item[0]);
            one.dyType = valueType(item[1]);
            one.colorType = valueType(item[2]);
            one.value = item;
        }

        summary.push(one);
    }

    return summary;
}

function logJson(tag, value) {
    log(tag + safeJson(value));
}

// ------------------------------------------------------------
// 1. 单独解析 Helper，完整记录解析结果与字段类型
// ------------------------------------------------------------
let parsedConfig = null;
let parseError = null;

try {
    parsedConfig = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
} catch (eParse) {
    parseError = describeError(eParse);
}

let parsedSummary = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelper: ENTER_GAME_HELPER,
    rawJson: null,
    topLevelFields: null,
    colorsLength: null,
    offsetColors: [],
    meta: null,
    metaJson: null
};

if (parsedConfig != null) {
    parsedSummary.rawJson = safeJson(parsedConfig);
    parsedSummary.topLevelFields = {
        firstColor: {
            type: valueType(parsedConfig.firstColor),
            value: parsedConfig.firstColor
        },
        colors: {
            type: valueType(parsedConfig.colors),
            length: Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null
        },
        region: {
            type: valueType(parsedConfig.region),
            value: parsedConfig.region,
            length: Array.isArray(parsedConfig.region) ? parsedConfig.region.length : null,
            itemTypes: Array.isArray(parsedConfig.region) ? [valueType(parsedConfig.region[0]), valueType(parsedConfig.region[1]), valueType(parsedConfig.region[2]), valueType(parsedConfig.region[3])] : null
        },
        threshold: {
            type: valueType(parsedConfig.threshold),
            value: parsedConfig.threshold
        },
        meta: {
            type: valueType(parsedConfig.meta),
            value: parsedConfig.meta
        }
    };
    parsedSummary.colorsLength = Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null;
    parsedSummary.offsetColors = offsetTypeSummary(parsedConfig.colors);
    parsedSummary.meta = parsedConfig.meta;
    parsedSummary.metaJson = safeJson(parsedConfig.meta);
}

log("[P3413] PARSED_HELPER: " + safeJson(parsedSummary));

// ------------------------------------------------------------
// 2. A/B/C/D 四组：每组独立 images.read()、独立 try/catch、独立 recycle()
// ------------------------------------------------------------
function makeBaseGroup(caseId, seq, path, inputMode, passedParams) {
    return {
        caseId: caseId,
        seq: seq,
        path: path,
        inputMode: inputMode,
        passedParams: passedParams,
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
        buttonResult: null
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
        logJson("[P3413] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3413] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", error=" + group.error.text);
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3413] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3413] CASE: ", group);
    return group;
}

let groups = [];

// A：image.js.findMultiColors，使用手写字面量配置
let groupA = makeBaseGroup(
    "A",
    1,
    "image.js.findMultiColors with handwritten literal config",
    "handwrittenLiteral",
    {
        firstColor: literalFirstColor,
        firstColorType: valueType(literalFirstColor),
        colors: literalColors,
        offsetColorTypes: offsetTypeSummary(literalColors),
        options: {
            region: literalRegion,
            threshold: literalThreshold
        }
    }
);

runGroup(groupA, function (img, g) {
    g.caughtAt = "probe wrapper around imageTools.findMultiColors (A)";

    try {
        let point = imageTools.findMultiColors(
            img,
            literalFirstColor,
            literalColors,
            {
                region: literalRegion,
                threshold: literalThreshold
            }
        );

        if (point == null) {
            g.status = "RETURN_NULL";
        } else {
            g.status = "RETURN_POINT";
            g.x = point.x;
            g.y = point.y;
        }
    } catch (eA) {
        g.caughtAt = "image.js.findMultiColors (A)";
        throw eA;
    }
});

groups.push(groupA);

// B：image.js.findMultiColors，使用解析后的配置对象（threshold 实际传入 50）
if (parsedConfig == null) {
    let groupB = makeBaseGroup(
        "B",
        2,
        "image.js.findMultiColors with parsed config",
        "parsedConfig",
        {
            skipped: true,
            reason: "PARSE_FAILED",
            parseError: parseError
        }
    );
    groupB.status = "SKIPPED_PARSE_FAILED";
    groupB.caughtAt = "parseHelperFormat";
    logJson("[P3413] CASE: ", groupB);
    groups.push(groupB);
} else {
    let groupB = makeBaseGroup(
        "B",
        2,
        "image.js.findMultiColors with parsed config",
        "parsedConfig",
        {
            firstColor: parsedConfig.firstColor,
            firstColorType: valueType(parsedConfig.firstColor),
            colors: parsedConfig.colors,
            offsetColorTypes: offsetTypeSummary(parsedConfig.colors),
            regionFromParsed: parsedConfig.region,
            parsedThresholdValue: parsedConfig.threshold,
            actualOptions: {
                region: parsedConfig.region,
                threshold: literalThreshold
            },
            thresholdOverrideApplied: true
        }
    );

    runGroup(groupB, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (B)";

        try {
            let point = imageTools.findMultiColors(
                img,
                parsedConfig.firstColor,
                parsedConfig.colors,
                {
                    region: parsedConfig.region,
                    threshold: literalThreshold
                }
            );

            if (point == null) {
                g.status = "RETURN_NULL";
            } else {
                g.status = "RETURN_POINT";
                g.x = point.x;
                g.y = point.y;
            }
        } catch (eB) {
            g.caughtAt = "image.js.findMultiColors (B)";
            throw eB;
        }
    });

    groups.push(groupB);
}

// C：button.js.find，直接传入解析后的配置对象（threshold 覆盖 50）
if (parsedConfig == null) {
    let groupC = makeBaseGroup(
        "C",
        3,
        "button.js.find with parsed config object",
        "parsedConfigObject",
        {
            skipped: true,
            reason: "PARSE_FAILED",
            parseError: parseError
        }
    );
    groupC.status = "SKIPPED_PARSE_FAILED";
    groupC.caughtAt = "parseHelperFormat";
    logJson("[P3413] CASE: ", groupC);
    groups.push(groupC);
} else {
    let groupC = makeBaseGroup(
        "C",
        3,
        "button.js.find with parsed config object",
        "parsedConfigObject",
        {
            passedConfig: parsedConfig,
            passedConfigJson: safeJson(parsedConfig),
            parsedThresholdValue: parsedConfig.threshold,
            actualOptions: {
                threshold: literalThreshold
            },
            thresholdOverrideApplied: true
        }
    );

    runGroup(groupC, function (img, g) {
        g.caughtAt = "probe wrapper around buttonTools.find (C)";

        try {
            let findResult = buttonTools.find(
                img,
                parsedConfig,
                {
                    threshold: literalThreshold
                }
            );

            if (findResult == null) {
                g.buttonResult = null;
                g.status = "RETURN_NULL";
            } else {
                g.buttonResult = {
                    found: findResult.found,
                    clicked: findResult.clicked,
                    x: findResult.x,
                    y: findResult.y,
                    hasPoint: findResult.point != null
                };

                if (findResult.found === true) {
                    g.status = "RETURN_FOUND_OBJECT";
                    g.x = findResult.x;
                    g.y = findResult.y;
                } else {
                    g.status = "RETURN_NOT_FOUND_OBJECT";
                }
            }
        } catch (eC) {
            g.caughtAt = "button.js.find (C)";
            throw eC;
        }
    });

    groups.push(groupC);
}

// D：button.js.find，传入原始 Helper 字符串，让 button.js 自行解析（threshold 覆盖 50）
let groupD = makeBaseGroup(
    "D",
    4,
    "button.js.find with raw Helper string",
    "rawHelperString",
    {
        rawHelper: ENTER_GAME_HELPER,
        actualOptions: {
            threshold: literalThreshold
        },
        thresholdOverrideApplied: true
    }
);

runGroup(groupD, function (img, g) {
    g.caughtAt = "probe wrapper around buttonTools.find (D)";

    try {
        let findResult = buttonTools.find(
            img,
            ENTER_GAME_HELPER,
            {
                threshold: literalThreshold
            }
        );

        if (findResult == null) {
            g.buttonResult = null;
            g.status = "RETURN_NULL";
        } else {
            g.buttonResult = {
                found: findResult.found,
                clicked: findResult.clicked,
                x: findResult.x,
                y: findResult.y,
                hasPoint: findResult.point != null
            };

            if (findResult.found === true) {
                g.status = "RETURN_FOUND_OBJECT";
                g.x = findResult.x;
                g.y = findResult.y;
            } else {
                g.status = "RETURN_NOT_FOUND_OBJECT";
            }
        }
    } catch (eD) {
        g.caughtAt = "button.js.find (D)";
        throw eD;
    }
});

groups.push(groupD);

log("[P3413] GROUP_COUNT: " + groups.length);
log("[P3413] STATUS: ALL_GROUPS_DONE");
log("[P3413] END");
