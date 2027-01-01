# Phase 3.4：完整业务链首次真实设备验证报告

## 1. 执行结论

**执行结果：未通过（`MAIN_ERROR`，流程在进入第一组按钮之前终止）。**

本阶段只执行了一次 `main.js`，没有重试，也没有在生产代码上做任何修改。最终状态为：

```text
[MAIN] STATUS: MAIN_ERROR
```

验收标准未满足：没有进入第一组「进入游戏」按钮截图/查找/点击步骤，没有执行 5000ms 等待，没有执行 OCR，也没有第二组按钮点击；因此不能判定 PASS，也不把前置步骤的部分成功算作完整流程通过。最终裁定由 ChatGPT 审核后决定（按任务书标准应判定为 `NEEDS CHANGES` 或 `BLOCKED`，不是 PASS）。

## 2. 基线与交付

- 基线 HEAD：`e627b2822f6c3ed04e469fe14b7765a2e7fae7ca`（Phase 3.3 报告提交）
- Phase 3.3 代码提交：`05499b6c8940a077f2c317fd033f144bc25ca30b`
- 本阶段证据提交 SHA：`e7c82e9c6dc2632dfda5994f8023bb8ab9c07aea`（short `e7c82e9`）
- Compare（基线 → 本阶段证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/e627b2822f6c3ed04e469fe14b7765a2e7fae7ca..e7c82e9c6dc2632dfda5994f8023bb8ab9c07aea`
- 本报告随后单独提交；最终 `main` HEAD 以仓库最新提交为准。
- 本阶段未修改任何生产代码；新增的只有证据文件和本报告。

## 3. 设备与宿主环境

| 项目 | 实际值 |
|---|---|
| ADB 序列号 | `127.0.0.1:16384` |
| 连接状态 | `device` |
| 设备型号 | `SM-A5260` / `a52xq` |
| Android | `12`（SDK `32`） |
| 分辨率 / 密度 | `720×1280` / `320 dpi` |
| 主 ABI | `x86_64` |
| Bot.js 宿主 | `org.botjs.app`，versionName `1.0.5`，versionCode `10005` |
| 引擎 | `rhino`（MCP 返回 `engine=rhino`） |
| OCR 插件包 | `org.autojs.autojspro.plugin.mlkit.ocr` 存在，versionName `1.1`，versionCode `2` |
| 游戏包 | `com.ninestudio.qycs.cn` 存在 |
| 游戏 Activity | `com.cocos.game.AppActivity` |
| MCP 端点 | `http://127.0.0.1:19637/mcp` |
| MCP 端口转发 | `127.0.0.1:16384 tcp:19637 tcp:19637` |
| MCP 执行目录 | `/storage/emulated/0/botjs/mcp` |
| MCP 客户端 | `verify-agent` |
| MCP Session | `b15c6393-42ce-46c8-b097-07c17c37239a` |

## 4. 执行前检查与执行前处理（如实披露）

### 4.1 生产文件同步

执行前只读检查发现设备上的生产文件与本阶段基线不一致：

| 文件 | 执行前设备状态 | 处理与执行前核验 MD5 |
|---|---|---|
| `main.js` | 存在，但为旧版本（2411 B，MD5 `e377886e54a662546d160acb3fceec48`） | 用 `adb push` 同步本地 HEAD 文件；设备 MD5 `6832e0f5908df813cc100e58e5d97375`，一致 |
| `ocr.js` | 不存在 | 同步；设备 MD5 `cdf9ee8fb217f223f8dd7e882dba8156`，一致 |
| `button.js` | 不存在 | 同步；设备 MD5 `9653aade4b774dee636a9e4563495935`，一致 |
| `image.js` | 存在，MD5 `aae74d0e8fbebd6b88cb7132fb2ef7ee` | 同步；MD5 一致 |
| `input.js` | 存在，MD5 `4277d8065fc64ca1f6d142d604cb6908` | 同步；MD5 一致 |
| `app.js` | 存在，MD5 `62f19e4577b624dca40a01b61783dd37` | 同步；MD5 一致 |
| `auto.js` | 存在，MD5 `c97cce8673c9369d2e05a6e4181c3c87` | 同步；MD5 一致 |

七个文件均从本地当前 HEAD 原样推送到 `/storage/emulated/0/botjs/mcp/`，推送后 `md5sum` 逐项核验，全部与本地 HEAD 一致。没有修改任何文件内容。

### 4.2 当前游戏状态与执行前处理

- 执行前游戏已经在前台：`topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；
- 执行前 ADB 截图显示画面停留在上一轮遗留的「放置奖励」弹窗（证据：`evidence/phase-3.4-before.png`）；
- 为了让 `main.js` 中 `app.js` 的「启动游戏」从游戏进程未运行状态开始，执行前执行了：
  `adb -s 127.0.0.1:16384 shell am force-stop com.ninestudio.qycs.cn`
- 该命令是应用进程生命周期操作，不是屏幕点击/滑动/按键输入；执行后游戏进程不存在，前台变为 `org.botjs.app/.feature.workspace.MainActivity`；
- 此后只通过 MCP 执行了一次 `main.js`，没有手动补点、没有 ADB tap/swipe/keyevent、没有再次启动游戏、没有修改模拟器设置。

## 5. 执行记录

- 执行方式：Bot.js MCP `engines` → `op: run_file`，`path: "main.js"`
- 执行次数：**1 次**
- 重试次数：**0 次**
- 原始记录：`evidence/phase-3.4-run.raw.json`
- 结构化结果：`evidence/phase-3.4-result.json`
- MCP 返回字段：

| 字段 | 实际值 |
|---|---|
| `executionId` | `6` |
| `scriptExecutionId` | `6` |
| `name` | `main.js` |
| `engine` | `rhino` |
| `workingDirectory` | `/storage/emulated/0/botjs/mcp` |
| `status` | `finished` |
| `waited` | `true` |
| `waitMs` | `120000` |
| `durationMs` | `33283` |
| `consoleCount` | `34` |
| `consoleTruncated` | `false` |
| `resultReported` | `false` |
| MCP `result.isError` | `false` |

### 5.1 实际日志（完整 34 条见原始记录）

```text
开始运行[/storage/emulated/0/botjs/mcp/main.js]
================================
Bot.js Color Scaffold
Phase 3.3 - Enter Game -> OCR -> Reward Button
[MAIN] 工作目录: /storage/emulated/0/botjs/mcp
[AUTO] 开始自动授权
[AUTO] 等待系统授权按钮（最多 20000ms）
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮: 立即开始
[AUTO] 点击结果: true
[AUTO] 子线程点击状态: true
[AUTO] 截屏权限请求成功
[MAIN] 截图权限已获得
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
[MAIN] Final package: com.ninestudio.qycs.cn
[MAIN] Final activity: com.cocos.game.AppActivity
[MAIN] ERROR: 未捕获异常: Error: Module "image.js" not found.
[MAIN] STATUS: MAIN_ERROR
================================
[/storage/emulated/0/botjs/mcp/main.js]运行结束，用时32.281000秒
```

## 6. 分环节结果

| 环节 | 结果 | 说明 |
|---|---|---|
| 自动授权 | 成功 | `auto.js` 找到「立即开始」，点击结果 `true`，截屏权限请求成功；产生 1 次系统授权弹窗点击 |
| 游戏启动 | 成功 | `launchResult.success=true`，`appName=次神：光之觉醒`，`packageName=com.ninestudio.qycs.cn`，`launchMethod=name`，`waitMs=20000`，`nameLaunchResult=true` |
| 前台检查 | 通过 | `Final package=com.ninestudio.qycs.cn`，`Final activity=com.cocos.game.AppActivity`，与 `launchResult.packageName` 一致 |
| 第一组按钮 | **未到达** | 前台检查后、步骤 A 截图前，`main.js` 加载 `button.js` 阶段抛出 `Error: Module "image.js" not found.`；没有调用第一组截图/查找/点击，`found/clicked/坐标/实际 threshold` 均无 |
| 等待 5000ms | **未到达** | 第一组按钮未成功，不满足执行条件 |
| OCR | **未到达** | 未创建 OCR 会话、未调用 `detect()`、未产生 OCR 返回项与置信度；区域配置仍为 `[290, 290, 140, 50]` |
| 关键词 | **未到达** | 无 OCR 结果，无法判断关键词命中 |
| 第二组按钮 | **未到达** | 未调用；原始 threshold 26 未修改 |
| 最终状态 | `MAIN_ERROR` | `[MAIN] STATUS: MAIN_ERROR` |
| 资源释放 | 未涉及 | 未创建 crop，未创建 OCR 会话；没有本次资源释放记录可记录；`captureScreen()` 也未到达 |

### 6.1 失败位置与异常说明

- 日志在 `Final package` / `Final activity` 之后直接出现：
  `[MAIN] ERROR: 未捕获异常: Error: Module "image.js" not found.`
- `main.js` 该时间点之后首先执行的模块加载是 `require("button.js")`；`button.js` 顶层存在 `require("image.js")`。
- 设备上 `/storage/emulated/0/botjs/mcp/image.js` 确实存在，文件大小 `15476 B`，MD5 `aae74d0e8fbebd6b88cb7132fb2ef7ee`，与本地 HEAD 完全一致；shell 也可读取。
- 因此本阶段只能确认：**在 `main.js` 加载 `button.js` 相关阶段抛出了该模块未找到错误**；没有完整堆栈，不能进一步断言 Bot.js Rhino 模块解析器的确切内部原因。本阶段没有修改生产代码，也没有重试或试验性修复。
- 另外，执行期间在约 12s、15s、18s、19s、20s、22s、24s、25s、27s、29s、32s 抓取的 11 张 ADB 过程截图全部为**相同黑屏画面（带 MCP 悬浮窗，51039 B，MD5 相同）**，未看到登录页或「进入游戏」按钮。即使没有 `image.js` 模块错误，这些帧也没有显示可识别的登录页面。黑屏与模块错误是否相关，本阶段未做额外试验。

## 7. 真实设备输入次数及输入内容

- 屏幕输入事件总数：**1 次**
  1. `auto.js` 自动点击系统截屏授权弹窗按钮「立即开始」：点击结果 `true`（属于授权范围，由既有 `auto.js` 完成）
- 真实游戏按钮点击次数：**0 次**
- 手动 tap / swipe / keyevent：**0 次**
- ADB `input` 事件：**0 次**
- 执行前应用生命周期命令：`adb shell am force-stop com.ninestudio.qycs.cn`（1 次，非屏幕输入，用于从遗留「放置奖励」弹窗状态回到未运行状态，由 `main.js` 重新启动）
- 人工干预：执行前进行了文件同步、游戏进程重置和 MCP 触发；脚本运行开始后没有人工补点或修改。

## 8. 证据文件

| 文件 | 大小 | MD5 | 说明 |
|---|---:|---|---|
| `evidence/phase-3.4-run.raw.json` | 33,387 B | `7B641822FAA22AF72069910114E54030` | MCP `engines run_file` 原始返回记录（executionId 6，34 条日志） |
| `evidence/phase-3.4-result.json` | 11,191 B | `EDB78D9FB0A21F47727E82C81E79E812` | 本次执行的结构化结果：预检、文件同步、阶段、错误、输入计数、异常 |
| `evidence/phase-3.4-before.png` | 358,533 B | `ADC1AF1ED747B08FC2B6A4B1341B2ED9` | 执行前设备画面（停留在上一轮「放置奖励」弹窗） |
| `evidence/phase-3.4-after-failure.png` | 51,039 B | `DC098C0318F4FA8DE0EE5117F0AF060A` | 执行中 24s 黑屏截图（11 张过程帧 MD5 全部相同） |

未生成的文件及原因：

- `evidence/phase-3.4-after-enter.png`：未点击「进入游戏」，不能伪造 after-enter 截图；
- `evidence/phase-3.4-ocr-crop.png`：未进入 OCR 阶段，未裁剪图片，不能伪造 crop 截图。

## 9. 是否存在异常、失败或人工干预

- **失败**：`MAIN_ERROR`，`Error: Module "image.js" not found.`，未到达第一组按钮步骤。
- **异常**：执行前设备生产文件未同步（已原样同步 HEAD 并核验 MD5）；设备初始处于上一轮奖励弹窗（已用 `am force-stop` 重置进程）；过程截图持续黑屏，未见登录页。
- **人工干预**：执行前同步文件、`am force-stop` 重置游戏进程、建立 MCP 连接并触发一次运行；运行期间无人工点击/补点/重试。
- **重复执行**：**没有**。MCP `executionId=6` 是本次唯一一次 Phase 3.4 设备流程执行；失败后未再次运行 `main.js`、未执行任何诊断脚本、未修改生产代码或参数。
