# Phase 1.1 · 坐标点击封装与登录按钮单次实测报告

- 阶段：Phase 1.1
- 结果：**PASS**（点击前安全门禁全部通过；`click(360,925)` 调用一次返回 true；点击后截图显示按钮消失、进入「连接游戏中」加载条，界面确实发生变化；游戏仍在前台）
- 时间：2026-12-30
- 环境：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏；Bot.js Pro 1.0.4；engine=rhino；无障碍 connected。

## 1. input.js 和 main.js 的 MD5

| 文件 | 说明 | 大小 / MD5（本地=设备） |
|---|---|---|
| `input.js` | 新增坐标点击封装：`module.exports = function(x, y){ log; var result = click(x,y); log; return result; }` | 258 B / `E4C56BC213275D6F068B2726F1436794`（设备 `e4c56bc213275d6f068b2726f1436794`） |
| `main.js` | 替换为 Phase 1.1 流程：自动授权 → app.js 启动 → 等待 → 点击前截图 + 安全门禁 → 单次 input.js 点击 → 等待 5s → 点击后截图 + 前台检查 | 4135 B / `148C4D0656EB654B5DE1C073FB5A66B8`（设备 `148c4d0656eb654b5de1c073fb5a66b8`） |

## 2. app.js 和 auto.js 是否保持不变

- `app.js`：**未修改**，MD5 `C9244484865D70DE2DF3BFF1D6B57BE9`（设备 `c9244484865d70de2df3bff1d6b57be9`，与 Phase 1.0 一致）。
- `auto.js`：**未修改**，MD5 `FCC53C761355A13E159BF834509DCFAC`（设备 `fcc53c761355a13e159bf834509dcfac`）。
- 未创建 `image.js`，未实现找图/多点找色。
- `input.js` 直接调用官方无障碍 `click(x, y)`，未用 `setScreenMetrics()`、Shell、ADB 输入、RootAutomator；返回官方 click() 的 boolean。

## 3. 点击前包名、Activity

- 脚本执行前 `adb keyevent 3` 回桌面，`topResumedActivity=app.lawnchair/.LawnchairLauncher`。
- 启动后、点击前：
  - `Package: com.ninestudio.qycs.cn`
  - `Activity: com.cocos.game.AppActivity`
  - 点击前截图尺寸：`720x1280`

## 4. 点击前 RGB 采样值

- 采样点：`(270, 935)`
- 读取：`images.pixel(beforeImg, 270, 935)` → ARGB 转 RGB = `#55B435`
- 与基线 `0x55B435` 一致（`门禁 color(#55B435): true`）。

## 5. 安全门禁结果

| 检查项 | 预期值 | 实测 | 判定 |
|---|---|---|---|
| 当前包名 | `com.ninestudio.qycs.cn` | `com.ninestudio.qycs.cn` | true |
| 当前 Activity | `com.cocos.game.AppActivity` | `com.cocos.game.AppActivity` | true |
| 截图尺寸 | 720×1280 | 720×1280 | true |
| 按钮采样点 | (270, 935) | (270, 935) | - |
| 采样 RGB | `#55B435` | `#55B435` | true |

- 全部门禁通过后才进入点击；未忽略颜色检查。

## 6. 点击坐标、调用次数、click() 返回值

- 点击坐标：`(360, 925)`（绿色「进入游戏」按钮中心）。
- `input.js` / `click()` 调用次数：**严格 1 次**（日志只有一组 `[INPUT] 点击坐标: (360, 925)` / `[INPUT] 点击结果: true`）。
- `click()` 返回值：`true`（`[MAIN] click() 返回值: true`）。
- 点击后等待：`sleep(5000)`。

## 7. 点击前后截图大小、分辨率、MD5

| 文件 | 大小 | 分辨率 | MD5 | 画面说明 |
|---|---|---|---|---|
| `evidence/phase-1.1-before-click.png` | 1085233 B | 720×1280 PNG | `0A7C5BD52998D67A66244887B062F215` | 游戏登录界面：LOGO、火车插画、绿色「进入游戏」按钮、底部健康游戏忠告 |
| `evidence/phase-1.1-after-click.png` | 1089156 B | 720×1280 PNG | `69D2EA30766E631DF9CD347B003D3CD9` | 点击生效：绿色「进入游戏」按钮消失，底部出现小火车图标 + 进度条 + 黄色文字「连接游戏中,1000......」；游戏仍在前台 |

- 界面确实发生变化（不是「点了但画面没变」），证明坐标点击真实触发。

## 8. 点击后包名、Activity

- `点击后 Package: com.ninestudio.qycs.cn`
- `点击后 Activity: com.cocos.game.AppActivity`
- 点击后未退出游戏、未切到 Launcher；Activity 保持不变（任务书允许）。
- 点击后截图尺寸 `720x1280`。

## 9. MCP 执行状态、耗时、异常信息

- 调用：`engines` → `op=run_file, path=main.js, timeoutMs=120000`（仅 1 次）。
- 结构化结果：`executionId=6`（本阶段运行），`name=main.js`，`engine=rhino`，`status=finished`，`waited=true`，`durationMs=31486`，`consoleCount=48`，`consoleTruncated=false`，无 `exception`。
- 原始记录：`evidence/phase-1.1-engines-run.raw.json`。
- 关键控制台输出（48 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 1.1 - Coordinate Click Test
  ================================
  [AUTO] 开始自动授权
  [AUTO] 等待系统授权按钮
  [AUTO] 请求截屏权限
  [AUTO] 找到授权按钮
  [AUTO] 点击结果: true
  [AUTO] 截屏权限请求成功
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
  [MAIN] 等待游戏加载 20000 毫秒（来自 app.js）
  [MAIN] Package: com.ninestudio.qycs.cn
  [MAIN] Activity: com.cocos.game.AppActivity
  [MAIN] 保存点击前截图
  [MAIN] Before screenshot saved: /storage/emulated/0/botjs/mcp/phase-1.1-before-click.png
  [MAIN] Before screenshot size: 720x1280
  [MAIN] 安全门禁 - 按钮采样点: (270, 935)
  [MAIN] 安全门禁 - 按钮采样 RGB: #55B435
  [MAIN] 门禁 package: true
  [MAIN] 门禁 activity: true
  [MAIN] 门禁 size(720x1280): true
  [MAIN] 门禁 color(#55B435): true
  [INPUT] 点击坐标: (360, 925)
  [INPUT] 点击结果: true
  [MAIN] click() 返回值: true
  [MAIN] 点击后等待 5000 毫秒
  [MAIN] 点击后 Package: com.ninestudio.qycs.cn
  [MAIN] 点击后 Activity: com.cocos.game.AppActivity
  [MAIN] 保存点击后截图
  [MAIN] After screenshot saved: /storage/emulated/0/botjs/mcp/phase-1.1-after-click.png
  [MAIN] After screenshot size: 720x1280
  [MAIN] PHASE 1.1 CLICK TEST SUCCESS
  ================================
  ```

## 10. 是否严格只运行一次、只点击一次

- **是**。仅 1 次 `engines.run_file path=main.js`；`input.js` / `click()` 只调用 1 次；click 返回 false 也没有补点（本次返回 true）；未人工点击绿色按钮；未自动重试；未用 press()/longClick()；未用 Shell/ADB 输入/RootAutomator；未改分辨率/DPI；未改 `app.js`/`auto.js`；未打包 ZIP。
- 执行前仅 `adb keyevent 3` 回桌面并只读查看 `topResumedActivity=app.lawnchair/.LawnchairLauncher`（与之前阶段同做法），不参与脚本内启动/点击。

## 11. 验收表

| 验收项目 | PASS 标准 | 实测 | 判定 |
|---|---|---|---|
| 点击前安全门禁 | 全部通过 | package/activity/size/color 均为 true | PASS |
| 点击函数调用次数 | 只调用一次 | 仅 1 组 INPUT 日志，1 次 click | PASS |
| click() 返回值 | true | true | PASS |
| 点击后截图 | 成功保存 | 1089156 B，720×1280 PNG | PASS |
| 点击后游戏状态 | 没有意外退出或切 Launcher | Package 仍为 `com.ninestudio.qycs.cn`，Activity 仍为 `com.cocos.game.AppActivity` | PASS |
| 画面是否实际变化 | 根据截图判断 | 按钮消失、出现「连接游戏中,1000......」加载条，界面确实变化 | PASS |
| 日志和证据 | 完整 | 48 行 console、raw json、前后截图齐全 | PASS |
| 文件保护 | app.js/auto.js 不变 | MD5 与 Phase 1.0 一致 | PASS |

- 自我裁定：**PASS**