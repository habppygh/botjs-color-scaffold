# Phase 2.8.6 设备实测报告：截图权限状态查询 API Rhino 只读验证

## 1. 结论

- 已按 ChatGPT 批准执行**唯一一次**只读设备验证。
- 测试脚本：`tests/phase-2.8.5-permission-status.js`（已审核版本，未做任何修改）。
- 实测结果：
  - `$images` 存在：PASS
  - `$images.getScreenCaptureOptions` 存在且为 `function`：PASS
  - 调用 `$images.getScreenCaptureOptions()` 一次，未抛异常：PASS
  - 返回值为 `null`，脚本记录“当前引擎未申请截图权限”，按官方定义判为有效状态：PASS
  - `getScreenCaptureOptions 调用次数: 1`
  - 汇总：`4 PASS / 0 FAIL`
  - 最终输出：`PHASE 2.8.5 PERMISSION STATUS SUCCESS`
- 结论：Bot.js 当前设备环境的第一代 Rhino 引擎**支持** `$images.getScreenCaptureOptions()`；该 API 可正常调用；当前脚本引擎的截图权限状态为“未申请截图权限”（返回 `null`）。这与 Phase 2.8.3 中 `captureScreen()` 抛出 `SecurityException: No screen capture permission` 的现象一致。
- 本阶段**未申请权限、未触发系统授权窗口、未截图、未进行任何设备输入、未操作游戏、未重试**。

## 2. 设备与运行环境信息

### 2.1 MCP `device op=info` 返回摘要

| 项目 | 返回值 |
|---|---|
| 设备品牌/型号 | Samsung SM-A5260（`a52xq`） |
| Android 版本 / SDK | Android 12 / SDK 32 |
| 屏幕 | 720 × 1280，densityDpi 320，rotation 0 |
| 无障碍服务 | `running: true` |
| 宿主包名 | `org.botjs.app` |
| 宿主 versionName | `1.0.5` |
| 宿主 versionCode | `10005` |

**版本说明：** 任务书阶段名写的是 Bot.js Pro 1.0.4，但本次 MCP `device op=info` 实际返回宿主 versionName 为 `1.0.5`、versionCode 为 `10005`。报告如实记录设备 MCP 元数据返回值，不将其改写为 1.0.4；该版本差异供 ChatGPT 审核确认。

### 2.2 Rhino 引擎信息

- MCP 执行原始 JSON 提供：`engine: "rhino"`、`name: "phase-2.8.5-permission-status.js"`、`workingDirectory: "/storage/emulated/0/botjs/mcp"`。
- MCP 原始执行 JSON 与 `device op=info` 未提供独立的 Rhino 运行时版本字段；本报告不补写未获得的版本号。
- MCP `engines op=catalog` 与 `engines op=list` 当时均返回 `count: 0`（无运行中脚本）。

## 3. 执行前部署核对

| 项目 | 结果 |
|---|---|
| 设备部署路径 | `/storage/emulated/0/botjs/mcp/tests/phase-2.8.5-permission-status.js` |
| 部署方式 | MCP `files op=mkdir path=tests` 创建 tests 目录，MCP `files op=write` 写入已审核脚本原文，未做任何临时修改 |
| 设备脚本大小 | 4659 字节（与仓库一致） |
| 设备脚本 MD5 | `53CF305D050171975C02BB2CB8318A8E`（与仓库一致） |
| 是否修改测试脚本/API/参数 | 否 |
| 执行次数 | 仅 1 次 |

## 4. MCP 唯一一次执行原始字段

| 字段 | 值 |
|---|---|
| 运行文件 | `tests/phase-2.8.5-permission-status.js` |
| 设备绝对路径 | `/storage/emulated/0/botjs/mcp/tests/phase-2.8.5-permission-status.js` |
| `executionId` | 6 |
| `scriptExecutionId` | 6 |
| `name` | `phase-2.8.5-permission-status.js` |
| `engine` | `rhino` |
| `workingDirectory` | `/storage/emulated/0/botjs/mcp` |
| `status` | `finished` |
| `waited` | `true` |
| `waitMs` | 60000 |
| `durationMs` | 514 |
| `resultReported` | `false` |
| `consoleCount` | 10 |
| `consoleTruncated` | `false` |
| 原始 JSON 独立 `exception` 字段 | **未提供**（原始返回对象中没有该字段，报告不写成 null） |

## 5. 完整 console 日志（10 行）

```text
开始运行[/storage/emulated/0/botjs/mcp/tests/phase-2.8.5-permission-status.js]
[TEST] PASS: 全局对象 $images 存在
[TEST] PASS: 接口 $images.getScreenCaptureOptions 存在且为 function
[TEST] 开始调用 $images.getScreenCaptureOptions()（只调用一次）
[TEST] PASS: $images.getScreenCaptureOptions() 调用未抛异常
[TEST] 当前引擎未申请截图权限
[TEST] PASS: 返回值符合官方定义：null（未申请截图权限）或 object（截图配置对象）
[TEST] getScreenCaptureOptions 调用次数: 1
[TEST] 通过: 4，失败: 0
[TEST] PHASE 2.8.5 PERMISSION STATUS SUCCESS
```

## 6. 实测结果明细

| 检查项 | 实际结果 |
|---|---|
| `$images` 是否存在 | 存在（PASS） |
| `$images.getScreenCaptureOptions` 是否为 function | 是（PASS） |
| API 实际调用次数 | 1 次 |
| 调用是否抛异常 | 否（PASS） |
| 返回值类型 | `null`（脚本日志明确“当前引擎未申请截图权限”） |
| 是否返回 object 配置 | 否，返回 null，未进入 width/height/orientation/density/async 字段读取分支 |
| 返回值有效性检查 | PASS（null 为官方定义有效状态） |
| PASS/FAIL 统计 | 4 PASS / 0 FAIL |
| 最终结果标记 | `PHASE 2.8.5 PERMISSION STATUS SUCCESS` |

## 7. 路线判定（按 ChatGPT 任务书）

- 实测结果为 **API 返回 null**，且 API 存在、调用未抛异常：对应后续路线为“进入截图权限申请流程的静态设计和审核，之后另行审批设备授权”。
- 本阶段没有因返回 null 而申请权限，也没有调用任何截图 API。
- 未自行进入下一阶段，等待 ChatGPT 根据报告决定下一阶段任务书。

## 8. 执行纪律与禁止操作确认

- 仅执行一次已审核脚本：是
- 未修改测试脚本、API、参数：是
- 未调用 `requestScreenCapture()` 或 `$images.requestScreenCapture()`：是
- 未调用 `$images.stopScreenCapture()`：是
- 未调用 `captureScreen()` 或 `$images.captureScreen()`：是
- 未调用 `$automator.takeScreenshot()`：是
- 未申请权限、未触发系统授权窗口、未截图：是
- 未启动游戏、未操作游戏界面、未点击任何按钮：是
- 未调用 ADB、Root、input 或其他真实设备输入：是
- 未重试、未补救：是
- 未修改任何业务代码文件（`image.js` 等保持原样）：是

## 9. 证据文件与 MD5

| 文件 | 说明 | MD5 |
|---|---|---|
| `evidence/phase-2.8.6-rhino-validation.raw.json` | MCP 原始执行 JSON（`Mcp-Tool` 返回对象序列化保存） | `5F8FA85A416AA6D16DF2D1253CE397A4` |
| `evidence/phase-2.8.6-rhino-validation.log` | 从原始 JSON 提取的完整 console 日志 10 行 | `52E2E37663DDBA871059776AAB09F163` |
| `reports/phase-2.8.6-rhino-validation.md` | 本报告 | 见提交后交付消息 |

## 10. Git 提交说明

- 基线：`79ba52c1c2a4575b3933eb7688d215262c44d46d`（Phase 2.8.5 静态报告）
- 本阶段仅新增上述三份证据/报告文件，未修改脚本与业务代码。
- 提交 SHA、最终 HEAD 与 Compare 文件清单在交付消息中提供，并以 GitHub main 为准。
