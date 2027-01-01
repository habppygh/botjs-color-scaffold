# Phase 3.4.16：colors 内层点数组来源逐项隔离报告

## 1. 结论摘要

**阶段结果：PASS 条件满足。九组配置与任务书矩阵一致；A 为全手写基准，B0–B7 每组都重新构造外层手写数组并仅替换一个内层点数组；九组均有完整结果；9 次 Image 读取与释放全部成功；唯一一次设备执行正常结束；执行后无残留；无输入、无生产代码修改；未打 ZIP。**

**核心结果：**

| 组别 | 替换的 parsed 索引 | colors 中该点颜色 | 结果 | 错误消息 |
|---|---:|---|---|---|
| **A** | 无（全手写） | — | **RETURN_NULL** | 无异常 |
| **B0** | 0 | `#92dd48` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #92dd48` |
| **B1** | 1 | `#caf069` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #caf069` |
| **B2** | 2 | `#8fcf48` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #8fcf48` |
| **B3** | 3 | `#127410` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #127410` |
| **B4** | 4 | `#51ab32` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #51ab32` |
| **B5** | 5 | `#89323a` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #89323a` |
| **B6** | 6 | `#bfb361` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #bfb361` |
| **B7** | 7 | `#827542` | **THREW** | `java.lang.IllegalArgumentException: illegal color: #827542` |

**关键判读：**

1. **B0 单独就抛出异常**：只把索引 0 的内层点数组换成 `parsed.colors[0]`，其余 7 点与外层数组仍为手写，已经足够触发 `illegal color: #92dd48`。因此 **一个 parsed 内层点数组本身就足以触发异常**，不需要多个 parsed 内层数组同时存在。
2. **B1–B7 也全部抛出异常**：并非只有索引 0 或 `#92dd48` 才触发；8 个 parsed 内层点数组（索引 0–7）任意一个单独存在，都会触发异常。
3. **异常消息与被替换点的颜色一一对应**：B0 报 `#92dd48`、B1 报 `#caf069`、…、B7 报 `#827542`，说明原生调用在检查被替换的那个 parsed 内层点，并报该点颜色非法。
4. 所有 B0–B7 错误栈一致指向 `file:///android_asset/modules/__images__.js:444` → `image.js:194 (findMultiColors)`；九组均直接调用 `imageTools.findMultiColors`，脚本只 `require("image.js")`，未调用 button.js。
5. 八组 B0–B7 的 `colorsInspection` 均显示：外层 array length 8、8 个 colors JSON 完全相同；每个点数组 `Array.isArray()=true`、`length=3`、元素类型均为 `[number, number, string]`，每点 JSON 与手写对应点完全一致。也就是说，**按 Array.isArray / 长度 / typeof 元素类型 / JSON 序列化检查，parsed 点数组与手写字面量点数组一致，但 parsed 点数组进入原生 API 后触发异常**。
6. 异常并非由整个外层 colors 数组来源单独导致（外层始终是手写数组），也不是必须组合多个 parsed 点；本轮可把范围缩小到 **parsed 内层点数组（或其元素/颜色字符串的运行时表示）**。尚未将内层数组容器与元素（dx/dy/颜色字符串）拆分，不能断言具体是哪一个元素导致。

执行摘要：`executionId=9`、`scriptExecutionId=9`、`status=finished`、`durationMs=440`、`consoleCount=33`、`consoleTruncated=false`、`isError=false`；原始 SSE 125814 bytes。执行前后 `engines.list` 均为 `count=0`。9 次 `images.read()` 对应 9 次 `recycle()` 均成功。未修改生产代码。

---

## 2. 基线与环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `b506e6395e90d0c76af3ce22aa24d7aa21d295f5` |
| 阶段 | Phase 3.4.16 |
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
| 文件 | `tests/phase-3.4.16-inner-color-isolation.js` |
| 本地大小 | 10377 bytes |
| 本地 MD5 | `86dd1b7eff13ff39deed179c63e4a1f0` |
| 本地 SHA-256 | `e7507ee36941550e1142cf4ec62e730a33735fb012032569745c36955b9f7f04` |
| Git blob | `c3497f04a47d9f73ff160e21341dc01620d06e56` |
| 语法检查 | `node --check` PASS |
| 声明检查 | 全部为 `let`（23 处），无 `const`，无 `var` |
| 禁用语法检查 | 无箭头函数、模板字符串、可选链、展开；未 require `button.js` |
| 依赖 | 仅 `require("image.js")`（第 19 行） |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js` |
| 设备大小 / MD5 / SHA-256 | 10377 bytes / `86dd1b7eff13ff39deed179c63e4a1f0` / `e7507ee36941550e1142cf4ec62e730a33735fb012032569745c36955b9f7f04` |
| 设备与本地哈希 | 一致（执行后仍一致） |
| ADB push | 1 次（仅探测脚本） |

### 2.3 原始 Helper（未改动）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

---

## 3. 解析结果、每组的重建方式与完整参数

### 3.1 解析结果（日志 id 185，2027-01-01 12:19:15.327）

`parseOk=true`，`parseError=null`。

- `firstColor`：string `#55b335`
- `colors`：array length 8，JSON 如下：
  `[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]`
- `region`：array `[240,870,240,110]`
- `threshold`：number `26`（实际调用统一覆盖为 `50`）
- `rawHelperUnchanged`：与原 Helper 完全一致；`parsedColors` 与 `colors` JSON 一致

### 3.2 每组重新构造混合数组

每组调用 `buildMixedColors(replacedIndex)`：函数内部每次新建一个外层手写数组字面量（含 8 个新的手写字面量内层数组），然后仅执行：

```javascript
mixedColors[replacedIndex] = parsedConfig.colors[replacedIndex];
```

- A 组 `replacedIndex=null`，不替换任何内层数组。
- B0–B7 各自调用一次 `buildMixedColors(0)` … `buildMixedColors(7)`，互不沿用上一组的 `mixedColors`。
- 外层始终由手写数组字面量重新构造，不使用 `parsed.colors` 整体作为外层。
- 坐标、颜色字符串、region、threshold 均未改动。

### 3.3 九组实际参数（所有组数值完全相同）

所有组统一：

```javascript
let firstColor = "#55b335";
let threshold = 50;
let region = [240, 870, 240, 110];
imageTools.findMultiColors(img, firstColor, colors, {region: region, threshold: threshold});
```

每组 `actualParams` 完整记录值一致：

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

### 3.4 八组内层数组来源与点数组结构

来源记号：`H` = 该内层数组由手写数组字面量新建；`P` = 该内层数组来自 `parsed.colors[index]`。九组 `colorsInspection` 记录的外层均为 `outerType=array`、`outerIsArray=true`、`outerLength=8`，colors JSON 完全相同；每组 8 个点数组均为 `isArray=true`、`length=3`、`elementTypes=[number,number,string]`，JSON 与下表对应手写点完全一致。

| 组别 | 替换索引 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 每点结构检查 |
|---|---:|---|---|---|---|---|---|---|---|---|
| A | 无 | H | H | H | H | H | H | H | H | 8 点均 isArray=true/len=3/[number,number,string] |
| B0 | 0 | **P** | H | H | H | H | H | H | H | 8 点均相同结构；仅点 0 来源 P |
| B1 | 1 | H | **P** | H | H | H | H | H | H | 8 点均相同结构；仅点 1 来源 P |
| B2 | 2 | H | H | **P** | H | H | H | H | H | 8 点均相同结构；仅点 2 来源 P |
| B3 | 3 | H | H | H | **P** | H | H | H | H | 8 点均相同结构；仅点 3 来源 P |
| B4 | 4 | H | H | H | H | **P** | H | H | H | 8 点均相同结构；仅点 4 来源 P |
| B5 | 5 | H | H | H | H | H | **P** | H | H | 8 点均相同结构；仅点 5 来源 P |
| B6 | 6 | H | H | H | H | H | H | **P** | H | 8 点均相同结构；仅点 6 来源 P |
| B7 | 7 | H | H | H | H | H | H | H | **P** | 8 点均相同结构；仅点 7 来源 P |

各点 JSON 与值（所有组同一位置内容一致）：

| 索引 | dx | dy | 颜色 | 点 JSON | Array.isArray | length | elementTypes |
|---:|---:|---:|---|---|---|---:|---|
| 0 | 2 | -27 | `#92dd48` | `[2,-27,"#92dd48"]` | true | 3 | `[number,number,string]` |
| 1 | -87 | -32 | `#caf069` | `[-87,-32,"#caf069"]` | true | 3 | `[number,number,string]` |
| 2 | 88 | 22 | `#8fcf48` | `[88,22,"#8fcf48"]` | true | 3 | `[number,number,string]` |
| 3 | -80 | 36 | `#127410` | `[-80,36,"#127410"]` | true | 3 | `[number,number,string]` |
| 4 | 49 | 0 | `#51ab32` | `[49,0,"#51ab32"]` | true | 3 | `[number,number,string]` |
| 5 | 50 | 72 | `#89323a` | `[50,72,"#89323a"]` | true | 3 | `[number,number,string]` |
| 6 | -154 | 35 | `#bfb361` | `[-154,35,"#bfb361"]` | true | 3 | `[number,number,string]` |
| 7 | -112 | -43 | `#827542` | `[-112,-43,"#827542"]` | true | 3 | `[number,number,string]` |

每组的完整 `pointSources` 数组（A，以及 B0–B7）、完整 `colorsInspection.points` 逐点数据、每组完整 `actualParams` 均保存在 `evidence/phase-3.4.16-inner-color.raw.json` 与 `evidence/phase-3.4.16-result.json` 的 `groups` 中。

---

## 4. 九组独立调用结果

### 4.1 汇总表

| 组别 | 用途 | Image 读取 | Image 释放 | 状态 | caughtAt / 异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|
| **A** | 全手写基准 | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 188 / 12:19:15.355 |
| **B0** | 仅索引 0 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 191 / 12:19:15.383 |
| **B1** | 仅索引 1 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #caf069` | id 194 / 12:19:15.408 |
| **B2** | 仅索引 2 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #8fcf48` | id 197 / 12:19:15.433 |
| **B3** | 仅索引 3 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #127410` | id 200 / 12:19:15.456 |
| **B4** | 仅索引 4 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #51ab32` | id 203 / 12:19:15.477 |
| **B5** | 仅索引 5 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #89323a` | id 206 / 12:19:15.501 |
| **B6** | 仅索引 6 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #bfb361` | id 209 / 12:19:15.523 |
| **B7** | 仅索引 7 使用 parsed | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `JavaException: java.lang.IllegalArgumentException: illegal color: #827542` | id 212 / 12:19:15.544 |

九组全部 `imageReadOk=true`、`imageRecycleOk=true`；`readError=null`、`recycleError=null`。A 返回 `null`（`x=null,y=null`）；B0–B7 异常后无返回值。九组 `caughtAt` 均为 `image.js.findMultiColors (对应 caseId)`；`name=JavaException`。

### 4.2 完整异常栈

所有 B0–B7 的异常名称均为 `JavaException`，异常栈前五帧结构相同：

```text
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:281
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:249 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:277 (runIndexedGroup)
```

每组最后一帧分别是 `runIndexedGroup` 调用行：B0 为 `:325`、B1 为 `:326`、B2 为 `:327`、B3 为 `:328`、B4 为 `:329`、B5 为 `:330`、B6 为 `:331`、B7 为 `:332`。

**B0 完整示例（message: `java.lang.IllegalArgumentException: illegal color: #92dd48`）：**

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:281
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:249 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:277 (runIndexedGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js:325
```

**B1–B7 异常消息与最后一帧：**

| 组别 | `name` | `message` | 最后一帧 |
|---|---|---|---|
| B1 | JavaException | `java.lang.IllegalArgumentException: illegal color: #caf069` | `...isolation.js:326` |
| B2 | JavaException | `java.lang.IllegalArgumentException: illegal color: #8fcf48` | `...isolation.js:327` |
| B3 | JavaException | `java.lang.IllegalArgumentException: illegal color: #127410` | `...isolation.js:328` |
| B4 | JavaException | `java.lang.IllegalArgumentException: illegal color: #51ab32` | `...isolation.js:329` |
| B5 | JavaException | `java.lang.IllegalArgumentException: illegal color: #89323a` | `...isolation.js:330` |
| B6 | JavaException | `java.lang.IllegalArgumentException: illegal color: #bfb361` | `...isolation.js:331` |
| B7 | JavaException | `java.lang.IllegalArgumentException: illegal color: #827542` | `...isolation.js:332` |

（每组完整异常对象 `text/name/message/stack` 已逐组保存于 `evidence/phase-3.4.16-result.json` 的 `groups` 与 raw 的 `groupsParsed` 中，`stack` 含上述完整六帧。）

---

## 5. 本轮能够证明与不能证明的结论

### 5.1 能够证明

1. 九组配置符合任务书矩阵：A 全手写；B0–B7 每组调用 `buildMixedColors` 重新构造新的外层手写数组及新的 8 个手写内层数组，随后仅把一个索引替换为 `parsed.colors[index]`。每组 `pointSources` 恰有一个 `parsed`、其余 7 个 `handwrittenLiteral`。
2. 八组 B0–B7 的外层始终是手写数组字面量（length 8），从未把 `parsed.colors` 整体作为外层；`firstColor`、`region`、`threshold` 始终为字面量 `#55b335`、`[240,870,240,110]`、`50`。
3. 九组实际参数值记录一致；所有点数组结构检查均为 `Array.isArray=true`、长度 3、元素类型 `[number,number,string]`；八组 colors JSON 完全相同；每个点的 JSON 值与手写对应点相同。
4. A（全手写）返回 `null`、无异常。
5. **B0 单独替换索引 0 即抛出异常**（`illegal color: #92dd48`），证明 **一个 parsed 内层点数组已足以触发异常**，不需要多个 parsed 内层数组同时存在。
6. **B1–B7 也全部抛出异常**，分别报对应被替换点的颜色；证明 8 个 parsed 内层点数组任意一个单独存在都会触发异常，不是只限定索引 0 或某个特定颜色。
7. B0–B7 异常全部发生在原生调用路径 `__images__.js:444` → `image.js:194 (findMultiColors)`；脚本未 require 或调用 button.js，本轮排除 button.js 参与。
8. 因此，本轮可以把范围从“整个 colors 数组”进一步缩小到 **parsed 内层点数组（或其元素/颜色字符串的运行时表示）**：外层数组用字面量并不能避免异常，只要其中一个内层点是 parsed 点数组就会触发，且原生错误消息会指出该点的颜色。

### 5.2 不能证明 / 尚未定位

- 每个 B_i 替换的是完整的 parsed 内层点数组（长度 3），**尚未把内层数组容器与元素拆开**；因此还不能区分：是内层数组本身的构造/运行时表示，还是 dx/dy 数字元素，还是颜色字符串元素（例如 Rhino 字符串运行时类型/表示）导致原生 `illegal color`。
- 不能因为 B0 报 `#92dd48` 就断言这个颜色值本身非法：A 的手写字面量数组也包含 `#92dd48`，却正常返回 null；需结合 parsed 内层点中颜色字符串的运行时表示差异理解。
- `RETURN_NULL` 仅表示没有找到匹配点，不代表颜色参数正确；不能据此给出生产修复方案。
- 未修改 `image.js` / `button.js` / `auto.js` / `main.js`，未把颜色字符串转数字，未修改 Helper 或 threshold。

---

## 6. 唯一一次设备执行与完整日志索引

### 6.1 执行摘要

- MCP 会话：`a37e9be5-32cd-47e6-913a-9a4273a95882`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.16-inner-color-isolation.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`
- `executionId=9`、`scriptExecutionId=9`
- `name=phase-3.4.16-inner-color-isolation.js`
- `engine=rhino`
- `workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`
- `waited=true`，`waitMs=60000`
- `durationMs=440`
- `resultReported=false`
- `consoleCount=33`
- `consoleTruncated=false`
- 原始 SSE：**125814 bytes**
- 完整原始 SSE、解析响应、33 条带本地时间日志、PARSED、9 组完整 CASE（含完整 actualParams、逐点 colorsInspection、完整异常栈）、前后引擎列表、设备哈希均保存于 `evidence/phase-3.4.16-inner-color.raw.json`；结构化摘要保存于 `evidence/phase-3.4.16-result.json`。

### 6.2 完整日志索引（33 条）

| id | 本地时间（+08:00） | 日志摘要 |
|---:|---|---|
| 183 | 12:19:15.298 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.16-inner-color-isolation.js]` |
| 184 | 12:19:15.302 | `[P3416] START` |
| 185 | 12:19:15.327 | `[P3416] PARSED: ...`（parseOk=true） |
| 186 | 12:19:15.350 | `[IMAGE] 多点找色开始`（A） |
| 187 | 12:19:15.353 | `[IMAGE] 多点找色未找到`（A） |
| 188 | 12:19:15.355 | `[P3416] CASE: ...`（A：RETURN_NULL，replacedIndex=null） |
| 189 | 12:19:15.381 | `[IMAGE] 多点找色开始`（B0） |
| 190 | 12:19:15.382 | `[P3416] CASE_EXCEPTION: caseId=B0 ... illegal color: #92dd48` |
| 191 | 12:19:15.383 | `[P3416] CASE: ...`（B0：THREW，replacedIndex=0） |
| 192 | 12:19:15.406 | `[IMAGE] 多点找色开始`（B1） |
| 193 | 12:19:15.407 | `[P3416] CASE_EXCEPTION: caseId=B1 ... illegal color: #caf069` |
| 194 | 12:19:15.408 | `[P3416] CASE: ...`（B1：THREW，replacedIndex=1） |
| 195 | 12:19:15.431 | `[IMAGE] 多点找色开始`（B2） |
| 196 | 12:19:15.432 | `[P3416] CASE_EXCEPTION: caseId=B2 ... illegal color: #8fcf48` |
| 197 | 12:19:15.433 | `[P3416] CASE: ...`（B2：THREW，replacedIndex=2） |
| 198 | 12:19:15.454 | `[IMAGE] 多点找色开始`（B3） |
| 199 | 12:19:15.455 | `[P3416] CASE_EXCEPTION: caseId=B3 ... illegal color: #127410` |
| 200 | 12:19:15.456 | `[P3416] CASE: ...`（B3：THREW，replacedIndex=3） |
| 201 | 12:19:15.475 | `[IMAGE] 多点找色开始`（B4） |
| 202 | 12:19:15.476 | `[P3416] CASE_EXCEPTION: caseId=B4 ... illegal color: #51ab32` |
| 203 | 12:19:15.477 | `[P3416] CASE: ...`（B4：THREW，replacedIndex=4） |
| 204 | 12:19:15.499 | `[IMAGE] 多点找色开始`（B5） |
| 205 | 12:19:15.500 | `[P3416] CASE_EXCEPTION: caseId=B5 ... illegal color: #89323a` |
| 206 | 12:19:15.501 | `[P3416] CASE: ...`（B5：THREW，replacedIndex=5） |
| 207 | 12:19:15.521 | `[IMAGE] 多点找色开始`（B6） |
| 208 | 12:19:15.522 | `[P3416] CASE_EXCEPTION: caseId=B6 ... illegal color: #bfb361` |
| 209 | 12:19:15.523 | `[P3416] CASE: ...`（B6：THREW，replacedIndex=6） |
| 210 | 12:19:15.542 | `[IMAGE] 多点找色开始`（B7） |
| 211 | 12:19:15.543 | `[P3416] CASE_EXCEPTION: caseId=B7 ... illegal color: #827542` |
| 212 | 12:19:15.544 | `[P3416] CASE: ...`（B7：THREW，replacedIndex=7） |
| 213 | 12:19:15.544 | `[P3416] GROUP_COUNT: 9` |
| 214 | 12:19:15.545 | `[P3416] STATUS: ALL_GROUPS_DONE` |
| 215 | 12:19:15.545 | `[P3416] END` |

---

## 7. Image 生命周期与前后检查

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 | readError | recycleError |
|---|---:|---|---:|---|---|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B0 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B1 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B2 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B3 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B4 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B5 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B6 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B7 | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| **合计** | **9** | 全部成功 | **9** | 全部成功且每 Image 只释放一次 | — | — |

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
| 九组实际配置符合矩阵 | **通过** | 9 组 `pointSources`：A 全 H；B0–B7 各恰一个 P 且索引对应 0–7；外层均 H 数组 length 8 |
| 每组仅替换一个内层点数组 | **通过** | B0–B7 `replacedIndex` 分别为 0–7，每组 `pointSources` 仅对应索引为 parsed；A 无替换 |
| 九组均有完整结果 | **通过** | 9 个 `CASE`（id 188/191/194/197/200/203/206/209/212）；A RETURN_NULL，B0–B7 THREW；`GROUP_COUNT: 9` |
| 九次 Image 读取、释放成功 | **通过** | 9 次 `images.read()`、9 次 `recycle()`；9 组 read/recycle 均 true，无 readError/recycleError |
| 参数、类型、错误栈、原始日志完整 | **通过** | 原始 SSE 125814 bytes；33 条日志；每组 actualParams、colorsInspection、error name/message/stack 完整记录在 raw/result |
| 设备执行一次并正常结束 | **通过** | 唯一一次 `engines.run_file`（executionId=9，scriptExecutionId=9，finished，consoleTruncated=false，isError=false）；无重试 |
| 无残留 | **通过** | 执行后 `engines.list count=0` |
| 无生产代码修改 | **通过** | 生产文件修改 0；仓库无 tracked diff；设备 image/button/auto 哈希未变 |
| 四个交付文件齐全 | **通过** | 见第 11 节 |
| 两组 Compare 齐全 | **通过** | 证据提交与最终报告提交均已推送 |

**BLOCKED 条件检查：** 原 PNG 存在且哈希一致；9 组 `images.read()` 均成功；9 组结果齐全；变量替换符合矩阵；唯一一次执行正常结束；无残留；无未授权输入或系统修改；无生产代码修改。未触发 BLOCKED。

---

## 9. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=9，scriptExecutionId=9，finished；无重试） |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（成功） |
| `images.read()` | 9（每组独立 1 次） |
| `Image.recycle()` | 9（每组独立 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 9（A 与 B0–B7 各 1 次） |
| 原生 `images.findMultiColors` 调用 | 9（A 返回 null，B0–B7 抛异常） |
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

1. **B0 单独即触发异常，B0–B7 全部触发**：任意一个 parsed 内层点数组单独进入 `imageTools.findMultiColors` 即可触发原始异常，且异常消息分别指出对应点的颜色（B0 `#92dd48` … B7 `#827542`），位置均在 `__images__.js:444` → `image.js:194`。
2. 尚未把内层点数组容器与元素（dx/dy 数字、颜色字符串）拆分；不能确定是内层数组构造/运行时表示、数字元素还是颜色字符串元素（如 Rhino 字符串运行时类型）导致原生报非法颜色。需要 ChatGPT 审核后决定下一步最小隔离（内层数组元素拆分）。
3. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未转换颜色字符串为数字，未修改 Helper 或 threshold 语义。
4. 未进行任何真实游戏点击或完整 `main.js` 运行；未打 ZIP；按要求本阶段完成后暂停。

---

## 11. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.16-inner-color-isolation.js` | 新增 | 九组内层点数组逐项隔离探测脚本 |
| `evidence/phase-3.4.16-inner-color.raw.json` | 新增 | 完整原始 SSE（125814 bytes）、33 条带本地时间日志、PARSED、9 组完整 CASE、前后检查与设备哈希 |
| `evidence/phase-3.4.16-result.json` | 新增 | 结构化结果、九组矩阵与逐点结构、判读、Image 生命周期、操作计数、遗留问题 |
| `reports/phase-3.4.16-inner-color-isolation.md` | 新增 | 本报告 |

本阶段未修改任何生产文件；未打 ZIP。
