/**
 * Phase 3.4.12
 * 多点找色异常：原始 8 点参数与包装调用路径对照探测
 * 只读已有 Phase 3.4.8 截图；只查找、不点击。
 * 共 11 次独立调用：A 原生完整 8 点；B image.js 包装完整 8 点；
 * C button.js.find 原始 Helper + threshold 50；D1-D8 原生单偏移点。
 */

log("[P3412] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let region = [240, 870, 240, 110];
let threshold = 50;
let firstColor = "#55b335";
let fullColors = [
    [2, -27, "#92dd48"],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
];

// 必须与 Phase 3.4.8 原始脚本完全一致
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let ENTER_THRESHOLD_OVERRIDE = 50;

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

function offsetTypes(colors) {
    let types = [];

    for (let i = 0; i < colors.length; i++) {
        types.push(typeof colors[i][2]);
    }

    return types;
}

function logCase(result) {
    let text = "";

    try {
        text = JSON.stringify(result);
    } catch (eStringify) {
        text = "{\"caseId\":\"" + result.caseId + "\",\"seq\":" + result.seq + ",\"status\":\"SERIALIZE_ERROR\",\"serializeError\":\"" + String(eStringify).replace(/"/g, "'") + "\"}";
    }

    log("[P3412] CASE: " + text);
}

let img = images.read(inputPath);

if (img == null) {
    log("[P3412] IMAGE_READ_FAILED: " + inputPath);
    log("[P3412] STATUS: IMAGE_READ_FAILED");
    log("[P3412] END");
} else {
    log("[P3412] IMAGE_READ_OK: " + inputPath);

    let results = [];

    function runNativeCase(caseId, seq, first, colors) {
        let result = {
            caseId: caseId,
            seq: seq,
            path: "native images.findMultiColors",
            firstColor: first,
            firstColorType: typeof first,
            colors: colors,
            offsetColorTypes: offsetTypes(colors),
            inputParams: {
                imagePath: inputPath,
                firstColor: first,
                colors: colors,
                options: {
                    region: region,
                    threshold: threshold
                }
            },
            status: "UNKNOWN",
            caughtAt: null,
            error: null,
            x: null,
            y: null
        };

        try {
            let point = images.findMultiColors(
                img,
                first,
                colors,
                {
                    region: region,
                    threshold: threshold
                }
            );

            if (point == null) {
                result.status = "RETURN_NULL";
            } else {
                result.status = "RETURN_POINT";
                result.x = point.x;
                result.y = point.y;
            }
        } catch (e) {
            result.status = "THREW";
            result.caughtAt = "native images.findMultiColors";
            result.error = describeError(e);
        }

        results.push(result);
        logCase(result);
        return result;
    }

    // A：原生 images.findMultiColors，完整 8 点
    runNativeCase("A", 1, firstColor, fullColors);

    // B：image.js.findMultiColors 包装，完整 8 点
    let caseB = {
        caseId: "B",
        seq: 2,
        path: "image.js.findMultiColors",
        firstColor: firstColor,
        firstColorType: typeof firstColor,
        colors: fullColors,
        offsetColorTypes: offsetTypes(fullColors),
        inputParams: {
            imagePath: inputPath,
            firstColor: firstColor,
            colors: fullColors,
            options: {
                region: region,
                threshold: threshold
            }
        },
        status: "UNKNOWN",
        caughtAt: null,
        error: null,
        x: null,
        y: null
    };

    try {
        let point = imageTools.findMultiColors(
            img,
            firstColor,
            fullColors,
            {
                region: region,
                threshold: threshold
            }
        );

        if (point == null) {
            caseB.status = "RETURN_NULL";
        } else {
            caseB.status = "RETURN_POINT";
            caseB.x = point.x;
            caseB.y = point.y;
        }
    } catch (eB) {
        caseB.status = "THREW";
        caseB.caughtAt = "image.js.findMultiColors";
        caseB.error = describeError(eB);
    }

    results.push(caseB);
    logCase(caseB);

    // C：button.js.find 完整路径，原始 Helper + threshold 50
    let caseC = {
        caseId: "C",
        seq: 3,
        path: "button.js.find -> image.js.findMultiColors -> native images.findMultiColors",
        firstColor: firstColor,
        firstColorType: typeof firstColor,
        colors: fullColors,
        offsetColorTypes: offsetTypes(fullColors),
        inputParams: {
            imagePath: inputPath,
            rawHelper: ENTER_GAME_HELPER,
            options: {
                threshold: ENTER_THRESHOLD_OVERRIDE
            }
        },
        status: "UNKNOWN",
        caughtAt: null,
        error: null,
        x: null,
        y: null,
        buttonResult: null
    };

    try {
        let findResult = buttonTools.find(
            img,
            ENTER_GAME_HELPER,
            {
                threshold: ENTER_THRESHOLD_OVERRIDE
            }
        );

        if (findResult == null) {
            caseC.buttonResult = null;
        } else {
            caseC.buttonResult = {
                found: findResult.found,
                clicked: findResult.clicked,
                x: findResult.x,
                y: findResult.y,
                hasPoint: findResult.point != null
            };
        }

        if (findResult != null && findResult.found === true) {
            caseC.status = "RETURN_FOUND_OBJECT";
            caseC.x = findResult.x;
            caseC.y = findResult.y;
        } else {
            caseC.status = "RETURN_NOT_FOUND_OBJECT";
        }
    } catch (eC) {
        caseC.status = "THREW";
        caseC.caughtAt = "button.js.find";
        caseC.error = describeError(eC);
    }

    results.push(caseC);
    logCase(caseC);

    // D1-D8：原生 images.findMultiColors，每次只使用一个偏移点
    for (let i = 0; i < fullColors.length; i++) {
        let dColors = [fullColors[i]];
        runNativeCase("D" + (i + 1), i + 4, firstColor, dColors);
    }

    try {
        img.recycle();
        log("[P3412] IMAGE_RECYCLED");
    } catch (eRecycle) {
        log("[P3412] IMAGE_RECYCLE_ERROR: " + JSON.stringify(describeError(eRecycle)));
    }

    log("[P3412] TOTAL_CASES: " + results.length);
    log("[P3412] STATUS: ALL_CASES_DONE");
    log("[P3412] END");
}
