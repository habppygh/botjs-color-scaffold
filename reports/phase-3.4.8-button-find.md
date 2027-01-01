# Phase 3.4.8：真实游戏登录按钮多点找色独立验证报告

## 1. 结论摘要

**BLOCKED / NEEDS ANALYSIS（不判 PASS）**；该结论为 Sub Agent 交付判定，最终审核由 ChatGPT 判定。

**唯一一次 `engines.run_file` 执行结果：**

- 执行了 **1 次** `run_file`（无重试、无第二次）：目标 `phase-3.4.8-button-find.js`；
- `HTTP 200`、`isError=false`、`executionId=2`、`scriptExecutionId=2`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`；
- **`status=finished`、`durationMs=1796`、`waitMs=60000`、`consoleCount=20`、`consoleTruncated=false`**；
- 执行后 `engines.list` 返回 `{"count":0,"executions":[]}`，无残留脚本；
- 执行前门禁全部通过：MCP 正常、engines 为空、游戏前台包名正确、设备 `auto.js` / `button.js` / `image.js` 与 GitHub 基线一致（未同步）、输出文件执行前不存在、Bot.js 无障碍服务仍启用。

**成功完成的部分：**

- 当前包名检查通过：`[P348] CURRENT_PACKAGE: com.ninestudio.qycs.cn`；
- 截屏权限自动授权通过：`[AUTO] 找到授权按钮: 立即开始`、`[AUTO] 点击结果: true`、`[AUTO] 子线程点击状态: true`、`[AUTO] 截屏权限请求成功`、`[P348] SCREEN_CAPTURE_PERMISSION_GRANTED`；
- bare 模块加载通过：`require("button.js")` 成功，`button.find` 为 function，日志 `[P348] BUTTON_FIND_FUNCTION_OK`；
- `captureScreen()` 返回非空，`[P348] CAPTURE_SCREEN_NON_NULL`；
- `images.save()` 返回 true，截图保存到 `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png`；
- threshold 覆盖生效：`[BUTTON] 原始 threshold: 26, 实际 threshold: 50`；
- 多点找色入口已进入：`[IMAGE] 多点找色开始`。

**阻塞 / 异常结果（本次不能判 PASS 的原因）：**

1. **`button.find()` 抛出 API 异常，未返回坐标：**

   - 日志：
     `[P348] FIND_ERROR: Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`
   - 随后 `[P348] STATUS: FIND_ERROR`、`[P348] END`；
   - `findResult` 保持 `null`，没有 `x`、`y`、`point`；
   - 未执行任何按钮点击；
   - 异常指向 Helper 第一个偏移颜色点 `#92dd48`；
   - 按任务书未重试、未调整 Helper/region/threshold、未修改 `image.js`/`button.js` 等生产代码，留待 ChatGPT 分析。

2. **保存截图仍包含系统截屏授权弹窗，不是干净的登录画面：**

   - `phase-3.4.8-screen.png` 是有效、可解码的 `720x1280` PNG，且非黑屏/空白；
   - 但人工查看显示：截图中央仍覆盖浅色系统弹窗“要开始使用Bot.js录制或投射内容吗？”（含“取消”“立即开始”按钮），游戏登录页面被半透明暗色遮罩压暗；
   - 弹窗背后仍可见《次神：光之觉醒》Logo、角色/火车插画、下方绿色“进入游戏”按钮及底部健康游戏忠告；
   - 因此截图 **不是干净游戏登录画面**（`cleanGameLoginScreen=false`），需与 `FIND_ERROR` 一并分析。

**没有执行的操作：** 未运行 `main.js`；未调用 `button.click()`；未调用 `input.js` 点击函数；未执行脚本 `click/press/swipe`；无 ADB input；无 OCR；无图像识别除 `button.find()` 内的多点找色外无其他；未启动/停止/切换游戏；未重启 Bot.js/模拟器；未修改生产代码或 Helper；未修改无障碍配置；未覆盖/删除已有文件；未打 ZIP。

## 2. 基线与提交信息

- 基线 HEAD：`158a32674849f3d228920b5a9006bcf7ae657f93`（Phase 3.4.7 报告提交）
- 本阶段证据提交 SHA：`7a0e9b4d8d0ae664406c01da29316c70ecf11a17`（short `7a0e9b4`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/158a32674849f3d228920b5a9006bcf7ae657f93..7a0e9b4d8d0ae664406c01da29316c70ecf11a17`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD 与基线 → `main` 的 Compare 链接）。

## 3. 执行前只读门禁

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

### 3.2 MCP、进程与前台状态

- MCP 使用已配对客户端名 `verify-agent` 初始化成功（执行前 session `b9aaa0fc-a2c1-41a3-8894-b6c1e36fc129`）；
- 预检 `engines.list` 返回：`{"count":0,"executions":[]}`；
- Bot.js 主进程 PID `5756`，脚本进程 PID `5722`，均存在；
- 游戏当前确为前台：`topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`，`ResumedActivity` 同，`mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；游戏 PID `4631`；
- 输出文件 `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` 执行前不存在（`ls: No such file or directory`）。

### 3.3 设备无障碍状态（沿用 Phase 3.4.7，未修改）

- `enabled_accessibility_services`：
  `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher:org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService`
- `accessibility_enabled=1`；
- `dumpsys accessibility` 中 Bound services 可见 `Service[label=AutoJs6,...]` 与 `Service[label=Bot.js,...]`；
- 本阶段未修改系统无障碍配置。

### 3.4 生产文件与 GitHub 基线逐一核对（全部一致，未同步）

| 设备文件 | Bytes | MD5 | Git Blob SHA | 与基线一致 | 处理 |
|---|---:|---|---|---|---|
| `auto.js` | 2865 | `c97cce8673c9369d2e05a6e4181c3c87` | `c73d13f8adeb39401f95c75cfd03a89ecc9e5a0a` | 是 | 未修改，未同步 |
| `button.js` | 5161 | `689cc55456fa35b8da9ff54f31defff8` | `db061347393adb9c301e4586317ae08123ed380d` | 是 | 未修改，未同步 |
| `image.js` | 15476 | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | `5f901222fcbe8944fa557a147c84bea8480776c3` | 是 | 未修改，未同步 |

### 3.5 探测脚本部署

- 仓库路径：`tests/phase-3.4.8-button-find.js`，`2530` bytes，MD5 `8fc605c3c8000f44c76988a144f217b0`，Git Blob SHA `b83fd2380bbe401510b97cbc270392ca64db8706`；
- 按任务书原文创建，脚本逻辑未修改；
- 部署目标：`/storage/emulated/0/botjs/mcp/phase-3.4.8-button-find.js`；
- 唯一部署 1 次（`adb push`），设备回读 `2530` bytes、MD5 `8fc605c3c8000f44c76988a144f217b0`、Blob `b83fd2380bbe401510b97cbc270392ca64db8706`，内容与仓库一致。

## 4. 唯一一次设备执行

### 4.1 MCP 原始请求

```json
{"id":3,"method":"tools/call","jsonrpc":"2.0","params":{"name":"engines","arguments":{"op":"run_file","path":"phase-3.4.8-button-find.js"}}}
```

- 仅调用一次 `engines.run_file`，无重试、无第二次执行；
- MCP session：`ec956f5d-e5b8-473c-b1bd-d034c8ddf02d`（`verify-agent`）；
- HTTP 状态 `200`，`isError=false`；
- 响应结构：`executionId=2`、`scriptExecutionId=2`、`engine=rhino`、`status=finished`、`waited=true`、`waitMs=60000`、`durationMs=1796`、`resultReported=false`、`consoleCount=20`、`consoleTruncated=false`。

### 4.2 完整执行日志（全部 20 条，未截断）

| id | level | text |
|---:|---|---|
| 45 | TRACE | 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.8-button-find.js] |
| 46 | DEBUG | `[P348] START` |
| 47 | DEBUG | `[P348] CURRENT_PACKAGE: com.ninestudio.qycs.cn` |
| 48 | DEBUG | `[AUTO] 开始自动授权` |
| 49 | DEBUG | `[AUTO] 等待系统授权按钮（最多 20000ms）` |
| 50 | DEBUG | `[AUTO] 请求截屏权限` |
| 51 | DEBUG | `[AUTO] 找到授权按钮: 立即开始` |
| 52 | DEBUG | `[AUTO] 点击结果: true` |
| 53 | DEBUG | `[AUTO] 子线程点击状态: true` |
| 54 | DEBUG | `[AUTO] 截屏权限请求成功` |
| 55 | DEBUG | `[P348] SCREEN_CAPTURE_PERMISSION_GRANTED` |
| 56 | DEBUG | `[P348] BUTTON_FIND_FUNCTION_OK` |
| 57 | DEBUG | `[P348] CAPTURE_SCREEN_NON_NULL` |
| 58 | DEBUG | `[P348] IMAGE_SAVE_RESULT: true` |
| 59 | DEBUG | `[P348] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png` |
| 60 | DEBUG | `[BUTTON] 原始 threshold: 26, 实际 threshold: 50` |
| 61 | DEBUG | `[IMAGE] 多点找色开始` |
| 62 | DEBUG | `[P348] FIND_ERROR: Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48` |
| 63 | DEBUG | `[P348] STATUS: FIND_ERROR` |
| 64 | DEBUG | `[P348] END` |

- 完整原始 MCP 响应（含 SSE 原始文本）、解析后的 `structuredContent` 及全部 20 条 console 对象保存在 `evidence/phase-3.4.8-button-find.raw.json` 的 `mcpRun` 节点；
- 日志来源线程均为 `Script-2 Main [...phase-3.4.8-button-find.js]`（auto.js 授权子线程为 `Script-2 Spawn-1`）。

### 4.3 失败原因与结果核对（不重试、不修复）

- 成功日志确认 `require("button.js")`、`button.find` 导入、`captureScreen()`、`images.save()` 均正常；
- `button.find()` 正常解析了 Helper 并覆盖 threshold：`[BUTTON] 原始 threshold: 26, 实际 threshold: 50`；
- `image.js` 的 `findMultiColors` 校验通过后调用原生 `images.findMultiColors(img, firstColor, colors, options)`；
- 原生调用抛出：
  `java.lang.IllegalArgumentException: illegal color: #92dd48`；
- 被 `button.js` 包装为 `[BUTTON] 多点找色失败: ...`，被探测脚本捕获为 `[P348] FIND_ERROR: ...`，最终 `[P348] STATUS: FIND_ERROR`；
- `findResult` 为 `null`，无 `x`/`y`/`point` 返回；无匹配坐标可核对；未进入任何点击；
- 未改动 Helper、`region`、`threshold`、`image.js`、`button.js`、脚本或任何生产文件，未重试或第二次执行。

## 5. 截图核验

### 5.1 PNG 基本属性与像素统计

- 来源：设备 `/storage/emulated/0/botjs/mcp/phase-3.4.8-screen.png`，由脚本 `images.save(captured, outputPath)` 生成；
- 拉取到工作区并提交为 `evidence/phase-3.4.8-screen.png`；
- 大小 `615829` bytes；MD5 `7cdfeda5e9802ca057f922cfe19bc612`；SHA-256 `ec0d5ef9c6a52e30aefd909be152d68b7ffb439fb96aaab1046ffcd53cb458a1`；
- PNG 签名正确（`89 50 4e 47 0d 0a 1a 0a`），Pillow `verify()` 与重新加载解码均成功；
- 格式 `PNG`，模式 `RGBA`，尺寸 `720x1280`，总像素 `921600`；
- 像素统计：
  - 均值 RGB `[93.6795, 93.0896, 93.6929]`；标准差 RGB `[100.7583, 99.0172, 101.1871]`；
  - RGB 范围 `[0,0,0]` 到 `[255,240,255]`；亮度均值 `93.2586`、标准差 `99.1628`、范围 `0~240.5014`；
  - 全黑像素 `16671`（`1.8089%`）；RGB 各通道 `<=30` 占 `37.5126%`；
  - 精确唯一颜色数 `32763`；主色 `#f1f0f4` 占 `29.1525%`；
  - `is_all_black=false`、`is_near_monochrome=false`、`looks_nonblack_nonmonochrome=true`。

### 5.2 人工查看结果

- 使用 Read 工具打开 `evidence/phase-3.4.8-screen.png` 人工查看；
- 画面主体本来是《次神：光之觉醒》游戏登录页，但**中央仍存在系统截屏授权弹窗**：
  - 弹窗文字：“要开始使用Bot.js录制或投射内容吗？”
  - 说明：“在录制或投射内容时，Bot.js将可获取您屏幕上显示或设备中播放的所有信息，其中包括密码、付款明细、照片、消息以及您播放的音频等信息。”
  - 按钮：“取消”“立即开始”；
- 弹窗下方游戏画面被半透明暗色遮罩压暗，但仍可辨认顶部“次神 光之觉醒”Logo、卡通角色群/火车插画、下方绿色“进入游戏”按钮（部分区域位于弹窗下缘附近）、底部健康游戏忠告/隐私政策/版号文字；
- 结论：**PNG 有效、非黑屏/空白，但不是干净游戏登录截图**（`screenshotContainsSystemPermissionDialog=true`、`cleanGameLoginScreen=false`）；
- 该现象与日志中“找到授权按钮: 立即开始”“点击结果: true”“截屏权限请求成功”同时存在，具体时序原因留待 ChatGPT 分析；未重试或更改截图方式。

### 5.3 返回坐标与按钮位置核对

- `button.find()` 抛出异常，`findResult=null`，无 `found`、`x`、`y`、`point` 字段；
- 因此无法核对返回坐标是否位于绿色“进入游戏”按钮上；
- 已知 Helper 搜索区域为 `[240,870,240,110]`（即 `x=240..480, y=870..980`），按任务书提示返回坐标应为匹配锚点坐标而非按钮中心；本次未产生任何坐标，未做任何推断或参数修改。

## 6. 执行后只读核对

- `engines.list` 返回：`{"count":0,"executions":[]}`，无残留脚本；
- 前台仍为游戏：`topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`，`ResumedActivity` 同，`mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；
- 游戏 PID `4631`；Bot.js 主进程 PID `5756`、脚本进程 PID `5722` 保持不变；
- 无障碍服务列表与 `accessibility_enabled=1` 保持 Phase 3.4.7 状态，本阶段未修改；
- 设备截图文件存在：`615829` bytes，MD5 `7cdfeda5e9802ca057f922cfe19bc612`，mtime `2027-01-01 11:38`；
- 本阶段未执行 ADB screencap、ADB input 或其他设备输入。

## 7. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---|
| 执行脚本总数 | 1（仅 `phase-3.4.8-button-find.js`） |
| `engines.run_file` 次数 | 1 |
| 第二次 run_file / 重试 | 0 / 0 |
| 运行 `main.js` | 否 |
| `button.find()` 调用 | 1（返回异常，无坐标） |
| 内部 `images.findMultiColors()` 调用 | 1（抛出非法颜色异常） |
| `button.click()` | 0 |
| `input.js` 点击函数 | 0 |
| 脚本 `click/press/swipe` | 0 / 0 / 0 |
| ADB input | 0 |
| OCR / 图像识别 | 0 / 仅 `button.find()` 的多点找色（未完成） |
| 游戏输入 | 0 |
| 启动/停止/切换游戏 | 0 |
| 截图保存 | 1（`images.save`） |
| auto.js 自动点击系统截屏授权“立即开始” | 1（权限申请步骤，属于系统授权弹窗，不是游戏输入） |
| ADB screencap | 0 |
| 修改系统无障碍配置 | 0 |
| 重启 Bot.js / 模拟器 | 0 / 0 |
| 修改生产代码 / Helper / 同步生产文件 | 0 / 0 / 0 |
| 部署探测脚本 | 1（`phase-3.4.8-button-find.js`） |
| 覆盖/删除已有文件 | 0 / 0 |
| 要求用户手动操作 | 0 次 |
| 打包 zip | 否 |

**边界说明：** 任务书禁止脚本执行 `click`、`press`、`swipe` 或 ADB input；本阶段除探测脚本必需调用的 `autoGrant()` 中 auto.js 自动点击系统截屏授权弹窗“立即开始”1 次外，无任何点击/按键/滑动/游戏输入。该授权点击是脚本本身申请截屏权限的组成部分，未点击游戏界面或任何游戏按钮；若审核认为 `autoGrant()` 的系统授权点击也不可接受，请裁定，本报告如实记录。

## 8. 失败与偏差汇总（交 ChatGPT 分析）

1. **`button.find()` API 异常（阻塞项）**
   - 精确日志：`[P348] FIND_ERROR: Error: [BUTTON] 多点找色失败: JavaException: java.lang.IllegalArgumentException: illegal color: #92dd48`
   - 发生位置：`button.js` 的 `findButton()` → `image.js` 的 `findMultiColors()` → 原生 `images.findMultiColors(img, firstColor, colors, options)`；
   - 失败颜色：Helper 第一个偏移颜色点 `#92dd48`（Helper 基准色 `#55b335`，偏移点共 8 个；region `[240,870,240,110]`；原始 threshold `[26]`，实际覆盖 `50`）；
   - 返回值：`findResult=null`，无 `x`/`y`/`point`；
   - 未重试、未改参数、未改生产代码，原样保留日志和截图。
2. **截图包含系统授权弹窗（异常项）**
   - PNG 有效、可解码、720x1280、非黑屏；
   - 画面中央覆盖“要开始使用Bot.js录制或投射内容吗？”弹窗，游戏登录页被压暗；
   - 与日志“立即开始”点击成功同时存在；未重试、未改截图方式。
3. **其他**
   - 无障碍配置保持 Phase 3.4.7 状态，未修改；
   - 未同步任何生产文件；
   - 未打 ZIP；
   - 仅新增任务书指定 5 个文件（详见第 10 节）。

## 9. 验收标准核对

| 验收项 | 结果 | 说明 |
|---|---|---|
| 唯一一次脚本执行正常完成 | 是（进程层面 `finished`） | `executionId=2`、`status=finished`、`durationMs=1796`、`engines.list` 归零；但业务阶段 `FIND_ERROR` |
| `require("button.js")` 成功 | 是 | `[P348] BUTTON_FIND_FUNCTION_OK` |
| `button.find()` 正常返回 | **否** | 抛出 `IllegalArgumentException: illegal color: #92dd48`，`findResult=null` |
| 找到按钮，坐标与实际绿色按钮位置相符 | **否 / 无法验证** | 未返回任何坐标 |
| 截图有效且游戏画面正常 | **部分 / 否** | PNG 解码与尺寸正常、非黑屏；但包含系统授权弹窗覆盖，非干净游戏登录画面 |
| 没有游戏输入、没有越权操作 | 是 | 无游戏输入；仅 `autoGrant()` 系统授权点击 1 次 |
| 总体判定 | **BLOCKED / NEEDS ANALYSIS** | 符合任务书“API 异常或截图异常 → BLOCKED / NEEDS ANALYSIS；不能擅自调整参数再测” |

## 10. 交付文件

| 文件 | 状态 | 说明 |
|---|---|---|
| `tests/phase-3.4.8-button-find.js` | 新增 | 任务书原文探测脚本（2530 bytes，MD5 `8fc605c3c8000f44c76988a144f217b0`，Blob `b83fd2380bbe401510b97cbc270392ca64db8706`） |
| `evidence/phase-3.4.8-button-find.raw.json` | 新增 | 预检、设备基线哈希、脚本部署回读、唯一一次 run_file 原始请求/响应、完整 20 条日志、`findError`、截图 PNG 统计与人工查看、执行后状态、操作计数与偏差 |
| `evidence/phase-3.4.8-result.json` | 新增 | 结构化结果（BLOCKED_NEEDS_ANALYSIS、异常详情、截图异常、操作计数、未通过与偏差） |
| `evidence/phase-3.4.8-screen.png` | 新增 | 实际截图（615829 bytes，720x1280，MD5 `7cdfeda5e9802ca057f922cfe19bc612`） |
| `reports/phase-3.4.8-button-find.md` | 新增 | 本报告（随后单独提交） |

未修改生产代码、既有证据或既有报告；未打 ZIP。
