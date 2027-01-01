/**
 * ocr.js
 * Bot.js 第一代 Rhino
 * MLKitOCR 会话式封装：加载、识别、释放
 *
 * Phase 3.3：按 Phase 3.2 设备实测结果接入真实 detect()。
 * - 只通过官方 MLKitOCR 插件识别；
 * - detect(img) 直接返回原生 OCRResult 数组；
 * - 不直接调用内置 $ocr，不自动降级；
 * - 不增加置信度过滤、文字纠错或坐标转换。
 *
 * Phase 3.4.28.8 依赖说明：
 * - 调用方 main.js 依据历史 Phase 3.2 设备实测读取 OCRResult.text、confidence 与 bounds（bounds 为裁剪图局部坐标，
 *   可读取 left/top/right/bottom）；官方 MLKitOCR 插件页未完整文档化 OCRResult 字段与 detect options，
 *   本模块继续只调用无参 detect(img)，不添加未经核实的 detect options，也不套用内置 $ocr 的字段契约。
 */

let PLUGIN_PACKAGE = "org.autojs.autojspro.plugin.mlkit.ocr";

function makeError(message) {
    return new Error("[OCR] " + message);
}

function createOcr() {
    if (typeof $plugins === "undefined" || $plugins == null || typeof $plugins.load !== "function") {
        throw makeError("当前环境不支持 $plugins.load，无法加载 MLKitOCR 插件");
    }

    let MLKitOCR;

    try {
        MLKitOCR = $plugins.load(PLUGIN_PACKAGE);
    } catch (eLoad) {
        throw makeError("MLKitOCR 插件加载失败（" + PLUGIN_PACKAGE + "）: " + eLoad);
    }

    if (typeof MLKitOCR !== "function") {
        throw makeError("MLKitOCR 插件导出不是构造函数");
    }

    let nativeOcr;

    try {
        nativeOcr = new MLKitOCR();
    } catch (eNew) {
        throw makeError("创建 MLKitOCR 实例失败: " + eNew);
    }

    let released = false;

    let session = {
        detect: function (img) {
            if (released) {
                throw makeError("OCR 会话已释放，不能继续识别");
            }

            if (nativeOcr == null) {
                throw makeError("OCR 实例不可用");
            }

            if (img == null) {
                throw makeError("img 不能为空");
            }

            let result;

            try {
                result = nativeOcr.detect(img);
            } catch (eDetect) {
                throw makeError("MLKitOCR 识别失败: " + eDetect);
            }

            if (!Array.isArray(result)) {
                let resultType = result === null ? "null" : typeof result;
                throw makeError("MLKitOCR 返回值不是数组（实际类型: " + resultType + "）");
            }

            return result;
        },
        release: function () {
            if (released) {
                return;
            }

            released = true;
            let target = nativeOcr;
            nativeOcr = null;

            if (target != null && typeof target.release === "function") {
                try {
                    target.release();
                } catch (eRelease) {
                    throw makeError("释放 OCR 实例失败: " + eRelease);
                }
            }
        }
    };

    return session;
}

module.exports = {
    create: createOcr
};
