# Phase 3.4.14：解析配置对象的数组构造方式与原生调用隔离报告

## 1. 结论摘要

**阶段结果：PASS 条件满足。四组独立测试齐全；每组 Image 独立读取并正常释放；唯一一次设备执行正常结束且无残留；未修改生产代码；未打 ZIP。**

本轮要回答的问题：**重新构造解析结果中的数组后，异常是否消失？**

**直接回答：没有消失。** 按任务书固定代码生成 `rebuiltColors` / `rebuiltRegion` 后：

| 组别 | firstColor 来源 | colors 来源 | region 来源 | 结果 |
|---|---|---|---|---|
| **A** | 手写字面量 | 手写字面量 | 手写字面量 | **RETURN_NULL** |
| **B** | parsed | parsed.colors | parsed.region | **THREW** |
| **C** | parsed | 重建数组 | 重建数组 | **THREW** |
| **D** | 手写字面量 | 重建数组 | 重建数组 | **THREW** |

- A（全手写字面量）无异常，返回 `null`。
- B（全 parsed）抛出原始 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`，位置 `__images__.js:444` → `image.js:194 (findMultiColors)`。
- C（parsed firstColor + `rebuiltColors` + `rebuiltRegion`）抛出**同源、同调用栈**的原始异常。
- D（手写字面量 firstColor + `rebuiltColors` + `rebuiltRegion`）同样抛出**同源、同调用栈**的原始异常。
- 所有调用均直接进入 `imageTools.findMultiColors`，**没有 require `button.js`，没有调用 button.js**。
- 普通 JS 数组重建后异常仍未消失；**不能用“重建解析数组”解释或消除当前异常，不能宣称修复，也不能据此确定原生内部机制**。
- 结构检查：`literalColors`、`parsed.colors`、`rebuiltColors` 三者均为长度 8 的 array，外层元素均为 array，内层长度均为 3、元素类型均为 `[number, number, string]`、无缺失索引，JSON 序列化结果完全相同，8 个偏移颜色字符串逐项完全一致；`literalRegion`、`parsed.region`、`rebuiltRegion` 均为长度 4 的 number array、无缺失索引、JSON 相同。`firstColor` 均为字符串 `#55b335` 且解析值与字面量精确相等。

执行摘要：`executionId=7`、`scriptExecutionId=7`、`status=finished`、`durationMs=1716`、`consoleCount=19`、`consoleTruncated=false`、`isError=false`。执行前后 `engines.list` 均为 `count=0`；4 次 `images.read()` 对应 4 次 `recycle()` 均成功；无输入、截图、权限申请、OCR、游戏操作或系统设置修改；未修改任何生产代码。

---

## 2. 基线与环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `4d130cc720f86d206274cc85f523675c0b222482` |
| 阶段 | Phase 3.4.14 |
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| 输入截图 | `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 输入截图大小 | 615829 bytes |
| 输入截图 SHA-256 | `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` |
| 输入截图仓库副本 | `evidence/phase-3.4.8-screen.png`，大小与 SHA-256 相同 |
| 输入截图状态 | 只读，未覆盖，未重新截图；执行前后设备哈希一致 |
| 执行前 `engines.list` | `{"count":0,"executions":[]}` |
| 执行后 `engines.list` | `{"count":0,"executions":[]}` |
| 系统/无障碍设置修改 | 无 |
| Bot.js 重启 | 无 |
| 游戏启动/切换/停止 | 无 |

### 2.1 生产文件基线（全部未修改）

| 文件 | 仓库 SHA-256 | 设备 SHA-256 | 是否修改 |
|---|---|---|---|
| `image.js` | `2e5c8899317a28ba91344b4b2691b72ebc4e30e54a81744d0bc6086f61d8213f` | 同仓库；执行后仍一致 | 否 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 同仓库；执行后仍一致 | 否 |
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 同仓库；执行后仍一致 | 否 |
| `main.js` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 未下发/未修改 | 否 |

### 2.2 探测脚本与部署

| 项目 | 值 |
|---|---|
| 文件 | `tests/phase-3.4.14-array-rebuild-probe.js` |
| 本地大小 | 19344 bytes |
| 本地 MD5 | `353eeec1b58f091a9240b6a54dc4f283` |
| 本地 SHA-256 | `4ab8605c0f86207b4bc4f3c0fd3283710aaea6957e7ca29722bc9f5ed6d7b20b` |
| Git blob | `5e3499cd858e9e77864f2d14b8c596b3e363401f` |
| 语法检查 | `node --check` PASS |
| 声明检查 | 全部为 `let`（48 处），无 `const`，无 `var` |
| 依赖 | 仅 `require("image.js")`；**未 require `button.js`** |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js` |
| 设备大小 / MD5 / SHA-256 | 19344 bytes / `353eeec1b58f091a9240b6a54dc4f283` / `4ab8605c0f86207b4bc4f3c0fd3283710aaea6957e7ca29722bc9f5ed6d7b20b` |
| 设备与本地哈希 | 一致（执行后仍一致） |
| ADB push | 1 次（仅探测脚本） |

### 2.3 原始 Helper（未改动）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

原始 Helper 解析得到的 `threshold` 为数字 `26`；**四组调用实际传入 options 的 `threshold` 统一为 `50`**（覆盖 parsed 的 26，实际参数记录已确认）。

---

## 3. Helper 解析与重建结果

### 3.1 解析结果（日志 id 142，2027-01-01 12:10:46.844）

`parseOk=true`，`parseError=null`。

```json
{
  "firstColor": "#55b335",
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
  "region": [240, 870, 240, 110],
  "threshold": 26,
  "meta": {
    "format": "autojs"
  }
}
```

| 字段 | 类型 | 值/结构 |
|---|---|---|
| `firstColor` | `string` | `#55b335` |
| `colors` | `array`，length 8 | 每项 `array`，length 3，元素类型 `[number, number, string]`；各点值见上 |
| `region` | `array`，length 4 | 元素类型 `[number, number, number, number]`，值 `[240,870,240,110]` |
| `threshold` | `number` | `26`（调用时统一覆盖为 `50`） |
| `meta` | `object` | `{"format":"autojs"}` |

### 3.2 按任务书固定代码重建（日志 id 143，12:10:47.037）

```javascript
let rebuiltColors = [];

for (let i = 0; i < parsedConfig.colors.length; i++) {
    let item = parsedConfig.colors[i];

    rebuiltColors.push([
        item[0],
        item[1],
        item[2]
    ]);
}

let rebuiltRegion = [
    parsedConfig.region[0],
    parsedConfig.region[1],
    parsedConfig.region[2],
    parsedConfig.region[3]
];
```

- `rebuildOk=true`，`rebuildError=null`。
- `rebuiltColors`：

```json
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

- `rebuiltRegion`：`[240,870,240,110]`。

### 3.3 额外结构检查（只读，不修改对象）

#### colors 三层结构检查

| 检查对象 | 外层类型 / length | 外层元素类型 | 内层类型 / length | 内层元素类型 | 缺失索引 | JSON 序列化 |
|---|---|---|---|---|---|---|
| `handwrittenLiteralColors` | `array` / 8 | 8 项全为 `array` | 全为 `array` / 3 | 每项 `[number, number, string]` | 外层 `[]`；内层均 `[]` | 与 parsed / rebuilt 完全相同 |
| `parsed.colors` | `array` / 8 | 8 项全为 `array` | 全为 `array` / 3 | 每项 `[number, number, string]` | 外层 `[]`；内层均 `[]` | 与 literal / rebuilt 完全相同 |
| `rebuiltColors` | `array` / 8 | 8 项全为 `array` | 全为 `array` / 3 | 每项 `[number, number, string]` | 外层 `[]`；内层均 `[]` | 与 literal / parsed 完全相同 |

共同 JSON：

```json
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

逐项颜色字符串（literal / parsed / rebuilt 三者）及匹配结果：

| 索引 | dx | dy | literal 颜色 | parsed 颜色 | rebuilt 颜色 | 三者类型 | parsed 与 literal 完全相等 | rebuilt 与 literal 完全相等 |
|---:|---:|---:|---|---|---|---|---|---|
| 0 | 2 | -27 | `#92dd48` | `#92dd48` | `#92dd48` | 全 `string` | true | true |
| 1 | -87 | -32 | `#caf069` | `#caf069` | `#caf069` | 全 `string` | true | true |
| 2 | 88 | 22 | `#8fcf48` | `#8fcf48` | `#8fcf48` | 全 `string` | true | true |
| 3 | -80 | 36 | `#127410` | `#127410` | `#127410` | 全 `string` | true | true |
| 4 | 49 | 0 | `#51ab32` | `#51ab32` | `#51ab32` | 全 `string` | true | true |
| 5 | 50 | 72 | `#89323a` | `#89323a` | `#89323a` | 全 `string` | true | true |
| 6 | -154 | 35 | `#bfb361` | `#bfb361` | `#bfb361` | 全 `string` | true | true |
| 7 | -112 | -43 | `#827542` | `#827542` | `#827542` | 全 `string` | true | true |

- `parsed.colors` JSON 与 literal 相等：**true**；`rebuiltColors` JSON 与 parsed 相等：**true**。
- `allParsedColorStringsEqualToLiteral=true`；`allRebuiltColorStringsEqualToLiteral=true`。
- 每层缺失索引均为空（`missingOuterIndices=[]`，每项 `missingInnerIndices=[]`）。

#### firstColor 与 region 检查

| 字段 | literal | parsed | rebuilt | 类型/长度/JSON 一致性 |
|---|---|---|---|---|
| `firstColor` | `#55b335`（string） | `#55b335`（string） | 重建不产生 firstColor；C 用 parsed，D 用 literal | parsed 与 literal 严格 `===` 为 true |
| `region` | `[240,870,240,110]` | `[240,870,240,110]` | `[240,870,240,110]` | 三者均 array length 4，元素类型全 number，无缺失索引（`missingIndices=[]`），JSON 相同；parsedJsonEqualsLiteral=true，rebuiltJsonEqualsParsed=true |

**结构检查小结：** 解析数组、重建数组、手写数组三者在本轮检查的层次上类型、长度、元素类型、索引完整性、JSON 值和每个颜色字符串完全一致。

---

## 4. A/B/C/D 四组独立调用

### 4.1 所有组的实际调用参数

四组均直接调用：

```javascript
imageTools.findMultiColors(
    img,
    firstColor,
    colors,
    {
        region: region,
        threshold: 50
    }
);
```

每组日志中的 `actualParams` 值完全相同（来源不同，见 4.2）：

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
  "optionsThresholdType": "number"
}
```

### 4.2 来源映射与四组结果

| 编号 | 来源（firstColor / colors / region） | Image 读取 | Image 释放 | 状态 | caughtAt / 异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|
| **A** | handwrittenLiteral / handwrittenLiteral / handwrittenLiteral | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 146 / 12:10:47.149 |
| **B** | parsed / parsed / parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `image.js.findMultiColors (B)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 149 / 12:10:47.228 |
| **C** | parsed / rebuilt / rebuilt | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `image.js.findMultiColors (C)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 152 / 12:10:47.331 |
| **D** | handwrittenLiteral / rebuilt / rebuilt | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `image.js.findMultiColors (D)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 155 / 12:10:47.422 |

**四组全部 `imageReadOk=true`、`imageRecycleOk=true`；`readError=null`、`recycleError=null`；A 返回 `x=null,y=null`，B/C/D 异常后未返回 Point。**

### 4.3 完整异常文本与堆栈

#### B 组（parsed / parsed / parsed）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:518
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:417 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:514
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- `caughtAt=image.js.findMultiColors (B)`
- 日志 id 148：`[P3414] CASE_EXCEPTION: caseId=B, caughtAt=image.js.findMultiColors (B), error=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`

#### C 组（parsed firstColor + rebuiltColors + rebuiltRegion）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:561
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:417 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:557
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- `caughtAt=image.js.findMultiColors (C)`
- 日志 id 151：`[P3414] CASE_EXCEPTION: caseId=C, caughtAt=image.js.findMultiColors (C), error=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`

#### D 组（手写 firstColor + rebuiltColors + rebuiltRegion）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:604
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:417 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js:600
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- `caughtAt=image.js.findMultiColors (D)`
- 日志 id 154：`[P3414] CASE_EXCEPTION: caseId=D, caughtAt=image.js.findMultiColors (D), error=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`

---

## 5. 本轮能够证明与不能证明的结论

### 5.1 能够证明

1. 按任务书代码重建 `rebuiltColors` 与 `rebuiltRegion` 成功；结构与 JSON 检查显示 literal、parsed、rebuilt 三套数组检查结果一致，颜色字符串逐项相同，且无缺失元素。
2. **A** 全手写字面量直接调用 `imageTools.findMultiColors` 返回 `null`、无异常。
3. **B** 全 parsed 配置直接调用 `imageTools.findMultiColors` 抛出原始 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`，位置 `image.js:194` 调用原生 `images.findMultiColors`，原生栈顶 `__images__.js:444`。
4. **C**（parsed firstColor + `rebuiltColors` + `rebuiltRegion`）仍然抛出与 B 同源、同栈的原始异常；**重建数组后异常没有消失**。
5. **D**（手写 firstColor + `rebuiltColors` + `rebuiltRegion`）同样抛出同源、同栈异常；即使 firstColor 为手写字面量，只要 colors/region 使用重建数组，异常仍存在。
6. 因此，任务书给出的普通 JS 数组重建方式（逐点 push 三元数组 + 四元素字面量 region）**不能消除当前异常**；把解析结果简单复制成新数组后，原生 API 仍然报 `illegal color: #92dd48`。
7. A 正常、B/C/D 异常，且 C/D 均未经过 button.js（脚本未 require `button.js`），进一步确认 button.js 不是触发该异常的必要条件。
8. 本阶段所有调用均为只读查找，没有点击、输入、OCR、截图或生产代码修改。

### 5.2 不能证明 / 尚未定位

- **不能证明**问题来自 region 还是 colors 中的某一个单独数组：C/D 同时替换了 colors 和 region，本阶段没有测试“只重建 colors 保留 parsed.region”与“保留 parsed.colors 只重建 region”的单独组合。
- **不能证明**换用其他数组构造方式（如 `new Array()`、逐元素赋值到不同容器、其他 region 构造等）是否有效；只能确认任务书给出的这一种重建方式无效。
- **不能证明** `parseHelperFormat` 的输出本身没有问题，也不能据此锁定 Rhino 原生层或 JS 层哪一具体内部机制抛出异常；本轮仅证明普通数组重建没有改变异常结果。
- 不把字符串颜色转换为数字，不修改 `image.js` / `button.js` / `auto.js` / `main.js`，不宣称修复；`RETURN_NULL` 仅表示没匹配到点，不代表颜色正确。

---

## 6. 唯一一次设备执行与日志索引

### 6.1 执行摘要

- MCP 会话：`6d538b30-6fa6-4a2b-b994-1919b4acd39b`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.14-array-rebuild-probe.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`
- `executionId=7`、`scriptExecutionId=7`
- `name=phase-3.4.14-array-rebuild-probe.js`
- `engine=rhino`
- `workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`
- `waited=true`，`waitMs=60000`
- `durationMs=1716`
- `resultReported=false`
- `consoleCount=19`
- `consoleTruncated=false`
- 原始 SSE：**68655 bytes**
- 完整原始 SSE、解析响应、19 条带本地时间日志、完整 `PARSED_HELPER`、`STRUCTURE`、4 组 `CASE` JSON、前后引擎列表、设备哈希均保存于 `evidence/phase-3.4.14-array-rebuild.raw.json`；结构化摘要保存于 `evidence/phase-3.4.14-result.json`。

### 6.2 完整日志索引（19 条）

| id | 本地时间（+08:00） | 日志摘要 |
|---:|---|---|
| 140 | 12:10:46.587 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.14-array-rebuild-probe.js]` |
| 141 | 12:10:46.614 | `[P3414] START` |
| 142 | 12:10:46.844 | `[P3414] PARSED_HELPER: ...`（parseOk=true，完整 JSON 与字段结构见 raw） |
| 143 | 12:10:47.037 | `[P3414] STRUCTURE: ...`（rebuildOk=true，完整结构检查见 raw） |
| 144 | 12:10:47.124 | `[IMAGE] 多点找色开始`（A） |
| 145 | 12:10:47.145 | `[IMAGE] 多点找色未找到`（A） |
| 146 | 12:10:47.149 | `[P3414] CASE: ...`（A：RETURN_NULL） |
| 147 | 12:10:47.220 | `[IMAGE] 多点找色开始`（B） |
| 148 | 12:10:47.224 | `[P3414] CASE_EXCEPTION: caseId=B ... illegal color: #92dd48` |
| 149 | 12:10:47.228 | `[P3414] CASE: ...`（B：THREW） |
| 150 | 12:10:47.315 | `[IMAGE] 多点找色开始`（C） |
| 151 | 12:10:47.317 | `[P3414] CASE_EXCEPTION: caseId=C ... illegal color: #92dd48` |
| 152 | 12:10:47.331 | `[P3414] CASE: ...`（C：THREW） |
| 153 | 12:10:47.417 | `[IMAGE] 多点找色开始`（D） |
| 154 | 12:10:47.419 | `[P3414] CASE_EXCEPTION: caseId=D ... illegal color: #92dd48` |
| 155 | 12:10:47.422 | `[P3414] CASE: ...`（D：THREW） |
| 156 | 12:10:47.423 | `[P3414] GROUP_COUNT: 4` |
| 157 | 12:10:47.423 | `[P3414] STATUS: ALL_GROUPS_DONE` |
| 158 | 12:10:47.423 | `[P3414] END` |

---

## 7. Image 生命周期与前后检查

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 | readError | recycleError |
|---|---:|---|---:|---|---|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| C | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| D | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| **合计** | **4** | 全部成功 | **4** | 全部成功且每 Image 只释放一次 | — | — |

| 检查项 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...458a1` | 615829 bytes；SHA-256 `ec0d5ef9...458a1`（未变） |
| 探测脚本设备哈希 | 与本地一致 | 与本地一致 |
| `image.js` / `button.js` / `auto.js` 设备哈希 | 与仓库基线一致 | 未变，与仓库基线一致 |

---

## 8. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| 四组均有独立结果 | **通过** | 4 个 `[P3414] CASE`（id 146/149/152/155）；A RETURN_NULL，B/C/D THREW；`GROUP_COUNT: 4` |
| 每组 Image 独立读取并正常释放 | **通过** | 4 次 `images.read()`，4 次 `recycle()`，每组 read/recycle 均为 true，无错误 |
| 能判断重建数组是否改变异常结果 | **通过** | C/D 使用 rebuiltColors/rebuiltRegion 后仍抛同源同栈异常；重建未改变异常结果 |
| 唯一一次设备执行正常结束 | **通过** | 唯一一次 `engines.run_file`（executionId=7，scriptExecutionId=7，finished，consoleTruncated=false，isError=false）；无重试 |
| 无残留 | **通过** | 执行后 `engines.list count=0` |
| 无输入、无生产代码修改 | **通过** | 按钮/游戏/输入/OCR/截图/auto.js/main.js 均 0；生产文件修改 0；仓库无 tracked diff |

**BLOCKED 条件检查：** 原 PNG 存在且哈希一致；4 组 `images.read()` 均成功；4 组结果齐全；唯一一次执行正常结束；无残留；无未授权输入或系统修改；无生产代码修改。未触发 BLOCKED。

---

## 9. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=7，scriptExecutionId=7，finished；无重试） |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（成功） |
| `images.read()` | 4（每组独立 1 次） |
| `Image.recycle()` | 4（每组独立 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 4（A/B/C/D 各 1 次） |
| 原生 `images.findMultiColors` 调用 | 4（A/B/C/D 各进入 1 次；A 返回 null，B/C/D 抛异常） |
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

## 10. 未完成事项 / 遗留问题

1. **重建数组后异常未消失**：C/D 的 `rebuiltColors`/`rebuiltRegion` 仍触发原始 `JavaException: illegal color: #92dd48`；普通 JS 数组重建不能作为修复方案。
2. 尚未定位原生非法颜色的具体内部机制；也未测试仅重建 colors、仅重建 region 的单独组合，或其他数组构造方式是否不同。需要 ChatGPT 审核后决定下一步最小隔离方案。
3. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未转换颜色字符串为数字，未修改 Helper 或 threshold 语义。
4. 未进行任何真实游戏点击或完整 `main.js` 运行；未打 ZIP。

---

## 11. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.14-array-rebuild-probe.js` | 新增 | Helper 解析、固定数组重建、结构检查、A/B/C/D 四组独立直接调用 image.js 的探测脚本 |
| `evidence/phase-3.4.14-array-rebuild.raw.json` | 新增 | 完整原始 SSE（68655 bytes）、19 条带本地时间日志、完整解析/结构/四组 CASE、前后检查与哈希 |
| `evidence/phase-3.4.14-result.json` | 新增 | 结构化结果、重建结构、四组对照、隔离判断、Image 生命周期、操作计数与遗留问题 |
| `reports/phase-3.4.14-array-rebuild-analysis.md` | 新增 | 本报告 |

本阶段未修改任何生产文件；未打 ZIP。
