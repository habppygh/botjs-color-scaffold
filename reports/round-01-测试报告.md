# 第 1 轮测试报告（Phase 0.1 + Phase 0.2）

- 日期：2026-12-30
- 角色：ChatGPT = 主 Agent（框架架构师）；豆包 = Sub Agent（执行 + 测试 + 推送）
- 仓库：https://github.com/habppygh/botjs-color-scaffold
- 设备：MuMu 模拟器（上报 Samsung SM-A5260），Android 12 / SDK 32，720×1280，density 320，竖屏
- Bot.js Pro 1.0.4，无障碍 running=true，MCP `http://127.0.0.1:19637/mcp`
- 结论：**Phase 0.2 PASS**（按架构师验收表 8 项全部通过）

## 1. 本轮做了什么

1. 用 GitHub API（token 来自历史记录，未写入任何文件）创建公开仓库 `habppygh/botjs-color-scaffold`（默认分支 main）。
2. 把用户需求整理成提示词，发给 ChatGPT（主 Agent），收到 Phase 0.1 任务书。
3. 按任务书用 MCP `api_docs` + 官方文档核实第一代 Rhino API，原始要点见 `docs/round-01-API核实.md`，回传给 ChatGPT。
4. ChatGPT 审核通过，裁定 3 个不确定点，给出 `main.js` / `auto.js` 完整代码和 Phase 0.2 任务书。
5. 代码原样写入设备 MCP 工作目录 `/storage/emulated/0/botjs/mcp/`，单次真实设备测试，收集证据，推送 GitHub。

## 2. ChatGPT 的三个裁定

| 问题 | 裁定 |
|---|---|
| 系统弹窗搜索范围 | `auto.setWindowFilter(function(w){return true;})` |
| require 写法 | `require("auto.js")`（不带 `./`） |
| 截图保存 | `captureScreen(path)` 直接保存 PNG |

## 3. 实测记录（单次真实授权）

测试前状态：
- 通过 MCP `app launch` 把 Bot.js 切到前台（`mCurrentFocus=org.botjs.app/org.botjs.app.feature.workspace.MainActivity`），屏幕为 Bot.js 的「项目」文件列表页。
- 本次测试启动的是全新脚本引擎，未持有截屏授权；测试期间没有手动点「立即开始」，没有并发运行其它截图脚本。
- 只改了「AI 工作目录」内 `main.js`、`auto.js` 两个文件；未改模拟器设置。

过程证据（设备 logcat）：
- `09:19:35.874 ActivityTaskManager: START u0 {cmp=com.android.systemui/.media.MediaProjectionPermissionActivity} from uid 10052`（系统截屏授权弹窗出现）
- `09:19:36.116 ... Displayed com.android.systemui/.media.MediaProjectionPermissionActivity: +209ms`
- `09:19:36.594 DisplayDeviceRepository: Display device added: ... uniqueId="virtual:org.botjs.app,10052,ScreenCapturer,0" ... 720 x 1280`（授权通过、虚拟屏建立）
- `09:19:37.609 VirtualDisplayAdapter: Virtual display device released because media projection stopped: ScreenCapturer`（脚本引擎结束、权限释放）

执行日志（`engines op=run_file path=main.js`，engine=rhino，status=finished，durationMs=3849，console 16 行）：

```
开始运行[/storage/emulated/0/botjs/mcp/main.js]
================================
Bot.js Color Scaffold
================================
[AUTO] 开始自动授权
[AUTO] 等待系统授权按钮
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮
[AUTO] 点击结果: true
[AUTO] 截屏权限请求成功
[MAIN] 开始截取第一张图片
opencv initializing
opencv initialized: version 4.5.1
[MAIN] 截图保存位置: /storage/emulated/0/botjs/mcp/first.png
[MAIN] FIRST SCREENSHOT SUCCESS
================================
```

实际产物 `first.png`：
- 设备路径：`/storage/emulated/0/botjs/mcp/first.png`
- 大小：273411 字节，PNG，720×1280，MD5 `EBF7CBF98D166FFC98D962A7E54911DC`
- 内容：Bot.js「项目」文件列表页当前画面（有状态栏、路径 /storage/emulated/0、文件列表、MCP 悬浮卡片），非黑屏、非空、无授权弹窗残留。

## 4. Phase 0.2 验收表（架构师版）

| 检查项目 | 通过要求 | 实测 | 判定 |
|---|---|---|---|
| 模块加载 | `require("auto.js")` 成功 | 日志进入 `[AUTO] 开始自动授权`，无模块异常 | PASS |
| Rhino 执行 | 无语法错误 | `engine=rhino`，`status=finished`，`exception` 无 | PASS |
| 无障碍 | 服务正常 | `accessibility op=status`：service=true, connected=true, state=connected | PASS |
| 弹窗识别 | 找到正确的「立即开始」按钮 | `[AUTO] 找到授权按钮`；logcat 显示 MediaProjectionPermissionActivity 已显示 | PASS |
| 点击结果 | `click()` 或 `clickCenter()` 返回 true | `[AUTO] 点击结果: true`（走的就是 `btn.click()`，未触发 clickCenter 兜底） | PASS |
| 授权结果 | `requestScreenCapture()` 成功 | `[AUTO] 截屏权限请求成功`；虚拟屏已创建 | PASS |
| 截图结果 | first.png 正常生成 | 273411 B PNG 720×1280 | PASS |
| 画面验证 | 图片有效且授权弹窗已消失 | 已人工查看 first.png：正常 Bot.js 界面，无弹窗 | PASS |

## 5. 证据文件

- `evidence/run1_botjs_front.png` —— 测试前，Bot.js 前台（项目文件列表页）
- `evidence/run1_during_1800ms.png` —— 脚本执行前
- `evidence/run1_during_3000ms.png` —— 授权弹窗出现瞬间（画面变暗的授权遮罩；adbd 抓帧有延迟，窗体内容未完整落入这一帧）
- `evidence/run1_during_4500ms.png` —— 授权完成、弹窗已消失
- `evidence/run1_after.png` —— 脚本结束后的屏幕
- `evidence/first.png` —— 脚本自己用 `captureScreen(path)` 保存的第一张截图（核心产物）
- `evidence/engines_run_main.raw.json` —— MCP `engines.run_file` 原始返回
- `evidence/logcat_mediaprojection.txt` —— logcat 中 MediaProjection 授权弹窗生命周期记录

## 6. 三个不确定点的实测答案

1. 选择器搜索范围：按裁定加了 `auto.setWindowFilter(function(w){return true;})`，默认选择器 `textMatches(/允许|立即开始|统一/).findOne(10000)` 在弹窗出现后约 **0.56s** 命中并 `click()` 返回 true（弹窗从显示到被点灭约 0.5s）。
2. `require("auto.js")`（不带 `./`）在 Bot.js 1.0.4 Rhino 下**可用**。
3. `captureScreen(path)` **可直接保存 PNG**（调用前无需 images.save），保存后文件立即可读。

## 7. 备注

- 脚本引擎结束后截屏权限即被系统释放（logcat 09:19:37.609），说明每次新引擎运行都要重新走授权——auto.js 的价值在此。
- 未做重复/压力测试，未写测试框架，未改动其它文件。