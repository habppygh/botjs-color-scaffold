# Phase 3.4.18：parsed 颜色字符串的重新构造与运行时来源隔离报告

## 1. 结论摘要

**阶段结果：PASS 条件满足。六组配置符合任务书矩阵；六组均重新构造完整八点数组且仅索引 0 的颜色来源不同；六组各有完整颜色检查、完整参数、返回值或完整异常栈；6 次独立 Image 读取与释放全部成功；唯一一次设备执行正常结束；无残留；原图与生产文件哈希未变；parsed 执行前后未改变；未打 ZIP。**

**六组实际结果：**

| 组别 | 索引 0 颜色来源 / 构造方式 | 实际颜色值 | 结果 | 异常消息（完整） |
|---|---|---|---:|---|
| **A** | 手写字面量 `"#92dd48"`（正常基准） | `#92dd48` | **RETURN_NULL** | 无异常 |
| **P** | 直接使用 `parsedColor` | `#92dd48` | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| **S1** | `String(parsedColor)` | `#92dd48` | **RETURN_NULL** | 无异常 |
| **S2** | `parsedColor + ""` | `#92dd48` | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| **S3** | `parsedColor.substring(0)` | `#92dd48` | **RETURN_NULL** | 无异常 |
| **S4** | `String.fromCharCode(parsedColor.charCodeAt(0), …, charCodeAt(6))` | `#92dd48` | **RETURN_NULL** | 无异常 |

**关键判读（本轮是混合结果，不落入任务书收尾四行预设中的任何单一一行）：**

1. **P 抛出异常**：直接使用 `parsedColor` 复现 `illegal color: #92dd48`，栈仍为 `__images__.js:444 → image.js:194 (findMultiColors)`。
2. **S2（`parsedColor + ""`）仍抛出相同异常**：字符串拼接方式未消除异常。
3. **S1 `String(parsedColor)`、S3 `parsedColor.substring(0)`、S4 `String.fromCharCode(charCodeAt...)` 均 RETURN_NULL、没有异常**：这三种重新构造方式在当前设备、当前调用路径、当前输入下未触发异常。
4. **A 手写基准 RETURN_NULL、无异常**，不是基准异常。
5. 因此不能概括为“所有常规字符串重新构造都能消除异常”（S2 是反例），也不能说“只有 S4 不抛”（S1、S3 同样不抛），也不能说“S1–S4 全部抛异常”。准确表述是：**本轮 S1、S3、S4 不抛；P 与 S2 抛**。即使 S1/S3/S4 不抛，也只证明这些构造方式在当前设备与调用路径下有效，**不能直接推断 Rhino 内部具体字符串类型或作为正式修复方案**。
6. 六组可观察颜色属性完全相同：值均严格等于 `#92dd48`、`typeof` 全为 `string`、`Object.prototype.toString.call` 全为 `[object String]`、`JSON.stringify` 全为 `"#92dd48"`、`String()` 全为 `#92dd48`、length 全为 7、charCodes 全为 `[35,57,50,100,100,52,56]`。差异只体现在传入原生 API 后是否抛出 `illegal color`。
7. 六组 `colors[0]` 均为新建内层字面量数组，与 `parsedConfig.colors[0]` 相同引用均为 **false**；除索引 0 的颜色来源外，索引 0 的 dx=2、dy=-27 及其余七个点全部手写字面量。

**执行摘要：** `executionId=11`、`scriptExecutionId=11`、`status=finished`、`durationMs=1017`、`consoleCount=25`、`consoleTruncated=false`、`isError=false`；原始 SSE **97106 bytes**。执行前后 `engines.list` 均为 `count=0`。6 次 `images.read()` 对应 6 次 `recycle()` 全部成功。执行后 `parsed` 数组 JSON、点 0 JSON 与 `parsedColor` 均未变（`parsedUnchangedAfter=true`）。生产代码零修改。

---

## 2. 基线、环境与门禁

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `61ca4ce0c051d5c0d75fd357b822515cc1c83dfe` |
| 阶段 | Phase 3.4.18 |
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| 输入截图 | `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 输入截图大小 | 615829 bytes |
| 输入截图 SHA-256 | `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` |
| 执行前设备校验 | 原图 SHA-256 与大小一致；`engines.list` = `{"count":0,"executions":[]}` |
| 执行后设备校验 | 原图 SHA-256 仍为 `ec0d5ef9...458a1`、大小 615829 bytes 未变；`engines.list` = `{"count":0,"executions":[]}` |
| 系统/无障碍设置修改 | 无 |
| Bot.js 重启 | 无 |
| 游戏启动/切换/停止 | 无 |

### 2.1 生产文件基线（全部未修改）

| 文件 | 仓库 SHA-256 | 设备执行前 SHA-256 | 设备执行后 SHA-256 | 是否修改 |
|---|---|---|---|---|
| `image.js` | `2e5c8899317a28ba91344b4b2691b72ebc4e30e54a81744d0bc6086f61d8213f` | 同仓库 | 同仓库 | 否 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 同仓库 | 同仓库 | 否 |
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 同仓库 | 同仓库 | 否 |
| `main.js` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 未下发/未修改 | 未下发/未修改 | 否 |

### 2.2 探测脚本与部署

| 项目 | 值 |
|---|---|
| 文件 | `tests/phase-3.4.18-string-rebuild.js` |
| 本地大小 | 16640 bytes |
| 本地 MD5 | `5537983efdbe19575cd0d00dafadb23a` |
| 本地 SHA-256 | `47ef001d9b18fcd9df5613677c4233ebdb188bb3b0adaa7e33e8f79d622f52fa` |
| Git blob | `59f1ea8f8673283eaac0c83c9a37a39e1d62e8de` |
| 语法检查 | `node --check` PASS |
| 声明检查 | 45 个 `let` 声明；`const` 0 处；`var` 0 处 |
| 禁用语法/API 检查 | 无箭头函数、无模板字符串；只使用 JavaScript 标准字符串操作；未使用 Java 反射、`getClass()` 或未确认 API；仅 `require("image.js")` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js` |
| 设备大小 / MD5 / SHA-256 | 16640 bytes / `5537983efdbe19575cd0d00dafadb23a` / `47ef001d9b18fcd9df5613677c4233ebdb188bb3b0adaa7e33e8f79d622f52fa` |
| 设备与本地哈希 | 一致（执行后仍一致） |
| ADB push | 1 次（仅探测脚本） |

### 2.3 原始 Helper（未改动）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

---

## 3. parsedColor 验证与解析结果

### 3.1 解析与颜色验证（日志 id 245，2027-01-01 12:28:29.397）

| 字段 | 值 |
|---|---|
| `parseOk` | true |
| `parseError` | null |
| `rawHelperUnchanged` | 与原 Helper 完全一致 |
| `colorsType` / `colorsLength` | `array` / 8 |
| `colorsJson` | `[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]` |
| `point0Json` | `[2,-27,"#92dd48"]` |
| `parsedColor` | `#92dd48` |
| `parsedColorType` | `string` |
| `parsedColorObjectTag` | `[object String]` |
| `parsedColorJson` | `"#92dd48"` |
| `parsedColorStringValue` | `#92dd48` |
| `parsedColorStrictEqualsExpected` | **true**（`parsedColor === "#92dd48"`） |
| `parsedColorLength` | 7 |
| `parsedColorCharCodes` | `[35, 57, 50, 100, 100, 52, 56]` |

`parsedColorVerified=true`，后续六组均正常执行（未出现 `SKIPPED_PARSED_COLOR_INVALID`）。

### 3.2 执行后 parsed 未修改（日志 id 264，2027-01-01 12:28:29.885）

`parsedUnchangedAfter=true`；执行后 colors JSON、点 0 JSON 与执行前完全一致；`parsedColorAfter="#92dd48"`，`type=string`，`objectTag=[object String]`。脚本没有修改 parsed 对象/数组、Helper、颜色值、threshold 或 region。

---

## 4. 六组构造方式、颜色检查与完整参数

### 4.1 构造方式

每组均调用 `buildColorsForCase(caseId)` 新建完整八点数组：

```javascript
let colors = [
    [2, -27, colorValue],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
];
```

| 组别 | `colorValue` 实际构造 | `colorSource` 标识 | 说明 |
|---|---|---|---|
| A | 字面量 `"#92dd48"` | `handwrittenLiteral` | 全手写基准，不替换任何内容；本报告不使用 `changedIndexes` 字段 |
| P | `parsedColor` | `parsedColorDirect` | 直接使用 `parsedConfig.colors[0][2]` |
| S1 | `String(parsedColor)` | `String(parsedColor)` | 显式字符串转换 |
| S2 | `parsedColor + ""` | `parsedColor + emptyString` | 字符串拼接重新构造 |
| S3 | `parsedColor.substring(0)` | `parsedColor.substring(0)` | 子字符串重新构造 |
| S4 | `String.fromCharCode(parsedColor.charCodeAt(0), parsedColor.charCodeAt(1), parsedColor.charCodeAt(2), parsedColor.charCodeAt(3), parsedColor.charCodeAt(4), parsedColor.charCodeAt(5), parsedColor.charCodeAt(6))` | `String.fromCharCode(charCodeAt...)` | 按字符编码逐字重建 |

说明：A 组作为正常基准，未对索引 0 进行实际替换；其余五组仅索引 0 的颜色来源不同，索引 0 的 dx=2、dy=-27 以及其余七个点均为手写字面量。每组均重新构造完整八点数组，不复用上一组数组。

### 4.2 每组颜色检查（六组全部一致）

| 检查项 | A | P | S1 | S2 | S3 | S4 |
|---|---|---|---|---|---|---|
| `colorForIndex0` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` |
| `value`（实际 `colors[0][2]`） | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` |
| `type`（`typeof`） | `string` | `string` | `string` | `string` | `string` | `string` |
| `objectTag`（`Object.prototype.toString.call`） | `[object String]` | `[object String]` | `[object String]` | `[object String]` | `[object String]` | `[object String]` |
| `json`（`JSON.stringify`） | `"#92dd48"` | `"#92dd48"` | `"#92dd48"` | `"#92dd48"` | `"#92dd48"` | `"#92dd48"` |
| `stringValue`（`String()`） | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` | `#92dd48` |
| `strictEqualsExpected`（`=== "#92dd48"`） | true | true | true | true | true | true |
| `strictEqualsParsedColor` | true | true | true | true | true | true |
| `length` | 7 | 7 | 7 | 7 | 7 | 7 |
| `charCodes` | `[35,57,50,100,100,52,56]` | `[35,57,50,100,100,52,56]` | `[35,57,50,100,100,52,56]` | `[35,57,50,100,100,52,56]` | `[35,57,50,100,100,52,56]` | `[35,57,50,100,100,52,56]` |
| `colors[0] === parsedConfig.colors[0]` | **false** | **false** | **false** | **false** | **false** | **false** |

结论：六组可观察颜色属性完全一致，且所有值严格等于 `#92dd48`（没有改变大小写或增加其他字符，没有使用数字颜色值）。六组索引 0 数组均为新建数组字面量，不是 parsed 原始点数组引用。

### 4.3 点数组结构与逐点检查

六组 `colorsInspection` 均显示：外层 `outerType=array`、`outerIsArray=true`、`outerLength=8`；8 个点数组全部 `Array.isArray=true`、`type=array`、`objectTag=[object Array]`、`length=3`、`elementTypes=[number,number,string]`；六组 `colorsJson` 完全相同：

```text
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

| 组别 | 点 0 JSON | 点 0 元素类型 | 点 0 是否与 parsed 点 0 同引用 | 其余七点来源 | 8 点结构检查 |
|---|---|---|---|---|---|
| A | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部 array/len=3/[number,number,string] |
| P | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部相同结构 |
| S1 | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部相同结构 |
| S2 | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部相同结构 |
| S3 | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部相同结构 |
| S4 | `[2,-27,"#92dd48"]` | `[number,number,string]` | false | 全部手写 | 8 点全部相同结构 |

逐组完整 `colorsInspection.points`、`pointSources` 与 `actualParams` 保存在 raw/result 的 `groups` 中。

### 4.4 实际参数（六组数值完全一致）

所有组统一：

```javascript
let firstColor = "#55b335";
let region = [240, 870, 240, 110];
let threshold = 50;
imageTools.findMultiColors(img, firstColor, colors, {region: region, threshold: threshold});
```

每组 `actualParams` 完整值一致：

```json
{
  "firstColor": "#55b335",
  "firstColorType": "string",
  "colors": [
    [2, -27, "#92dd48"],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
  ],
  "colorsType": "array",
  "colorsLength": 8,
  "colorsJson": "[[2,-27,\"#92dd48\"],[-87,-32,\"#caf069\"],[88,22,\"#8fcf48\"],[-80,36,\"#127410\"],[49,0,\"#51ab32\"],[50,72,\"#89323a\"],[-154,35,\"#bfb361\"],[-112,-43,\"#827542\"]]",
  "options": {
    "region": [240, 870, 240, 110],
    "threshold": 50
  },
  "optionsRegionType": "array",
  "optionsRegionIsArray": true,
  "optionsRegionLength": 4,
  "optionsRegionJson": "[240,870,240,110]",
  "optionsThreshold": 50,
  "optionsThresholdType": "number"
}
```

每组调用路径：`imageTools.findMultiColors(img, firstColor, colors, {region: region, threshold: threshold})`；六组均直接调用，无 button.js。

---

## 5. 六组独立调用结果

### 5.1 汇总表

| 组别 | 颜色来源 | Image 读取 | Image 释放 | 结果 | caughtAt / 异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|
| **A** | 手写字面量 | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 248 / 12:28:29.479 |
| **P** | `parsedColor` | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 251 / 12:28:29.560 |
| **S1** | `String(parsedColor)` | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 254 / 12:28:29.647 |
| **S2** | `parsedColor + ""` | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 257 / 12:28:29.725 |
| **S3** | `parsedColor.substring(0)` | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 260 / 12:28:29.806 |
| **S4** | `String.fromCharCode(charCodeAt...)` | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 263 / 12:28:29.884 |

六组全部 `imageReadOk=true`、`imageRecycleOk=true`；`imageReadError=null`、`recycleError=null`。A/S1/S3/S4 返回 `null`（`x=null,y=null`）；P/S2 异常后无返回值。`caughtAt`：A/S1/S3/S4 为 `probe wrapper around imageTools.findMultiColors (组别)`；P/S2 为 `image.js.findMultiColors (组别)`。两个异常 `name=JavaException`。

### 5.2 完整异常栈

P 与 S2 异常栈前五帧完全一致：

```text
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:450
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:418 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:446 (runCase)
```

最后一帧分别是 `runCase` 调用行：P 为 `:498`、S2 为 `:500`。

**P 完整示例（message: `java.lang.IllegalArgumentException: illegal color: #92dd48`）：**

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:450
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:418 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:446 (runCase)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:498
```

**S2（`name=JavaException`，`message=java.lang.IllegalArgumentException: illegal color: #92dd48`，`text=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`）：**

```text
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:450
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:418 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:446 (runCase)
	at /storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js:500
```

（每组完整异常对象 `text/name/message/stack` 已逐组保存于 `evidence/phase-3.4.18-result.json` 的 `groups` 与 raw 的 `groupsParsed`；`stack` 含上述完整六帧。）

---

## 6. 结果判读：与任务书预设的对照

| 任务书预设结果 | 可得出判读 | 本阶段是否符合 |
|---|---|---|
| P 抛异常，S1/S2/S3/S4 全部不抛 | 重新构造字符串可以消除当前异常；重点检查跨模块字符串来源 | **不符合**：S2 抛异常 |
| P 抛异常，只有 S4 不抛 | 字符逐字重建可能是关键，普通字符串转换不足以消除异常 | **不符合**：S1、S3 也不抛 |
| P 抛异常，S1/S2/S3/S4 全部抛异常 | 尚不能通过这些常规字符串构造消除异常，继续调查调用边界 | **不符合**：S1、S3、S4 不抛 |
| P 不抛异常 | 历史问题本轮未复现，不得宣称修复 | **不符合**：P 抛出异常 |
| A 也抛异常 | 基准异常，停止本轮判读 | **不符合**：A RETURN_NULL |

**本阶段实际为混合结果，不属于上述任何单一预设行。** 逐项事实：

- P 抛出异常：历史异常复现。
- S2 抛出异常：`parsedColor + ""` 未消除异常。
- S1、S3、S4 不抛异常：`String(parsedColor)`、`parsedColor.substring(0)`、`String.fromCharCode(charCodeAt...)` 在当前设备/调用路径下返回 `RETURN_NULL`。
- A 不抛异常：手写基准正常。

### 6.1 能够证明

1. 六组测试矩阵正确：A 手写字面量；P 直接使用 `parsedColor`；S1/S2/S3/S4 分别使用任务书指定的四种标准 JS 字符串构造；每组重新构造完整八点数组；仅索引 0 颜色来源不同；其余七点与索引 0 的 dx/dy 均手写。
2. `parsedColor` 严格等于 `#92dd48`；六组实际传给 API 的 `colors[0][2]` 严格等于 `#92dd48`，均为 `typeof string`、`objectTag [object String]`、`JSON.stringify "\"#92dd48\""`、`String() "#92dd48"`、length=7、charCodes `[35,57,50,100,100,52,56]`。
3. 六组 `colors[0]` 均不是 parsed 原始数组的引用（`sameReference=false`）；所有组 8 点均 array、length 3、`[number,number,string]`；colors JSON 完全相同；实际参数 `firstColor="#55b335"`、`region=[240,870,240,110]`、`threshold=50` 完全一致。
4. A 返回 null 无异常；P 抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`（栈 `__images__.js:444 → image.js:194`）；S2 抛出相同异常；S1、S3、S4 返回 null 无异常。
5. **在当前设备、当前输入、当前直接调用 `imageTools.findMultiColors` 的路径下**，S1 `String(parsedColor)`、S3 `parsedColor.substring(0)`、S4 `String.fromCharCode(charCodeAt...)` 这三种重新构造方式未触发异常；S2 `parsedColor + ""` 未消除异常。
6. 六组独立 images.read()/recycle() 均成功；唯一一次运行完成，无残留；parsed 执行后未改变；生产代码未修改。

### 6.2 不能证明 / 尚未定位

- 即使 S1/S3/S4 不抛异常，也只能证明这些构造方式在当前设备、当前调用路径、当前输入下有效；**不能直接推断 Rhino 内部具体字符串类型，也不能直接作为正式修复方案**。
- S2 与 P 抛出相同异常，但不能据此断言 `parsedColor + ""` 结果在内部一定与 parsedColor 是同一对象或同一运行时类别；其底层表示未直接读取。
- 本阶段没有使用 Java 反射、`getClass()` 或未确认 API，也没有读取内部类；因此对“为什么 S1/S3/S4 不抛、S2 抛”不能给出内部类型层面的定论。
- `RETURN_NULL` 只表示没找到匹配点，不代表颜色参数语义完全正确。
- 本阶段未修改 `image.js` / `button.js` / `auto.js` / `main.js`，未转换颜色为数字，未修改 Helper/threshold/region；不应自行修改生产代码。

---

## 7. 唯一一次设备执行与完整日志索引

### 7.1 执行摘要

- MCP 会话：`008665eb-a80b-4052-8f1d-824bf1b7d49a`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.18-string-rebuild.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`
- `executionId=11`、`scriptExecutionId=11`
- `name=phase-3.4.18-string-rebuild.js`
- `engine=rhino`，`workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`，`waited=true`，`waitMs=60000`，`durationMs=1017`，`resultReported=false`
- `consoleCount=25`，`consoleTruncated=false`
- 原始 SSE：**97106 bytes**
- 完整原始 SSE、解析响应、25 条带本地时间日志、PARSED、PARSED_AFTER、6 组完整 CASE（含完整颜色检查、colorsInspection、actualParams、异常栈）、前后引擎列表、哈希均保存于 `evidence/phase-3.4.18-string-rebuild.raw.json`；结构化摘要保存于 `evidence/phase-3.4.18-result.json`。

### 7.2 完整日志索引（25 条）

| id | 本地时间（+08:00） | 日志摘要 |
|---:|---|---|
| 243 | 12:28:29.355 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.18-string-rebuild.js]` |
| 244 | 12:28:29.370 | `[P3418] START` |
| 245 | 12:28:29.397 | `[P3418] PARSED: ...`（parseOk=true，parsedColorStrictEqualsExpected=true） |
| 246 | 12:28:29.466 | `[IMAGE] 多点找色开始`（A） |
| 247 | 12:28:29.474 | `[IMAGE] 多点找色未找到`（A） |
| 248 | 12:28:29.479 | `[P3418] CASE: ...`（A：RETURN_NULL） |
| 249 | 12:28:29.552 | `[IMAGE] 多点找色开始`（P） |
| 250 | 12:28:29.555 | `[P3418] CASE_EXCEPTION: caseId=P ... illegal color: #92dd48` |
| 251 | 12:28:29.560 | `[P3418] CASE: ...`（P：THREW） |
| 252 | 12:28:29.638 | `[IMAGE] 多点找色开始`（S1） |
| 253 | 12:28:29.643 | `[IMAGE] 多点找色未找到`（S1） |
| 254 | 12:28:29.647 | `[P3418] CASE: ...`（S1：RETURN_NULL） |
| 255 | 12:28:29.718 | `[IMAGE] 多点找色开始`（S2） |
| 256 | 12:28:29.720 | `[P3418] CASE_EXCEPTION: caseId=S2 ... illegal color: #92dd48` |
| 257 | 12:28:29.725 | `[P3418] CASE: ...`（S2：THREW） |
| 258 | 12:28:29.795 | `[IMAGE] 多点找色开始`（S3） |
| 259 | 12:28:29.801 | `[IMAGE] 多点找色未找到`（S3） |
| 260 | 12:28:29.806 | `[P3418] CASE: ...`（S3：RETURN_NULL） |
| 261 | 12:28:29.871 | `[IMAGE] 多点找色开始`（S4） |
| 262 | 12:28:29.878 | `[IMAGE] 多点找色未找到`（S4） |
| 263 | 12:28:29.884 | `[P3418] CASE: ...`（S4：RETURN_NULL） |
| 264 | 12:28:29.885 | `[P3418] PARSED_AFTER: ...`（parsedUnchangedAfter=true） |
| 265 | 12:28:29.886 | `[P3418] GROUP_COUNT: 6` |
| 266 | 12:28:29.886 | `[P3418] STATUS: ALL_GROUPS_DONE` |
| 267 | 12:28:29.887 | `[P3418] END` |

---

## 8. Image 生命周期与前后检查

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 | readError | recycleError |
|---|---:|---|---:|---|---|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| P | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| S1 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| S2 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| S3 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| S4 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| **合计** | **6** | 全部成功 | **6** | 全部成功且每 Image 只释放一次 | — | — |

| 检查项 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...458a1` | 615829 bytes；SHA-256 `ec0d5ef9...458a1`（未变） |
| 探测脚本设备哈希 | 16640 bytes；SHA-256 `47ef001d...2f52fa`；MD5 `5537983e...db23a` | 执行后同哈希，与本地一致 |
| `image.js` / `button.js` / `auto.js` 设备哈希 | 与仓库基线一致 | 未变，与仓库基线一致 |
| `parsed.colors` / `parsedColor` | 见 3.1 | JSON、点 0 JSON、parsedColor 均未变；`parsedUnchangedAfter=true` |

---

## 9. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| 六组测试矩阵正确 | **通过** | A/P/S1/S2/S3/S4 的实际构造代码与 `colorSource`/`colorConstruction` 记录符合任务书；每组新建完整八点数组；仅索引 0 颜色来源不同；其余七点与 dx/dy 手写 |
| 六组完整参数、返回值/颜色检查和异常栈齐全 | **通过** | 6 个 `CASE`（id 248/251/254/257/260/263）；每组完整 `colorInspection`、`colorsInspection`、`actualParams`、状态与错误对象；P/S2 完整异常栈；`GROUP_COUNT: 6` |
| 六次独立读图和释放成功 | **通过** | 6 次 `images.read()`、6 次 `recycle()`；6 组 read/recycle 均 true，无 readError/recycleError |
| 一次执行完成，无残留 | **通过** | 唯一一次 `engines.run_file`（executionId=11，scriptExecutionId=11，finished，consoleTruncated=false，isError=false）；执行前后 engines.list 均 count=0 |
| PNG 前后哈希一致 | **通过** | 执行前后设备原图均为 615829 bytes / `ec0d5ef9...458a1`；只读，未覆盖，未重新截图 |
| 生产代码零修改 | **通过** | 仓库 tracked diff 为空；设备 image.js/button.js/auto.js 哈希前后与仓库一致；main.js 仓库哈希未变 |
| 四个文件齐全，两组 Compare 齐全 | **通过** | 文件见第 12 节；证据提交与最终报告提交已推送 main |

未触发 BLOCKED：原图哈希一致；6 组 `images.read()` 均成功；6 组结果齐全；六组矩阵正确；唯一一次执行正常结束且无残留；无未授权输入或系统修改；无生产代码修改。

---

## 10. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=11，scriptExecutionId=11，finished；无重试） |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（成功） |
| `images.read()` | 6（每组独立 1 次） |
| `Image.recycle()` | 6（每组独立 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 6（六组各 1 次） |
| 原生 `images.findMultiColors` 调用 | 6（A/S1/S3/S4 返回 null，P/S2 抛异常） |
| `button.js.find` / `button.js.click` | 0 / 0（脚本未 require button.js） |
| `input.js` | 0 |
| `captureScreen()` / `requestScreenCapture()` | 0 / 0 |
| `auto.js` / `main.js` | 0 / 0 |
| 游戏启动 / 切换 / 停止 | 0 |
| OCR | 0 |
| ADB push 文件 | 1（仅探测脚本） |
| ADB 输入 | 0 |
| 修改系统设置 / 无障碍设置 | 0 / 0 |
| 重启 Bot.js | 0 |
| 修改生产代码 / 已有生产文件 | **0** |
| 打包 ZIP | 否 |
| Java 反射 / getClass() / 未确认 API | 0（仅使用 JS 标准字符串操作） |

---

## 11. 未完成事项 / 遗留问题

1. **实际为混合结果**：P 与 S2（`parsedColor + ""`）抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`；S1（`String(parsedColor)`）、S3（`parsedColor.substring(0)`）、S4（`String.fromCharCode(charCodeAt...)`）返回 `RETURN_NULL`，无异常；A 基准 `RETURN_NULL`。该结果不属于任务书判读表四个预设行中的任何单一一行。
2. **只能得出的边界**：在当前设备、当前调用路径、当前输入下，S1、S3、S4 这三种重新构造方式未触发异常，而 S2 字符串拼接未消除异常；这不能直接推断 Rhino 内部具体字符串类型，也不能直接作为正式修复方案。S1/String、S3/substring、S4/fromCharCode 与 S2 拼接之间的差异原因未直接定位（未使用 Java 反射/getClass，也未读取内部类）。
3. `RETURN_NULL` 不代表颜色参数正确；六组均未进行真实游戏点击或完整 `main.js`。
4. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未转换颜色字符串为数字，未修改 Helper、颜色值、threshold 或 region，未打 ZIP；按任务书完成后暂停等待审核。

---

## 12. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.18-string-rebuild.js` | 新增 | 六组 parsed 颜色字符串重新构造探测脚本 |
| `evidence/phase-3.4.18-string-rebuild.raw.json` | 新增 | 完整原始 SSE（97106 bytes）、25 条带本地时间日志、PARSED、PARSED_AFTER、6 组完整 CASE、前后检查与设备哈希 |
| `evidence/phase-3.4.18-result.json` | 新增 | 结构化结果、六组构造与颜色检查、判读、Image 生命周期、操作计数、遗留问题 |
| `reports/phase-3.4.18-string-rebuild.md` | 新增 | 本报告 |

本阶段未修改任何生产文件，未打 ZIP；完成本阶段后暂停，等待 ChatGPT 审核。
