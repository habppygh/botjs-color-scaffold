/**
 * Phase 3.4.15
 * colors 与 region 单独来源隔离
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 五组均直接调用 imageTools.findMultiColors；不 require button.js；不修改生产文件。
 * 每组独立 images.read()、独立 Image、独立 try/catch、独立 recycle()。
 */

log("[P3415] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let firstColor = "#55b335";
let threshold = 50;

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

let parseReport = {
    parseOk: parseError == null && parsedConfig != null,
    parseError: parseError,
    rawHelperUnchanged: ENTER_GAME_HELPER,
    firstColor: parsedConfig != null ? parsedConfig.firstColor : null,
    firstColorType: parsedConfig != null ? valueType(parsedConfig.firstColor) : "null",
    colorsType: parsedConfig != null ? valueType(parsedConfig.colors) : "null",
    colorsLength: parsedConfig != null && Array.isArray(parsedConfig.colors) ? parsedConfig.colors.length : null,
    colors: parsedConfig != null ? parsedConfig.colors : null,
    regionType: parsedConfig != null ? valueType(parsedConfig.region) : "null",
    regionLength: parsedConfig != null && Array.isArray(parsedConfig.region) ? parsedConfig.region.length : null,
    region: parsedConfig != null ? parsedConfig.region : null,
    thresholdType: parsedConfig != null ? valueType(parsedConfig.threshold) : "null",
    thresholdValue: parsedConfig != null ? parsedConfig.threshold : null
};

logJson("[P3415] PARSED: ", parseReport);

// ------------------------------------------------------------
// 2. 与 Phase 3.4.14 相同代码重建（仅诊断用，不修改 parsedConfig）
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

let rebuildReport = {
    rebuildOk: rebuildError == null && rebuiltColors != null && rebuiltRegion != null,
    rebuildError: rebuildError,
    rebuiltColors: rebuiltColors,
    rebuiltRegion: rebuiltRegion
};

logJson("[P3415] REBUILT: ", rebuildReport);

// ------------------------------------------------------------
// 3. 五组独立调用
// ------------------------------------------------------------
function makeBaseGroup(caseId, seq, purpose, changedVariable, colorsSource, regionSource, colors, region) {
    return {
        caseId: caseId,
        seq: seq,
        purpose: purpose,
        changedVariable: changedVariable,
        sources: {
            firstColor: "handwrittenLiteral",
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
                region: region,
                threshold: threshold
            },
            optionsRegionType: valueType(region),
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
        logJson("[P3415] CASE: ", group);
        return group;
    }

    try {
        action(img, group);
    } catch (eCall) {
        group.status = "THREW";
        group.error = describeError(eCall);
        log("[P3415] CASE_EXCEPTION: caseId=" + group.caseId + ", caughtAt=" + group.caughtAt + ", name=" + (group.error.name != null ? group.error.name : "null") + ", message=" + (group.error.message != null ? group.error.message : group.error.text));
    } finally {
        group.imageRecycleAttempted = true;

        try {
            img.recycle();
            group.imageRecycleOk = true;
        } catch (eRecycle) {
            group.imageRecycleOk = false;
            group.recycleError = describeError(eRecycle);
            log("[P3415] RECYCLE_ERROR: caseId=" + group.caseId + ", error=" + group.recycleError.text);
        }
    }

    logJson("[P3415] CASE: ", group);
    return group;
}

let groups = [];

if (parsedConfig == null || rebuiltColors == null || rebuiltRegion == null) {
    let skipIds = ["A", "B", "C", "D", "E"];

    for (let s = 0; s < skipIds.length; s++) {
        let skipped = {
            caseId: skipIds[s],
            seq: s + 1,
            status: "SKIPPED_PARSE_OR_REBUILD_FAILED",
            imageReadOk: false,
            imageRecycleOk: false,
            parseError: parseError,
            rebuildError: rebuildError
        };
        logJson("[P3415] CASE: ", skipped);
        groups.push(skipped);
    }
} else {
    // A：基准组，colors / region 全部手写字面量
    let groupA = makeBaseGroup(
        "A",
        1,
        "baseline: literal colors + literal region",
        "none",
        "handwrittenLiteral",
        "handwrittenLiteral",
        literalColors,
        literalRegion
    );

    runGroup(groupA, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (A)";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                literalColors,
                {
                    region: literalRegion,
                    threshold: threshold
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

    // B：只隔离 parsed.colors，region 保持 literalRegion
    let groupB = makeBaseGroup(
        "B",
        2,
        "isolate parsed.colors only; region stays literal",
        "colors: parsed",
        "parsed",
        "handwrittenLiteral",
        parsedConfig.colors,
        literalRegion
    );

    runGroup(groupB, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (B)";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                parsedConfig.colors,
                {
                    region: literalRegion,
                    threshold: threshold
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

    // C：只隔离 parsed.region，colors 保持 literalColors
    let groupC = makeBaseGroup(
        "C",
        3,
        "isolate parsed.region only; colors stay literal",
        "region: parsed",
        "handwrittenLiteral",
        "parsed",
        literalColors,
        parsedConfig.region
    );

    runGroup(groupC, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (C)";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                literalColors,
                {
                    region: parsedConfig.region,
                    threshold: threshold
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

    // D：只隔离 rebuiltColors，region 保持 literalRegion
    let groupD = makeBaseGroup(
        "D",
        4,
        "isolate rebuiltColors only; region stays literal",
        "colors: rebuilt",
        "rebuilt",
        "handwrittenLiteral",
        rebuiltColors,
        literalRegion
    );

    runGroup(groupD, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (D)";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                rebuiltColors,
                {
                    region: literalRegion,
                    threshold: threshold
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

    // E：只隔离 rebuiltRegion，colors 保持 literalColors
    let groupE = makeBaseGroup(
        "E",
        5,
        "isolate rebuiltRegion only; colors stay literal",
        "region: rebuilt",
        "handwrittenLiteral",
        "rebuilt",
        literalColors,
        rebuiltRegion
    );

    runGroup(groupE, function (img, g) {
        g.caughtAt = "probe wrapper around imageTools.findMultiColors (E)";

        try {
            let point = imageTools.findMultiColors(
                img,
                firstColor,
                literalColors,
                {
                    region: rebuiltRegion,
                    threshold: threshold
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
        } catch (eE) {
            g.caughtAt = "image.js.findMultiColors (E)";
            throw eE;
        }
    });

    groups.push(groupE);
}

log("[P3415] GROUP_COUNT: " + groups.length);
log("[P3415] STATUS: ALL_GROUPS_DONE");
log("[P3415] END");
