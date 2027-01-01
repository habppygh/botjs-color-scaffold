# Phase 3.4.12：多点找色异常——原始 8 点参数与包装调用路径对照探测报告

## 1. 结论摘要

**验证结果：PASS 条件满足（11 组独立结果完整；本阶段只读探测，未修改任何生产代码，最终裁定由 ChatGPT 审核）。**

- 在同一个 `images.read()` 取得的 `Image` 对象上，按任务书顺序完成 **11 组独立调用**：
  - **A**：原生 `images.findMultiColors()` 完整 8 点 → **RETURN_NULL**，无异常；
  - **B**：`image.js.findMultiColors()` 完整 8 点 → **RETURN_NULL**，无异常；
  - **C**：`button.js.find()` 原始 Helper 字符串 + `threshold: 50` 覆盖 → **THREW**，抛出与 Phase 3.4.8 相同的异常：`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`（在 `button.js.find` 层被捕获并包装为 `[BUTTON] 多点找色失败`）；
  - **D1–D8**：原生 `images.findMultiColors()` 每次只使用 1 个偏移点，分别测试 8 个颜色 → **8 组全部 RETURN_NULL**，均无异常。
- 本轮使用与 Phase 3.4.8 完全一致的原始 PNG、原始 Helper 字符串、8 个偏移点、`region: [240, 870, 240, 110]` 与 `threshold: 50` 覆盖，**成功复现了 Phase 3.4.8 的 `illegal color: #92dd48` 异常**。
- 对照结果：同一 Image、同一组 8 点数据下，A（直接原生完整 8 点）和 B（直接 `image.js` 包装完整 8 点）均正常返回 null，而 C（`button.js.find` 原始 Helper 完整路径）抛异常；D1–D8 单点原生调用全部返回 null。**异常集中在 `button.js.find` 路径**。
- 本阶段只完成对照探测与定位边界：尚未定位 `button.js.find` 路径内部具体是 `parseHelperFormat` 产物、参数类型/对象传递，还是原生调用对该组参数的何种差异导致异常；未修改 `image.js`、`button.js`、`main.js` 等生产代码，未把字符串颜色转数字，未宣称修复。
- 唯一一次 `engines.run_file()` 正常结束：`executionId=5`、`scriptExecutionId=5`、`status=finished`、`durationMs=1642`、`consoleCount=22`、`consoleTruncated=false`、`isError=false`。
- 执行前后 `engines.list` 均为 `count=0`；设备上的 Phase 3.4.8 PNG 哈希前后不变；`Image` 调用完成后正常 `recycle()`；无任何输入、截图、权限申请、OCR、游戏操作或系统设置修改；未打 ZIP。

---

## 2. 基线、设备与执行环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `3b800ea81c5ae6a30cbdb14c56b0a037a051b987` |
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| 无障碍/系统设置 | 未修改 |
| Bot.js 重启 | 未重启 |
| 原截图路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 原截图大小/SHA-256 | 615829 bytes / `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` |
| 仓库已有证据 | `evidence/phase-3.4.8-screen.png`，SHA-256 同为 `ec0d5ef9...458a1` |
| 执行前 PNG 校验 | 设备文件大小与 SHA-256 与 Phase 3.4.8 证据完全一致 |
| 执行后 PNG 校验 | 仍为 615829 bytes、SHA-256 `ec0d5ef9...458a1`，未被覆盖或修改 |

### 2.1 探测脚本与部署哈希

| 项目 | 值 |
|---|---|
| 文件 | `tests/phase-3.4.12-color-path-probe.js` |
| 本地大小 | 7687 bytes |
| 本地 MD5 | `df560127a6f685f5cb29917ce15050da` |
| 本地 SHA-256 | `47b67335b0d3a314531bd18c356f5209669c5011b7af7491c4378f38076b0871` |
| Git blob | `b2068eb7ec870737d3bc81d6f4478a3db278fff0` |
| 语法检查 | `node --check` 通过 |
| 变量声明检查 | 仅 `let`，无 `const` / `var` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.12-color-path-probe.js` |
| 设备大小/MD5/SHA-256 | 7687 bytes / `df560127a6f685f5cb29917ce15050da` / `47b67335b0d3a314531bd18c356f5209669c5011b7af7491c4378f38076b0871`，与本地一致 |

### 2.2 探测输入参数（与 Phase 3.4.8 / 任务书完全一致）

- 基准颜色：`#55b335`（字符串）
- 8 个偏移点（全部字符串颜色）：

```javascript
[
    [2, -27, "#92dd48"],
    [-87, -32, "#caf069"],
    [88, 22, "#8fcf48"],
    [-80, 36, "#127410"],
    [49, 0, "#51ab32"],
    [50, 72, "#89323a"],
    [-154, 35, "#bfb361"],
    [-112, -43, "#827542"]
]
```

- 原生 / `image.js` 探测 options：`{region: [240, 870, 240, 110], threshold: 50}`
- `button.js.find` 使用的原始 Helper 字符串（与 Phase 3.4.8 和 `main.js` 一致）：

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

- `button.js.find` 覆盖参数：`{threshold: 50}`
- 所有 11 组调用复用同一个 `images.read()` 得到的 `Image` 对象；全部调用结束后统一调用一次 `img.recycle()`（日志 `[P3412] IMAGE_RECYCLED`）。

---

## 3. 11 组独立调用结果

### 3.1 汇总表

| 编号 | 顺序 | 调用路径 | 参数要点 | firstColor 类型 | 偏移颜色类型 | 结果 | 异常/坐标 |
|---|---:|---|---|---|---|---|---|
| A | 1 | 原生 `images.findMultiColors()` | 完整 8 点；region `[240,870,240,110]`；threshold 50 | `string` | 8 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| B | 2 | `image.js.findMultiColors()` | 完整 8 点；region `[240,870,240,110]`；threshold 50 | `string` | 8 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| C | 3 | `button.js.find()` → `image.js.findMultiColors()` → 原生 | 原始 Helper 字符串；覆盖 threshold 50 | `string`（Helper 内） | 8 个 `string`（Helper 解析后） | **THREW** | `Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| D1 | 4 | 原生 `images.findMultiColors()` | 仅 `[2,-27,"#92dd48"]`；region 同上；threshold 50 | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D2 | 5 | 原生 `images.findMultiColors()` | 仅 `[-87,-32,"#caf069"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D3 | 6 | 原生 `images.findMultiColors()` | 仅 `[88,22,"#8fcf48"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D4 | 7 | 原生 `images.findMultiColors()` | 仅 `[-80,36,"#127410"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D5 | 8 | 原生 `images.findMultiColors()` | 仅 `[49,0,"#51ab32"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D6 | 9 | 原生 `images.findMultiColors()` | 仅 `[50,72,"#89323a"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D7 | 10 | 原生 `images.findMultiColors()` | 仅 `[-154,35,"#bfb361"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |
| D8 | 11 | 原生 `images.findMultiColors()` | 仅 `[-112,-43,"#827542"]` | `string` | 1 个 `string` | **RETURN_NULL** | 无异常、无坐标 |

**汇总计数：** 11 组独立调用；`RETURN_NULL=10`；`RETURN_POINT=0`；`THREW=1`（仅 C）；`found=0`。

### 3.2 各次结果记录时间

| 编号 | console id | 本地时间（+08:00） | 状态 |
|---|---:|---|---|
| A | 99 | 2027-01-01 12:01:05.681 | RETURN_NULL |
| B | 102 | 2027-01-01 12:01:05.741 | RETURN_NULL |
| C | 105 | 2027-01-01 12:01:05.919 | THREW |
| D1 | 106 | 2027-01-01 12:01:05.932 | RETURN_NULL |
| D2 | 107 | 2027-01-01 12:01:05.942 | RETURN_NULL |
| D3 | 108 | 2027-01-01 12:01:05.949 | RETURN_NULL |
| D4 | 109 | 2027-01-01 12:01:06.013 | RETURN_NULL |
| D5 | 110 | 2027-01-01 12:01:06.024 | RETURN_NULL |
| D6 | 111 | 2027-01-01 12:01:06.094 | RETURN_NULL |
| D7 | 112 | 2027-01-01 12:01:06.112 | RETURN_NULL |
| D8 | 113 | 2027-01-01 12:01:06.143 | RETURN_NULL |

每组完整输入参数、颜色类型、返回对象/异常对象均记录在 `evidence/phase-3.4.12-color-path.raw.json` 的 `casesParsed` 与 `evidence/phase-3.4.12-result.json` 的 `cases`。

### 3.3 C 路径异常完整信息

- 日志 id 103（12:01:05.851）：`[BUTTON] 原始 threshold: 26, 实际 threshold: 50`
- 日志 id 104（12:01:05.911）：`[IMAGE] 多点找色开始`
- 随后异常（日志 id 105，12:01:05.919，被 `button.js.find` 捕获并抛出）：

```text
Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
    at file:/storage/emulated/0/botjs/mcp/button.js:15 (makeError)
    at file:/storage/emulated/0/botjs/mcp/button.js:138 (findButton)
    at /storage/emulated/0/botjs/mcp/phase-3.4.12-color-path-probe.js:232
```

- 异常层：`caughtAt = "button.js.find"`；`button.js.find` 的 catch 将底层异常包装为 `[BUTTON] 多点找色失败: ...`。
- 与 Phase 3.4.8 的原始异常文本一致：`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`。

---

## 4. 三条路径对照与可支持的结论

### 4.1 对照结果

| 路径 | 调用方式 | 结果 |
|---|---|---|
| 原生完整 8 点（A） | `images.findMultiColors(img, "#55b335", 8点数组, {region, threshold:50})` | 返回 `null`，无异常 |
| `image.js` 包装完整 8 点（B） | `imageTools.findMultiColors(img, "#55b335", 8点数组, {region, threshold:50})` | 返回 `null`，无异常；日志 `[IMAGE] 多点找色开始`、`[IMAGE] 多点找色未找到` |
| `button.js.find` 原始 Helper（C） | `buttonTools.find(img, 原始Helper, {threshold:50})` | 抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`，被包装为 `[BUTTON] 多点找色失败` |
| 原生单点 D1–D8 | 每次只传 8 点之一 | 8 组全部返回 `null`，无异常 |

### 4.2 本轮能够支持的结论

1. 在完全相同的 Phase 3.4.8 PNG 和相同完整 8 点参数下，**直接原生调用 A 与直接 `image.js.findMultiColors` 调用 B 均正常返回 `null`，没有异常**。
2. 使用与 Phase 3.4.8 完全一致的原始 Helper 字符串 + `threshold: 50` 覆盖，经 `button.js.find` 调用时，**稳定复现了原异常**：`illegal color: #92dd48`；错误发生在 `button.js.find` 调用链中并被其 catch 包裹。
3. D1–D8 每次单独只传一个偏移点，**没有任何单个颜色单独调用即抛异常**；8 组均为 `RETURN_NULL`。
4. 因此，异常不能归因于“完整 8 点原生调用必然报错”，也不能归因于“某一个特定颜色单独调用必然报错”；**本轮异常集中在 `button.js.find` 原始 Helper 路径与直接调用路径的行为差异上**。

### 4.3 本轮不能支持的结论与原因边界

- 不能因为 A/B/D 返回 `null` 就认为这些颜色“正确”或“匹配成功”；本轮没有任何匹配点。
- 不能因为 D1–D8 单点正常就认为完整 8 点组合一定正常；C 已实际抛出异常。
- 不能据此把字符串颜色转换为数字；任务书明确禁止，且本轮未修改任何生产代码。
- **尚未定位** `button.js.find` 路径内部的具体触发机制：候选差异包括 `parseHelperFormat` 产出的配置值/类型、`button.js.find` 调用 `imageTools.findMultiColors` 时参数传递方式、或原生调用对 C 组参数的实际反应；本轮探测记录与日志不足以把范围缩小到其中某一项，也没有修改 `image.js`/`button.js` 来尝试修复。
- `button.js.find` 日志已确认解析出的 threshold 为 26、覆盖后为 50；C 的输入 Helper 字符串与 Phase 3.4.8 完全一致。异常包装文本不能代替内部隔离证据，因此本报告不进一步推断根因。

---

## 5. 唯一一次设备执行与原始响应

### 5.1 执行摘要

- MCP 会话：`758e3fc8-c4a2-4297-a743-4d06bd5d6232`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.12-color-path-probe.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`；`executionId=5`、`scriptExecutionId=5`、`name=phase-3.4.12-color-path-probe.js`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`、`status=finished`、`waited=true`、`waitMs=60000`、`durationMs=1642`、`resultReported=false`、`consoleCount=22`、`consoleTruncated=false`。
- **完整原始 SSE（37535 bytes）与解析后响应**保存于 `evidence/phase-3.4.12-color-path.raw.json` 的 `execution.rawSseResponse` 与 `execution.parsedResponse`；全部 22 条带本地时间的 console 日志保存于 `execution.consoleWithLocalTime`。

### 5.2 非 CASE 日志（完整控制台共 22 条：11 条 CASE 日志见第 3 节，以下为其余 11 条）

| id | 本地时间（+08:00） | 日志文本 |
|---:|---|---|
| 96 | 12:01:05.336 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.12-color-path-probe.js]` |
| 97 | 12:01:05.351 | `[P3412] START` |
| 98 | 12:01:05.610 | `[P3412] IMAGE_READ_OK: /storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 100 | 12:01:05.728 | `[IMAGE] 多点找色开始`（B 调用） |
| 101 | 12:01:05.734 | `[IMAGE] 多点找色未找到`（B 调用返回 null） |
| 103 | 12:01:05.851 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 50` |
| 104 | 12:01:05.911 | `[IMAGE] 多点找色开始`（C 调用） |
| 114 | 12:01:06.210 | `[P3412] IMAGE_RECYCLED` |
| 115 | 12:01:06.212 | `[P3412] TOTAL_CASES: 11` |
| 116 | 12:01:06.213 | `[P3412] STATUS: ALL_CASES_DONE` |
| 117 | 12:01:06.213 | `[P3412] END` |

完整 22 条日志及 11 组完整 CASE JSON 见 `evidence/phase-3.4.12-color-path.raw.json`。

---

## 6. 执行前后检查与残留

| 项目 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...458a1` | 615829 bytes；SHA-256 `ec0d5ef9...458a1`（未变） |
| 探测脚本设备哈希 | 与本地一致 | 与本地一致 |
| `auto.js` 设备哈希 | `aa4a65a8...22beb2` | `aa4a65a8...22beb2`（未变，本阶段未调用 auto.js） |

---

## 7. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| 11 组调用全部有独立结果 | **通过** | 11 个独立 `[P3412] CASE:` 记录；`TOTAL_CASES: 11`；A/B/C/D1–D8 全部有结果对象 |
| 能明确比较原生、`image.js`、`button.js` 三条路径 | **通过** | A 原生完整 8 点 RETURN_NULL；B image.js 完整 8 点 RETURN_NULL；C button.js 原始 Helper 抛原异常 |
| 能识别具体颜色是否导致异常，或证明本轮仍无法复现 | **通过（已复现原始异常并给出单点结果）** | D1–D8 单点均 RETURN_NULL，无单点抛异常；C 完整路径复现 `illegal color: #92dd48` |
| 只有一次设备执行 | **通过** | `engines.run_file=1`，executionId=5；无重试 |
| 无输入、无生产代码修改 | **通过** | 游戏/按钮/ADB 输入均为 0；生产文件修改为 0（仅新增测试和证据报告） |
| Image 正常释放 | **通过** | 唯一一次 `images.read()`；结束后 `img.recycle()` 一次，日志 `[P3412] IMAGE_RECYCLED` |

**BLOCKED 条件检查：** 原 PNG 存在且哈希一致；`images.read()` 成功；11 组均有独立结果；脚本正常结束；执行前后无残留；无未授权输入或系统修改。未触发 BLOCKED。

---

## 8. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=5，scriptExecutionId=5，finished） |
| 第二次 `engines.run_file` 尝试 | 0 |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `images.read()` | 1 |
| 探测分组调用 | 11（A、B、C、D1–D8） |
| 原生 `images.findMultiColors` 调用次数（含经包装/按钮路径） | 11 |
| `image.js.findMultiColors` 调用次数 | 2（B 直接 1 次；C 经 button.js 1 次） |
| `button.js.find` | 1（C） |
| `button.js.click` | 0 |
| `input.js` | 0 |
| `captureScreen()` / `requestScreenCapture()` | 0 / 0 |
| `auto.js` 调用 / `main.js` 运行 | 0 / 0 |
| 启动/切换/停止游戏 | 0 |
| OCR | 0 |
| ADB push 文件 | 1（仅探测脚本） |
| ADB 输入 | 0 |
| 修改系统设置/无障碍设置 | 0 / 0 |
| 重启 Bot.js | 0 |
| 修改生产代码/已有生产文件 | **0** |
| `Image.recycle()` | 1（正常） |
| 打包 ZIP | 否 |

---

## 9. 未完成事项 / 遗留问题

1. **根因尚未定位**：本轮已证明 C（`button.js.find` 原始 Helper 路径）可稳定复现原异常，而 A/B/D 不抛异常；但具体是 `parseHelperFormat` 输出差异、参数类型/对象传递，还是原生调用对该组参数的反应，尚未隔离。等待 ChatGPT 审核后决定下一步只读探测方案。
2. 本轮所有调用均未产生匹配点（10 个 null、1 个异常），不能据此确认任何颜色或按钮已恢复匹配。
3. 未修改任何生产代码（`image.js`/`button.js`/`main.js` 等均保持基线）；未进行真实游戏按钮点击或完整 `main.js`。
4. 未修改 Helper 参数或 threshold；未把字符串颜色转换为数字；未用 null 结果推断颜色正确。

---

## 10. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.12-color-path-probe.js` | 新增 | 11 组只读路径对照探测脚本 |
| `evidence/phase-3.4.12-color-path.raw.json` | 新增 | 完整原始 SSE、22 条带时间日志、11 组完整 CASE JSON、输入/部署/前后检查 |
| `evidence/phase-3.4.12-result.json` | 新增 | 结构化结果、路径对照、结论边界、操作计数、遗留问题 |
| `reports/phase-3.4.12-color-path-analysis.md` | 新增 | 本报告 |

本阶段未修改任何生产文件；未打 ZIP。
