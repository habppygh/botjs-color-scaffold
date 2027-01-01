# Phase 3.4.3：旧引擎 `executionId=4` 只读诊断报告

## 1. 结论摘要

本阶段**只执行只读检查**，没有运行任何脚本、没有屏幕输入、没有停止或重启任何游戏/Bot.js/模拟器进程，也没有清理设备数据。

核心发现：

1. `MCP engines op=list` 在执行前后都返回相同结果：`count=1`，`executionId=4`，`name=/storage/emulated/0/botjs/mcp/tests/ocr-diag.js`，`state=running`；没有返回 `engine`、`path`、`startedAt`、`uptimeMs` 等额外字段。
2. OS 层面 Bot.js 脚本进程 `org.botjs.app:script`（PID `2137`）确实存活，启动时间 `10:06:54`（`/proc/starttime` 结合 uptime 推算约 `10:06:55.4–55.5`，误差约 1 秒），状态 `S`（sleeping），线程数采样为 66–69。
3. 对 PID `2137` 间隔约 4 秒采样，`utime` 增加 `410` ticks、`stime` 增加 `408` ticks，合计 `818` ticks（约 8.18 秒 CPU 时间 / 4 秒墙钟，约 2.05 核平均占用，跨进程内多个线程累计），说明采样窗口内该进程在持续消耗 CPU；但 `/proc` 是进程级数据，**不能证明这些 CPU 时间属于 `executionId=4` 的 Rhino 引擎**。
4. `logcat -d` 保留的缓冲区中，`McpScriptRunner` 只记录到 `engineId=5` 和 `engineId=6` 的完整启动/成功结束；**没有** `executionId=4` 的 `onStart`、`onSuccess`、异常或停止完成记录，也没有 `ocr-diag` / `P342` / `MODULE_LOAD` 标记日志。
5. 官方文档未定义 `engines.stop` 返回 `stopped=true` 与实际执行是否结束、`engines.list` 何时刷新、旧状态如何清除之间的关系；没有文档化的“只清理失效登记而不影响其他脚本/游戏”的恢复 API。

**综合判定：**

- `MCP engines.list` 是当前唯一直接把 `executionId=4` 标为 `running` 的状态来源。
- **没有独立运行时证据可以确认 `executionId=4` 的 Rhino 引擎此刻仍在执行脚本**；同样**没有证据可以确认它已经停止**。
- 因此既不能确认 `id=4` 真正存活运行，也不能确认 `list` 的 `running` 是陈旧登记；无法仅凭本阶段只读数据定因。
- 本阶段不执行任何恢复动作，等待 ChatGPT 决定后续方案。

- 是否运行脚本：**否，0 次**
- 是否真实屏幕输入：**否，0 次**
- 是否执行清理：**否**

## 2. 基线与提交信息

- 基线 HEAD：`6aff825a2eb96639502f7ffcfca92c36744e7fd1`（Phase 3.4.2 报告提交）
- 本阶段诊断脚本/原始证据提交 SHA：`71dab064bf13a98958d96ea5aa1946e955c5caf8`（short `71dab06`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/6aff825a2eb96639502f7ffcfca92c36744e7fd1..71dab064bf13a98958d96ea5aa1946e955c5caf8`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 官方文档查询结果

### 3.1 查询方式

- `api_docs op=url engine=rhino module=engines` → 返回官方 Rhino API 文档 URL：
  `https://docs.botjs.org/rhino/api/engines.html`
- `mcp_docs op=tool tool=engines method=stop|list|run_file` → 读取 MCP 官方工具文档中 `stop`、`list`、`run_file` 的语义。
- 原始查询返回文本及官方文档全文摘要已保存在 `evidence/phase-3.4.3-stale-engine.raw.json` 的 `officialDocs` 字段。

### 3.2 官方文档确认的结论

#### `engines.stop`

MCP 文档说明：

- 作用：按 `executionId` 停止一个正在运行的脚本；
- 返回：通常为 `{ "executionId": 3, "stopped": true }`；若宿主返回 `sourceName`/`state`，会附带 `name`/`state`；
- 错误：`INVALID_ARGUMENTS`、`HOST_ERROR`、`HOST_UNAVAILABLE`、`TIMEOUT`、`CAPABILITY_DENIED`。

**文档没有说明**：

- `stopped: true` 是否保证 Rhino 引擎线程立即结束；
- 停止后 `engines.list` 是否/何时同步更新；
- 若 `stop` 返回 `stopped: true` 但 `list` 仍为 `running` 时如何判定和清理。

#### `engines.list`

MCP 文档说明：

- 作用：列出引擎当前登记的脚本执行及其状态；
- 返回：`{ "count": 1, "executions": [ { "executionId": 3, "name": "demo.js", "state": "running" } ] }`；
- 当前内置 `engines.list` **通常只提供** `executionId`、`name`、`state`；若宿主记录提供，才会映射 `engineName`、`sourcePath`、`workingDirectory`、`startedAt`、`uptimeMs` 等字段。

**文档没有说明**：

- `state=running` 的判定依据是宿主登记表还是实际线程状态；
- 是否存在陈旧/僵尸登记，以及陈旧登记的判定或清除方法；
- `list` 与其他诊断接口的交叉校验方式。

#### `engines.run_file`

MCP 文档说明：

- 作用：执行 Bot.js 工作目录内的脚本文件；
- `path`：相对 AI 工作目录或绝对路径，必须在工作目录内；
- 文件扩展名 `.node.js` / `.mjs` 或文件头声明 `nodejs` 走 Node.js，否则走 Rhino；
- 示例：`{"op":"run_file","path":"scripts/demo.js"}`。

官方 Rhino engines 文档同时说明：脚本文件的 `ScriptEngine.cwd()` 为脚本所在文件夹，`engines.myEngine().cwd()` 获取脚本所在目录，`config.path` 用于 `require` 查找模块。

### 3.3 是否存在不停止游戏/Bot.js 的官方安全恢复机制

- 官方 MCP 文档只列出 `engines.stop` / `engines.stop_all` 等停止接口，没有文档化的“仅清理失效引擎登记并刷新列表”的独立接口。
- 文档没有给出“`stopped=true` 但 `list` 仍 running”的恢复流程。
- 因此，仅凭官方文档**不能确认**存在不停止游戏/Bot.js、只清 `executionId=4` 失效登记的受支持恢复方式；本阶段未执行 `stop_all`、未重启 Bot.js、未重启模拟器、未清除数据、未强制结束进程。

## 4. MCP `engines op=list` 执行前后结果

原始响应已保存在 `evidence/phase-3.4.3-stale-engine.raw.json` 的 `enginesListBefore` / `enginesListAfter`。

执行前：

```json
{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}
```

执行后（全部检查结束时再次查询）：

```json
{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}
```

两次结果完全一致，且未返回 `engine`、`path`、`workingDirectory`、`startedAt`、`uptimeMs` 字段。

## 5. OS 进程检查（ADB 只读）

### 5.1 `ps -A` 过滤结果

命令：

```text
adb -s 127.0.0.1:16384 shell "ps -A -o PID,PPID,USER,STAT,STIME,ELAPSED,NAME | grep -i org.botjs.app"
```

结果（采样时）：

```text
 2135  1095 u0_a52       S     10:06:54 01:03:25 org.botjs.app
 2137  1095 u0_a52       S<    10:06:54 01:03:25 org.botjs.app:script
 2632  1095 u0_a52       S     10:07:07 01:03:12 org.botjs.app:remote
 2648  1095 u0_a52       S     10:07:07 01:03:12 org.botjs.app:inputmethod
```

- 主进程 PID `2135`：`org.botjs.app`，状态 `S`，启动时间 `10:06:54`。
- **脚本宿主进程 PID `2137`**：`org.botjs.app:script`，状态 `S<`，启动时间 `10:06:54`。
- Remote 进程 PID `2632`：`10:07:07`。
- 输入法进程 PID `2648`：`10:07:07`。

### 5.2 `/proc` 详情与启动时间

- `/proc/2137/stat` 第 3 字段状态：`S`（sleeping）；
- `/proc/2137/status`：`State: S (sleeping)`，首次采样 `Threads: 69`，`VmRSS: 257032 kB`（后续两次采样分别为 66 线程、`VmRSS 257296 kB` 和 `VmRSS 257276 kB`）；
- `/proc/2137/stat` 第 22 字段 `starttime=1464` ticks；`/proc/2135/stat` 为 `1456` ticks；
- 设备 `getconf CLK_TCK` = `100`，设备采样时 `uptime=4002.14` 秒，`date=2027-01-01 11:13:23 +0800`；
- 按 `date - uptime + starttime/CLK_TCK` 推算：启动约 `10:06:55.4–55.5` CST，与 `ps` 的 `STIME 10:06:54` 存在约 1 秒采样/显示差异；
- 两次 `/proc/2137/stat` 间隔约 4 秒：
  - `utime`: `122065 → 122475`，增加 `410` ticks；
  - `stime`: `123605 → 124013`，增加 `408` ticks；
  - 合计 `818` ticks = `8.18` 秒 CPU 时间，约 `2.05` 核平均占用；
  - 注意：这是整个 `org.botjs.app:script` 进程及全部线程的累计 CPU，不等于单个 Rhino `executionId=4` 的执行状态。

### 5.3 `dumpsys activity processes` / `dumpsys activity activities`

- `dumpsys activity processes` 中 Bot.js 相关进程包括：
  - PID `2137` `org.botjs.app:script`：服务列表包含 `McpService`、`FloatyService`、`AllInOneService` 等；
  - PID `2135` `org.botjs.app` 主进程；
  - PID `2632` `org.botjs.app:remote`。
- `dumpsys activity activities` 当前：
  - `topResumedActivity=org.botjs.app/.feature.workspace.MainActivity`；
  - 当前焦点窗口为 `org.botjs.app/org.botjs.app.feature.workspace.MainActivity`；
  - 游戏 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity` 所在任务存在但 `visible=false`、`visibleRequested=false`（本阶段未启动、未操作、未停止游戏）。
- `dumpsys` 未提供 `executionId` 维度状态，无法直接证明或否定 `id=4` 正在执行。

## 6. `logcat -d` 检查结果

### 6.1 原始日志采集

- 命令：`adb -s 127.0.0.1:16384 logcat -d -v threadtime`
- 完整缓冲区原始行数：`21828` 行；
- 按要求筛选 `org.botjs.app|botjs|Bot.js|Rhino|ocr-diag|executionId`（忽略大小写）得到 `486` 行原始日志行；
- 全部 486 行原始日志行保存在 `evidence/phase-3.4.3-stale-engine.raw.json` 的 `logcat.filteredRawLines`；另单独保存了 `McpScriptRunner` 原始行和 Rhino 栈原始行；
- 完整未筛选 logcat 仅保存在本次执行工作区临时目录，不纳入仓库（避免 2.7MB 无关系统日志），交付证据保留全部筛选后原始行，未仅提交摘要。

### 6.2 `McpScriptRunner` 原始记录

筛选出的全部 `McpScriptRunner` 行：

```text
01-01 10:44:52.183  2137  4431 I McpScriptRunner: engineId after start = -1 (execution id=-1)
01-01 10:44:52.578  2137  4438 I McpScriptRunner: onStart engineId=5
01-01 10:45:05.263  2137  4438 I McpScriptRunner: onSuccess engineId=5
01-01 10:45:05.266  2137  4431 I McpScriptRunner: run id=5 outcome=success waited=13094ms reported=false
01-01 10:56:53.272  2137  4432 I McpScriptRunner: engineId after start = -1 (execution id=-1)
01-01 10:56:54.196  2137  4623 I McpScriptRunner: onStart engineId=6
01-01 10:57:26.480  2137  4623 I McpScriptRunner: onSuccess engineId=6
01-01 10:57:26.491  2137  4432 I McpScriptRunner: run id=6 outcome=success waited=33283ms reported=false
```

分析：

- `engineId=5`：`10:44:52.578` 开始，`10:45:05.263` 成功结束，耗时 `13094ms`，与 Phase 3.2 OCR 运行时探测记录一致（`executionId=5`、`13.094s`）。
- `engineId=6`：`10:56:54.196` 开始，`10:57:26.480` 成功结束，耗时 `33283ms`，与 Phase 3.4 设备测试记录一致（`executionId=6`、`33.283s`）。
- **没有** `onStart engineId=4`、`onSuccess engineId=4`、`run id=4` 或类似记录；
- **没有** `ocr-diag`、`P342`、`MODULE_LOAD` 日志行；
- 没有 `McpScriptRunner` 的停止成功/失败日志可直接证明 `executionId=4` 的当前线程状态。

### 6.3 `RhinoJavaScriptEngine.destroy` 栈

在 `10:45:05.276` 出现：

```text
01-01 10:45:05.276  2137  4438 W System.err: java.lang.IllegalArgumentException: Service not registered: com.stardust.autojs.core.plugin.Plugin@62843fa
...
01-01 10:45:05.276  2137  4438 W System.err: 	at com.stardust.autojs.engine.RhinoJavaScriptEngine.destroy(...)
...
01-01 10:45:05.276  2137  4438 W System.err: 	at com.stardust.autojs.execution.RunnableScriptExecution.run(...)
```

- 时间戳与 `engineId=5` 的 `onSuccess`（`10:45:05.263`）紧邻，属于 **`engineId=5` 退出阶段**的插件 `unbindService` 异常，不是 `executionId=4`；
- 不能把该 `RhinoJavaScriptEngine.destroy` 栈误归因于 `executionId=4`。

### 6.4 能否证明 `executionId=4` 仍在运行？

- **支持“仍处于登记运行态”的证据**：`engines op=list` 两次均返回 `state=running`；OS 层面脚本进程 `2137` 存活且采样窗口 CPU 活跃。
- **反对/缺口**：
  - logcat 没有 `executionId=4` 的启动、成功或退出日志；
  - OS 进程 `2137` 是 Bot.js 脚本宿主，承载 MCP、插件、多个服务与历史执行，进程存活/CPU 活跃不能唯一归因于 `executionId=4`；
  - `engines.list` 内置实现通常只给 `executionId/name/state`，官方文档未说明 `running` 是否可能陈旧；
  - 未获得 Rhino 引擎线程栈或引擎内部列表的直接只读证据。
- **结论**：不能仅凭现有数据确认 `executionId=4` 仍在实际执行；也不能确认其已停止或 `list` 一定陈旧。需要后续授权更强诊断/受控清理，本阶段不猜测、不操作。

## 7. 本阶段操作清单

### 已执行（全部只读）

1. `mcp_docs` 查询 `engines` 的 `stop`、`list`、`run_file` 文档；
2. `api_docs` 查询 `engines` 官方文档 URL；
3. `MCP engines op=list` 两次（执行前、执行后）；
4. ADB 只读：`ps -A -o ... | grep org.botjs.app`、`/proc/2135/stat`、`/proc/2137/stat`、`/proc/2135/status`、`/proc/2137/status`、`/proc/2137/task/*/comm`、`/proc/2137/stat` 间隔采样、`/proc/uptime`、`date`、`getconf CLK_TCK`；
5. ADB 只读：`dumpsys activity processes`、`dumpsys activity activities`；
6. ADB 只读：`logcat -d -v threadtime`；
7. 本机读写：生成 `tests/phase-3.4.3-stale-engine-diagnosis.js`、`evidence/phase-3.4.3-stale-engine.raw.json`、本报告并提交推送 GitHub。

### 未执行

- 未运行任何 Rhino 或 Node 脚本（含 `tests/phase-3.4.3-stale-engine-diagnosis.js`、`main.js`、`phase-3.4.2-module-load.js`、`ocr-diag.js`）；
- 未执行任何屏幕点击、滑动、按键（含 ADB `input`）；
- 未启动、切换或停止游戏；
- 未启动、停止、重启或强制结束 Bot.js / 模拟器进程；
- 未停止其他脚本或调用 `engines.stop_all`；
- 未安装/卸载/更新插件；
- 未修改生产代码、其他报告或其他既有证据；
- 未清理 Simulator/Bot.js 数据或缓存。

## 8. 交付文件

| 文件 | 状态 | 说明 |
|---|---|---|
| `tests/phase-3.4.3-stale-engine-diagnosis.js` | 新增 | 旧引擎状态只读诊断脚本（仅准备，未执行；无点击/截图/OCR/文件修改） |
| `evidence/phase-3.4.3-stale-engine.raw.json` | 新增 | 官方文档查询结果、前后 `engines.list` 原始响应、ps/proc/dumpsys 原始数据、486 行筛选后 logcat 原始行、McpScriptRunner/Rhino 栈原始行 |
| `reports/phase-3.4.3-stale-engine-diagnosis.md` | 新增 | 本报告（随后单独提交） |

未新增/未修改其他文件。

## 9. 未解决问题与下一步待 ChatGPT 指示

1. `executionId=4` 仍被 `engines.list` 标记为 `running`，但现有只读证据无法判定是实际存活引擎还是陈旧登记；
2. 官方文档没有提供只清理该失效登记而不停止 Bot.js/游戏的安全恢复方式；
3. 是否允许进一步执行更强诊断（例如受控重启 Bot.js 宿主、清理应用缓存/数据、或强制结束进程），以及是否允许重新同步 `button.js` 并做模块加载测试，需 ChatGPT 审核后指示；本阶段未擅自执行。
