# Phase 3.4.22-R1 — 前台状态恢复与预检重建报告

- **执行日期**：2027-01-01（UTC+8）
- **阶段性质**：仅恢复既有游戏任务前台并重建 Phase 3.4.22 只读门禁；**不截图、不创建探测脚本、不执行 `engines.run_file`、不点击游戏**
- **仓库**：`habppygh/botjs-color-scaffold`，分支 `main`
- **基线 HEAD**：`93e8460549ced62d8be55f976424bbc9363122ae`
- **设备**：MuMu 模拟器，Android 12 / SDK 32，720×1280，ADB 序列号 `127.0.0.1:16384`
- **Bot.js 宿主基线**：`org.botjs.app` 1.0.5 / 10005（本轮未重装、未重启、未修改）
- **MCP 客户端**：历史已配对名称 `verify-agent`
- **最终结论**：**PASS（预检重建成功；尚未执行 Phase 3.4.22 截图采集，仍待架构师批准）**

---

## 1. 阶段背景与授权范围

Phase 3.4.22 原始任务书要求执行前当前前台必须是游戏 `com.ninestudio.qycs.cn`。在执行前预检连接 MCP 时，使用了新的客户端名称 `phase-3.4.22-precheck`，触发 Bot.js 的 `PAIRING_REQUIRED` 并弹出 `PairingConfirmActivity`。按任务书“ADB input = 否”的要求，没有点击配对弹窗；弹窗超时后前台变成 `org.botjs.app/.feature.workspace.MainActivity`，因此原始 Phase 3.4.22 按 BLOCKED 收口，未创建探测脚本、未执行 `engines.run_file`、未产生截图。

架构师随后下发 **Phase 3.4.22-R1**，明确授权：

1. 使用历史已配对客户端 `verify-agent` 连接 MCP；
2. 执行 `engines(op=list)` 确认无残留脚本；
3. 只读检查当前前台 Activity、游戏进程、Bot.js 无障碍服务；
4. **允许一次** `adb shell am start`，将既有游戏任务切回前台；
5. 恢复后重新核对所有只读门禁；
6. **只新增并提交本报告**，不创建截图和探测脚本，不修改生产代码。

---

## 2. 恢复前状态（R1 起始快照）

所有检查均通过 ADB 只读命令和 MCP `engines(op=list)` 完成，未进行任何输入或状态修改。

| 检查项 | 恢复前实测结果 |
|---|---|
| ADB 连接 | `device` |
| Android 版本 | `12` |
| SDK | `32` |
| 屏幕 | `Physical size: 720x1280` |
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ad50a6 u0 org.botjs.app/.feature.workspace.MainActivity t398}`；`ResumedActivity` 同项 |
| 当前无障碍活动窗口 | `title=Bot.js`、`taskId=398`、`focused=true`、`active=true` |
| 游戏任务 | `Task{8190355 #397 type=standard A=10051:com.ninestudio.qycs.cn}`，`visible=false`、`visibleRequested=false`，处于后台 |
| 游戏 Activity | `ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}` |
| 游戏进程 | PID `4631`，进程名 `com.ninestudio.qycs.cn`；`/proc/4631/stat` 的 starttime（字段 22）为 `301651` |
| MCP 客户端 | `verify-agent`，会话 `c7b30400-1771-4b59-9cda-3aba7e1d6739`；**未触发配对弹窗**，无 `PAIRING_REQUIRED` |
| `engines.list`（恢复前） | `{"count":0,"executions":[]}`；`isError=false` |
| 无障碍服务开关 | `settings get secure accessibility_enabled` = `1` |
| 已启用无障碍服务配置 | `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher:org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService` |
| `dumpsys accessibility` Bound services | 包含 `Service[label=AutoJs6, ...]` 与 `Service[label=Bot.js, capabilities=251, eventTypes=TYPES_ALL_MASK, ...]` |
| 设备 `auto.js` SHA-256 | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2`，与仓库基线 `auto.js` 一致 |
| 目标输出文件 `/storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png` | `No such file or directory`（不存在） |

结论：除“当前前台不是游戏”外，其他门禁项均正常，且游戏任务、Activity 记录和游戏进程均仍存在。

---

## 3. 唯一一次前台恢复操作

执行了本阶段唯一一次状态切换命令：

```text
C:\Program Files\Netease\MuMu\nx_main\adb.exe -s 127.0.0.1:16384 shell am start -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity
```

原始输出：

```text
Starting: Intent { cmp=com.ninestudio.qycs.cn/com.cocos.game.AppActivity }
Warning: Activity not started, its current task has been brought to the front
EXIT_CODE=0
```

关键点：`Warning: Activity not started, its current task has been brought to the front` 表明 Android 没有新启动 Activity，而是将既有 Task #397 切到前台。未使用 `force-stop`、`kill`、`am stop`、清除数据或重启应用。

---

## 4. 恢复后只读门禁复核

| 检查项 | 恢复后实测结果 | 判定 |
|---|---|---|
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同项 | 通过 |
| 前台包名 / 窗口焦点 | `mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；`mFocusedApp=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}` | 通过 |
| 游戏任务可见性 | `Task{8190355 #397 type=standard A=10051:com.ninestudio.qycs.cn}`，`visible=true`、`visibleRequested=true`、`mode=fullscreen` | 通过 |
| 游戏 Activity 正常 | `ActivityRecord{6ac9474 ... AppActivity t397}` 与恢复前为同一记录；窗口 `Window{c27eb70 ... AppActivity}` | 通过 |
| 无障碍活动窗口 | `Window[AccessibilityWindowInfo[title=次神：光之觉醒, displayId=0, id=42, taskId=397, type=TYPE_APPLICATION, ... focused=true, active=true, bounds=Rect(0, 0 - 720, 1280)]]` | 通过 |
| 游戏进程与 PID | PID `4631`，与恢复前相同 | 通过 |
| 进程 starttime | `/proc/4631/stat` 字段 22 仍为 `301651`，与恢复前相同，确认未重启进程 | 通过 |
| `engines.list`（恢复后） | `{"count":0,"executions":[]}`；`isError=false`；无残留脚本 | 通过 |
| 无障碍服务 | `accessibility_enabled=1`；Bound services 仍包含 `AutoJs6` 与 `Bot.js`；Enabled services 配置与恢复前一致 | 通过 |
| 设备 `auto.js` SHA-256 | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 通过 |
| 目标输出文件 | 仍不存在：`ls: /storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png: No such file or directory`（`ls` 退出码 1） | 通过 |
| Android / 屏幕 | Android 12 / SDK 32 / 720×1280，与恢复前一致 | 通过 |

补充：`dumpsys accessibility` 中 `Enabled services` 列表本身显示的是 `org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService` 与 AutoJs6 服务；同时 `Bound services` 明确显示 `Service[label=Bot.js, capabilities=251, eventTypes=TYPES_ALL_MASK]` 正在运行并启用。该状态与恢复前完全一致，满足“Bot.js 无障碍服务仍启用”的门禁。

---

## 5. MCP 原始结果摘录

恢复前：

```json
{"id":2,"result":{"content":[{"text":"{\"count\":0,\"executions\":[]}","type":"text"}],"isError":false,"structuredContent":{"count":0,"executions":[]}},"jsonrpc":"2.0"}
```

恢复后（复用同一 MCP 会话，不重新配对）：

```json
{"id":3,"result":{"content":[{"text":"{\"count\":0,\"executions\":[]}","type":"text"}],"isError":false,"structuredContent":{"count":0,"executions":[]}},"jsonrpc":"2.0"}
```

两次均无 `PAIRING_REQUIRED`，客户端名称均为 `verify-agent`。

---

## 6. 严格停止条件核对

| 停止条件 | 结果 |
|---|---|
| 游戏 Activity 无法正常切回前台 | 未触发；已切回 |
| 需要停止、重启或重新安装应用才能恢复 | 未触发；只执行一次 `am start`，既有任务切前台 |
| 需要修改系统设置 | 未触发；零修改 |
| 需要用户手动点击 | 未触发；无任何点击 |
| 再次出现未授权的 MCP 配对弹窗 | 未触发；使用已配对 `verify-agent`，无配对弹窗 |
| 游戏进程消失或状态无法确认 | 未触发；PID `4631` 与 starttime `301651` 均与恢复前一致 |

---

## 7. 操作计数与偏差记录

| 操作 | 次数 | 说明 |
|---|---:|---|
| MCP `initialize` | 1 | 客户端名称 `verify-agent`，历史已配对 |
| MCP `engines(op=list)` | 2 | 恢复前、恢复后各一次，均返回 `count:0` |
| `adb shell am start` | 1 | 唯一一次状态切换：`am start -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，退出码 0 |
| ADB 只读检查 | 多次 | `get-state`、`getprop`、`wm size`、`dumpsys activity activities`、`dumpsys window windows`、`dumpsys accessibility`、`settings get`、`pidof`、`cat /proc/<pid>/stat`、`sha256sum`、`ls -l` |
| ADB input | 0 | 无点击、无按键、无文本输入、无手势 |
| `force-stop` / `kill` / `am stop` / 重启应用 | 0 | 无 |
| 系统设置修改 | 0 | 无 |
| 游戏点击 / 游戏输入 | 0 | 无 |
| `engines.run_file` | 0 | 未执行任何脚本 |
| 新建 Phase 3.4.22 探测脚本 | 0 | 未创建 |
| 截图（`captureScreen` / ADB screencap / MCP screen） | 0 | 本阶段未创建任何截图 |
| OCR / `button.find()` / 多点找色 | 0 | 无 |
| 生产代码修改 | 0 | `auto.js`、`image.js`、`button.js`、`input.js`、`ocr.js`、`main.js`、`app.js` 均未修改 |
| 已有测试文件修改 | 0 | 无 |
| ZIP 打包 | 0 | 无 |

### 偏差记录

- 恢复前首次执行本地检查脚本时，PowerShell 保留变量 `$pid` 导致本地赋值报错；该命令在报错前只执行了只读检查，没有执行任何状态变更。随后改用 `$gpid` 完成剩余只读检查；不构成设备操作偏差。
- 目标文件不存在时 `ls` 返回退出码 1，这是预期结果（文件不存在），不是执行失败。
- 本阶段未对 `dumpsys window windows` 的空匹配结果作额外推断；前台判定采用 `dumpsys activity activities` 的 `topResumedActivity`、`ResumedActivity`、`mCurrentFocus`、`mFocusedApp` 以及 `dumpsys accessibility` 的活动窗口和焦点信息，多处一致。

---

## 8. 文件范围与提交说明

- 基线 HEAD：`93e8460549ced62d8be55f976424bbc9363122ae`
- 本阶段**仅新增**：`reports/phase-3.4.22-r1-precheck.md`
- 未修改任何生产代码、已有测试、`auto.js`、`main.js`、`image.js`、`button.js`、`input.js`、`ocr.js`、`app.js`
- 未修改历史证据和既有 Helper
- 未生成 `tests/phase-3.4.22-capture-clean-screen.js`
- 未生成 `evidence/phase-3.4.22-screen.png` 或 `evidence/phase-3.4.22-result.json`
- 结论：**Phase 3.4.22-R1 预检重建 PASS；等待架构师审核后另行批准原 Phase 3.4.22 截图采集任务。**
