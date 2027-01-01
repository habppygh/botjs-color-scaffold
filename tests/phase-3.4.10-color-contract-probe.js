/**
 * Phase 3.4.10
 * 多点找色颜色参数隔离探测（只读已有 Phase 3.4.8 截图）
 * 只调用五次 images.findMultiColors()，不截屏、不申请权限、不操作游戏。
 */

log("[P3410] START");

let inputPath = "/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png";
let region = [240, 870, 240, 110];
let threshold = 50;

let img = images.read(inputPath);

if (img == null) {
    log("[P3410] IMAGE_READ_FAILED: " + inputPath);
    log("[P3410] STATUS: IMAGE_READ_FAILED");
    log("[P3410] END");
} else {
    log("[P3410] IMAGE_READ_OK: " + inputPath);

    function runCase(name, firstColor, colors) {
        let result = {
            name: name,
            firstColor: firstColor,
            firstColorType: typeof firstColor,
            colors: colors,
            offsetColorTypes: [],
            status: "UNKNOWN"
        };

        for (let i = 0; i < colors.length; i++) {
            result.offsetColorTypes.push(typeof colors[i][2]);
        }

        try {
            let point = images.findMultiColors(
                img,
                firstColor,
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
            result.error = String(e);
        }

        log("[P3410] CASE: " + JSON.stringify(result));
        return result;
    }

    let caseA = runCase(
        "A",
        "#123456",
        [
            [10, 20, "#ffffff"],
            [30, 40, "#000000"]
        ]
    );

    let caseB = runCase(
        "B",
        "#55b335",
        [
            [2, -27, "#92dd48"]
        ]
    );

    let caseC = runCase(
        "C",
        "#55b335",
        [
            [2, -27, 0x92dd48]
        ]
    );

    let caseD = runCase(
        "D",
        "#55b335",
        [
            [2, -27, "#ffffff"]
        ]
    );

    let caseE = runCase(
        "E",
        0x55b335,
        [
            [2, -27, "#92dd48"]
        ]
    );

    img.recycle();

    log("[P3410] IMAGE_RECYCLED");
    log("[P3410] STATUS: ALL_CASES_DONE");
    log("[P3410] END");
}
