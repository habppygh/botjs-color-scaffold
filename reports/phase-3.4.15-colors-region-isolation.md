# Phase 3.4.15：colors 与 region 单独来源隔离报告

## 1. 结论摘要

**阶段结果：PASS 条件满足。五组配置与任务书矩阵一致；每组只改变一个指定变量来源；五组均有独立结果；5 次 Image 读取与释放全部成功；唯一一次设备执行正常结束；执行后无残留；无输入、无生产代码修改；未打 ZIP。**

任务书要求回答的两个问题：

1. **单独使用 `parsed.colors`、保持 `literalRegion`，是否会抛异常？**
   - **会抛异常（B 组 THREW）**：`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`，栈顶 `__images__.js:444` → `image.js:194 (findMultiColors)`。
2. **单独使用 `parsed.region`、保持 `literalColors`，是否会抛异常？**
   - **不抛异常（C 组 RETURN_NULL）**：返回 `null`，无异常。

对应的重建数组测试：

- **D 组**（`rebuiltColors` + `literalRegion`）：**THREW**，与 B 同源、同调用栈的原始异常；普通重建 `colors` 未改变异常结果。
- **E 组**（`literalColors` + `rebuiltRegion`）：**RETURN_NULL**，无异常；与 C 一致，单独替换 region 未触发异常。

五组总览：

| 组别 | firstColor 来源 | colors 来源 | region 来源 | 结果 |
|---|---|---|---|---|
| **A** | literal | literal | literal | **RETURN_NULL** |
| **B** | literal | **parsed** | literal | **THREW** |
| **C** | literal | literal | **parsed** | **RETURN_NULL** |
| **D** | literal | **rebuilt** | literal | **THREW** |
| **E** | literal | literal | **rebuilt** | **RETURN_NULL** |

**本轮结论边界：** 在本轮最小变量隔离矩阵中，异常与 `colors` 参数来源对应：单独使用 `parsed.colors` 或 `rebuiltColors`（其他参数保持 literal）均触发 `illegal color: #92dd48`；单独使用 `parsed.region` 或 `rebuiltRegion`（colors 保持 literal）均未触发异常、返回 `null`。因此下一步范围可缩小到 **colors 数组及其内层点数组/颜色字符串**，而不是 region。尚未定位 colors 内部具体哪一层/哪一项触发非法颜色。

执行摘要：`executionId=8`、`scriptExecutionId=8`、`status=finished`、`durationMs=268`、`consoleCount=22`、`consoleTruncated=false`、`isError=false`；原始 SSE 43987 bytes。执行前后 `engines.list` 均为 `count=0`。5 次 `images.read()` 对应 5 次 `recycle()` 均成功。未调用 button.js、input.js、OCR、截图、auto.js、main.js，未修改系统设置或生产代码。

---

## 2. 基线与环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `85f504bfab66a0a7c6870cc58b7676459a75986d` |
| 阶段 | Phase 3.4.15 |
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
| 文件 | `tests/phase-3.4.15-colors-region-isolation.js` |
| 本地大小 | 14109 bytes |
| 本地 MD5 | `febe5e7c247969e95d1ee3432b682a43` |
| 本地 SHA-256 | `0989fc4eba18639d310468c3323be562efd79dd93d0d8b653c7b068b39457112` |
| Git blob | `ed78d1822085a9cf8683b52b8cc62d45431c1fd1` |
| 语法检查 | `node --check` PASS |
| 声明检查 | 全部为 `let`（30 处），无 `const`，无 `var` |
| 禁用语法检查 | 无箭头函数、模板字符串、可选链、展开；未 require `button.js` |
| 依赖 | 仅 `require("image.js")`（第 30 行） |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js` |
| 设备大小 / MD5 / SHA-256 | 14109 bytes / `febe5e7c247969e95d1ee3432b682a43` / `0989fc4eba18639d310468c3323be562efd79dd93d0d8b653c7b068b39457112` |
| 设备与本地哈希 | 一致（执行后仍一致） |
| ADB push | 1 次（仅探测脚本） |

### 2.3 原始 Helper（未改动）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

原始 Helper 的解析阈值是 `26`；**本阶段五组调用统一使用实际 `threshold=50`**，没有改变 threshold。

---

## 3. 解析、重建与五组实际参数

### 3.1 解析结果（日志 id 162，2027-01-01 12:15:56.595）

`parseOk=true`，`parseError=null`。

- `firstColor`：string `#55b335`
- `colors`：array length 8，值如下
- `region`：array length 4，`[240,870,240,110]`
- `threshold`：number `26`
- `meta`：`{format: "autojs"}`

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
  "meta": { "format": "autojs" }
}
```

### 3.2 重建结果（日志 id 163，12:15:56.596）

使用与 Phase 3.4.14 相同的逐点 `push([item[0], item[1], item[2]])` 以及四元素 region 重建；`rebuildOk=true`，`rebuildError=null`。

```json
{
  "rebuiltColors": [
    [2, -27, "#92dd48"],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
  ],
  "rebuiltRegion": [240, 870, 240, 110]
}
```

### 3.3 五组统一调用与完整实际参数

五组全部直接调用：

```javascript
imageTools.findMultiColors(
    img,
    firstColor,
    colors,
    {
        region: region,
        threshold: threshold
    }
);
```

其中所有组 `firstColor="#55b335"`（string）、`threshold=50`（number）。五组日志中的 `actualParams` 值完全相同（差异仅为对象来源，来源表见 3.4）：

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
  "optionsRegionLength": 4,
  "optionsRegionJson": "[240,870,240,110]",
  "optionsThreshold": 50,
  "optionsThresholdType": "number"
}
```

### 3.4 来源矩阵（每组相对 A 仅改变一个变量来源）

| 组别 | firstColor 来源 | colors 来源 | region 来源 | 改变的变量 |
|---|---|---|---|---|
| A | handwrittenLiteral | handwrittenLiteral | handwrittenLiteral | 无（基准组） |
| B | handwrittenLiteral | **parsed** | handwrittenLiteral | 仅 colors 来源 |
| C | handwrittenLiteral | handwrittenLiteral | **parsed** | 仅 region 来源 |
| D | handwrittenLiteral | **rebuilt** | handwrittenLiteral | 仅 colors 来源 |
| E | handwrittenLiteral | handwrittenLiteral | **rebuilt** | 仅 region 来源 |

---

## 4. 五组独立调用结果

### 4.1 汇总

| 编号 | 用途 | Image 读取 | Image 释放 | 状态 | caughtAt / 异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|
| **A** | 基准：字面量 colors + 字面量 region | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 166 / 12:15:56.620 |
| **B** | 单独隔离 parsed.colors | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `image.js.findMultiColors (B)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 169 / 12:15:56.641 |
| **C** | 单独隔离 parsed.region | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 172 / 12:15:56.661 |
| **D** | 单独隔离 rebuiltColors | 成功（独立 1 次） | 成功（独立 1 次） | **THREW** | `image.js.findMultiColors (D)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 175 / 12:15:56.679 |
| **E** | 单独隔离 rebuiltRegion | 成功（独立 1 次） | 成功（独立 1 次） | **RETURN_NULL** | 无异常 | id 178 / 12:15:56.703 |

五组全部 `imageReadOk=true`、`imageRecycleOk=true`；`readError=null`、`recycleError=null`。A/C/E 返回 `null`（`x=null,y=null`）；B/D 异常后无返回值。

### 4.2 B 组完整异常（parsed.colors + literalRegion）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:331
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:232 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:327
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- `caughtAt=image.js.findMultiColors (B)`
- 日志 id 168：`[P3415] CASE_EXCEPTION: caseId=B, caughtAt=image.js.findMultiColors (B), name=JavaException, message=java.lang.IllegalArgumentException: illegal color: #92dd48`

### 4.3 D 组完整异常（rebuiltColors + literalRegion）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:415
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:232 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js:411
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- `caughtAt=image.js.findMultiColors (D)`
- 日志 id 174：`[P3415] CASE_EXCEPTION: caseId=D, caughtAt=image.js.findMultiColors (D), name=JavaException, message=java.lang.IllegalArgumentException: illegal color: #92dd48`

### 4.4 A / C / E 无异常结果

- **A**：`RETURN_NULL`，无异常，Image 读取和释放成功；日志 id 166，12:15:56.620。
- **C**：`RETURN_NULL`，无异常，Image 读取和释放成功；日志 id 172，12:15:56.661；该组单独把 region 换成 `parsed.region`，未抛异常。
- **E**：`RETURN_NULL`，无异常，Image 读取和释放成功；日志 id 178，12:15:56.703；该组单独把 region 换成 `rebuiltRegion`，未抛异常。

---

## 5. 本轮能够证明与不能证明的结论

### 5.1 能够证明

1. 五组配置与任务书矩阵一致，且相对 A 每组只改变了一个指定变量来源；五组调用都直接经过 `imageTools.findMultiColors()`，没有调用 `button.js`。
2. 五组统一 `firstColor="#55b335"`（手写字面量 string）与 `threshold=50`；分组只改变 colors 或 region 的来源。
3. **B 组**单独使用 `parsed.colors`、保持 `literalRegion`，抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`（`__images__.js:444` → `image.js:194`）。
4. **C 组**单独使用 `parsed.region`、保持 `literalColors`，未抛异常，返回 `null`。
5. **D 组**单独使用 `rebuiltColors`、保持 `literalRegion`，抛出与 B 完全同源、同调用栈的异常；普通重建 `colors` 未改变异常结果。
6. **E 组**单独使用 `rebuiltRegion`、保持 `literalColors`，未抛异常，返回 `null`；普通重建 `region` 未触发异常。
7. 在本轮隔离范围内，异常随 **colors** 参数来源变化：A 的 literalColors 正常，B 的 parsed.colors 与 D 的 rebuiltColors 均抛出异常；A 的 literalRegion、C 的 parsed.region、E 的 rebuiltRegion 在 literalColors 下均 `RETURN_NULL`、无异常。下一步范围可缩小到 colors 数组及其内部元素/颜色字符串，而不是 region。
8. 五组各自独立读取并释放 Image 成功，唯一一次执行正常结束，无残留，未修改生产代码。

### 5.2 不能证明 / 尚未定位

- **不能区分 colors 内部最小触发点**：无法确定是外层 colors 数组构造、内层点数组构造、某一个/所有颜色字符串（含 `#92dd48`）、元素类型或内部表示、还是原生转换中的哪一项导致非法颜色。
- `RETURN_NULL` 只代表没有找到匹配点，不代表颜色参数正确；C/E 返回 null 不能推断 region 语义在所有情况下都无差异，只能说明本轮在 literalColors 下未抛异常。
- 不能据此给出生产修复方案；未修改 `image.js` / `button.js` / `main.js` / `auto.js`，未把颜色字符串转换为数字，未改变 Helper 或 threshold。
- D 与 B 异常结果相同只说明本轮普通重建 colors 未改变行为，不排除其他构造方式或逐元素处理会有不同表现。

---

## 6. 唯一一次设备执行与完整日志索引

### 6.1 执行摘要

- MCP 会话：`3b39dc26-0e57-4073-a43c-718f0f7aa911`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.15-colors-region-isolation.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`
- `executionId=8`、`scriptExecutionId=8`
- `name=phase-3.4.15-colors-region-isolation.js`
- `engine=rhino`
- `workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`
- `waited=true`，`waitMs=60000`
- `durationMs=268`
- `resultReported=false`
- `consoleCount=22`
- `consoleTruncated=false`
- 原始 SSE：**43987 bytes**
- 完整原始 SSE、解析响应、22 条带本地时间日志、PARSED、REBUILT、5 组 CASE JSON、前后引擎列表、设备哈希均保存于 `evidence/phase-3.4.15-colors-region.raw.json`；结构化摘要保存于 `evidence/phase-3.4.15-result.json`。

### 6.2 完整日志索引（22 条）

| id | 本地时间（+08:00） | 日志摘要 |
|---:|---|---|
| 160 | 12:15:56.571 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.15-colors-region-isolation.js]` |
| 161 | 12:15:56.577 | `[P3415] START` |
| 162 | 12:15:56.595 | `[P3415] PARSED: ...`（parseOk=true，完整解析 JSON 见 raw） |
| 163 | 12:15:56.596 | `[P3415] REBUILT: ...`（rebuildOk=true，重建数组见 raw） |
| 164 | 12:15:56.615 | `[IMAGE] 多点找色开始`（A） |
| 165 | 12:15:56.619 | `[IMAGE] 多点找色未找到`（A） |
| 166 | 12:15:56.620 | `[P3415] CASE: ...`（A：RETURN_NULL） |
| 167 | 12:15:56.639 | `[IMAGE] 多点找色开始`（B） |
| 168 | 12:15:56.640 | `[P3415] CASE_EXCEPTION: caseId=B ... name=JavaException, message=java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 169 | 12:15:56.641 | `[P3415] CASE: ...`（B：THREW） |
| 170 | 12:15:56.658 | `[IMAGE] 多点找色开始`（C） |
| 171 | 12:15:56.660 | `[IMAGE] 多点找色未找到`（C） |
| 172 | 12:15:56.661 | `[P3415] CASE: ...`（C：RETURN_NULL） |
| 173 | 12:15:56.678 | `[IMAGE] 多点找色开始`（D） |
| 174 | 12:15:56.678 | `[P3415] CASE_EXCEPTION: caseId=D ... name=JavaException, message=java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 175 | 12:15:56.679 | `[P3415] CASE: ...`（D：THREW） |
| 176 | 12:15:56.699 | `[IMAGE] 多点找色开始`（E） |
| 177 | 12:15:56.702 | `[IMAGE] 多点找色未找到`（E） |
| 178 | 12:15:56.703 | `[P3415] CASE: ...`（E：RETURN_NULL） |
| 179 | 12:15:56.703 | `[P3415] GROUP_COUNT: 5` |
| 180 | 12:15:56.703 | `[P3415] STATUS: ALL_GROUPS_DONE` |
| 181 | 12:15:56.704 | `[P3415] END` |

---

## 7. Image 生命周期与前后检查

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 | readError | recycleError |
|---|---:|---|---:|---|---|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| B | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| C | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| D | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| E | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` | null | null |
| **合计** | **5** | 全部成功 | **5** | 全部成功且每 Image 只释放一次 | — | — |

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
| 五组配置与矩阵一致 | **通过** | sources 与 actualParams 记录；A/B/C/D/E 全部按任务书矩阵构造 |
| 每组只改变一个指定变量来源 | **通过** | A 全 literal；B 仅 colors=parsed；C 仅 region=parsed；D 仅 colors=rebuilt；E 仅 region=rebuilt |
| 五组均有独立结果 | **通过** | 5 个 `[P3415] CASE`（id 166/169/172/175/178）；`GROUP_COUNT: 5`；A/C/E RETURN_NULL，B/D THREW |
| 五次 Image 读取和释放全部成功 | **通过** | 5 次 `images.read()`、5 次 `recycle()`，每组 read/recycle 均 true，无错误 |
| 原始日志、参数、异常栈完整 | **通过** | 原始 SSE 43987 bytes；22 条日志；每组 actualParams、错误 name/message/stack 均记录在 raw |
| 唯一一次设备执行正常结束 | **通过** | 唯一一次 `engines.run_file`（executionId=8，scriptExecutionId=8，finished，consoleTruncated=false，isError=false）；无重试 |
| 无残留 | **通过** | 执行后 `engines.list count=0` |
| 无输入、无生产代码修改 | **通过** | button/click/input/OCR/截图/auto.js/main.js 均 0；生产文件修改 0；仓库无 tracked diff |
| 两组 Compare 和四个交付文件齐全 | **通过** | 证据提交、报告提交已推送；四个新增文件见第 11 节 |

**BLOCKED 条件检查：** 原 PNG 存在且哈希一致；5 组 `images.read()` 均成功；5 组结果齐全；参数来源与矩阵一致；唯一一次执行正常结束；无残留；无未授权输入或系统修改；无生产代码修改。未触发 BLOCKED。

---

## 9. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=8，scriptExecutionId=8，finished；无重试） |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（成功） |
| `images.read()` | 5（每组独立 1 次） |
| `Image.recycle()` | 5（每组独立 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 5（A/B/C/D/E 各 1 次） |
| 原生 `images.findMultiColors` 调用 | 5（A/B/C/D/E 各进入 1 次；A/C/E 返回 null，B/D 抛异常） |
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

1. 本轮已把异常范围缩小到 **colors 参数**：单独使用 `parsed.colors` 或 `rebuiltColors`（保持其他 literal）均抛出 `illegal color: #92dd48`；单独使用 `parsed.region` 或 `rebuiltRegion`（保持 literalColors）均未抛异常，返回 `null`。
2. colors 内部最小触发点尚未隔离：外层数组构造、内层点数组、单个/全部颜色字符串（含 `#92dd48`）、元素类型或原生转换中的哪一项导致非法颜色，仍需 ChatGPT 审核后决定下一步最小隔离方案。
3. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未转换颜色字符串为数字，未修改 Helper 或 threshold 语义。
4. 未进行任何真实游戏点击或完整 `main.js` 运行；未打 ZIP；按要求本阶段完成后暂停。

---

## 11. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.15-colors-region-isolation.js` | 新增 | 五组单变量隔离探测脚本，直接调用 image.js |
| `evidence/phase-3.4.15-colors-region.raw.json` | 新增 | 完整原始 SSE（43987 bytes）、22 条带本地时间日志、PARSED、REBUILT、5 组 CASE、前后检查与设备哈希 |
| `evidence/phase-3.4.15-result.json` | 新增 | 结构化结果、五组矩阵与判读、Image 生命周期、操作计数、遗留问题 |
| `reports/phase-3.4.15-colors-region-isolation.md` | 新增 | 本报告 |

本阶段未修改任何生产文件；未打 ZIP。
