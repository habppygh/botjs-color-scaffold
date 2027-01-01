# Phase 3.0：模块化设计与 OCR 能力核实（静态阶段）

## 1. 阶段范围

本阶段只做架构设计、官方文档核实和只读环境确认，不修改生产代码、不新增生产模块、不运行设备测试。

- 架构负责人：ChatGPT
- 执行人：豆包（Sub Agent）
- 基线 HEAD：`0c75bdb`（Round 06 完成版本）

## 2. 现有能力盘点

| 能力 | 当前状态 | 所在文件 | 本阶段架构决定 |
|---|---|---|---|
| 多点找色底层 | 已有 | `image.js` | 继续复用，不重写 |
| 图色助手格式解析 | 已有（格式 1/格式 2） | `image.js` | 继续复用 `parseHelperFormat()` |
| 按名称查颜色模板 | 已有 | `image.js` | 保留现有能力 |
| 坐标点击 | 已有 | `input.js` | 继续复用 |
| 按按钮数据查找并点击 | 未完成 | 无 | 新增 `button.js` |
| OCR | 未完成 | 无 | 新增 `ocr.js` |
| 业务流程编排 | 由脚本承担 | `main.js`/测试脚本 | 不把业务流程塞进生产模块 |

结论：

- 多点找色底层封装已经完成，不需要重写 `image.js`；
- 按钮级封装目前没有，需要新增 `button.js`，组合 `image.js` 的查找能力与 `input.js` 的点击能力；
- OCR 目前没有实现，需要新增独立的 `ocr.js`；
- 不新增 `action.js`，不引入配置中心或插件管理框架，保持骨架最小。

## 3. 目标模块结构

```text
测试脚本 / main.js
  只负责流程编排、等待、条件判断、结果记录
        │
        ├── button.js      按钮查找 + 点击（组合 image.js + input.js）
        ├── ocr.js         OCR 初始化、裁剪、识别、释放
        ├── image.js       多点找色、比色、格式解析、找图
        ├── input.js       坐标点击
        ├── auto.js        自动截图授权
        └── app.js         启动游戏
```

模块职责边界：

- `image.js`：只负责识别与格式解析，不自动点击，不初始化 OCR；
- `input.js`：只负责坐标点击；
- `button.js`：只负责按钮级查找与点击；
- `ocr.js`：只负责 OCR 识别与资源管理，不点击；
- 测试脚本：负责把「进入游戏点击 → 等待 5 秒 → OCR → 第二按钮点击」串起来。

## 4. `button.js` 设计

### 4.1 导出接口

```js
module.exports = {
    find: findButton,
    click: clickButton
};
```

### 4.2 参数与行为

- 接收图色助手原始字符串，或已经解析好的配置对象；
- 字符串输入时调用 `imageTools.parseHelperFormat()`；
- 调用 `imageTools.findMultiColors(img, firstColor, colors, options)`；
- 找到后取得基准点坐标 `(x, y)`；
- `click` 版本调用 `input.js(x, y)` 点击；
- 未找到时不点击；
- 异常直接抛出，不把参数错误或 API 异常伪装成「没找到」。

### 4.3 返回结构

找到并点击成功：

```js
{
    found: true,
    clicked: true,
    x: 345,
    y: 934,
    point: point
}
```

未找到：

```js
{
    found: false,
    clicked: false,
    x: null,
    y: null,
    point: null
}
```

对于 `find`（只查找不点击），`clicked` 固定为 `false`；`click`（查找并点击）才可能为 `true`。

### 4.4 threshold 规则

- 默认严格保留原始数据中的 `threshold`，不自动调节；
- 调用方可以通过独立可选参数显式覆盖 `threshold`，例如：

```js
button.click(img, buttonData, {
    threshold: 50
});
```

- 覆盖参数只允许修改 `threshold`，不得修改颜色、偏移点或 `region`；
- 日志必须同时记录原始 `threshold` 和实际使用 `threshold`；
- Round 06 使用过的 `threshold=50` 是特定画面下的测试参数，不能成为默认值。

## 5. `ocr.js` 设计

### 5.1 OCR 引擎策略

优先级与边界：

1. **首选 MLKitOCR 插件**：`$plugins.load("org.autojs.autojspro.plugin.mlkit.ocr")` 加载并 `new MLKitOCR()`；
2. **暂不自动降级到内置 `$ocr`**：官方文档明确提示内置 PaddleOCR 在部分 Android 12+ 环境兼容性差、仅支持 64 位系统且模拟器不可用；
3. 当前 MuMu Android 12 模拟器只有在 MLKitOCR 插件实际安装并设备验证后才可使用 OCR；
4. 两个引擎都不可用或插件加载失败时：明确失败并停止，不能把空结果当成 OCR 成功。

### 5.2 导出接口（会话式 API）

```js
let ocrTools = require("ocr.js");

let ocr = ocrTools.create();

let result = ocr.detect(img, {
    region: [290, 290, 140, 50],
    keywords: ["放置", "奖励"]
});

ocr.release();
```

### 5.3 接口行为

- `create()`：
  - 加载 MLKitOCR 插件并创建 OCR 实例；
  - 插件缺失、加载失败、构造失败时抛出明确 `[OCR]` 错误；
  - 返回带 `detect`、`release` 方法的 OCR 会话对象。
- `detect(img, options)`：
  - `img` 为原始截图或图片对象，模块不回收调用方传入的原始图片；
  - `options.region` 使用 `[x, y, width, height]`，用户给出的左上 `(290,290)`、右下 `(430,340)` 换算为 `[290, 290, 140, 50]`；
  - 通过 `images.clip(img, x, y, width, height)` 裁剪区域后交给 MLKitOCR `detect()`；
  - `images.clip()` 生成的临时图片必须在 `finally` 中 `recycle()`；
  - `options.keywords` 为关键字数组；
  - 将 OCR 原生结果转换为普通 JS 数据，不向业务脚本暴露 Java 对象；
  - 返回结构：

```js
{
    success: true,
    texts: ["放置奖励"],
    matchedKeywords: ["放置", "奖励"],
    matched: true,
    results: [
        {
            text: "放置奖励",
            confidence: 0.95,
            left: 10,
            top: 5,
            right: 100,
            bottom: 25
        }
    ]
}
```

  - 返回值中的坐标约定：第一阶段只保证关键字判断；`left/top/right/bottom` 是否相对于裁剪图需要在 Phase 3.2 设备实测确认后再决定是否加区域偏移；
  - 识别正常返回但未命中关键字：`success:true, matched:false`，属于有效识别结果但业务条件不满足；
  - 插件异常、detect 异常属于 OCR 执行失败，必须停止流程并报错。
- `release()`：
  - 释放 OCR 实例；
  - 封装层保证重复调用安全（内部判空并清空引用）；
  - 不依赖底层插件重复释放行为。

## 6. Bot.js 官方文档核实结果

### 6.1 OCR 文档

来源：`https://docs.botjs.org/rhino/api/ocr.html`（内置 `$ocr`）

- `$ocr.create([options])` 返回 OCR 对象；
- `options` 可包含 `models`（`slim`/`default`/自定义路径）、`labelsFile`、`cpuPowerMode`、`parallelThreads`、`useOpenCL`；
- `ocr.detect(image[, options])`：
  - `options` 支持 `max`、`detectRotation`、`region`；
  - `region` 格式为左上角 `(x,y)` 加宽高 `[x,y,width,height]`（也支持两个元素 `[x,y]` 到右下角）；
  - 返回 `OCRResult` 数组，字段包括 `confidence`、`text`、`bounds`、`rotation`、`rotationConfidence`、`javaObject`，并提供 `clickCenter()`；
- `ocr.release()` 需要在使用完毕后释放资源；
- 文档重要兼容性提醒原文要点：内置 `$ocr` 基于 PaddleOCR，「部分 Android 12+ 兼容性差」「仅支持 64 位系统（模拟器不可用）」「低端设备可能崩溃」，推荐使用 MLKitOCR 插件。

### 6.2 MLKitOCR 插件文档

来源：`https://docs.botjs.org/rhino/api/plugins/mlkit.html`

官方示例：

```js
let MLKitOCR = $plugins.load("org.autojs.autojspro.plugin.mlkit.ocr");
let ocr = new MLKitOCR();
let result = ocr.detect(capture);
ocr.release();
```

核实结论：

- 官方文档确认插件包名、加载方式和 `new MLKitOCR()` 构造方式；
- 官方文档确认存在 `detect(image)` 与 `release()` 调用；
- 官方文档未列出 `new MLKitOCR(options)` 的详细构造参数；
- 官方文档未给出 `detect(image)` 的完整返回字段契约，也未说明是否支持 `region` 参数；
- 因此不能直接把内置 `$ocr` 的 `OCRResult` 字段假设为 MLKitOCR 的返回结构；Phase 3.2 必须对 MLKitOCR 返回值做一次真实设备实测并记录字段，再确定 `ocr.js` 的结果映射；
- 文档未说明 MLKitOCR 能否直接识别 `images.clip()` 返回的 `Image`；从文档看它接受 `Image`，但实际兼容性需 Phase 3.2 设备实测确认。

### 6.3 插件加载文档

来源：`https://docs.botjs.org/rhino/api/plugins/usage.html`

- `$plugins.load(packageName)` 返回插件 `index.js` 中 `module.exports` 导出的对象；
- 插件未找到时抛出 `PluginLoadException`；
- `$plugins.load(packageName)` 查找顺序：先查已安装应用，再查项目根目录 `plugins` 目录；两处都找不到才报错；
- 外置插件需要单独安装 APK；打包内置插件需要将 APK 放到项目根目录 `plugins` 目录且文件名与包名一致（例如 `org.autojs.autojspro.plugin.mlkit.ocr.apk`）；
- 当前设备工作目录 `/storage/emulated/0/botjs/mcp/plugins` 不存在（只读检查结果），因此当前也没有通过工作目录 `plugins` 放置的插件 APK。

### 6.4 `images.clip()` 与图片释放

来源：`https://docs.botjs.org/rhino/api/images.html`

- `images.clip(img, x, y, w, h)` 从原图左上角 `(x,y)` 裁剪 `w*h` 区域，返回新的 `Image`；
- `images.clip()` 生成的图片必须手动 `recycle()`；
- `images.captureScreen()` 返回的图片不需要、也不应手动 `recycle()`；
- `images.read()` 本地文件图片必须手动 `recycle()`；
- 因此 OCR 封装中只回收 `images.clip()` 产生的临时图，不回收调用方传入的原始截图。

## 7. 当前设备 OCR 环境核实（只读）

本阶段只做只读环境查看，不安装插件、不运行 OCR 脚本、不修改设备环境：

- 设备：MuMu `127.0.0.1:16384`，Android 12，720×1280；
- ABI：`x86_64`（`ro.product.cpu.abi`）；
- 宿主：Bot.js 1.0.5 / versionCode 10005；
- `adb shell pm list packages | Select-String 'mlkit|autojs|botjs|paddle|ocr'` 结果中未出现 `org.autojs.autojspro.plugin.mlkit.ocr` 或 MLKit/OCR 插件包；
- 设备工作目录 `/storage/emulated/0/botjs/mcp/` 下不存在 `plugins` 目录；
- 结论：当前设备很可能未安装 MLKitOCR 插件，Phase 3.2 需要先由用户批准安装官方插件 APK（或通过 `plugins` 目录提供 APK），再单独做运行时探测；本轮不安装、不运行、不尝试内置 `$ocr`。

## 8. 测试流程规划（暂不执行）

用户给出的完整测试目标：

1. 从登录画面开始，自动授权并启动游戏，等待登录页出现（建议沿用 Round 06 冷启动准备方式）；
2. 截取当前屏幕；
3. 使用第一组「进入游戏」原始 Helper 数据，通过 `button.js` 查找并点击：
   - `"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}`
   - 默认使用原始 threshold 26；只有测试脚本显式传覆盖参数时才可用其他值（例如 Round 06 的 50）；
   - 只有 `found === true` 且点击返回严格 `true` 才继续；
4. `sleep(5000)`；
5. 重新截图（不能用点击前旧图），OCR 区域：
   - 左上 `(290, 290)`、右下 `(430, 340)`；
   - 换算为 `[290, 290, 140, 50]`；
   - 关键字 `["放置", "奖励"]`；
6. 如果 OCR 命中「放置」或「奖励」，使用第二组原始 Helper 数据通过 `button.js` 查找并点击：
   - `"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}`
   - 颜色、偏移点、region、threshold 均保持原数据，不做修改；
7. 记录截图、OCR 原始文本、关键字命中结果、找色坐标、点击返回值和最终状态。

如果 OCR 未命中关键字：记录业务条件不满足并停止，不点击第二个目标；如果 OCR 插件缺失/加载失败/识别异常：记录 OCR 失败并停止，不能继续点击。

## 9. 后续阶段与设备执行门禁

| 阶段 | 内容 | 设备执行 |
|---|---|---|
| Phase 3.0（本轮） | 模块设计与 OCR 能力静态核实 | 不允许（已完成，未运行设备测试） |
| Phase 3.1 | 新增 `button.js`、`ocr.js` 最小骨架和离线测试 | 不允许 |
| Phase 3.2 | 安装/探测 MLKitOCR，确认真实识别能力与返回字段 | 需审核批准后允许 |
| Phase 3.3 | 点击进入游戏 → 等待 5 秒 → OCR → 第二按钮点击联测 | 需审核批准后允许 |
| Phase 3.4 | README 更新与完整能力验收 | 视需要 |

## 10. 本阶段声明

- 本轮没有修改 `image.js`、`input.js`、`auto.js`、`app.js`、`main.js`；
- 本轮没有新增或修改生产模块 `button.js`、`ocr.js`；
- 本轮没有修改颜色参数和 `threshold`；
- 本轮没有执行真实设备测试（没有运行 `engines.run_file`、没有调用 OCR detect、没有点击游戏、没有申请新权限、没有执行 ADB 输入）；
- 本轮没有安装 MLKitOCR 插件，没有尝试内置 `$ocr` 初始化或识别；
- 本轮仅进行了官方文档查询、仓库静态检查和只读设备环境查看（`pm list packages`、目录 `ls`）。
