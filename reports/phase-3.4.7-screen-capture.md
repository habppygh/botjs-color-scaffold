# Phase 3.4.7：真实游戏画面截图可见性独立验证报告

## 1. 结论摘要

**PASS（Bot.js 截图与 ADB 截图均有效，真实包含可辨认游戏画面）**；该 PASS 为 Sub Agent 交付判定，最终审核由 ChatGPT 判定。

**唯一一次 `engines.run_file` 验证结果：**

- 执行了 **1 次** `run_file`（无重试、无第二次）：目标 `phase-3.4.7-screen-capture.js`，MCP 返回 `HTTP 200`、`isError=false`；
- `executionId=1`、`scriptExecutionId=1`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`；
- 初始 MCP 响应在 `60000ms` wait 超时后返回 `status=running`、`durationMs=60045`、`consoleCount=3`；**不是重新执行**：同一 `executionId=1` 在解除无障碍阻塞后自动继续并完成；
- 通过 `console op=tail(scriptExecutionId=1, lines=500)` 读取到 `35` 条完整日志（`truncated=false`），最后一条为 `[P347] END` 与运行结束用时 `156.623000` 秒；
- 执行后 `engines.list` 返回 `{"count":0,"executions":[]}`，无残留脚本；设备输出 PNG 已生成；
- 完整成功标记均出现：
  - `[P347] SCREEN_CAPTURE_PERMISSION_GRANTED`
  - `[AUTO] 找到授权按钮: 立即开始` / `[AUTO] 点击结果: true` / `[AUTO] 子线程点击状态: true` / `[AUTO] 截屏权限请求成功`
  - `[P347] LAUNCH_RESULT: {"success":true,"appName":"次神：光之觉醒","packageName":"com.ninestudio.qycs.cn","launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}`
  - `[P347] FINAL_PACKAGE: com.ninestudio.qycs.cn`
  - `[P347] FINAL_ACTIVITY: com.cocos.game.AppActivity`
  - `[P347] CAPTURE_SCREEN_NON_NULL`
  - `[P347] IMAGE_SAVE_RESULT: true`
  - `[P347] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png`
  - `[P347] STATUS: CAPTURE_SAVED`
  - `[P347] END`

**截图核验结论（两项分别独立判定）：**

| 截图 | 尺寸/解码 | 黑屏/空白 | 像素统计摘要 | 人工查看结论 | 判定 |
|---|---|---|---|---|---|
| Bot.js 截图 `evidence/phase-3.4.7-botjs.png` | `720x1280` RGBA PNG，可解码 | 否 | 全黑像素 `1.6398%`；均值 RGB `[84.739, 85.6084, 83.6022]`；亮度均值 `85.2787`、标准差 `72.2935`；唯一颜色 `159221`；主色 `#363856` 占 `3.5117%` | 清晰可见《次神：光之觉醒》Logo、角色/火车插画、绿色「进入游戏」按钮、「次神号」、底部隐私政策/健康游戏忠告等；左上角有 Bot.js MCP 悬浮窗 | **有效真实游戏画面** |
| ADB 截图 `evidence/phase-3.4.7-adb.png` | `720x1280` RGBA PNG，可解码 | 否 | 全黑像素 `1.6336%`；均值 RGB `[84.4517, 85.5836, 83.8874]`；亮度均值 `85.2205`、标准差 `71.2006`；唯一颜色 `164442`；主色 `#363856` 占 `3.7778%` | 清晰可见同一游戏登录页面及「进入游戏」按钮等元素；左上角有 Bot.js MCP 悬浮窗（调用记录时刻不同） | **有效真实游戏画面** |

- Bot.js 截图 **不是黑屏、不是空白、不是近单色**，实际包含可辨认游戏画面；
- ADB 截图正常；两张截图画面内容一致但并非逐像素相同（动画帧与 MCP 悬浮窗时刻不同），`mean_abs_diff_rgb=28.2513`、`pixels_with_any_channel_diff_gt_10_pct=44.398%`；
- 本阶段未复现黑屏问题（Bot.js 与 ADB 均正常）。

## 2. 基线与提交信息

- 基线 HEAD：`90b55beb6f48045c1f56c16c2d9edc91bb1a6390`（Phase 3.4.6 报告提交）
- 本阶段证据提交 SHA：`169d658fdae3b01987fc2be3eab02c8304cad4f3`（short `169d658`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/90b55beb6f48045c1f56c16c2d9edc91bb1a6390..169d658fdae3b01987fc2be3eab02c8304cad4f3`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD，并给出基线 → `main` 的 Compare 链接）。

## 3. 执行前只读检查

### 3.1 设备环境

| 项目 | 值 |
|---|---|
| 设备序列号 | `127.0.0.1:16384` |
| Android | 12 / SDK 32 |
| 分辨率 / DPI | `720x1280` / `320` |
| Bot.js | `org.botjs.app` 1.0.5 / 10005 |
| Rhino | 第一代 Rhino |
| MCP 工作目录 | `/storage/emulated/0/botjs/mcp` |
| 目标游戏包 / Activity | `com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity` |

### 3.2 MCP 与进程状态

- MCP 使用已配对客户端名 `verify-agent` 初始化成功（执行前 session `07a2ac60-5fb4-436c-a8a0-8369102d0686`）；
- 预检 `engines op=list` 返回：`{"count":0,"executions":[]}`，无其他脚本运行；
- Bot.js 主进程 PID `5756`，脚本进程 PID `5722`，均存在；
- 游戏已安装，`cmd package resolve-activity --brief com.ninestudio.qycs.cn` 输出 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；
- 输出文件 `/storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png` 执行前不存在。

### 3.3 生产文件一致性核对（未修改、未同步）

| 设备文件 | MD5 | Git Blob SHA | Bytes | 与基线一致 | 处理 |
|---|---|---|---|---|---|
| `auto.js` | `c97cce8673c9369d2e05a6e4181c3c87` | `c73d13f8adeb39401f95c75cfd03a89ecc9e5a0a` | 2865 | 是 | 未修改，未同步 |
| `app.js` | `62f19e4577b624dca40a01b61783dd37` | `38cb7f80fdfd00ebbf3286d069c4f54a23c2ebdc` | 5257 | 是 | 未修改，未同步 |
| `main.js` | `6832e0f5908df813cc100e58e5d97375` | `994a794964ffe139c7a1a16bb7547c2ad21a7e13` | 9269 | 是 | 未修改，未同步 |

### 3.4 探测脚本

- 仓库路径：`tests/phase-3.4.7-screen-capture.js`，`1653` bytes，MD5 `775343d674399269357ba8512a14a37b`，Git Blob SHA `02c3229c17b50744afe6a7f27cae12dd0b4ddba0`；
- 按 ChatGPT 任务书原文创建，脚本逻辑未修改；
- 部署目标：`/storage/emulated/0/botjs/mcp/phase-3.4.7-screen-capture.js`（MCP 根目录）；
- 唯一部署 1 次，部署后设备回读 MD5 与 Git Blob SHA 与仓库一致。

## 4. 唯一一次设备执行

### 4.1 MCP 原始请求

```json
{"id":3,"method":"tools/call","jsonrpc":"2.0","params":{"name":"engines","arguments":{"op":"run_file","path":"phase-3.4.7-screen-capture.js"}}}
```

- 仅调用一次 `engines.run_file`，无重试、无第二次执行；
- MCP session：`f3d32663-426f-46d3-8ce9-d97da750a827`（`verify-agent`）；
- HTTP 状态 `200`，MCP `isError=false`。

### 4.2 初始响应与授权阻塞诊断、恢复（必须披露）

- 初始响应：`executionId=1`、`status=running`、`waited=true`、`waitMs=60000`、`durationMs=60045`、`resultReported=false`、`consoleCount=3`、`consoleTruncated=false`；
- 初始 3 条日志：`开始运行[...phase-3.4.7-screen-capture.js]`、`[P347] START`、`[AUTO] 开始自动授权`；
- 阻塞现象：`auto.waitFor()` 打开了系统无障碍设置页，日志停在 `[AUTO] 开始自动授权`；
- 只读诊断（按用户长期规则：授权/系统弹窗卡住先用 ADB 截图排查并自行解决，不要求用户手动点击）：
  - 诊断 ADB 截图 `diag-01.png`（工作区，`92114` bytes，`720x1280`）显示系统无障碍设置页面：**AutoJs6 已开启、Bot.js 已关闭**、Lawnchair 已关闭；
  - 设置原始值确认：`enabled_accessibility_services` 仅含 AutoJs6 组件 `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher`，`accessibility_enabled=1`；
  - Bot.js 无障碍组件查询为：`org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService`。
- 恢复动作（仅系统无障碍配置，未执行任何屏幕输入/手动点击，未重启 Bot.js 或模拟器，未修改脚本/生产代码）：
  - 使用 ADB `settings put secure enabled_accessibility_services` 将 Bot.js 无障碍组件追加到原 AutoJs6 之后，最终值：
    `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher:org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService`
  - 确认 `accessibility_enabled=1`；
  - 约 4 秒后 `dumpsys` 观察到 Bound services 已包含 `Service[label=Bot.js,...]`；
  - 诊断截图 `diag-02.png`（工作区，`1097704` bytes）及只读状态显示前台已进入游戏 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397`。
- 恢复后同一 `executionId=1` 自动继续执行：`[AUTO] 请求截屏权限` → `[AUTO] 找到授权按钮: 立即开始` → `[AUTO] 点击结果: true` → `[AUTO] 子线程点击状态: true` → `[AUTO] 截屏权限请求成功` → `[P347] SCREEN_CAPTURE_PERMISSION_GRANTED`；**未重新调用 `run_file`**。
- 说明：诊断阶段执行了 2 次只读 ADB `screencap`（`diag-01.png`、`diag-02.png`，仅用于排障，保留在工作区不提交）；任务要求的正式取证截图在脚本完成后执行，见第 5 节。

### 4.3 完成状态与关键日志

- `console op=tail` 请求：`scriptExecutionId=1, lines=500`，返回 `consoleCount=35`、`truncated=false`、`nextSinceId=44`；
- 完整 35 条日志（含 id、时间戳、线程、级别、文本）及 console 原始响应保存在 `evidence/phase-3.4.7-screen-capture.raw.json` 的 `mcpRun.completionEvidence.consoleEntries` / `consoleTailRawResponse`；
- 关键日志摘录：

| id | level | text |
|---|---|---|
| 8 | TRACE | 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.7-screen-capture.js] |
| 9 | DEBUG | `[P347] START` |
| 10 | DEBUG | `[AUTO] 开始自动授权` |
| 13 | DEBUG | `[AUTO] 等待系统授权按钮（最多 20000ms）` |
| 14 | DEBUG | `[AUTO] 请求截屏权限` |
| 15 | DEBUG | `[AUTO] 找到授权按钮: 立即开始` |
| 16 | DEBUG | `[AUTO] 点击结果: true` |
| 17 | DEBUG | `[AUTO] 子线程点击状态: true` |
| 18 | DEBUG | `[AUTO] 截屏权限请求成功` |
| 19 | DEBUG | `[P347] SCREEN_CAPTURE_PERMISSION_GRANTED` |
| 29 | DEBUG | `[APP] Name launch result: true` |
| 33 | DEBUG | `[APP] LAUNCH_METHOD: name` |
| 34 | DEBUG | `[P347] LAUNCH_RESULT: {"success":true,...,"launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}` |
| 35 | DEBUG | `[P347] FINAL_PACKAGE: com.ninestudio.qycs.cn` |
| 36 | DEBUG | `[P347] FINAL_ACTIVITY: com.cocos.game.AppActivity` |
| 39 | DEBUG | `[P347] CAPTURE_SCREEN_NON_NULL` |
| 40 | DEBUG | `[P347] IMAGE_SAVE_RESULT: true` |
| 41 | DEBUG | `[P347] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png` |
| 42 | DEBUG | `[P347] STATUS: CAPTURE_SAVED` |
| 43 | DEBUG | `[P347] END` |
| 44 | TRACE | `[/storage/emulated/0/botjs/mcp/phase-3.4.7-screen-capture.js]运行结束，用时156.623000秒` |

- 完成判定依据：同一 `executionId=1` 的完整日志到达 `END` 与运行结束（156.623 秒）、`engines.list` 返回 `count=0`、设备输出 PNG 已存在；
- 准确说明：`run_file` 的初始 MCP 响应因 60 秒等待上限返回 `status=running`，未直接返回 `finished`；上述三项证据共同证明该唯一执行已完成，未再调用第二次。

### 4.4 执行后只读状态

- 设备输出文件：`/storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png`，存在，`1103167` bytes，设备 mtime `2027-01-01 11:30`，MD5 `7a5514c600a543753a057c4aa3752ecc`；
- 前台：`topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同；`mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；
- 游戏 PID `4631`；Bot.js 主进程 PID `5756`、脚本进程 PID `5722` 仍在（未重启 Bot.js/模拟器）；
- `engines.list` 执行后：`{"count":0,"executions":[]}`。

## 5. 两张截图独立核验

### 5.1 Bot.js 截图

- 来源：设备 `/storage/emulated/0/botjs/mcp/phase-3.4.7-botjs.png`，由探测脚本 `captureScreen()` 后用 `images.save()` 写出；
- 拉取到工作区并提交为 `evidence/phase-3.4.7-botjs.png`；
- 大小 `1103167` bytes；MD5 `7a5514c600a543753a057c4aa3752ecc`；SHA-256 `c456cb011ccce04d3017fc493915737534c0d0886bba28df82b8f499683995b3`；
- PNG 签名正确（`89 50 4e 47 0d 0a 1a 0a`），Pillow `verify()` 与重新加载解码均成功；
- 格式 `PNG`，模式 `RGBA`，尺寸 `720x1280`，总像素 `921600`；
- 像素统计：
  - 均值 RGB `[84.739, 85.6084, 83.6022]`；标准差 RGB `[80.3492, 74.3858, 63.9967]`；
  - RGB 范围 `[0,0,0]` 到 `[255,255,255]`；亮度均值 `85.2787`、标准差 `72.2935`；
  - 全黑像素 `15112`（`1.6398%`）；RGB 各通道 `<=30` 的像素占 `11.7204%`；`>=240` 占 `0.9554%`；
  - 精确唯一颜色数 `159221`；主色 `#363856` 占 `3.5117%`；
  - `is_all_black=false`、`is_near_monochrome=false`、`looks_nonblack_nonmonochrome=true`。
- 人工查看（Read 工具打开 PNG）：
  - 画面是清晰可辨认的《次神：光之觉醒》游戏登录页：顶部“次神 光之觉醒”Logo、卡通角色群与蒸汽火车插画、左下“次神号”标志、中央绿色“进入游戏”按钮、底部隐私政策/健康游戏忠告/版号文字；
  - 左上角有 Bot.js MCP 悬浮窗覆盖；
  - 无黑屏、无空白、无花屏；判定为真实游戏画面。

### 5.2 ADB 截图

- 获取时机：脚本完成后只读确认游戏前台，执行 1 次正式 `adb -s 127.0.0.1:16384 exec-out screencap -p > phase-3.4.7-adb.png`；
- 提交为 `evidence/phase-3.4.7-adb.png`；
- 大小 `1115682` bytes；MD5 `841bedb5c12e5a9199abf656a93b3c8b`；SHA-256 `30bf50915d4c5c1411590627f17d7447ce28ad72103777f6e290370836b7995a`；
- PNG 签名正确，Pillow `verify()` 与重新加载解码均成功；
- 格式 `PNG`，模式 `RGBA`，尺寸 `720x1280`，总像素 `921600`；
- 像素统计：
  - 均值 RGB `[84.4517, 85.5836, 83.8874]`；标准差 RGB `[79.3121, 73.3445, 63.2103]`；
  - RGB 范围 `[0,0,0]` 到 `[255,255,255]`；亮度均值 `85.2205`、标准差 `71.2006`；
  - 全黑像素 `15055`（`1.6336%`）；RGB 各通道 `<=30` 占 `11.4301%`；`>=240` 占 `1.4548%`；
  - 精确唯一颜色数 `164442`；主色 `#363856` 占 `3.7778%`；
  - `is_all_black=false`、`is_near_monochrome=false`、`looks_nonblack_nonmonochrome=true`。
- 人工查看（Read 工具打开 PNG）：
  - 同一游戏登录页面，清晰可见“次神 光之觉醒”Logo、角色群与火车插画、“进入游戏”按钮、“次神号”、底部健康游戏忠告/隐私政策/版号文字；
  - 左上角同样有 Bot.js MCP 悬浮窗（与 Bot.js 截图的调用记录时刻不同）；
  - 无黑屏/空白；判定为真实游戏画面。

### 5.3 差异说明

- 两张截图分别独立核验，互不替代；
- `comparison.same_dimensions=true`；`mean_abs_diff_rgb=28.2513`；`max_abs_diff_rgb=255`；任一通道差值 `>10` 的像素占 `44.398%`；
- 差异来源：两次截图时刻不同（动画帧/角色/光效变化）及左上角 MCP 悬浮窗日志时间不同；画面主题和登录页元素一致；
- 结论：Bot.js 截图有效、ADB 截图正常，**未出现 Bot.js 黑屏或两者黑屏**。

## 6. 禁止操作计数与边界确认

| 项目 | 计数/结果 |
|---|---|
| 执行脚本总数 | 1（仅 `phase-3.4.7-screen-capture.js`） |
| `engines.run_file` 次数 | 1 |
| 第二次 run_file / 重试 | 0 / 0 |
| 运行 `main.js` | 否 |
| `button.find()` / `button.click()` | 0 / 0 |
| OCR / 图像识别 | 0 / 0 |
| 脚本内屏幕输入（click/press/swipe） | 0 |
| ADB input | 0 |
| 操作游戏界面/登录按钮 | 否 |
| 游戏启动次数（经 `app.js`） | 1（脚本按任务书调用 `launchGame()`） |
| Bot.js `captureScreen()` / `images.save()` | 1 / 1 |
| ADB 正式取证 screencap | 1 |
| ADB 诊断 screencap（排障用，未用于最终判据） | 2 |
| ADB `settings put` 命令数 | 2（同一无障碍修复配置） |
| 无障碍配置修复次数 | 1（仅追加 Bot.js 无障碍组件并确认开关=1） |
| auto.js 自动点击授权按钮 | 1 次（按钮文本“立即开始”，系统截屏授权弹窗） |
| 重启 Bot.js / 模拟器 | 0 / 0 |
| 修改生产代码 / 同步生产文件 | 0 / 0 |
| 部署探测脚本 | 1（`phase-3.4.7-screen-capture.js`） |
| 覆盖/删除已有文件 | 0 / 0 |
| 要求用户手动操作 | 0 次 |
| 打包 zip | 否 |

**屏幕输入说明：** 唯一屏幕交互为任务允许的 auto.js 在系统截屏授权弹窗自动点击“立即开始”1 次；其余无任何脚本点击、ADB input、滑动或游戏操作。

## 7. 偏差与补充披露

1. **run_file 初始响应为 `running`（60 秒超时）**：唯一一次 `run_file` 在 `auto.waitFor()` 打开无障碍设置期间阻塞，MCP 等待 60000ms 后返回 `status=running`、`executionId=1`；解除阻塞后同一执行自动继续并以 `STATUS: CAPTURE_SAVED`、`END`、`156.623000秒` 完成，`engines.list` 为 `count=0`、输出 PNG 已生成；未发起第二次 `run_file`。
2. **无障碍服务配置修复**：`auto.waitFor()` 阻塞后，按用户长期规则用 ADB 截图诊断出 Bot.js 无障碍服务处于关闭状态；仅通过 ADB `settings put secure enabled_accessibility_services` 追加 Bot.js 组件并确认 `accessibility_enabled=1`，未执行任何屏幕输入、手动点击或重启；同一执行随后由 auto.js 自动点击“立即开始”成功授权。修复前后设置值、dumpsys 输出及诊断截图均记录在 `evidence/phase-3.4.7-screen-capture.raw.json` 的 `mcpRun.authorizationRecovery`。
3. **诊断 ADB 截图**：排障阶段额外执行 2 次只读 ADB screencap（`diag-01.png`、`diag-02.png`，仅保存在工作区，未提交仓库）；脚本完成后按任务要求执行 1 次正式取证 ADB screencap，保存为 `evidence/phase-3.4.7-adb.png`。
4. **交付文件数量说明**：任务书第 3 节列出 4 个允许新增文件（探测脚本、raw JSON、result JSON、报告），但第 7/10 节要求提交 Bot.js 截图和 ADB 截图；因此本次仓库额外包含 `evidence/phase-3.4.7-botjs.png` 与 `evidence/phase-3.4.7-adb.png` 两张证据图，共新增 6 个文件；未修改既有文件或生产代码。
5. **截图差异**：两张截图均含左上角 Bot.js MCP 悬浮窗，像素差异来自截取时刻/动画帧与悬浮窗日志不同；人工查看两者均为清晰可辨认游戏登录画面。

## 8. 成功条件核对

| 成功条件 | 结果 | 说明 |
|---|---|---|
| 唯一一次 `run_file` 且正常完成 | 是 | 仅 1 次调用；初始响应 `running` 为 60s wait 超时，同一 `executionId=1` 继续完成（console END 156.623s + engines count=0 + PNG 已生成） |
| 截屏权限请求成功 | 是 | auto.js 找到“立即开始”，点击结果 true，子线程点击状态 true，`SCREEN_CAPTURE_PERMISSION_GRANTED` |
| 游戏启动成功 | 是 | `LAUNCH_RESULT.success=true`，`launchMethod=name`，等待 20000ms |
| 游戏前台包名/Activity 正确 | 是 | `com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity` |
| Bot.js PNG 生成且可解码 | 是 | `1103167` bytes，RGBA PNG，720x1280，verify/load 成功 |
| Bot.js 截图为真实可辨认游戏画面 | 是 | 像素统计正常 + 人工查看登录画面清晰可辨 |
| ADB 截图生成且可解码 | 是 | `1115682` bytes，RGBA PNG，720x1280，verify/load 成功 |
| ADB 截图为真实可辨认游戏画面 | 是 | 像素统计正常 + 人工查看登录画面清晰可辨 |
| 两张截图分别独立核验 | 是 | 分别解码、统计并人工查看 |
| 无残留脚本 | 是 | `engines.list` 返回 `{"count":0,"executions":[]}` |
| 未操作游戏/未 ADB input | 是 | 0 次输入；仅 auto.js 授权弹窗点击 1 次 |
| 未运行 main.js / button / OCR / 图像识别 | 是 | 均为 0 |
| 未修改生产代码/未同步生产文件 | 是 | `git diff` 生产文件为空；设备文件与基线一致 |
| 未重启 Bot.js/模拟器 | 是 | 主 PID 5756、脚本 PID 5722 保持不变 |
| 未二次执行/未重试/未覆盖已有文件 | 是 | 0 / 0 / 0 |
| 未打 zip | 是 | 按用户规则不打包 zip |

## 9. 最终判定

**PASS — Phase 3.4.7 真实游戏画面截图可见性独立验证通过。**

- Bot.js `captureScreen()` 输出非空，`images.save()` 成功，截图可正常解码为 `720x1280` 图像；
- Bot.js 截图实际 PNG 内容为清晰可辨认的《次神：光之觉醒》游戏登录画面，非全黑、非空白、非近单色；
- ADB 截图在同一阶段正常，画面内容一致；
- 游戏启动与前台包名/Activity 符合预期，无残留脚本；
- 本阶段未提前执行下一阶段任务（未运行 `main.js`、未查找/点击按钮、未 OCR、未操作游戏界面）。

## 10. 交付文件

| 文件 | 状态 | 说明 |
|---|---|---|
| `tests/phase-3.4.7-screen-capture.js` | 新增 | ChatGPT 任务书原文探测脚本（1653 bytes，MD5 `775343d674399269357ba8512a14a37b`，Blob `02c3229c17b50744afe6a7f27cae12dd0b4ddba0`） |
| `evidence/phase-3.4.7-screen-capture.raw.json` | 新增 | 预检、脚本部署、唯一一次 run_file 原始请求/初始响应/超时说明、无障碍阻塞诊断与修复原始记录、console 完整 35 条日志与原始响应、engines.list、截图 PNG 统计与人工判断、操作计数、偏差披露 |
| `evidence/phase-3.4.7-result.json` | 新增 | 结构化结果（PASS、执行/授权/启动/截图核验、操作计数、约束与偏差） |
| `evidence/phase-3.4.7-botjs.png` | 新增 | Bot.js 截图（1103167 bytes，720x1280，MD5 `7a5514c600a543753a057c4aa3752ecc`） |
| `evidence/phase-3.4.7-adb.png` | 新增 | 正式 ADB 截图（1115682 bytes，720x1280，MD5 `841bedb5c12e5a9199abf656a93b3c8b`） |
| `reports/phase-3.4.7-screen-capture.md` | 新增 | 本报告（随后单独提交） |

未修改生产代码、既有报告或既有证据；未打 ZIP。
