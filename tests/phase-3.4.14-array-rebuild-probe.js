/**
 * Phase 3.4.14
 * 解析配置对象的数组构造方式与原生调用隔离
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 先解析原始 Helper 并记录结构与重建结果；A/B/C/D 均直接调用 imageTools.findMultiColors。
 * 不 require button.js，不修改任何生产文件。
 */

log("[P3414] START");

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
let actualThreshold = 50;

// 必须与任务书 / Phase 3.4.8 / Phase 3.4.12 / Phase 3.4.13 完全一致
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

function inspectColors(label, colors) {
    let out = {
        label: label,
        type: valueType(colors),
        isArray: Array.isArray(colors),
        length: null,
        json: safeJson(colors),
        missingOuterIndices: [],
        outerElementTypes: [],
        items: []
    };

    if (!Array.isArray(colors)) {
        return out;
    }

    out.length = colors.length;

    for (let i = 0; i < colors.length; i++) {
        let item = colors[i];
        let itemInfo = {
            index: i,
            type: valueType(item),
            isArray: Array.isArray(item),
            length: null,
            missingInnerIndices: [],
            elementTypes: [],
            dx: null,
            dy: null,
            color: null,
            json: safeJson(item)
        };

        if (!(i in colors)) {
            out.missingOuterIndices.push(i);
        }

        out.outerElementTypes.push(valueType(item));

        if (Array.isArray(item)) {
            itemInfo.length = item.length;

            for (let j = 0; j < item.length; j++) {
                if (!(j in item)) {
                    itemInfo.missingInnerIndices.push(j);
                }
                itemInfo.elementTypes.push(valueType(item[j]));
            }

            itemInfo.dx = item[0];
            itemInfo.dy = item[1];
            itemInfo.color = item[2];
        }

        out.items.push(itemInfo);
    }

    return out;
}

function inspectRegion(label, region) {
    let out = {
        label: label,
        type: valueType(region),
        isArray: Array.isArray(region),
        length: null,
        missingIndices: [],
        elementTypes: [],
        json: safeJson(region)
    };

    if (!Array.isArray(region)) {
        return out;
    }

    out.length = region.length;

    for (let i = 0; i < region.length; i++) {
        if (!(i in region)) {
            out.missingIndices.push(i);
        }
        out.elementTypes.push(valueType(region[i]));
    }

    return out;
}

function logJson(tag, value) {
    log(tag + safeJson(value));
}

// ------------------------------------------------------------
// 1. 单独解析 Helper 并记录解析结果
// ------------------------------------------------------------
let parsedConfig = null;
let parseError = null;

try {
    parsedConfig = imageTools.parseHelperFormat(ENTER_GAME_HELPER);
} catch (eParse) {
    parseError = describeError(eParse);
}

let parseSummary = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelper: ENTER_GAME_HELPER,
    parsed: parsedConfig,
    parsedJson: null,
    fields: null
};

if (parsedConfig != null) {
    parseSummary.parsedJson = safeJson(parsedConfig);
    parseSummary.fields = {
        firstColor: {
            type: valueType(parsedConfig.firstColor),
            value: parsedConfig.firstColor
        },
        colors: inspectColors("parsed.colors", parsedConfig.colors),
        region: inspectRegion("parsed.region", parsedConfig.region),
        threshold: {
            type: valueType(parsedConfig.threshold),
            value: parsedConfig.threshold
        }
    };
}

logJson("[P3414] PARSED_HELPER: ", parseSummary);

// ------------------------------------------------------------
// 2. 按任务书固定代码重建 colors / region（仅诊断用）
// ------------------------------------------------------------
let rebuiltColors = null;
let rebuiltRegion = null;
let rebuildError = null;

if (parsedConfig != null) {
    try {
        rebuiltColors = [];

        if (Array.isArray(parsedConfig.colors)) {
            for (let i = 0; i < parsedConfig.colors.length; i++) {
                let item = parsedConfig.colors[i];

                rebuiltColors.push([
                    item[0],
                    item[1],
                    item[2]
                ]);
            }
        }

        if (Array.isArray(parsedConfig.region)) {
            rebuiltRegion = [
                parsedConfig.region[0],
                parsedConfig.region[1],
                parsedConfig.region[2],
                parsedConfig.region[3]
            ];
        }
    } catch (eRebuild) {
        rebuildError = describeError(eRebuild);
    }
}

// ------------------------------------------------------------
// 3. 额外结构检查（只读，不修改对象）
// ------------------------------------------------------------
let literalColorsInspect = inspectColors("handwrittenLiteralColors", literalColors);
let literalRegionInspect = inspectRegion("handwrittenLiteralRegion", literalRegion);
let parsedColorsInspect = parsedConfig != null ? inspectColors("parsed.colors", parsedConfig.colors) : null;
let parsedRegionInspect = parsedConfig != null ? inspectRegion("parsed.region", parsedConfig.region) : null;
let rebuiltColorsInspect = rebuiltColors != null ? inspectColors("rebuiltColors", rebuiltColors) : null;
let rebuiltRegionInspect = rebuiltRegion != null ? inspectRegion("rebuiltRegion", rebuiltRegion) : null;

let stringChecks = {
    firstColor: {
        literal: literalFirstColor,
        parsed: parsedConfig != null ? parsedConfig.firstColor : null,
        literalType: valueType(literalFirstColor),
        parsedType: parsedConfig != null ? valueType(parsedConfig.firstColor) : "null",
        exactlyEqual: parsedConfig != null && parsedConfig.firstColor === literalFirstColor
    },
    colors: {
        literalJson: safeJson(literalColors),
        parsedJson: parsedConfig != null ? safeJson(parsedConfig.colors) : null,
        rebuiltJson: rebuiltColors != null ? safeJson(rebuiltColors) : null,
        parsedJsonEqualsLiteral: parsedConfig != null && safeJson(parsedConfig.colors) === safeJson(literalColors),
        rebuiltJsonEqualsParsed: rebuiltColors != null && parsedConfig != null && safeJson(rebuiltColors) === safeJson(parsedConfig.colors),
        allParsedColorStringsEqualToLiteral: true,
        allRebuiltColorStringsEqualToLiteral: true,
        perPoint: []
    },
    region: {
        literalJson: safeJson(literalRegion),
        parsedJson: parsedConfig != null ? safeJson(parsedConfig.region) : null,
        rebuiltJson: rebuiltRegion != null ? safeJson(rebuiltRegion) : null,
        parsedJsonEqualsLiteral: parsedConfig != null && safeJson(parsedConfig.region) === safeJson(literalRegion),
        rebuiltJsonEqualsParsed: rebuiltRegion != null && parsedConfig != null && safeJson(rebuiltRegion) === safeJson(parsedConfig.region)
    }
};

if (parsedConfig != null && Array.isArray(parsedConfig.colors)) {
    for (let i = 0; i < literalColors.length; i++) {
        let literalItem = literalColors[i];
        let parsedItem = parsedConfig.colors[i];
        let rebuiltItem = rebuiltColors != null ? rebuiltColors[i] : null;
        let literalColor = literalItem != null ? literalItem[2] : null;
        let parsedColor = parsedItem != null ? parsedItem[2] : null;
        let rebuiltColor = rebuiltItem != null ? rebuiltItem[2] : null;
        let parsedColorMatch = typeof parsedColor === "string" && parsedColor === literalColor;
        let rebuiltColorMatch = typeof rebuiltColor === "string" && rebuiltColor === literalColor;

        if (!parsedColorMatch) {
            stringChecks.colors.allParsedColorStringsEqualToLiteral = false;
        }
        if (!rebuiltColorMatch) {
            stringChecks.colors.allRebuiltColorStringsEqualToLiteral = false;
        }

        stringChecks.colors.perPoint.push({
            index: i,
            literalColor: literalColor,
            parsedColor: parsedColor,
            rebuiltColor: rebuiltColor,
            literalColorType: valueType(literalColor),
            parsedColorType: valueType(parsedColor),
            rebuiltColorType: valueType(rebuiltColor),
            parsedColorMatchesLiteral: parsedColorMatch,
            rebuiltColorMatchesLiteral: rebuiltColorMatch
        });
    }
}

let structureReport = {
    parseOk: parseSummary.parseOk,
    rebuildOk: rebuildError == null && rebuiltColors != null && rebuiltRegion != null,
    rebuildError: rebuildError,
    rebuiltColors: rebuiltColors,
    rebuiltRegion: rebuiltRegion,
    literal: {
        firstColor: literalFirstColor,
        firstColorType: valueType(literalFirstColor),
        colors: literalColorsInspect,
        region: literalRegionInspect
    },
    parsed: {
        firstColor: parsedConfig != null ? parsedConfig.firstColor : null,
        firstColorType: parsedConfig != null ? valueType(parsedConfig.firstColor) : "null",
        thresholdType: parsedConfig != null ? valueType(parsedConfig.threshold) : "null",
        thresholdValue: parsedConfig != null ? parsedConfig.threshold : null,
        colors: parsedColorsInspect,
        region: parsedRegionInspect
    },
    rebuilt: {
        colors: rebuiltColorsInspect,
        region: rebuiltRegionInspect
    },
    stringChecks: stringChecks
};

logJson("[P3414] STRUCTURE: ", structureReport);

// ------------------------------------------------------------
// 4. A/B/C/D 四组独立调用：独立 images.read()、独立 Image、独立 try/catch、独立 recycle()
// ------------------------------------------------------------
function makeBaseGroup(caseId, seq, description, firstColorSource, colorsSource, regionSource, firstColor, colors, region) {
    let options = {
        region: region,
        threshold: actualThreshold
    };

    return {
        caseId: caseId,
        seq: seq,
        description: description,
        callPath: "imageTools.findMultiColors(img, firstColor, colors, options)",
        sources: {
            firstColor: firstColorSource,
            colors: colorsSource,
            region: regionSource
        },
        actualParams: {
            firstColor: firstColor,
            firstColorType: valueType(firstColor),
            colors: colors,
            colorsType: valueType(colors),
            colorsLength: Array.isArray(colors) ? colors.length : null,
            colorsJson: safeJson(colors),
            options: {
                region: options.region,
                threshold: options.threshold
            },
            optionsRegionType: valueType(options.region),
            optionsThresholdType: valueType(options.threshold)
        },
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
        logJson("[P3414] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3414] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", error=" + group.error.text);
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3414] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3414] CASE: ", group);
    return group;
}

let groups = [];

if (parsedConfig == null || rebuiltColors == null || rebuiltRegion == null) {
    let skipReasons = ["A", "B", "C", "D"];

    for (let s = 0; s < skipReasons.length; s++) {
        let skipped = {
            caseId: skipReasons[s],
            seq: s + 1,
            status: "SKIPPED_PARSE_OR_REBUILD_FAILED",
            imageReadOk: false,
            imageRecycleOk: false,
            parseError: parseError,
            rebuildError: rebuildError
        };
        logJson("[P3414] CASE: ", skipped);
        groups.push(skipped);
    }
} else {
    // A：firstColor / colors / region 全部手写字面量
    let groupA = makeBaseGroup(
        "A",
        1,
        "handwritten literal firstColor + handwritten literal colors + handwritten literal region",
        "handwrittenLiteral",
        "handwrittenLiteral",
        "handwrittenLiteral",
        literalFirstColor,
        literalColors,
        literalRegion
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
                    threshold: actualThreshold
                }
            );

            if (point == null) {
                g.status = "RETURN_NULL";
            } else {
                g.status = "RETURN_POINT";
                g.x = point.x;
                g.y = point.y;
                g.pointText = String(point);
            }
        } catch (eA) {
            g.caughtAt = "image.js.findMultiColors (A)";
            throw eA;
        }
    });

    groups.push(groupA);

    // B：firstColor / colors / region 全部来自解析结果
    let groupB = makeBaseGroup(
        "B",
        2,
        "parsed firstColor + parsed.colors + parsed.region",
        "parsed",
        "parsed",
        "parsed",
        parsedConfig.firstColor,
        parsedConfig.colors,
        parsedConfig.region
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
                    threshold: actualThreshold
                }
            );

            if (point == null) {
                g.status = "RETURN_NULL";
            } else {
                g.status = "RETURN_POINT";
                g.x = point.x;
                g.y = point.y;
                g.pointText = String(point);
            }
        } catch (eB) {
            g.caughtAt = "image.js.findMultiColors (B)";
            throw eB;
        }
    });

    groups.push(groupB);

    // C：解析 firstColor + 重建 colors + 重建 region
    let groupC = makeBaseGroup(
        "C",
        3,
        "parsed firstColor + rebuiltColors + rebuiltRegion",
        "parsed",
        "rebuilt",
        "rebuilt",
        parsedConfig.firstColor,
        rebuiltColors,
        rebuiltRegion
    );

    runGroup(groupC, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (C)";

        try {
            let point = imageTools.findMultiColors(
                img,
                parsedConfig.firstColor,
                rebuiltColors,
                {
                    region: rebuiltRegion,
                    threshold: actualThreshold
                }
            );

            if (point == null) {
                g.status = "RETURN_NULL";
            } else {
                g.status = "RETURN_POINT";
                g.x = point.x;
                g.y = point.y;
                g.pointText = String(point);
            }
        } catch (eC) {
            g.caughtAt = "image.js.findMultiColors (C)";
            throw eC;
        }
    });

    groups.push(groupC);

    // D：手写 firstColor + 重建 colors + 重建 region
    let groupD = makeBaseGroup(
        "D",
        4,
        "handwritten literal firstColor + rebuiltColors + rebuiltRegion",
        "handwrittenLiteral",
        "rebuilt",
        "rebuilt",
        literalFirstColor,
        rebuiltColors,
        rebuiltRegion
    );

    runGroup(groupD, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (D)";

        try {
            let point = imageTools.findMultiColors(
                img,
                literalFirstColor,
                rebuiltColors,
                {
                    region: rebuiltRegion,
                    threshold: actualThreshold
                }
            );

            if (point == null) {
                g.status = "RETURN_NULL";
            } else {
                g.status = "RETURN_POINT";
                g.x = point.x;
                g.y = point.y;
                g.pointText = String(point);
            }
        } catch (eD) {
            g.caughtAt = "image.js.findMultiColors (D)";
            throw eD;
        }
    });

    groups.push(groupD);
}

log("[P3414] GROUP_COUNT: " + groups.length);
log("[P3414] STATUS: ALL_GROUPS_DONE");
log("[P3414] END");
