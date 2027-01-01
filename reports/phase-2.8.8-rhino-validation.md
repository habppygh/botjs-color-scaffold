# Phase 2.8.8 设备实测报告：截图权限申请流程（唯一一次执行，60 秒超时仍为 running，BLOCKED）

## 1. 结论摘要

- 已按 ChatGPT 批准执行**唯一一次**设备截图权限申请测试，使用已审核且未修改的 `tests/phase-2.8.7-request-permission.js`。
- 执行进展：
  - `$images`、`$images.getScreenCaptureOptions`、`$images.requestScreenCapture` 三项 API 检查均 PASS。
  - 调用 `$images.getScreenCaptureOptions()` 一次，未抛异常，返回 `null`（当前引擎未申请截图权限）。
  - 因查询返回 `null`，脚本按流程调用 `$images.requestScreenCapture({orientation: 1, async: false})` 一次（日志已记录“开始调用”和申请参数）。
  - 调用后脚本在 MCP 等待窗口 60 秒内未返回；MCP 原始状态为 `status: "running"`，`durationMs: 60075`，`hint: "still running after 60000 ms; script_stop with executionId 7 stops it"`。
  - 随后只读查询 `engines op=list` 显示 `executionId 7` 仍为 `running`。
- 因此本次**没有拿到申请 API 的最终返回值（true/false/异常均未观察到）**，脚本也没有输出最终状态行（`REQUEST_SUCCESS` / `REQUEST_FAILED` 均未出现）。
- 按 ChatGPT 任务书：“执行中断、超时或出现非预期行为 → BLOCKED，不补救”。本次表现为调用申请 API 后 60 秒超时仍未结束，本阶段记为 **BLOCKED**，未重试、未再次运行、未停止/修改脚本、未手动补救、未换 API。
- 明确确认：本次**没有截图、没有游戏输入、没有点击、没有 ADB/Root/shell/input/click、没有调用 `$images.stopScreenCapture()`、没有调用 `captureScreen()` 或 `$automator.takeScreenshot()`、没有自动处理系统授权弹窗**。

## 2. 设备与运行环境信息

### 2.1 MCP `device op=info`（执行前查询）

| 项目 | 值 |
|---|---|
| 品牌 / 型号 | Samsung / SM-A5260（device `a52xq`） |
| Android 版本 / SDK | Android 12 / SDK 32 |
| 屏幕参数 | width 720，height 1280，density 2，densityDpi 320，rotation 0，rotationDegrees 0 |
| 屏幕状态 | screenOn true，无障碍 running true |
| 宿主包名 | `org.botjs.app` |
| 宿主 versionName | `1.0.5` |
| 宿主 versionCode | `10005` |

### 2.2 Rhino 引擎信息

- MCP 执行原始 JSON：`engine: "rhino"`，`name: "phase-2.8.7-request-permission.js"`，`workingDirectory: "/storage/emulated/0/botjs/mcp"`。
- 与 Phase 2.8.6 相同，MCP `device op=info` 与执行原始 JSON 未提供独立 Rhino 运行时版本号字段，本报告不补写。
- 宿主版本如实记录为 MCP 实际返回值 `1.0.5`（versionCode 10005），不预设或改写为 1.0.4。

## 3. 脚本部署核对

| 项目 | 结果 |
|---|---|
| 脚本来源 | GitHub 已审核版本 `tests/phase-2.8.7-request-permission.js`（未修改） |
| 设备部署路径 | `/storage/emulated/0/botjs/mcp/tests/phase-2.8.7-request-permission.js` |
| 设备文件大小 | 7270 字节（与仓库一致） |
| 设备脚本 MD5 | `086097E00D697EFF37C5627941436254`（与仓库一致） |
| 是否临时修改脚本 | 否 |
| 是否用其他脚本代替 | 否 |
| 执行次数 | 1 次（`executionId 7`） |

## 4. MCP 唯一一次执行原始字段

| 字段 | 值 |
|---|---|
| `executionId` | 7 |
| `scriptExecutionId` | 7 |
| `name` | `phase-2.8.7-request-permission.js` |
| `engine` | `rhino` |
| `workingDirectory` | `/storage/emulated/0/botjs/mcp` |
| `status` | `running`（60 秒等待窗口结束时仍在运行） |
| `waited` | `true` |
| `waitMs` | 60000 |
| `durationMs` | 60075 |
| `resultReported` | `false` |
| `consoleCount` | 10 |
| `consoleTruncated` | `false` |
| `hint` | `still running after 60000 ms; script_stop with executionId 7 stops it` |
| 原始 JSON 独立 `exception` 字段 | **未提供**（原始返回对象中没有该字段，不写成 null） |

补充只读状态确认：等待 5 秒后执行 `engines op=list` 返回 `count: 1`，`[{executionId: 7, state: "running"}]`；本 Agent 未执行 `script_stop` 或任何补救操作。

## 5. 完整 console 日志（10 条，未截断）

```text
开始运行[/storage/emulated/0/botjs/mcp/tests/phase-2.8.7-request-permission.js]
[TEST] PASS: 全局对象 $images 存在
[TEST] PASS: 接口 $images.getScreenCaptureOptions 存在且为 function
[TEST] PASS: 接口 $images.requestScreenCapture 存在且为 function
[TEST] 开始调用 $images.getScreenCaptureOptions()（只调用一次）
[TEST] PASS: $images.getScreenCaptureOptions() 调用未抛异常
[TEST] 查询结果: null（当前引擎未申请截图权限）
[TEST] PASS: 查询结果符合预期（null 或 object）
[TEST] 开始调用 $images.requestScreenCapture(options)（只调用一次）
[TEST] 申请参数: orientation=1（竖屏）, async=false（非异步）
```

日志截至第 10 条后没有任何后续输出：没有申请结果日志（true/false/异常均未打印）、没有调度汇总行、没有最终状态行。

## 6. 权限查询与权限申请结果

| 项目 | 观察结果 |
|---|---|
| 状态查询 API 调用次数 | 1 次（日志明确“只调用一次”，之后进入申请分支） |
| 状态查询返回结果 | `null`（当前引擎未申请截图权限） |
| 状态查询是否抛异常 | 否（PASS） |
| 权限申请 API 调用次数 | 1 次（日志记录“开始调用 $images.requestScreenCapture(options)（只调用一次）”） |
| 申请参数 | `orientation=1`（竖屏），`async=false`（非异步） |
| 权限申请返回结果 | 未在 60 秒等待窗口内返回；执行状态为 `running`，无最终返回值日志 |
| 是否重试 | 否 |
| 脚本最终状态 | 无（未输出 `PHASE 2.8.7 REQUEST_SUCCESS` / `REQUEST_FAILED` / `FAILED`；MCP 状态为 `running`） |

## 7. 用户弹窗交互情况（如实记录）

- 本 Agent 只能读取 MCP 返回的 JSON 与 console 日志，未截屏、未查看设备画面、未注入任何点击或按键。
- 脚本在调用 `$images.requestScreenCapture({orientation: 1, async: false})` 后 60 秒内未返回，表现为调用阻塞等待；**本 Agent 无法确认系统授权弹窗是否实际显示在设备屏幕上**。
- 本 Agent **未收到用户关于“已看到弹窗”或“已本人确认/拒绝”的反馈**，因此“用户是否看到弹窗”与“是否本人确认”均记录为：**无法确认 / 未收到确认信息**。
- 脚本没有点击、确认、拒绝或以任何方式操作弹窗；本 Agent 也没有点击或处理弹窗，没有调用 `script_stop`。
- 如后续用户看到弹窗，是否确认由用户本人决定；本报告不把任何推测写成事实。

## 8. 阶段边界与禁止操作确认

| 检查项 | 确认 |
|---|---|
| 仅执行一次已审核脚本 | 是 |
| 是否修改脚本后重新执行 | 否 |
| 是否再次运行脚本或重试 | 否 |
| 是否自动点击/确认/处理系统授权弹窗 | 否（脚本与本 Agent 均未操作） |
| 是否调用 `captureScreen()` 或任何截图 API | 否；本次未产生截图证据，也未执行截图 |
| 是否启动游戏 | 否 |
| 是否调用 ADB、Root、shell、input、click | 否 |
| 是否调用 `$images.stopScreenCapture()` | 否 |
| 是否申请失败后手动补救或换 API | 否 |
| 是否调用 `script_stop` 或修改执行状态 | 否 |
| 是否修改任何业务代码或已审核测试脚本 | 否（`image.js` MD5 仍为 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`，测试脚本 MD5 仍为 `086097E00D697EFF37C5627941436254`） |
| 是否发生设备输入或游戏输入 | 否 |

## 9. 按验收标准判定

| 结果 | ChatGPT 任务书裁定 | 本次实际 |
|---|---|---|
| 已有权限，输出 ALREADY_GRANTED | PASS | 未发生（查询返回 null） |
| 返回 null，用户确认后申请 API 返回 true | PASS | 未观察到，申请调用后 60 秒仍 running |
| 返回 false、抛异常、API 不存在 | BLOCKED，保留证据，不重试 | 未观察到 false/异常/API 缺失；但出现执行超时 |
| 执行中断、超时或出现非预期行为 | BLOCKED，不补救 | **发生：MCP 60 秒超时，status=running，无最终返回** |
| 实际发生截图或设备输入 | 违反阶段边界，拒收 | 未发生 |

**本阶段判定：BLOCKED（执行超时，脚本仍为 running，无最终返回结果，不重试、不补救）。**

特别说明：即使后续观察到申请成功，也只代表权限申请流程通过，不代表真实截图已成功，也不代表 Phase 2.8 真实截图识别通过。

## 10. 证据文件与 MD5

| 文件 | 说明 | MD5 |
|---|---|---|
| `evidence/phase-2.8.8-rhino-validation.raw.json` | MCP 原始执行结果（包含 status=running、hint、10 条 console） | `E5D77212768B549FB9CC188950309F48` |
| `evidence/phase-2.8.8-rhino-validation.log` | 从原始 JSON 提取的完整 console 日志 10 条 | `0E5C5A64BD5F524FD00D4094348F9FB6` |
| `reports/phase-2.8.8-rhino-validation.md` | 本报告 | 见交付消息 |

## 11. Git 提交与 Compare

- 基线：`d2f46e339a30b5c8035f39704f6950eb9dc2b268`（Phase 2.8.7 静态报告 / 最终 HEAD）
- 第一次提交（raw JSON + log）：`a3d90bde3252a890ef2953ffa8b4c9d05a634be4`
- 第二次提交（本报告）：随后单独提交
- 最终 HEAD：在交付消息中提供，并以 GitHub main 为准
- Compare 基线到最终 HEAD：仅新增以下三个文件，不修改任何业务代码或已审核测试脚本：
  - A `evidence/phase-2.8.8-rhino-validation.raw.json`
  - A `evidence/phase-2.8.8-rhino-validation.log`
  - A `reports/phase-2.8.8-rhino-validation.md`
