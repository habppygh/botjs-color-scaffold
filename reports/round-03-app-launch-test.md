# Phase 0.6 · App 启动封装测试报告

【Sub Agent 回报 · Phase 0.6】

## 1. 代码修改

- app.js：新增（362 字节，MD5 `4BEE72901B85C0066DC0574C562C8925`）。内容与架构师给出的完整代码一字未改：`module.exports = function () { var packageName = "com.ninestudio.qycs.cn"; ... var result = app.launch(packageName); ... return result; };`
- main.js：按架构师 Phase 0.6 完整代码整文件替换（1785 字节，MD5 `BC89E9A6138916528C3484D160418A2B`），一字未改。流程：require("auto.js") → autoGrant() → sleep(500) → captureScreen(before) → require("app.js") → launchGame() → sleep(500) → captureScreen(during) → 轮询 currentPackage() 最多 60 次×500ms → currentActivity() → sleep(500) → captureScreen(after) → 判定。
- auto.js 是否修改：否（本地与设备 MD5 均为 `FCC53C761355A13E159BF834509DCFAC`）。
- 文件 MD5：设备端 md5sum 与本地一致：app.js `4bee72901b85c0066dc0574c562c8925`；main.js `bc89e9a6138916528c3484d160418a2b`；auto.js `fcc53c761355a13e159bf834509dcfac`。

## 2. 设备环境

- Bot.js：Bot.js Pro 1.0.4
- Rhino：rhino（engines.run_file 返回 engine=rhino）
- 分辨率：720×1280（MuMu，Android 12 / SDK 32，density 320，竖屏）
- 当前前台（执行前）：`app.lawnchair` / `app.lawnchair.LawnchairLauncher`（Lawnchair 桌面）；无障碍 service=true, connected=true, state=connected

## 3. 自动授权

- 是否找到授权按钮：是（`[AUTO] 找到授权按钮`）
- 点击结果：true（`[AUTO] 点击结果: true`，btn.click() 直接成功）
- requestScreenCapture 结果：成功（`[AUTO] 截屏权限请求成功`）
- 说明：本次引擎启动时前台是桌面而不是 Bot.js，授权弹窗照常出现并被自动点击成功。

## 4. App 启动

- 游戏包名：com.ninestudio.qycs.cn
- app.launch 返回值：true
- currentPackage：com.ninestudio.qycs.cn
- currentActivity：com.cocos.game.AppActivity
- 等待耗时：Launch attempts = 3（约 1.5 秒）
- 是否有 exception：无
- 备注：app.launch 调用时 console 打印了官方提示「高版本Android 10系统中，在后台启动应用(包括类似launchApp, requestScreenCapture等多个函数)会失效…可以尝试授予"后台打开界面"权限」——这是文档提示文本，本次实际返回 true 且成功切到游戏前台。

## 5. 截图

- 启动前截图：`round-03-before-launch.png`，889975 字节，720×1280 PNG，MD5 `6BF0588289651B4434A008B6F44A979B`；人工确认：Lawnchair 桌面（星空壁纸、图标列表、可见「次神：光之觉醒」图标），带 MCP 悬浮卡片。
- 启动过程截图：`round-03-during-launch.png`，54666 字节，720×1280 PNG，MD5 `BDC19F7BF76BF1E74E89734E16D91C48`；人工确认：全黑（Cocos 启动黑屏，仅顶部状态信息条与 MCP 悬浮卡片可见）。
- 启动后截图：`round-03-after-launch.png`，46770 字节，720×1280 PNG，MD5 `1DBFD3A4218357C347F191598BA01A19`；人工确认：**画面仍为黑屏**（仅顶部状态信息条与 MCP 悬浮卡片可见，无游戏 LOGO/UI）。
- 图片尺寸、文件大小、MD5：均 720×1280 PNG，见上。
- 是否人工确认最终截图为游戏界面：**否**。脚本内 after 截图是在 currentPackage 变为目标包名后再 sleep(500) 截的（距 app.launch 约 2 秒），此时游戏还在引擎初始化，画面未渲染。
- 补充只读观察（非脚本产物，未改动任何代码/状态）：脚本结束后约 30 秒，我用 `adb exec-out screencap` 取证一张 `round-03-later-check.png`（约 1.1 MB），画面为「次神 光之觉醒」游戏加载页（LOGO、次神号插画、底部「加载配置中..」与版号信息）；同时 `dumpsys activity activities` 显示 `topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，logcat 显示 09:42:49 起 Cocos 着色器编译、09:42:52 SDK 初始化。即：游戏确实已在前台并渲染出游戏画面，只是比脚本的 2 秒等待更慢。

## 6. MCP 执行

- status：finished
- durationMs：5196
- 完整 console（26 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 0.6 - App Launch Test
  ================================
  [AUTO] 开始自动授权
  [AUTO] 等待系统授权按钮
  [AUTO] 请求截屏权限
  [AUTO] 找到授权按钮
  [AUTO] 点击结果: true
  [AUTO] 截屏权限请求成功
  [MAIN] 保存启动前桌面截图
  [APP] 开始启动次神：光之觉醒
  [APP] Package: com.ninestudio.qycs.cn
  高版本Android 10系统中，在后台启动应用(包括类似launchApp, requestScreenCapture等多个函数)会失效；某些定制即使在低版本Android也会有这种情况，可以尝试授予"后台打开界面"权限（如果有的话）
  [APP] Launch result: true
  [MAIN] 保存启动过程截图
  [MAIN] Launch attempts: 3
  [MAIN] Foreground package: com.ninestudio.qycs.cn
  [MAIN] Foreground activity: com.cocos.game.AppActivity
  [MAIN] 保存启动后截图
  [MAIN] APP LAUNCH TEST SUCCESS
  ================================
  ```
- 是否只执行一次：是。未手动点击图标，未手动点授权弹窗，未重跑，未改 API/启动方式，未并发其他脚本。

## 7. GitHub

- commit：见本次推送后 main 分支 HEAD（提交说明：Phase 0.6: add minimal app launch module）
- 新增文件：app.js、reports/round-03-app-launch-test.md、evidence/round-03-before-launch.png、evidence/round-03-during-launch.png、evidence/round-03-after-launch.png、evidence/round-03-engines-run.raw.json、evidence/round-03-later-check.png（adb 只读补拍，非脚本产物）
- 修改文件：main.js

## 8. 自我验收

| 序号 | 验收项目 | PASS 条件 | 实测 | 结果 |
|---|---|---|---|---|
| 1 | 自动授权 | 自动找到按钮并点击成功 | 找到按钮，click true，权限请求成功 | PASS |
| 2 | 启动前截图 | 正常保存，画面为桌面 | 889975 B，Lawnchair 桌面，含「次神：光之觉醒」图标 | PASS |
| 3 | 模块加载 | require("app.js") 成功 | [APP] 日志出现，无模块异常 | PASS |
| 4 | 启动调用 | app.launch() 返回 true | Launch result: true | PASS |
| 5 | 过程截图 | 正常保存，不覆盖其他截图 | 54666 B，独立文件；画面为启动黑屏 | PASS（文件层面） |
| 6 | 前台包名 | 最终为目标游戏包名 | com.ninestudio.qycs.cn（attempts=3） | PASS |
| 7 | 前台 Activity | 记录实际 Activity，确认进入游戏入口 | com.cocos.game.AppActivity | PASS |
| 8 | 启动后截图 | 正常保存，画面为游戏 | 文件正常保存 46770 B，但画面为黑屏，无法辨认游戏界面 | **未满足** |
| 9 | 日志 | 没有 exception，完整记录调用顺序 | finished，无 exception，26 行日志 | PASS |
| 10 | 执行纪律 | 只执行一次，无手动补救 | 只执行一次，无手动操作 | PASS |

- 10 项验收结果：9 项 PASS，第 8 项「启动后截图：画面为游戏」未满足。
- PASS / BLOCKED：**待架构师裁定**。核心链路（自动授权 + app.launch 返回 true + currentPackage/currentActivity 命中目标 + 游戏随后真实渲染——有 adb 只读补拍为证）均已通过；唯一缺口是脚本在 `currentPackage` 命中后仅等 2 秒就截图，早于 Cocos 首帧渲染（约 20 秒以上）。按纪律我未改代码、未重跑，请裁定是判 BLOCKED 还是调整等待时机后重测。