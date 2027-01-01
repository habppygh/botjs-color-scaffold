# Phase 3.4.10：多点找色颜色参数隔离探测与选择器 API 核实报告

## 1. 结论摘要

**阶段执行状态：COMPLETED（诊断完成；最终裁定由 ChatGPT 审核）。**

### 1.1 颜色参数隔离探测结论

- 唯一一次 `engines.run_file()` 已成功完成：`executionId=3`、`scriptExecutionId=3`、`status=finished`、`durationMs=1078`、`consoleCount=11`、`consoleTruncated=false`。
- 五组参数（A/B/C/D/E）在**同一个 Image 对象**上依次独立调用 `images.findMultiColors()`，每组独立 `try/catch`，最后统一 `img.recycle()` 一次。
- **五组全部没有抛出异常，全部返回 `null`**：`RETURN_POINT=0`、`RETURN_NULL=5`、`THREW=0`。
- 按任务书 3.3 规则：**五组全部成功（均未抛异常；`null` 是正常返回结果）→ 本次异常暂时不能稳定复现，不能据此宣布问题解决。**
- 因此本次结果**不能区分** Phase 3.4.8 的 `illegal color: #92dd48` 是颜色值问题还是颜色参数类型问题：没有失败样本；也不能得出结论说 `image.js` 需要转换或无需处理。不修改任何生产代码，不进行第二次 `run_file`。

### 1.2 授权选择器 API 核实结论

官方 `auto/selector` 页面已抓取并原样留存（`https://docs.botjs.org/rhino/api/auto/selector.html`）。关键结论：

- `textMatches(reg)`：官方章节为 `UiSelector.textMatches(reg)`；`reg {string} | {Regex}`；作用为“为当前选择器附加控件 text 需要满足正则表达式 reg 的条件”；示例包括 `textMatches(...).find()` 等链式调用。**官方把它列为 UiSelector 方法，返回/作用于 UiSelector 选择器对象；但该章节没有单独写出“返回 {UiSelector}”的显式类型标注 → 显式返回类型标注 `OFFICIAL_DOC_NOT_SPECIFIED`。**
- `findOnce()` 属于 `UiSelector`：官方章节 `UiSelector.findOnce()`（另有 `UiSelector.findOnce(i)`），**已有官方文档支持**。
- `findOnce()` 未找到节点时：官方原文“如果找到符合条件的控件则返回该控件；否则返回null。”返回值明确为控件 `{UiObject}` 或 `null`。
- **是否支持重复调用：`OFFICIAL_DOC_NOT_SPECIFIED`。** 官方只描述一次屏幕搜索，并说明 `findOne()` 会阻塞等待出现、`findOnce()` 是只搜索一次；未明确写“可重复调用”或“只能调用一次”，不能把重复轮询保证当作已核实官方契约。
- 用于确认系统授权按钮消失：官方文档只有通用控件存在性语义（`findOnce()==null` 表示本次未找到；`UiSelector.exists()` 返回 `{Boolean}` 判断屏幕是否存在匹配控件），**没有专门说明 Android 系统截屏授权弹窗或弹窗关闭动画时序**（`OFFICIAL_DOC_NOT_SPECIFIED`）。因此本阶段不把轮询逻辑写入生产代码，等待 ChatGPT 裁定下一步。

---

## 2. 基线与执行前检查

- 仓库：`habppygh/botjs-color-scaffold`，分支 `main`
- 基线 HEAD：`7445c22bcbfd55eb483a9e5bac51cab098364c46`
- 设备：Bot.js Pro 1.0.5 / Rhino 第一代；Android 12 / SDK32；720x1280
- 已有截图：设备 `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png`（**只读，不覆盖、不重新截图**）

### 2.1 执行前检查（全部通过）

| 检查项 | 结果 | 证据 |
|---|---|---|
| `engines.list` 为空 | **通过**：`count=0`、`executions=[]` | `engines-before.json`、raw.json 的 `precheck.enginesListBefore` |
| Phase 3.4.8 截图存在 | **通过**：`/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png`，`ls -l` 可见 | 设备 `ls -l` 输出记录在 `precheck-device.txt` |
| 截图大小与已提交证据一致 | **通过**：设备 615829 bytes = 仓库 `evidence/phase-3.4.8-screen.png` 615829 bytes | 前后检查一致 |
| 截图 SHA-256 与已提交证据一致 | **通过**：设备 `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` = 仓库证据 `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1` | 执行前后均相同，未变 |
| 探测脚本部署到设备并核对哈希 | **通过**：本地 `tests/phase-3.4.10-color-contract-probe.js` 2422 bytes，MD5 `395e9181a3dfbf8b95f23a3441aeb90e`，SHA-256 `8fa40b6e6f8505ffca24b592755cbd8cb8348e4617995c0dda27cc8c620c46fc`；设备文件同大小同 MD5/SHA-256 | ADB `push` + `ls`/`md5sum`/`sha256sum` |

### 2.2 探测脚本

- 路径：`tests/phase-3.4.10-color-contract-probe.js`
- 大小：2422 bytes
- MD5：`395e9181a3dfbf8b95f23a3441aeb90e`
- SHA-256：`8fa40b6e6f8505ffca24b592755cbd8cb8348e4617995c0dda27cc8c620c46fc`
- 设备路径：`/storage/emulated/0/botjs/mcp/phase-3.4.10-color-contract-probe.js`
- 实现要点：`images.read(inputPath)` 读取既有截图；`img == null` 时记录 `IMAGE_READ_FAILED` 并停止；否则依次执行 A-E 五组 `runCase()`，每组独立 `try/catch`，记录 `name`、`firstColor`、`firstColorType`、`colors`、`offsetColorTypes`、`status`、`x`/`y` 或完整异常 `String(e)`；`null` 记为正常 `RETURN_NULL`；全部结束后 `img.recycle()` 一次。未调用 `captureScreen()`、`requestScreenCapture()`、`auto.js`、`button.js`、`main.js`、OCR 或游戏输入。

---

## 3. 五组颜色参数隔离探测与完整结果

执行参数：同一个 Image（Phase 3.4.8 截图），每组均使用相同 options：
```js
{
    region: [240, 870, 240, 110],
    threshold: 50
}
```

### 3.1 五组参数与返回结果

| 编号 | firstColor（实际类型） | colors 偏移颜色（实际类型） | 目的 | 返回结果 | 异常 |
|---|---|---|---|---|---|
| A | `"#123456"`（string） | `[[10,20,"#ffffff"],[30,40,"#000000"]]`（string, string） | 官方文档示例字符串对照 | **RETURN_NULL** | 无 |
| B | `"#55b335"`（string） | `[[2,-27,"#92dd48"]]`（string） | 原异常最小复现 | **RETURN_NULL** | 无 |
| C | `"#55b335"`（string） | `[[2,-27,0x92dd48]]`（number；十进制 9624904） | 检查数字偏移颜色能否通过 | **RETURN_NULL** | 无 |
| D | `"#55b335"`（string） | `[[2,-27,"#ffffff"]]`（string） | 检查其他字符串偏移颜色 | **RETURN_NULL** | 无 |
| E | `0x55b335`（number；十进制 5616437） | `[[2,-27,"#92dd48"]]`（string） | 检查数字 firstColor 与字符串偏移颜色组合 | **RETURN_NULL** | 无 |

**汇总：** `RETURN_POINT = 0`，`RETURN_NULL = 5`，`THREW = 0`。五组全部正常执行完成，无任何异常文本；`null` 按任务书定义是正常返回结果，不能当作异常。

### 3.2 日志中的逐组原始行

```text
[P3410] CASE: {"name":"A","firstColor":"#123456","firstColorType":"string","colors":[[10,20,"#ffffff"],[30,40,"#000000"]],"offsetColorTypes":["string","string"],"status":"RETURN_NULL"}
[P3410] CASE: {"name":"B","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,"#92dd48"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}
[P3410] CASE: {"name":"C","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,9624904]],"offsetColorTypes":["number"],"status":"RETURN_NULL"}
[P3410] CASE: {"name":"D","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,"#ffffff"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}
[P3410] CASE: {"name":"E","firstColor":5616437,"firstColorType":"number","colors":[[2,-27,"#92dd48"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}
```

### 3.3 每种结果能够支持和不能支持的结论

| 结果 | 能够支持 | 不能支持 |
|---|---|---|
| A（官方示例字符串，返回 null） | 官方示例的 `"#123456"` + `"#ffffff"`/`"#000000"` 字符串组合在本机本次直接调用中未抛异常；`null` 为正常无匹配结果 | 不能证明所有字符串颜色在所有图片/区域都可用；不能说明 `#92dd48` 异常原因 |
| B（原异常最小复现，返回 null） | `firstColor="#55b335"` + 单点偏移 `"#92dd48"` 在本次直接调用中未触发 `illegal color` 异常，返回 null；说明该异常在当前直接单点调用中不能稳定复现 | 不能宣布 Phase 3.4.8 异常已解决；不能解释为何 Phase 3.4.8 包装路径（button.find → image.js）抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| C（数字偏移 `0x92dd48`，返回 null） | 本机本次直接调用接受数字偏移颜色 `0x92dd48`（未抛异常） | 不代表官方契约已承诺 `colors[i][2]` 支持 number（3.4.9 官方未单独标注偏移颜色类型）；不能直接改生产代码；不能证明是类型问题 |
| D（其他字符串偏移 `"#ffffff"`，返回 null） | 本机本次直接调用接受其他字符串偏移颜色 `#ffffff`（未抛异常） | 不能笼统认定所有字符串在所有调用路径都正常；不能说明异常是特定颜色值问题 |
| E（数字 firstColor `0x55b335` + 字符串偏移，返回 null） | 数字 firstColor 与字符串偏移组合在本机本次直接调用中未抛异常；符合 3.4.9 官方 `firstColor {number}|{string}` 的 number 分支示例方向 | 不能推断生产代码应把字符串转整数；不能证明异常根因 |
| **五组合计** | 五组全部成功（均无异常，均返回 null），按任务书规则：**本次异常暂时不能稳定复现，不能据此宣布问题解决** | **不能区分颜色值问题与颜色参数类型问题**；没有产生失败样本，无法验证 3.4.8 异常为何发生；需要 ChatGPT 裁定后续隔离或处理方案 |

### 3.4 与 Phase 3.4.8 的差异（未解问题）

- Phase 3.4.8 通过 `buttonTools.find(captured, ENTER_GAME_HELPER, {threshold:50})` → `image.js` 包装路径调用原生时抛出 `JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`（异常指向 Helper 第一个偏移颜色字符串 `"#92dd48"`）。
- 本阶段直接 `images.findMultiColors(img, "#55b335", [[2,-27,"#92dd48"]], {region:[240,870,240,110], threshold:50})` 返回 `RETURN_NULL`，无异常。
- 这两次结果的差异原因**本阶段无法确定**；本次未获准再次执行 `run_file`，未改代码，未猜测。只如实记录：直接单点调用未复现；包装路径/数组长度/其他偏移颜色/其他参数差异仍需后续隔离分析。

---

## 4. 完整 MCP 执行日志

### 4.1 执行响应摘要

- MCP 会话：`e876940a-ce2d-4b22-ae9f-3a105ce25ac8`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.10-color-contract-probe.js"}`
- HTTP 200；`isError=false`；SSE 1 个 data 事件；原始 SSE 全文与解析 JSON 保存在 `evidence/phase-3.4.10-color-probe.raw.json` 的 `execution.rawSseResponse` / `execution.parsedResponse`。
- 执行摘要：`executionId=3`、`scriptExecutionId=3`、`name=phase-3.4.10-color-contract-probe.js`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`、`status=finished`、`waited=true`、`waitMs=60000`、`durationMs=1078`、`resultReported=false`、`consoleCount=11`、`consoleTruncated=false`。
- 执行后 `engines.list`：`count=0`、`executions=[]`（无残留执行）。
- 执行后复查设备截图：615829 bytes、SHA-256 `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1`，与执行前一致，未被覆盖/修改。

### 4.2 完整 11 条控制台日志（id 66-76）

| id | 本地时间（+08:00） | 日志文本 |
|---:|---|---|
| 66 | 11:51:44.461 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.10-color-contract-probe.js]` |
| 67 | 11:51:44.475 | `[P3410] START` |
| 68 | 11:51:44.564 | `[P3410] IMAGE_READ_OK: /storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 69 | 11:51:44.633 | `[P3410] CASE: {"name":"A","firstColor":"#123456","firstColorType":"string","colors":[[10,20,"#ffffff"],[30,40,"#000000"]],"offsetColorTypes":["string","string"],"status":"RETURN_NULL"}` |
| 70 | 11:51:44.641 | `[P3410] CASE: {"name":"B","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,"#92dd48"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}` |
| 71 | 11:51:44.647 | `[P3410] CASE: {"name":"C","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,9624904]],"offsetColorTypes":["number"],"status":"RETURN_NULL"}` |
| 72 | 11:51:44.652 | `[P3410] CASE: {"name":"D","firstColor":"#55b335","firstColorType":"string","colors":[[2,-27,"#ffffff"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}` |
| 73 | 11:51:44.660 | `[P3410] CASE: {"name":"E","firstColor":5616437,"firstColorType":"number","colors":[[2,-27,"#92dd48"]],"offsetColorTypes":["string"],"status":"RETURN_NULL"}` |
| 74 | 11:51:44.663 | `[P3410] IMAGE_RECYCLED` |
| 75 | 11:51:44.664 | `[P3410] STATUS: ALL_CASES_DONE` |
| 76 | 11:51:44.665 | `[P3410] END` |

---

## 5. 官方选择器文档原文与核实结果

### 5.1 MCP 查询与原文留存

- 已通过 MCP `api_docs` 查询：`findOnce`、`textMatches`、`textMatches findOnce`、`AccessibilitySelector findOnce`（`op=index, engine=rhino, q=...`）；四项均 `count=0`（索引只匹配页面/模块标题）。另调用 `op=url module='auto/selector'`（返回官方页面 `https://docs.botjs.org/rhino/api/auto/selector.html`，title=选择器）、`op=index q='selector'`、`op=for tool='accessibility'`。全部原始 SSE 响应保存在 `evidence/phase-3.4.10-api-docs.raw.json` 的 `mcp.apiDocsCalls`。
- 因 `api_docs` 只返回 URL 元数据，按该 URL 静态抓取官方页面原始 HTML：
  - 标题：`Bot.js 自动化脚本选择器详解 | UiSelector 控件定位与操作指南 | Bot.js Pro 文档`
  - HTTP 200；页面 HTML 字节数 174753；字符数 158458
  - 页面 HTML SHA-256：`97151eeeeb067e1af61d949114a383905c57948ec9a59331f9a7c00b2b9a0836`
  - raw.json 的 `officialDocumentation.sections` 保留以下章节的原始 HTML + 纯文本：`selector()`、`UiSelector.textMatches(reg)`、`UiSelector.findOnce()`、`UiSelector.findOnce(i)`、`UiSelector.findOne()`、`UiSelector.findOne(timeout)`、`UiSelector.exists()`、`UiSelector.untilFind()`。

### 5.2 官方原文要点

**UiSelector.textMatches(reg)**：

> - `reg` {string} | {Regex} 要满足的正则表达式。
>
> 为当前选择器附加控件"text需要满足正则表达式reg"的条件。
>
> 有关正则表达式，可以查看正则表达式 - 菜鸟教程 。
>
> 需要注意的是，如果正则表达式是字符串，则需要使用`\\`来表达`\`(也即Java正则表达式的形式)，例如`textMatches("\\d+")`匹配多位数字；但如果使用JavaScript语法的正则表达式则不需要，例如`textMatches(/\d+/)`。但如果使用字符串的正则表达式则该字符串不能以"/"同时以"/"结束，也即不能写诸如`textMatches("/\\d+/")`的表达式，否则会被开头的"/"和结尾的"/"会被忽略。
>
> 示例：`textMatches(new RegExp("赞，(\\d+)"))`；`textMatches(/(.*强.*|.*停.*|.*结.*|.*行.*)/)`

**UiSelector.findOnce()**：

> - 返回 {UiObject}
>
> 根据当前的选择器所确定的筛选条件，对屏幕上的控件进行搜索，如果找到符合条件的控件则返回该控件；否则返回null。

**UiSelector.findOne()**：

> - 返回 {UiObject}
>
> 根据当前的选择器所确定的筛选条件，对屏幕上的控件进行搜索，直到屏幕上出现满足条件的一个控件为止，并返回该控件。如果找不到控件，当屏幕内容发生变化时会重新寻找，直至找到。
>
> 需要注意的是，如果屏幕上一直没有出现所描述的控件，则该函数会阻塞，直至所描述的控件出现为止。因此此函数不会返回null。
>
> ... 如果想要只在屏幕上搜索一次而不是一直搜索，请使用findOnce()。

**UiSelector.exists()**：

> - 返回 {Boolean}
>
> 判断屏幕上是否存在控件符合选择器所确定的条件。例如要判断某个文本出现就执行某个动作，可以用：
>
> ```js
> if(text("某个文本").exists()){
>     //要支持的动作
> }
> ```

**selector()**：

> 创建一个新的无障碍模式选择器。但一般情况不需要使用该函数，因为可以直接用相应条件的语句创建选择器。
>
> 由于历史遗留原因，本不应该这样设计(不应该让id(), text()等作为全局函数，而是应该用By.id(), By.text())，但为了后向兼容性只能保留这个设计。

### 5.3 任务书要求确认的五项

| 核实项 | 结论 | 官方依据/标记 |
|---|---|---|
| `textMatches()` 的返回对象类型 | **UiSelector 选择器对象**（官方列为 `UiSelector.textMatches(reg)` 方法；示例 `textMatches(...).find()` / `findOnce()` 链式调用）；**显式“返回 {UiSelector}”类型标注未写** | `UiSelector.textMatches(reg)` 章节；显式返回标注 `OFFICIAL_DOC_NOT_SPECIFIED` |
| `findOnce()` 是否属于该对象 | **是**，`UiSelector.findOnce()`（另有 `UiSelector.findOnce(i)`） | 官方章节标题 `UiSelector.findOnce()` |
| `findOnce()` 未找到节点时返回值 | **`null`**；找到返回 `{UiObject}` | 官方原文：“否则返回null” |
| 是否支持重复调用 | **官方未明确说明（`OFFICIAL_DOC_NOT_SPECIFIED`）**；只描述单次屏幕搜索，并说明 `findOnce()` 用于只在屏幕上搜索一次；没有写可重复调用保证或禁止重复调用 | 需后续验证，不能当作已核实承诺 |
| 是否有官方说明可用于确认系统授权按钮消失 | **部分/通用语义有，系统弹窗专门说明无**：`findOnce()` 未找到返回 `null`、`exists()` 返回 Boolean 可表达某次查询无匹配控件；但官方未专门说明系统截屏授权弹窗、弹窗关闭动画时序或重复轮询 | 通用控件查询语义 CONFIRMED；系统授权弹窗/重复轮询 `OFFICIAL_DOC_NOT_SPECIFIED` |

**结论：** `findOnce()` 本身有官方文档支持（属于 UiSelector、未找到返回 null），不是“没有官方文档支持”的 API；但**重复调用与系统授权弹窗消失确认没有官方专门说明**。因此本阶段未修改 `auto.js`；下一阶段是否采用某种确认方式由 ChatGPT 裁定。

---

## 6. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（唯一一次；executionId=3，scriptExecutionId=3，finished） |
| 第二次 `engines.run_file` 尝试 | 0 |
| `engines.list` 只读检查 | 2（执行前/执行后均 count=0） |
| 读取已有 PNG（`images.read`） | 1（成功） |
| `images.findMultiColors()` 调用 | **5**（A/B/C/D/E，同一 Image 对象） |
| `Image.recycle()` 调用 | 1（五组全部完成后统一释放） |
| `captureScreen()` | 0 |
| `requestScreenCapture()` | 0 |
| 运行 `main.js` | 0 |
| `button.find()` / `button.click()` | 0 / 0 |
| OCR | 0 |
| 游戏输入 / 启动、停止、切换游戏 | 0 / 0 |
| ADB 输入 | 0 |
| ADB `push` 探测脚本 | 1（仅部署新脚本，不触碰截图/游戏） |
| ADB 只读检查（get-state/ls/sha256sum/md5sum/stat） | 少量只读命令，无输入操作 |
| 修改系统设置 | 0 |
| 修改 `image.js`、`button.js`、`auto.js`、`main.js` 或任何生产代码/Helper | 0 |
| 覆盖、删除 Phase 3.4.8 截图 | 0（执行前后大小、SHA-256 一致） |
| MCP `api_docs` 调用 | 7（4 项关键词查询 + 3 项 URL/索引/for 解析；均只读） |
| 官方页面静态 HTTPS GET | 1 |
| 打包 ZIP | 否 |

---

## 7. 未确定问题（需 ChatGPT 裁定）

1. 五组全部无异常返回 null：Phase 3.4.8 通过 `button.find` → `image.js` 包装路径抛出的 `illegal color: #92dd48` 在本次直接单点调用中未复现；无法确定原因差异（单点 vs 完整 8 点数组、包装参数、其他偏移颜色等），本阶段不猜测、不修改代码。
2. 本次返回 null 只说明在 Phase 3.4.8 截图与 `region:[240,870,240,110]` 内未找到匹配点；不能宣布异常解决，也不能判定是颜色值或类型问题。
3. `colors[i][2]` 官方未单独标注类型；数字偏移 `0x92dd48` 本次直接调用可用仅属实验观察。
4. `findOnce()` 重复调用保证与系统授权弹窗消失确认无官方专门说明；是否修改 `auto.js` 以及如何验证，需 ChatGPT 决定。
5. 任务书文字写“只新增以下四个文件”，但清单实际列出 5 个文件；本阶段按清单新增全部 5 个，未新增其他仓库文件。

---

## 8. 新增交付文件

| 文件 | 说明 |
|---|---|
| `tests/phase-3.4.10-color-contract-probe.js` | 五组颜色参数隔离探测脚本（只读已有截图；一次执行） |
| `evidence/phase-3.4.10-api-docs.raw.json` | 选择器 API 的 MCP 原始 SSE 响应、官方页面元信息与 SHA-256、`textMatches`/`findOnce` 等章节原始 HTML 与原文 |
| `evidence/phase-3.4.10-color-probe.raw.json` | 执行前检查、脚本哈希、唯一一次 `run_file` 请求/原始 SSE/解析响应/完整 11 条控制台日志、执行后检查 |
| `evidence/phase-3.4.10-result.json` | 结构化结果：五组探测结论、能支持/不能支持的结论、选择器 API 核实、操作计数、未确定问题 |
| `reports/phase-3.4.10-diagnostic.md` | 本报告 |

未修改任何生产代码或已有文件；未进行第二次 `run_file`；未打 ZIP。
