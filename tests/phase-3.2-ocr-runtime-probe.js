/**
 * tests/phase-3.2-ocr-runtime-probe.js
 * Phase 3.2：官方 MLKitOCR 插件运行时探测（仅 OCR 探测，不执行任何游戏点击）
 *
 * 目的：
 * 1. 按官方调用方式加载并构造 MLKitOCR；
 * 2. 对 captureScreen() 当前画面做 OCR，完整记录真实返回结构；
 * 3. 对 [290, 290, 140, 50] 裁剪图做 OCR，确认是否接受 images.clip() 返回的 Image；
 * 4. 仅依据真实返回中的字符串判断是否包含「放置」「奖励」；
 * 5. finally 中回收 crop 并释放 OCR，原始截图不手动 recycle。
 *
 * 本脚本不修改任何业务模块，不点击屏幕，不调用内置 $ocr。
 */

let TAG = "[P32]";
let PLUGIN_PACKAGE = "org.autojs.autojspro.plugin.mlkit.ocr";
let OCR_REGION = [290, 290, 140, 50];
let KEYWORDS = ["放置", "奖励"];
let OUTPUT_DIR = "/storage/emulated/0/botjs/mcp/tests";
let RAW_IMAGE_PATH = OUTPUT_DIR + "/phase-3.2-capture.png";
let CROP_IMAGE_PATH = OUTPUT_DIR + "/phase-3.2-crop.png";
let SUMMARY_PATH = OUTPUT_DIR + "/phase-3.2-probe-result.json";

function info(message) {
    log(TAG + " " + message);
}

function truncateText(value, maxLength) {
    let text = String(value);

    if (text.length <= maxLength) {
        return text;
    }

    return text.substring(0, maxLength) + "...[truncated len=" + text.length + "]";
}

function safeErrorText(error) {
    let text;

    try {
        text = String(error);
    } catch (eString) {
        text = "<unprintable error>";
    }

    let parts = [truncateText(text, 1000)];

    try {
        if (error != null && error.name != null) {
            parts.push("name=" + String(error.name));
        }
    } catch (eName) {
    }

    try {
        if (error != null && error.message != null && text.indexOf(String(error.message)) < 0) {
            parts.push("message=" + String(error.message));
        }
    } catch (eMessage) {
    }

    return parts.join(" | ");
}

function safeToString(value) {
    try {
        return String(value);
    } catch (e) {
        return "<String() error: " + safeErrorText(e) + ">";
    }
}

function getObjectTag(value) {
    try {
        return String(Object.prototype.toString.call(value));
    } catch (e) {
        return "<object tag error: " + safeErrorText(e) + ">";
    }
}

function getClassName(value) {
    if (value === null || value === undefined) {
        return null;
    }

    try {
        if (typeof value.getClass === "function") {
            let cls = value.getClass();

            if (cls != null && typeof cls.getName === "function") {
                return String(cls.getName());
            }
        }
    } catch (eClass) {
    }

    try {
        if (value.constructor != null && value.constructor.name) {
            return String(value.constructor.name);
        }
    } catch (eConstructor) {
    }

    return null;
}

function safeOwnKeys(value) {
    let keys = [];
    let seen = {};

    if (value === null || value === undefined) {
        return keys;
    }

    if (typeof value !== "object" && typeof value !== "function") {
        return keys;
    }

    function addKey(key) {
        let text = String(key);

        if (seen[text] !== true) {
            seen[text] = true;
            keys.push(text);
        }
    }

    try {
        let objectKeys = Object.keys(value);

        if (objectKeys != null) {
            for (let i = 0; i < objectKeys.length; i++) {
                addKey(objectKeys[i]);
            }
        }
    } catch (eKeys) {
    }

    try {
        let names = Object.getOwnPropertyNames(value);

        if (names != null) {
            for (let j = 0; j < names.length; j++) {
                addKey(names[j]);
            }
        }
    } catch (eNames) {
    }

    return keys;
}

function readProperty(target, key) {
    try {
        return { ok: true, value: target[key], error: null };
    } catch (eRead) {
        return { ok: false, value: null, error: safeErrorText(eRead) };
    }
}

function describeJavaObject(value) {
    let description = {
        jsType: typeof value,
        objectTag: getObjectTag(value),
        className: getClassName(value),
        toString: truncateText(safeToString(value), 500),
        fields: [],
        methods: [],
        getters: {}
    };

    if (value === null || value === undefined) {
        return description;
    }

    let cls = null;

    try {
        if (typeof value.getClass === "function") {
            cls = value.getClass();
        }
    } catch (eGetClass) {
        description.getClassError = safeErrorText(eGetClass);
    }

    if (cls == null) {
        return description;
    }

    try {
        let fields = cls.getFields();

        if (fields != null) {
            let fieldCount = fields.length;

            for (let i = 0; i < fieldCount && i < 80; i++) {
                let field = fields[i];
                let fieldName = null;
                let fieldType = null;

                try {
                    fieldName = String(field.getName());
                } catch (eFieldName) {
                    fieldName = null;
                }

                try {
                    fieldType = String(field.getType().getName());
                } catch (eFieldType) {
                    fieldType = null;
                }

                description.fields.push({ name: fieldName, type: fieldType });
            }
        }
    } catch (eFields) {
        description.fieldsError = safeErrorText(eFields);
    }

    try {
        let methods = cls.getMethods();

        if (methods != null) {
            let methodCount = methods.length;

            for (let j = 0; j < methodCount && description.methods.length < 120; j++) {
                let method = methods[j];
                let methodName = null;
                let paramCount = -1;

                try {
                    methodName = String(method.getName());
                } catch (eMethodName) {
                    methodName = null;
                }

                try {
                    let paramTypes = method.getParameterTypes();

                    if (paramTypes != null) {
                        paramCount = paramTypes.length;
                    }
                } catch (eParamTypes) {
                    paramCount = -1;
                }

                description.methods.push({ name: methodName, paramCount: paramCount });
            }
        }
    } catch (eMethods) {
        description.methodsError = safeErrorText(eMethods);
    }

    let candidateGetters = ["getText", "getConfidence", "getBoundingBox", "getRotation"];

    for (let k = 0; k < candidateGetters.length; k++) {
        let getterName = candidateGetters[k];
        let exists = false;

        for (let m = 0; m < description.methods.length; m++) {
            if (description.methods[m].name === getterName && description.methods[m].paramCount === 0) {
                exists = true;
                break;
            }
        }

        if (!exists) {
            description.getters[getterName] = { available: false, error: null, value: null };
            continue;
        }

        try {
            let getterResult = value[getterName]();
            description.getters[getterName] = {
                available: true,
                error: null,
                value: describeValue(getterResult, 1)
            };
        } catch (eGetter) {
            description.getters[getterName] = {
                available: true,
                error: safeErrorText(eGetter),
                value: null
            };
        }
    }

    return description;
}

function describeValue(value, depth) {
    if (value === null) {
        return { type: "null", text: "null" };
    }

    let valueType = typeof value;

    if (valueType === "undefined") {
        return { type: "undefined" };
    }

    if (valueType === "string") {
        return {
            type: "string",
            length: value.length,
            text: truncateText(value, 2000)
        };
    }

    if (valueType === "number") {
        return { type: "number", value: value, text: String(value) };
    }

    if (valueType === "boolean") {
        return { type: "boolean", value: value };
    }

    if (valueType === "function") {
        return {
            type: "function",
            name: value.name != null ? String(value.name) : null,
            text: truncateText(safeToString(value), 300)
        };
    }

    if (depth <= 0) {
        return {
            type: valueType,
            objectTag: getObjectTag(value),
            className: getClassName(value),
            text: truncateText(safeToString(value), 500)
        };
    }

    if (Array.isArray(value)) {
        let arrayDescription = {
            type: "array",
            length: value.length,
            objectTag: getObjectTag(value),
            className: getClassName(value),
            extraKeys: [],
            extraProperties: {},
            sampleItems: []
        };

        let arrayKeys = safeOwnKeys(value);

        for (let i = 0; i < arrayKeys.length && i < 100; i++) {
            let key = arrayKeys[i];

            if (key === "length" || /^\d+$/.test(key)) {
                continue;
            }

            arrayDescription.extraKeys.push(key);
            let arrayProperty = readProperty(value, key);

            if (arrayProperty.ok) {
                arrayDescription.extraProperties[key] = describeValue(arrayProperty.value, depth - 1);
            } else {
                arrayDescription.extraProperties[key] = { readError: arrayProperty.error };
            }
        }

        let sampleCount = value.length < 5 ? value.length : 5;

        for (let j = 0; j < sampleCount; j++) {
            arrayDescription.sampleItems.push(describeValue(value[j], depth - 1));
        }

        return arrayDescription;
    }

    let description = {
        type: "object",
        objectTag: getObjectTag(value),
        className: getClassName(value),
        text: truncateText(safeToString(value), 500),
        ownKeys: [],
        properties: {}
    };

    let keys = safeOwnKeys(value);
    let keyLimit = keys.length < 80 ? keys.length : 80;

    for (let k = 0; k < keyLimit; k++) {
        let keyName = keys[k];

        if (keyName === "__proto__" || keyName === "constructor" || keyName === "toString" ||
                keyName === "valueOf" || keyName === "hasOwnProperty" || keyName === "isPrototypeOf" ||
                keyName === "propertyIsEnumerable" || keyName === "toLocaleString") {
            continue;
        }

        description.ownKeys.push(keyName);
        let property = readProperty(value, keyName);

        if (property.ok) {
            description.properties[keyName] = describeValue(property.value, depth - 1);
        } else {
            description.properties[keyName] = { readError: property.error };
        }
    }

    return description;
}

function describeOcrItem(item, index) {
    let description = {
        index: index,
        jsType: typeof item,
        objectTag: getObjectTag(item),
        className: getClassName(item),
        ownKeys: [],
        properties: {},
        javaObject: null
    };

    if (item === null || item === undefined) {
        return description;
    }

    let keys = safeOwnKeys(item);
    let keyLimit = keys.length < 120 ? keys.length : 120;

    for (let i = 0; i < keyLimit; i++) {
        let key = keys[i];
        description.ownKeys.push(key);

        if (key === "javaObject") {
            continue;
        }

        let property = readProperty(item, key);

        if (property.ok) {
            description.properties[key] = describeValue(property.value, 1);
        } else {
            description.properties[key] = { readError: property.error };
        }
    }

    let javaObjectProperty = readProperty(item, "javaObject");

    if (javaObjectProperty.ok && javaObjectProperty.value != null) {
        description.javaObject = describeJavaObject(javaObjectProperty.value);
    } else if (!javaObjectProperty.ok) {
        description.javaObjectReadError = javaObjectProperty.error;
    }

    return description;
}

function describeTopLevelResult(result) {
    let description = {
        jsType: typeof result,
        objectTag: getObjectTag(result),
        className: getClassName(result),
        isArray: Array.isArray(result)
    };

    if (result === null) {
        description.text = "null";
        return description;
    }

    if (result === undefined) {
        description.text = "undefined";
        return description;
    }

    if (Array.isArray(result)) {
        description.length = result.length;
        description.extraKeys = [];
        description.extraProperties = {};
        description.items = [];

        let resultKeys = safeOwnKeys(result);

        for (let i = 0; i < resultKeys.length && i < 120; i++) {
            let key = resultKeys[i];

            if (key === "length" || /^\d+$/.test(key)) {
                continue;
            }

            description.extraKeys.push(key);
            let resultProperty = readProperty(result, key);

            if (resultProperty.ok) {
                description.extraProperties[key] = describeValue(resultProperty.value, 1);
            } else {
                description.extraProperties[key] = { readError: resultProperty.error };
            }
        }

        for (let j = 0; j < result.length && j < 200; j++) {
            description.items.push(describeOcrItem(result[j], j));
        }

        return description;
    }

    description.value = describeValue(result, 2);
    description.javaObject = describeJavaObject(result);
    return description;
}

function extractRecognizedTextEntries(result) {
    let entries = [];

    if (result === null || result === undefined) {
        return entries;
    }

    if (Array.isArray(result)) {
        let resultKeys = safeOwnKeys(result);

        for (let i = 0; i < resultKeys.length; i++) {
            let key = resultKeys[i];

            if (key === "length" || /^\d+$/.test(key)) {
                continue;
            }

            let extraProperty = readProperty(result, key);

            if (extraProperty.ok && typeof extraProperty.value === "string") {
                entries.push({
                    path: "array." + key,
                    text: extraProperty.value
                });
            }
        }

        for (let j = 0; j < result.length; j++) {
            let item = result[j];

            if (item === null || item === undefined || typeof item !== "object") {
                continue;
            }

            let itemKeys = safeOwnKeys(item);

            for (let k = 0; k < itemKeys.length; k++) {
                let key = itemKeys[k];
                let property = readProperty(item, key);

                if (property.ok && typeof property.value === "string") {
                    entries.push({
                        path: "item[" + j + "]." + key,
                        text: property.value
                    });
                }
            }
        }
    }

    return entries;
}

function findKeywordMatches(entries, keywords) {
    let matches = [];

    for (let i = 0; i < entries.length; i++) {
        for (let j = 0; j < keywords.length; j++) {
            if (entries[i].text.indexOf(keywords[j]) >= 0) {
                matches.push({
                    path: entries[i].path,
                    keyword: keywords[j],
                    text: truncateText(entries[i].text, 500)
                });
            }
        }
    }

    return matches;
}

function runDetect(ocr, image, label) {
    let record = {
        label: label,
        ok: false,
        durationMs: null,
        error: null,
        result: null,
        textEntries: [],
        keywordMatches: []
    };

    let start = Date.now();

    try {
        let result = ocr.detect(image);
        record.durationMs = Date.now() - start;
        record.ok = true;
        record.result = describeTopLevelResult(result);
        record.textEntries = extractRecognizedTextEntries(result);
        record.keywordMatches = findKeywordMatches(record.textEntries, KEYWORDS);
        return record;
    } catch (eDetect) {
        record.durationMs = Date.now() - start;
        record.error = safeErrorText(eDetect);
        return record;
    }
}

function writeTextFile(path, text) {
    let output = null;

    try {
        output = new java.io.FileOutputStream(path);
        let bytes = new java.lang.String(text).getBytes("UTF-8");
        output.write(bytes);
        output.flush();
        return true;
    } catch (eWrite) {
        info("ERROR 写入结果文件失败: " + safeErrorText(eWrite));
        return false;
    } finally {
        if (output != null) {
            try {
                output.close();
            } catch (eClose) {
            }
        }
    }
}

function fileExistsNonEmpty(path) {
    try {
        let file = new java.io.File(path);
        return file.exists() && file.length() > 0;
    } catch (eFile) {
        return false;
    }
}

function logDetectBrief(prefix, record) {
    if (record == null) {
        info(prefix + " record=null");
        return;
    }

    let resultType = null;
    let arrayLength = null;

    if (record.result != null) {
        resultType = record.result.jsType;
        arrayLength = record.result.length != null ? record.result.length : null;
    }

    info(prefix + " ok=" + record.ok +
        " durationMs=" + record.durationMs +
        " error=" + (record.error == null ? "null" : record.error) +
        " resultType=" + resultType +
        " arrayLength=" + arrayLength +
        " textEntryCount=" + record.textEntries.length +
        " keywordMatchCount=" + record.keywordMatches.length);

    if (record.textEntries.length > 0) {
        let texts = [];

        for (let i = 0; i < record.textEntries.length && i < 30; i++) {
            texts.push(record.textEntries[i].path + "=" + truncateText(record.textEntries[i].text, 120));
        }

        info(prefix + " texts: " + texts.join(" | "));
    }

    if (record.keywordMatches.length > 0) {
        info(prefix + " keywordMatches=" + JSON.stringify(record.keywordMatches));
    }
}

function runProbe() {
    let summary = {
        phase: "3.2",
        script: "tests/phase-3.2-ocr-runtime-probe.js",
        pluginPackage: PLUGIN_PACKAGE,
        region: OCR_REGION,
        keywords: KEYWORDS,
        startedAt: Date.now(),
        status: "RUNNING",
        permission: null,
        capture: null,
        plugin: {
            load: null,
            construct: null,
            instance: null
        },
        detectFull: null,
        crop: null,
        release: null,
        usedAfterRelease: false,
        keywordCheck: null,
        topError: null
    };

    info("开始 Phase 3.2 MLKitOCR 运行时探测");

    let ocr = null;

    try {
        // 1. 加载插件
        let loadRecord = {
            packageName: PLUGIN_PACKAGE,
            ok: false,
            durationMs: null,
            error: null,
            resultType: null,
            objectTag: null,
            constructorName: null,
            resultKeys: [],
            resultString: null
        };
        let loadStart = Date.now();
        let MLKitOCR = null;

        try {
            if (typeof $plugins === "undefined" || $plugins == null || typeof $plugins.load !== "function") {
                throw new Error("当前环境没有 $plugins.load");
            }

            MLKitOCR = $plugins.load(PLUGIN_PACKAGE);
            loadRecord.durationMs = Date.now() - loadStart;
            loadRecord.ok = true;
            loadRecord.resultType = typeof MLKitOCR;
            loadRecord.objectTag = getObjectTag(MLKitOCR);
            loadRecord.constructorName = (MLKitOCR != null && MLKitOCR.name != null) ? String(MLKitOCR.name) : null;
            loadRecord.resultKeys = safeOwnKeys(MLKitOCR).slice(0, 40);
            loadRecord.resultString = truncateText(safeToString(MLKitOCR), 300);
        } catch (eLoad) {
            loadRecord.durationMs = Date.now() - loadStart;
            loadRecord.error = safeErrorText(eLoad);
        }

        summary.plugin.load = loadRecord;
        info("PLUGIN_LOAD ok=" + loadRecord.ok +
            " durationMs=" + loadRecord.durationMs +
            " resultType=" + loadRecord.resultType +
            " objectTag=" + loadRecord.objectTag +
            " constructorName=" + loadRecord.constructorName +
            " error=" + (loadRecord.error == null ? "null" : loadRecord.error));

        if (loadRecord.ok !== true) {
            summary.status = "BLOCKED_PLUGIN_LOAD_FAILED";
            return;
        }

        // 2. 构造实例
        let constructRecord = {
            ok: false,
            durationMs: null,
            error: null
        };
        let newStart = Date.now();

        try {
            ocr = new MLKitOCR();
            constructRecord.ok = true;
        } catch (eNew) {
            constructRecord.error = safeErrorText(eNew);
        }

        constructRecord.durationMs = Date.now() - newStart;
        summary.plugin.construct = constructRecord;
        info("PLUGIN_CONSTRUCT ok=" + constructRecord.ok +
            " durationMs=" + constructRecord.durationMs +
            " error=" + (constructRecord.error == null ? "null" : constructRecord.error));

        if (constructRecord.ok !== true) {
            summary.status = "BLOCKED_CONSTRUCT_FAILED";
            return;
        }

        // 3. 实例能力检查
        let instanceRecord = {
            jsType: typeof ocr,
            objectTag: getObjectTag(ocr),
            className: getClassName(ocr),
            ownKeys: safeOwnKeys(ocr).slice(0, 60),
            hasDetect: false,
            hasRelease: false
        };

        try {
            instanceRecord.hasDetect = typeof ocr.detect === "function";
        } catch (eHasDetect) {
            instanceRecord.hasDetectError = safeErrorText(eHasDetect);
        }

        try {
            instanceRecord.hasRelease = typeof ocr.release === "function";
        } catch (eHasRelease) {
            instanceRecord.hasReleaseError = safeErrorText(eHasRelease);
        }

        summary.plugin.instance = instanceRecord;
        info("PLUGIN_INSTANCE jsType=" + instanceRecord.jsType +
            " objectTag=" + instanceRecord.objectTag +
            " className=" + instanceRecord.className +
            " hasDetect=" + instanceRecord.hasDetect +
            " hasRelease=" + instanceRecord.hasRelease +
            " ownKeys=" + instanceRecord.ownKeys.join(","));

        if (instanceRecord.hasDetect !== true || instanceRecord.hasRelease !== true) {
            summary.status = "BLOCKED_INSTANCE_CONTRACT";
            return;
        }

        // 4. 截图权限：已有权限直接复用；没有则调用项目 auto.js 自动点击系统授权弹窗
        let permissionRecord = {
            apiAvailable: false,
            alreadyGranted: null,
            autoAuthCalled: false,
            autoAuthResult: null,
            error: null
        };

        try {
            if (typeof $images !== "undefined" && $images != null && typeof $images.getScreenCaptureOptions === "function") {
                permissionRecord.apiAvailable = true;
                let existingOptions = $images.getScreenCaptureOptions();
                permissionRecord.alreadyGranted = existingOptions !== null && typeof existingOptions === "object";
            }
        } catch (ePermissionCheck) {
            permissionRecord.error = safeErrorText(ePermissionCheck);
        }

        if (permissionRecord.alreadyGranted !== true) {
            permissionRecord.autoAuthCalled = true;

            try {
                let autoGrant = require("auto.js");

                if (typeof autoGrant !== "function") {
                    permissionRecord.error = "auto.js 导出不是函数";
                } else {
                    permissionRecord.autoAuthResult = autoGrant();
                }
            } catch (eAutoAuth) {
                permissionRecord.error = safeErrorText(eAutoAuth);
            }
        }

        summary.permission = permissionRecord;
        info("PERMISSION apiAvailable=" + permissionRecord.apiAvailable +
            " alreadyGranted=" + permissionRecord.alreadyGranted +
            " autoAuthCalled=" + permissionRecord.autoAuthCalled +
            " autoAuthResult=" + permissionRecord.autoAuthResult +
            " error=" + (permissionRecord.error == null ? "null" : permissionRecord.error));

        if (permissionRecord.alreadyGranted !== true && permissionRecord.autoAuthResult !== true) {
            summary.status = "BLOCKED_CAPTURE_PERMISSION";
            return;
        }

        // 5. 获取当前屏幕截图（不点击、不改变游戏状态；原始截图不手动 recycle）
        let captureRecord = {
            ok: false,
            objectTag: null,
            className: null,
            width: null,
            height: null,
            savedPath: RAW_IMAGE_PATH,
            saved: false,
            error: null
        };
        let capture = null;

        try {
            capture = captureScreen();

            if (capture == null) {
                throw new Error("captureScreen() 返回空");
            }

            captureRecord.ok = true;
            captureRecord.objectTag = getObjectTag(capture);
            captureRecord.className = getClassName(capture);

            try {
                if (typeof capture.getWidth === "function") {
                    captureRecord.width = capture.getWidth();
                }
            } catch (eWidth) {
                captureRecord.widthError = safeErrorText(eWidth);
            }

            try {
                if (typeof capture.getHeight === "function") {
                    captureRecord.height = capture.getHeight();
                }
            } catch (eHeight) {
                captureRecord.heightError = safeErrorText(eHeight);
            }

            try {
                images.save(capture, RAW_IMAGE_PATH);
                captureRecord.saved = fileExistsNonEmpty(RAW_IMAGE_PATH);
            } catch (eSave) {
                captureRecord.saveError = safeErrorText(eSave);
            }
        } catch (eCapture) {
            captureRecord.error = safeErrorText(eCapture);
        }

        summary.capture = captureRecord;
        info("CAPTURE ok=" + captureRecord.ok +
            " width=" + captureRecord.width +
            " height=" + captureRecord.height +
            " saved=" + captureRecord.saved +
            " savedPath=" + RAW_IMAGE_PATH +
            " error=" + (captureRecord.error == null ? "null" : captureRecord.error));

        if (captureRecord.ok !== true) {
            summary.status = "CROP_OR_CAPTURE_FAILED";
            return;
        }

        // 6. 全屏 OCR
        summary.detectFull = runDetect(ocr, capture, "full");
        logDetectBrief("FULL_DETECT", summary.detectFull);

        // 7. 裁剪 [290, 290, 140, 50] 后 OCR
        let cropClipRecord = {
            ok: false,
            region: OCR_REGION,
            objectTag: null,
            className: null,
            width: null,
            height: null,
            savedPath: CROP_IMAGE_PATH,
            saved: false,
            error: null,
            recycled: false,
            recycleError: null
        };
        let cropDetectRecord = null;
        let crop = null;

        try {
            crop = images.clip(capture, OCR_REGION[0], OCR_REGION[1], OCR_REGION[2], OCR_REGION[3]);

            if (crop == null) {
                throw new Error("images.clip() 返回空");
            }

            cropClipRecord.ok = true;
            cropClipRecord.objectTag = getObjectTag(crop);
            cropClipRecord.className = getClassName(crop);

            try {
                if (typeof crop.getWidth === "function") {
                    cropClipRecord.width = crop.getWidth();
                }
            } catch (eCropWidth) {
                cropClipRecord.widthError = safeErrorText(eCropWidth);
            }

            try {
                if (typeof crop.getHeight === "function") {
                    cropClipRecord.height = crop.getHeight();
                }
            } catch (eCropHeight) {
                cropClipRecord.heightError = safeErrorText(eCropHeight);
            }

            try {
                images.save(crop, CROP_IMAGE_PATH);
                cropClipRecord.saved = fileExistsNonEmpty(CROP_IMAGE_PATH);
            } catch (eCropSave) {
                cropClipRecord.saveError = safeErrorText(eCropSave);
            }

            cropDetectRecord = runDetect(ocr, crop, "crop");
        } catch (eCrop) {
            cropClipRecord.error = safeErrorText(eCrop);
        } finally {
            if (crop != null) {
                try {
                    crop.recycle();
                    cropClipRecord.recycled = true;
                } catch (eRecycle) {
                    cropClipRecord.recycleError = safeErrorText(eRecycle);
                }
            }
        }

        summary.crop = {
            clip: cropClipRecord,
            detect: cropDetectRecord
        };
        info("CROP_CLIP ok=" + cropClipRecord.ok +
            " width=" + cropClipRecord.width +
            " height=" + cropClipRecord.height +
            " saved=" + cropClipRecord.saved +
            " recycled=" + cropClipRecord.recycled +
            " error=" + (cropClipRecord.error == null ? "null" : cropClipRecord.error) +
            " recycleError=" + (cropClipRecord.recycleError == null ? "null" : cropClipRecord.recycleError));
        logDetectBrief("CROP_DETECT", cropDetectRecord);

        // 8. 依据真实返回文本判断关键字（不使用异常/空结果/配置文字冒充成功）
        let fullHit = summary.detectFull != null && summary.detectFull.ok === true &&
            summary.detectFull.keywordMatches.length > 0;
        let cropHit = cropDetectRecord != null && cropDetectRecord.ok === true &&
            cropDetectRecord.keywordMatches.length > 0;
        let cropRecognizedAny = cropDetectRecord != null && cropDetectRecord.ok === true &&
            cropDetectRecord.textEntries.length > 0;
        let cropError = cropClipRecord.error != null ||
            (cropDetectRecord != null && cropDetectRecord.error != null);

        summary.keywordCheck = {
            targetKeywords: KEYWORDS,
            fullKeywordHit: fullHit,
            cropKeywordHit: cropHit,
            cropRecognizedAnyText: cropRecognizedAny,
            note: cropHit ? "真实识别文本命中关键字" :
                (cropError ? "裁剪或识别异常，未命中" :
                    (cropRecognizedAny ? "本次画面无目标文本" : "本次画面无目标文本（识别结果为空）"))
        };

        if (cropHit) {
            summary.status = "KEYWORDS_FOUND";
        } else if (cropError) {
            summary.status = "DETECT_ERROR";
        } else {
            summary.status = "NO_TARGET_TEXT_IN_CURRENT_FRAME";
        }

        info("KEYWORD_CHECK cropKeywordHit=" + cropHit +
            " fullKeywordHit=" + fullHit +
            " cropRecognizedAnyText=" + cropRecognizedAny +
            " note=" + summary.keywordCheck.note);
    } catch (eTop) {
        summary.topError = safeErrorText(eTop);
        summary.status = "PROBE_EXCEPTION";
        info("ERROR 顶层异常: " + summary.topError);
    } finally {
        // 9. 释放 OCR；释放后不再使用该实例
        if (ocr != null) {
            let releaseRecord = {
                ok: false,
                durationMs: null,
                error: null
            };
            let releaseStart = Date.now();

            try {
                ocr.release();
                releaseRecord.ok = true;
            } catch (eRelease) {
                releaseRecord.error = safeErrorText(eRelease);
            }

            releaseRecord.durationMs = Date.now() - releaseStart;
            summary.release = releaseRecord;
            summary.usedAfterRelease = false;
            info("RELEASE ok=" + releaseRecord.ok +
                " durationMs=" + releaseRecord.durationMs +
                " error=" + (releaseRecord.error == null ? "null" : releaseRecord.error));
        } else {
            summary.release = {
                ok: false,
                durationMs: 0,
                error: "未创建 OCR 实例，跳过 release",
                skipped: true
            };
            info("RELEASE skipped=true");
        }

        summary.finishedAt = Date.now();
        summary.durationMs = summary.finishedAt - summary.startedAt;

        let summaryText = JSON.stringify(summary);
        let writeOk = writeTextFile(SUMMARY_PATH, summaryText);
        info("SUMMARY_WRITE ok=" + writeOk +
            " path=" + SUMMARY_PATH +
            " bytes=" + (summaryText != null ? summaryText.length : -1));
        info("PROBE_DONE status=" + summary.status +
            " durationMs=" + summary.durationMs +
            " usedAfterRelease=" + summary.usedAfterRelease);
    }
}

runProbe();
