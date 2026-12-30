# Phase 1.0 · app.js 应用名称启动与包名降级 实测报告

- 阶段：Phase 1.0
- 结果：**PASS（名称启动成功路径实测通过；包名降级路径静态代码审核通过，未触发）**
- 时间：2026-12-30
- 环境：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏；Bot.js Pro 1.0.4；engine=rhino；无障碍 connected。

## 1. 修改了哪些文件

| 文件 | 说明 | 大小 / MD5（本地=设备） |
|---|---|---|
| `app.js` | 重写为可配置应用启动模块：顶部配置区 + 完整名匹配 + 名称启动 + 前台包名校验 + 包名降级 + 返回 `waitMs` | 5257 B / `C9244484865D70DE2DF3BFF1D6B57BE9`（设备 `c9244484865d70de2df3bff1d6b57be9`） |
| `main.js` | 调用新 `app.js`，用返回的 `waitMs` 等待，读最终前台包名/Activity，保存前后截图并输出成功/失败 | 2088 B / `35DE5CCFFE52B12FF595925F8F8B0775`（设备 `35de5ccffe52b12ff595925f8f8b0775`） |
| `auto.js` | **未修改** | MD5 `FCC53C761355A13E159BF834509DCFAC`（设备 `fcc53c761355a13e159bf834509dcfac`，未变） |

- 未创建 `input.js` / `image.js`，未实现点击、找图、多点找色。
- 变量声明全部为 ES5 `var`，只使用第一代 Rhino API。

## 2. 名称启动是否成功

- **成功**。
- 完整应用名获取：`app.getAppName("com.ninestudio.qycs.cn")` → `次神：光之觉醒`（日志 `[APP] 完整应用名: 次神：光之觉醒`）。
- 部分名称匹配：`APP_NAME = "光之觉醒"`，完整名包含该字符串 → 匹配成功（日志 `[APP] 部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒`）。
- 名称启动：`app.launchApp("次神：光之觉醒")` → 返回 `true`（日志 `[APP] Name launch result: true`）。
- 前台包名检查：最多 10 秒轮询，实际约 500ms 后进入 `com.ninestudio.qycs.cn`（日志 `[APP] 名称启动进入目标包: true`）。
- 返回结果：`{"success":true,"appName":"次神：光之觉醒","packageName":"com.ninestudio.qycs.cn","launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}`。
- 日志 `[APP] LAUNCH_METHOD: name`。

## 3. 是否触发包名降级

- **未触发**（名称启动成功，未调用 `app.launch(PACKAGE_NAME)`；`packageLaunchResult=false` 只是未调用时的默认值）。
- 静态代码审核（降级路径）：
  - 如果 `app.getAppName(PACKAGE_NAME)` 返回空 → 记录错误并返回 `success:false`，不启动任何应用。
  - 如果完整应用名不包含 `APP_NAME` → 记录错误并返回 `success:false`，不启动任何应用。
  - 如果 `app.launchApp(fullAppName)` 返回 `false` / 抛异常 / 10 秒内 `currentPackage()` 未变成目标包 → 记录原因，进入步骤 4，调用 `app.launch(PACKAGE_NAME)`，再同样检查前台包名；进入目标包返回 `launchMethod:"package"`，否则返回 `success:false, launchMethod:"failed"`。
  - 满足架构师要求：正常情况下名称启动成功，不为证明降级而故意制造失败或重复启动。

## 4. 最终包名和 Activity

- 脚本内最终读取：`currentPackage()` = `com.ninestudio.qycs.cn`，`currentActivity()` = `com.cocos.game.AppActivity`（等待 20000ms 后复查）。
- 脚本前 `adb shell input keyevent 3` 回桌面，`dumpsys activity activities` 确认 `topResumedActivity=app.lawnchair/.LawnchairLauncher`。
- 未点击「进入游戏」或任何游戏内控件；执行结束后游戏停在登录界面。

## 5. 等待时间

- 配置：`app.js` 顶部 `LAUNCH_WAIT_MS = 20000`。
- 主流程：`main.js` 读取 `launchResult.waitMs`（=20000）并 `sleep(20000)`；`main.js` 中**没有**写死 20000/30000 等固定等待常量（日志 `[MAIN] 等待游戏加载 20000 毫秒（来自 app.js 的 LAUNCH_WAIT_MS）`）。
- 实测总耗时 `durationMs = 25815`（含自动授权、启动前截图、启动校验约 0.5s、20000ms 等待、启动后截图）。

## 6. 截图校验结果

| 文件 | 大小 | 分辨率 | MD5（本地） | 说明 |
|---|---|---|---|---|
| `evidence/phase-1.0-before-launch.png` | 887828 B | 720×1280 PNG | `6D5F2CA34B39317E7EE022DC301DD43C` | 启动前桌面截图（`captureScreen(path)` 保存） |
| `evidence/phase-1.0-after-launch.png` | 1115408 B | 720×1280 PNG | `F564C65317D624A9E389DCD9C2D1CE03` | 启动后截图（`captureScreen()` + `saveTo()`），画面为「次神 光之觉醒」登录界面（LOGO、火车插画、绿色「进入游戏」按钮、底部健康游戏忠告与版号、MCP 悬浮卡片） |

- 脚本日志：`[MAIN] Screenshot saved: /storage/emulated/0/botjs/mcp/phase-1.0-after-launch.png`、`[MAIN] Screenshot size: 720x1280`。
- 截图由 adb pull 拉回本地 `evidence/`，只读校验，不影响设备状态。

## 7. MCP 执行结果

- 调用：`engines` → `op=run_file, path=main.js, timeoutMs=120000`（仅 1 次）。
- 结构化结果：`executionId=5`，`scriptExecutionId=5`，`name=main.js`，`engine=rhino`，`workingDirectory=/storage/emulated/0/botjs/mcp`，`status=finished`，`waited=true`，`durationMs=25815`，`consoleCount=34`，`consoleTruncated=false`，无 `exception` 字段。
- 原始记录：`evidence/phase-1.0-engines-run.raw.json`。
- 完整关键控制台输出（34 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 1.0 - Configurable App Launch Test
  ================================
  [AUTO] 开始自动授权
  [AUTO] 等待系统授权按钮
  [AUTO] 请求截屏权限
  [AUTO] 找到授权按钮
  [AUTO] 点击结果: true
  [AUTO] 截屏权限请求成功
  [MAIN] 保存启动前桌面截图
  ================================
  [APP] 可配置应用启动模块
  [APP] 配置 APP_NAME: 光之觉醒
  [APP] 配置 PACKAGE_NAME: com.ninestudio.qycs.cn
  [APP] 配置 LAUNCH_WAIT_MS: 20000
  [APP] 完整应用名: 次神：光之觉醒
  [APP] 部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒
  [APP] 步骤 2: 按完整名称启动 app.launchApp(次神：光之觉醒)
  [APP] Name launch result: true
  [APP] 步骤 3: 等待进入目标包名，最多 10000ms
  [APP] 名称启动进入目标包: true
  [APP] 名称启动成功，不调用包名降级
  [APP] LAUNCH_METHOD: name
  [MAIN] launchResult: {"success":true,"appName":"次神：光之觉醒","packageName":"com.ninestudio.qycs.cn","launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}
  [MAIN] 等待游戏加载 20000 毫秒（来自 app.js 的 LAUNCH_WAIT_MS）
  [MAIN] Final package: com.ninestudio.qycs.cn
  [MAIN] Final activity: com.cocos.game.AppActivity
  [MAIN] 保存启动后截图
  [MAIN] Screenshot saved: /storage/emulated/0/botjs/mcp/phase-1.0-after-launch.png
  [MAIN] Screenshot size: 720x1280
  [MAIN] PHASE 1.0 APP LAUNCH TEST SUCCESS
  ================================
  ```

## 8. 是否有异常

- **无异常**：MCP 返回无 exception，脚本正常执行到结尾；`app.getAppName` / `app.launchApp` 均未抛异常；截图正常保存；最终包名和 Activity 符合预期。

## 9. 是否严格只执行了一次

- **是**。仅调用一次 `engines.run_file path=main.js`；自动授权弹窗由 `auto.js` 自动点击；未手动点击授权弹窗；未点击「进入游戏」或任何游戏控件；未使用 ADB 输入/Shell 点击/RootAutomator；未重试、未二次执行、失败后未改动代码；未修改模拟器设置；未修改 `auto.js`；未安装依赖。
- 执行前仅用 `adb keyevent 3` 回桌面并只读查看前台 Activity（与之前阶段同做法），不参与脚本内启动/点击。

## 10. 验收表

| 编号 | 验收项目 | PASS 标准 | 实测 | 判定 |
|---|---|---|---|---|
| 1 | 完整名称获取 | 成功取得「次神：光之觉醒」 | `app.getAppName` 返回 `次神：光之觉醒` | PASS |
| 2 | 部分名称匹配 | 「光之觉醒」能匹配完整名称 | `光之觉醒 -> 次神：光之觉醒`，匹配成功 | PASS |
| 3 | 名称启动 | 能通过完整名称启动目标游戏 | `app.launchApp("次神：光之觉醒")` 返回 true，500ms 进入目标包 | PASS |
| 4 | 包名验证 | 最终包名为 `com.ninestudio.qycs.cn` | `com.ninestudio.qycs.cn` | PASS |
| 5 | Activity 验证 | 最终 Activity 为 `com.cocos.game.AppActivity` | `com.cocos.game.AppActivity` | PASS |
| 6 | 等待参数 | `main.js` 使用 `app.js` 返回的 `waitMs` | 使用 `waitMs=20000`，main.js 无重复固定等待常量 | PASS |
| 7 | 截图 | 启动前、启动后截图均有效 | 887828 B 720×1280；1115408 B 720×1280，后者为登录画面 | PASS |
| 8 | 代码兼容性 | 只用第一代 Rhino API，ES5 var | 全部 `var`；`app.*`、`currentPackage/currentActivity`、`captureScreen`、`sleep`、`log` | PASS |
| 9 | 旧功能保护 | `auto.js` MD5 不变 | `FCC53C761355A13E159BF834509DCFAC` 未变 | PASS |
| 10 | 启动降级 | 有明确的名称启动失败后包名降级逻辑 | 代码含步骤 4 包名降级 + 再次前台校验（本阶段未触发，静态审核通过） | PASS |

## 11. GitHub 交付

- 仓库：`habppygh/botjs-color-scaffold`
- 提交信息：`Phase 1.0: add configurable app launch with package fallback`
- 提交文件：`app.js`、`main.js`、`reports/phase-1.0-app-launch.md`、`evidence/phase-1.0-before-launch.png`、`evidence/phase-1.0-after-launch.png`、`evidence/phase-1.0-engines-run.raw.json`
- 提交 SHA：见本次 push 后 main 分支 HEAD（回报中给出）。

- 自我裁定：**PASS**