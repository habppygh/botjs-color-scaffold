# Phase 1.4 · 最终整合验收报告

- 阶段：Phase 1.4（最终整合）
- 结果：**PASS**
- 时间：2026-12-30
- 测试设备：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏
- Bot.js：Bot.js Pro 1.0.4，第一代 Rhino（engine=rhino），无障碍 connected

## 1. 五个 JS 文件的大小、MD5 及变化情况

| 文件 | 大小 | MD5（本地=设备） | 本阶段是否变化 |
|---|---|---|---|
| `main.js` | 2542 B | `99D6C2DEBC4AC7AD474D5C5B0EC42C23`（设备 `99d6c2debc4ac7ad474d5c5b0ec42c23`） | **已替换**：Phase 1.3 离线测试入口 → Phase 1.4 完整整合流程 |
| `auto.js` | 1563 B | `FCC53C761355A13E159BF834509DCFAC`（设备 `fcc53c761355a13e159bf834509dcfac`） | 未修改 |
| `app.js` | 5257 B | `C9244484865D70DE2DF3BFF1D6B57BE9`（设备 `c9244484865d70de2df3bff1d6b57be9`） | 未修改 |
| `input.js` | 258 B | `E4C56BC213275D6F068B2726F1436794`（设备 `e4c56bc213275d6f068b2726f1436794`） | 未修改 |
| `image.js` | 925 B | `C6D4D152717DD692B8CEE0F61BD5A54B`（设备 `c6d4d152717dd692b8cee0f61bd5a54b`） | 未修改 |

- 新增文档：`README.md`（12461 B，中文大白话使用说明，见第 2 节）。
- 新增证据：`evidence/phase-1.4-before.png`、`evidence/phase-1.4-after.png`、`evidence/phase-1.4-engines-run.raw.json`。
- 没有引入新的框架层、配置系统、依赖或额外 JS 文件；全部为 ES5 `var` + 第一代 Rhino API，没有 Node.js。

### 五个 JS 的职责与整合检查

| 文件 | 职责 | 整合检查 |
|---|---|---|
| `auto.js` | 自动授权截图权限，返回 true/false | 未修改选择器/线程/授权流程；`main.js` 在返回非 true 时立即 `exit()`，不继续启动或截图 |
| `app.js` | 顶部配置 `APP_NAME` / `PACKAGE_NAME` / `LAUNCH_WAIT_MS`；完整名匹配 → 名称启动 → 包名降级；返回结果对象 | 未修改；`main.js` 在 `launchResult.success !== true` 时立即 `exit()`，不继续等待 |
| `input.js` | 坐标点击：`input(x, y)` → 官方 `click(x, y)`，返回 boolean | 未修改，不负责找坐标/决定点击时机 |
| `image.js` | `imageTools.findMultiColors(...)`、`imageTools.findImage(...)`，直接调用官方 API，返回原始 Point/null | 未修改，无 OCR / 模板管理器 / 颜色规则引擎 |
| `main.js` | 总入口：auto.js → 启动前截图 → app.js → 按 waitMs 等待 → captureScreen(path) → images.read 复核尺寸 → 读前台状态 → img.recycle() → 输出成功/失败 | 按任务书重写；`captureScreen(path)` 直接存文件，未创建/未回收截图 Image；只对 `images.read` 的 `img` 调 `recycle()`；没有写死 30s 等待 |

## 2. README.md 包含的使用说明和示范代码

- 这个项目是什么、能做什么、不能做什么
- 需要准备什么：Bot.js Pro、模拟器/设备、无障碍服务、游戏、脚本目录
- 五个 JS 文件分别干什么
- 第一次运行怎么授权（`auto.js` 自动点系统截图弹窗；没自动点时的排查）
- 换游戏改哪里：`app.js` 顶部 `APP_NAME` / `PACKAGE_NAME` / `LAUNCH_WAIT_MS`，并说明包名当前需要手填及如何查
- 8 段可直接复制的示范代码：
  1. 截图（`captureScreen()` 与 `captureScreen(path)`）
  2. 读取一个像素的颜色（`images.pixel` + `colors.toString`）
  3. 判断某坐标是否指定颜色（`images.detectsColor(..., 0, "diff")`）
  4. 多点找色（`imageTools.findMultiColors`，参数为已验证的 5 点 #55B435、threshold 0）
  5. 模板找图（`images.read` 读模板 + `imageTools.findImage` + `template.recycle()`）
  6. 点击一个坐标（`input(360, 925)`）
  7. 找到按钮后点击按钮中心（`p.x + template.getWidth()/2`、`p.y + template.getHeight()/2`，再 `input`）
  8. 离线读已有图片（`images.read` + `images.pixel` + `img.recycle()`）
- Image 生命周期规则表：`captureScreen()` 不要 recycle；`captureScreen(path)` 不是 Image 对象；`images.read` / `images.clip` 必须 recycle
- 常见失败情况与排查表（授权弹窗、包名错误、APP_NAME 不匹配、黑屏等待不足、findImage/findMultiColors 返回 null、颜色不一致、recycle 报错、点击无反应）
- 已验证环境说明和一句话总结
- 示范代码全部基于已核实 API 和本仓库已通过的真机参数，未编造 API；每段需要权限时都调用 `auto.js`，涉及 `images.read`/`images.clip` 都写了 `recycle()` 说明。

## 3. main.js 最终流程核对

1. `require("auto.js")` 完成截图授权，失败 `exit()`。
2. `sleep(500)` 后 `captureScreen(dir + "/phase-1.4-before.png")` 保存启动前截图。
3. `require("app.js")` 启动游戏；`launchResult.success !== true` 立即 `exit()`。
4. 读取 `launchResult.waitMs`（本次 20000）并 `sleep(waitMs)`，没有额外写死的 30 秒等待。
5. `captureScreen(dir + "/phase-1.4-after.png")` 直接保存 PNG；未对截图对象调用 `recycle()`。
6. `images.read(afterPath)` 重新读取，记录实际宽高 `720x1280`；读取失败则停止。
7. 读取并记录 `currentPackage()`、`currentActivity()`。
8. `img.recycle()` 释放 `images.read` 创建的对象（日志 `[MAIN] 已调用 img.recycle()`）。
9. 输出 `[MAIN] PHASE 1.4 FINAL FLOW SUCCESS`。
10. 截图权限、启动、图像读取、点击均未混成一个大函数；点击模块本阶段未被调用。

## 4. 截图文件大小、分辨率、MD5

| 文件 | 大小 | 分辨率 | MD5 | 说明 |
|---|---|---|---|---|
| `evidence/phase-1.4-before.png` | 888698 B | 720×1280 PNG | `DE29E15F069557CDC78E1385E6D836F7` | 启动前桌面截图（`captureScreen(path)` 保存） |
| `evidence/phase-1.4-after.png` | 365249 B | 720×1280 PNG | `296BA3D76AC35A503F909520FE6FD4D8` | 启动后截图（`captureScreen(path)` 保存，再由 `images.read` 读取校验）；画面为游戏内界面（「放置奖励」弹窗、收集720分钟、142.56A、装备格子与「获得额外奖励 / 确定」按钮、右上角 MCP 悬浮窗） |

- 脚本日志：`[MAIN] 启动后截图实际尺寸: 720x1280`。
- 说明：由于 Phase 1.1 已点过「进入游戏」，本次复用游戏进度直接进入游戏内界面；本阶段未点击任何控件。

## 5. 启动前后的包名和 Activity

- 启动前：脚本执行前用 `adb keyevent 3` 回桌面，`topResumedActivity=app.lawnchair/.LawnchairLauncher`（启动前截图为桌面画面）。
- 脚本内启动后：
  - `Final package: com.ninestudio.qycs.cn`
  - `Final activity: com.cocos.game.AppActivity`
- 启动方式：`app.launchApp("次神：光之觉醒")` 名称启动成功（`LAUNCH_METHOD: name`），未触发包名降级。

## 6. MCP 执行 ID、引擎、耗时、状态和异常情况

- 调用：`engines` → `op=run_file, path=main.js, timeoutMs=120000`（仅 1 次）。
- 结果：`executionId=9`，`name=main.js`，`engine=rhino`，`status=finished`，`waited=true`，`durationMs=26089`，`consoleCount=34`，`consoleTruncated=false`，无 `exception`。
- 原始记录：`evidence/phase-1.4-engines-run.raw.json`。

### 完整关键日志

```
开始运行[/storage/emulated/0/botjs/mcp/main.js]
================================
Bot.js Color Scaffold
Phase 1.4 - Final Integrated Flow
================================
[AUTO] 开始自动授权
[AUTO] 等待系统授权按钮
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮
[AUTO] 点击结果: true
[AUTO] 截屏权限请求成功
[MAIN] 保存启动前截图: /storage/emulated/0/botjs/mcp/phase-1.4-before.png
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
[MAIN] 保存启动后截图: /storage/emulated/0/botjs/mcp/phase-1.4-after.png
[MAIN] 启动后截图实际尺寸: 720x1280
[MAIN] Final package: com.ninestudio.qycs.cn
[MAIN] Final activity: com.cocos.game.AppActivity
[MAIN] 已调用 img.recycle()
[MAIN] PHASE 1.4 FINAL FLOW SUCCESS
================================
```

## 7. 是否严格只执行一次

- **是**。仅 1 次 `engines.run_file path=main.js`；自动授权由 `auto.js` 自动点击；未点击任何游戏控件；未调用 `click()`/`input.js`/`press()`/`longClick()`；未用 Shell/ADB 输入/RootAutomator；未重复执行；未调整分辨率/DPI/帧率；未修改五个 JS 的已验证逻辑（仅按要求重写 `main.js`）；未打包 ZIP。
- 执行前仅 `adb keyevent 3` 回桌面并只读确认 `topResumedActivity=app.lawnchair/.LawnchairLauncher`，不参与脚本内启动/点击。

## 8. 未完成事项 / 已知限制

1. 启动后仍是固定等待 `LAUNCH_WAIT_MS`（默认 20000ms），没有实现「游戏画面已就绪」的轮询；官方无通用「应用完全加载」API，后续可用图色/找图轮询叠加。
2. 名称部分匹配目前是「用 `PACKAGE_NAME` 查完整应用名 → 检查完整名是否包含 `APP_NAME` → `launchApp(完整名)`」，因此 `PACKAGE_NAME` 仍需手填；尚未实现从已安装应用列表自动发现包名。
3. 包名降级路径已完成代码但本阶段真机未触发（名称启动成功即返回），只有静态审核 + Phase 1.0/1.4 代码保持一致。
4. 未做多分辨率适配；颜色/坐标/模板基于 720×1280 验证环境。
5. `main.js` 演示的是启动+截图主流程，未在最终入口里调用 `input.js` 点击（按任务书本阶段禁止点击）；具体玩法示范见 README 第 6 节。
6. 模板找图返回的是匹配锚点（Phase 1.3 实测 (256,888)），不是按钮中心，也不是点击坐标；README 已写明点击中心要加模板宽高一半。

## 9. 最终验收表

| 验收项目 | PASS 标准 | 实测 | 判定 |
|---|---|---|---|
| 代码整合 | 五个 JS 职责清楚，互相调用正常 | main.js 依次调用 auto.js / app.js / images；input.js、image.js 可正常 require | PASS |
| Rhino 兼容 | 第一代 Rhino API，不混入 Node | 全部 ES5 `var`，无 require Node 模块，无 Node API | PASS |
| 截图授权 | 自动授权成功 | 日志 `[AUTO] 截屏权限请求成功` | PASS |
| 游戏启动 | 启动成功，前台包名正确 | `LAUNCH_METHOD: name`，`Final package: com.ninestudio.qycs.cn`，`Final activity: com.cocos.game.AppActivity` | PASS |
| 截图 | 游戏启动后截图有效、可读取 | 365249 B，720×1280，`images.read` 成功，尺寸 720×1280 | PASS |
| 资源释放 | 读取的 Image 正确释放 | `img.recycle()` 已调用；未回收 `captureScreen()` 对象 | PASS |
| README | 中文说明完整，示范代码可复制 | 12461 B，覆盖任务书全部说明项 + 8 段示范代码 | PASS |
| 简洁性 | 无多余文件、依赖、抽象 | 仅五个 JS + README + 既有 docs/reports/evidence | PASS |
| 执行纪律 | 一次测试，无游戏内点击 | 仅 1 次 `engines.run_file`，34 条日志，无 click/input/press | PASS |
| GitHub | 代码、文档、报告、证据全部提交 | 见提交 `Phase 1.4: integrate final scaffold and add Chinese documentation` | PASS |

- 自我裁定：**PASS**