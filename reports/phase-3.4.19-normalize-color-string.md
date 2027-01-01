# Phase 3.4.19：normalizeHexColor 字符串返回值规范化与真实解析调用验证报告

## 1. 结论摘要

**本阶段生产修改与设备真实路径验证通过；当前维护的离线测试套件全部通过。历史 `tests/phase-3.1-offline-test.js` 在修改前基线即为 `10 PASS / 13 FAIL`，修改后完全一致，本阶段未改动该历史文件。**

### 1.1 唯一生产代码修改（image.js 仅一行）

修改位置：`image.js` 的 `normalizeHexColor()` 最后一行；全仓库生产代码仅此一行修改。

```diff
-    return "#" + text.toLowerCase();
+    return String("#" + text.toLowerCase());
```

- 未修改 `button.js`、`main.js`、`auto.js`、`input.js`、`ocr.js`、`app.js`。
- 未修改 Helper、颜色值、颜色点、region、threshold。
- 未将颜色转换为数字，未增加模块或抽象层。
- 额外仅在现有离线测试 `tests/phase-2.5-named-point-color.js` 中补充最小回归断言（非生产代码，详见第 3 节）。

### 1.2 离线验证摘要

| 离线测试文件 | 修改前（基线） | 修改后 | 说明 |
|---|---|---|---|
| `tests/phase-2.5-named-point-color.js` | 102 PASS / 0 FAIL | **108 PASS / 0 FAIL** | 新增 6 个格式 1 / 格式 2 颜色完整回归断言 |
| `tests/phase-3.3-offline-test.js` | 25 PASS / 0 FAIL | **25 PASS / 0 FAIL** | 既有完整业务链离线测试 |
| `tests/phase-3.4.1-offline-test.js` | 13 PASS / 0 FAIL | **13 PASS / 0 FAIL** | 既有相对依赖路径测试 |
| **当前维护套件合计** | **140 PASS / 0 FAIL** | **146 PASS / 0 FAIL** | 全部通过 |
| `tests/phase-3.1-offline-test.js`（历史遗留） | 10 PASS / 13 FAIL | 10 PASS / 13 FAIL（exit 1） | **基线已失败的既有问题，修改前后完全一致，非本阶段引入**（详见 3.4） |

Node 版本 `v22.23.2`；Node.js 仅用于本地离线测试，Bot.js 生产与设备路径仍只走第一代 Rhino API。

### 1.3 设备验证摘要

只执行 **唯一一次** `engines.run_file`：`executionId=12`、`scriptExecutionId=12`、`status=finished`、`durationMs=1083`、`consoleCount=13`、`consoleTruncated=false`、`isError=false`；原始 SSE **27322 bytes**。

设备探测脚本只做真实生产路径调用：

```javascript
let buttonTools = require("button.js");
buttonTools.find(img, ENTER_GAME_HELPER);
```

- 使用原始 Helper（未改任何字符）；由 `button.find()` 自行调用 `resolveConfig()` → `imageTools.parseHelperFormat()` → 生产 `image.js.findMultiColors()` → 原生 `images.findMultiColors()`。
- 探测脚本**没有**直接调用 `imageTools.findMultiColors()`；**没有**对任何颜色执行 `String()`、`substring()` 或其他转换；**没有**调用 `button.click()` / `input.js` / OCR。
- 设备日志顺序：`[BUTTON] 原始 threshold: 26, 实际 threshold: 26`（id 274）→ `[IMAGE] 多点找色开始`（id 275）→ `[IMAGE] 多点找色未找到`（id 276）；**全程无 `illegal color`、无异常、无 FIND_EXCEPTION**。
- `button.find(img, HELPER)` **完整返回**：

```json
{"found":false,"clicked":false,"x":null,"y":null,"point":null}
```

- 状态 `[P3419] STATUS: BUTTON_NOT_FOUND`。任务书允许 `found:false` 或 `found:true`（即使 true 也不点击）；本次 `found=false` 仅说明该历史截图上未匹配到按钮，**不代表已成功识别真实登录按钮，更不代表可以点击**。
- 解析结果：`firstColor="#55b335"`（string，length 7）；8 个颜色点结构、颜色值、小写、长度全部正确；`region=[240,870,240,110]`；`threshold=26`。
- Image：`images.read()` 成功 1 次，`recycle()` 成功 1 次；无读取或释放错误。
- 原图 PNG 前后大小 615829 bytes、SHA-256 `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` 未变；只读、未覆盖、未重新截图。
- 执行前后 `engines.list` 均 `count=0`，无残留执行。
- 全部生产文件设备哈希与仓库修改后哈希一致；只有 `image.js` 的变化为允许的一行包装。
- 未点击、未 OCR、未截图或授权、未启动/切换/停止游戏、未 ADB 输入、未改系统/无障碍设置、未重启 Bot.js、未打 ZIP。

---

## 2. 基线与环境

| 项目 | 值 |
|---|---|
| 仓库 | `habppygh/botjs-color-scaffold`，分支 `main` |
| 基线 HEAD | `ced58fbfc35c642842bf85ccb3a78de8f473428a` |
| 阶段 | Phase 3.4.19 |
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| ADB 序列号 | `127.0.0.1:16384` |
| 输入截图 | `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 输入截图大小 / SHA-256 | 615829 bytes / `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` |
| 设备执行时间（+08:00） | 2027-01-01 12:35:55.832 – 12:35:56.085 |
| MCP 会话 | `a395e0fb-1a7c-4a75-a2d8-863932f1aa61` |

---

## 3. 离线验证

### 3.1 运行方式

在 `D:\botjs\rhino` 使用现有 Node 离线测试入口直接执行：

```text
node tests/phase-2.5-named-point-color.js
node tests/phase-3.1-offline-test.js
node tests/phase-3.3-offline-test.js
node tests/phase-3.4.1-offline-test.js
```

每项在修改前与修改后各执行一次，执行输出与退出码保存于 raw JSON 的 `offlineTests.runs`。未创建新测试框架，未新增测试文件。

### 3.2 现有离线测试文件最小补充

允许范围：“如果需要补充测试，只能在现有测试文件中增加最小用例，不得建立新的测试框架。”本阶段选择已有且加载真实 `image.js` 的 `tests/phase-2.5-named-point-color.js`，仅新增：

- 1 个局部辅助函数 `isNormalizedColorPointArray(colors)`，检查 `colors` 每项为长度 3 的数组、dx/dy 为 number、颜色为 string、长度 7、以 `#` 开头且全为小写。
- 6 个 `check(...)` 断言：
  1. 格式 1 完整 `colors` 值与顺序不变：`[[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]]`
  2. 格式 1 颜色点结构与颜色类型/小写/长度正确
  3. 格式 1 `firstColor` 类型/长度/小写/前缀正确
  4. 格式 2 完整 `colors` 值与顺序不变：同上
  5. 格式 2 颜色点结构与颜色类型/小写/长度正确
  6. 格式 2 `firstColor` 类型/长度/小写/前缀正确

该文件原有格式 1/格式 2 的 `firstColor`、点数、`region`、`threshold`、`meta` 检查继续保留并通过；补充后由 102 项增加到 108 项。断言验证的是**解析结果内容与类型不变**，不声称能模拟 Rhino 原生层内部字符串表示。

### 3.3 当前维护离线套件结果

| 套件 | 修改前 | 修改后 | 结论 |
|---|---|---|---|
| `phase-2.5-named-point-color.js` | 102 PASS / 0 FAIL（exit 0） | 108 PASS / 0 FAIL（exit 0） | 通过；新增 6 项格式 1/2 回归均通过 |
| `phase-3.3-offline-test.js` | 25 PASS / 0 FAIL（exit 0） | 25 PASS / 0 FAIL（exit 0） | 通过 |
| `phase-3.4.1-offline-test.js` | 13 PASS / 0 FAIL（exit 0） | 13 PASS / 0 FAIL（exit 0） | 通过 |
| **合计** | **140 PASS / 0 FAIL** | **146 PASS / 0 FAIL** | **全部通过** |

格式 1 与格式 2 完整解析结果：

```json
{
  "firstColor": "#0059c7",
  "colors": [[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]],
  "region": [399,859,185,142],
  "threshold": 26
}
```

- 格式 1 `meta.format="dm"`、`meta.source="dm/449/909"`、`meta.extra="1"` 不变；
- 格式 2 `meta.format="autojs"` 不变；
- 三个颜色点均为 length 3 数组，dx/dy 为 number，颜色为 string、length 7、小写 `#rrggbb`；
- `region`、`threshold` 值与类型不变。

### 3.4 历史 `tests/phase-3.1-offline-test.js` 基线失败说明（重要、如实记录）

该文件修改前（**基线 `ced58fb`，尚未改 `image.js`**）执行结果即为 `10 PASS / 13 FAIL`、退出码 1；修改后结果完全相同 `10 PASS / 13 FAIL`、退出码 1。具体原因均由历史阶段变更造成，不是本阶段引入：

1. **11 个 B 测试失败（B01、B02、B05–B13）**：该文件最后修改于 Phase 3.1；当时 `button.js` 还使用 bare `require("image.js")` / `require("input.js")`，其 `createRuntime().localRequire` 只接受 bare 名 `"image.js"` 等。Phase 3.4.1 已将生产 `button.js` 改为显式相对路径 `require("./image.js")`、`require("./input.js")`，但未同步该旧测试的 `localRequire`，因此抛出 `Unexpected require in offline test: ./image.js`。B03/B04（直接解析格式 2）仍通过。
2. **2 个 O 测试失败（O08、O09）**：两个测试仍断言 Phase 3.3 之前的旧 OCR 骨架“返回结构尚未核实，暂不可用”；Phase 3.3 已按设备实测将 `ocr.js.detect()` 改为原样返回 MLKitOCR 原生数组（并由 `tests/phase-3.3-offline-test.js` 覆盖），旧测试的期望已过期，实际抛出 `[OCR] MLKitOCR 返回值不是数组（实际类型: undefined）`。
3. 本阶段**未修改** `tests/phase-3.1-offline-test.js`。套件 `phase-2.5`、`phase-3.3`、`phase-3.4.1` 均为 0 FAIL；历史 `phase-3.1` 保持基线状态。该历史失败是否需要后续清理，请架构师审核裁定。

---

## 4. 生产修改与哈希

### 4.1 唯一生产差异

```diff
diff --git a/image.js b/image.js
@@ -64,7 +64,7 @@ function normalizeHexColor(color, fieldName) {
         throw new Error("[IMAGE] " + fieldName + " 必须是合法的六位 RGB 颜色");
     }
 
-    return "#" + text.toLowerCase();
+    return String("#" + text.toLowerCase());
 }
```

- `image.js` 修改后：15484 bytes，MD5 `63bfa7379e5d01eaf95936ae3d67cd98`，SHA-256 `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146`。
- `tests/phase-2.5-named-point-color.js` 修改后：18257 bytes，MD5 `d1f6c6dce0b3d7d6c338ecda2bd18c30`，SHA-256 `9753245fb6d1286e25f8c5e7c72c623825f1ebe1f4a1121513ce538e7a61a0bc`（非生产文件，仅新增上述断言）。
- `git diff --numstat`：`image.js` 1 行新增 / 1 行删除；`tests/phase-2.5-named-point-color.js` 33 行新增 / 0 行删除（辅助函数 + 6 条断言 + 空行）。
- 其余生产文件 tracked diff 为 0。

### 4.2 生产文件设备执行前后哈希对照

| 文件 | 设备执行前 SHA-256（基线） | 设备执行后 SHA-256 | 仓库修改后 SHA-256 | 设备与仓库一致 | 本阶段生产修改 |
|---|---|---|---|---|---|
| `image.js` | `2e5c8899317a28ba91344b4b2691b72ebc4e30e54a81744d0bc6086f61d8213f` | `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146` | 同设备执行后 | **是** | **是（唯一一行）** |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 同前 | 同前 | 是 | 否 |
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 同前 | 同前 | 是 | 否 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 同前 | 同前 | 是 | 否 |
| `main.js` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 同前 | 同前 | 是 | 否 |
| `ocr.js` | `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9` | 同前 | 同前 | 是 | 否 |
| `app.js` | `185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099` | 同前 | 同前 | 是 | 否 |

部署仅 ADB push 2 个文件：修改后的 `image.js`（本地/设备 SHA-256 `496716...`、15484 bytes）与探测脚本 `tests/phase-3.4.19-normalize-color-string.js`（设备 SHA-256 `338abc...`、6525 bytes，MD5 `9c813e3f7d4ea569f53ea284957f9801`）。其余生产文件未推送、未修改，前后哈希一致。

---

## 5. 探测脚本

| 项目 | 值 |
|---|---|
| 本地路径 | `tests/phase-3.4.19-normalize-color-string.js` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.19-normalize-color-string.js` |
| 大小 | 6525 bytes |
| MD5 | `9c813e3f7d4ea569f53ea284957f9801` |
| SHA-256 | `338abc9021eaf5c4d65a5f7d4349d406ed1037d2d9848cc1e87e84a3b4ae4003` |
| Git blob | `6c7c2c014c8c8e29687aefebc681704cbdc45f0f` |
| 语法检查 | `node --check` PASS |
| 声明/语法 | 22 个 `let`；0 `const`；0 `var`；无箭头函数；无模板字符串 |
| 本地与设备哈希 | 一致（push 后及执行后均一致） |

脚本结构：

1. 打印原始 Helper 原文 `[P3419] HELPER: ...`；
2. 只读调用生产 `imageTools.parseHelperFormat(ENTER_GAME_HELPER)` 用于记录解析字段证据（该解析结果**不**传给任何找色 API）；
3. `images.read(inputPath)` 读取原图一次；
4. **仅调用一次 `buttonTools.find(img, ENTER_GAME_HELPER)`**，不传 options；由 `button.js` 自行解析 Helper、校验配置并调用 `imageTools.findMultiColors`；捕获任何异常并完整记录；
5. `img.recycle()` 释放一次；
6. 输出解析摘要、Image 生命周期、完整 find 返回或异常栈、最终状态。

没有直接调用 `imageTools.findMultiColors()`，没有对颜色执行任何转换。

---

## 6. 设备解析与真实路径结果

### 6.1 原始 Helper 原文（日志 id 271，12:35:55.929）

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

与任务书/历史基线一致，未改动；探测脚本记录 `helperLogMatchesExpected=true`。

### 6.2 解析结果（日志 id 272，12:35:55.947）

- `parseOk=true`；`firstColor="#55b335"`，`firstColorType="string"`，`firstColorLength=7`。
- `colorsIsArray=true`，`colorsLength=8`。
- `region=[240,870,240,110]`；`threshold=26`。
- `colorsJson` 原文：

```json
[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]
```

| 索引 | dx (type) | dy (type) | color | color type | length | point JSON |
|---:|---|---|---|---|---|---|
| 0 | 2 (number) | -27 (number) | `#92dd48` | string | 7 | `[2,-27,"#92dd48"]` |
| 1 | -87 (number) | -32 (number) | `#caf069` | string | 7 | `[-87,-32,"#caf069"]` |
| 2 | 88 (number) | 22 (number) | `#8fcf48` | string | 7 | `[88,22,"#8fcf48"]` |
| 3 | -80 (number) | 36 (number) | `#127410` | string | 7 | `[-80,36,"#127410"]` |
| 4 | 49 (number) | 0 (number) | `#51ab32` | string | 7 | `[49,0,"#51ab32"]` |
| 5 | 50 (number) | 72 (number) | `#89323a` | string | 7 | `[50,72,"#89323a"]` |
| 6 | -154 (number) | 35 (number) | `#bfb361` | string | 7 | `[-154,35,"#bfb361"]` |
| 7 | -112 (number) | -43 (number) | `#827542` | string | 7 | `[-112,-43,"#827542"]` |

每项 `isArray=true`、`length=3`，结构 `[number, number, string]`；全部颜色小写、`#` 前缀、长度 7，值与历史完全一致。`parsedOk=true`。

### 6.3 Image 生命周期与 button.find 真实路径

| 日志 id | 本地时间（+08:00） | 日志 / 证据 |
|---:|---|---|
| 273 | 12:35:56.043 | `[P3419] IMAGE_READ: {"path":"/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png","imageReadOk":true,"imageNull":false,"imageReadError":null}` |
| 274 | 12:35:56.058 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 26` |
| 275 | 12:35:56.061 | `[IMAGE] 多点找色开始` |
| 276 | 12:35:56.072 | `[IMAGE] 多点找色未找到` |
| 277 | 12:35:56.074 | `[P3419] FIND_RESULT: {"found":false,"clicked":false,"x":null,"y":null,"pointIsNull":true,"pointType":null,"pointX":null,"pointY":null,"resultKeys":["found","clicked","x","y","point"],"rawJson":"{\"found\":false,\"clicked\":false,\"x\":null,\"y\":null,\"point\":null}"}` |
| 278 | 12:35:56.077 | `[P3419] IMAGE_RECYCLE: {"imageRecycleOk":true,"imageRecycleError":null}` |
| 279 | 12:35:56.084 | `[P3419] SUMMARY: ...`（完整解析、find 结果、clicked=false、status=BUTTON_NOT_FOUND） |
| 280 | 12:35:56.085 | `[P3419] STATUS: BUTTON_NOT_FOUND` |
| 281 | 12:35:56.085 | `[P3419] END` |

- **button.find 完整返回**：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；`clicked=false` 严格等于 false（未点击）。
- **异常**：`findError=null`；控制台无 `FIND_EXCEPTION`、无 `illegal color`、无 `JavaException`；`consoleHasIllegalColor=false`、`consoleHasFindException=false`。
- **路径证据**：脚本唯一找色入口为 `buttonTools.find(img, ENTER_GAME_HELPER)`；日志同时出现 `[BUTTON] 原始 threshold: 26, 实际 threshold: 26`、`[IMAGE] 多点找色开始`、`[IMAGE] 多点找色未找到`，表明经过 `button.find → resolveConfig/parseHelperFormat → image.js.findMultiColors → 原生 images.findMultiColors`。探测脚本未直接调用 `imageTools.findMultiColors`。
- **Image 生命周期**：读取成功 1 次，释放成功 1 次；`imageReadError=null`、`imageRecycleError=null`；`imageRecycleOk=true`。
- **结果状态**：`BUTTON_NOT_FOUND` 属于任务书允许的 `found:false` 正常返回；本阶段重点“不再出现 illegal color”已满足。

### 6.4 完整执行日志索引（13 条）

| id | 本地时间（+08:00） | 摘要 |
|---:|---|---|
| 269 | 12:35:55.832 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.19-normalize-color-string.js]` |
| 270 | 12:35:55.848 | `[P3419] START` |
| 271 | 12:35:55.929 | `[P3419] HELPER: ...`（原始 Helper 原文） |
| 272 | 12:35:55.947 | `[P3419] PARSED: ...`（parseOk=true） |
| 273 | 12:35:56.043 | `[P3419] IMAGE_READ: ...`（imageReadOk=true） |
| 274 | 12:35:56.058 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 26` |
| 275 | 12:35:56.061 | `[IMAGE] 多点找色开始` |
| 276 | 12:35:56.072 | `[IMAGE] 多点找色未找到` |
| 277 | 12:35:56.074 | `[P3419] FIND_RESULT: ...`（found=false, clicked=false） |
| 278 | 12:35:56.077 | `[P3419] IMAGE_RECYCLE: ...`（imageRecycleOk=true） |
| 279 | 12:35:56.084 | `[P3419] SUMMARY: ...` |
| 280 | 12:35:56.085 | `[P3419] STATUS: BUTTON_NOT_FOUND` |
| 281 | 12:35:56.085 | `[P3419] END` |

---

## 7. 执行与前后检查

### 7.1 唯一一次 run_file

- MCP 会话：`a395e0fb-1a7c-4a75-a2d8-863932f1aa61`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.19-normalize-color-string.js","timeoutMs":60000}`
- HTTP 200；`isError=false`
- `executionId=12`、`scriptExecutionId=12`
- `name=phase-3.4.19-normalize-color-string.js`
- `engine=rhino`，`workingDirectory=/storage/emulated/0/botjs/mcp`
- `status=finished`，`waited=true`，`waitMs=60000`，`durationMs=1083`，`resultReported=false`
- `consoleCount=13`，`consoleTruncated=false`
- 原始 SSE：**27322 bytes**；解析响应、带本地时间日志、解析/查找/释放/SUMMARY 摘要均保存于 `evidence/phase-3.4.19-normalize-color-string.raw.json`。

### 7.2 前后状态

| 检查项 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |
| Phase 3.4.8 PNG | 615829 bytes；SHA-256 `ec0d5ef9...58a1` | 615829 bytes；SHA-256 `ec0d5ef9...58a1`（未变） |
| `image.js` 设备 SHA-256 | `2e5c8899...213f`（推入修改版后 `496716...9146`） | `496716b6...9146`，与仓库一致 |
| 其余生产文件设备 SHA-256 | 与仓库基线一致 | 未变，与仓库一致 |
| 探测脚本设备哈希 | push 后 `6525 bytes / 338abc90...4003` | 同前，与本地一致 |
| `button.find` 调用 | — | 1 次，无异常，found=false，未点击 |
| Image | — | read 1 次成功；recycle 1 次成功 |

---

## 8. 操作计数与禁止事项核对

| 项目 | 计数/结果 |
|---|---:|
| 修改生产源代码行数 | 1（`image.js` `normalizeHexColor` 最后一行） |
| 修改生产文件数 | 1（仅 `image.js`） |
| 修改现有离线测试文件数 | 1（`tests/phase-2.5-named-point-color.js`，仅新增 1 个辅助函数 + 6 个断言） |
| 新增离线测试文件 / 测试框架 | 0 / 0 |
| `engines.run_file` | **1**（executionId=12；无重试） |
| `engines.list` | 2（执行前/后均 count=0） |
| `button.find` | 1 |
| `button.click` | 0 |
| 生产 `imageTools.findMultiColors` | 1（由 `button.find` 内部触发） |
| 探测脚本直接调用 `imageTools.findMultiColors` | 0 |
| `images.read()` / `recycle()` | 1 / 1（均成功且各一次） |
| `input.js` | 0 |
| OCR | 0 |
| `captureScreen()` / 截图授权 | 0 / 0 |
| 游戏启动/切换/停止 | 0 |
| ADB push | 2（`image.js`、探测脚本） |
| ADB 输入 | 0 |
| 系统设置/无障碍设置修改 | 0 / 0 |
| 重启 Bot.js | 0 |
| 打包 ZIP | 否 |
| Java 反射 / `getClass()` / 未确认 API | 0 |
| 探测脚本对颜色做 `String()` / `substring()` / 其他转换 | 0（仅在生产代码内按任务书新增 `String(...)` 包装） |

---

## 9. 验收核对

| 验收项 | 本阶段结果 | 说明 |
|---|---|---|
| 离线测试全部通过 | 当前维护套件 **通过**（146 PASS / 0 FAIL）；历史 `phase-3.1` 基线已失败、修改前后一致 | 见 3.3、3.4；历史套件问题需架构师审核裁定 |
| 生产代码只有 image.js 指定的一行修改 | **通过** | `image.js` 1 行新增/1 行删除；其余生产文件零修改 |
| `button.find()` 完整真实解析与查找路径不再抛出 illegal color | **通过** | 唯一一次执行：无异常、无 `illegal color`、无 FIND_EXCEPTION；返回 `found:false` |
| 原图哈希未变 | **通过** | 前后 615829 bytes / `ec0d5ef9...58a1` |
| 生产文件设备哈希与仓库一致 | **通过** | 7 个生产文件均一致；见 4.2 |
| Image 正常释放 | **通过** | read 1 成功，recycle 1 成功，错误均 null |
| 无残留执行 | **通过** | 执行前后 engines.list 均 `count=0` |
| 四个交付文件齐全 | **通过** | 见第 11 节 |
| 两组 Compare 齐全 | 提交后由交付回报提供 | 证据先提交、报告后提交 |

---

## 10. 能证明与不能证明

### 能证明

1. `image.js` 唯一生产修改为 `normalizeHexColor()` 最后一行：`return String("#" + text.toLowerCase());`；其他生产文件与仓库基线一致，设备已部署修改版且哈希与仓库一致。
2. 离线回归中格式 1、格式 2 的 `firstColor`、完整 `colors` 值/顺序、颜色点结构与类型、小写与长度、`region`、`threshold`、`meta` 均保持正确；当前维护套件共 146 PASS / 0 FAIL。
3. 设备真实路径 `button.find(img, 原始 HELPER)` 自行解析 Helper，经过生产 `button.js`、`image.js.findMultiColors` 和原生 `images.findMultiColors`；无异常、无 `illegal color`；返回 `found:false, clicked:false`。
4. 解析后的 `firstColor="#55b335"` 与 8 个点颜色完整、类型为 string、长度 7、结构正确；region/threshold 不变；Image 正常读取和释放；无残留；未点击。

### 不能证明 / 边界

1. **历史 `phase-3.1-offline-test.js` 修改前后均 10 PASS / 13 FAIL**；不能宣称全部历史离线测试均通过。当前 146 PASS / 0 FAIL 仅指维护中的 `phase-2.5`、`phase-3.3`、`phase-3.4.1` 三个套件；历史套件失败原因已定位（过期 mock 路径、过期 OCR 期望），但本阶段未修改它。
2. 本阶段 `button.find` 返回 `found:false`（`BUTTON_NOT_FOUND`）；本阶段 PASS（若审核通过）只代表 `normalizeHexColor` 返回值经 `String(...)` 包装后，从解析到 `image.js.findMultiColors` / 原生 `images.findMultiColors` 的异常得到消除验证，**不代表真实登录按钮已成功识别，更不代表可以点击**。
3. 未修改 `button.js`、`main.js`、`auto.js`、`input.js`、`ocr.js`、`app.js`，未进入真实游戏点击阶段；未运行完整 `main.js` 或 OCR。
4. 未验证其他游戏画面、其他 Helper 或其他字符串来源在原生层的全部行为；只证明本设备、本截图、本原始 Helper、当前生产路径下不再抛 `illegal color`。

---

## 11. 新增交付文件与修改文件

### 新增（4 个）

| 文件 | 说明 |
|---|---|
| `tests/phase-3.4.19-normalize-color-string.js` | 原始 Helper + 真实 `button.find(img, HELPER)` 只读探测脚本 |
| `evidence/phase-3.4.19-normalize-color-string.raw.json` | 完整原始 SSE（27322 bytes）、13 条带本地时间日志、设备解析/返回/释放证据、离线测试前后输出、生产文件哈希、diff |
| `evidence/phase-3.4.19-result.json` | 结构化结果、离线统计（含历史套件说明）、设备路径验证、验收核对、操作计数、边界 |
| `reports/phase-3.4.19-normalize-color-string.md` | 本报告 |

### 修改（2 个）

| 文件 | 类型 | 修改内容 |
|---|---|---|
| `image.js` | 生产代码（唯一允许的一行） | `normalizeHexColor()` 最后一行改为 `return String("#" + text.toLowerCase());` |
| `tests/phase-2.5-named-point-color.js` | 现有离线测试（最小补充） | 新增局部辅助函数 `isNormalizedColorPointArray` 与 6 条格式 1 / 格式 2 颜色解析回归断言 |

未新增其他测试文件或框架；未打 ZIP；证据先提交、报告后提交；完成后暂停等待 ChatGPT 审核，不进入真实游戏点击阶段。
