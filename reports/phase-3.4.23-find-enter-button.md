# Phase 3.4.23 — 真实登录按钮多点找色验证报告（只查找，不点击）

- **阶段结论**：**PASS（生产识别调用路径验证通过；实际返回 `found=false`）**
- **执行日期**：2027-01-01（UTC+8）
- **范围**：使用当前生产 `button.js` 的 `find()` → `image.js` → 原生 `images.findMultiColors()` 路径，在真实登录画面验证原始八点 `ENTER_GAME_HELPER`（threshold 原始 26、options 覆盖 50）；只查找、不点击、不重试
- **仓库**：`habppygh/botjs-color-scaffold`，分支 `main`
- **阶段基线 HEAD**：`9be0f32eaab02b28b32d5f94f6308d5417733057`
- **证据提交**：`d96f698c5cda885e53cb0465dd7121ef6a870d46`
- **基线→证据 Compare**：https://github.com/habppygh/botjs-color-scaffold/compare/9be0f32eaab02b28b32d5f94f6308d5417733057..d96f698c5cda885e53cb0465dd7121ef6a870d46
- **设备**：MuMu 模拟器，Android 12 / SDK 32，720×1280，ADB 序列号 `127.0.0.1:16384`
- **Bot.js**：`org.botjs.app` 1.0.5 / 10005，第一代 Rhino
- **游戏包名 / Activity**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`

> **重要说明**：本阶段 PASS 的含义是“生产 `button.js → image.js → 原生 images.findMultiColors()` 调用路径正常加载并正常返回，没有异常，没有游戏输入，证据完整”。实际识别结果为 `found=false`，未返回坐标，不表示按钮不存在，也不代表后续点击获授权。

---

## 1. 执行前新鲜只读门禁（PASS）

| 检查项 | 实测结果 |
|---|---|
| MCP 客户端 | 历史已配对名称 `verify-agent`，会话 `672c1f31-40c7-4986-bad4-4b619470c35e`，未触发配对弹窗 |
| `engines(op=list)` | `{"count":0,"executions":[]}`，`isError=false` |
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同项 |
| 当前焦点窗口 | `mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；`mFocusedApp` 同 Activity |
| 游戏进程 | PID `4631` |
| 屏幕尺寸 | `Physical size: 720x1280` |
| 无障碍服务 | `accessibility_enabled=1`；`dumpsys accessibility` Bound services 含 `AutoJs6` 与 `Bot.js`（`capabilities=251, eventTypes=TYPES_ALL_MASK`） |
| 目标输出文件 | `/storage/emulated/0/botjs/mcp/phase-3.4.23-screen.png` 执行前不存在（`No such file or directory`） |
| 运行时模型 | 第一代 Rhino；未使用 Node.js API |

### 1.1 当前生产模块哈希（设备与仓库均核对）

| 文件 | 设备 SHA-256 | 仓库 SHA-256 | 与基线一致 |
|---|---|---|---|
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 同左 | 是 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 同左 | 是 |
| `image.js` | `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146` | 同左 | 是 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 同左 | 是 |
| `main.js`（仅核对 Helper 来源） | 不部署/未修改 | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 是 |

所有生产模块零修改；未改动 `auto.js`、`button.js`、`image.js`、`input.js`、`main.js`。

---

## 2. Helper 原文与解析参数

### 2.1 当前基线 `main.js` 原始行（原样复制）

```javascript
let ENTER_GAME_HELPER = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}';
let ENTER_THRESHOLD_OVERRIDE = 50;
```

- 原始 Helper 字符串（不含 `let` 声明）SHA-256：`0050ed7638a3d972e438ba721316e65cca94d7233be661bcf6e6485e852f8aa1`
- `main.js` 整行 SHA-256：`17c05aa37ca97fa48aa8392973c33d7a739ddc88a1cf9d94564aa1a78ff3d887`
- 探测脚本内 Helper 与 `main.js` 当前原文逐字符比较：**完全一致（exactMatchMainJs=true）**。
- Helper、阈值、偏移点、region 均未修改；未自行删除不匹配的颜色点；未绕开 `parseHelperFormat()`；未直接调用 `images.findMultiColors()`。

### 2.2 复用当前 `image.js` 的 `parseHelperFormat()` 解析结果

| 字段 | 值 |
|---|---|
| `firstColor` | `#55b335` |
| `colors`（8 个偏移点） | `[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]` |
| `region` | `[240, 870, 240, 110]` |
| `threshold`（Helper 原始值） | `26` |
| 实际 options 覆盖值 | `50` |
| `meta.format` | `"autojs"` |

实际调用日志确认：`[BUTTON] 原始 threshold: 26, 实际 threshold: 50`。

---

## 3. 探测脚本与设备部署校验

- **仓库路径**：`tests/phase-3.4.23-find-enter-button.js`
- **设备运行路径**：`/storage/emulated/0/botjs/mcp/phase-3.4.23-find-enter-button.js`（与生产 `auto.js`、`button.js`、`image.js`、`input.js` 同目录，使用 `require("./auto.js")`、`require("./button.js")`）
- **脚本大小**：6,028 bytes
- **脚本 MD5**：`8d364efb80f33ed0943e4df20e576721`
- **脚本 SHA-256**：`3f51fe6f1c352c71fb3253743513ac2560ff7fb715d233c883a630866567d853`
- **Git blob**：`22fd139863bd75d4ccbc87e5c2694de9b1d7b755`
- **设备回读**：`sha256sum`、`md5sum` 与本地仓库一致，`contentEqual=true`。
- **静态检查**：
  - `node --check` PASS（退出码 0）
  - 声明统计：`let=24`、`const=0`、`var=0`
  - 调用计数：`autoGrant()` 1 次、`captureScreen()` 1 次、`buttonTools.find()` 1 次、`images.save()` 1 次、`sleep(1000)` 1 次
  - `buttonTools.click()` 调用 0 次；脚本内无 `click()`、`press()`、`swipe()`、`images.findMultiColors()`、`images.findImage()`、OCR、`recycle()`、`requestScreenCapture()`
  - 未实现新的颜色数组解析或绕过 `button.js` 的替代找色路径。
- `button.js` 顶部加载 `input.js` 属于现有生产模块结构；本次未调用任何实际输入函数。

---

## 4. 唯一一次 MCP `engines.run_file` 执行结果

- **MCP 请求**：
  ```json
  {"params":{"name":"engines","arguments":{"op":"run_file","timeoutMs":60000,"path":"phase-3.4.23-find-enter-button.js"}},"jsonrpc":"2.0","id":3,"method":"tools/call"}
  ```
- **调用次数**：`run_file` 1 次；重试 0 次
- **HTTP 状态**：200
- **JSON-RPC `isError`**：`false`
- **executionId / scriptExecutionId**：`14` / `14`
- **engine / workingDirectory**：`rhino` / `/storage/emulated/0/botjs/mcp`
- **status / waited / waitMs / durationMs**：`finished` / `true` / `60000` / `3053`
- **consoleCount / consoleTruncated**：`47` / `false`
- **resultReported**：`false`（脚本未调用 result API；最终状态由控制台日志给出）
- **执行后 `engines.list`**：`{"count":0,"executions":[]}`，无残留脚本
- **完整控制台日志（47 条）**：

```text
313 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.23-find-enter-button.js]
314 [P3423] START
315 [P3423] HELPER_RAW: "#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
316 [P3423] THRESHOLD_ORIGINAL_EXPECTED: 26
317 [P3423] THRESHOLD_OVERRIDE: 50
318 [P3423] AUTO_EXPORT_TYPE: function
319 [AUTO] 开始自动授权
320 [AUTO] 等待系统授权按钮（最多 20000ms）
321 [AUTO] 请求截屏权限
322 [AUTO] 找到授权按钮: 立即开始
323 [AUTO] 点击结果: true
324 [AUTO] 子线程点击状态: true
325 [AUTO] 截屏权限请求成功
326 [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
327 [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=111
328 [AUTO] CONFIRM_QUERY: index=2, elapsedMs=263, result=null, consecutiveNull=2, queryCostMs=118
329 [AUTO] 授权弹窗已消失确认: elapsedMs=382, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
330 [AUTO] 最终返回: true
331 [P3423] AUTH_RESULT: true
332 [P3423] AUTH_RESULT_TYPE: boolean
333 [P3423] AUTH_OK
334 [P3423] WAIT_AFTER_AUTH_MS: 1000
335 [P3423] CAPTURE_WIDTH: 720
336 [P3423] CAPTURE_HEIGHT: 1280
337 [P3423] CAPTURE_SCREEN_NON_NULL
338 [P3423] CAPTURE_DIMENSION_OK: 720x1280
339 [P3423] BUTTON_EXPORT_FIND_TYPE: function
340 [P3423] FIND_CALL_START
341 [BUTTON] 原始 threshold: 26, 实际 threshold: 50
342 [IMAGE] 多点找色开始
343 [IMAGE] 多点找色未找到
344 [P3423] FIND_CALLED: true
345 [P3423] FIND_EXCEPTION_OCCURRED: false
346 [P3423] FIND_ERROR_MESSAGE: none
347 [P3423] FIND_FOUND: false
348 [P3423] FIND_CLICKED: false
349 [P3423] FIND_X: null
350 [P3423] FIND_Y: null
351 [P3423] FIND_POINT_IS_NULL: true
352 [P3423] FIND_POINT_X: null
353 [P3423] FIND_POINT_Y: null
354 [P3423] IMAGE_SAVE_RESULT: true
355 [P3423] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.23-screen.png
356 [P3423] SAVED_FILE_EXISTS: true
357 [P3423] SAVED_FILE_BYTES: 1125849
358 [P3423] STATUS: FIND_NOT_FOUND
359 [P3423] END
```

### 4.1 `buttonTools.find()` 返回结果

| 字段 | 值 |
|---|---|
| `found` | `false` |
| `clicked` | `false` |
| `x` | `null` |
| `y` | `null` |
| `point` 是否为空 | `true`（`FIND_POINT_IS_NULL: true`；`point.x=null`、`point.y=null`） |
| 是否发生异常 | `false`（`FIND_EXCEPTION_OCCURRED: false`，`FIND_ERROR_MESSAGE: none`） |
| 最终状态 | `FIND_NOT_FOUND` |
| 坐标 | 未返回坐标（无 `found=true` 坐标） |

调用路径日志顺序确认为：`buttonTools.find()` 1 次 → `[BUTTON] 原始 threshold: 26, 实际 threshold: 50` → `[IMAGE] 多点找色开始` → `[IMAGE] 多点找色未找到`。未出现任何 `buttonTools.click()`、输入 API 或 OCR 日志。

---

## 5. 截图属性、同帧确认与人工检查

### 5.1 文件与 PNG 属性

| 属性 | 值 |
|---|---|
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.23-screen.png` |
| 仓库路径 | `evidence/phase-3.4.23-screen.png` |
| 设备 / 仓库文件大小 | 1,125,849 bytes / 1,125,849 bytes |
| SHA-256（设备与仓库一致） | `a5ef286072e30062abd0a8bf8e16f230ee7fd47c04460a699d45e4c895756240` |
| PNG 签名 | 正确 |
| 可解码 | 是（Pillow `load()` 成功） |
| 格式 / 模式 | PNG / RGBA（alpha 全为 255） |
| 分辨率 | 720 × 1280 |
| 整图平均 RGB | `[83.4471, 83.6324, 81.2703]` |
| 整图亮度均值 / 标准差 | `83.3077` / `69.2959` |
| 全黑像素 | 15,124（1.6411%） |

### 5.2 截图与识别调用是否为同一帧

**是，同一 Image 对象。** 脚本中只有一个截图对象变量 `captured`：

1. `captured = captureScreen();` 仅执行一次（720×1280 检查通过）；
2. `buttonTools.find(captured, ENTER_GAME_HELPER, { threshold: ENTER_THRESHOLD_OVERRIDE });` 直接传入同一个 `captured`；
3. `images.save(captured, outputPath);` 随后保存同一个 `captured`；
4. 脚本没有第二次 `captureScreen()`、第二次 `find()` 或第二次 `images.save()`。

因此 `evidence/phase-3.4.23-screen.png` 与本次找色使用的 `captured` 是同一帧、同一对象。执行日志中 `CAPTURE_SCREEN_NON_NULL` 后只有一次 `FIND_CALL_START` 和一次 `IMAGE_SAVE_RESULT: true`。

### 5.3 人工查看结果

使用 Read 工具直接查看拉回的 `evidence/phase-3.4.23-screen.png`（完整 720×1280）：

- 有效 PNG，分辨率 720×1280；游戏登录页可见：“次神 / 光之觉醒”标题、绿色“进入游戏”按钮、右侧“隐私政策”、底部“健康游戏忠告”和版号信息清晰；
- 没有系统截屏授权弹窗，没有模态遮罩；
- 绿色“进入游戏”按钮清晰可见，目标区域 `[240,870,240,110]` 与按钮 bbox `[255,886,464,969]` 完整无遮挡；
- 左上角 MCP 运行面板、顶部调试条、右侧 BJ 按钮为常驻非模态 Bot.js/MCP 调试浮层，与历史参考一致，不影响按钮区域。

### 5.4 静态像素观察（仅供后续分析，不代表原生 threshold 判定）

| 指标 | Phase 3.4.23 新截图 | Phase 3.4.22 参考 |
|---|---:|---:|
| 区域 `#55b335` 精确像素 | 991 | 991 |
| 全图 `#55b335` 精确像素 | 1,039 | 1,039 |
| 绿色按钮 bbox | `[255,886,464,969]` | `[255,886,464,969]` |
| 最佳锚点 | `(358,929)` RGB `(85,179,53)` | `(358,929)` RGB `(85,179,53)` |
| 区域平均亮度 | 122.224 | 117.273 |
| 与 3.4.22 差异像素 | 63.0406%（按钮区域 24.8636%） | — |

新截图按钮区域锚点 `(358,929)` 及 8 个偏移点中前 5 个偏移点与期望色完全一致（6/9 点精确匹配）；静态距离：

| 点 | 坐标 | 实际 RGB | 期望 RGB | 静态距离 |
|---|---:|---|---|---:|
| 锚点 0 | `(358,929)` | `(85,179,53)` | `(85,179,53)` | 0.000 |
| 偏移 1 `(2,-27)` | `(360,902)` | `(146,221,72)` | `(146,221,72)` | 0.000 |
| 偏移 2 `(-87,-32)` | `(271,897)` | `(202,240,105)` | `(202,240,105)` | 0.000 |
| 偏移 3 `(88,22)` | `(446,951)` | `(143,207,72)` | `(143,207,72)` | 0.000 |
| 偏移 4 `(-80,36)` | `(278,965)` | `(18,116,16)` | `(18,116,16)` | 0.000 |
| 偏移 5 `(49,0)` | `(407,929)` | `(81,171,50)` | `(81,171,50)` | 0.000 |
| 偏移 6 `(50,72)` | `(408,1001)` | `(118,43,49)` | `(137,50,58)` | 22.159 |
| 偏移 7 `(-154,35)` | `(204,964)` | `(191,191,132)` | `(191,179,97)` | 37.000 |
| 偏移 8 `(-112,-43)` | `(246,886)` | `(40,50,71)` | `(130,117,66)` | 112.312 |

上述仅为本地 Pillow 静态像素观察，未模拟或执行原生 threshold 算法；本阶段未据此修改任何参数、未重试、未更换 Helper。识别结论以生产 `buttonTools.find()` 返回的 `found=false` 为准。

---

## 6. 执行后状态复核

| 检查项 | 执行后实测结果 |
|---|---|
| `engines(op=list)` | `{"count":0,"executions":[]}`，无残留脚本 |
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同项 |
| 当前焦点窗口 | `mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}` |
| 游戏进程 | PID `4631`，与执行前一致 |
| 无障碍服务 | `accessibility_enabled=1` |
| 设备输出文件 | `/storage/emulated/0/botjs/mcp/phase-3.4.23-screen.png` 存在，1,125,849 bytes |
| 设备/仓库 SHA-256 | 均为 `a5ef286072e30062abd0a8bf8e16f230ee7fd47c04460a699d45e4c895756240` |

---

## 7. 操作计数、边界与偏差说明

| 操作 | 次数 | 说明 |
|---|---:|---|
| MCP `initialize` | 1 | 客户端 `verify-agent`，无配对弹窗 |
| MCP `engines(op=list)` | 2 | 执行前、执行后各一次，均 `count:0` |
| MCP `engines.run_file` | 1 | 仅 `phase-3.4.23-find-enter-button.js`，无重试 |
| ADB 推送脚本 | 1 | 推送到 `/storage/emulated/0/botjs/mcp/phase-3.4.23-find-enter-button.js` 并回读哈希 |
| ADB 拉取截图 | 1 | 拉取到 `evidence/phase-3.4.23-screen.png` |
| `auto.js` 授权函数 | 1 | 自动点击“立即开始”，严格返回 `true` |
| 授权后等待 | 1 | `sleep(1000)` |
| `captureScreen()` | 1 | 返回 720×1280 非空图像 |
| `buttonTools.find()` | 1 | 传原始 Helper + `{threshold: 50}`；返回 `found=false`，无异常 |
| `buttonTools.click()` | 0 | 已核对静态脚本与运行日志均无调用 |
| 实际游戏输入 | 0 | 无点击、按键、滑动 |
| `images.save()` | 1 | 返回 `true`，文件存在且非空 |
| OCR | 0 | 无 |
| ADB input | 0 | 无 |
| 游戏启停 / 前台切换 / Bot.js 重启 | 0 | 无 |
| 系统设置修改 | 0 | 无 |
| 生产代码 / 已有测试修改 | 0 | 无 |
| ZIP 打包 | 0 | 无 |

### 偏差记录

1. **`found=false`**：生产 `buttonTools.find()` 正常返回 `{found:false, clicked:false, x:null, y:null, point:null}`，无异常。按任务书未重试、未改 threshold、未改 Helper/region、未再次执行找色。PASS 仅代表 API 调用路径有效，不代表按钮一定找到。
2. **`resultReported=false`**：MCP 结构化结果 `resultReported=false`，因为脚本未调用 result API；完整结束状态由控制台 `[P3423] STATUS: FIND_NOT_FOUND` 与 `[P3423] END` 给出，`status=finished` 且执行后 `engines.list` 为 0。
3. **常驻非模态调试浮层**：截图包含 Bot.js/MCP 常驻非模态浮层（左上 MCP 面板、顶部调试条、右侧 BJ 按钮），与历史截图同类，未遮挡目标区域 `[240,870,240,110]` 与按钮 bbox `[255,886,464,969]`。
4. **静态像素观察**：新截图锚点 (358,929) 与 5 个偏移点精确匹配，但偏移点 6/7/8 静态距离分别为 22.159/37.0/112.312；该观察仅随证据记录，供后续分析，不构成本阶段修改参数或重试的依据。

---

## 8. 验收结果与阶段边界

| 验收标准 | 结果 |
|---|---|
| 生产 `button.js`、`image.js` 正常加载 | PASS |
| Helper 原文与解析参数没有变化（原始 threshold=26、实际覆盖=50） | PASS |
| 原生多点找色调用路径正常返回（无异常） | PASS（返回 `found=false`） |
| 没有任何游戏输入、`buttonTools.click()` 0 次 | PASS |
| 截图有效，且能与本次找色使用的 Image 对应（同一对象/同一帧） | PASS |
| 证据完整、文件范围正确 | PASS |
| 阶段结论 | **PASS（技术测试结果 found=false）** |

**阶段边界**：本阶段只验证现有生产 `button.js` 的 `find()` 路径能够正常调用并返回技术结果；未找到坐标，未进行任何点击，也未修改任何匹配参数或生产代码。后续是否分析八点颜色、偏移位置、threshold 或原生返回逻辑由架构师决定。

---

## 9. 提交范围

- 本阶段基线 HEAD：`9be0f32eaab02b28b32d5f94f6308d5417733057`
- 证据提交：`d96f698c5cda885e53cb0465dd7121ef6a870d46`
- 证据提交 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/9be0f32eaab02b28b32d5f94f6308d5417733057..d96f698c5cda885e53cb0465dd7121ef6a870d46
- 证据提交包含：
  - `tests/phase-3.4.23-find-enter-button.js`（6,028 bytes，SHA-256 `3f51fe6f1c352c71fb3253743513ac2560ff7fb715d233c883a630866567d853`）
  - `evidence/phase-3.4.23-screen.png`（1,125,849 bytes，SHA-256 `a5ef286072e30062abd0a8bf8e16f230ee7fd47c04460a699d45e4c895756240`）
  - `evidence/phase-3.4.23-result.json`（85,532 bytes，SHA-256 `358d94db6ef1a0697348467671f6d6fa15ab708be9325613fc1ffc97a795a0b6`）
- 报告提交包含：
  - `reports/phase-3.4.23-find-enter-button.md`
- 未修改任何生产文件、已有测试、历史 Helper 或既有证据文件。
