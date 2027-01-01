# Phase 3.4.22 — 授权流程后的真实游戏画面采集验证报告

- **阶段结论**：**PASS**
- **执行日期**：2027-01-01（UTC+8）
- **范围**：仅验证当前 `auto.js` 完成授权后，Bot.js `captureScreen()` 能否得到无系统授权弹窗、无模态遮罩的真实游戏画面；**不调用多点找色/按钮查找/OCR，不进行任何游戏点击**
- **仓库**：`habppygh/botjs-color-scaffold`，分支 `main`
- **阶段基线 HEAD**：`230ddd8ded13cfffd062c03037985c7e7122d880`（Phase 3.4.22-R1 最终 HEAD）
- **设备**：MuMu 模拟器，Android 12 / SDK 32，720×1280，ADB 序列号 `127.0.0.1:16384`
- **Bot.js 基线**：`org.botjs.app` 1.0.5 / 10005，第一代 Rhino 引擎
- **游戏包名 / Activity**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`

---

## 1. 执行前新鲜只读门禁（PASS）

| 检查项 | 实测结果 |
|---|---|
| MCP 客户端 | 使用历史已配对名称 `verify-agent`，会话 `b4158542-e180-44c0-8b90-9da0515b5e55`，未触发配对弹窗 |
| `engines(op=list)` | `{"count":0,"executions":[]}`，`isError=false` |
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同项 |
| 当前焦点窗口 | `mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}`；`mFocusedApp` 同 Activity |
| 游戏进程 | PID `4631` |
| 屏幕尺寸 | `Physical size: 720x1280` |
| 无障碍服务 | `accessibility_enabled=1`；`dumpsys accessibility` Bound services 含 `AutoJs6` 与 `Bot.js`（`capabilities=251, eventTypes=TYPES_ALL_MASK`） |
| 设备 `auto.js` SHA-256 | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2`，与仓库基线一致 |
| 输出文件 `/storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png` | 执行前不存在：`No such file or directory` |
| 生产文件 | `app.js`、`auto.js`、`button.js`、`image.js`、`input.js`、`main.js`、`ocr.js` 的 SHA-256 均匹配阶段基线，无修改 |

---

## 2. 探测脚本与部署校验

- **仓库路径**：`tests/phase-3.4.22-capture-clean-screen.js`
- **设备运行路径**：`/storage/emulated/0/botjs/mcp/phase-3.4.22-capture-clean-screen.js`
  - 部署在 `/storage/emulated/0/botjs/mcp/` 根目录，与生产 `auto.js` 同目录，使脚本内 `require("./auto.js")` 按相对路径直接加载当前生产授权模块（与历史阶段部署方式一致）。
- **脚本大小**：3195 bytes
- **脚本 MD5**：`565d67826757da5f7b6ab543e89fad8b`
- **脚本 SHA-256**：`b9e7bc66ef280213ea7fb059e501a37f5fbc574508106dd7bff15fba19ea7b35`
- **Git blob**：`cd4624143e7b25a4bb85ed926c1911fb6d146e2f`
- **设备回读**：ADB `sha256sum` 与 `md5sum` 均与本地仓库一致，`contentEqual=true`。
- **静态检查**：
  - `node --check` PASS（退出码 0）
  - 声明统计：`let=14`、`const=0`、`var=0`
  - 调用计数：`autoGrant()` 1 次、`captureScreen()` 1 次、`sleep(1000)` 1 次、`images.save()` 1 次
  - 禁止 API 计数均为 0：`button`、`findMultiColors`、`findImage`、`ocr`、`click`、`recycle`、`requestScreenCapture`、`input`、`swipe`、`press`
  - 未引入新模块；未调用 `recycle()`
- **授权函数导出形式**：脚本运行时日志确认 `typeof autoGrant === "function"`，按函数直接调用，未误当对象方法。

---

## 3. 唯一一次 MCP `engines.run_file` 执行结果

- **MCP 请求**：
  ```json
  {"method":"tools/call","id":3,"params":{"name":"engines","arguments":{"timeoutMs":60000,"path":"phase-3.4.22-capture-clean-screen.js","op":"run_file"}},"jsonrpc":"2.0"}
  ```
- **调用次数**：`run_file` 1 次；重试 0 次
- **HTTP 状态**：200
- **JSON-RPC `isError`**：`false`
- **executionId / scriptExecutionId**：`13` / `13`
- **engine / workingDirectory**：`rhino` / `/storage/emulated/0/botjs/mcp`
- **status / waited / waitMs / durationMs**：`finished` / `true` / `60000` / `5525`
- **consoleCount / consoleTruncated**：`29` / `false`
- **resultReported**：`false`（脚本未调用 result API；结束状态由控制台日志给出）
- **完整控制台日志（29 条）**：

```text
283 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.22-capture-clean-screen.js]
284 [P3422] START
285 [P3422] AUTO_EXPORT_TYPE: function
286 [AUTO] 开始自动授权
287 [AUTO] 等待系统授权按钮（最多 20000ms）
288 [AUTO] 请求截屏权限
289 [AUTO] 找到授权按钮: 立即开始
290 [AUTO] 点击结果: true
291 [AUTO] 子线程点击状态: true
292 [AUTO] 截屏权限请求成功
293 [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
294 [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=142
295 [AUTO] CONFIRM_QUERY: index=2, elapsedMs=293, result=null, consecutiveNull=2, queryCostMs=46
296 [AUTO] 授权弹窗已消失确认: elapsedMs=340, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
297 [AUTO] 最终返回: true
298 [P3422] AUTH_RESULT: true
299 [P3422] AUTH_RESULT_TYPE: boolean
300 [P3422] AUTH_OK
301 [P3422] WAIT_AFTER_AUTH_MS: 1000
302 [P3422] CAPTURE_WIDTH: 720
303 [P3422] CAPTURE_HEIGHT: 1280
304 [P3422] CAPTURE_SCREEN_NON_NULL
305 [P3422] CAPTURE_DIMENSION_OK: 720x1280
306 [P3422] IMAGE_SAVE_RESULT: true
307 [P3422] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png
308 [P3422] SAVED_FILE_EXISTS: true
309 [P3422] SAVED_FILE_BYTES: 1095818
310 [P3422] STATUS: CAPTURE_SAVED
311 [P3422] END
```

授权流程关键证据：

- `[AUTO] 找到授权按钮: 立即开始`
- `[AUTO] 点击结果: true`
- `[AUTO] 授权弹窗已消失确认: elapsedMs=340, queries=2, consecutiveNull=2`
- `[P3422] AUTH_RESULT: true`、`AUTH_RESULT_TYPE: boolean`
- 授权成功后额外 `sleep(1000)`，再执行唯一一次 `captureScreen()`。

---

## 4. 截图证据与人工检查

### 4.1 文件与 PNG 属性

| 属性 | 值 |
|---|---|
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png` |
| 仓库路径 | `evidence/phase-3.4.22-screen.png` |
| 设备文件大小 | 1,095,818 bytes |
| 仓库文件大小 | 1,095,818 bytes |
| SHA-256（设备与仓库一致） | `b177de06b6eab670904c00952e43f3134f9a1da3728556abc7538b1fbbc30bcd` |
| PNG 签名 | 正确 |
| 可解码 | 是（Pillow `load()` 成功） |
| 格式 / 模式 | PNG / RGBA（alpha 全部 255） |
| 分辨率 | 720 × 1280 |
| 整图平均 RGB | `[82.4422, 84.275, 82.3221]` |
| 整图亮度均值 / 标准差 | `83.5043` / `68.6143` |
| 全黑像素 | 15,163（1.6453%） |
| 精确颜色数 | 154,674 |

### 4.2 人工查看结果

使用 Read 工具直接查看了拉回的 `evidence/phase-3.4.22-screen.png`（完整 720×1280）：

- 有效 PNG，分辨率 720×1280；
- 画面为**游戏登录页面**：“次神 / 光之觉醒”标题、绿色“进入游戏”按钮、右侧“隐私政策”、底部“健康游戏忠告”和版号信息均可辨认；
- **没有系统截屏授权弹窗**，没有白色授权弹窗；
- **没有覆盖全屏的模态遮罩**，画面亮度正常，没有被压暗；
- 绿色“进入游戏”按钮清晰可见，目标区域 `[240,870,240,110]` 内按钮完整无遮挡；
- 画面中存在 Bot.js/MCP 常驻非模态调试浮层（左上角 MCP 运行面板、顶部调试条、右侧 BJ 悬浮按钮），与 Phase 3.4.7 参考图同类，未遮挡按钮区域 `[240,870,240,110]` 与按钮 bbox。
- 结论：满足“无系统授权弹窗、无模态遮罩、绿色进入游戏按钮清晰可见”的验收条件。

### 4.3 像素统计与 Phase 3.4.7 / 3.4.8 对比

目标按钮区域：`[240,870,240,110]`（x=240..479，y=870..979）；按钮参考基点色 `#55b335`。

| 指标 | Phase 3.4.22 新截图 | Phase 3.4.7 参考图 | Phase 3.4.8 授权弹窗图 |
|---|---:|---:|---:|
| 区域 `#55b335` 精确像素 | 991 | 991 | 0 |
| 全图 `#55b335` 精确像素 | 1,039 | 1,039 | 0 |
| 最大绿色连通域像素 | 13,915 | 13,915 | 13,293 |
| 绿色按钮 bbox | `[255,886,464,969]` | `[255,886,464,969]` | `[255,887,464,968]` |
| 按钮 bbox 平均 RGB | `[113.215,170.754,69.684]` | `[112.988,170.77,69.811]` | `[31.812,48.752,19.739]` |
| 区域平均亮度 | 117.273 | 117.531 | 66.604 |
| 区域近白像素数 | 616 | 616 | 4,080 |
| 最佳锚点 | `(358,929)` | `(358,929)` | 无精确 `#55b335` 锚点 |
| 锚点 RGB | `(85,179,53)` | `(85,179,53)` | 该点被压暗，无精确匹配 |
| 8 个偏移点中精确匹配 | 6/8 | 6/8 | — |
| 锚点 9 点平均颜色距离 | 11.192 | — | — |

**新截图 vs Phase 3.4.7**：

- 绿色按钮 bbox 完全一致：`[255,886,464,969]`；
- 区域与全图 `#55b335` 精确像素数均完全相同：991 / 1,039；
- 最佳锚点完全相同：`(358,929)`，RGB 均为 `(85,179,53)`；
- 按钮 bbox 平均 RGB 差值：`[+0.227, -0.016, -0.127]`（最大绝对差值 0.227）；
- 区域平均亮度差：`-0.258`；
- 视觉与像素统计均表明按钮颜色、位置与 Phase 3.4.7 干净登录页高度接近。

**相对 Phase 3.4.8 的改善**：

- Phase 3.4.8 区域 `#55b335` 精确像素为 0、区域近白像素 4,080、平均亮度 66.604，且存在白色授权弹窗与遮罩压暗；
- 本阶段新截图恢复为 991 个精确 `#55b335` 像素、近白像素 616、平均亮度 117.273，按钮区域亮度与颜色恢复到 Phase 3.4.7 干净参考水平。

说明：以上为本地 Pillow 静态像素分析，不代表原生 `images.findMultiColors` 的 threshold 判定；本阶段未调用该 API。

---

## 5. 执行后状态复核

| 检查项 | 执行后实测结果 |
|---|---|
| `engines(op=list)` | `{"count":0,"executions":[]}`，无残留脚本 |
| 当前前台 Activity | `topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}`；`ResumedActivity` 同项 |
| 当前焦点窗口 | `mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}` |
| 游戏进程 | PID `4631`，与执行前一致 |
| 无障碍服务 | `accessibility_enabled=1` |
| 设备输出文件 | `/storage/emulated/0/botjs/mcp/phase-3.4.22-screen.png` 存在，1,095,818 bytes |
| 设备/仓库 SHA-256 | 均为 `b177de06b6eab670904c00952e43f3134f9a1da3728556abc7538b1fbbc30bcd` |

---

## 6. 操作计数、边界与偏差说明

| 操作 | 次数 | 说明 |
|---|---:|---|
| MCP `initialize` | 1 | 客户端 `verify-agent`，未触发配对 |
| MCP `engines(op=list)` | 2 | 执行前、执行后各一次，均 `count:0` |
| MCP `engines.run_file` | 1 | 仅 `phase-3.4.22-capture-clean-screen.js`，无重试 |
| ADB 推送脚本 | 1 | 推送到 `/storage/emulated/0/botjs/mcp/phase-3.4.22-capture-clean-screen.js` 并回读哈希 |
| ADB 拉取截图 | 1 | 拉取到 `evidence/phase-3.4.22-screen.png` |
| `auto.js` 授权函数调用 | 1 | 自动点击系统授权按钮“立即开始”，返回严格 `true` |
| 授权后等待 | 1 | `sleep(1000)` |
| `captureScreen()` | 1 | 返回 720×1280 非空图像 |
| `images.save()` | 1 | 返回 `true`，文件存在且非空 |
| ADB input（点击/按键/滑动/文本） | 0 | 无 |
| force-stop / kill / am stop / 重启应用 | 0 | 无 |
| 系统设置修改 | 0 | 无 |
| 游戏点击 / 游戏输入 | 0 | 无 |
| 多点找色 / 按钮查找 / OCR | 0 | 无 |
| 生产代码 / 已有测试修改 | 0 | 无 |
| ZIP 打包 | 0 | 无 |

### 偏差记录

1. **常驻非模态调试浮层**：截图中存在 Bot.js/MCP 的常驻非模态浮层（左上 MCP 面板、顶部调试条、右侧 BJ 悬浮按钮）；它们不是系统授权弹窗或模态遮罩，且完全不遮挡 `[240,870,240,110]` 目标区域与按钮 bbox `[255,886,464,969]`。本阶段人为确认无系统授权弹窗、无模态遮罩，按钮清晰。
2. **`resultReported=false`**：MCP 结构化结果 `resultReported=false`，因为脚本未调用 result API；完整结束状态由控制台 `[P3422] STATUS: CAPTURE_SAVED`、`[P3422] END` 给出，且执行状态为 `finished`、后续 `engines.list` 为 0。
3. **设备运行路径**：探测脚本仓库路径为 `tests/phase-3.4.22-capture-clean-screen.js`，部署到设备时按历史约定放到 `/storage/emulated/0/botjs/mcp/` 根目录（与 `auto.js` 同目录），以保证 `require("./auto.js")` 相对路径加载当前生产授权模块；仓库内脚本未改动。

---

## 7. 验收与阶段边界

| 验收标准 | 结果 |
|---|---|
| 授权函数调用成功且严格返回 true | PASS |
| 唯一一次 `captureScreen()` 成功 | PASS |
| PNG 有效、720×1280、可解码 | PASS |
| 无系统截屏授权弹窗、无模态遮罩，画面不过暗 | PASS |
| 游戏登录页与绿色“进入游戏”按钮可辨认 | PASS |
| 按钮颜色/位置与 Phase 3.4.7 参考图接近 | PASS（bbox、锚点、精确颜色像素数一致，bbox 平均 RGB 差 ≤ 0.227） |
| 无游戏输入、无游戏点击 | PASS |
| 未修改生产代码、未修改已有测试 | PASS |
| 文件范围和证据完整 | PASS |

**阶段边界说明**：本阶段仅证明当前 `auto.js` 授权流程后，Bot.js `captureScreen()` 截图链路能取得无系统授权弹窗、无模态遮罩的真实游戏画面；未调用 `button.find()`、`images.findMultiColors()`、`images.findImage()` 或 OCR，未验证原生 threshold 判定，也未进行任何真实游戏点击。真实游戏点击仍未授权。

---

## 8. 提交范围

- 本阶段基线 HEAD：`230ddd8ded13cfffd062c03037985c7e7122d880`
- 证据提交：`c05e5872d457d26d7ac0d4f3a87f0546c8de7675`
- 基线到证据提交 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/230ddd8ded13cfffd062c03037985c7e7122d880..c05e5872d457d26d7ac0d4f3a87f0546c8de7675
- 证据提交包含：
  - `tests/phase-3.4.22-capture-clean-screen.js`
  - `evidence/phase-3.4.22-screen.png`
  - `evidence/phase-3.4.22-result.json`（62,740 bytes，SHA-256 `9b7c9e1da317ae4cc5430ff8b78ca5bd0478603a2cc4b30503a13585cafe217a`）
- 报告提交包含：
  - `reports/phase-3.4.22-clean-screen-capture.md`
- 未修改任何生产文件、已有测试、历史 Helper 或既有证据文件。
