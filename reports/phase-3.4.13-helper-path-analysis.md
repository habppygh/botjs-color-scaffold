# Phase 3.4.13：Helper 解析结果与 button.js 调用层隔离验证报告

## 1. 结论摘要

**验证结果：PASS 条件满足（A/B/C/D 四组独立结果完整；解析对象结构已完整记录；每组 Image 独立读取并正常释放；唯一一次设备执行完成且无残留；未修改任何生产代码；最终裁定由 ChatGPT 审核）。**

- `imageTools.parseHelperFormat(ENTER_GAME_HELPER)` 解析成功，解析结果已完整记录：`firstColor` 为 `string`，`colors` 为长度 8 的 `array`，每个偏移点为长度 3 的 `array`（`dx`/`dy` 为 `number`，颜色为 `string`），`region` 为 `[240,870,240,110]`（4 个 `number`），`threshold` 为 `26`（`number`），`meta` 为 `{format: "autojs"}`。
- 四组独立调用结果：
  - **A**：`image.js.findMultiColors()` 使用**手写字面量配置** → **RETURN_NULL**，无异常；
  - **B**：`image.js.findMultiColors()` 使用**解析后的配置对象** → **THREW** 原始 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`；异常在 `image.js:194` 调用原生 `images.findMultiColors` 处触发（原生栈 `__images__.js:444`）；该组**没有经过 `button.js`**；
  - **C**：`button.js.find()` 直接传入**解析后的配置对象**（不重新解析字符串）+ `threshold: 50` → **THREW** `Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`；
  - **D**：`button.js.find()` 传入**原始 Helper 字符串**（由 `button.js` 内部解析）+ `threshold: 50` → **THREW** 同样的包装异常。
- 结果组合 **A 正常、B 异常**，对应任务书判读表：**“解析结果与手写字面量存在影响调用的差异”**。B 在不经过 `button.js` 的情况下直接通过解析配置触发原始异常，说明 `button.js` 调用层不是触发异常所必需；异常可归因于解析产物在运行时进入 `image.js.findMultiColors → 原生 images.findMultiColors` 时与手写字面量产生了影响调用的差异。
- 本阶段仍未定位解析产物内部具体是哪一项隐藏运行时差异（例如 Rhino 对解析产物数组/元素的内部表示或构造方式）导致原生调用抛出异常；JSON 序列化和字段类型摘要相同不足以证明运行时对象完全相同。未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未把字符串颜色转数字，未宣称已修复。
- 执行摘要：`executionId=6`、`scriptExecutionId=6`、`status=finished`、`durationMs=1365`、`consoleCount=20`、`consoleTruncated=false`、`isError=false`。执行前后 `engines.list` 均为 `count=0`；原始 PNG 哈希前后不变；4 次 `images.read()` 对应 4 次 `recycle()` 均成功；无输入、截图、权限申请、OCR、游戏操作或系统设置修改；未打 ZIP。

---

## 2. 基线与执行环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `8d0aa74ba22d2bfb2d4a822b5a793b4b2b0ecb3d` |
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| 无障碍/系统设置 | 未修改 |
| Bot.js 重启 | 未重启 |
| 原截图路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 原截图大小/SHA-256 | 615829 bytes / `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` |
| 仓库已有证据 | `evidence/phase-3.4.8-screen.png`，SHA-256 同 `ec0d5ef9...458a1` |
| 执行前 PNG 校验 | 设备文件大小与 SHA-256 与 Phase 3.4.8 证据一致 |
| 执行后 PNG 校验 | 仍为 615829 bytes、SHA-256 `ec0d5ef9...458a1`，未覆盖、未修改 |

### 2.1 生产文件基线哈希（未修改）

| 文件 | 仓库 SHA-256 | 设备 SHA-256 | 是否修改 |
|---|---|---|---|
| `image.js` | `2e5c8899317a28ba91344b4b2691b72ebc4e30e54a81744d0bc6086f61d8213f` | 同仓库 | 否 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 同仓库 | 否 |
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 同仓库 | 否 |
| `main.js` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 未下发/未修改 | 否 |

### 2.2 探测脚本与部署哈希

| 项目 | 值 |
|---|---|
| 文件 | `tests/phase-3.4.13-helper-path-probe.js` |
| 本地大小 | 13764 bytes |
| 本地 MD5 | `0ca27992ba06a07b47a93126b0e68f74` |
| 本地 SHA-256 | `f6e57b010f8f0851f7e9d76c7870fef211e863698404e2407b972c7ec3a985d1` |
| Git blob | `0985d0106b9eec055dd9678c1c27127b9c9f9eb2` |
| 语法检查 | `node --check` 通过 |
| 变量声明检查 | 仅 `let`，无 `const` / `var` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js` |
| 设备大小/MD5/SHA-256 | 13764 bytes / `0ca27992ba06a07b47a93126b0e68f74` / `f6e57b010f8f0851f7e9d76c7870fef211e863698404e2407b972c7ec3a985d1`，与本地一致 |

### 2.3 原始 Helper 字符串（与任务书 / Phase 3.4.8 / Phase 3.4.12 完全一致）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

说明：所有 4 组调用统一使用实际 `threshold: 50`；原 Helper 内 `threshold:[26]` 未改动。B/C 使用解析配置时，以 `threshold: 50` 作为实际 options 覆盖解析得到的 26；D 由 `button.js.find` 内部解析原 Helper 后，使用 options `{threshold: 50}` 覆盖，日志 `[BUTTON] 原始 threshold: 26, 实际 threshold: 50` 已验证。

---

## 3. Helper 解析结果（完整字段、类型与值）

解析日志：console id 121，本地时间 `2027-01-01 12:05:24.616`；`parseOk=true`，`parseError=null`。

完整解析 JSON（从 `PARSED_HELPER` 日志原样记录）：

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

| 字段 | 类型 | 值/长度 | 元素类型与值 |
|---|---|---|---|
| `firstColor` | `string` | `#55b335` | — |
| `colors` | `array` | 长度 8 | 每项为长度 3 的 `array`；`dxType=number`、`dyType=number`、`colorType=string`；8 个值为 `[2,-27,"#92dd48"]`、`[-87,-32,"#caf069"]`、`[88,22,"#8fcf48"]`、`[-80,36,"#127410"]`、`[49,0,"#51ab32"]`、`[50,72,"#89323a"]`、`[-154,35,"#bfb361"]`、`[-112,-43,"#827542"]` |
| `region` | `array` | 长度 4；`itemTypes=["number","number","number","number"]` | `[240,870,240,110]` |
| `threshold` | `number` | `26` | 原 Helper 中的值；实际四组调用统一覆盖为 `50` |
| `meta` | `object` | `{"format":"autojs"}` | — |

- 解析结果 JSON 与第 2.3 节原始 Helper 中声明的字段语义一致；解析过程没有异常。
- 完整 `parsedHelper` 记录同时保存在 `evidence/phase-3.4.13-helper-path.raw.json` 与 `evidence/phase-3.4.13-result.json`。

---

## 4. A/B/C/D 四组独立调用结果

### 4.1 每组独立 Image 读取/释放与结果汇总

每组均独立执行 `images.read(inputPath)`，使用独立 Image 对象，独立 try/catch，结束后独立 `img.recycle()`。

| 编号 | 调用方式 | 实际传入参数 | Image 读取 | Image 释放 | 结果 | 捕获位置/异常摘要 | 日志 id / 本地时间（+08:00） |
|---|---|---|---|---|---|---|---|
| A | `image.js.findMultiColors` + 手写字面量配置 | `firstColor="#55b335"`（string）；`colors`=手写 8 点字面量数组；`options={region:[240,870,240,110], threshold:50}` | 成功（1 次读取） | 成功（1 次 recycle） | **RETURN_NULL** | 无异常 | id 124 / 12:05:24.709 |
| B | `image.js.findMultiColors` + 解析配置对象 | `firstColor=parsed.firstColor`（string）；`colors=parsed.colors`（8 点解析数组）；`options={region:parsed.region, threshold:50}`（覆盖解析 threshold 26） | 成功（1 次读取） | 成功（1 次 recycle） | **THREW** | `caughtAt=image.js.findMultiColors (B)`；`JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 127 / 12:05:24.799 |
| C | `button.js.find` + 解析配置对象 | 直接传入整个 `parsedConfig` 对象（`firstColor`、`colors`、`region`、`threshold:26`、`meta`）；`options={threshold:50}` | 成功（1 次读取） | 成功（1 次 recycle） | **THREW** | `caughtAt=button.js.find (C)`；`Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 131 / 12:05:24.879 |
| D | `button.js.find` + 原始 Helper 字符串 | `rawHelper=ENTER_GAME_HELPER`；`options={threshold:50}` | 成功（1 次读取） | 成功（1 次 recycle） | **THREW** | `caughtAt=button.js.find (D)`；`Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` | id 135 / 12:05:24.986 |

**汇总：** A=`RETURN_NULL`；B/C/D=`THREW`；四组全部 `imageReadOk=true`、`imageRecycleOk=true`；`IMAGE_READ_FAILED=0`；`RECYCLE_ERROR=0`。

### 4.2 完整异常信息及捕获位置

#### B 组（原始异常，未经 button.js 包装）

```text
JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:///android_asset/modules/__images__.js:444
	at file:/storage/emulated/0/botjs/mcp/image.js:194 (findMultiColors)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:333
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:220 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:329
```

- `name=JavaException`
- `message=java.lang.IllegalArgumentException: illegal color: #92dd48`
- 捕获位置：B 组调用 `imageTools.findMultiColors` 的 probe try/catch；异常实际由 `image.js:194` 调用原生 `images.findMultiColors` 触发（`__images__.js:444`）。
- 对应日志：id 126 `CASE_EXCEPTION: caseId=B, caughtAt=image.js.findMultiColors (B), error=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`；id 125 为 `[IMAGE] 多点找色开始`，没有 `多点找色未找到`。

#### C 组（解析配置对象传入 button.js.find）

```text
Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:/storage/emulated/0/botjs/mcp/button.js:15 (makeError)
	at file:/storage/emulated/0/botjs/mcp/button.js:138 (findButton)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:397
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:220 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:393
```

- 对应日志：id 128 `[BUTTON] 原始 threshold: 26, 实际 threshold: 50`；id 129 `[IMAGE] 多点找色开始`；id 130 `CASE_EXCEPTION: caseId=C, caughtAt=button.js.find (C), error=Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`。
- C 没有重新解析 Helper 字符串，直接传入 `parsedConfig` 对象。

#### D 组（原始 Helper 字符串传入 button.js.find）

```text
Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48
	at file:/storage/emulated/0/botjs/mcp/button.js:15 (makeError)
	at file:/storage/emulated/0/botjs/mcp/button.js:138 (findButton)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:453
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:220 (runGroup)
	at /storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js:449
```

- 对应日志：id 132 `[BUTTON] 原始 threshold: 26, 实际 threshold: 50`；id 133 `[IMAGE] 多点找色开始`；id 134 `CASE_EXCEPTION: caseId=D, caughtAt=button.js.find (D), error=Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`。

---

## 5. 本轮能够证明与不能证明的结论

### 5.1 判读表对应

| 本次结果 | 对应任务书判读表 | 判定 |
|---|---|---|
| A 正常、B 异常（C/D 亦异常） | 解析结果与手写字面量存在影响调用的差异 | **命中** |

### 5.2 能够证明

1. `parseHelperFormat` 可以成功解析原始 Helper，解析结果 JSON 完整、各字段类型清晰，表面值与手写字面量完全一致（`firstColor` string、8 个 `[number,number,string]` 偏移点、`region` 4 个 number、`threshold` number 26、`meta` object）。
2. **A 组**（手写字面量直接调用 `image.js.findMultiColors`）返回 `null`、无异常；**B 组**（解析配置直接调用同一个 `image.js.findMultiColors`，同样实际 `threshold: 50`）抛出原始 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`，异常在 `image.js:194` 调用原生 `images.findMultiColors` 处触发。
3. **B 组完全没有经过 `button.js`**；因此异常不需要经 `button.js` 调用层即可复现，不能把根因归结为 `button.js` 调用层本身。
4. **C 组**（解析配置对象直接传给 `button.js.find`，不重新解析字符串）与 **D 组**（原始 Helper 字符串由 `button.js` 内部解析）都抛出包装后的同源异常，与 B 的原始异常一致；这与 Phase 3.4.12 的 C 组结果一致。
5. 结合 A 正常与 B 异常，说明手写字面量配置与解析配置在进入 `image.js.findMultiColors → 原生 images.findMultiColors` 时存在影响调用的运行时差异；且异常的直接触发点是原生 `images.findMultiColors` 对解析配置的颜色参数抛出 `illegal color: #92dd48`。

### 5.3 不能证明 / 尚未定位

- 尚未定位解析配置内部具体哪一项运行时差异导致原生调用失败：JSON 序列化和字段类型检查显示二者语义一致，但解析产物数组/元素的内部构造方式、Rhino 运行时对象表示、或其他隐藏属性差异尚未被本阶段隔离验证。
- 不能据此确定最小修复方案，不能据此把字符串颜色转换为数字；本阶段未修改 `image.js` 或 `button.js`。
- `RETURN_NULL` 只表示没有找到匹配点，不代表任何颜色正确；本轮 A 返回 `null`，B/C/D 抛异常，没有任何匹配点。
- 本阶段未进行任何真实游戏点击或 `main.js` 运行。

---

## 6. 唯一一次设备执行与完整日志索引

### 6.1 执行摘要

- MCP 会话：`ba9843ab-467d-4669-a32b-e98a8baa6072`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.13-helper-path-probe.js","timeoutMs":60000}`
- 响应：HTTP 200；`isError=false`；`executionId=6`、`scriptExecutionId=6`、`name=phase-3.4.13-helper-path-probe.js`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`、`status=finished`、`waited=true`、`waitMs=60000`、`durationMs=1365`、`resultReported=false`、`consoleCount=20`、`consoleTruncated=false`。
- **完整原始 SSE（44247 bytes）与解析响应**保存于 `evidence/phase-3.4.13-helper-path.raw.json` 的 `execution.rawSseResponse` 与 `execution.parsedResponse`；全部 20 条带本地时间的 console 日志保存于 `execution.consoleWithLocalTime`。
- 完整 `PARSED_HELPER` 与 4 组完整 `CASE` JSON 见 raw 文件的 `parsedHelper` 与 `groupsParsed`。

### 6.2 日志索引（完整 20 条：以下为非 CASE 日志，CASE 日志见第 4 节）

| id | 本地时间（+08:00） | 日志文本 |
|---:|---|---|
| 119 | 12:05:24.423 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.13-helper-path-probe.js]` |
| 120 | 12:05:24.453 | `[P3413] START` |
| 121 | 12:05:24.616 | `[P3413] PARSED_HELPER: {...}`（完整解析结果 JSON 与字段类型见第 3 节及 raw 文件） |
| 122 | 12:05:24.689 | `[IMAGE] 多点找色开始`（A） |
| 123 | 12:05:24.704 | `[IMAGE] 多点找色未找到`（A） |
| 125 | 12:05:24.778 | `[IMAGE] 多点找色开始`（B） |
| 126 | 12:05:24.783 | `[P3413] CASE_EXCEPTION: caseId=B, caughtAt=image.js.findMultiColors (B), error=JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 128 | 12:05:24.867 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 50`（C） |
| 129 | 12:05:24.869 | `[IMAGE] 多点找色开始`（C） |
| 130 | 12:05:24.873 | `[P3413] CASE_EXCEPTION: caseId=C, caughtAt=button.js.find (C), error=Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 132 | 12:05:24.978 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 50`（D） |
| 133 | 12:05:24.982 | `[IMAGE] 多点找色开始`（D） |
| 134 | 12:05:24.985 | `[P3413] CASE_EXCEPTION: caseId=D, caughtAt=button.js.find (D), error=Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 136 | 12:05:24.988 | `[P3413] GROUP_COUNT: 4` |
| 137 | 12:05:24.989 | `[P3413] STATUS: ALL_GROUPS_DONE` |
| 138 | 12:05:24.990 | `[P3413] END` |

（另 4 条为 CASE 日志 id 124、127、131、135，分别见第 4 节 A/B/C/D 结果记录。）

---

## 7. 执行前后检查与 Image 生命周期

| 项目 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...458a1` | 615829 bytes；SHA-256 `ec0d5ef9...458a1`（未变） |
| 探测脚本设备哈希 | 与本地一致 | 与本地一致 |
| `image.js` / `button.js` / `auto.js` 设备哈希 | 与仓库基线一致 | 未变，与仓库基线一致 |

### 7.1 每组 Image 读取/释放

| 组 | `images.read()` 次数 | 读取结果 | `recycle()` 次数 | 释放结果 |
|---|---:|---|---:|---|
| A | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` |
| B | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` |
| C | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` |
| D | 1 | `imageReadOk=true` | 1 | `imageRecycleOk=true` |
| 合计 | **4** | 全部成功 | **4** | 全部成功，无 `readError`/`recycleError` |

---

## 8. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| A/B/C/D 四组均有独立结果 | **通过** | 4 个独立 `[P3413] CASE:` 记录（id 124、127、131、135）；A RETURN_NULL；B/C/D THREW；`GROUP_COUNT: 4` |
| 解析对象记录完整 | **通过** | id 121 `PARSED_HELPER` 完整 JSON、字段类型、数组长度、8 个偏移点类型与值；`parseOk=true`、`parseError=null` |
| 能根据结果缩小异常边界，或明确记录仍无法定位 | **通过** | 命中“A 正常、B 异常 → 解析结果与手写字面量存在影响调用的差异”；B 不经 button.js 直接触发原始异常；未定位的运行时内部差异已明确记录 |
| 每组 Image 正常释放 | **通过** | 4 次 `images.read()` 对应 4 次 `recycle()`，每组 `imageReadOk=true`、`imageRecycleOk=true`，无错误 |
| 唯一一次设备执行正常完成 | **通过** | `engines.run_file=1`（executionId=6，finished）；无重试 |
| 无残留执行 | **通过** | 执行后 `engines.list count=0` |
| 无输入、无生产代码修改 | **通过** | 游戏/按钮/ADB 输入为 0；生产文件修改为 0；`image.js`/`button.js` 设备与仓库基线哈希一致 |

**BLOCKED 条件检查：** 原 PNG 存在且哈希一致；每组 `images.read()` 均成功；4 组结果齐全；唯一一次执行正常结束；无残留、无未授权输入、无系统设置或生产代码修改。未触发 BLOCKED。

---

## 9. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=6，scriptExecutionId=6，finished） |
| 第二次 `engines.run_file` 尝试 | 0 |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `parseHelperFormat` | 1（解析成功） |
| `images.read()` | 4（每组各 1 次，独立 Image） |
| `Image.recycle()` | 4（每组各 1 次，全部成功） |
| `image.js.findMultiColors` 调用 | 2（A、B） |
| `button.js.find` 调用 | 2（C、D） |
| 原生 `images.findMultiColors` 调用次数 | 4（A、B、C、D 各进入 1 次原生调用） |
| `button.js.click` / `input.js` | 0 / 0 |
| `captureScreen()` / `requestScreenCapture()` | 0 / 0 |
| `auto.js` / `main.js` | 0 / 0 |
| 游戏启动/切换/停止 | 0 |
| OCR | 0 |
| ADB push 文件 | 1（仅探测脚本） |
| ADB 输入 | 0 |
| 修改系统设置/无障碍设置 | 0 / 0 |
| 重启 Bot.js | 0 |
| 修改生产代码/已有生产文件 | **0** |
| 打包 ZIP | 否 |

---

## 10. 未完成事项 / 遗留问题

1. 解析配置对象与手写字面量之间的具体运行时内部差异尚未定位（例如 Rhino 对 `parseHelperFormat` 返回的嵌套数组/元素的内部表示、数组构造方式等）；本轮已把异常边界缩小到“解析配置直接进入 `image.js.findMultiColors` 即触发，无需 button.js 调用层”，具体到可修复方案仍需 ChatGPT 审核后决定下一步。
2. 本阶段未修改 `image.js`、`button.js`、`auto.js`、`main.js`，未把字符串颜色转数字，未修改 Helper 或 threshold 语义。
3. 未进行任何真实游戏按钮点击或完整 `main.js` 运行；A 返回 null 不代表颜色匹配成功，本轮无匹配点。

---

## 11. 新增交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `tests/phase-3.4.13-helper-path-probe.js` | 新增 | 先解析 Helper，再 A/B/C/D 四组独立 Image 隔离验证脚本 |
| `evidence/phase-3.4.13-helper-path.raw.json` | 新增 | 完整原始 SSE（44247 bytes）、20 条带本地时间日志、完整解析结果、4 组 CASE JSON、前后检查与设备哈希 |
| `evidence/phase-3.4.13-result.json` | 新增 | 结构化结果、解析结构、四组对照、边界判定、Image 生命周期、操作计数、遗留问题 |
| `reports/phase-3.4.13-helper-path-analysis.md` | 新增 | 本报告 |

本阶段未修改任何生产文件；未打 ZIP。
