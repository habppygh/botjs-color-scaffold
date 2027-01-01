# Phase 3.4.5：Bot.js 宿主一次受控重启报告

## 1. 结论摘要

**PASS（受控重启完成且重启后只读验证全部满足成功条件）**；该 PASS 为 Sub Agent 交付判定，最终审核由 ChatGPT 判定。

关键结果：

1. **执行了恰好一次受控重启操作**：
   - `adb -s 127.0.0.1:16384 shell am force-stop org.botjs.app` 执行 **1 次**，返回 `FORCE_STOP_EXIT=0`；
   - 启动 Activity 由设备实际查询 `cmd package resolve-activity --brief org.botjs.app` 和 `dumpsys package org.botjs.app` 的 `MAIN/LAUNCHER` 条目确认，为 `org.botjs.app/.feature.workspace.MainActivity`（未猜测）；
   - `adb -s 127.0.0.1:16384 shell am start -W -n org.botjs.app/.feature.workspace.MainActivity` 执行 **1 次**，返回 `Status: ok`、`LaunchState: WARM`、`TotalTime: 2775`、`AM_START_EXIT=0`。
2. **旧进程已退出**：重启前主进程 PID `2135`、脚本进程 PID `2137`；重启后均不存在（`OLD_2135=ABSENT`，`ps -p 2137` 无进程，logcat 明确记录 `Killing 2135`、`Killing 2137`）。
3. **新进程正常产生**：当前主进程 PID `5756`（`org.botjs.app`）、脚本进程 PID `5722`（`org.botjs.app:script`），另有 `5834` inputmethod、`5884` remote。
4. **Bot.js 主界面正常**：`topResumedActivity`、`ResumedActivity` 为 `org.botjs.app/.feature.workspace.MainActivity`；`mCurrentFocus`、`mFocusedApp` 均指向该 Activity；logcat 记录 `Displayed org.botjs.app/.feature.workspace.MainActivity: +2s775ms`。未截图/OCR（按任务书禁止）。
5. **MCP 已恢复**：使用已配对客户端名 `verify-agent` 成功 `initialize`，随后调用 `engines op=list` 返回 `{"count":0,"executions":[]}`。
6. **旧 `executionId=4` 已消失且无其他异常脚本**：重启前 `engines op=list` 为 `count=1`、唯一 `executionId=4`（`ocr-diag.js`）`state=running`；重启后 `count=0`、`executions=[]`。post logcat 中 8 行 `McpScriptRunner` 全部来自旧 PID `2137` 在重启前（10:44:52–10:57:26）的历史缓冲区日志（`engineId=5/6`），重启后（11:19 之后）新增 `McpScriptRunner` 行数为 0。

**需要如实记录的伴随状态变化**：

- `force-stop` 后，logcat 确认只杀 `org.botjs.app` 的 `2135`、`2137`、`2632`、`2648` 四个进程，并移除旧 MainActivity `t392`（`app died`）。
- 在 `am start` 之前、`force-stop` 后约 0.5–1.7 秒，Android 系统先后因 `NotificationListenerService`（11:19:31.202 启动 `5722 org.botjs.app:script`）与 `TrayContentProvider`（11:19:32.475 启动 `5756 org.botjs.app`）**自动拉起**了新的 Bot.js 进程；这不是第二次重启命令。
- `force-stop` 后至 `am start` 生效前，原已存在的游戏 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397` 短暂成为 `topResumedActivity`/`mCurrentFocus`；本次**未启动、停止或切换游戏**，也未向屏幕输入。
- 随后唯一一次 `am start -W` 将 Bot.js MainActivity 拉回前台（`t398`）。没有再执行任何重启或清理。

操作计数：

- 运行脚本：**0 次**
- 屏幕输入/点击/滑动/按键/ADB input：**0 次**
- 截图/OCR：**0 次**
- 设备文件修改/同步/删除：**0 次**
- 重启/强杀模拟器：**否**
- 启动/停止/切换游戏：**0 次**
- 调用 `engines.stop`/`engines.stop_all`/`engines.run_file`：**0 次**
- 安装/更新/更改插件：**0 次**
- 第二次重启 Bot.js：**否**

## 2. 基线与提交信息

- 基线 HEAD：`fe78b1e78dee83bd74b6dae40237df47df04109c`（Phase 3.4.4 报告提交）
- 本阶段证据提交 SHA：`6d70bc121448c5f4592b137822b32db5267ba8a1`（short `6d70bc1`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/fe78b1e78dee83bd74b6dae40237df47df04109c..6d70bc121448c5f4592b137822b32db5267ba8a1`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 重启前只读检查

| 检查项 | 结果 |
|---|---|
| 主进程 PID | `2135`（`org.botjs.app`，STIME `10:06:54`，ELAPSED `01:12:26`） |
| 脚本进程 PID | `2137`（`org.botjs.app:script`，STIME `10:06:54`，ELAPSED `01:12:26`） |
| 其他 Bot.js 进程 | `2632 org.botjs.app:remote`、`2648 org.botjs.app:inputmethod`（均 10:07:07） |
| `cmd package resolve-activity --brief org.botjs.app` | 尾部输出 `org.botjs.app/.feature.workspace.MainActivity` |
| `dumpsys package org.botjs.app` MAIN/LAUNCHER | `org.botjs.app/.feature.workspace.MainActivity filter 2f46a35`，Action `android.intent.action.MAIN`，Category `android.intent.category.LAUNCHER` |
| 当前 Activity / 焦点 | `topResumedActivity=ActivityRecord{4ed0ce u0 org.botjs.app/.feature.workspace.MainActivity t392}`；`mCurrentFocus=Window{4b9b7ab u0 org.botjs.app/org.botjs.app.feature.workspace.MainActivity}` |
| MCP `engines op=list`（重启前唯一一次） | `{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}` |

原始文本保存在 `evidence/phase-3.4.5-restart.raw.json` 的 `precheck` 节点。

## 4. 受控重启执行与时间线

| 时间（设备 logcat / 本地） | 事件 |
|---|---|
| 11:19:30.734 | `ActivityManager: Force stopping org.botjs.app appid=10052 user=0: from pid 5697`（对应唯一一次 `am force-stop org.botjs.app`，命令返回 `FORCE_STOP_EXIT=0`） |
| 11:19:30.734–30.929 | `Killing 2632` remote、`Killing 2137` script、`Killing 2135` main、`Killing 2648` inputmethod；`Force removing ActivityRecord{4ed0ce ... MainActivity t392 ...}: app died` |
| 11:19:31.202 | `Start proc 5722:org.botjs.app:script`，来源 service `org.botjs.app.NotificationListenerService`（系统自动拉起，非本次额外交付命令） |
| 11:19:32.475 | `Start proc 5756:org.botjs.app`，来源 content provider `net.grandcentrix.tray.provider.TrayContentProvider`（系统自动拉起） |
| `am start` 执行（紧接在 2 秒后只读检查之后） | 仅一次 `am start -W -n org.botjs.app/.feature.workspace.MainActivity`：`Status: ok`、`LaunchState: WARM`、`Activity: org.botjs.app/.feature.workspace.MainActivity`、`TotalTime: 2775`、`WaitTime: 2788`、`Complete`、`AM_START_EXIT=0` |
| 11:19:35.045 / 36.156 | `Start proc 5834:org.botjs.app:inputmethod`（InputAidlService）、`Start proc 5884:org.botjs.app:remote`（RemoteForegroundService） |
| 11:19:36.892 | `ActivityTaskManager: Displayed org.botjs.app/.feature.workspace.MainActivity: +2s775ms` |
| 11:19:39.182 | 出现 `org.botjs.app` 的 `botjs_mcp` 服务通知渠道记录（NotificationObserver） |
| `am start` 后 5 秒只读检查 | `MAIN_PIDOF=5756`、`SCRIPT_PIDOF=5722`；`5722` `S<` STIME `11:19:31` ELAPSED `00:10`；`5756` `S` STIME `11:19:32` ELAPSED `00:09`；`topResumedActivity=ActivityRecord{6ad50a6 ... MainActivity t398}`；`mCurrentFocus=Window{3f368a8 u0 org.botjs.app/org.botjs.app.feature.workspace.MainActivity}`；`mFocusedApp=ActivityRecord{6ad50a6 ... MainActivity t398}` |
| 重启后 MCP 恢复 | `adb forward --list`：`127.0.0.1:16384 tcp:19637 tcp:19637`；`Mcp-Init -ClientName 'verify-agent'` 成功；`engines op=list` 返回 `{"count":0,"executions":[]}` |

说明：`force-stop` 后、`am start` 前进行的只读检查已观察到新 PID `5756`/`5722` 以及游戏 `AppActivity` 暂时位于 `topResumedActivity`/`mCurrentFocus`；这与 logcat 的系统自动拉起顺序一致。本次唯一的启动命令是随后的一次 `am start -W`，未额外执行 `am start`、`force-stop`、`monkey` 或其他启动操作。

## 5. 重启后验证结果

### 5.1 进程与界面

- 重启前：主 `2135`、script `2137`；重启后：主 `5756`、script `5722`，另有 `5834 inputmethod`、`5884 remote`。
- 旧 PID `2135` 不在 `pidof org.botjs.app`（`OLD_2135=ABSENT`）；`ps -p 2137` 仅返回表头无 2137 行。
- 主界面：`topResumedActivity`、`ResumedActivity` 均为 `org.botjs.app/.feature.workspace.MainActivity`；`dumpsys window` 的 `mCurrentFocus` 与 `mFocusedApp` 均指向该 MainActivity；logcat `Displayed ... MainActivity: +2s775ms`。
- 本阶段按任务书**没有截图或 OCR**，界面正常依据 `dumpsys activity activities`、`dumpsys window`、logcat 的 Displayed 记录综合判定。

### 5.2 MCP 与 `engines.list`

- ADB forward 保持 `127.0.0.1:16384 tcp:19637 tcp:19637`。
- 使用已配对名字 `verify-agent` 重新初始化 MCP 成功（session `195b1f6b-da6f-49f4-9a55-b5036eafe323`），未新建客户端名，未触发人工配对点击，未点击任何界面。
- 重启前 `engines op=list` 原始 MCP 响应：

```json
{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}
```

- 重启后 `engines op=list` 原始 MCP 响应：

```json
{"count":0,"executions":[]}
```

- 结论：旧 `executionId=4` 不再出现；当前无任何登记运行脚本，也无其他异常执行。
- post logcat 缓冲区中搜索 `McpScriptRunner` 得到 8 行，时间全部为 `10:44:52.183`–`10:57:26.491`、PID 全部为旧 `2137`（`engineId=5` 与 `engineId=6` 历史成功记录）；重启后 `11:19` 起新增 `McpScriptRunner` 记录为 **0 行**。

### 5.3 成功条件核对

| 任务书成功条件 | 结果 |
|---|---|
| 旧 PID `2135`/`2137` 退出 | 满足（logcat Killing 记录 + 当前 ps/pidof 不存在） |
| 新主进程/脚本 PID 产生 | 满足（`5756`、`5722`） |
| Bot.js 主界面正常并位于前台 | 满足（MainActivity resumed/focused，logcat Displayed） |
| MCP 恢复可用 | 满足（verify-agent initialize 成功并成功调用 engines.list） |
| 重启后 `engines.list` 不再出现旧 `executionId=4` | 满足（`count=0, executions=[]`） |
| 无其他异常脚本执行 | 满足（`executions=[]`；重启后无新增 McpScriptRunner 日志） |
| 仅一次受控重启，无二次重启 | 满足（`force-stop` 1 次、`am start` 1 次） |

## 6. 本阶段执行的命令/操作

1. 只读预检：`pidof`/`ps -A` 查询 Bot.js 进程；`cmd package resolve-activity --brief org.botjs.app`；`dumpsys package org.botjs.app ... MAIN/LAUNCHER`；`dumpsys activity activities`/`dumpsys window` 读取当前 Activity 与焦点。
2. MCP 重启前：一次 `engines op=list`。
3. 唯一一次 `adb -s 127.0.0.1:16384 shell am force-stop org.botjs.app`（输出 `FORCE_STOP_EXIT=0`）。
4. 只读检查 force-stop 后进程与当前 Activity（此时观察到系统自动拉起的 `5756`/`5722` 及短暂前台游戏 Activity）。
5. 唯一一次 `adb -s 127.0.0.1:16384 shell am start -W -n org.botjs.app/.feature.workspace.MainActivity`。
6. 等待 5 秒后只读检查 PID、`ps`、`dumpsys activity activities`、`dumpsys window`。
7. `adb -s 127.0.0.1:16384 logcat -d -v threadtime` 只读抓取日志到工作区，检索 Bot.js 重启相关原始行。
8. `adb forward --list` 只读确认转发；`Mcp-Init -ClientName 'verify-agent'` 连接 MCP；一次 `engines op=list`。

**本阶段没有执行**：任何脚本（`main.js`/`button.js`/`image.js`/`ocr.js`/`ocr-diag.js`/Phase 3.4.2 探测脚本均未运行）；任何屏幕输入/点击/滑动/按键；截图/OCR；停止/启动/切换游戏；修改/删除/同步设备文件；插件安装/更新；模拟器重启/强杀；`engines.stop`、`engines.stop_all`、`engines.run_file`；第二次 force-stop 或 am start。

## 7. 交付文件（仅新增 3 个）

| 文件 | 状态 | 说明 |
|---|---|---|
| `evidence/phase-3.4.5-restart.raw.json` | 新增 | 重启前 PID/Activity/`engines.list` 原始输出；唯一 force-stop 与 am start 原始输出；重启后 PID/Activity/window/MCP 原始响应；重启相关原始 logcat 关键行与 `McpScriptRunner` 缓冲说明 |
| `evidence/phase-3.4.5-result.json` | 新增 | 结构化结论（verdict=PASS、受控重启计数、进程前后对照、MCP 前后对照、伴随状态变化、成功条件核对、未确认项） |
| `reports/phase-3.4.5-host-restart.md` | 新增 | 本报告（随后单独提交） |

未修改生产代码、其他报告或既有证据；未打 ZIP。

## 8. 未确认/未执行事项

1. 未执行 Phase 3.4.6 Rhino 模块加载独立验证（按任务书不得提前执行）。
2. 未同步设备侧 `button.js`；设备侧旧 MD5 仍未更新（不在本阶段授权范围）。
3. 未验证长期运行后旧执行问题是否复发；本阶段只确认重启后当前 `engines.list` 为空、旧 PID 与旧 `executionId=4` 已消失。
4. 未进行截图/OCR 视觉确认界面文字（按任务书禁止）；主界面正常依据系统 Activity/Window/logcat 证据判定。
5. 后续是否进入 Phase 3.4.6 或业务链复测由 ChatGPT 审核决定。
