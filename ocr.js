/**
 * ocr.js
 * Bot.js 第一代 Rhino
 * OCR 最小骨架：MLKitOCR 会话式封装
 *
 * Phase 3.1 只建立加载、释放和参数校验边界；
 * MLKitOCR 运行时返回结构尚未设备实测，detect() 暂不可用于业务判断。
 */

let PLUGIN_PACKAGE = "org.autojs.autojspro.plugin.mlkit.ocr";

function makeError(message) {
    return new Error("[OCR] " + message);
}

function isFiniteInteger(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value;
}

function validateRegion(img, region) {
    if (!Array.isArray(region) || region.length !== 4) {
        throw makeError("region 必须是 [x, y, width, height]");
    }

    for (let i = 0; i < 4; i++) {
        if (!isFiniteInteger(region[i])) {
            throw makeError("region 必须是四个整数");
        }
    }

    if (region[0] < 0 || region[1] < 0 || region[2] <= 0 || region[3] <= 0) {
        throw makeError("region 坐标或宽高不合法");
    }

    if (typeof img.getWidth === "function" && typeof img.getHeight === "function") {
        let imgWidth = img.getWidth();
        let imgHeight = img.getHeight();

        if (region[0] + region[2] > imgWidth || region[1] + region[3] > imgHeight) {
            throw makeError("region 超出图片范围: " + imgWidth + "x" + imgHeight);
        }
    }
}

function validateKeywords(keywords) {
    if (!Array.isArray(keywords) || keywords.length === 0) {
        throw makeError("keywords 必须是非空数组");
    }

    for (let i = 0; i < keywords.length; i++) {
        if (typeof keywords[i] !== "string" || keywords[i].length === 0) {
            throw makeError("keywords 第 " + (i + 1) + " 项必须是非空字符串");
        }
    }
}

function validateDetectOptions(img, options) {
    if (options == null || typeof options !== "object" || Array.isArray(options)) {
        throw makeError("options 必须是对象");
    }

    validateRegion(img, options.region);
    validateKeywords(options.keywords);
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
        detect: function (img, options) {
            if (released) {
                throw makeError("OCR 会话已释放，不能继续识别");
            }

            if (img == null) {
                throw makeError("img 不能为空");
            }

            validateDetectOptions(img, options);

            throw makeError("MLKitOCR 运行时返回结构尚未核实，detect 暂不可用（需 Phase 3.2 设备实测后再接入）");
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
