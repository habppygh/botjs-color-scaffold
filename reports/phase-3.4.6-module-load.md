# Phase 3.4.6：Rhino 设备模块加载独立验证报告

## 1. 结论摘要

**PASS（Rhino 模块加载验证成功）**；该 PASS 为 Sub Agent 交付判定，最终审核由 ChatGPT 判定。

**唯一一次 `engines.run_file` 验证结果：**

- 执行了 **1 次** `run_file`（无重试、无第二次）：目标 `phase-3.4.2-module-load.js`，MCP 返回 `HTTP 200`、`isError=false`；
- `executionId=0`、`scriptExecutionId=0`、`name=phase-3.4.2-module-load.js`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`；
- `status=finished`、`waited=true`、`waitMs=60000`、`durationMs=1746`、`consoleCount=6`、`consoleTruncated=false`；
- 完整日志 6 条全部收到，出现全部成功标记：
  - `[P342] START`
  - `[P342] button module loaded`
  - `[P342] find type: function`
  - `[P342] click type: function`
  - `[P342] STATUS: MODULE_LOAD_SUCCESS`
- **无 `Module not found` 或其他异常**；成功条件全部满足。

**模块加载结论：**

- Rhino 能加载探测脚本并通过 `require("./button.js")` 加载 `button.js`；
- `button.js` 通过 `require("./image.js")` 与 `require("./input.js")` 成功加载同目录的 `image.js` 与 `input.js`；
- 导出的 `button.find` 与 `button.click` 类型均为 `function`；
- 未调用任何业务函数、未截图、未 OCR、未点击、未启动游戏、未重启 Bot.js 或模拟器。

**文件同步与部署：**

- 设备 `button.js` 与 GitHub 基线不一致（旧版 MD5 `9653aade4b774dee636a9e4563495935`，Git Blob SHA `8ea1f00a0ff3718959361b7a4a8946ae3e1928ec`）；
- 仅同步 `button.js` 一个文件一次，同步后 MD5 `689cc55456fa35b8da9ff54f31defff8`，Git Blob SHA `db061347393adb9c301e4586317ae08123ed380d`，与 GitHub 基线一致，且已确认为带 `require("./image.js")`、`require("./input.js")` 的版本；
- 设备 `image.js`、`input.js` 同步前已与基线完全一致，**未重复同步**；
- 探测脚本已部署到 `/storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js`（MCP 根目录，不是 `tests` 子目录），部署后内容/MD5 与仓库 `tests/phase-3.4.2-module-load.js` 完全一致。

## 2. 基线与提交信息

- 基线 HEAD：`0b0481774cd82838c63326dfc90709a5b8e977f3`（Phase 3.4.5 报告提交）
- 本阶段证据提交 SHA：`3a80d9aa7120994bea65a16babeb5b091e67283c`（short `3a80d9a`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/0b0481774cd82838c63326dfc90709a5b8e977f3..3a80d9aa7120994bea65a16babeb5b091e67283c`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 执行前只读检查

### 3.1 设备环境

| 项目 | 值 |
|---|---|
| 设备序列号 | `127.0.0.1:16384` |
| Android | 12 / SDK 32 |
| Bot.js | `org.botjs.app` 1.0.5 / 10005 |
| Rhino | 第一代 Rhino |
| MCP 工作目录 | `/storage/emulated/0/botjs/mcp` |

### 3.2 MCP 与进程状态

- MCP 使用已配对客户端名 `verify-agent` 初始化成功（预检 session `85744d2c-ac86-45e9-9b81-c774743ba28d`）；
- 预检 `engines op=list` 返回：`{"count":0,"executions":[]}`，确认没有其他脚本正在运行，无异常执行登记；
- Bot.js 主进程 PID `5756`，脚本进程 PID `5722`，均存在；另有 `5834` inputmethod、`5884` remote；
- 主界面位于前台：`topResumedActivity=ActivityRecord{6ad50a6 u0 org.botjs.app/.feature.workspace.MainActivity t398}`；`mCurrentFocus=Window{3f368a8 u0 org.botjs.app/org.botjs.app.feature.workspace.MainActivity}`。

### 3.3 三个生产文件与 GitHub 基线逐一比较

基线（仓库 HEAD `0b048177...`）文件 Blob SHA 与任务书一致：

| 文件 | 任务书/GitHub 基线 Blob SHA | 本地 Bytes | 本地 MD5 | 本地 Blob SHA |
|---|---|---|---|---|
| `button.js` | `db061347393adb9c301e4586317ae08123ed380d` | 5161 | `689cc55456fa35b8da9ff54f31defff8` | `db061347393adb9c301e4586317ae08123ed380d` |
| `image.js` | `5f901222fcbe8944fa557a147c84bea8480776c3` | 15476 | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | `5f901222fcbe8944fa557a147c84bea8480776c3` |
| `input.js` | `c7e184f28731d80587b55746ffa1c04f15bfd18d` | 258 | `4277d8065fc64ca1f6d142d604cb6908` | `c7e184f28731d80587b55746ffa1c04f15bfd18d` |

设备同步前状态（通过 ADB 只读拉取到工作区后计算 MD5/Blob SHA 并比较内容）：

| 文件 | 设备同步前 Bytes | 设备同步前 MD5 | 设备同步前 Blob SHA | 是否一致 | 处理 |
|---|---|---|---|---|---|
| `button.js` | 5157 | `9653aade4b774dee636a9e4563495935` | `8ea1f00a0ff3718959361b7a4a8946ae3e1928ec` | **不一致（旧版）** | 仅同步此文件一次 |
| `image.js` | 15476 | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | `5f901222fcbe8944fa557a147c84bea8480776c3` | 一致 | 未重复同步 |
| `input.js` | 258 | `4277d8065fc64ca1f6d142d604cb6908` | `c7e184f28731d80587b55746ffa1c04f15bfd18d` | 一致 | 未重复同步 |

同步操作：

- 仅执行一次：`adb -s 127.0.0.1:16384 push D:\botjs\rhino\button.js /storage/emulated/0/botjs/mcp/button.js`，退出码 0，输出 `1 file pushed, 0 skipped`（5161 bytes）；
- 未修改 `button.js` 内容，直接使用仓库基线文件；
- 同步后设备核对：`button.js` MD5 `689cc55456fa35b8da9ff54f31defff8`、Blob SHA `db061347393adb9c301e4586317ae08123ed380d`，与基线一致；`grep -n "require("` 显示第 7 行 `let imageTools = require("./image.js");`、第 8 行 `let inputTools = require("./input.js");`。

### 3.4 探测脚本部署

- 来源：仓库现有 `tests/phase-3.4.2-module-load.js`（999 bytes，MD5 `1af5baa6702545e68d89387321eb0e8f`，Git Blob SHA `fb29fa30ece4786908af22d5ff27ed8a26b932dd`）；
- 部署目标：`/storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js`（MCP 根目录，**未**放到设备 `tests` 子目录）；
- 唯一部署命令：`adb -s 127.0.0.1:16384 push D:\botjs\rhino\tests\phase-3.4.2-module-load.js /storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js`，退出码 0；
- 部署后设备核对：999 bytes，MD5 `1af5baa6702545e68d89387321eb0e8f`，Git Blob SHA `fb29fa30ece4786908af22d5ff27ed8a26b932dd`，与仓库源文件一致；
- 脚本使用 `let buttonTools = require("./button.js");`，本地/设备内容未修改；
- 说明：脚本头部注释保留了 Phase 3.4.2 当时“本文件未部署、未执行”的历史说明，但本阶段按 ChatGPT 任务书部署并执行该现有脚本，脚本实际执行逻辑与输出标记均正常。

## 4. 唯一一次设备执行

### 4.1 MCP 原始请求

```json
{"params":{"arguments":{"op":"run_file","path":"phase-3.4.2-module-load.js"},"name":"engines"},"method":"tools/call","jsonrpc":"2.0","id":3}
```

- 仅调用一次 `engines.run_file`，无重试、无第二次执行；
- 使用 MCP session `ec16f49a-7d31-4864-bb97-902dcf7503c9`（`verify-agent`）；
- HTTP 状态：`200`；MCP `isError=false`。

### 4.2 执行结果摘要

| 字段 | 值 |
|---|---|
| executionId | `0` |
| scriptExecutionId | `0` |
| name | `phase-3.4.2-module-load.js` |
| engine | `rhino` |
| workingDirectory | `/storage/emulated/0/botjs/mcp` |
| status | `finished` |
| waited | `true` |
| waitMs | `60000` |
| durationMs | `1746` |
| resultReported | `false` |
| consoleCount | `6` |
| consoleTruncated | `false` |

### 4.3 完整执行日志（全部 6 条，未截断）

| id | time | level | text |
|---|---|---|---|
| 1 | 1798773872237 | TRACE | 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js] |
| 2 | 1798773872245 | DEBUG | `[P342] START` |
| 3 | 1798773872288 | DEBUG | `[P342] button module loaded` |
| 4 | 1798773872289 | DEBUG | `[P342] find type: function` |
| 5 | 1798773872289 | DEBUG | `[P342] click type: function` |
| 6 | 1798773872290 | DEBUG | `[P342] STATUS: MODULE_LOAD_SUCCESS` |

- 日志来源线程均为 `Script-0 Main [/storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js]`；
- 完整原始 MCP 响应（含 SSE 原始文本）与解析后的 console 数组保存在 `evidence/phase-3.4.6-module-load.raw.json` 的 `execution` 节点。

### 4.4 成功标记核对

| 成功标记 | 是否出现 |
|---|---|
| `[P342] START` | 是 |
| `[P342] button module loaded` | 是 |
| `[P342] find type: function` | 是 |
| `[P342] click type: function` | 是 |
| `[P342] STATUS: MODULE_LOAD_SUCCESS` | 是 |
| `Module not found` / 其他异常 | 否（无异常） |

## 5. 执行后只读核对

- 执行后再次 `engines op=list` 返回：`{"count":0,"executions":[]}`，无残留执行或其他异常脚本；
- 设备四个文件 MD5 与执行前一致：
  - `button.js` `689cc55456fa35b8da9ff54f31defff8`
  - `image.js` `aae74d0e8fbebd6b88cb7132fb2ef7ee`
  - `input.js` `4277d8065fc64ca1f6d142d604cb6908`
  - `phase-3.4.2-module-load.js` `1af5baa6702545e68d89387321eb0e8f`
- Bot.js 主进程 PID `5756`、脚本进程 PID `5722` 保持不变（未重启 Bot.js/模拟器）；
- 前台仍为 `org.botjs.app/.feature.workspace.MainActivity t398`，`mCurrentFocus` 仍为该 MainActivity；
- 未启动/停止/切换游戏；未触发任何屏幕输入。

## 6. 禁止操作计数与边界确认

| 项目 | 计数/结果 |
|---|---|
| 执行脚本总数 | 1（仅 `phase-3.4.2-module-load.js`） |
| `engines.run_file` 次数 | 1 |
| 第二次 run_file / 重试 | 0 |
| 运行 `main.js` | 否 |
| 运行 OCR / 图像识别 | 0 |
| `captureScreen()` / `requestScreenCapture()` | 0 |
| `button.find()` / `button.click()` | 0 / 0 |
| `click()` / `press()` / `swipe()` | 0 / 0 / 0 |
| ADB input | 0 |
| 启动/停止/切换游戏 | 0 |
| 重启 Bot.js 或模拟器 | 否 |
| 修改生产代码 | 否 |
| 删除/修改其他设备脚本 | 0 |
| 插件安装/更新/更改 | 0 |
| 同步的生产文件 | 仅 `button.js` 1 个（旧版→基线版本） |
| 部署的探测脚本 | 仅 `phase-3.4.2-module-load.js` 1 个 |
| 屏幕输入次数 | 0 |
| 发现 Module not found 后改路径/修改 require 写法/重试 | 否（本次无失败，未触发） |

## 7. 最终判定

**PASS — Phase 3.4.6 Rhino 设备模块加载独立验证通过。**

- 真实 Bot.js 第一代 Rhino 中，`require("./button.js")` 成功加载；
- `button.js` 内相对路径 `require("./image.js")`、`require("./input.js")` 均成功；
- `button.find` 与 `button.click` 均为 `function`；
- 唯一一次 `run_file` 正常完成（`finished`，`executionId=0`，1746ms），全部成功标记出现；
- 屏幕输入 0 次，未执行其他脚本，未发生任何越权操作；
- Phase 3.4.1 相对路径修正对应的 Rhino 模块加载问题关闭。

按任务书后续路线：Phase 3.4.6 PASS，可进入下一阶段独立截图可见性检查；本阶段未提前执行下一阶段任务。

## 8. 交付文件（仅新增 3 个）

| 文件 | 状态 | 说明 |
|---|---|---|
| `evidence/phase-3.4.6-module-load.raw.json` | 新增 | 基线/设备信息、预检、三生产文件同步前后 MD5/Blob SHA、探测脚本部署与内容、唯一一次 run_file 原始请求/原始 SSE 响应/解析结果/完整 6 条日志、执行后 engines.list 与设备只读核对 |
| `evidence/phase-3.4.6-result.json` | 新增 | 结构化结论（PASS、文件同步、唯一执行结果、成功标记、成功条件核对、操作计数、未确认项） |
| `reports/phase-3.4.6-module-load.md` | 新增 | 本报告（随后单独提交） |

未修改生产代码、其他报告或既有证据；未打 ZIP。
