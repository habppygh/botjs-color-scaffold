# Phase 0.4 · 单点像素读取与颜色判断测试报告

> 判定：**PASS**（验收表 10 项全部通过）

Phase：0.4

## 1. 代码修改

- main.js 修改内容：按架构师 Phase 0.4 完整代码整文件替换（2916 字节，MD5 `BADC301E356F9B04CE1E6B0F5BC9F4E5`）。流程：require("auto.js") → autoGrant() → sleep(500) → engines.myEngine().cwd() → captureScreen() → img.getWidth()/getHeight() → (360,640) 边界检查 → img.saveTo(dir + "/round-02-color-test.png") → images.pixel(img, 360, 640) → colors.toString / red / green / blue / alpha → colors.rgb(red,green,blue) → images.detectsColor(img, expectedColor, 360, 640, 0, "equal") → 反色 colors.rgb(255-red,255-green,255-blue) 再 detectsColor → 输出 COLOR API TEST SUCCESS / FAILED。
- auto.js 是否修改：否（本地与设备 MD5 均为 `FCC53C761355A13E159BF834509DCFAC`）。

## 2. 设备环境

- Bot.js 版本：Bot.js Pro 1.0.4
- Rhino 引擎：rhino（engines.run_file 返回 engine=rhino）
- 模拟器分辨率：720×1280（MuMu 模拟器，Android 12 / SDK 32，density 320，竖屏）

## 3. 自动授权

- 是否找到按钮：是（`[AUTO] 找到授权按钮`）
- 是否自动点击：是（`[AUTO] 点击结果: true`，btn.click() 直接成功）
- requestScreenCapture 结果：成功（`[AUTO] 截屏权限请求成功`）

## 4. 截图

- Image 宽度：720
- Image 高度：1280
- 截图文件：/storage/emulated/0/botjs/mcp/round-02-color-test.png（本地 evidence/round-02-color-test.png）
- 文件大小：273766 字节
- 图片是否有效：是；PNG 720×1280，MD5 `8E36B015523932068F92839693709FEE`；已人工查看：Bot.js 双栏「项目」文件列表页（含 MCP 悬浮卡片、文件列表），非黑屏，无授权弹窗残留

## 5. 像素读取

- 测试坐标：(360, 640)
- ARGB：#fff1f0fa（0xFFF1F0FA）
- Alpha：255
- Red：241
- Green：240
- Blue：250

## 6. 颜色判断

- Expected RGB：#fff1f0fa
- Positive match：true
- Negative RGB：#ff0e0f05
- Negative match：false

## 7. 执行结果

- MCP status：finished（engine=rhino，durationMs=4434，executionId/scriptExecutionId 正常）
- 是否有 exception：无（exception 为空）
- 最终日志：
  ```
  [MAIN] COLOR API TEST SUCCESS
  ```
  完整 console（27 行）：
  ```
  开始运行[/storage/emulated/0/botjs/mcp/main.js]
  ================================
  Bot.js Color Scaffold
  Phase 0.4 - Pixel Test
  ================================
  [AUTO] 开始自动授权
  [AUTO] 等待系统授权按钮
  [AUTO] 请求截屏权限
  [AUTO] 找到授权按钮
  [AUTO] 点击结果: true
  [AUTO] 截屏权限请求成功
  [COLOR] 开始获取截图
  [COLOR] Image width: 720
  [COLOR] Image height: 1280
  [COLOR] Screenshot saved: /storage/emulated/0/botjs/mcp/round-02-color-test.png
  [COLOR] Pixel coordinate: (360, 640)
  [COLOR] Pixel ARGB: #fff1f0fa
  [COLOR] Alpha: 255
  [COLOR] Red: 241
  [COLOR] Green: 240
  [COLOR] Blue: 250
  [COLOR] Expected RGB: #fff1f0fa
  [COLOR] Positive match: true
  [COLOR] Negative test RGB: #ff0e0f05
  [COLOR] Negative match: false
  [MAIN] COLOR API TEST SUCCESS
  ================================
  ```

## 8. GitHub

- Commit：见本次推送后的 main 分支 HEAD（提交说明：Phase 0.4: implement minimal Rhino pixel color test）
- 修改文件：main.js
- 新增文件：reports/round-02-图色测试报告.md、evidence/round-02-color-test.png、evidence/round-02-engines-run.raw.json
- 仓库链接：https://github.com/habppygh/botjs-color-scaffold

## 9. 验收表

| 验收项目 | PASS 条件 | 实测 | 判定 |
|---|---|---|---|
| 自动授权 | 本次新引擎自动完成授权 | 找到按钮 → click true → 截屏权限请求成功 | PASS |
| 截图对象 | captureScreen() 成功返回 Image | img != null，width=720, height=1280 | PASS |
| 图片尺寸 | 正确读取 720×1280 | Image width: 720 / Image height: 1280 | PASS |
| 边界检查 | 测试坐标通过边界检查 | 0<=360<720、0<=640<1280，未触发越界 ERROR | PASS |
| 截图保存 | round-02-color-test.png 正常生成 | 273766 B PNG 720×1280，MD5 8E36B0… | PASS |
| 像素读取 | images.pixel 返回颜色整数 | Pixel ARGB: #fff1f0fa | PASS |
| 颜色转换 | colors.toString 正常输出 | #fff1f0fa（Alpha 255, R 241, G 240, B 250） | PASS |
| 通道读取 | RGB、Alpha 正常输出 | 255 / 241 / 240 / 250 | PASS |
| 正向判断 | Positive match: true | true | PASS |
| 负向判断 | Negative match: false | false | PASS |

## 10. 补充说明

- 本次只执行一次 `engines.run_file path=main.js`；测试前 Bot.js 在前台（accessibility current：org.botjs.app/org.botjs.app.feature.workspace.MainActivity），未手动点击授权按钮，未运行其他脚本，未改模拟器设置。
- 未调用 img.recycle()（captureScreen 返回的 Image）。
- 像素颜色 (360,640) 落在 Bot.js 文件列表两栏之间的浅色背景上，与截图中该位置所见一致；本轮只验证 API 调用链和正/负向判断，不代表游戏业务规则（Phase 0.5 再做真正固定颜色识别）。
- 未重复执行、未改 API、未换算法。