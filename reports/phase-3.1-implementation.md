# Phase 3.1：按钮封装与 OCR 最小骨架实现报告

## 1. 阶段范围

- 基线 HEAD：`ab90b62`
- 代码提交 SHA：`9302971113cb0d22481372ce5ee17844f705e71a`
- Compare（基线 → 代码提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/ab90b62..9302971113cb0d22481372ce5ee17844f705e71a`
- 本阶段只做静态实现和本机离线模拟验证，不执行设备脚本、不安装插件、不调用真实 OCR、不进行任何 ADB 输入。
- 本报告随后单独提交；最终 main HEAD 以仓库最新提交为准。

## 2. 修改前后文件清单

### 新增生产文件

| 文件 | 大小 | MD5 | 接口 |
|---|---:|---|---|
| `button.js` | 5157 B | `9653AADE4B774DEE636A9E4563495935` | 导出 `{ find, click }` |
| `ocr.js` | 3788 B | `9E11071135E75D1163E655EFC6D79198` | 导出 `{ create }` |

### 新增离线测试

| 文件 | 大小 | MD5 |
|---|---:|---|
| `tests/phase-3.1-offline-test.js` | 19290 B | `CDEDD059B61C227867AB4BF2D2482FC5` |

### 禁止修改文件

以下文件本阶段均未修改：

- `image.js`
- `input.js`
- `auto.js`
- `app.js`
- `main.js`

未修改任何既有颜色数据、偏移点、`region` 或 `threshold`；未新增 `action.js`、配置中心或插件管理框架。

## 3. `button.js` 实现说明

### 3.1 实际导出接口

```js
module.exports = {
    find: findButton,
    click: clickButton
};
```

### 3.2 功能实现

- 输入支持 Helper 原始字符串和已解析配置对象：
  - 字符串输入调用 `imageTools.parseHelperFormat()`；
  - 对象输入校验 `firstColor`、`colors`、`region`、`threshold` 基本结构；
  - 不修改调用方传入的原对象或数组。
- 查找复用 `image.js` 的 `findMultiColors()`，不重复实现找色逻辑；
- 点击复用 `input.js` 的坐标点击，不重复实现点击逻辑；
- `find()` 只查找不点击；`click()` 仅在找到后调用 `inputTools(x, y)`；
- 未找到时不点击；
- 底层找色/点击异常会附加 `[BUTTON]` 前缀抛出，不伪装成未找到；
- 默认严格保留 Helper 数据中的 `threshold`；
- 可选 `options` 只允许覆盖 `threshold`，尝试传入 `region`、`firstColor`、`colors` 等字段会明确报错；
- 日志同时记录原始 `threshold` 和实际 `threshold`；
- 点击返回值保留真实结果：只有底层返回严格 `true` 时 `clicked` 才为 `true`，否则保留 `found:true`、实际坐标、`clicked:false` 以及 `clickResult` 原值。

### 3.3 返回结构

查找成功（`find`）：

```js
{ found: true, clicked: false, x: 345, y: 934, point: point }
```

查找失败：

```js
{ found: false, clicked: false, x: null, y: null, point: null }
```

`click` 找到后：

```js
{ found: true, clicked: true/false, x: 345, y: 934, point: point, clickResult: <底层返回值> }
```

## 4. `ocr.js` 实现说明

### 4.1 实际导出接口

```js
module.exports = {
    create: createOcr
};
```

### 4.2 已实现部分

- `create()` 通过官方包名加载 MLKitOCR 插件：
  `org.autojs.autojspro.plugin.mlkit.ocr`
- 使用 `$plugins.load(...)` 和 `new MLKitOCR()` 创建原生实例；
- 插件缺失、加载失败、导出不是构造函数、构造异常时抛出明确 `[OCR]` 错误；
- 不自动降级到内置 `$ocr`；
- 返回会话对象，包含 `detect()` 和 `release()`；
- `detect()` 已实现基础边界校验：
  - 拒绝已释放会话；
  - 校验 `img` 非空；
  - 校验 `region` 必须是 `[x, y, width, height]` 四个整数，且宽高为正、坐标非负；
  - 如果图片对象提供 `getWidth()`/`getHeight()`，校验 region 不越界；
  - 校验 `keywords` 是非空字符串数组；
- `release()` 调用原生 `release()`，内部清空引用并设置已释放标志；
- 重复调用 `release()` 安全，不会重复调用原生释放；
- 释放后再次调用 `detect()` 明确报 `[OCR] OCR 会话已释放，不能继续识别`。

### 4.3 本阶段明确未实现 / 留待 Phase 3.2

- **未猜测 MLKitOCR 返回结构**：官方文档只给出了 `let result = ocr.detect(capture)` 示例，没有给出返回字段契约；本阶段没有把内置 `$ocr` 的 `text`、`confidence`、`bounds` 字段套用到 MLKitOCR；
- 当前有效参数的 `detect()` 会明确抛出：
  `[OCR] MLKitOCR 运行时返回结构尚未核实，detect 暂不可用（需 Phase 3.2 设备实测后再接入）`
- 不伪造 OCR 文本、关键字命中结果或置信度；
- 未调用内置 `$ocr`；
- `images.clip()` 裁剪与 `finally` 回收方案留待 Phase 3.2 在确认 MLKitOCR 对裁剪图兼容性及返回字段后接入；当前 detect 在调用任何 OCR/裁剪 API 之前即明确报未核实错误，避免产生未验证的图片操作；
- 未在设备上运行 `engines.run_file`。

## 5. 离线验证结果

### 5.1 验证方式

- 使用本机 Node 内置 `fs`、`path`、`vm` 加载真实生产 JS 文件；
- 仅使用轻量 mock 提供 `images.findMultiColors`、`click` 和 `$plugins.load`；
- 未引入 npm、第三方测试框架或额外生产抽象层；
- 本次为**离线模拟验证**，不是设备实测。

### 5.2 静态检查

- `node --check button.js`：通过
- `node --check ocr.js`：通过
- `node --check tests/phase-3.1-offline-test.js`：通过
- `button.js` / `ocr.js` 中无 `const`、无 `var`，统一使用 `let` / 函数声明

### 5.3 离线测试汇总

执行：

```text
node tests/phase-3.1-offline-test.js
```

结果：

```text
PHASE 3.1 OFFLINE TEST SUMMARY: 23 PASS / 0 FAIL
```

覆盖范围：

- button.js（13 项）：
  - 模块导出；
  - Helper 字符串解析与默认 threshold=26；
  - 第一组 / 第二组用户原始数据原样解析；
  - 已解析对象输入不修改原对象；
  - 找到后点击返回严格 true；
  - 未找到不点击；
  - 底层点击返回 false 时如实反映；
  - threshold=50 只覆盖 threshold 且不修改原配置；
  - 禁止覆盖 region/颜色；
  - 非法输入报错；
  - 底层找色异常与点击异常被发现。
- ocr.js（10 项）：
  - 模块导出；
  - 插件缺失、非构造函数、构造异常报错；
  - 加载包名正确且不访问内置 `$ocr`；
  - release 调用原生释放一次、重复释放安全；
  - 释放后 detect 明确报错；
  - 有效参数 detect 明确报返回结构未核实，不调用原生 detect、不伪造结果；
  - region / keywords 基础校验与越界检查；
  - 原生 release 异常处理与重复释放安全。

## 6. 设备执行与范围声明

本阶段严格未进行以下操作：

- 未执行 `engines.run_file` 或其他设备脚本；
- 未安装 MLKitOCR 插件；
- 未调用内置 `$ocr`，未尝试 OCR 初始化或识别；
- 未执行 ADB 点击、滑动或其他真实输入；
- 未截图、未点击游戏、未启动游戏进行联测；
- 未修改 `image.js`、`input.js`、`auto.js`、`app.js`、`main.js`；
- 未修改任何用户颜色数据、偏移点、region、threshold。

## 7. 等待下一阶段

Phase 3.1 完成后等待 ChatGPT 审核。审核通过后再由 ChatGPT 单独批准 Phase 3.2（MLKitOCR 插件安装/运行时探测与真实返回样本核实），本阶段不擅自进入设备执行。
