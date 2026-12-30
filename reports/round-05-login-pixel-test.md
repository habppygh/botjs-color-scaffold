# Phase 0.8 · 游戏登录按钮像素识别实测报告

【Sub Agent 回报 · Phase 0.8】

## 1. 执行环境和脚本 MD5

- 设备环境：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏；Bot.js Pro 1.0.4；Rhino 第一代引擎（engine=rhino）；无障碍 connected。
- 执行前前台：`app.lawnchair` / `app.lawnchair.LawnchairLauncher`（用 adb HOME 键回桌面），随后单次 `engines.run_file path=main.js`。
- 脚本 MD5：
  - main.js：3352 字节，MD5 `3FD2402547DE34FC2641096DFDB81CCC`（按架构师 Phase 0.8 代码整文件替换，一字未改；设备 md5sum 一致 `3fd2402547de34fc2641096dfdb81ccc`）
  - app.js：未修改，MD5 `4BEE72901B85C0066DC0574C562C8925`
  - auto.js：未修改，MD5 `FCC53C761355A13E159BF834509DCFAC`

## 2. 游戏启动结果、前台 Package 和 Activity

- app.launch 返回值：true
- 首次/最终前台 Package：`com.ninestudio.qycs.cn`
- 最终前台 Activity：`com.cocos.game.AppActivity`
- 渲染等待：sleep(30000) 完整 30 秒后复查前台仍为上述包名/Activity，才进行截图与像素读取。

## 3. 截图尺寸、大小、MD5

- `round-05-before-launch.png`：889762 字节，720×1280 PNG，MD5 `44ED31D45813FFD945178EA1250DE882`（启动前桌面截图，evidence/round-05-before-launch.png）
- `round-05-login-pixel-test.png`：1094486 字节，720×1280 PNG，MD5 `354979DDB3BD18B3B7F66F0AA7E987AC`（脚本 `captureScreen()` 后 `img.saveTo()` 保存，即本次识别用真实截图；人工确认画面为「次神 光之觉醒」登录界面：LOGO、火车插画、绿色「进入游戏」按钮、底部健康游戏忠告与版号，带 MCP 悬浮卡片）

## 4. 按钮内部实际像素

- 坐标：(270, 935)
- 实际 ARGB：`-11160523`（即 32 位 0xFF55B435，Alpha=255）
- 实际 RGB：`#55B435` = (85, 180, 53)
- 与预期 `#55B435` 一致

## 5. 外部对照点实际像素

- 坐标：(490, 930)
- 实际 ARGB：`-16245440`（即 32 位 0xFF081D40，Alpha=255）
- 实际 RGB：`#081D40` = (8, 29, 64)
- 与预期对照色一致，且不等于按钮目标色 `#55B435`

## 6. buttonMatch 和 outsideNegative

- `[MAIN] Button positive match: true`（buttonMatch = true：`buttonRGB === 0x55B435`）
- `[MAIN] Outside negative check: true`（outsideNegative = true：`outsideRGB !== 0x55B435`）
- 最终日志：`[MAIN] LOGIN BUTTON PIXEL TEST SUCCESS`
- 额外交叉复核（只读本地已提交 PNG，不涉及设备）：Python Pillow 读取 `round-05-login-pixel-test.png` 的 (270,935)=(85,180,53)、(490,930)=(8,29,64)，与脚本输出一致。

## 7. MCP 执行状态、耗时、日志和异常信息

- status：finished；engine=rhino；durationMs=33504；exception：无
- 完整 console（consoleCount=30 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 0.8 - Login Pixel Recognition Test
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
  [MAIN] Foreground package: com.ninestudio.qycs.cn
  [MAIN] Foreground activity: com.cocos.game.AppActivity
  [MAIN] 等待游戏初始渲染 30 秒
  [MAIN] Final package: com.ninestudio.qycs.cn
  [MAIN] Final activity: com.cocos.game.AppActivity
  [MAIN] 获取游戏登录界面截图
  [MAIN] Screenshot saved: /storage/emulated/0/botjs/mcp/round-05-login-pixel-test.png
  [MAIN] Button pixel ARGB: -11160523
  [MAIN] Button pixel RGB: #55B435
  [MAIN] Outside pixel ARGB: -16245440
  [MAIN] Outside pixel RGB: #081D40
  [MAIN] Button positive match: true
  [MAIN] Outside negative check: true
  [MAIN] LOGIN BUTTON PIXEL TEST SUCCESS
  ================================
  ```

## 8. 是否严格遵守单次执行授权

- 是。仅执行一次 `engines.run_file path=main.js`；自动授权弹窗由 auto.js 自动点击；未手动点击授权弹窗；未点击「进入游戏」；未做任何游戏内操作；未用 ADB 输入或其它工具代替 Bot.js 操作；未重复运行；失败后未重试（本次无失败）。
- 执行前的 adb HOME 键仅用于把模拟器切回桌面（与 Phase 0.6.1 同做法），不参与脚本内操作。

## 9. GitHub commit SHA

- 见本次推送后 main 分支 HEAD（提交说明：Phase 0.8: test login button pixel recognition）
- 修改文件：main.js
- 新增文件：reports/round-05-login-pixel-test.md、evidence/round-05-login-pixel-test.png、evidence/round-05-before-launch.png、evidence/round-05-engines-run.raw.json

## 10. 验收表

| 检查项目 | PASS 条件 | 实测 | 判定 |
|---|---|---|---|
| 游戏启动 | Package 正确 | com.ninestudio.qycs.cn | PASS |
| Activity | com.cocos.game.AppActivity | com.cocos.game.AppActivity | PASS |
| 游戏截图 | 720×1280，有效 PNG | 1094486 B PNG 720×1280，画面为游戏登录界面 | PASS |
| 内部像素 | RGB 等于 #55B435 | #55B435 | PASS |
| 外部像素 | RGB 不等于 #55B435 | #081D40 | PASS |
| 正向判断 | buttonMatch = true | true | PASS |
| 负向判断 | outsideNegative = true | true | PASS |
| 执行纪律 | 只执行一次，无人工输入 | 只执行一次，无手动点击任何按钮 | PASS |

- 自我裁定：**PASS**