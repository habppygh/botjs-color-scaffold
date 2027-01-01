# Phase 3.4.17：parsed 内层点数组的容器与元素来源隔离报告

## 1. 结论摘要

**阶段结果：PASS 条件满足。六组配置符合任务书矩阵；六组均重新构造外层手写数组且仅改变索引 0，其余七个点始终手写；六组各有完整结果；6 次独立 Image 读取与释放全部成功；唯一一次设备执行正常结束；执行后无残留；原图与生产文件哈希未变；parsed 数组执行前后未改变；未打 ZIP。**

**六组结果：**

| 组别 | 索引 0 构造方式 | 索引 0 与 parsed 点 0 是否同一引用 | 结果 | 异常消息（完整） |
|---|---|---|---:|---|
| **A** | 全手写 `[2,-27,"#92dd48"]` | false | **RETURN_NULL** | 无异常 |
| **P0** | 直接引用 `parsed.colors[0]` | **true** | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| **C0** | 新建字面量 `[parsed.colors[0][0], parsed.colors[0][1], parsed.colors[0][2]]` | false | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| **D0** | 新建字面量 `[parsed.colors[0][0], -27, "#92dd48"]`（仅 parsed dx） | false | **RETURN_NULL** | 无异常 |
| **D1** | 新建字面量 `[2, parsed.colors[0][1], "#92dd48"]`（仅 parsed dy） | false | **RETURN_NULL** | 无异常 |
| **D2** | 新建字面量 `[2, -27, parsed.colors[0][2]]`（仅 parsed color） | false | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |

**关键判读（对应任务书判读标准）：**

1. **P0 抛出异常**：历史异常已复现（`illegal color: #92dd48`，栈仍为 `__images__.js:444 → image.js:194`）。
2. **C0 抛出异常**：把 parsed 点数组的三个元素放进一个**新建的内层字面量容器**（不是 `parsed.colors[0]` 引用，`sameRef=false`），仍然抛出相同异常。说明异常不要求复用 parsed 内层数组容器本身；容器来源不足以解释异常。
3. **D0、D1 不抛异常**：只把 parsed dx 或 parsed dy 放入新建字面量容器（其他元素手写），均 `RETURN_NULL`，没有异常。
4. **D2 抛出异常**：只把 parsed color 元素放入新建字面量容器（`dx=2`、`dy=-27` 均手写字面量），仍抛出 `illegal color: #92dd48`。说明 **parsed 颜色元素（`parsed.colors[0][2]`）单独已足以触发异常**，不需要 parsed 内层数组容器，也不需要 parsed dx/dy。
5. 由任务书规则“C0 抛异常，D0/D1/D2 中某组也抛异常 → 对应元素来源足以触发，继续缩小到该元素”：本轮 **D2 = parsed color**，因此范围缩小到 **parsed 颜色元素**。
6. 可观察检查无法区分两者：A 的手写字符串与 parsed 颜色元素的 `typeof` 均为 `string`、`Object.prototype.toString.call` 均返回 `[object String]`、`JSON.stringify` 均为 `"#92dd48"`、所在点数组均为 `Array.isArray=true / length=3 / [number,number,string]`；但 A `RETURN_NULL`、D2 `THREW`。具体内部运行时类型需下一步验证，本阶段未直接读取内部类。

**执行摘要：** `executionId=10`、`scriptExecutionId=10`、`status=finished`、`durationMs=2022`、`consoleCount=25`、`consoleTruncated=false`、`isError=false`；原始 SSE **128938 bytes**。执行前后 `engines.list` 均为 `count=0`。6 次 `images.read()` 对应 6 次 `recycle()` 全部成功。执行后 `parsed` 数组 JSON 与点 0 结构完全一致（`parsedUnchangedAfter=true`）。生产代码零修改。

---

## 2. 基线、环境与门禁

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `a5e8489c07774460f88e6ab56b1e3c3a7e67d0c8` |
| 阶段 | Phase 3.4.17 |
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
| 文件 | `tests/phase-3.4.17-container-element-isolation.js` |
| 本地大小 | 15468 bytes |
| 本地 MD5 | `4a1133cac0388706756a541ad738ff0f` |
| 本地 SHA-256 | `6fcfc7a76ad49f3f3124c71b275ffc7cbad2cdffe9ec6018f854bc38d19eaa3b` |
| Git blob | `96b2a62b6fc626e375e0e6857d8ee63803ed394e` |
| 语法检查 | `node --check` PASS |
| 声明检查 | 37 个 `let` 声明；`const` 0 处；`var` 0 处 |
| 禁用语法检查 | 无箭头函数、无模板字符串；未使用未确认语法；仅 `require("image.js")` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js` |
| 设备大小 / MD5 / SHA-256 | 15468 bytes / `4a1133cac0388706756a541ad738ff0f` / `6fcfc7a76ad49f3f3124c71b275ffc7cbad2cdffe9ec6018f854bc38d19eaa3b` |
| 设备与本地哈希 | 一致（执行后仍一致） |
| ADB push | 1 次（仅探测脚本） |

### 2.3 原始 Helper（未改动）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

---

## 3. 解析结果与元素运行时可观察检查

### 3.1 解析结果（日志 id 219，2027-01-01 12:24:15.017）

`parseOk=true`，`parseError=null`。`firstColor="#55b335"`（string），`colors` array length 8，`region=[240,870,240,110]`，`threshold=26`（number；调用时统一覆盖为 50）。`rawHelperUnchanged` 与原 Helper 一致。

`parsed.colors` JSON：

```text
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

### 3.2 `parsed.colors[0]` 检查（执行前）

| 字段 | 值 |
|---|---|
| `isArray` | true |
| `type` | `array` |
| `objectTag`（`Object.prototype.toString.call`） | `[object Array]` |
| `length` | 3 |
| `elementTypes` | `["number","number","string"]` |
| `json` | `[2,-27,"#92dd48"]` |
| `values` | `[2,-27,"#92dd48"]` |

元素级检查：

| 元素索引 | role | `type` | `objectTag` | `JSON.stringify` | `String()` |
|---:|---|---|---|---|---|
| 0 | dx | `number` | `[object Number]` | `2` | `2` |
| 1 | dy | `number` | `[object Number]` | `-27` | `-27` |
| 2 | color | `string` | `[object String]` | `"#92dd48"` | `#92dd48` |

### 3.3 执行后 parsed 未修改（日志 id 238，2027-01-01 12:24:15.946）

`parsedUnchangedAfter=true`；执行后 `parsed.colors` JSON 与执行前完全一致；`parsed.colors[0]` 仍为 array length 3、`[number,number,string]`、`[2,-27,"#92dd48"]`，三元素 `type/objectTag/JSON/String` 与执行前一致。脚本没有对 parsed 对象或数组做赋值、push、pop 或其它原地操作；P0 仅将 `parsed.colors[0]` 引用赋给每组新建外层数组的索引 0。

---

## 4. 六组实际构造方式与完整参数

### 4.1 构造方式

脚本通过 `buildLiteralOuterColors()` 返回一个新字面量外层数组（每次调用都新建 8 个手写字面量内层数组；其余七点为 `[-87,-32,"#caf069"]`、`[88,22,"#8fcf48"]`、`[-80,36,"#127410"]`、`[49,0,"#51ab32"]`、`[50,72,"#89323a"]`、`[-154,35,"#bfb361"]`、`[-112,-43,"#827542"]`），然后 `buildColorsForCase(caseId)` 仅修改 `colors[0]`：

| 组别 | 实际构造代码（仅索引 0） | `index0Source` | 新建内层容器？ | 使用 parsed 内容 | sameRef |
|---|---|---|---|---|---:|
| A | `[2, -27, "#92dd48"]` | `handwrittenLiteral` | 是（全手写） | 无 | false |
| P0 | `colors[0] = parsedConfig.colors[0];` | `parsedContainerReference` | 否（直接引用） | 整个 parsed 点数组 | true |
| C0 | `[parsedConfig.colors[0][0], parsedConfig.colors[0][1], parsedConfig.colors[0][2]]` | `newArrayLiteralAllParsedElements` | 是 | parsed dx/dy/color 全部 | false |
| D0 | `[parsedConfig.colors[0][0], -27, "#92dd48"]` | `newArrayLiteralParsedDxOnly` | 是 | 仅 parsed dx | false |
| D1 | `[2, parsedConfig.colors[0][1], "#92dd48"]` | `newArrayLiteralParsedDyOnly` | 是 | 仅 parsed dy | false |
| D2 | `[2, -27, parsedConfig.colors[0][2]]` | `newArrayLiteralParsedColorOnly` | 是 | 仅 parsed color | false |

每组外层 `colors` 是新建手写数组；除索引 0 外其余 7 点 `pointSources` 全为 `handwrittenLiteral`。每组重新调用 `buildColorsForCase`，不复用上一组数组。

### 4.2 每组颜色数组结构与 `sameRef`

六组 `colorsInspection` 均显示：外层 `outerType=array`、`outerIsArray=true`、`outerLength=8`；8 个点数组全部 `Array.isArray=true`、`length=3`、`elementTypes=[number,number,string]`、`type=array`、`objectTag=[object Array]`；六组 `colorsJson` 完全相同：

```text
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

每组索引 0 的 `index0SameReferenceAsParsedPoint0`：A=false、P0=**true**、C0=false、D0=false、D1=false、D2=false。这直接验证 P0 是 parsed 内层数组引用，而 C0/D0/D1/D2 的索引 0 是新数组容器。

每组索引 0 的元素级检查（六组结构一致）：

| 组别 | 点 0 `isArray` | `length` | `elementTypes` | 点 0 JSON | 元素 0 | 元素 1 | 元素 2 |
|---|---:|---:|---|---|---|---|---|
| A | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |
| P0 | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |
| C0 | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |
| D0 | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |
| D1 | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |
| D2 | true | 3 | `[number,number,string]` | `[2,-27,"#92dd48"]` | number 2 | number -27 | string `#92dd48` |

六组每点元素级 `objectTag` 均与 3.2 表一致（数字 `[object Number]`、颜色 `[object String]`）；逐组完整 `colorsInspection.points`、来源和实际参数引用均保存在 raw/result 的 `groups` 中。

### 4.3 实际参数（六组数值完全一致）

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

| 组别 | 用途 | Image 读取 | Image 释放 | 结果 | caughtAt / 异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|
| **A** | 全手写基准 | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 222 / 12:24:15.189 |
| **P0** | 直接引用 parsed.colors[0] | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 225 / 12:24:15.316 |
| **C0** | 新建字面量容器 + parsed 全部元素 | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 228 / 12:24:15.473 |
| **D0** | 新建字面量容器 + 仅 parsed dx | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 231 / 12:24:15.723 |
| **D1** | 新建字面量容器 + 仅 parsed dy | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 234 / 12:24:15.830 |
| **D2** | 新建字面量容器 + 仅 parsed color | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 237 / 12:24:15.942 |

六组全部 `imageReadOk=true`、`imageRecycleOk=true`；`imageReadError=null`、`recycleError=null`。A/D0/D1 返回 `null`（`x=null,y=null`）；P0/C0/D2 异常后无返回值。`caughtAt`：A/D0/D1 为 `probe wrapper around imageTools.findMultiColors (组别)`；P0/C0/D2 为 `image.js.findMultiColors (组别)`。所有抛出异常 `name=JavaException`。

### 5.2 完整异常栈

P0、C0、D2 三组异常栈前五帧完全一致：

```text
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:423
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:391 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:419 (runCase)
```

每组最后一帧分别是 `runCase` 调用行：P0 为 `:467`、C0 为 `:468`、D2 为 `:471`。

**P0 完整示例（message: `java.lang.IllegalArgumentException: illegal color: #92dd48`）：**

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:423
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:391 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:419 (runCase)
	at /storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js:467
```

**C0 与 D2（`name=JavaException`，`message=java.lang.IllegalArgumentException: illegal color: #92dd48`）：**

| 组别 | `text` | 最后一帧 |
|---|---|---|
| C0 | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | `...isolation.js:468` |
| D2 | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | `...isolation.js:471` |

（每组完整异常对象 `text/name/message/stack` 已逐组保存于 `evidence/phase-3.4.17-result.json` 的 `groups` 与 raw 的 `groupsParsed`；`stack` 含上述完整六帧。）

---

## 6. 本轮能够证明与不能证明的结论

### 6.1 能够证明

1. 六组实际配置符合任务书矩阵：A 全手写；P0 直接引用 `parsed.colors[0]`（`sameRef=true`）；C0 新建内层字面量容器、三元素来自 parsed（`sameRef=false`）；D0/D1/D2 分别只在新建字面量容器中使用 parsed dx/dy/color（`sameRef=false`）。每组重新构造外层手写数组；其余 7 个点始终手写。
2. 六组 `actualParams` 数值一致：`firstColor="#55b335"`（string）、`region=[240,870,240,110]`（array 字面量）、`threshold=50`（number 字面量）；colors JSON 六组完全相同；每组 8 个点数组结构均为 array、length 3、`[number,number,string]`。
3. A（全手写）`RETURN_NULL`、无异常；P0（parsed 引用）`THREW` illegal color `#92dd48`，历史异常复现。
4. C0 使用新字面量容器、只把三个元素从 parsed 取出，`sameRef=false`，仍 `THREW` 相同异常。因此异常**不需要 parsed 内层数组容器对象本身**。
5. D0（仅 parsed dx）与 D1（仅 parsed dy）均 `RETURN_NULL`、无异常；本轮未观察到 parsed dx 或 parsed dy 单独触发异常。
6. D2（仅 parsed color，dx/dy 手写）在新字面量容器中 `THREW` `illegal color: #92dd48`。因此 **parsed 颜色元素单独已足以触发异常**；异常跟随 parsed 颜色元素（`parsed.colors[0][2]`）。
7. 六组可观察结构/值一致：`typeof`、`Array.isArray()`、长度、元素类型、`Object.prototype.toString.call`（颜色均为 `[object String]`）、`JSON.stringify`、`String()` 都没有显示 parsed 与手写之间的差异；但 A 与 D2 行为不同（A null、D2 抛异常）。因此差异不体现在这些可观察值上，而在 parsed 颜色元素从解析结果传入原生 API 时的运行时表示或边界传递。
8. P0/C0/D2 三组异常全部发生在 `__images__.js:444 → image.js:194 (findMultiColors)`；脚本只 require `image.js`，未调用 button.js。6 次 Image 读取与释放全部成功；parsed 数组执行后未变；生产代码未改。

### 6.2 不能证明 / 尚未定位

- 虽把范围缩小到 parsed 颜色元素，但**尚未直接读取该元素的 Rhino 内部类或 Java 类型**；`typeof` 与 `Object.prototype.toString.call` 都表明它是 string/`[object String]`，本轮没有区分它是普通 JS 字符串还是某种跨模块运行时字符串表示，不能断言具体内部类型。
- 不能断言 `#92dd48` 这个颜色值本身非法：A 的文字面量同色字符串包含在同一结构同一位置并返回 null；D0/D1 也包含同色手写字面量而未抛异常。行为差异只出现在“颜色元素来自 parsed”时。
- `RETURN_NULL` 只代表没找到匹配点，不代表参数正确；D0、D1 的 dx/dy 来自 parsed 未抛异常，也不能推出它们在所有语义上都完全正确。
- 未修改生产代码，未把颜色字符串转数字，未修改 Helper/threshold；未给出生产修复方案；未进行真实游戏点击或完整 `main.js`。

---

## 7. 唯一一次设备执行与完整日志索引

### 7.1 执行摘要

- MCP 会话：`d9afa940-54df-457b-8842-7223f5cee3de`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.17-container-element-isolation.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`
- `executionId=10`、`scriptExecutionId=10`
- `name=phase-3.4.17-container-element-isolation.js`
- `engine=rhino`，`workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`，`waited=true`，`waitMs=60000`，`durationMs=2022`，`resultReported=false`
- `consoleCount=25`，`consoleTruncated=false`
- 原始 SSE：**128938 bytes**
- 完整原始 SSE、解析响应、25 条带本地时间日志、PARSED、PARSED_AFTER、6 组完整 CASE（含完整 actualParams、逐点 colorsInspection、元素级运行时描述、完整异常栈）、前后引擎列表、哈希均保存于 `evidence/phase-3.4.17-container-element.raw.json`；结构化摘要保存于 `evidence/phase-3.4.17-result.json`。

### 7.2 完整日志索引（25 条）

| id | 本地时间（+08:00） | 日志摘要 |
|---:|---|---|
| 217 | 12:24:14.934 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.17-container-element-isolation.js]` |
| 218 | 12:24:14.960 | `[P3417] START` |
| 219 | 12:24:15.017 | `[P3417] PARSED: ...`（parseOk=true） |
| 220 | 12:24:15.164 | `[IMAGE] 多点找色开始`（A） |
| 221 | 12:24:15.179 | `[IMAGE] 多点找色未找到`（A） |
| 222 | 12:24:15.189 | `[P3417] CASE: ...`（A：RETURN_NULL） |
| 223 | 12:24:15.290 | `[IMAGE] 多点找色开始`（P0） |
| 224 | 12:24:15.305 | `[P3417] CASE_EXCEPTION: caseId=P0 ... illegal color: #92dd48` |
| 225 | 12:24:15.316 | `[P3417] CASE: ...`（P0：THREW） |
| 226 | 12:24:15.460 | `[IMAGE] 多点找色开始`（C0） |
| 227 | 12:24:15.462 | `[P3417] CASE_EXCEPTION: caseId=C0 ... illegal color: #92dd48` |
| 228 | 12:24:15.473 | `[P3417] CASE: ...`（C0：THREW） |
| 229 | 12:24:15.660 | `[IMAGE] 多点找色开始`（D0） |
| 230 | 12:24:15.688 | `[IMAGE] 多点找色未找到`（D0） |
| 231 | 12:24:15.723 | `[P3417] CASE: ...`（D0：RETURN_NULL） |
| 232 | 12:24:15.815 | `[IMAGE] 多点找色开始`（D1） |
| 233 | 12:24:15.822 | `[IMAGE] 多点找色未找到`（D1） |
| 234 | 12:24:15.830 | `[P3417] CASE: ...`（D1：RETURN_NULL） |
| 235 | 12:24:15.934 | `[IMAGE] 多点找色开始`（D2） |
| 236 | 12:24:15.936 | `[P3417] CASE_EXCEPTION: caseId=D2 ... illegal color: #92dd48` |
| 237 | 12:24:15.942 | `[P3417] CASE: ...`（D2：THREW） |
| 238 | 12:24:15.946 | `[P3417] PARSED_AFTER: ...`（parsedUnchangedAfter=true） |
| 239 | 12:24:15.946 | `[P3417] GROUP_COUNT: 6` |
| 240 | 12:24:15.947 | `[P3417] STATUS: ALL_GROUPS_DONE` |
| 241 | 12:24:15.947 | `[P3417] END` |

---

## 8. Image 生命周期与前后检查

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 | readError | recycleError |
|---|---:|---|---:|---|---|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| P0 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| C0 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| D0 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| D1 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| D2 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| **合计** | **6** | 全部成功 | **6** | 全部成功且每 Image 只释放一次 | — | — |

| 检查项 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...458a1` | 615829 bytes；SHA-256 `ec0d5ef9...458a1`（未变） |
| 探测脚本设备哈希 | 15468 bytes；SHA-256 `6fcfc7a7...aa3b`；MD5 `4a1133ca...f0f` | 执行后同哈希，与本地一致 |
| `image.js` / `button.js` / `auto.js` 设备哈希 | 与仓库基线一致 | 未变，与仓库基线一致 |
| `parsed.colors` | JSON 见 3.1；点 0 见 3.2 | JSON 与点 0 结构完全一致；`parsedUnchangedAfter=true` |

---

## 9. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| 六组结构正确、符合矩阵 | **通过** | A/P0/C0/D0/D1/D2 构造代码、`pointSources`、`sameRef`、逐点检查符合矩阵；其余 7 点全为 handwrittenLiteral |
| 结果完整 | **通过** | 6 个 `CASE`（id 222/225/228/231/234/237）；6 个独立 `CASE` JSON；`GROUP_COUNT: 6` |
| 每组 Image 独立读取与释放 | **通过** | 6 次 `images.read()`、6 次 `recycle()`；6 组 read/recycle 均 true，无 readError/recycleError |
| 执行一次且无残留 | **通过** | 唯一一次 `engines.run_file`（executionId=10，scriptExecutionId=10，finished，consoleTruncated=false，isError=false）；执行前后 engines.list 均 count=0 |
| 原图哈希一致 | **通过** | 执行前后设备原图均为 615829 bytes / `ec0d5ef9...458a1`；只读，未覆盖，未重新截图 |
| 生产代码零修改 | **通过** | 仓库 tracked diff 为空；设备 image.js/button.js/auto.js 哈希前后与仓库一致；main.js 仓库哈希未变 |
| 四个交付文件齐全 | **通过** | 见第 12 节 |
| 两组 Compare 齐全 | **通过** | 证据提交与最终报告提交已推送 |

未触发 BLOCKED：原图哈希一致；6 组 `images.read()` 均成功；6 组结果齐全；变量替换符合矩阵；唯一一次执行正常结束且无残留；无未授权输入或系统修改；无生产代码修改。

---

## 10. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=10，scriptExecutionId=10，finished；无重试） |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（成功） |
| `images.read()` | 6（每组独立 1 次） |
| `Image.recycle()` | 6（每组独立 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 6（六组各 1 次） |
| 原生 `images.findMultiColors` 调用 | 6（A/D0/D1 返回 null，P0/C0/D2 抛异常） |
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

---

## 11. 未完成事项 / 遗留问题

1. **已定位到 parsed 颜色元素**：C0（新建容器 + parsed 三元素）与 D2（新建容器 + 仅 parsed color）均抛 `illegal color: #92dd48`；D0/D1 不抛；P0 复现；A 基准无异常。因此异常跟随的是 `parsed.colors[0][2]` 颜色元素，而非 parsed 内层数组容器，也不是 parsed dx/dy。
2. **尚未直接读取 parsed 颜色元素的内部类/Java 类型**：本轮 `typeof` 与 `Object.prototype.toString.call` 均显示 `string` / `[object String]`，与手写字面量相同；`JSON.stringify` 与 `String()` 也相同。下一步需要决定如何探测该颜色元素从解析模块传出时的运行时表示（例如跨 Rhino/Java 边界的类型或字符串对象类别），但本阶段未做、也不应自行改生产代码。
3. `RETURN_NULL` 不代表参数正确：D0/D1 未抛异常只说明本轮未观察到 parsed dx/dy 单独触发；A 返回 null 也不代表手写颜色正确；所有六组都未进行真实游戏点击或完整 `main.js`。
4. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未转换颜色字符串为数字，未修改 Helper 或 threshold 语义，未打 ZIP；按任务书完成后暂停等待审核。

---

## 12. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.17-container-element-isolation.js` | 新增 | 六组容器/元素来源隔离探测脚本 |
| `evidence/phase-3.4.17-container-element.raw.json` | 新增 | 完整原始 SSE（128938 bytes）、25 条带本地时间日志、PARSED、PARSED_AFTER、6 组完整 CASE、前后检查与设备哈希 |
| `evidence/phase-3.4.17-result.json` | 新增 | 结构化结果、六组构造与逐点结构、判读、Image 生命周期、操作计数、遗留问题 |
| `reports/phase-3.4.17-container-element-isolation.md` | 新增 | 本报告 |

本阶段未修改任何生产文件，未打 ZIP；完成本阶段后暂停，等待 ChatGPT 审核。
