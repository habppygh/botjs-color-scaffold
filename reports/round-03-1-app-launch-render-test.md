# Phase 0.6.1 · 游戏启动渲染等待与截图复测报告

【Sub Agent 回报 · Phase 0.6.1】

## 1. 代码修改

- main.js 文件大小 / MD5：2355 字节 / `D9BE413389853C45E1AA02A9DE11A4FD`（按架构师 Phase 0.6.1 完整代码整文件替换，一字未改；设备端 md5sum 一致：`d9be413389853c45e1aa02a9de11a4fd`）
- app.js 是否修改：否（MD5 `4BEE72901B85C0066DC0574C562C8925`）
- auto.js 是否修改：否（MD5 `FCC53C761355A13E159BF834509DCFAC`）

## 2. 设备环境

- Bot.js：Bot.js Pro 1.0.4
- Rhino：rhino（engine=rhino）
- 分辨率：720×1280（MuMu，Android 12 / SDK 32，density 320，竖屏）
- 执行前前台：`app.lawnchair` / `app.lawnchair.LawnchairLauncher`（执行前用 adb HOME 键回桌面；无障碍 connected；未手动点游戏图标）

## 3. 自动授权

- 是否找到授权按钮：是（`[AUTO] 找到授权按钮`）
- 点击结果：true（`[AUTO] 点击结果: true`）
- requestScreenCapture 结果：成功（`[AUTO] 截屏权限请求成功`）

## 4. 游戏启动

- app.launch 返回值：true（`[APP] Launch result: true`）
- 首次命中 currentPackage 的耗时：**attempts = 0**，即 app.launch 返回后 `sleep(500)` 再读 `currentPackage()` 时已经等于 `com.ninestudio.qycs.cn`（未进入轮询循环；这是游戏进程仍在后台、Activity 快速恢复前台，未做任何手动操作）
- 首次 currentActivity：`com.cocos.game.AppActivity`
- 渲染等待实际耗时：`sleep(30000)` 完整 30 秒（整个脚本 durationMs=33837，与 30 秒等待 + 前后步骤吻合）
- 等待后 currentPackage：`com.ninestudio.qycs.cn`
- 等待后 currentActivity：`com.cocos.game.AppActivity`

## 5. 截图

- before 文件大小 / MD5：892067 字节 / `BEF25CDA7D13C61594DCD984AAF012DD`（720×1280 PNG；人工确认：Lawnchair 桌面，星空壁纸、图标列表、可见「次神：光之觉醒」图标，带 MCP 悬浮卡片）
- during 文件大小 / MD5：1097811 字节 / `53EFD6341090FA60814BC85127655CE5`（720×1280 PNG；人工确认：已是「次神 光之觉醒」游戏登录画面——顶部 LOGO「次神/光之觉醒」、火车插画、绿色「进入游戏」按钮、底部健康游戏忠告与版号）
- after 文件大小 / MD5：1109042 字节 / `4DC27A5C89C06E38F1CCF1D1EF075869`（720×1280 PNG；人工确认：「次神 光之觉醒」游戏登录画面，可辨认 LOGO、火车插画与绿色「进入游戏」按钮）
- after 是否能辨认游戏画面：**是**。

## 6. MCP 执行

- status：finished
- durationMs：33837
- 是否有 exception：无
- 是否只执行一次：是（未手动点授权弹窗、未手动启动游戏、未改等待时间、未改 app.js/auto.js、未用 ADB 补拍代替脚本截图、未重跑）
- 完整 console（26 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 0.6.1 - App Launch Render Wait Test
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
  [APP] Launch result: true
  [MAIN] 保存启动过程截图
  [MAIN] Launch attempts: 0
  [MAIN] Foreground package: com.ninestudio.qycs.cn
  [MAIN] Foreground activity: com.cocos.game.AppActivity
  [MAIN] 等待游戏初始渲染 30 秒
  [MAIN] Final foreground package: com.ninestudio.qycs.cn
  [MAIN] Final foreground activity: com.cocos.game.AppActivity
  [MAIN] 保存启动后截图
  [MAIN] APP LAUNCH RENDER WAIT TEST SUCCESS
  ================================
  ```

## 7. GitHub

- commit：见本次推送后 main 分支 HEAD（提交说明：Phase 0.6.1: wait for game rendering before final screenshot）
- 新增文件：reports/round-03-1-app-launch-render-test.md、evidence/round-03-1-before-launch.png、evidence/round-03-1-during-launch.png、evidence/round-03-1-after-launch.png、evidence/round-03-1-engines-run.raw.json
- 修改文件：main.js

## 8. 自我验收

| 项目 | PASS 条件 | 实测 | 结果 |
|---|---|---|---|
| 自动授权 | 找到按钮、点击成功、截图权限成功 | 是 / true / 成功 | PASS |
| App 模块 | require("app.js") 成功 | [APP] 日志正常，无异常 | PASS |
| 启动调用 | app.launch() 返回 true | true | PASS |
| 前台验证 | 进入目标包名 | com.ninestudio.qycs.cn（attempts=0） | PASS |
| Activity 验证 | com.cocos.game.AppActivity | com.cocos.game.AppActivity（首次及等待后均一致） | PASS |
| 渲染等待 | 目标包名命中后完整等待 30 秒 | sleep(30000)，durationMs=33837 | PASS |
| 最终截图 | 脚本保存的截图能够辨认游戏画面 | after-launch.png 为「次神 光之觉醒」游戏登录画面（LOGO/火车插画/进入游戏按钮） | PASS |
| 执行日志 | 无 exception，执行顺序完整 | finished，26 行完整，无 exception | PASS |
| 执行纪律 | 只执行一次，无手动补救 | 只执行一次，无手动操作 | PASS |

- 每项 PASS / FAIL：9 项全部 PASS
- 最终自我裁定：**PASS**

## 9. 备注

- attempts=0 说明本次 `app.launch` 后 0.5 秒内 `currentPackage()` 已是目标包名（游戏仍在后台，恢复前台很快）；与 Phase 0.6 的 attempts=3（约 1.5 秒）不同，属正常现象，不影响验收。
- during 截图（launch 后 0.5 秒）这次已经是游戏登录画面，而不是黑屏；after 截图（等待 30 秒后）仍为该游戏登录画面，无 MCP 之外的弹窗/广告。
- 本次未修改 app.js、auto.js；未使用 ADB 补拍。