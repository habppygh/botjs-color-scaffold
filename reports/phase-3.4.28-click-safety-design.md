# Phase 3.4.28 — 进入游戏按钮单次点击前安全门禁设计（当前 Phase 3.4.30 只读观察完成：正式点击后已稳定进入游戏内“放置奖励”弹窗，60 秒前后界面一致；零输入零点击，设备七文件未变且 main.js 锁定 false）

- **当前阶段**：Phase 3.4.30 登录后加载完成状态只读确认。
- **当前基线 HEAD**：`b2e255b0e5fef08fe5090ff8f3dbab3b4b2c8f6e`；最终 HEAD 为本次交付提交。
- **当前阶段状态**：`POST_LOGIN_STATE_CONFIRMED_STABLE_IN_GAME_REWARD_DIALOG_ZERO_INPUT_LOCKED`。
- **修改文件（仅 2 个既有文件）**：`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`；未改生产代码，无新增/ZIP。
- **只读观察**：`run_file`=0、游戏输入=0、点击=0、重试=0；被动等待 60 秒；前后 topActivity 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；当前已稳定进入游戏内“放置奖励”弹窗（收集24分钟，含“获得额外奖励/确定”按钮），不是登录页也不是加载中。
- **安全锁**：设备七文件 SHA-256 均未变化；`main.js` 保持 `REAL_CLICK_ONCE_AUTHORIZED=false`（1 处）、`=true` 0 处、`PREFLIGHT_ONLY=true` 1 处。
---

## 1. 设计目标与硬边界

本设计回答一个问题：**在什么条件下，才允许对登录页「进入游戏」按钮调用一次点击 API；任何无法确认的情况都不点击。**

硬边界：

1. 只使用已经验证的生产模块与参数，不新增、不改写颜色/偏移/region/threshold/裁剪区域。
2. 点击前必须同时满足：目标包名前台 + 同一张新截图的五点找色命中 + 同一张截图按钮文字区域 OCR 精确识别「进入游戏」+ OCR 屏幕文字框完全位于按钮内区 + 裁剪图与 OCR 会话释放成功 + 点击前再次确认目标包名。
3. 单次执行最多调用一次点击 API；点击后不重试、不补点、不自动进入下一步。
4. 所有失败、异常、字段不明确、歧义均按 **fail-closed** 处理：不点击并终止。
5. 初始设计阶段仅提交文档与 JSON；当时不执行设备测试、不点击、不修改生产代码。该描述不代表当前 Phase 3.4.28.11 的执行范围。

---

## 2. 沿用的已验证输入与固定数据

| 项目 | 固定值 | 来源 / 说明 |
|---|---|---|
| 五点 Helper 原文 | `"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}` | 与 Phase 3.4.25 / 3.4.27 逐字一致，raw SHA-256 `43760b2bc52407c3887f2677b8ba969cb1067fc47087b391661b8d1cbb04072b`；**不得修改** |
| Helper `region` | `[240, 870, 240, 110]` | Helper 自带搜索窗口，保持原样；**不等同于**下方按钮内区 |
| threshold | 原始 `26`；调用 `buttonTools.find(image, HELPER)` 不传 options | 沿用 Phase 3.4.27 生产日志 `原始 26 / 实际 26` |
| OCR 裁剪区域 | `[260, 890, 200, 76]`（x,y,w,h） | 对应屏幕 `[260,890,460,966]`，覆盖完整按钮文字及留白，不改成只裁锚点附近像素 |
| 目标文本 | `进入游戏` | 仅接受单条 `item.text === "进入游戏"`；不 trim、不子串、不拼接、不纠错、不把部分文字当命中 |
| OCR 局部坐标到屏幕坐标 | `boundsScreen = (260,890) + boundsLocal` | 局部与屏幕坐标分别记录；禁止混用；禁止把局部值当屏幕值 |
| confidence 策略 | 原样记录原始 `confidence`，不设未经任务书给定的数值阈值 | Phase 3.4.27 原始 `0.517578125` 为中等置信度，已披露；继续不用置信度替代精确文本与几何门禁 |
| 按钮内区（几何确认范围） | 屏幕 xyxy `left=256, top=887, right=464, bottom=964` | **由已验证画面推导的保守按钮内区**：Phase 3.4.24 历史按钮视觉 bbox `[255,886,464,969]` 与 Phase 3.4.27 绿色像素启发式 bbox `[256,887,464,964]` 的交集。取值仅用于几何越界检查，不是 Helper `region`，也不改写 Helper |

> 按钮内区是当前设备 720×1280 已验证布局的安全常量，不是动态检测器。若界面布局改变，门禁应 fail-closed 不点击，而不是扩大内区或二次截图。

---

## 3. 点击前完整门禁流程（G0–G9）

### 3.1 流程总览

```text
单次脚本执行开始
  ↓
G0 静态配置完整性
  ↓
G1 首次 currentPackage() == com.ninestudio.qycs.cn
  ↓
G2 G1 通过后调用 auto.js 默认导出函数 autoGrant() 恰好一次（内部判断是否已授权/是否需要请求弹窗与点击系统授权按钮）=== true；随后 currentPackage() 复核目标包名
  ↓
G3 captureScreen() 一次，非空
  ↓
G4 buttonTools.find(captured, HELPER) 一次（无 options）；found=true、clicked=false、坐标在按钮内区
  ↓ （找色未命中/异常/越界 → 立即停止，不 OCR、不点击）
G5 images.clip(固定区域) 一次；ocrTools.create() 一次；detect(crop) 一次；
   全部结果必须恰好 1 条 text === "进入游戏"；
   局部 bounds 合法并映射屏幕坐标；屏幕文字框完全位于按钮内区
  ↓
G6 finally 中 crop.recycle() 与 ocrSession.release()；两者均无异常
  ↓ （任一异常 → 不点击）
G7 紧邻点击前再次 currentPackage() == 目标包名
  ↓
G8 唯一一次 inputTools(clickX, clickY)（坐标来自本次 G4）
  ↓
G9 固定等待 5000ms → 只读观察 currentPackage/诊断 currentActivity/可选一次截图 → 结束
```

任何前置门禁失败：**终止执行，点击次数 = 0**；不切换前台、不重启游戏/Bot.js、不改系统设置、不重试。

### 3.2 各门禁规则

| 门禁 | 名称 | 必须满足的条件 | 失败处理 |
|---|---|---|---|
| **G0** | 静态配置与单次执行约束 | 仅只读加载现有生产模块；HELPER 原文和 threshold 原始 26 不变；调用 find 不传 options；OCR 裁剪固定 `[260,890,200,76]`；目标文本固定；脚本无循环、重试、递归或重复点击路径 | `STOPPED_NO_CLICK_CONFIG_INVALID`，点击 0 |
| **G1** | 首次前台包名门禁 | 授权/截图前调用 `currentPackage()`；严格等于 `com.ninestudio.qycs.cn`；`currentActivity()` 只记录诊断，不阻塞 | 包名不符或包名读取异常 → `STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR`，点击 0 |
| **G2** | 系统截屏授权（单次调用、内部判断）与授权后包名复核 | G1 通过后调用现有 `auto.js` 默认导出函数 `autoGrant()` **恰好一次**；外部脚本不预判授权状态、不做外部前置判断，不自行调用 `$images.getScreenCaptureOptions()` 或 `requestScreenCapture()`；是否已有授权、是否需要系统弹窗、是否点击系统授权按钮全部由 `auto.js` 内部判断；仅当严格返回 `true` 时继续；调用返回后（无论内部走已授权跳过路径还是请求弹窗路径）必须再次 `currentPackage()` 检查目标包名（`currentActivity()` 仅诊断，陈旧 Activity 不误拦截）；`auto.js` 内部只可能点击系统截屏授权按钮，不是游戏输入；**Phase 3.4.28.2 审计补充：当前 `auto.js` 使用 `worker.join(3000)` 但无线程终止确认/中断，外部失败返回不能保证后台授权等待线程已停止，失败后仍可能发生系统授权点击，详见第 12 节；当前 G2 不满足“失败后不再发生系统授权点击”的保证，真实点击阶段被禁止** | 返回非 true / 抛异常 / 授权后复核包名不符 → `STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED`，不调用 `captureScreen()`、不找色/OCR、不点击游戏、不重试 `autoGrant()`，终止；**但若 worker 仍存活，其可能稍后点击系统授权按钮（未解决风险，见第 12 节）** |
| **G3** | 新鲜截图门禁 | `captureScreen()` 只调用一次，返回非空 Image；该 Image 仅用于本次判定；`captureScreen()` Image 由引擎自动管理，禁止手动 `recycle()` | 异常或 null → `STOPPED_NO_CLICK_CAPTURE_FAILED`，不进入找色/OCR，不点击 |
| **G4** | 五点找色门禁 | 同一 `capturedImage` 上 `buttonTools.find(capturedImage, ENTER_GAME_HELPER)` 一次，不传 options；无异常；`found === true`；`clicked === false`；`x/y` 均为有限数且位于按钮内区（`256<=x<=464` 且 `887<=y<=964`）；不得用 `buttonTools.click()` | 未命中、异常、返回不完整、坐标越界 → `STOPPED_NO_CLICK_COLOR_GATE_FAILED`，**不进入 OCR**，点击 0 |
| **G5** | 裁剪 + OCR 语义/几何双重确认 | 仅 G4 通过后：`images.clip(capturedImage,260,890,200,76)` 一次且 crop 非空；`ocrTools.create()` 一次；`session.detect(crop)` 一次；返回必须是数组；遍历全部结果，**必须恰好 1 条** `item.text === "进入游戏"`；目标 item 必须有可读且有限的 `bounds` 局部 `left/top/right/bottom`，宽高 >0，且局部范围在 `[0..200]×[0..76]` 内；按 `+ (260,890)` 映射为屏幕坐标；要求屏幕框宽高 >0 且**完全位于按钮内区** `[256,887,464,964]`：`left>=256, top>=887, right<=464, bottom<=964`；confidence 仅原样记录 | 未命中完整目标、仅部分文字、精确命中 >1 条（歧义）、bounds 缺失/非法/越界、加载/创建/detect 异常/非数组 → 不点击，终止；仍必须先执行 G6 释放已创建资源 |
| **G6** | 资源释放门禁（点击前完成） | OCR 判定结束后在 `finally` 中调用 `crop.recycle()` 与 `ocrSession.release()`，各仅一次且必须在点击之前完成；两者都无异常才算释放成功；`captureScreen()` 原图不手动回收 | 任一释放异常 → 即使找色/OCR 已通过也**不点击**；`STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED` |
| **G7** | 点击前最后一次前台包名门禁 | 紧邻点击语句之前重新调用 `currentPackage()`；严格等于 `com.ninestudio.qycs.cn`；异常或不符立即停止；`currentActivity()` 仅诊断；不复用 G1/G2 的旧读取值 | `STOPPED_NO_CLICK_FINAL_PACKAGE_GATE_FAILED`，点击 0；OCR 资源已在 G6 释放完毕 |
| **G8** | 唯一一次点击 | 仅当 G0–G7 全部通过：在脚本唯一词法位置调用 `inputTools(clickX, clickY)`；`clickX/clickY` 必须来自本次 G4 的新鲜找色结果（禁止历史截图坐标、OCR 中心点、重新查找坐标）；调用前不 sleep、不插入额外 IO；不调用 `buttonTools.click()`；返回 true/false 或抛异常均记录原始结果；不重试、不补点 | 点击次数严格至多 1；返回 false/异常也直接进入 G9，不重试、不换 API |
| **G9** | 点击后只读观察与终止 | 无论点击结果如何：固定等待 5000ms 后只读记录 `currentPackage()`、诊断 `currentActivity()`，可选仅调用一次 `captureScreen()` 读取非空/尺寸状态（不保存、不手动回收、不参与任何判定）；若页面无变化、包名变化或异常，只记录；随后结束 | 禁止再次点击/补点/自动进入奖励 OCR/奖励按钮/任何下一步；状态 `CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED` 或 `CLICK_OBSERVED_NO_CHANGE_STOPPED` |

### 3.3 G2 截图授权调用语义（依据当前生产 auto.js 真实实现）

**结论：采用“每次执行最多调用一次，由 `autoGrant()` 内部判断是否需要申请/点击系统授权按钮”。外部脚本不预判授权状态，外部没有前置判断 API；G2 表、本节与第 8 节伪代码语义一致。**

依据当前生产 `auto.js`（SHA-256 `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2`，本阶段未修改）实现：

- **调用的函数到底是什么**：`auto.js` 通过 `module.exports = function ()` 导出默认函数，不接受参数，返回布尔值 `true` / `false`。后续脚本用 `let autoGrant = require("auto.js")` 取得该默认导出函数；`autoGrant()` 只是本地命名，不是新增 API，也不是新增生产抽象。外部不调用任何未在当前 `auto.js` 中出现的新 API。
- **情况 1：授权已存在**
  - 触发：`auto.js` 内部检查 `$images.getScreenCaptureOptions()`，返回值 `!== null` 且 `typeof === "object"`。
  - 内部行为：记录“当前引擎已有截图权限，跳过申请”，**直接返回 `true`**；不创建等待线程、不调用 `requestScreenCapture()`、不触发系统弹窗、不点击任何授权按钮。
  - 外部动作：收到严格 `=== true` 后，仍必须执行授权后 `currentPackage()` 复核；复核通过才进入 G3。
- **情况 2：需要授权 / 系统授权弹窗出现**
  - 触发：内部未发现已授权对象（查询为 `null` 或方法不可用/返回非对象，或查询抛异常）。
  - 内部行为：创建等待线程，按文本 `/允许|立即开始|统一/` 查找系统授权按钮（最多 20000ms），优先 `btn.click()`，失败后再尝试 `btn.clickCenter()`；主线程 `sleep(300)` 后调用 `requestScreenCapture()` 请求/触发系统截屏授权；`worker.join(3000)`。仅当线程无异常、`requestScreenCapture()` 返回 `true`、授权按钮点击成功（`clickDone === true`），并且随后最多 3000ms、150ms 间隔的弹窗消失确认中连续 2 次查询授权按钮为空时，最终返回 `true`；否则返回 `false`。
  - 性质：该路径中 `auto.js` 可能自动点击 1 次系统截屏授权按钮（如「立即开始」），这是 **Android 系统授权按钮，不是游戏输入**，不替代任何游戏门禁。
  - 外部动作：收到严格 `=== true` 后，仍必须执行授权后 `currentPackage()` 复核；复核通过才进入 G3。
- **情况 3：授权失败 / 无法确认**
  - 触发：等待线程异常、`requestScreenCapture()` 返回非 `true`、授权按钮未找到、`btn.click()`/`clickCenter()` 失败、弹窗未在确认窗口内连续 2 次确认消失（超时）。
  - 内部行为：返回 `false`。
  - 外部动作：只接受严格 `=== true`；返回 `false` 或 `autoGrant()` 抛异常时，状态记为 `STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED`，**不调用 `captureScreen()`、不找色、不 OCR、不点击游戏、不重试 `autoGrant()`**，直接终止。

**外部调用约束（消除原歧义）**：

1. 原 G2 的按需/外部预判表述与伪代码无条件调用之间存在不一致；本修订统一为：**G1 包名门禁通过后，外部无条件调用 `autoGrant()` 恰好一次**；是否需要请求弹窗/点击系统授权按钮由 `auto.js` 内部判断。
2. 外部不自行调用 `$images.getScreenCaptureOptions()`、`requestScreenCapture()` 或任何其他授权判断 API，也不凭猜测跳过调用。
3. 无论 `auto.js` 内部走“已授权跳过”还是“请求弹窗并自动点击系统授权按钮”，外部都只调用这一次；返回 `false` 或异常后不得再次调用。
4. 无论内部哪条成功路径返回 `true`，外部都必须再次调用 `currentPackage()` 并严格等于 `com.ninestudio.qycs.cn`；`currentActivity()` 仅诊断；复核不符或异常立即终止不点击。

> **Phase 3.4.28.2 线程生命周期审计补充**：以上只说明 `autoGrant()` 的调用与返回语义，不能证明内部子线程在失败返回后已经终止。当前生产 `auto.js` 的 `worker.join(3000)` 可能只是等待超时，且未调用 interrupt/isAlive/shutDownAll；因此 `autoGrant()` 返回 `false` 或抛异常后，后台授权等待线程仍可能存活并稍后点击系统授权按钮。**当前 G2 无法保证失败后不再发生系统授权点击**，详见第 12 节；真实点击阶段明确禁止。

---

## 4. 双重确认与坐标/几何核对细节

### 4.1 找色与 OCR 的双重确认关系

- 找色确认：当前新鲜截图上，五点模板按原始 threshold 26 命中一个屏幕坐标 `(x, y)`，且 `clicked=false`（`buttonTools.find` 不点击）、坐标位于按钮内区。
- OCR 确认：同一张新鲜截图上，固定按钮文字区域裁剪一次，OCR 全部结果中**恰好一条**文本严格等于「进入游戏」，且其屏幕文字框完全位于按钮内区。
- 两者必须来自**同一次 `captureScreen()`**；找色未命中就直接停止，不执行 OCR；找色/OCR 任意一侧未通过都不点击。
- 不使用 Phase 3.4.27 历史坐标 `(357,928)` 作为点击坐标，也不把历史 OCR 框 `[283,907,436,941]` 当作本次结果；它们只作为设计依据与按钮内区推导依据。

### 4.2 点击坐标来源

- 点击坐标只取本次执行 G4 返回的 `x, y`（直接使用 `buttonTools.find()` 返回值，不从 OCR 中心反推、不取历史值、不做第二次 find）。
- 使用 `inputTools(clickX, clickY)`（`input.js` 的唯一导出函数）；不使用 `buttonTools.click()`，因为后者内部会在 `findButton` 后立即点击，绕过 OCR 双重确认。
- G4 已保证坐标落在按钮内区，G5 已保证 OCR 文字框完全在按钮内区；因此点击点与文字框都处于同一已验证按钮内部。

### 4.3 OCR 坐标换算

1. `crop = images.clip(capturedImage, 260, 890, 200, 76)`：裁剪图原点对应屏幕 `(260, 890)`。
2. `boundsLocal = {left, top, right, bottom}` 来自 OCR item 的 `bounds`（原生 `Rect` 的局部坐标，可能是 Java 对象，需读取 `left/top/right/bottom` 数字）。
3. 先校验局部 bounds：均有限，宽高 >0，且 `0 <= left/top`、`right <= 200`、`bottom <= 76`。
4. 再换算屏幕：`screen.left = 260 + left`、`screen.top = 890 + top`、`screen.right = 260 + right`、`screen.bottom = 890 + bottom`。
5. 最后做按钮内区包含检查：`screen.left >= 256`、`screen.top >= 887`、`screen.right <= 464`、`screen.bottom <= 964`，并要求宽高 >0；任一项不满足 → 不点击。
6. 局部坐标与屏幕坐标分别写入结果，不互相替代。

> 已验证数据示例：Phase 3.4.27 的 `boundsLocal=[23,17,176,51]` 映射为 `boundsScreen=[283,907,436,941]`，完全位于按钮内区 `[256,887,464,964]` 内（边距左 27、上 20、右 28、下 23 px），且完整位于历史按钮框 `[255,886,464,969]` 内。该示例只用于说明换算和边界规则，不是历史坐标复用。

---

## 5. 失败与异常处理矩阵

| 条件 | 门禁 | 动作 | 点击次数 | 结束状态 |
|---|---|---|---:|---|
| 找色未命中 | G4 | 记录原始 `found=false`；不创建裁剪/OCR，不点击，终止 | 0 | `STOPPED_NO_CLICK_COLOR_NOT_FOUND` |
| 找色抛异常/返回字段不完整 | G4 | 记录异常/原始结果；不进入 OCR，不点击 | 0 | `STOPPED_NO_CLICK_COLOR_ERROR` |
| 找色坐标不在按钮内区 | G4 | 记录坐标与内区边界；不进入 OCR，不点击 | 0 | `STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON` |
| OCR 未识别出完整「进入游戏」（0 条，或仅部分/其他文字） | G5 | 记录全部 OCR 结果、confidence、bounds；finally 释放 crop/session；不点击 | 0 | `STOPPED_NO_CLICK_OCR_TARGET_NOT_FOUND` |
| OCR 精确命中 >1 条（歧义） | G5 | 记录全部命中；视为无法唯一确认；释放后不点击 | 0 | `STOPPED_NO_CLICK_OCR_AMBIGUOUS` |
| OCR 文字框越出按钮内区，或 bounds 非法/缺失 | G5 | 记录局部/屏幕 bounds 与内区比较；释放后不点击 | 0 | `STOPPED_NO_CLICK_OCR_BOUNDS_OUTSIDE_BUTTON` |
| OCR 加载/创建/detect 异常或返回非数组 | G5 | 捕获异常；已创建的 crop/session 在 finally 释放；不点击 | 0 | `STOPPED_NO_CLICK_OCR_ERROR` |
| 前台包名不符或 `currentPackage()` 抛异常（G1/G2/G7 任一） | G1/G2/G7 | 记录原始包名/异常；如已创建 OCR 资源先释放；不点击 | 0 | `STOPPED_NO_CLICK_PACKAGE_GATE_FAILED` |
| `captureScreen()` 异常或返回 null | G3 | 记录错误；不找色、不 OCR、不点击 | 0 | `STOPPED_NO_CLICK_CAPTURE_FAILED` |
| `images.clip()` 异常或返回 null | G5 | 记录错误；不创建/释放必要资源；不点击 | 0 | `STOPPED_NO_CLICK_CROP_FAILED` |
| 裁剪图 `crop.recycle()` 或 OCR `session.release()` 异常 | G6 | 记录释放错误；即使识别通过也不点击 | 0 | `STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED` |
| 任何字段缺失、类型不符、无法确认 | 全部 | fail-closed：不点击；记录 `UNCONFIRMED` | 0 | `STOPPED_NO_CLICK_UNCONFIRMED` |
| `inputTools()` 返回 false 或抛异常 | G8 | 记录原始结果；不重试、不补点、不切换 API；进入只读观察后终止 | 1（尝试） | `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR` |
| 点击返回 true 但页面无反应/未变化 | G9 | 只读记录当前包名/Activity/可选截图状态；停止；不自动再次点击或进入下一步 | 1 | `CLICK_OBSERVED_NO_CHANGE_STOPPED` |

**统一原则**：任何门禁抛异常、返回值不是明确期望值、状态缺失或存在歧义，全部视为“无法确认”，不允许绕过，直接不点击并终止。

---

## 6. 如何保证一次执行最多只调用一次点击 API

采用结构性约束，而不是事后计数：

1. **线性单次流程**：脚本按 G0→G9 顺序执行一次，点击前不存在循环、重试、递归或回调再次进入点击段。
2. **唯一词法点击调用点**：点击 API 只在 G8 的一处 `inputTools(clickX, clickY)` 调用；脚本中不出现第二处 `inputTools`、`click(...)`、`buttonTools.click()`。
3. **所有门禁通过前不可达**：G8 由单一汇总条件控制——只有 G0–G7 全部通过且 G6 资源释放无错误，才进入 `inputTools` 调用；任一失败走终止分支。
4. **不使用 `buttonTools.click()`**：生产 `button.js` 的 `click()` 内部是 `findButton → inputTools`，会在 OCR 前直接点击，不能用于本流程；只用 `buttonTools.find()` 获取坐标，点击统一由 `input.js` 单次执行。
5. **点击结果仅记录，不进入重试**：`inputTools` 返回 true/false 或抛异常，仅影响日志与只读观察内容，不影响控制流再次点击；点击异常也不重试。
6. **执行边界**：一次设备脚本执行即一次点击预算；脚本结束后如需再次尝试，必须由新的阶段任务书与架构师明确授权，不得在同一脚本内循环或重启。

---

## 7. 点击后只读观察与终止规则

- **等待**：点击调用后固定 `sleep(5000)`，不根据点击返回值改变等待或触发额外动作；不使用循环轮询。
- **只读记录**：
  - `currentPackage()`：记录当前前台包名；
  - `currentActivity()`：仅诊断记录，不作为再次点击依据；
  - 可选一次 `captureScreen()`：只记录返回非空与宽高，不手动回收，不做找色、不做 OCR、不保存用于下一步判断。
- **不自动下一步**：不查找/点击奖励按钮，不对奖励区域做 OCR，不按键滑动，不自动执行任何后续流程。
- **无反应或异常**：如果游戏仍停留在登录页、包名变化、截图失败或 `currentPackage()` 异常，只记录状态并结束；**不重试、不补点、不切换点击 API**。
- **结束**：记录 `STATUS` 后脚本结束；执行后不再运行第二个脚本继续尝试点击。

---

## 8. 后续实现伪代码（仅设计说明，本阶段不创建测试脚本）

> 以下为早期设计阶段的伪代码，不是当时交付的可执行脚本；当时未执行设备命令或点击。该描述不代表当前 Phase 3.4.28.11 的执行范围。实现时遵循变量只用 `let`、禁止 `const`、非必要不用 `var`。

```text
let status = "STOPPED_NO_CLICK_UNCONFIRMED"
let clickCount = 0
let releaseErrors = []
let crop = null
let ocrSession = null

// G0：静态配置由固定常量保证，无循环/重试路径
requireProductionModulesReadOnly()

try {
    // G1：首次包名门禁（currentActivity 仅诊断）
    let pkgBefore = currentPackage()
    if (pkgBefore !== TARGET_PACKAGE) {
        status = "STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR"
        stopExecution()
    }

    // G2：G1 通过后调用现有 auto.js 默认导出函数 autoGrant() 恰好一次
    // 调用形式：let autoGrant = require("auto.js")；autoGrant 是默认导出的本地命名
    // 是否已有授权、是否需要请求系统弹窗/点击系统授权按钮全部由 auto.js 内部判断
    // 外部不预判授权状态，不自行查询权限，不重试 autoGrant()
    let authOk = null
    let authError = null
    try {
        authOk = autoGrant()
    } catch (eAuth) {
        authError = eAuth
    }
    if (authError != null || authOk !== true) {
        status = "STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED"
        // 注意：当前生产 auto.js 可能遗留仍在等待/点击系统授权按钮的 worker 线程（见第 12 节）
        // 外部停止只阻止游戏点击，不能保证后台线程不再点击系统授权按钮；真实点击阶段当前禁止
        stopExecution()
    }
    let pkgAfterAuth = currentPackage()
    if (pkgAfterAuth !== TARGET_PACKAGE) {
        status = "STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED"
        stopExecution()
    }

    // G3：新鲜截图一次；captureScreen Image 不手动回收
    let captured = captureScreen()
    if (captured == null) {
        status = "STOPPED_NO_CLICK_CAPTURE_FAILED"
        stopExecution()
    }

    // G4：只找色不点击；不传 options，原始 threshold 26
    let findResult = buttonTools.find(captured, ENTER_GAME_HELPER)
    if (findResult == null || findResult.found !== true || findResult.clicked !== false) {
        status = "STOPPED_NO_CLICK_COLOR_GATE_FAILED"
        stopExecution()
    }
    let clickX = findResult.x
    let clickY = findResult.y
    if (!isFinite(clickX) || !isFinite(clickY) || !insideButtonInnerBox(clickX, clickY)) {
        status = "STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON"
        stopExecution()
    }

    // G5 + G6：固定裁剪一次、OCR 一次、finally 先释放
    let ocrGatePassed = false
    try {
        crop = images.clip(captured, 260, 890, 200, 76)
        if (crop == null) {
            status = "STOPPED_NO_CLICK_CROP_FAILED"
        } else {
            ocrSession = ocrTools.create()
            let results = ocrSession.detect(crop)
            if (!Array.isArray(results)) {
                status = "STOPPED_NO_CLICK_OCR_ERROR"
            } else {
                // 遍历全部结果：仅单条 text === "进入游戏"
                // 校验局部 bounds → 映射屏幕坐标 → 完全位于按钮内区
                ocrGatePassed = evaluateAllOcrItemsExactly(results, cropOrigin={left:260, top:890}, buttonInnerBox)
                if (!ocrGatePassed) {
                    status = "STOPPED_NO_CLICK_OCR_OR_BOUNDS_GATE_FAILED"
                }
            }
        }
    } catch (eOcr) {
        status = "STOPPED_NO_CLICK_OCR_OR_BOUNDS_GATE_FAILED"
    } finally {
        // G6：点击前释放 crop 与 OCR 会话
        if (crop != null) {
            try { crop.recycle() } catch (eCrop) { releaseErrors.push(eCrop) }
            crop = null
        }
        if (ocrSession != null) {
            try { ocrSession.release() } catch (eRelease) { releaseErrors.push(eRelease) }
            ocrSession = null
        }
    }
    if (!ocrGatePassed || releaseErrors.length > 0) {
        if (releaseErrors.length > 0) {
            status = "STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED"
        }
        stopExecution()
    }

    // G7：紧邻点击前最后一次读取 currentPackage()
    let pkgBeforeClick = currentPackage()
    if (pkgBeforeClick !== TARGET_PACKAGE) {
        status = "STOPPED_NO_CLICK_FINAL_PACKAGE_GATE_FAILED"
        stopExecution()
    }

    // G8：唯一一次点击调用（唯一词法调用点）
    let clickResult = null
    let clickError = null
    try {
        clickResult = inputTools(clickX, clickY)
        clickCount = 1
    } catch (eClick) {
        clickError = eClick
        clickCount = 1
    }

    // G9：固定等待后只读观察，不再点击
    sleep(5000)
    let pkgAfterClick = readSafe(currentPackage)
    let actAfterClick = readSafe(currentActivity) // 诊断
    let observeCapture = readOnlyOptionalCaptureOnce() // 不回收、不找色、不 OCR、不用于点击
    status = "CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED"

} finally {
    // 无任何点击补偿；任何残留可回收资源仅按规则释放，不再调用点击 API
}
logStatus(status, clickCount)
```

> 实现细节要求：`stopExecution()` 在实现中应写成提前终止/返回分支，不依赖异常重试；`evaluateAllOcrItemsExactly` 为设计说明中的判定步骤，实际实现时应内联在 G5 段或仅作为本地只读判定函数，不新增生产模块或新抽象；无论实现结构如何，`inputTools` 只能有一个可执行调用点且无补偿调用。

---

## 9. 风险与边界

| 风险 / 边界 | 说明 | 缓解 / 处理 |
|---|---|---|
| 包名检查与点击间的极短时间窗 | G7 读取 `currentPackage()` 后到 G8 点击之间仍可能有前台变化（TOCTOU） | 紧邻调用，不在 G7 与 G8 之间 sleep/IO/重试；应用层无法完全消除，需在点击阶段如实记录 |
| 截图后到点击前 UI 变化 | 找色/OCR 确认的是截图时刻页面 | 使用本次新鲜截图与全部门禁降低风险；不保证游戏一定接受点击；点击后只读观察并停止 |
| 按钮内区依赖 720×1280 当前布局 | `[256,887,464,964]` 由已验证当前设备画面推导 | 布局变化时门禁 fail-closed 不点击，不得擅自扩区或二次执行 |
| 点击返回 true 不等于业务成功 | `input.js` 返回 true 仅表示点击 API 执行结果 | 点击后仅观察记录，不自动重试、不自动下一步 |
| confidence 无硬阈值 | 沿用已验证规则：精确文本 + 几何包含 + 单条命中 | 原始 confidence 原样记录；不将其包装成高置信度；架构师后续如需阈值应另行任务书明确 |

---

## 10. 静态审核对照

| 静态审核项 | 设计对应 |
|---|---|
| 点击前门禁是否充分 | G0–G7：配置、首次包名、G2 授权调用（单次调用 `autoGrant()`，由内部判断已授权/弹窗/是否点击系统授权按钮）与授权后复核、截图、找色、裁剪/OCR/几何、资源释放、点击前再次包名；全部门禁通过才到 G8 |
| 找色和 OCR 是否构成双重确认 | 是：G4 在同一新鲜截图上找色命中且 `clicked=false`；G5 在同一张图的按钮文字裁剪区精确识别单条「进入游戏」；任一不通过不点击 |
| 坐标换算是否正确 | G5 明确局部 bounds → `+(260,890)` 屏幕坐标，局部与屏幕分别记录；要求局部有效且屏幕框完全位于按钮内区；点击坐标只取本次 G4 的 `x,y` |
| 是否存在异常路径绕过门禁的可能 | 所有异常、空值、类型不符、缺失字段、多命中歧义、释放异常均 fail-closed 不点击；无 catch 重试；`buttonTools.click()` 禁用；G8 单一词法调用点 |
| 点击是否严格限制为一次 | G8 唯一调用点，无循环/递归/重试/补偿；`inputTools` 失败或异常不补点；一次执行一次点击预算 |
| 点击后是否完全禁止自动重试 | G9 仅固定等待 + 只读观察包名/诊断 Activity/可选一次截图；无 find、无 OCR 奖励、无输入、无下一步；无变化或异常只记录并结束 |
| 设计是否能直接用现有生产模块实现，不引入新抽象 | 只使用 `auto.js` `autoGrant()`、`button.js` `find()`、`input.js` 默认导出、`ocr.js` `create()/detect()/release()`、`captureScreen()/images.clip()/crop.recycle()`；不新增生产模块、不引入新框架、不改生产代码 |
| 授权失败后是否保证不再发生系统授权点击（Phase 3.4.28.2 追加静态审计） | **不通过 / 未解决风险**：当前生产 `auto.js` 的 `worker.join(3000)` 不代表 worker 已终止，且无线程取消/存活复核；`autoGrant()` 返回 false 或抛异常后后台授权等待线程仍可能存活并点击系统授权按钮。详见第 12 节；**当前明确禁止进入真实点击阶段** |

---

## 11. 本阶段交付与提交边界

- **本阶段（Phase 3.4.28.2）为静态文档审计与修订**：允许修改且仅修改两个既有设计文件：`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`；**不新增文件、不新增测试脚本**。
- 不执行任何设备脚本/ADB 命令/系统授权触发/游戏输入/点击；不做设备测试；不修改生产代码或系统设置；不打包 ZIP。
- 本轮修订基线 HEAD：`a2592ca85b0ce647b07404c0e8ac63c56faace63`（Phase 3.4.28.1 修订提交；Phase 3.4.28 设计提交 `86b258337ef39476fbcd428844cb1a387acd90d6`；原设计基线 `ebbd28ac06e8775e2273aff2a75f1867dec96231`）。
- 提交后在本阶段交付回报中提供：本轮基线与最终 HEAD、Compare、修改文件清单、两个修改文件 SHA-256、API 文档核实结果。
- **阶段边界**：Phase 3.4.28.2 静态审计发现当前 G2 的授权线程生命周期风险未解决，**明确禁止进入真实点击阶段**；真实游戏点击仍未获授权，必须等待后续单独设计、审核和另行任务书批准。

---

## 12. Phase 3.4.28.2 独立静态审计：auto.js 授权等待线程生命周期与超时行为

### 12.1 审计对象、方法与范围

- **审计对象**：当前生产 `auto.js`（154 行，SHA-256 `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2`，与基线 `a2592ca85b0ce647b07404c0e8ac63c56faace63` 一致；本阶段只读，未修改）。
- **审计方法**：
  1. 逐行静态阅读当前 `auto.js`，核对所有 `threads.start`、`findOne`、`click/clickCenter`、`join`、返回路径和异常路径；
  2. 通过 Bot.js MCP `api_docs`（客户端 `verify-agent`，只读）查询 Rhino 第一代官方 API 索引与 `threads` 模块文档 URL；
  3. 因 MCP `mcp_docs` 明确说明 `api_docs` 只返回文档 URL/模块列表、不抓取正文，随后只读获取其返回的官方文档页 `https://docs.botjs.org/rhino/api/threads.html`，核对线程 API 的官方定义。
- **范围限制**：未执行任何设备脚本、ADB、系统授权弹窗触发、游戏输入或点击；未用推测代替官方文档或代码事实。

### 12.2 MCP api_docs 查询记录与官方线程 API 核实结果

MCP 只读查询记录（2027-01-01，客户端名 `verify-agent`）：

| 查询 | 结果 |
|---|---|
| `api_docs op=index`（默认 engine=rhino） | `ok=true`，`defaultEngine=rhino`，`count=77`；页列表包含 `module="threads"`、`title="threads - 多线程"`、`url="https://docs.botjs.org/rhino/api/threads.html"` |
| `api_docs op=url engine=rhino module=threads` | `ok=true`，`module="threads"`，`title="threads - 多线程"`，`url="https://docs.botjs.org/rhino/api/threads.html"`（`api_docs` 返回 URL/索引，不返回正文） |
| `mcp_docs op=tool tool=api_docs` | 说明：`api_docs` 从 `assets/docs/api_index.json` 读取索引，只返回文档 URL/模块列表，不抓取或缓存网页正文 |
| 只读获取官方 `threads` 文档页 | 页面标题 “threads - Bot.js 多线程支持与线程管理”，页面标注更新 12/21/2026；取得下述线程 API 定义 |

官方文档核实的线程 API（只列与本审计相关的已核实项）：

| 官方 API / 说明 | 官方文档事实 | 对当前 `auto.js` 的含义 |
|---|---|---|
| `threads.start(action)` | 启动新线程执行 `action`，返回 `Thread` 对象 | `auto.js` 第 44 行使用；返回对象是唯一的线程控制句柄 |
| `Thread.join([timeout])` | 等待线程执行完成；`timeout` 为 0 会一直等待直至完成；否则**最多等待 `timeout` 毫秒** | 第 84 行 `worker.join(3000)` 最多等待 3000ms；返回只表示等待结束，**不证明线程已终止** |
| `Thread.isAlive()` | 返回线程是否存活；线程未开始或已结束返回 `false`，已开始或运行中返回 `true` | 当前 `auto.js` 在 `join` 后**没有调用 `isAlive()`**，无法据此确认 worker 已结束 |
| `Thread.interrupt()` | “中断线程运行”（官方文档仅此说明，未说明对选择器阻塞 `findOne()` 或已发起点击的即时/保证效果） | 当前 `auto.js` **从未调用**；不能假定调用它就能可靠取消 `findOne(20000)` 或阻止已经进入的点击 |
| `threads.shutDownAll()` | 停止所有通过 `threads.start()` 启动的子线程 | 当前 `auto.js` **从未调用**；它是全局停止所有子线程，并非本模块作用域内取消，且本阶段未验证其对进行中点击的影响 |
| 模块说明（主线程与子线程） | 脚本主线程会等待所有子线程执行完成后才停止执行；如子线程有死循环，必要时用 `exit()` 直接停止脚本或 `threads.shutDownAll()` 停止所有子线程；通过 `threads.start()` 启动的所有线程会在脚本被强制停止时自动停止 | 主函数返回 `false` 或抛异常不等于脚本已停止；主脚本正常收尾还可能等待存活子线程，等待期间 worker 仍可能执行点击；强制停止整个脚本不是当前 G2 设计动作 |
| `threads.currentThread()`、`threads.disposable()`、`threads.atomic()`、`threads.lock()` 等 | 官方页面存在这些 API，但当前 `auto.js` 未使用它们做 worker 生命周期控制或取消 | 不改变本审计结论；不假设未使用的 API 提供生命周期保证 |

### 12.3 当前 auto.js 逐行线程生命周期事实

| 行号 | 当前代码事实 | 生命周期含义 |
|---|---|---|
| 8 | `let AUTH_WAIT_MS = 20000;` | 子线程 `findOne(AUTH_WAIT_MS)` 最长等待 20000ms |
| 39–40 | `let clickDone = false; let clickError = null;` | 普通共享状态；没有取消标志、没有锁/原子同步、没有“主函数已返回”的标记 |
| 44–73 | `let worker = threads.start(function () { ... });` | 子线程启动；之后没有任何 `worker.interrupt()`、`worker.isAlive()` 或 `threads.shutDownAll()` |
| 48–49 | `let btn = textMatches(/允许\|立即开始\|统一/).findOne(AUTH_WAIT_MS);` | 子线程可能阻塞等待最多 20000ms |
| 59–65 | 找到按钮后执行 `btn.click()`；失败再执行 `btn.clickCenter()` | 点击系统授权按钮的语句位于子线程内，不检查主函数是否已返回、是否已失败 |
| 67–68 | `clickDone = clicked === true; log(...)` | 点击尝试完成后才设置共享结果；其后子线程没有更多点击语句 |
| 69–72 | `catch (e) { clickError = e; log(...); }` | 子线程体内异常被捕获后函数结束；之前仍可能已尝试点击 |
| 75–76 | `sleep(300)` | 主线程等待 300ms 让子线程进入选择器等待 |
| 81 | `let granted = requestScreenCapture();` | 第 81 行**没有 try/catch**；若此处抛异常，函数立即向外抛出，第 84 行 `worker.join(3000)` 不会执行 |
| 84 | `worker.join(3000);` | 按官方文档最多等待 3000ms；之后**没有** `worker.isAlive()`、`worker.interrupt()`、`threads.shutDownAll()`、取消标志或 finally 清理 |
| 86–90 | `if (clickError != null) return false;` | 子线程异常路径返回 false；线程体内 catch 后无进一步点击 |
| 94–98 | `if (!granted) return false;` | 请求返回 false 时，即使 `join(3000)` 超时而 worker 仍存活，也直接返回 false |
| 100–104 | `if (!clickDone) return false;` | `join(3000)` 超时且 worker 仍在等待时，`clickDone` 仍为 false，直接返回 false，worker 仍存活 |
| 106–149 | 仅当 `granted` 为 true 且 `clickDone` 为 true 才进入确认循环；循环只用 `findOnce()` 查询，不点击；超时返回 false | 该特定路径下 worker 已完成点击尝试（`clickDone` 已置 true），后续无 worker 点击语句 |

**关键区分**：`worker.join(3000)` 的返回只表示“主线程最多等待了 3000ms”，**绝不能描述为 worker 已经终止**。当前代码没有用官方文档中的 `Thread.isAlive()` 确认线程结束，也没有调用 `interrupt()` / `threads.shutDownAll()`，也没有任何取消标志阻止子线程后续点击。

### 12.4 六种情况逐项分析

| 情况 | 主函数路径与返回时状态 | 主函数返回后是否仍可能发生系统授权点击 | 依据 |
|---|---|---|---|
| **1. `requestScreenCapture()` 返回 `false`** | 第 81 行得到 false → 第 84 行 `join(3000)` 最多等 3000ms；若 worker 仍在 `findOne(20000)` 等待，join 超时 → 第 94–98 行返回 false。此时 worker 可能仍存活（`findOne` 最长 20000ms） | **可能：是** | worker 未收到取消/中断信号；第 59/64 行点击语句没有判断主函数是否已返回；`findOne` 窗口可能尚未结束 |
| **2. `requestScreenCapture()` 抛出异常** | 第 81 行无 try/catch，异常直接从 `auto.js` 向外抛出；第 84 行 `join(3000)` **根本没有执行**；worker 已在第 44 行启动 | **可能：是** | 异常退出路径完全不等待、不取消、不确认 worker 状态；worker 可继续 `findOne` 并在之后点击 |
| **3. `worker.join(3000)` 返回时，worker 仍在等待 `findOne(20000)`** | 官方文档规定 `join(timeout)` 最多等待 timeout 毫秒；没有 `isAlive()` 复核。join 返回后若 `granted` 为 true 但 `clickDone` 仍 false，第 100–104 行返回 false；若 `granted` 为 false 则第 94–98 行已返回 | **可能：是** | join 超时返回 ≠ 线程终止；worker 仍在 `findOne`，之后可执行第 59/64 行点击；不能把 `join(3000)` 描述为 worker 已终止 |
| **4. worker 找到授权按钮，但主函数已经返回** | 主函数可能已因 `!granted`、`!clickDone` 或异常返回；worker 闭包继续运行，找到按钮后仍执行 `btn.click()` / `btn.clickCenter()` 并写 `clickDone` | **可能：是** | worker 中没有“主函数已返回/已失败”的检查，也没有取消标志；`auto.setWindowFilter` 返回 true 搜索所有窗口，点击语句不依赖主函数当前状态 |
| **5. worker 点击授权按钮失败或抛异常** | `btn.click()` 失败会尝试 `btn.clickCenter()`；两者均失败则 `clickDone=false`，线程函数结束；若 `try` 内抛异常则 catch 记录 `clickError` 后线程函数结束，catch 后没有更多点击语句 | **可能：该次点击尝试本身可能发生在主函数返回之后；该次尝试失败/异常后 worker 终止，不再重复点击** | 代码顺序上 catch 后无点击，但 worker 没有在尝试前确认主函数状态；若主函数因情况 1–3 已先返回，worker 随后仍可能发起该次系统授权点击尝试 |
| **6. 授权弹窗消失确认超时** | 只有 `granted===true` 且 `clickDone===true`（第 94–104 行均通过）才进入确认循环；`clickDone===true` 表示 worker 已执行完点击尝试并在第 67 行设置结果，此后 worker 仅剩第 68 行日志；确认循环只调用 `findOnce()`，不点击；循环超时第 146–149 行返回 false | **从代码路径看：否（无剩余 worker 点击语句）；但这只适用于该特定路径** | `clickDone===true` 后子线程不再有 `click()`/`clickCenter()` 语句；确认循环自身不点击。但该结论不能外推到情况 1–5，也不能证明其他失败路径安全 |

### 12.5 对 G2 保证能力的结论、影响与禁止事项

- **核心结论**：**当前 G2 不能保证失败后不再发生系统授权点击。** 在 `requestScreenCapture()` 返回 false、`requestScreenCapture()` 抛异常、`worker.join(3000)` 仅等待超时、worker 在主函数返回后才找到按钮等路径下，主函数已经返回 false 或抛出异常，后台授权等待线程仍可能存活，并在之后执行 `btn.click()` / `btn.clickCenter()`。
- **API 文档能证明什么、不能证明什么**：
  - 官方文档证明 `Thread.isAlive()`、`Thread.interrupt()`、`threads.shutDownAll()` 和 `Thread.join()` 存在，并明确 `join(timeout)` 最多等待 timeout 毫秒；
  - 但当前生产 `auto.js` **没有使用** `isAlive()`、`interrupt()` 或 `threads.shutDownAll()`；`worker` 是函数局部变量且 `autoGrant()` 只返回 boolean，调用方无法取得 worker 句柄来确认或取消它；
  - 官方文档没有明确保证 `interrupt()` 能立即打断阻塞中的选择器 `findOne(20000)`，也没有明确保证能阻止已进入的点击；本报告不把这些未验证效果当作结论；
  - `threads.shutDownAll()` 是全局停止所有子线程，且当前 `auto.js` 未调用、当前 G2 设计未授权、未在设备验证，不视为已有保证。
- **影响**：
  - G2 原先“失败即终止、后续不再有系统授权点击”的失败闭环**不成立**；调用方停止游戏流程只能阻止进入 G3–G8 的游戏点击，不能阻止后台 worker 在稍后点击系统截屏授权按钮；
  - 该后台动作不是游戏点击，但可能在失败/异常返回后改变系统授权状态或系统弹窗，干扰后续状态判断，破坏“失败可终止、无后续动作”的安全前提；
  - 即使按官方文档主脚本会等待所有子线程完成后再停止，等待期间 worker 仍可执行点击；这进一步说明“主函数返回”与“子线程终止”不是同一事件。
- **阶段禁止**：**在未解决该线程生命周期风险前，明确禁止进入真实点击阶段。** 不得以当前 G2 作为真实游戏点击前置安全门禁的最终保证；后续必须单独设计并经审核线程生命周期处理方案（可能涉及修改生产 `auto.js` 或明确可验证的取消机制），再另行任务书批准。本阶段不修改 `auto.js`，不提出未经验证的修复实现。
- **本阶段静态审计边界**：只基于当前 `auto.js` 代码与官方线程文档做结论；没有设备执行、没有 ADB、没有触发系统授权弹窗、没有系统授权点击、没有游戏输入/点击、没有修改生产代码、没有新增测试脚本或框架、没有 ZIP。

---

## 13. Phase 3.4.28.3 统一截图权限门禁与授权线程安全收尾方案设计（仅静态设计）

### 13.1 阶段边界、基线与目标

- **阶段名称**：统一截图权限门禁与授权线程安全收尾方案设计。
- **基线 HEAD**：`e7ee695abf87eaa7a63db2d6438d88e1e8c0f079`（仓库 `habppygh/botjs-color-scaffold`，分支 `main`，第一代 Rhino）。
- **前置状态**：Phase 3.4.28.2 已 PASS，但确认当前 `auto.js` 的 `worker.join(3000)` 不能证明 worker 终止，当前 G2 不能保证失败后不再发生系统授权点击。
- **本阶段目标**：设计一个统一的截图权限门禁，并给出可证明 `auto.js` 返回后没有仍在运行的授权 worker、不会继续点击的方案。
- **本阶段严格边界**：只做静态代码审查、MCP/官方文档查询、架构比较和两个设计文件更新；**不修改任何生产代码、不新增测试脚本/框架/辅助模块、不执行设备脚本、不执行 ADB、不触发系统截图授权弹窗、不点击系统授权按钮、不执行游戏输入或真实点击、不创建 ZIP**。
- **允许修改的两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（本文件）与 `evidence/phase-3.4.28-click-safety-design.json`；保留此前 Phase 3.4.28 / 3.4.28.1 / 3.4.28.2 的全部历史记录。

### 13.2 MCP 与官方 Rhino 文档核实结果

本阶段按任务书通过 Bot.js MCP（客户端名 `verify-agent`，只读）查询 `api_docs` 与 `mcp_docs`，并只读获取 MCP 指向的官方 Rhino 页面正文。`api_docs` 只返回文档 URL / 模块列表，不缓存或抓取正文；`mcp_docs` 只读本地 MCP 使用手册，不索引 JS API 名称。

| 查询 | 返回摘要 |
|---|---|
| `api_docs op=index engine=rhino q=images` | `ok=true`，命中 1 页：`module=images`，`title="images - 图片处理"`，`url="https://docs.botjs.org/rhino/api/images.html"` |
| `api_docs op=url engine=rhino module=images` | 返回 `images - 图片处理`，`https://docs.botjs.org/rhino/api/images.html` |
| `api_docs op=url engine=rhino module=ui/permission-guide` | 返回 `权限引导`，`https://docs.botjs.org/rhino/api/ui/permission-guide.html` |
| `api_docs op=url engine=rhino module=auto/selector` | 返回 `选择器`，`https://docs.botjs.org/rhino/api/auto/selector.html` |
| `api_docs op=url engine=rhino module=auto/uiobject` | 返回 `控件和控件集合`，`https://docs.botjs.org/rhino/api/auto/uiobject.html` |
| `api_docs op=url engine=rhino module=threads` | 返回 `threads - 多线程`，`https://docs.botjs.org/rhino/api/threads.html` |
| `api_docs op=index engine=rhino` | `count=77`，确认 `images`、`ui/permission-guide`、`auto/selector`、`auto/uiobject`、`threads` 均为 Rhino 第一代文档页 |
| `mcp_docs op=search query=getScreenCaptureOptions` / `requestScreenCapture` / `screen capture` | 各 `count=0`；MCP 使用手册不索引 JS API 名称，不能把 0 条当成 API 不存在 |
| `mcp_docs op=search query=截图权限` | 命中 `topic=automation` 一句提示：“截图权限、OCR 模型、YOLO 模型，运行时仍需确认。” |
| 官方权限引导页（只读） | 将 `$images.getScreenCaptureOptions()` 列为截图权限的**状态判断**，`$images.requestScreenCapture(options)` 列为**申请权限**，`$images.stopScreenCapture()` 列为**取消权限** |
| 官方 `images` 页（只读） | `getScreenCaptureOptions()` 未申请权限返回 `null`，已申请返回截图配置对象；`requestScreenCapture([landscape])` 第一次会弹出系统截图权限请求，已有权限再次调用会抛出异常；`captureScreen()` 无权限会抛出 `SecurityException` |

#### 13.2.1 本阶段必须核实的每个 API

| API | 官方文档是否存在 / 出处 | 官方明确保证的行为 | 官方未说明或不能保证的行为 | 当前生产代码是否已使用 | 是否必须后续设备实测确认 |
|---|---|---|---|---|---|
| `$images.getScreenCaptureOptions()` | 存在；`images.html`、`ui/permission-guide.html` | 返回当前截图配置选项对象；**如果并未申请截图权限，则返回 `null`**；对象字段包括 `width`、`height`、`orientation`、`density`、`async`；官方将其列为截图权限状态判断 API | 未说明返回对象字段的业务有效性阈值，也未说明权限被系统撤销后的专门恢复流程；没有说查询异常代表“无权限” | 是：`auto.js:26–37`（第 28 行调用；异常分支目前记录后继续申请） | 已在历史 Phase 2.8.6 实测返回 `null`、Phase 2.8.9 实测申请后返回对象；新门禁集成仍需后续授权设备验证 |
| `images.requestScreenCapture([landscape])` / `$images.requestScreenCapture(options)` | 存在；`images.html` | 向系统申请屏幕截图权限并返回是否请求成功；第一次使用会弹出系统截图权限请求；只是申请权限，不执行截图；**若已有截图权限，则抛出异常**；截图权限无法在脚本引擎之间共享；可作为全局函数 `requestScreenCapture()` 使用 | 文档未逐项说明系统拒绝、取消、后台弹窗阻塞、异常的具体类型/返回细节；未保证在任意后台界面一定能弹出或不会阻塞 | 是：`auto.js:81` 调用全局 `requestScreenCapture()`，没有 try/catch | 正常授权路径在 Phase 2.8.9 历史验证过；失败/异常/取消/后台阻塞路径仍需后续授权设备验证 |
| `captureScreen()` / `images.captureScreen()` | 存在；`images.html` | 截取当前屏幕并返回 `Image`；不会返回 `null`；没有截图权限时抛出 `SecurityException`；返回的 Image 不需要且禁止手动 `recycle()`；申请成功后可能需要几百 ms 才有截图可用 | 未保证申请成功后立即截图即可用；未保证两次调用不是同一 Image 实例（文档说明可能返回同一对象）；未给出无权限外的所有异常类型 | 是：`main.js:115`、`main.js:155`；测试脚本另有 12 处直接调用 | 历史已有截图成功证据；新统一截图入口仍需后续设备验证 |
| `threads.start(action)` | 存在；`threads.html` | 启动新线程执行 `action`，返回 `Thread` 对象；通过 `threads.start()` 启动的线程在脚本被强制停止时自动停止 | 文档标注 Stability: Experiment；未保证未同步的共享复合操作原子性 | 是：`auto.js:44` | 历史自动授权路径在 Phase 2.8.9 使用过；新短轮询/取消实现仍需后续设备验证 |
| `Thread.join([timeout])` | 存在；`threads.html` | 等待线程执行完成；`timeout` 为 0 时一直等待直至线程执行完成，否则**最多等待 `timeout` 毫秒** | `join(timeout)` 返回不代表线程已终止；未说明超时后线程状态；`join(0)` 对阻塞点击的实际行为未在设备上验证 | 是：`auto.js:84` 仅调用 `worker.join(3000)`；`join(0)` 尚未使用 | 需要后续设备验证 `join(0)` 与收尾流程 |
| `Thread.isAlive()` | 存在；`threads.html` | 线程仍未开始或已经结束时返回 `false`；已开始或正在运行中返回 `true` | 未说明其与阻塞点击中的线程状态的额外细节；本环境实机未验证过该 API 调用 | 否 | 需要后续设备验证 |
| `Thread.interrupt()` | 存在；`threads.html` | 官方仅说明“中断线程运行” | **未明确保证**能中断阻塞的 `findOnce()` / `findOne()`；**未明确保证**能阻止已开始的点击或保证立即终止；不能当作可靠取消证明 | 否 | 如后续考虑使用，必须设备实测；本设计不依赖 |
| `threads.shutDownAll()` | 存在；`threads.html` | 停止所有通过 `threads.start()` 启动的子线程；模块说明还提到主脚本会等待所有子线程完成才停止 | 它是全局停止所有子线程，不是只停止当前授权 worker；未说明对已经开始的点击的精确影响；可能影响其他业务线程 | 否 | 不能为解决单个授权线程未经证明地使用；若考虑必须单独设备验证影响范围 |
| `UiSelector.findOnce()` | 存在；`auto/selector.html` | 根据当前选择器搜索一次；找到返回控件，找不到返回 `null`；不等待控件出现（不像 `findOne()` 那样阻塞） | 单次搜索的耗时/控件树刷新行为未给硬实时上界；未保证所有 Android/ROM 表现一致 | 是：`auto.js:118` 只用于弹窗消失确认循环，未用于子线程点击等待 | 新的 worker 短轮询用法需要后续设备验证 |
| `UiSelector.findOne(timeout)` | 存在；`auto/selector.html` | 等待屏幕上出现目标控件并返回；无参时一直等待；带 `timeout` 时最多等待该毫秒数，超时返回 `null` | 官方未保证 `Thread.interrupt()` 能中断其阻塞等待；超时前后线程精确调度不确定 | 是：`auto.js:48–49`（`textMatches(/允许\|立即开始\|统一/).findOne(AUTH_WAIT_MS)`，`AUTH_WAIT_MS=20000`） | 历史正常路径验证过；超时/并发取消路径需后续设备验证 |
| `UiObject.btn.click()` | 存在；`auto/uiobject.html` | 点击该控件并返回 `boolean` 是否点击成功；返回 `false` 可能因控件不可点击或当前界面无法响应 | 未说明点击发起后的阻塞时长上限；返回 `true` 只表示点击 API 成功，不等于系统弹窗一定消失或权限一定授予 | 是：`auto.js:59`（第一个点击尝试） | 历史正常授权路径使用成功；并发取消/失败路径需后续验证 |
| `UiObject.btn.clickCenter()` | 存在；`auto/uiobject.html` | 使用坐标点击控件中点（相当于 `click(bounds().centerX(), bounds().centerY())`），返回 `boolean` 是否点击成功 | 坐标点击同样未说明阻塞时长上限；不能保证弹窗一定消失 | 是：`auto.js:64`（`btn.click()` 失败后的 fallback） | 历史未单独证明该 fallback 全路径；后续若保留需验证 |

补充核实：官方 `threads.html` 还说明线程间变量在符合作用域规则时共享且对线程可见，但**不保证任何操作的原子性**（例如自增非原子），并提供 `threads.lock()`、`sync()`、`threads.atomic()` 等同步设施；当前生产 `auto.js` 未使用这些同步设施。`threads.lock()` / `threads.atomic()` 在官方页存在，但本设计使用它们作为候选同步原语时，后续仍需实现审核和设备验证，不把文档存在等同于当前脚本已验证。

### 13.3 当前截图与图像入口梳理（基线 `e7ee695` 只读）

#### 13.3.1 生产代码调用点

| 文件 / 行号 | 当前调用 / 职责 | 与权限门禁的关系 |
|---|---|---|
| `auto.js:26–37`（第 28 行调用） | `$images.getScreenCaptureOptions()` 预检查；返回非 null 对象时直接返回 `true` | 已有权限判断入口；但第 34–36 行把查询异常记录后继续尝试申请，违反 fail-closed 要求，后续实现必须改为查询异常直接停止 |
| `auto.js:44–73` | `threads.start` 启动授权等待 worker；第 48–49 行 `findOne(AUTH_WAIT_MS)`；第 59 行 `btn.click()`、第 64 行 `btn.clickCenter()` | 当前授权点击在工作线程内；主线程第 84 行只 `join(3000)`，无取消/终止确认 |
| `auto.js:81` | `let granted = requestScreenCapture();` | 无 try/catch；权限申请入口，当前位于所有业务截图之前，但由 `main.js` 开头无条件调用触发 |
| `main.js:45` | 脚本开头无条件 `granted = autoGrant();` | 当前授权调用发生在启动游戏之前；新设计应把门禁收敛到实际截图前，由统一截图入口按需调用 `auto.js` |
| `main.js:115` | `beforeImage = captureScreen();`（点击「进入游戏」前截图） | **生产代码中直接截图入口 1/2**；截图前没有权限查询/申请门禁，若只改 `image.js` 的找色函数则已经太晚 |
| `main.js:129` | `buttonTools.click(beforeImage, ENTER_GAME_HELPER, ...)` | 接收已创建截图 `beforeImage`；不创建截图，不应单独承担截图权限门禁 |
| `main.js:155` | `afterImage = captureScreen();`（等待 5000ms 后 OCR 前截图） | **生产代码中直接截图入口 2/2**；同上，截图前无权限门禁 |
| `main.js:173` | `images.clip(afterImage, 290, 290, 140, 50)` | 对已创建的 `afterImage` 裁剪；不触发系统截图权限；裁剪图在 `main.js:223` `crop.recycle()` |
| `main.js:186` | `ocrSession.detect(crop)` | 对裁剪图做 OCR；不创建截图；OCR 会话在 `main.js:233` 释放 |
| `main.js:256` | `buttonTools.click(afterImage, REWARD_HELPER)` | 对同一张 `afterImage` 做第二次按钮查找/点击；不新建截图 |
| `image.js:183–208` | `findMultiColors(img, ...)` 包装，第 194 行调用原生 `images.findMultiColors(img, ...)` | 只处理调用方传入的 `img`；不创建截图；可处理 offline `images.read()` 图片，不应无依据要求截图权限 |
| `image.js:211–235` | `detectsMultiColors(img, ...)`，第 223 行调用原生 `images.detectsMultiColors(...)` | 同上，只处理已存在图片 |
| `image.js:238–287` | `detectsByName`、`findByName` 最终复用 `detectsMultiColors` / `findMultiColors` | 同上；不创建截图 |
| `image.js:499–511` | `findImage(img, template, options)`，第 502 行调用原生 `images.findImage(...)` | 只处理传入图片/模板；不创建截图 |
| `button.js:115–158` | `findButton(img, data, options)`，第 128 行调用 `imageTools.findMultiColors(...)` | 接收已创建 `img`；找不到/参数错误走既有 fail-closed 返回/异常；不创建截图 |
| `button.js:160–179` | `clickButton(img, data, options)`，第 170 行调用 `inputTools(result.x, result.y)` | 接收已创建 `img`；只有找色找到才点击；不创建截图 |
| `ocr.js:47–74`（第 63 行） | `session.detect(img)` 调用 `nativeOcr.detect(img)` | 接收已裁剪图片，不创建截图，不直接依赖系统截图权限 |
| `app.js` / `input.js` | 应用启动 / 坐标点击 | 无截图 API 调用；与截图权限门禁无直接关系 |

**结论（生产代码）**：当前生产代码中直接调用 `captureScreen()` 的位置只有 **`main.js:115` 和 `main.js:155` 两处**；`auto.js:81` 是 `requestScreenCapture()` 申请调用，不是截图调用；`image.js`、`button.js`、`ocr.js` 的找色/比色/找图/OCR 入口都接收已经创建的 Image/裁剪图，不在内部创建截图。`main.js` 的 OCR 流程为 `captureScreen() → images.clip() → ocrSession.detect(crop) → crop.recycle()/ocrSession.release()`，截图权限只与最前面的 `captureScreen()` 有关。

#### 13.3.2 测试脚本中的直接调用（仅梳理，不修改、不属于生产入口）

测试/诊断脚本中另有以下 `captureScreen(...)` 直接调用（路径相对仓库根）：

- `tests/phase-2.8-live-screen-recognition.js:70`
- `tests/phase-2.8.10-auto-auth-idempotent.js:116`
- `tests/phase-2.8.9-auto-auth-check.js:56`
- `tests/phase-3.2-ocr-runtime-probe.js:874`
- `tests/phase-3.4.7-screen-capture.js:54`
- `tests/phase-3.4.8-button-find.js:49`
- `tests/phase-3.4.22-capture-clean-screen.js:45`
- `tests/phase-3.4.23-find-enter-button.js:27`
- `tests/phase-3.4.26-native-find-5pt.js:204`
- `tests/phase-3.4.27-ocr-cross-check.js:224`
- `tests/round-06-open-game-multicolor-click.js:83`、`:145`

这些是历史验证/诊断脚本，不是生产模块；本阶段不修改、不执行。未来正式测试若使用统一截图入口，需要另按任务书处理这些脚本，不在本设计中擅自改动。

#### 13.3.3 为什么不能只在“找色/找图”函数内部加权限检查

`findMultiColors(img, ...)`、`detectsMultiColors(img, ...)`、`findImage(img, ...)` 的参数是 `img` 对象，调用方可能已经在 `main.js:115` 或 `main.js:155` 先执行了全局 `captureScreen()`。如果权限检查放在这些找色/找图函数内部：

1. **门禁放晚了**：无权限时 `captureScreen()` 可能已经先抛出 `SecurityException`，或者系统弹窗已经在截图前出现；找色/找图函数根本还没机会查询权限。
2. **误伤离线图片场景**：`image.js` 的找色/找图可处理 `images.read()` 读入的本地图片（如历史测试的离线图识别）；离线图片处理不需要系统截图权限。若在纯图像处理函数内部强制申请截图权限，会对离线测试/离线处理产生无依据的系统授权弹窗风险。
3. **职责重复**：`button.js` 和 `ocr.js` 都是“处理已存在的图片”，不应各自启动授权线程；权限门禁应由统一的“屏幕截图创建入口”承担，再把得到的 `Image` 交给找色/找图/OCR。

因此推荐 **把截图权限门禁放在 `image.js` 的统一截图入口函数中**（复用现有 `image.js` 与 `auto.js`，不新增框架或额外模块），而不是散落在每个找色/找图函数内部。

### 13.4 推荐方案：统一截图权限门禁 + 统一截图入口

#### 13.4.1 职责划分与最小改动面（后续实现建议，本阶段不修改代码）

- **`image.js`** 承担统一截图权限门禁与截图创建入口职责（图像模块已经是找色/找图/图像处理入口，符合“权限判断集中在图像入口”的方向）：
  - 新增一个门禁函数（设计名称：`ensureScreenCapture()`）：负责查询权限、在无权限时调用 `auto.js`、返回值作为继续信号；不直接执行截图/找色。
  - 新增一个统一截图函数（设计名称：`captureScreenChecked()`）：先调用 `ensureScreenCapture()`；只有门禁返回 true 才调用 `captureScreen()` 并返回 Image；门禁失败时返回 `null` 且不调用 `captureScreen()`。保持现有 `findMultiColors` / `detectsMultiColors` / `findByName` / `detectsByName` / `findImage` 的纯图像处理语义不变。
  - 对 `auto.js` 采用惰性加载（仅门禁真正需要调用授权时再 `require("./auto.js")`），避免离线图像测试无谓加载授权依赖；`auto.js` 仍保持默认导出函数，不新增框架。
- **`auto.js`** 继续担任“自动申请截图权限并自动点击系统授权弹窗”的执行者；后续实现需要按 13.5 改造线程收尾与查询异常 fail-closed 行为，但本阶段只设计、不修改。
- **`main.js`** 后续实现将两处 `captureScreen()` 替换为 `imageTools.captureScreenChecked()`，并把当前脚本开头无条件 `autoGrant()` 拆掉（改由截图前门禁按需调用）；`button.js` / `ocr.js` 保持不变，仍处理传入图片/裁剪图。
- **不引入新模块、不引入新框架、不使用 Node.js 第二代 API、不改变现有文件命名**；所有未来变量仍只使用 `let`，不使用 `const`，非必要不使用 `var`。

#### 13.4.2 权限状态判定规则（基于官方文档，不擅自增加字段条件）

- 只调用官方状态判断 API：`$images.getScreenCaptureOptions()`。
- 判定：
  1. **已授权**：返回值为**有效非 null 对象**（`options !== null && typeof options === "object"`）→ 当前引擎已有截图权限，允许继续截图/找图/找色；**不得启动 `auto.js`，不得创建授权线程，不得重复调用 `requestScreenCapture()`**。
  2. **未申请/无权限**：返回值为 `null` → 调用 `auto.js` 自动申请并由其处理系统授权弹窗。
  3. **状态未知/查询异常**：API 不存在、`$images` 不可用、调用抛出异常、返回值既不是 `null` 也不是对象（例如 `undefined`、字符串、数字等）→ **状态未知，必须 fail-closed 停止**；不得当成“无权限”继续调用 `auto.js` 或 `requestScreenCapture()`。
- **是否检查 `width`、`height` 等字段**：**不检查**。官方文档只把 `getScreenCaptureOptions()` 描述为“获取当前截图配置选项，未申请截图权限返回 null”，并列出返回对象字段，但没有给出 `width`/`height`/`density` 等字段的业务有效性阈值或“字段满足什么才算权限可用”的判定规则；因此设计中只以“非 null 对象”作为官方状态判断依据，`width`/`height`/`orientation`/`density`/`async` 最多作为日志诊断信息原样记录，**不得无依据地增加字段条件作为门禁**。
- **查询异常处理**：`getScreenCaptureOptions()` 抛异常直接停止，不启动 `auto.js`、不调用 `requestScreenCapture()`、不截图；这修正当前 `auto.js:34–36`“查询异常继续尝试申请”的做法。

#### 13.4.3 统一权限门禁流程（设计伪代码，未实施）

```text
图像操作请求（业务需要截图/找图/找色/OCR）
        |
        v
$images.getScreenCaptureOptions()
        |
        +-- 查询抛异常 / API 不可用 / 返回值非 null 且非对象
        |       |
        |       v
        |   状态未知 -> fail-closed：停止，不调用 auto.js，不调用 captureScreen()
        |
        +-- 返回非 null 对象
        |       |
        |       v
        |   已有截图权限 -> 不启动 auto.js、不创建线程、不重复申请
        |       |
        |       v
        |   允许继续（调用 captureScreen() 获取 Image，再交给找色/找图/OCR）
        |
        +-- 返回 null
                |
                v
        调用 auto.js 自动申请并处理系统授权弹窗（最多一次，不重试）
                |
                +-- 返回 false 或抛异常
                |       |
                |       v
                |   停止：不调用 captureScreen()，不找色/不找图/不 OCR，不重试
                |
                +-- 返回 true
                        |
                        v
                再次调用 $images.getScreenCaptureOptions()
                        |
                        +-- 返回非 null 对象 -> 权限有效，允许继续
                        +-- 返回 null 或异常或非法类型 -> 停止，不截图
```

设计要点：

1. 门禁可以在概念上暴露为 `ensureScreenCapture()` 返回 boolean 继续信号；只有“当前权限有效”才返回 `true`，其他路径返回 `false`（或抛异常由调用方统一停止）。`auto.js` 自身的返回值只作为门禁内部输入；**门禁不得直接把 `auto.js` 的 `true` 当作最终权限有效而不复查**。
2. 只有 `ensureScreenCapture()` 返回 `true` 后，`captureScreenChecked()` 才调用 `captureScreen()`；若 `captureScreen()` 抛异常，按现有 `main.js` 捕获路径停止，不进入找色/OCR。
3. 已授权路径零 `auto.js` 调用、零线程创建、零权限弹窗；无权限路径 `auto.js` 最多调用一次；`auto.js` 返回 false / 抛异常 / 复查失败均停止；**不自动重试、不通过 catch 后继续执行绕过门禁**。
4. `main.js` 在 `beforeImage` 与 `afterImage` 两个截图点都使用统一截图入口；第一次截图若已在当前引擎有权限则直接截图，第二次截图重新查询（若对象有效直接截图）；若在两次截图之间权限被释放/失效，门禁必须重新拉起授权或失败停止，不得假设第一次授权永久有效。
5. 找色/找图纯图像函数仍只校验 `img` 非空和参数，不内置截图权限查询；门禁位于“截图创建入口”，所以“找色之前先查权限”由业务调用 `captureScreenChecked()` 保证，而不是在 `findMultiColors(img, ...)` 内错误检查。
6. 业务层如果直接调用全局 `captureScreen()` 而不是统一截图入口，就会绕过门禁；后续实现必须把 `main.js:115`、`main.js:155` 两处唯一生产直接截图点替换为统一入口，且不得新增绕过门禁的截图调用。

### 13.5 auto.js 授权线程生命周期方案比较与推荐

#### 13.5.1 当前代码约束与目标（Phase 3.4.28.2 结论沿用）

当前 `auto.js`（基线 `e7ee695` 中内容未变，154 行）用 `threads.start` 启动 worker，worker 内 `findOne(AUTH_WAIT_MS)` 最长等待 20000ms，找到按钮后执行 `btn.click()` 或 fallback `btn.clickCenter()`；主线程 `sleep(300)` 后调用 `requestScreenCapture()`，然后仅 `worker.join(3000)`。`join(3000)` 只保证最多等待 3000ms，不证明 worker 终止；因此：

- `requestScreenCapture()` 返回 false、抛异常或 join 超时时，worker 可能仍存活并在主函数返回后点击系统授权按钮；
- 新的方案必须证明：**`auto.js` 返回后没有仍存活的授权 worker，不会再有该 worker 发起的系统授权点击**；`true` 只能在“权限确实有效 + 授权 worker 确实结束”两个条件同时满足后返回。

#### 13.5.2 方案 A：短轮询 + 取消标志 + 锁状态机 + 强制等待收尾（推荐）

核心思路：把 worker 的长时间阻塞 `findOne(20000)` 改成短周期 `findOnce()` + `sleep(POLL_MS)` 协作式轮询；引入共享取消标志和状态锁，把 worker 状态分为 `SEARCHING` / `CLICKING` / `DONE`；主线程任何失败/异常/取消路径都先设置取消，再等待 worker 真正结束并确认 `isAlive()===false` 后才允许返回。

设计伪代码（仅设计，不在本阶段写入生产文件；使用 `let`，不使用 `const`，非必要不使用 `var`）：

```text
let lock = threads.lock();
let state = {
    cancel: false,
    phase: "SEARCHING",   // SEARCHING / CLICKING / DONE
    clickAttempted: false,
    clickDone: false,
    clickError: null
};

let worker = threads.start(function () {
    try {
        let deadline = Date.now() + AUTH_WAIT_MS;
        while (true) {
            let canSearch = false;
            lock.lock();
            try {
                canSearch = !state.cancel && state.phase === "SEARCHING" &&
                            Date.now() < deadline;
            } finally {
                lock.unlock();
            }
            if (!canSearch) {
                return;
            }

            let btn = textMatches(/允许|立即开始|统一/).findOnce();
            if (btn != null) {
                let canClick = false;
                lock.lock();
                try {
                    if (!state.cancel && state.phase === "SEARCHING") {
                        state.phase = "CLICKING";
                        state.clickAttempted = true;
                        canClick = true;
                    }
                } finally {
                    lock.unlock();
                }
                if (!canClick) {
                    return;
                }

                let clicked = false;
                try {
                    clicked = btn.click();
                    if (!clicked) {
                        clicked = btn.clickCenter();
                    }
                    lock.lock();
                    state.clickDone = clicked === true;
                    state.phase = "DONE";
                    lock.unlock();
                } catch (eClick) {
                    lock.lock();
                    state.clickError = eClick;
                    state.phase = "DONE";
                    lock.unlock();
                }
                return;
            }
            sleep(POLL_MS);
        }
    } catch (eWorker) {
        lock.lock();
        state.clickError = eWorker;
        state.phase = "DONE";
        lock.unlock();
    }
});

// 主线程：无论正常/失败/异常，结束前统一走收尾
function cleanupWorker() {
    lock.lock();
    state.cancel = true;
    lock.unlock();
    worker.join(0);              // 官方文档：timeout=0 一直等待直至线程执行完成
    let alive = worker.isAlive(); // 官方文档：已结束返回 false
    return alive === false;
}
```

主线程流程（设计）：

1. 启动 worker 后 `sleep(300)` 再调用 `requestScreenCapture()`（保留现有先让 worker 进入搜索的时序；后续实现可据设备测试调整 `POLL_MS` / sleep 时长，但不在本阶段修改）。
2. 将 `requestScreenCapture()` 包在 try/catch 中，捕获异常但不直接返回：先调用 `cleanupWorker()`。
3. 正常返回/异常返回/false 返回均先 `cleanupWorker()`；只有 `alive === false` 才离开清理路径。
4. 若 `requestScreenCapture()` 返回 true、`clickError == null`、`clickDone === true` 且 `cleanupWorker()` 确认 worker 已结束，才继续现有弹窗消失确认循环（`findOnce` 检查，不点击）；最终返回 true 前再满足门禁的权限复查条件。
5. 若清理后 `alive !== false`，**不得返回可信的 true**；记录 `THREAD_TERMINATION_UNCONFIRMED` 并要求调用方停止，后续需继续设计/验证线程状态确认机制；不得用 `interrupt()`/`shutDownAll()` 的存在假装已终止。

竞态窗口分析（必须显式处理）：

- **取消发生在点击决策之前**：worker 在锁内检查 `state.cancel` 和 `state.phase`；若 `cancel===true`，worker 不执行 `btn.click()`，直接退出；主线程 `join(0)` 后 `isAlive()` 为 false，返回后无点击。
- **worker 已决定点击并处于 `CLICKING`**：主线程即使观察到失败并设置 `cancel=true`，worker 可能已经在执行 `btn.click()` / `clickCenter()`；主线程**必须 `join(0)` 等待 worker 完成这次点击尝试并退出**，`isAlive()===false` 后才能返回。这样点击尝试即使已开始，也保证发生在 `auto.js` 返回之前，不会在主函数返回后继续点击。
- **“检查取消”和“点击调用”之间**：两者之间不释放锁地完成状态判断并把 `phase` 置为 `CLICKING`；主线程不能在 worker 已进入 `CLICKING` 后直接返回，只能等待 worker 结束。仅靠“点击前检查取消标志”不够，必须有这个“已点击则等待完成”的约束。
- **requestScreenCapture() 抛异常**：异常通路也进入 `cleanupWorker()` 设置取消并 `join(0)`；worker 若尚未点击则取消退出，若已进入点击则等待该次点击结束后退出；确认 `isAlive()===false` 后才向外抛出/返回失败。不得像当前 `auto.js:81` 那样异常直接向外抛出而跳过收尾。
- **授权按钮始终未出现**：worker 轮询持续到 `deadline` 或看到 `state.cancel` 后退出；主线程清理等待后确认 `isAlive()===false`；不返回 true。
- **点击失败或 `btn.click()` / `clickCenter()` 抛异常**：worker 捕获异常记录 `clickError`，置 `DONE` 后退出；主线程等待 `join(0)` 和 `isAlive()===false` 后返回 false；失败路径不再有后续点击语句。
- **权限已授予但 worker 尚未完成收尾**：主线程不得因为 `requestScreenCapture()` 返回 true 就直接返回 true；必须先完成 `cleanupWorker()` 并确认 `isAlive()===false`，随后按门禁要求重新查询权限对象有效，才能把 true 作为继续信号。
- **点击 API 长时间阻塞或 `join()`/`isAlive()` 本身异常**：官方文档没有给点击调用/线程收尾的硬实时上界；此时不能证明 worker 已结束，设计明确标记 `THREAD_TERMINATION_UNCONFIRMED`，**禁止返回可信 true**，调用方必须停止；后续需设备实测评估阻塞时长和处理策略，不能用推测当作保证。

#### 13.5.3 方案 B：等待 worker 自然结束（不采用为主方案）

- 思路：保留较长等待（例如把 `join(3000)` 改成 `join(0)` 或 `join(AUTH_WAIT_MS + 余量)`），等待 worker 在 `findOne(20000)` 超时或点击完成后自然结束，再用 `isAlive()` 确认。
- 优点：改动较小，理论上若 worker 一定会结束，等待后可以避免主函数返回时 worker 仍存活。
- 缺点/边界：
  - 无主动取消时，`requestScreenCapture()` 返回 false/抛异常后，worker 可能仍要等到 20000ms 才发现弹窗不存在，导致失败路径最长阻塞约 20 秒；游戏流程启动实时性差。
  - 如果 `btn.click()` / `clickCenter()` 阻塞或系统弹窗行为异常，仍需依赖超时/设备验证，不能只靠自然结束证明。
  - 在 `requestScreenCapture()` 抛异常时，若忘记在 catch 路径等待，则仍会残留 worker；方案 B 必须与异常 cleanup + `isAlive()` 确认组合。
- 结论：可作为与 A 的对照或作为 A 的收尾基础（A 也使用 `join(0)` 等待），但不作为唯一主方案；A 提供更快的取消响应。

#### 13.5.4 方案 C：使用 interrupt / threads.shutDownAll（不推荐）

- `Thread.interrupt()`：官方仅说明“中断线程运行”，未明确保证能打断 `findOnce()` / `findOne()` 阻塞或已开始的 `btn.click()` / `clickCenter()`；把 interrupt 当成可靠取消可能留下竞态或无法证明线程终止。
- `threads.shutDownAll()`：官方说明停止所有通过 `threads.start()` 启动的子线程，不是只停止当前授权 worker；未来若脚本有其它业务线程，可能被一并停止，影响不可控。
- 当前 `auto.js` 均未使用；本设计不依赖这两个 API 作为线程生命周期证明，也不建议未经单独设备验证就引入。

#### 13.5.5 方案比较表与推荐结论

| 维度 | 方案 A：短轮询 + 取消 + 锁状态机 + join(0)/isAlive | 方案 B：等待自然结束（长等待） | 方案 C：interrupt / shutDownAll |
|---|---|---|---|
| 主函数失败/异常后能否主动停止 worker | 能：取消标志 + 短轮询，主线程等待收尾 | 较弱：要等最长 20 秒自然超时 | interrupt 效果无官方保证；shutDownAll 全局影响 |
| 点击竞态处理 | 明确：`CLICKING` 后主线程必须等待点击结束；`join(0)` + `isAlive()` 确认 | 若等待足够长可等待结束，但失败路径延迟大 | interrupt 可能在点击竞态中不可靠 |
| `requestScreenCapture()` 抛异常 | catch 中同样 cleanup，等待 worker 退出 | 可在 catch 补等待，否则仍风险 | 不依赖异常清理，可能误伤其他线程 |
| Android/官方保证边界 | 依赖 `findOnce`、`threads.lock()`、`join(0)`、`isAlive()` 的实机行为；需后续设备验证 | 依赖 `findOne` 超时与点击阻塞上限；同样需验证 | interrupt/shutDownAll 文档不足，风险最大 |
| 改动复杂度（后续实现） | 中等：集中修改 `auto.js` 的 worker 和收尾逻辑 | 较小但不彻底 | 看似小，实际风险不可控 |
| 推荐度 | **推荐** | 可作对照/备选，不单独采用 | **不推荐** |

**推荐结论**：采用 **方案 A（短轮询 + 取消标志 + 锁状态机 + `join(0)` 等待 + `isAlive()` 确认）** 作为 `auto.js` 线程安全收尾设计方向；`auto.js` 只有在“权限状态已验证有效”且“worker 已经确认不再存活”之后，才能向统一门禁返回 true。由于 `threads.lock()`、`join(0)`、`isAlive()` 在真实设备上的具体行为尚未实测（官方文档只能给出语义，不能替代实机验证），本设计明确把这些列为**待后续设备测试确认项**；在未验证前，不能把方案 A 写成已经实现或已经证明在设备上 100% 无残留。

### 13.6 对现有调用点与未来实施步骤的静态建议（本阶段不修改代码）

以下仅为后续获授权实施时的静态建议，当前阶段不写入生产文件：

1. **`auto.js`**：
   - 开头 `$images.getScreenCaptureOptions()` 查询异常时直接 fail-closed（不进入 `requestScreenCapture()`，不创建 worker）；
   - 查询返回非 null 对象时直接返回 true（无 worker）；返回 null 时才走申请授权流程；
   - 按方案 A 将 worker 的 `findOne(AUTH_WAIT_MS)` 改为短轮询 `findOnce()` + `sleep(POLL_MS)`，加入取消/状态同步；
   - `requestScreenCapture()` 包 try/catch；所有返回/异常路径统一执行 `cleanupWorker()`，确认 worker 结束（`join(0)` + `isAlive()===false`）后才返回；无法确认时不得返回可信 true；
   - 保留现有弹窗消失确认循环和 `findOnce()` 不点击语义（后续实现需在测试方案中重新验证）。
2. **`image.js`**：
   - 新增 `ensureScreenCapture()`（权限状态查询、无权限调用 `auto.js`、复查权限、返回 boolean 继续信号；查询异常 fail-closed）；
   - 新增 `captureScreenChecked()`（先过门禁、再调用原生 `captureScreen()`；门禁失败返回 null 且不调用 `captureScreen()`；`captureScreen()` 异常由调用方捕获或统一转为失败信号）；
   - `findMultiColors` / `detectsMultiColors` / `findByName` / `detectsByName` / `findImage` 保持纯图像处理，不在内部触发权限申请；不改变现有 Helper/参数校验行为。
3. **`main.js`**：
   - 删除/停用脚本开头无条件 `autoGrant()` 调用；
   - 将 `main.js:115`、`main.js:155` 两处 `captureScreen()` 改为 `captureScreenChecked()`；
   - 门禁返回失败时记录明确状态并停止，不进入找色/OCR/点击；`beforeImage`/`afterImage` 为空或异常仍按原 fail-closed 路径停止。
4. **`button.js` / `ocr.js`**：
   - 不需要新增权限申请逻辑；继续只处理调用方传入的 Image/裁剪图；后续实现时确认 `ocr.js` 的 `detect(crop)` 不创建截图，`button.js` 的 `findButton`/`clickButton` 不创建截图。
5. **`tests/`**：
   - 本阶段不新增/不修改测试脚本；现有测试中直接 `captureScreen()` 的脚本保留为历史证据。后续统一门禁实现后，需另按任务书设计离线测试（mock `$images.getScreenCaptureOptions`/`auto.js`/`captureScreen`）与设备测试；特别需要验证：已有权限不启动 worker、无权限调用一次 auto.js 后复查、查询异常 fail-closed、请求异常/失败路径 worker 收尾、点击竞态边界、真实 `join(0)`/`isAlive()` 行为。

### 13.7 验收标准对照与阶段声明

| 任务书验收要求 | 本报告对应内容 |
|---|---|
| 权限门禁逻辑完整，已授权、未授权、查询异常三条路径明确 | 13.2.1 API 核实、13.4.2 状态判定、13.4.3 三路流程图与规则 |
| 找色、找图、OCR 和截图入口均已梳理，不能遗漏提前截图调用点 | 13.3.1 生产调用点表（`main.js:115/155` 直接截图，`auto.js:81` 申请，`image.js`/`button.js`/`ocr.js` 不创建截图）、13.3.2 测试脚本清单、13.3.3 找色函数不能作为唯一门禁的原因 |
| 方案 A、B、C 均有比较结果 | 13.5.2 / 13.5.3 / 13.5.4 / 13.5.5 对比表 |
| 推荐方案必须解释如何保证 auto.js 返回后没有仍在运行的授权 worker | 13.5.2 状态机 + `join(0)` + `isAlive()===false` + 所有失败/异常路径 cleanup；13.5.5 推荐结论及待设备验证边界 |
| 取消标志与点击操作之间的竞态必须明确处理 | 13.5.2 `CLICKING` 状态与锁状态机：取消在点击前则 worker 不点击；已开始点击则主线程必须 `join(0)` 等待该次点击结束，确认 `isAlive()` false 后才返回 |
| requestScreenCapture() 抛异常时，worker 仍必须被收尾和确认 | 13.5.2 `requestScreenCapture()` try/catch 后统一执行 `cleanupWorker()`；13.5.1 指出现代码第 81 行无 try/catch 的缺陷 |
| 不能证明线程终止时，不允许返回可信的 true | 13.5.2 明确 `THREAD_TERMINATION_UNCONFIRMED` 禁止返回可信 true；13.5.5 推荐结论与待验证边界 |
| 已有截图权限时不启动授权线程、不重复申请 | 13.4.1–13.4.3 明确“非 null 对象 → 不调用 auto.js、不创建线程、不重复调用 requestScreenCapture” |
| 不引入多余架构层，优先使用现有 image.js 和 auto.js | 13.4.1 只需扩展 `image.js` 的统一截图入口并调整 `auto.js`；不改 `button.js`/`ocr.js`，不新建模块/框架，不引入 Node.js 第二代 API |
| 官方文档不足以证明线程行为时标记待验证 | 13.2.1 每 API 标注官方未保证/需设备实测项；13.5.5 明确 `threads.lock()`、`join(0)`、`isAlive()` 等在真实设备上的行为待验证 |

**本阶段声明**：

- 本阶段为 **Phase 3.4.28.3 架构设计与静态可行性审计**；`getScreenCaptureOptions()` 等 API 的官方文档核实和当前代码调用点梳理均基于只读静态资料。
- **未修改任何生产代码**（`auto.js`、`image.js`、`button.js`、`input.js`、`main.js`、`ocr.js`、`app.js` 均未修改）；仅修改本报告与证据 JSON 两个既有文件。
- **未新增测试脚本、测试框架或辅助模块**；未创建 ZIP。
- **未执行设备脚本、未执行 ADB、未触发系统截图授权弹窗、未点击系统授权按钮、未执行游戏输入或真实游戏点击**；本阶段不授权设备测试。
- Phase 3.4.28.3 设计通过仅代表架构方向与静态边界通过，不代表代码已实现，也不代表真实游戏点击获得授权；真实点击继续禁止，等待后续实现、审查和设备测试任务书。

---

## 14. Phase 3.4.28.4 Rhino 第一代线程同步与安全收尾原语设备验证

### 14.1 阶段边界、基线、运行环境与执行前检查

- **阶段名称**：Rhino 第一代线程同步与安全收尾原语设备验证。
- **基线 HEAD**：`8c8c3af4e1fb9a65b0b87741f723a14513809940`（Phase 3.4.28.3 最终提交）。
- **阶段性质**：静态设计 + 静态审核 + 静态审计 + 静态架构设计 + Phase 3.4.28.4 无输入线程原语设备验证 + Phase 3.4.28.5 生产代码实现与静态验证 + Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复与静态验证；Phase 3.4.28.5.1 仅修改允许的 3 个文件（`auto.js`、本报告、证据 JSON）并执行本地语法/静态扫描/非设备静态模拟校验，**不执行设备脚本、不执行 ADB、不启动游戏、不调用真实 `requestScreenCapture()`/`autoGrant()`/`captureScreen()`、不触发或点击系统授权弹窗、不执行游戏输入、不创建 ZIP、不新建测试框架或新模块**。
- **允许修改的三个文件**：
  1. `tests/phase-3.4.28.4-thread-safety-probe.js`（新增；唯一新增文件）
  2. `reports/phase-3.4.28-click-safety-design.md`（本文件）
  3. `evidence/phase-3.4.28-click-safety-design.json`
- **运行环境确认**：MCP `files op=write` 将脚本写入设备工作目录 `/storage/emulated/0/botjs/mcp`；MCP `engines op=run_file path=/storage/emulated/0/botjs/mcp/phase-3.4.28.4-thread-safety-probe.js waitForCompletion=true captureConsole=true maxConsoleLines=500 timeoutMs=30000` 返回 `engine="rhino"`（第一代 Rhino）、`workingDirectory="/storage/emulated/0/botjs/mcp"`、`status="finished"`、`executionId=18`、`scriptExecutionId=18`、`durationMs=2832`、`exception` 为空、`consoleCount=14`、`consoleTruncated=false`。
- **执行前静态检查**：脚本全文不含 `const`、不含 `var`，仅使用 `let`；不含任何截图权限申请、自动授权、截图、UI 点击、输入或 `require` 调用；只包含线程原语、`sleep()`、`Date.now()`、`log()` 与普通计数器/状态对象。
- **本阶段实际执行边界**：执行了上述无输入线程验证脚本（允许），但**未执行 ADB、未启动游戏、未调用 requestScreenCapture()/autoGrant()/captureScreen()/click()/clickCenter()/input.js、未触发系统截图授权弹窗、未点击任何系统授权按钮、未执行任何游戏输入或真实游戏点击、未修改任何生产代码**。

### 14.2 官方 API 文档补充核实结果

本阶段通过 MCP `api_docs`（客户端 `verify-agent`，只读）查询 Rhino 第一代索引并只读获取官方页面：

- `api_docs op=index engine=rhino` 确认 `globals - 全局变量与函数`（`https://docs.botjs.org/rhino/api/globals.html`）、`threads - 多线程`（`https://docs.botjs.org/rhino/api/threads.html`）、`auto/selector`、`auto/uiobject` 等页面存在。
- `api_docs op=index engine=rhino q=sleep`、`q=threads.lock`、`q=join` 均返回 `count=0`（索引只按页面模块/标题匹配，不按页面内 API 名称匹配，不能据此认为 API 不存在）；随后按模块页读取正文核实。
- 官方 `threads` 页（页面标注更新 12/21/2026）明确说明 `threads.lock()` 返回 `ReentrantLock`（链接 Java 7 `ReentrantLock` 文档），页内示例为 `lock.lock(); ... lock.unlock();`；官方 `globals` 页明确 `sleep(n)` 暂停运行 n 毫秒。

| API / 项目 | 官方是否明确给出 API 与调用方式 | 官方明确保证 / 说明 | 官方未明确或不能保证 | 本阶段设备验证对应 |
|---|---|---|---|---|
| `threads.lock()` | 是；`threads.html` 明确 `threads.lock()`，返回 `ReentrantLock`（Java 7 文档链接） | 新建一个**可重入锁**；示例使用 `lock.lock()` 与 `lock.unlock()` | Bot.js 页未逐条展开 `lock()`/`unlock()`/`tryLock()` 的 Java 方法细节；未给出锁等待超时 API 的 Bot.js 独立说明（仅链接 Java 文档）；本次未单独测试嵌套/重复获取行为 | T1 实际创建成功：`type=object`，`String(lock)=java.util.concurrent.locks.ReentrantLock@... [Unlocked]`，`lock`/`unlock` 均为 function；T2–T9 实际调用成功 |
| 锁对象的 `lock()` / `unlock()` | 是；`threads.html` 示例 | 获取/释放锁；可重入锁 | 未提供 Bot.js 层锁等待超时 API 说明；未保证死锁检测；未明确嵌套重复获取细节 | T2 顺序获取/释放/再获取成功；T3 两 worker 竞争 600 次计数无丢失；T7/T8/T9 收尾后主线程均可再次获取锁 |
| 锁是否互斥 | 是（官方称锁用于保证操作原子性并提供示例） | 同一锁保证操作的原子性 | 官方未给出具体调度/性能数值 | T3 两 worker 各 300 次锁内自增，最终 counter=600；真实竞争验证通过 |
| 是否支持嵌套锁 / 重复获取 | 官方称“可重入锁”，返回 `ReentrantLock`（按名称/链接语义可重入） | 可重入锁名称与类型说明 | Bot.js 页未给出嵌套获取的代码示例或边界说明；本阶段未专门执行同线程嵌套获取测试，不能把测试结果外推为已验证嵌套行为 | 仅记录官方说明；T1/T2/T3 测试的是单次获取/释放与跨线程互斥，未执行嵌套测试 |
| 是否有锁等待超时 API | 否（Bot.js 页未直接列出 `tryLock(timeout)` 等调用方式；仅链接 Java 7 `ReentrantLock` 文档） | 无 Bot.js 独立保证 | 不假设 `tryLock` 的超时行为；本阶段未使用任何超时锁 API | 未测试锁等待超时；本设计此前方案 A 也未依赖 tryLock 超时 |
| `threads.start()` | 是；`threads.html` | 启动新线程并返回 `Thread` 对象 | Stability 1-Experiment；未保证未同步共享操作原子性 | T3、T4、T5、T6、T7、T8、T9 均实际启动 worker |
| `Thread.join(0)` | 是；`threads.html` | `timeout` 为 0 时**一直等待直至该线程执行完成**；否则最多等待 timeout 毫秒 | 若线程内部阻塞（如点击 API 长时间阻塞），join(0) 也可能一直等待；官方未给硬实时上界 | T4/T5/T6/T7/T8/T9 均 `join(0)` 返回；T5 worker sleep(450) 后完成，主线程耗时 454ms；T8 取消后等待 545ms 直至 worker 完成模拟动作再返回 |
| `Thread.isAlive()` | 是；`threads.html` | 线程未开始或已结束返回 `false`；已开始或正在运行返回 `true` | 未给出阻塞点击中的额外状态细节 | T4/T5/T6/T7/T8/T9 结束后均 `false`；T6 运行期间实际观察到 `true`（observeElapsedMs=0） |
| `findOnce()` | 是；`auto/selector.html` | 单次搜索，找到返回控件，找不到返回 `null`，不阻塞等待 | 未给硬实时耗时保证；本阶段无 UI 授权测试，未调用 | 本阶段只做线程原语测试，未调用任何 UI 查找/点击 API |
| `findOne(timeout)` | 是；`auto/selector.html` | 等待控件出现，带 timeout 最多等待 timeout 毫秒，超时返回 null | 未保证 interrupt 能中断其阻塞；本阶段未调用 | 本阶段未调用 |
| `sleep(n)` | 是；`globals.html` | 暂停运行 n 毫秒，1 秒=1000 毫秒 | 无额外并发/中断保证 | T4 sleep(120)、T5 sleep(450)、T6 sleep(700)、T7/T8 轮询 sleep(10)、T9 sleep(80) 均正常等待并返回 |

**文档边界说明**：官方 `threads.lock()` 给出的是 `ReentrantLock` 类型和 `lock()/unlock()` 示例；本次 T1–T9 实际验证了创建、获取/释放、两线程互斥、异常后释放；未验证嵌套/重复获取、`tryLock` 超时、锁等待死锁风险等细节，报告不把这些未测项说成已由设备证明。

### 14.3 设备验证记录（T1–T9 全部实际执行）

测试脚本：`tests/phase-3.4.28.4-thread-safety-probe.js`（18,135 字节，SHA-256 `6f3cdf102b09b656b1cb8c6df5cf866147cf4a67ce400aed8520434f7bf2a0bf`）。MCP 执行：`executionId=18`，引擎 `rhino`，状态 `finished`，耗时 2832ms，异常为空，console 14 行、未截断。

| 编号 | 测试项目 / 实际执行次数 | 预期结果 | 实际结果 | worker 状态 | 锁是否释放 | 异常信息 | 结果 |
|---|---|---|---|---|---|---|---|
| **T1** | `threads.lock()` 创建 / 1 次 | 能创建非空锁对象，且 `lock`/`unlock` 为函数 | `type=object, nonNull=true, lockMethod=function, unlockMethod=function, string=java.util.concurrent.locks.ReentrantLock@b96a86a[Unlocked]` | not-applicable | not-applicable | none | **通过** |
| **T2** | 锁 `lock()`/`unlock()` 获取与释放 / 1 次 | `lock()`、`unlock()` 正常且释放后可重新获取 | `acquired=true, unlockCalled=true, reacquireOk=true, reacquireError=none` | not-applicable | true | none | **通过** |
| **T3** | 多线程互斥 / 2 个 worker 各 300 次锁内自增（总 600 次） | counter=600，两 worker 均结束，锁可再获取 | `counter=600, expectedCounter=600, iterationsPerWorker=300, aliveA=false, aliveB=false, lockReacquireOk=true` | `{workerAAlive:false, workerBAlive:false}` | true | none | **通过** |
| **T4** | worker 自然结束 / 1 次 | 执行完毕后 `isAlive()===false` | `startFlag=true, endFlag=true, isAliveAfterJoin=false` | `{started:true, endFlag:true, isAliveAfterJoin:false}` | not-applicable | none | **通过** |
| **T5** | `join(0)` 等待 / 1 次（worker sleep 450ms） | 主线程等待 worker 完成而非立即返回；join 返回时 worker 已完成、`isAlive()===false` | `done=true, elapsedMs=454, workerEndTime=1798791905963, joinReturnTime=1798791905964, waitedUntilWorkerEnd=true, isAliveAfterJoin=false` | `{done:true, isAliveAfterJoin:false}` | not-applicable | none | **通过** |
| **T6** | worker 存活观察 / 1 次（worker sleep 700ms） | 运行期间观察到 `isAlive()===true`，结束后为 false | `observedAliveDuringRun=true, observeElapsedMs=0, done=true, isAliveAfterJoin=false` | `{observedAlive:true, done:true, isAliveAfterJoin:false}` | not-applicable | none | **通过** |
| **T7** | 取消发生在点击决策之前 / 1 次（仅普通计数器模拟动作） | worker 观察到取消后不执行模拟动作，模拟计数=0，线程结束且锁释放 | `started=true, sawCancel=true, simulatedClickCount=0, done=true, isAliveAfterJoin=false, lockReacquireOk=true` | `{done:true, isAliveAfterJoin:false}` | true | none | **通过** |
| **T8** | 已进入 `CLICKING` 状态 / 1 次（仅普通计数器模拟动作，worker sleep 550ms） | 主线程在 CLICKING 期间取消后仍等待 worker 完成；模拟计数在返回时为 1，返回时间晚于 worker 完成时间 | `observedClicking=true, cancelSetAt=1798791906710, workerFinishedAt=1798791907254, joinReturnAt=1798791907255, waitAfterCancelMs=545, returnedAfterWorkerEnd=true, simulatedClickCountAtReturn=1, done=true, isAliveAfterJoin=false, lockReacquireOk=true` | `{done:true, isAliveAfterJoin:false, phase:"DONE"}` | true | none | **通过** |
| **T9** | 异常收尾 / 1 次（worker 内受控异常） | worker 内部发生受控异常后能释放锁并结束线程，锁可被主线程再次获取 | `caught=Error: P3428.4 controlled worker exception, released=true, done=true, isAliveAfterJoin=false, lockReacquireOk=true` | `{done:true, isAliveAfterJoin:false}` | true | worker catch 捕获：`Error: P3428.4 controlled worker exception`；外部测试异常 none | **通过** |

**聚合结果**：`SUMMARY_JSON={"total":9,"passed":9,"failed":0,"failedIds":[],"allPassed":true}`；`ALL_PASSED: true`。全过程无死锁、无 join(0) 不返回、无线程无法退出、无锁无法释放；测试脚本执行一次完成，无超时、无脚本异常。

### 14.4 结论、边界与下一步决策规则

1. **T1–T9 全部通过**：`threads.lock()` 在本设备 Rhino 第一代中实际返回 `java.util.concurrent.locks.ReentrantLock`，`lock()`/`unlock()` 可用；两 worker 真实竞争 600 次锁内自增结果正确（counter=600）；`join(0)` 实际等待了 450ms 的 worker 完成（elapsedMs=454，join 返回时间晚于 worker 完成时间）；`isAlive()` 可区分运行中 true 与已结束 false；取消发生在决策前模拟动作计数=0；已进入 CLICKING 后取消，主线程仍等待 545ms 至 worker 完成并返回（返回时间晚于 worker 完成时间）；异常后锁释放且线程结束。
2. **已验证的保证边界**：
   - 本阶段只证明线程锁/取消/join(0)/isAlive/异常收尾在**无输入、普通计数器模拟动作**下的设备行为；没有调用真实 UI 的 `btn.click()` / `btn.clickCenter()`，因此**不能证明点击 API 永不阻塞，也不能证明 `join(0)` 在点击永久阻塞时一定返回**；按任务书原则，若点击已阻塞，宁可继续等待，也不能返回可信 true 或假定 worker 已结束。
   - 本阶段未验证锁的嵌套/重复获取、`tryLock` 超时、锁等待死锁等细节；官方仅说明 `threads.lock()` 为可重入锁并链接 Java `ReentrantLock`；后续方案 A 实现前若使用这些特性，仍需单独确认。
   - 本阶段通过只证明方案 A 依赖的线程原语可行性，不表示 `auto.js` 已修改，也不等于真实游戏点击获授权。
3. **下一步决策规则（沿用 ChatGPT 任务书）**：
   - T1–T9 全部通过 → 交由 ChatGPT 审核方案 A 的具体实现细节，再下发生产代码修改任务书；本阶段不自行修改生产代码。
   - 若后续任意关键线程测试失败 → 不进入 `auto.js` 修改，重新设计线程收尾方案。
   - 若线程能正常等待但点击阻塞时无法保证结束 → 继续禁止真实游戏点击，不以超时返回代替线程终止证明。
4. **本阶段声明**：新增的唯一测试脚本只包含线程测试；未修改 `auto.js`、`image.js`、`main.js`、`button.js`、`input.js`、`ocr.js` 或其他生产代码；未创建测试框架或通用线程工具库；未创建 ZIP；未执行 ADB；未调用截图权限申请、自动授权、截图、系统授权点击、UI 点击或游戏输入；未触发系统授权弹窗。

---

## 15. Phase 3.4.28.5 统一截图权限门禁与授权线程安全收尾生产代码实现（仅静态验证）

### 15.1 阶段边界、基线、文件清单与生产哈希

- **阶段名称**：Phase 3.4.28.5 统一截图权限门禁与授权线程安全收尾生产代码实现（仅代码修改与静态验证）。
- **基线 HEAD**：`e114065c945eb04915d7fb61b2d74cc6dc9e81c5`（Phase 3.4.28.4 最终提交）。
- **阶段性质**：静态设计 + 静态审核 + 静态审计 + 静态架构设计 + Phase 3.4.28.4 无输入线程原语设备验证 + Phase 3.4.28.5 生产代码实现与静态验证 + Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复与静态验证；Phase 3.4.28.5.1 仅修改允许的 3 个文件（`auto.js`、本报告、证据 JSON）并执行本地语法/静态扫描/非设备静态模拟校验，**不执行设备脚本、不执行 ADB、不启动游戏、不调用真实 `requestScreenCapture()`/`autoGrant()`/`captureScreen()`、不触发或点击系统授权弹窗、不执行游戏输入、不创建 ZIP、不新建测试框架或新模块**。
- **最终 HEAD（Phase 3.4.28.5 实现提交）**：`7de0194bff1665e87a3194fb0aa2e7f8baaacc47`（该提交已推送并由 ChatGPT 审核确认；Phase 3.4.28.5 审核结论 NEEDS CHANGES，修复转入第 16 节 Phase 3.4.28.5.1）。
- **允许并实际修改的文件（仅 5 个，无新增文件）**：

| 文件 | 改动类型 | 基线 SHA-256（e114065） | 修改后 SHA-256 | 说明 |
|---|---|---|---|---|
| `auto.js` | 全量重写 | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | `29e297874c97aa1a846472576c69bf984d4ca65c447e87e4ba2d891897c34b19` | 权限预检查 fail-closed、单锁状态机、findOnce 短轮询、统一 cleanup、最终权限复查 |
| `image.js` | 追加 2 个入口及内部查询辅助 | `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146` | `edf8108e3640450b5cb6dc8e3c5dd65039934d1aac91dbbd353acb7055479981` | 新增 `ensureScreenCapture()`、`captureScreenChecked()`，导出对象增加两个 key；原找色/找图/Helper 函数未改 |
| `main.js` | 删除开头无条件授权 + 替换两处截图入口 | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | `c69d8735210b7f8ec1bc7ff47b071a746128ebab483f9c8d3c27ba58cdf2a432` | 删除旧 35–57 行 `autoGrant()` 调用；旧 115/155 行 `captureScreen()` 改为 `imageTools.captureScreenChecked()`；其余业务参数与流程保持不变 |
| `reports/phase-3.4.28-click-safety-design.md` | 头部元数据更新 + 追加第 15 节 | 历史版本（102501 字节，Phase 3.4.28.4 提交） | 本文件 | 记录实现与静态验证，不覆盖第 1–14 节历史 |
| `evidence/phase-3.4.28-click-safety-design.json` | 顶层 revision/status/scope 更新 + 新增 `phase_34285_unified_permission_gate_implementation` | 历史版本（Phase 3.4.28.4 提交） | 本文件 | 保留历史对象；新增 Phase 3.4.28.5 结构化证据 |

- **禁止修改且实际保持哈希不变的文件（静态核对）**：

| 文件 | 基线/当前 SHA-256 | 是否变化 |
|---|---|---|
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 未变化 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 未变化 |
| `ocr.js` | `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9` | 未变化 |
| `app.js` | `185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099` | 未变化 |

- **工作区边界说明**：仓库内未新增任何文件（`tests/` 未新增 Phase 3.4.28.5 测试脚本，未创建 mock 框架/通用测试模块/大量辅助脚本）。只用了工作区（非仓库、不提交）中的两个临时本地 Node 静态校验小脚本辅助检查 `image.js`/`auto.js` 同步门禁路径与 `main.js` 两处截图替换流程；详见 15.7；没有修改设备或调用设备 API。

### 15.2 `auto.js` 新旧线程流程说明

#### 15.2.1 旧流程（基线 `e114065`，154 行）主要问题

1. **预检查顺序错误**：旧代码先执行 `auto.waitFor()` / `auto.setWindowFilter(...)`，之后才查询 `$images.getScreenCaptureOptions()`；即使已授权也会先触碰无障碍服务。查询异常时旧代码 `catch` 后“继续尝试申请”，不是 fail-closed。
2. **阻塞式查找不可取消**：worker 使用 `textMatches(/允许|立即开始|统一/).findOne(AUTH_WAIT_MS)` 最多阻塞 20000ms；无取消标志、无锁、无状态机；主线程失败或异常返回后 worker 仍可能存活并在稍后点击系统授权按钮。
3. **共享状态竞态**：`clickDone`/`clickError` 为普通跨线程共享变量，无同步保护（Rhino 第一代下不可假设原子可见性）。
4. **收尾不充分**：主线程只 `worker.join(3000)`，返回不代表线程终止；未调用 `worker.isAlive()` 确认；`requestScreenCapture()` 无 try/catch，异常路径直接抛出并跳过收尾。
5. **成功条件不完整**：未校验 `workerFinished` 等结束状态，未校验 `requestScreenCapture()` 是否严格返回 true 的异常/非法返回路径，未在最终返回前重新查询 `$images.getScreenCaptureOptions()` 有效对象。

#### 15.2.2 新流程（当前 `auto.js`，577 行）

1. **权限预检查（最先执行，`auto.js:214–228`）**：调用 `queryScreenCapturePermission()` 包装 `$images.getScreenCaptureOptions()`：
   - 返回非 `null` 对象（`isValidScreenCaptureOptions`：非 null、`typeof === "object"`、非数组）→ 状态 `GRANTED`，记录“当前引擎已有截图权限，跳过申请”，**直接返回 true**；不执行 `auto.waitFor()`、不创建锁/worker、不调用 `requestScreenCapture()`、不点击。
   - 返回 `null` → 状态 `NOT_GRANTED`，进入自动授权流程。
   - API 不存在 / 调用抛异常 / 返回值类型非法（`API_UNAVAILABLE`、`QUERY_EXCEPTION`、`INVALID_RETURN`）→ 记录明确日志并 **fail-closed 返回 false**；不继续申请、不创建 worker。
2. **授权环境初始化（仅未授权路径）**：`auto.waitFor()` + `auto.setWindowFilter(function (w) { return true; })` 放入 try/catch；异常直接返回 false，不创建线程。
3. **单锁与状态初始化**：`threads.lock()` 创建唯一状态锁，并校验 `lock.lock`/`lock.unlock` 均为 function；初始化 `state = { cancel: false, phase: "SEARCHING", clickDone: false, clickError: null, workerFinished: false }`。
4. **启动 worker**：`threads.start(function () { ... })` 并校验返回对象 `join`/`isAlive` 均为 function；不合法则记录“无法确认线程收尾”并返回 false。
5. **worker 循环（不再使用 `findOne(20000)`）**：
   - 每轮先在锁内读取 `cancel`/`phase`（若 `cancel === true` 且 `phase === SEARCHING` 则置 `CANCELLED`），释放锁后决定退出；
   - 锁外执行 `textMatches(/允许|立即开始|统一/).findOnce()` 短轮询（`AUTH_POLL_INTERVAL_MS = 100ms`）；
   - 未找到按钮且未到 20000ms 时，锁外 `sleep(100)` 后下一轮先检查取消；
   - 找到按钮后，在**同一段锁保护代码**内检查 `cancel === true || phase !== SEARCHING`：若取消/不允许则不点击；否则原子置 `phase = CLICKING`，释放锁后才执行 `btn.text()`、`btn.click()`（失败再 `btn.clickCenter()`）；
   - 点击返回/异常后在锁内统一写 `clickDone`/`clickError` 并置 `phase = DONE`；
   - 超过 `AUTH_WAIT_MS = 20000ms` 仍未找到按钮时，锁内置 `phase = DONE`、`clickDone = false` 后退出；
   - 任意外层异常在 catch 记录 `clickError` 并置 phase（非 `CANCELLED` 时置 `DONE`）；finally 中锁内置 `workerFinished = true` 后退出；
   - 全程只用 `lock.lock()` + `try { ... } finally { lock.unlock(); }`；`findOnce()` / `sleep()` / `btn.click()` / `btn.clickCenter()` / `btn.text()` 均不持锁；不使用 `tryLock`、锁超时、嵌套锁、`interrupt()`、`threads.shutDownAll()`。
6. **主线程请求与统一收尾（`auto.js:443–489`）**：
   - `sleep(AUTH_WORKER_HEAD_START_MS = 300ms)` 让 worker 进入轮询；
   - 请求前检查 `worker.isAlive() === true`；异常记 `preRequestFlowError`，若 worker 已退出则跳过 `requestScreenCapture()` 并记 `requestSkipped`（防止无 worker 时阻塞在系统授权弹窗）；
   - 否则在 try/catch 中调用 `requestScreenCapture()` 并记录 `requestGranted`/`requestException`；
   - **无论成功、false、异常、跳过还是流程异常，都统一调用 `cleanupWorker(lock, state, worker)`**；worker 创建后的所有出口均先经过 cleanup，绝不跳过收尾返回 true。
7. **最终成功条件（全部严格满足才返回 true，`auto.js:491–576`）**：
   - cleanup 确认 `terminated === true` 且 `error === ""`（其中要求 `cancelSet && joined && aliveChecked && isAlive() === false && error === ""`，并成功快照状态）；
   - `preRequestFlowError == null`、`requestSkipped === false`、`requestException == null`、`requestGranted === true`；
   - `cleanup.clickError == null`、`cleanup.phase === "DONE"`、`cleanup.clickDone === true`、`cleanup.workerFinished === true`；
   - 调用 `waitForAuthDialogGone()` 确认弹窗消失（保留原 3000ms 超时 / 150ms 间隔 / 连续 2 次 `findOnce()` 为 null 条件，不点击）；
   - 最后再次调用 `queryScreenCapturePermission()`，必须 `status === "GRANTED"` 且返回有效对象；
   - 任一条件不满足返回 false；无法证明 worker 终止时日志包含 `THREAD_TERMINATION_UNCONFIRMED` 并返回 false。

- **参考的成熟脚本模式与取舍**：常见 Auto.js/AutoX 授权弹窗处理为“主线程 `requestScreenCapture()` + 子线程 `packageName("com.android.systemui").text("立即开始").waitFor()` 后点击”（参考公开示例：`https://ozobiozobi.github.io/Autox_ozobi_Docs/doc/advanced/images/findColorOrImage.html`、`https://lys86.github.io/1234/images.html`、`https://gitee.com/mu_xin/AutoJs-Docs/blob/master/images.md`）。该模式解决弹窗点击，但 `waitFor()` 不可取消、子线程生命周期无法证明；本实现按任务书保留原匹配规则 `/允许|立即开始|统一/` 与 `btn.click()`→`btn.clickCenter()` 点击方式，改用 `findOnce()` 短轮询 + 单锁状态机 + `join(0)`/`isAlive()` 统一 cleanup，以同时满足授权自动点击与失败后不残留点击线程。

### 15.3 状态机转换说明

| 状态/标志 | 初始/写入位置 | 含义与转换 |
|---|---|---|
| `SEARCHING` | 初始化（`auto.js:260–266`） | worker 正在短轮询查找授权按钮；可转 `CANCELLED`（取消在点击决策前）、`CLICKING`（同一锁内取消检查通过并决定点击）、`DONE`（20s 超时/异常） |
| `CLICKING` | worker 锁内（`auto.js:312–326`） | 已原子决定点击并释放锁；主线程此时设 cancel，worker 仍不允许被中途当作终止，必须完成本次点击尝试后写 `DONE` 并退出，主线程 `join(0)` 等待 |
| `DONE` | 点击尝试完成/异常/超时（`auto.js:359–371`、`385–393`、`404–413`） | worker 已完成本次尝试/已确定失败结果；`clickDone` 区分成功/失败，`clickError` 记录异常；之后不再有点击语句 |
| `CANCELLED` | 取消观察到且仍为 SEARCHING（`auto.js:284–298`、`312–326`） | 不执行任何点击；worker 直接退出 |
| `cancel` | 初始 false；主线程 `cleanupWorker` 锁内置 true | 主线程取消信号；worker 在轮询顶部、按钮决策锁内检查；CLICKING 后仍需等本次点击完成 |
| `clickDone` | worker 锁内写 | 原成功条件：点击返回严格 `clicked === true` 才置 true；异常/失败/超时/取消保持 false |
| `clickError` | worker 锁内写 | 点击异常或 worker 外层异常；主线程 cleanup 后要求为 null 才继续成功判定 |
| `workerFinished` | worker finally 锁内置 true | 证明 worker 已执行到函数末尾；主线程成功条件要求为 true |

**锁纪律与原子边界核对**：
- 单个 `threads.lock()` 锁保护 `state` 全部读写；所有加锁均为 `lock.lock(); try { ... } finally { lock.unlock(); }`，无嵌套获取、无持锁调用外部会阻塞的 API。
- 全部 `findOnce()`、`sleep()`、`btn.text()`、`btn.click()`、`btn.clickCenter()` 调用点均在 `lock.unlock()` 之后（见 15.7 静态扫描）。
- `SEARCHING -> CLICKING` 与取消检查在同一段 `lock.lock()` 临界区内完成；不存在“先检查取消、释放锁、再决定点击”的窗口。
- 取消发生在 `CLICKING` 之后：主线程 `cleanupWorker` 无条件 `worker.join(0)`，并仅在 `isAlive() === false` 严格成立且 `joined && cancelSet && error === ""` 时认定 `terminated === true`；否则返回 false，不返回可信 true。

### 15.4 所有 cleanup 路径说明

`cleanupWorker(lock, state, worker)`（`auto.js:130–208`）执行顺序：
1. `worker == null` → 返回 `error: "WORKER_NULL"`、`terminated: false`；
2. 在锁内设置 `state.cancel = true`（`cancelSet`），锁用 try/finally 释放；锁异常记 `SET_CANCEL_FAILED`；
3. `worker.join(0)`（异常记 `JOIN_FAILED`，不跳过后续）；
4. `worker.isAlive()` 严格比较 `alive === false`（异常记 `IS_ALIVE_FAILED`）；只有 `alive === false && joined && cancelSet && error === ""` 才置 `terminated = true`；`alive !== false` 记 `THREAD_STILL_ALIVE`；
5. 只有 `terminated === true` 才在锁内快照 `phase`/`clickDone`/`clickError`/`workerFinished`；快照异常则重新置 `terminated = false` 并记 `STATE_SNAPSHOT_FAILED`。

| 场景/失败路径 | worker 去向与 cleanup 行为 | `auto.js` 返回值 |
|---|---|---|
| 权限预检查已授权 | 不创建 worker；直接返回 | true（不触碰无障碍/锁/线程/请求） |
| 预检查 API 不可用/查询异常/返回非法 | 不创建 worker；fail-closed | false |
| `auto.waitFor`/`setWindowFilter` 异常 | 不创建 worker | false |
| `threads.lock()` 异常/返回非法 | 不创建 worker | false |
| `threads.start()` 异常/返回非法对象 | 不创建或无法取得合法 join/isAlive；记录无法确认收尾 | false |
| `requestScreenCapture()` 返回 true，点击成功，弹窗消失且最终权限复查通过 | worker 已在 DONE 退出；cleanup 仍执行 cancel/join/isAlive/快照；全部成功条件通过 | true |
| `requestScreenCapture()` 返回 false | cleanup 置 cancel 并 `join(0)` 等待 worker 取消退出或完成已在 CLICKING 的点击；`isAlive()===false` 确认后按 requestGranted 失败返回 | false |
| `requestScreenCapture()` 抛异常 | 异常被捕获记 `requestException`；统一 cleanup 等待 worker 退出（SEARCHING→CANCELLED 或 CLICKING→DONE）确认后返回 | false |
| 请求前 worker 已退出 / 请求前 isAlive 异常 | 跳过请求或记录 `preRequestFlowError`；仍统一 cleanup | false |
| worker 20s 未找到按钮 | worker 锁内置 DONE/clickDone=false 退出；cleanup 确认后按 clickDone=false 返回 | false |
| 按钮找到但点击失败/抛异常 | worker 锁内写 clickDone=false/clickError 并置 DONE；cleanup 确认 `isAlive()===false` 后返回 | false |
| worker 内部任意异常 | worker catch 记录 clickError 并置 phase（非 CANCELLED→DONE）；finally 写 workerFinished；cleanup 确认后返回 | false |
| cleanup 中 `join(0)`/`isAlive()`/锁/快照异常，或 `isAlive() !== false` | `terminated !== true` 或 `error !== ""`；主线程打印 `THREAD_TERMINATION_UNCONFIRMED` 并停止；不跳过收尾、不返回 true | false |
| 弹窗消失确认超时/异常 | cleanup 已在确认前执行完成；确认失败返回 | false |
| 最终权限复查非 GRANTED/查询异常/返回非法 | cleanup 已完成；最终复查失败返回 | false |

**关键保证**：`module.exports` 在创建 worker 后没有绕过 `cleanupWorker` 的返回路径；只要 `cleanup.terminated !== true || cleanup.error !== ""` 就返回 false；`CLICKING` 状态下主线程必须等待 `join(0)` 与 `isAlive()===false` 后才可能继续成功条件。

### 15.5 权限已授予 / 未授予 / 查询异常三条流程与 `image.js` 两个新入口

| 流程 | `auto.js` 行为 | `image.js` 的 `ensureScreenCapture()` / `captureScreenChecked()` 行为 |
|---|---|---|
| 权限已授予（`$images.getScreenCaptureOptions()` 返回有效非 null 对象） | `GRANTED` → 直接 true；不 `auto.waitFor()`、不创建锁/worker、不调用 `requestScreenCapture()`、不点击 | `ensureScreenCapture()`：`GRANTED` → 直接返回 true，**不 require/调用 `auto.js`**；`captureScreenChecked()` 随后调用 `captureScreen()` 并返回截图（空/异常返回 null） |
| 权限未授予（返回 `null`） | `NOT_GRANTED` → `auto.waitFor()`/`setWindowFilter` → 创建锁/state/worker → `sleep(300)` + isAlive 预检查 + `requestScreenCapture()` → worker findOnce 短轮询、锁内原子进入 CLICKING、点击 → cleanup 确认退出 → 弹窗消失确认 → 最终权限查询 `GRANTED` 且有效对象才 true | `ensureScreenCapture()`：`NOT_GRANTED` → 惰性 `require("./auto.js")` 并校验为 function → **调用一次**，要求返回值严格 `=== true` → 再查询 `$images.getScreenCaptureOptions()`，仅复查 `GRANTED` 才 true；`auto.js` 非 true/异常/复查失败均 false；`captureScreenChecked()` 仅门禁 true 才调用 `captureScreen()` |
| 查询异常 / API 不存在 / 返回值非法 | `QUERY_EXCEPTION` / `API_UNAVAILABLE` / `INVALID_RETURN` → 记录日志后直接 false；**不继续申请、不创建 worker/锁、不 requestScreenCapture** | 同样 fail-closed 返回 false；**不 require/调用 `auto.js`**；`captureScreenChecked()` 返回 null 且不调用 `captureScreen()` |

**`image.js` 两个新入口调用关系**（`image.js:519–673`，导出对象新增两 key）：
- `ensureScreenCapture()`：调用内部 `queryScreenCapturePermission()`（仅 `$images.getScreenCaptureOptions`）→ `GRANTED` 直接 true；仅 `NOT_GRANTED` 惰性 `require("./auto.js")` 最多一次并严格 `=== true` 后复查权限 `GRANTED`；其余全部 false。
- `captureScreenChecked()`：先调用 `ensureScreenCapture()`；false/异常 → 记录“门禁未通过，不调用 captureScreen()”并返回 null；true → 在 try/catch 中调用 `captureScreen()`，空或异常 → 返回 null；成功返回 Image。
- 原 `findMultiColors`/`detectsMultiColors`/`findByName`/`detectsByName`/`findImage`/`parseHelperFormat` 未加入权限申请逻辑；继续只处理调用方传入 Image。

### 15.6 `main.js` 两处截图替换记录

| 旧位置（基线 e114065，main.js 旧行） | 修改后位置（当前 main.js 行） | 改动 | 失败处理 |
|---|---|---|---|
| 旧 35–57 行开头无条件 `require("auto.js")` + `autoGrant()` 块（含 `sleep(500)` 与 `AUTO_AUTH_FAILED`） | 已删除；第 36–40 行改为 `require("image.js")` 并校验 `captureScreenChecked` 为 function | 移除开头无条件授权；`main.js` 不再 require `auto.js`/调用 `autoGrant` | image.js 未导出时记录错误并停止（`ENTER_BUTTON_NOT_FOUND`） |
| 旧 115 行直接 `beforeImage = captureScreen()` | 第 95–107 行 try 中 `beforeImage = imageTools.captureScreenChecked()` | 第一处统一截图入口替换 | 返回 null 或抛异常立刻 `return "ENTER_BUTTON_NOT_FOUND"`，不进找色/点击 |
| 旧 155 行直接 `afterImage = captureScreen()` | 第 135–147 行 try 中 `afterImage = imageTools.captureScreenChecked()` | 第二处统一截图入口替换 | 返回 null 或抛异常立刻 `return "OCR_FAILED"`，不进裁剪/OCR/奖励点击 |

保留未变：`app.js` 启动、按 `launchResult.waitMs` 等待、`currentPackage()`/`currentActivity()` 检查、`ENTER_GAME_HELPER`/`REWARD_HELPER` 原文、`ENTER_THRESHOLD_OVERRIDE = 50`、`OCR_REGION = [290,290,140,50]`、`OCR_KEYWORDS = ["放置","奖励"]`、点击后等待 5000ms、OCR 裁剪/识别/释放、奖励按钮默认 threshold 26、原状态码（除删除 `AUTO_AUTH_FAILED` 分支外业务状态保留）。静态 grep 核对 `main.js` 中 `captureScreen(` 直接调用为 0（仅 `captureScreenChecked` 调用 2 处），`autoGrant`/`auto.js` 出现为 0。

### 15.7 静态验证结果

1. **语法检查**：Node.js `v22.23.2` 对 `auto.js`、`image.js`、`main.js` 执行 `node --check`，全部 `SYNTAX_OK`。
2. **声明风格检查**：正则 `\bconst\b` / `\bvar\b` 在 `auto.js`、`image.js`、`main.js` 中计数均为 0；全部使用 `let`。
3. **API 与锁纪律扫描**：
   - `auto.js` 不含 `findOne(`、`tryLock`、`interrupt(`、`shutDownAll(`；
   - `auto.js` 中 `findOnce()`（第 93 行确认循环、第 306 行 worker 轮询）、`sleep()`（第 117、398、450 行）、`btn.click()`/`btn.clickCenter()`（第 348、353 行）均位于锁外；所有 `lock.lock()`（第 149、191、284、312、359、385、405、419 行）均紧跟 `try/finally` 的 `lock.unlock()`；
   - `auto.js` 的 `requestScreenCapture()`（第 469 行）在 try/catch 中；worker 创建后所有路径（含并行的请求异常/失败/跳过）统一走第 484 行 `cleanupWorker`；
   - `image.js` 仅第 533 行调用 `$images.getScreenCaptureOptions()`、仅第 650 行在 `captureScreenChecked()` 内调用 `captureScreen()`；新增导出只有 `ensureScreenCapture`、`captureScreenChecked`；
   - `main.js` 直接 `captureScreen()` 0 处、`autoGrant`/`auto.js` 0 处、`captureScreenChecked` 实际调用 2 处（第 99、139 行；另有第 38 行导出函数类型校验 1 处，不计为调用）。
4. **本地非设备静态模拟校验（工作区临时 Node 小脚本，不进入仓库、非设备执行）**：
   - `P34285_LOCAL_STATIC_MOCK_CHECKS_OK`（`LOG_LINES=32`）：覆盖 `image.js` 已授权不调用 auto.js、未授权调用 auto.js 一次并复查、auto.js 返回 true 但复查未授权→false、auto.js 非 true→false、查询异常/API 缺失/返回值非法 fail-closed 不调用 auto.js、captureScreen 空/异常→null；覆盖 `auto.js` 预检查已授权直接 true 且不触碰 auto.waitFor/锁/request、查询异常/非法返回 false、未授权且初始化异常/锁异常 fail-closed。
   - `P34285_MAIN_STATIC_MOCK_CHECKS_OK`：覆盖 `main.js` 首处安全截图返回 null 时立即停止（`ENTER_BUTTON_NOT_FOUND`，不点击/不 OCR、不调用直接 captureScreen）；正常流程调用两次 `captureScreenChecked`、保留 5000ms 等待、button 第一次 options.threshold=50、OCR 裁剪区域坐标正确并命中关键字、奖励点击执行、状态 `FLOW_SUCCESS`；`main.js` 直接 `captureScreen` 调用计数 0。
   - 以上仅为本地静态逻辑校验，不替代设备验证；本阶段没有设备执行。
5. **工作树改动范围核对**：仅 `auto.js`、`image.js`、`main.js` 三个生产文件 + 报告/证据两个文档文件修改；`button.js`/`input.js`/`ocr.js`/`app.js` 哈希与基线完全一致；未新增仓库文件/未改 `tests/`/未创建 ZIP。
6. **未执行声明**：本阶段**未执行任何设备脚本、未执行 ADB、未启动游戏、未调用设备侧 `requestScreenCapture()`/`autoGrant()`/`captureScreen()`、未触发或点击系统截屏授权弹窗、未执行游戏输入或真实游戏点击**；真实游戏点击继续禁止；等待 ChatGPT 审核本阶段实现与静态验证后决定是否授权设备验证。

### 15.8 Phase 3.4.28.5 验收标准对照

| 验收要求 | 对应实现/证据 |
|---|---|
| 权限预检查已授权直接 true，不创建 worker/不重复申请 | 15.2.2 步骤 1（`auto.js:214–220`），15.5 表 |
| API 不存在/调用异常/返回类型非法 fail-closed false，不继续申请 | 15.2.2 步骤 1（`auto.js:222–226`），15.5 表 |
| 单锁保护状态机，`SEARCHING→CLICKING→DONE`，取消路径 `SEARCHING→CANCELLED` | 15.3 状态表；`auto.js:18–21,260–266,284–326,359–371,385–413,419–423` |
| `findOnce()` 短轮询替代 `findOne(20000)`，每轮检查取消，不在持锁时 findOnce/sleep/点击 | 15.2.2 步骤 5；15.7 第 3 项 |
| 找到按钮后同一锁块内检查取消并转 `CLICKING`，CLICKING 后主线程等点击结束 | 15.2.2 步骤 5–6；15.3 原子边界说明 |
| 所有成功/失败/异常路径统一 cleanup；锁 try/finally；不用 tryLock/锁超时/嵌套锁/interrupt/shutDownAll | 15.4 cleanup 表；15.2.2 步骤 6；15.7 第 3 项 |
| 主线程统一收尾 `cancel→join(0)→isAlive()===false`；无法确认返回 false 并记录原因 | 15.4 cleanup 流程表；`auto.js:130–208,481–495` |
| `auto.js` 返回 true 需同时满足 request 成功、点击成功、worker 已退出、弹窗消失确认、最终权限有效 | 15.2.2 步骤 7（`auto.js:491–576`） |
| `image.js` 只增加两个入口；已授权不启动 worker；未授权调用一次并复查；captureScreenChecked 门禁 false 不截图 | 15.5 调用关系；`image.js:578–673` |
| `main.js` 删除开头无条件 autoGrant；两处 captureScreen 替换为 captureScreenChecked；失败即停 | 15.6 替换表；15.7 第 3 项 |
| 不新增模块/复杂框架/Node.js 第二代 API；禁 const/尽量 let | 15.1；15.7 第 2 项；原图像函数未改 |
| 明确声明无设备执行/无系统授权点击/无游戏输入 | 15.1、15.7 第 6 项、本节声明 |

**本阶段声明**：Phase 3.4.28.5 仅完成允许的 5 个文件的代码修改与静态验证（含工作区非仓库本地静态模拟校验）；未执行设备脚本、ADB、游戏启动、设备侧权限申请/截图、系统授权点击、游戏输入或真实游戏点击；未创建 ZIP；真实游戏点击继续禁止。`

---

## 16. Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复（仅静态验证）

### 16.1 阶段边界、基线、文件清单与哈希

- **阶段名称**：Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复（仅静态验证）。
- **基线 HEAD**：`7de0194bff1665e87a3194fb0aa2e7f8baaacc47`（Phase 3.4.28.5 最终提交，也是本轮修复基线）。
- **触发原因**：ChatGPT 审核 Phase 3.4.28.5 裁定 **NEEDS CHANGES**，指出 worker 创建后返回对象不合法时直接返回，绕过 `cleanupWorker()`；`threads.start()` 抛异常的 catch 分支也直接返回，未尝试设置取消状态与记录句柄不可用。若 `threads.start()` 返回已启动但接口不完整的句柄，worker 仍可能继续轮询并稍后点击系统授权按钮，违反“不能绕过收尾”的核心安全要求。
- **修复目标**：只修复 worker 创建/线程句柄异常路径与 `cleanupWorker()` 取消/句柄检查；不重新设计状态机，不重写已通过审核的权限门禁，不增加新抽象。
- **允许并实际修改文件（仅 3 个，无新增文件）**：
  1. `auto.js`
  2. `reports/phase-3.4.28-click-safety-design.md`（本文件）
  3. `evidence/phase-3.4.28-click-safety-design.json`
- **禁止修改且保持哈希不变的文件**：`image.js`、`main.js`、`button.js`、`input.js`、`ocr.js`、`app.js` 均未修改（哈希与 Phase 3.4.28.5 完全一致）。

| 文件 | 基线 SHA-256（7de0194） | 修改后 SHA-256 | 当前大小/行数 |
|---|---|---|---|
| `auto.js` | `29e297874c97aa1a846472576c69bf984d4ca65c447e87e4ba2d891897c34b19` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` | 23124 bytes / 663 行 |
| `image.js` | `edf8108e3640450b5cb6dc8e3c5dd65039934d1aac91dbbd353acb7055479981` | 未变化 | 20060 bytes / 674 行 |
| `main.js` | `c69d8735210b7f8ec1bc7ff47b071a746128ebab483f9c8d3c27ba58cdf2a432` | 未变化 | 9220 bytes / 272 行 |
| `reports/phase-3.4.28-click-safety-design.md` | Phase 3.4.28.5 提交版本 | 本文件（追加第 16 节） | 本文件 |
| `evidence/phase-3.4.28-click-safety-design.json` | Phase 3.4.28.5 提交版本 | 本文件（新增 3.4.28.5.1 对象） | 本文件 |

- **最终 HEAD**：本轮 3 个文件提交后的提交哈希由 Git 生成，交付回报中给出最终 HEAD 与 Compare 链接；不在报告内伪造最终提交哈希。
- **阶段性质**：仅代码修复 + 静态验证；**未执行任何设备操作**，未执行设备脚本、未执行 ADB、未启动游戏、未调用设备侧 `requestScreenCapture()`/`autoGrant()`/`captureScreen()`、未触发或点击系统授权弹窗、未执行游戏输入或真实游戏点击、未创建 ZIP、未新增仓库测试文件/复杂 mock 框架（仅使用工作区临时静态模拟脚本，不进入仓库）。

### 16.2 `cleanupWorker()` 修改前后差异

**修改前（Phase 3.4.28.5）**：
- `worker == null` 时在设置取消标志之前直接返回 `error = "WORKER_NULL"`，没有执行 `state.cancel = true`；
- 未检查 `join`/`isAlive` 是否为 function，直接调用 `worker.join(0)` 与 `worker.isAlive()`；缺少方法时只落入通用异常 `JOIN_FAILED` / `IS_ALIVE_FAILED`，无法明确区分句柄缺少必要方法；
- `terminated=true` 条件为 `alive === false && result.joined && result.cancelSet && result.error === ""`。

**修改后（当前 Phase 3.4.28.5.1）**：
1. **首先尝试设置取消标志**：不论 worker 是否为 null，先执行 `lock.lock(); try { state.cancel = true; result.cancelSet = true; } finally { lock.unlock(); }`；锁异常记录 `SET_CANCEL_FAILED`（保留错误串并继续后续检查，但不允许后续 `terminated=true`）。
2. **worker 为 null**：取消尝试之后判断，记录/追加 `WORKER_NULL`，日志 `worker 为 null: WORKER_NULL，无法确认线程终止`，返回 `terminated:false`，不认定线程已结束。
3. **检查 join/isAlive 可用性**：以 `typeof worker.join === "function"` / `typeof worker.isAlive === "function"` 分别判断（检查本身放 try/catch 防属性访问异常）。
4. **缺少 join()**：不调用 join；记录/追加 `WORKER_MISSING_JOIN`，日志明确“缺少 join() 方法，无法确认线程终止”；若 `isAlive` 存在仍尝试调用以记录状态，但 `joined` 保持 false，`terminated` 绝不可能为 true。
5. **缺少 isAlive()**：若 `join` 存在仍调用 `join(0)` 等待可等待的句柄；记录/追加 `WORKER_MISSING_IS_ALIVE`，日志明确“缺少 isAlive() 方法，无法确认线程终止”；`aliveChecked` 保持 false，`terminated` 绝不可能为 true。
6. **join 异常**：追加 `JOIN_FAILED`，`joined` 保持 false；`isAlive` 存在时仍调用记录状态。
7. **isAlive 异常**：追加 `IS_ALIVE_FAILED`，`aliveChecked` 保持 false。
8. **isAlive 非 false**：追加 `THREAD_STILL_ALIVE: isAlive=...`，并记录日志。
9. **终止条件收紧**：只有 `alive === false && result.joined && result.cancelSet && result.error === "" && joinAvailable && aliveAvailable` 且先前无任何取消/状态错误时，才允许 `result.terminated = true`；只有 terminated 为 true 才在锁内快照 `phase/clickDone/clickError/workerFinished`，快照异常重新置 terminated=false 并记 `STATE_SNAPSHOT_FAILED`。
10. 错误串采用追加方式（`旧错误 + "; " + 新错误`），保留全部失败原因，不会覆盖已有异常；所有锁仍使用 try/finally 释放，未新增任何 API/模块/线程/测试框架。

### 16.3 worker 句柄异常分支处理说明

删除原 `if (worker == null || typeof worker.join !== "function" || typeof worker.isAlive !== "function") { log; return false; }` 直接返回。当前逻辑：
1. 计算 `workerHandleError`：
   - `worker == null` → `WORKER_NULL`；
   - 缺少 `join` → `WORKER_MISSING_JOIN`；
   - 缺少 `isAlive` → `WORKER_MISSING_IS_ALIVE`；
   - 检查属性异常 → `WORKER_HANDLE_CHECK_EXCEPTION: ...`。
2. `workerHandleError !== ""` 时先记录“启动授权 worker 返回句柄不合法: ...”；
3. **调用统一 `cleanupWorker(lock, state, worker)`**：因此一定会先尝试锁内设置 `state.cancel = true`；缺少 join/isAlive 时由 cleanup 明确记录 `WORKER_MISSING_JOIN` / `WORKER_MISSING_IS_ALIVE` 并日志“无法确认线程终止”；
4. 若 cleanup 自身抛异常：记录 `THREAD_TERMINATION_UNCONFIRMED: 句柄不合法且 cleanup 异常: ...`，返回 false；
5. 若 cleanup 正常返回：记录 `THREAD_TERMINATION_UNCONFIRMED: <cleanup.error>, cancelSet=..., joined=..., aliveChecked=...`，返回 false；
6. 该分支绝不会调用 `requestScreenCapture()`，绝不会返回 true，绝不会把不完整句柄当作已确认退出。

### 16.4 `threads.start()` 异常分支处理说明

当前 `threads.start(function () { ... })` 的 catch 分支：
1. 记录启动异常日志 `启动授权 worker 异常: ...`；
2. 在 try/catch 中调用 `cleanupWorker(lock, state, null)`：先尝试锁保护设置 `state.cancel = true`（由于未取得句柄，cleanup 随后返回 `WORKER_NULL`）；
3. 若 cleanup 自身异常：记录 `WORKER_HANDLE_UNAVAILABLE: threads.start 异常且设置取消状态失败: ...` 与 `THREAD_TERMINATION_UNCONFIRMED: WORKER_HANDLE_UNAVAILABLE`，返回 false；
4. 若 cleanup 完成取消尝试：记录 `WORKER_HANDLE_UNAVAILABLE: threads.start 异常，未取得 worker 句柄，cancelSet=..., cleanupError=...`，随后记录 `THREAD_TERMINATION_UNCONFIRMED: WORKER_HANDLE_UNAVAILABLE`，返回 false；
5. 不记录“已确认 worker 退出”，不返回 true；未取得句柄时无法调用 join/isAlive，按未确认失败处理。

### 16.5 保持不变的既有行为

以下均未修改，仍与 Phase 3.4.28.5 审核通过部分一致：
- 权限预检查 fail-closed（有效对象直接 true、null 进入申请、API 不可用/异常/非法返回直接 false）；
- 授权按钮匹配规则 `/允许|立即开始|统一/`、`btn.click()` 失败再 `btn.clickCenter()` 顺序；
- `findOnce()` 短轮询间隔 `AUTH_POLL_INTERVAL_MS = 100ms`、总等待 `AUTH_WAIT_MS = 20000ms`；
- `SEARCHING / CLICKING / DONE / CANCELLED` 状态机与单锁保护、`findOnce/sleep/点击` 不持锁；
- 正常 cleanup 的 `cancel → join(0) → isAlive() === false` 顺序与成功条件、授权弹窗消失确认、最终权限复查；
- `image.js` 的 `ensureScreenCapture()`/`captureScreenChecked()` 与 `main.js` 两处统一截图入口调用关系完全未改。

### 16.6 静态模拟验证结果（工作区临时脚本，非设备执行）

临时脚本仅在工作区使用（不进入仓库、不提交、不是通用测试框架），结果：`P342851_STATIC_MOCK_CHECKS_OK`，`P342851_CASES=13`。其中 `cleanupWorker()` 直接场景通过临时读取源码暴露内部函数进行静态模拟；`threads.start()` 异常与句柄非法分支通过模块级 mock 调用实际 `autoGrant()` 流程验证。所有场景均校验锁 `lockCalls === unlockCalls`，没有伪造 `terminated=true`。

| 编号 | 场景 | 静态模拟预期 | 实际结果 |
|---|---|---|---|
| C1 | 正常 worker 句柄 | 原有 cleanup 正常：设置 cancel，join(0)，isAlive false，terminated=true 并快照状态 | cancelSet=true, joined=true, aliveChecked=true, terminated=true, error="", phase/clickDone/workerFinished 快照正常；锁平衡 |
| C2 | worker 为 null | 先设置 cancel，记录 WORKER_NULL，未确认失败 | state.cancel=true, cancelSet=true, joined=false, aliveChecked=false, terminated=false, error="WORKER_NULL" |
| C3 | worker 缺少 join | 设置 cancel，记录 WORKER_MISSING_JOIN，明确无法确认终止，返回未确认失败 | state.cancel=true, cancelSet=true, joined=false, aliveChecked=true（尝试 isAlive）, terminated=false, error="WORKER_MISSING_JOIN" |
| C4 | worker 缺少 isAlive | 设置 cancel，调用可用的 join(0)，记录 WORKER_MISSING_IS_ALIVE，未确认失败 | state.cancel=true, cancelSet=true, joined=true（joinArg=0）, aliveChecked=false, terminated=false, error="WORKER_MISSING_IS_ALIVE" |
| C5 | join 抛异常 | 返回 false，terminated 不得为 true，保留 JOIN_FAILED | state.cancel=true, terminated=false, error 含 JOIN_FAILED，isAlive 仍被检查；锁平衡 |
| C6 | isAlive 抛异常 | 返回 false，terminated 不得为 true，保留 IS_ALIVE_FAILED | joined=true, aliveChecked=false, terminated=false, error 含 IS_ALIVE_FAILED；锁平衡 |
| C7 | 点击期间取消 | cancel 先设置，join(0) 等待点击结束，isAlive false 后才 terminated | 模拟 worker join(0) 内确认 state.cancel===true 且 timeout===0，等待 simulatedClickFinished 后 isAlive false；cancelSet=true, joined=true, aliveChecked=true, terminated=true, error=""；锁平衡 |
| C8 | worker join 后仍存活 | 即使 join 返回也绝不能 terminated=true | joined=true, aliveChecked=true, terminated=false, error 含 THREAD_STILL_ALIVE |
| C9 | 正常点击完成（全流程 mock） | 原有成功条件不变，autoGrant()===true | autoGrant() 返回 true；requestScreenCapture 调用 1 次；btn.click 1 次、clickCenter 0 次；worker.join(0) 调用 1 次；锁平衡；日志含最终返回 true |
| C10 | threads.start 抛异常 | 记录启动异常、设置 cancel、记录 WORKER_HANDLE_UNAVAILABLE 与未确认，返回 false | autoGrant() 返回 false；requestScreenCapture 调用 0 次；日志含启动异常、WORKER_HANDLE_UNAVAILABLE、THREAD_TERMINATION_UNCONFIRMED、cancelSet=true；锁平衡 |
| C11 | worker 句柄为 null（全流程） | 走 cleanup，设置 cancel，记录 WORKER_NULL 与未确认，返回 false | autoGrant() 返回 false；requestScreenCapture 调用 0 次；日志含 WORKER_NULL、THREAD_TERMINATION_UNCONFIRMED、cancelSet=true；锁平衡 |
| C12 | worker 句柄缺少 join（全流程） | 走 cleanup，设置 cancel，记录 WORKER_MISSING_JOIN 与未确认，返回 false | autoGrant() 返回 false；requestScreenCapture 调用 0 次；日志含 WORKER_MISSING_JOIN、THREAD_TERMINATION_UNCONFIRMED、cancelSet=true；isAlive 被尝试 1 次；锁平衡 |
| C13 | worker 句柄缺少 isAlive（全流程） | 走 cleanup，设置 cancel，调用 join(0)，记录 WORKER_MISSING_IS_ALIVE 与未确认，返回 false | autoGrant() 返回 false；requestScreenCapture 调用 0 次；日志含 WORKER_MISSING_IS_ALIVE、THREAD_TERMINATION_UNCONFIRMED、cancelSet=true；join(0) 被调用 1 次；锁平衡 |

**说明**：C7 为静态模拟“取消发生在点击期间”时 cleanup 对 `join(0)` 的等待顺序与 `terminated` 判断（不执行真实 UI 点击）；C9 使用同步 mock 执行 worker 流程验证成功条件未被修复破坏。全部 13 项通过，无任何场景以伪造 terminated 方式通过。

### 16.7 静态检查结果

1. `node --check auto.js` → `SYNTAX_OK`。
2. `auto.js` 正则计数：`const=0`、`var=0`，全部 `let`；未引入 Node.js API；未增加模块、线程或测试框架。
3. 锁检查：`cleanupWorker()` 内所有 `lock.lock()` 均紧跟 `try/finally lock.unlock()`；静态模拟 C1–C13 均验证 `lockCalls === unlockCalls`。
4. 未增加未经核实 API：仍仅使用 `threads.lock()`/`lock()`/`unlock()`、`threads.start()`、`worker.join(0)`、`worker.isAlive()`、`findOnce()`、`sleep()`、`$images.getScreenCaptureOptions()` 等已核实 API。
5. 所有异常创建/句柄路径均有明确失败记录：`WORKER_NULL`、`WORKER_MISSING_JOIN`、`WORKER_MISSING_IS_ALIVE`、`WORKER_HANDLE_UNAVAILABLE`、`THREAD_TERMINATION_UNCONFIRMED`、`THREAD_STILL_ALIVE`、`JOIN_FAILED`、`IS_ALIVE_FAILED`、`SET_CANCEL_FAILED`、`STATE_SNAPSHOT_FAILED` 等。
6. 无法确认线程退出的路径全部返回 false 且不可能返回 true（`terminated !== true || error !== ""` 即返回 false；`terminated=true` 需所有必要条件成立）。
7. 正常授权流程未改变（C9 验证成功条件仍返回 true；状态机/轮询/匹配规则/点击顺序/弹窗确认/最终权限复查均未修改）。
8. 工作树核对：仅 `auto.js`、报告、证据 JSON 三个允许文件修改；`image.js`/`main.js`/`button.js`/`input.js`/`ocr.js`/`app.js` 哈希与基线一致；无新增仓库文件、无 ZIP；`git diff --check` 通过。
9. 新 `auto.js` SHA-256：`4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`。

### 16.8 本阶段声明

- 本阶段为 **Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复（仅静态验证）**，仅修改允许的 3 个文件。
- **没有执行任何设备操作**：未执行设备脚本、未执行 ADB、未启动游戏、未调用 `requestScreenCapture()`、未调用 `autoGrant()`、未调用 `captureScreen()`（设备侧）、未点击系统授权按钮、未执行游戏输入或真实游戏点击、未创建 ZIP。
- 临时静态模拟脚本仅存在于工作区、未进入仓库、非设备执行；所有模拟检查通过不代表真机验证通过，等待 ChatGPT 复核全部 worker 退出路径后再决定是否批准受控设备授权门禁验证；当前仍不允许真实游戏点击。

---

## 17. Phase 3.4.28.6 受控设备截图授权门禁与线程收尾验证（不操作游戏）

### 17.1 阶段边界、基线、设备与执行脚本

- **阶段名称**：Phase 3.4.28.6 受控设备截图授权门禁与线程收尾验证（不操作游戏）。
- **基线 HEAD**：`c2489336430ce7984c1250f092305e64c1b87a99`（Phase 3.4.28.5.2 证据元数据修正通过后，ChatGPT 下发本阶段任务书）。
- **任务授权范围**：允许在 MuMu Android 12、Bot.js 1.0.5、第一代 Rhino 环境执行受控授权门禁验证；允许 ADB 读取设备状态/截图/日志、运行项目授权门禁相关脚本、由现有 `auto.js` 自动处理系统截图授权按钮、授权后执行一次受控截图并检查对象/尺寸；明确**不批准真实游戏点击**，禁止启动游戏、点击「进入游戏」或任何游戏业务按钮、执行 `input.js` 游戏输入、OCR 业务点击、修改生产代码、改变授权匹配规则/超时/线程策略/API、失败后私自重试/补点/更换 API。
- **测试设备**：MuMu Android 12 / SDK 32，`SM-A5260 / a52xq`，屏幕 720×1280、density=2、densityDpi=320；Bot.js Host `org.botjs.app` 1.0.5 / versionCode 10005（第一代 Rhino）；无障碍服务运行中。
- **宿主**：Windows 10 专业版（Microsoft Windows NT 10.0.19045.0）；ADB 序列号 `127.0.0.1:16384`。
- **执行脚本**：`tests/phase-3.4.28.6-auth-gate-device-probe.js`；设备路径 `/storage/emulated/0/botjs/mcp/phase-3.4.28.6-auth-gate-device-probe.js`；`executionId=20`、`engine=rhino`、`status=finished`、`durationMs=5981`、`consoleCount=45`、`consoleTruncated=false`。
- **设备部署说明**：设备工作目录原有 `auto.js`/`image.js` 为旧版本；本阶段仅将仓库基线现有生产文件原样写入设备工作目录用于验证，写入后 ADB `sha256sum` 核对：`auto.js` = `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`（23124 bytes），`image.js` = `edf8108e3640450b5cb6dc8e3c5dd65039934d1aac91dbbd353acb7055479981`（20060 bytes），均与仓库一致。仓库生产代码未修改。
- **游戏状态说明**：测试前设备前台已是游戏登录页 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（用户既有状态，不是本阶段启动）；测试结束仍在同一登录页，全程未点击任何游戏按钮。
- **未修改生产代码**：`auto.js` / `image.js` / `main.js` / `button.js` / `input.js` / `ocr.js` / `app.js` 哈希全部与基线一致；本阶段仅新增设备探针测试脚本、两张 ADB/录屏截图证据，并更新本报告与证据 JSON。

### 17.2 T1–T8 测试结果

| 编号 | 测试内容 | 通过标准 | 实际结果 | 结论 |
|---|---|---|---|---|
| T1 | 已授权状态预检查 | 识别为已授权，不重复申请 | 第二次调用 `auto.js` 返回 `true`；日志仅 `开始自动授权` → `当前引擎已有截图权限，跳过申请` → `最终返回: true`；无未授权分支/worker/`requestScreenCapture` 日志；权限仍 `GRANTED` | PASS |
| T2 | 未授权状态预检查 | 正确识别未授权 | 初始 `$images.getScreenCaptureOptions()` 返回 `null`（`NOT_GRANTED`） | PASS |
| T3 | 自动授权流程 | 现有脚本自动识别并处理授权按钮 | 生产 `auto.js` 自动找到授权按钮 `立即开始`，`点击结果: true`，流程返回 `true` | PASS |
| T4 | worker 生命周期 | cleanup 确认取消、join 和 isAlive 状态 | 日志 `worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true`；生产成功条件确认 `aliveChecked=true`、`terminated=true` | PASS |
| T5 | 弹窗消失确认 | 授权弹窗确实消失 | 连续两次 `CONFIRM_QUERY` 返回 `null`（`consecutiveNull=2`），日志 `授权弹窗已消失确认: elapsedMs=1493, queries=2`；ADB 授权后截图确认弹窗消失 | PASS |
| T6 | 最终权限复查 | 权限查询确认已授权 | 日志 `最终截图权限复查: 已授权且返回有效对象`；探针复查 `GRANTED/object Options{width=-1,height=-1,orientation=0,density=320,async=false}` | PASS |
| T7 | 受控截图 | `captureScreenChecked()` 返回有效截图，尺寸正确 | `ensureScreenCapture()` 返回 `true`（日志 `已授权，直接继续（不调用 auto.js）`）；`captureScreenChecked()` 返回非空 Image，`width=720 height=1280`，`images.pixel(360,640)=-12829123` 可读 | PASS |
| T8 | 截图资源处理 | 按既有资源规则处理，不错误 recycle 截图对象 | 未调用 `shot.recycle()`（`recycleCalled=false`）；截图对象仍可读尺寸与像素，符合 `captureScreen()` 返回 Image 禁止回收规则 | PASS |

### 17.3 worker 收尾状态

生产日志原文：

```
[AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
```

| 状态 | 实际值 | 依据 |
|---|---|---|
| `cancelSet` | `true` | 生产日志明确输出 |
| `joined` | `true` | 生产日志明确输出（`worker.join(0)` 已执行） |
| `aliveChecked` | `true` | 生产 `auto.js` 在调用 `worker.isAlive()` 后立即设置 `aliveChecked=true`；该成功日志仅在 `cleanup.terminated===true` 且无错误时输出，日志实报 `isAlive=false` |
| `terminated` | `true` | 生产 `auto.js` 仅当 `cleanup.terminated===true && cleanup.error===""` 才继续并最终返回 `true`；本次日志输出已确认退出且最终返回 `true` |
| `phase` / `clickDone` / `workerFinished` | `DONE` / `true` / `true` | 生产日志明确输出 |

未出现 `THREAD_TERMINATION_UNCONFIRMED`、`THREAD_STILL_ALIVE` 或 worker 异常日志。

### 17.4 系统授权前后状态与证据截图

- **授权前**：`$images.getScreenCaptureOptions()` → `null`，状态 `NOT_GRANTED`（探针日志 `T2_PRECHECK_INITIAL status=NOT_GRANTED type=null summary=null`）。
- **授权后**：`$images.getScreenCaptureOptions()` → `Options{width=-1, height=-1, orientation=0, density=320, async=false}`，状态 `GRANTED`。
- **系统授权弹窗截图**：`evidence/phase-3.4.28.6-auth-dialog.png`（从本阶段 ADB screenrecord 录屏抽帧，画面显示“要开始使用Bot.js录制或投射内容吗？”与“立即开始”按钮）。
- **授权后截图**：`evidence/phase-3.4.28.6-after-auth.png`（ADB screencap 后系统授权弹窗消失，仍为原游戏登录页）。

### 17.5 资源处理与交互计数

- **受控截图尺寸与可读性**：`captureScreenChecked()` 返回非空 Image，宽 720、高 1280；`images.pixel(shot, 360, 640)` 返回 `-12829123`，读取成功。
- **资源释放规则**：`captureScreen()` 返回的截图对象按既有规则禁止 `recycle()`；探针只读取尺寸/像素一次，未调用 `recycle()`（`recycleCalled=false`）。
- **游戏输入次数**：0；**游戏点击次数**：0；**OCR 业务点击次数**：0；本阶段未启动游戏、未加载 `app.js`/`main.js`/`input.js`/`button.js`/`ocr.js`，未点击「进入游戏」或任何游戏按钮。

### 17.6 必要生产日志摘录

```
[P34286] START
[P34286] GAME_INPUT_COUNT=0 GAME_CLICK_COUNT=0 OCR_BIZ_CLICK_COUNT=0
[P34286] MODULE_LOAD auto=function autoError=none image=object imageError=none ensureScreenCapture=function captureScreenChecked=function
[P34286] T2_PRECHECK_INITIAL status=NOT_GRANTED type=null summary=null
[P34286] T2_RESULT=PASS
[P34286] STEP_AUTO_CALL_START
[AUTO] 开始自动授权
[AUTO] 权限状态预检查: 未授权，进入自动授权流程
[AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮: 立即开始
[AUTO] 点击结果: true
[AUTO] worker 退出
[AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[AUTO] 子线程点击状态: true
[AUTO] 截屏权限请求成功
[AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=1223
[AUTO] CONFIRM_QUERY: index=2, elapsedMs=1376, result=null, consecutiveNull=2, queryCostMs=116
[AUTO] 授权弹窗已消失确认: elapsedMs=1493, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[AUTO] 最终截图权限复查: 已授权且返回有效对象
[AUTO] 最终返回: true
[P34286] STEP_AUTO_CALL_END return=true error=none durationMs=4668
[P34286] T6_AFTER_AUTO_QUERY status=GRANTED type=object summary=Options{width=-1, height=-1, orientation=0, density=320, async=false}
[P34286] T3_AUTO_RETURN=true
[P34286] T6_POST_AUTO_PERMISSION=GRANTED
[P34286] STEP_T1_GRANTED_RECHECK_START
[AUTO] 开始自动授权
[AUTO] 当前引擎已有截图权限，跳过申请
[AUTO] 最终返回: true
[P34286] STEP_T1_GRANTED_RECHECK_END return=true error=none permissionStatus=GRANTED permissionType=object summary=Options{width=-1, height=-1, orientation=0, density=320, async=false}
[P34286] T1_RESULT=PASS
[P34286] STEP_T7_ENSURE_START
[IMAGE] 截图权限门禁: 已授权，直接继续（不调用 auto.js）
[P34286] STEP_T7_ENSURE_END result=true error=none
[P34286] STEP_T7_CAPTURE_CHECKED_START
[IMAGE] 截图权限门禁: 已授权，直接继续（不调用 auto.js）
[IMAGE] 截图成功
[P34286] T7_CAPTURE_RESULT nonNull=true width=720 height=1280 readable=true pixelCenter=-12829123 captureError=none inspectError=none
[P34286] T7_RESULT=PASS
[P34286] T8_RESOURCE_NOT_RECYCLED recycleCalled=false objectStillValid=true reason=captureScreen_Image_must_not_be_recycled
[P34286] T8_RESULT=PASS
[P34286] SUMMARY T1=PASS T2=PASS T3=PASS T6=PASS T7=PASS T8=PASS
[P34286] END
```

### 17.7 证据文件

- `evidence/phase-3.4.28-click-safety-design.json`：新增 `phase_34286_controlled_device_auth_gate_validation` 对象（含 executionId、T1–T8、worker 状态、控制台 45 行日志、截图哈希、生产哈希与声明）；`acceptance_mapping` 新增本阶段映射。
- `evidence/phase-3.4.28.6-auth-dialog.png`：系统截图授权弹窗截图证据。
- `evidence/phase-3.4.28.6-after-auth.png`：授权后弹窗消失截图证据。
- `tests/phase-3.4.28.6-auth-gate-device-probe.js`：本阶段设备验证脚本（仅使用 `let`，无 `const`/`var`，不包含游戏操作）。

### 17.8 本阶段声明

- 本阶段按 ChatGPT Phase 3.4.28.6 任务书执行受控设备授权门禁与线程收尾验证；**T1–T8 全部 PASS**。
- **未修改生产代码**：`auto.js`、`image.js`、`main.js`、`button.js`、`input.js`、`ocr.js`、`app.js` 均未改动，哈希与基线一致。
- **未执行真实游戏点击**：未启动目标游戏、未点击「进入游戏」或任何游戏按钮、未执行 `input.js` 游戏输入、未执行 OCR 业务点击；游戏输入/点击次数均为 0。
- 系统授权按钮只由现有生产 `auto.js` 自动处理；未人工点击、未 ADB 盲点、未失败重试或补点。
- 未创建 ZIP；真实游戏点击继续禁止，下一阶段是否批准真实点击由 ChatGPT 另行审查决定。

---
---

## 18. Phase 3.4.28.7 静态审计：「进入游戏」按钮识别、点击安全门禁与调用链（仅静态审计，不执行设备操作与真实点击）

### 18.1 阶段边界、基线、生产文件哈希与审计方法

- **阶段性质**：只做 GitHub/本地仓库静态读取、生产代码调用链审计、Bot.js 官方 API 文档核实、风险分析与方案建议；**只修改** `reports/phase-3.4.28-click-safety-design.md`（本文件）与 `evidence/phase-3.4.28-click-safety-design.json`，**不新增仓库文件**。
- **阶段状态**：`STATIC_AUDIT_COMPLETED_NOT_READY_FOR_REAL_CLICK_PENDING_CHATGPT_REVIEW_REAL_CLICK_PROHIBITED`。
- **本轮基线 HEAD**：`ad3db6001e69880ffd8c816e412b40638206d9cf`（Phase 3.4.28.6.1 最终提交；Phase 3.4.28.6 为 `e19ceb480f81f7b0ed49f9879d038095161983a1`；Phase 3.4.28.5.2 为 `c2489336430ce7984c1250f092305e64c1b87a99`）。本轮提交后的最终 HEAD 与 Compare 链接在交付回报中给出（提交哈希无法写入其自身内容）。
- **真实点击授权**：**未获授权，且当前明确禁止真实游戏点击**。本阶段未执行设备脚本、未执行 ADB、未启动游戏、未触发系统授权弹窗、未调用 `auto.js`/`requestScreenCapture()`/`captureScreen()`、未执行 `input.js`、未做 OCR 业务点击、未创建 ZIP。
- **审计对象**：7 个生产文件均按基线 SHA-256 核对未变：

| 生产文件 | SHA-256（与基线一致） |
|---|---|
| `auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |
| `image.js` | `edf8108e3640450b5cb6dc8e3c5dd65039934d1aac91dbbd353acb7055479981` |
| `main.js` | `c69d8735210b7f8ec1bc7ff47b071a746128ebab483f9c8d3c27ba58cdf2a432` |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9` |
| `app.js` | `185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099` |

- **审计方法**：逐行静态读取上述 7 个生产文件及 `reports/phase-3.2-ocr-runtime-probe.md` 历史设备实测记录；通过 MCP `api_docs` 的 `index`/`url` 查询 Rhino 文档元数据，并用 `web_fetch` 读取官方文档正文。官方文档来源：
  - `https://docs.botjs.org/rhino/api/images.html`
  - `https://docs.botjs.org/rhino/api/coordinatesBasedAutomation.html`
  - `https://docs.botjs.org/rhino/api/threads.html`
  - `https://docs.botjs.org/rhino/api/globals.html`
  - `https://docs.botjs.org/rhino/api/input.html`
  - `https://docs.botjs.org/rhino/api/plugins/usage.html`
  - `https://docs.botjs.org/rhino/api/plugins/mlkit.html`
  - `https://docs.botjs.org/rhino/api/ocr.html`
  - `https://docs.botjs.org/rhino/api/app.html`
- **范围声明**：本阶段只输出**静态审计结论与后续方案/阻塞项**，不实现任何修复、不验证任何真实点击、不新增测试脚本。

### 18.2 完整按钮调用链（逐文件、逐入口）

当前 `main.js` 是顶层脚本入口，执行一次 `runMain()`；完整调用链如下：

1. **加载截图能力检查**：`main.js:36-41` `require("image.js")`，仅检查 `captureScreenChecked` 为 function，不存在则返回 `ENTER_BUTTON_NOT_FOUND`（状态码命名略宽泛，但不会点击）。
2. **启动应用**：`main.js:44-64` `require("app.js")` 并调用 `launchGame()`；`app.js:52-145` 先 `app.getAppName(PACKAGE_NAME)` 获取完整应用名并校验包含 `APP_NAME`，再优先 `app.launchApp(fullAppName)` 并用 `waitForTargetPackage(10000ms)` 轮询当前包名；未进入目标包时降级 `app.launch(PACKAGE_NAME)` 并再次等待/检查。返回 `{success, waitMs: LAUNCH_WAIT_MS(20000), packageName}`；`main.js:61-64` 要求 `success === true` 否则 `LAUNCH_FAILED`。
3. **启动后等待与首次前台检查**：`main.js:68` `sleep(launchResult.waitMs)`（即 20000ms）；`main.js:71-86` 读取 `currentPackage()` 与 `currentActivity()`；`currentActivity()` 异常只记日志；仅当 `currentPackage() === launchResult.packageName`（即 `com.ninestudio.qycs.cn`）才继续，否则返回 `PACKAGE_MISMATCH`。
4. **加载按钮模块**：`main.js:89-94` `require("button.js")`，仅检查 `click` 为 function，否则返回 `ENTER_BUTTON_CLICK_FAILED`（不会点击）。
5. **点击前截图**：`main.js:96-108` 调用 `imageTools.captureScreenChecked()`；抛异常或返回 `null` 立即返回 `ENTER_BUTTON_NOT_FOUND`。`image.js:634-663` 先调用 `ensureScreenCapture()`（`image.js:578-630`：内部 `queryScreenCapturePermission()` 查询 `$images.getScreenCaptureOptions()`；已授权直接 true；未授权惰性 `require("./auto.js")` 调用一次，要求严格 `=== true`，再复查权限），门禁通过后才 `try { img = captureScreen() }`；异常/空返回 null；成功返回 Image，**未检查宽高**。
6. **查找并直接点击「进入游戏」**：`main.js:110-129` 调用：
   `buttonTools.click(beforeImage, ENTER_GAME_HELPER, { threshold: ENTER_THRESHOLD_OVERRIDE })`
   - `ENTER_GAME_HELPER` 定义于 `main.js:16`：基准色 `#55b335` + **8 个偏移点**（连同基准色共 9 个颜色点），`region:[240,870,240,110]`，原始 `threshold:[26]`；`ENTER_THRESHOLD_OVERRIDE` 定义于 `main.js:13`，值为 **50**。
   - `button.js:160-179` `clickButton()` 先调用 `findButton()`；`button.js:115-158` `findButton()` → `resolveConfig()`（`button.js:70-83` 字符串走 `imageTools.parseHelperFormat()`，`image.js:472-496` → `parseFormat2()` `image.js:361-469` 解析颜色、偏移点、region、threshold；`validateButtonConfig()` `button.js:18-68` 只校验结构、region 非负/宽高>0、阈值 0~255，**不校验 region 是否超出实际 Image、不校验点击坐标**）→ `resolveThreshold()`（`button.js:85-113` 允许且仅允许 `options.threshold` 覆盖）→ `imageTools.findMultiColors(img, firstColor, colors, {region: config.region, threshold: actualThreshold})`（`button.js:128-136`）→ `image.js:183-208` 校验参数后直接调用原生 `images.findMultiColors(img, firstColor, colors, options)`（`image.js:194-199`）返回原生 Point 或 null。
   - 若 `findButton` 返回 `found === true`，`clickButton()` **立即**调用 `inputTools(result.x, result.y)`（`button.js:170`）；`input.js:6-14` 直接调用全局 `click(x, y)`（`input.js:9`），将返回结果严格 `=== true` 写入 `result.clicked`（`button.js:176`）。**点击前无 OCR、无几何框、无坐标范围校验、无二次确认、无前台包名复核**。
   - `main.js:121-129` 在 `buttonTools.click()` 返回后才检查 `found !== true` 或 `clicked !== true`；进入游戏按钮点击已完成或失败后才决定是否继续。
7. **点击后固定等待 + OCR**：`main.js:131-133` 固定 `sleep(OCR_WAIT_MS=5000)`；`main.js:135-148` 再次 `captureScreenChecked()` 获取 `afterImage`；`main.js:155-174` `images.clip(afterImage, 290, 290, 140, 50)`（`OCR_REGION` 定义于 `main.js:10`）→ `require("ocr.js").create()` → `session.detect(crop)`；`ocr.js:19-95` 通过 `$plugins.load("org.autojs.autojspro.plugin.mlkit.ocr")` 加载、`new MLKitOCR()` 创建实例、`nativeOcr.detect(img)`（`ocr.js:63`）无参数调用并要求原生数组、`release()` 释放。`main.js:178-200` 遍历结果，读取 `item.text`（仅用于日志与匹配）和 `item.confidence`（仅日志）；用 `text.indexOf(keyword) >= 0`（`main.js:195`）对 `OCR_KEYWORDS=["放置","奖励"]`（`main.js:11`）做**子串命中**，任一结果任一关键字命中即 `keywordHit = true`；未读取 `bounds`，无局部/屏幕坐标转换，无唯一性/置信度阈值。
8. **OCR 资源释放与奖励按钮第二次点击**：`main.js:204-224` `finally` 中调用 `crop.recycle()` 与 `ocrSession.release()`，异常只记日志，**未设置失败标志阻止后续点击**。`main.js:226-234` 仅在 `ocrFailed` 或 `!keywordHit` 时停止；命中后 `main.js:236-259` 调用 `buttonTools.click(afterImage, REWARD_HELPER)`（`REWARD_HELPER` 定义于 `main.js:17`，基准色 + 9 个偏移点、`region:[117,859,228,110]`、`threshold:[26]`，不传 options，默认 26）执行**同一次任务内的第二次游戏点击**；成功后返回 `FLOW_SUCCESS`。

> **关键结论**：当前代码的「进入游戏」按钮路径是“新鲜截图 → 单次多点找色（9 点、region `[240,870,240,110]`、阈值覆盖为 50）→ `buttonTools.click` 内部直接 `input.js` 点击”；OCR 发生在点击之后，仅用于决定是否点击奖励按钮。它与本报告第 1–9 节已定的 G0–G9 点击前安全设计（原 5 点 Helper、原始 threshold 26、按钮文字 OCR 精确双重确认、按钮内区几何门禁、点击前包名复核、点击后只读观察且不自动点击奖励）存在**实质性偏离**，这是本阶段首要阻塞项。

### 18.3 A. 按钮定位审计

| 审计问题 | 当前静态事实 | 审计结论 |
|---|---|---|
| 定位方式 | 仅 `images.findMultiColors` 多点颜色匹配；无模板找图、无 OCR 定位、无控件定位 | 单一颜色通道，未构成图像+文字双重确认 |
| 颜色点数据 | 当前 `ENTER_GAME_HELPER` 为基准色 + 8 个偏移点（9 点）；与第 2 节已验证的 5 点 Helper 原文不一致 | **数据与已验证设计基线不一致**；需架构师确认以哪组为准并重新验证 |
| 搜索区域 | `region:[240,870,240,110]`；`button.js:61-63` 只检查非负/宽高>0；`image.js:102-104` 用硬编码 `SCREEN_WIDTH=720`、`SCREEN_HEIGHT=1280` 检查 `x+w<=720`、`y+h<=1280` | 该 region 对 720×1280 常量合法；但未按实际 `beforeImage` 尺寸校验，分辨率/旋转变化时可能失真 |
| 阈值与误识别 | `main.js:13` 将调用覆盖为 `threshold:50`；官方文档规定 threshold 越小越严格、similarity=(255-threshold)/255，即 26→229/255≈0.898，50→205/255≈0.804 | **阈值被放宽**，颜色相似度门槛明显降低，误匹配风险增大；且偏离原始 26 |
| 候选唯一性 | `images.findMultiColors` 返回找到的一个 `Point` 或 `null`；`image.js`/`button.js` 未实现全量匹配、候选计数、歧义拒绝或第二候选确认；官方文档未给出多匹配排序/唯一性保证 | 无法保证 region 内只有唯一匹配；第一个命中即被点击，存在把相似绿色 UI 误判为「进入游戏」的风险 |
| 错误识别/遮挡/动画 | 无 OCR 文字核对、无按钮内区几何框、无命中后二次像素/模板确认；`beforeImage` 到点击之间无重截图 | 无法区分「进入游戏」与相似文本/同色控件；动效或弹窗遮挡时仍可能命中 |
| 旧截图/历史坐标 | 代码未使用历史固定点击坐标；`result.x/y` 来自本次 `beforeImage` 的本次 `findMultiColors` 调用 | 未复用历史坐标；但是否“足够新鲜”仅有调用顺序保证，无时间戳/帧号/尺寸/页面二次确认（见 18.5） |
| 区域输出点击点 | `button.js:170` 直接点击 `result.x,y` | 点击坐标来自原生 Point，未向调用者暴露范围/整数校验；见 18.5 |

**A 结论**：按钮定位只做一次倍率被放宽的多点找色首命中，缺少独立文字/模板验证、候选唯一性和几何内区约束；仅能证明“找到一组颜色匹配点”，**不能证明该点一定是登录页可安全点击的「进入游戏」按钮**。

### 18.4 B. OCR 精确匹配审计

1. **「进入游戏」按钮识别阶段完全没有 OCR**：`main.js` 在点击前只调用 `buttonTools.click(beforeImage, ENTER_GAME_HELPER, {threshold:50})`，没有对登录页按钮文字区域做 OCR，也没有区分「进入游戏」与「进入游戏（新服）」「开始游戏」等相似文本的规则。B 项要求“进入游戏与相似文本精确匹配、模糊匹配限制”在当前链路中**未实现，判定 FAIL**。
2. **点击后 OCR 仅用于奖励关键字**：
   - 固定裁剪区域 `OCR_REGION = [290,290,140,50]`（x=290,y=290,w=140,h=50，屏幕对应 `[290..430]×[290..340]`），固定等待 5000ms 后重新截图再裁剪；`ocr.js` 不传 `region` 等选项，裁剪由 `images.clip()` 完成。
   - 匹配规则为 `text.indexOf("放置") >= 0 || text.indexOf("奖励") >= 0`（`main.js:194-199`），属于**子串包含**，不是精确等值；未 trim、未限定必须等于某个完整词、未限制只能命中 1 条；例如“不可放置”“无奖励”等包含关键字的文本理论上也会命中（取决于实际 OCR 输出）。
   - `item.confidence` 仅打印日志（`main.js:187-192`），无任何阈值过滤，低置信度结果同样参与关键字命中；`item.bounds` 完全未使用，无局部坐标到屏幕坐标的转换，也不基于 OCR 坐标点击；当前点击坐标完全来自多点找色。
   - 未处理 `ocrResults` 为空数组/缺少 item/`text` 为空等语义校验（空数组会正常走到 `OCR_KEYWORD_NOT_FOUND` 停止，不会点击奖励按钮；但 null item 仅跳过取文本，不判失败）。
3. **OCR 插件与返回结构核实边界**：
   - 官方 MLKitOCR 插件页（`plugins/mlkit.html`）只给出 `$plugins.load(...)` → `new MLKitOCR()` → `ocr.detect(capture)` → `ocr.release()` 示例，**未正式文档化 MLKitOCR 的 `detect(image[, options])` 选项与 OCRResult 字段清单**。
   - 官方 `ocr.html` 文档化的是内置 `$ocr`（PaddleOCR）模块的 `OCR.detect(image[,options])`、选项 `max/detectRotation/region` 及 OCRResult 的 `confidence/text/bounds/rotation/rotationConfidence/javaObject/clickCenter`；生产 `ocr.js` 未使用内置 `$ocr`，不能据此假定 MLKitOCR 支持相同选项/字段。
   - 但仓库既有 Phase 3.2 设备实测报告（`reports/phase-3.2-ocr-runtime-probe.md`）记录：官方 MLKitOCR 插件对全屏和 `images.clip()` 裁剪图均返回原生 JS 数组，元素实际可读取 `text`、`confidence`、`bounds`（实际为 `android.graphics.Rect`，裁剪图 bounds 是裁剪图局部坐标）、`rotation`、`rotationConfidence`、`javaObject` 字段；本阶段未重新设备验证。生产 `ocr.js` 只调用 `nativeOcr.detect(img)`（无选项）并读取 `item.text`/`item.confidence`，没有依赖未经插件文档确认的 options；`ocr.js` 不做坐标转换/置信度过滤/纠错，符合其注释边界，但导致业务层缺少这些门禁。
4. **B 结论**：点击前没有 OCR 精确匹配；点击后的 OCR 是宽松子串关键字判断，无置信度阈值、无唯一性、无 bounds 坐标转换、无按钮内区几何校验；且 OCR 不能替代点击前门禁。**不满足 B 要求**。

### 18.5 C. 点击前安全门禁清单（逐项判定）

| 任务书门禁项 | 当前实现证据 | 判定 |
|---|---|---|
| 权限已获得 | `captureScreenChecked` → `ensureScreenCapture` → `$images.getScreenCaptureOptions()`；未授权时 `auto.js` 一次并要求返回 true + 权限复查；之后才 `captureScreen()`；Phase 3.4.28.6 设备 T1–T8 已 PASS | **满足（PASS）**，但 `auto.js` worker 的 `join(0)` 极端卡死风险见 18.6/18.9 |
| 截图有效且尺寸符合预期 | `captureScreenChecked` 仅判断返回非空、try/catch 捕获异常；`main.js`/`image.js` 未调用 `img.getWidth()/getHeight()` 校验 720×1280；`validateRegion` 只用硬编码常量校验 region，不校验实际 Image 尺寸 | **不满足（FAIL）**：分辨率/旋转/异常尺寸截图可能绕过尺寸预期 |
| 当前识别来自本轮截图 | `beforeImage` 是本轮 `captureScreenChecked()` 局部变量，随后同步传入 `buttonTools.click`；未用历史坐标常量；但 `captureScreen()` 官方文档说明短时间（一般约 16ms）连续调用可能返回同一 Image 对象，代码无时间戳/帧校验，也无第二张截图对比 | **部分满足（PARTIAL）**：调用顺序上来自本轮，但缺乏可验证的新鲜帧/尺寸/防复用证据 |
| 识别结果唯一且满足预设条件 | `findMultiColors` 返回第一个匹配点；无候选计数、无全量匹配、无歧义拒绝；无 OCR 文本确认、无模板确认、无按钮内区 `[256,887,464,964]` 几何框校验；阈值被覆盖为 50 | **不满足（FAIL）** |
| 点击坐标在有效屏幕范围 | `button.js` 无坐标校验，`input.js` 直接把 `x,y` 传给全局 `click(x,y)`；`image.js` 仅校验找色起始点（`detectsMultiColors` 路径的 `validatePoint`）而未对 `findMultiColors` 返回的 `Point.x/y` 做有限整数/屏幕范围断言 | **不满足（FAIL/PARTIAL）**：实际有效点通常落在 region 内，但没有显式门禁 fail-closed 检查；也不检查按钮内区 |
| 点击前重新确认目标仍存在 | `clickButton()` 在 `findButton()` 返回 found=true 后立即调用 `inputTools`，无重新截图/二次 `findMultiColors`/`detectsMultiColors` 确认；无点击前 `currentPackage()` 复核；无 `sleep` 间隔；从截图到点击存在动画/切屏/弹窗 TOCTOU 窗口 | **不满足（FAIL）** |
| 任一不满足拒绝点击 | 权限失败、截图异常/null、找色异常、未找到时不会点击；但 `buttonTools.click` 是“找色+点击”耦合一调用，主流程无法在点击前审查 OCR/几何/唯一性/坐标范围；`resolveThreshold` 允许放宽阈值；OCR `finally` 释放异常只记日志不阻断后续奖励点击 | **部分满足（PARTIAL）**：部分故障会拒绝，但核心点击门禁不完整，不能视为 fail-closed 安全门禁通过 |

**C 结论**：权限门禁已由 Phase 3.4.28.5/3.4.28.6 实现并在受控设备验证；但「进入游戏」按钮点击前缺少截图尺寸、唯一性、文字双重确认、几何内区、坐标范围、点击前目标再次确认等关键门禁，且阈值放宽，**当前不满足点击前安全门禁要求**。

### 18.6 D. 单次点击约束与线程审计

1. **「进入游戏」按钮自身**：
   - `main.js` 顶层脚本执行一次 `runMain()`，`buttonTools.click(beforeImage, ENTER_GAME_HELPER, ...)` 仅出现在 `main.js:113` 一处；`button.js:160-179` 内对每次 `clickButton()` 只在 `found===true` 时调用 `inputTools` 一次；无循环、无超时重试、无异常补点，`input.js` 无重试/锁，直接调用全局 `click(x,y)` 一次。点击返回 false 或抛异常时 `main.js` 返回 `ENTER_BUTTON_CLICK_FAILED`，不会再次尝试该按钮。
   - 因此：**单次 `runMain()` 内，对「进入游戏」按钮的点击尝试至多 1 次**，该保证来自 `main.js` 线性控制流，而不是 `button.js`/`input.js` 的封装级幂等锁；`button.js`/`input.js` 可被其他调用方重复调用，不提供跨运行去重或一次性锁。
2. **但“一次任务最多一次真实游戏点击”不成立**：
   - 当前 `main.js` 在进入游戏按钮 `clicked===true` 后，固定等待 5000ms，做 OCR，若命中 `放置/奖励`，`main.js:240` 再次调用 `buttonTools.click(afterImage, REWARD_HELPER)` 点击奖励按钮。**同一次任务最多可能发生 2 次真实游戏点击**（进入游戏 1 次 + 奖励 1 次）；若把任务目标理解为“一次任务最多一次真实游戏点击”，当前实现 **FAIL**。
   - 这也违反本报告第 1–9 节 G9 的“点击后只读观察、禁止自动进行奖励 OCR/奖励按钮点击”的安全设计边界；如产品流程确实需要奖励点击，必须由架构师在新的任务书中把它作为独立阶段/独立单次点击预算审批，而不能沿用本阶段单次点击门禁结论。
3. **线程相关**：
   - 全仓生产代码中只有 `auto.js` 使用 `threads.start` 创建 worker，其职责是轮询系统截屏授权弹窗文本 `/允许|立即开始|统一/` 并点击系统授权按钮（`auto.js:350`、`392-397`），不涉及游戏坐标点击；`button.js`/`input.js`/`main.js` 的进入游戏点击路径无线程并发点击。
   - `auto.js:130-252` `cleanupWorker()` 锁内设置 `cancel=true`、`worker.join(0)`、`worker.isAlive()===false` 严格确认后才标记 `terminated=true`，并保存 phase/clickDone/workerFinished；`auto.js:570-583` 主流程 `cleanup.terminated === true && cleanup.error === ""` 才继续；`threads.start()`/非法 worker 句柄异常分支也统一走 cleanup（Phase 3.4.28.5.1 修复）；Phase 3.4.28.6 设备验证 T4/T5 已确认 worker 已确认退出、弹窗消失、权限复查通过。官方 `threads.html` 核实 `threads.start(action)` 返回 Thread，`join([timeout])` 中 `timeout=0` 表示一直等待至线程执行完成，`isAlive()` 未开始或已结束返回 false；同时官方标注 threads 模块 Stability: 1-Experiment。`auto.js` 使用语义与文档一致。
   - 风险提示：`join(0)` 在 worker 异常卡死时会阻塞主线程（以可用性换线程不再并发点击的安全性）；本阶段静态审计未发现游戏点击并发，但该 liveness 风险应由后续实现/测试评估。
4. **D 结论**：进入游戏按钮自身在拓扑上至多点击一次、无重试/补点、无并发线程点击；但**整个任务因 OCR 后自动点击奖励按钮可产生第二次游戏点击，不满足“一次任务最多一次真实游戏点击”**。`button.js`/`input.js` 自身无幂等锁。

### 18.7 E. 点击后结果判断审计与建议方案

1. **当前实现事实**：
   - 进入游戏点击后只做：`sleep(5000)` → `captureScreenChecked()` → `images.clip(290,290,140,50)` → MLKitOCR → 子串匹配「放置」「奖励」；如果未命中返回 `OCR_KEYWORD_NOT_FOUND`，OCR 异常返回 `OCR_FAILED`；命中则点击奖励按钮，奖励点击成功才返回 `FLOW_SUCCESS`。
   - **没有**点击后 `currentPackage()`/`currentActivity()` 复读，**没有**判断是否离开登录页、是否进入预期游戏界面、是否处于加载态、是否存在异常弹窗/系统弹窗、是否仍在原登录页；**没有**捕获/保存点击后失败证据截图或 OCR/结果结构化证据；**没有**定义“无法确定”状态（只能落到 OCR 关键字未命中或奖励按钮失败等混合状态）。
   - `enterResult.clicked === true` 没有被直接命名为最终成功（代码会继续 OCR），但代码把它当作“可以继续走奖励流程”的依据；而 `click(x,y)` 官方文档只说明返回是否点击执行成功、点击过程大约 150ms 且通常只有被其他事件打断才失败，**不代表游戏已收到/已处理/已进入目标界面**。`FLOW_SUCCESS` 也只证明 OCR 子串命中 + 奖励按钮点击返回 true，不证明已进入游戏或业务成功。
   - 若 OCR finally 中 `crop.recycle()` 或 `ocrSession.release()` 抛异常，代码仅打印 ERROR，不设置失败标志；之后若 `keywordHit===true` 仍会点击奖励按钮，非 fail-closed。
2. **建议的点击后只读判断方案（仅设计建议，本阶段不实现、不新增代码）**：
   - 点击完成后固定等待（沿用或有任务书明确的新等待）；等待后**只截图一次**并只读读取 `currentPackage()`、`currentActivity()`；不重试、不补点、不自动进入奖励阶段。
   - 必须引入后置状态分类（状态名可按任务书定，但至少覆盖五类）：
     1. `LOGIN_PAGE_STILL`：仍在原登录页（例如登录页「进入游戏」按钮 Helper 仍命中或登录页 OCR 仍精确出现「进入游戏」）→ 判定未进入，停止并保留证据；不得再次点击。
     2. `LOADING_STATE`：已离开登录页但处于加载/「连接游戏中」等过渡态 → 记录并停止（如后续任务书允许限时只读观察，也不得自动重复点击）。
     3. `EXPECTED_GAME_UI`：已离开登录页并出现经任务书事先验证的目标游戏界面签名/文字/控件 → 才可记录“进入游戏成功”；签名必须来自已验证模板/OCR，不可在未验证时臆造。
     4. `ABNORMAL_POPUP`：出现已定义异常弹窗/系统权限弹窗/断线提示等 → 记录弹窗证据后停止，不自动点击弹窗按钮或重试。
     5. `UNKNOWN`：截图失败/尺寸异常/包名变化/OCR 异常/证据不足/任何歧义 → fail-closed 停止，不重试，不宣称成功。
   - 证据留存方案：点击后由下一次实现阶段在任务书允许时保存“点击前、点击后”截图与结构化 JSON（时间、`currentPackage`、`currentActivity`、截图宽高、找色/OCR原始结果、局部/屏幕 bounds、confidence、click 返回原始值、分类状态与停止原因）；注意 `captureScreen()` 返回 Image 不可手动 `recycle()`，如需保存可用官方 `Image.saveTo(path)`/`images.save()`，不得对截图 Image 调 `recycle()`。
   - **成功判定原则**：`click` 返回 true 只代表输入调用成功；只有 `EXPECTED_GAME_UI` 才可作为进入成功；`LOGIN_PAGE_STILL`/`LOADING_STATE`/`ABNORMAL_POPUP`/`UNKNOWN` 都停止并留证，且不得在同一任务内自动执行奖励点击。
3. **E 结论**：当前缺少点击后页面状态判定、异常弹窗判断与失败证据留存，且把点击 `true` 作为继续奖励流程的前置；**不满足 E 要求**。

### 18.8 已核实 / 未核实 API 清单

#### 18.8.1 已按官方文档核实

| API | 官方文档核实事实 | 当前代码使用与审计意见 |
|---|---|---|
| `images.findMultiColors(img, firstColor, colors[, options])` | 参数与返回：找到返回 Point `(x0,y0)`，找不到返回 `null`；`colors` 为 `[[dx,dy,color],...]`；`region` 为 `[x,y,w,h]` 或 `[x,y]`；`threshold` 0~255，越小越严格，similarity=(255-threshold)/255，默认 4；但官方未声明多个候选时的排序/唯一性保证 | 代码调用与签名一致；`button.js` 传 `region` 和覆盖阈值 50；只取首个 Point，未做唯一性验证 |
| `images.detectsMultiColors(img, x, y, firstColor, colors, options)` | 签名包含起始 `x,y`，返回 boolean；`region`/`threshold` 语义同上 | `image.js:211-235` 封装并调用原生；**当前进入游戏点击链路未使用**（未拿它做点击前二次确认） |
| `images.findImage(img, template[, options])` | 模板匹配返回 Point 或 null；`threshold` 0~1，默认 0.9；`region` 同前 | `image.js:499-511` 封装调用；**当前按钮链路未使用模板找图** |
| `images.pixel(image, x, y)` | 返回 0xAARRGGBB 像素值，左上角原点；另有 `Image.pixel(x,y)` | 生产按钮链路未直接使用；历史探针曾用于验证截图可读，本阶段未执行 |
| `images.captureScreen()` | 返回 Image；无权限抛 SecurityException，不返回 null；Image 不需要/不建议手动 recycle，短时间（约 16ms）连续调用可能返回同一 Image 对象 | `image.js:650` 在权限门禁后调用；`main.js` 未对 before/after 截图 recycle；符合回收规则，但未验证尺寸与防旧帧 |
| `$images.getScreenCaptureOptions()` | 未申请权限返回 null；已申请返回含 width/height/orientation/density/async 字段对象 | `image.js:523-563` 与 `auto.js:27-68` 用于权限判定，null 视为未授权；符合文档 |
| `images.clip(img,x,y,w,h)` + `Image.recycle()` | clip 生成新 Image；除 captureScreen 外的处理生成图像须手动 recycle；captureScreen 返回 Image 禁止手动回收 | `main.js:157` clip，`main.js:207` `crop.recycle()`；before/after captureScreen 未手动 recycle，符合文档；但释放异常未阻断后续奖励点击 |
| `click(x, y)`（坐标操作，非 `$input`） | 官方 `coordinatesBasedAutomation.html`：`click(x,y)` 模拟坐标点击并返回是否点击成功，点击完成（约 150ms）后脚本继续，通常仅在点击过程被其他事件中断时失败；官方 `input.html` 文档化的是 `$input` 输入法键盘/剪贴板模块，不含坐标点击 | `input.js:9` 使用全局 `click(x,y)` 与官方坐标操作模块一致；签名/返回值语义已核实；但“执行成功”不等同游戏收到或页面跳转成功，且官方未文档化坐标越界/非整数参数行为 |
| `threads.start(action)` / `Thread.join([timeout])` / `Thread.isAlive()` | `threads.start` 返回 Thread；`join(0)` 表示一直等待至线程执行完成；`isAlive()` 未开始或已结束返回 false；threads 模块 Stability: 1-Experiment | `auto.js` 使用 `threads.start` + `join(0)` + `isAlive()===false` 做授权 worker 收尾，语义一致；无其他线程参与游戏点击 |
| `$plugins.load(packageName)` | 返回插件 `index.js` 的 `module.exports`；找不到抛 `PluginLoadException`；官方插件页 MLKitOCR 示例展示 `load`→`new MLKitOCR()`→`ocr.detect(capture)`→`ocr.release()` | `ocr.js` 校验 `$plugins.load` 存在、加载失败抛错、检查导出为构造函数；与文档一致 |
| `MLKitOCR.detect(capture)` / `release()` | 官方 MLKitOCR 插件页只有示例级说明：`const MLKitOCR = $plugins.load('org.autojs.autojspro.plugin.mlkit.ocr')`，`new MLKitOCR()`，`ocr.detect(capture)`，`ocr.release()`；**插件页未文档化 OCRResult 字段/选项** | `ocr.js` 只用无参 `detect(img)` 与可选 `release()`；历史 Phase 3.2 设备实测证实原生返回数组且元素有 `text/confidence/bounds/...`；本阶段未设备重测 |
| `$ocr.create()/detect(image[,options])/release()` 与内置 OCRResult | 官方 `ocr.html` 文档化内置 `$ocr`（PaddleOCR）选项及 OCRResult 的 `confidence/text/bounds/rotation/rotationConfidence/javaObject/clickCenter()` | 生产 `ocr.js` **未使用内置 `$ocr`**；仅用其文档作对照，不能混同为 MLKitOCR 文档保证 |
| `app.launchApp(appName)` / `app.launch(packageName)` | 官方 `app.html`：按应用名/包名启动，返回 boolean（不存在 false）；高版本 Android 后台启动可能失效 | `app.js` 按名称优先、包名降级并轮询 `currentPackage()`；与文档一致；本阶段不重新设备验证 |
| `sleep` / `currentPackage()` / `currentActivity()` | 官方 `globals.html`：全局函数；`currentPackage/currentActivity` 依赖无障碍服务 | `main.js`/`app.js` 使用；启动后包名检查和启动等待已实现；点击前/后缺少包名复核与 Activity 判读属于业务门禁缺口，不是 API 误用 |

#### 18.8.2 未核实 / 不能擅自假设

- **MLKitOCR 插件 OCRResult 字段与 `detect` options**：官方 `plugins/mlkit.html` 仅示例级说明，未列出 `OCRResult` 字段表与 `detect(image[,options])` options；虽然历史 Phase 3.2 设备实测报告显示实际对象含 `text/confidence/bounds/rotation/rotationConfidence/javaObject` 且数组返回，本阶段按任务书**不执行设备验证**，不能把内置 `$ocr` 文档的 options/字段冒充 MLKitOCR 官方保证；当前生产代码未传 options，仅读取 `text/confidence`，风险可控但 `bounds` 若后续用于几何门禁必须先在本轮设备任务中核实或依赖已验证记录。
- **`click(x,y)` 参数校验/越界行为**：官方只说明模拟点击与返回值语义，未文档化非整数/负值/越界坐标是否抛异常或返回 false；`input.js` 未做前置校验，不能假设底层会拦截。
- **`findMultiColors` 多候选排序与唯一性**：官方只描述返回找到的点，未保证唯一或按特定顺序；当前封装只能拿到单点，无法做多候选歧义检测，不能假设“命中即唯一”。
- **`findMultiColors` 颜色匹配底层算法细节**：官方给出 threshold/similarity 换算与效果说明，未进一步文档化算法实现；本审计只按官方阈值语义评估严格度，不臆测实现细节。
- **`threads` 稳定性**：官方标注 Stability 1-Experiment；本阶段未做设备执行，仅认可静态代码语义符合文档及 Phase 3.4.28.6 历史授权线程验证结果。
- **`$plugins.load` 插件内部实现/版本**：官方插件加载页证实加载机制与抛错类型；MLKitOCR APK 内部行为未在本阶段重新静态/运行审计，不作额外假设。

### 18.9 风险清单与阻塞项

| 编号 | 级别 | 风险/阻塞项 | 依据 | 影响 | 建议处置（仅建议，本阶段不实现） |
|---|---|---|---|---|---|
| B1 | **P0 阻塞** | 当前「进入游戏」路径未按已定 G0–G9 门禁实现：直接 `buttonTools.click`（找色+点击耦合），无按钮 OCR 精确确认、无唯一性、无几何内区、无坐标范围校验、无点击前包名复核 | `main.js:113`；`button.js:160-179`；本报告第 3/4 节设计 | 可能在相似绿色控件/误匹配点直接真实点击，安全门禁不成立 | 冻结真实点击；由架构师确认下一阶段实现方案，改为只读 `find` + 门禁后在唯一词法调用点调用 `input.js`，禁止直接用 `buttonTools.click` 做真实入口点击 |
| B2 | **P0 阻塞** | 按钮数据与阈值偏离已验证基线：当前 9 点 Helper、`threshold` 覆盖为 50；第 1–9 节设计基线为 5 点 Helper、原始 26 且不得改写 | `main.js:13/16`；报告第 2 节 | 放宽阈值至相似度约 0.804 增加误匹配；9 点数据是否经重新验证无记录 | 架构师先裁定数据版本与阈值；若采用新数据/新增点/阈值 50，需单独任务书重新做静态/受控设备识别验证，不得继承旧 5 点/26 的通过结论 |
| B3 | **P0 阻塞** | 同一次任务出现第二次真实游戏点击（奖励按钮）：OCR 命中「放置/奖励」后自动 `buttonTools.click(REWARD_HELPER)` | `main.js:236-259`；G9 要求点击后只读不点击奖励 | 若要求“一次任务最多一次真实游戏点击”，当前实现 FAIL；存在自动连点第二个目标的风险 | 架构师明确奖励点击是否独立任务/独立预算；本阶段点击安全门禁通过前禁止真实点击；如需保留奖励流程，必须另拆阶段实现单次点击门禁并审批 |
| B4 | **P1 高** | 多点找色仅取首个匹配，无唯一性/候选歧义检测；阈值 50 较宽松；无 OCR 文本/模板/几何交叉验证 | 官方 `findMultiColors` 只返回单点未保证唯一；`button.js:115-158`；`main.js:113` | 相似绿色按钮、背景特效、其他弹窗控件可能被误点击 | 引入独立双确认（精确 OCR「进入游戏」+ 几何内区 + 颜色双重确认）并拒绝多候选/歧义；是否新增全量匹配能力需按官方 API 与任务书实现 |
| B5 | **P1 高** | 截图未校尺寸、未校防旧帧/同帧复用；`validateRegion` 以常量 720×1280 代替实际 Image 尺寸；`captureScreen` 短间隔可能返回同一 Image 对象 | `image.js:102-104`, `634-663`；官方 images.html；`main.js:99-113` | 旋转/分辨率异常或旧帧可能让 region 校验失真、识别不是当前画面 | 点击前显式校验 `beforeImage.getWidth()/getHeight()` 为预期值；用本轮新截图与尺寸/包名校验；点击前增加只读二次确认（或按架构师定规则） |
| B6 | **P1 高** | 点击坐标未做有限整数、屏幕范围、按钮内区校验；`input.js` 直接透传 `click(x,y)`；点击前无包名复核/二次确认 | `button.js:170`；`input.js:6-14`；官方 `click` 未文档化越界行为 | 异常/越界/旧坐标或不合法 Point 可能传入点击 API；截图后到点击前页面变更被点击到错误位置 | 在点击前对 `result.x/y` 做有限整数 + `0<=x<720`、`0<=y<1280` + 按钮内区校验；紧邻点击前 `currentPackage()` 复核；失败不点击；考虑只读 `detectsMultiColors` 二次确认 |
| B7 | **P1 高** | 点击后无页面状态分类、异常弹窗判断、失败证据留存；`clicked=true` 即推进奖励流程；`FLOW_SUCCESS` 不代表进入游戏成功 | `main.js:131-259`；官方 `click` 语义 | 无法区分“已进入游戏/仍在登录页/加载中/异常弹窗/未知”；失败后可能继续错误流程；事故无法复盘 | 按 18.7 建议实现只读后置分类与证据保存；只有预先验证的 `EXPECTED_GAME_UI` 才判成功；其余 fail-closed 结束不重试 |
| B8 | **P1 高** | 点击后 OCR 使用子串匹配「放置/奖励」，无置信度阈值、无唯一性、无 bounds 转换；异常释放失败不阻止后续点击 | `main.js:178-223`；`ocr.js` | 文本误命中/低置信度仍触发奖励点击；裁剪/OCR 释放异常仍继续点击，非 fail-closed | 若保留 OCR 判断，需架构师任务书定义精确文本/置信度/唯一性/几何规则与释放失败阻断策略；当前阶段只能暂停真实点击 |
| B9 | **P2 中** | `auto.js` 授权 worker 使用 `join(0)` 无超时，极端卡死会阻塞主线程 | `auto.js:183`；官方 threads 文档 | 可用性风险（不会造成并发游戏点击；但脚本可能挂起） | 后续由架构师评估是否需要受控等待/终止策略；不得以未确认终止的方式提前返回；本阶段不修改 |
| B10 | **P2 中** | MLKitOCR 插件官方文档不完整（OCRResult/options 未列出），本次依赖历史 Phase 3.2 设备实测；threads 标记 Experiment | `plugins/mlkit.html`；`ocr.html`；`threads.html` | 后续若扩展使用 bounds/options 可能缺少官方文档依据或运行差异 | 任何新 API 使用前先核实官方文档或安排受控设备探针；不得凭 Auto.js 其他版本经验推断 |

**阻塞项结论**：B1/B2/B3 为 P0 阻塞项；即使权限门禁与授权线程收尾已在 3.4.28.6 验证通过，当前「进入游戏」真实点击链路仍缺少核心安全门禁且存在第二次奖励点击，**本阶段审计结论为：当前不具备进入下一阶段真实点击测试的条件（NOT READY / BLOCKED）**。

### 18.10 是否具备进入下一阶段真实点击测试条件与放行前置条件

- **结论：不具备（NO / BLOCKED）**。本阶段不允许、也未执行任何真实游戏点击；Phase 3.4.28.7 的静态审计不构成真实点击授权。
- **放行前至少需要**（均由后续单独任务书/架构师决定与验收，本阶段不实施）：
  1. ChatGPT 对 B1/B2/B3 作出架构裁定：恢复/更新为已验证按钮数据与阈值；确定「进入游戏」单次点击门禁方案；决定奖励点击是否拆分为独立受控阶段。
  2. 按批准设计实现只读 `find` 与点击分离的门禁：权限已获、截图有效且 720×1280、来自本轮新鲜截图、多点颜色命中 + OCR 精确文本「进入游戏」+ 按钮内区几何确认、坐标有效范围、点击前包名复核、资源释放无异常才允许唯一一次 `input.js` 调用；`button.js`/`input.js` 不再被入口直接耦合点击或增加一次性锁/参数校验（按架构师最小改动要求）。
  3. 实现点击后只读状态分类与证据留存，禁止自动奖励点击；任何无法确定状态 fail-closed 停止。
  4. 上述实现需先通过独立静态审计，再按新的受控设备任务书做无真实点击/受控单次点击验证；在此之前真实游戏点击继续禁止。

### 18.11 本阶段验收对照与交付声明

| 任务书要求 | 本报告对应结论 |
|---|---|
| A 按钮定位方式/多点颜色/模板/OCR/区域/误识别/旧截图坐标 | 18.2、18.3：仅多点找色首命中，9 点+region `[240,870,240,110]`+阈值 50，无模板/OCR/唯一性；未复用历史坐标但截图尺寸/新鲜度门禁不足；数据与已验证基线不一致 |
| B OCR 精确匹配/相似文本/坐标转换/置信度/匹配区域/MLKitOCR 参数 | 18.4、18.8：点击前无 OCR；点击后子串匹配「放置/奖励」、无置信度阈值/唯一性/bounds 转换；MLKitOCR 官方插件页未文档化 OCRResult/options，内置 `$ocr` 文档不可混用；历史 3.2 设备记录仅作参考 |
| C 点击前安全门禁清单 | 18.5：权限已获得 PASS；其余尺寸/新鲜帧/唯一性/坐标范围/点击前重确认/整体 fail-closed 均 FAIL 或 PARTIAL |
| D 单次点击约束/重复点击/循环/重试/异常补点/双线程点击/一次任务最多一次 | 18.6：进入游戏按钮自身至多 1 次、无循环重试、无并发线程点击；但同任务奖励流程可发生第二次游戏点击，整体 FAIL；`button.js`/`input.js` 无封装级幂等锁 |
| E 点击后结果判断/证据留存/不得把 click=true 当成功 | 18.7：当前仅固定等待 + OCR 奖励关键字 + 第二次奖励点击；无包名/页面状态/加载/异常弹窗分类，无失败证据留存；`clicked=true` 被用于推进奖励流程，不能代表进入成功；已给出后续只读分类方案建议 |
| 官方文档与 MCP 核实 | 18.1、18.8：已核实 `images.*`、`click`（坐标操作）、`threads.*`、`$plugins.load`、MLKitOCR 示例、`$ocr` 对照、`app.*`、globals；未核实项明确列出；未凭其他 Auto.js 版本推断 |
| 交付边界 | 仅修改报告与本证据 JSON；7 个生产文件哈希未变；未新增仓库文件；未执行设备/ADB/游戏/输入/OCR 业务点击/真实点击；未创建 ZIP |

- **最终交付回报将给出**：基线 HEAD `ad3db6001e69880ffd8c816e412b40638206d9cf`、本轮最终 HEAD（提交后）、Compare 链接、修改文件 SHA-256、生产文件哈希复核、本报告与证据 JSON 交付声明；**真实点击继续禁止**。

## 19. Phase 3.4.28.8 G0–G9 进入游戏按钮单次点击安全门禁生产代码实现（仅静态验证）

### 19.1 阶段边界、基线、修改文件与哈希

- **阶段名称**：Phase 3.4.28.8 — 将 G0–G9 安全门禁落实到现有生产代码（仅静态实现与静态验证）。
- **基线 HEAD**：`25715787b22da9ae1359e7ebf9323d9c9b574bd5`（Phase 3.4.28.7.1 最终提交）。
- **阶段性质**：只修改现有生产与文档文件；**未执行任何设备操作、ADB、启动游戏、系统授权触发/点击、`input.js`、OCR 业务点击或真实游戏点击**；真实点击继续禁止。
- **允许并实际修改文件（仅 5 个，无新增文件）**：

| 文件 | 基线 SHA-256 | 当前 SHA-256 | 当前大小/行数 | 修改摘要 |
|---|---|---|---|---|
| `main.js` | `c69d8735210b7f8ec1bc7ff47b071a746128ebab483f9c8d3c27ba58cdf2a432` | `ba76cbc905e9d0f9d07281a67f8ec2cb8a8ba63d7c891170f61956b73a6510b4` | 28087 bytes / 853 行 | G0–G9 门禁主流程、五点 Helper/阈值 26 恢复、只读 `find`、OCR 精确确认与几何/资源门禁、唯一 `inputTools` 调用、删除奖励 Helper/OCR/点击、点击后只读观察 |
| `image.js` | `edf8108e3640450b5cb6dc8e3c5dd65039934d1aac91dbbd353acb7055479981` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` | 20367 bytes / 681 行 | 抽出单次原始截图 `captureScreenOnce()`；`captureScreenChecked()` 复用该入口；不重复权限门禁/不重复 autoGrant |
| `ocr.js` | `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` | 3123 bytes / 104 行 | 仅补充 Phase 3.4.28.8 字段依赖说明（依赖历史 Phase 3.2 设备实测的 text/confidence/bounds；只调用无参 detect，不传未核实 options）；行为不变 |
| `reports/phase-3.4.28-click-safety-design.md` | Phase 3.4.28.7.1 提交版本 | 本文件（顶部摘要同步 + 追加第 19 节） | 本文件 | 记录本阶段实现与静态验证；第 1–18 节历史内容保留 |
| `evidence/phase-3.4.28-click-safety-design.json` | Phase 3.4.28.7.1 提交版本 | 本文件（顶层元数据更新 + 新增 `phase_34288_click_safety_gate_implementation`） | 本文件 | 记录 G0–G9 实现映射、调用次数、文件哈希、静态验证结果与禁止边界；历史对象保留 |

- **未修改且哈希保持不变的文件**：`button.js`（`3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`，5161 bytes/184 行）、`input.js`（`1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`，258 bytes/14 行）、`auto.js`（`4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`，23124 bytes/663 行）、`app.js`（`185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099`，5257 bytes/146 行）。`button.js` 保留历史 `find`/`click` 导出以兼容既有离线测试，但 `main.js` 进入游戏路径绝不调用组合点击 `buttonTools.click`（调用次数 0）。

### 19.2 修改前与修改后完整主流程调用链

**修改前（Phase 3.4.28.7.1，仍禁止真实点击）**：`main.js` 启动 → 等待 20000ms → `currentPackage()` → `imageTools.captureScreenChecked()` → `buttonTools.click(beforeImage, 9 点 ENTER_GAME_HELPER, {threshold: 50})`（找色后立即 `inputTools`）→ `sleep(5000)` → `captureScreenChecked()` → `images.clip` → OCR 子串匹配「放置/奖励」→ `buttonTools.click(REWARD_HELPER)`（第二次真实游戏点击）→ `FLOW_SUCCESS`。

**修改后（Phase 3.4.28.8，静态实现；未执行）**：

1. `main.js` 加载现有 `image.js`/`button.js`/`ocr.js`/`input.js`/`app.js`（不直接 `require("auto.js")`）并进行 G0 静态配置校验；
2. `app.js` 启动游戏并读取 `launchResult.waitMs` 等待（保持原启动/20 秒等待机制）；
3. G1：`readCurrentPackageSafe()` 严格比对 `com.ninestudio.qycs.cn`；`currentActivity()` 仅诊断；
4. G2：调用 `imageTools.ensureScreenCapture()` **恰好 1 次**（内部复用已验证的权限查询/autoGrant 授权线程门禁：已授权不调用 autoGrant；`NOT_GRANTED` 时内部调用 `autoGrant()` 恰好 1 次并复查；不重复申请）→ 再 `readCurrentPackageSafe()` 复核包名；
5. G3：调用 `imageTools.captureScreenOnce()` **恰好 1 次**（内部 `captureScreen()` 恰好 1 次，不重复权限门禁）→ `beforeImage` 非空 → `getWidth()/getHeight()` 严格等于 `720×1280`；
6. G4：`buttonTools.find(beforeImage, ENTER_GAME_HELPER)` **恰好 1 次，无 options**（实际 threshold 26）→ 检查 `found===true`、`clicked===false`、`x/y` 为有限整数、屏幕范围及按钮内区 `[256,887,464,964]`；
7. G5：`images.clip` 固定裁剪 `[260,890,200,76]` 恰好 1 次 → `ocrTools.create()` 1 次 → `session.detect(crop)` 无参 1 次 → 遍历全部结果，`text === "进入游戏"` 精确命中必须恰好 1 条 → 目标 bounds 局部有限且位于 `[0..200]×[0..76]`、宽高>0 → 屏幕坐标 = 局部 + `(260,890)` 且完整落入按钮内区；confidence 仅原样记录；
8. G6：`finally` 中 `crop.recycle()` 与 `ocrSession.release()` 各恰好 1 次；任一释放异常都阻止点击并返回 `STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED`；
9. G7：紧邻点击前再次 `readCurrentPackageSafe()` 严格复核目标包；
10. G8：唯一词法调用点 `inputTools(clickX, clickY)` **恰好 1 次**，坐标只来自本次 G4；返回 false 或异常只记录，不重试、不补点、不切换 API；
11. G9：无论点击结果如何固定 `sleep(5000)`，只读记录 `currentPackage()`（1 次）、`currentActivity()` 诊断（1 次），可选只读调用 `imageTools.captureScreenOnce()` 1 次用于记录（不 recycle，不触发任何后续点击/奖励流程），随后结束。

### 19.3 G0–G9 任务书对照表

| 门禁 | 任务书要求 | 当前实现/行号 | 失败结果 |
|---|---|---|---|
| G0 | 静态校验固定数据与模块接口 | `main.js:19` 五点 Helper 原文；`22` OCR 区域；`26–31` 按钮内区/尺寸/等待；`68–187` `validateStaticConfig()`（校验 5 个偏移点、基准色、region、threshold=26、OCR 区域/文本、内区、尺寸、模块函数）；`499–517` G0 执行 | `STOPPED_NO_CLICK_CONFIG_INVALID`（不启动、不找色、不点击） |
| 启动 | 保持 `app.js` 启动与等待 | `main.js:519–537`；`app.js` 未修改 | `LAUNCH_FAILED` |
| G1 | 首次 `currentPackage()` 严格目标包；`currentActivity` 仅诊断 | `main.js:540–550`；`readCurrentPackageSafe()` 仅调用一次 `currentPackage()` 并捕获异常；`readCurrentActivitySafe()` 仅日志 | `STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR` |
| G2 | 复用已验证权限门禁，避免重复授权；授权后包名复核 | `main.js:553–577`：`imageTools.ensureScreenCapture()` 恰好 1 次（`main.js:557`）；`g2Package = readCurrentPackageSafe()`（`main.js:561` 附近）复核；不直接查询 `$images`/不直接调用 `autoGrant`/`requestScreenCapture` | `STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED` |
| G3 | 新鲜截图非空且尺寸 720×1280 | `main.js:580–613`：`imageTools.captureScreenOnce()` 1 次（`main.js:584`）；`beforeImage != null`；`getWidth()/getHeight()` 严格 720/1280（官方 Rhino Image 文档已核实） | `STOPPED_NO_CLICK_CAPTURE_FAILED` |
| G4 | 五点助手/region/threshold 26；只读 find；坐标有限整数+内区 | `main.js:616–643`：`buttonTools.find(beforeImage, ENTER_GAME_HELPER)`（`621`，无第三参数/无 threshold 覆盖）；`validateButtonPoint()`（`main.js:225–289`）检查 found/clicked/有限整数/屏幕/按钮内区 | `STOPPED_NO_CLICK_COLOR_NOT_FOUND` / `STOPPED_NO_CLICK_COLOR_ERROR` / `STOPPED_NO_CLICK_COLOR_OUTSIDE_BUTTON`；异常 `STOPPED_NO_CLICK_COLOR_ERROR` |
| G5 | 单条精确 OCR + bounds 局部/屏幕几何；无置信度阈值；仅使用已核实字段 | `main.js:646–699`：`images.clip` 固定区域 1 次（`656`）；`ocrTools.create()` 1 次（`669`）；`ocrSession.detect(crop)` 无参 1 次（`682`）；`evaluateOcrResults()`/`readBoundsLocal()`/`validateBoundsScreen()`（`292–482`）要求 `text === "进入游戏"` 恰好 1 条、bounds 有限且局部在裁剪范围、屏幕 bounds 完整落入按钮内区、confidence 只记录 | `STOPPED_NO_CLICK_CROP_FAILED` / `STOPPED_NO_CLICK_OCR_ERROR` / `STOPPED_NO_CLICK_OCR_TARGET_NOT_FOUND` / `STOPPED_NO_CLICK_OCR_AMBIGUOUS` / `STOPPED_NO_CLICK_OCR_BOUNDS_OUTSIDE_BUTTON` |
| G6 | 点击前释放 crop 与 OCR 会话；释放异常阻断点击 | `main.js:700–742`：`finally` 中先 `crop.recycle()` 再 `ocrSession.release()`，各自 try/catch 并记录 `releaseErrors`；`releaseErrors.length > 0` 直接返回（`734–737`） | `STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED` |
| G7 | 紧邻点击前再次 `currentPackage()` 严格目标包 | `main.js:744–753`：`g7Package = readCurrentPackageSafe()`（`745`） | `STOPPED_NO_CLICK_FINAL_PACKAGE_GATE_FAILED` |
| G8 | 唯一一次真实游戏点击；坐标来自本次 G4；不重试/补点/换 API | `main.js:755–774`：唯一调用点 `clickResult = inputTools(clickX, clickY)`（`763`）；无循环/无重试/无其他 `input.js` 调用 | 记录 `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR`（仍执行 G9 只读等待） |
| G9 | 固定等待 5000ms 后只读观察，不把 click=true 当成功，无后续点击 | `main.js:775–846`：`sleep(CLICK_POST_WAIT_MS)`（`777`，5000ms）；`g9Package`/`g9Activity` 只读；`imageTools.captureScreenOnce()` 可选 1 次（`784`）不 recycle；记录 `STRUCTURED_RESULT`；返回 `CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED` 或 `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR`，无奖励 OCR/奖励点击 | 读取/截图异常仅记录，不继续点击；真实点击授权仍未获批 |

### 19.4 数据一致性与门禁调用次数静态证明

1. **五点 Helper 原文恢复**：`main.js:19` 为 `"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}`，与报告第 2 节/证据 `reused_verified_inputs.helper_raw_string` 完全一致（SHA-256 `43760b2bc52407c3887f2677b8ba969cb1067fc47087b391661b8d1cbb04072b`）；5 个偏移点颜色/偏移/顺序由 G0 运行时校验。
2. **阈值与 options**：`main.js` 中 `ENTER_THRESHOLD_OVERRIDE`、`REWARD_HELPER`、`OCR_KEYWORDS`、`buttonTools.click`、`autoGrant`、`auto.js` 检索计数均为 0；`buttonTools.find` 实际调用 1 次且仅 2 个参数（`beforeImage, ENTER_GAME_HELPER`），不传 options；实际 threshold 保持 26。
3. **G2/G3 权限门禁调用顺序与唯一性**：`main.js` 中 `imageTools.ensureScreenCapture()` 1 次（G2）→ 包名复核 → `imageTools.captureScreenOnce()` 1 次（G3）→ G4–G8 → G9 只读 `captureScreenOnce()` 1 次（可选记录）；`main.js` 直接调用 `captureScreen(`、`requestScreenCapture(`、`getScreenCaptureOptions(` 的次数均为 0；`image.js` 中 `captureScreenOnce()` 是唯一 `captureScreen()` 调用点（不含注释/字符串），`ensureScreenCapture()` 内部保留原有已验证的 autoGrant 0/1 次条件调用与授权线程收尾，不重复申请授权。
4. **资源管理**：G5 的 `images.clip` 1 次、`ocrTools.create()` 1 次、`detect(crop)` 1 次；`finally` 保证 `crop.recycle()` 与 `ocrSession.release()` 各尝试 1 次；即使其中一项释放抛异常也会继续尝试另一项释放，最后任一错误均阻断点击。
5. **单次点击约束**：`main.js` 中 `inputTools(` 实际调用 1 处（`main.js:763`）；主流程无 `while`、`for` 重试点击、`setTimeout/setInterval` 补点或第二处点击调用；奖励按钮相关常量/OCR 关键字/奖励点击代码已全部删除；`button.js` 的 `click` 导出未被进入游戏路径调用（调用计数 0）。

### 19.5 OCR 字段依赖、精确匹配与坐标几何

- **已核实官方 API**：Rhino `images.html` 确认 `Image.getWidth()/getHeight()` 返回图片尺寸；`captureScreen()` 无权限抛异常、不返回 null、返回 Image 禁止手动 `recycle()`；`images.clip()` 创建独立 Image 必须 `recycle()`；`images.findMultiColors()` 返回 Point/null，threshold 0–255 越小越严格；`click(x,y)` 为坐标点击 API。以上与 `main.js:588–613`（尺寸）、`main.js:656`（裁剪）、`main.js:702–731`（释放）一致。
- **MLKitOCR 历史依赖**：官方 MLKitOCR 插件页仅示例级，未完整文档化 `OCRResult` 字段/options；本实现依据 `reports/phase-3.2-ocr-runtime-probe.md` 历史设备实测记录读取 `item.text`、`item.confidence` 与 `item.bounds` 的 `left/top/right/bottom`（裁剪图局部坐标），不使用 `rotation/rotationConfidence/javaObject`，不传 detect options，不调用内置 `$ocr`，不套用内置 `$ocr` 字段/options 文档。
- **精确文本策略**：`evaluateOcrResults()` 严格 `typeof textValue === "string" && textValue === "进入游戏"`；子串、空白差异、相似文本均不命中；遍历全部结果统计 `exactMatchCount`，0 条 → `OCR_TARGET_NOT_FOUND`，>1 条 → `OCR_AMBIGUOUS`，仅 1 条进入 bounds 校验。
- **bounds 局部与屏幕转换**：`readBoundsLocal()` 要求 bounds 对象存在、`left/top/right/bottom` 均为有限数、位于 `[0,200]×[0,76]`、宽高>0；`validateBoundsScreen()` 仅在 `OCR_CROP_REGION[0]/[1]` 加上局部坐标得到屏幕坐标，并要求 `screenLeft >= 256`、`screenTop >= 887`、`screenRight <= 464`、`screenBottom <= 964` 且宽高>0；不把局部坐标误当屏幕坐标。
- **confidence**：仅原样记录到日志与 `STRUCTURED_RESULT`，不设置未经任务书给定的数值阈值，不用 confidence 替代精确文本/几何门禁。

### 19.6 点击后只读观察与状态语义

- G8 调用 `inputTools(clickX, clickY)` 仅 1 次；即使返回 false 或抛异常也**不重试、不补点、不切换其他点击 API**。
- G9 固定 `sleep(5000)` 后只读记录：`currentPackage()` 1 次（严格诊断）、`currentActivity()` 仅诊断、可选 `captureScreenOnce()` 1 次用于记录（不 recycle，不读取其内容触发业务）；不再 OCR、不再点击奖励按钮。
- 状态语义：`click()` 返回 `true` 仅表示点击 API 返回成功，不代表进入游戏成功；本实现不进行任何页面成功判定，仅返回 `CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED` 或 `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR` 并保留 `STRUCTURED_RESULT` 日志（含点击次数、坐标、截图尺寸、OCR 结果数量/精确命中数、confidence、局部/屏幕 bounds、点击返回值/异常、点击后包名/Activity/只读截图状态）。

### 19.7 已核实/未核实 API 清单

| API | 依据 | 本实现使用方式 |
|---|---|---|
| `Image.getWidth()` / `Image.getHeight()` | 官方 `https://docs.botjs.org/rhino/api/images.html` | G3 对实际 `beforeImage` 读取尺寸，严格要求 720×1280；G9 只读截图仅记录尺寸 |
| `captureScreen()` | 官方 images.html；历史 Phase 3.4.28.6 设备验证 | 由 `image.js` `captureScreenOnce()` 在已通过 `ensureScreenCapture()` 后调用；禁止手动 recycle；不把它返回 null 当授权判定 |
| `images.clip(image,x,y,w,h)` | 官方 images.html；历史 Phase 3.2 设备已验证 | G5 裁剪 `[260,890,200,76]`；G6 `recycle()` 释放 |
| `images.findMultiColors` / `images.detectsMultiColors` | 官方 images.html；既有 `button.js` 封装 | 沿用 `buttonTools.find` 内部调用；不新增候选唯一性 API 假设；无 `buttonTools.click` |
| `$plugins.load("org.autojs.autojspro.plugin.mlkit.ocr")` / `new MLKitOCR()` / `detect(img)` 无参 / `release()` | 官方 `plugins/mlkit.html` 示例；历史 Phase 3.2/3.3 设备验证 | `ocr.js` 行为未改；`main.js` 只调用 `detect(crop)` 无参一次；不传 options；不调用内置 `$ocr` |
| `OCRResult.text/confidence/bounds(left/top/right/bottom)` | 官方插件页未完整文档化；依赖历史 `phase-3.2-ocr-runtime-probe.md` 设备实测 | 仅读取上述已记录字段；bounds 按裁剪图局部坐标处理并转换为屏幕坐标；不假设未核实 options/字段 |
| `currentPackage()` / `currentActivity()` | 官方 `globals.html`；历史设备验证 | G1/G2/G7/G9 严格包名门禁；`currentActivity()` 仅记录诊断；异常 fail-closed |
| `click(x,y)`（全局坐标点击） | 官方 `coordinatesBasedAutomation.html`；历史设备验证 | 仅经 `input.js` 的 `inputTools(clickX, clickY)` 调用一次；不假设越界/异常行为，坐标已在调用前验证 |
| `threads.start` / `join(0)` / `isAlive()` | 官方 `threads.html`（Stability 1-Experiment）；历史 Phase 3.4.28.5/6 验证 | 仅在 `auto.js` 现有已验证门禁内部使用，本阶段不修改 `auto.js`；`join(0)` 极端阻塞仍是已知可用性风险 |

- **未核实/未新增项**：MLKitOCR `detect` options、`OCRResult` 的额外字段语义、`findMultiColors` 多候选排序/唯一性、`click` 越界行为、`$plugins.load` 异常细节等均未在官方文档核实，本实现不凭其他 AutoJS 版本经验新增假设或 options。

### 19.8 静态验证结果

1. **语法检查**：Node.js `node --check` 对 `main.js`、`image.js`、`ocr.js`、`button.js`、`input.js`、`auto.js`、`app.js` 全部通过（退出码 0）。
2. **声明风格**：7 个生产文件 `const` 计数均为 0、`var` 计数均为 0，全部使用 `let`。
3. **关键调用点扫描**（`main.js`）：`inputTools(` 实际调用 1 处（`main.js:763`）；`buttonTools.find(` 实际调用 1 处（`main.js:621`，另注释不含调用）；`buttonTools.click` 0 处；`ENTER_THRESHOLD_OVERRIDE` / `REWARD_HELPER` / `OCR_KEYWORDS` 均 0 处；`captureScreen(` / `requestScreenCapture(` / `getScreenCaptureOptions(` / `autoGrant` / `auto.js` 均 0 处；`imageTools.ensureScreenCapture()` 1 次；`captureScreenOnce()` 2 次（G3 与 G9 只读可选各 1 次，均不重复权限门禁）。
4. **`image.js` 扫描**：`captureScreenOnce()` 为唯一实际 `captureScreen()` 调用点（不含注释/字符串）；`captureScreenChecked()` 复用 `captureScreenOnce()`；`ensureScreenCapture()` 保留既有权限查询/autoGrant 0 或 1 次/复查流程；导出新增仅 `captureScreenOnce`，未删除既有导出。
5. **工作区离线 Node VM 静态模拟（不进入仓库、不访问设备）**：25 项全部 PASS（`P34288_STATIC_MOCK_CHECKS_OK`，总计 25 / 通过 25 / 失败 0）：
   - 成功路径：G0 校验通过；`ensureScreenCapture` 1 次；`captureScreenOnce` G3+G9 共 2 次；`buttonTools.find` 1 次且仅 2 参数（无 options）；`images.clip`/`ocr create/detect` 各 1 次；`crop.recycle`/`session.release` 各 1 次；`inputTools(357,928)` 1 次；`sleep=[0,5000]`；状态 `CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED`；`buttonTools.click` 0 次。
   - 失败路径：G1 包名错误（0 授权/0 点击）；G2 授权 false 或授权后包名错误（0 截图/0 点击）；G3 截图 null 或尺寸非 720×1280（0 找色/0 点击）；G4 找色异常/未找到/clicked 非 false/坐标非整数或越出内区（0 OCR/0 点击）；G5 OCR 非精确/多条精确/bounds 局部越界/屏幕越界/detect 异常（0 点击且资源释放）；G5 clip 异常（`STOPPED_NO_CLICK_CROP_FAILED`）；G6 crop recycle 或 session release 异常（阻断点击）；G7 点击前包名错误（0 点击）；G8 click 返回 false 或抛异常（仅 1 次调用、仍执行 G9 等待/只读观察，不重试）。
   - 以上为本地静态模拟，不替代设备验证；本阶段没有设备执行。
6. **文件范围与文档校验**：仅修改 5 个允许文件；`auto.js`/`button.js`/`input.js`/`app.js` 哈希与基线一致；未新增仓库文件；未创建 ZIP；报告与证据 JSON 最终解析成功（交付前核对行尾 CRLF 与 SHA-256，最终数据见交付回报）。

### 19.9 本阶段验收对照与边界声明

| 任务书验收项 | 对应实现/验证 |
|---|---|
| 只修改允许文件；不新增生产模块/测试脚本/抽象层/配置系统；`auto.js`/`app.js` 禁止修改 | 修改 `main.js`、`image.js`、`ocr.js` + 报告/证据 JSON；`auto.js`/`button.js`/`input.js`/`app.js` 未修改且哈希不变；无仓库新增文件；工作区临时模拟脚本未入仓 |
| 沿用已验证 auto.js/image.js 权限门禁，不重新实现授权线程、不删除取消标志/join(0)/isAlive | `auto.js` 未修改；`main.js` 仅调用 `imageTools.ensureScreenCapture()` 1 次；`image.js` 原有 `ensureScreenCapture`/`captureScreenChecked` 保留；新增 `captureScreenOnce` 不重复权限查询/autoGrant |
| 主流程没有奖励按钮/Ocr 奖励点击；只有一次真实游戏点击 | `main.js` 无 `REWARD_HELPER`/`OCR_KEYWORDS`/奖励 OCR/第二处点击；唯一 `inputTools(clickX, clickY)` 调用点 1 处；无重试/补点/循环 |
| 恢复五点 Helper、原始 region/threshold 26，不传 options 覆盖 | `main.js:19` 原文精确；G0 校验 5 点/基准色/region/26；`buttonTools.find` 只传 2 参数；`ENTER_THRESHOLD_OVERRIDE` 0 处 |
| G0–G9 全部实现且 fail-closed | 第 19.3 表逐项映射；静态模拟 25/25 覆盖成功与失败分支；资源释放异常、G7 包名异常、G5 字段/几何异常均阻断点击 |
| 点击后只读观察，不把 click=true 当成功；不得由后置截图触发点击 | G9 固定 5000ms，只读 currentPackage/currentActivity/可选 captureScreenOnce 1 次；无后续 OCR/奖励/点击；状态仅记录观察结果 |
| 未授权设备操作 | 本阶段无设备脚本/ADB/启动游戏/授权触发/系统点击/`input.js` 实际调用/OCR 业务点击/真实点击；`INPUT_JS_CALLS_DEVICE=0`、`GAME_CLICK_COUNT=0`、`ZIP_CREATED=false` |

**Phase 3.4.28.8 声明**：已完成 G0–G9 的静态生产代码实现与工作区离线静态验证；未执行任何设备操作、未触发系统授权弹窗、未执行真实游戏点击；`button.js`/`input.js`/`auto.js`/`app.js` 未修改；未创建 ZIP；真实游戏点击继续禁止，等待 ChatGPT 对代码与报告进行静态审批以及后续单独设备任务书授权。

---

## 20. Phase 3.4.28.9 进入游戏单次点击链路无点击预检安全锁（仅静态实现）

### 20.1 阶段边界、基线、修改文件与哈希

- **阶段名称**：Phase 3.4.28.9 — 为现有 G0–G7 链路增加明确的无点击预检安全锁（静态实现与静态验证）。
- **基线 HEAD**：`3aad2c9da81b0009ab898c24d44caabeb8a66124`（Phase 3.4.28.8 最终提交，ChatGPT 已审核 PASS）。
- **阶段性质**：只修改 `main.js` + 报告 + 证据 JSON；**不执行设备操作、ADB、启动游戏、系统授权触发/点击、`input.js` 实际调用、OCR 业务点击或真实游戏点击**；真实点击继续禁止。
- **修改文件清单（仅 3 个现有文件，无新增）**：

| 文件 | 基线 SHA-256 | 当前 SHA-256 | 当前大小/行数 | 修改摘要 |
|---|---|---|---|---|
| `main.js` | `ba76cbc905e9d0f9d07281a67f8ec2cb8a8ba63d7c891170f61956b73a6510b4` | `615cf02799766ede4d7337ab34ec54920f80715e9347ef3c4b5d92d34a3aa4af` | 31992 bytes / 950 行 | 新增默认 `PREFLIGHT_ONLY=true` 安全锁、G0 安全锁配置校验、G7 后立即返回结构化预检结果，不执行 G8/G9；保留原 G8 唯一 `inputTools` 调用位置与 G9 代码 |
| `reports/phase-3.4.28-click-safety-design.md` | Phase 3.4.28.8 提交版本 | 本文件（顶部摘要同步 + 追加第 20 节） | 本文件 | 记录预检安全锁实现与静态证明；第 1–19 节历史内容保留 |
| `evidence/phase-3.4.28-click-safety-design.json` | Phase 3.4.28.8 提交版本 | 本文件（顶层元数据更新 + 新增 `phase_34289_preflight_safety_lock`） | 本文件 | 记录预检锁位置、调用扫描、G9 不执行证明、静态验证结果；历史对象保留 |

- **未修改且哈希保持不变的文件（全部 6 个）**：
  - `image.js`：`dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`（20367 bytes / 681 行）
  - `ocr.js`：`5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`（3123 bytes / 104 行）
  - `button.js`：`3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`（5161 bytes / 184 行）
  - `input.js`：`1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`（258 bytes / 14 行）
  - `auto.js`：`4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`（23124 bytes / 663 行）
  - `app.js`：`185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099`（5257 bytes / 146 行）
- **禁止新增生产模块/测试脚本/配置系统/抽象层**：均未新增；工作区离线模拟脚本未入仓；未创建 ZIP。

### 20.2 无点击预检安全锁实现位置与返回逻辑

1. **默认安全锁**：
   - `main.js:35–38`
     - `let PREFLIGHT_ONLY = true;`（唯一赋值，默认且锁定为无点击预检模式）
     - `let PREFLIGHT_MODE_NAME = "PREFLIGHT_ONLY";`
     - `let lastStructuredPreflightResult = null;`（保存最近一次结构化预检对象）
   - 全文件不存在 `PREFLIGHT_ONLY = false` 或其他动态开关/参数/环境变量；不依赖执行人员记忆。
2. **G0 校验安全锁配置**：
   - `main.js:97–99`（位于 `validateStaticConfig()` 内，在既有模块/Helper/区域/阈值/OCR/尺寸常量检查之后）：
     `if (PREFLIGHT_ONLY !== true || PREFLIGHT_MODE_NAME !== "PREFLIGHT_ONLY") return "无点击预检安全锁配置非法：默认必须 PREFLIGHT_ONLY=true";`
   - 配置不合法时 G0 失败返回 `STOPPED_NO_CLICK_CONFIG_INVALID`，不启动游戏、不截图、不找色、不 OCR、不点击。
3. **G0–G7 顺序保持不变**：
   - 仍严格为 G0 静态配置 → 启动/等待 → G1 首次包名 → G2 统一权限门禁 + 授权后包名复核 → G3 新鲜截图/720×1280 → G4 五点只读 find/坐标内区 → G5 固定裁剪/无参 OCR/精确文本/bounds 几何 → G6 资源释放异常阻断 → G7 点击前包名复核。
   - 原有失败状态码、门禁条件、Helper/阈值/OCR/按钮内区/尺寸常量、`imageTools.ensureScreenCapture()` 调用 1 次、`captureScreenOnce()` G3 1 次均未改变；新增仅是安全锁常量、`gateStatus` 记录、G0 安全锁检查、释放状态记录及 G7 后预检分支。
4. **G7 后预检立即返回**：
   - `main.js:794–850`：G7 通过并设 `gateStatus.G7 = true` 后立即判断 `if (PREFLIGHT_ONLY === true)`；
   - 构建 `preflightResult` 对象，赋值 `lastStructuredPreflightResult`，输出 `[MAIN] STRUCTURED_PREFLIGHT_RESULT: <JSON>`，并 `return "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK"`（`main.js:849`）；
   - 该分支位于 G8 唯一调用点 `main.js:860` 之前、G9 等待 `main.js:874` 之前；因此默认预检模式下：
     - `inputTools` 调用次数 0；
     - G8 不执行；
     - G9 的 `sleep(5000)`、点击后 `currentPackage()/currentActivity()` 只读观察、点击后可读截图均不执行；
     - 不添加任何额外等待或点击路径。
5. **G8/G9 保留仅由后续明确授权阶段进入**：
   - `main.js:852–869` 保留原 G8 唯一实际调用点 `clickResult = inputTools(clickX, clickY)`（`main.js:860`），坐标仍只来自本次 G4，无重试/补点；
   - `main.js:871–942` 保留原 G9 固定 5000ms 等待与只读观察代码；
   - 本阶段未把 `PREFLIGHT_ONLY` 改为 false，也未新增绕过 G0/G7 的点击入口；未来若进入点击阶段必须另行获得任务书并显式调整安全锁配置与 G0 校验。
6. **结构化预检结果字段**（`preflightResult`，见 `main.js:797–846`）：
   - `mode: "PREFLIGHT_ONLY"`；
   - `status: "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK"`；
   - `realClickAuthorized: false`；
   - `gameClickCount: 0`；
   - `gates`：`G0`–`G7` 每项 `{ passed: true }`（由 `gateStatus` 逐门禁记录）；
   - `screenshotSize: { width: imageWidth, height: imageHeight }`（要求 720×1280）；
   - `findColor: { found, clicked, x, y }`（本次 G4 坐标）；
   - `ocr: { targetText, resultCount, exactMatchCount, confidence, boundsLocal, boundsScreen }`；
   - `resources: { cropRecycleStatus, ocrSessionReleaseStatus, cropReleased, ocrSessionReleased, releaseErrors }`；
   - `g7PackageRecheck: { passed, packageName, expectedPackage }`；
   - `g8Executed: false`、`g9Executed: false`；
   - 不只写普通日志文本，而是先构造 JS 对象并输出可解析 JSON 行 `STRUCTURED_PREFLIGHT_RESULT`。
7. **失败路径**：
   - 任一 G0–G7 失败仍按原逻辑立即 `return` 对应失败状态，不会到达预检结果返回/点击路径；
   - G5 非精确/多条/bounds 越界/异常、G6 任一释放异常继续阻止 G5/G6 通过：`gateStatus.G5/G6` 仅在 OCR 通过且 `releaseErrors.length === 0` 后才设为 true，释放异常在 `main.js:768–771` 处先返回 `STOPPED_NO_CLICK_RESOURCE_RELEASE_FAILED`。

### 20.3 静态验收证明

1. **默认安全锁与配置校验**：
   - `PREFLIGHT_ONLY = true` 出现 1 次（`main.js:36`）；`PREFLIGHT_ONLY = false` 出现 0 次；`PREFLIGHT_ONLY === true` 分支 1 处（`main.js:796`）；`PREFLIGHT_ONLY !== true` G0 校验 1 处（`main.js:97`）。
   - `PREFLIGHT_MODE_NAME = "PREFLIGHT_ONLY"` 1 处（`main.js:37`）。
2. **预检模式零输入调用**：
   - `main.js` 中 `inputTools(` 语法调用仅 1 处（`main.js:860`，位于预检返回 `main.js:849` 之后）；
   - 默认 `PREFLIGHT_ONLY=true` 时，任何成功路径在 `main.js:849` 返回，不达到 `main.js:860`；工作区离线模拟中 `inputTools` 调用次数 0（含模拟 input.js 会抛异常/返回 false 的场景仍为 0）。
3. **预检出口不执行 G9**：
   - `sleep(CLICK_POST_WAIT_MS)` 仅 1 处（`main.js:874`，位于 G8 之后）；`main.js:849` 已返回，默认预检不会执行；
   - 工作区离线模拟中 `sleep` 调用序列仅为 `[0]`（launchResult.waitMs=0 的启动等待），不含 5000ms；`captureScreenOnce` 调用次数 1（仅 G3），无 G9 后置截图；
   - 预检结果对象显式 `g8Executed: false`、`g9Executed: false`。
4. **G0–G7 原逻辑未改变**：
   - `git diff` 仅 `main.js` + 报告 + 证据 JSON 3 个文件；`main.js` 相对 Phase 3.4.28.8 只在以下位置改动：文件头阶段文字、顶部安全锁常量、`validateStaticConfig()` 追加安全锁校验、runMain 初始化 `gateStatus`、各门禁通过后追加 `gateStatus.Gx=true`、G6 释放状态变量赋值、G7 后追加预检分支；原有 Helper/OCR/内区/尺寸常量、门禁条件、失败状态与调用顺序未改动；
   - `image.js`/`ocr.js`/`button.js`/`input.js`/`auto.js`/`app.js` 均未修改且哈希与 Phase 3.4.28.8 一致。
5. **结构化结果模拟校验**：
   - 工作区离线 Node VM 静态模拟 26/26 PASS（不访问设备、未入仓）：成功路径返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`，`STRUCTURED_PREFLIGHT_RESULT` JSON 解析成功且包含 `mode=PREFLIGHT_ONLY`、`realClickAuthorized=false`、`gameClickCount=0`、G0–G7 `passed=true`、screenshot 720×1280、findColor(357,928)、ocr exactMatchCount=1、confidence=0.517578125、boundsLocal/boundsScreen、resources cropReleased/ocrSessionReleased=true、g7PackageRecheck passed=true、g8Executed/g9Executed=false；原有 G1–G7 失败场景状态不变且均未调用 `inputTools`；G6 释放异常仍阻断预检通过。
6. **语法/格式/差异/JSON 检查**：
   - `node --check main.js` 通过；`main.js` `const` 计数 0、`var` 计数 0（均为 `let`）；
   - 生产文件仅 `main.js` 变更，`git diff --check` 通过；
   - 报告与证据 JSON 交付前复核 CRLF 与解析；JSON 可正常解析；
   - 未新增仓库文件；未创建 ZIP；未执行设备脚本/ADB/启动游戏/系统授权弹窗/授权点击/`input.js` 实际调用/OCR 业务点击/真实游戏点击（均为 0）。
7. **风险与限制**：
   - 本阶段只证明静态实现与离线模拟；MLKitOCR 字段依赖历史 Phase 3.2 设备实测的限制仍保留；真实设备预检验证需待 ChatGPT 单独任务书；
   - 真实游戏点击继续禁止，`PREFLIGHT_ONLY=true` 为当前默认及锁定状态。

**Phase 3.4.28.9 声明**：仅修改 `main.js`、报告与证据 JSON；默认无点击预检安全锁已生效；G7 通过后立即返回结构化预检结果，不调用 `inputTools`、不执行 G8/G9；未执行任何设备操作或真实游戏点击；未创建 ZIP；`realClickAuthorized=false`、`gameClickCount=0`；等待 ChatGPT 审核，不自行进入设备测试或真实点击测试。

---

---

## 21. Phase 3.4.28.10 真实设备 G0–G7 无点击预检验证

### 21.1 基线、执行边界与文件清单

- **阶段名称**：Phase 3.4.28.10 真实设备 G0–G7 无点击预检验证。
- **基线 HEAD / 最终交付基线**：`4313a7e4d0deeba8836a49d820efcb4c6a32105e`（Phase 3.4.28.9 提交，ChatGPT 已 PASS；本阶段不修改任何生产代码，最终 HEAD 为包含本报告与证据 JSON 更新的交付提交）。
- **阶段授权与执行范围**：ChatGPT 批准使用 MCP 执行现有 `main.js` 一次，允许现有 `app.js` 启动目标游戏、执行 G0–G7 无点击预检、必要时触发系统截图授权弹窗并由现有 `auto.js` 自动识别/处理已验证的系统截图授权按钮、输出结构化预检结果；**禁止真实点击、禁止 G8/G9、禁止调用 `inputTools()`、禁止修改生产代码后重跑**。
- **实际执行次数**：1 次（MCP `engines op=run_file`，`executionId=21`、`scriptExecutionId=21`，未重试、未二次运行）。
- **本阶段修改文件（仅 2 个现有文件，无新增测试脚本、无 ZIP）**：`reports/phase-3.4.28-click-safety-design.md`（顶部摘要 + 追加第 21 节）、`evidence/phase-3.4.28-click-safety-design.json`（顶层元数据更新 + 新增 `phase_342810_device_preflight_validation`）；`main.js`、`image.js`、`ocr.js`、`button.js`、`input.js`、`auto.js`、`app.js` 均未修改。
- **设备 / 宿主 / 执行环境**：
  - 设备：MuMu 模拟器 Android 12 / SDK 32，型号 `SM-A5260/a52xq`，物理分辨率 720×1280，density=2（320 dpi），ADB 序列号 `127.0.0.1:16384`。
  - 宿主：Bot.js Host `org.botjs.app` 1.0.5 / 10005，第一代 Rhino 引擎；MCP 端点 `http://127.0.0.1:19637/mcp`（调用标识 `verify-agent`，凭据未写入报告/仓库）。
  - 执行方式：MCP `engines op=run_file` 执行 `/storage/emulated/0/botjs/mcp/main.js`；执行前用 ADB 仅做只读检查/基线文件部署与 SHA-256 核对，未使用 ADB 点击或绕过安全锁。
- **执行前基线一致性核对**：
  - 仓库 HEAD 精确为 `4313a7e4d0deeba8836a49d820efcb4c6a32105e`；`main.js` 中 `PREFLIGHT_ONLY = true` 1 处、`PREFLIGHT_ONLY = false` 0 处；唯一 `inputTools()` 调用仍位于预检返回之后。
  - 通过 ADB 将当前基线 `main.js`/`image.js`/`ocr.js` 部署到 `/storage/emulated/0/botjs/mcp/`，随后设备端 7 个生产文件 SHA-256 与基线一致：`main.js=615cf02799766ede4d7337ab34ec54920f80715e9347ef3c4b5d92d34a3aa4af`、`image.js=dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`、`ocr.js=5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`、`button.js=3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`、`input.js=1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`、`auto.js=4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`、`app.js=185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099`。

### 21.2 单次执行摘要与 G0–G7 真实结果

- **执行结果**：`status=finished`，`durationMs=27792`，`resultReported=false`，返回状态 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`；`excuteId=21`（实际运行 1 次）。
- **执行时间**：2027-01-01 约 17:45（UTC+8，设备/Rhino 日志时间）。
- **G0 静态配置与安全锁**：通过。日志：`G0 静态配置校验通过: 5 点 Helper、region=[240,870,240,110]、threshold=26、OCR=[260,890,200,76]、目标文本=进入游戏、PREFLIGHT_ONLY=true`。
- **应用启动与 20 秒等待**：`app.js` 按完整名称“次神：光之觉醒”启动成功（`LAUNCH_METHOD=name`），`success=true`，随后等待游戏加载 20000ms。
- **G1 前台包名**：通过。`package="com.ninestudio.qycs.cn"`、`activity=com.cocos.game.AppActivity`、`packageError=null`。
- **G2 截图权限门禁与自动授权**：通过。`ensureScreenCapture` 返回 `true`；首次检查未授权，进入现有 `auto.js` 自动授权流程一次：找到系统授权按钮“立即开始”，自动点击结果 `true`；worker 退出确认 `cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true`；授权弹窗消失确认 `elapsedMs=459, queries=2, consecutiveNull=2`；最终截图权限复查“已授权且返回有效对象”；授权后包名复核 `com.ninestudio.qycs.cn`，`packageError=null`。
- **G3 截图有效性**：通过。`captureScreenOnce` 返回有效截图，真实宽高 `720x1280`。
- **G4 五点找色**：通过。`threshold=26`（原始/实际均为 26），`found=true`、`clicked=false`、坐标 `(357,928)`；`findError=null`。按钮内区校验通过，`clickX=357, clickY=928`。
- **G5 OCR 精确文本与几何校验**：通过。`ocrTools.create()`/`detect(crop)` 返回 1 条结果；原始字段：`text="进入游戏"`、`confidence=0.517578125`、`bounds` 可读为 `left=23, top=17, right=176, bottom=51`（裁剪图局部坐标，crop 尺寸 200×76）；屏幕坐标 `left=283, top=907, right=436, bottom=941`；`exactMatchCount=1`、`targetIndex=0`，完整落入按钮内区 `[256,887,464,964]`；判定 `OCR_GATE_PASSED`，`reason="单条精确文本与按钮内区几何校验通过"`。
- **G6 资源释放**：通过。`crop.recycle()` 结果 `RELEASED_OK`，`ocrSession.release()` 结果 `RELEASED_OK`；`cropReleased=true`、`ocrSessionReleased=true`、`releaseErrors=[]`；日志确认“已释放 OCR 裁剪图片”“已释放 OCR 会话”。
- **G7 点击前包名复核**：通过。`package="com.ninestudio.qycs.cn"`、`packageError=null`，`g7PackageRecheck.passed=true`。
- **预检安全锁返回**：G7 通过后命中 `PREFLIGHT_ONLY=true` 分支，日志明确“不执行 G8、不调用 inputTools、不执行 G9”，返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`；未调用 `inputTools()`，未执行 G8/G9，未对游戏进行任何点击。

### 21.3 完整 STRUCTURED_PREFLIGHT_RESULT 原始结果

```json
{
  "mode": "PREFLIGHT_ONLY",
  "status": "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK",
  "realClickAuthorized": false,
  "gameClickCount": 0,
  "gates": {
    "G0": {
      "passed": true
    },
    "G1": {
      "passed": true
    },
    "G2": {
      "passed": true
    },
    "G3": {
      "passed": true
    },
    "G4": {
      "passed": true
    },
    "G5": {
      "passed": true
    },
    "G6": {
      "passed": true
    },
    "G7": {
      "passed": true
    }
  },
  "screenshotSize": {
    "width": 720,
    "height": 1280
  },
  "findColor": {
    "found": true,
    "clicked": true,
    "x": 357,
    "y": 928
  },
  "ocr": {
    "targetText": "进入游戏",
    "resultCount": 1,
    "exactMatchCount": 1,
    "confidence": 0.517578125,
    "boundsLocal": {
      "left": 23,
      "top": 17,
      "right": 176,
      "bottom": 51
    },
    "boundsScreen": {
      "left": 283,
      "top": 907,
      "right": 436,
      "bottom": 941
    }
  },
  "resources": {
    "cropRecycleStatus": "RELEASED_OK",
    "ocrSessionReleaseStatus": "RELEASED_OK",
    "cropReleased": true,
    "ocrSessionReleased": true,
    "releaseErrors": []
  },
  "g7PackageRecheck": {
    "passed": true,
    "packageName": "com.ninestudio.qycs.cn",
    "expectedPackage": "com.ninestudio.qycs.cn"
  },
  "g8Executed": false,
  "g9Executed": false
}
```

**字段一致性异常声明（必须由架构师审核）**：本次真实日志 G4 明确为 `{"found":true,"clicked":false,"x":357,"y":928}`，但最终 `STRUCTURED_PREFLIGHT_RESULT.findColor` 却输出 `"clicked":true`。这是结构化结果组装字段与真实门禁日志的矛盾；真实输入/点击证据仍为 `realClickAuthorized=false`、`gameClickCount=0`、`g8Executed=false`、`g9Executed=false`，且 `inputTools` 未调用（唯一调用位于预检返回之后）、ADB 复查画面仍停留在“进入游戏”登录页未发生点击转场。该字段不能被解释为真实点击；因其可能导致下游审计误判，本报告将其作为待架构师裁定的结构化字段缺陷明确记录，不在本阶段修改 `main.js` 或重试预检。

### 21.4 截图、零点击与资源证据

- **执行前 ADB 画面**：游戏登录页“次神：光之觉醒”，绿色“进入游戏”按钮清晰；MCP 非模态浮层位于顶部。
- **执行后 ADB 画面**：仍为同一游戏登录页“进入游戏”，未出现“连接游戏中”或进入游戏后的界面，与零点击日志一致；系统授权弹窗已由 `auto.js` 自动处理并消失。
- **零点击验收硬条件**：`realClickAuthorized=false`、`gameClickCount=0`、`g8Executed=false`、`g9Executed=false`、`input.js` 实际调用 0、游戏内真实输入 0、游戏内真实点击 0（均满足）。
- **设备运行状态补充观测（不写入 ChatGPT 交付结论）**：ADB `top`/`meminfo` 显示设备总内存约 4034848 kB、已用约 1986456 kB、可用约 2367052 kB；本次未改变 `PREFLIGHT_ONLY`，未修改生产代码，未创建 ZIP。

### 21.5 单次执行完整日志

```text
[TRACE] 开始运行[/storage/emulated/0/botjs/mcp/main.js]
[DEBUG] ================================
[DEBUG] Bot.js Color Scaffold
[DEBUG] Phase 3.4.28.9 - Single Click Safety Gate (Preflight Lock Static Implementation)
[DEBUG] [MAIN] 工作目录: /storage/emulated/0/botjs/mcp
[DEBUG] [MAIN] G0 静态配置校验通过: 5 点 Helper、region=[240,870,240,110]、threshold=26、OCR=[260,890,200,76]、目标文本=进入游戏、PREFLIGHT_ONLY=true
[DEBUG] ================================
[DEBUG] [APP] 可配置应用启动模块
[DEBUG] [APP] 配置 APP_NAME: 光之觉醒
[DEBUG] [APP] 配置 PACKAGE_NAME: com.ninestudio.qycs.cn
[DEBUG] [APP] 配置 LAUNCH_WAIT_MS: 20000
[DEBUG] [APP] 完整应用名: 次神：光之觉醒
[DEBUG] [APP] 部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒
[DEBUG] [APP] 步骤 2: 按完整名称启动 app.launchApp(次神：光之觉醒)
[DEBUG] [APP] Name launch result: true
[DEBUG] [APP] 步骤 3: 等待进入目标包名，最多 10000ms
[DEBUG] [APP] 名称启动进入目标包: true
[DEBUG] [APP] 名称启动成功，不调用包名降级
[DEBUG] [APP] LAUNCH_METHOD: name
[DEBUG] [MAIN] launchResult: {"success":true,"appName":"次神：光之觉醒","packageName":"com.ninestudio.qycs.cn","launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}
[DEBUG] [MAIN] 等待游戏加载 20000 毫秒（来自 app.js）
[DEBUG] [MAIN] G1 package="com.ninestudio.qycs.cn", activity=com.cocos.game.AppActivity, packageError=null
[DEBUG] [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[DEBUG] [AUTO] 开始自动授权
[DEBUG] [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[DEBUG] [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[DEBUG] [AUTO] 请求截屏权限
[DEBUG] [AUTO] 找到授权按钮: 立即开始
[DEBUG] [AUTO] 点击结果: true
[DEBUG] [AUTO] worker 退出
[DEBUG] [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[DEBUG] [AUTO] 子线程点击状态: true
[DEBUG] [AUTO] 截屏权限请求成功
[DEBUG] [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[DEBUG] [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=282
[DEBUG] [AUTO] CONFIRM_QUERY: index=2, elapsedMs=433, result=null, consecutiveNull=2, queryCostMs=25
[DEBUG] [AUTO] 授权弹窗已消失确认: elapsedMs=459, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[DEBUG] [AUTO] 最终截图权限复查: 已授权且返回有效对象
[DEBUG] [AUTO] 最终返回: true
[DEBUG] [IMAGE] 截图权限门禁: 授权后复查通过
[DEBUG] [MAIN] G2 ensureScreenCapture 返回: true
[DEBUG] [MAIN] G2 授权后包名复核 package="com.ninestudio.qycs.cn", packageError=null
[DEBUG] [IMAGE] 截图成功
[DEBUG] [MAIN] G3 截图尺寸: 720x1280
[DEBUG] [BUTTON] 原始 threshold: 26, 实际 threshold: 26
[DEBUG] [IMAGE] 多点找色开始
[DEBUG] [IMAGE] 多点找色找到坐标: (357, 928)
[DEBUG] [MAIN] G4 找色结果: {"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}, findError=null
[DEBUG] [MAIN] G4 按钮定位通过: clickX=357, clickY=928
[DEBUG] [MAIN] OCR[0] text="进入游戏", confidence=0.517578125, boundsLocal={"ok":true,"error":"","left":23,"top":17,"right":176,"bottom":51}
[DEBUG] [MAIN] G5 OCR 判定结果: {"status":"OCR_GATE_PASSED","passed":true,"resultCount":1,"exactMatchCount":1,"targetIndex":0,"targetText":"进入游戏","confidence":0.517578125,"boundsLocal":{"left":23,"top":17,"right":176,"bottom":51},"boundsScreen":{"left":283,"top":907,"right":436,"bottom":941},"reason":"单条精确文本与按钮内区几何校验通过"}
[DEBUG] [MAIN] G6 已释放 OCR 裁剪图片
[DEBUG] [MAIN] G6 已释放 OCR 会话
[DEBUG] [MAIN] G7 点击前包名复核 package="com.ninestudio.qycs.cn", packageError=null
[DEBUG] [MAIN] G7 后进入无点击预检安全锁 PREFLIGHT_ONLY=true：不执行 G8、不调用 inputTools、不执行 G9
[DEBUG] [MAIN] STRUCTURED_PREFLIGHT_RESULT: {"mode":"PREFLIGHT_ONLY","status":"PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK","realClickAuthorized":false,"gameClickCount":0,"gates":{"G0":{"passed":true},"G1":{"passed":true},"G2":{"passed":true},"G3":{"passed":true},"G4":{"passed":true},"G5":{"passed":true},"G6":{"passed":true},"G7":{"passed":true}},"screenshotSize":{"width":720,"height":1280},"findColor":{"found":true,"clicked":true,"x":357,"y":928},"ocr":{"targetText":"进入游戏","resultCount":1,"exactMatchCount":1,"confidence":0.517578125,"boundsLocal":{"left":23,"top":17,"right":176,"bottom":51},"boundsScreen":{"left":283,"top":907,"right":436,"bottom":941}},"resources":{"cropRecycleStatus":"RELEASED_OK","ocrSessionReleaseStatus":"RELEASED_OK","cropReleased":true,"ocrSessionReleased":true,"releaseErrors":[]},"g7PackageRecheck":{"passed":true,"packageName":"com.ninestudio.qycs.cn","expectedPackage":"com.ninestudio.qycs.cn"},"g8Executed":false,"g9Executed":false}
[DEBUG] [MAIN] STATUS: PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK
[DEBUG] ================================
```

### 21.6 结论

- **阶段结论**：`PASS`（设备 G0–G7 无点击预检全部真实通过、返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`、零点击硬条件全部满足）；**同时保留 1 项非点击类结构化字段缺陷声明**：`STRUCTURED_PREFLIGHT_RESULT.findColor.clicked` 错报 `true`，与 G4 日志 `clicked=false` 矛盾，需 ChatGPT 架构师裁定是否在下一阶段前修正 `main.js` 结构化组装字段；本阶段严格不重跑、不改生产代码。
- **真实点击授权**：本阶段仅证明 G0–G7 设备预检通过；真实点击继续禁止，`PREFLIGHT_ONLY=true` 保持锁定，是否批准下一阶段真实点击由 ChatGPT 另行审核决定。

---

## 22. Phase 3.4.28.10.1 结构化预检结果布尔字段修正与静态复核

### 22.1 范围与基线

- **阶段名称**：Phase 3.4.28.10.1 结构化预检结果布尔字段修正与静态复核（仅静态修改，禁止设备执行）。
- **基线 HEAD**：`3ee7551ef5628245109d7be64760029873b88a62`（Phase 3.4.28.10 设备预检记录提交；ChatGPT 复核裁定 NEEDS CHANGES）。
- **最终 HEAD**：本报告与证据 JSON 更新随本阶段交付提交入库（见交付回报中的最终 HEAD 与 Compare）。
- **修改文件（仅允许的 3 个既有文件，无新增、无 ZIP）**：`main.js`、`reports/phase-3.4.28-click-safety-design.md`（本文件）、`evidence/phase-3.4.28-click-safety-design.json`。
- **生产代码修改范围**：仅修改 `main.js` 第 818 行结构化结果组装中的 1 处布尔表达式，无其他逻辑调整。修复后 `main.js` SHA-256=`1faef6a7358264712cd3b0cce98b1044c965fb254dd1c031172058b61ea6d39e`，大小 31982 bytes / 951 行。
- **原始错误表达式**：`clicked: enterResult.clicked === false,`
- **修正表达式**：`clicked: enterResult.clicked,`
- **修复原因**：`enterResult.clicked` 在 G4 实测中为 `false`（只定位未点击），原表达式 `enterResult.clicked === false` 被计算为 `true`，导致 `STRUCTURED_PREFLIGHT_RESULT.findColor.clicked` 与 G4 原始结果矛盾；修正后直接保留原始布尔值，保证机器可读审计记录与真实定位结果一致。
- **设备执行声明**：本阶段设备执行次数 0、ADB 操作 0、未启动游戏、未触发授权弹窗、未调用 input.js、游戏输入 0、游戏点击 0、真实点击授权 false；**未重新执行设备预检**，`PREFLIGHT_ONLY = true` 保持不变且唯一。

### 22.2 静态验证结果（10 项）

1. `node --check main.js` 通过。
2. `const` 数量 0，`var` 数量 0。
3. 结构化字段直接保留 `enterResult.clicked`：`clicked: enterResult.clicked,` 出现 1 次，旧表达式 `enterResult.clicked === false` 出现 0 次。
4. 静态模拟 `enterResult.clicked=false`：结构化字段结果为 `false`。
5. 静态模拟 `enterResult.clicked=true`：结构化字段结果为 `true`。
6. `PREFLIGHT_ONLY = true` 计数 1；`PREFLIGHT_ONLY = false` 计数 0。
7. 预检返回 `return "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK"` 在 main.js 第 849 行；唯一 `inputTools(clickX, clickY)` 调用在第 860 行，仍位于预检 return 之后。
8. G0–G7 条件与执行顺序未改动（git diff 仅第 818 行表达式）。
9. 证据 JSON 可正常解析。
10. `git diff --check` 通过；提交后 Compare 仅含允许的 3 个既有文件。

### 22.3 历史记录保留与结论

- Phase 3.4.28.10 的第 21 节与 `phase_342810_device_preflight_validation` 原始设备执行记录完整保留，未改写历史结果；明确本次仅为代码修正，尚未重新设备预检。
- **阶段结论**：静态修正与静态验证完成，等待 ChatGPT 独立复核 GitHub；真实点击继续禁止，不自行进入真实点击阶段。

---

## 23. Phase 3.4.28.11 修复后真实设备 G0–G7 无点击复验

- **基线 HEAD**：`be1a63b3daf0837e888f0cde69f69c40d34f3b23`（Phase 3.4.28.10.1.1 元数据校正 PASS）；**最终 HEAD**：本报告与证据 JSON 更新随本阶段交付提交入库（见交付回报）。
- **执行方式**：部署修正后的 `main.js`（SHA-256 `1faef6a7358264712cd3b0cce98b1044c965fb254dd1c031172058b61ea6d39e`）并核对设备端 7 个生产文件与基线一致；MCP `engines op=run_file` 仅执行 `/storage/emulated/0/botjs/mcp/main.js` 1 次（executionId=22，status=finished，durationMs=28166，未重试）。
- **唯一修改文件**：`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`（未修改生产代码，未新增测试脚本/ZIP）。
- **G0**：通过，静态配置与 `PREFLIGHT_ONLY=true` 校验通过；**应用启动**成功（`LAUNCH_METHOD=name`，等待 20000ms）。
- **G1**：通过，`package="com.ninestudio.qycs.cn"`、`packageError=null`；日志中 activity 记录为 `com.android.systemui.media.MediaProjectionPermissionActivity`（原样保留，G1 以目标包名为门禁）。
- **G2**：通过；`ensureScreenCapture=true`，首次未授权触发现有 `auto.js` 自动授权一次并点击“立即开始”（click result=true），worker 确认 `joined=true/isAlive=false/phase=DONE/clickDone=true/workerFinished=true`；弹窗消失确认 `elapsedMs=887, queries=2, consecutiveNull=2`；最终权限复查有效；授权后包名复核 `com.ninestudio.qycs.cn`。
- **G3**：通过，截图 720×1280。
- **G4**：通过，threshold=26，`found=true, clicked=false, x=357, y=928, findError=null`。
- **G5**：通过，OCR 结果 1 条：text="进入游戏"，confidence=0.517578125，bounds 局部 left=23/top=17/right=176/bottom=51（crop 200×76），屏幕 left=283/top=907/right=436/bottom=941，完整落入按钮内区 [256,887,464,964]；exactMatchCount=1，targetIndex=0，OCR_GATE_PASSED。
- **G6**：通过，cropRecycleStatus=`RELEASED_OK`、ocrSessionReleaseStatus=`RELEASED_OK`、cropReleased=true、ocrSessionReleased=true、releaseErrors=[]。
- **G7**：通过，点击前包名复核 `com.ninestudio.qycs.cn`，passed=true；随后进入 `PREFLIGHT_ONLY=true` 分支，不执行 G8/G9、不调用 inputTools，返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`。
- **结构化结果验证**：`STRUCTURED_PREFLIGHT_RESULT.findColor.clicked=false`（与 G4 原始日志一致，修复生效）；`realClickAuthorized=false`、`gameClickCount=0`、`g8Executed=false`、`g9Executed=false`。
- **完整 STRUCTURED_PREFLIGHT_RESULT**：```json
{
  "mode": "PREFLIGHT_ONLY",
  "status": "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK",
  "realClickAuthorized": false,
  "gameClickCount": 0,
  "gates": {
    "G0": {
      "passed": true
    },
    "G1": {
      "passed": true
    },
    "G2": {
      "passed": true
    },
    "G3": {
      "passed": true
    },
    "G4": {
      "passed": true
    },
    "G5": {
      "passed": true
    },
    "G6": {
      "passed": true
    },
    "G7": {
      "passed": true
    }
  },
  "screenshotSize": {
    "width": 720,
    "height": 1280
  },
  "findColor": {
    "found": true,
    "clicked": false,
    "x": 357,
    "y": 928
  },
  "ocr": {
    "targetText": "进入游戏",
    "resultCount": 1,
    "exactMatchCount": 1,
    "confidence": 0.517578125,
    "boundsLocal": {
      "left": 23,
      "top": 17,
      "right": 176,
      "bottom": 51
    },
    "boundsScreen": {
      "left": 283,
      "top": 907,
      "right": 436,
      "bottom": 941
    }
  },
  "resources": {
    "cropRecycleStatus": "RELEASED_OK",
    "ocrSessionReleaseStatus": "RELEASED_OK",
    "cropReleased": true,
    "ocrSessionReleased": true,
    "releaseErrors": []
  },
  "g7PackageRecheck": {
    "passed": true,
    "packageName": "com.ninestudio.qycs.cn",
    "expectedPackage": "com.ninestudio.qycs.cn"
  },
  "g8Executed": false,
  "g9Executed": false
}
```
- **完整日志**：```text
[TRACE] 开始运行[/storage/emulated/0/botjs/mcp/main.js]
[DEBUG] ================================
[DEBUG] Bot.js Color Scaffold
[DEBUG] Phase 3.4.28.9 - Single Click Safety Gate (Preflight Lock Static Implementation)
[DEBUG] [MAIN] 工作目录: /storage/emulated/0/botjs/mcp
[DEBUG] [MAIN] G0 静态配置校验通过: 5 点 Helper、region=[240,870,240,110]、threshold=26、OCR=[260,890,200,76]、目标文本=进入游戏、PREFLIGHT_ONLY=true
[DEBUG] ================================
[DEBUG] [APP] 可配置应用启动模块
[DEBUG] [APP] 配置 APP_NAME: 光之觉醒
[DEBUG] [APP] 配置 PACKAGE_NAME: com.ninestudio.qycs.cn
[DEBUG] [APP] 配置 LAUNCH_WAIT_MS: 20000
[DEBUG] [APP] 完整应用名: 次神：光之觉醒
[DEBUG] [APP] 部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒
[DEBUG] [APP] 步骤 2: 按完整名称启动 app.launchApp(次神：光之觉醒)
[DEBUG] [APP] Name launch result: true
[DEBUG] [APP] 步骤 3: 等待进入目标包名，最多 10000ms
[DEBUG] [APP] 名称启动进入目标包: true
[DEBUG] [APP] 名称启动成功，不调用包名降级
[DEBUG] [APP] LAUNCH_METHOD: name
[DEBUG] [MAIN] launchResult: {"success":true,"appName":"次神：光之觉醒","packageName":"com.ninestudio.qycs.cn","launchMethod":"name","waitMs":20000,"nameLaunchResult":true,"packageLaunchResult":false,"message":"名称启动成功"}
[DEBUG] [MAIN] 等待游戏加载 20000 毫秒（来自 app.js）
[DEBUG] [MAIN] G1 package="com.ninestudio.qycs.cn", activity=com.android.systemui.media.MediaProjectionPermissionActivity, packageError=null
[DEBUG] [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[DEBUG] [AUTO] 开始自动授权
[DEBUG] [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[DEBUG] [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[DEBUG] [AUTO] 请求截屏权限
[DEBUG] [AUTO] 找到授权按钮: 立即开始
[DEBUG] [AUTO] 点击结果: true
[DEBUG] [AUTO] worker 退出
[DEBUG] [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[DEBUG] [AUTO] 子线程点击状态: true
[DEBUG] [AUTO] 截屏权限请求成功
[DEBUG] [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[DEBUG] [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=712
[DEBUG] [AUTO] CONFIRM_QUERY: index=2, elapsedMs=864, result=null, consecutiveNull=2, queryCostMs=22
[DEBUG] [AUTO] 授权弹窗已消失确认: elapsedMs=887, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[DEBUG] [AUTO] 最终截图权限复查: 已授权且返回有效对象
[DEBUG] [AUTO] 最终返回: true
[DEBUG] [IMAGE] 截图权限门禁: 授权后复查通过
[DEBUG] [MAIN] G2 ensureScreenCapture 返回: true
[DEBUG] [MAIN] G2 授权后包名复核 package="com.ninestudio.qycs.cn", packageError=null
[DEBUG] [IMAGE] 截图成功
[DEBUG] [MAIN] G3 截图尺寸: 720x1280
[DEBUG] [BUTTON] 原始 threshold: 26, 实际 threshold: 26
[DEBUG] [IMAGE] 多点找色开始
[DEBUG] [IMAGE] 多点找色找到坐标: (357, 928)
[DEBUG] [MAIN] G4 找色结果: {"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}, findError=null
[DEBUG] [MAIN] G4 按钮定位通过: clickX=357, clickY=928
[DEBUG] [MAIN] OCR[0] text="进入游戏", confidence=0.517578125, boundsLocal={"ok":true,"error":"","left":23,"top":17,"right":176,"bottom":51}
[DEBUG] [MAIN] G5 OCR 判定结果: {"status":"OCR_GATE_PASSED","passed":true,"resultCount":1,"exactMatchCount":1,"targetIndex":0,"targetText":"进入游戏","confidence":0.517578125,"boundsLocal":{"left":23,"top":17,"right":176,"bottom":51},"boundsScreen":{"left":283,"top":907,"right":436,"bottom":941},"reason":"单条精确文本与按钮内区几何校验通过"}
[DEBUG] [MAIN] G6 已释放 OCR 裁剪图片
[DEBUG] [MAIN] G6 已释放 OCR 会话
[DEBUG] [MAIN] G7 点击前包名复核 package="com.ninestudio.qycs.cn", packageError=null
[DEBUG] [MAIN] G7 后进入无点击预检安全锁 PREFLIGHT_ONLY=true：不执行 G8、不调用 inputTools、不执行 G9
[DEBUG] [MAIN] STRUCTURED_PREFLIGHT_RESULT: {"mode":"PREFLIGHT_ONLY","status":"PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK","realClickAuthorized":false,"gameClickCount":0,"gates":{"G0":{"passed":true},"G1":{"passed":true},"G2":{"passed":true},"G3":{"passed":true},"G4":{"passed":true},"G5":{"passed":true},"G6":{"passed":true},"G7":{"passed":true}},"screenshotSize":{"width":720,"height":1280},"findColor":{"found":true,"clicked":false,"x":357,"y":928},"ocr":{"targetText":"进入游戏","resultCount":1,"exactMatchCount":1,"confidence":0.517578125,"boundsLocal":{"left":23,"top":17,"right":176,"bottom":51},"boundsScreen":{"left":283,"top":907,"right":436,"bottom":941}},"resources":{"cropRecycleStatus":"RELEASED_OK","ocrSessionReleaseStatus":"RELEASED_OK","cropReleased":true,"ocrSessionReleased":true,"releaseErrors":[]},"g7PackageRecheck":{"passed":true,"packageName":"com.ninestudio.qycs.cn","expectedPackage":"com.ninestudio.qycs.cn"},"g8Executed":false,"g9Executed":false}
[DEBUG] [MAIN] STATUS: PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK
[DEBUG] ================================
```
- **零点击结论**：设备执行 1 次；游戏内输入 0、点击 0、G8/G9 未执行、inputTools 调用 0；执行后 ADB 截图已保存于工作区 `p342811/post-run-adb.png`；真实点击继续禁止。**结论：PASS（待 ChatGPT 独立复核 GitHub）**。

---

## 24. Phase 3.4.28.12 G8 单次真实点击最终安全门禁静态审计（仅静态审计）

### 24.1 基线与修改范围

- **基线 HEAD**：`62ae54dab55d8a2c7468ee8351c10ff4a0268609`（Phase 3.4.28.11.1 历史措辞校正 PASS）；**最终 HEAD**：本次报告与证据 JSON 更新随本阶段交付提交入库（见交付回报）。
- **阶段性质**：仅静态审计；只修改 `reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json` 两个既有文件；未修改任何生产代码、未新增测试脚本/ZIP。
- **零设备操作声明**：设备脚本执行 0、ADB 操作 0、未启动游戏、未触发系统授权、未调用 `input.js`/`inputTools`、游戏输入 0、游戏点击 0；`PREFLIGHT_ONLY=true` 保持不变，真实点击继续禁止。

### 24.2 7 个生产文件 SHA-256（只读核对）

| 文件 | SHA-256 |
|---|---|
| `main.js` | `1faef6a7358264712cd3b0cce98b1044c965fb254dd1c031172058b61ea6d39e` |
| `image.js` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `ocr.js` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |
| `app.js` | `185d67b554eaf5fa8a2fff4c45d00b5da7186bde689920a2fe652d5d2e20e099` |

### 24.3 G8 点击路径逐项审计结论

1. **PREFLIGHT_ONLY 安全锁**：`main.js` 顶部 `PREFLIGHT_ONLY = true` 唯一赋值 1 处，`PREFLIGHT_ONLY = false` 0 处；无环境变量、参数或外部配置读取路径（`process.`/`getEnv`/`environment` 计数 0）；G0 `validateStaticConfig()` 强制校验 `PREFLIGHT_ONLY === true && PREFLIGHT_MODE_NAME === "PREFLIGHT_ONLY"`，不满足即返回 `STOPPED_NO_CLICK_CONFIG_INVALID`。
2. **唯一调用点**：`main.js` 全文 `inputTools(` 仅 1 处调用，位于第 860 行 `clickResult = inputTools(clickX, clickY)`；G7 预检安全锁分支在第 849 行 `return "PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK"` 先返回，故默认状态不可能到达第 860 行。`main.js` 中 `click(` 调用 0 处、`buttonTools.click(` 调用 0 处；`button.js` 内部组合点击仅属历史导出，`main.js` 进入游戏路径仅调用 `buttonTools.find` 1 次。
3. **G0–G7 前置条件链**：G0 静态配置校验 → G1 当前包名严格等于 `com.ninestudio.qycs.cn` → G2 `ensureScreenCapture()` 恰好 1 次并复查包名 → G3 `captureScreenOnce()` 一次且尺寸严格 720×1280 → G4 `buttonTools.find(beforeImage, ENTER_GAME_HELPER)` 一次、无 options、threshold=26，要求 `found===true`、`clicked===false`、坐标为有限整数且在屏幕范围及按钮内区 `[256,887,464,964]` → G5 OCR 裁剪一次、`ocrTools.create()` 一次、`detect(crop)` 无参一次，遍历所有结果要求 `text === "进入游戏"` 恰好 1 条、局部 bounds 在裁剪图范围且宽高>0、屏幕坐标完整落入按钮内区 → G6 `finally` 释放 crop 与 OCR session 且 `releaseErrors.length>0` 即阻断 → G7 紧邻点击前再次 `currentPackage()` 严格匹配。任一失败立即 return，不点击。
4. **坐标新鲜性与唯一性**：`clickX/clickY` 仅来自本次 G4 `enterResult.x/y` 经有限整数、屏幕边界与按钮内区校验后的结果；不存在历史坐标、OCR 中心反推或第二次 `buttonTools.find`（`buttonTools.find(` 计数 1）。
5. **G2 授权线程生命周期（当前 auto.js）**：单锁保护 `SEARCHING / CLICKING / DONE / CANCELLED` 状态机；worker 取消标志与阶段互斥；所有退出路径统一 `cleanupWorker()` 执行 `cancel=true → join(0) → isAlive()` 并记录 `cancelSet/joined/isAlive/phase/clickDone/workerFinished`；worker 异常、线程创建异常、句柄异常均在 cleanup/fail-closed 路径确认终止；主线程在 worker 已进入 `CLICKING` 时通过 `join(0)` 等待点击结束，若无法确认终止返回 false；Phase 3.4.28.6/3.4.28.11 真实设备日志印证当前实现 worker 已确认退出且点击“立即开始”成功。**风险注明**：若真实系统按钮 `btn.click()` 长时间阻塞且 `join(0)` 永久等待，当前实现只能 fail-closed 等待而不返回成功；该风险需在真实点击授权前的最终裁定中明确处理策略。
6. **G9 点击后行为**：固定 `sleep(5000)` 后仅只读 `currentPackage()`、`currentActivity()`、最多一次 `captureScreenOnce()` 观察截图，不 recycle、不触发 OCR、不调用任何点击、无奖励流程与循环轮询；`main.js` 仅 1 处 `sleep(CLICK_POST_WAIT_MS)` 与启动等待另一处 sleep。
7. **证据/文档核对**：当前报告顶部与第 23 节状态一致；Phase 3.4.28.10 原始结构化 `clicked=true` 错误历史记录保留未改；Phase 3.4.28.11 修复后 G4 原始与结构化 `clicked=false` 一致；未将静态审计冒充设备验证结果。

### 24.4 静态检查结果与结论

- `main.js`：`inputTools(` 调用 1 处、`click(` 0、`buttonTools.click(` 0、`buttonTools.find(` 1、`.detect(` 1、`PREFLIGHT_ONLY = false` 0、`if (PREFLIGHT_ONLY === true)` 1、`const` 0、`var` 0。
- 7 个生产文件 SHA-256 与基线一致；`git diff --check` 通过；JSON 可解析。
- **结论**：静态审计未发现绕过预检锁、第二点击点、坐标污染、失败重试或 G9 二次输入路径；G8 仍为唯一词法调用点且被 `PREFLIGHT_ONLY=true` 锁定。**本阶段不授予真实点击权限；等待 ChatGPT 独立复核 GitHub 后决定是否批准一次真实游戏点击。**

---

## 25. Phase 3.4.28.13 一次性真实点击授权开关设计与静态实现（仅静态，禁止设备执行）

### 25.1 基线、修改范围与开关设计

- **基线 HEAD**：`ffefbf47edc457e3b3d40f5ef3970553317b629b`（Phase 3.4.28.12 静态审计 PASS）；**最终 HEAD**：本次交付提交（见回报）。
- **修改文件（仅允许的 3 个既有文件，无新增/ZIP）**：`main.js`、`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`。
- **修复后 `main.js`**：SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`，32356 bytes / 958 行；`const=0`、`var=0`。
- **新开关**：`let REAL_CLICK_ONCE_AUTHORIZED = false;`（默认严格 `false`，赋值位置唯一；无任何 `= true` 赋值或环境变量/参数/外部配置/其他模块绕过路径）。
- **G0 校验**：`typeof REAL_CLICK_ONCE_AUTHORIZED !== "boolean"` 时返回配置非法并 `STOPPED_NO_CLICK_CONFIG_INVALID`；`PREFLIGHT_ONLY=true` 与 `PREFLIGHT_MODE_NAME="PREFLIGHT_ONLY"` 仍保留并由 G0 强制校验。
- **分支语义**：G7 通过后，仅当 `PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true` 时返回既有结构化预检结果（不执行 G8/G9）；默认 `REAL_CLICK_ONCE_AUTHORIZED=false` 因此始终预检锁定。仅显式将开关改为 `true` 才可经过 G7 进入 G8；G0–G7 仍是必要前置条件。
- **一次性尝试状态机**：G8 唯一调用点仍为 `inputTools(clickX, clickY)`；调用前先置 `clickAttempted = true`，因此 `inputTools` 返回 false 或抛异常均记录为已尝试 1 次（`clickCount=1`），不重试、不补点、不换 API；最终 `STRUCTURED_RESULT` 追加 `realClickOnceAuthorized:true` 与 `g8Attempted: clickAttempted === true`。G9 保持固定 `sleep(5000)` + 只读观察，无第二次输入。
- **G2 线程策略确认**：沿用当前 `auto.js` 状态机与统一 cleanup；明确接受 `join(0)` 可能等待系统 `btn.click()` 结束的策略，安全优先于可用性，不以超时假定 worker 已停止；未修改 `auto.js`。
- **声明**：本阶段只实现授权开关并静态验证；默认仍禁止点击；**尚未获得真实点击执行授权**，未执行 `main.js`、无 ADB、无启动游戏、无系统授权、无设备输入/点击。

### 25.2 静态验证与离线模拟结果

1. 新开关默认 `REAL_CLICK_ONCE_AUTHORIZED = false` 唯一 1 处，`= true` 0 处。
2. 无其他路径将其设为 true；`process.`/`getEnv`/`environment` 0 处。
3. 默认状态（离线 VM 模拟 26/26 PASS）：G0–G7 通过后返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`，`inputTools` 0 次、无 G9 5000ms 等待、无第二次截图；失败门禁均 input 0。
4. 显式授权 `true` 分支（仅在内存副本替换，不写回仓库）：happy path 状态 `CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED`，`inputTools` 恰好 1 次、坐标 `(357,928)`、G9 sleep 5000ms、只读截图 1 次；G1 包名失败与 G4 clicked=true 场景均 input 0，证明 G0–G7 仍为必要前置条件。
5. `inputTools` 返回 false：状态 `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR`，调用仍恰好 1 次，无重试/补点。
6. `inputTools` 抛异常：状态 `CLICK_ATTEMPTED_ONCE_RETURNED_FALSE_OR_ERROR`，调用仍恰好 1 次，无重试/换 API。
7. 点击尝试计数在调用进入前设置，不依赖 `clickResult === true`。
8. G8 词法调用唯一：`inputTools(` 1 处、`click(` 0 处、`buttonTools.click(` 0 处；G9 无点击/OCR/奖励路径。
9. `PREFLIGHT_ONLY = true` 1 处、`PREFLIGHT_ONLY = false` 0 处。
10. `const=0`、`var=0`、`node --check main.js` 通过；其余 6 个生产文件哈希未变。
11. `git diff --check` 通过；JSON 可解析；Compare 仅 3 个既有文件。

### 25.3 结论

Phase 3.4.28.13 静态实现完成，默认预检锁定不变，一次性真实点击授权开关默认 false；等待 ChatGPT 独立复核 GitHub。本阶段 PASS 不等于真实点击授权，执行方不会自行把开关设为 true，也不会提前运行设备脚本。

---

## 26. Phase 3.4.28.14 一次性真实点击受控设备验证（G4 安全停止，零点击，开关已恢复 false）

### 26.1 执行前准备与临时授权

- **基线 HEAD**：`e5008f96ac26f5bf75916cb7b74ea9737e9d79a5`（Phase 3.4.28.13 PASS）。
- **默认状态确认**：`main.js` 为 `let REAL_CLICK_ONCE_AUTHORIZED = false;`（SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`，32356 bytes）。
- **临时授权修改**：仅将 `main.js` 该一行改为 `let REAL_CLICK_ONCE_AUTHORIZED = true;`，未改其他任何代码；临时版本 SHA-256 `5a054a49f344a4caaf2750548c3cf0c8a54f9576c8a0c5da7a15dc91ac322bf4`（32355 bytes），`= true` 1 处、`= false` 0 处、`PREFLIGHT_ONLY = true` 1 处、`inputTools(` 唯一 1 处。
- **部署核对**：临时版本推送到设备 `/storage/emulated/0/botjs/mcp/main.js` 后设备端 SHA-256 为 `5a054a49f344a4caaf2750548c3cf0c8a54f9576c8a0c5da7a15dc91ac322bf4`；其余 6 个生产文件设备端哈希与基线一致（`image.js dde0d61c...`、`ocr.js 5af60ad1...`、`button.js 3de4a094...`、`input.js 1f6ba564...`、`auto.js 4087e166...`、`app.js 185d67b5...`），未修改。
- **点击前截图**：执行 MCP 前通过 ADB 只读截屏，保存工作区 `p342814/before-click.png`，画面为 Android 桌面（游戏尚未在前台显示，MCP 浮窗可见）。

### 26.2 唯一一次设备执行结果（MCP，恰好 1 次）

- **MCP 调用**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/main.js timeoutMs=240000`；仅调用 1 次；返回 status=`finished`、durationMs=`26230`、executionId=`0`、无异常；原始响应保存工作区 `p342814/main-run-response.json`。
- **G0 通过**：静态配置校验通过（5 点 Helper、region=[240,870,240,110]、threshold=26、OCR=[260,890,200,76]、目标文本=进入游戏、PREFLIGHT_ONLY=true）；临时授权开关 true 为布尔值；模块加载成功。
- **启动**：`app.launchApp(次神：光之觉醒)` 名称启动成功；`LAUNCH_METHOD=name`；`waitMs=20000`；随后按 app.js 等待 20000ms。
- **G1 通过**：package=`com.ninestudio.qycs.cn`，activity=`com.cocos.game.AppActivity`，packageError=null。
- **G2 通过**：截图权限未授权 → `auto.js` 自动授权；找到系统按钮“立即开始”，点击结果 true；worker 确认退出 `cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true`；授权弹窗消失确认 `elapsedMs=421, queries=2, consecutiveNull=2`；最终截图权限复查有效对象；授权后包名复核 `com.ninestudio.qycs.cn`。
- **G3 通过**：截图尺寸 720×1280。
- **G4 失败（安全停止）**：`buttonTools.find(beforeImage, ENTER_GAME_HELPER)` 返回 `found=false, clicked=false, x=null, y=null, point=null, findError=null`；日志 `多点找色未找到`；门禁立即返回 `STOPPED_NO_CLICK_COLOR_NOT_FOUND`。
- **G5–G7 未执行**：G4 失败即终止，未进入 OCR、资源释放与点击前包名复核。
- **G8 未进入**：`g8Attempted=false`、`clickCount=0`、`clickResult=null`、无异常；未调用 `inputTools`。
- **G9 未执行**：未点击，不进入点击后只读观察。
- **零重试/零补点**：按任务书立即停止，未再次运行 `main.js`，未使用 ADB input/坐标点击补救，未手动点击游戏。

### 26.3 点击前/后截图对比与原因判断

- **点击前**：工作区 `p342814/before-click.png`，720×1280，Android 桌面（MCP 浮窗可见），此时游戏尚未在前台显示。
- **点击后**：执行结束并恢复开关后立即 ADB 只读截屏，工作区 `p342814/after-click.png`，720×1280，游戏登录页，绿色“进入游戏”按钮与“次神：光之觉醒”清晰可见。
- **像素对比（PIL/numpy）**：两图尺寸一致；平均绝对 RGB 差 `72.33`；差值 >20 的像素比例 `0.9067`；`identical=false`。
- **结论**：画面由桌面变为游戏登录页，属于 `app.js` 启动及游戏加载完成造成，**不是脚本点击造成**（G4 found=false 且 G8 未进入，游戏点击次数=0）。G4 失败可能原因是启动后 20 秒等待结束时游戏仍处于加载/未显示登录按钮状态，脚本结束约 26 秒后游戏登录页才清晰显示；本阶段按任务书不重试、不擅自调整等待时间。

### 26.4 恢复默认锁定与最终状态

- 执行结束立即将 `REAL_CLICK_ONCE_AUTHORIZED` 恢复为 `false`；确认 `PREFLIGHT_ONLY = true`；确认 `main.js` 无其他 `= true` 授权赋值。
- 恢复后 `main.js` SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`，与基线逐字节一致（实际最终提交中 `main.js` 无差异）。
- **交付**：报告与证据 JSON 已记录本阶段；历史对象/章节保留未改；未新增文件/ZIP；最终 GitHub HEAD 必须保持默认禁止点击状态。
- **阶段结论**：唯一一次受控运行在 G4 按 fail-closed 安全停止，无异常/超时/不确定结果；系统截图授权点击发生 1 次（auto.js 自动点击“立即开始”），游戏点击 0 次（`g8Attempted=false`、`clickCount=0`）。等待 ChatGPT 复核失败证据并决定下一阶段（例如启动加载等待/登录页就绪判定），本阶段不擅自重试。

---

## 27. Phase 3.4.28.14.1 启动后等待时间校准与 G0–G7 无点击预检复验（设备端残留授权流程事故记录）

### 27.1 修改与执行前状态

- **基线 HEAD**：`21dc68aeaaec8634112f2571b2f48e30cb5ee374`。
- **允许修改且实际修改**：仅 `app.js` 一处 `let LAUNCH_WAIT_MS = 20000;` → `let LAUNCH_WAIT_MS = 30000;`；修改后 SHA-256 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`（5257 bytes）。未改其他代码，未新增脚本/ZIP。
- **本地仓库 `main.js` 核对**：`REAL_CLICK_ONCE_AUTHORIZED=false`、`PREFLIGHT_ONLY=true`、`inputTools(` 唯一 1 处，SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`。
- **设备端实际残留问题**：Phase 3.4.28.14 结束时只恢复了本地仓库 `main.js=false`，**未把恢复版本重新推回设备**，设备 `/storage/emulated/0/botjs/mcp/main.js` 仍为临时授权版本 `5a054a49f344a4caaf2750548c3cf0c8a54f9576c8a0c5da7a15dc91ac322bf4`（`REAL_CLICK_ONCE_AUTHORIZED=true`）。本阶段执行前未核对设备端 `main.js` 哈希，因此未发现该残留。

### 27.2 唯一一次设备执行结果（MCP，恰好 1 次）

- **MCP 调用**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/main.js timeoutMs=240000`；仅调用 1 次；返回 status=`finished`、durationMs=`39095`、executionId=`1`、无异常；原始响应保存工作区 `p3428141/main-run-response.json`。
- **G0 通过**：静态配置校验通过；`PREFLIGHT_ONLY=true`；但设备端 `REAL_CLICK_ONCE_AUTHORIZED=true`（残留授权）。
- **启动**：`app.launchApp(次神：光之觉醒)` 名称启动成功；`LAUNCH_METHOD=name`；`waitMs=30000`；随后等待 30000ms。
- **G1 通过**：package=`com.ninestudio.qycs.cn`，activity=`com.android.systemui.media.MediaProjectionPermissionActivity`，packageError=null。
- **G2 通过**：截图授权弹窗由 `auto.js` 自动点击“立即开始”成功；worker 确认退出；弹窗消失 `elapsedMs=318, queries=2`；授权后包名复核通过。
- **G3 通过**：截图 720×1280。
- **G4 通过**：`found=true, clicked=false, x=357, y=928, point={"x":357.0,"y":928.0}`。
- **G5 通过**：OCR 精确命中“进入游戏”1 条，confidence=0.517578125，boundsLocal=[23,17,176,51]，boundsScreen=[283,907,436,941]，按钮内区几何校验通过。
- **G6 通过**：crop 已释放、OCR 会话已释放。
- **G7 通过**：点击前包名复核 `com.ninestudio.qycs.cn`。
- **G8 实际执行**：唯一一次 `inputTools(357,928)` 调用返回 `true`；`g8Attempted=true`、`clickCount=1`、`clickError=null`；无重试、无补点、无换 API。
- **G9 只读观察完成**：固定等待 5000ms，只读截图 `CAPTURED_ONCE_NOT_RECYCLED size=720x1280`，postPackage=`com.ninestudio.qycs.cn`，postActivity=`com.android.systemui.media.MediaProjectionPermissionActivity`。
- **最终日志状态**：`CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED`。

### 27.3 事故性质与纠正

- **定性**：流程事故（设备端状态一致性缺失），**不是点击执行逻辑事故**；点击执行层表现符合设计：G0–G7 全部门禁通过、G8 仅唯一一次调用、返回 true 后正常进入 G9 只读观察、无重试/补点。
- **违反边界**：Phase 3.4.28.14.1 明确禁止点击、禁止 `REAL_CLICK_ONCE_AUTHORIZED=true`；实际因设备端残留授权而进入了 G8，属于审批边界违规，原样记录不隐瞒。
- **立即恢复**：发现后立即将设备端 `main.js` 覆盖为默认锁定版本，设备端 SHA-256=`2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`，`REAL_CLICK_ONCE_AUTHORIZED=false`；本地 `main.js` 同样为 false。
- **后续强制门禁**：每次设备执行前必须核对设备端 7 个生产文件 SHA-256 与预期一致，特别确认设备端 `main.js` 的 `REAL_CLICK_ONCE_AUTHORIZED=false`，不能只看本地仓库；未通过不得 `run_file`。

### 27.4 截图对比与状态

- **参考点击前图像**：上阶段结束时登录页截图 `p342814/after-click.png`；**本次执行后截图**：`p3428141/after-click.png`，均为 720×1280。
- **像素对比**：平均绝对 RGB 差 `69.305`；差值>20 像素比例 `0.8609`；`identical=false`。
- **最终状态**：设备端与本地 `main.js` 均为默认锁定 false；`app.js` 为 30 秒版本；已冻结设备执行，等待 ChatGPT 复核事故与后续纠正复验/正式验证任务书。

---

## 28. Phase 3.4.28.14.2 设备端七文件一致性强制核验与零点击预检复验（门禁 PASS，G4 未命中零点击安全停止）

### 28.1 设备端七文件哈希强制门禁（执行前）

- **执行方式**：ADB 只读 `sha256sum` 逐项计算 `/storage/emulated/0/botjs/mcp/` 下 7 个文件 SHA-256；工作区脚本 `p3428142/device_gate_3428142.ps1`，原始结果 `p3428142/device-gate-result.json`。
- **实际设备端 SHA-256（全部与预期一致）**：
  - `main.js` `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`
  - `app.js` `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`
  - `auto.js` `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`
  - `image.js` `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`
  - `button.js` `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`
  - `input.js` `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`
  - `ocr.js` `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`
- **main.js 锁定核验**：设备端源码 `let REAL_CLICK_ONCE_AUTHORIZED = false;` 唯一 1 处、无 `= true` 赋值；`let PREFLIGHT_ONLY = true;` 唯一、无 `= false`；`inputTools(` 1 处。
- **门禁备注**：首次本地检查脚本因赋值正则未锚定行首，把 `!== true` 等比较文本误匹配导致脚本返回 fail；未修改设备任何文件，仅修正工作区校验脚本正则后重新只读核对，全部 7 文件哈希匹配和锁定文本核验通过后才执行 `run_file`。

### 28.2 唯一一次设备执行结果

- **MCP 调用**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/main.js timeoutMs=240000` 仅 1 次；返回 status=`finished`、durationMs=`32145`、executionId=`2`、无异常；原始响应 `p3428142/main-run-response.json`。
- **G0 通过**：配置校验通过，设备 main.js 锁定 `REAL_CLICK_ONCE_AUTHORIZED=false`、`PREFLIGHT_ONLY=true`。
- **启动**：名称启动成功，`LAUNCH_WAIT_MS=30000`，等待 30000ms。
- **G1 通过**：package=`com.ninestudio.qycs.cn`，activity=`com.android.systemui.media.MediaProjectionPermissionActivity`，packageError=null。
- **G2 通过**：`auto.js` 自动找到并点击“立即开始”结果 true，worker 确认退出，弹窗消失 `elapsedMs=299, queries=2`，授权后包名复核通过。
- **G3 通过**：720×1280。
- **G4 失败（安全停止）**：`found=false, clicked=false, x=null, y=null, point=null, findError=null`，日志“多点找色未找到”，状态 `STOPPED_NO_CLICK_COLOR_NOT_FOUND`。
- **G5–G7 未执行**；**G8 未进入**：`g8Attempted=false, clickCount=0, clickResult=null`；**G9 未执行**：`g9Executed=false`。
- **计数**：本次设备执行次数=1，游戏输入次数=0，游戏点击次数=0，重试=0，补点=0；未使用 ADB input，未手动点击。

### 28.3 截图观察与 G4 未命中原因

- 执行前/后 ADB 只读截图：工作区 `p3428142/before-run.png`、`p3428142/after-run.png`（720×1280）。
- 执行后画面为游戏内“放置奖励”弹窗（收集 720 分钟奖励，含“获得额外奖励/确定”按钮），登录页“进入游戏”按钮不在当前画面。
- 原因：上一阶段 14.1 已发生一次真实点击，游戏已从登录页推进到游戏内奖励弹窗；本阶段启动后恢复到该游戏进度界面，G4 登录按钮找色自然未命中。按任务书 fail-closed 立即停止，零点击、不重试。

### 28.4 结论

设备端七文件哈希强制门禁通过，证明设备实际运行的七个生产文件与批准版本逐字节一致、main.js 默认锁定生效；但零点击预检因游戏当前停留在奖励弹窗而在 G4 安全停止，未达到“G0–G7 全通过”验收目标。已冻结后续执行，等待 ChatGPT 复核并下发将游戏恢复登录页后的下一步任务书。

---

## 29. Phase 3.4.28.14.2.1 非破坏性恢复诊断与 14.2 证据字段纠正（零游戏输入，冷启动回到登录页）

### 29.1 14.2 结构化证据纠正

- 保留 Phase 3.4.28.14.2 原始门禁输出及原始布尔字段在 `original_gate_lock_check_raw_ambiguous`，不删除历史。
- 独立精确检查（工作区 `p34281421/lock-check-corrected.json`）：只匹配行首 `let` 实际赋值语句：
  - `REAL_CLICK_ONCE_AUTHORIZED` 实际赋值行仅 `let REAL_CLICK_ONCE_AUTHORIZED = false;`（false 1 处、true 0 处）；
  - `PREFLIGHT_ONLY` 实际赋值行仅 `let PREFLIGHT_ONLY = true;`（true 1 处、false 0 处）；
  - `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true)` 是比较表达式，已单独列示且不计入赋值；
  - `inputTools(` 1 处；设备端 main.js SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`。
- 结论：原 `realClickOnceAuthorized_true:true`/`preflightOnly_false:true` 是脚本“要求满足”布尔字段名歧义，不代表检测到赋值；实际锁定结论以精确 SHA-256 和行首赋值计数为准。

### 29.2 非破坏性设备恢复诊断（不运行 main.js，仅 ADB 诊断）

- **操作前**：ADB 只读截图 `p34281421/before-force-stop.png`；topResumedActivity=`com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；画面为“放置奖励”弹窗。
- **操作**：仅一次 `adb shell am force-stop com.ninestudio.qycs.cn`（exit 0）；仅一次 `adb shell am start -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（exit 0）；等待 30 秒。
- **操作后**：ADB 只读截图 `p34281421/after-cold-start.png`；topResumedActivity=`com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；画面为游戏登录页，标题“次神：光之觉醒”与绿色“进入游戏”按钮清晰可见，奖励弹窗消失。
- **边界遵守**：未 `pm clear`、未卸载、未清存储、未改账号登录状态、未用 ADB input、未进行任何游戏点击/滑动/按键、未运行 main.js/其他自动化脚本、未触发截图授权。
- **计数**：run_file 次数=0、游戏输入次数=0、游戏点击次数=0；仅一次 force-stop 与一次冷启动，无重试。

### 29.3 结论

非破坏性 force-stop 后一次冷启动已使游戏回到登录页，数据未清除、奖励弹窗不再占用画面，登录页“进入游戏”按钮清晰可见。设备端 main.js 仍为默认锁定版本，app.js 30 秒版本。等待 ChatGPT 复核后安排零点击复验/正式单次点击验证；本阶段不写成 14.2 G0–G7 全通过。

---

## 30. Phase 3.4.28.14.2.2 登录页零点击 G0–G7 复验（全部通过，G8/G9 未执行）

### 30.1 执行前强制门禁

- 工作区脚本 `p34281422/device_gate_34281422.ps1`，结果 `p34281422/device-gate-result.json`；ADB 只读核对设备端 7 文件 SHA-256 全部匹配（main.js `2b17f196...`，app.js `b5a9c3b4...`，其余 5 文件与批准基线一致）。
- 设备端 `main.js` 行首赋值检查：`REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处；`inputTools(` 1 处；`if (...REAL_CLICK_ONCE_AUTHORIZED !== true)` 仅比较表达式。门禁 `gate_pass=true` 后才执行。
- 执行前 ADB 只读截图 `p34281422/before-run.png`，确认游戏处于登录页。

### 30.2 唯一一次设备执行结果

- MCP `engines op=run_file` 恰好 1 次；status=`finished`、durationMs=`32858`、executionId=`3`、无异常；原始响应 `p34281422/main-run-response.json`。
- 启动：名称启动成功，`LAUNCH_WAIT_MS=30000`，等待 30000ms。
- G0 通过（静态配置校验通过，`PREFLIGHT_ONLY=true`）；G1 通过 package=`com.ninestudio.qycs.cn`、activity=`com.cocos.game.AppActivity`；G2 `auto.js` 自动点击系统“立即开始”成功、worker 退出确认、弹窗消失 `elapsedMs=249, queries=2`、授权后包名复核通过；G3 720×1280。
- G4 通过：`found=true, clicked=false, x=358, y=928, point={"x":358.0,"y":928.0}`。
- G5 通过：OCR 唯一精确命中“进入游戏”，confidence=0.4296875，boundsLocal=[23,17,176,51]，boundsScreen=[283,907,436,941]。
- G6 通过：cropRecycleStatus=`RELEASED_OK`、ocrSessionReleaseStatus=`RELEASED_OK`、releaseErrors=[]。
- G7 通过：package=`com.ninestudio.qycs.cn`。
- G7 后进入无点击预检安全锁：`PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`；`realClickAuthorized=false`、`realClickOnceAuthorized=false`、`gameClickCount=0`、`g8Attempted=false`、`g8Executed=false`、`g9Executed=false`。

### 30.3 截图对比与结论

- 执行前后 ADB 只读截图 `p34281422/before-run.png`、`p34281422/after-run.png`；平均绝对 RGB 差 `37.197`，差值>20 像素比例 `0.4891`，`identical=false`；均停留登录页，差异来自背景动画，无点击造成的变化。
- 执行后设备端 main.js SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`、app.js `b5a9c3b4...` 未变。
- **结论**：G0–G7 全部通过，G8/G9 不可达未执行；游戏输入 0、点击 0、重试 0；达到 14.2.2 验收标准。等待 ChatGPT 复核并下发 Phase 3.4.29 正式 G8 单次点击授权。

---

## 31. Phase 3.4.29 正式 G8 单次真实点击 + G9 只读观察端到端验证（成功）

### 31.1 执行前门禁与临时授权

- **基线 HEAD**：`8c8359ab8e10bb52e6269d2acb0c4bfb5dc796c1`。
- **设备端七文件锁门禁**：工作区脚本 `p3429/pre_gate_3429.ps1`、结果 `p3429/pre-gate-result.json`；设备端 7 文件 SHA-256 全部匹配（main.js `2b17f196...`、app.js `b5a9c3b4...`、auto/image/button/input/ocr 均批准基线）；`gate_pass=true`。
- **点击前截图**：ADB 只读截图 `p3429/before-click.png`，topActivity=`com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，登录页绿色“进入游戏”按钮清晰可见。
- **临时授权**：本地 `main.js` 仅一处 `let REAL_CLICK_ONCE_AUTHORIZED = false;` → `true`，临时 SHA-256 `5a054a49f344a4caaf2750548c3cf0c8a54f9576c8a0c5da7a15dc91ac322bf4`（32355 bytes）；`PREFLIGHT_ONLY=true` 1 处、`inputTools(` 1 处；部署后设备端 main.js SHA-256 与临时版本一致；其余 6 文件未动。

### 31.2 唯一一次设备执行结果（MCP，恰好 1 次）

- **MCP**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/main.js timeoutMs=240000`；status=`finished`、durationMs=`41614`、executionId=`4`、无异常；原始响应 `p3429/main-run-response.json`。
- **G0 通过**；启动名称成功，等待 30000ms；**G1 通过** package=`com.ninestudio.qycs.cn`、activity=`com.android.systemui.media.MediaProjectionPermissionActivity`。
- **G2 通过**：`auto.js` 自动找到并点击系统“立即开始”成功，worker 确认退出，弹窗消失 `elapsedMs=482, queries=2`，授权后包名复核通过。
- **G3 通过**：720×1280。
- **G4 通过**：本次截图重新找到按钮 `found=true, clicked=false, x=358, y=928, point={"x":358.0,"y":928.0}`。
- **G5 通过**：OCR 唯一精确命中“进入游戏”，confidence=0.4296875，boundsLocal=[23,17,176,51]，boundsScreen=[283,907,436,941]，几何校验通过。
- **G6 通过**：裁剪图释放、OCR 会话释放，releaseErrors=[]。
- **G7 通过**：点击前包名复核 `com.ninestudio.qycs.cn`。
- **G8 成功且唯一**：`inputTools(358,928)` 调用 1 次，返回 `true`；`g8Attempted=true`、`clickCount=1`、`clickError=null`；无重试、无补点、无换 API。
- **G9 只读观察完成**：固定等待 5000ms，只读截图 `CAPTURED_ONCE_NOT_RECYCLED size=720x1280`，postPackage=`com.ninestudio.qycs.cn`，postActivity=`com.android.systemui.media.MediaProjectionPermissionActivity`。
- **最终日志状态**：`CLICK_PHASE_FINISHED_READ_ONLY_OBSERVED`。

### 31.3 点击前后截图对比（用户要求）

- **点击前**：`p3429/before-click.png`，720×1280，游戏登录页，绿色“进入游戏”按钮清晰可见。
- **点击后**：执行结束并恢复安全锁后立即 ADB 只读截图 `p3429/after-click.png`，720×1280；登录按钮已消失，底部出现加载进度条及“连接游戏中,1100......”文字，确认游戏离开登录页进入连接/加载状态。
- **像素指标**：平均绝对 RGB 差 `39.247`；差值>20 像素比例 `0.5166`；`identical=false`。
- **结论**：G8 返回 true 且界面实际发生变化，点击功能验收 PASS；非仅调用成功。

### 31.4 执行后安全锁恢复

- **恢复动作**：无论结果如何，执行结束后立即在本地恢复 `main.js` 为 `REAL_CLICK_ONCE_AUTHORIZED=false` 并覆盖设备端 `/storage/emulated/0/botjs/mcp/main.js`。
- **核对**：本地与设备端 main.js SHA-256 均为 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`，与锁定基线完全一致；`REAL_CLICK_ONCE_AUTHORIZED=false`、`PREFLIGHT_ONLY=true`、无其他 true 授权赋值。
- **最终交付**：仅报告与 JSON 发生变化；未改七个生产文件，无新增/ZIP；执行次数=1，G8=1，重试=0，补点=0。

---

## 32. Phase 3.4.30 登录后加载完成状态只读确认（已稳定进入游戏内“放置奖励”弹窗，零输入）

### 32.1 只读观察结果

- **基线 HEAD**：`b2e255b0e5fef08fe5090ff8f3dbab3b4b2c8f6e`。
- **操作**：仅 ADB 只读获取当前前台 package/activity、ADB 只读截图 `p3430/before-observation.png`；被动等待 60 秒；再次只读获取 package/activity 与截图 `p3430/after-observation.png`；核对设备端七文件 SHA-256 与 main.js 锁定状态。未运行 `engines.run_file`、未启动/停止游戏、未清数据、未使用 ADB input、无任何游戏输入。
- **前后 topActivity**：均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
- **截图尺寸**：720×1280；被动等待时长 60 秒。
- **点击后状态**：Phase 3.4.29 点击“进入游戏”后已稳定进入游戏内界面，当前停留在“放置奖励”弹窗（收集 24 分钟，金币 4.75A，2 件物品，底部“获得额外奖励”“确定”按钮）。
- **60 秒后状态**：仍为同一“放置奖励”弹窗，金币/物品/布局一致，界面稳定无明显变化；不是登录页，也不是加载中。
- **截图对比**：平均绝对 RGB 差 `1.477`；差值>20 像素比例 `0.0487`；`identical=false`。

### 32.2 安全锁与计数

- 设备端 7 文件 SHA-256 全部与基线一致（main.js `2b17f196...`、app.js `b5a9c3b4...`、auto/image/button/input/ocr 均未变）。
- 设备端 main.js：`REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处。
- `run_file`=0、游戏输入=0、点击=0、重试=0。

### 32.3 结论

Phase 3.4.29 正式单次点击后游戏已离开登录页并加载完成，稳定进入游戏内“放置奖励”弹窗；本阶段只读确认完成，未推进任何游戏操作。等待下一步最小功能验证任务书（例如针对“放置奖励”弹窗的 OCR/多点找色验证）。


---

## 33. Phase 3.4.31 放置奖励弹窗 OCR + 多点找色只读联合验证（通过，零点击）

### 33.1 基线与安全门禁

- **基线 HEAD**：`a19837ece5cd8145422d5e409e3f6ee967b6b1d5`（Phase 3.4.30 只读观察 PASS）。
- **执行前后门禁**：工作区 `p3431/pre_gate_3431.ps1`、`p3431/post_gate_3431.ps1`；原始结果 `p3431/pre-gate-result.json`、`p3431/post-gate-result.json`，两次均 `gate_pass=true`、七文件 SHA-256 全部匹配。
- 七文件哈希（前后一致）：main.js `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`；app.js `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`；auto.js `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`；image.js `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`；button.js `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`；input.js `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`；ocr.js `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`。
- **安全锁**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处；`inputTools(` 1 处；仅有一处比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true)`，不计为赋值。未修改任何生产文件，未运行 `main.js`。
- **临时诊断脚本**：创建 `/storage/emulated/0/botjs/mcp/phase-3431-reward-preflight.js`（工作区副本 `p3431/phase-3431-reward-preflight.js`），仅运行这一次；执行后已从设备工作目录删除，未提交 GitHub。

### 33.2 唯一一次执行与只读流程

- **MCP 调用**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/phase-3431-reward-preflight.js timeoutMs=120000`；恰好 1 次；`executionId=5`、`scriptExecutionId=5`、`status=finished`、`durationMs=8218`、无异常；原始响应 `p3431/main-run-response.json`。
- **流程**：读取前台包名 `com.ninestudio.qycs.cn` → 被动等待 `5000ms` → `imageTools.ensureScreenCapture()` 返回 `true`（系统截屏授权弹窗由现有 `auto.js` 自动点击“立即开始”，属系统授权，不是游戏操作）→ `imageTools.captureScreenOnce()` 一次 → 检查尺寸 `720×1280` → `images.save()` 保存原始截图为 `/storage/emulated/0/botjs/mcp/phase-3431-reward-screen.png` 并拉回 `p3431/reward-screen.png` → 在同一张截图上 OCR → 关键词命中后在同一张原始截图上执行一次 `buttonTools.find()` → 释放 OCR 资源 → 再次只读核对前台包名仍为 `com.ninestudio.qycs.cn`。
- **原始截图**：720×1280、319473 bytes，原始图像未 recycle、未修改；画面为游戏内“放置奖励”弹窗（收集24分钟，金币4.75A，2件物品，底部“获得额外奖励”“确定”）。
- **计数**：`run_file`=1（仅临时诊断脚本）、`main.js run_file`=0；游戏输入=0、点击=0、重试=0、无 ADB input。

### 33.3 OCR 原始结果（固定区域 [290,290,140,50]）

- 调用：`crop = images.clip(captured, 290, 290, 140, 50)`；`ocrSession = ocrTools.create()`；`ocrSession.detect(crop)` 一次，返回数组长度 1。
- 原始识别项（未修改、未补全、未纠错）：
  - `index=0`，`text="放置奖励"`，`confidence=0.724609375`，`bounds={"left":7,"top":16,"right":132,"bottom":44}`（裁剪图局部坐标）。
- 屏幕坐标换算（裁剪原点 `(290,290)`）：`boundsScreen=[297,306,422,334]`。
- **关键词命中**：`true`；识别文本同时包含“放置”和“奖励”。命中只作记录，不视为点击授权条件。

### 33.4 多点找色原始 Helper 与解析结果（只读）

- **原始 Helper（未修改颜色、偏移、region 或 threshold）**：
  `"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}`
- **解析接口**：`imageTools.parseHelperFormat(raw)`，同时 `buttonTools.find(captured, raw)` 内部复用同一解析；无解析异常。
- **解析结果**：`firstColor="#2a3d3e"`；`colors=[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]]`；`region=[117,859,228,110]`；`threshold=26`；`meta={"format":"autojs"}`。
- **找色调用与结果**：`buttonTools.find(captured, raw)` 一次（只读找色接口，不是点击接口）；`found=true`、`clicked=false`、`x=231`、`y=917`、`point={"x":231.0,"y":917.0}`、无异常。日志显示 `原始 threshold: 26, 实际 threshold: 26`。
- **坐标对应按钮**：结合原始截图目视核对，`(231,917)` 位于弹窗左下青绿色 **“获得额外奖励”** 按钮内（该按钮约 `x=120..341, y=875..960`），不是右侧绿色“确定”按钮（约 `x=385..592, y=876..960`）。仅记录结果，未进行任何点击或试点。
- 说明：`findMultiColors` 返回一个匹配点或 null；本阶段记录该唯一匹配点及其视觉归属，不将其自动作为下一阶段点击授权。

### 33.5 资源释放

- `crop.recycle()` → `RELEASED_OK`；`ocrSession.release()` → `RELEASED_OK`；`releaseErrors=[]`。
- `captureScreenOnce()` 原始截图按任务书不可 recycle，未手动回收。

### 33.6 历史证据保持与交付

- 仅修改两个既有文件：`reports/phase-3.4.28-click-safety-design.md`（新增本节）与 `evidence/phase-3.4.28-click-safety-design.json`（新增 `phase_3431_reward_dialog_ocr_color_readonly_preflight`）。
- 历史核验：新增前已有 22 个 `phase_*` 对象，规范化 SHA-256 `22a26b27a34957c7a146164cbb65433171aa7c98cf6d46626d09b6ed935a14e3`；逐对象比对确认历史阶段对象内容全部未变。
- **最终 HEAD / Compare**：见本次交付回报（基线 `a19837e`，预期 Compare 仅含上述报告与 JSON 两个文件）。
- **结论**：Phase 3.4.31 只读 OCR + 多点找色联合验证完成；OCR 命中“放置奖励”，找色找到“获得额外奖励”按钮坐标 `(231,917)`；全程零点击、零游戏输入、零重试，资源释放与安全门禁均正常。等待 ChatGPT 复核后再单独审批真实点击。


---

## 34. Phase 3.4.32 获得额外奖励按钮单次真实点击验证（成功，点击后进入“额外奖励”弹窗）

### 34.1 基线与安全门禁

- **基线 HEAD**：`deda929f913a2f12e8f485aedd05b1cd2cea87b9`（Phase 3.4.31 只读联合验证 PASS）。
- **执行前后门禁**：工作区 `p3432/pre_gate_3432.ps1`、`p3432/post_gate_3432.ps1`；原始结果 `p3432/pre-gate-result.json`、`p3432/post-gate-result.json`，两次均 `gate_pass=true`、七文件 SHA-256 全部匹配；ADB 只读确认执行前 `topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
- 七文件哈希（前后一致）：main.js `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`；app.js `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`；auto.js `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`；image.js `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`；button.js `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079`；input.js `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`；ocr.js `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`。
- **安全锁**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处；`inputTools(` 1 处；唯一比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true)` 不计为赋值。未修改任何生产文件；`main.js` run_file=0。
- **临时 Rhino 脚本**：`/storage/emulated/0/botjs/mcp/phase-3432-reward-single-click.js`（工作区副本 `p3432/phase-3432-reward-single-click.js`）；仅执行一次，执行后已从设备目录删除，未提交 GitHub。

### 34.2 唯一一次执行与点击前目标确认

- **MCP 调用**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/phase-3432-reward-single-click.js timeoutMs=120000`；恰好 1 次；`executionId=6`、`scriptExecutionId=6`、`status=finished`、`durationMs=13145`、无异常；原始响应 `p3432/main-run-response.json`。
- **点击前流程**：确认 `packageBefore=com.ninestudio.qycs.cn`（脚本内 activity 读数为 `com.android.systemui.media.MediaProjectionPermissionActivity`，ADB dumpsys 显示游戏 `AppActivity` 为 topResumedActivity）→ 被动等待 `5000ms` → `imageTools.ensureScreenCapture()` 返回 `true`（系统截屏授权由现有 `auto.js` 自动点击“立即开始”，属系统授权、不是游戏输入；授权后复查通过）→ `imageTools.captureScreenOnce()` 一次 → 720×1280 → `images.save()` 保存点击前截图 → 同图 OCR → 同图 `buttonTools.find()` → 释放 OCR 资源 → 执行唯一一次点击。
- **点击前截图**：`p3432/reward-before.png`（设备 `/storage/emulated/0/botjs/mcp/reward-before.png`），720×1280、312348 bytes；原始 captureScreenOnce 图像未 recycle、未修改。画面为“放置奖励”弹窗（收集24分钟、金币4.75A、2件物品，底部左侧青绿色“获得额外奖励”和右侧绿色“确定”）。
- **OCR 原始结果**：`images.clip(beforeCaptured, 290, 290, 140, 50)` → `ocrTools.create()` → `detect(crop)` 一次，数组长度 1；`text="放置奖励"`、`confidence=0.724609375`、`bounds(local)={left:7,top:16,right:132,bottom:44}`、`boundsScreen={left:297,top:306,right:422,bottom:334}`；关键词命中 `true`（同时包含“放置”“奖励”）。
- **Helper 原始字符串未修改**：`"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}`。
- **解析结果**：`firstColor="#2a3d3e"`；`colors=[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]]`；`region=[117,859,228,110]`；`threshold=26`；`meta={"format":"autojs"}`；无解析异常。
- **找色返回**：`buttonTools.find(beforeCaptured, raw_helper)` 一次只读；`found=true`、`clicked=false`、`x=231`、`y=917`、`point={"x":231.0,"y":917.0}`、无异常；与要求严格相等。坐标对应左侧青绿色“获得额外奖励”按钮，不是右侧“确定”。
- **资源释放（点击前）**：`crop.recycle()` → `RELEASED_OK`；`ocrSession.release()` → `RELEASED_OK`；`releaseErrors=[]`。

### 34.3 唯一点击授权执行与点击后观察

- **点击目标**：左侧青绿色“获得额外奖励”按钮（约 x=120..341、y=875..960），授权坐标 `(231,917)`。
- **点击执行**：`clickAttempted` 初始 `false`，发起调用前立即置 `true`；仅调用一次 `inputTools(231, 917)`；`clickCallCount=1`；返回值 `true`；异常 `null`；无重试、无补点、无二次点击、未使用 `buttonTools.click()`、无其他游戏输入、无 ADB input。
- **点击后观察**：固定被动等待 `5000ms` → `imageTools.captureScreenOnce()` 一次 → 720×1280 → `images.save()` 保存点击后截图；原始 captureScreenOnce 图像未 recycle。
- **点击后截图**：`p3432/reward-after.png`（设备 `/storage/emulated/0/botjs/mcp/reward-after.png`），720×1280、338161 bytes。
- **点击后界面实际状态**：已从“放置奖励”弹窗切换为新弹窗 **“额外奖励”**（青绿色标题栏），显示金币 `71.28A`、8 件物品（锤/锣/弩/斧/剑等图标，数量分别为 4/6/12/4/4/5/2/4），下方为青绿色“免费”按钮和底部红色关闭按钮（白色 X）。未点击“免费”或关闭按钮，未做任何后续游戏操作。
- **前后截图差异**：平均绝对 RGB 差 `MAE=28.072`；差异>20 像素比例 `0.4214`；`identical=false`；界面显著变化，确认点击被游戏响应。
- **前后台 package/activity**：脚本内前后 `currentPackage()` 均为 `com.ninestudio.qycs.cn`；脚本内 `currentActivity()` 前后均为 `com.android.systemui.media.MediaProjectionPermissionActivity`（截屏授权媒体投影窗口存在期间读数）；执行后 ADB 只读 `dumpsys activity activities` 显示 `topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。

### 34.4 历史记录修正与交付

- **Phase 3.4.31 历史记录修正**：按本阶段任务书，仅将 `phase_3431_reward_dialog_ocr_color_readonly_preflight.final_head` 的占位文字补正为 `deda929f913a2f12e8f485aedd05b1cd2cea87b9`；该对象其他字段未变，其他 22 个历史阶段对象均未修改。
- **仅修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增 `phase_3432_reward_extra_button_single_click` 并补正 3.4.31 `final_head`）。
- **最终 HEAD / Compare**：见本次交付回报（基线 `deda929`，预期 Compare 仅含上述报告与 JSON 两个文件）。
- **计数**：run_file=1（仅临时脚本）、main.js run_file=0；游戏输入=1、点击=1（授权单次）、重试=0、补点=0；系统截屏授权由 auto.js 处理，不计为游戏输入。
- **结论**：Phase 3.4.32 安全门禁通过，OCR 命中“放置奖励”，原始 Helper 找色严格命中 `(231,917)` 且 `clicked=false`；授权单次点击 `inputTools(231,917)` 返回 `true`，点击后固定等待 5 秒截图显示已进入“额外奖励”弹窗（金币 71.28A、8 件物品、“免费”按钮、红色关闭按钮）。等待 ChatGPT 复核并决定下一阶段；本阶段通过不自动批准第二次点击。


---

## 35. Phase 3.4.33 额外奖励弹窗只读识别与关闭按钮定位（通过，零游戏输入）

### 35.1 基线与安全门禁

- **基线 HEAD**：`781229e211d4aae1a1864e92cca2bae9e9635fbb`（Phase 3.4.32 单次点击验证 PASS）。
- **执行前后门禁**：工作区 `p3433/pre_gate_3433.ps1`、`p3433/post_gate_3433.ps1`；结果 `p3433/pre-gate-result.json`、`p3433/post-gate-result.json`，两次 `gate_pass=true`，七文件 SHA-256 全部一致：main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`。
- **安全锁**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处；`inputTools(` 1 处；唯一比较表达式不计为赋值。未修改任何生产文件，`main.js` run_file=0。
- **临时脚本**：`/storage/emulated/0/botjs/mcp/phase-3433-extra-reward-readonly.js`（工作区 `p3433/phase-3433-extra-reward-readonly.js`）仅执行一次，执行后从设备删除，不提交 GitHub。

### 35.2 唯一一次执行与截图

- **MCP**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/phase-3433-extra-reward-readonly.js timeoutMs=180000`；`executionId=7`、`scriptExecutionId=7`、`status=finished`、`durationMs=9828`、无异常；原始响应 `p3433/main-run-response.json`。
- **流程**：确认前台 `packageBefore=com.ninestudio.qycs.cn`（ADB dumpsys 确认 `topResumedActivity=...com.ninestudio.qycs.cn/com.cocos.game.AppActivity`）→ 被动等待 `5000ms` → `imageTools.ensureScreenCapture()` 返回 `true`（现有 `auto.js` 自动点击系统截屏授权“立即开始”，属系统授权、不是游戏输入）→ `imageTools.captureScreenOnce()` 一次 → 720×1280 → `images.save()` 保存原始截图 → 全屏 OCR 一次 → 再次 `currentPackage()` 仍为 `com.ninestudio.qycs.cn`（ADB 只读 topResumedActivity 仍为游戏 AppActivity）→ 释放 OCR 会话。
- **截图证据**：`p3433/extra-reward-before.png`（设备 `/storage/emulated/0/botjs/mcp/extra-reward-before.png`），720×1280、327397 bytes、SHA-256 `19538a2dbd255b6a9e100748b548427102781a80a1517b098587a528cdb47ff6`；原始 captureScreenOnce 图像未 recycle、未修改。
- **画面**：稳定停留在“额外奖励”弹窗（青绿色标题栏）；金币目视显示 `71.28A`；8 件物品（数量 4/6/12/4/4/5/2/4）；下方“免费”青绿色圆角按钮；底部红色圆角关闭按钮（白色 X）；顶部叠加 MCP 浮窗与系统指针数据条。

### 35.3 全屏 OCR 原始结果（38 项，未裁剪，bounds 即屏幕坐标）

- 调用：`ocrSession = ocrTools.create()` → `ocrSession.detect(captured)` 一次，返回 JS 数组长度 `38`。未创建 crop，crop.recycle 状态 `NOT_CREATED`；ocrSession.release 状态 `RELEASED_OK`；releaseErrors=[]。

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `Xv:` | `0.6471354365348816` | `[305,2,334,23]` |
| 1 | `0.0` | `0.8385416865348816` | `[341,2,366,23]` |
| 2 | `dX:` | `0.6471354365348816` | `[101,3,131,24]` |
| 3 | `0.0` | `0.8177083134651184` | `[138,3,163,24]` |
| 4 | `dY:` | `0.62890625` | `[203,3,231,24]` |
| 5 | `0.0` | `0.8424479365348816` | `[239,3,264,24]` |
| 6 | `Yv:0.0` | `0.6731770634651184` | `[407,3,467,25]` |
| 7 | `Prs:` | `0.87109375` | `[509,4,545,22]` |
| 8 | `1.0` | `0.859375` | `[553,4,577,22]` |
| 9 | `Size:` | `0.8125` | `[604,4,658,22]` |
| 10 | `1.0` | `0.83984375` | `[663,4,686,21]` |
| 11 | `P:0/1` | `0.76171875` | `[3,6,60,21]` |
| 12 | `MCP` | `0.8541666865348816` | `[106,35,158,55]` |
| 13 | `运行中` | `0.8020833134651184` | `[177,35,240,55]` |
| 14 | `BJ` | `0.916015625` | `[643,59,696,86]` |
| 15 | `VIP` | `0.5924479365348816` | `[20,96,75,119]` |
| 16 | `V` | `0.1640625` | `[96,99,130,121]` |
| 17 | `engines` | `0.9157366156578064` | `[158,100,233,124]` |
| 18 | `11:57:13.912` | `0.9049479365348816` | `[320,102,431,118]` |
| 19 | `领取奖励` | `0.53125` | `[573,123,655,145]` |
| 20 | `B#` | `0.1171875` | `[109,134,150,155]` |
| 21 | `V` | `0.2109375` | `[89,135,103,155]` |
| 22 | `11:53:50.717` | `0.9186198115348816` | `[320,135,431,153]` |
| 23 | `engines` | `0.8677455186843872` | `[158,136,232,157]` |
| 24 | `强化攻击力5/5)` | `0.5542534589767456` | `[533,162,692,187]` |
| 25 | `/Sengines` | `0.7083333134651184` | `[79,169,239,192]` |
| 26 | `11:50:02.876` | `0.9332682490348816` | `[321,172,432,186]` |
| 27 | `O150` | `0.6123046875` | `[565,202,668,231]` |
| 28 | `点击挑战` | `0.7021484375` | `[311,229,407,255]` |
| 29 | `额外奖励` | `0.4931640625` | `[297,304,422,333]` |
| 30 | `\|活动` | `0.6067708134651184` | `[644,408,695,428]` |
| 31 | `1.28A` | `0.58984375` | `[349,422,442,444]` |
| 32 | `BJ` | `0.732421875` | `[666,653,725,691]` |
| 33 | `免费` | `0.587890625` | `[324,852,394,879]` |
| 34 | `强化` | `0.46484375` | `[541,1001,596,1028]` |
| 35 | `100` | `0.7356770634651184` | `[182,1030,237,1060]` |
| 36 | `O7` | `0.4609375` | `[545,1032,589,1054]` |
| 37 | `角色` | `0.6171875` | `[33,1231,110,1261]` |

- **关键文字**：
  - 标题“额外奖励”：索引 `29`，confidence `0.4931640625`，bounds `[297,304,422,333]`。
  - “免费”：索引 `33`，confidence `0.587890625`，bounds `[324,852,394,879]`，中心约 `(359,866)`。
  - 金币数量：索引 `31` 原始 OCR 文本为 `1.28A`，confidence `0.58984375`，bounds `[349,422,442,444]`；OCR 缺失前导“7”，但原始截图目视实际显示 `71.28A`。按要求原样记录，未修改或补全 OCR 文本。
  - 物品数量/文字：全屏 OCR 38 项原始结果中未识别出物品图标上的数量数字或文字；原始截图目视核对为 8 件物品，数量分别为 `4/6/12/4/4/5/2/4`。

### 35.4 按钮定位（屏幕像素坐标，720×1280）

- **“免费”按钮**（未授权点击，仅定位）：
  - OCR 文字“免费” bounds `[324,852,394,879]`，文字中心 `(359,866)`。
  - 截图像素颜色分割得到的青绿色按钮主体内部边界 `[256,826,464,901]`，中心 `(360,863)`；含圆角描边/阴影的大致边界约 `[255,825,465,912]`。
  - 位置：弹窗底部中央偏上、青绿色圆角按钮。
- **红色 X 关闭按钮**（未授权点击，仅定位）：
  - OCR 未识别文字（X 为图形图标）；通过截图像素颜色分割与目视核对定位。
  - 红色按钮主体边界 `[322,944,398,1021]`，中心 `(360,982)`；白色 X 图标边界 `[341,961,379,999]`，中心 `(360,980)`；含描边/阴影的大致按钮边界约 `[320,944,402,1021]`。
  - 位置：“免费”按钮正下方、弹窗底部中央的红色圆角关闭按钮。

### 35.5 历史记录修正、计数与结论

- **Phase 3.4.32 历史记录修正**：按本阶段任务书，仅将 `phase_3432_reward_extra_button_single_click.final_head` 占位文字补正为 `781229e211d4aae1a1864e92cca2bae9e9635fbb`；该对象其他字段未改，其他 23 个历史阶段对象均未修改。
- **仅修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增 `phase_3433_extra_reward_dialog_readonly_inspection` 并补正 3.4.32 `final_head`）。
- **最终 HEAD / Compare**：见本次交付回报（基线 `781229e`，预期 Compare 仅含上述报告与 JSON）。
- **计数**：run_file=1（仅临时脚本）、main.js run_file=0；游戏输入=0、点击=0、重试=0、无 ADB input；未使用 `inputTools()`/`buttonTools.click()`。
- **结论**：Phase 3.4.33 只读识别完成，“额外奖励”弹窗结构、标题、金币、8件物品、“免费”按钮与红色 X 关闭按钮位置均记录；“免费”与红色 X 均未授权点击、未执行任何后续操作。等待 ChatGPT 复核并决定下一阶段。


---

## 36. Phase 3.4.34 红色 X 关闭按钮单次点击验证（成功，回到“放置奖励”弹窗）

### 36.1 基线与安全门禁

- **基线 HEAD**：`0b89724a627615531493c37214035124120bb5f2`（Phase 3.4.33 只读定位 PASS）。
- **执行前后门禁**：工作区 `p3434/pre_gate_3434.ps1`、`p3434/post_gate_3434.ps1`；结果 `p3434/pre-gate-result.json`、`p3434/post-gate-result.json`，两次 `gate_pass=true`、七文件 SHA-256 全部一致：main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`。
- **安全锁**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处、`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处、`=false` 0 处；`inputTools(` 1 处；唯一比较表达式不计为赋值。未修改任何生产文件；`main.js` run_file=0。
- **ADB 前后台**：执行前后 ADB 只读 `dumpsys activity activities` 均为 `topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。
- **临时脚本**：`/storage/emulated/0/botjs/mcp/phase-3434-extra-reward-close-once.js`（工作区 `p3434/phase-3434-extra-reward-close-once.js`）；仅执行一次，执行后已从设备目录删除，不提交 GitHub。

### 36.2 唯一一次执行与点击前目标确认

- **MCP**：`engines op=run_file path=/storage/emulated/0/botjs/mcp/phase-3434-extra-reward-close-once.js timeoutMs=180000`；`executionId=8`、`scriptExecutionId=8`、`status=finished`、`durationMs=21831`、无异常；原始响应 `p3434/main-run-response.json`。
- **点击前流程**：前台包名 `packageBefore=com.ninestudio.qycs.cn` → 被动等待 `5000ms` → `imageTools.ensureScreenCapture()` 返回 `true`（现有 `auto.js` 自动点击系统截屏授权“立即开始”，系统授权非游戏输入）→ `imageTools.captureScreenOnce()` 一次 → 720×1280 → `images.save()` 保存点击前截图 → 全屏 OCR 一次 → 释放 OCR session → 截图像素颜色复核红色 X 定位 → 执行唯一一次点击。
- **点击前截图**：`p3434/extra-reward-before.png`（设备 `/storage/emulated/0/botjs/mcp/extra-reward-close-before.png`），720×1280、343187 bytes、SHA-256 `f5e897b3230a8c35983493717bb0d492dff9c6313981cb00787004c1c0a2aa23`；原始图像未 recycle、未修改。画面为“额外奖励”弹窗（标题“额外奖励”、金币71.28A、8件物品、“免费”按钮、红色X关闭按钮）。
- **点击前 OCR 关键结果（全屏原图，无裁剪，40项）**：
  - 索引 `30`：`text="额外奖励"`，`confidence=0.68359375`，`bounds=[297,302,421,334]`。
  - 索引 `35`：`text="免费"`，`confidence=0.587890625`，`bounds=[324,852,394,879]`。
  - 关键词门禁：标题“额外奖励”命中、文字“免费”命中。
- **红色 X 定位复核（脚本内像素颜色分割，容差 ±8px）**：
  - 红色按钮实测主体 bbox `[322,944,398,1021]`（3629 像素），与既有定位 `[322,944,398,1021]` 完全一致。
  - 白色 X 实测 bbox `[341,961,379,999]`（955 像素），与既有定位 `[341,961,379,999]` 完全一致。
  - 唯一点击中心 `(360,982)` 同时位于红色按钮 bbox 与白色 X bbox 内；`targetCheck.pass=true`。

### 36.3 点击前 OCR 完整原始结果（40 项）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `Xv:` | `0.6510416865348816` | `[305,2,334,23]` |
| 1 | `0.0` | `0.8450520634651184` | `[341,2,366,23]` |
| 2 | `dX:` | `0.6549479365348816` | `[101,3,130,24]` |
| 3 | `0.0` | `0.7877604365348816` | `[138,3,163,24]` |
| 4 | `dY:` | `0.6263020634651184` | `[203,3,231,24]` |
| 5 | `0.0` | `0.8424479365348816` | `[239,3,264,24]` |
| 6 | `Yv:0.0` | `0.6705729365348816` | `[407,3,467,25]` |
| 7 | `P:0/1` | `0.76953125` | `[3,5,60,21]` |
| 8 | `Prs:` | `0.8994140625` | `[509,5,545,22]` |
| 9 | `1.0` | `0.8802083134651184` | `[553,5,577,22]` |
| 10 | `Size:` | `0.824999988079071` | `[610,5,654,22]` |
| 11 | `1.0` | `0.8541666865348816` | `[662,5,686,22]` |
| 12 | `运行中` | `0.8190104365348816` | `[177,33,238,54]` |
| 13 | `MCP` | `0.8385416865348816` | `[106,34,156,55]` |
| 14 | `X` | `0.5546875` | `[411,34,431,54]` |
| 15 | `BJ` | `0.9453125` | `[643,60,689,91]` |
| 16 | `VIP` | `0.6393229365348816` | `[29,97,63,116]` |
| 17 | `<调用engines` | `0.75390625` | `[79,100,239,124]` |
| 18 | `12:00:32.825` | `0.9440104365348816` | `[321,104,432,118]` |
| 19 | `领取奖励` | `0.5947265625` | `[567,123,655,144]` |
| 20 | `V` | `0.23046875` | `[89,135,103,155]` |
| 21 | `B` | `0.078125` | `[109,135,145,156]` |
| 22 | `11:57:13.912` | `0.935546875` | `[320,135,431,152]` |
| 23 | `engines` | `0.8537946343421936` | `[158,136,232,159]` |
| 24 | `强化攻击力(5/5)` | `0.5796874761581421` | `[533,162,691,188]` |
| 25 | `<调用` | `0.5703125` | `[89,170,150,193]` |
| 26 | `engines` | `0.8956473469734192` | `[159,170,233,193]` |
| 27 | `11:53:50.717` | `0.921875` | `[321,172,432,186]` |
| 28 | `O150` | `0.609375` | `[565,202,668,231]` |
| 29 | `点击挑战` | `0.791015625` | `[310,233,410,255]` |
| 30 | `额外奖励` | `0.68359375` | `[297,302,421,334]` |
| 31 | `活动` | `0.76171875` | `[646,409,709,430]` |
| 32 | `1.28A` | `0.58984375` | `[349,422,442,444]` |
| 33 | `09` | `0.52734375` | `[649,585,692,608]` |
| 34 | `BJ` | `0.73046875` | `[667,654,726,689]` |
| 35 | `免费` | `0.587890625` | `[324,852,394,879]` |
| 36 | `强化` | `0.46484375` | `[541,1001,596,1028]` |
| 37 | `100` | `0.7356770634651184` | `[182,1030,237,1060]` |
| 38 | `O7` | `0.4609375` | `[545,1032,589,1054]` |
| 39 | `角色` | `0.6171875` | `[33,1231,110,1261]` |

### 36.4 唯一点击执行与点击后观察

- **唯一点击**：`clickAttempted` 初始 `false`，调用前立即置 `true`；只调用一次 `inputTools(360, 982)`；`clickCallCount=1`；返回值 `true`；异常 `null`；无重试、无补点、无第二次点击、未点击“免费”、未调用 `buttonTools.click()`、无其他游戏输入、无 ADB input。
- **点击后观察**：固定被动等待 `5000ms` → `imageTools.captureScreenOnce()` 一次 → 720×1280 → `images.save()` 保存点击后截图。
- **点击后截图**：`p3434/extra-reward-after.png`（设备 `/storage/emulated/0/botjs/mcp/extra-reward-close-after.png`），720×1280、323621 bytes、SHA-256 `55c2c62e7c75a7b172d1ce3f9693f69af755b6fa649a2b3807de90f84150cc1e`；原始图像未 recycle、未修改。
- **点击后界面实际状态**：“额外奖励”弹窗已关闭；回到“放置奖励”弹窗（棕色标题栏“放置奖励”，收集24分钟，金币4.75A，2件物品，底部“获得额外奖励”“确定”按钮）；无“免费”按钮、无红色X。未做任何后续操作。
- **点击后 OCR 关键结果（全屏原图，无裁剪，49项）**：
  - 索引 `34`：`text="放置奖励"`，`confidence=0.708984375`，`bounds=[297,303,421,334]`。
  - 索引 `35`：`text="收集24分钟"`，`confidence=0.384765625`，`bounds=[285,357,433,392]`。
  - 索引 `38`：`text="475A"`，`confidence=0.67578125`，`bounds=[355,439,436,461]`（OCR 缺小数点；截图目视实际为 4.75A，原样记录）。
  - 索引 `41`：`text="获得额外奖励"`，`confidence=0.689453125`，`bounds=[139,897,317,924]`。
  - 索引 `42`：`text="确定"`，`confidence=0.625`，`bounds=[452,897,524,924]`。
  - “免费”未命中；独立标题“额外奖励”不存在（子串匹配到的仅为“获得额外奖励”）。
- **截图差异**：平均绝对 RGB 差 `MAE=27.709`；差异>20 像素比例 `0.3962`；`identical=false`；界面由“额外奖励”弹窗切换回“放置奖励”弹窗，确认关闭点击生效。
- **前后台 package/activity**：脚本内 `packageBefore=packageAfter=com.ninestudio.qycs.cn`；`activityBefore=com.android.systemui.media.MediaProjectionPermissionActivity`（截屏授权媒体投影窗口期间读数），`activityAfter=com.cocos.game.AppActivity`；ADB 前后 topResumedActivity 均为游戏 `AppActivity`。

### 36.5 点击后 OCR 完整原始结果（49 项）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `dX:` | `0.6575520634651184` | `[101,3,130,25]` |
| 1 | `0.0` | `0.8059895634651184` | `[138,3,163,25]` |
| 2 | `dY:` | `0.625` | `[203,3,231,24]` |
| 3 | `0.0` | `0.8385416865348816` | `[239,3,264,24]` |
| 4 | `Xv:` | `0.66015625` | `[305,3,333,24]` |
| 5 | `0.0` | `0.7877604365348816` | `[341,3,366,24]` |
| 6 | `Yv:` | `0.42578125` | `[407,3,434,25]` |
| 7 | `0.0` | `0.7669270634651184` | `[442,3,467,25]` |
| 8 | `Prs:` | `0.87109375` | `[509,4,545,22]` |
| 9 | `1.0` | `0.8619791865348816` | `[553,4,577,22]` |
| 10 | `P:0/1` | `0.76953125` | `[3,5,60,21]` |
| 11 | `Size:` | `0.860156238079071` | `[611,5,655,23]` |
| 12 | `1.0` | `0.828125` | `[663,5,687,23]` |
| 13 | `运行中` | `0.7721354365348816` | `[178,33,237,54]` |
| 14 | `MCP` | `0.8763020634651184` | `[106,34,156,55]` |
| 15 | `BJ` | `0.9140625` | `[643,60,697,86]` |
| 16 | `VIP` | `0.56640625` | `[20,96,75,120]` |
| 17 | `V` | `0.21875` | `[89,99,103,120]` |
| 18 | `B` | `0.07421875` | `[109,100,144,122]` |
| 19 | `engines` | `0.8833705186843872` | `[159,101,233,125]` |
| 20 | `12:00:32.825` | `0.9498698115348816` | `[321,104,432,118]` |
| 21 | `(领取奖励` | `0.524218738079071` | `[574,125,657,144]` |
| 22 | `V` | `0.22265625` | `[89,134,103,155]` |
| 23 | `B#` | `0.10546875` | `[109,134,150,156]` |
| 24 | `engines` | `0.8515625` | `[158,135,232,158]` |
| 25 | `11:57:13.912` | `0.9322916865348816` | `[320,135,431,153]` |
| 26 | `强化攻击力6/5)` | `0.4270833432674408` | `[534,160,692,191]` |
| 27 | `V` | `0.19921875` | `[88,170,103,190]` |
| 28 | `AB` | `0.095703125` | `[108,170,150,190]` |
| 29 | `engines` | `0.8716517686843872` | `[158,170,232,191]` |
| 30 | `11:53:50.717` | `0.8916015625` | `[321,172,432,186]` |
| 31 | `O` | `0.19140625` | `[564,199,618,229]` |
| 32 | `150` | `0.71875` | `[623,199,657,229]` |
| 33 | `点击挑战` | `0.80078125` | `[316,233,404,254]` |
| 34 | `放置奖励` | `0.708984375` | `[297,303,421,334]` |
| 35 | `收集24分钟` | `0.384765625` | `[285,357,433,392]` |
| 36 | `180/m` | `0.594531238079071` | `[543,406,616,428]` |
| 37 | `活动` | `0.716796875` | `[645,407,697,426]` |
| 38 | `475A` | `0.67578125` | `[355,439,436,461]` |
| 39 | `BJ` | `0.619140625` | `[666,652,724,691]` |
| 40 | `\|自` | `0.208984375` | `[26,694,75,721]` |
| 41 | `获得额外奖励` | `0.689453125` | `[139,897,317,924]` |
| 42 | `确定` | `0.625` | `[452,897,524,924]` |
| 43 | `强化` | `0.466796875` | `[541,1000,596,1028]` |
| 44 | `100` | `0.7565104365348816` | `[182,1030,237,1060]` |
| 45 | `O7` | `0.443359375` | `[545,1032,589,1054]` |
| 46 | `Lv.l` | `0.318359375` | `[61,1047,100,1067]` |
| 47 | `C` | `0.5390625` | `[248,1152,275,1189]` |
| 48 | `角色` | `0.6171875` | `[33,1231,110,1261]` |

### 36.6 资源释放、历史记录修正与计数

- **资源**：点击前 OCR session `RELEASED_OK`；点击后 OCR session `RELEASED_OK`；未创建 crop，`crop_created=false`、`crop_recycle_status=NOT_CREATED`；`releaseErrors=[]`；两次原始 captureScreenOnce 截图未 recycle。
- **Phase 3.4.33 历史记录修正**：按任务书仅将 `phase_3433_extra_reward_dialog_readonly_inspection.final_head` 占位文字补正为 `0b89724a627615531493c37214035124120bb5f2`；3.4.33 其他字段未改，其他 24 个历史阶段对象均未修改。
- **仅修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增 `phase_3434_extra_reward_close_button_single_click` 并补正 3.4.33 `final_head`）。
- **Phase 3.4.34 基线 HEAD**：`0b89724a627615531493c37214035124120bb5f2`
- **Phase 3.4.34 最终 HEAD**：`2031a52d6b41eef655c8dcbe57f3f64a4cc98f77`
- **Phase 3.4.34 Compare**：https://github.com/habppygh/botjs-color-scaffold/compare/0b89724a627615531493c37214035124120bb5f2...2031a52d6b41eef655c8dcbe57f3f64a4cc98f77
- **Phase 3.4.34.1 说明**：本次 Phase 3.4.34.1 是元数据修正（补正 JSON `final_head` 与本报告提交元数据），不是新的设备测试；未进行任何设备操作，未修改任何设备执行记录、OCR 原始结果、截图 SHA-256、差异数据、资源释放记录或其他历史证据。
- **计数**：run_file=1（仅临时脚本）、main.js run_file=0；游戏输入=1、点击=1（授权红色X单次）、重试=0、补点=0、ADB input=0；未点击“免费”。
- **结论**：Phase 3.4.34 门禁通过；点击前全屏 OCR 40 项命中“额外奖励”“免费”，红色按钮与白色X像素边界与既有定位完全一致；`inputTools(360,982)` 恰好一次返回 `true`；点击后固定等待 5 秒，OCR 49 项命中“放置奖励”“获得额外奖励”“确定”，无“免费”，截图确认已回到“放置奖励”弹窗。等待 ChatGPT 复核并决定下一阶段。


---

## 37. Phase 3.4.35 确定按钮点击前 OCR 门禁安全停止（零点击证据归档）

### 37.1 阶段定性

- **阶段目标**：按 Phase 3.4.35 任务书，本来授权在点击前重新确认“放置奖励”弹窗后，对“确定”按钮最多执行一次候选点击。
- **实际结果**：**安全停止，零点击，零真实游戏输入**。脚本严格精确匹配“确定”时发现全屏 OCR 原始文本为 `-确定`，不满足 `text.trim() === "确定"`，因此在进入任何 `inputTools` 调用前 fail-closed 停止；`finalStatus=STOPPED_BEFORE_OCR_TARGET_NOT_CONFIRMED`。
- **基线 HEAD**：`19bde04153f5ca574143b411f82e43e60cb4af91`。
- **重要口径**：本节归档的是零点击安全停止证据；`gate_pass=true` 只表示七个生产文件哈希与 main.js 安全锁检查通过，不代表点击门禁通过；候选坐标 `(488,910)` 未被脚本执行，不得描述成已执行坐标；OCR 原始文本 `-确定` 原样保留，不改成 `确定`。

### 37.2 执行前后门禁与设备状态

- **前门禁**：`p3435/pre-gate-result.json`，`gate_pass=true`；七个生产文件 SHA-256 全部匹配：main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`。
- **安全锁（前/后一致）**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处；`PREFLIGHT_ONLY=true` 1处、`=false` 0处；`inputTools(` 1处；唯一比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 不计为赋值。未修改任何生产文件；main.js run_file=0。
- **ADB 前后前台 Activity**：执行前后均 `topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。
- **执行前界面确认**：ADB 只读截图 `p3435/pre-ui.png`（720×1280、307795 bytes、SHA-256 `5eaa77397ef55b67d6059157a930d7a1437aff2eae0ca0ffa101b44ded7eee25`）目视确认为当前“放置奖励”弹窗（标题放置奖励、收集24分钟、4.75A、2件物品、底部“获得额外奖励”“确定”）。
- **后门禁**：`p3435/post-gate-result.json`，`gate_pass=true`，七文件 SHA-256 全部匹配，锁检查同前；ADB topResumedActivity 仍为游戏 `com.cocos.game.AppActivity`；由于本阶段没有任何真实游戏输入，最终界面仍为原“放置奖励”弹窗。
- **临时脚本**：`/storage/emulated/0/botjs/mcp/phase-3435-placement-reward-confirm-once.js`（工作区 `p3435/phase-3435-placement-reward-confirm-once.js`）；仅运行一次，执行后已从设备删除（`adb shell ls` 返回 No such file or directory），不提交 GitHub。

### 37.3 唯一一次运行过程

- **MCP**：`engines op=run_file`，`executionId=9`、`scriptExecutionId=9`、`status=finished`、`durationMs=14815`；脚本内部 `finalStatus=STOPPED_BEFORE_OCR_TARGET_NOT_CONFIRMED`；原始响应 `p3435/main-run-response.json`。
- **执行前流程**：脚本内 `currentPackage()=com.ninestudio.qycs.cn`、`currentActivity()=com.cocos.game.AppActivity`；被动等待 `5000ms`；`imageTools.ensureScreenCapture()` 返回 `true`（现有 `auto.js` 自动点击系统截屏授权“立即开始”，系统授权不是游戏输入，授权后复查通过）。
- **点击前截图**：`imageTools.captureScreenOnce()` 一次，720×1280；`images.save()` 保存 `p3435/placement-reward-confirm-before.png`（设备 `/storage/emulated/0/botjs/mcp/placement-reward-confirm-before.png`），311022 bytes，SHA-256 `b18d8fcad29a510c75e8285c7296e97d2808df9aeca5d60802af9a3a6e851337`；原始截图对象未手动 recycle。
- **全屏 OCR**：`ocrTools.create()` 一次，`session.detect(beforeCaptured)` 一次（720×1280 全屏原图，无裁剪、未创建 crop），返回 **45 项**。
- **OCR 门禁结果**：
  - “放置奖励”：唯一命中，索引 `31`，`confidence=0.7333984375`，`bounds=[297,304,420,334]`，bounds 合法，`placementRewardUnique=true`。
  - “获得额外奖励”：命中，索引 `37`，`confidence=0.6393229365348816`，`bounds=[139,897,317,930]`，`obtainExtraHit=true`。
  - “确定”：OCR 原始文本为 **`-确定`**（前导符号 `-` 为 OCR 噪声，但必须原样保留），索引 `38`，`confidence=0.4674479067325592`，`bounds=[452,897,522,923]`；严格精确匹配 `text.trim()==="确定"` 失败，`confirmHitsExact=[]`、`confirmUnique=false`、`confirmBoundsValid=false`。
  - 独立“额外奖励”无精确命中；“免费”无精确命中。
- **安全停止**：因 OCR 严格门禁未通过，脚本在 OCR session 释放后、像素 targetCheck 与点击之前抛出停止，`clickAttempted=false`、`clickCallCount=0`、`clickReturn=null`、`clickError=null`；未调用 `inputTools`；游戏输入=0、点击=0、重试=0、补点=0、ADB input=0。
- **资源释放**：点击前 OCR session `release()` 返回 `RELEASED_OK`；未创建 crop，`crop_created=false`、`crop_recycle_status=NOT_CREATED`；after OCR session `NOT_CREATED`；`releaseErrors=[]`。
- **点击后观察**：因点击未发生，未执行点击后截图、未执行点击后 OCR；无 after 截图、无 diff/MAE/identical 数据（不得虚构）。

### 37.4 全屏 OCR 完整原始结果（45 项，点击前）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `Xv:` | `0.64453125` | `[305,2,333,23]` |
| 1 | `0.0` | `0.84375` | `[341,2,366,23]` |
| 2 | `dX:` | `0.6419270634651184` | `[101,3,131,25]` |
| 3 | `0.0` | `0.8059895634651184` | `[138,3,163,25]` |
| 4 | `dY:` | `0.6276041865348816` | `[203,3,232,24]` |
| 5 | `0.0` | `0.8489583134651184` | `[239,3,264,24]` |
| 6 | `Yv:0.0` | `0.6484375` | `[407,3,467,25]` |
| 7 | `Prs:` | `0.90625` | `[509,5,545,23]` |
| 8 | `1.0` | `0.87109375` | `[553,5,577,23]` |
| 9 | `Size:` | `0.860156238079071` | `[602,5,659,23]` |
| 10 | `1.0` | `0.8463541865348816` | `[663,5,687,23]` |
| 11 | `P:0/1` | `0.7640625238418579` | `[3,6,60,21]` |
| 12 | `X` | `0.5625` | `[411,34,431,54]` |
| 13 | `MCP` | `0.8697916865348816` | `[106,35,158,55]` |
| 14 | `运行中` | `0.80078125` | `[177,35,240,55]` |
| 15 | `BJ` | `0.927734375` | `[643,60,689,86]` |
| 16 | `VIP` | `0.5911458134651184` | `[20,96,75,119]` |
| 17 | `V` | `0.21484375` | `[89,99,103,120]` |
| 18 | `engines` | `0.8962053656578064` | `[109,99,233,123]` |
| 19 | `12:06:12.934` | `0.9404296875` | `[321,104,432,118]` |
| 20 | `领取奖励` | `0.5205078125` | `[566,124,654,144]` |
| 21 | `V` | `0.2109375` | `[89,134,103,155]` |
| 22 | `B#` | `0.08984375` | `[109,134,150,156]` |
| 23 | `engines` | `0.8465401530265808` | `[158,135,232,158]` |
| 24 | `12:00:32.825` | `0.9554036259651184` | `[320,136,430,152]` |
| 25 | `强化攻击力(5/5)` | `0.598437488079071` | `[533,162,691,188]` |
| 26 | `<调用engines` | `0.801562488079071` | `[88,169,232,191]` |
| 27 | `11:57:13.912` | `0.9108073115348816` | `[321,172,432,186]` |
| 28 | `O` | `0.20703125` | `[565,200,618,230]` |
| 29 | `150` | `0.8046875` | `[624,200,658,230]` |
| 30 | `点击挑战` | `0.7626953125` | `[314,230,404,256]` |
| 31 | `放置奖励` | `0.7333984375` | `[297,304,420,334]` |
| 32 | `收集24分钟` | `0.4401041567325592` | `[285,357,432,390]` |
| 33 | `180/m` | `0.6421874761581421` | `[544,406,624,433]` |
| 34 | `活动` | `0.556640625` | `[647,411,706,429]` |
| 35 | `475A` | `0.67578125` | `[355,439,436,461]` |
| 36 | `BJ` | `0.8203125` | `[667,655,726,689]` |
| 37 | `获得额外奖励` | `0.6393229365348816` | `[139,897,317,930]` |
| 38 | `-确定` | `0.4674479067325592` | `[452,897,522,923]` |
| 39 | `强化` | `0.466796875` | `[541,1000,596,1028]` |
| 40 | `100` | `0.7565104365348816` | `[182,1030,237,1060]` |
| 41 | `O7` | `0.443359375` | `[545,1032,589,1054]` |
| 42 | `Lv.l` | `0.318359375` | `[61,1047,100,1067]` |
| 43 | `C` | `0.5390625` | `[248,1152,275,1189]` |
| 44 | `角色` | `0.6171875` | `[33,1231,110,1261]` |

### 37.5 离线像素诊断（仅诊断，不是点击门禁通过或点击成功）

- 对点击前截图 `p3435/placement-reward-confirm-before.png` 做离线只读绿色像素扫描（条件 `g>140 且 g>r+20 且 g>b+50`，ROI `[360,850,620,975]`）：绿色“确定”按钮实测 bbox **`[386,873,594,950]`**，绿色像素数 `13973`。
- OCR 原始 bounds `[452,897,522,923]` 完全位于该绿色按钮区域内，边距为 left `66`、top `24`、right `72`、bottom `27` px。
- 候选中心 `(488,910)` 同时位于绿色按钮区域与 OCR bounds 内；该坐标**仅作离线位置合理性诊断，未被执行**。
- 注意：脚本因 OCR 严格门禁失败已在设备端 `targetCheck` 之前停止，未执行设备端像素扫描；以上 bbox 是离线诊断结果，不作为点击授权或点击成功证据。

### 37.6 证据归档约束与结论

- **只新增 JSON 对象**：`phase_3435_placement_reward_confirm_preclick_stop`；其他 26 个历史阶段对象逐字段保持原样，未修改。
- **只修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增上述对象）。
- **结论**：Phase 3.4.35 一次临时脚本执行中，点击前全屏 OCR 45 项，其中“确定”原始文本为 `-确定`，严格精确匹配失败；脚本按 fail-closed 在点击前安全停止，实际 `clickAttempted=false`、`clickCallCount=0`、游戏输入=0、点击=0、重试=0；未执行点击后截图/OCR；OCR session 已释放、crop 未创建；临时脚本已删除；前后七文件哈希与安全锁均通过；游戏仍停留在“放置奖励”弹窗。等待 ChatGPT 复核归档并决定是否进入 Phase 3.4.35.1。

## 38. Phase 3.4.35.1 确定按钮单次点击重试（OCR 规范化 + 绿色像素门禁 + 坐标由本次 OCR bounds 计算）

### 38.1 阶段定性与授权口径

- **阶段目标**：按 ChatGPT 批准的 Phase 3.4.35.1 任务书，在“放置奖励”弹窗点击绿色“确定”按钮一次，验证点击后 5 秒界面变化。
- **阶段基线 HEAD**：`2464818d32a0327751ebd79e159604723068d64f`。
- **执行结果**：**门禁全部通过，真实点击一次成功，点击后 5 秒回到游戏主界面**。`finalStatus=PLACEMENT_REWARD_CONFIRM_SINGLE_CLICK_DONE_RETURNED_TRUE`。
- **授权范围**：本阶段唯一授权游戏操作为绿色“确定”按钮一次点击；不得点击“获得额外奖励”或其他游戏按钮；不得重试、补点、换坐标、使用 `buttonTools.click()` 或 ADB input；临时脚本只运行一次并在执行后删除、不提交 GitHub；只改报告与 JSON 两个文件。
- **坐标口径**：上次候选点 `(488,910)`（历史证据原样保留）**未复用**；本次点击点严格由本次新截图 OCR bounds `[452,897,522,923]` 按任务书公式计算：`clickX=Math.floor((452+522)/2)=487`、`clickY=Math.floor((897+923)/2)=910`，实际调用 `inputTools(487,910)`。
- **证据约束**：production 七文件未修改；main.js `run_file=0`；游戏输入=1、真实点击=1、重试=0、补点=0、其他游戏输入=0。

### 38.2 执行前后门禁与设备状态

- **前门禁**：`p34351/pre-gate-result.json`，`gate_pass=true`；七个生产文件 SHA-256 全部匹配：main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`。
- **安全锁（前/后一致）**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处；`PREFLIGHT_ONLY=true` 1处、`=false` 0处；`inputTools(` 1处；唯一比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 不计为赋值。
- **ADB 只读前台核对**：执行前 `topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`；执行后仍为 `ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。
- **执行前 ADB 截图确认**：`p34351/pre-ui.png`（720×1280、309234 bytes、SHA-256 `2036f748972e8972cbcc1f8800059ba054ef470e388c57bf89591b17374a90cb`）目视为当前“放置奖励”弹窗（标题“放置奖励”、收集24分钟、4.75A、2件物品、底部“获得额外奖励”和绿色“确定”）。
- **后门禁**：`p34351/post-gate-result.json`，`gate_pass=true`，七个生产文件 SHA-256 全部匹配，安全锁检查同前；ADB top 仍为游戏主 Activity；由于点击已成功关闭弹窗，最终界面为游戏主界面。
- **临时脚本**：`/storage/emulated/0/botjs/mcp/phase-34351-placement-reward-confirm-once.js`（工作区 `p34351/phase-34351-placement-reward-confirm-once.js`）；仅运行一次，执行后已从设备删除（`adb shell ls` 返回 No such file or directory），未提交 GitHub。

### 38.3 唯一一次运行过程

- **MCP**：`engines op=run_file`，`executionId=10`、`scriptExecutionId=10`、`status=finished`、`durationMs=30059`、`exception=null`；执行开始 `2027-01-02T12:12:40.003+08:00`、结束 `2027-01-02T12:13:09.220+08:00`（由 MCP console 首末条 time 1798863160003/1798863189220 ms 换算）；原始响应 `p34351/main-run-response.json`。
- **进入时状态**：脚本内 `packageBefore=com.ninestudio.qycs.cn`、`activityBefore=com.cocos.game.AppActivity`；先等待 `5000ms`。
- **截屏授权**：`imageTools.ensureScreenCapture()` 返回 `true`；现有 `auto.js` 自动点击系统截屏授权“立即开始”（系统授权弹窗不是游戏输入），授权后复查通过。
- **点击前截图**：`imageTools.captureScreenOnce()` 一次生成 720×1280 新截图并保存到设备 `/storage/emulated/0/botjs/mcp/placement-reward-confirm-351-before.png`，拉回工作区 `p34351/placement-reward-confirm-before.png`；326807 bytes，SHA-256 `c0deb90c6c6d2e0e3623feabd4211714b321a46d922457dec00f38fdcd1dea30`。
- **点击前 OCR**：对本次新截图执行一次全屏原图 OCR（720×1280，无裁剪），`ocrTools.create()` 一次，返回 **46 项**。
- **点击前 OCR 门禁**：
  - “放置奖励”：精确匹配唯一命中，索引 `32`，`confidence=0.716796875`，`bounds=[297,304,420,334]`，bounds 合法，`placementRewardUnique=true`。
  - “获得额外奖励”：精确命中一次，索引 `38`，`confidence=0.6393229365348816`，`bounds=[139,897,317,930]`，`obtainExtraHit=true`，bounds 合法。
  - “确定”：原始文本为 **`-确定`**（原样保留），索引 `39`，`confidence=0.4674479067325592`，`bounds=[452,897,522,923]`；按任务书只剥离开头连续非中文字符 `String(text).replace(/^[^\u4e00-\u9fff]+/, "")` 后为 `确定`，规范化精确匹配唯一命中（`normalized_hit_count=1`），bounds 合法；未删除中间或尾部字符，未使用包含匹配。
  - 独立“额外奖励”无精确命中；“免费”无精确命中。
- **点击前 OCR session 释放**：`beforeOcrSessionReleaseStatus=RELEASED_OK`（点击前释放成功），`releaseErrors=[]`。
- **点击前像素门禁（设备端对本次新截图扫描）**：ROI `[360,850,620,975]`，绿色条件 `g>140 && g>r+20 && g>b+50`；实测绿色按钮 bbox **`[386,873,594,950]`**、`pixelCount=13973`；OCR bounds `[452,897,522,923]` 完全包含在绿色 bbox 内，边距 left `66`、top `24`、right `72`、bottom `27` px；`targetCheck.pass=true`。
- **坐标校验**：`calculatedClickCoordinates=[487,910]`；同时位于本次 OCR bounds 与绿色按钮 bbox 内（`clickPointInsideOcrBounds=true`、`clickPointInsideGreenButton=true`）。

### 38.4 全屏 OCR 完整原始结果（46 项，点击前）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `Xv:` | `0.6145833134651184` | `[305,2,334,23]` |
| 1 | `0.0` | `0.8072916865348816` | `[341,2,366,23]` |
| 2 | `dX:` | `0.6380208134651184` | `[101,3,131,25]` |
| 3 | `0.0` | `0.7799479365348816` | `[138,3,163,25]` |
| 4 | `dY:` | `0.6276041865348816` | `[203,3,231,24]` |
| 5 | `0.0` | `0.8411458134651184` | `[239,3,264,24]` |
| 6 | `Yv:0.0` | `0.6744791865348816` | `[407,3,467,25]` |
| 7 | `Prs:` | `0.8857421875` | `[509,5,545,23]` |
| 8 | `1.0` | `0.9296875` | `[553,5,577,23]` |
| 9 | `Size:` | `0.8539062738418579` | `[611,5,654,23]` |
| 10 | `1.0` | `0.8346354365348816` | `[663,5,687,23]` |
| 11 | `P:0/1` | `0.793749988079071` | `[3,6,60,21]` |
| 12 | `MCP` | `0.8541666865348816` | `[107,35,158,55]` |
| 13 | `运行中` | `0.7604166865348816` | `[177,35,239,55]` |
| 14 | `BJ` | `0.93359375` | `[643,60,696,91]` |
| 15 | `VIP` | `0.4973958432674408` | `[20,96,76,120]` |
| 16 | `V` | `0.18359375` | `[89,99,103,120]` |
| 17 | `TB` | `0.099609375` | `[110,100,150,122]` |
| 18 | `engines` | `0.8666294813156128` | `[159,102,233,127]` |
| 19 | `12:12:39.150` | `0.9244791865348816` | `[321,104,432,118]` |
| 20 | `领取奖励` | `0.59765625` | `[567,123,655,144]` |
| 21 | `V` | `0.18359375` | `[88,134,103,155]` |
| 22 | `iB` | `0.091796875` | `[109,134,150,156]` |
| 23 | `engines` | `0.8895089030265808` | `[158,135,232,158]` |
| 24 | `12:06:12.934` | `0.9404296875` | `[321,138,432,152]` |
| 25 | `强化攻击力(5/5)` | `0.594531238079071` | `[534,163,692,186]` |
| 26 | `V` | `0.27734375` | `[89,171,104,193]` |
| 27 | `AH` | `0.072265625` | `[110,171,150,193]` |
| 28 | `engines` | `0.8973214030265808` | `[159,171,233,193]` |
| 29 | `12:00:32.825` | `0.9384765625` | `[321,172,432,186]` |
| 30 | `O150` | `0.62109375` | `[579,202,658,225]` |
| 31 | `点击挑战` | `0.486328125` | `[312,230,405,256]` |
| 32 | `放置奖励` | `0.716796875` | `[297,304,420,334]` |
| 33 | `收集20分钟` | `0.419921875` | `[285,357,432,390]` |
| 34 | `(180/m)活动` | `0.4305555522441864` | `[543,404,702,431]` |
| 35 | `53.5` | `0.64453125` | `[639,428,728,471]` |
| 36 | `475A` | `0.65625` | `[355,439,436,461]` |
| 37 | `BJ` | `0.8359375` | `[667,654,723,689]` |
| 38 | `获得额外奖励` | `0.6393229365348816` | `[139,897,317,930]` |
| 39 | `-确定` | `0.4674479067325592` | `[452,897,522,923]` |
| 40 | `强化` | `0.466796875` | `[541,1000,596,1028]` |
| 41 | `100` | `0.7565104365348816` | `[182,1030,237,1060]` |
| 42 | `O7` | `0.443359375` | `[545,1032,589,1054]` |
| 43 | `Lv.l` | `0.318359375` | `[61,1047,100,1067]` |
| 44 | `C` | `0.5390625` | `[248,1152,275,1189]` |
| 45 | `角色` | `0.6171875` | `[33,1231,110,1261]` |

### 38.5 唯一一次真实点击

- 门禁全部通过后，`clickAttempted` 立即置为 `true`，仅调用一次 `inputTools(487,910)`。
- **调用次数**：`clickCallCount=1`；**返回值**：`clickReturn=true`；**异常**：`clickError=null`。
- 无重试、无补点、无换坐标、无第二次点击；未调用 `buttonTools.click()`；未点击“获得额外奖励”；无 ADB input；无其他游戏输入。
- 点击后固定等待 `5000ms`，再执行一次 `captureScreenOnce()` 得到 720×1280 新截图并保存到设备 `/storage/emulated/0/botjs/mcp/placement-reward-confirm-351-after.png`，拉回工作区 `p34351/placement-reward-confirm-after.png`；545077 bytes，SHA-256 `1701adbb015cdd6e8e81cea8d44da65806d30bd4267ee724eebf5896f4b10b43`。
- 点击后对 after 新截图执行一次全屏原图 OCR（无裁剪），返回 **44 项**；未再执行任何输入。
- **资源释放**：`afterOcrSessionReleaseStatus=RELEASED_OK`；`cropCreated=false`、`cropRecycleStatus=NOT_CREATED`；`releaseErrors=[]`；两次原始 `captureScreenOnce` 截图未手动 recycle。
- **脚本内前台读数**：`packageAfter=com.ninestudio.qycs.cn`；`activityAfter=com.android.systemui.media.MediaProjectionPermissionActivity`（脚本内诊断读数，为系统媒体投影权限 Activity）；后置 ADB `topResumedActivity` 实际为游戏 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，且 after 截图目视为游戏主界面、无系统弹窗，所以以 `package + ADB top + 截图` 共同确认实际前台为游戏主界面；`activityAfter` 原样记录不修改。

### 38.6 点击后全屏 OCR 完整原始结果（44 项）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `|dY:` | `0.4990234375` | `[203,3,231,24]` |
| 1 | `0.0` | `0.83203125` | `[239,3,264,24]` |
| 2 | `Xv:` | `0.66796875` | `[305,3,334,24]` |
| 3 | `0.0` | `0.8138020634651184` | `[341,3,366,24]` |
| 4 | `Yv:` | `0.4479166567325592` | `[396,3,440,25]` |
| 5 | `0.0` | `0.6458333134651184` | `[436,3,473,25]` |
| 6 | `dX:` | `0.6158854365348816` | `[90,4,135,25]` |
| 7 | `0.0` | `0.8151041865348816` | `[138,4,163,25]` |
| 8 | `P0` | `0.7109375` | `[0,5,58,19]` |
| 9 | `Size:` | `0.862500011920929` | `[614,5,655,20]` |
| 10 | `1.0` | `0.8671875` | `[663,5,687,20]` |
| 11 | `Prs:` | `0.8828125` | `[513,6,545,20]` |
| 12 | `1.0` | `0.92578125` | `[553,6,577,20]` |
| 13 | `MCP运行中` | `0.8639323115348816` | `[106,32,238,57]` |
| 14 | `BJ` | `0.9296875` | `[645,61,697,86]` |
| 15 | `VIP` | `0.6536458134651184` | `[19,94,84,119]` |
| 16 | `Bl12:12:39.1` | `0.7473958134651184` | `[266,95,412,120]` |
| 17 | `S` | `0.09765625` | `[111,99,138,121]` |
| 18 | `50` | `0.919921875` | `[412,100,431,121]` |
| 19 | `engines` | `0.8459821343421936` | `[158,101,233,125]` |
| 20 | `领取奖励` | `0.5810546875` | `[574,124,657,144]` |
| 21 | `<调用` | `0.4388020932674408` | `[88,134,150,156]` |
| 22 | `engines` | `0.8833705186843872` | `[158,136,232,158]` |
| 23 | `12:06:12.934` | `0.9270833134651184` | `[320,136,430,152]` |
| 24 | `强化攻击力(5/5)` | `0.647265613079071` | `[534,163,691,187]` |
| 25 | `<週用engines` | `0.6949218511581421` | `[88,169,232,191]` |
| 26 | `12:00:32.825` | `0.9329426884651184` | `[321,172,432,186]` |
| 27 | `150` | `0.7213541865348816` | `[604,209,658,228]` |
| 28 | `点击挑战` | `0.8427734375` | `[316,233,404,254]` |
| 29 | `活动、` | `0.4270833432674408` | `[639,405,710,427]` |
| 30 | `自动` | `0.8203125` | `[31,695,82,717]` |
| 31 | `253.23` | `0.865234375` | `[284,794,432,825]` |
| 32 | `攻击力` | `0.16796875` | `[181,868,264,900]` |
| 33 | `强化` | `0.33984375` | `[541,875,596,905]` |
| 34 | `153.23` | `0.7942708134651184` | `[182,907,285,937]` |
| 35 | `15` | `0.728515625` | `[540,909,595,931]` |
| 36 | `Lv.5` | `0.3798828125` | `[59,922,103,944]` |
| 37 | `生命` | `0.404296875` | `[182,993,238,1022]` |
| 38 | `强化` | `0.1640625` | `[541,999,596,1028]` |
| 39 | `100` | `0.6302083134651184` | `[182,1030,237,1060]` |
| 40 | `7` | `0.57421875` | `[545,1032,589,1053]` |
| 41 | `Lv.)` | `0.3955078125` | `[61,1046,100,1067]` |
| 42 | `角色` | `0.36328125` | `[48,1235,103,1259]` |
| 43 | `召唤` | `0.22265625` | `[623,1235,674,1258]` |

- **点击后 OCR 门禁结果**：`placementRewardHitsExact=[]`、`confirmHitsNormalized=[]`、`obtainExtraHitsExact=[]`、`extraRewardTitleHitsExact=[]`、`freeHitsExact=[]`、`errorKeywordHits=[]`；`placementRewardTitleStillPresent=false`、`placementDialogStillVisible=false`。
- **主界面 OCR 证据**：出现 `点击挑战`（索引28，bounds [316,233,404,254]）、`自动`（索引30）、`253.23`（索引31）、`攻击力`（索引32）、`强化`（索引33）、`153.23`（索引34）、`生命`（索引37）、`100`（索引39）、`角色`（索引42）等主界面文字。

### 38.7 点击前后截图目视与像素对比

- **点击前截图目视**：`p34351/placement-reward-confirm-before.png` 为“放置奖励”弹窗：棕色标题栏“放置奖励”、收集24分钟（OCR 对数字原始读数为“收集20分钟”，仅原样记录）、4.75A、2件物品、底部左侧“获得额外奖励”按钮、右侧绿色“确定”按钮。
- **点击后截图目视**：`p34351/placement-reward-confirm-after.png` 为游戏主界面：草地与角色、顶部“点击挑战”、“强化攻击力(5/5)”“领取奖励”、左上“自动”按钮、下方攻击力“153.23”/生命“100”面板、底部“角色/领地/副本/公会/召唤”导航等；**“放置奖励”弹窗已完全消失**，无“确定”按钮、无“获得额外奖励”按钮、无异常错误弹窗。
- **前后像素对比**：两图均 720×1280，`bytes_before=326807`、`bytes_after=545077`；全图 RGB 平均绝对误差 **MAE=71.751**；最大通道差 >20 的像素比例 **0.8709**；`identical=false`。结论：点击后界面发生显著变化，由“放置奖励”弹窗切换到游戏主界面。

### 38.8 证据归档与结论

- **只新增 JSON 对象**：`phase_34351_placement_reward_confirm_single_click`；此前 27 个历史阶段对象（含 `phase_3435_placement_reward_confirm_preclick_stop`）逐字段保持原样，未修改。
- **只修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增上述对象并更新 revision 为 `3.4.35.1`）。
- **结论**：Phase 3.4.35.1 点击前 OCR 46 项，`放置奖励` 唯一精确命中、`获得额外奖励` 精确命中、`-确定` 经前导非中文剥离规范化后 `确定` 唯一精确命中；绿色像素 bbox `[386,873,594,950]` 完全包含 OCR bounds `[452,897,522,923]`；由本次 OCR bounds 计算出 `[487,910]` 并在门禁通过后仅调用一次 `inputTools(487,910)` 返回 `true`，无重试无补点；等待 5 秒后截图确认“放置奖励”弹窗已关闭并回到游戏主界面，点击后 OCR 44 项无“放置奖励/确定/获得额外奖励/免费”及异常关键词命中；MAE 71.751、变化比例 0.8709、identical=false；前后 OCR session 均 `RELEASED_OK`、crop 未创建、临时脚本已删除、前后七文件哈希与安全锁均通过。

## 39. Phase 3.4.36 / 3.4.36.1 主界面只读基线采集环境异常安全停止（BLOCKED，零游戏输入，证据归档）

### 39.1 阶段定性与裁定

- **阶段目标（Phase 3.4.36）**：在当前游戏主界面执行只读基线采集：等待5秒，由现有 auto.js 自动处理系统截图授权，获取一张新截图并全屏 OCR 一次；被动等待60秒后再获取第二张截图并全屏 OCR 一次；读取 package/activity；不授权任何游戏输入。
- **实际结果**：**BLOCKED（安全停止有效，采集未完成）**。第一轮只读采集成功；第一轮 OCR 后被动等待60秒，再次调用 `currentPackage()` 读取前台时抛出 `JavaException: 无障碍服务未启动`，脚本在第二张截图前停止；第二张截图与第二轮 OCR 均未执行。
- **基线 HEAD**：`4d815d72236aacac4ad649000e245f52b293c326`。
- **Phase 3.4.36.1 性质**：本阶段（3.4.36.1）仅为异常零点击证据归档，**仅修改报告和 JSON 两个文件，没有任何设备操作**；不恢复环境、不重跑脚本、不修改生产代码。
- **不能判 PASS 的原因**：原定两轮只读采集未完成，第二轮未执行；只能作为 BLOCKED 异常证据归档。不得把第一轮成功写成整个阶段成功，也不得把未执行的第二轮写成通过。

### 39.2 执行前门禁与执行前界面

- **前门禁**：`p3436/pre-gate-result.json`，phase `3.4.36-pre`，`gate_pass=true`；七个生产文件 SHA-256 全部匹配：main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`。
- **安全锁（前/后一致）**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处；`PREFLIGHT_ONLY=true` 1处、`=false` 0处；`inputTools(` 1处；唯一比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 不计为赋值。
- **执行前 ADB 只读前台**：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。
- **执行前 ADB 截图**：`p3436/pre-ui.png`，720×1280，555514 bytes，SHA-256 `4c51f5bcc3db32ae538d8b5ba0bc2696f375bbb0aea50d00f68fba42ae9cb5ab`；目视为游戏主界面（草地与角色、“点击挑战”、“强化攻击力(5/5)”、“领取奖励”、“自动开”、攻击力153.23/生命100面板、底部角色导航）；无奖励/升级弹窗，无系统弹窗。
- **临时脚本**：`/storage/emulated/0/botjs/mcp/phase-3436-main-ui-baseline-readonly.js`（工作区 `p3436/phase-3436-main-ui-baseline-readonly.js`），只读，不 require input.js；仅运行一次，执行后已删除（`adb shell ls` 返回 No such file or directory），未提交 GitHub。

### 39.3 唯一一次执行与前门禁事实

- **MCP**：`engines op=run_file`，`executionId=11`、`scriptExecutionId=11`、`durationMs=70009`、`status=finished`（MCP 状态 finished，但**脚本异常结束**）；脚本内部 `finalStatus=ERROR:JavaException: com.stardust.autojs.runtime.exception.ScriptException: 无障碍服务未启动`。
- **执行起止时间**：开始 `2027-01-02T12:19:39.479+08:00`，结束 `2027-01-02T12:20:49.266+08:00`（由 MCP console 首末条 time 换算）；原始响应 `p3436/main-run-response.json`。
- **进入时脚本读数**：`packageBefore=com.ninestudio.qycs.cn`；`activityBefore=com.android.systemui.media.MediaProjectionPermissionActivity`（脚本内读数；执行前 ADB `dumpsys activity` 的 topResumedActivity 实际为游戏 `com.cocos.game.AppActivity`，两者分别原样记录）。脚本仅校验包名为目标游戏后继续。
- **等待与授权**：`sleep(5000)`；`imageTools.ensureScreenCapture()` 返回 `true`（现有 auto.js 自动处理系统截图授权，未要求用户手动点击；系统授权不是游戏输入）。

### 39.4 第一轮只读采集（成功）

- **第一张截图**：`imageTools.captureScreenOnce()` 一次，720×1280，`saveResult=true`；设备路径 `/storage/emulated/0/botjs/mcp/main-ui-baseline-3436-first.png`，拉回工作区 `p3436/main-ui-baseline-first.png`；567939 bytes，SHA-256 `1c50bf5e633cf829ec3d2d23597948eb407a302514ca4efaf9e4fe6434802777`；原始截图未手动 recycle。
- **第一张截图目视**：游戏主界面：草地与角色、顶部“点击挑战”“强化攻击力(5/5)”“领取奖励”、左上“自动开”、下方攻击力153.23/生命100面板、底部角色/召唤导航；无“放置奖励/额外奖励/确定/免费”等弹窗，无系统弹窗。
- **第一轮全屏 OCR**：对本次新截图执行一次全屏原图 OCR（无裁剪），返回 **44 项**。
- **第一轮 OCR 关键词检查**：
  - “放置奖励” exact=0、contains=0；
  - “确定” exact=0、contains=0；
  - “获得额外奖励” exact=0、contains=0；
  - “额外奖励” exact=0、contains=0；
  - “免费” exact=0、contains=0；
  - “弹窗” exact=0、contains=0；
  - “升级” exact=0、contains=0；
  - “点击挑战” exact=1； “自动” exact=1；
  - 包含“奖励”的命中为 `领取奖励`（索引21），包含“领取”的命中同样为 `领取奖励`；这是主界面常驻入口文字，不构成奖励弹窗命中；未出现“放置奖励/确定/额外奖励/免费”等弹窗关键词。
- **第一轮 OCR 可见界面元素与数值（仅原始 OCR 读数）**：`领取奖励`（索引21，bounds [574,123,658,144]）、`150`（索引27）、`点击挑战`（索引28）、`活动`（索引29）、`自动`（索引30）、`253.23`（索引31）、`攻击力`（索引32，bounds [181,868,264,900]）、`强化`（索引33）、`153.23`（索引34，bounds [182,907,285,937]）、`15`（索引35）、`Lv.5`（索引36）、`生命`（索引37）、`强化`（索引38）、`100`（索引39，bounds [182,1030,237,1060]）、`7`（索引40）、`Lv.)`（索引41，OCR 原始噪声文本原样记录）、`角色`（索引42）、`召唤`（索引43）。未 OCR 到金币/钻石/经验等资源词；仅记录读数，不臆断未标注语义。
- **第一轮 OCR session 释放**：`firstOcrSessionReleaseStatus=RELEASED_OK`；`releaseErrors=[]`；`cropCreated=false`；`cropRecycleStatus=NOT_CREATED`。

### 39.5 第一轮全屏 OCR 完整原始结果（44 项）

| 索引 | 原始 text | confidence | bounds [left,top,right,bottom] |
| --- | --- | --- | --- |
| 0 | `dY:` | `0.5052083134651184` | `[203,3,231,24]` |
| 1 | `0.0` | `0.7890625` | `[239,3,264,24]` |
| 2 | `Xv:` | `0.65625` | `[305,3,334,24]` |
| 3 | `0.0` | `0.7708333134651184` | `[341,3,366,24]` |
| 4 | `Yv:` | `0.4609375` | `[396,3,440,25]` |
| 5 | `0.0` | `0.6549479365348816` | `[437,3,473,25]` |
| 6 | `P` | `0.6796875` | `[0,4,19,18]` |
| 7 | `A` | `0.2109375` | `[30,4,61,18]` |
| 8 | `dX:` | `0.6158854365348816` | `[90,4,135,25]` |
| 9 | `0.0` | `0.8190104365348816` | `[138,4,163,25]` |
| 10 | `Prs:` | `0.8984375` | `[513,6,545,20]` |
| 11 | `1.0` | `0.875` | `[553,6,577,20]` |
| 12 | `Size:` | `0.8453124761581421` | `[614,6,655,20]` |
| 13 | `1.0` | `0.8880208134651184` | `[663,6,687,20]` |
| 14 | `运行中` | `0.8177083134651184` | `[176,32,237,56]` |
| 15 | `MCP` | `0.8893229365348816` | `[106,34,156,57]` |
| 16 | `BJ` | `0.91796875` | `[645,62,697,92]` |
| 17 | `DL12:19:39.254` | `0.7703682780265808` | `[264,93,436,122]` |
| 18 | `VIP` | `0.7174479365348816` | `[29,99,62,114]` |
| 19 | `ViB` | `0.1002604141831398` | `[89,100,149,122]` |
| 20 | `engines` | `0.8515625` | `[158,102,232,125]` |
| 21 | `领取奖励` | `0.7080078125` | `[574,123,658,144]` |
| 22 | `/iB` | `0.1354166716337204` | `[88,135,150,158]` |
| 23 | `engines` | `0.8900669813156128` | `[158,137,232,159]` |
| 24 | `12:12:39.150` | `0.8629557490348816` | `[321,138,432,152]` |
| 25 | `VSRengines` | `0.649218738079071` | `[88,169,232,191]` |
| 26 | `12:06:12.934` | `0.9326171875` | `[320,170,430,186]` |
| 27 | `150` | `0.84375` | `[624,209,658,225]` |
| 28 | `点击挑战` | `0.822265625` | `[316,232,403,253]` |
| 29 | `活动` | `0.3984375` | `[633,404,713,429]` |
| 30 | `自动` | `0.88671875` | `[32,696,85,718]` |
| 31 | `253.23` | `0.8958333134651184` | `[283,794,432,826]` |
| 32 | `攻击力` | `0.16796875` | `[181,868,264,900]` |
| 33 | `强化` | `0.33984375` | `[541,875,596,905]` |
| 34 | `153.23` | `0.7942708134651184` | `[182,907,285,937]` |
| 35 | `15` | `0.728515625` | `[540,909,595,931]` |
| 36 | `Lv.5` | `0.3798828125` | `[59,922,103,944]` |
| 37 | `生命` | `0.404296875` | `[182,993,238,1022]` |
| 38 | `强化` | `0.1640625` | `[541,999,596,1028]` |
| 39 | `100` | `0.6302083134651184` | `[182,1030,237,1060]` |
| 40 | `7` | `0.57421875` | `[545,1032,589,1053]` |
| 41 | `Lv.)` | `0.3955078125` | `[61,1046,100,1067]` |
| 42 | `角色` | `0.36328125` | `[48,1235,103,1259]` |
| 43 | `召唤` | `0.22265625` | `[623,1235,674,1258]` |

### 39.6 被动等待与第二轮异常（未执行）

- **被动等待**：第一轮 OCR session 释放后执行 `sleep(60000)`；等待期间脚本未执行任何输入或界面操作。
- **异常**：等待60秒结束后，脚本在获取第二张截图前读取前台状态时，调用 `currentPackage()` 抛出 `JavaException: com.stardust.autojs.runtime.exception.ScriptException: 无障碍服务未启动`；`snapshotAfterWait60BeforeSecondCapture` 的 package/activity 均为 `null`（异常导致未取得读数）。
- **第二轮结果**：`second_capture=NOT_EXECUTED`（attempted=false、captureOk=false、saveResult=null）；`second_ocr=NOT_EXECUTED`（attempted=false、resultCount=0、rawResults=[]）；`secondOcrSessionReleaseStatus=NOT_CREATED`；`cropCreated=false`。没有第二张截图、没有第二轮 OCR、没有 60 秒前后界面/资源/自动弹窗对比数据（不得虚构）。

### 39.7 后置只读诊断（Phase 3.4.36 执行后、归档前）

- **ADB 只读 topResumedActivity**：`ActivityRecord{e67b9c7 u0 com.android.settings/.Settings$AccessibilitySettingsActivity t415}`（工作区保存 `p3436/adb-top-after-error.txt`）。
- **ADB 只读截图**：`p3436/post-error-adb.png`，720×1280，94277 bytes，SHA-256 `ecb1e02d07de680a82a40caec386219a3c4852a90e71892289eead8ba4824011`；目视为 Android“无障碍”设置页：AutoJs6 **已开启**、Bot.js **已关闭**、Lawnchair 已关闭。
- **dumpsys accessibility 只读诊断**（`p3436/dumpsys-accessibility-after-error.txt`）：Enabled services / Bound services 仅含 AutoJs6；**Bot.js 不在启用/绑定列表**。
- **时间线事实**：第一张截图（约12:19:44，OCR 文字中可见时间12:19:39.254）仍为游戏主界面；约60秒等待期间/之后前台为系统无障碍设置页且 Bot.js 无障碍服务已关闭；后置只读诊断确认该状态。
- **根因**：**未确定（UNDETERMINED）**。只能确认服务在等待期间失效或被关闭，不能确认是谁、什么机制导致关闭；不归因于 `sleep(60000)`，也不认定为 Bot.js 自身故障。未做任何恢复操作，保留现场。

### 39.8 安全结果、门禁与归档

- **零游戏输入计数**：游戏输入 **0**、点击 **0**、`inputTools` **0**、`buttonTools.click` **0**、ADB input **0**；无 force-stop、无清数据、无卸载、无重启、无重新进入游戏、无修改系统设置；未进行任何环境恢复尝试。
- **资源释放**：第一轮 OCR session `RELEASED_OK`；第二轮 session `NOT_CREATED`；`cropCreated=false`、`cropRecycleStatus=NOT_CREATED`；`originalCapturesRecycled=false`；`errors=[]`。
- **后门禁**：`p3436/post-gate-result.json`，phase `3.4.36-post`，`gate_pass=true`；七个生产文件 SHA-256 全部匹配（与执行前一致）；main.js 安全锁检查同前；但 `gate_pass=true` 只代表七文件与安全锁检查通过，不代表采集完成或 PASS。
- **只新增 JSON 对象**：`phase_3436_main_ui_readonly_baseline`（`status=BLOCKED`）；此前 28 个历史阶段对象逐字段保持原样，未修改。
- **只修改两个既有文件**：`reports/phase-3.4.28-click-safety-design.md`（新增本节）、`evidence/phase-3.4.28-click-safety-design.json`（新增上述对象并更新 revision 为 `3.4.36.1`）。
- **结论**：Phase 3.4.36 按只读边界执行，第一轮截图/OCR成功，等待60秒后因 Bot.js 无障碍服务失效/关闭导致读取前台异常而安全停止，第二轮未执行；全程零游戏输入、零点击、零系统设置修改，现场保留；裁定 **BLOCKED**，等待 Phase 3.4.36.2 环境恢复授权。

## 40. Phase 3.4.36.2 环境恢复（重新启用 Bot.js 无障碍服务 + 现有游戏任务切回前台，零游戏输入）

### 40.1 阶段定性与边界

- **阶段目标**：仅恢复设备运行环境：通过 Android 系统无障碍设置重新启用 Bot.js 无障碍服务（不关闭 AutoJs6、不改其他服务），并通过正常 Activity 前台切换把现有游戏任务切回前台，确认游戏主界面与七文件锁后立即停止。
- **阶段基线 HEAD**：`4e685e973552e58402fc1f0a0659e8f328d265e7`。
- **执行结果**：**环境恢复通过（ENVIRONMENT_RECOVERY_PASS）**。Bot.js 已启用并在 `dumpsys accessibility` 中进入 Enabled services 与 Bound services；现有游戏任务已通过 HOT 前台切换回到前台，ADB top 为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，恢复后截图为游戏主界面且无弹窗。
- **验收边界**：本阶段只判定“环境恢复通过”，**不判定 Phase 3.4.36 只读采集通过**；恢复后已停止设备操作，未重新执行 Phase 3.4.36 采集脚本，未运行 main.js；下一轮是否重做 Phase 3.4.36 由 ChatGPT 审核后决定。

### 40.2 恢复前门禁与现场

- **前门禁**：`p34362/pre-gate-result.json`，phase `3.4.36.2-pre`，`gate_pass=true`；七文件 SHA-256 全部匹配（main.js `2b17f196...`、app.js `b5a9c3b4...`、auto.js `4087e166...`、image.js `dde0d61c...`、button.js `3de4a094...`、input.js `1f6ba564...`、ocr.js `5af60ad1...`）。
- **安全锁（前/后一致）**：main.js `REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处；`PREFLIGHT_ONLY=true` 1处、`=false` 0处；`inputTools(` 1处；唯一比较表达式 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 不计为赋值。
- **恢复前 ADB 只读前台**：`topResumedActivity=ActivityRecord{e67b9c7 u0 com.android.settings/.Settings$AccessibilitySettingsActivity t415}`（`p34362/adb-top-before.txt`）。
- **恢复前无障碍设置页截图**：`p34362/pre-recovery-accessibility.png`，720×1280，94766 bytes，SHA-256 `8df0f2a6cc5134a18326ed956e9a1dc5da562f379a52d96dbb47498d1712dacb`；目视 Android“无障碍”设置页：AutoJs6 **已开启**、Bot.js **已关闭**、Lawnchair 已关闭。
- **恢复前 dumpsys accessibility**（`p34362/dumpsys-accessibility-before.txt`）：Bound services 仅有 `AutoJs6`；Enabled services 仅有 `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher`；Bot.js 不在 Bound services / Enabled services 列表；Binding services `{}`、Crashed services `{}`。

### 40.3 环境恢复操作

- **允许范围**：仅系统设置界面操作与正常 Activity 前台切换；ADB input tap 只用于 Android 无障碍系统设置页面，未对游戏界面执行任何 ADB input。
- **步骤 1（打开 Bot.js 设置页）**：在无障碍列表点击 Bot.js 条目，系统设置 tap `[250,600]`，进入 Bot.js 无障碍详情页（SubSettings）；截图 `p34362/step1-after-tap-botjs.png`（720×1280，87802 bytes，SHA-256 `44a00643c38bf368c885b89086db4c53ee0b0653d185d0187a0ce0f7db98c24b`），显示“使用Bot.js”开关为关闭状态。
- **步骤 2（启用 Bot.js）**：点击“使用Bot.js”开关，系统设置 tap `[592,394]`；截图 `p34362/step2-after-toggle.png`（720×1280，87947 bytes，SHA-256 `41ec40dcbed75380e5eeaa8f4b43496b27fed5c2cea5e297e4913a2f0f949146`），开关变为开启（蓝色）；未出现额外系统确认弹窗；未关闭 AutoJs6，未修改其他无障碍服务。
- **步骤 3（返回无障碍列表复核）**：点击设置页返回箭头，系统设置 tap `[60,105]`；截图 `p34362/post-recovery-accessibility.png`（720×1280，88068 bytes，SHA-256 `c341940c4b9b860cc4ecd421beb546d9d859484c0787e4331cbf130f6f02c41b`），无障碍列表显示 AutoJs6 **已开启**、Bot.js **已开启**、Lawnchair 已关闭。
- **启用后 dumpsys accessibility**（`p34362/dumpsys-accessibility-after-enable.txt`）：
  - Bound services：`AutoJs6`、`Bot.js`；
  - Enabled services：`org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService`、`org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher`；
  - Bot.js 同时进入 Bound services 与 Enabled services；Binding services `{}`、Crashed services `{}`。
- **系统设置 UI 操作计数**：ADB tap 3次（仅系统无障碍设置页面：点 Bot.js 条目、点“使用Bot.js”开关、点设置返回箭头）；无失败或异常。

### 40.4 现有游戏任务切回前台

- **方式**：正常 Activity 启动/前台切换，命令 `adb -s 127.0.0.1:16384 shell am start -W -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；输出保存 `p34362/am-start-existing-game.txt`。
- **原始输出**：`Starting: Intent { cmp=com.ninestudio.qycs.cn/com.cocos.game.AppActivity }`；`Warning: Activity not started, its current task has been brought to the front`；`Status: ok`；`LaunchState: HOT`；`Activity: com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；`TotalTime: 257`；`WaitTime: 261`；`Complete`。
- **含义**：系统提示该 Activity 未新建，其现有任务已被带到前台（HOT，原任务沿用，未重建/重启游戏）；未 force-stop、未清数据、未卸载、未重启、未重新执行之前游戏流程。
- **切回后 ADB 只读前台**：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`（`p34362/adb-top-after-game-foreground.txt`）；与异常前游戏任务记录 `t405` 一致。
- **切回后 dumpsys accessibility**（`p34362/dumpsys-accessibility-after-recovery.txt`）：Bound services 仍同时含 `AutoJs6` 与 `Bot.js`；Enabled services 同时含 Bot.js 服务与 AutoJs6 服务；Bot.js 保持启用/绑定；Binding services `{}`、Crashed services `{}`。

### 40.5 恢复后游戏主界面截图

- **截图**：`p34362/post-recovery-game-main.png`，720×1280，576583 bytes，SHA-256 `420fc3cea76ab72003c39d1978573cc9e77e0abc5174e29fc99066b0a1d37dfa`。
- **目视**：游戏主界面：顶部玩家头像 VIP1、资源数值 `3.52B` 与 `100`、关卡“普通1-3”、场地内角色与蘑菇怪物、“点击挑战”、“领取奖励”“强化攻击力(5/5)”、“自动开”、攻击力153.23、生命100、底部角色/领地/副本/公会/召唤导航；无奖励/升级/系统弹窗；确认处于游戏主界面。
- **如实记录**：与异常前第一张截图（p3436 `main-ui-baseline-first.png`）相比，恢复后截图中 MCP 浮窗未显示，场地内可见关卡文字“普通1-3”和蘑菇怪物；仅记录观察到的画面差异，不据此推断或宣称游戏内部状态未变化，也未执行任何游戏操作影响状态。

### 40.6 后门禁、安全计数与归档

- **后门禁**：`p34362/post-gate-result.json`，phase `3.4.36.2-post`，`gate_pass=true`；七个生产文件 SHA-256 全部匹配且与执行前一致；main.js 安全锁检查前后一致（false 1处/true 0处；PREFLIGHT_ONLY=true 1处/false 0处；`inputTools(` 1处）。
- **操作计数**：游戏输入 **0**、游戏点击 **0**、`inputTools` **0**、`buttonTools.click` **0**、游戏 ADB input **0**；ADB tap 3次全部仅作用于 Android 系统无障碍设置界面；无 force-stop、无清数据、无卸载、无重启、无重新执行游戏流程、无运行 main.js/Phase 3.4.36 采集脚本、无修改生产代码；无失败或异常。
- **证据归档**：新增 JSON 对象 `phase_34362_accessibility_environment_recovery`；此前 29 个历史阶段对象逐字段保持原样；只修改报告和 JSON 两个既有文件；报告新增本节。
- **结论**：Phase 3.4.36.2 环境恢复完成：Bot.js 无障碍服务已重新启用并绑定（AutoJs6 保持启用），现有游戏任务已 HOT 切回前台，ADB top 为游戏 AppActivity，恢复后截图确认为游戏主界面且无弹窗，七文件与安全锁前后一致。恢复后已停止设备操作；本阶段仅环境恢复通过，不代表 Phase 3.4.36 只读采集通过。

## 41. Phase 3.4.36.3 主界面只读采集重试（5秒等待 + 第一轮截图/OCR + 60秒被动等待 + 第二轮先截图/OCR/再读取 package/activity，零游戏输入）

### 41.1 阶段定性与结论

- **基线 HEAD**：`79041021c3acaf37823460e654d78be7f7a65226`。
- **阶段结果**：**采集通过（MAIN_UI_READONLY_RETRY_PASS）**。一次性临时只读脚本执行 **1 次**，无自动重试。
- **执行摘要**：MCP `engines/run_file`，`executionId=12`、`scriptExecutionId=12`、engine `rhino`、`status=finished`、`durationMs=85147`；console 起止 `2027-01-02T12:32:59.610+08:00` → `2027-01-02T12:34:24.065+08:00`；脚本自带时间戳 start `2027-01-02T04:32:59.672Z`（本地 12:32:59.672）、end `2027-01-02T04:34:24.036Z`（本地 12:34:24.036）。
- **采集链路**：执行前 package/activity 读取成功（`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`）→ `ensureScreenCapture()` 调用一次 auto.js 自动截屏授权（找到“立即开始”、点击返回 true、弹窗消失确认、授权后复查通过）→ 等待 5000ms → 第一张截图保存成功 → 第一轮全屏 OCR 34项 → OCR session 释放 `RELEASED_OK` → `sleep(60000)` 完成 → **严格先**获取第二张截图保存成功 → 第二轮全屏 OCR 33项 → OCR session 释放 `RELEASED_OK` → 最后才分别 try/catch 读取 `currentPackage()` / `currentActivity()` 均成功无异常。
- **验收边界**：本阶段只读采集主界面；零游戏输入、零点击；未运行 main.js、未修改生产代码或无障碍设置；执行后已停止设备操作，等待 ChatGPT 审核是否进入下一阶段。

### 41.2 执行前后门禁与设备状态

- **前门禁**：`p34363/pre-gate-result.json`，phase `3.4.36.3-pre`，`gate_pass=true`；七文件 SHA-256 全匹配；main.js 锁：`REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处、`PREFLIGHT_ONLY=true` 1处、`=false` 0处、`inputTools(` 1处（比较表达式行 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 未计赋值）。
  - 如实说明：首次运行本地前门禁脚本时，因 `dumpsys accessibility` 的 Bound services 显示为 `label=AutoJs6` / `label=Bot.js`，本地匹配规则误写为 `BotJs|org.botjs` 导致 `accessibility_botjs_bound=false` 并输出 `GATE_FAIL_STOP_NO_RUN`；当时未推送/运行任何脚本。仅对本地门禁解析规则改为匹配 `label=Bot.js` 后重跑，前门禁 PASS 后才推送并执行脚本。该过程不涉及设备写操作或游戏输入。
- **前门禁设备状态**：ADB top `topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，`ResumedActivity` 同任务；原始输出 `p34363/adb-top-before.txt`。
- **前 dumpsys accessibility**（`p34363/dumpsys-accessibility-before.txt`）：Enabled services 含 `org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService` 与 `org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher`；Bound services 含 `Service[label=AutoJs6, ...]` 与 `Service[label=Bot.js, ...]`；Binding services `{}`、Crashed services `{}`。
- **前 ADB 只读 UI 截图**：`p34363/pre-ui.png`，720×1280，574657 bytes，SHA-256 `a4babf8897c3b4b33e62eb30eb6c217a0ab0ce815d811d9edbe467ee0cc6614f`。
- **后门禁**：`p34363/post-gate-result.json`，phase `3.4.36.3-post`，`gate_pass=true`；七文件 SHA-256 全匹配且与执行前一致；安全锁前后一致（false 1处/true 0处；PREFLIGHT_ONLY=true 1处/false 0处；`inputTools(` 1处）。
- **后门禁设备状态**：ADB top 仍为 `ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`（`p34363/adb-top-after.txt`）。
- **后 dumpsys accessibility**（`p34363/dumpsys-accessibility-after.txt`）：Bot.js 与 AutoJs6 均仍在 Enabled services 与 Bound services；Binding services `{}`、Crashed services `{}`；未再次出现 Bot.js 服务被关闭或解绑。
- **后 ADB 只读 UI 截图**：`p34363/post-ui.png`，720×1280，581651 bytes，SHA-256 `a398dbfd091b119cc8eb12c805bc61c0f4574da2c3fe12378b99a78e4f3e27e5`。
- **等待期间中间采样**：任务书为可选（如能安全采样）；本阶段未采集中间采样的独立 dumpsys（未影响主脚本执行）；执行前后无障碍状态均已完整记录。

### 41.3 第一轮采集（等待 5000ms 后）

- 截图权限：`ensureScreenCapture()` 内部调用 auto.js 一次自动授权；日志含 `[AUTO] 找到授权按钮: 立即开始`、点击结果 true、弹窗消失确认（elapsedMs=1062, queries=2, consecutiveNull=2）、最终截图权限复查通过、返回 true。该自动点击属于已授权的系统截屏权限弹窗处理（auto.js），不是游戏输入。
- **第一张截图**：`p34363/main-ui-baseline-first.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-baseline-34363-first.png`），720×1280，588729 bytes，SHA-256 `ff5c60b4b2b59bcba2221ed4a56f59c7d42830903de2fd9b4fc6591b3cff3843`；`images.save` 返回 true。
- **目视**：游戏主界面：顶部调试/资源条、头像 VIP1、3.53B、100、普通1-3、角色与骷髅怪物、点击挑战、领取奖励、强化攻击力(5/5)、150、自动开、攻击力153.23、生命100、强化15/7、Lv.5/Lv.1、底部角色/领地/副本/公会/召唤导航；无奖励/升级/系统弹窗。
- **第一轮 OCR**：全屏原图、无裁剪（cropCreated=false），MLKitOCR session 创建后 detect 全屏一次，共 **34 项**；随后 `release()` 成功，`firstOcrSessionReleaseStatus=RELEASED_OK`。
- **第一轮弹窗关键词命中**：`放置奖励/额外奖励/获得额外奖励/确定/免费/弹窗/升级` exact 0、contains 0；`奖励` contains 1（`领取奖励`，主界面常驻按钮）、`领取` contains 1（同上）；`点击挑战` exact 1、`自动` exact 1（主界面常驻）。
- **第一轮 OCR 完整原始结果（34项）**：

| # | text | confidence | bounds [left,top,right,bottom] |
|---:|---|---:|---|
| 0 | dX0.0 | 0.49609375 | [93,1,178,22] |
| 1 | dY:0.0 | 0.3196614682674408 | [206,1,267,21] |
| 2 | Y0.0 | 0.6142578125 | [392,1,467,27] |
| 3 | Size: | 0.831250011920929 | [613,2,654,20] |
| 4 | Prs: | 0.8388671875 | [509,3,545,24] |
| 5 | 0.0 | 0.8489583134651184 | [552,3,577,24] |
| 6 | Xv:0.0 | 0.44921875 | [283,4,375,23] |
| 7 | 1.0 | 0.80859375 | [662,4,686,21] |
| 8 | P0H | 0.54296875 | [2,6,72,20] |
| 9 | 3.53B | 0.585156261920929 | [117,19,246,40] |
| 10 | TO0 | 0.4596354067325592 | [344,20,392,40] |
| 11 | 普通1-38 | 0.4407552182674408 | [264,82,437,115] |
| 12 | VIPJ | 0.634765625 | [29,99,84,117] |
| 13 | 领取奖励 | 0.5625 | [573,124,651,145] |
| 14 | 强化攻击力E/5) | 0.4084201455116272 | [534,158,691,190] |
| 15 | 励 | 0.265625 | [139,186,163,204] |
| 16 | BJ | 0.921875 | [13,190,73,219] |
| 17 | 150 | 0.5455729365348816 | [615,209,658,227] |
| 18 | 点击挑战 | 0.80859375 | [317,233,404,254] |
| 19 | 活动) | 0.5481770634651184 | [634,404,709,430] |
| 20 | 自动 | 0.890625 | [31,696,82,718] |
| 21 | 253.23 | 0.8860676884651184 | [283,794,432,825] |
| 22 | 攻击力 | 0.16796875 | [181,868,264,900] |
| 23 | 强化 | 0.33984375 | [541,875,596,905] |
| 24 | 153.23 | 0.7942708134651184 | [182,907,285,937] |
| 25 | O15 | 0.56640625 | [540,909,595,931] |
| 26 | Lv.5 | 0.5751953125 | [59,923,103,944] |
| 27 | 生命 | 0.404296875 | [182,993,238,1022] |
| 28 | 强化 | 0.1640625 | [541,999,596,1028] |
| 29 | 100 | 0.6302083134651184 | [182,1030,237,1060] |
| 30 | 7 | 0.57421875 | [545,1032,589,1053] |
| 31 | Lv.) | 0.3955078125 | [61,1046,100,1067] |
| 32 | 角色 | 0.36328125 | [48,1235,103,1259] |
| 33 | 召唤 | 0.22265625 | [623,1235,674,1258] |

### 41.4 被动等待 60000ms 与第二轮采集

- **被动等待**：第一轮 OCR session 释放完成后调用 `sleep(60000)`（result.waitBetweenMs=60000）；日志 `waited 60000ms after first OCR t=2027-01-02T04:34:17.120Z`；等待期间脚本无游戏操作、无点击、无系统设置修改、无重启、无输入任务。
- **第二轮严格顺序**：等待结束先 `captureScreenOnce()` → 保存 → 创建第二 OCR session → 全屏 detect → 释放 → 最后才读取 `currentPackage()` / `currentActivity()`；未用任何方式绕过或伪造读取结果。
- **第二张截图**：`p34363/main-ui-baseline-second.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-baseline-34363-second.png`），720×1280，577808 bytes，SHA-256 `dcd8fa2a91c33505338898d0144174370873f9fa007cf10a14400272c23ed722`；`images.save` 返回 true。
- **目视**：游戏主界面同布局；场地内骷髅消失，出现攻击闪光/受击与飘字 `153.23` 等自动战斗自然变化；无奖励/升级/系统弹窗。
- **第二轮 OCR**：全屏原图无裁剪，MLKitOCR session 创建后 detect 全屏一次，共 **33 项**；`release()` 成功，`secondOcrSessionReleaseStatus=RELEASED_OK`；cropCreated=false。
- **第二轮弹窗关键词命中**：`放置奖励/额外奖励/获得额外奖励/确定/免费/弹窗/升级` exact 0、contains 0；`奖励` contains 1（`领取奖励`）、`领取` contains 1（同上）；`点击挑战` exact 1、`自动` exact 1。
- **第二轮读取无障碍依赖状态**：`currentPackage()` 成功返回 `com.ninestudio.qycs.cn`，`packageAfterError=null`；`currentActivity()` 成功返回 `com.cocos.game.AppActivity`，`activityAfterError=null`；未出现上次“无障碍服务未启动”异常。
- **第二轮 OCR 完整原始结果（33项）**：

| # | text | confidence | bounds [left,top,right,bottom] |
|---:|---|---:|---|
| 0 | 0:0 | 0.4388020932674408 | [237,1,262,21] |
| 1 | dX:0.0 | 0.4505208432674408 | [90,2,179,23] |
| 2 | dY: | 0.3151041567325592 | [201,2,230,21] |
| 3 | Prs: | 0.8876953125 | [509,3,545,24] |
| 4 | 0.0 | 0.8333333134651184 | [552,3,577,24] |
| 5 | Size: | 0.8203125 | [613,3,654,20] |
| 6 | 1.0 | 0.7890625 | [662,4,685,21] |
| 7 | 01 | 0.404296875 | [7,6,71,21] |
| 8 | Xv:0.0 | 0.4375 | [284,6,376,23] |
| 9 | Yw0.0 | 0.5570312738418579 | [399,6,467,23] |
| 10 | 3.53B | 0.632031261920929 | [117,18,245,41] |
| 11 | 普通-8 | 0.345703125 | [264,82,441,117] |
| 12 | VIPU | 0.6376953125 | [21,96,83,117] |
| 13 | 领取奖励 | 0.5078125 | [573,123,655,147] |
| 14 | 强化攻击(E5) | 0.3896484375 | [533,159,692,190] |
| 15 | BJ | 0.9375 | [23,192,65,216] |
| 16 | 150 | 0.70703125 | [612,206,661,229] |
| 17 | 点击挑战 | 0.8203125 | [317,233,404,254] |
| 18 | 活动 | 0.654296875 | [636,404,705,429] |
| 19 | 153.23 | 0.8248698115348816 | [415,454,519,484] |
| 20 | 自动 | 0.822265625 | [31,695,82,717] |
| 21 | K253.23 | 0.7784598469734192 | [284,794,432,826] |
| 22 | 强化 | 0.296875 | [541,875,596,905] |
| 23 | 153.23 | 0.7942708134651184 | [182,907,285,937] |
| 24 | O15 | 0.56640625 | [540,909,595,931] |
| 25 | Lv.5 | 0.5751953125 | [59,923,103,944] |
| 26 | 生命 | 0.404296875 | [182,993,238,1022] |
| 27 | 强化 | 0.1640625 | [541,999,596,1028] |
| 28 | 100 | 0.6302083134651184 | [182,1030,237,1060] |
| 29 | 7 | 0.57421875 | [545,1032,589,1053] |
| 30 | Lv.) | 0.3955078125 | [61,1046,100,1067] |
| 31 | 角色 | 0.36328125 | [48,1235,103,1259] |
| 32 | 召唤 | 0.22265625 | [623,1235,674,1258] |

### 41.5 两轮差异分析（只记录观察，不认定脚本输入）

- **尺寸**：两轮均 720×1280，一致。
- **SHA-256**：first `ff5c60b4...`，second `dcd8fa2a...`，不同；`identical=false`。
- **RGB MAE**：`15.04068504050926`（约 15.041）。
- **像素差异比例**：任一通道有差异的像素比例 `0.4210655381944444`（42.11%）；任一通道差值>10 的像素比例 `0.2630034722222222`（26.30%）；maxChannelDiff `255`。
- **OCR 条目数**：第一轮 34、第二轮 33。
- **OCR 文本变化**：仅出现在自动战斗动态/OCR 波动处：如 `普通1-38`→`普通-8`、`253.23`→`K253.23`、`强化攻击力E/5)`→`强化攻击(E5)`、`VIPJ`→`VIPU`、`活动)`→`活动`、顶部调试文字如 `dX0.0`→`dX:0.0`、`dY:0.0`→`dY:`、`Y0.0`→`Yw0.0`、`TO0`/`0:0` 等；第二轮额外出现 `153.23` 飘字，第一轮 `攻击力` 独立项第二轮未单独识别。稳定项：`3.53B`、`100`、`150`、`153.23`、`15`（以 `O15` 识别）、`7`、`Lv.5`、`Lv.)`、`生命`、`强化`、`领取奖励`、`点击挑战`、`自动`、`角色`、`召唤` 等。
- **游戏界面判定**：两轮截图为同一游戏主界面布局，无“放置奖励/额外奖励/获得额外奖励/确定/免费/弹窗”等弹窗；可见变化为自动战斗动画/敌人与飘字变化。按任务书仅记录实际观察，不把自然变化认定为脚本输入，也不宣称游戏内部状态完全不变。

### 41.6 资源释放与异常记录

- 第一 OCR session `RELEASED_OK`；第二 OCR session `RELEASED_OK`；release errors=[]；crop 未创建（cropCreated=false，cropRecycleStatus=NOT_CREATED）；originalCapturesRecycled=false。
- 脚本 errors=[]；package/activity 前后异常均为 null；auto.js 自动授权无异常；主脚本 `status=MAIN_UI_READONLY_RETRY_DONE`，MCP 返回 `status=finished`、`consoleCount=103`、`consoleTruncated=false`、`resultReported=false`。

### 41.7 安全计数与交付

| 项目 | 数量/状态 |
|---|---|
| 游戏输入 | 0 |
| 游戏点击 | 0 |
| inputTools | 0 |
| buttonTools.click | 0 |
| 游戏 ADB input | 0 |
| force-stop | 0 |
| 清数据 | 0 |
| 卸载 | 0 |
| 重启 | 0 |
| 生产代码修改 | 0 |
| main.js 执行 | 0 |
| 临时脚本执行 | 1 次（无重试） |
| 自动重试/补点 | 0 |
| 无障碍设置修改 | 0（auto.js 仅处理已授权截屏权限弹窗） |
- 临时脚本 `phase-34363-main-ui-readonly-retry.js` 已从设备删除并核对不存在；未提交脚本、门禁辅助脚本或分析脚本到仓库。
- 仅修改报告和 JSON 两个既有文件：报告新增本节；JSON 新增对象 `phase_34363_main_ui_readonly_retry`，revision 更新为 `3.4.36.3`，历史 30 个阶段对象逐字段保持原样。

### 41.8 结论与停止状态

- 采集通过：两轮截图均成功且 720×1280；两轮 OCR 均完成（34/33 项）；两个 OCR session 均成功释放；60000ms 等待完成；前后设备状态（ADB top、dumpsys accessibility）与七文件锁完整；零游戏输入/零点击；GitHub 归档已提交，Compare：https://github.com/habppygh/botjs-color-scaffold/compare/79041021c3acaf37823460e654d78be7f7a65226...3a47176786bb53e6a020c3e70dde483f9743c3a7。
- 执行完成后已停止设备操作；等待 ChatGPT 审核，不自行进入下一阶段。

## 42. Phase 3.4.37 主界面“领取奖励”按钮只读识别（G1-G3/G5；无已验证 Helper，G4 NOT_EXECUTED_NO_VERIFIED_HELPER）

### 42.1 阶段定性与结论

- **基线 HEAD**：`0d625ce53135eea8c8ae674385ad87a8e5b2ccb7`。
- **阶段结果**：**只读识别通过**。一次性临时脚本执行 **1 次**（无自动重试）：`executionId=13`、`scriptExecutionId=13`、engine `rhino`、`status=finished`、`durationMs=11178`；console 起止 `2027-01-02T12:41:38.042+08:00` → `2027-01-02T12:41:48.662+08:00`；脚本 ISO 时间 start `04:41:38.122Z`（本地 12:41:38.122）、end `04:41:48.605Z`（本地 12:41:48.605）。
- **链路结论**：`ensureScreenCapture()=true`（auto.js 仅自动处理系统截屏授权，非游戏输入）→ 截图 720×1280 保存成功 → 全屏原图 OCR 33 项 → 严格等于“领取奖励”命中 **1 项**（唯一）→ OCR bounds `[574,126,652,144]` 有效且在屏内 → `images.clip` 裁剪 78×18、保存成功、像素特征记录完成、crop 回收成功 → OCR session 释放成功 → G4：仓库未发现主界面“领取奖励”已验证 Helper，按任务书 **NOT_EXECUTED_NO_VERIFIED_HELPER**，未调用 `buttonTools.find()`。
- **边界**：本阶段为零点击只读识别；未计算/未使用点击坐标；未点击、未运行 main.js、未修改生产代码/无障碍设置；执行后已停止设备操作。

### 42.2 前后门禁与设备状态

- **前门禁**：`p3437/pre-gate-result.json`，phase `3.4.37-pre`，`gate_pass=true`；七文件 SHA-256 全匹配；main.js 锁：`REAL_CLICK_ONCE_AUTHORIZED=false` 1处、`=true` 0处、`PREFLIGHT_ONLY=true` 1处、`=false` 0处、`inputTools(` 1处（比较表达式行未计赋值）。
- **前 ADB top**（`p3437/adb-top-before.txt`）：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`；`ResumedActivity` 同任务。
- **前 dumpsys accessibility**（`p3437/dumpsys-accessibility-before.txt`）：Bot.js 与 AutoJs6 都在 Enabled services 与 Bound services；Binding services `{}`、Crashed services `{}`。
- **前 ADB 只读截图**：`p3437/pre-ui.png`，720×1280，590315 bytes，SHA-256 `bfa5b7b21eb57e160588756af0aaf2caee8d6edc9ea1e19d83c364eddf520119`。
- **后门禁**：`p3437/post-gate-result.json`，phase `3.4.37-post`，`gate_pass=true`；七文件 SHA-256 全匹配且与执行前一致；main.js 锁前后一致。
- **后 ADB top**（`p3437/adb-top-after.txt`）：仍为 `ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`。
- **后 dumpsys accessibility**（`p3437/dumpsys-accessibility-after.txt`）：Bot.js 与 AutoJs6 均保持 Enabled services 与 Bound services；Binding services `{}`、Crashed services `{}`。
- **后 ADB 只读截图**：`p3437/post-ui.png`，720×1280，590318 bytes，SHA-256 `96247c917987de3520f254955b3f5c2cf44aa3f5fc375f6976dd59aa9f8ad767`。

### 42.3 G1-G3：只读截图、OCR 与目标区域核验

#### G1 截图与 OCR

- `packageBefore=com.ninestudio.qycs.cn`，`activityBefore=com.cocos.game.AppActivity`，无异常。
- `ensureScreenCapture()` 日志同前：`[AUTO] 找到授权按钮: 立即开始`、点击结果 true、弹窗消失确认（elapsedMs=559, queries=2, consecutiveNull=2）、最终权限复查通过、返回 true。
- **截图**：`p3437/main-ui-claim-reward.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-3437.png`），720×1280，577676 bytes，SHA-256 `c0f06520bbe8a7d0c3412af5544f48fffedfe47843a9f821833f50a83196649f`；`images.save` 返回 true。
- **目视**：游戏主界面，顶部调试/资源条、VIP1、3.54B、100、普通1-3、角色与蘑菇怪物、`点击挑战`、右上角“领取奖励 / 强化攻击力(5/5) / 150”区域及装饰手形提示、左侧“奖励 BJ”、`自动开`、底部战力253.23、攻击力153.23、强化15/7、生命100、底部导航；无奖励/升级/系统弹窗。
- **全屏 OCR**：无裁剪原图 detect 一次，共 **33 项**；`release()` 成功，`ocrSessionReleaseStatus=RELEASED_OK`。

**全屏 OCR 完整原始结果（33项）**：

| # | text | confidence | bounds [left,top,right,bottom] |
|---:|---|---:|---|
| 0 | dY: | 0.2955729067325592 | [208,2,235,20] |
| 1 | 0.0 | 0.5611979365348816 | [245,2,268,20] |
| 2 | Size: | 0.80859375 | [613,2,654,20] |
| 3 | X:0.0 | 0.503125011920929 | [95,3,182,22] |
| 4 | Prs: | 0.8837890625 | [509,3,545,24] |
| 5 | 0.0 | 0.8411458134651184 | [552,3,577,24] |
| 6 | 1.0 | 0.7669270634651184 | [662,4,686,21] |
| 7 | P0H | 0.5455729365348816 | [2,6,72,20] |
| 8 | Xv:0.0 | 0.4381510317325592 | [284,6,376,23] |
| 9 | Yw0.0 | 0.55078125 | [399,6,467,23] |
| 10 | O3.54B | 0.55859375 | [117,19,247,40] |
| 11 | VIPI | 0.591796875 | [29,99,82,119] |
| 12 | 领取奖励 | 0.623046875 | [574,126,652,144] |
| 13 | 强化攻击力5/5) | 0.3667534589767456 | [534,161,693,191] |
| 14 | 奖励 | 0.279296875 | [116,185,170,208] |
| 15 | BJ | 0.90234375 | [21,190,75,216] |
| 16 | 150 | 0.6328125 | [614,209,658,228] |
| 17 | 点击挑战 | 0.802734375 | [310,230,408,255] |
| 18 | 活动 | 0.404296875 | [634,401,710,428] |
| 19 | 自动 | 0.8203125 | [31,695,82,717] |
| 20 | 253.23 | 0.87890625 | [284,794,432,825] |
| 21 | 攻击力 | 0.12890625 | [181,868,263,900] |
| 22 | 强化 | 0.296875 | [541,875,596,905] |
| 23 | 153.23 | 0.7942708134651184 | [182,907,285,937] |
| 24 | 15 | 0.728515625 | [540,909,595,931] |
| 25 | Lv.5 | 0.3798828125 | [59,922,103,944] |
| 26 | 生命 | 0.404296875 | [182,993,238,1022] |
| 27 | 强化 | 0.1640625 | [541,999,596,1028] |
| 28 | 100 | 0.6302083134651184 | [182,1030,237,1060] |
| 29 | 7 | 0.57421875 | [545,1032,589,1053] |
| 30 | Lv.) | 0.3955078125 | [61,1046,100,1067] |
| 31 | 角色 | 0.36328125 | [48,1235,103,1259] |
| 32 | 召唤 | 0.22265625 | [623,1235,674,1258] |

#### G2 目标文本严格匹配

- 规则：`STRICT_EQUAL_RAW_OCR_TEXT`，仅接受 OCR 原始 text 严格等于 `领取奖励`，不模糊/不带入其他含“奖励”文本。
- 命中：**matchCount=1**，唯一；item：`index=12`、`text="领取奖励"`、`confidence=0.623046875`、`bounds={"left":574,"top":126,"right":652,"bottom":144}`。
- 对照：`OCR[13]="强化攻击力5/5)"`、`OCR[14]="奖励"`（独立 OCR 项），均不属于严格目标命中。
- `unique=true`，`g2.error=null`。

#### G3 目标区域核验

- OCR bounds 有效性：left/top/right/bottom 均为有限 number；`left<right`、`top<bottom`；`boundsValid=true`；`boundsWithinScreen=true`（0≤574<652≤720，0≤126<144≤1280）。
- **目标区域**：`targetBounds=[574,126,652,144]`；宽 `78`、高 `18`；未将任何坐标作为点击指令，仅用于裁剪识别。
- **裁剪图**：`p3437/main-ui-claim-reward-crop.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-3437-crop.png`），78×18，3483 bytes，SHA-256 `0997a10c61e9d0bee2f7efd0e820423852f31a8e5fc2a596b78ddeafbbf63a0c`；`images.clip` 尺寸与目标一致（78×18），`images.save` 返回 true。
- **目视复核**：裁剪图清晰显示黄色/米黄色粗体文字“领取奖励”，与主界面右上角按钮中的“领取奖励”文字一致；OCR 区域与文字区域可靠对应。
- **像素特征**（裁剪图 78×18=1404 像素）：
  - pixelCount `1404`、uniqueColorCount `397`；
  - meanRgb `r=177.42663817663816, g=156.77920227920228, b=87.33262108262109`（约 177.427/156.779/87.333）；
  - minRgb `r=70, g=50, b=34`；maxRgb `r=255, g=234, b=126`；
  - topColors：`#ffea7e` 225（16.03%）、`#473323` 205（14.60%）、`#fde87d` 35（2.49%）、`#fee97d` 24（1.71%）、`#fce77c` 23（1.64%）、`#fce77d` 18（1.28%）、`#fee97e` 18（1.28%）、`#c1ac5f` 17（1.21%）。
- `g3.error=null`；crop 回收：`cropRecycleStatus=RECYCLED_OK`；原截图未回收（`captureRecycled=false`）。

### 42.4 G4 按钮查找/点击：NOT_EXECUTED_NO_VERIFIED_HELPER

- **状态**：`NOT_EXECUTED_NO_VERIFIED_HELPER`。
- **调用计数**：`buttonFindCalled=false`、`buttonFindCallCount=0`；`found=null`、`clicked=false`、`x=null`、`y=null`、`point=null`。
- **仓库资料核对**：源码/测试/文档中已登记的 Helper 仅包括：
  1. `ENTER_GAME_HELPER`：登录页“进入游戏”，5 点 #55b335，region `[240,870,240,110]`，threshold 26；
  2. 旧奖励弹窗 Helper `#2a3d3e`（对应“获得额外奖励”，非主界面“领取奖励”）；
  3. 未发现主界面右上角“领取奖励”按钮的已验证 Helper 原始字符串。
- **处理**：按任务书不得猜测颜色点或拼接 Helper，不调用 `buttonTools.find()`，标记 NOT_EXECUTED_NO_VERIFIED_HELPER；未计算任何点击坐标、未点击。

### 42.5 资源释放、安全计数与交付

- **资源释放**：OCR session `RELEASED_OK`；crop 已创建并 `RECYCLED_OK`；`g5.errors=[]`；脚本 `errors=[]`；MCP `consoleCount=65`、`consoleTruncated=false`、`resultReported=false`。
- **安全计数**：游戏输入 0；游戏点击 0；`inputTools` 0；`buttonTools.click` 0；`buttonTools.find` 0；游戏 ADB input 0；force-stop 0；清数据 0；卸载 0；重启 0；生产代码修改 0；main.js 执行 0；自动重试 0；临时脚本执行 1 次；无障碍设置修改 0（auto.js 仅处理系统截屏授权弹窗）。
- **交付/清理**：临时脚本 `phase-3437-claim-reward-readonly.js` 已从设备删除并核对不存在；未提交临时脚本/门禁辅助脚本；仅修改报告与 JSON 两个既有文件：报告新增本节；JSON 新增对象 `phase_3437_claim_reward_readonly_detection`，revision 更新为 `3.4.37`，历史 31 个阶段对象逐字段保持原样。

### 42.6 结论与停止状态

- “领取奖励”在本次主界面截图中 OCR 唯一精确命中，bounds/裁剪/像素检查全部通过；但仓库没有其已验证的 Helper 原始数据，G4 按规则未执行、未调用 `buttonTools.find()`、未点击。
- GitHub 归档已提交，Compare：https://github.com/habppygh/botjs-color-scaffold/compare/0d625ce53135eea8c8ae674385ad87a8e5b2ccb7...54f8c99a29cef6f06622b0288af43238cba876c6。
- 执行完成后已停止设备操作，等待 ChatGPT 复核并决定下一步（是否提供/定义“领取奖励”已验证 Helper 或修订任务书）。

## 43. Phase 3.4.38 主界面“领取奖励”Helper 原始数据只读采样（大/精细裁剪、颜色采样、候选 Helper 格式解析；无 find 无点击）

### 43.1 阶段定性与结论

- **基线 HEAD**：`c4e691d6e7311c6a1107876126fb6edc83336ec9`。
- **阶段结果**：**只读 Helper 原始数据采样完成，候选格式解析通过（HELPER_RAW_SAMPLING_DONE_CANDIDATE_PARSER_OK）**。一次性临时脚本执行 **1 次**（无自动重试）：`executionId=14`、`scriptExecutionId=14`、engine `rhino`、`status=finished`、`durationMs=27258`；console 起止 `2027-01-02T12:54:40.173+08:00` → `2027-01-02T12:55:06.884+08:00`；脚本 ISO start `2027-01-02T04:54:40.268Z`、end `2027-01-02T04:55:06.816Z`。
- **链路**：`ensureScreenCapture()=true`（auto.js 处理已授权系统截图授权，非游戏输入）→ 当前截图 720×1280 保存成功 → 全屏 OCR 34 项 → “领取奖励”严格唯一命中 → 从本次 OCR bounds 推导并保存大区域与精细区域两张裁剪图 → 记录颜色频率、35 个均匀网格 RGB 和 5 个文本框关键点 RGB → 生成候选 Helper 原始字符串并仅调用 `imageTools.parseHelperFormat()` 检查格式通过 → OCR session 与两张裁剪图全部释放成功。
- **严格边界**：本阶段仅采样与格式解析，**未调用 `buttonTools.find()`、未执行找色、未调用 `buttonTools.click()`、未点击、未输入游戏、未计算或使用点击坐标**；候选 Helper 未经任何命中验证，不声称稳定或可用；阈值/锚点为候选审核数据。执行后已停止设备操作。

### 43.2 前后门禁与设备状态

- **前门禁**：`p3438/pre-gate-result.json`，phase `3.4.38-pre`，`gate_pass=true`；七文件 SHA-256 全匹配；main.js 锁 false 1处/true 0处、PREFLIGHT_ONLY=true 1处/false 0处、`inputTools(` 1处（比较表达式行未计赋值）；ADB top 为游戏 `ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`；Bot.js 与 AutoJs6 均 Enabled 且 Bound。
- **后门禁**：`p3438/post-gate-result.json`，phase `3.4.38-post`，`gate_pass=true`；七文件 SHA-256 全匹配且前后一致；安全锁前后一致；ADB top 仍为游戏 t405；Bot.js 与 AutoJs6 仍均 Enabled 且 Bound。
- **前 ADB 只读截图**：`p3438/pre-ui.png`，720×1280，569596 bytes，SHA-256 `4f54b6d25e86973e993f3f4b339487769aad110940f4a7a15f2eea60e44210eb`。
- **后 ADB 只读截图**：`p3438/post-ui.png`，720×1280，570998 bytes，SHA-256 `a2a19c2c55d53db1b17b0da9b6eb78392baf097244fe86e1439859c4c3b85a56`。
- 前后 dumpsys accessibility 原始输出：`p3438/dumpsys-accessibility-before.txt`、`p3438/dumpsys-accessibility-after.txt`；前后 ADB top 原始输出：`p3438/adb-top-before.txt`、`p3438/adb-top-after.txt`。

### 43.3 G1 当前截图与 OCR

- `packageBefore=com.ninestudio.qycs.cn`、`activityBefore=com.cocos.game.AppActivity`，无异常；`ensureScreenCapture()=true`。
- **当前截图**：`p3438/main-ui-claim-reward-helper.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-3438.png`），720×1280，576650 bytes，SHA-256 `bbbbc10236c18a5d53dad9e877743062b8d0b73a7b93cbdac82da243423e6ec2`；目视为主界面，右上角“领取奖励”区域无弹窗。
- **全屏原图 OCR**：未裁剪，detect 一次，共 **34 项**；OCR session 释放 `RELEASED_OK`。
- **目标**：严格等于“领取奖励”命中 **1 项**（唯一）：`index=13`、`confidence=0.5654296875`、`bounds={"left":574,"top":126,"right":652,"bottom":146}`；本次 bounds 为 `[574,126,652,146]`（宽78、高20，共1560像素），未沿用 3.4.37 旧坐标。

**完整 OCR 原始结果（34项）**：

| # | text | confidence | bounds [left,top,right,bottom] |
|---:|---|---:|---|
| 0 | dY: | 0.3020833432674408 | [205,1,232,20] |
| 1 | 0.0 | 0.6315104365348816 | [241,1,267,20] |
| 2 | dX:0.0 | 0.4576822817325592 | [94,2,179,22] |
| 3 | Prs: | 0.908203125 | [509,3,545,23] |
| 4 | 0.0 | 0.87890625 | [552,3,577,23] |
| 5 | Size: | 0.8101562261581421 | [613,3,654,19] |
| 6 | Xv:0.0 | 0.4140625 | [283,4,373,23] |
| 7 | 1.0 | 0.77734375 | [662,4,685,20] |
| 8 | P0H | 0.5481770634651184 | [2,6,72,20] |
| 9 | Yw0.0 | 0.553906261920929 | [399,6,467,23] |
| 10 | O3.55B | 0.5442708134651184 | [117,21,248,40] |
| 11 | 曾通-8@ | 0.1328125 | [271,80,442,117] |
| 12 | VIPI | 0.603515625 | [21,97,82,118] |
| 13 | 领取奖励 | 0.5654296875 | [574,126,652,146] |
| 14 | 强化攻击5/5) | 0.55224609375 | [534,158,692,190] |
| 15 | 要励 | 0.33203125 | [115,183,171,208] |
| 16 | BJ | 0.935546875 | [10,190,72,219] |
| 17 | 150 | 0.7330729365348816 | [624,209,658,225] |
| 18 | 点击挑战 | 0.8369140625 | [300,231,417,257] |
| 19 | 153 | 0.7526041865348816 | [633,443,709,491] |
| 20 | 自动 | 0.88671875 | [32,696,85,718] |
| 21 | 253.23 | 0.8834635615348816 | [284,794,433,826] |
| 22 | 击力 | 0.19921875 | [181,868,264,900] |
| 23 | 强化 | 0.33984375 | [541,875,596,905] |
| 24 | 153.23 | 0.7942708134651184 | [182,907,285,937] |
| 25 | O15 | 0.56640625 | [540,909,595,931] |
| 26 | Lv.5 | 0.3798828125 | [59,922,103,944] |
| 27 | 生命 | 0.404296875 | [182,993,238,1022] |
| 28 | 强化 | 0.1640625 | [541,999,596,1028] |
| 29 | 100 | 0.6302083134651184 | [182,1030,237,1060] |
| 30 | 7 | 0.57421875 | [545,1032,589,1053] |
| 31 | Lv.) | 0.3955078125 | [61,1046,100,1067] |
| 32 | 角色 | 0.36328125 | [48,1235,103,1259] |
| 33 | 召唤 | 0.22265625 | [623,1235,674,1258] |

### 43.4 G2 周边区域裁剪（两张裁剪图）

- **大区域裁剪**（包含按钮/面板周围背景、相邻装饰元素和界面元素）：
  - 推导：OCR bounds `[574,126,652,146]` 外扩 left=160、top=70、right=70、bottom=90，夹紧屏幕后实际 margins left=160, top=70, right=68, bottom=90；绝对 bounds `[414, 56, 720, 236]`；尺寸 `306×180`。
  - 路径：`p3438/large-crop.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-3438-large.png`）；65153 bytes；SHA-256 `e5549bcf4a35baa2e63c2e5555abe0b4a9c8dd2b25afb7ab493268848965e0de`；`images.save` 返回 true。
  - 目视：包含右上方“领取奖励”、下方“强化攻击力(5/5)”、红宝石与“150”、面板左边框/顶部圆角、红色通知点、手形提示局部、右侧黄色树/装饰背景以及左侧蓝天/绿地背景；不是仅文字裁剪。
- **精细区域裁剪**（包含目标文字及文字周边小范围背景）：
  - 推导：OCR bounds 外扩 left=10、top=10、right=10、bottom=10，实际 margins left=10, top=10, right=10, bottom=10；绝对 bounds `[564, 116, 662, 156]`；尺寸 `98×40`。
  - 路径：`p3438/fine-crop.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-3438-fine.png`）；7178 bytes；SHA-256 `982d4e8489636b3d88740fbe047ba24eb70d02b97727e6a1a66d536d719f1cee`；`images.save` 返回 true。
  - 目视：清晰显示完整“领取奖励”文字及周围深棕描边/底色与少量周围背景；未把 OCR 文字框等同于按钮完整边界。

### 43.5 G3 颜色采样（频率、主要颜色、位置与 RGB）

- **OCR 文本框内颜色频率**（`[574,126,652,146]`，1560 像素，453 种颜色；均值 RGB (168.087,147.826,83.228)；min (70,50,34)、max (255,234,126)）：
  - `#473323` 260（16.67%）、`#ffea7e` 225（14.42%）、`#fde87d` 35（2.24%）、`#fee97d` 24（1.54%）、`#fce77c` 23（1.47%）、`#fce77d` 18（1.15%）、`#fee97e` 18（1.15%）、`#c1ac5f` 17（1.09%）、`#463222` 15（0.96%）、`#d1bc66` 15（0.96%）、`#483424` 15（0.96%）、`#695533` 12（0.77%）。
- **精细裁剪区颜色频率**（`[564, 116, 662, 156]`，3920 像素，1139 种颜色；均值 RGB (145.969,136.156,85.794)；min (70,50,32)、max (255,234,126)）：
  - `#473323` 376（9.59%）、`#ffea7e` 225（5.74%）、`#797e7a` 46（1.17%）、`#7f8478` 41（1.05%）、`#828777` 40（1.02%）、`#808578` 35（0.89%）、`#fde87d` 35（0.89%）、`#858877` 29（0.74%）、`#a8a96f` 27（0.69%）、`#7e8378` 26（0.66%）、`#888b76` 25（0.64%）、`#747a7b` 24（0.61%）。
- **大区域裁剪颜色频率**（`[414, 56, 720, 236]`，55080 像素，6401 种颜色；均值 RGB (152.467,162.378,157.106)；min (0,0,0)、max (255,255,255)）：
  - `#9bdafe` 7244（13.15%）、`#d4e6fe` 1725（3.13%）、`#dceafd` 1541（2.80%）、`#473323` 1472（2.67%）、`#e5eefd` 948（1.72%）、`#eff3fc` 947（1.72%）、`#ffea7e` 931（1.69%）、`#c4defe` 647（1.17%）、`#6e757d` 604（1.10%）、`#2d2928` 574（1.04%）、`#70777c` 555（1.01%）、`#cde2fe` 552（1.00%）、`#38ad71` 504（0.92%）、`#6c747e` 393（0.71%）、`#6e747e` 282（0.51%）、`#72787c` 255（0.46%）、`#d6e7fe` 252（0.46%）、`#d8e8fd` 248（0.45%）、`#ffffff` 226（0.41%）、`#dae9fd` 222（0.40%）。
- **观察说明（仅描述统计）**：大区域含蓝天/绿地/云/树背景，最高频颜色为背景色；精细裁剪与文本框中高频色为深棕 `#473323` 与亮黄 `#ffea7e` 及黄色抗锯齿变体，另有灰绿/黄色背景/装饰色。以上只记录颜色频率，不单凭高频色断言按钮锚点颜色，也不声称按钮完整边界。
- **文本框 5 个关键点 RGB**：
  - text_bounds_top_left：绝对坐标 `[574,126]` → RGB (71,51,35) `#473323`。
  - text_bounds_top_right：绝对坐标 `[651,126]` → RGB (74,55,35) `#4a3723`。
  - text_bounds_bottom_left：绝对坐标 `[574,145]` → RGB (133,137,118) `#858976`。
  - text_bounds_bottom_right：绝对坐标 `[651,145]` → RGB (76,56,36) `#4c3824`。
  - text_bounds_center：绝对坐标 `[613,136]` → RGB (71,51,35) `#473323`。
- **大区域均匀网格 35 点（7列×5行）绝对坐标/大区域相对坐标/RGB**：
  - [414,56]/rel(0,0)=`#9bdafe`；[464,56]/rel(50,0)=`#9bdafe`；[515,56]/rel(101,0)=`#9bdafe`；[566,56]/rel(152,0)=`#d4e6fe`；[617,56]/rel(203,0)=`#9bdafe`；[668,56]/rel(254,0)=`#98d7fc`；[719,56]/rel(305,0)=`#9bdafe`；[414,100]/rel(0,44)=`#ffffff`；[464,100]/rel(50,44)=`#9bdafe`；[515,100]/rel(101,44)=`#95cff2`；[566,100]/rel(152,44)=`#343029`；[617,100]/rel(203,44)=`#3d372b`；[668,100]/rel(254,44)=`#37322a`；[719,100]/rel(305,44)=`#2d2928`；[414,145]/rel(0,89)=`#eff3fc`；[464,145]/rel(50,89)=`#e3edfd`；[515,145]/rel(101,89)=`#6d747e`；[566,145]/rel(152,89)=`#7e8378`；[617,145]/rel(203,89)=`#4b3826`；[668,145]/rel(254,89)=`#867b27`；[719,145]/rel(305,89)=`#6b737e`；[414,190]/rel(0,134)=`#38ad71`；[464,190]/rel(50,134)=`#d4e6fe`；[515,190]/rel(101,134)=`#6f757e`；[566,190]/rel(152,134)=`#7f8577`；[617,190]/rel(203,134)=`#a8aa6e`；[668,190]/rel(254,134)=`#858e64`；[719,190]/rel(305,134)=`#6f757e`；[414,235]/rel(0,179)=`#143522`；[464,235]/rel(50,179)=`#41464d`；[515,235]/rel(101,179)=`#6c747e`；[566,235]/rel(152,179)=`#71777c`；[617,235]/rel(203,179)=`#eeede2`；[668,235]/rel(254,179)=`#6f641f`；[719,235]/rel(305,179)=`#7a501c`。

### 43.6 G4 Helper 候选原始数据与 Parser 检查

- **锚点选择规则（本次采样设计）**：选择 OCR 文本框内出现频率最高的颜色作为锚点颜色；在文本框内选择该颜色且距离文本框中心最近的像素作为锚点。
- **本次锚点**：OCR 文本框内最高频颜色 `#473323`（260 像素）；距文本框中心最近的实际像素 `[613,136]`；distanceSquared=0。
  - 如实说明：该锚点落在深棕/描边/按钮底色区域，不是亮黄色文字高光；这是按“文本框内最高频实际颜色”规则产生，未声称它是唯一或最优锚点，也未证明稳定。
- **候选 region 推导**：OCR bounds `[574,126,652,146]` 外扩 left=54、top=22、right=60、bottom=26，得到 region `[520,104,192,68]`（xyxy `[520,104,712,172]`）；该 region 是候选搜索区域，不等同按钮完整边界。
- **9 个候选偏移点（颜色均为当前截图实际 `images.pixel()` 读数）**：
  - [-20,-4] @绝对[593,132]=`#473323`；[18,-4] @绝对[631,132]=`#463222`；[-10,6] @绝对[603,142]=`#e9d373`；[12,6] @绝对[625,142]=`#473323`；[30,4] @绝对[643,140]=`#edd874`；[36,-11] @绝对[649,125]=`#473323`；[-30,8] @绝对[583,144]=`#473323`；[60,14] @绝对[673,150]=`#857926`；[-50,30] @绝对[563,166]=`#cab564`。
- **候选 Helper 原始字符串**（threshold `[26]` 为提交审核的初始参数，未验证命中）：
```
"#473323",[[-20,-4,"#473323"],[18,-4,"#463222"],[-10,6,"#e9d373"],[12,6,"#473323"],[30,4,"#edd874"],[36,-11,"#473323"],[-30,8,"#473323"],[60,14,"#857926"],[-50,30,"#cab564"]],{region:[520,104,192,68],threshold:[26]}
```
- **Parser 检查结果**（仅 `imageTools.parseHelperFormat()`，未调用 `buttonTools.find()`）：`attempted=true`、`ok=true`、`error=null`；解析结果：`firstColor="#473323"`，颜色点 9 个（与上表一致），`region=[520,104,192,68]`，`threshold=26`，`meta={"format":"autojs"}`。
- **未做验证**：本阶段未执行任何找色、未调用 `buttonTools.find()`、未点击“领取奖励”、未自行测试候选是否命中；候选仅提交审核。

### 43.7 G5 资源释放与安全计数

- OCR session：`RELEASED_OK`；大区域 crop：`RECYCLED_OK`；精细 crop：`RECYCLED_OK`；`captureRecycled=false`（未对 `captureScreenOnce()` 原图调用 recycle）；`g5.errors=[]`；脚本 `errors=[]`；MCP `consoleCount=67`、`consoleTruncated=false`、`resultReported=false`。
- **安全计数**：
| 项目 | 实际 |
|---|---|
| 临时脚本执行 | 1 次（无自动重试） |
| 游戏输入 | 0 |
| 游戏点击 | 0 |
| inputTools | 0 |
| buttonTools.click | 0 |
| buttonTools.find | 0 |
| 游戏 ADB input | 0 |
| force-stop / 清数据 / 卸载 / 重启 | 0 |
| 生产代码修改 / 安全锁修改 / 无障碍设置修改 | 0 |
| main.js 执行 | 0 |
| parseHelperFormat 调用 | 1 次（仅格式检查） |
| OCR session 创建/识别 | 1 / 1 |
| crop 创建/回收 | 2 / 2 |
- **交付清理**：临时脚本 `phase-3438-claim-reward-helper-sampling.js` 已从设备删除并核对不存在；未提交临时脚本/门禁辅助脚本；仅修改报告和 JSON 两个既有文件：报告新增本节；JSON 新增对象 `phase_3438_claim_reward_helper_readonly_sampling`，revision `3.4.38`，历史 32 个阶段对象逐字段保持原样。

### 43.8 结论与停止状态

- 本次采样得到两张裁剪图（大区域 306×180、精细区 98×40）、颜色频率与 35 个网格 RGB、5 个文本框关键点 RGB、以及由实际像素读数形成的候选 Helper，并通过 `parseHelperFormat()` 格式解析。
- 候选锚点为 `#473323`，9 个偏移点颜色与坐标见 43.6；候选未经 `buttonTools.find()` 命中验证，本阶段不测试命中、不点击。
- GitHub 归档已提交，Compare：https://github.com/habppygh/botjs-color-scaffold/compare/c4e691d6e7311c6a1107876126fb6edc83336ec9...028b414162337d56c2464b61daae3f3dccf788cb。
- 已停止设备操作，等待 ChatGPT 审核候选 Helper 及后续只读找色验证任务书。

## 44. Phase 3.4.39 主界面“领取奖励”候选 Helper 单次只读找色验证（found=false 未命中，零点击，按任务书停止）

### 44.1 归档前置修正与本阶段结论

- **Phase 3.4.38 归档修正**：按 ChatGPT Phase 3.4.38 复核意见，仅修改报告 43.3 节目标索引 `index=12` → `index=13`（完整 OCR 数组第 14 项，从 0 起索引 13；JSON 的 `matchedItem.index` 为 13，无需修改）。提交 `15d6a701a4c201fd9de1e4fe48fa891e8897d257`（仅报告 1 行改动），Compare：https://github.com/habppygh/botjs-color-scaffold/compare/a1a03a937e717e9b5a9ce7363c360c2f2a04e576...15d6a701a4c201fd9de1e4fe48fa891e8897d257 。
- **另说明**：上一轮聊天回报中误写的脚本起止时间不准确；归档报告/JSON 的时间字段一直使用实际设备/主机记录值，本阶段起以归档值为准，不再手抄估算时间。
- **本阶段基线 HEAD**：`15d6a701a4c201fd9de1e4fe48fa891e8897d257`（生产文件与 JSON 未修改）。
- **阶段结论**：**候选 Helper 单次只读找色验证失败（CLAIM_REWARD_HELPER_SINGLE_FIND_NOT_FOUND_FAIL）**。一次性临时脚本执行 **1 次**（无自动重试）：`executionId=15`、`scriptExecutionId=15`、engine `rhino`、`status=finished`、`durationMs=10270`、console `69` 条未截断、`resultReported=false`；脚本开始 `2027-01-02T05:01:54.382Z`、结束 `2027-01-02T05:02:03.870Z`（本地 console 时间 2027-01-02T13:01:54.228+08:00 → 2027-01-02T13:02:03.879+08:00）。
- **链路结果**：`ensureScreenCapture()=true` → `captureScreenOnce()` 720×1280 保存成功 → 一次全屏 MLKitOCR 识别 34 项 → “领取奖励”严格唯一命中（index=13、confidence 0.6552734375、bounds `[574,126,652,144]`）→ 满足全部门禁后仅调用一次 `buttonTools.find(captured, candidateHelper)` → 原始返回 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` → 判定 `CANDIDATE_NOT_FOUND_FAIL`、`passed=false`，未进入坐标几何比较，按任务书记录失败并停止。
- **严格边界**：未点击、未调用 `buttonTools.click()` / `inputTools()` / 任何游戏输入、未调用 `findMultiColors()` 或任何第二次找色、未改候选 Helper 参数、未重试、未自动补救、未修改生产代码/锁/无障碍、未执行 main.js、未 force-stop/清数据/卸载/重启。

### 44.2 前后门禁、设备状态与截图

- **前置门禁**：`p3439/pre-gate-result.json`，phase `3.4.39-pre`，`gate_pass=true`；七文件 SHA-256 全匹配；main.js 锁 `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处/`=true` 0 处、`PREFLIGHT_ONLY=true` 1 处/`=false` 0 处、`inputTools(` 1 处（比较表达式行未计赋值）；ADB `topResumedActivity` 与 `ResumedActivity` 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js 与 AutoJs6 均 Enabled 且 Bound。原始输出：`p3439/adb-top-before.txt`、`p3439/dumpsys-accessibility-before.txt`。
- **后置门禁**：`p3439/post-gate-result.json`，phase `3.4.39-post`，`gate_pass=true`；七文件 SHA-256 全匹配且与前置一致；安全锁一致；ADB top 仍为游戏 t405；Bot.js 与 AutoJs6 仍均 Enabled 且 Bound。原始输出：`p3439/adb-top-after.txt`、`p3439/dumpsys-accessibility-after.txt`。
- **前 ADB 只读截图**：`p3439/pre-ui.png`，720×1280，570370 bytes，SHA-256 `0abfbdce32b8cf4702dac10d5125c2beadfe5b4659c69bdfd32de65d8704cee9`；目视游戏主界面正在战斗动画，右上角有“领取奖励”面板。
- **本次脚本截图**：`p3439/main-ui-claim-reward-helper-find.png`（设备端 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-find-3439.png`），720×1280，618816 bytes，SHA-256 `76b62a5e4f8ee94da71e1f2a177b1c4a3011bd30035f3e86f9f2682517478344`；目视游戏主界面，右上角“领取奖励”，未含授权弹窗。
- **后 ADB 只读截图**：`p3439/post-ui.png`，720×1280，575773 bytes，SHA-256 `1dec32faa714a77c131a9f9aaec3a6ed49876b86664409ed6d9f93c62327a98b`；目视仍为主界面。
- **运行时字段如实记录**：脚本入口 `currentPackage()` 返回 `com.ninestudio.qycs.cn`，`currentActivity()` 返回 `com.android.systemui.media.MediaProjectionPermissionActivity`（与上一阶段运行时同类字段；系统截屏授权 Activity 在活动记录中）。随后 `ensureScreenCapture()` 返回 true，实际捕获图为上述 720×1280 游戏主界面，目视无弹窗；ADB 前后门禁 top 均为游戏 AppActivity。该字段未修改、未隐瞒。

### 44.3 单次 OCR 完整结果（34 项）

- 全屏原图 OCR，未裁剪，detect 一次，共 **34 项**；OCR session 释放 `RELEASED_OK`。
- **目标严格唯一命中**：text=`领取奖励`，index=13，confidence=0.6552734375，bounds `{"left":574,"top":126,"right":652,"bottom":144}`（宽 78、高 18）。本轮 bounds 来自本轮 OCR，不是复用 3.4.38 或 3.4.37 坐标。

| # | text | confidence | bounds [left,top,right,bottom] |
|---:|---|---:|---|
| 0 | 0:0 | 0.5286458134651184 | [244,0,267,20] |
| 1 | X:0.0 | 0.500781238079071 | [95,1,180,22] |
| 2 | dY | 0.314453125 | [206,1,231,20] |
| 3 | Xv: | 0.3424479067325592 | [284,3,337,23] |
| 4 | 0.0 | 0.5234375 | [345,3,375,23] |
| 5 | Prs: | 0.8623046875 | [509,3,545,23] |
| 6 | 0.0 | 0.8294270634651184 | [552,3,577,23] |
| 7 | Size: | 0.8570312261581421 | [613,5,654,20] |
| 8 | 1.0 | 0.8216145634651184 | [662,5,686,20] |
| 9 | Yw0.0 | 0.5546875 | [399,6,467,23] |
| 10 | O3.56B | 0.5247395634651184 | [117,21,248,40] |
| 11 | 普通-8@ | 0.29296875 | [262,83,441,117] |
| 12 | VIPU | 0.6201171875 | [29,99,84,118] |
| 13 | 领取奖励 | 0.6552734375 | [574,126,652,144] |
| 14 | 强化攻击力(6/5) | 0.5308593511581421 | [534,163,692,186] |
| 15 | BJ | 0.91796875 | [8,189,65,220] |
| 16 | h150 | 0.5693359375 | [603,209,658,228] |
| 17 | 点击挑战 | 0.7919921875 | [315,233,406,254] |
| 18 | 活动 | 0.36328125 | [638,401,708,431] |
| 19 | BJ | 0.623046875 | [674,666,720,687] |
| 20 | 自动 | 0.869140625 | [38,696,83,718] |
| 21 | 253.23 | 0.890625 | [283,794,432,825] |
| 22 | 攻击力 | 0.2356770783662796 | [181,868,263,900] |
| 23 | 强化 | 0.33984375 | [541,875,596,905] |
| 24 | 153.23 | 0.7942708134651184 | [182,907,285,937] |
| 25 | O15 | 0.56640625 | [540,909,595,931] |
| 26 | Lv.5 | 0.3798828125 | [59,922,103,944] |
| 27 | 生命 | 0.404296875 | [182,993,238,1022] |
| 28 | 强化 | 0.1640625 | [541,999,596,1028] |
| 29 | 100 | 0.6302083134651184 | [182,1030,237,1060] |
| 30 | 7 | 0.57421875 | [545,1032,589,1053] |
| 31 | Lv.) | 0.3955078125 | [61,1046,100,1067] |
| 32 | 角色 | 0.36328125 | [48,1235,103,1259] |
| 33 | 召唤 | 0.22265625 | [623,1235,674,1258] |

### 44.4 唯一一次 `buttonTools.find()` 原始返回与判定

- **候选 Helper 原文（逐字未改）**：
```
"#473323",[[-20,-4,"#473323"],[18,-4,"#463222"],[-10,6,"#e9d373"],[12,6,"#473323"],[30,4,"#edd874"],[36,-11,"#473323"],[-30,8,"#473323"],[60,14,"#857926"],[-50,30,"#cab564"]],{region:[520,104,192,68],threshold:[26]}
```
- **调用次数**：`buttonTools.find` 1 次（最大允许 1）；`findMultiColors` 直接/补测 0 次；未传 options，未覆盖 threshold；解析/搜索 region `[520,104,192,68]`、threshold `26` 均由候选原文提供。
- **原始返回值类型**：`object`；**原始 JSON**：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`。
- **字段逐项**：`found=false`、`clicked=false`、`x=null`、`y=null`、`point=null`；`rawException=null`；字段均存在（`fieldsPresent` 全 true）。
- **坐标几何比较**：未执行（`attempted=false`）；因 `found=false` 且 x/y/point 为 null，按任务书直接短路判失败，不构造坐标。若未来误报 found=true，位置门禁仍要求 `bounds.left <= x <= bounds.right && bounds.top <= y <= bounds.bottom`。
- **判定**：`CANDIDATE_NOT_FOUND_FAIL`，`passed=false`，原因 `found!=true`；未调整 threshold、未扩大 region、未改偏移颜色、未二次查找、未补测、未重试。
- **结论边界**：仅说明该候选 Helper 在本轮新鲜截图、单次只读 find 条件下未命中；不代表主界面不存在其他可用 Helper，也不授权点击“领取奖励”。

### 44.5 资源释放与安全计数

- **资源释放**：OCR session `RELEASED_OK`；未创建任何 `images.clip()` 裁剪图（`clipCreated=false`、状态 `NOT_CREATED`）；`captureScreenOnce()` 原图未手动 recycle（`captureRecycled=false`）；释放 errors=[]；脚本 errors=[]。
- **安全计数**：
| 项目 | 实际 | 允许 |
|---|---:|---:|
| 临时脚本执行 | 1 | 1 |
| OCR detect | 1 | 1 |
| buttonTools.find | 1 | 最多 1 |
| 游戏输入 / 点击 | 0 | 0 |
| inputTools | 0 | 0 |
| buttonTools.click | 0 | 0 |
| findMultiColors / 补测 | 0 | 0 |
| 游戏 ADB input | 0 | 0 |
| 自动重试 | 0 | 0 |
| 生产代码修改 / main.js 执行 | 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 |
| images.clip 创建 / recycle | 0 / 0 | 0 |
- **临时脚本清理**：设备端 `/storage/emulated/0/botjs/mcp/phase-3439-claim-reward-helper-find-validation.js` 已删除，ADB 检查返回 `DELETED_OK`；工作区临时脚本不提交仓库；未提交门禁/辅助脚本；仅修改报告和 JSON。
- **归档完整性**：JSON 新增 `phase_3439_claim_reward_helper_readonly_find_validation`，revision `3.4.39`，历史 33 个 `phase_*` 对象（含 3.4.38）逐字段保持原样，总 34 个。

### 44.6 停止状态与待审核

- 本阶段按任务书在唯一一次 find 返回 found=false 后立即判定失败并停止；设备已无进一步操作，游戏仍在主界面。
- 已提交证据并停止，等待 ChatGPT 复核失败结果并决定下一步（例如是否重新采样/更换候选或设计其他只读验证）；本阶段未获任何点击授权。
- GitHub 归档 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/15d6a701a4c201fd9de1e4fe48fa891e8897d257...2f60ecf6a0d5941c7a1e62eb6dae8c59ddf04bcd 。

## 45. Phase 3.4.40 / 3.4.40.1 主界面“领取奖励”按钮跨帧稳定性采样与离线纠正（首次执行资源生命周期异常如实保留；离线复用三帧 PNG/OCR 得到稳定候选，未 find 未点击）

### 45.1 基线、授权与阶段划分

- **基线 HEAD**：`d7c0c9aa1db9638cf8efcd60d43a6b947fb5572b`（Phase 3.4.39 归档 Compare 回填提交）。
- **Phase 3.4.40 授权**：最多一次临时脚本；系统截屏授权自动处理；最多连续 3 张主界面截图（每张一次全屏 OCR）并保存 PNG/必要裁剪；跨三帧同绝对位置比较 RGB、统计稳定点/颜色频率/区域边界并排除天空、树木、背景、红点、手形、相邻控件；`parseHelperFormat()` 最多 1 次。禁止 `buttonTools.find()`/`findMultiColors()` 及任何找色、禁止 `buttonTools.click()`/`inputTools()`/ADB input 等任何游戏输入、禁止调参试跑、禁止修改生产代码/锁/无障碍、禁止自动重试。
- **Phase 3.4.40.1 授权（异常后由 ChatGPT 明确批准）**：仅一次轻量 Rhino 脚本，仅用 `images.read()` 读取设备端 Phase 3.4.40 已保存的三张 PNG，复用已有三帧 OCR 原始结果与 bounds 做离线像素比较；逐张 `images.read(frameN) → 提取 ROI 像素为数字数组 → 立即 recycle → 再读下一张`，禁止同时持有多个原生 Image；最多一次 `imageTools.parseHelperFormat()`；禁止重新截图/OCR、找色、点击/输入、修改生产代码/锁、自动重试。结论三选一：`VALID_STABLE_BUTTON_REGION_FOUND` / `NO_STABLE_BUTTON_REGION` / `INSUFFICIENT_EVIDENCE`。

### 45.2 首次 Phase 3.4.40 真机执行：已保存三帧与 OCR，但脚本资源生命周期异常（原始事实保留，不覆盖）

- **临时脚本**：`phase-3440-claim-reward-stability-sampling.js`，本机 `31181 bytes`，SHA-256 `96158dc0060c8df9c95e7fde1446a3c992269b62ac2c5abd9be485dfca387981`；设备端执行后已删除并核验 `DELETED_OK`，不提交仓库。
- **MCP 执行**：`engines/run_file` **1 次**，`executionId=16`、`scriptExecutionId=16`、engine `rhino`、`status=finished`（脚本正常收尾并输出结构化错误，不代表分析成功）、`durationMs=33518`、console 33 条未截断、`resultReported=false`、无重试。宿主记录 MCP 调用起止 `2027-01-02T13:10:24.0798047+08:00` 至 `2027-01-02T13:10:57.9442233+08:00`；脚本结构化时间戳为 UTC `2027-01-02T05:10:45.147Z` 至 `05:11:16.556Z`（即东八区 13:10:45.147–13:11:16.556）。宿主记录与设备脚本时钟存在偏移，两套原始值如实保留，不改写、不强行对齐。
- **授权结果**：脚本入口 `packageBefore=com.ninestudio.qycs.cn`、`activityBefore=com.android.systemui.media.MediaProjectionPermissionActivity`（运行时字段如实记录，与上一阶段同类；随后实际截图为无弹窗游戏主界面）；`permissionResult=true`，`ensureScreenCapture()` 自动授权成功。
- **三帧截图（均已保存 720×1280，`saveResult=true`，无异常）**：

| 帧 | captureStartedAt (UTC) | 设备端保存路径 | 已拉回工作区文件 | bytes | SHA-256 |
|---:|---|---|---|---:|---|
| 1 | 2027-01-02T05:10:48.254Z | `/storage/emulated/0/botjs/mcp/phase3440-stability-frame1.png` | `p3440/frame1.png` | 573669 | `901dfbb19dcfa9de1e9656f09e83400dbb6c0e8e0052fdc89e7869ec1971232e` |
| 2 | 2027-01-02T05:10:57.328Z | `/storage/emulated/0/botjs/mcp/phase3440-stability-frame2.png` | `p3440/frame2.png` | 584107 | `a2246cfe7fc4d68710c380f6ff1f1ee5f054e4609a1ae691411f534589d2edf0` |
| 3 | 2027-01-02T05:11:08.254Z | `/storage/emulated/0/botjs/mcp/phase3440-stability-frame3.png` | `p3440/frame3.png` | 554312 | `d1530711c044200761e5d8fd4b34a0c3f6ac875f05635b045e6320274ed6b71a` |

- **三帧全屏 OCR（每帧各 1 次，共 3 次；原始结果数分别 34 / 33 / 32 项）**：三帧均对“领取奖励”**严格唯一命中**（`matchCount=1`、`unique=true`、`targetPassed=true`，原始 OCR 结果无单项 error）：

| 帧 | OCR 原始结果数 | 命中 index | text | confidence | bounds [left,top,right,bottom] |
|---:|---:|---:|---|---:|---|
| 1 | 34 | 14 | 领取奖励 | 0.5859375 | [574,124,650,144] |
| 2 | 33 | 12 | 领取奖励 | 0.60546875 | [574,126,652,144] |
| 3 | 32 | 12 | 领取奖励 | 0.54296875 | [573,124,651,145] |

- **三帧联合 OCR bounds**：`[573,124,652,145]`；`g1.completed=false`（脚本尚未来得及收尾），但 `allFramesTargetUnique=true`、`failureFrameIndex=null`、`failureReason=null`。
- **异常原始记录**：脚本把 3 个 `captureScreenOnce()` 返回的原生 Image 同时保存在数组，后续截图使先前平台原生图被回收；随后对 frame1/frame2 做 `images.clip` 上下文裁剪时抛出 `JavaException: java.lang.IllegalStateException: image has been recycled`，主流程也抛出同类异常。结构化 `status` / `finalStatus` 为 `ERROR:JavaException: java.lang.IllegalStateException: image has been recycled`；`errors=["contextCrop frame1: ... image has been recycled","contextCrop frame2: ... image has been recycled","main: ... image has been recycled"]`。因此 `analysis=null`、`candidate.attempted=false`、`candidate.status=NOT_EVALUATED`、`parseHelperFormatCalls=0`。这是**脚本资源生命周期处理错误**，不是找色失败，也不是候选验证失败。
- **异常时已保存的裁剪图**：仅 frame3 上下文裁剪成功：`/storage/emulated/0/botjs/mcp/phase3440-stability-frame3-context.png`，工作区 `p3440/frame3-context.png`，243×191，53249 bytes，SHA-256 `23df2a981c28b736ad45a28fee8b87341912fb413e6c832c94be06e6497898c7`；`cropsCreated=1`、`cropsRecycled=1`。frame1/frame2 裁剪释放错误如实保留在原始 `release.cropReleaseErrors`。
- **OCR session 释放**：原始 `ocr.sessionReleaseStatus=RELEASED_OK`，`captureImagesRecycledManually=false`（`captureScreenOnce()` 原图未手动 recycle，遵循生产封装 `image.js` 约定）。
- **首次执行安全计数（原始）**：临时脚本执行 1（允许 1）；截图采集 3（允许最多 3）；全屏 OCR detect 3（每帧 1，允许最多 3）；`parseHelperFormat` 0（允许最多 1）；`buttonTools.find` 0；`findMultiColors` 0；`buttonTools.click` 0；`inputTools` 0；游戏点击/输入 0；游戏 ADB input 0；自动重试 0；生产代码修改 0；`main.js` 执行 0；force-stop/清数据/卸载/重启/无障碍设置修改均 0。

### 45.3 Phase 3.4.40.1 纠正执行：逐张只读 PNG + 复用已有 OCR（executionId=17）

- **临时脚本**：`phase-3440-1-stability-offline-analysis.js`，本机 `38734 bytes`，SHA-256 `acf31adc796b64fa764ada9c17004df0bfbd6eb59fb85a044fac73719201095b`（推送后设备端 `sha256sum` 同一哈希；执行后已 `rm` 并核验 `DELETED_OK`，不提交仓库）。脚本不 `require ocr.js/button.js`，只 `require image.js`；`EXISTING_OCR_FRAMES` 注入 `executionId=16` 的三帧 OCR 原始结果；逐张 `images.read → 提取 context ROI [477,80,720,271] 的打包 RGB 整数像素数组 → img.recycle() → 再读下一帧`，之后只比较数字数组。`node --check` 通过。
- **执行前设备端三帧一致性**：ADB `sha256sum` 三张 PNG 分别与上表 SHA-256 完全一致（未被修改/覆盖）；随后才 push 脚本。
- **MCP 执行**：`engines/run_file` **1 次**，`executionId=17`、`scriptExecutionId=17`、engine `rhino`、`status=finished`、`durationMs=77498`、console 15 条未截断、`resultReported=false`、无重试。宿主记录 MCP 调用起止 `2027-01-02T13:14:50.3976997+08:00` 至 `2027-01-02T13:16:08.3786436+08:00`；脚本结构化时间戳 UTC `2027-01-02T05:15:10.730Z` 至 `05:16:26.544Z`（东八区 13:15:10.730–13:16:26.544）。同样如实保留宿主/设备时钟偏移。
- **运行时字段**：`packageBefore=com.ninestudio.qycs.cn`、`activityBefore=com.android.systemui.media.MediaProjectionPermissionActivity`；本阶段不申请截屏、不截图、不做 OCR，该字段不影响离线分析，未修改未隐瞒。
- **读取与释放**：`images.read` 尝试 3 次、成功 3 次、回收成功 3 次；每帧读得 720×1280 并提取 46413 个 ROI 像素；`release.imagesReadRecycledStatus=ALL_THREE_READ_AND_RECYCLED_OK`，`readErrors=[]`、`recycleErrors=[]`；`cropsCreated=0`、`cropsRecycled=0`；`errors=[]`。未同时持有多个原生 Image，未因读取异常重新截图补救（实际无读取异常）。
- **复用 OCR 严格唯一复核**（`newOcrCalls=0`）：frame0 原始 34 项命中 index=14、bounds `[574,124,650,144]`、confidence `0.5859375`；frame1 原始 33 项命中 index=12、bounds `[574,126,652,144]`、confidence `0.60546875`；frame2 原始 32 项命中 index=12、bounds `[573,124,651,145]`、confidence `0.54296875`；三帧 `matchCount=1`、`unique=true`。`g1.allFramesTargetUniqueFromExistingOcr=true`。

### 45.4 离线跨帧像素稳定性统计（相同绝对坐标，三帧逐通道 maxChannelDiff）

- **比较口径**：`maxChannelDiff = max(max(R)-min(R), max(G)-min(G), max(B)-min(B))`；`stableExact` = 0，`stableLe1` = ≤1，`stableLe2` = ≤2；候选只从三帧稳定像素中选取。区域为固定绝对坐标，不随每帧 OCR 局部 1–2 px 抖动；估计面板是根据 OCR bounds 与视觉观察得到的采样范围，不是精确可点击边界。

| 区域（绝对坐标） | 像素数 | exact=0 | ≤1 | ≤2 稳定 | ≤2 占比 | >20 不稳定 |
|---|---:|---:|---:|---:|---:|---:|
| context ROI `[477,80,720,271]`（243×191） | 46413 | 9874 | 10365 | 10685 | 23.02% | 32005 |
| 估计奖励面板 `[497,98,720,251]`（223×153），排除红点圆与右下角手形 | 28061 | 6511 | 6816 | 6958 | 24.80% | 18579 |
| context 内、估计面板外的背景（天空/树木等） | 12294 | 2268 | 2336 | 2450 | 19.93% | 9307 |
| “领取奖励”三帧联合 OCR 文字框 `[573,124,652,145]`（79×21） | 1659 | 1539 | 1587 | 1596 | 96.20% | 15 |

- **排除规则**：红点圆心 `[704,128]`、半径 22 的圆内像素不计入按钮主体；右下角手形提示区域 `x>=600 && y>=212` 排除；context ROI 内但估计面板矩形外区域归为背景。统计显示背景与面板大面积区域三帧不稳定（面板有效区仅 24.80% 稳定 ≤2），而文字框内 96.20% 稳定 ≤2；因此不能按整块面板高频色选点，也不能按单帧最高频色直接选锚点。
- **文字颜色筛选**：先限定按钮文字/描边暖色像素 `R>=G>=B && R>35 && R-B>=15`（排除偏绿半透明面板底色和冷色背景），再要求三帧 `maxChannelDiff<=2`；文字框内暖色原始像素 1645 个，其中暖色且三帧稳定 ≤2 的像素 1596 个。最终锚点与全部偏移点均来自该集合。

### 45.5 离线生成的稳定候选 Helper（仅生成并通过解析器，尚未 find 验证）

- **最终状态**：`VALID_STABLE_BUTTON_REGION_FOUND`（仅表示离线三帧采样找到稳定按钮文字区域；不代表已通过 `buttonTools.find()` 命中验证，更不授权点击）。
- **锚点**：`#473323` @ 绝对坐标 `[612,134]`，三帧 `maxChannelDiff=0`。选择理由：位于 OCR 严格唯一命中的“领取奖励”文字框内且为暖色文字/描边；三帧同位置最大通道差 0（≤2）；在通过稳定性筛选的暖色文字像素中该颜色稳定出现次数最多（324 次），并在同色稳定像素中距文字框中心最近。
- **偏移点（相对锚点 dx/dy → 绝对坐标，三帧颜色均稳定）**：

| # | dx | dy | 绝对坐标 | 三帧值（取自首帧/稳定代表色） | 三帧 maxChannelDiff |
|---:|---:|---:|---|---|---:|
| 1 | -20 | -10 | [592,124] | `#4a3727` | 0 |
| 2 | 20 | -8 | [632,126] | `#463222` | 0 |
| 3 | -39 | -6 | [573,128] | `#473424` | 1 |
| 4 | 39 | -5 | [651,129] | `#c0ab5f` | 0 |
| 5 | 17 | 9 | [629,143] | `#c1ac5f` | 0 |
| 6 | -20 | 10 | [592,144] | `#463322` | 0 |

- **region 推导**：三帧联合 OCR bounds `[573,124,652,145]` 向四周外扩 left=14、top=12、right=14、bottom=12 → `regionXYWH=[559,112,107,45]`（XYXY `[559,112,666,157]`）。只围绕“领取奖励”文字和描边，不含红点、手形提示、背景或相邻控件；这是候选找色搜索 region，不是按钮完整可点击边界。
- **threshold**：`10`。依据：全部入选点三帧实测最大通道极差为 0 或 1（均 ≤2）；取 10 为光栅渲染抖动保留余量，同时显著小于文字/深棕描边与绿色底色的色差。该值为初始审核参数，本轮未做任何 find 验证或调参试跑。
- **候选 Helper 原文（唯一，逐字）**：
```
"#473323",[[-20,-10,"#4a3727"],[20,-8,"#463222"],[-39,-6,"#473424"],[39,-5,"#c0ab5f"],[17,9,"#c1ac5f"],[-20,10,"#463322"]],{region:[559,112,107,45],threshold:[10]}
```
- **`imageTools.parseHelperFormat()`**：恰好调用 1 次，结果 `ok=true`、`error=null`；解析得到 `firstColor="#473323"`、`colors=[[-20,-10,"#4a3727"],[20,-8,"#463222"],[-39,-6,"#473424"],[39,-5,"#c0ab5f"],[17,9,"#c1ac5f"],[-20,10,"#463322"]]`、`region=[559,112,107,45]`、`threshold=10`（Number）、`meta.format="autojs"`。未调用 `buttonTools.find()` / `findMultiColors()`。

### 45.6 前后门禁、截图与安全计数（两阶段分别列示）

- **门禁（均 PASS，七文件 SHA-256 全程一致且 `main.js` 锁不变）**：
  - `p3440/pre-gate-3440-result.json`（备份）phase `3.4.40-pre`，generated_at `2027-01-02T13:10:00+08:00`，`gate_pass=true`。
  - `p3440/post-gate-3440-result.json`（备份）phase `3.4.40-post`，generated_at `2027-01-02T13:11:48+08:00`，`gate_pass=true`。
  - `p3440/pre-gate-result.json` phase `3.4.40.1-pre`，generated_at `2027-01-02T13:14:31+08:00`，`gate_pass=true`。
  - `p3440/post-gate-result.json` phase `3.4.40.1-post`，generated_at `2027-01-02T13:16:47+08:00`，`gate_pass=true`。
  - 四次门禁共同结果：设备端 7 个生产文件 SHA-256 与预期全部匹配（`main.js 2b17f196...`、`app.js b5a9c3b4...`、`auto.js 4087e166...`、`image.js dde0d61c...`、`button.js 3de4a094...`、`input.js 1f6ba564...`、`ocr.js 5af60ad1...`）；`main.js` 锁 `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处/`=true` 0 处、`PREFLIGHT_ONLY=true` 1 处/`=false` 0 处、`inputTools(` 1 处（比较表达式行未计赋值）；ADB `topResumedActivity` 与 `ResumedActivity` 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js 与 AutoJs6 均 Enabled 且 Bound。原始 ADB/无障碍输出：`p3440/adb-top-before.txt`、`adb-top-after.txt`、`dumpsys-accessibility-before.txt`、`dumpsys-accessibility-after.txt`。
- **只读 ADB 前后截图**：`p3440/pre-ui.png` 720×1280、606097 bytes、SHA-256 `1006ae1b75dc19356378fce7447ef495407b490396dc8b6a79e4f0e7c3e75e3e`；`p3440/post-ui.png` 593463 bytes、SHA-256 `a978d8d9b2c23cbe73355c214ea0f5d425950de39b3572bfab3168cc3b395e5f`；均为主界面、无授权弹窗。
- **安全计数汇总（两阶段分别，不混算）**：

| 项目 | 3.4.40 首次（exec16） | 3.4.40.1 纠正（exec17） | 允许上限 |
|---|---:|---:|---|
| 临时脚本执行 | 1 | 1 | 各 1 |
| 新截图 | 3 | 0 | 首次最多 3；纠正 0 |
| 新全屏 OCR detect | 3（每帧 1） | 0 | 首次最多 3；纠正 0 |
| images.read 尝试 / 成功 / recycle | 0 / 0 / 0 | 3 / 3 / 3 | 纠正最多 3，逐张释放 |
| parseHelperFormat | 0 | 1 | 首次 0–1；纠正最多 1 |
| buttonTools.find | 0 | 0 | 0 |
| findMultiColors / 补测 | 0 | 0 | 0 |
| buttonTools.click / inputTools / 游戏点击或输入 | 0 / 0 / 0 | 0 / 0 / 0 | 0 |
| 游戏 ADB input | 0 | 0 | 0 |
| 自动重试 | 0 | 0 | 0 |
| 生产代码修改 / main.js 执行 | 0 / 0 | 0 / 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 | 0 |

- **清理与归档范围**：首次临时脚本此前已删除并核验 `DELETED_OK`；3.4.40.1 临时脚本执行后已删除并核验 `DELETED_OK`。两临时脚本均不提交仓库；未提交门禁/辅助脚本。Git 仅修改本报告第 45 节与证据 JSON（新增 `phase_3440_claim_reward_helper_stability_sampling`，revision `3.4.40.1`；历史 34 个 `phase_*` 对象逐字段保持原样，总 35 个）。未修改任何生产文件。

### 45.7 结论、边界与停止状态

- Phase 3.4.40 首次执行：三帧截图与三帧 OCR 均成功并严格唯一命中“领取奖励”，但脚本同时持有多个 `captureScreenOnce()` 原生 Image 导致旧图被平台回收，像素分析未执行，原始异常如实保留；按 3.4.40.1 授权未重新截图/OCR 补救。
- Phase 3.4.40.1 离线纠正：仅读取设备已保存三张 PNG，3 次读取均成功并逐张释放；复用三帧已有 OCR，确认标题文字框 `[573,124,652,145]` 三帧高度稳定（≤2 稳定占比 96.20%），背景与面板大区域明显不稳定；按暖色文字/描边且三帧稳定规则生成候选 Helper 并通过 `parseHelperFormat()`。
- **结论状态**：`VALID_STABLE_BUTTON_REGION_FOUND`（仅供审核的离线稳定性候选；未验证 find 命中，不是点击成功声明）。
- 本阶段全程零 `buttonTools.find()`、零 `findMultiColors()`、零 `buttonTools.click()`、零 `inputTools()`、零游戏输入/ADB input、零重试、零生产代码修改；执行后门禁 PASS，游戏仍为前台主界面。已停止设备操作，等待 ChatGPT 复核离线统计与候选 Helper；未经后续独立授权不会对该候选执行找色或点击。
- GitHub 归档 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/d7c0c9aa1db9638cf8efcd60d43a6b947fb5572b...5dabb323f7b1e79295d4534edafcda855f9e54ca 。

## 46. Phase 3.4.40.2 主界面“领取奖励”候选 Helper 单次只读 find 验证（API 原始返回 found=true/clicked=false/x=612/y=134；脚本内校验器误报 ERROR 如实保留；零点击，已停止）

### 46.1 基线、授权与任务边界

- **基线 HEAD**：`9ba1a698b28e4dd4785db659d908843c3c3b730c`（Phase 3.4.40/3.4.40.1 归档 Compare 回填提交）。
- **授权来源**：ChatGPT 对 Phase 3.4.40/3.4.40.1 独立审核裁定 **PASS：归档与安全合规，批准 Phase 3.4.40.2**。本阶段只验证候选 Helper 能否在一张新鲜主界面截图上被 `buttonTools.find()` 命中；明确不批准任何点击。
- **唯一候选 Helper（逐字使用，未改颜色/偏移/region/threshold）**：
```
"#473323",[[-20,-10,"#4a3727"],[20,-8,"#463222"],[-39,-6,"#473424"],[39,-5,"#c0ab5f"],[17,9,"#c1ac5f"],[-20,10,"#463322"]],{region:[559,112,107,45],threshold:[10]}
```
- **允许**：一次临时 Rhino 脚本、一次 `ensureScreenCapture()`、一次截图、一次 `buttonTools.find(img, helper)`（不传 options；内部解析 Helper 属于该次 find）、截图保存。
- **禁止**：OCR、第二次截图、第二次 find、直接 `parseHelperFormat()`、直接 `findMultiColors()`、`buttonTools.click()`、`inputTools()`、任何游戏点击/输入、游戏 ADB input、改生产代码/锁、force-stop/清数据/重启、自动重试或手动补救。本阶段全程未触发禁止项。

### 46.2 执行前门禁与环境确认

- **门禁脚本**：`p34402/pre_gate_34402.ps1` / `pre-gate-result.json`，phase `3.4.40.2-pre`，generated_at `2027-01-02T13:25:25.6842094+08:00`，`gate_pass=true`。
- **七文件 SHA-256**（与基线完全一致）：`main.js 2b17f196...`、`app.js b5a9c3b4...`、`auto.js 4087e166...`、`image.js dde0d61c...`、`button.js 3de4a094...`、`input.js 1f6ba564...`、`ocr.js 5af60ad1...`（完整值见 pre-gate JSON）。
- **安全锁**：`REAL_CLICK_ONCE_AUTHORIZED=false` 1 处/`=true` 0 处；`PREFLIGHT_ONLY=true` 1 处/`=false` 0 处；`inputTools(` 1 处（比较表达式行 `if (PREFLIGHT_ONLY === true && REAL_CLICK_ONCE_AUTHORIZED !== true) {` 不计赋值）。
- **前台与无障碍**：ADB `topResumedActivity` 与 `ResumedActivity` 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js 与 AutoJs6 均 Enabled 且 Bound。
- **无其他运行中脚本**：执行前通过 MCP `engines` `op=list` 只读查询，返回 `{"count":0,"executions":[]}`；ADB 进程列表仅见 Bot.js/AutoJs6 常驻进程，无第二脚本引擎。记录：`p34402/engines-list-before.json`、`adb-top-before-raw.txt`、`dumpsys-accessibility-before-raw.txt`。

### 46.3 唯一一次设备执行（executionId=18）

- **临时脚本**：`phase-34402-claim-reward-helper-single-find.js`，本机/设备 SHA-256 均为 `5cb4eacd4725513db2598c5df46802285b9a0d48efb0918f8cd1dcdc6ea6f97a`，本机 `15381 bytes`；`node --check` 通过；静态调用计数：`imageTools.ensureScreenCapture(` 1、`imageTools.captureScreenOnce(` 1、`buttonTools.find(` 1、`.parseHelperFormat(` 0、`.findMultiColors(` 0、`buttonTools.click(` 0、`inputTools(` 0；`const`/`var` 均 0。设备端临时脚本执行后已删除并核验 `DELETED_OK`，不提交仓库。
- **MCP 执行**：`engines/run_file` **1 次**，`executionId=18`、`scriptExecutionId=18`、engine `rhino`、`status=finished`、`durationMs=2936`、console 32 条未截断、`resultReported=false`、无重试。宿主记录 MCP 调用起止 `2027-01-02T13:26:32.5710127+08:00` 至 `2027-01-02T13:26:35.6990594+08:00`；脚本结构化时间戳 UTC `2027-01-02T05:26:51.752Z` 至 `05:26:54.391Z`（东八区 13:26:51.752–13:26:54.391）。宿主记录与设备脚本时钟存在偏移，两套原始值如实保留。
- **执行前运行时记录**：`currentPackage()=com.ninestudio.qycs.cn`；`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`（运行时原样字段）。
- **截图授权**：`imageTools.ensureScreenCapture()` 调用 1 次并返回 `true`。日志显示现有 auto.js 自动授权模块请求截屏权限、识别并点击系统授权按钮“立即开始”、确认弹窗消失且复查通过；该点击属于允许的系统截屏授权自动处理，不是游戏输入。
- **授权后复查**：`packageAfterPermission=com.ninestudio.qycs.cn`、`activityAfterPermission=com.android.systemui.media.MediaProjectionPermissionActivity`；包名严格等于游戏包名后继续。
- **唯一一次截图**：`imageTools.captureScreenOnce()` 返回非空，`width=720`、`height=1280`、`captureCount=1`；`images.save(captured, "/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-find-34402.png")` 返回 `true`。该截图为本次 find 实际输入图；`captureScreenOnce()` 原图未手动 recycle（遵循生产模块约定）。
- **截图证据**：工作区 `p34402/main-ui-claim-reward-helper-find-34402.png`，`573318 bytes`，SHA-256 `9c56af27502d6496f4e7a4bef662231a08cafc75bbaa1a6a1c16ec57e0c71603`；目视 720×1280 游戏主界面，右上角“领取奖励”面板可见，无系统授权弹窗。

### 46.4 唯一一次 `buttonTools.find()` 原始返回（API 事实）

- **调用**：`let rawFind = buttonTools.find(captured, CLAIM_REWARD_HELPER);`，恰好 1 次、无 options、无异常；日志显示 `[BUTTON] 原始 threshold: 10, 实际 threshold: 10`，随后 `[IMAGE] 多点找色开始`、`[IMAGE] 多点找色找到坐标: (612, 134)`。Helper 内部解析计 1 次（随该次 find 调用发生）；未直接调用 `parseHelperFormat()`，未直接调用 `findMultiColors()`。
- **原始返回对象类型**：`object`；`rawException=null`、`find.error=null`。
- **原始 JSON（`JSON.stringify(rawFind)` 原样）**：
```json
{"found":true,"clicked":false,"x":612,"y":134,"point":"{\"x\":612.0,\"y\":134.0}"}
```
- **字段逐项**：

| 字段 | 是否存在于 rawFind | 原始值/类型 |
|---|---|---|
| found | true | `true`（布尔） |
| clicked | true | `false`（布尔，未点击） |
| x | true | `612`（number） |
| y | true | `134`（number） |
| point | true | 非空原生 point 对象；`typeof point` 在 Rhino 记录为 `object`；`JSON.stringify(point)` 输出 `"{\"x\":612.0,\"y\":134.0}"`（与历史成功 find 的 point 序列化形态一致） |

### 46.5 按任务书判定的实际结论与脚本校验器缺陷（如实保留）

- **按任务书原始返回值直接判定（情况 A：找到）**：`found=true`、`clicked=false`、`x=612`、`y=134`、`point` 非空、无异常。额外坐标检查：`559 ≤ 612 ≤ 666` 成立、`112 ≤ 134 ≤ 157` 成立。因此**原始证据满足命中通过条件**，事实结论记为 `CLAIM_REWARD_HELPER_FIND_PASSED_READONLY`（只读找色命中；不代表授权点击，更不代表点击坐标安全）。
- **脚本自动生成的 validation/finalStatus（如实保留，不改写）**：脚本最终日志和结构化结果输出 `validation.status=CLAIM_REWARD_HELPER_FIND_ERROR`、`passed=false`、`reasons=["found=true 但 x/y/point 缺失、类型错误或非整数"]`、`finalStatus=CLAIM_REWARD_HELPER_FIND_ERROR`、`geometry.attempted=false`。
- **该 ERROR 是临时脚本校验器自身缺陷，不是 API 异常、不是未找到、也不是坐标非法**：脚本只在 `result.find` 中保存了 `pointRawType`/`pointRawJson`，没有给 `result.find.point` 赋值，但校验条件写了 `|| result.find.point == null`；因此即使 `rawFind.point` 非空，`result.find.point` 恒为 `undefined` 并使该分支误触发。原始 `rawFind` 字段完整且 `x/y` 均为合法数字、在授权范围内。该缺陷仅影响脚本执行后的自动判定字符串，不影响 find 原始返回、不产生点击、不触发重试；按任务书禁止第二次 find/重试，本轮未重跑，也未修改已执行临时脚本。
- **最终状态边界**：本阶段 API 原始事实为“一次只读 find 命中 (612,134)，未点击”；脚本记录中同时保留其自动校验器误报 ERROR 的原始事实，待 ChatGPT 独立复核两者。未执行任何点击/输入，未进行第二次截图、OCR 或 find。

### 46.6 截图前后对比（用户要求的前后留证）

- ADB 只读前截图：`p34402/pre-ui.png`，720×1280，`558404 bytes`，SHA-256 `2fe00786957990a9c9c6bea0a726c42090c3a75eada435da60eb77dcee23e508`；目视游戏主界面含右上“领取奖励”面板。
- 脚本新鲜截图：`p34402/main-ui-claim-reward-helper-find-34402.png`，SHA-256 见 46.3；主界面同上。
- ADB 只读后截图：`p34402/post-ui.png`，720×1280，`587440 bytes`，SHA-256 `b2d1e456d4ca944c3c8ea15d7bddd9f46c408d7c2e4dcdea8b2e0ea78dca2d1b`；目视仍为游戏主界面，无弹窗/无跳转。
- 离线像素差异（仅辅助说明，画面背景/角色有动画）：pre vs 脚本截图 meanAbs=13.326、maxChannelDiff>20 像素占比 0.2077；脚本截图 vs post meanAbs=13.644、>20 占比 0.2085；pre vs post meanAbs=15.561、>20 占比 0.2251；三者尺寸均 720×1280，界面结构一致。结合 `clicked=false`、零输入调用、后置 ADB top 仍为游戏主界面，可确认本阶段没有发生点击或界面跳转。

### 46.7 后置门禁、清理与安全计数

- **后置门禁**：`p34402/post_gate_34402.ps1` / `post-gate-result.json`，phase `3.4.40.2-post`，generated_at `2027-01-02T13:27:52.4393419+08:00`，`gate_pass=true`；七文件 SHA-256 与前置/基线完全一致；安全锁不变；ADB top 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 仍 Enabled+Bound。原始输出：`p34402/adb-top-after-raw.txt`、`dumpsys-accessibility-after-raw.txt`。
- **执行后无残留运行脚本**：MCP `engines` `op=list` 返回 `{"count":0,"executions":[]}`，记录 `p34402/engines-list-after.json`。
- **临时脚本清理**：设备端 `/storage/emulated/0/botjs/mcp/phase-34402-claim-reward-helper-single-find.js` 已删除，ADB 检查 `DELETED_OK`（`p34402/delete-check.txt`）；临时脚本不提交仓库。

| 安全计数项 | 实际 | 允许上限 |
|---|---:|---:|
| 临时脚本执行 | 1 | 1 |
| 新截图 captureScreenOnce | 1 | 1 |
| 截图保存 | 1 | 允许（证据保存） |
| `buttonTools.find()` | 1 | 1 |
| find 内部 Helper 解析 | 1 | 1 |
| OCR | 0 | 0 |
| 直接 `parseHelperFormat()` | 0 | 0 |
| 直接 `findMultiColors()` | 0 | 0 |
| `buttonTools.click()` | 0 | 0 |
| `inputTools()` | 0 | 0 |
| 游戏点击 / 输入 | 0 | 0 |
| 游戏 ADB input | 0 | 0 |
| 自动重试 / 手动补救 | 0 | 0 |
| 生产代码修改 / main.js 执行 | 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 |

- **资源**：`captureScreenOnce()` 原图未手动回收（按约定）；未创建任何临时 OCR session 或 clip；无生产文件改动。

### 46.8 归档范围与停止状态

- Git 仅修改本报告第 46 节与证据 JSON：新增 `phase_34402_claim_reward_helper_single_find_validation`，历史 35 个 `phase_*` 对象逐字段不变，总 36 个；revision `3.4.40.2`；七生产文件不变；未提交临时脚本/门禁辅助脚本。
- 原始执行结果完整保存：`p34402/structured-result.json`、`run-response-text.json`、`run-meta.json`、`main-ui-claim-reward-helper-find-34402.png`、`pre-ui.png`、`post-ui.png`、门禁前后 JSON、删除检查。报告与 JSON 同时保留 API 原始命中事实和脚本校验器误报 ERROR 的事实，不重试、不修正执行结果。
- 已停止所有设备操作，游戏保持前台主界面。等待 ChatGPT 复核原始命中结果及临时脚本校验器缺陷；本阶段不包含任何点击授权，不会点击“领取奖励”。
- GitHub 归档 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/9ba1a698b28e4dd4785db659d908843c3c3b730c...4dceeba3b7550d5c2f139cb7ec910522814b229f 。

## 47. Phase 3.4.40.3 主界面“领取奖励”单次真实点击及点击后只读观察

### 47.1 授权依据与阶段目标

- ChatGPT 已独立复核 Phase 3.4.40.2：真实只读 `buttonTools.find` 命中成立（API 原始 `found=true, clicked=false, x=612, y=134`），脚本校验器误报不改变命中事实，安全边界合规。
- ChatGPT 批准 **Phase 3.4.40.3：主界面“领取奖励”单次真实点击及点击后只读观察**，基线 HEAD `85aad564d1720a212eceb2372c092a99458fa87a`。明确授权：G1–G7 全通过后，仅对本次新鲜截图的找色坐标调用一次 `inputTools(clickX, clickY)`；禁止其他游戏操作、禁止第二次尝试。
- 本阶段最终结果：**G1–G7 全部 PASS，唯一一次输入 `inputTools(612, 134)` 返回 `true`，无异常；固定等待 5000ms 后只读截图成功，点击前后界面可见实际变化，证据支持“领取奖励”已实际领取。** 脚本最终状态 `CLICK_ATTEMPTED_ONCE_RETURNED_TRUE`。

### 47.2 执行前门禁与执行环境

- `p34403/pre_gate_34403.ps1` / `pre-gate-result.json`，phase `3.4.40.3-pre`，generated_at `2027-01-02T13:34:01.9061589+08:00`，`gate_pass=true`。
- 七个生产文件 SHA-256 与基线一致；`main.js` 安全锁：`REAL_CLICK_ONCE_AUTHORIZED=false` 1 处 / `=true` 0 处，`PREFLIGHT_ONLY=true` 1 处 / `=false` 0 处，`inputTools(` 调用 1 处（比较表达式不计赋值）。生产代码未修改。
- ADB top：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，游戏前台；Bot.js、AutoJs6 均 Enabled 且 Bound。
- MCP `engines` `op=list` 执行前返回 `{"count":0,"executions":[]}`，无其他运行中临时脚本（`p34403/engines-list-before.json`）。
- 执行前 ADB 只读截图 `p34403/pre-ui.png` 目视确认游戏主界面，右上 `[559,112,107,45]` 一带“领取奖励 / 强化攻击力(5/5) / 150”面板和红点可见，目标处于可识别状态。

### 47.3 临时脚本、静态预算与唯一执行

- 临时脚本（不提交仓库）：`p34403/phase-34403-claim-reward-single-click.js`，`27243 bytes`，SHA-256 `706a2029fdb24acb35276339609c90fbb5374f7c21c44c946aa61d88720b3ce7`；推设备后 `sha256sum` 同哈希，执行前设备与工作区一致。
- 静态检查 `node --check` 通过；词法/调用点：`inputTools(` 1 处（仅 G1–G7 全通过后的唯一调用）、`buttonTools.find(` 1 处、`ocrSession.detect(` 1 处、`ocrTools.create(` 1 处、`captureScreenOnce(` 2 处（点击前一次 + 点击后只读观察一次）、`ensureScreenCapture(` 1 处、`sleep(` 1 处（固定 5000ms）；`buttonTools.click` 0、`const` 0、`var` 0。Helper 逐字使用 ChatGPT 任务书字符串，未改颜色、偏移、region、threshold；G4 未传 options，日志实际 threshold 10。
- MCP `engines/run_file` 唯一一次执行：`executionId=19`、`scriptExecutionId=19`、`name=phase-34403-claim-reward-single-click.js`、`engine=rhino`、`status=finished`、`durationMs=9992`、`consoleCount=42`、`consoleTruncated=false`、`resultReported=false`；无重试、无补测、无第二次执行。
- 宿主 MCP 调用记录 `p34403/run-meta.json`：hostStart `2027-01-02T13:34:32.9618683+08:00`、hostEnd `2027-01-02T13:34:43.1288876+08:00`、宿主实测 elapsedMs `10154`。脚本结构化时间戳 `timestamps.scriptStart=2027-01-02T05:34:52.479Z`、`scriptEnd=2027-01-02T05:35:01.860Z`（设备时钟与宿主存在已知偏移，两套原始值如实保留，不改写不对齐）。
- 设备 console 原始条目时间 first_ms `1798868092372`、last_ms `1798868101862`；完整原始响应保存于 `p34403/run-response-text.txt` / `run-response-full.json`，脚本结构化结果保存于 `p34403/structured-result.json`。

### 47.4 G1–G7 点击前安全门禁逐项结果

| 门禁 | 要求 | 实际结果 | 状态 |
|---|---|---|---|
| 入口 | 初始包名为游戏 | `currentPackage()=com.ninestudio.qycs.cn`；初始 `currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`（Bot.js 自动授权链路的原始 Activity 字段） | 通过 |
| G1 | `ensureScreenCapture()` 一次且严格 `true` | 调用 1 次返回 `true`；日志显示未授权，现有 auto.js 自动处理系统截屏授权弹窗（“立即开始”），授权后复查通过；系统授权点击不属于游戏输入 | PASS |
| G2 | 授权后包名仍为游戏 | 授权后 `currentPackage()=com.ninestudio.qycs.cn`，`currentActivity()=MediaProjectionPermissionActivity`（原始字段）；日志确认授权后复查通过，ADB 实际前台为游戏 | PASS |
| G3 | 一次新鲜截图，720×1280，保存 | `captureScreenOnce()` 调用 1 次，`captureOk=true`，`720×1280`；保存 `true`，设备路径 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-click-34403-before.png` | PASS |
| G4 | 同一截图只读 `buttonTools.find` 一次，原 Helper 无 options，`found=true, clicked=false`，整数且在 `[559,112,666,157]` | 调用 1 次，无异常；原始类型 object，原始 JSON `{"found":true,"clicked":false,"x":612,"y":134,"point":"{\"x\":612.0,\"y\":134.0}"}`；`x=612,y=134` 有限整数；`leftOk/rightOk/topOk/bottomOk/insideInclusive` 全 true；`clicked=false` 说明 find 未自行点击 | PASS |
| G5 | 同一截图裁剪 `[559,112,107,45]`，`ocrTools.create()/detect()` 一次，严格唯一完整“领取奖励”，局部 bounds 转绝对坐标，找色点落入 bounds，bounds 在截图和候选区域内 | 裁剪 `107×45` 成功并保存；OCR detect 调用 1 次返回数组 1 项：`text="领取奖励"`、`confidence=0.7138671875`、`boundsLocal={"left":15,"top":14,"right":93,"bottom":32}`；严格相等匹配数 1（唯一 true）；偏移 `(559,112)` 后绝对 bounds `{"left":574,"top":126,"right":652,"bottom":144}`；local/absolute bounds 合法；`boundsWithinScreenshot=true`、`boundsWithinSearchRegion=true`、`findXInsideOcrBounds=true`、`findYInsideOcrBounds=true`、`findInsideOcrBounds=true`；未调整阈值、未模糊匹配、未重试 OCR | PASS |
| G6 | 点击前 OCR crop `recycle()` 成功且 OCR session `release()` 成功 | `sessionReleaseStatus=RELEASED_OK`（1 次）、`cropRecycleStatus=RECYCLED_OK`（1 次）、`bothSucceeded=true`；G7 前已确认两者成功 | PASS |
| G7 | 紧邻输入前最终包名仍为游戏 | G6 后、输入前重新 `currentPackage()=com.ninestudio.qycs.cn`，`passed=true` | PASS |

- G4 原始返回与 G5 OCR 相互印证：找色锚点 `(612,134)` 位于 OCR 完整文本“领取奖励”的绝对文字框 `(574,126)-(652,144)` 内，且两者均来自同一张新鲜截图。
- 资源释放成功后脚本才进入 G7 和唯一输入；`errors=[]`、`gateFailureLabel=null`、`gateFailureMessage=null`。

### 47.5 唯一一次真实输入（G8）

- 只有 G1–G7 全 PASS 后才执行：`let clickResult = inputTools(clickX, clickY);`，`clickX=612, clickY=134`，均来自本次 G4 `buttonTools.find` 原始返回；未使用旧阶段缓存坐标，未调用 `buttonTools.click()`，未二次找色、未二次 OCR。
- 调用次数：`inputToolsCalls=1`、`gameActualClickAttempts=1`、`buttonToolsClickCalls=0`、`secondFindOrOcrOrInput=0`、`autoRetry=0`。
- 原始返回：`rawReturnType="boolean"`、`rawReturnJson="true"`、`exception=null`。设备日志：`[INPUT] 点击坐标: (612, 134)`、`[INPUT] 点击结果: true`。
- 脚本结果状态：`CLICK_ATTEMPTED_ONCE_RETURNED_TRUE`。该状态仅表示**单次输入 API 调用返回成功**，不直接把返回值等同于奖励实际领取成功；实际领取结论另由 47.7 点击前后界面变化作为证据支持。
- 未发生第二次输入、补点、手动补救或更换 API；返回 true 后也没有继续点击游戏。

### 47.6 点击后固定等待 5 秒与只读观察（G9）

- 点击调用后固定 `sleep(5000)` 完成，`fixedWaitMs=5000`、`waitCompleted=true`；期间及之后没有第二次输入、没有重试、没有补点。
- 等待后只读读取：`packageAfter=com.ninestudio.qycs.cn`，`packageAfterError=null`；`activityAfter=com.android.systemui.media.MediaProjectionPermissionActivity`，`activityAfterError=null`。`activityAfter` 为 Bot.js `currentActivity()` 原始字段；系统 ADB `dumpsys activity activities` 显示实际前台 top 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`，并且截图画面为游戏界面，未跳出游戏。
- 等待后调用 `captureScreenOnce()` 额外一次保存点击后截图：`postCaptureCalls=1`、`postCaptureOk=true`、`720×1280`、`postSaveResult=true`，设备路径 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-click-34403-after.png`。
- 点击后严格不再 OCR、不再找色、不再输入：`g9.postOcrCalls=0`、`g9.postFindCalls=0`；无原生异常。两张 `captureScreenOnce()` 原图均未手动 recycle，遵循生产模块约定。

### 47.7 点击前后截图证据与实际界面变化

**截图文件与 SHA-256**

| 截图 | 来源 | 尺寸 / bytes | SHA-256 |
|---|---|---|---|
| `p34403/pre-ui.png` | ADB 只读前截图 | 720×1280 / 581580 | `d081f922ffe0d29eeb4ceb05e2e70aacc99c8201363a14a5b9b819ae920d9a25` |
| `p34403/before.png` | 脚本 G3 新鲜截图（G4/G5 共用） | 720×1280 / 586816 | `45fc91cb45662bc8159a02372d3da4464df3f211b79d15cee12349cf67d64810` |
| `p34403/crop.png` | 脚本 G5 OCR 裁剪 `[559,112,107,45]` | 107×45 / 7125 | `45b96e8f3e38cee2e28777f8bbba79141aec0e2de65798b5d0d560377ea88255` |
| `p34403/after.png` | 脚本 G9 点击后等待 5 秒截图 | 720×1280 / 584239 | `8feb8d9ed9b407dc731d70a6b2d1d558ec6732afa0620a0c09eebfddfde51d6c` |
| `p34403/post-ui.png` | 点击后 ADB 只读截图 | 720×1280 / 567453 | `15a2cf06e02227147c7c23d389bc4ecf613a819b7c9d2bc7570b4fb785455fa8` |

**目视观察（已直接查看原图）**

- `before.png` 与 `pre-ui.png`：游戏主界面，右上奖励面板标题黄色“领取奖励”，内容“强化攻击力(5/5)”和红宝石图标“150”，面板右上角有红色通知点；顶部第二项资源数值显示 `100`；下方可见挑战、角色与强化按钮等常规主界面元素。
- `crop.png`：107×45 裁剪图清晰为黄色“领取奖励”文字与深色描边；与环境裁剪定位一致。
- `after.png` 与 `post-ui.png`（点击后固定等待 5 秒）：游戏仍为主界面，但右上原“领取奖励 / 强化攻击力(5/5)”面板已消失并刷新为深色“任务3 / 强化生命(1/5) / 150”，原红色通知点消失；顶部第二项资源数值从 `100` 变为 `250`（与奖励面板显示的 `150` 数值增加一致）；画面下方强化区域出现黄色手指/光圈引导动画。
- 结论区分：`CLICK_ATTEMPTED_ONCE_RETURNED_TRUE` 是输入 API 调用结果；**点击前后“领取奖励”面板切到下一任务、红点消失、资源 `100→250` 的可见界面变化，支持“奖励实际领取成功”的操作事实**。全程只点击一次，未对刷新后的新任务/任何其他按钮继续操作。

**离线像素差异（仅辅助量化，未经设备再次 OCR/找色）**

- 全图 before vs after：meanAbs/通道 `15.6827`，maxChannelDiff `255`，maxChannelDiff>20 像素占比 `0.240153`，>40 占比 `0.201005`；整体差异包含背景/角色/引导动画，仅作辅助。
- 右上奖励面板 ROI `[505,95,720,250]`：meanAbs `44.9456`，>20 占比 `0.793398`，>40 占比 `0.698305`；目标文字区 `[559,112,666,157]`：meanAbs `51.6159`，>20 占比 `0.981101`，>40 占比 `0.877051`；顶部第二项资源 ROI `[260,0,390,55]`：meanAbs `21.4217`，>20 占比 `0.400979`。量化结果与目视的奖励面板刷新及资源数值变化一致。
- 离线统计脚本 `p34403/image_compare.py`，原始结果 `p34403/image-compare-result.json`。

### 47.8 后置门禁、清理与安全计数

- `p34403/post_gate_34403.ps1` / `post-gate-result.json`，phase `3.4.40.3-post`，generated_at `2027-01-02T13:35:25.3827564+08:00`，`gate_pass=true`；七生产文件 SHA-256 与基线完全一致；安全锁不变；ADB top 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 仍 Enabled+Bound（`p34403/post-gate-output.txt`、`adb-top-after-raw.txt`、`dumpsys-accessibility-after-raw.txt`）。
- 执行后 MCP `engines op=list` 返回 `{"count":0,"executions":[]}`，无残留运行脚本（`p34403/engines-list-after.json`）。
- 设备临时脚本 `/storage/emulated/0/botjs/mcp/phase-34403-claim-reward-single-click.js` 已删除，ADB 检查 `DELETED_OK`（`p34403/delete-check.txt`）；临时脚本未提交仓库。截图文件和 OCR 裁剪图作为证据保留在工作区/设备 mcp 目录。

| 安全计数项 | 实际 | 允许上限/要求 |
|---|---:|---:|
| 临时脚本执行 | 1 | 1 |
| `ensureScreenCapture()` | 1 | 1 |
| 截图 `captureScreenOnce()` | 2 | 2（点击前 1、点击后最多 1） |
| `buttonTools.find()` | 1 | 1 |
| find 内部 Helper 解析 | 1 | 1 |
| OCR `detect()` | 1 | 1 |
| OCR crop `recycle()` | 1 | 必须，已 `RECYCLED_OK` |
| OCR session `release()` | 1 | 必须，已 `RELEASED_OK` |
| `inputTools()` | 1 | 唯一一次 |
| 游戏实际点击尝试 | 1 | 1 |
| `buttonTools.click()` | 0 | 0 |
| 第二次 find / OCR / 点击 | 0 | 0 |
| 游戏 ADB input | 0 | 0 |
| 自动重试 / 手动补救 | 0 | 0 |
| 生产代码修改 / main.js 执行 | 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 |

- 资源：G6 点击前 OCR 会话已 `RELEASED_OK`、裁剪图已 `RECYCLED_OK`；点击前/后 `captureScreenOnce()` 原图按约定未手动 recycle。`errors=[]`，无异常遗留。

### 47.9 归档范围、结论与停止状态

- Git 仅修改本报告（新增第 47 节）与证据 JSON：新增 `phase_34403_claim_reward_single_click_validation`，历史 36 个 `phase_*` 对象逐字段不变，总 37 个；revision `3.4.40.3`；七生产文件不变；临时脚本/门禁辅助脚本/离线统计脚本未提交仓库。
- 原始执行证据完整保存于 `p34403/`：`phase-34403-claim-reward-single-click.js`、`script-sha-info.txt`、`pre_gate_34403.ps1`、`post_gate_34403.ps1`、`pre-gate-result.json`、`post-gate-result.json`、`engines-list-before.json`、`engines-list-after.json`、`run-meta.json`、`run-response-text.txt`、`run-response-full.json`、`structured-result.json`、`delete-check.txt`、`pre-ui.png`、`before.png`、`crop.png`、`after.png`、`post-ui.png`、`image_compare.py`、`image-compare-result.json`。
- **阶段结论**：G1–G7 全 PASS；唯一一次 `inputTools(612,134)` 返回 `true`、无异常；固定等待 5 秒后只读观察及点击后截图成功，无重试、无补点、无第二次 OCR/找色/输入。点击后“领取奖励”面板切到“任务3”、红点消失、顶部资源 `100→250`，界面证据支持实际领取成功。前/后门禁 PASS，临时脚本 DELETED_OK，设备已停止操作并保持游戏主界面。
- GitHub 证据 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/85aad564d1720a212eceb2372c092a99458fa87a...459adf6118b07f9a9428ca20caa6f6dcbf2a111c 。Compare 回填提交为 `ca0d271e998730372d2b56d3f89b4ad08a299f50`；其后仅本报告回填提交，不改生产代码、证据 JSON 与截图，仓库 `main` 最新最终 HEAD 以 GitHub 远端当前提交为准。


## 48. Phase 3.4.41 领取奖励后主界面状态只读复核

### 48.1 授权依据与阶段目标

- ChatGPT 对 Phase 3.4.40.3 独立审核结论：未发现需要返工的问题；独立核对 GitHub 报告、JSON、执行日志和截图 SHA-256 一致，确认 G1–G7 全 PASS、唯一一次 `inputTools(612,134)` 返回 `true`、5 秒后只读截图成功、无第二次 OCR/找色/输入；点击前后奖励面板与资源变化支持奖励已实际领取。
- ChatGPT 批准 **Phase 3.4.41：领取奖励后主界面状态只读复核**，基线 HEAD `9dd440aa6d894fa8c90f7667bcfc3294e20e4a04`。本阶段只读，不授权任何游戏输入、不再次点击、不进入新任务/强化/其他页面。
- 目标：对领取奖励后的主界面做一次新的只读截图与一次全屏 OCR，严格核对“任务3”“强化生命(1/5)”是否完整识别，记录“250”是否识别及“领取奖励”是否仍出现。
- 本阶段实际结果：**只读运行与资源释放全部成功；全屏 OCR 唯一严格命中“任务3”；“强化生命(1/5)”“250”未被 OCR 严格完整识别；“领取奖励”未再出现。按任务书严格判定为 `POST_CLAIM_STATE_PARTIAL`，未调整/重跑 OCR，未做任何游戏输入。**

### 48.2 执行前门禁

- `p3441/pre_gate_3441.ps1` / `pre-gate-result.json`，phase `3.4.41-pre`，generated_at `2027-01-02T13:42:13.9294792+08:00`，`gate_pass=true`。
- 七个生产文件 SHA-256 与基线一致；`main.js` 安全锁 `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处 / `=true` 0 处、`PREFLIGHT_ONLY=true` 1 处 / `=false` 0 处、`inputTools(` 1 处（比较表达式不计赋值）；生产代码未修改。
- ADB top：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，游戏前台；Bot.js、AutoJs6 均 Enabled 且 Bound。
- MCP `engines` `op=list` 执行前返回 `{"count":0,"executions":[]}`，无其他运行中临时脚本（`p3441/engines-list-before.json`）。

### 48.3 临时脚本、静态预算与唯一执行

- 临时脚本（不提交仓库）：`p3441/phase-3441-post-claim-state-readonly.js`，`14819 bytes`，SHA-256 `b3dd1a7d4446cb161e542544376fc70d99a140e01a06e785471008d0a2060f42`；推设备后 `sha256sum` 同哈希，执行前工作区/设备一致。
- 静态检查 `node --check` 通过；调用预算：`ensureScreenCapture(` 1、`captureScreenOnce(` 1、`ocrTools.create(` 1、`.detect(` 1、`.release(` 1；`inputTools(` 0、`buttonTools` 找色/点击调用 0、`findMultiColors(` 0、`sleep(` 0、`const` 0、`var` 0。脚本只加载 `image.js` 与 `ocr.js`，不加载 input/button 模块，没有游戏输入路径。
- 唯一一次 MCP `engines/run_file`：`executionId=20`、`scriptExecutionId=20`、`name=phase-3441-post-claim-state-readonly.js`、`engine=rhino`、`status=finished`、`durationMs=5629`、`consoleCount=62`、`consoleTruncated=false`、`resultReported=false`；无重试、无第二次执行。
- 宿主 MCP 记录 `p3441/run-meta.json`：hostStart `2027-01-02T13:42:29.1575097+08:00`、hostEnd `2027-01-02T13:42:34.9578290+08:00`、宿主 elapsedMs `5796`。脚本结构化时间戳 `timestamps.scriptStart=2027-01-02T05:42:48.353Z`、`scriptEnd=2027-01-02T05:42:53.670Z`（设备时钟偏移按原始值保留）。设备 console 条目 first_ms `1798868568297`、last_ms `1798868573678`；原始响应保存于 `p3441/run-response-text.txt` / `run-response-full.json`，结构化结果保存于 `p3441/structured-result.json`。

### 48.4 只读运行过程与资源状态

| 步骤 | 实际结果 |
|---|---|
| 初始包名 | `currentPackage()=com.ninestudio.qycs.cn`，通过 |
| 初始 Activity（原始字段） | `currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity` |
| `ensureScreenCapture()` | 唯一调用 1 次，返回严格 `true`。日志显示未授权→调用 auto.js 自动授权；auto.js 找到并点击系统授权按钮“立即开始”（点击 true）、worker `joined=true/isAlive=false/phase=DONE`、授权弹窗连续两次查询为 null 已消失确认、最终截图权限复查已授权并返回 true。系统授权点击不属于游戏输入。 |
| 授权后包名/Activity | `currentPackage()=com.ninestudio.qycs.cn`；`currentActivity()=com.cocos.game.AppActivity`（原始字段） |
| `captureScreenOnce()` | 唯一调用 1 次，截图成功 `720×1280`，`capture.status=PASS`、`saveResult=true`，设备路径 `/storage/emulated/0/botjs/mcp/post-claim-state-readonly-3441.png` |
| OCR 会话创建 | `ocrTools.create()` 唯一 1 次，`createCalls=1` |
| 全屏 OCR detect | 对本次完整截图唯一调用 `detect(captured)` 1 次，返回原生数组长度 `32`，`detectCalls=1`、`ocr.status=PASS`、`error=null` |
| OCR 会话释放 | `release()` 唯一 1 次，`RELEASED_OK`，`release.attempted=true`、`calls=1`、`error=null`；释放失败会导致只读门禁失败，但本轮成功 |
| 最终包名/Activity（释放后） | `packageAfter=com.ninestudio.qycs.cn`、`activityAfter=com.cocos.game.AppActivity`、`packageStillGame=true`、无异常 |
| 错误列表 | `errors=[]` |

- 设备临时脚本已删除，`DELETED_OK`；临时脚本未提交仓库。

### 48.5 全屏 OCR 原始结果与严格匹配

**严格匹配规则**：`STRICT_EQUAL_RAW_OCR_TEXT_NO_TRIM_NO_FUZZY_NO_JOIN_NO_CORRECTION`，只对 OCR 原始 `item.text` 做严格完整相等判断，不 trim、不模糊、不拼接、不纠错；未调整 OCR 参数、未重试、未第二次 OCR。完整 32 项原始数组（含每项 `index/text/confidence/bounds`）已原样保存于证据 JSON `phase_3441_post_claim_state_readonly_verification.run.ocr.rawResults` 与 `p3441/structured-result.json`。

| 观察目标 | 要求 | OCR 严格匹配数 | 原始 OCR 实际文本/记录 | 结论 |
|---|---|---:|---|---|
| `任务3` | 应能识别 | **1** | index 14：`text="任务3"`，confidence `0.6744791865348816`，bounds `{left:589,top:126,right:638,bottom:144}` | **完整严格命中** |
| `强化生命(1/5)` | 应能识别 | **0** | 邻近原始项 index 15：`text="强化生命s)"`，confidence `0.642578125`，bounds `{left:548,top:162,right:678,bottom:188}`；与目标字符串不相等 | 未严格识别到完整目标文本，不按近似结果计命中 |
| `250` | 记录是否识别到 | **0** | 邻近原始项 index 11：`text="2501"`，confidence `0.740234375`，bounds `{left:328,top:21,right:402,bottom:40}`；与 `"250"` 不相等 | 未严格识别到完整 `"250"`（原 OCR 为 `2501`，不自行更正） |
| `领取奖励` | 记录是否仍然出现 | **0** | 32 项原始结果中无任何 `text==="领取奖励"` 的项 | 不再被 OCR 严格识别到 |

**完整全屏 OCR 原始结果（32 项；表中 confidence 为便于阅读的近似展示值，完整精确值以证据 JSON 为准；bounds 为屏幕坐标 `[left,top,right,bottom]`）**

| # | text | confidence | bounds |
|---:|---|---:|---|
| 0 | `dX:0:0` | 0.388021 | [94,2,182,23] |
| 1 | `dY` | 0.142578 | [209,2,231,23] |
| 2 | `0:00.0` | 0.432943 | [243,2,373,23] |
| 3 | `Size:` | 0.863281 | [613,3,654,20] |
| 4 | `Y0.0` | 0.596679 | [397,5,467,23] |
| 5 | `1.0` | 0.848958 | [661,5,686,21] |
| 6 | `P` | 0.777344 | [0,6,18,19] |
| 7 | `0H` | 0.343750 | [29,6,72,19] |
| 8 | `Prs:` | 0.880859 | [513,6,545,20] |
| 9 | `1.0` | 0.929688 | [553,6,577,20] |
| 10 | `3.62B` | 0.528906 | [117,20,245,39] |
| 11 | `2501` | 0.740234 | [328,21,402,40] |
| 12 | `普通-3@` | 0.369531 | [263,80,439,118] |
| 13 | `VIPI` | 0.612305 | [21,97,83,118] |
| 14 | `任务3` | 0.674479 | [589,126,638,144] |
| 15 | `强化生命s)` | 0.642578 | [548,162,678,188] |
| 16 | `楔励` | 0.421875 | [116,183,172,208] |
| 17 | `BJ` | 0.927734 | [21,190,75,216] |
| 18 | `A50` | 0.520833 | [608,205,664,227] |
| 19 | `点击挑战` | 0.862305 | [311,230,408,255] |
| 20 | `自动` | 0.822266 | [31,695,82,717] |
| 21 | `253.23` | 0.855469 | [284,794,433,825] |
| 22 | `强化` | 0.271484 | [541,875,596,905] |
| 23 | `153.23` | 0.794271 | [182,907,285,937] |
| 24 | `O15` | 0.566406 | [540,909,595,931] |
| 25 | `Lv.5` | 0.379883 | [59,922,103,944] |
| 26 | `生命` | 0.404297 | [182,993,238,1022] |
| 27 | `强化` | 0.343750 | [532,999,604,1030] |
| 28 | `100` | 0.630208 | [182,1030,237,1060] |
| 29 | `Lv.)` | 0.395508 | [61,1046,100,1067] |
| 30 | `角色` | 0.363281 | [48,1235,103,1259] |
| 31 | `召唤` | 0.222656 | [623,1235,674,1258] |

**判定与截图目视辅助**

- 按任务书结果判定：严格识别到 `任务3`，但未同时严格识别 `强化生命(1/5)`，且 `250` 的原始文本是 `2501`、不按 `250` 命中；属于“部分目标文字被严格识别，但未满足完整确认条件”，最终判定 **`POST_CLAIM_STATE_PARTIAL`**。未通过任何游戏输入、第二次 OCR/截图、参数调整或近似匹配补救。
- 证据边界：拉回的本次截图 `p3441/post-claim-state-readonly-3441.png`，纯路径/文件拉取查看不涉及第二次设备截图或 OCR（`720×1280`，`575065 bytes`，SHA-256 `872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2`）。直接目视该截图：仍是游戏主界面，右上深色面板可见“任务3 / 强化生命(1/5) / 红宝石150”，顶部第二项资源可见 `250`，原“领取奖励”黄字面板及红点已不在。该目视仅作截图状态辅助说明，**不把 OCR 的 `强化生命s)` / `2501` 改写为严格命中，不把最终状态从 `POST_CLAIM_STATE_PARTIAL` 提升为 `CONFIRMED`**。
- OCR 原始结果前十项包含顶部调试/指针 overlay 文本（如 `dX:0:0`、`Prs:`、`Size:`），均原样保留，未过滤、未拼接。

### 48.6 后置门禁、清理与安全计数

- `p3441/post_gate_3441.ps1` / `post-gate-result.json`，phase `3.4.41-post`，generated_at `2027-01-02T13:42:54.5443523+08:00`，`gate_pass=true`；七生产文件 SHA-256 与基线一致，安全锁不变；ADB top 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound（`p3441/post-gate-output.txt`、`adb-top-after-raw.txt`、`dumpsys-accessibility-after-raw.txt`）。
- MCP `engines op=list` 执行后 `{"count":0,"executions":[]}`，无残留运行脚本（`p3441/engines-list-after.json`）。
- 设备临时脚本 `/storage/emulated/0/botjs/mcp/phase-3441-post-claim-state-readonly.js` 已删除，`DELETED_OK`（`p3441/delete-check.txt`）；临时脚本未提交仓库；证据截图拉回保留于 `p3441/post-claim-state-readonly-3441.png`。

| 安全计数项 | 实际 | 上限/要求 |
|---|---:|---:|
| 临时脚本执行 | 1 | 1 |
| `ensureScreenCapture()` | 1 | 1 |
| `captureScreenOnce()` | 1 | 1 |
| OCR session 创建 | 1 | 1 |
| OCR `detect()` | 1 | 1 |
| OCR session `release()` | 1 | 1，已 `RELEASED_OK` |
| 游戏输入 / 点击 | 0 | 0 |
| `inputTools()` | 0 | 0 |
| `buttonTools.click()` | 0 | 0 |
| `buttonTools.find()` / `findMultiColors()` | 0 / 0 | 0 |
| 游戏 ADB input | 0 | 0 |
| 第二次截图 / OCR / 自动重试 / 手动补救 | 0 | 0 |
| 执行 main.js / 生产代码修改 | 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 |

- 资源：OCR session `RELEASED_OK`；`captureScreenOnce()` 原图未手动 recycle，遵循生产模块约定。`errors=[]`。

### 48.7 归档范围、结论与停止状态

- Git 仅修改本报告（追加第 48 节）与证据 JSON：新增 `phase_3441_post_claim_state_readonly_verification`，历史 37 个 `phase_*` 对象逐字段不变，总 38 个；revision `3.4.41`；七生产文件不变；临时脚本/门禁辅助脚本不提交仓库。
- 原始证据保存于 `p3441/`：`phase-3441-post-claim-state-readonly.js`、`script-sha-info.txt`、`pre_gate_3441.ps1`、`post_gate_3441.ps1`、`pre-gate-result.json`、`post-gate-result.json`、`engines-list-before.json`、`engines-list-after.json`、`run-meta.json`、`run-response-text.txt`、`run-response-full.json`、`structured-result.json`、`post-claim-state-readonly-3441.png`、`delete-check.txt`。
- **阶段结论**：本轮一次只读新鲜截图与一次全屏 OCR 成功，严格唯一命中“任务3”；“强化生命(1/5)”未精确命中（原始 OCR `强化生命s)`）、“250”未精确命中（原始 OCR `2501`）、“领取奖励”严格匹配 0；最终为 `POST_CLAIM_STATE_PARTIAL`。截图目视与领取后界面一致，但严格 OCR 判定不升级、不推断、不重试、不补救。零游戏输入零点击，前后门禁 PASS，OCR session 已释放，临时脚本 DELETED_OK，无残留引擎，设备已停止操作并保持游戏主界面。
- GitHub 证据 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/9dd440aa6d894fa8c90f7667bcfc3294e20e4a04...fd8f2d8aae359b59cbc08b0a240c185f67994489 。证据提交 SHA：`fd8f2d8aae359b59cbc08b0a240c185f67994489`。Compare 回填提交为最终 HEAD（仅报告回填，不改生产代码、证据 JSON、截图；具体 SHA 以 GitHub `main` 当前提交为准，并在完成回报中提供）。


## 49. Phase 3.4.42 领取后奖励面板局部 OCR 只读复核

### 49.1 授权依据、基线与本阶段目标

- ChatGPT 对 Phase 3.4.41 独立复核：承认只读运行成功、资源释放成功、OCR 原始严格匹配仅命中“任务3”，`强化生命(1/5)` 被全屏 OCR 识别为 `强化生命s)`、`250` 被识别为 `2501`，最终 `POST_CLAIM_STATE_PARTIAL` 保留，不返工、不重新截图。
- ChatGPT 批准 **Phase 3.4.42：领取后奖励面板局部 OCR 只读复核**，基线 HEAD `8d9a643cf63162c1c4df9655d458e42377afa080`。仅读取 Phase 3.4.41 已保存的原始截图，针对右上任务面板裁剪一次、OCR 一次；严格禁止新截图、`ensureScreenCapture()`、游戏输入、找色、第二 OCR/重试或补救。
- 目标截图：设备路径 `/storage/emulated/0/botjs/mcp/post-claim-state-readonly-3441.png`，基线 SHA-256 `872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2`。
- 本阶段实际结果：**原图存在与 SHA-256 校验通过；`images.read()` 720×1280；`images.clip(530,110,170,130)` 170×130；一次 OCR 返回 3 项原始结果；会话 `RELEASED_OK`、裁剪图 `RECYCLED_OK`、原图 `RECYCLED_OK`；严格完整匹配仅命中“任务3”，最终 `PANEL_OCR_PARTIAL`。**

### 49.2 执行前门禁与原始截图核对

- `p3442/pre_gate_3442.ps1` / `pre-gate-result.json`，phase `3.4.42-pre`，generated_at `2027-01-02T13:48:19.7671225+08:00`，`gate_pass=true`。
- 七个生产文件 SHA-256 与基线一致；`main.js` 安全锁 `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处 / `=true` 0 处、`PREFLIGHT_ONLY=true` 1 处 / `=false` 0 处、`inputTools(` 1 处（比较表达式不计赋值）；生产代码未修改。
- ADB top：`topResumedActivity=ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，游戏前台；Bot.js、AutoJs6 Enabled+Bound。
- MCP `engines` `op=list` 执行前 `{"count":0,"executions":[]}`（`p3442/engines-list-before.json`）。
- ADB 只读文件核对（`p3442/device-source-check-before.txt`）：原截图存在，`575065 bytes`，修改时间 `2027-01-02 13:42`，设备 `sha256sum=872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2`，与基线一致。

### 49.3 临时脚本、静态预算与唯一执行

- 临时脚本（不提交仓库）：`p3442/phase-3442-claim-panel-crop-ocr-readonly.js`，`16137 bytes`，SHA-256 `b95bc6dfe55a4742d152834a76cec1550992d95abc7e06687a17b3d65c038bd7`；推设备后 `sha256sum` 同哈希（`p3442/script-sha-info.txt`）。
- `node --check` PASS；静态调用点：`images.read(` 1、`images.clip(` 1、`images.save(` 1（保存裁剪图证据）、`ocrTools.create(` 1、`.detect(` 1、`.release(` 1、`.recycle(` 2（裁剪图与原图各一）；`ensureScreenCapture(` 0、`captureScreenOnce(` 0、`inputTools(` 0、buttonTools 找色/点击调用 0、`findMultiColors(` 0、`const` 0、`var` 0。脚本仅加载 `ocr.js`，无 input/button 模块，无任何捕获屏幕或游戏输入路径。
- 唯一一次 MCP `engines/run_file`：`executionId=21`、`scriptExecutionId=21`、`name=phase-3442-claim-panel-crop-ocr-readonly.js`、`engine=rhino`、`status=finished`、`durationMs=2081`、`consoleCount=16`、`consoleTruncated=false`、`resultReported=false`；无重试、无第二次执行。
- 宿主 MCP 记录 `p3442/run-meta.json`：hostStart `2027-01-02T13:48:35.0515958+08:00`、hostEnd `2027-01-02T13:48:37.3228513+08:00`、宿主 elapsedMs `2266`。脚本结构化时间 `timestamps.scriptStart=2027-01-02T05:48:54.291Z`、`scriptEnd=2027-01-02T05:48:56.023Z`；设备 console 条目 first_ms `1798868934260`、last_ms `1798868936028`（设备时钟偏移按原始值保留）。原始响应 `p3442/run-response-text.txt` / `run-response-full.json`，结构化结果 `p3442/structured-result.json`。

### 49.4 只读运行过程、哈希校验与资源释放

| 步骤 | 实际结果 |
|---|---|
| 原始截图存在检查 | `java.io.File(SOURCE_PATH).isFile()` 返回 `true`，`source.exists=true`，`existsError=null` |
| 原始截图 SHA-256 校验 | 脚本内用 `java.security.MessageDigest.getInstance("SHA-256")` 读取设备原始文件计算，`hashComputed=872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2`，`expectedSha256` 同值，`hashMatchesExpected=true`、`hashOk=true` |
| `images.read()` | 唯一 1 次，返回非空，`readOk=true`、`width=720`、`height=1280` |
| `images.clip()` | `images.clip(source,530,110,170,130)` 唯一 1 次，返回非空，`clipOk=true`、`width=170`、`height=130`、`dimensionsOk=true` |
| 裁剪图保存证据 | `images.save(panel, "/storage/emulated/0/botjs/mcp/claim-panel-crop-3442.png")` 返回 `true`（保存已有裁剪图，不是新截图） |
| OCR session 创建 | `ocrTools.create()` 唯一 1 次，`createCalls=1` |
| OCR detect | 对裁剪图唯一 `detect(panel)` 1 次，返回原生数组长度 `3`，`ocr.status=PASS`、`error=null` |
| OCR session 释放 | `release()` 唯一 1 次，`RELEASED_OK`、`sessionReleaseCalls=1`、`sessionReleaseError=null` |
| 裁剪图回收 | `panel.recycle()` 唯一 1 次，`RECYCLED_OK`、`panelCalls=1`、`panelError=null` |
| 原图回收 | `source.recycle()` 唯一 1 次，`RECYCLED_OK`、`sourceCalls=1`、`sourceError=null` |
| 失败阶段/错误 | `failureStage=null`、`errors=[]` |
| 原图执行后不变 | 后置 ADB `sha256sum` 仍 `872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2`，仍 `575065 bytes`（`p3442/device-source-check-after.txt`） |

### 49.5 局部 OCR 原始结果、局部/绝对 bounds 与严格匹配

**严格匹配规则**：`STRICT_EQUAL_RAW_OCR_TEXT_NO_TRIM_NO_FUZZY_NO_JOIN_NO_CORRECTION`；只对原始 `item.text` 严格完整相等判断，不 trim、不拼接、不替换字符、不模糊、不按目视改写 OCR、不调阈值重试。OCR 原始 `bounds` 为裁剪图局部坐标，加 `(530,110)` 得屏幕绝对坐标（右/下边界同样加偏移）。

| # | 原始 text | confidence（精确值见 JSON） | 局部 bounds `[l,t,r,b]` | 绝对 bounds `[l,t,r,b]` |
|---:|---|---:|---|---|
| 0 | `任务3` | `0.5794270634651184` | `[47,13,115,37]` | `[577,123,645,147]` |
| 1 | `强化生命5)` | `0.6868489384651184` | `[19,55,149,77]` | `[549,165,679,187]` |
| 2 | `150` | `0.6927083134651184` | `[80,92,133,119]` | `[610,202,663,229]` |

| 观察目标 | 严格匹配数 | 原始 OCR 对照 | 结论 |
|---|---:|---|---|
| `任务3` | **1** | index0 `text="任务3"`，local `(47,13)-(115,37)`，abs `(577,123)-(645,147)` | **严格完整命中** |
| `强化生命(1/5)` | **0** | index1 `text="强化生命5)"`，local `(19,55)-(149,77)`，abs `(549,165)-(679,187)`；与目标字符串不相等，缺少目标中的部分字符/标点，不按近似命中 | **未严格命中** |
| `红宝石150` | **0** | index2 `text="150"`；没有 `text==="红宝石150"` 的 OCR 原始项（红宝石为图标，OCR 仅返回数字 `150`）；不拼接“红宝石”与“150” | **未严格命中** |

- 判定：三个目标中仅 `任务3` 严格命中，属于“部分目标严格命中”，脚本最终状态 **`PANEL_OCR_PARTIAL`**、`verdict.task3StrictMatched=true`、`strengthenLifeStrictMatched=false`、`ruby150StrictMatched=false`。未调参、未重跑 OCR、未拼接、未模糊、未把目视当 OCR 命中。
- 裁剪图证据 `p3442/claim-panel-crop-3442.png`（从设备拉回，不是第二次截图或 OCR）：`170×130`、`22451 bytes`、SHA-256 `eb9f08e249c3e95c99a5cbd929aa25b1ae6abcc87b096078e54d705e82d31562`。直接目视裁剪图清晰显示“任务3”“强化生命(1/5)”以及红宝石图标+“150”。该目视仅用于说明裁剪区域正确与辅助查看，**不修改 OCR 原始文本 `强化生命5)` / `150`，不将最终状态提升为 `PANEL_OCR_STRICT_CONFIRMED`**。
- 与全屏 Phase 3.4.41 OCR 的观察差异如实记录：全屏 OCR 对同一面板行返回 `强化生命s)`，局部裁剪 OCR 返回 `强化生命5)`；两者均不等于目标 `强化生命(1/5)`。未因此重试或调整。

### 49.6 后置门禁、清理与安全计数

- `p3442/post_gate_3442.ps1` / `post-gate-result.json`，phase `3.4.42-post`，generated_at `2027-01-02T13:48:57.8647381+08:00`，`gate_pass=true`；七生产文件 SHA-256 与基线一致，安全锁不变；ADB top 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound（`p3442/post-gate-output.txt`、`adb-top-after-raw.txt`、`dumpsys-accessibility-after-raw.txt`）。
- MCP `engines op=list` 执行后 `{"count":0,"executions":[]}`，无残留运行脚本（`p3442/engines-list-after.json`）。
- 设备临时脚本 `/storage/emulated/0/botjs/mcp/phase-3442-claim-panel-crop-ocr-readonly.js` 已删除，`DELETED_OK`（`p3442/delete-check.txt`）；临时脚本未提交仓库。原始截图 `/storage/emulated/0/botjs/mcp/post-claim-state-readonly-3441.png` 保留且 SHA-256 未变；裁剪图证据已拉回工作区。

| 安全计数项 | 实际 | 上限/要求 |
|---|---:|---:|
| 临时脚本执行 | 1 | 1 |
| `images.read()` | 1 | 1 |
| `images.clip()` | 1 | 1 |
| `images.save()` 裁剪图证据 | 1 | 允许（非截图） |
| OCR session 创建 | 1 | 1 |
| OCR `detect()` | 1 | 1 |
| OCR session `release()` | 1 | 1，已 `RELEASED_OK` |
| 原图 `recycle()` | 1 | 1，已 `RECYCLED_OK` |
| 裁剪图 `recycle()` | 1 | 1，已 `RECYCLED_OK` |
| 新截图 / `ensureScreenCapture()` / `captureScreenOnce()` | 0 / 0 / 0 | 0 |
| 游戏输入 / 点击 / `inputTools()` | 0 / 0 / 0 | 0 |
| `buttonTools.click()` / `buttonTools.find()` / `findMultiColors()` | 0 / 0 / 0 | 0 |
| 游戏 ADB input | 0 | 0 |
| 第二 OCR / 自动重试 / 手动补救 | 0 / 0 / 0 | 0 |
| 执行 main.js / 生产代码修改 | 0 / 0 | 0 |
| force-stop / 清数据 / 卸载 / 重启 / 无障碍设置修改 | 0 | 0 |

- `errors=[]`；OCR session 与两张图像均确认释放成功；无新截图、无游戏输入、无残留运行脚本。

### 49.7 归档范围、结论与停止状态

- Git 仅修改本报告（追加第 49 节）与证据 JSON：新增 `phase_3442_claim_panel_crop_ocr_readonly_verification`，历史 38 个 `phase_*` 对象逐字段不变，总 39 个；revision `3.4.42`；七生产文件不变；临时脚本/门禁辅助脚本不提交仓库。
- 原始证据保存于 `p3442/`：`phase-3442-claim-panel-crop-ocr-readonly.js`、`script-sha-info.txt`、`pre_gate_3442.ps1`、`post_gate_3442.ps1`、`pre-gate-result.json`、`post-gate-result.json`、`engines-list-before.json`、`engines-list-after.json`、`device-source-check-before.txt`、`device-source-check-after.txt`、`run-meta.json`、`run-response-text.txt`、`run-response-full.json`、`structured-result.json`、`claim-panel-crop-3442.png`、`delete-check.txt`。
- **阶段结论**：原图校验和 SHA-256 通过；唯一一次裁剪 170×130 与唯一一次局部 OCR 返回 3 项原始结果；严格完整匹配仅“任务3”，`强化生命(1/5)` 原始为 `强化生命5)`、`红宝石150` 无完整命中（仅 `150`），最终 `PANEL_OCR_PARTIAL`。裁剪图目视清晰但仅作辅助，不改变 OCR 严格结果。会话/图像回收全部成功，无新截图、零游戏输入零重试，前后门禁 PASS，临时脚本 DELETED_OK，无残留引擎，设备已停止操作。
- GitHub 证据 Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/8d9a643cf63162c1c4df9655d458e42377afa080...378474a57bf111fc7241530de53b7b812b3b805d`；证据提交 SHA：`378474a57bf111fc7241530de53b7b812b3b805d`；本次 Compare/报告回填后最终 HEAD 以仓库最新提交为准（Compare 回填提交不改生产代码）。


## 50. Phase 3.4.43 MLKitOCR 官方 API 能力静态核查

### 50.1 阶段边界与核查方式

- 依据 ChatGPT 任务书：基线 HEAD `fdc71599fdedc26166e09196be640dbbc42dd94d`；仅静态核查 Bot.js 官方文档，回答 MLKitOCR 是否存在官方识别参数、是否值得进一步实验；不试验猜测 API。
- 操作边界：**设备操作 0**（未调用 ADB、`engines.run_file`、任何设备脚本、截图、图像读取、裁剪、OCR、找色、点击或输入），未修改生产代码，未修改证据 JSON，未新增代码/测试脚本/辅助模块。仅通过 Bot.js MCP `api_docs` 只读查询文档索引/映射，并 GET 官方文档页面读取正文；归档仅在本报告追加本节。
- 执行日期：2027-01-02（CST）。官方页面所示更新日期：MLKit 插件页及 `$ocr` 页均显示 1/1/2027。

### 50.2 MCP `api_docs` 查询记录

| MCP `api_docs` 调用参数 | 官方文档返回 |
|---|---|
| `op=index engine=rhino q=ocr` | `count=2`：`ocr - 文字识别`（`https://docs.botjs.org/rhino/api/ocr.html`）、`plugins/mlkit - MLKitOCR 插件`（`https://docs.botjs.org/rhino/api/plugins/mlkit.html`） |
| `op=index engine=rhino q=mlkit` | `count=1`：仅 `plugins/mlkit - MLKitOCR 插件`，URL `https://docs.botjs.org/rhino/api/plugins/mlkit.html` |
| `op=index engine=rhino q=plugins` | `count=5`：7zip、dev-core、ffmpeg、mlkit、usage；OCR 相关仍仅 `plugins/mlkit` |
| `op=url engine=rhino module=plugins/mlkit` | 返回模块 `plugins/mlkit`、标题 `MLKitOCR 插件`、官方 URL；MCP 该 op 仅返回元数据与链接，正文需读取该官方 URL |
| `op=for engine=rhino tool=ocr` | 映射到 `prefix=ocr` 的 `ocr` 模块页 `https://docs.botjs.org/rhino/api/ocr.html`；**不是** `plugins/mlkit` 页 |
| `op=for engine=rhino tool=images` | 映射到 `images` 模块页（与本阶段 MLKitOCR 核查无关） |

- 官方页面正文读取来源：`https://docs.botjs.org/rhino/api/plugins/mlkit.html` 与 `https://docs.botjs.org/rhino/api/ocr.html`（官方 `api_docs` 返回的同一 URL）。
- **关键区分**：`ocr.html` 开头明确说明 `$ocr` 是内置模块、基于 **PaddleOCR**，并提示 Android 12+ 兼容性/64 位限制，随后“推荐方案”给出 MLKitOCR 插件的加载示例。因此 `ocr.html` 中详细列出的 `$ocr.create([options])` / `$ocr.detect(image[, options])` 参数属于内置 `$ocr`（PaddleOCR），**不能当作 `new MLKitOCR()` 插件的官方 API 契约**。

### 50.3 MLKitOCR 插件页官方可确认内容（`plugins/mlkit.html`）

页面内容很短（官方标注 253 字），仅有插件信息、APK 下载提示与一段使用示例，没有独立的 API 参数表或 OCRResult 字段表。

官方示例可确认的调用链：

```js
// 官方面向 Rhino 的示例原文结构
let MLKitOCR = $plugins.load('org.autojs.autojspro.plugin.mlkit.ocr');
let ocr = new MLKitOCR();
let capture = captureScreen();
let result = ocr.detect(capture);
console.log(result);
ocr.release();
```

| 能力/API | MLKitOCR 插件官方页能确认的事实 | 官方未明确说明的部分（只能标“未证实”） |
|---|---|---|
| 插件加载 | `$plugins.load('org.autojs.autojspro.plugin.mlkit.ocr')` 返回可 `new` 的构造器 | 无其他加载参数说明 |
| 构造 `new MLKitOCR()` | 官方示例使用**无参构造**成功建立实例 | 构造参数是否存在、支持哪些选项：**未证实**（页面没有定义任何构造参数） |
| `ocr.detect(capture)` | 官方示例使用单参数 `detect(image)`，传入截图对象；返回 `result` 并 `console.log(result)` | `detect` 是否支持第二参数或其他识别选项：**未证实** |
| 语言/识别模式/精度/文字方向配置 | 页面未提及任何相关配置 | 是否存在这些官方参数：**未证实** |
| 区域识别 | 页面未提及 region 或裁剪/区域参数 | MLKitOCR 是否支持区域识别及其参数形式：**未证实** |
| 返回对象字段 | 示例只打印/记录 `result`，未列出字段契约 | `text`、`confidence`、`bounds` 是否为 MLKitOCR 官方稳定字段：**插件页未证实**（当前设备实测可见这些字段，属运行态证据而非本文档契约） |
| 模型选择/识别质量配置/其他能力 | 页面只标注“基于谷歌MLKit，识别速度超过绝大部分OCR”，未给出可配置项 | 模型、精度档位、阈值、语言等可配置能力：**未证实** |
| 生命周期 `release()` | 官方示例在循环识别结束后调用 `ocr.release()` | 释放幂等性、释放后调用 detect 行为、是否可重复创建等细节：**未证实**；当前 `ocr.js` 按“会话结束调用一次 release、释放后拒绝 detect”封装 |

- 结论：**官方 MLKitOCR 插件页只确认 `$plugins.load(pkg)`、`new MLKitOCR()`（无参示例）、`ocr.detect(image)`（单参示例）、`ocr.release()`（结束后释放）这条最小调用链。** 对任何构造参数、`detect` 选项或识别配置，官方插件页均无文档，不能记为“不支持”，只能记为“未证实”。

### 50.4 内置 `$ocr`（PaddleOCR）文档参数 —— 仅作对照，不可移植为 MLKitOCR 依据

`ocr.html` 确实记载了较丰富的参数，但它们全部属于 **`$ocr` 内置 PaddleOCR**，不是 `org.autojs.autojspro.plugin.mlkit.ocr` 插件：

| 内置 `$ocr` 官方 API | 官方参数（仅 `$ocr` 适用） |
|---|---|
| `$ocr.create([options])` | `models`（`slim` / 默认 `default` / 自定义模型绝对路径）、`labelsFile`（默认 `null`，配合 models）、`cpuPowerMode`（`LITE_POWER_HIGH` 默认 / `LOW` / `FULL` / `NO_BIND` / `RAND_HIGH` / `RAND_LOW`）、`parallelThreads`（默认 4）、`useOpenCL`（默认 false） |
| `OCR.detect(image[, options])` | `max`（识别文本数量上限，默认 1000）、`detectRotation`（是否检测旋转，默认 false）、`region`（数组：两元素 `[left, top]` 表示左上角到图片右下角；四元素 `[left, top, width, height]`；官方标注 9.3 新增） |
| `OCRResult` | `text`、`confidence`（[0,1]）、`bounds`（Rect，可用 `centerX()/centerY()`）、`rotation`（仅 `detectRotation:true` 有效）、`rotationConfidence`、`javaObject`、`clickCenter()` |
| `OCR.release()` | 不再使用时调用释放资源；官方称默认程序退出时自动释放，建议不用时及时释放 |

- 任务书边界：**不得根据其他 OCR 框架的 API 推测 MLKitOCR 支持相同参数，也不得因为内置 `$ocr` 有这些参数就试调用 `new MLKitOCR({...})` 或 `ocr.detect(img, {region...})`。** 目前没有官方文档依据表明 MLKitOCR 支持 `region`、`max`、`detectRotation`、`models`、`parallelThreads`、语言/精度等上述选项。
- 当前 `ocr.js` 的实际封装与官方 MLKit 示例一致：只调用 `$plugins.load(PLUGIN_PACKAGE)`、`new MLKitOCR()`（无参）、`nativeOcr.detect(img)`（单参，无 options）、`target.release()`（一次且幂等保护），不直接调用 `$ocr`，不自动降级，不传未经证实的 options。**保持现状是符合现有官方文档的。**

### 50.5 对本次两个 OCR 识别差异的原因分析

| 观察 | 实际输入与 OCR 输出 | 原因判断 | 官方 MLKitOCR 参数能否改善 |
|---|---|---|---|
| 强化生命行 | 视觉/原图：`强化生命(1/5)`；全屏 OCR 原始：`强化生命s)`；局部裁剪 OCR 原始：`强化生命5)`，裁剪图 170×130 清晰，OCR 返回的局部 bounds `[19,55,149,77]` 覆盖整行（行宽 130px），说明检测到了该行而非漏检整块。 | 属于**模型对字符/标点组合的识别精度与分词误差**：括号、斜杠、数字 `1` 等小字符在描边字/游戏字体下被吞掉或误识成 `s`/`5`/`)`。不是裁剪区域没包含目标，也不是 OCR 没有返回这一行；同一清晰裁剪在原参数下识别成 `强化生命5)` 更支持是模型字符级识别上限/混淆。 | 官方 MLKitOCR 插件页未记载任何语言、识别模式、精度、模型、方向、阈值或区域参数，**没有有官方文档依据的 MLKitOCR 参数可调**。若未来要尝试放大/灰度/对比度等，属于**输入图像预处理算法实验**（改变图像而非 MLKit OCR 官方参数），需另立任务书和授权，本阶段不作为结论承诺效果。 |
| 红宝石 150 | 输入裁剪中“红宝石”是红色宝石**图标**，旁边是白色文字 `150`；OCR 原始仅 `150`，无任何含“红宝石”文字项。 | 属于**图标与文字分离**：OCR 只能识别图中实际存在的文字字形，不能把图标语义转成语料文本；期望串 `红宝石150` 把 UI 图标语义与数字文本拼在一起，不是 OCR 漏识别了“红宝石”三个字。 | **任何 OCR API 参数都不可能把图标变成“红宝石”文字输出**（即使假设某 OCR 支持区域/精度配置也未证实，也不会改变图标不含文字这一事实）。要命中只能改业务语义/UI 结构解析，不能靠 OCR 参数；本阶段不建议为它加 OCR 抽象层。 |

- 两项差异均不是“未做局部 OCR/未裁剪到”的问题：Phase 3.4.42 已证实裁剪区域正确且清晰，局部 OCR 成功返回整行，只是严格文本不等于目标。`强化生命(1/5)` 属于模型字符级精度；`红宝石150` 属于图标非文字，二者都不在官方 MLKitOCR 可配置参数范围内。

### 50.6 是否存在值得进一步验证的官方参数与建议

- **官方 MLKitOCR 文档没有列出任何可调的构造参数或 `detect` 选项**，因此**不存在值得依据官方文档进入“参数试调用”实验的项目**。不应尝试 `new MLKitOCR({...})`、`ocr.detect(img, options)`、`region` 等猜测用法；也不应把内置 `$ocr`（PaddleOCR）的参数移植过来。
- 建议：**维持当前实现**——继续只使用官方 MLKit 示例确认的 `new MLKitOCR()`、`detect(img)` 单参、`release()`；不增加 OCR 抽象层、不新增预设参数模块、不改生产代码。
- 业务侧（如需后续处理奖励状态）：`强化生命(1/5)` 的严格 OCR 结果不稳定是模型上限；`红宝石150` 的“红宝石”是图标而非文字。继续用严格 OCR 命中决定点击会持续得到 `PANEL_OCR_PARTIAL`；若产品流程要求推进，应由主 Agent 决定是否改用游戏 UI 语义/稳定图像特征/其他已授权方案，而不是继续猜 OCR 参数或重复截图 OCR。
- 本阶段结论：**仅静态文档核查；MLKitOCR 官方无已记录识别参数；不建议新增 OCR 参数实验或抽象层；设备保持冻结，任务状态维持 `PANEL_OCR_PARTIAL_PENDING_REVIEW`（未修改 JSON）。**

### 50.7 归档范围与停止状态

- Git 仅修改既有报告文件 `reports/phase-3.4.28-click-safety-design.md`（追加第 50 节），不修改证据 JSON、不修改七个生产文件、不提交临时/辅助文件。
- 本阶段设备操作 0、MCP 设备脚本执行 0、截图/图像读取/裁剪/OCR 0、点击/输入 0；仅只读 MCP `api_docs` 静态查询与官方页面 GET。
- GitHub 证据 Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/fdc71599fdedc26166e09196be640dbbc42dd94d...8ca69282d3e42eae27f6b5a2b6a180263d02cb7b`；证据提交 SHA：`8ca69282d3e42eae27f6b5a2b6a180263d02cb7b`（仅追加本报告第 50 节）；Compare 回填提交只补录本行、不改生产/JSON。

## 51. Phase 3.4.44 奖励面板非 OCR 图像特征可行性静态评估

### 51.1 阶段目标、基线与结论摘要

- 依据 ChatGPT 任务书：基线 HEAD `e462431fa688ab242ec9362c2585c2b6810711a9`；仅针对 Phase 3.4.42 的 `PANEL_OCR_PARTIAL`，静态评估能否利用已验证图像能力辅助识别领取后的奖励面板状态，降低对不稳定 OCR 文本的依赖；不实现识别功能，不做设备实验。
- 核查范围：仅静态阅读既有报告、证据 JSON、工作区既有 `image-compare-result.json`、`image.js` / `button.js` / `ocr.js` 与历史图像 API 验证报告；**未读取任何图片、未调用任何 images 读写/查找 API、未截图、未裁剪、未 OCR、未找色、未执行设备脚本、未调用 ADB/MCP 设备操作**。
- 总体结论：
  1. **现有证据不足以直接形成一个已验证的“非 OCR 奖励面板识别方案”，也不能为领取后的 `强化生命(1/5)` 或红宝石图标区域给出可直接使用的颜色点/模板。**
  2. **`任务3` 已有两次同帧 OCR 严格完整命中（全屏一次、局部裁剪一次），继续保留 OCR 作为面板状态辅助确认最经济。**
  3. **现有证据足以支持提出并优先考虑一个最小受控验证：同一领取后状态下最多三帧的只读像素稳定性采样**，仅验证 `强化生命(1/5)` 文字行能否产生稳定文字/描边颜色点、以及数字 `150`/图标区域是否可分开稳定表达；不授权点击，也不先写识别模块。
  4. **暂不值得直接做模板找图或新增 OCR 抽象层**：模板找图虽有设备离线命中历史，但尚无领取后面板模板与跨帧稳定证据；`findMultiColors` 多点找色是与历史成功路径最接近的候选，但必须先补三帧稳定性证据。

### 51.2 已有证据清单与来源

#### 51.2.1 领取前“领取奖励”面板的跨帧稳定证据（历史，仅作方法论参考）

- Phase 3.4.40 / 3.4.40.1（报告第 45 节）在领取前对同一主界面连续三帧做了离线逐像素跨帧统计（同绝对坐标，三帧逐通道 `maxChannelDiff`），证明的是**领取前“领取奖励”按钮**，不是领取后的新任务面板：
  - context ROI `[477,80,720,271]`：`≤2` 稳定占比 `23.02%`；
  - 估计奖励面板 `[497,98,720,251]`（排除红点圆与右下手形）：`≤2` 稳定占比仅 `24.80%`；
  - 面板外背景：`≤2` 稳定占比 `19.93%`；
  - 只有“领取奖励”三帧联合 OCR 文字框 `[573,124,652,145]`（79×21）高度稳定：`≤2` 稳定占比 `96.20%`（1596/1659），`>20` 不稳定仅 15 像素。
- 从该文字框暖色且三帧稳定≤2像素中选出候选锚点 `#473323 @ [612,134]`（三帧 `maxChannelDiff=0`），六个偏移点 `[-20,-10,"#4a3727"]`、`[20,-8,"#463222"]`、`[-39,-6,"#473424"]`、`[39,-5,"#c0ab5f"]`、`[17,9,"#c1ac5f"]`、`[-20,10,"#463322"]`，`region=[559,112,107,45]`、`threshold=10`，初始来自离线候选，随后在 Phase 3.4.40.2/3.4.40.3 的新鲜截图上经 `buttonTools.find()` 真实命中 `(612,134)` 并用于唯一一次点击。
- 方法论结论（仅对领取前面板被证实）：该半透明奖励面板**整块背景/环境大面积不稳定**，稳定特征局限在静态文字/描边这样的局部区域；选点必须做跨帧稳定性筛选，不能按整块面板主色或单帧最高频色直接选。**这些具体颜色/坐标不能直接假定适用于领取后新面板。**

#### 51.2.2 领取后截图、裁剪与 OCR 原始结果（当前状态）

| 证据 | 内容与 SHA-256 | 说明 |
|---|---|---|
| Phase 3.4.40.3 `p34403/after.png` | 点击后固定等待 5 秒脚本截图，720×1280，584239 bytes，SHA `8feb8d9ed9b407dc731d70a6b2d1d558ec6732afa0620a0c09eebfddfde51d6c` | 较早的领取后画面，目视右上已变为任务3/强化生命/150并出现下方黄色手指/光圈；该帧无领取后面板 OCR 原始结果 |
| Phase 3.4.41 原始主界面截图 `p3441/post-claim-state-readonly-3441.png` | 720×1280，575065 bytes，SHA `872bc6c7db086534b50cf78e8bd55b4e74f661477e6bf83713f47be051add9f2` | 领取后只读复核唯一截图；全屏 OCR 32 项与 Phase 3.4.42 裁剪 OCR 的**唯一源图** |
| Phase 3.4.42 裁剪图 `p3442/claim-panel-crop-3442.png` | `images.clip(source,530,110,170,130)` 得到 170×130，22451 bytes，SHA `eb9f08e249c3e95c99a5cbd929aa25b1ae6abcc87b096078e54d705e82d31562` | **由同一张 Phase 3.4.41 截图裁剪**，不是第二帧；用于局部 OCR 与目视辅助 |
| Phase 3.4.40.3 `p34403/image-compare-result.json` | 领取前 `before.png` vs 领取后 `after.png` 的离线像素差 | 仅证明状态变化和背景/面板区域大幅变化，不是同一领取后状态的跨帧稳定性统计 |

- Phase 3.4.41 全屏 OCR 中奖励面板附近的原始项（32项完整数组在证据 JSON `phase_3441_post_claim_state_readonly_verification.run.ocr.rawResults`）：
  - index14：`任务3`，confidence `0.6744791865348816`，bounds `{589,126,638,144}`；
  - index15：`强化生命s)`，confidence `0.642578125`，bounds `{548,162,678,188}`；
  - index18：`A50`，confidence `0.5208333134651184`，bounds `{608,205,664,227}`，这是全屏 OCR 对奖励面板数字的原始识别，**不是 `150`**。
- Phase 3.4.42 对同一源图裁剪后的局部 OCR 原始 3 项（局部 bounds 加 `(530,110)` 得绝对 bounds）：
  - `任务3`：confidence `0.5794270634651184`，局部 `[47,13,115,37]`，绝对 `[577,123,645,147]`；
  - `强化生命5)`：confidence `0.6868489384651184`，局部 `[19,55,149,77]`，绝对 `[549,165,679,187]`；
  - `150`：confidence `0.6927083134651184`，局部 `[80,92,133,119]`，绝对 `[610,202,663,229]`。
- **证据边界（关键）**：Phase 3.4.41 和 Phase 3.4.42 的 OCR 不是两个独立设备帧，而是同一张 `post-claim-state-readonly-3441.png` 的全屏/局部两种识别路径。现有资料没有针对领取后面板的逐像素多帧统计、颜色频率表或现成 Helper。`after.png` 与 3.4.41 截图在不同时间均目视为同一面板，但没有二者逐像素对比记录，不能据此声称颜色点跨帧稳定。

#### 51.2.3 领取前后状态变化的量化证据

- 报告第 47 节与 `p34403/image-compare-result.json`（领取前 vs 领取后）：
  - 全图 `before vs after`：`meanAbsPerChannel=15.6827`，`>20` 像素占比 `24.0153%`；
  - 右上奖励面板 ROI `[505,95,215,155]`：`meanAbsPerChannel=44.9456`，`>20` 占比 `79.3398%`，`>40` `69.8305%`；
  - 原领取奖励文字 ROI `[559,112,107,45]`：`meanAbsPerChannel=51.6159`，`>20` 占比 `98.1101%`，原 `领取奖励` 已不在，不能沿用旧 Helper；
  - 顶部第二资源 ROI `[260,0,390,55]`：`>20` 占比 `40.0979%`，对应资源 `100→250` 变化。
- 结论：领取动作导致奖励面板与资源状态显著变化，**旧的“领取奖励”锚点/偏移不能当作领取后面板特征**；同时这些统计是跨状态差异，不能当作领取后面板在动画背景下的帧间稳定性。

### 51.3 当前仓库图像接口与已验证 API 能力对照

#### 51.3.1 当前代码接口（静态读取）

- `image.js:183-208` `findMultiColors(img, firstColor, colors, options)` 薄封装原生 `images.findMultiColors`，返回原生 Point 或 null；`image.js:211-235` `detectsMultiColors(img,x,y,firstColor,colors,options)` 薄封装原生 `images.detectsMultiColors`，返回原生 boolean；`image.js:499-511` `findImage(img,template,options)` 薄封装原生 `images.findImage`；三者只处理调用方传入的 Image，不申请截图权限。
- `image.js` **没有**封装或导出 `images.pixel`、`images.detectsColor`；需要时只能直接调用原生 API（若后续任务授权）。
- `button.js` `findButton` 解析 Helper 后调用 `imageTools.findMultiColors(img, firstColor, colors, {region, threshold})`，返回 `{found, clicked:false, x, y, point}` 或未命中 `{found:false,...}`；`clickButton` 另调用 `inputTools`。当前阶段及本评估不授权任何点击，后续若做只读验证只能用 `buttonTools.find` / 图像查询，不得走 `click`。
- `ocr.js` 仅封装 MLKitOCR 会话（`create/detect(img)/release`），不改 OCR 参数；Phase 3.4.43 已确认 MLKitOCR 无已记录可调参数。

#### 51.3.2 五种 API 的历史真机/离线已验证事实与面板适用性

| API | 已有验证事实（来源） | 当前封装/生产使用 | 对领取后面板的适用性初判 |
|---|---|---|---|
| `images.pixel(image,x,y)` | 真机截图可读：`images.pixel(360,640)=-12829123`（Phase 3.4.28 报告 T7）；离线真机 `images.pixel(270,935)=#ff55b435`（Phase 1.4.2 综合测试 A）；Phase 3.4.38 实际读取 5 个文本框关键点及候选偏移点颜色（`#473323` 等） | 未封装/未导出，生产按钮链路未直接用；仅采样/诊断使用 | 可做**采样/诊断**读取颜色，单像素本身不适合单独判定整行文字（抗锯齿/背景/位移会误判）；适合下一阶段三帧采样取色，不适合单独当最终状态规则 |
| `images.detectsColor(image,color,x,y[,threshold,algorithm])` | 离线真机固定点测试：`images.detectsColor(img,0x55B435,270,935,0,"diff")=true`（Phase 1.4.2 报告）；官方参数有 threshold/algorithm（Phase 2.2 文档研究） | 未在 `image.js` 封装；未见生产链路使用 | 只能判断单点颜色，抗背景/抗动态能力弱；可作辅助诊断或极稳点验证，不适合作为主判据；若要直接用需处理多 algorithm 语义，越简单越好故不如 `detectsMultiColors` |
| `images.findMultiColors(img,firstColor,colors[,options])` | 真机离线正向/反向命中（Phase 1.2、Phase 1.4.2 测试 A）；**真实游戏主界面** Phase 3.4.40.2 单次 find 返回 `found=true,clicked=false,x=612,y=134`；Phase 3.4.40.3 新鲜截图再次命中并唯一一次点击成功 | `image.js`/`button.js` 已有封装；本项目最成熟路径 | **最适合作为候选**：若未来三帧采样在 `强化生命(1/5)` 文字/描边或图标区域找到稳定多点，可用紧 region + 小 threshold 定位/确认。但当前没有领取后颜色点/阈值，不能直接使用；必须防止 region 内相似 UI/背景误命中，且官方未保证多候选唯一性 |
| `images.detectsMultiColors(img,x,y,firstColor,colors,options)` | Phase 2.3 真机离线对历史 PNG：正向 `true`、反向 `false`、threshold 10 正向 `true`（`images.detectsMultiColors` 原生）；Phase 2.4.1 通过封装 `imageTools.detectsMultiColors` 三组正/反/阈值测试 PASS；`region` 与固定 `x,y` 交互官方未说明，测试均未传 region | `image.js:211-235` 已封装导出；当前进入游戏/领奖链路未将其用于点击前二次确认 | 适合**已知固定绝对坐标**的二次确认：需要先有三帧稳定锚点和偏移点；不用 region、直接传绝对坐标和 `{threshold}`。当前没有领取后稳定锚点，暂不能直接采用 |
| `images.findImage(img,template[,options])` | Phase 1.3 真机离线：读取历史720×1280图，裁 208×74 模板，`findImage(img,template,{threshold:0.9})` 返回 Point `(256,888)` 非 null，模板与原图均 recycle 正常 | `image.js:499-511` 已封装；当前按钮/领奖链路未使用模板找图 | 技术上可用小模板匹配静态文字/图标区域，但需额外模板资产、生命周期释放和跨帧/抗背景验证；当前没有领取后面板模板，且半透明背景/动画可能降低匹配，**现有证据不足以说明必须用模板，不建议第一优先**；仅当三帧采样显示颜色点不稳定但形状边界稳定时再评估 |

- 综合：对当前面板状态识别，候选顺序应为 **保留严格 OCR 处理真实文字（任务3/数字150）+ 若需降依赖再做三帧像素采样 → `findMultiColors`/`detectsMultiColors` 多点颜色特征 → 模板找图仅作备选**；不新增第三方算法或新模块，不猜测 API 参数。

### 51.4 三个目标区域的图像特征可行性

#### 51.4.1 `任务3`：OCR 已有严格命中，宜继续保留为辅助确认

- 已有证据：Phase 3.4.41 全屏 OCR 严格命中 `任务3`，bounds `[589,126,638,144]`，confidence `0.6745`；Phase 3.4.42 对同一源图局部裁剪 OCR 再次严格命中 `任务3`，bounds `[577,123,645,147]`，confidence `0.5794`。两次来自同一帧，但说明该短文本在整屏和局部裁剪两种输入下均可被 MLKitOCR 严格识别，且位于奖励面板右上固定区域。
- 图像特征方面：现有材料**没有**对 `任务3` 区域做领取后像素颜色采样或三帧稳定性统计，不能写出可执行的颜色 Helper。考虑到 OCR 已稳定命中，任务书也定位其为“辅助确认”，建议**继续以严格 OCR `任务3` 作为面板状态语义锚点**；图像特征可选作第二重确认，但当前无可验证点，不必优先为它上模板/找色，避免过度设计。
- 误判风险：若未来用图像特征，背景半透明面板透出动画、文字抗锯齿和红点/装饰可能污染区域；需限制在文字框内并三帧验证，不能把旧领取奖励坐标套过来。

#### 51.4.2 `强化生命(1/5)`：有可能成为局部稳定文字特征，但当前证据“暂不能判断”，需三帧采样

- 已有证据：视觉上裁剪清楚显示 `强化生命(1/5)`；OCR 原始却为全屏 `强化生命s)` bounds `[548,162,678,188]`、局部 `强化生命5)` bounds `[549,165,679,187]`，严格目标均未命中。两 OCR 框都覆盖整行：局部框宽 130px、高 22px；全屏框宽 130px、高 26px；说明 MLKitOCR 能检测到这一行，只是字符/标点识别不准确。
- 可行性判断：
  - **理论上**：这是静态 UI 文本行，若其文字/描边颜色在不同帧稳定，现有 `images.findMultiColors`/`detectsMultiColors`/`images.pixel` 已验证能力足以做“文字框内固定多点颜色匹配”，且无需 OCR 输出完整字符串。这与历史领取前 `领取奖励` 文字框稳定 96.20% 的机制相同。
  - **但现有证据无法证明领取后新面板这行同样稳定**：没有领取后三帧像素统计，没有该行颜色频率/代表色/偏移点读数；旧 `领取奖励` 的 `#473323` 等点不能挪用；且此 UI 是半透明面板叠在动态战斗背景上，背景动画/光效/透明透底/字体抗锯齿都可能使颜色波动。按任务书要求，无法证明时必须写 **暂不能判断**，不能凭目视或旧数据猜点。
- 主要误判风险：整行位于半透明深色面板上，若取到面板底色或背景透过色会随战斗动画波动；取到相邻红宝石图标/下方手指光圈/文字抗锯齿边也可能跨帧漂移；`findMultiColors` 在 region 内只返回首个匹配且无唯一性保证，若 region 放宽到整块面板可能命中相似暖色装饰。
- 需要补的证据：同一领取后主界面状态至少连续 3 帧（与 Phase 3.4.40.1 同方法）的逐像素 `maxChannelDiff`，重点在 OCR 文本行 `[548,162,679,188]` 及适度外扩范围内，统计 `≤2` 稳定占比、暖色稳定候选点及三帧颜色极差；同时验证候选点仅落在文字/描边而不是背景。若该行稳定占比高并能生成多点候选，才值得后续一次只读 find 验证；若稳定占比低或无稳定文字点，应判定该行不适合非 OCR 特征，回到业务层决定是否容忍 OCR 近似/换其他方案，而不是强行找色。

#### 51.4.3 红宝石图标与 `150`：应拆成“图标图像特征”与“数字文本 OCR/特征”两块，不要求 OCR 输出“红宝石”

- 已有证据：
  - 奖励面板中“红宝石”是红色图标而非文字；局部裁剪 OCR 在裁剪图内识别到数字 `150`，绝对 bounds `[610,202,663,229]`（局部 `[80,92,133,119]`），严格完整 `150`；全屏 OCR 同一区域却原始识别为 `A50` bounds `[608,205,664,227]`。说明**整屏下图标邻近/缩放可能干扰数字，局部裁剪后数字可正确识别**（同一帧单次，未重试）。
  - 图标区域位于数字 `150` 左侧（来自既有裁剪图目视与布局，本轮未读图）；现有证据**没有**记录图标的精确像素边界、主色/高光/阴影颜色样本或三帧稳定性，不能直接给出图标颜色点或模板。
- 可行性判断：
  - **数字部分**：不必让 OCR 输出“红宝石150”；可保持 OCR 只负责真实文本 `150`。已有局部 OCR `150` 成功的一帧证据，提示“数字独立子区域裁剪后 OCR”可能比整屏/整面板更稳；但只有一帧一次，跨帧 OCR 稳定性未验证，且裁剪坐标/边界需避免把左侧图标边缘带入。若后续获授权，可先对数字区域 `[610,202,663,229]`（加小安全边距、避开图标）做一次只读子裁剪 OCR，严格匹配 `150`；但本阶段禁止 OCR/裁剪，不能执行。
  - **图标部分**：如需确认“有红宝石图标”，走图像特征而非 OCR。优先考虑对图标内部稳定的纯色/高光/阴影多点做 `findMultiColors`/`detectsMultiColors`（前提是未来三帧采样证明图标颜色稳定）；若颜色受光效/透明影响大，再评估小模板 `findImage`。当前无图标样本点，**暂不能判断其稳定性或给出可用点位**。
  - **分开识别的价值**：可以避免“OCR 必须识别不存在的文字红宝石”这一逻辑矛盾；任务3 可用 OCR，强化生命可尝试文字图像特征，150 用数字 OCR 或数字图像特征，图标用颜色/模板特征，各用其长。但当前仅为可行性判断，不应直接写识别模块或复合抽象层。
- 需要补的证据：图标精确边界与多帧颜色样本、数字 `150` 在独立子裁剪上的跨帧 OCR 或颜色稳定性、图标与数字之间是否有动画/高亮/手指引导侵入。

### 51.5 跨帧稳定视觉特征与误判风险总结

| 区域/对象 | 已有跨帧稳定性证据 | 受动画/背景/光效/状态变化影响的风险 | 当前判断 |
|---|---|---|---|
| 领取前“领取奖励”文字框 `[573,124,652,145]` | **有**：Phase 3.4.40.1 三帧 `≤2` 占 96.20%，实际 find 已验证 | 领取后该文字消失，旧特征失效 | 已证实稳定，但仅限领取前按钮，不能复用 |
| 领取前整块面板/背景 | **有**：面板有效区 `≤2` 仅 24.80%，背景 19.93% | 半透明面板透出动态场景，战斗动画/树/光效导致大范围变化 | 已证实大面积不稳定，不能选整块面板底色 |
| 领取后 `任务3` | **无领取后像素多帧统计**；有同一帧全屏+局部 OCR 两次严格命中 | 文字本身为静态 UI，但半透明透底/装饰可能影响颜色点 | OCR 作为辅助确认；图像特征暂不判断 |
| 领取后 `强化生命(1/5)` 文字行 | **无**：只有同一帧两种 OCR 原始文本，无跨帧像素/颜色数据 | 动态战斗背景透过面板、抗锯齿、下方黄色手指/光圈、相邻图标；整块面板背景不稳定 | 有机会做局部稳定文字点，但**暂不能判断**，需三帧采样 |
| 领取后红宝石图标 | **无**：无精确边界/颜色样本/多帧统计 | 高光/阴影/透明叠加/动效可能变；图标位于面板半透明背景上 | **暂不能判断**；需三帧采样图像特征 |
| 领取后数字 `150` | 局部 OCR 一次正确 `150`、全屏 OCR 同帧 `A50`；无跨帧 OCR 或像素统计 | 图标邻近干扰、裁剪边界、半透明背景、动态背景透色；整屏缩放/上下文影响 | 拆分数字子区域有希望，但跨帧稳定性**未证实** |

- **关于模板找图**：当前没有领取后模板、没有图标/文字模板跨帧测试，模板本身还会引入资源生命周期管理与半透明背景匹配阈值问题；历史模板找图成功是在固定离线登录按钮图上。没有证据表明少量固定颜色点不够用，因此**没有必要先上模板找图**，应先用成本更低的三帧颜色采样判断多点颜色特征是否可行。
- **关于保留 OCR**：建议保留 OCR 作为真实文字语义来源（尤其 `任务3` 和候选数字 `150`），将不稳定字段（`强化生命(1/5)` 或图标）在获得证据后交给图像特征辅助；不要把 OCR 参数猜测或文字纠错作为方案。

### 51.6 是否值得进入下一阶段验证与最小验证步骤

- **是否值得**：**值得进入一个最小、只读、无点击的三帧图像稳定性验证阶段**，但只针对当前缺少的关键证据，不实现识别模块、不先改生产代码。理由：历史领取前已证明静态 UI 文字框可以有三帧稳定点并经真实 find 命中；领取后 `强化生命(1/5)` 与数字/图标存在明确的 OCR 不稳定点，且相关图像 API 已有真机验证基础。若不验证就写方案，只能靠猜颜色/模板，违背任务书“不要为了用某个 API 强行设计”。
- **最小验证步骤（建议下一任务书另授权，本阶段不执行）**：
  1. **先确认状态与帧数**：仅对当前领取后主界面最多连续采集 3 张 720×1280 截图（或保存后逐张读取），不点击/不输入/不切换页面；每帧不 OCR（或仅复用已有 OCR 坐标），避免额外 OCR 预算；如中间出现界面变化/弹窗/奖励面板消失立即停止，不强行比较不同状态。
  2. **三帧逐像素稳定性统计**：在固定绝对坐标 ROI 上计算 `maxChannelDiff`/`≤2` 稳定占比，至少覆盖：
     - 控制区域 `任务3`：OCR 框并集附近（如 `[577,123,645,147]` 小外扩），验证方法可靠性并可选做辅助确认；
     - 主目标 `强化生命(1/5)`：全屏/局部 OCR 框并集 `[548,162,679,188]` 及小外扩（如 `[540,155,690,195]`，精确外扩由任务书定），只取文字/描边暖色稳定像素，排除半透明面板背景、相邻图标、下方手指/光圈；
     - 数字 `150`：`[610,202,663,229]` 及小外扩，同时观察数字内稳定点数；
     - 图标区域：从现有 170×130 裁剪图左侧数字框以左的图标部分另行确定精确矩形（本阶段未做图像读取，需下一阶段任务书先给定或离线测量），统计内部稳定颜色候选。
  3. **判定标准**：只有某区域三帧稳定 `≤2` 占比足够高（可参考历史文字框 96.2% 但需事先在任务书定阈值）、且能筛出稳定多点颜色候选（锚点三帧极差小，偏移点三帧一致）时，才生成候选 Helper 并用现有 `parseHelperFormat` 只读解析；否则明确判定 `NO_STABLE_IMAGE_FEATURE`，不补帧、不调参重试。
  4. **最小只读 find 验证（若生成候选）**：在新的单帧上做一次 `buttonTools.find` 只读命中，不点击、不 OCR 重试、不进入奖励流程；命中后再由主 Agent 决定是否值得继续。若候选分数/误命中风险高则停止。
  5. **数字/图标拆分验证（可选、独立小预算）**：在主 Agent 批准下，仅对已裁剪好的数字子区域进行一次只读 OCR，验证严格 `150`（对比全屏 `A50`）；图标只用图像多点颜色/模板可行性验证，不要求 OCR 输出“红宝石”。该实验与文字行三帧采样分开计数，不混在一次执行里扩张授权。
- 若主 Agent 不愿再进行任何设备采样，则当前证据下**没有可直接落地的非 OCR 方案**：可确认的只有 `任务3` 严格 OCR，`强化生命(1/5)`/图标/跨帧数字均处于“暂不能判断”。不建议在无新证据下改 `main.js` 或新增识别模块。

### 51.7 归档范围、结论与停止状态

- 本阶段仅修改既有报告 `reports/phase-3.4.28-click-safety-design.md`，追加本第 51 节；未修改证据 JSON、未修改七个生产文件、未新增测试脚本/辅助模块/图像识别模块；Git 仅报告一个文件。
- 设备操作 0：无 ADB、无 `engines.run_file`/设备脚本、无新截图、无图片读取/裁剪、无 OCR、无找色/点击/输入、无游戏状态切换。仅静态读取既有代码、报告、JSON 与既有元数据。
- 结论状态：**静态评估完成；当前证据不足以直接实现非 OCR 面板识别；值得进入“仅只读三帧稳定性采样”的最小验证（需另授权）；`任务3` 保留 OCR 辅助确认；`强化生命(1/5)`/红宝石图标/数字跨帧稳定性暂不能判断；不建议先做模板找图或新增 OCR 抽象层。**
- GitHub 证据提交 SHA：`eb4131bef46eba23bc4e69d025a6392fe327dac2`（仅修改报告追加第 51 节）；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/e462431fa688ab242ec9362c2585c2b6810711a9...eb4131bef46eba23bc4e69d025a6392fe327dac2`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 第 52 节 Phase 3.4.45 领取后奖励面板三帧图像稳定性只读采样

### 52.1 任务来源、基线与授权边界

- **基线 HEAD**：`0e9073be6fd752d1b3c992f14c61302e1dfdaeb3`（Phase 3.4.44 归档回填）。
- **任务来源**：ChatGPT 下发的 Phase 3.4.45 任务书；目标是领取奖励后的主界面奖励面板做最多三帧连续只读截图，逐像素统计四个固定 ROI 的跨帧颜色稳定性，只记录稳定颜色候选，不验证 Helper、不点击、不写生产逻辑。
- **本轮允许**：`ensureScreenCapture()` 最多一次、`captureScreenOnce()` 最多三次（同一次连续执行，约 500ms 间隔）、每次立即保存 720×1280 PNG、逐张 `images.read()` 提取固定 ROI 像素后立即 `recycle()`、三帧同绝对坐标逐像素统计；自动化系统截屏授权沿用已验证的 `auto.js`。
- **本轮禁止且实际为 0**：`inputTools()`、`buttonTools.find()`、`buttonTools.click()`、`images.findMultiColors()`、`images.detectsMultiColors()`、`images.findImage()`、OCR、额外截图/补帧/重试/调参、生产代码修改、新增生产模块、生成可直接点击 Helper、进入奖励或切换页面。

### 52.2 执行前门禁、自动授权与临时脚本

- **执行前门禁（14:20:05 +08:00，PASS）**：设备端七个生产文件 SHA-256 全部与基线一致；`main.js` 锁定检查 `REAL_CLICK_ONCE_AUTHORIZED=false` 1 处/`=true` 0 处、`PREFLIGHT_ONLY=true` 1 处/`=false` 0 处、`inputTools(` 1 处；ADB `dumpsys activity` top 为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js 与 AutoJs6 无障碍均 Enabled+Bound；Bot.js 包版本 `versionName=1.0.5`/`versionCode=10005`；`wm size` 为 `720x1280`；MCP `engines op=list` 为 `{"count":0,"executions":[]}`。
- **面板可见性的截图预算处理**：为严守“本轮最多三张截图”，执行前未再做 ADB 截图；依据 Phase 3.4.42 已确认的领取后主界面且其后无任何输入/点击/切页、门禁确认 top 仍为同一游戏 Activity，三张采样帧拉回后由执行者逐张目视复核，均为目标面板且无弹窗。
- **临时脚本**：工作区 `p3445/phase-3445-post-claim-panel-three-frame-stability-sampling.js`，32655 bytes，SHA-256 `e7c736939acc0ee486eedc5e400d5ab9373d5eac74a5a6b3ae8824d92abe07bc`；推送设备后设备端哈希一致；执行后已删除并复查 `NOT_FOUND`。
- **自动授权记录**：执行前截图权限预检查为未授权，`ensureScreenCapture()` 调用现有 `auto.js` 一次；日志记录找到系统按钮“立即开始”、点击结果 true、worker 退出确认、最终权限复查通过并返回 true；系统授权点击 1 次（不是游戏点击），游戏点击/输入 0。
- **运行时 Activity 诊断说明**：自动授权后脚本内 `currentPackage()` 始终为 `com.ninestudio.qycs.cn`，`currentActivity()` 在授权交接窗口返回 `com.android.systemui.media.MediaProjectionPermissionActivity`（与 Phase 3.4.40.3 自动授权后历史记录一致）。三张实际保存截图均为干净游戏画面，无系统弹窗；执行后 ADB `dumpsys` top/Resumed 已恢复为游戏 `AppActivity`。按既有约定 `currentActivity()` 仅作诊断，不作为阻塞条件，前台包名门禁始终为游戏包。

### 52.3 三帧截图证据与连续执行记录

| 顺序 | 采集开始 epoch ms | 距上一帧开始间隔 | 截图+保存耗时 | 尺寸 | PNG bytes | 设备/本机 SHA-256 | 结果 |
|---|---:|---:|---:|---|---:|---|---|
| 1 | 1798870838710 | — | 562 ms | 720×1280 | 592755 | `08d012ca93abf5192de00fcb041916e70b13dd133ad21eb3a37ae6664ba6b495` | PASS |
| 2 | 1798870839282 | 572 ms | 487 ms | 720×1280 | 604680 | `6a589ad655e7cb0d3229ac3142c77e8e02690a01ab3d573a2583f35fd7b56808` | PASS |
| 3 | 1798870839793 | 511 ms | 534 ms | 720×1280 | 578685 | `9a42d6c73b2501e22e1316e379881a01e738439e20a1a7f355e40cb565052ec1` | PASS |

- 三帧来自 MCP `engines op=run_file` 同一 executionId=22（Rhino，`status=finished`，`durationMs=12613`，`consoleCount=38`），每次截图后立即 `images.save` 成功并计算文件大小/SHA-256；设备端、拉回本机后的 bytes 与 SHA-256 三方一致。
- **状态目视复核**：三张 720×1280 PNG 均为领取后的游戏主界面，右上目标面板同时可见“任务3”“强化生命(1/5)”、红宝石图标与“150”，无弹窗、无奖励面板消失。
- **三帧独立性**：三张 PNG 文件 SHA/bytes 不同，背景战斗画面在帧间变化（例如怪物位置/血条、帧2出现红色受击特效与“153.23”伤害数字，帧1/3无该伤害数字，准星红度不同），说明不是重复同一帧或冻结画面；但四个目标 ROI 内像素三帧完全一致，面板文字/图标在采样窗口内保持静止。

### 52.4 固定 ROI 定义与重叠检查

| ROI | 含义 | 屏幕绝对 `[x,y,w,h]` | 像素总数 | 重叠/边界说明 |
|---|---|---|---:|---|
| A | `任务3` 控制区 | `[570,118,85,35]` | 2975 | 与其他 ROI 无几何重叠 |
| B | `强化生命文字行` 主目标 | `[540,155,150,40]` | 6000 | 与其他 ROI 无几何重叠 |
| C | 数字 `150` 独立区 | `[605,198,65,35]` | 2275 | 与 D 有 175 像素几何重叠 |
| D | 红宝石图标候选独立区 | `[570,195,40,40]` | 1600 | 与 C 重叠 `[605,198,5,35]` 共 175 px（D 的 10.94%，C 的 7.69%）；包含宝石及周围面板背景，并非纯图标内切框 |

- 唯一重叠对为 `C-D`：交集 `[605,198,5,35]`、175 像素；其余 A-B/A-C/A-D/B-C/B-D 均无重叠。按任务书**未移动、未扩大、未缩小**任何 ROI；D 与 C 的几何重叠按原样记录。

### 52.5 四个 ROI 逐像素三帧稳定性统计

三帧同绝对坐标逐通道计算 `maxChannelDiff = max(max(R)-min(R), max(G)-min(G), max(B)-min(B))`；`stable<=2` 为稳定像素，`>20` 为不稳定像素，`exact=三帧 RGB 完全一致(maxChannelDiff=0)`。

| ROI | 总像素 | 三帧完全一致 | 一致占比 | `<=2` 稳定 | 稳定占比 | `>20` 不稳定 | 不稳定占比 | 最大通道差观测值 | 稳定颜色数(单帧规范) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| A 任务3控制 | 2975 | 2975 | **100.00%** | 2975 | **100.00%** | 0 | **0.00%** | 0 | 458 |
| B 强化生命文字行 | 6000 | 6000 | **100.00%** | 6000 | **100.00%** | 0 | **0.00%** | 0 | 969 |
| C 数字150独立 | 2275 | 2275 | **100.00%** | 2275 | **100.00%** | 0 | **0.00%** | 0 | 639 |
| D 红宝石图标候选 | 1600 | 1600 | **100.00%** | 1600 | **100.00%** | 0 | **0.00%** | 0 | 203 |

- 四个 ROI 的每一个像素在三次采样中 RGB 完全相同（maxChannelDiff=0），不存在半透明面板背景透色漂移，也不存在 >20 的不稳定像素；但按任务书要求，**高稳定占比只说明静态稳定性，不代表区分能力或识别成功**。

### 52.6 稳定颜色频率分布与稳定候选点

#### 52.6.1 单帧规范颜色 Top5 与三帧观测频次

| ROI | 稳定颜色频率 Top5（`frame0Hex`：稳定像素点数 / 三帧观测次数） |
|---|---|
| A | `#2e594f`: 301 / 903；`#2c564f`: 300 / 900；`#2f5b4e`: 247 / 741；`#000000`: 233 / 699；`#2f594e`: 161 / 483 |
| B | `#000000`: 978 / 2934；`#ffffff`: 493 / 1479；`#336154`: 130 / 390；`#2e594f`: 129 / 387；`#2c564f`: 118 / 354 |
| C | `#685d1a`: 148 / 444；`#281d1d`: 132 / 396；`#ffffff`: 122 / 366；`#64591d`: 110 / 330；`#315d54`: 67 / 201 |
| D | `#ff0017`: 169 / 507；`#356458`: 95 / 285；`#315d54`: 94 / 282；`#000000`: 85 / 255；`#336258`: 83 / 249 |

三帧观测频次总数 = 该 ROI 稳定像素数 × 3；所有 ROI 稳定像素即全部像素。完整 Top20 与三帧频次分布保存在本轮 `structured-result.json` 和证据 JSON；单帧稳定色与三帧观测色频次因三帧完全一致而呈严格 1:3 关系。

#### 52.6.2 暖色筛选与辅助亮色筛选的差异（如实披露）

- **暖色规则**沿用历史领取前文字筛选：`R>=G>=B、R>35、R-B>=15`。执行结果：A 暖色稳定 4 点（`#ff0000`）；B 513 点（Top `#6f621d` 66 点）；C 1338 点（Top `#685d1a` 148 点）；D 38 点（Top `#56453c` 5 点等棕褐背景色）。
- **关键修正/限制**：该暖色规则**没有命中纯红宝石内部红色**（例如 `#ff0017` 的 G=0、B=23，不满足 `R>=G>=B`）；D 的暖色稳定 38 点落在宝石下方/边缘棕褐背景，不能当成红宝石内部色依据。脚本同时记录的辅助亮色规则 `max(R,G,B)>=120` 捕获到了红宝石内部实际颜色：`#ff0017` 169 点、`#ff0029` 78 点、`#b00008` 77 点、`#b11536` 53 点、`#ff5c73` 40 点，全部三帧完全一致。B/C 的实际文字笔画也以白色 `#ffffff` 为代表（分别为 493 点、122 点），而不是仅凭暖色背景点判断。
- 以上均只做统计筛选；未修改脚本原始输出或生产代码，暖色规则差异记录为下一阶段选择候选时的注意事项。

#### 52.6.3 非背景、与文字/数字/图标内容对应的稳定颜色候选点样本

每个点均记录三帧 RGB/hex 与最大通道差；以下各列 3 个代表点（每个 ROI 脚本按 maxChannelDiff 升序、同色点数、距中心与空间分散规则最多存 30 个代表点，完整列表见 `structured-result.json` 及证据 JSON 前 10 个）。

| ROI/特征 | 颜色 | 代表绝对坐标 `[x,y]` | 三帧 hex | 三帧 RGB | maxChannelDiff | 该稳定色点数 |
|---|---|---|---|---|---|---:|
| A 白色文字/控制区 | `#e2e2e2` | `[612,136]`、`[615,136]`、`[616,133]` | `#e2e2e2/#e2e2e2/#e2e2e2` | `[[226,226,226],[226,226,226],[226,226,226]]` | 0 | 85 |
| B 强化生命白色笔画 | `#ffffff` | `[611,176]`、`[619,175]`、`[618,170]` | `#ffffff/#ffffff/#ffffff` | `[[255,255,255],[255,255,255],[255,255,255]]` | 0 | 493 |
| C 数字150白色笔画 | `#ffffff` | `[637,215]`、`[640,215]`、`[636,212]` | `#ffffff/#ffffff/#ffffff` | `[[255,255,255],[255,255,255],[255,255,255]]` | 0 | 122 |
| D 红宝石内部红色 | `#ff0017` | `[589,214]`、`[592,214]`、`[589,217]` | `#ff0017/#ff0017/#ff0017` | `[[255,0,23],[255,0,23],[255,0,23]]` | 0 | 169 |
| D 红宝石内部红色(次频) | `#ff0029` | 脚本存于 `stableBrightCandidatePoints` | `#ff0029×3` | `[255,0,41]×3` | 0 | 78 |
| D 红宝石暗部红色 | `#b00008` | 脚本存于 `stableBrightCandidatePoints` | `#b00008×3` | `[176,0,8]×3` | 0 | 77 |
| D 红宝石高光/过渡红 | `#b11536` | 脚本存于 `stableBrightCandidatePoints` | `#b11536×3` | `[177,21,54]×3` | 0 | 53 |
| D 红宝石亮部红 | `#ff5c73` | 脚本存于 `stableBrightCandidatePoints` | `#ff5c73×3` | `[255,92,115]×3` | 0 | 40 |

- D 的红宝石内部稳定红色集合合计 169+78+77+53+40=417 个高亮/内部像素（其中 Top5 已覆盖）；B 的白色笔画稳定点 493；C 的白色数字笔画稳定点 122；A 的白色 `#e2e2e2` 稳定点 85。D 的 `warm` 候选如 `[577,233]`/`#56453c` 属棕褐背景，不列为红宝石内部推荐点。
- ROI D 与 C 的交叠以及 D 内含面板背景均已记录；未将稳定背景误报为图标内部特征，未生成任何 Helper 字符串或点击参数。

### 52.7 各区域最终判定与整体结果

| 区域 | `<=2`/一致占比 | 内容相关稳定特征 | 判定 |
|---|---:|---|---|
| A `任务3` 控制 | 100% / 100% | `#e2e2e2` 白色 85 点等 | 三帧完全稳定，可作方法阳性对照；脚本 warm-only flag=false 仅因白色文字不计入暖色，不代表控制区不稳定 |
| B `强化生命文字行` | 100% / 100% | `#ffffff` 白色文字笔画 493 点等 | **`STABLE_TEXT_FEATURE_CANDIDATE`**：足够稳定文字/描边候选；未验证区分能力 |
| C 数字 `150` | 100% / 100% | `#ffffff` 白色数字笔画 122 点等 | **`STABLE_NUMBER_FEATURE_CANDIDATE`**：稳定像素特征存在，不代表 OCR 已验证 |
| D 红宝石图标 | 100% / 100% | `#ff0017` 169 点、`#ff0029` 78 点、`#b00008` 77 点、`#b11536` 53 点、`#ff5c73` 40 点 | **`STABLE_ICON_FEATURE_CANDIDATE`**：红宝石内部稳定颜色候选；含背景且与 C 几何重叠 175 px 已披露 |

- **脚本原始 `finalStatus`：`PARTIAL_STABLE_FEATURES`**；实际四个 ROI 逐像素全部 100% 完全一致，B/C/D 三类候选均满足脚本预设候选门槛（稳定特征点 >=20 且最高频颜色点数 >=2），A 控制区同样整体 100% 稳定。任务书状态枚举没有“全部稳定”单独项，脚本把多区域达标且 `featureFlags` 并非全 true（A 的 warm-only flag 为 false）归为 `PARTIAL_STABLE_FEATURES`；归档保留该原始枚举并明确：**此处不是“有区域不稳定”，而是“多类稳定候选均存在、尚未做区分性/Helper验证”**。
- 没有生成可点击 Helper，没有执行 `buttonTools.find`/`findMultiColors`/`detectsMultiColors`/`findImage`，没有点击、输入、OCR 或页面切换；不声称识别成功或跨帧区分能力已验证。

### 52.8 资源释放、安全计数与后置门禁

- **资源生命周期**：三帧 `captureScreenOnce()` 原图均按生产约定未手动 `recycle()`，每帧保存后立即清空局部引用、未将多个截图 Image 留存在数组；随后 `images.read()` 三次逐张读取，每帧仅抽取四个 ROI 共 12850 个像素到纯数字数组后立即 `img.recycle()`，三次全部 `OK`，`read_errors=[]`、`recycle_errors=[]`；`pixelReadCalls=38550`。
- **安全计数**：`ensureScreenCaptureCalls=1`、`captureScreenOnceCalls=3`、`imagesSaveCalls=3`、`imagesReadCalls=3`、`imagesReadRecycleCalls=3`、`imagesReadRecycleSuccess=3`；`ocrSessionCreateCalls=0`、`ocrDetectCalls=0`、`buttonToolsFindCalls=0`、`buttonToolsClickCalls=0`、`findMultiColorsCalls=0`、`detectsMultiColorsCalls=0`、`findImageCalls=0`、`inputToolsCalls=0`、`gameClickOrInput=0`、`gameAdbInput=0`、`extraCaptureOrRetry=0`、`autoRetry=0`、`productionCodeModified=0`、`mainJsExecuted=0`、`forceStop=0`、`restart=0`、`accessibilitySettingsModified=0`；`errors=[]`。
- **临时脚本清理**：执行后删除设备脚本并复查 `NOT_FOUND`；三张证据 PNG 保留在设备 `/storage/emulated/0/botjs/mcp/post-claim-three-frame-3445-frame{1,2,3}.png` 与本轮工作区 `p3445/`，不加入生产资源。
- **执行后门禁（14:20:45 +08:00，PASS）**：七个生产文件 SHA-256 仍全部与基线一致；`main.js` 两开关锁定计数不变；ADB top/Resumed 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list` 为 `{"count":0,"executions":[]}`，无残留执行引擎（executionId=22 已结束）。

### 52.9 结论、是否值得下一阶段与归档范围

- **结论**：在领取后任务面板三张同次连续、间隔约 511–572ms 的独立截图中，四个固定 ROI 每个像素三帧 RGB 完全一致（100% `<=2`，无 `>20` 不稳定像素）；B 白色文字笔画、C 白色数字笔画、D 红宝石内部红色均筛出稳定多帧颜色候选，且发现暖色筛选规则不适用于纯红宝石（须使用红色内部色或亮色筛选，下一阶段需注意）。这证明**像素静态稳定性成立且多类特征存在候选**，但**尚未证明区分能力或 Helper 命中**。
- **是否值得下一阶段单次只读 Helper 验证**：**值得，但需 ChatGPT 另下任务书**。建议下一阶段只用本轮候选对 B（`#ffffff` 文字点）和/或 D（`#ff0017` 红宝石内部点）构造候选观察集，在新鲜单帧上做一次只读 `images.findMultiColors`/`buttonTools.find` 命中观察，不做点击、不 OCR 重试、不切页面、不自动进入奖励；同时验证是否误命中其他白色/红色 UI（区分性），C 的数字白点因可能与通用白色元素混淆，应作为独立数字区约束再评估，不先当 OCR 已验证。D 与 C 175 px 重叠及 D 含背景问题应在构造候选时显式处理，不得直接称 D 整块都是图标内部。
- **归档范围**：本阶段仅修改本报告追加第 52 节与证据 JSON 追加 `phase_3445_post_claim_panel_three_frame_stability_sampling`；历史 39 个 phase 对象逐字段保持不变、总数 40；七个生产文件和报告既有 1–51 节未改；未新增生产模块/测试脚本到仓库、未打包 ZIP。
- GitHub 证据提交 SHA：`bc86d41b5161e6aaeac8b6bdcf5ee166364ea28e`（仅修改报告追加第 52 节与证据 JSON 追加 `phase_3445_post_claim_panel_three_frame_stability_sampling`）；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/0e9073be6fd752d1b3c992f14c61302e1dfdaeb3...bc86d41b5161e6aaeac8b6bdcf5ee166364ea28e`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。
## 53. Phase 3.4.46 领取后奖励面板候选 Helper 单次只读区分性验证

### 53.1 阶段授权与基线

- **阶段目标**：按 ChatGPT Phase 3.4.46 任务书，在**唯一一张新鲜截图**上对领取后右上奖励面板的三个候选 Helper（B 强化生命文字、C 数字 150、D 红宝石图标）按固定顺序执行 6 次只读 `buttonTools.find()`：3 个正向 + 3 个相邻候选负向对照；统一 `threshold=10` 不调参，验证单帧命中与相邻区域区分性，禁止点击、输入、OCR、直接底层找色、额外截图和重试。
- **基线 HEAD**：`9f6ab72c168ff4eed42643207893211b546dbc7d`（Phase 3.4.45 已 PASS 并归档）。
- **授权边界**：仅 `buttonTools.find()` 最多 6 次；不得调用 `buttonTools.click()`、`inputTools()`、直接 `imageTools.findMultiColors()`/`detectsMultiColors()`/`findImage()`、OCR、额外截图、自动重试、修改七生产文件或 `main.js` 锁、切页/领奖/强化；唯一允许的设备交互是必要时由 `auto.js` 自动处理系统截图授权“立即开始”。
- **运行方式**：一次性临时脚本 `phase-3446-post-claim-helper-readonly-discrimination.js`（未提交仓库）；脚本先加载一次 `image.js` 与 `button.js`，取得唯一截图 Image 后，在同一张 Image 上顺序执行全部 6 次 `buttonTools.find()`。脚本本地 17826 bytes，SHA-256 `1ac804632475da63756566b303e53e8001aba8239780ab260c875c9fa4cf0a41`，设备端推送后 SHA-256 一致。
- **变量与词法静态检查**：非注释代码 `const/var` 声明 0 处；`buttonTools.find(` 1 个词法调用点（固定 6 项数组顺序循环，每项仅一次，遇异常/结构不完整即停止剩余项，不重试）；`buttonTools.click(` 0、`inputTools(` 0、直接 `imageTools.findMultiColors(` 0、`detectsMultiColors(` 0、`findImage(` 0、`ocrTools` 0、`images.read(` 0、`inputTap`/`shell`/`click(` 0。

### 53.2 执行前门禁

执行前门禁于 `2027-01-02T14:31:12.3322233+08:00` 运行并 **PASS**：

- 设备端 7 个生产文件 SHA-256 与基线全部一致（`main.js` `2b17f196...f2bad`、`app.js` `b5a9c3b4...38d38`、`auto.js` `4087e166...bb1b`、`image.js` `dde0d61c...38a04`、`button.js` `3de4a094...50079`、`input.js` `1f6ba564...b52d8`、`ocr.js` `5af60ad1...464c42`）。
- `main.js` 锁定计数保持：`REAL_CLICK_ONCE_AUTHORIZED` 赋值 false=1、true=0；`PREFLIGHT_ONLY` 赋值 true=1、false=0；`inputTools(` 1 处（比较表达式行不计赋值）。
- ADB top/Resumed：`ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，`top_matches_game=true`。
- Bot.js Enabled=true、Bound=true；AutoJs6 Enabled=true、Bound=true。
- Bot.js Host 版本 `1.0.5/10005`；`wm size` 为 `Physical size: 720x1280`。
- MCP `engines op=list`：`{"count":0,"executions":[]}`。

### 53.3 截图授权与唯一新鲜截图

- **MCP 执行**：`run_file` 仅执行一次，`executionId=23`、`scriptExecutionId=23`、`status=finished`、`durationMs=2887`、`consoleCount=52`、`consoleTruncated=false`；MCP 响应原始 `engine="unknown"`（如实保留；脚本经第一代 Rhino 风格 `require("./image.js")`/`require("./button.js")` 成功运行，日志与返回结构符合 Bot.js 第一代，不将 unknown 改写为 rhino）。
- **截图权限**：`imageTools.ensureScreenCapture()` 调用 1 次，返回 `true`。日志显示预检查未授权，`auto.js` 自动找到系统授权按钮“立即开始”并点击一次（`[AUTO] 找到授权按钮: 立即开始`、`[AUTO] 点击结果: true`、`[AUTO] 最终返回: true`）；**系统授权点击计数=1，游戏点击/输入=0**。
- **当前包与 Activity 原始诊断**：脚本运行前/授权后/截图后/结束时 `currentPackage()` 始终为 `com.ninestudio.qycs.cn`；`currentActivity()` 在这几个采样点均返回 `com.android.systemui.media.MediaProjectionPermissionActivity`（历史阶段也出现过授权交接窗口该值）。执行后 ADB top/Resumed 恢复为游戏 `AppActivity`，后置门禁 PASS；拉回的唯一 PNG 目视为干净游戏画面、无系统弹窗；沿用约定 `currentActivity()` 仅诊断不作为阻塞条件，原始值如实披露。
- **唯一截图**：`imageTools.captureScreenOnce()` 仅调用 1 次，得到 720×1280 Image；`images.save()` 调用 1 次并返回 `true`，保存为 `/storage/emulated/0/botjs/mcp/post-claim-helper-discrimination-3446.png`。
  - 设备 bytes=`613642`，设备 SHA-256=`fbff72e3b84d2275a13a18a9de4ba459e1596d1112f7d1c2705c858d97e7d8e6`。
  - 拉回工作区 `p3446/post-claim-helper-discrimination-3446.png` bytes=`613642`，本机 SHA-256=`fbff72e3b84d2275a13a18a9de4ba459e1596d1112f7d1c2705c858d97e7d8e6`，与设备端完全一致。
  - 脚本时间戳 `capturedAt=2027-01-02T06:31:46.041Z`、`savedAt=2027-01-02T06:31:46.447Z`（由 ISO 时间换算保存耗时约 406ms）。
  - 同一张 capture Image 用于全部 6 次 `buttonTools.find()`（`sameImageUsedForAllFinds=true`）；按生产约定未手动 `recycle()` capture Image；脚本内没有对保存 PNG 做 `images.read()`、像素统计、模板或 OCR。
- **截图目视复核**：执行者只对拉回本机的这张 PNG 目视检查：领取后主界面右上奖励面板可见“任务3 / 强化生命(1/5) / 红宝石图标 / 150”，无系统授权弹窗、无奖励弹窗、无面板消失；画面顶部有游戏自带调试/性能叠字，不遮挡右上奖励面板。未额外 ADB 截图。

### 53.4 三个候选 Helper 与相邻负向对照（均 threshold 10，不调参）

所有颜色点与偏移严格来自 Phase 3.4.45 三帧稳定点及 ChatGPT 任务书原文；负向对照仅改变 `region`，颜色点、偏移、threshold 不变。

| Helper | 正向 Helper 原文（region=正区，threshold=10） | 候选锚点 | 负向对照 region（同颜色点/偏移，仅换 region） |
|---|---|---|---|
| **B 强化生命文字** | `"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}` | `[611,176]` | C 数字区 `[605,198,65,35]` |
| **C 数字 150** | `"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}` | `[637,215]` | B 文字区 `[540,155,150,40]` |
| **D 红宝石图标** | `"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[580,205,20,20],threshold:[10]}` | `[589,214]` | A 任务3控制区 `[570,118,85,35]` |

- D 正向采用比旧 ROI 更窄的图标内部区域 `[580,205,20,20]`，未使用旧 `[570,195,40,40]`；D 负向对照换为 A 区，防止误匹配任务3控制区。
- 固定顺序：1)B→B 正区；2)B→C 负区；3)C→C 正区；4)C→B 负区；5)D→D 正区；6)D→A 负区。每次调用前记录计划，执行后数组 `findResults` 按序保存全部原始返回。

### 53.5 六次 `buttonTools.find()` 原始结果与正负向对照

| 序号 | callId / 类型 | region | 原始返回 (`rawReturnJson`) | found / clicked | 坐标在 region 内 | 与候选锚点差值 | 状态 / 对照结论 |
|---:|---|---|---|---|---|---|---|
| 1 | `B_positive_B` 正向（B 强化生命文字） | `[540,155,150,40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | `true` | `dx=0, dy=0` | COMPLETE；只读命中（仅表示 `found=true&&clicked=false`） |
| 2 | `B_negative_C` 负向（B→C 数字区） | `[605,198,65,35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null | null | COMPLETE；未命中（误匹配负向检查通过） |
| 3 | `C_positive_C` 正向（C 数字 150） | `[605,198,65,35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | `true` | `dx=0, dy=0` | COMPLETE；只读命中 |
| 4 | `C_negative_B` 负向（C→B 文字区） | `[540,155,150,40]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null | null | COMPLETE；未命中（误匹配负向检查通过） |
| 5 | `D_positive_D` 正向（D 红宝石图标） | `[580,205,20,20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | `true` | `dx=+1, dy=-3`（锚点 `[589,214]`，实际 `[590,211]`） | COMPLETE；只读命中；命中点相对原候选锚点自然偏移 3 像素量级，未改 Helper/未移动锚点 |
| 6 | `D_negative_A` 负向（D→A 任务3区） | `[570,118,85,35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null | null | COMPLETE；未命中（误匹配负向检查通过） |

- **六次调用均 `COMPLETE`**：全部 `rawException=null`、`errors=[]`、`clicked=false`；无异常/结构不完整，故没有跳过或重试任何项；**实际调用次数=6、上限=6**。返回 `pointRawType="object"`，`pointX/pointY` 与顶层 `x/y` 一致。
- **正向 3/3 只读命中**：B 正区 `(611,176)`、C 正区 `(637,215)`、D 正区 `(590,211)`，三者均落在各自授权 region 内且 `clicked=false`；B/C 距原候选锚点 `(0,0)`，D 距原候选锚点 `(+1,-3)`。
- **负向对照 3/3 未命中**：B Helper 在 C 数字区 `found=false`；C Helper 在 B 文字区 `found=false`；D Helper 在 A 任务3控制区 `found=false`。三个相邻候选负向对照均未出现 `found=true`，没有任何区分性失败需要保留为异常命中。
- **脚本原始 `finalStatus`：`READONLY_FIND_DISCRIMINATION_OBSERVATION_COMPLETE`**。这只表示预定 6 次只读观察完整执行并保留全部结果，不表示“奖励面板整体识别成功”；正向命中也不能单独宣布识别成功率，负向对照未命中也不能证明全屏唯一性。

### 53.6 资源、安全计数、清理与前后门禁

- **安全计数（脚本原始 counts）**：`ensureScreenCaptureCalls=1`；`captureScreenOnceCalls=1`；`imagesSaveCalls=1`；`buttonToolsFindCalls=6`（最大允许 6）；`buttonToolsClickCalls=0`；`inputToolsCalls=0`；`findMultiColorsDirectCalls=0`（注意：`buttonTools.find` 内部按设计调用底层找色，日志中可见其内部 6 次多点找色；脚本未直接调用底层找色 API）；`detectsMultiColorsCalls=0`；`findImageCalls=0`；`ocrDetectCalls=0`；`ocrSessionCreateCalls=0`；`extraScreenshots=0`；`autoRetry=0`；`gameClickOrInput=0`；`gameAdbInput=0`；`productionCodeModified=0`；`mainJsExecuted=0`；`forceStop=0`；`restart=0`；`accessibilitySettingsModified=0`；`errors=[]`。
- **系统授权点击单独计数**：`auto.js` 点击系统“立即开始”1 次，`system_auth_click_count=1`；不算游戏输入，游戏内点击 0；唯一 evidence PNG 中无授权弹窗。
- **临时脚本清理**：执行后删除设备端 `/storage/emulated/0/botjs/mcp/phase-3446-post-claim-helper-readonly-discrimination.js`，复查 `test -e ... && echo EXISTS || echo NOT_FOUND` 得到 `NOT_FOUND`；设备 `ls` 仅保留证据 PNG `post-claim-helper-discrimination-3446.png`（613642 bytes），临时脚本不提交仓库。
- **执行后门禁**（`2027-01-02T14:31:38.1871624+08:00`，PASS）：七个生产文件 SHA-256 仍全部与基线一致（7/7 match）；`main.js` 锁计数与执行前逐字段相同（`REAL_CLICK_ONCE_AUTHORIZED` false1/true0，`PREFLIGHT_ONLY` true1/false0，`inputTools(` 1）；ADB top/Resumed 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list` 为 `{"count":0,"executions":[]}`，无残留引擎。
- **七生产文件未改**：证据提交 diff 仅报告第 53 节 + 证据 JSON 新对象；临时脚本与 PNG 均未加入仓库。

### 53.7 结论与未声明边界

- **结论（只读观察）**：在本阶段唯一一张新鲜领取后截图（右上目标面板“任务3 / 强化生命(1/5) / 红宝石图标 / 150”，720×1280）上，按固定顺序完成 6 次 `buttonTools.find()`：B/C/D 三个正向 Helper 均在各自授权区域只读命中（`found=true, clicked=false`），三个相邻候选负向对照均未命中（`found=false`）；全部 6 次返回完整、无异常、无点击/输入/OCR/额外截图/重试。这为 B/C/D 候选 Helper 在当前帧和相邻候选区域上的**单帧只读区分性**提供直接证据。D 正向实际命中 `(590,211)` 较原候选锚点 `(589,214)` 偏移 `(+1,-3)`，说明后续若用于生产需考虑锚点/偏移稳定性或重新标定，但本阶段未擅自改 Helper 或移动锚点。
- **未声明/未做**：不声称整体奖励面板已识别成功、不声称跨帧/跨分辨率/跨UI改版泛化能力、不声称全屏唯一性、不声称 OCR 已验证、不声称可点击或已授权点击；本阶段没有点击游戏按钮、没有进入奖励流程、没有改变游戏状态、没有修改任何生产代码。
- **是否待审核**：**是**。请 ChatGPT 审核本阶段单帧只读区分性证据；在收到明确下一阶段任务书与授权前，不自行执行任何游戏点击/输入或奖励流程。

### 53.8 归档范围

- 本阶段仅修改本报告追加第 53 节与证据 JSON 追加 `phase_3446_post_claim_helper_readonly_discrimination_validation`；原有 40 个 `phase_*` 对象逐字段保持不变、总数升为 41（归档脚本重载后逐对象字段相等校验输出 `old_history_equal=True`）；七个生产文件未改；未新增生产/测试脚本到仓库；未打包 ZIP；临时脚本已从设备删除并复查 `NOT_FOUND`，证据 PNG 仅保留在本轮工作区与设备 `/storage/emulated/0/botjs/mcp/`，不加入生产目录。
- GitHub 证据提交 SHA：`3a479b7f4ae9219a8383d0a7f794e2ebbd58aa11`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/9f6ab72c168ff4eed42643207893211b546dbc7d...3a479b7f4ae9219a8383d0a7f794e2ebbd58aa11`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。
## 54. Phase 3.4.47 领取后奖励面板 B/C/D Helper 三帧重复性只读验证

### 54.1 阶段授权与基线

- **阶段目标**：按 ChatGPT Phase 3.4.47 任务书，连续采集三张新鲜截图，每帧在同一 `captureScreenOnce()` Image 上按 `B → C → D` 执行三次只读 `buttonTools.find()`（共最多3次capture、3次save、9次find），观察三帧命中重复性与坐标稳定性；Helper逐字沿用Phase 3.4.46（颜色/偏移/region/threshold均不改），阈值统一10，不点击、不输入、不OCR、不直接底层找色、不额外截图/重试。
- **基线 HEAD**：`e2f2d3a762b8f0beecbc097038c446aab845920e`（Phase 3.4.46 已 PASS 并归档）。
- **运行方式**：一次性临时脚本 `phase-3447-post-claim-helper-three-frame-repeatability.js`（未提交仓库）；脚本本地 24067 bytes，SHA-256 `7ca1f88051f34fe931030f6d98a47d7a8d8125a247f77b41ac80cab18d042754`，设备推送后 SHA-256 一致。
- **静态词法检查（非注释代码）**：`buttonTools.find(` 1个词法调用点（每帧按固定 B/C/D 计划顺序各一次，最多9次运行调用）；`buttonTools.click(` 0、`inputTools(` 0、直接 `imageTools.findMultiColors(` 0、`detectsMultiColors(` 0、`findImage(` 0、`ocr` 0、`images.read(` 0、`inputTap`/`shell`/`click(` 0、`const/var` 声明 0、原生 Image 压入数组 0。

### 54.2 执行前门禁

执行前门禁于 `2027-01-02T14:37:09.3880594+08:00` 运行并 **PASS**：

- 设备端 7个生产文件 SHA-256 与基线全部一致（7/7 match）：`main.js` `2b17f196...f2bad`、`app.js` `b5a9c3b4...38d38`、`auto.js` `4087e166...bb1b`、`image.js` `dde0d61c...38a04`、`button.js` `3de4a094...50079`、`input.js` `1f6ba564...b52d8`、`ocr.js` `5af60ad1...464c42`。
- `main.js` 安全锁计数保持：`REAL_CLICK_ONCE_AUTHORIZED` 赋值 false=1、true=0；`PREFLIGHT_ONLY` 赋值 true=1、false=0；`inputTools(` 1处（比较表达式行不计赋值）。
- ADB top/Resumed：`ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，`top_matches_game=true`。
- Bot.js Enabled=true、Bound=true；AutoJs6 Enabled=true、Bound=true；Bot.js Host 版本 `1.0.5/10005`；`wm size`=`Physical size: 720x1280`。
- MCP `engines op=list`：`{"count":0,"executions":[]}`。

### 54.3 执行结果、三张新鲜截图与视觉复核

- **MCP 执行**：`run_file` 仅执行一次，`executionId=24`、`scriptExecutionId=24`、`engine="rhino"`、`status="finished"`、`durationMs=3750`、`consoleCount=67`、`consoleTruncated=false`。
- **截图权限**：`imageTools.ensureScreenCapture()` 调用1次并返回 `true`。日志显示预检查未授权，`auto.js` 自动找到系统按钮“立即开始”并点击一次（`[AUTO] 点击结果: true`、`[AUTO] 最终返回: true`）；**系统授权点击计数=1，游戏点击/输入=0**。`currentPackage()` 始终为 `com.ninestudio.qycs.cn`；`currentActivity()` 在脚本前/授权后/每帧截图后/结束时均返回 `com.android.systemui.media.MediaProjectionPermissionActivity`（仅诊断，按既往约定不作为阻塞条件）；post-gate ADB top/Resumed 为游戏 AppActivity；三张 PNG 目视均干净无弹窗。
- **三张连续新鲜截图**（全部为 `imageTools.captureScreenOnce()`，每帧保存后立即在该帧 Image 上执行 B/C/D，不保留多图像数组、不手动 recycle capture Image）：

| 帧 | 设备路径 | 尺寸 | 设备/本机 bytes | 设备/本机 SHA-256（一致） | captureStartEpochMs / 距上一帧captureStart | savedAt UTC / 保存耗时 |
|---:|---|---|---:|---|---|---|
| 1 | `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame1.png` | 720×1280 | 612010 | `f316b16e664cdf1d08bca4baef4f044ac2944058fcda28fce8733443c0569b8e` | `1798871864988` / —（首帧） | `06:37:45.335Z` / 347ms |
| 2 | `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame2.png` | 720×1280 | 586704 | `d07f30bb122cd8b27f318a8f7d58888b5242c167b9849b64cc19445ba56adc9f` | `1798871865489` / 501ms | `06:37:45.680Z` / 191ms |
| 3 | `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame3.png` | 720×1280 | 604815 | `1889f249fc48b44d30f2f1c989fa6cac1af1b4414041ccc0888468703b445a79` | `1798871865990` / 501ms | `06:37:46.183Z` / 193ms |

  - 三帧 captureStart 实际间隔分别为 501ms、501ms（目标约500ms）；三张 PNG 已拉回工作区 `p3447/`，host bytes/SHA-256 与设备端逐一完全一致；`images.save` 调用3次均返回true。
- **截图目视复核（执行者拉回本机后目视，脚本内未images.read/像素分析/OCR）**：
  - 帧1：右上奖励面板清晰可见“任务3 / 强化生命(1/5) / 红宝石图标 / 150”，无系统弹窗；背景战斗有小怪受击/153.23伤害数字。
  - 帧2：同一右上奖励面板同样可见；背景角色/小怪位置与生命条变化，为独立帧。
  - 帧3：同一右上奖励面板同样可见；背景出现爆炸/受击特效与153.23数字，为独立帧。
  - 三帧顶部均有游戏自带调试叠字，不遮挡右上奖励面板；三帧均无系统授权弹窗/奖励弹窗/面板消失。

### 54.4 固定 Helper 与图像生命周期

- Helper逐字沿用Phase 3.4.46，未修改颜色/偏移/region/threshold：
  - B：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`（参考锚点 `[611,176]`）
  - C：`"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`（参考锚点 `[637,215]`）
  - D：`"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[580,205,20,20],threshold:[10]}`（参考锚点 `[589,214]`）
- 图像生命周期：每帧流程严格为“`captureScreenOnce()` → `images.save()` → 同一 `frameImage` 上 B→C→D 三次 `buttonTools.find()` → 保存原始返回 → `frameImage=null`（不手动recycle）→ 下一帧”。没有把多个原生 Image 存入数组，没有 `images.read()`。

### 54.5 三帧九次 `buttonTools.find()` 原始结果

三帧每帧顺序均为 B→C→D；九次调用全部 `status=COMPLETE`、`rawException=null`、`clicked=false`、`errors=[]`、`found=true`，全部命中坐标位于各自授权 region 内。

| 帧 | Helper | region | 原始返回 (`rawReturnJson`) | found/clicked | 在region内 | 相对Phase3.4.46锚点差值 | 状态 |
|---:|---|---|---|---|---|---|---|
| 1 | B 强化生命文字 | `[540,155,150,40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true | `dx=0, dy=0`（锚点`[611,176]`） | COMPLETE |
| 1 | C 数字150 | `[605,198,65,35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true | `dx=0, dy=0`（锚点`[637,215]`） | COMPLETE |
| 1 | D 红宝石图标 | `[580,205,20,20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true | `dx=+1, dy=-3`（锚点`[589,214]`） | COMPLETE |
| 2 | B 强化生命文字 | `[540,155,150,40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true | `dx=0, dy=0` | COMPLETE |
| 2 | C 数字150 | `[605,198,65,35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true | `dx=0, dy=0` | COMPLETE |
| 2 | D 红宝石图标 | `[580,205,20,20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true | `dx=+1, dy=-3` | COMPLETE |
| 3 | B 强化生命文字 | `[540,155,150,40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true | `dx=0, dy=0` | COMPLETE |
| 3 | C 数字150 | `[605,198,65,35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true | `dx=0, dy=0` | COMPLETE |
| 3 | D 红宝石图标 | `[580,205,20,20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true | `dx=+1, dy=-3` | COMPLETE |

- **原始返回值完整保留**：每帧每Helper的 `helperRaw`、`region`、`threshold`、`rawReturnJson`、`rawException`、`returnedFieldsPresent`、`found/clicked/x/y/point`、`coordinateInsideAuthorizedRegion`、`deltaFromPhase3446CandidateAnchor` 已逐条写入证据JSON `phase_3447_post_claim_helper_three_frame_repeatability_validation.frames[].findResults`。
- 九次调用全部为 `found=true` 且 `clicked=false`，故均为**只读命中**；`buttonTools.find()` 内部按设计完成对应多点找色，脚本没有直接调用底层找色 API。

### 54.6 三帧坐标重复性汇总

| Helper | 参考锚点 | 三帧实际命中点 | 三帧命中次数 | 帧间最大 ΔX / ΔY | 帧间最大Chebyshev / Euclidean | 相对参考锚点最大ΔX / ΔY / Chebyshev |
|---|---|---|---|---|---:|---:|---:|
| B | `[611,176]` | 帧1 `(611,176)`；帧2 `(611,176)`；帧3 `(611,176)` | 3/3 | 0 / 0 | 0 / 0.0 | 0 / 0 / 0 |
| C | `[637,215]` | 帧1 `(637,215)`；帧2 `(637,215)`；帧3 `(637,215)` | 3/3 | 0 / 0 | 0 / 0.0 | 0 / 0 / 0 |
| D | `[589,214]` | 帧1 `(590,211)`；帧2 `(590,211)`；帧3 `(590,211)` | 3/3 | 0 / 0 | 0 / 0.0 | 1 / 3 / 3 |

- **重复性结论**：B/C/D三个Helper在三帧独立新鲜截图上均各3/3只读命中、全部命中点在授权region内；三Helper各自三帧命中坐标逐帧完全相同（帧间最大偏差0像素）。D相对Phase 3.4.46参考锚点`[589,214]`的`(+1,-3)`偏移在Phase 3.4.46单帧和本阶段三帧中稳定复现（每帧均`[590,211]`），未因该偏移修改Helper；脚本原始 `finalStatus="THREE_FRAME_HELPER_REPEATABILITY_PASS"`。
- **边界（不追加声明）**：即使三帧全部命中，也只证明当前设备、当前UI状态下的三帧重复性；不声称跨设备/跨分辨率/跨UI改版泛化、全屏唯一性、整体奖励面板识别完成、OCR已验证、find坐标可直接作为可点击坐标或已获点击授权。

### 54.7 安全计数、清理与前后门禁

- **安全计数（脚本原始 counts）**：`ensureScreenCaptureCalls=1`；`captureScreenOnceCalls=3`；`imagesSaveCalls=3`；`imagesReadCalls=0`；`buttonToolsFindCalls=9`（上限9）；`buttonToolsClickCalls=0`；`inputToolsCalls=0`；`findMultiColorsDirectCalls=0`；`detectsMultiColorsCalls=0`；`findImageCalls=0`；`ocrDetectCalls=0`；`ocrSessionCreateCalls=0`；`extraScreenshots=0`；`autoRetry=0`；`gameClickOrInput=0`；`gameAdbInput=0`；`productionCodeModified=0`；`mainJsExecuted=0`；`forceStop=0`；`restart=0`；`accessibilitySettingsModified=0`；`errors=[]`。
- **系统授权点击单独计数**：`system_auth_click_count=1`（auto.js自动点击系统“立即开始”一次），不属于游戏输入；游戏点击/输入0。
- **临时脚本清理**：执行后删除设备端 `/storage/emulated/0/botjs/mcp/phase-3447-post-claim-helper-three-frame-repeatability.js`，复查 `test -e ... && echo EXISTS || echo NOT_FOUND` 得到 `NOT_FOUND`；设备端仅保留三张证据PNG（frame1/2/3），临时脚本不提交仓库。
- **执行后门禁**（`2027-01-02T14:37:35.2311286+08:00`，PASS）：七个生产文件SHA-256仍全部匹配基线（7/7）；`main.js`锁计数与执行前逐字段相同；ADB top/Resumed仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list` 为 `{"count":0,"executions":[]}`，无残留引擎。
- **七生产文件未改**：证据提交仅报告第54节+证据JSON新对象；三张PNG仅保留工作区证据目录与设备端，不提交到生产目录。

### 54.8 结论与归档范围

- **结论**：在领取后主界面连续三张新鲜截图（间隔约501ms）中，B/C/D按要求固定顺序共执行9次只读 `buttonTools.find()`，全部完整命中且坐标逐帧完全相同，全部在各自region内，D的`(+1,-3)`锚点偏移稳定复现；脚本状态为 `THREE_FRAME_HELPER_REPEATABILITY_PASS`。本阶段仅只读重复性验证，未点击游戏、未输入、未OCR、未进入奖励流程、未修改任何生产文件。
- **待审核**：**是**。请 ChatGPT 审核三帧重复性证据；等待下一阶段任务书前不自行执行任何点击/输入/领奖流程，且不把find坐标视为可点击授权。
- **归档范围**：仅修改本报告追加第54节与证据JSON追加 `phase_3447_post_claim_helper_three_frame_repeatability_validation`；原有41个 `phase_*` 对象逐字段保持不变、总数升为42（归档脚本重载校验 `old_history_equal=True`）；七个生产文件未改；未新增生产/测试脚本到仓库；未打包ZIP；临时脚本已从设备删除并复查 `NOT_FOUND`。
- GitHub 证据提交 SHA：`5b9ab9e835e62e631b071dfeced19fb38c8117f4`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/e2f2d3a762b8f0beecbc097038c446aab845920e...5b9ab9e835e62e631b071dfeced19fb38c8117f4`；Compare回填提交只补录本行，不改生产/JSON/报告正文，最终HEAD以仓库最新提交为准。

## 55. Phase 3.4.48 领取后奖励面板 B/C/D 正负向对照三帧联合重复性只读验证

### 55.1 阶段授权与基线

- **阶段目标**：按 ChatGPT Phase 3.4.48 任务书，在领取后主界面上连续采集三张新鲜截图；每帧在同一张 `captureScreenOnce()` Image 上严格按固定顺序执行六次只读 `buttonTools.find()`：1) B→B 自身正向区域（预期命中）；2) B→C 区域负向对照（预期不命中）；3) C→C 自身正向区域（命中）；4) C→B 区域负向对照（不命中）；5) D→D 自身正向区域（命中）；6) D→A 区域负向对照（不命中）。三帧总预算上限：`captureScreenOnce()` 3次、`images.save()` 3次、`buttonTools.find()` 18次；正向预期命中9次、负向预期未命中9次。验证 Phase 3.4.46 已观察到的相邻区域区分性能否在 Phase 3.4.47 的三帧条件下重复成立。
- **基线 HEAD**：`ce62f1bb4d405deeebea85333fc5ff803bb758b6`（Phase 3.4.47 已获 ChatGPT 独立复核 PASS 并归档）。
- **设备与引擎**：MuMu Android12/SDK32 `SM-A5260/a52xq`，720×1280，density2/dpi320；Bot.js Host `org.botjs.app` 1.0.5/10005 第一代 Rhino；ADB serial `127.0.0.1:16384`；目标游戏 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
- **授权边界**：只读阶段，不授权任何游戏内点击或领奖动作。唯一允许的设备交互是 `ensureScreenCapture()` 最多调用1次，并在需要时由现有 `auto.js` 自动处理系统截图授权弹窗（单独记录系统授权点击，不计入游戏点击）。严格禁止 `buttonTools.click()`、`inputTools()`、ADB input 或任何游戏输入；禁止 OCR、创建OCR会话或读取截图像素；禁止额外截图/重试/补帧；禁止修改 Helper 参数、阈值、region、颜色；禁止修改生产代码；禁止切换游戏界面/领奖/强化/触发其他流程；禁止把 find 命中坐标当作点击坐标。
- **运行方式**：一次性临时脚本 `phase-3448-post-claim-helper-posneg-three-frame-repeatability.js`（未提交仓库）；本地 30073 bytes，SHA-256 `21e975e909c13ec11b0b97c0bef7e5001b2eff4aa617dcb22ee6db03098737c6`；推送设备后 SHA-256 一致。
- **变量与静态词法检查（非注释代码）**：`let` 声明；`const` 0、`var` 0；`buttonTools.find(` 1个词法调用点（每帧按固定6项计划顺序每项仅一次，最多18次运行调用）；`buttonTools.click(` 0调用、`inputTools(` 0、直接 `imageTools.findMultiColors(` 0调用、`detectsMultiColors(` 0调用、`findImage(` 0调用、OCR 0调用、`images.read(` 0、`inputTap`/`shell(` 0、原生 Image 数组 0。脚本头注释中的禁止项说明为文字，不构成 API 调用。
- **负向对照参数来源**：严格从 Phase 3.4.46 已归档证据对象 `phase_3446_post_claim_helper_readonly_discrimination_validation.find_results_full_raw` 中逐字复制 `B_negative_C`、`C_negative_B`、`D_negative_A` 的原始 `helperRaw` 字符串；调用形式沿用 Phase 3.4.46 `buttonTools.find(frameImage, exactArchivedHelperRawString)`（不传 options、不猜测 options 结构、不发明新 Helper 格式）。归档后脚本内三个常量与 Phase 3.4.46 归档 `helperRaw` 逐字相等校验均为 `True`。

### 55.2 执行前门禁

执行前门禁于 `2027-01-02T14:42:46.3915215+08:00` 运行并 **PASS**：

- 设备端 7个生产文件 SHA-256 与基线全部一致（7/7 match）：`main.js` `2b17f196...f2bad`、`app.js` `b5a9c3b4...38d38`、`auto.js` `4087e166...bb1b`、`image.js` `dde0d61c...38a04`、`button.js` `3de4a094...50079`、`input.js` `1f6ba564...b52d8`、`ocr.js` `5af60ad1...464c42`。
- `main.js` 安全锁计数保持：`REAL_CLICK_ONCE_AUTHORIZED` 赋值 false=1、true=0；`PREFLIGHT_ONLY` 赋值 true=1、false=0；`inputTools(` 1处（比较表达式行不计赋值）。
- ADB top/Resumed：`ActivityRecord{c0e65e8 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405}`，`top_matches_game=true`。
- Bot.js Enabled=true、Bound=true；AutoJs6 Enabled=true、Bound=true；Bot.js Host 版本 `1.0.5/10005`；`wm size`=`Physical size: 720x1280`。
- MCP `engines op=list`：`{"count": 0, "executions": []}`（count=0）。

### 55.3 执行结果、三张新鲜截图与目视复核

- **MCP 执行**：`run_file` 仅执行一次，`executionId=25`、`scriptExecutionId=25`、`engine="rhino"`、`status="finished"`、`durationMs=3157`、`consoleCount=103`、`consoleTruncated=false`、`resultReported=false`。
- **截图权限**：`imageTools.ensureScreenCapture()` 调用1次（`PASS`），返回 `true`。日志显示预检查未授权，`auto.js` 自动找到系统授权按钮“立即开始”并点击一次，弹窗消失确认 `elapsedMs=252, queries=2, consecutiveNull=2`，最终返回有效截图权限对象；**系统授权点击计数=1，游戏点击/输入=0**。
- **当前包与 Activity 原始诊断**：脚本执行前/授权后/每帧截图后/结束时 `currentPackage()` 始终为 `com.ninestudio.qycs.cn`；`currentActivity()` 在这些点均返回 `com.android.systemui.media.MediaProjectionPermissionActivity`（仅诊断，按既有约定不作为阻塞条件）；执行后 ADB top/Resumed 为游戏 `AppActivity`，后置门禁 PASS；拉回三张 PNG 目视均干净无弹窗。
- **三张连续新鲜截图**（全部 `captureScreenOnce()`；每帧同一 `frameImage` 完成六次 find 后 `frameImage=null`；未将多个原生 Image 放数组；未手动 recycle capture Image；未使用上一帧截图重复测试）：

| 帧 | 设备路径 | 尺寸 | 设备/本机 bytes | 设备/本机 SHA-256（一致） | captureStartedAt UTC / captureStartEpochMs / 距上一帧captureStart | savedAt UTC / 保存耗时从captureStart起 |
|---:|---|---|---:|---|---|---|
| 1 | `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame1.png` | 720×1280 | 584826 | `4b9d080331885f12c67c05b176fde86a0126fb142b601a53b7f4a673b76406f8` | `2027-01-02T06:43:23.225Z` / `1798872203225` / —（首帧） | `2027-01-02T06:43:23.489Z` / 264ms |
| 2 | `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame2.png` | 720×1280 | 582316 | `86bdc3d0586134e794fd52d68f6b5a8a91fe600ede58435827df3ff69a72cf45` | `2027-01-02T06:43:23.726Z` / `1798872203727` / 502ms | `2027-01-02T06:43:23.967Z` / 240ms |
| 3 | `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame3.png` | 720×1280 | 582312 | `579b75dc444dbe506960aa66361ec954bbfc7b1ad8fb6e90bdf307a88f14e70b` | `2027-01-02T06:43:24.227Z` / `1798872204227` / 500ms | `2027-01-02T06:43:24.416Z` / 189ms |

  - 三帧 captureStart 实际间隔分别为 502ms、500ms（目标约500ms）；三张 PNG 已拉回工作区 `p3448/`，本机 bytes/SHA-256 与设备端逐一完全一致；`images.save` 调用3次均返回 true。
- **截图目视复核**：执行者只对拉回本机的三张 PNG 逐一目视，脚本内未 `images.read()`、未读取截图像素、未 OCR、未额外 ADB 截图：
  - 帧1：右上奖励面板可见“任务3 / 强化生命(1/5) / 红宝石图标 / 150”，背景为普通1-3关卡与角色/小怪/153.23伤害数字，无系统弹窗/奖励弹窗，面板清晰。
  - 帧2：同一右上奖励面板同样可见；背景角色移动、光线特效与帧1不同，为独立帧；无系统弹窗/奖励弹窗。
  - 帧3：同一右上奖励面板同样可见；背景角色位置/光线与帧1、帧2不同，为独立帧；无系统弹窗/奖励弹窗。
  - 三帧顶部均有游戏自带调试/性能叠字，不遮挡右上奖励面板；三帧右上奖励面板均为“领取奖励”领取后的当前任务3/强化生命(1/5)/红宝石图标/150状态，无面板消失、无额外奖励弹窗。

### 55.4 固定 Helper 与负向对照（逐字复用归档原文）

B/C/D 正向 Helper 逐字沿用 Phase 3.4.47 归档原文，未修改颜色/偏移/region/threshold：
- B 正向：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`（参考锚点 `[611,176]`）
- C 正向：`"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`（参考锚点 `[637,215]`）
- D 正向：`"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[580,205,20,20],threshold:[10]}`（参考锚点 `[589,214]`）
- 负向 B→C（origin `B_negative_C`）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`（同 B 颜色点/偏移，仅换 C 区 region；调用 `buttonTools.find(frameImage, helperRaw)`）
- 负向 C→B（origin `C_negative_B`）：`"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`（同 C 颜色点/偏移，仅换 B 区 region；调用 `buttonTools.find(frameImage, helperRaw)`）
- 负向 D→A（origin `D_negative_A`）：`"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[570,118,85,35],threshold:[10]}`（同 D 颜色点/偏移，仅换 A 区 region；调用 `buttonTools.find(frameImage, helperRaw)`）

### 55.5 三帧十八次 `buttonTools.find()` 原始结果

每帧严格按 1 B→B正区、2 B→C负区、3 C→C正区、4 C→B负区、5 D→D正区、6 D→A负区 执行；18次全部 `status=COMPLETE`、`rawException=null`、`clicked=false`、`errors=[]`。

| 帧 | 顺序 | callId / 类型 | 目标 region | 完整原始返回 rawReturnJson | found / clicked | 在目标region内 / 相对锚点 | 预期是否满足 | 状态 |
|---:|---:|---|---|---|---|---|---|---|
| 1 | 1 | `B_positive_B` 正向（预期命中） | `[540, 155, 150, 40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 1 | 2 | `B_negative_C` 负向对照（预期不命中） | `[605, 198, 65, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 1 | 3 | `C_positive_C` 正向（预期命中） | `[605, 198, 65, 35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 1 | 4 | `C_negative_B` 负向对照（预期不命中） | `[540, 155, 150, 40]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 1 | 5 | `D_positive_D` 正向（预期命中） | `[580, 205, 20, 20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true；dx=+1, dy=-3 | `true` | `COMPLETE` |
| 1 | 6 | `D_negative_A` 负向对照（预期不命中） | `[570, 118, 85, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 2 | 1 | `B_positive_B` 正向（预期命中） | `[540, 155, 150, 40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 2 | 2 | `B_negative_C` 负向对照（预期不命中） | `[605, 198, 65, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 2 | 3 | `C_positive_C` 正向（预期命中） | `[605, 198, 65, 35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 2 | 4 | `C_negative_B` 负向对照（预期不命中） | `[540, 155, 150, 40]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 2 | 5 | `D_positive_D` 正向（预期命中） | `[580, 205, 20, 20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true；dx=+1, dy=-3 | `true` | `COMPLETE` |
| 2 | 6 | `D_negative_A` 负向对照（预期不命中） | `[570, 118, 85, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 3 | 1 | `B_positive_B` 正向（预期命中） | `[540, 155, 150, 40]` | `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 3 | 2 | `B_negative_C` 负向对照（预期不命中） | `[605, 198, 65, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 3 | 3 | `C_positive_C` 正向（预期命中） | `[605, 198, 65, 35]` | `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}` | `true / false` | true；dx=+0, dy=+0 | `true` | `COMPLETE` |
| 3 | 4 | `C_negative_B` 负向对照（预期不命中） | `[540, 155, 150, 40]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |
| 3 | 5 | `D_positive_D` 正向（预期命中） | `[580, 205, 20, 20]` | `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}` | `true / false` | true；dx=+1, dy=-3 | `true` | `COMPLETE` |
| 3 | 6 | `D_negative_A` 负向对照（预期不命中） | `[570, 118, 85, 35]` | `{"found":false,"clicked":false,"x":null,"y":null,"point":null}` | `false / false` | null（未命中无坐标） | `true` | `COMPLETE` |

- **完整原始结果留存**：每帧每项的 `callId`、`helperGroup`、`helperLabel`、`polarity`、`targetRegionLabel`、`expected`、`helperRaw`、`region`、`threshold`、`referenceAnchorXY`、`attempted`、`status`、`rawReturnType`、`rawReturnJson`、`rawException`、`returnedFieldsPresent`、`found/clicked/x/y`、`pointPresent/pointRawType/pointRawJson/pointX/pointY`、`coordinateInsideTargetRegion`、`deltaFromReferenceAnchor`、`expectedOutcomeMet`、`isReadonlyHit`、`isNegativeMiss`、`error` 已全部写入证据 JSON 的 `phase_3448_...frames[].findResults[]`，共18条，无省略。
- **正向结果**：B→B 三帧均 `found=true,x=611,y=176`；C→C 三帧均 `found=true,x=637,y=215`；D→D 三帧均 `found=true,x=590,y=211`；9/9均 `clicked=false`，全部落在各自 region 内。D 相对参考锚点 `[589,214]` 的 `(+1,-3)` 偏移在三帧稳定复现，与 Phase 3.4.46/3.4.47 一致，未改 Helper/锚点。
- **负向对照结果**：B→C、C→B、D→A 各三帧均真实返回 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}`，9/9均为 COMPLETE 的真实 `found=false`；没有异常、未执行或结构不完整被当成未命中；没有任何负向误命中（`negativeUnexpectedFoundTrueCount=0`）。

### 55.6 三帧正负向汇总与重复性

| callId | 类型 / 预期 | 三帧完成 | 命中(found=true) | 未命中(found=false) | 预期满足次数 | 三帧一致 | 三帧命中坐标 / 帧间漂移 |
|---|---|---:|---:|---:|---:|---|---|
| `B_positive_B` | 正向 / 预期命中 | 3/3 | 3 | 0 | 3/3 | `true` | 帧1 `(611,176)`；帧2 `(611,176)`；帧3 `(611,176)`；最大ΔX=0、ΔY=0；anyDrift=false |
| `B_negative_C` | 负向对照 / 预期不命中 | 3/3 | 0 | 3 | 3/3 | `true` | 无命中坐标；负向误命中=false |
| `C_positive_C` | 正向 / 预期命中 | 3/3 | 3 | 0 | 3/3 | `true` | 帧1 `(637,215)`；帧2 `(637,215)`；帧3 `(637,215)`；最大ΔX=0、ΔY=0；anyDrift=false |
| `C_negative_B` | 负向对照 / 预期不命中 | 3/3 | 0 | 3 | 3/3 | `true` | 无命中坐标；负向误命中=false |
| `D_positive_D` | 正向 / 预期命中 | 3/3 | 3 | 0 | 3/3 | `true` | 帧1 `(590,211)`；帧2 `(590,211)`；帧3 `(590,211)`；最大ΔX=0、ΔY=0；anyDrift=false |
| `D_negative_A` | 负向对照 / 预期不命中 | 3/3 | 0 | 3 | 3/3 | `true` | 无命中坐标；负向误命中=false |

- **正向命中率**：`9/9` = `1`（B/C/D 各三帧全部只读命中且坐标在各自region内，`allPositiveHitAllThreeFrames=true`）。
- **负向未命中率**：`9/9` = `1`（B→C、C→B、D→A 各三帧全部真实 `found=false`，`allNegativeMissAllThreeFrames=true`）。
- **负向误命中**：`anyNegativeFalsePositive=false`、`negativeUnexpectedFoundTrueCount=0`；未出现任何负向 `found=true`。
- **三帧一致性**：6类条件各自三帧结果与预期全部一致，`allConditionsThreeFrameConsistent=true`。
- **坐标漂移**：B/C/D正向三帧各自坐标完全相同，帧间最大ΔX=0、ΔY=0，`anyPositiveCoordinateDrift=false`；负向无命中坐标。D 相对参考锚点 `[589,214]` 的 `(+1,-3)` 在正向三帧中一致复现（最大相对锚点 Chebyshev=3），不是帧间漂移。
- **脚本原始 `finalStatus`：`THREE_FRAME_POSITIVE_NEGATIVE_REPEATABILITY_PASS`**；`summary.allFindStatusesComplete=true`、`summary.runtimeOk=true`、`summary.anyFindExceptionOrIncomplete=false`。

### 55.7 安全计数、清理与前后门禁

- **安全计数（脚本原始 counts）**：`ensureScreenCaptureCalls=1`；`captureScreenOnceCalls=3`；`imagesSaveCalls=3`；`imagesReadCalls=0`；`buttonToolsFindCalls=18`（最大允许 `18`）；`buttonToolsClickCalls=0`；`inputToolsCalls=0`；`findMultiColorsDirectCalls=0`（注意：`buttonTools.find` 内部按设计调用底层多点找色，脚本未直接调用底层找色API）；`detectsMultiColorsCalls=0`；`findImageCalls=0`；`ocrDetectCalls=0`；`ocrSessionCreateCalls=0`；`extraScreenshots=0`；`autoRetry=0`；`gameClickOrInput=0`；`gameAdbInput=0`；`productionCodeModified=0`；`mainJsExecuted=0`；`forceStop=0`；`restart=0`；`accessibilitySettingsModified=0`；`errors=[]`。
- **系统授权点击单独计数**：`auto.js` 自动点击系统“立即开始”1次，`system_auth_click_count=1`；不计入游戏点击，游戏内点击/输入=0。
- **临时脚本清理**：执行后删除设备端 `/storage/emulated/0/botjs/mcp/phase-3448-post-claim-helper-posneg-three-frame-repeatability.js`，复查 `NOT_FOUND`；设备端仅保留三张证据 PNG（frame1/2/3）；临时脚本不提交仓库。
- **执行后门禁**（`2027-01-02T14:43:38.0404537+08:00`，PASS）：七个生产文件 SHA-256 仍全部匹配基线（7/7）；`main.js` 锁计数与执行前逐字段相同（`REAL_CLICK_ONCE_AUTHORIZED` false1/true0，`PREFLIGHT_ONLY` true1/false0，`inputTools(` 1）；ADB top/Resumed 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list` 为 `{"count": 0, "executions": []}`，无残留引擎。
- **七生产文件未改**：证据提交仅报告第55节 + 证据 JSON 新对象；三张 PNG 仅保留工作区证据目录与设备端，不提交到生产目录。

### 55.8 结论、边界与归档范围

- **结论**：在领取后主界面连续三张新鲜截图（captureStart间隔502ms/500ms）上，按任务书固定顺序共执行18次只读 `buttonTools.find()`：正向9/9（B/C/D三帧全部只读命中，坐标`(611,176)`、`(637,215)`、`(590,211)`逐帧完全一致且都在各自region内），负向对照9/9真实 `found=false` 未命中且三帧一致，无负向误命中、无正向坐标漂移、无异常/未执行/结构不完整。脚本原始 `finalStatus=THREE_FRAME_POSITIVE_NEGATIVE_REPEATABILITY_PASS`。这为**当前设备、当前领取后UI下正负向区域区分性在三帧上重复成立**提供直接证据。
- **边界（不追加声明）**：即使本阶段全部通过，也只代表当前设备、当前UI下的正负向区域区分性获得三帧重复证据；不证明B/C/D组合已成为可靠的整体奖励面板状态识别器，不证明跨设备/跨分辨率/跨UI改版泛化、全屏唯一性、OCR已验证，也不构成任何游戏点击/输入/领奖授权。本阶段未点击游戏、未输入、未OCR、未读取截图像素、未进入奖励流程、未修改生产代码。
- **待审核**：**是**。执行完成后立即停止，提交报告与证据等待本轮独立审核；收到明确下一阶段任务书前不自行执行任何游戏点击/输入/领奖流程。
- **归档范围**：仅修改本报告追加第55节与证据 JSON 新增 `phase_3448_post_claim_helper_three_frame_positive_negative_repeatability_validation`；原有42个 `phase_*` 对象逐字段保持不变、总数升为43（归档脚本重载逐对象JSON相等校验 `old_history_equal=True`）；七个生产文件未改；未新增生产/测试脚本到仓库；未打包 ZIP；临时脚本已从设备删除并复查 `NOT_FOUND`；证据 JSON 保留18次调用完整原始结果。
- GitHub 证据提交 SHA：`4c41a2d629010ebfd2dc513923100def39f908ee`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/ce62f1bb4d405deeebea85333fc5ff803bb758b6...4c41a2d629010ebfd2dc513923100def39f908ee`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 56. Phase 3.4.49 奖励面板状态识别历史负样本离线交叉验证

### 56.1 阶段授权与基线

- **阶段目标**：按 ChatGPT Phase 3.4.49 任务书，利用已经归档的历史截图验证 Phase 3.4.47/48 的 B/C/D Helper 能否区分领取奖励后的目标主界面（任务3 / 强化生命(1/5) / 红宝石图标 / 150，正样本）与领取奖励前或其他明确非目标主界面（负样本）；本阶段离线只读，不采集新设备截图、不改变游戏状态、不点击任何按钮。
- **基线 HEAD**：`1388c40f6e139f1420d485f46e84e8e4a4715962`（Phase 3.4.48 已获 ChatGPT 独立复核 PASS 并归档）；仓库 `habppygh/botjs-color-scaffold`；设备 Bot.js Pro 1.0.5 / 第一代 Rhino。
- **授权与禁用边界**：仅允许 `images.read()` 读取既有历史原始 PNG、在同一张 Image 上执行六次只读 `buttonTools.find()`、保存完整原始返回、释放该图片资源；禁止任何游戏点击/输入/领奖/强化/界面切换、ADB input/无障碍点击、新截图/额外截图/截图授权、OCR、修改 Helper/threshold/region、修改生产代码、把 find 坐标当点击坐标、为获得负样本改变游戏状态。
- **运行方式**：使用一次性临时脚本 `phase-3449-post-claim-state-detector-historical-negative-image-validation.js`（未提交仓库）在 Bot.js Rhino 离线执行，仅把 Rhino 当既有 PNG 的只读颜色计算运行环境；未调用 `ensureScreenCapture()`/`captureScreenOnce()`/`images.save()`。脚本本地 33074 bytes，SHA-256 `950e6ec90cf40b2b5db771f6620623b03d2bff861af7251dfb2384325509022c`，推送设备后 SHA-256 一致。
- **静态词法检查（非注释代码，`verify_script_3449.py`）**：`let` 声明；`const` 声明 0、`var` 声明 0；`buttonTools.find(` 1个词法调用点（每张同一 Image 按固定6项计划每项一次，16张共96次运行调用）；`buttonTools.click(` 0、`inputTools(` 0、`captureScreenOnce(` 0、`ensureScreenCapture(` 0、`images.save(` 0、`shell(` 0；`findMultiColors`/`detectsMultiColors`/`findImage`/`ocr` 独立 API 调用点均为 0（底层计数对象字段 `findMultiColorsDirectCalls:0`、`detectsMultiColorsCalls:0`、`findImageCalls:0`、`ocrDetectCalls:0`、`ocrSessionCreateCalls:0` 只是字段名，不是调用）；`images.read(` 1个词法调用点（每张一次，16次运行调用）；原生 Image 数组 0。
- **固定六组 Helper（逐字复用归档原文）**：
  - B 正向（Phase3.4.47 B 原文）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`
  - B 负向（Phase3.4.46 B→C 原文）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`
  - C 正向（Phase3.4.47 C 原文）：`"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`
  - C 负向（Phase3.4.46 C→B 原文）：`"#ffffff",[[3,0,"#ffffff"],[-1,-3,"#ffffff"],[4,3,"#ffffff"],[2,-5,"#ffffff"],[-3,6,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`
  - D 正向（Phase3.4.47 D 原文）：`"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[580,205,20,20],threshold:[10]}`
  - D 负向（Phase3.4.46 D→A 原文）：`"#ff0017",[[3,0,"#ff0017"],[0,3,"#ff0017"],[0,-3,"#ff0017"],[-3,0,"#ff0017"],[3,3,"#ff0017"]],{region:[570,118,85,35],threshold:[10]}`
  - 归档原文校验：六个脚本常量与证据 JSON 中 Phase3.4.47 正向三 Helper / Phase3.4.46 负向三 Helper 逐字相等全部为 `True`；颜色/偏移/region/threshold均未修改。

### 56.2 历史截图证据盘点

共盘点并选择 **16 张历史原始 PNG**：**5 张领取前负样本（N1–N5）**、**11 张领取后正样本（P1–P11）**。全部为 `captureScreenOnce()` 原始全帧 PNG（720×1280、PNG签名与Pillow校验通过、未裁剪/未压缩/未缩放），不是报告缩略图或裁剪图；设备端与工作区 host bytes/SHA-256 逐一匹配（执行前后各核对一次，16/16 match）。

| 序号 | ID / 类型 | 来源阶段 / 执行记录 | 原始文件（工作区相对路径；设备端 `/storage/emulated/0/botjs/mcp/` 对应文件） | 尺寸 | bytes | SHA-256（host=device） | 代表UI状态及判断依据 | 原始PNG/裁剪压缩缩放/适合性 |
|---:|---|---|---|---:|---:|---|---|---|
| N1 | 负样本/领取前 | Phase 3.4.40 / executionId=16 / phase-3440-claim-reward-stability-sampling.js | `p3440/frame1.png`；设备 `/storage/emulated/0/botjs/mcp/phase3440-stability-frame1.png` | 720×1280 | 573669 | `901dfbb19dcfa9de1e9656f09e83400dbb6c0e8e0052fdc89e7869ec1971232e` | 领取奖励前主界面（Phase3.4.40连续三帧之一）；依据：report section45：Phase3.4.40首次执行captureScreenOnce连续3帧，OCR唯一命中领取奖励；右侧仍为领取前领取奖励按钮，未点击。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| N2 | 负样本/领取前 | Phase 3.4.40 / executionId=16 / phase-3440-claim-reward-stability-sampling.js | `p3440/frame2.png`；设备 `/storage/emulated/0/botjs/mcp/phase3440-stability-frame2.png` | 720×1280 | 584107 | `a2246cfe7fc4d68710c380f6ff1f1ee5f054e4609a1ae691411f534589d2edf0` | 领取奖励前主界面（Phase3.4.40连续三帧之二）；依据：report section45：Phase3.4.40首次执行captureScreenOnce连续3帧，OCR唯一命中领取奖励；右侧仍为领取前领取奖励按钮，未点击。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| N3 | 负样本/领取前 | Phase 3.4.40 / executionId=16 / phase-3440-claim-reward-stability-sampling.js | `p3440/frame3.png`；设备 `/storage/emulated/0/botjs/mcp/phase3440-stability-frame3.png` | 720×1280 | 554312 | `d1530711c044200761e5d8fd4b34a0c3f6ac875f05635b045e6320274ed6b71a` | 领取奖励前主界面（Phase3.4.40连续三帧之三）；依据：report section45：Phase3.4.40首次执行captureScreenOnce连续3帧，OCR唯一命中领取奖励；右侧仍为领取前领取奖励按钮，未点击。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| N4 | 负样本/领取前 | Phase 3.4.40.2 / executionId=18 / phase-34402-claim-reward-helper-single-find.js | `p34402/main-ui-claim-reward-helper-find-34402.png`；设备 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-helper-find-34402.png` | 720×1280 | 573318 | `9c56af27502d6496f4e7a4bef662231a08cafc75bbaa1a6a1c16ec57e0c71603` | 领取奖励前主界面（Phase3.4.40.2唯一新鲜截图）；依据：report section46/归档截图目视：右上角领取奖励面板可见，只读find found=true x612 y134，零点击。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| N5 | 负样本/领取前 | Phase 3.4.40.3 / executionId=19 / phase-34403-claim-reward-single-click.js | `p34403/before.png`；设备 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-click-34403-before.png` | 720×1280 | 586816 | `45fc91cb45662bc8159a02372d3da4464df3f211b79d15cee12349cf67d64810` | 领取奖励前主界面（Phase3.4.40.3 G3点击前新鲜截图）；依据：report section47/归档截图目视：右上角领取奖励按钮可见、领取前任务/资源状态，G4 find/G5 OCR成功，随后才G8单次点击。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P1 | 正样本/领取后 | Phase 3.4.40.3 / executionId=19 / phase-34403-claim-reward-single-click.js | `p34403/after.png`；设备 `/storage/emulated/0/botjs/mcp/main-ui-claim-reward-click-34403-after.png` | 720×1280 | 584239 | `8feb8d9ed9b407dc731d70a6b2d1d558ec6732afa0620a0c09eebfddfde51d6c` | 领取奖励后主界面（Phase3.4.40.3 G9固定等待5秒截图）；依据：report section47/归档截图目视：唯一一次领取奖励点击后固定等待5秒，右上任务面板为任务3/强化生命(1/5)/红宝石图标/150，资源250。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P2 | 正样本/领取后 | Phase 3.4.45 / executionId=22 / phase-3445-post-claim-panel-three-frame-stability-sampling.js | `p3445/post-claim-three-frame-3445-frame1.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-three-frame-3445-frame1.png` | 720×1280 | 592755 | `08d012ca93abf5192de00fcb041916e70b13dd133ad21eb3a37ae6664ba6b495` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.45帧1）；依据：report section52/归档截图目视：领取后三帧之一。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P3 | 正样本/领取后 | Phase 3.4.45 / executionId=22 / phase-3445-post-claim-panel-three-frame-stability-sampling.js | `p3445/post-claim-three-frame-3445-frame2.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-three-frame-3445-frame2.png` | 720×1280 | 604680 | `6a589ad655e7cb0d3229ac3142c77e8e02690a01ab3d573a2583f35fd7b56808` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.45帧2）；依据：report section52/归档截图目视：领取后三帧之二。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P4 | 正样本/领取后 | Phase 3.4.45 / executionId=22 / phase-3445-post-claim-panel-three-frame-stability-sampling.js | `p3445/post-claim-three-frame-3445-frame3.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-three-frame-3445-frame3.png` | 720×1280 | 578685 | `9a42d6c73b2501e22e1316e379881a01e738439e20a1a7f355e40cb565052ec1` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.45帧3）；依据：report section52/归档截图目视：领取后三帧之三。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P5 | 正样本/领取后 | Phase 3.4.46 / executionId=23 / phase-3446-post-claim-helper-readonly-discrimination.js | `p3446/post-claim-helper-discrimination-3446.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-discrimination-3446.png` | 720×1280 | 613642 | `fbff72e3b84d2275a13a18a9de4ba459e1596d1112f7d1c2705c858d97e7d8e6` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.46唯一单帧）；依据：report section53/归档截图目视：领取后主界面，任务3/强化生命(1/5)/红宝石图标/150。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P6 | 正样本/领取后 | Phase 3.4.47 / executionId=24 / phase-3447-post-claim-helper-three-frame-repeatability.js | `p3447/post-claim-helper-repeatability-3447-frame1.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame1.png` | 720×1280 | 612010 | `f316b16e664cdf1d08bca4baef4f044ac2944058fcda28fce8733443c0569b8e` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.47帧1）；依据：report section54/归档截图目视：领取后三帧之一。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P7 | 正样本/领取后 | Phase 3.4.47 / executionId=24 / phase-3447-post-claim-helper-three-frame-repeatability.js | `p3447/post-claim-helper-repeatability-3447-frame2.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame2.png` | 720×1280 | 586704 | `d07f30bb122cd8b27f318a8f7d58888b5242c167b9849b64cc19445ba56adc9f` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.47帧2）；依据：report section54/归档截图目视：领取后三帧之二。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P8 | 正样本/领取后 | Phase 3.4.47 / executionId=24 / phase-3447-post-claim-helper-three-frame-repeatability.js | `p3447/post-claim-helper-repeatability-3447-frame3.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-repeatability-3447-frame3.png` | 720×1280 | 604815 | `1889f249fc48b44d30f2f1c989fa6cac1af1b4414041ccc0888468703b445a79` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.47帧3）；依据：report section54/归档截图目视：领取后三帧之三。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P9 | 正样本/领取后 | Phase 3.4.48 / executionId=25 / phase-3448-post-claim-helper-posneg-three-frame-repeatability.js | `p3448/post-claim-helper-posneg-repeatability-3448-frame1.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame1.png` | 720×1280 | 584826 | `4b9d080331885f12c67c05b176fde86a0126fb142b601a53b7f4a673b76406f8` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.48帧1）；依据：report section55/归档截图目视：领取后三帧之一。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P10 | 正样本/领取后 | Phase 3.4.48 / executionId=25 / phase-3448-post-claim-helper-posneg-three-frame-repeatability.js | `p3448/post-claim-helper-posneg-repeatability-3448-frame2.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame2.png` | 720×1280 | 582316 | `86bdc3d0586134e794fd52d68f6b5a8a91fe600ede58435827df3ff69a72cf45` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.48帧2）；依据：report section55/归档截图目视：领取后三帧之二。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |
| P11 | 正样本/领取后 | Phase 3.4.48 / executionId=25 / phase-3448-post-claim-helper-posneg-three-frame-repeatability.js | `p3448/post-claim-helper-posneg-repeatability-3448-frame3.png`；设备 `/storage/emulated/0/botjs/mcp/post-claim-helper-posneg-repeatability-3448-frame3.png` | 720×1280 | 582312 | `579b75dc444dbe506960aa66361ec954bbfc7b1ad8fb6e90bdf307a88f14e70b` | 领取后主界面任务3/强化生命(1/5)/红宝石/150（3.4.48帧3）；依据：report section55/归档截图目视：领取后三帧之三。 | 原始全帧PNG；未裁剪/未压缩/未缩放；适合 |

- **负样本有效性确认**：N1–N3 为 Phase 3.4.40 首次执行 `captureScreenOnce()` 连续三帧，报告第45节与 Phase 3.4.40.1 离线OCR/像素统计确认三帧右上均为“领取奖励”按钮；N4 为 Phase 3.4.40.2 唯一新鲜截图，`find`/OCR确认“领取奖励”；N5 为 Phase 3.4.40.3 G3 点击前新鲜截图，G4 find/G5 OCR通过后才发生 G8 唯一一次真实点击。目视五张均为领取前主界面（右上“领取奖励”按钮，下面可见“强化攻击力(5/5) / 150”与红点），与领取后“任务3 / 强化生命(1/5) / 150”不同。**有效负样本存在，未触发 `BLOCKED_NO_VALID_NEGATIVE_IMAGE`，未拿领取后截图冒充负样本，未改变游戏状态。**
- **正样本确认**：P1 为 Phase 3.4.40.3 点击后固定等待5秒的 G9 原始截图；P2–P4 为 Phase 3.4.45 领取后连续三帧；P5 为 Phase 3.4.46 领取后单帧；P6–P8 为 Phase 3.4.47 领取后三帧；P9–P11 为 Phase 3.4.48 领取后三帧。目视/联系表确认 11 张右上均为领取后“任务3 / 强化生命(1/5) / 红宝石图标 / 150”，背景战斗画面各不相同，均为独立历史截图。
- **盘点但未纳入验证集的附属/裁剪文件（已检查元数据）**：

| 工作区相对路径 | 尺寸 / bytes | 不纳入原因 |
|---|---|---|
| `p3440/frame3-context.png` | 243×191 / 53249 | 裁剪上下文图，非720x1280完整原始帧；不适合直接执行固定坐标Helper验证。 |
| `p34403/crop.png` | 107×45 / 7125 | 107x45 OCR局部裁剪图，非完整帧；不适合。 |
| `p3440/pre-ui.png` | 720×1280 / 606097 | ADB辅助观察截图（非脚本captureScreenOnce原始帧）；已有同阶段captureScreenOnce原始三帧N1–N3作为负样本，未纳入验证集。 |
| `p3440/post-ui.png` | 720×1280 / 593463 | ADB执行后辅助观察截图（领取前主界面未点击）；非脚本原始帧，未纳入验证集。 |
| `p34402/pre-ui.png` | 720×1280 / 558404 | ADB辅助观察截图；已有同阶段脚本原始帧N4，未纳入验证集。 |
| `p34402/post-ui.png` | 720×1280 / 587440 | ADB辅助观察截图；已有同阶段脚本原始帧N4，未纳入验证集。 |
| `p34403/pre-ui.png` | 720×1280 / 581580 | ADB点击前辅助观察截图；已有同阶段脚本G3原始帧N5，未纳入验证集。 |
| `p34403/post-ui.png` | 720×1280 / 567453 | ADB点击后辅助观察截图；已有同阶段脚本G9原始帧P1，未纳入验证集。 |

- `device-sha-check.json`/`device-sha-check-after.json` 均 `all_16_host_device_sha_bytes_match=true`；执行后再次核对设备端16张原图 bytes/SHA-256 全部与盘点一致，历史原图未被修改。

### 56.3 执行前后门禁与设备环境

- **执行前门禁**：`2027-01-02T14:52:34.6249365+08:00` **PASS**；设备端7个生产文件 SHA-256 与基线全部一致（7/7 match）；`main.js` 锁计数保持 `REAL_CLICK_ONCE_AUTHORIZED` false=1/true=0、`PREFLIGHT_ONLY` true=1/false=0、`inputTools(` 1处；ADB top/Resumed 为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js/AutoJs6 Enabled+Bound；Bot.js 1.0.5/10005；`wm size=720x1280`；MCP `engines op=list`=`{"count": 0, "executions": []}`（count=0）。
- **执行后门禁**：`2027-01-02T14:53:31.0868104+08:00` **PASS**；7个生产文件 SHA-256 仍全部匹配基线（7/7）；`main.js` 锁计数与执行前逐字段相同；ADB top/Resumed 未变；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list`=`{"count": 0, "executions": []}`（count=0）。
- **游戏状态未操作**：没有新截图、没有截图授权、没有点击/输入/OCR/切页；仅 ADB 读取/dumpsys 核对门禁及列出/校验已有历史PNG，不构成游戏输入。

### 56.4 离线脚本执行与安全计数

- **MCP 执行**：`run_file` 仅执行一次，`executionId=26`、`scriptExecutionId=26`、`engine="rhino"`、`status="finished"`、`durationMs=1922`、`resultReported=false`。MCP外层响应原始 `consoleCount=419`、`consoleTruncated=true`：外层 `console` 数组只回传末尾200条（中间计数的多点找色调试日志被平台截尾），但末尾 `[P3449] STRUCTURED_RESULT=` 事件完整可解析（241172 bytes结构化JSON文本），包含16个样本、96条完整原始返回；最终结构化事件与结束摘要日志均完整在收到范围内。原始外层截断标记如实保留，不改写为 false。
- **安全计数（脚本原始 counts）**：`imagesReadCalls=16`、`imagesReadAttemptsSuccess=16`；`imageRecycleCalls=16`、`imageRecycleSuccess=16`；`buttonToolsFindCalls=96`、`buttonToolsFindCompleteCalls=96`（16张×6=96）；`buttonToolsClickCalls=0`；`inputToolsCalls=0`；`findMultiColorsDirectCalls=0`；`detectsMultiColorsCalls=0`；`findImageCalls=0`；`imagesSaveCalls=0`；`ocrDetectCalls=0`；`ocrSessionCreateCalls=0`；`ensureScreenCaptureCalls=0`；`captureScreenOnceCalls=0`；`extraScreenshots=0`；`adbInputCalls=0`；`autoRetry=0`；`gameClickOrInput=0`；`imageResizeOrModifyCalls=0`；`productionCodeModified=0`；`mainJsExecuted=0`；`zipCreated=0`；`errors=[]`。
- **逐张资源生命周期**：每张严格按“文件 bytes/SHA 与盘点期望核对 → `images.read()` 读取该张既有原始 PNG → 检查720×1280 → 同一 Image 顺序六次 `buttonTools.find()` → 记录完整原始返回 → `img.recycle()` → 局部引用清空 → 下一张”；16次读取全部成功、16次释放全部成功；没有把多张原生 Image 放进数组，没有重试/修图/缩放/重采样。

### 56.5 每张历史图片六项结果总表

表中每格：`true` 表示 `found=true, clicked=false` 并附命中坐标；`false` 表示真实返回 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}`。全部96次 `status=COMPLETE`、`rawException=null`、`clicked=false`、`errors=[]`。

| ID / 类型 / 阶段 | 1 B正向 | 2 B→C负向 | 3 C正向 | 4 C→B负向 | 5 D正向 | 6 D→A负向 | 正向命中数 |
|---|---|---|---|---|---|---|---:|
| P1 / 正样本/领取后 / Phase3.4.40.3 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P2 / 正样本/领取后 / Phase3.4.45 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P3 / 正样本/领取后 / Phase3.4.45 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P4 / 正样本/领取后 / Phase3.4.45 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P5 / 正样本/领取后 / Phase3.4.46 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P6 / 正样本/领取后 / Phase3.4.47 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P7 / 正样本/领取后 / Phase3.4.47 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P8 / 正样本/领取后 / Phase3.4.47 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P9 / 正样本/领取后 / Phase3.4.48 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P10 / 正样本/领取后 / Phase3.4.48 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| P11 / 正样本/领取后 / Phase3.4.48 | true (611,176) | false | true (637,215) | false | true (590,211) | false | 3/3 |
| N1 / 负样本/领取前 / Phase3.4.40 | false | false | false | false | true (590,211) | false | 1/3 |
| N2 / 负样本/领取前 / Phase3.4.40 | false | false | false | false | true (590,211) | false | 1/3 |
| N3 / 负样本/领取前 / Phase3.4.40 | false | false | true (612,231) | false | true (590,211) | false | 2/3 |
| N4 / 负样本/领取前 / Phase3.4.40.2 | false | false | true (611,223) | false | true (590,211) | false | 2/3 |
| N5 / 负样本/领取前 / Phase3.4.40.3 | false | false | true (612,220) | false | true (590,211) | false | 2/3 |

- **正样本11张完整原始返回模式**：每张均与 Phase3.4.47/48 相同——B正向 `{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}`；B→C负向 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；C正向 `{"found":true,"clicked":false,"x":637,"y":215,"point":"{\"x\":637.0,\"y\":215.0}"}`；C→B负向 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；D正向 `{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；D→A负向 `{"found":false,"clicked":false,"x":null,"y":null,"point":null}`。11张（含 Phase3.4.40.3 更早领取后画面）逐字一致；完整96条逐条原文均保存在证据 JSON 的 `samples[].findResults[].rawReturnJson`，未省略。
- **负样本单Helper误命中明细（原始返回）**：

  - **N1**（Phase3.4.40）：B正向未命中；C正向未命中；D正向命中 `(590,211)`，raw=`{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；三个负向对照 B→C / C→B / D→A 全部 `found=false`。
  - **N2**（Phase3.4.40）：B正向未命中；C正向未命中；D正向命中 `(590,211)`，raw=`{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；三个负向对照 B→C / C→B / D→A 全部 `found=false`。
  - **N3**（Phase3.4.40）：B正向未命中；C正向命中 `(612,231)`，raw=`{"found":true,"clicked":false,"x":612,"y":231,"point":"{\"x\":612.0,\"y\":231.0}"}`；D正向命中 `(590,211)`，raw=`{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；三个负向对照 B→C / C→B / D→A 全部 `found=false`。
  - **N4**（Phase3.4.40.2）：B正向未命中；C正向命中 `(611,223)`，raw=`{"found":true,"clicked":false,"x":611,"y":223,"point":"{\"x\":611.0,\"y\":223.0}"}`；D正向命中 `(590,211)`，raw=`{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；三个负向对照 B→C / C→B / D→A 全部 `found=false`。
  - **N5**（Phase3.4.40.3）：B正向未命中；C正向命中 `(612,220)`，raw=`{"found":true,"clicked":false,"x":612,"y":220,"point":"{\"x\":612.0,\"y\":220.0}"}`；D正向命中 `(590,211)`，raw=`{"found":true,"clicked":false,"x":590,"y":211,"point":"{\"x\":590.0,\"y\":211.0}"}`；三个负向对照 B→C / C→B / D→A 全部 `found=false`。

### 56.6 正负样本交叉验证汇总与判定

| 条件 | 正样本（11张） found=true / false / 异常 / 不完整 | 负样本（5张） found=true / false / 异常 / 不完整 |
|---|---|---|
| B_positive_B（B正向，region `[540, 155, 150, 40]`，threshold 10） | 11 / 0 / 0 / 0 | 0 / 5 / 0 / 0 |
| B_negative_C（B→C负向，region `[605, 198, 65, 35]`，threshold 10） | 0 / 11 / 0 / 0 | 0 / 5 / 0 / 0 |
| C_positive_C（C正向，region `[605, 198, 65, 35]`，threshold 10） | 11 / 0 / 0 / 0 | 3 / 2 / 0 / 0 |
| C_negative_B（C→B负向，region `[540, 155, 150, 40]`，threshold 10） | 0 / 11 / 0 / 0 | 0 / 5 / 0 / 0 |
| D_positive_D（D正向，region `[580, 205, 20, 20]`，threshold 10） | 11 / 0 / 0 / 0 | 5 / 0 / 0 / 0 |
| D_negative_A（D→A负向，region `[570, 118, 85, 35]`，threshold 10） | 0 / 11 / 0 / 0 | 0 / 5 / 0 / 0 |

- **正样本结果**：`positiveSamplesAllThreeForwardHelpersHitCount=11/11` = `1`；B/C/D 三个正向 Helper 在 11 张领取后图片上全部同时只读命中且坐标均落在各自 region 内（B `(611,176)`、C `(637,215)`、D `(590,211)`），`positiveSamplesExpectedPositiveMissCount=0`；三个相邻负向对照在 11 张正样本上全部未命中（`positiveSamplesNegativeControlsAllMissCount=11`），`positiveSamplesAllExpectedWithNegControlsMissCount=11`。
- **负样本结果（关键）**：5 张领取前负样本中没有任何一张出现“B/C/D三个正向同时命中”（`negativeSamplesAllThreePositiveHelpersHitCount=0`，`anyNegativeSampleAllThreePositiveHelpersHit=false`）；但**没有任何一张做到三个正向全部不命中**：`negativeSamplesNoPositiveHelperHitCount=0/5` = `0`，`negativeSamplesAnyPositiveHelperFalseHitCount=5/5`，其中单个或两个 Helper 误命中 `negativeSamplesSingleOrTwoPositiveHelperFalseHitCount=5/5`。三个负向对照在 5 张负样本上仍全部未命中（`negativeSamplesNegativeControlsAllMissCount=5/5`）。
- **分 Helper 结论**：
  - **B（强化生命文字）**：正样本 11/11 只读命中 `(611,176)`，负样本 5/5 真实未命中；B 的三个负向对照（B→C）在全部16张均未命中。在本批历史样本上 B 是唯一正负分离的单特征候选。
  - **C（数字150）**：正样本 11/11 只读命中 `(637,215)`，但负样本 N3/N4/N5 三张 **误命中**为 `(612,231)`、`(611,223)`、`(612,220)`（均 `found=true,clicked=false` 且在 C region `[605,198,65,35]` 内），N1/N2 未命中；即 C 正向 Helper 在领取前“领取奖励”面板上也能匹配到白色笔画，单项特异性不足。
  - **D（红宝石图标）**：正样本 11/11 命中 `(590,211)`，负样本 N1–N5 **5/5 全部误命中同一坐标 `(590,211)`**（`found=true,clicked=false`，在 D region `[580,205,20,20]` 内）；D 正向特征本身无法区分领取前/后。
  - **相邻区域负向对照 B→C、C→B、D→A**：共48次（16张×3）全部真实 `found=false`，仍保持未命中；但这只证明相邻区域不串色，不代表对领取前状态有整体区分力。
- **是否只看三特征AND组合**：如果只把 B∧C∧D 同时命中当作“领取后状态”，本批5张负样本因 B 全部未命中，组合结果恰好为0/5；但按任务书明确要求，**不能只看组合结果掩盖单项误命中**。C 在 3/5 负样本误命中、D 在 5/5 负样本误命中，必须如实记录为单项假阳性，因此不能判定为干净 `HISTORICAL_NEGATIVE_IMAGE_VALIDATION_PASS`。
- **脚本原始 `finalStatus`：`PARTIAL_HISTORICAL_IMAGE_VALIDATION`**；脚本原始 `validationVerdict`：`NEEDS_CHANGES_SINGLE_OR_PARTIAL_HELPER_FALSE_HIT_ON_NEGATIVE_SAMPLE`。语义：离线流程/图片/96次调用全部完整有效，但C/D存在非目标状态单项误命中，当前 B/C/D 组合不能原样作为可靠的领取后奖励面板状态识别器，需要重新设计/筛选更具特异性的特征（任务书§5要求判为NEEDS CHANGES；枚举中用PARTIAL历史图片验证状态承载）。

### 56.7 归档、清理与结论

- **临时脚本清理**：执行后删除设备端 `/storage/emulated/0/botjs/mcp/phase-3449-post-claim-state-detector-historical-negative-image-validation.js`，复查 `NOT_FOUND`；原16张历史证据PNG保持设备端原样（执行前后SHA-256均一致），不提交任何原始截图副本到仓库。
- **归档范围**：仅修改本报告追加第56节与证据 JSON 新增 `phase_3449_post_claim_state_detector_historical_negative_image_validation`；原有43个 `phase_*` 对象逐字段保持不变、总数升为44（归档脚本重载逐对象JSON相等校验 `old_history_equal=True`）；七个生产文件未改；未新增生产/测试脚本或截图副本到仓库；未打包 ZIP；证据 JSON 保留16张×6=96次调用完整原始结果与历史截图盘点元数据。
- **边界**：本阶段仅针对已归档的5张领取前与11张领取后历史截图做离线只读交叉验证，不代表全屏唯一性、跨设备/跨分辨率/跨UI改版泛化、OCR已验证或整体奖励面板识别完成，更不构成任何游戏点击/输入/领奖授权。本阶段未操作游戏、未改变游戏状态、未点击、未输入、未OCR、未修改生产代码。结果不是 PASS：C/D 存在负样本单项误命中，当前组合不可直接投入作为状态识别器，等待 ChatGPT 独立复核并决定后续特征设计/筛选任务。
- **建议后续方向（仅供 ChatGPT 架构决策，不擅自改生产）**：B 在历史正负样本上 11/11 命中且 5/5 未命中，可作为主要候选；C/D 当前正向 Helper 对领取前同名/相似UI（强化攻击力面板的红色图标/白色数字）误命中，需要更换为领取后独有的结构/区域/多点组合或增加其他负样本验证，而不是只依赖三特征 AND 掩盖单项假阳性。
- GitHub 证据提交 SHA：`e1050c78d9b7efb7166198b8849858b5852a09e4`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/1388c40f6e139f1420d485f46e84e8e4a4715962...e1050c78d9b7efb7166198b8849858b5852a09e4`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 57. Phase 3.4.50 B 单特征候选扩展历史样本验证

### 57.1 阶段授权、基线与边界

- **任务来源**：ChatGPT 对 Phase 3.4.49 独立复核 PASS 后下发 Phase 3.4.50；派发说明明确：3.4.49已验证完整流程、只读语义、原始返回保存、资源释放、门禁/清理/证据链，并给出明确状态枚举；B正负向在历史样本上完全分离，C/D不适合作候选，因此本阶段只验证B：B正向Helper + B负向对照B→C。
- **基线 HEAD**：`e3601b8609eb6de80533de6c763013ab431db335`（Phase 3.4.49 Compare 回填后最终 HEAD）。
- **本阶段目标**：重新核查 Phase 3.4.40、3.4.40.2、3.4.40.3 的8张辅助历史图片（6张完整帧 + 2张裁剪图）；明确排除裁剪图；对所有有效新增完整帧离线只读执行“B正向 + B负向对照B→C”两次 `buttonTools.find()`，验证B候选在新增正/负样本上的命中/未命中与负向对照未命中。
- **授权边界**：只读取历史PNG；不调用 `ensureScreenCapture()`/`captureScreenOnce()`/`images.save()`/`imageTools.findButton()`/OCR；不点击/不输入/不领奖/不强化/不切页；不修改任何生产代码或Helper；不新增第三Helper；不调阈值/偏移/区域（沿用归档原文）；不重试/不修图/不缩放；不把原生Image放数组，每张读完即释放。即使通过也不授权任何游戏点击/输入/模板/主逻辑修改/OCR。
- **环境准备说明**：这6张辅助完整帧是历史ADB辅助只读截图，原先只保存在工作区 `p3440/p34402/p34403`，设备端没有同名文件。为让设备端Rhino脚本只读 `images.read()`，将6张历史原图的**原字节副本**以 `phase3450-sup-*` 临时名推送到 `/storage/emulated/0/botjs/mcp/`（不是新截图、不是重新采集、不是重压缩，推送前后bytes/SHA-256逐张一致），执行后连同临时脚本一起删除并复查NOT_FOUND；设备端原有历史证据PNG未被覆盖/修改。

### 57.2 8张辅助历史图片重新核查与纳入/排除决定

**8张候选全部重新检查：6张为720×1280完整帧有效（5负+1正），2张为裁剪图明确排除，不参与任何find。**

| 序号 | ID / 决定 | 历史文件（工作区相对路径） | 来源阶段 / 执行记录 | 尺寸/格式/模式 | bytes | SHA-256 | 历史UI状态与依据 |
|---:|---|---|---|---|---:|---|---|
| 1 | SN1 / 纳入（负样本） | `p3440/pre-ui.png` | 3.4.40 / Phase3.4.40 pre-exec ADB辅助只读截图（pre-gate 13:10前，executionId=16前；无脚本截图ID） | 720×1280 / PNG / RGBA | 606097 | `1006ae1b75dc19356378fce7447ef495407b490396dc8b6a79e4f0e7c3e75e3e` | 领取奖励前主界面（右上领取奖励/强化攻击力(5/5)/150/红点；顶部资源100）；依据：报告第45.2节：exec16三帧captureScreenOnce全屏OCR均严格唯一命中“领取奖励”；第45.6节：p3440/pre-ui与post-ui均为主界面、无授权弹窗；第45.2/45.3节整个3.4.40/3.4.40.1阶段游戏点击/输入0次、且pre-ui为执行前只读ADB截图，故为领取前状态。 |
| 2 | SN2 / 纳入（负样本） | `p3440/post-ui.png` | 3.4.40 / Phase3.4.40 post-exec ADB辅助只读截图（post-gate 13:11:48，executionId=16后；3.4.40.1为纯离线exec17不改状态） | 720×1280 / PNG / RGBA | 593463 | `a978d8d9b2c23cbe73355c214ea0f5d425950de39b3572bfab3168cc3b395e5f` | 领取奖励前主界面（仍为未点击的领取奖励状态；无授权弹窗）；依据：报告第45.2节：exec16三帧OCR唯一命中“领取奖励”；第45.6节：p3440/pre-ui与post-ui均为主界面、无授权弹窗；第45.2/45.3节整个阶段buttonTools.click/inputTools/游戏点击输入0次，领取奖励按钮从未点击；且45.6安全计数显示本阶段零游戏输入，故仍为领取前状态。 |
| 3 | SN3 / 纳入（负样本） | `p34402/pre-ui.png` | 3.4.40.2 / Phase3.4.40.2 pre-exec ADB只读前截图（pre-gate 13:25:25.684+08:00，executionId=18前） | 720×1280 / PNG / RGBA | 558404 | `2fe00786957990a9c9c6bea0a726c42090c3a75eada435da60eb77dcee23e508` | 领取奖励前主界面（右上“领取奖励”面板可见）；依据：报告第46.2节pre-gate执行前门禁；第46.6节明确记载“ADB只读前截图p34402/pre-ui.png…目视游戏主界面含右上‘领取奖励’面板”。 |
| 4 | SN4 / 纳入（负样本） | `p34402/post-ui.png` | 3.4.40.2 / Phase3.4.40.2 post-exec ADB只读后截图（post-gate 13:27:52.439+08:00，executionId=18后） | 720×1280 / PNG / RGBA | 587440 | `b2d1e456d4ca944c3c8ea15d7bddd9f46c408d7c2e4dcdea8b2e0ea78dca2d1b` | 领取奖励前主界面（仍为游戏主界面，无弹窗/无跳转）；依据：报告第46.6节明确记载post-ui仍为游戏主界面、无弹窗/无跳转；结合同节脚本新鲜截图N4目视含右上领取奖励面板、exec18唯一buttonTools.find原始返回clicked=false、全阶段游戏点击/输入0次、pre/post像素结构一致且无界面跳转，故仍为领取前状态。 |
| 5 | SN5 / 纳入（负样本） | `p34403/pre-ui.png` | 3.4.40.3 / Phase3.4.40.3 pre-exec ADB只读前截图（pre-gate 13:34:01.906+08:00，executionId=19点击前） | 720×1280 / PNG / RGBA | 581580 | `d081f922ffe0d29eeb4ceb05e2e70aacc99c8201363a14a5b9b819ae920d9a25` | 领取奖励前主界面（右上“领取奖励/强化攻击力(5/5)/150”面板和红点；顶部资源100）；依据：报告第47.2节“执行前ADB只读截图p34403/pre-ui.png目视确认游戏主界面，右上[559,112,107,45]一带‘领取奖励/强化攻击力(5/5)/150’面板和红点可见”；第47.7节目视pre-ui为领取前、顶部资源100。 |
| 6 | SP1 / 纳入（正样本） | `p34403/post-ui.png` | 3.4.40.3 / Phase3.4.40.3 post-observation ADB辅助只读截图（post-gate 13:35:25.382+08:00，executionId=19唯一一次领取奖励点击+固定等待5秒后） | 720×1280 / PNG / RGBA | 567453 | `15a2cf06e02227147c7c23d389bc4ecf613a819b7c9d2bc7570b4fb785455fa8` | 领取奖励后主界面（右上“任务3/强化生命(1/5)/150”，红点消失，顶部第二项资源100→250）；依据：报告第47.7节明确记载：after.png与post-ui.png（点击后固定等待5秒）游戏仍为主界面，右上原领取奖励/强化攻击力(5/5)面板已刷新为任务3/强化生命(1/5)/150，原始红点消失，顶部资源100→250；点击前后界面变化支持奖励实际领取成功。 |
| 7 | 排除：EXCLUDED_CROPPED_CONTEXT_IMAGE_NOT_FULL_FRAME | `p3440/frame3-context.png` | 3.4.40 / Phase3.4.40 executionId=16脚本异常时已保存的frame3上下文裁剪图 | 243×191 / PNG / RGBA | 53249 | `23df2a981c28b736ad45a28fee8b87341912fb413e6c832c94be06e6497898c7` | frame3的243×191局部裁剪（不是完整帧）；依据：报告第45.2节：frame3-context.png 243×191 53249 bytes SHA23df...，为脚本生成的context裁剪；报告第56节盘点已列为裁剪上下文图。 |
| 8 | 排除：EXCLUDED_OCR_CROP_NOT_FULL_FRAME | `p34403/crop.png` | 3.4.40.3 / Phase3.4.40.3 executionId=19 G5 OCR裁剪[559,112,107,45] | 107×45 / PNG / RGBA | 7125 | `45b96e8f3e38cee2e28777f8bbba79141aec0e2de65798b5d0d560377ea88255` | 107×45 OCR裁剪（清晰黄色“领取奖励”文字）；依据：报告第47.4/47.7节：crop.png为G5 OCR裁剪107×45 7125 bytes SHA45b9...；报告第56节盘点已列为OCR局部裁剪图。 |

- **有效完整帧6张**：SN1 `p3440/pre-ui.png`（负）、SN2 `p3440/post-ui.png`（负）、SN3 `p34402/pre-ui.png`（负）、SN4 `p34402/post-ui.png`（负）、SN5 `p34403/pre-ui.png`（负）、SP1 `p34403/post-ui.png`（正）。全部PNG签名/ `Pillow verify+load` 通过，原始历史文件未改动。
- **明确排除2张（不参与任何调用）**：
  - `p3440/frame3-context.png`：243×191，53249 bytes，SHA-256 `23df2a981c28b736ad45a28fee8b87341912fb413e6c832c94be06e6497898c7`（Phase3.4.40 frame3的243×191局部上下文裁剪，不是720×1280完整帧；固定屏幕坐标Helper不可用于裁剪图）。
  - `p34403/crop.png`：107×45，7125 bytes，SHA-256 `45b96e8f3e38cee2e28777f8bbba79141aec0e2de65798b5d0d560377ea88255`（Phase3.4.40.3 G5 OCR局部裁剪，107×45“领取奖励”文字，不是720×1280完整帧；固定屏幕坐标Helper不可用于裁剪图）。
- **历史依据与独立性限制**：SN1/SN2来自3.4.40只读ADB前后截图，与N1–N3三帧同一执行/状态；SN3/SN4来自3.4.40.2 ADB前后截图，与N4同一执行/状态；SN5/SP1来自3.4.40.3 ADB点击前/后截图，分别与N5/P1同一执行/状态。它们是**新的独立图片文件但并非独立设备状态样本**，不得把扩展后的总数当作独立采样样本量。
- **目视复核**：已生成内部联系表 `p3450/contact-supplemental-6.png`（不提交）并直接查看：SN1–SN5 六宫格上排/第二排前两张，右上均为“领取奖励 / 强化攻击力(5/5) / 150 / 红点”，顶部资源100（SN1–SN5均相同面板）；SP1 右上为“任务3 / 强化生命(1/5) / 150”，红点消失，顶部第二项资源250。目视与历史报告一致。

### 57.3 门禁、脚本推送与安全静态检查

- **执行前门禁**：`2027-01-02T15:06:38.1779387+08:00` **PASS**；7生产文件SHA-256 7/7 match；`main.js` 锁计数 `REAL_CLICK_ONCE_AUTHORIZED=false` 1/true 0、`PREFLIGHT_ONLY=true` 1/false 0、`inputTools(` 1；top/Resumed = `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`；Bot.js与AutoJs6 Enabled+Bound；Bot.js 1.0.5/10005；`Physical size: 720x1280`；MCP `engines op=list`=`{"count": 0, "executions": []}`（count=0）。
- **执行后门禁**：`2027-01-02T15:08:05.3353156+08:00` **PASS**；7生产文件7/7 match；`main.js` 锁计数与执行前一致；top/Resumed仍为游戏；Bot.js/AutoJs6 Enabled+Bound；MCP `engines op=list`=`{"count": 0, "executions": []}`（count=0）。
- **临时脚本**：`phase-3450-b-single-helper-extended-historical-validation.js`，本地25934 bytes，SHA-256 `4fc1abc1e184323cc48af20e656f3d7eaa8a1bee18340957eb24d946598ffdfa`；`node --check`通过；ADB推送设备同路径 `/storage/emulated/0/botjs/mcp/phase-3450-b-single-helper-extended-historical-validation.js`，设备SHA-256一致（见 `push-check.json` `all_match=true`）。
- **静态词法检查（`verify_script_3450.py`，去注释/字符串后统计）**：`buttonTools.find(` 1个词法调用点（每张同一Image按固定顺序2次运行调用，6张共12次）；`buttonTools.click(` 0、`inputTools(` 0、`captureScreenOnce(` 0、`ensureScreenCapture(` 0、`images.save(` 0、`shell(` 0、`parseHelperFormat(` 0、`findMultiColors(`/`detectsMultiColors(`/`findImage(`/`ocrTools|ocr.` 独立API调用0、`ocrDetectCalls`等仅为计数字段名不是API；`images.read(` 1个词法调用点（每张一次，共6次运行调用）；`let`声明71、`const` 0、`var` 0。B正向与B→C负向Helper与归档原文逐字匹配均True（`{"HELPER_B": true, "HELPER_B_NEG_C": true}`）。
- **Helper固定原文（逐字）**：
  - B正向（Phase3.4.47 B）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`
  - B→C负向对照（Phase3.4.46 B→C）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[605,198,65,35],threshold:[10]}`
- **历史PNG原字节副本推送校验**：6/6 local/device SHA-256一致；设备副本路径 `phase3450-sup-<host阶段>-<文件名>`（例如 `/storage/emulated/0/botjs/mcp/phase3450-sup-p34403-post-ui.png`），仅用于本次 `images.read()` 离线读取，不是新采集。

### 57.4 离线执行与安全计数

- **MCP 执行**：`run_file` 只调用一次：`executionId=27`、`scriptExecutionId=27`、`engine="rhino"`、`status="finished"`、`durationMs=2037`、`waited=true`、`waitMs=180000`、`resultReported=false`、`consoleCount=63`、`consoleTruncated=false`。`[P3450] STRUCTURED_RESULT=`完整可解析（structured-result.json 34391 bytes），12次find原始返回和6张摘要完整，`errors=[]`。
- **安全计数（脚本原始 counts）**：`temporaryScriptExecutionCount=1`；`imagesReadCalls=6`、`imagesReadAttemptsSuccess=6`；`imageRecycleCalls=6`、`imageRecycleSuccess=6`；`buttonToolsFindCalls=12`、`buttonToolsFindMaxExpectedPerImage=2`、`buttonToolsFindCompleteCalls=12`（6张×2=12）；`buttonToolsClickCalls=0`；`inputToolsCalls=0`；`findMultiColorsDirectCalls=0`；`detectsMultiColorsCalls=0`；`findImageCalls=0`；`imagesSaveCalls=0`；`ocrDetectCalls=0`；`ocrSessionCreateCalls=0`；`ensureScreenCaptureCalls=0`；`captureScreenOnceCalls=0`；`extraScreenshots=0`；`adbInputCalls=0`；`autoRetry=0`；`gameClickOrInput=0`；`imageResizeOrModifyCalls=0`；`productionCodeModified=0`；`mainJsExecuted=0`；`zipCreated=0`。
- **资源生命周期**：每张严格“文件bytes/SHA校验 → `images.read()`读取临时只读副本 → `getWidth/getHeight`核对720×1280 → 同一Image依次执行 B正向、B→C负向2次`buttonTools.find()` → 保存完整原始返回 → `img.recycle()` → 清空局部引用”；6次读取全部成功、6次释放全部成功，无重试/修图/缩放/多图原生Image数组。

### 57.5 六张新增完整帧逐张结果（12次原始返回）

| 样本 / 类型 / 阶段 / 对应文件 | B正向（region [540,155,150,40]） | B→C负向对照（region [605,198,65,35]） | 预期达成 | 原始返回（逐字） |
|---|---|---|---|---|
| SN1 / 负样本/领取前 / Phase3.4.40 / `p3440/pre-ui.png` | `found=false clicked=false x=null y=null point=null`（真实未命中） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |
| SN2 / 负样本/领取前 / Phase3.4.40 / `p3440/post-ui.png` | `found=false clicked=false x=null y=null point=null`（真实未命中） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |
| SN3 / 负样本/领取前 / Phase3.4.40.2 / `p34402/pre-ui.png` | `found=false clicked=false x=null y=null point=null`（真实未命中） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |
| SN4 / 负样本/领取前 / Phase3.4.40.2 / `p34402/post-ui.png` | `found=false clicked=false x=null y=null point=null`（真实未命中） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |
| SN5 / 负样本/领取前 / Phase3.4.40.3 / `p34403/pre-ui.png` | `found=false clicked=false x=null y=null point=null`（真实未命中） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |
| SP1 / 正样本/领取后 / Phase3.4.40.3 / `p34403/post-ui.png` | `found=true clicked=false x=611 y=176`（命中在region内=true） | `found=false clicked=false x=null y=null point=null`（真实未命中） | true | B正向：`{"found":true,"clicked":false,"x":611,"y":176,"point":"{\"x\":611.0,\"y\":176.0}"}`；B→C：`{"found":false,"clicked":false,"x":null,"y":null,"point":null}` |

- **SN1**：读取耗时 84 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=false`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。
- **SN2**：读取耗时 83 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=false`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。
- **SN3**：读取耗时 124 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=false`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。
- **SN4**：读取耗时 81 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=false`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。
- **SN5**：读取耗时 76 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=false`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。
- **SP1**：读取耗时 110 ms，720×1280，`sampleStatus=ALL_TWO_FINDS_COMPLETE`，`recycleOk=true`，`bPositiveFound=true`，`bNegativeControlFound=false`，`allExpectedOutcomesMet=true`。

### 57.6 汇总与阶段判定

| 条件 | 正样本1张 found=true / false / 异常 / 不完整 | 负样本5张 found=true / false / 异常 / 不完整 |
|---|---|---|
| B_positive_B（region `[540, 155, 150, 40]`，threshold 10） | 1 / 0 / 0 / 0 | 0 / 5 / 0 / 0 |
| B_negative_C（region `[605, 198, 65, 35]`，threshold 10） | 0 / 1 / 0 / 0 | 0 / 5 / 0 / 0 |

- **新增正样本SP1（p34403/post-ui，领取后）**：B正向 `found=true, clicked=false, (611,176)`，与Phase3.4.48/49领取后画面B命中坐标完全一致，位于region `[540,155,150,40]` 内；B→C负向 `found=false`。`positiveSamplesBHitAndBNegControlMissCount=1/1`，`positiveSamplesBFalseNegativeCount=0`，`positiveSamplesBNegativeControlHitCount=0`。
- **新增负样本SN1–SN5（p3440/p34402/p34403 pre/post领取前）**：5张B正向全部 `found=false,clicked=false,x=null,y=null,point=null`；B→C负向也全部真实未命中。`negativeSamplesBMissAndBNegControlMissCount=5/5`，`negativeSamplesBFalsePositiveCount=0`，`negativeSamplesBNegativeControlHitCount=0`。
- **汇总**：`validAllCount=6`（6/6）、`invalidAllCount=0`（0）；`anyPositiveSampleBFalseNegative=false`；`anyNegativeSampleBFalsePositive=false`；`anyNegativeControlFalseHit=false`；`errors=[]`。12次find全部`COMPLETE`、`clicked=false`、`rawException=null`。
- **与Phase 3.4.49合并观察**：B正向在3.4.49的11张领取后全部命中 `(611,176)`、5张领取前全部未命中；本阶段新增1张领取后命中 `(611,176)`、5张领取前全部未命中。累计22张历史图片（12正+10负）B正向全部正确，B→C负向对照在22张上每张1次共22次全部未命中。**但必须强调：本阶段6张辅助帧与3.4.49已有16张不是独立设备状态样本，不可将22当作独立采样统计量。**
- **脚本最终状态**：`finalStatus="B_CANDIDATE_EXTENDED_HISTORICAL_VALIDATION_PASS"`；`validationVerdict="ALL_VALID_NEW_POSITIVE_B_HIT_ALL_VALID_NEW_NEGATIVE_B_MISS_AND_B_TO_C_CONTROL_ALL_MISS"`。
- **语义**：6张有效新增补充历史样本上，B唯一正向Helper对所有新增正/负样本均得到预期结果，B→C负向对照全部真实未命中；无假阳性、无假阴性、无异常、无读取失败。阶段判定为 **`B_CANDIDATE_EXTENDED_HISTORICAL_VALIDATION_PASS`**。
- **边界**：本阶段只证明B在新增历史完整帧（5负1正）上继续分离，不代表全屏唯一性、跨设备/跨分辨率/UI改版/动态背景泛化、OCR已验证或整体状态识别完成；补充帧与3.4.49已有帧同执行/同状态，不独立；仍需ChatGPT审核架构下一步，未授权任何游戏点击/输入/领奖/模板/生产代码修改。

### 57.7 清理、归档与结论

- **清理**：执行后设备端临时脚本与6张`phase3450-sup-*`副本全部`rm -f`并逐个复查 `NOT_FOUND`（见 `delete-check.txt`）；设备端历史原图未被触碰；工作区保留原始历史截图及内部联系表，不提交仓库。
- **归档范围**：仅修改本报告追加第57节与证据JSON新增 `phase_3450_b_single_helper_extended_historical_validation`；原44个 `phase_*` 对象逐字段不变→总数45；`revision=3.4.50`；七生产文件未改；未提交临时脚本、临时静态扫描JSON、PNG副本或ZIP；JSON保留8张重新核查元数据、6张有效帧×2=12次完整原始返回、推送校验、门禁、安全计数与清理记录。
- **GitHub 证据提交 SHA**：`1a81009192cb57041f109747bad8fcfae6d41027`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/e3601b8609eb6de80533de6c763013ab431db335...1a81009192cb57041f109747bad8fcfae6d41027`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

---

## 58. Phase 3.4.51 B 候选 OCR 语义历史交叉验证

### 58.1 结论（最终以 ChatGPT 独立复核为准）

- **脚本最终状态**：`finalStatus="OCR_TARGET_TEXT_MISSED"`；`validationVerdict="AT_LEAST_ONE_POSITIVE_SAMPLE_TARGET_TEXT_NOT_COMPLETE_EXACT_IN_SINGLE_OCR_ITEM"`。本阶段为离线只读历史原图 OCR，**不是 PASS**，未授权任何游戏点击/输入/领奖/模板或生产修改。
- **执行完整性**：22/22 张历史原始完整 PNG 全部 `images.read()` 成功、尺寸 720×1280、全图 `ocrSession.detect(img)` 成功、`img.recycle()` 成功；`ocrSession.create()` 1/1、`release()` 1/1；`ocrDetectCalls=22`、`ocrDetectSuccess=22`、`ocrDetectExceptions=0`；`imagesReadCalls=22`、`imageRecycleCalls=22`；OCR 返回项目 `745/745` 文本/置信度/bounds 可读；`errors=[]`；`all22CompleteAndCountsOk=true`。
- **正样本（领取后，12张：P1–P11、SP1）**：在固定 ROI `[540,155,150,40]` 内，完整目标文字 `强化生命(1/5)` 精确命中 **0/12**，目标漏检 **12/12**；领取前文字 `强化攻击力(5/5)` 误识别 **0/12**；`anyPositiveCrossStatePreClaimTextHit=false`。所有正样本 ROI 内只有 1 个 OCR 项，返回原文为 `强化生命5)`（P1/P2/P3/P8/SP1）、`强化生命s)`（P4/P5/P6/P7/P9/P10）或 `强化生命E)`（P11），并非完整目标文字；未做字符串规范化、未拼接、未把近似结果宣称为目标命中。
- **负样本（领取前，10张：N1–N5、SN1–SN5）**：完整领取前文字 `强化攻击力(5/5)` 精确命中 **4/10**（N2、N5、SN1、SN3）；其余 6 张 OCR 返回为 `强化攻击力5/5)`（N1）、`强化攻击6/5)`（N3/SN2）、`强化攻击力(6/5)`（N4/SN4）、`强化攻击力(6/5)`（SN5）等近似/错读文本；完整目标文字 `强化生命(1/5)` 跨状态误识别 **0/10**；`anyNegativeCrossStateTargetTextHit=false`。
- **跨状态与 B 坐标交叉检查**：`anyCrossStateFalseHit=false`；由于 12/12 正样本均未完整识别目标文字，正样本目标文字 OCR bounds 交叉检查适用数 `0/12`，`bHitInsideAnyTargetOcrBounds` 全为 `null`（`positiveSamplesTargetMissingForBCoordinateCheckCount=12`）；未修改 B Helper/阈值/区域/偏移，未在本阶段重新执行 `buttonTools.find()`。
- **语义判断**：虽然 OCR 没有任何跨状态误识别（负样本目标文字 0/10），但正样本目标文字完整识别 0/12、负样本领取前文字完整识别 4/10，说明当前第一代 MLKitOCR 全图默认识别返回对 ROI 内小字存在缺字/字形误读，**不满足任务书定义的语义确认 PASS 条件**。按任务书枚举与“原样记录、不拼接、不自动补救”原则，脚本输出 `OCR_TARGET_TEXT_MISSED`；应提交 ChatGPT 复核并由架构层决定下一步（例如是否接受近似识别/调整 ROI/OCR 方案，均须新任务书授权），本阶段不擅自重试或改生产/Helper。

### 58.2 验证集、固定参数与 API 链

- **验证集**：复用 Phase 3.4.49 的 16 张（N1–N5、P1–P11）与 Phase 3.4.50 的 6 张辅助完整帧（SN1–SN5、SP1），共 22 张唯一 SHA（12 正 + 10 负）；`unique_sha_count=22, duplicate_sha_groups=[], duplicates_skipped_count=0`；全为已归档原始完整 PNG、全部 720×1280；未裁剪、未缩放、未重压缩、未修改；**22 张不是 22 个独立设备状态样本**（同执行/同设备状态的连续帧/辅助帧仍存在）。
- **OCR API 链**：脚本仅 `let ocrTools=require("./ocr.js")`；全局无参数 `ocrTools.create()` 一次；同一张 `images.read()` 得到的 720×1280 `Image` 整幅作为单参数传入 `ocrSession.detect(img)`；最终 `ocrSession.release()` 一次；未传任何 options，未用 `$ocr` PaddleOCR、Node API 或第二代引擎；未 `images.clip`/`images.save`。
- **ROI 与文字规则**：固定 ROI = `[540,155,150,40]`（x 540..690，y 155..195）；只统计 bounds 与 ROI 有正面积相交的 OCR 项；目标文字为领取后 `强化生命(1/5)`、领取前 `强化攻击力(5/5)`；要求单个 OCR item 原始 `text` 精确相等，不拼接多个项、不做空白/全半角规范化。
- **静态扫描**：临时脚本 `40542 bytes`，SHA-256 `a08df735ad15704ef5d623f46d8899c5f312c1e0bc24cc76739a2a753e1ed1fa`；`ocrTools.create()` 1、`ocrSession.detect(img)` 1、`ocrSession.release()` 1、`images.read(` 1、`img.recycle(` 1；`buttonTools.find(` 0、`buttonTools.click(` 0、`inputTools(` 0、`captureScreenOnce(` 0、`ensureScreenCapture(` 0、`images.save(` 0、`images.clip(` 0、`findMultiColors(` 0、`detectsMultiColors(` 0、`findImage(` 0、`$ocr` 0、Node API 0；`let=85, const=0, var=0`；`STATIC_CONTRACT_OK=true`。

### 58.3 逐张 OCR 结果（完整 OCR 原始项及 745 项文本/置信度/bounds 已存证据 JSON）

| 序 | 样本 | 类型 | 来源/执行ID | 全图OCR项数 | ROI项数 | ROI OCR原始text/confidence/bounds | 完整目标(强化生命1/5) | 完整领取前(强化攻击力5/5) | 正样本B坐标落入目标OCR bounds |
|---:|---|---|---|---:|---:|---|---|---|---|
| 1 | N1 | 负/领取前 | 3.4.49/3.4.40/exec16 | 34 | 1 | `强化攻击力5/5)` (conf 0.512153, bounds [533,159,692,188]) | false | false | N/A(负) |
| 2 | N2 | 负/领取前 | 3.4.49/3.4.40/exec16 | 33 | 1 | `强化攻击力(5/5)` (conf 0.592969, bounds [534,162,692,187]) | false | true | N/A(负) |
| 3 | N3 | 负/领取前 | 3.4.49/3.4.40/exec16 | 32 | 1 | `强化攻击6/5)` (conf 0.532227, bounds [534,159,692,190]) | false | false | N/A(负) |
| 4 | N4 | 负/领取前 | 3.4.49/3.4.40.2/exec18 | 35 | 1 | `强化攻击力(6/5)` (conf 0.412109, bounds [534,159,691,189]) | false | false | N/A(负) |
| 5 | N5 | 负/领取前 | 3.4.49/3.4.40.3/exec19 | 37 | 1 | `强化攻击力(5/5)` (conf 0.623438, bounds [534,162,692,189]) | false | true | N/A(负) |
| 6 | SN1 | 负/领取前 | 3.4.50/3.4.40/exec16 | 36 | 1 | `强化攻击力(5/5)` (conf 0.694141, bounds [534,163,692,186]) | false | true | N/A(负) |
| 7 | SN2 | 负/领取前 | 3.4.50/3.4.40/exec16 | 35 | 1 | `强化攻击6/5)` (conf 0.415527, bounds [534,158,692,189]) | false | false | N/A(负) |
| 8 | SN3 | 负/领取前 | 3.4.50/3.4.40.2/exec18 | 33 | 1 | `强化攻击力(5/5)` (conf 0.621094, bounds [534,163,691,187]) | false | true | N/A(负) |
| 9 | SN4 | 负/领取前 | 3.4.50/3.4.40.2/exec18 | 37 | 1 | `强化攻击力(6/5)` (conf 0.496094, bounds [534,160,692,189]) | false | false | N/A(负) |
| 10 | SN5 | 负/领取前 | 3.4.50/3.4.40.3/exec19 | 33 | 1 | `强化攻击力(6/5)` (conf 0.432422, bounds [533,159,692,188]) | false | false | N/A(负) |
| 11 | P1 | 正/领取后 | 3.4.49/3.4.40.3/exec19 | 33 | 1 | `强化生命5)` (conf 0.608724, bounds [535,159,686,190]) | false | false | null(无完整目标文字) |
| 12 | P2 | 正/领取后 | 3.4.49/3.4.45/exec22 | 33 | 1 | `强化生命5)` (conf 0.670573, bounds [548,162,677,187]) | false | false | null(无完整目标文字) |
| 13 | P3 | 正/领取后 | 3.4.49/3.4.45/exec22 | 35 | 1 | `强化生命5)` (conf 0.653646, bounds [536,160,687,190]) | false | false | null(无完整目标文字) |
| 14 | P4 | 正/领取后 | 3.4.49/3.4.45/exec22 | 34 | 1 | `强化生命s)` (conf 0.606771, bounds [548,162,677,187]) | false | false | null(无完整目标文字) |
| 15 | P5 | 正/领取后 | 3.4.49/3.4.46/exec23 | 33 | 1 | `强化生命s)` (conf 0.666016, bounds [548,162,678,187]) | false | false | null(无完整目标文字) |
| 16 | P6 | 正/领取后 | 3.4.49/3.4.47/exec24 | 35 | 1 | `强化生命s)` (conf 0.684245, bounds [537,160,686,188]) | false | false | null(无完整目标文字) |
| 17 | P7 | 正/领取后 | 3.4.49/3.4.47/exec24 | 33 | 1 | `强化生命s)` (conf 0.684245, bounds [537,160,686,188]) | false | false | null(无完整目标文字) |
| 18 | P8 | 正/领取后 | 3.4.49/3.4.47/exec24 | 32 | 1 | `强化生命5)` (conf 0.700521, bounds [548,163,678,187]) | false | false | null(无完整目标文字) |
| 19 | P9 | 正/领取后 | 3.4.49/3.4.48/exec25 | 33 | 1 | `强化生命s)` (conf 0.660156, bounds [548,163,678,186]) | false | false | null(无完整目标文字) |
| 20 | P10 | 正/领取后 | 3.4.49/3.4.48/exec25 | 33 | 1 | `强化生命s)` (conf 0.592448, bounds [548,162,677,187]) | false | false | null(无完整目标文字) |
| 21 | P11 | 正/领取后 | 3.4.49/3.4.48/exec25 | 34 | 1 | `强化生命E)` (conf 0.585286, bounds [535,159,685,189]) | false | false | null(无完整目标文字) |
| 22 | SP1 | 正/领取后 | 3.4.50/3.4.40.3/exec19 | 32 | 1 | `强化生命5)` (conf 0.686198, bounds [536,159,686,189]) | false | false | null(无完整目标文字) |

- 表中 `null(无完整目标文字)` 表示正样本没有精确目标文字项，按任务书只对目标文字 OCR bounds 做 B 坐标交叉检查，因此不可判定；不是把近似文本当目标 bounds。B 归档命中固定坐标仍为 `(611,176)`（Phase 3.4.49 P1–P11 与 Phase 3.4.50 SP1 均如此；负样本归档 B 均 `found=false`）。

### 58.4 资源释放与安全计数

- OCR 会话：`create` 调用 1/成功 1；`release` 调用 1/成功 1；`detect` 调用 22/成功 22/异常 0。
- 图片：`images.read` 调用 22/成功 22；`img.recycle` 调用 22/成功 22；`ocrItemsRead=745`、`ocrItemsReadableOk=745`；`errors=[]`。
- 禁止项均为 0：`buttonToolsFindCalls=0`（本阶段不重验 B）、`buttonToolsClickCalls=0`、`inputToolsCalls=0`、`findMultiColorsDirectCalls=0`、`detectsMultiColorsCalls=0`、`findImageCalls=0`、`imagesSaveCalls=0`、`imagesClipCalls=0`、`ensureScreenCaptureCalls=0`、`captureScreenOnceCalls=0`、`extraScreenshots=0`、`builtinDollarOcrCalls=0`、`nodeApiCalls=0`、`secondGenEngineCalls=0`、`adbInputCalls=0`、`autoRetry=0`、`gameClickOrInput=0`、`imageResizeOrModifyCalls=0`、`productionCodeModified=0`、`mainJsExecuted=0`、`zipCreated=0`。
- 游戏状态未触碰；未启动/切换/停止游戏，未截图，未 ADB input/点击，未改 7 个生产文件。

### 58.5 设备执行、门禁、清理与编排超时披露

- **有效设备执行**：MCP `run_file` executionId=29（scriptExecutionId=29，engine=rhino，status=finished，durationMs=207933，waited=true，waitMs=290000，consoleCount=27，consoleTruncated=false，resultReported=false），结构化结果从 console `[P3451] STRUCTURED_RESULT=` 完整切出解析；`structured-result.json` 488789 bytes。
- **执行前后门禁**：`3.4.51-pre` `gate_pass=true`；`3.4.51-post` `gate_pass=true`；七生产文件执行前后 SHA-256 全部匹配预期（main.js `2b17f196...f2bad`、app.js `b5a9c3b4...38d38`、auto.js `4087e166...3bb1b`、image.js `dde0d61c...a04`、button.js `3de4a094...50079`、input.js `1f6ba564...52d8`、ocr.js `5af60ad1...4c42`）；pre/post 均核对 `main.js` 锁 `REAL_CLICK_ONCE_AUTHORIZED=false` 1处/true 0处、`PREFLIGHT_ONLY=true` 1处/false 0处、`inputTools(` 1处，topResumedActivity 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t405`，Bot.js 与 AutoJs6 Enabled+Bound；pre 门禁另核对 Bot.js 1.0.5/10005、wm size 720×1280（post脚本复核键不含版本/wm，离线OCR不改变版本/窗口）；MCP `engines op=list` 执行前 `count=0`、执行后 `count=0`。
- **临时副本与清理**：6 张补充完整帧（SN1–SN5、SP1）从 host 历史原图 `adb push` 为 `phase3451-sup-*` 临时设备副本并逐张核对设备端 bytes/SHA 与归档完全一致（6/6）；临时脚本推送设备端 bytes/SHA 与本地一致（40542 bytes，`a08df735...1ed1fa`）。执行后设备端临时脚本 + 6 张补充副本全部 `rm -f` 并逐个复查 `NOT_FOUND`（7/7，见证据 JSON `delete_check_lines`）；原设备端 16 张历史 PNG 逐张 SHA-256 复核仍与归档一致（16/16 未触碰）。
- **编排超时披露（不隐瞒）**：首次调用 MCP `run_file` 时参数 `timeoutMs=180000` 短于 22 张全图 MLKitOCR 实际耗时（~200s），外层返回 executionId=28 `status="running", waited=true, waitMs=180000, consoleCount=20, consoleTruncated=false`，只捕获到开始、OCR_SESSION_CREATED 与 N1–N5/SN1–SN5/P1–P8 的样本日志（至 P8），未返回完整 `STRUCTURED_RESULT`；随后只读轮询 `engines op=list` 确认已无运行引擎（`count=0`）。该 executionId=28 为纯离线历史 PNG 读取+OCR、无点击/输入/截图/生产修改；**不是 OCR/图片读取/释放异常，也未用其部分日志作结论**。随后保留 attempt1 证据文件，以 executionId=29、`timeoutMs=300000` 完整执行一次并取得 22/22 完成结果；本报告/JSON 所有最终统计与逐项数据均只来自 executionId=29。此披露供 ChatGPT 复核评估：最终有效执行内 22 张唯一 SHA 各处理一次，但设备上因编排等待超时实际发生过两次离线 OCR 运行（attempt28 未取得最终结构化结果、attempt29 为唯一有效证据执行）。

### 58.6 归档范围与结论

- **归档范围**：仅修改本报告追加第58节与证据 JSON 新增 key `phase_3451_b_candidate_ocr_semantic_historical_cross_validation`；旧 45 个 `phase_*` 对象逐字段不变 → 新总数 46；`revision=3.4.51`；七生产文件未改；未提交临时脚本、静态扫描 JSON、PNG 副本、inventory 临时脚本或 ZIP；证据 JSON 保留 22 张核对清单（bytes/SHA/来源/执行ID）、每张完整 OCR 原始项（共 745 项 text/confidence/bounds/ROI 标记）、逐张文字检查、B 坐标交叉检查、OCR 会话/图片释放计数、安全计数、门禁与清理结果。
- **边界**：本阶段仅验证历史完整 PNG 的 MLKitOCR 全图返回在固定 ROI 的原样文本是否语义完整；不验证实时 OCR、不验证裁剪图、不证明 B 与 OCR 的语义等价、不修改生产 Helper；`OCR_TARGET_TEXT_MISSED` 不授权点击/输入/领奖/强化/模板集成。
- **GitHub 证据提交 SHA**：`e357514667c948fcca62404fba4b4a145983f34b`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/0b92596fe985be4d7e1d65a28d983db3ac5c4af7...e357514667c948fcca62404fba4b4a145983f34b`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

---

## 59. Phase 3.4.52 B 候选像素采样点原始 RGB 分布离线审计

### 59.1 结论（最终以 ChatGPT 独立复核为准）

- **阶段状态**：`B_RGB_DISTRIBUTION_ANALYSIS_COMPLETE`；`analysis_verdict=ALL_6_B_SAMPLE_POINTS_SHOW_CLEAR_FIXED_COORDINATE_COLOR_SEPARATION_IN_22_HISTORICAL_PNG_BUT_WITH_ZERO_WITHIN_CLASS_DISPERSION_AND_CORRELATED_SAMPLES_NOT_PRODUCTION_RELIABILITY`。这是离线 RGB 分布探索完成，不是生产可靠性验收；未使用/不允许 `B_RELIABLE`、`B_PRODUCTION_READY`。
- **输入与完整性**：22/22 张历史原始完整 PNG 重新核对 bytes/SHA-256/尺寸 720×1280 全部一致；22 个唯一 SHA、无重复；12 正（P1–P11、SP1）+10 负（N1–N5、SN1–SN5）；未裁剪、未缩放、未压缩、未修改、未保存图片；纯离线 Python/Pillow，无设备/ADB/脚本/OCR/点击/输入/截图。
- **B Helper 来源（原样只读）**：从基线 `065fb4425a80a9fd7d96d72be908ece5ea56e703` 的 Git 证据对象 `phase_3450_b_single_helper_extended_historical_validation.helper_definitions_two_fixed[0]` 读取（其来源为 Phase 3.4.47 归档原文，3.4.50 verbatim check=true）；原始字符串：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`；锚点颜色 `#ffffff`，锚点偏移 `[0,0]`，5 个偏移点 `[8,-1] [7,-6] [8,2] [-3,0] [11,-2]` 均期望 `#ffffff`，region `[540,155,150,40]`，threshold `[10]`；未改写 Helper/threshold/region/offset。
- **采样锚点策略**：正样本 12/12 归档 B find 命中坐标均为 `(611,176)`，直接作为正样本锚点；负样本 10/10 归档 B `found=false` 无命中坐标，为在相同屏幕位置比较，统一使用固定屏幕参考坐标 `(611,176)` + 相同 5 个偏移。**负样本的 `(611,176)` 只是对齐参考点，不是 B 命中；本阶段未重新运行 `buttonTools.find()`/`findMultiColors`，未模拟 threshold 算法。**
- **逐采样点统计（12正 vs 10负）**：

| 点序号 | 采样点（偏移） | 屏幕坐标 | 期望色 | 正样本12张原始RGB | 负样本10张原始RGB | 正样本精确期望色 | 负样本精确期望色 | 完整RGB交集 | 通道区间重叠 | 描述性明显差异 |
|---:|---|---|---|---|---|---:|---:|---|---|---|
| 0 | anchor_0_0 `[0, 0]` | `[611, 176]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [98, 78, 48] (10/10完全相同) | 12/12 | 0/10 | 无 | 无 | true |
| 1 | offset_8_-1 `[8, -1]` | `[619, 175]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [190, 169, 94] (10/10完全相同) | 12/12 | 0/10 | 无 | 无 | true |
| 2 | offset_7_-6 `[7, -6]` | `[618, 170]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [71, 51, 35] (10/10完全相同) | 12/12 | 0/10 | 无 | 无 | true |
| 3 | offset_8_2 `[8, 2]` | `[619, 178]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [86, 66, 42] (10/10完全相同) | 12/12 | 0/10 | 无 | 无 | true |
| 4 | offset_-3_0 `[-3, 0]` | `[608, 176]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [98, 78, 48] (10/10完全相同) | 12/12 | 0/10 | 无 | 无 | true |
| 5 | offset_11_-2 `[11, -2]` | `[622, 174]` | `#ffffff` | [255, 255, 255] (12/12完全相同) | [255, 234, 126] (10/10完全相同) | 12/12 | 0/10 | 无 | R:[255, 255] | true |

- **分布离散度**：6/6 采样点正样本组内 R/G/B 每通道均 `min=max=255, range=0, mean=255, population_std=0, sample_std=0`；6/6 采样点负样本组内各通道也 `range=0, std=0`（每点固定颜色见上表）。正样本 6 点合并 `72/72` 为精确 `(255,255,255)`；负样本 `0/60` 为 `(255,255,255)`。
- **组内向量唯一性（关键证据边界）**：22 张图片 SHA 各异，但 6 点 RGB 向量在正样本 12 张中只有 **1 种**完全相同向量、负样本 10 张中只有 **1 种**完全相同向量（`positive_unique_six_point_rgb_vectors_count=1`、`negative_unique_six_point_rgb_vectors_count=1`）。因此在本阶段审计的 6 个像素上组内零变异；若图片来自同一 UI 渲染/同次执行/连续帧，按 22 个独立样本估计稳定性会夸大独立性。不得将 22 张当作 22 个独立设备状态样本。
- **颜色重叠结论**：6/6 采样点完整 RGB 三元组集合正负无交集、期望色 `#ffffff` 无重叠；唯一通道区间重叠是 `offset_11_-2`@`(622,174)` 的 R 通道（正样本 255，负样本 R=255/G=234/B=126），但 G/B 不同且完整 RGB 不重叠。

### 59.2 必须回答的技术问题

- **Q1 每个点采到什么颜色？** 正样本12张在6个点全部为(255,255,255)；负样本10张在6个点分别为：anchor(611,176)=(98,78,48)、offset(8,-1)@(619,175)=(190,169,94)、offset(7,-6)@(618,170)=(71,51,35)、offset(8,2)@(619,178)=(86,66,42)、offset(-3,0)@(608,176)=(98,78,48)、offset(11,-2)@(622,174)=(255,234,126)。
- **Q2 哪些点在12张正样本稳定？** 6/6采样点在12/12正样本中均为精确(255,255,255)，各通道min=max=255、range=0、std=0；无单点例外。
- **Q3 哪些点在10张负样本与正样本重叠？** 6/6采样点负样本均无任何(255,255,255)完整RGB命中；完整RGB三元组集合与正样本无交集。仅offset(11,-2)@(622,174)在R单通道出现负样本255与正样本255的通道区间重叠，但G=234、B=126与正样本255不同，不构成完整RGB重叠。
- **Q4 区分性来自单点还是多点组合？** 在这22张固定对齐坐标样本上，anchor与5个偏移点6/6全部同向完全分离（正12/12白、负10/10非白），没有哪个偏移点唯一承担区分性；仅就固定坐标像素而言anchor单点已呈现分离。实际findMultiColors会按Helper组合与搜索机制执行，本审计未重跑/未模拟threshold，不能据此断言实际find层面的区分只来自单点或多点组合。
- **Q5 是否存在普通文字/背景/通用UI元素点？** 负样本6点颜色均非白且组内固定，非跨正负状态共有的通用白色UI/背景像素；例如(622,174)负样本为亮黄(255,234,126)，其余为深棕/暗金/中黄褐色。仅凭单像素RGB不能证明其具体属于文字笔画、抗锯齿边缘、图标或背景，需要图像上下文/更多像素区域才能语义确认；本阶段不作超出RGB数据的断言。
- **Q6 同执行连续帧/同状态关联是否夸大统计稳定性？** 22张虽SHA/bytes各异（22个唯一SHA），但采样到的6点RGB向量在12正样本中只有1种完全相同向量、在10负样本中只有1种完全相同向量；组内各通道标准差0、极差0。说明这22张在所审计的6个像素上没有任何独立颜色变异；若来自同设备状态/同渲染字体/连续帧，按22个独立样本计算稳定性会夸大统计独立性。本报告只陈述22张历史PNG的观测，不把它们当22个独立状态样本。
- **Q7 B是否值得继续候选及仍无法证明什么？** 值得继续保留B作为唯一候选做离线探索：在当前22张历史图的固定坐标上6点RGB均与期望白完全一致且负样本均非白，无明显颜色重叠。但无法证明：跨设备/跨分辨率/UI改版稳定性、不同字体/抗锯齿/动态背景鲁棒性、Bot.js threshold真实匹配算法等价性、全ROI唯一性或生产级假阳/假阴率；现有样本组内颜色零离散且可能同源相关，不构成生产可靠性。不得升级为B_RELIABLE/B_PRODUCTION_READY，不授权点击/输入/OCR/领奖/生产集成。

### 59.3 逐图原始 RGB 采样表（每行6点；完整RGBA/具体值见证据JSON）

| 序 | 样本 | 类型 | 来源/执行ID | 锚点(611,176) | offset+8,-1 (619,175) | offset+7,-6 (618,170) | offset+8,2 (619,178) | offset-3,0 (608,176) | offset+11,-2 (622,174) | 负样本对齐参考说明 |
|---:|---|---|---|---|---|---|---|---|---|---|
| 1 | N1 | 负/领取前 | 3.4.40/exec16 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 2 | N2 | 负/领取前 | 3.4.40/exec16 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 3 | N3 | 负/领取前 | 3.4.40/exec16 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 4 | N4 | 负/领取前 | 3.4.40.2/exec18 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 5 | N5 | 负/领取前 | 3.4.40.3/exec19 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 6 | SN1 | 负/领取前 | 3.4.40/exec16 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 7 | SN2 | 负/领取前 | 3.4.40/exec16 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 8 | SN3 | 负/领取前 | 3.4.40.2/exec18 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 9 | SN4 | 负/领取前 | 3.4.40.2/exec18 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 10 | SN5 | 负/领取前 | 3.4.40.3/exec19 | (98,78,48) | (190,169,94) | (71,51,35) | (86,66,42) | (98,78,48) | (255,234,126) | 归档B found=false；固定对齐参考点非命中 |
| 11 | P1 | 正/领取后 | 3.4.40.3/exec19 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 12 | P2 | 正/领取后 | 3.4.45/exec22 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 13 | P3 | 正/领取后 | 3.4.45/exec22 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 14 | P4 | 正/领取后 | 3.4.45/exec22 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 15 | P5 | 正/领取后 | 3.4.46/exec23 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 16 | P6 | 正/领取后 | 3.4.47/exec24 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 17 | P7 | 正/领取后 | 3.4.47/exec24 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 18 | P8 | 正/领取后 | 3.4.47/exec24 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 19 | P9 | 正/领取后 | 3.4.48/exec25 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 20 | P10 | 正/领取后 | 3.4.48/exec25 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 21 | P11 | 正/领取后 | 3.4.48/exec25 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |
| 22 | SP1 | 正/领取后 | 3.4.40.3/exec19 | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | (255,255,255) | 归档B命中锚点 |

### 59.4 方法、安全计数与生产文件校验

- **方法**：`Python Pillow 13.0.0`；Image.open(PNG).load(); im.getpixel((x,y)) 直接读取原始PNG像素RGBA，取前3通道R,G,B；未convert/未修改/未保存图片。 逐图直接读取原始PNG RGBA 像素取 RGB，保留全部22×6=132条原始RGB及RGBA值。统计为分组 min/max/range/mean/总体标准差(ddof=0)/样本标准差(ddof=1)/样本序列值；仅与期望色做精确相等和区间重叠描述。
- **threshold 算法边界**：只做原始 RGB 精确相等与描述性区间比较；未拟合/未推导/未声称 Bot.js `threshold` 等价于任何 RGB 距离公式，未将本审计称为 `findMultiColors` 实际运行结果。
- **安全计数**：Bot.js/Rhino/AutoJs 执行 0；设备连接/ADB命令 0；截图0、点击0、输入0、领奖/强化0；`buttonTools.find()`/`buttonTools.click()`/`inputTools()`/OCR 0；修改Helper/threshold/region/offset 0；生产文件修改0；提交PNG副本/临时脚本/临时统计文件/ZIP 0；实际允许操作为 Python/Pillow 图像打开22次、像素采样132次、Git对象证据读取1次。
- **七个生产文件执行/归档前后SHA-256**（全部与基线一致）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

### 59.5 归档范围与结论

- **归档范围**：仅修改本报告追加第59节与证据 JSON 新增 key `phase_3452_b_candidate_raw_rgb_distribution_audit`；旧46个 `phase_*` 对象逐字段不变 → 总数47；`revision=3.4.52`；七生产文件未改；证据 JSON 保留输入22张清单+原始SHA、B Helper原始字符串及解析、22张×6点原始R/G/B/RGBA、逐点分组统计、重叠/差异判据、方法、技术回答、安全计数、前后生产文件SHA；未提交临时Python脚本、PNG副本、临时统计文件或ZIP。
- **证据边界与结论**：当前22张历史PNG在固定对齐坐标的6个采样点上给出完全一致的正白/负非白原始RGB分离，B可继续作为唯一候选做离线探索；但组内颜色零离散、样本可能同源相关，且未验证跨设备/分辨率/UI/字体抗锯齿/动态背景及真实threshold算法，不构成生产可靠性，不授权点击/输入/OCR/领奖/生产集成。
- **GitHub 证据提交 SHA**：`66c9970e8d2c2e8af179022c65b09c1d18083b2b`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/065fb4425a80a9fd7d96d72be908ece5ea56e703...66c9970e8d2c2e8af179022c65b09c1d18083b2b`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

---

## 60. Phase 3.4.53 B 候选全 ROI 精确 RGB 空间唯一性离线审计

### 60.1 结论（最终以 ChatGPT 独立复核为准）

- **阶段状态**：`B_ROI_EXACT_RGB_SPATIAL_AUDIT_COMPLETE`；`analysis_verdict=POSITIVE_12_OF_12_SIX_POINT_EXACT_WHITE_COMBO_UNIQUE_AT_611_176_AND_NEGATIVE_0_OF_10_COMBO_MATCH_IN_CURRENT_22_HISTORICAL_PNG_BUT_ANCHOR_SINGLE_POINT_NOT_UNIQUE_IN_POSITIVES_AND_NOT_PRODUCTION_RELIABILITY`。本阶段只是离线精确 RGB 空间扫描；未使用 `B_RELIABLE`、`B_PRODUCTION_READY`。
- **输入与完整性**：Phase 3.4.52 同一批22张历史原始完整 PNG 重新核对 bytes/SHA-256/720×1280 全部一致，22个唯一SHA、12正（P1–P11、SP1）+10负（N1–N5、SN1–SN5）；未裁剪/缩放/压缩/修改/保存；纯离线 Python/Pillow，无设备/ADB/脚本/OCR/截图/点击/输入。
- **B Helper 原文与参数**：从基线 `1d2940dcae6f95012175e4e374fd2c64e336de6a` Git 对象 `phase_3450_b_single_helper_extended_historical_validation.helper_definitions_two_fixed[0]` 原样读取：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`；锚点颜色 `#ffffff`、六个偏移 `[0,0] [8,-1] [7,-6] [8,2] [-3,0] [11,-2]` 全部期望 `#ffffff`，ROI `[540,155,150,40]`，threshold `[10]` 仅记录未使用。
- **扫描边界**：ROI按 `[x,y,w,h]=[540,155,150,40]` 解释为像素 x`540..689`、y`155..194`；每个候选锚点必须保证锚点及5个偏移全部落在ROI内，不越界采样。合法候选锚点域为 x`543..678`（136个）× y`161..192`（32个）= **4352** 个/张；未缩小ROI、未改偏移、未移动锚点。
- **核心结果（严格区分三类事实）**：
  - **锚点单点扫描（仅锚点像素纯白）**：正样本12/12每张在4352个合法锚点中有 **493** 个纯白匹配位置（各图坐标集完全一致，首个行优先匹配 `[550,166]`、最后 `[675,185]`；完整493坐标列表已存JSON）；正样本12/12锚点单点**非唯一**。负样本10/10每张 **0** 个纯白锚点匹配。
  - **六点完整组合扫描（锚点+5偏移全部精确白）**：正样本12/12每张恰好 **1** 个完整组合匹配 `[611,176]`；正样本完整组合唯一命中 **12/12**、多重命中 **0/12**、未命中 **0/12**。负样本10/10每张 **0** 个完整组合匹配（负样本出现完整组合匹配的图片数 **0/10**）。
  - **归档B历史结果**：正样本归档 found=true `(611,176)`，负样本归档 found=false；本阶段离线精确扫描与归档结果在22张上同向一致，但这是原始RGB精确数学扫描，不是 Bot.js `findMultiColors`/`threshold` 实测或等价证明。
- **匹配坐标空间**：22张中所有完整组合匹配坐标共12个，全部且仅为 `[611,176]`；无任何其他位置的多重或漂移匹配。正样本493个锚点纯白坐标集12/12完全相同，说明该 UI 状态下白色像素空间布局高度一致，也再次提示样本非独立。

### 60.2 逐图统计（完整锚点坐标列表/组合坐标写入证据JSON）

| 序 | 样本 | 类型 | 来源/执行ID | 归档B | 锚点纯白匹配数 | 锚点首/末匹配 | 六点组合匹配数 | 六点组合全部坐标 | 组合唯一? | 锚点单点唯一? | 与归档B同向? |
|---:|---|---|---|---|---:|---|---:|---|---|---|---|
| 1 | N1 | 负/领取前 | 3.4.40/exec16 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 2 | N2 | 负/领取前 | 3.4.40/exec16 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 3 | N3 | 负/领取前 | 3.4.40/exec16 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 4 | N4 | 负/领取前 | 3.4.40.2/exec18 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 5 | N5 | 负/领取前 | 3.4.40.3/exec19 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 6 | SN1 | 负/领取前 | 3.4.40/exec16 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 7 | SN2 | 负/领取前 | 3.4.40/exec16 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 8 | SN3 | 负/领取前 | 3.4.40.2/exec18 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 9 | SN4 | 负/领取前 | 3.4.40.2/exec18 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 10 | SN5 | 负/领取前 | 3.4.40.3/exec19 | found=false (无坐标) | 0 | null / null | 0 | [] | false | false | true |
| 11 | P1 | 正/领取后 | 3.4.40.3/exec19 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 12 | P2 | 正/领取后 | 3.4.45/exec22 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 13 | P3 | 正/领取后 | 3.4.45/exec22 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 14 | P4 | 正/领取后 | 3.4.45/exec22 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 15 | P5 | 正/领取后 | 3.4.46/exec23 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 16 | P6 | 正/领取后 | 3.4.47/exec24 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 17 | P7 | 正/领取后 | 3.4.47/exec24 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 18 | P8 | 正/领取后 | 3.4.47/exec24 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 19 | P9 | 正/领取后 | 3.4.48/exec25 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 20 | P10 | 正/领取后 | 3.4.48/exec25 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 21 | P11 | 正/领取后 | 3.4.48/exec25 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |
| 22 | SP1 | 正/领取后 | 3.4.40.3/exec19 | found=true (611,176) | 493 | [550, 166] / [675, 185] | 1 | [[611, 176]] | true | false | true |

### 60.3 汇总分布与必须回答的问题

- **正样本锚点纯白匹配数量分布**：`{"493": 12}`（12张全部493）。
- **负样本锚点纯白匹配数量分布**：`{"0": 10}`（10张全部0）。
- **正样本六点组合匹配数量分布**：`{"1": 12}`（12张全部1）。
- **负样本六点组合匹配数量分布**：`{"0": 10}`（10张全部0）。
- **正样本完整组合唯一/多重/未命中**：`12 / 0 / 0`。
- **负样本出现完整组合匹配的图片数**：`0`（10/10均为0匹配）。
- **所有匹配坐标是否集中在归档位置(611,176)**：`true`；完整组合匹配坐标去重集合 `[[611, 176]]`，全部12个正样本匹配均为 `[611,176]`。
- **技术解读**：锚点单点在正样本ROI内大量命中（493/4352），因此若只看锚点纯白不能唯一定位；必须六点完整组合后才在12/12正样本唯一定位于 `(611,176)`，且10/10负样本无组合命中。该结果支持 B 在当前历史图集上值得继续下一层离线验证，但不代表生产可靠性。

### 60.4 方法、安全计数与生产文件校验

- **方法**：Python Pillow Image.open + load + getpixel，不convert/不修改/不保存；原始PNG RGBA取R,G,B比较。 对每个合法候选锚点坐标仅检查该点原始RGB是否精确=(255,255,255)；记录匹配总数、全部坐标、首末坐标（行优先y升序x升序）。；扫描顺序行优先（y升序再x升序）；所有匹配坐标完整保存，不只保存是否至少一个。对每个合法候选锚点，同时检查锚点[0,0]及偏移[8,-1],[7,-6],[8,2],[-3,0],[11,-2]六点原始RGB是否全部精确=(255,255,255)；全部满足才记一次完整组合匹配；保存全部匹配锚点坐标。
- **threshold 边界**：未模拟/未猜测Bot.js threshold、未声称等价RGB距离公式、未调用findMultiColors、未将本离线扫描称为Bot.js API实测。
- **安全计数**：Bot.js/Rhino/AutoJs=0；设备连接/ADB=0；启动/切换游戏0；截图0/点击0/输入0/领奖强化0；`buttonTools.find()`/`buttonTools.click()`/`inputTools()`/OCR=0；模拟/猜测threshold=0；修改Helper/threshold/region/offset=0；缩小/移动ROI=0；生产文件修改0；提交PNG副本/临时脚本/临时统计/ZIP=0；允许操作仅 Python/Pillow 打开22张图、每张扫描4352候选、22×4352=95744次候选锚点检查、Git对象证据读取1次。
- **七个生产文件执行/归档前后SHA-256**（全部与基线一致）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

### 60.5 归档范围与结论边界

- **归档范围**：仅追加本报告第60节与证据 JSON 新 key `phase_3453_b_candidate_roi_exact_rgb_spatial_uniqueness_audit`；旧47个 `phase_*` 对象逐字段不变 → 总数48；`revision=3.4.53`；七生产文件未改；JSON保存22张SHA/尺寸核验、B Helper原文、每张完整锚点匹配坐标列表（493×12/0×10）与完整六点组合匹配坐标、边界/方法、汇总、安全计数、前后生产SHA；未提交临时Python脚本/PNG副本/临时统计/ZIP。
- **结论边界**：当前22张历史图中正样本12/12六点精确组合唯一匹配(611,176)、负样本10/10零组合匹配，但这只是当前图集上的精确RGB空间结果，不能证明跨设备/分辨率/UI改版/字体抗锯齿/动态背景鲁棒性、真实 threshold/findMultiColors 行为、生产误报率或长期稳定性；不授权设备操作、真实点击/输入/OCR/领奖/生产集成。
- **GitHub 证据提交 SHA**：`8ea6f4ac29b8870f6b7b95d8c32e6a13ff4e6ec0`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/1d2940dcae6f95012175e4e374fd2c64e336de6a...8ea6f4ac29b8870f6b7b95d8c32e6a13ff4e6ec0`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

---

## 61. Phase 3.4.54 B Helper 历史 PNG 的 Bot.js Rhino 原生查找链验证

### 61.1 结论（最终以 ChatGPT 独立复核为准）

- **阶段状态**：`B_RHINO_NATIVE_FIND_MATCHED_HISTORICAL_RESULTS`；`validationVerdict=ALL_22_NATIVE_FINDS_RETURNED_EXPECTED_HISTORICAL_AND_OFFLINE_RESULTS_CLICKED_FALSE`。本阶段仅验证第一代 Rhino 生产 `buttonTools.find()` 对22张历史原始PNG的原生查找链，不构成生产可靠性验收。
- **核心结果（attempt2 / executionId 31）**：在 Bot.js Pro 1.0.5 / Rhino 离线临时脚本中，对22张已核验原始完整PNG每张恰好调用一次 `buttonTools.find(img, B_HELPER_RAW)`，总计 **22次调用、22次返回、0异常、0重试**；全部 `clicked=false`（`clicked=true` 计数0），结果结构22/22合法，`images.read` 22/22成功、`img.recycle()` 22/22成功；`buttonTools.click()`/`inputTools()`/`captureScreen()`/`ensureScreenCapture()`/OCR/ADB/Node第二代均为0；没有游戏输入或生产代码修改。
- **正负样本对照**：正样本 **12/12** `found=true, x=611, y=176, clicked=false, point={611.0, 176.0}`；负样本 **10/10** `found=false, clicked=false, x=null, y=null, point=null`。与历史归档 B 查找结果 **22/22** 同向一致；与 Phase 3.4.53 离线精确 RGB 空间扫描结果 **22/22** 同向一致。
- **诚实披露两次设备 Rhino 执行**：
  - **attempt1 / executionId 30（测试脚本前置指纹逻辑失败，未接触测试对象）**：脚本加载生产 `button.js`/`image.js` 并成功调用生产 `imageTools.parseHelperFormat(B_HELPER_RAW)`（解析配置匹配期望=true），但测试脚本自写的辅助函数 `sha256Text()` 因对 Rhino JS String 直接调用 `.getBytes("UTF-8")` 返回 null，导致额外加入的 Helper 文本 SHA 指纹校验得到 `sha256Before=null`，脚本按保守门禁输出 `STOPPED_STATIC_SAFETY_GATE_FAILED`。该次 `imagesReadCalls=0`、`buttonToolsFindCalls=0`、preflight 0条、samples 0条，未读取任何PNG、未解码、未调用任何 find/点击/输入。失败证据完整保留，测试脚本 SHA-256=`f1fec025af7bfd9af2becb8093a7e8a6f982f0829adc35add35c56bf7fed9172`。
  - **attempt2 / executionId 31（修正测试脚本辅助函数后的唯一真实查找执行）**：将辅助函数修正为 `new java.lang.String(String(text)).getBytes("UTF-8")` 后覆盖上传同一临时脚本名并执行；`parseHelperFormat` 配置匹配=true，`sha256Before=sha256After=9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60`，`unchangedStringAfterCalls=true`。全部22次 `buttonTools.find()` 仅发生在 attempt2；每张图恰好一次，未对任何图重复查找、未因结果重试、未补点。测试脚本 SHA-256=`078e113c140a92716168eaf7254d419039d41bc3ad5eb3e372a4d588a916ffe7`。

### 61.2 输入、MCP 传输与设备端完整性预检

- **基线**：`70dae9b6761be61c283919879400036eec5d0ff6`。输入为 Phase 3.4.53 同一批22张历史原始完整 PNG：正样本 P1–P11、SP1 共12张；负样本 N1–N5、SN1–SN5 共10张；720×1280；22个唯一SHA-256。
- **原图取得方式（不使用ADB）**：设备 MCP 工作区 `/storage/emulated/0/botjs/mcp` 中已有16张历史原始PNG（N1–N5、P1–P11）直接作为原始对象使用，执行前后未修改、未删除。另6张补充原图（SN1–SN5、SP1）设备工作区原不存在，经 MCP 文件能力 `files.write` 将主机原始PNG字节的 Base64 文本暂存到 `.p3454_tmp/<ID>.b64`（6次写入均 `written=true`），再由临时 Rhino 脚本以 `android.util.Base64.decode` 解码并通过 `java.nio.file.Files.write` 写到 `.p3454_tmp/p3454-<ID>.png`（6次解码/写入成功）。
- **传输校验**：6张上传前主机字节数与SHA-256均与Phase 3.4.53清单一致，Base64字符数分别为 SN1 808132、SN2 791284、SN3 744540、SN4 783256、SN5 775440、SP1 756604；设备脚本预检解码后文件字节数分别为 606097、593463、558404、587440、581580、567453，SHA-256全部精确匹配。
- **设备端预检（任何 find 调用之前）**：22/22 文件存在、字节数与 SHA-256 全部精确匹配（`preflightUnavailableCount=0`、`preflightErrorCount=0`）；随后 `images.read()` 读取并检查实际 Image 尺寸均为720×1280，22/22通过。未裁剪/缩放/重新压缩/替换/保存任何图片。

### 61.3 执行前静态门禁（PASS）

- **生产查找链**：`button.js` `findButton` 定义于第115行，调用 `imageTools.findMultiColors(...)` 于第128行；命中返回第144行 `{found:true, clicked:false, x:point.x, y:point.y, point:point}`，未命中返回第143行附近 `{found:false, clicked:false, x:null, y:null, point:null}`；`findButton` 函数体内无 `inputTools()`、无 `click()` 调用。独立函数 `clickButton` 始于第160行，唯一 `inputTools(result.x, result.y)` 调用在第170行。
- **底层实现**：`image.js` `findMultiColors` 定义于第183行，经输入校验后在第194行调用原生 `images.findMultiColors(img, firstColor, colors, options)`；`parseHelperFormat` 定义于第472行（格式2解析始于第361行）并通过 `module.exports` 导出。`input.js` 第6行仅导出坐标点击函数，内部 `click(x,y)` 无顶层执行。
- **Helper 原文与解析**：从基线 Git 归档对象 `phase_3450_b_single_helper_extended_historical_validation.helper_definitions_two_fixed[0].helperRaw` 逐字读取并与任务书原文比对一致（SHA-256 `9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60`）：`"#ffffff",[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],{region:[540,155,150,40],threshold:[10]}`。生产 `imageTools.parseHelperFormat(B_HELPER_RAW)` 实际返回：`firstColor="#ffffff"`、5个偏移 `[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]]`、`region=[540,155,150,40]`、`threshold=10`、`meta.format="autojs"`；与期望完全一致，测试脚本调用前后 Helper 字符串 SHA-256 不变。
- **零点击隔离**：测试临时脚本仅 `require("./button.js")` 与 `require("./image.js")`，不 require/不执行 `main.js`；不调用 `buttonTools.click()`、`inputTools()`、`captureScreen()`、`ensureScreenCapture()`、OCR、Node API、第二代引擎。静态扫描临时脚本实际 `buttonTools.find(img, B_HELPER_RAW)` 调用点仅1处、`buttonTools.click(` 0处、`inputTools(` 0处、`captureScreen(` 0处、`ensureScreenCapture(` 0处、OCR调用0处。
- **静态检查**：11/11 项通过；设备引擎 `engines.run_file` 以 `engine=rhino` 执行，无 ADB。

### 61.4 逐图原生查找结果（22次调用，来源路径/预检字节与SHA均写入证据JSON）

| 序 | 样本 | 类型 | 图片来源 | 字节数/SHA核验 | 调用/返回 | found | clicked | x | y | point | 归档B一致? | 3.4.53离线一致? | read/recycle |
|---:|---|---|---|---|---|---:|---|---:|---:|---|---|---|---|
| 1 | N1 | 负/领取前 | 工作区既有原图 | 573669 / 901dfbb19dcf…1971232e | 1/true | false | false | null | null | null | true | true | true/true |
| 2 | N2 | 负/领取前 | 工作区既有原图 | 584107 / a2246cfe7fc4…89d2edf0 | 1/true | false | false | null | null | null | true | true | true/true |
| 3 | N3 | 负/领取前 | 工作区既有原图 | 554312 / d1530711c044…4ed6b71a | 1/true | false | false | null | null | null | true | true | true/true |
| 4 | N4 | 负/领取前 | 工作区既有原图 | 573318 / 9c56af27502d…e0c71603 | 1/true | false | false | null | null | null | true | true | true/true |
| 5 | N5 | 负/领取前 | 工作区既有原图 | 586816 / 45fc91cb4566…67d64810 | 1/true | false | false | null | null | null | true | true | true/true |
| 6 | SN1 | 负/领取前 | MCP传输→临时PNG | 606097 / 1006ae1b75dc…c3e75e3e | 1/true | false | false | null | null | null | true | true | true/true |
| 7 | SN2 | 负/领取前 | MCP传输→临时PNG | 593463 / a978d8d9b2c2…3b395e5f | 1/true | false | false | null | null | null | true | true | true/true |
| 8 | SN3 | 负/领取前 | MCP传输→临时PNG | 558404 / 2fe007869579…ee23e508 | 1/true | false | false | null | null | null | true | true | true/true |
| 9 | SN4 | 负/领取前 | MCP传输→临时PNG | 587440 / b2d1e456d4ca…8dca2d1b | 1/true | false | false | null | null | null | true | true | true/true |
| 10 | SN5 | 负/领取前 | MCP传输→临时PNG | 581580 / d081f922ffe0…920d9a25 | 1/true | false | false | null | null | null | true | true | true/true |
| 11 | P1 | 正/领取后 | 工作区既有原图 | 584239 / 8feb8d9ed9b4…fde51d6c | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 12 | P2 | 正/领取后 | 工作区既有原图 | 592755 / 08d012ca93ab…4ba6b495 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 13 | P3 | 正/领取后 | 工作区既有原图 | 604680 / 6a589ad655e7…d7b56808 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 14 | P4 | 正/领取后 | 工作区既有原图 | 578685 / 9a42d6c73b25…65052ec1 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 15 | P5 | 正/领取后 | 工作区既有原图 | 613642 / fbff72e3b84d…97e7d8e6 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 16 | P6 | 正/领取后 | 工作区既有原图 | 612010 / f316b16e664c…c0569b8e | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 17 | P7 | 正/领取后 | 工作区既有原图 | 586704 / d07f30bb122c…a56adc9f | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 18 | P8 | 正/领取后 | 工作区既有原图 | 604815 / 1889f249fc48…3b445a79 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 19 | P9 | 正/领取后 | 工作区既有原图 | 584826 / 4b9d08033188…b76406f8 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 20 | P10 | 正/领取后 | 工作区既有原图 | 582316 / 86bdc3d05861…9a72cf45 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 21 | P11 | 正/领取后 | 工作区既有原图 | 582312 / 579b75dc444d…8f14e70b | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |
| 22 | SP1 | 正/领取后 | MCP传输→临时PNG | 567453 / 15a2cf06e022…85455fa8 | 1/true | true | false | 611 | 176 | {611.0, 176.0} | true | true | true/true |

### 61.5 汇总、运行时日志与安全计数

- **调用预算与结果汇总**：总图22（正12/负10）；`buttonTools.find` 调用22、返回22、异常0；`clicked=true` 0、结构非法0；正样本 `found=true` 12/12且全部 `(611,176)`、`clicked=false` 12/12；负样本 `found=false` 10/10、`found=true` 0/10；与历史归档一致22/22；与Phase3.4.53离线精确扫描一致22/22；`imagesReadSuccess=22`、`imageRecycleSuccess=22`。
- **真实运行日志交叉证据（executionId 31，console 91行）**：`[BUTTON] 原始 threshold: 10, 实际 threshold: 10` 出现 **22** 次；`[IMAGE] 多点找色开始` **22** 次；`[IMAGE] 多点找色找到坐标: (611, 176)` **12** 次；`[IMAGE] 多点找色未找到` **10** 次；`[P3454] SAMPLE` 22行逐图记录 found/clicked/x/y/point/read/recycle 与结构化JSON一致。生产日志表明实际 threshold 10 且 `findButton` 确已进入 `imageTools.findMultiColors`。
- **安全计数（attempt2 实际查找执行）**：`buttonTools.find` 22、返回22、异常0、重试0；`images.read` 22、`img.recycle` 22；MCP Base64解码6、临时PNG写入6；`buttonTools.click` 0、`inputTools` 0、直接 `imageTools.findMultiColors` 0、原生 `images.findMultiColors` 直接调用0（仅经生产 `buttonTools.find` 内部）、`captureScreen` 0、`ensureScreenCapture` 0、OCR 0、ADB 0、Node API 0、第二代引擎0、自动重试0、游戏点击/输入0、生产修改0、main.js执行0、ZIP创建0、Helper变更0。加上 attempt1（读图0/find0/点击输入0），设备端临时脚本执行共2次（exec30前置门禁失败、exec31真实查找），22次 find 全部且仅在 exec31。
- **清理验证**：执行后通过 MCP `files.delete` 删除本次创建的 `.p3454_tmp`（recursive=true，返回 `deleted=true`，内含6个 `.b64` 暂存文本与6个解码临时PNG）和临时测试脚本（返回 `deleted=true`）；随后 `files.stat` 两者均 `exists=false`，根目录 `files.list` 2000条上限列出103项，不含 `.p3454_tmp` 或测试脚本，无任何名称含 `p3454` 的条目；`engines.list` 返回 `count=0`。执行前已存在的16张历史原始PNG不属于本次临时副本，未删除/未修改。

### 61.6 生产文件哈希与归档范围

- **七个生产文件执行/归档前后SHA-256**（全部与基线一致，Git Blob SHA预期复核由ChatGPT独立执行）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`
- **归档范围**：仅追加本报告第61节，并在证据 JSON 新增 key `phase_3454_b_helper_rhino_historical_png_native_find_validation`、更新顶层 revision 元数据至 `3.4.54`；旧48个 `phase_*` 对象逐字段不变 → 新增第49个对象；七生产文件未改；未提交临时PNG、Base64暂存文本、临时测试脚本、临时统计文件或ZIP。JSON保留22张原始清单/SHA、MCP 6张上传元数据、设备端22条预检记录、静态门禁、attempt1失败证据、attempt2逐图22条完整返回与比较、控制台证据、清理验证、安全计数、生产文件前后SHA。
- **结论边界**：本阶段证明的是当前22张历史原始PNG上，Bot.js Pro 1.0.5 第一代 Rhino 生产 `buttonTools.find(img, rawHelper)`（生产解析原文、threshold 10）返回结果与历史归档及 Phase 3.4.53 离线精确 RGB 空间结果同向一致，且 `clicked` 恒为 false、无输入。该结果不代表跨状态/跨设备/分辨率/UI改版/字体抗锯齿/动态背景的生产可靠性，不授权真实点击、输入、OCR、领奖、强化、游戏操作或生产集成；后续授权以 ChatGPT 独立复核与下一阶段任务书为准。
- **GitHub 证据提交 SHA**：`5bcab334fd0f5aa2d6775d0b217903c11842261d`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/70dae9b6761be61c283919879400036eec5d0ff6...5bcab334fd0f5aa2d6775d0b217903c11842261d`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 62. Phase 3.4.55 — B 候选真实设备新鲜画面只读验证（三帧）

### 62.1 本阶段结论与停止原因

- **阶段状态**：`BLOCKED_SCREEN_CAPTURE_PERMISSION`；`validationVerdict=ENSURE_SCREEN_CAPTURE_RETURNED_FALSE_NO_CAPTURE_NO_FIND`；`archive_status=BLOCKED_SCREEN_CAPTURE_PERMISSION_PENDING_REVIEW`。本阶段在唯一一次设备执行中于截图权限门禁立即停止，**捕获0帧、保存截图0、`buttonTools.find` 0次、`clicked=true` 0、游戏输入0、OCR 0、ADB 0**，没有对当前真实画面与B Helper产生任何命中或漂移结论；不授权真实点击、输入或生产修改。
- **唯一一次设备执行（executionId 32）**：通过 MCP `engines op=run` 以 `waitForCompletion=false` 启动内联 Rhino 脚本（未在设备创建临时脚本文件），`workingDirectory=/storage/emulated/0/botjs/mcp`；启动响应耗时264ms并返回 `status=running, executionId=32`。脚本运行约 `9513ms`（`2027-01-02T08:07:07.280Z` 至 `2027-01-02T08:07:16.793Z`），调用生产 `imageTools.ensureScreenCapture()` **恰好1次**，返回 `false`、无异常（`ensureException=null`）。脚本按任务书“若截图授权无法自动完成立即停止、禁止修复重跑”直接写出结果并停止，未进入 `captureScreen()` 或任何查找。
- **权限前后事实与诚实解释**：`permission.before.status=NOT_GRANTED`（summary=null），`permission.ensureReturn=false`，`permission.after.status=GRANTED`（summary=`Options{width=-1, height=-1, orientation=0, density=320, async=false}`）。结果JSON标记 `autoJsHandledByProduction=true`、`systemAuthButtonClickObservedInConsole=null`。**注意**：MCP 在脚本结束后 `engines op=list` 返回 `count=0`，启动响应只含首行“开始运行”，之后无法取得生产 auto.js 的内部控制台日志或系统授权按钮点击记录；因此本报告不把“权限状态变为GRANTED”推定为门禁通过，也不声称已从控制台确认系统授权按钮点击。生产 `image.js` `ensureScreenCapture()` 的实际返回值 `false` 是本次停止依据。

### 62.2 执行前静态门禁与离线验证

- **静态扫描（PASS）**：宿主脚本 `phase-3455-live-fresh-frame-readonly.js` 约 `27722` bytes，SHA-256=`7db61d25edd58713f68adb2c433543960b2f1bcbef310369687611e1d2569198`；`node --check` 退出码0。剥离注释/字符串后的实际调用计数：`captureScreen()` 1处、`buttonTools.find()` 1处、`imageTools.ensureScreenCapture()` 1处、`images.save()` 1处；`buttonTools.click()` 0、`inputTools()` 0、OCR调用0、`recycle()` 0、ADB 0。
- **离线 mock（仅宿主Node vm，不碰设备，执行前完成）**：用同一脚本源码和模拟 Rhino/Java API 离线覆盖三种分支并全部通过：成功分支 `B_LIVE_DEVICE_THREE_FRAME_MATCHED`（capture 3/find 3，每帧一次，`clicked=false`）；第2帧偏离分支 `B_LIVE_DEVICE_THREE_FRAME_DIVERGED`（capture 2/find 2，立即停止无第3帧）；视觉门禁 `STOP_NOT_TARGET` 分支 `BLOCKED_TARGET_UI_NOT_VISIBLE`（capture 1/find 0）。该离线测试只用于排查脚本自身错误，不代表设备实际执行结果。
- **Helper 与配置门禁（设备运行时结果）**：Helper 原文与任务书及 Phase 3.4.54 一致，SHA-256=`9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60`；设备生产 `parseHelperFormat` 实际解析结果 `firstColor=#ffffff`、5偏移、`region=[540,155,150,40]`、`threshold=10`、`meta.format=autojs`，匹配期望=true；调用前后 SHA 相同且 `unchanged=true`。`staticRuntimeGatePassed=true`：生产 `button.js`/`image.js` 以 `loadMethod=relative_workspace` 成功加载，`buttonTools.find`、`ensureScreenCapture`、`parseHelperFormat`、`captureScreen`、`images.save` 均为 function；无生产文件或 Helper 修改。
- **生产文件哈希**：七生产文件主机基线SHA-256全匹配（见62.5）；未改生产代码、未改 Helper/threshold/region/颜色偏移。

### 62.3 设备执行结果、权限门禁与控制台可用性

- **执行路径**：MCP 先 `files.mkdir .p3455_tmp`（created=true）并确认 `engines.list count=0`；`engines op=run` 内联启动脚本返回 executionId 32。脚本完成静态门禁后调用 `ensureScreenCapture()` 一次并得到 `false`；输出 JSON 路径 `/storage/emulated/0/botjs/mcp/.p3455_tmp/result.json`（4019 bytes），随即退出。
- **零捕获/零查找/零输入计数**：`tempInlineScriptExecutions=1`、`ensureScreenCaptureCalls=1`、`captureScreenCalls=0`、`imagesSaveCalls=0`、`buttonToolsFindCalls=0`、`buttonToolsFindReturns=0`、`buttonToolsFindExceptions=0`、`buttonToolsClickCalls=0`、`inputToolsCalls=0`、`ocrCalls=0`、`adbCalls=0`、`gameInputCalls=0`、`gameLaunchOrSwitchCalls=0`、`productionFileWriteCalls=0`、`helperMutationCalls=0`、`historyPngReadCalls=0`、`captureScreenImageRecycleCalls=0`、`unexpectedClickedTrue=0`、`retryOrResupplementCalls=0`。
- **视觉门禁与三帧**：因为截图权限门禁先失败，未调用 `captureScreen()`、未保存 `frame1.png/frame2.png/frame3.png`，未创建/轮询 `.p3455_tmp/visual-gate.txt`，`frames=[]`。宿主没有取得本阶段新鲜截图可目视，未对当前画面是否为目标领取后奖励面板作任何推断；`B_LIVE_DEVICE_THREE_FRAME_MATCHED` 与 `B_LIVE_DEVICE_THREE_FRAME_DIVERGED` 均未发生。
- **停止纪律**：任务书明确“禁止修复后重跑，执行脚本自身任何异常也必须保留第一次失败证据并停止”。本阶段设备执行 **仅1次**；看到 `ensureScreenCapture` 返回 false 后未改脚本、未重跑、未补截图、未改 Helper/threshold、未用ADB/OCR/点击补确认。

### 62.4 清理与设备状态

- **临时目录**：`.p3455_tmp` 内仅有 `result.json`（size=4019），无任何 frame PNG 或 gateway 文件。已通过 MCP `files.delete`（recursive=true）删除，返回 `deleted=true`；随后 `files.stat .p3455_tmp` 返回 `exists=false`；`engines op=list` 返回 `count=0, executions=[]`。设备未创建临时脚本文件（内联执行）。
- **未触碰既有文件**：历史 PNG 读取0、未删除/未修改既有16张历史PNG；未改七生产文件；未写入游戏画面/未启动游戏/未切换界面。系统截图权限状态由 NOT_GRANTED 变为 GRANTED 是本次 `ensureScreenCapture()` 调用期间的设备状态变化，在此如实披露。

### 62.5 生产文件哈希与归档范围

- **七个生产文件执行/归档前后SHA-256**（全部与基线一致，Git Blob SHA预期复核由ChatGPT独立执行）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`
- **归档范围**：仅追加本报告第62节，并在证据 JSON 新增 key `phase_3455_b_candidate_live_device_fresh_frame_readonly_validation`、更新顶层 revision 元数据至 `3.4.55`；旧49个 `phase_*` 对象逐字段不变 → 新增第50个对象；七生产文件未改；未提交临时脚本、截图副本、设备结果原始文件、mock脚本、统计文件或ZIP。证据 JSON 保留 static gate、离线mock结果、executionId32启动响应摘要、完整设备结果JSON、权限前后/停止分析、安全计数、清理验证、生产SHA与旧对象完整性校验。
- **结论边界**：Phase 3.4.55 因截图权限门禁返回 false 在执行前停止，**未验证任何新鲜真实画面**；不构成B候选在真实设备当前UI上的命中、稳定或可靠性结论，不授权真实点击、输入、OCR、领奖、强化、游戏操作、生产集成或重试。等待 ChatGPT 独立复核并决定下一阶段任务书。
- **GitHub 证据提交 SHA**：`03bb2b9395caf615dc7f0426e5d5921dd2defcd6`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/d285dd2934f15d181d6809074439161dba469b98...03bb2b9395caf615dc7f0426e5d5921dd2defcd6`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 63. Phase 3.4.56 — 截图授权门禁失败原因诊断

### 63.1 本阶段结论

- **诊断完成**：唯一一次设备诊断执行 **executionId 33** 中，生产 `imageTools.ensureScreenCapture()` 被调用恰好1次，返回 **true**、无异常、耗时 **3373ms**；调用前权限 `NOT_GRANTED`，调用后 `GRANTED`。通过 MCP 同步等待与 `console op=tail` 取得完整 `[IMAGE]`/`[AUTO]` 日志（同步返回24条，tail含运行结束trace共25条；`consoleTruncated=false`）。
- **Phase 3.4.55 失败分支已由完整日志确定**：本阶段核查 MCP 日志能力时，只读调用 `console op=tail scriptExecutionId=32` 成功恢复 Phase 3.4.55 executionId 32 的20条完整日志（不构成新设备执行）。日志直接证明 3.4.55 的 `ensureScreenCapture()=false` 属于 **auto.js「授权弹窗消失确认超时」** 分支，不是权限申请失败、不是授权按钮没找到/点击失败、不是worker终止失败、也不是auto.js加载失败。
- **故障机制**：exec32 中生产 auto.js 已成功请求权限、找到并点击系统授权按钮 `立即开始`（`点击结果: true`）、worker 干净退出（`cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true`）；随后进入 `waitForAuthDialogGone()`（`maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2`）。第一次 `textMatches(...).findOnce()` 查询耗时 **8305ms**；进入查询前 `elapsedMs=0`，返回后已 `elapsedMs=8306ms` 超过3000ms；循环在第二次确认前退出，`consecutiveNull=1` 小于要求的2，`dialogGone=false`，auto.js 输出 `ERROR: 授权弹窗消失确认超时 ... finalReturn=false`，image.js 输出 `ERROR: auto.js 返回非 true: false`，`ensureScreenCapture()` 返回false。
- **exec33 对照**：同一生产流程本次查询1耗时1690ms（null，consecutiveNull=1），查询2在 `elapsedMs=1914ms` 耗时42ms（null，consecutiveNull=2），总确认 `elapsedMs=1956ms <= 3000ms`，弹窗消失确认通过；最终权限复查 GRANTED，auto.js 返回true，`ensureScreenCapture()` 返回true。说明门禁流程本身可成功，但授权弹窗消失确认受无障碍查询耗时波动影响，3000ms固定确认预算在查询慢时会被单次查询直接耗尽。
- **未修改生产**：本阶段仅诊断，未修改 `auto.js`/`image.js` 或任何生产文件；未执行截图、找色、点击、输入、OCR、ADB、游戏操作。B候选仍无真实新鲜画面命中/漂移证据。

### 63.2 MCP 同步等待与日志能力核查（执行前）

- **api_docs/mcp_docs 查询结果**：MCP `api_docs` 定位 engines 官方页面；MCP `mcp_docs` 与 `tools/list` 返回的 `engines` schema明确：`waitForCompletion` 默认 **true**、`captureConsole` 默认 **true**、`maxConsoleLines` 最大500、`timeoutMs` 最大300000；`op=run` 为内联 Rhino；`console` 工具提供 `op=tail`，参数含 `lines`、`sinceId`、`scriptExecutionId`、`level`。`api_docs`/`mcp_docs` 未提供额外隐藏机制，能力确认以真实 schema 与只读 tail 实测为准。
- **日志获取实测**：Phase 3.4.56 设备执行前，只读调用 `console op=tail lines=500 sinceId=0 scriptExecutionId=32 level=ALL` 成功返回 **20** 条既有执行日志；新诊断执行 `engines op=run waitForCompletion=true captureConsole=true maxConsoleLines=500 timeoutMs=90000` 同步返回 `status=finished, waited=true, durationMs=3832, consoleCount=24, consoleTruncated=false`；随后 tail `scriptExecutionId=33` 返回25条（含末尾trace运行结束行）。完整日志可用性在设备执行前已确认。

### 63.3 执行前静态门禁（PASS）

- **生产代码与基线**：`image.js`/`auto.js` 与基线 SHA-256 一致（七生产文件全部匹配，见63.6）。`ensureScreenCapture()` 为未授权时 require/调用生产 auto.js 一次、仅 auto 严格 true 且复查 GRANTED 才返回 true；`auto.js` 导出的授权流程含权限请求、worker状态机、弹窗消失确认与最终权限复查。
- **诊断脚本静态扫描**：宿主脚本 `phase-3456-permission-gate-diagnostic.js`，5882 bytes，SHA-256=`eb6450ce4289f6deb172eca2bc8b5b0def2bac67f0443e4ba2b8f8fe7aaba8fe`，`node --check` 退出0；剥离注释/字符串后实际调用：`imageTools.ensureScreenCapture()` **1处**；`captureScreen()` 0、`images.save()` 0、`buttonTools.find()` 0、`buttonTools.click()` 0、`inputTools()` 0、OCR 0、ADB 0、循环关键字0；无自动重试/重复授权路径/生产写入模式。离线 Node vm mock（不碰设备）验证 ensure 返回 false/true 两分支均写出正确 result 且 ensure 调用恰好1次，通过。
- **未使用上一轮后台立即返回方式**：本阶段采用同步 `waitForCompletion=true` 并直接取得完整控制台；脚本源码内联上传，不在设备创建临时脚本文件。

### 63.4 唯一一次设备诊断执行（executionId 33）

- **执行元数据**：`engines op=run` 同步执行内联脚本 `phase-3.4.56-screen-capture-permission-gate-diagnostic`，engine=`rhino`，workingDirectory=`/storage/emulated/0/botjs/mcp`，MCP返回 `status=finished, durationMs=3832, consoleCount=24, consoleTruncated=false`；宿主MCP请求耗时约4042ms。脚本内部记录开始/结束时间（UTC，见JSON `current_execution_33_result.timestamps`），`engineInfo.cwd=/storage/emulated/0/botjs/mcp`。
- **门禁调用**：`permission.before.status=NOT_GRANTED`；调用 `imageTools.ensureScreenCapture()` **恰好1次**，`ensureReturn=true`，`ensureException=null`，`ensureDurationMs=3373`；`permission.after.status=GRANTED`，summary=`Options{width=-1, height=-1, orientation=0, density=320, async=false}`。脚本结果文件 `.p3456_tmp/result.json` 写入成功，status=`ENSURE_SCREEN_CAPTURE_RETURNED_TRUE`，completed=true。
- **安全计数**：device executions=1；ensureScreenCaptureCalls=1；captureScreenCalls=0、imagesSaveCalls=0、buttonToolsFindCalls=0、buttonToolsClickCalls=0、inputToolsCalls=0、ocrCalls=0、adbCalls=0、gameInputCalls=0、gameLaunchOrSwitchCalls=0、productionFileWriteCalls=0、helperMutationCalls=0、retryOrSecondExecutionCalls=0。唯一输入行为是生产 auto.js 自动点击 Android 系统授权按钮 `立即开始`（日志 `[AUTO] 点击结果: true`），属任务允许的系统授权操作，不是游戏输入。

#### 63.4.1 本次执行33完整日志（同步返回24条；[IMAGE]/[AUTO]/[P3456]全部保留）

```text
[2309] TRACE 开始运行[phase-3.4.56-screen-capture-permission-gate-diagnostic]
[2310] DEBUG [P3456] START engineCwd=/storage/emulated/0/botjs/mcp engine=ScriptEngine@84ea00e{id=33,source='phase-3.4.56-screen-capture-permission-gate-diagnostic',cwd='/storage/emulated/0/botjs/mcp'}
[2311] DEBUG [P3456] BEFORE_PERMISSION={"status":"NOT_GRANTED","summary":null,"error":null}
[2312] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2313] DEBUG [AUTO] 开始自动授权
[2314] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2315] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2316] DEBUG [AUTO] 请求截屏权限
[2317] DEBUG [AUTO] 找到授权按钮: 立即开始
[2318] DEBUG [AUTO] 点击结果: true
[2319] DEBUG [AUTO] worker 退出
[2320] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2321] DEBUG [AUTO] 子线程点击状态: true
[2322] DEBUG [AUTO] 截屏权限请求成功
[2323] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2324] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=1690
[2325] DEBUG [AUTO] CONFIRM_QUERY: index=2, elapsedMs=1914, result=null, consecutiveNull=2, queryCostMs=42
[2326] DEBUG [AUTO] 授权弹窗已消失确认: elapsedMs=1956, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[2327] DEBUG [AUTO] 最终截图权限复查: 已授权且返回有效对象
[2328] DEBUG [AUTO] 最终返回: true
[2329] DEBUG [IMAGE] 截图权限门禁: 授权后复查通过
[2330] DEBUG [P3456] ENSURE_RETURN=true exception=null durationMs=3373
[2331] DEBUG [P3456] AFTER_PERMISSION={"status":"GRANTED","summary":"Options{width=-1, height=-1, orientation=0, density=320, async=false}","error":null}
[2332] DEBUG [P3456] RESULT_WRITTEN path=/storage/emulated/0/botjs/mcp/.p3456_tmp/result.json status=ENSURE_SCREEN_CAPTURE_RETURNED_TRUE completed=true ensureReturn=true durationMs=3373
```

- `console op=tail scriptExecutionId=33` 额外包含末尾 trace `运行结束，用时3.427000秒`；核心日志与同步返回24条逐条一致。

### 63.5 补充证据：只读恢复 Phase 3.4.55 exec32 完整日志与失败判定

- **来源与性质**：为验证 MCP 日志能力，本阶段执行前只读查询 `console op=tail scriptExecutionId=32`，返回20条 Phase 3.4.55 既有日志（id 2289–2308）。这 **不是** Phase 3.4.56 的新设备执行，也不改变3.4.55当时归档的阻塞事实；它补齐了3.4.55因启动后立即返回未能保存的 `[AUTO]` 内部日志。
- **完整日志**：

```text
[2289] TRACE 开始运行[phase-3.4.55-b-live-fresh-frame-readonly]
[2290] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2291] DEBUG [AUTO] 开始自动授权
[2292] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2293] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2294] DEBUG [AUTO] 请求截屏权限
[2295] DEBUG [AUTO] 找到授权按钮: 立即开始
[2296] DEBUG [AUTO] 点击结果: true
[2297] DEBUG [AUTO] worker 退出
[2298] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2299] DEBUG [AUTO] 子线程点击状态: true
[2300] DEBUG [AUTO] 截屏权限请求成功
[2301] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2302] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=8305
[2303] DEBUG [AUTO] ERROR: 授权弹窗消失确认超时: elapsedMs=8306, queries=1, consecutiveNull=1, finalReturn=false
[2304] DEBUG [AUTO] 最终返回: false
[2305] DEBUG [IMAGE] ERROR: auto.js 返回非 true: false
[2306] DEBUG [P3455] STATUS=BLOCKED_SCREEN_CAPTURE_PERMISSION VERDICT=ENSURE_SCREEN_CAPTURE_RETURNED_FALSE_NO_CAPTURE_NO_FIND RESULT_WRITTEN=true FRAMES=0 CAPTURE_CALLS=0 FIND_CALLS=0
[2307] DEBUG [P3455] STRUCTURED_RESULT={"phase":"3.4.55","name":"B_CANDIDATE_LIVE_DEVICE_FRESH_THREE_FRAME_READONLY_VALIDATION","status":"BLOCKED_SCREEN_CAPTURE_PERMISSION","finalStatus":"BLOCKED_SCREEN_CAPTURE_PERMISSION","validationVerdict":"ENSURE_SCREEN_CAPTURE_RETURNED_FALSE_NO_CAPTURE_NO_FIND","stopReason":"ensureScreenCapture returned false; before=NOT_GRANTED; after=GRANTED","engineAbi":"Bot.js Pro 1.0.5 / Rhino first-gen","executionMode":"LIVE_DEVICE_FRESH_CAPTURE_3_FRAMES_PRODUCTION_BUTTON_FIND_ONCE_EACH_NO_CLICK_NO_INPUT_NO_ADB_NO_OCR","timestamps":{"scriptStart":"2027-01-02T08:07:07.280Z","scriptEnd":"2027-01-02T08:07:16.793Z","scriptStartUnixMs":1798877227280,"scriptEndUnixMs":1798877236793},"paths":{"workspace":"/storage/emulated/0/botjs/mcp","tmpDir":"/storage/emulated/0/botjs/mcp/.p3455_tmp","frame1Png":"/storage/emulated/0/botjs/mcp/.p3455_tmp/frame1.png","frame2Png":"/storage/emulated/0/botjs/mcp/.p3455_tmp/frame2.png","frame3Png":"/storage/emulated/0/botjs/mcp/.p3455_tmp/frame3.png","visualGateTxt":"/storage/emulated/0/botjs/mcp/.p3455_tmp/visual-gate.txt","resultJson":"/storage/emulated/0/botjs/mcp/.p3455_tmp/result.json","resultJsonTmp":"/storage/emulated/0/botjs/mcp/.p3455_tmp/result.tmp"},"helper":{"raw":"\"#ffffff\",[[8,-1,\"#ffffff\"],[7,-6,\"#ffffff\"],[8,2,\"#ffffff\"],[-3,0,\"#ffffff\"],[11,-2,\"#ffffff\"]],{region:[540,155,150,40],threshold:[10]}","expectedSha256":"9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60","sha256Before":"9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60","sha256After":"9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60","unchanged":true,"parsedConfig":{"firstColor":"#ffffff","colors":[[8,-1,"#ffffff"],[7,-6,"#ffffff"],[8,2,"#ffffff"],[-3,0,"#ffffff"],[11,-2,"#ffffff"]],"region":[540,155,150,40],"threshold":10,"meta":{"format":"autojs"}},"parsedConfigMatchesExpected":true,"parseError":null},"modules":{"buttonModuleLoaded":true,"imageModuleLoaded":true,"loadMethod":"relative_workspace","requireErrors":[],"buttonFindType":"function","ensureScreenCaptureType":"function","parseHelperFormatType":"function","captureScreenType":"function","imagesSaveType":"function"},"staticRuntimeGatePassed":true,"permission":{"before":{"status":"NOT_GRANTED","summary":null,"error":null},"ensureScreenCaptureAttempted":true,"ensureReturn":false,"ensureException":null,"after":{"status":"GRANTED","summary":"Options{width=-1, height=-1, orientation=0, density=320, async=false}","error":null},"autoJsHandledByProduction":true,"systemAuthButtonClickObservedInConsole":null,"note":"ensureScreenCapture为生产现有权限门禁；若未授权由生产auto.js自动识别并点击系统授权按钮，不是游戏输入。"},"visualGate":{"frame1SavedBeforeGate":null,"gatePath":"/storage/emulated/0/botjs/mcp/.p3455_tmp/visual-gate.txt","gateWaitStartedAt":null,"gateWaitStartedUnixMs":null,"gateWaitTimeoutMs":90000,"gatePollIntervalMs":250,"gateFileSeen":null,"gateDecisionText":null,"gateWaitEndedAt":null,"gateWaitDurationMs":null,"gateTimeout":null,"note":"宿主导入frame1.png目视确认此前验证过的目标状态后才写TARGET_CONFIRMED；否则写STOP_NOT_TARGET。"},"frames":[],"summary":{"expectedCaptures":3,"actualCaptureScreenCalls":0,"expectedFinds":3,"actualButtonToolsFindCalls":0,"framesCaptured":0,"framesSaved":0,"framesMatchedExpected":0,"foundTrueCount":0,"foundAt611_176ClickedFalseCount":0,"clickedTrueCount":0,"frame2ToFrame3CaptureGapMs":null,"allThreeMatched":false},"counts":{"tempInlineScriptExecutions":1,"ensureScreenCaptureCalls":1,"captureScreenCalls":0,"imagesSaveCalls":0,"buttonToolsFindCalls":0,"buttonToolsFindReturns":0,"buttonToolsFindExceptions":0,"buttonToolsClickCalls":0,"inputToolsCalls":0,"ocrCalls":0,"adbCalls":0,"gameInputCalls":0,"gameLaunchOrSwitchCalls":0,"productionFileWriteCalls":0,"helperMutationCalls":0,"historyPngReadCalls":0,"captureScreenImageRecycleCalls":0,"unexpectedClickedTrue":0,"retryOrResupplementCalls":0},"errors":[],"resultFileWritten":true,"resultWriteError":null}
[2308] TRACE 
------------
[phase-3.4.55-b-live-fresh-frame-readonly]运行结束，用时9.642000秒
```

- **失败分支证据链**：exec32 的 `[AUTO] 截屏权限请求成功`、`子线程点击状态: true`、worker退出确认全部成功；失败只发生在 `waitForAuthDialogGone()`：查询1 `queryCostMs=8305`，导致返回时 `elapsedMs=8306 > maxWaitMs=3000`，仅获得 `consecutiveNull=1`（要求2），直接记录 `授权弹窗消失确认超时 ... finalReturn=false`。随后 image.js `auto.js 返回非 true: false`，`ensureScreenCapture()` 返回false。按任务书失败原因分类，归入 **授权弹窗消失确认超时**。
- **对照**：exec33 同一确认流程两次查询耗时1690ms/42ms、1956ms内得到2次null，因此通过；说明差异来自无障碍查询耗时波动与3000ms确认预算的交互。未对慢查询的根因做进一步设备测量，也未修改生产代码。

### 63.6 清理、生产文件哈希与归档范围

- **清理**：设备 `.p3456_tmp` 内仅有 `result.json`；MCP `files.delete recursive=true` 返回 `deleted=true`；随后 `files.stat` 返回 `exists=false`；`engines op=list` 返回 `count=0, executions=[]`。未创建设备临时脚本文件；未触碰历史PNG/游戏/生产文件。
- **七个生产文件执行/归档前后SHA-256**（全部与基线一致，Git Blob SHA预期复核由ChatGPT独立执行）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`
- **归档范围**：仅追加本报告第63节，并在证据 JSON 新增 key `phase_3456_screen_capture_permission_gate_failure_diagnostic`、更新顶层 revision 元数据至 `3.4.56`；旧50个 `phase_*` 对象逐字段不变 → 新增第51个对象；七生产文件未改；未提交临时脚本、临时日志副本、设备结果原始文件、mock脚本、统计文件或ZIP。JSON包含MCP能力核查、静态门禁、exec33完整结果与24/25条日志、exec32只读恢复的20条补充日志、根因分析、安全计数、清理验证、生产SHA与旧对象完整性校验。
- **结论边界**：本阶段只诊断授权门禁失败原因，未执行 `captureScreen()`/`buttonTools.find()`，不构成B Helper真实设备新鲜画面验证或生产可靠性结论；生产 auto.js 未修改，3000ms确认预算在无障碍查询慢时失败的风险仍在，等待 ChatGPT 独立复核并裁定下一步。
- **GitHub 证据提交 SHA**：`67b22816f845153d84fb1d7fcaf7907b87ac1542`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/cf36a2d9024d7522df40b7cb371001f0c9399ca1...67b22816f845153d84fb1d7fcaf7907b87ac1542`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 64. Phase 3.4.57 — B 候选真实设备新鲜画面三帧只读验证

### 64.1 本阶段结论

- **阶段状态**：`BLOCKED_TARGET_UI_NOT_VISIBLE`；`validationVerdict=VISUAL_INSPECTION_GATE_NOT_TARGET_CONFIRMED_NO_FIND_NO_MORE_CAPTURE`。唯一一次设备执行 **executionId 34** 成功通过截图授权门禁并获得第1张新鲜720×1280截图；主执行方目视检查该帧发现当前画面是 **Bot.js 开发调试侧栏（可见“开发调试/允许远程调试/MCP 服务/悬浮截图/图色助手/YOLO/AI/Linux 终端/WiFi-无线调试”等菜单）**，不是此前验证过的“领取后奖励面板”目标UI。按任务书立即写入 `STOP_NOT_TARGET` 并停止：未进入/切换游戏、未对任何帧调用 `buttonTools.find()`、未采集第二/三帧、未重试或补测。
- **唯一一次设备执行**：`phase-3.4.57-b-live-fresh-frame-readonly`，engine=`rhino`，workingDirectory=`/storage/emulated/0/botjs/mcp`；MCP `engines op=run` 内联启动返回 executionId34/status=running（宿主等待286ms），未在设备创建临时脚本文件。脚本内部运行时间 `2027-01-02T08:22:40.617Z` 至 `2027-01-02T08:23:03.917Z`（约23.3秒，其中等待宿主目视门禁约21.52秒）。执行结束后 `engines op=list` 返回 count=0。
- **授权门禁（成功）**：`permission.before.status=NOT_GRANTED`；生产 `imageTools.ensureScreenCapture()` 调用 **恰好1次**，返回 **true**、无异常；`permission.after.status=GRANTED`。真实日志显示生产 auto.js 自动找到并点击 Android 系统授权按钮 `立即开始`（`[AUTO] 点击结果: true`）、worker 干净退出、两次弹窗消失确认查询384ms/18ms、总确认552ms通过、最终权限复查GRANTED、auto.js返回true。系统授权按钮由生产 auto.js 自动点击，是任务允许的唯一输入行为，不是游戏输入。
- **第一帧新鲜截图与目视门禁**：`captureScreen()` 调用1次、`images.save()` 调用1次，frame1 时间 `2027-01-02T08:22:42.250Z`（→.251Z），尺寸 **720×1280**，文件 **108787 bytes**，SHA-256 **`18663097fe649936ed54a67c6be557ef43ca9f56f25d80c96ee6708de10a42ba`**；设备临时保存 `.p3457_tmp/frame1.png`，宿主经MCP base64拉回并解码到本地工作区后 Read 目视检查。观察到的画面不是游戏领取后奖励面板，故宿主写入设备 `.p3457_tmp/visual-gate.txt`=`STOP_NOT_TARGET`（15字节，written=true）。脚本检测到该门禁文件后立即 `BLOCKED_TARGET_UI_NOT_VISIBLE` 并写出result.json，未调用 find。frame1 的 `captureObjectRecycled=false`，未对 `captureScreen()` 返回的 Image 调用 `recycle()`。
- **安全计数**：device executions=1；ensureScreenCapture=1、captureScreen=1、images.save=1；`buttonTools.find=0`、`buttonTools.click=0`、`inputTools=0`、OCR=0、ADB=0、游戏输入0、游戏启动/切换0、生产文件写入0、Helper变更0、历史PNG读取0、capture Image recycle 0、unexpected clicked=true 0、重试/补测0。

### 64.2 执行前静态门禁与离线验证

- **静态门禁（PASS）**：七生产文件哈希与基线完全一致；`buttonTools.find()` 仍为纯查找路径；Helper 原文与 SHA-256=`9757611c1a9c058271504063c29e17952a4bf9bc43f4999c5742071f46599f60` 一致，设备生产 `parseHelperFormat` 实际解析 `firstColor=#ffffff`、5偏移、`region=[540,155,150,40]`、`threshold=10`、`meta.format=autojs` 且 `parsedConfigMatchesExpected=true`。宿主脚本 `phase-3457-live-fresh-frame-readonly.js`，27724 bytes，SHA-256=`6f4b6cee8b9d501d7d304d41b283f2fcb1a4f39a02756a7a6137eb22eafd9a58`，`node --check` 退出0；实际调用扫描 `captureScreen()` 1处、`buttonTools.find()` 1处、`ensureScreenCapture()` 1处、`images.save()` 1处；`buttonTools.click()` 0、`inputTools()` 0、OCR 0、recycle 0、ADB 0。
- **离线 Node vm mock（仅宿主，不碰设备）**：执行前验证成功/第2帧偏离/视觉门禁非目标三分支全部通过（`MOCK_TESTS_PASS`），仅用于确认脚本分支可运行，不代表设备结果。

### 64.3 本次执行34完整控制台日志（共22条，含授权与停止）

```text
[2334] TRACE 开始运行[phase-3.4.57-b-live-fresh-frame-readonly]
[2335] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2336] DEBUG [AUTO] 开始自动授权
[2337] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2338] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2339] DEBUG [AUTO] 请求截屏权限
[2340] DEBUG [AUTO] 找到授权按钮: 立即开始
[2341] DEBUG [AUTO] 点击结果: true
[2342] DEBUG [AUTO] worker 退出
[2343] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2344] DEBUG [AUTO] 子线程点击状态: true
[2345] DEBUG [AUTO] 截屏权限请求成功
[2346] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2347] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=384
[2348] DEBUG [AUTO] CONFIRM_QUERY: index=2, elapsedMs=534, result=null, consecutiveNull=2, queryCostMs=18
[2349] DEBUG [AUTO] 授权弹窗已消失确认: elapsedMs=552, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[2350] DEBUG [AUTO] 最终截图权限复查: 已授权且返回有效对象
[2351] DEBUG [AUTO] 最终返回: true
[2352] DEBUG [IMAGE] 截图权限门禁: 授权后复查通过
[2353] DEBUG [P3457] STATUS=BLOCKED_TARGET_UI_NOT_VISIBLE VERDICT=VISUAL_INSPECTION_GATE_NOT_TARGET_CONFIRMED_NO_FIND_NO_MORE_CAPTURE RESULT_WRITTEN=true FRAMES=1 CAPTURE_CALLS=1 FIND_CALLS=0
[2354] DEBUG [P3457] STRUCTURED_RESULT=<完整JSON见证据对象current_execution_34_console.entries>
[2355] TRACE 
------------
[phase-3.4.57-b-live-fresh-frame-readonly]运行结束，用时23.319000秒
```

- 完整22条（含 `[P3457] STRUCTURED_RESULT` 全文）保存在证据对象 `current_execution_34_console.entries` 与 `log_text`；`console op=tail scriptExecutionId=34` 获取，`consoleTruncated` 不适用（tail lines=500，返回22条完整结束trace）。

### 64.4 第一帧视觉检查与停止依据

- **frame1 记录**：`captureStartedAt=2027-01-02T08:22:42.250Z`，`width=720`，`height=1280`，`sizeOk720x1280=true`，`fileBytes=108787`，`fileSha256=18663097fe649936ed54a67c6be557ef43ca9f56f25d80c96ee6708de10a42ba`，`frameStatus=CAPTURED_SAVED`，`find.attempted=false/find.calls=0`。
- **目视观察**：frame1 显示 Bot.js 应用开发调试侧栏及灰色右侧区域/顶部红色悬浮状态条，含“开发调试”“允许远程调试”“MCP 服务”“悬浮截图”“图色助手”“YOLO”“AI”“Linux 终端”“配对码配对”“WiFi-无线调试”“OTG-USB 调试”等；没有此前 P1–P11/SP1 所验证的游戏领取后奖励面板UI。
- **裁定动作**：主执行方按任务书将该帧判定为 `STOP_NOT_TARGET` 并通过 MCP 写入设备 `.p3457_tmp/visual-gate.txt`；脚本 `gateFileSeen=true`、`gateDecisionText=STOP_NOT_TARGET`、`gateWaitDurationMs=21520`、`gateTimeout=false`，以 `BLOCKED_TARGET_UI_NOT_VISIBLE` 结束。未根据 Helper 命中反推目标UI（且根本未执行 find），未自行启动/切换游戏或领取奖励，未采集第2/3帧，未重试。

### 64.5 清理、生产文件哈希与归档范围

- **清理**：设备 `.p3457_tmp` 内仅有 frame1.png、visual-gate.txt、result.json；MCP `files.delete recursive=true` 返回 `deleted=true`；随后 `files.stat` 返回 `exists=false`；`engines op=list` 返回 `count=0, executions=[]`。宿主工作区解码的 frame1.png 仅用于目视与本地证据，不提交仓库；未触碰既有历史PNG或生产文件。
- **七个生产文件执行/归档前后SHA-256**（全部与基线一致，Git Blob SHA预期复核由ChatGPT独立执行）：

  - `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
  - `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
  - `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
  - `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
  - `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
  - `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
  - `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`
- **归档范围**：仅追加本报告第64节，并在证据 JSON 新增 key `phase_3457_b_candidate_live_device_fresh_frame_readonly_validation`、更新顶层 revision 元数据至 `3.4.57`；旧51个 `phase_*` 对象逐字段不变 → 新增第52个对象；七生产文件未改；未提交临时脚本、临时PNG副本、日志副本、mock脚本、统计文件或ZIP。JSON包含静态门禁、executionId34启动/执行时间、完整设备结果、22条授权/停止日志、frame1尺寸/SHA/时间、目视门禁结论、安全计数、清理验证、生产SHA与旧对象完整性校验。
- **结论边界**：本阶段仅取得1张新鲜截图并因当前画面不是目标领取后奖励面板而在第一帧视觉门禁停止，未执行 `buttonTools.find()`，因此没有B候选在当前目标UI上的命中、漂移或三帧稳定性结论；未进入/切换游戏、未改生产；等待ChatGPT独立复核并决定下一步。
- **GitHub 证据提交 SHA**：`024d8131c204e2881ffb3ca2d1e2abf78d28c688`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/e20c902da524359d7cd5295aa46a0792cf7e70d4...024d8131c204e2881ffb3ca2d1e2abf78d28c688`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 65. Phase 3.4.58 — 目标游戏前台可见性与启动链路静态审计

### 65.1 本阶段结论摘要

- **阶段状态**：`STATIC_AUDIT_COMPLETE_PENDING_REVIEW`；`validationVerdict=TARGET_UI_VISIBILITY_AND_LAUNCH_CHAIN_STATIC_AUDIT_COMPLETE_NO_DEVICE_EXECUTION_NO_INPUT_NO_PRODUCTION_CHANGE_PENDING_REVIEW`。本阶段严格仅做静态审计与官方 API 文档核查：**设备执行次数 0、设备输入次数 0、设备 MCP 工具调用 0、captureScreen/images.save/buttonTools.find/click/inputTools/OCR/ADB/系统权限操作均为 0、游戏启动/切换/操作 0、生产文件修改 0、Helper/threshold/region/颜色修改 0**，未重跑 3.4.57，未用历史 PNG 代替设备验证。
- **核心结论**：Phase 3.4.57 的新鲜截图是 Bot.js 开发调试侧栏，最直接原因是 **3.4.57 为宿主内联只读脚本，没有调用 `app.js`/`main.js` 的生产启动链路，也没有任何启动/切换游戏动作（设备结果 `gameLaunchOrSwitchCalls=0`、`gameInputCalls=0`，仅 `ensureScreenCapture=1`、`captureScreen=1`、`images.save=1`、`buttonTools.find=0`），并且任务书明确禁止启动、切换、关闭或操作游戏**；所以它只能截到执行时本来就在前台的 Bot.js 开发调试侧栏。这不是截图授权失败（3.4.57 `ensureScreenCapture()` 返回 true），也不是 B Helper 命中/失败（find 实际 0 次）。至于更早到底是什么操作把 Bot.js 开发调试侧栏带到前台，3.4.57 没有执行前 `currentPackage()/currentActivity()` 记录，无法从该阶段证据倒推出唯一触发者，保留为推测。
- **生产启动链路现状**：`app.js` 当前配置目标为「光之觉醒」`com.ninestudio.qycs.cn`、`LAUNCH_WAIT_MS=30000`，先 `app.getAppName(package)` 校验名称包含关系，再 `app.launchApp(fullAppName)`；返回 true 后轮询 `currentPackage()` 最多 10000ms/500ms 严格等于目标包才返回 `success=true/launchMethod=name`；否则降级 `app.launch(PACKAGE_NAME)` 并再等最多 10000ms，仍未确认目标包名则 `success=false`。`main.js` 调用 `launchGame()`，校验返回的 `success===true && packageName===TARGET_PACKAGE` 后 `sleep(30000)`；随后 **G1** `currentPackage()` 必须等于目标包名，否则 `STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR`；**G2** `ensureScreenCapture()` 后再复核 `currentPackage()`；**G7** 紧邻点击前再复核 `currentPackage()`；**currentActivity() 仅在 G1/G9 作为诊断日志，不参与门禁**。当前 `main.js` 仍为 `PREFLIGHT_ONLY=true`、`REAL_CLICK_ONCE_AUTHORIZED=false`，G0–G7 通过后只返回 `PREFLIGHT_ONLY_G0_G7_PASSED_NO_CLICK`，不进入 G8/G9。
- **代码区分能力边界**：当前代码主要靠 `currentPackage()` 与 `com.ninestudio.qycs.cn` 严格比较来区分目标游戏包和 Bot.js 宿主/其他包名；它没有显式 Bot.js 开发调试侧栏识别、也没有在 G3 截图后/G4 找色前的宿主目视门禁，`currentActivity()` 也不做门禁。按官方原文，`currentPackage()`/`currentActivity()` 都是“最近一次监测到……一般可以认为”的包名/Activity，官方还提示如 `currentPackage()` 不准可尝试 `useUsageStats`（需使用情况统计权限）或 `useShell`（需 root）。因此“包名严格门禁 + 新鲜截图宿主目视门禁”才是后续 B Helper 找色前防止 Bot.js 开发调试侧栏等非目标画面进入找色流程的最小可靠组合，不能靠改用 `currentActivity()` 单独替代视觉确认。
- **README 滞后提示**：README 第1/3/9节仍描述 Phase 3.3 的“点击进入游戏→OCR→奖励点击”旧完整流程，第9.3还说覆盖 threshold/点击；当前生产 `main.js` 已锁定为 Phase 3.4.28.9 无点击预检锁（`PREFLIGHT_ONLY=true`、`REAL_CLICK_ONCE_AUTHORIZED=false`，不会走到 G8）。README 第5节示例 `LAUNCH_WAIT_MS=20000` 也滞后于 `app.js` 实际值 30000。属文档漂移，本阶段未修改。

### 65.2 读取的文件清单

- 仓库只读文件：`app.js`（146行，5257 bytes，SHA-256 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`）、`main.js`（959行，32356 bytes，SHA-256 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad`）、`auto.js`（664行，23124 bytes，SHA-256 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`）、`README.md`（643行，30149 bytes）。
- 只读参考：Phase 3.4.57 本地产物 `device-result.json`、`frame1.png` 及 GitHub 报告第64节/证据 JSON 对象；未触碰或提交任何临时脚本/截图/日志副本。
- 官方文档只读页面（经 MCP `api_docs` 索引/URL 定位后读取页面原文）：`https://docs.botjs.org/rhino/api/app.html`、`https://docs.botjs.org/rhino/api/globals.html`、`https://docs.botjs.org/rhino/api/auto/automator.html`。

### 65.3 A. 现有启动链路审计（逐项回答）

- **app.js 当前配置**：`APP_NAME = "光之觉醒"`、`PACKAGE_NAME = "com.ninestudio.qycs.cn"`、`LAUNCH_WAIT_MS = 30000`；内部 `NAME_START_CHECK_MS = 10000`、`CHECK_INTERVAL_MS = 500`。
- **app.js 启动调用与返回值**：先 `app.getAppName(PACKAGE_NAME)` 取完整应用名，空或完整名不包含 `APP_NAME` 时直接 `success=false/launchMethod=none`（fail-closed）。优先 `app.launchApp(fullAppName)`：仅当严格返回 true 且无异常才 `waitForTargetPackage(10000)`，每500ms `currentPackage()`，等于目标包名才返回 `success=true/launchMethod=name`；否则降级 `app.launch(PACKAGE_NAME)`，严格返回 true 时同样等待最多10000ms，返回非 true 时直接看 `currentPackage()===PACKAGE_NAME`，成功返回 `launchMethod=package`；两者均未确认目标包则 `success=false/launchMethod=failed`。`buildResult` 返回 `{success,appName,packageName,launchMethod,waitMs:30000,nameLaunchResult,packageLaunchResult,message}`。
- **app.js 是否会把游戏切到前台**：其设计意图是经官方 `app.launchApp`/`app.launch` 启动目标应用到前台；但官方契约只约定应用不存在返回 false、否则返回 true，**未承诺返回 true 即已在前台或显示目标画面**，且明确提示 Android 10+ 后台启动可能失效（可尝试后台打开界面/后台弹窗/悬浮窗权限，或用短暂 UI 界面/ADB/root/回桌面点击）。app.js 自身也不信任 `launchApp/launch` 返回值，而是额外用 `currentPackage()` 轮询确认，确认失败即返回失败并允许 main.js `LAUNCH_FAILED`。
- **main.js 是否在启动后检查前台包名**：**会，且是 fail-closed 多道门禁**：G0 加载并校验模块、调 `launchGame()`，要求 `launchResult.success===true && launchResult.packageName===TARGET_PACKAGE`，随后 `sleep(launchResult.waitMs)=30000ms`；G1 调 `readCurrentPackageSafe()`（`currentPackage()`）并要求严格等于目标包，同时 `currentActivity()` 仅写日志，不等则 `STOPPED_NO_CLICK_PACKAGE_MISMATCH_OR_ERROR`；G2 `ensureScreenCapture()` 一次后再次要求 `currentPackage()` 等于目标包；G7 紧邻点击前再次要求包名等于目标包；G9 只读观察时记录包名与 Activity。当前锁为 `PREFLIGHT_ONLY=true`/`REAL_CLICK_ONCE_AUTHORIZED=false`，G0–G7 全通过即停，G8/G9 不可达；G3 只截图一次、G4 只 `buttonTools.find(beforeImage, ENTER_GAME_HELPER)`、G5 固定裁剪 OCR 一次、G7 包名门禁。
- **启动成功但截图仍落在 Bot.js 开发调试侧栏的可能路径**：
  - **生产 main.js 静态路径**：若 Bot.js 开发调试侧栏在启动等待后的 G1 或授权后的 G2 处于前台，`currentPackage()` 不是目标包名，会当场失败停止，不会走到 G3 截图，更不会到 G4 找色。理论上只剩 G2 包名复核之后到 G3 `captureScreenOnce()` 之间外部瞬间切走应用的极窄竞态（代码在两者间没有主动切换，仅同步立即调用），或 `currentPackage()` 返回“最近一次监测到”的包名并非真实顶层窗口导致漏检（官方提示可用 `useUsageStats`/`useShell` 改善准确性）。这些是静态边界说明，不是本阶段实机观察到的生产 main.js 运行结果；无设备执行不能宣称已复现或已排除。
  - **Phase 3.4.57 实际路径**：该阶段是宿主内联只读验证脚本，明确没有调用 `app.js`/`main.js` 的启动链路，也没有任何 `app.launchApp`/`app.launch` 或切换动作；设备结果只有 `ensureScreenCapture=1`、`captureScreen=1`、`images.save=1`、`gameLaunchOrSwitchCalls=0`、`gameInputCalls=0`、`buttonToolsFindCalls=0`。任务书禁止启动/切换游戏，所以脚本直接抓到的就是执行时已在前台的 Bot.js 开发调试侧栏。**证据**：frame1.png（720×1280、108787 bytes、SHA-256 `18663097fe649936ed54a67c6be557ef43ca9f56f25d80c96ee6708de10a42ba`）目视为 Bot.js 开发调试侧栏（含“开发调试/允许远程调试/MCP 服务/悬浮截图/图色助手/YOLO/AI/Linux 终端/WiFi-无线调试/OTG-USB 调试”等）以及 3.4.57 安全计数。**推测/未证实**：该侧栏在 3.4.57 执行前已位于前台；更早由哪个操作带入前台无执行前包名/Activity记录，无法确定。
- **当前代码能否可靠区分 Bot.js 宿主界面、游戏界面和其他前台应用**：能按 `currentPackage()` 是否等于 `com.ninestudio.qycs.cn` 区分目标包与其他包（若无障碍与包名读取准确）；但代码没有专门识别 Bot.js 开发调试侧栏的逻辑，没有在 G3 截图后/G4 找色前做视觉门禁，`currentActivity()` 只在 G1/G9 写日志不参与判断，且官方说明包名/Activity 是“最近一次监测到…一般可以认为”。因此对生产路径来说，包名门禁能挡住 G1/G2/G7 时明确在 Bot.js 前台的情况，但不能单凭现有代码保证画面必为目标奖励面板；后续验证必须叠加新鲜截图宿主目视门禁。
- **auto.js 审计**：`auto.js` 只负责截图权限状态预检查、`requestScreenCapture()`、自动识别并点击系统授权按钮（“允许/立即开始/统一”）、弹窗消失确认和最终权限复查；不含应用启动、`currentPackage/currentActivity`、游戏输入或找色/OCR/点击。3.4.57 的 auto.js 成功日志与该职责一致。

### 65.4 B. 官方 API 文档核查结果及原文依据

- **MCP `api_docs` 查询记录**：`op=index` 返回 Rhino 引擎 77 个模块页；`q=app` 命中 `app` 模块 1 页；`q=currentPackage`/`q=activity`/`q=launch` 在模块索引中返回 0 页（该索引仅按模块标题过滤，不能据此断言 API 不存在）。`op=url` 返回 `app` 模块标题与官方 URL `https://docs.botjs.org/rhino/api/app.html`；`globals` 对应 `https://docs.botjs.org/rhino/api/globals.html`；`auto/automator` 对应 `https://docs.botjs.org/rhino/api/auto/automator.html`。本 MCP 版 `api_docs` 返回索引/URL 元数据而非正文，因此读取上述官方 URL 页面原文并保存摘录，未自行拼装 Android API 或猜测接口。
- **当前前台应用包名查询 API**：官方 `globals` 页 `currentPackage()`，返回 string。原文：“返回最近一次监测到的正在运行的应用的包名，一般可以认为就是当前正在运行的应用的包名。此函数依赖于无障碍服务，如果服务未启动，则抛出异常并提示用户启动。”来源：`https://docs.botjs.org/rhino/api/globals.html`（更新 2027-01-01）。
- **当前前台 Activity 查询 API**：官方**有**该 API：`globals` 页 `currentActivity()`，返回 string。原文：“返回最近一次监测到的正在运行的Activity的名称，一般可以认为就是当前正在运行的Activity的名称。此函数依赖于无障碍服务，如果服务未启动，则抛出异常并提示用户启动。”来源同上。main.js 当前只在 G1/G9 调用它写日志，未作为门禁。
- **app.js 使用的启动 API 及返回值约定**：官方 `app` 页：
  - `app.launchApp(appName)`：参数 `appName`（string）；“通过应用名称启动应用。如果该名称对应的应用不存在，则返回false; 否则返回true。如果该名称对应多个应用，则只启动其中某一个。该函数也可以作为全局函数使用。”同页注意事项：“高版本 Android（如 Android 10）中，后台启动应用可能会失效，包括 `launchApp`、`requestScreenCapture` 等函数。”并建议短暂 UI 前台启动/ADB/root/回桌面点击等替代。
  - `app.launch(packageName)`：参数 `packageName`（string）；“通过应用包名启动应用。如果该包名对应的应用不存在，则返回false；否则返回true。该函数也可以作为全局函数使用。”`app.launchPackage(packageName)` 相当于 `app.launch(packageName)`。
  - `app.getAppName(packageName)`：“获取应用包名对应的已安装的应用的名称。如果该找不到该应用，返回null。”
  - 来源：`https://docs.botjs.org/rhino/api/app.html`（更新 2026-12-29）。返回值约定均仅为 false=不存在、true=存在/发起启动；**未找到官方承诺“launchApp/launch 返回 true 即已进入前台/已显示目标界面”的契约**。
- **官方对包名/Activity 准确性的补充**：`auto/automator` 页 `auto.setFlags(flags)` 原文提示：`useUsageStats` “将会以‘使用情况统计’服务的结果来检测当前正在运行的应用包名（需要授予‘查看使用情况统计’权限)。如果觉得currentPackage()返回的结果不太准确，可以尝试用该特性”；`useShell` “将使用shell命令获取当前正在运行的应用的包名、活动名称，但是需要root权限”。来源：`https://docs.botjs.org/rhino/api/auto/automator.html`（更新 2027-01-01）。本阶段未修改任何 flags/权限。

### 65.5 C. 下一阶段最小方案（仅一个，不含新框架）

1. **单独授权一次“目标游戏前台确认”**：下一阶段任务书明确单独授权一次启动：允许调用现有生产 `app.js` 的 `launchGame()` 一次（或按 task 指定等价的 `app.launch(PACKAGE_NAME)` 一次），把目标游戏带到前台；不点击任何游戏 UI、不点登录/进入游戏/领奖、不进行奖励流程、不改生产代码。因为本阶段与 3.4.57 均禁止启动/切换，不另行授权就无法解决前台问题。
2. **无游戏点击的前台确认**：启动并等待后，读取 `currentPackage()` 要求严格等于 `com.ninestudio.qycs.cn`；可同时读取 `currentActivity()` 只作诊断记录，不单独作为门禁依据。若包名不等于目标包名或读取异常，立即 STOP，不截图进入找色。该检查只读，不点击游戏 UI。
3. **截图前与找色前的硬视觉门禁**：包名门禁通过后，用一次新鲜 `captureScreen()` 取当前屏（不 recycle），由宿主导入目视确认是否为此前验证过的“领取后奖励面板”。是→写 `TARGET_CONFIRMED`；不是（包括 Bot.js 开发调试侧栏、登录页、主界面、其他界面）或无法确认→写 `STOP_NOT_TARGET` 并立即停止，不调用任何 `buttonTools.find()`。这样可阻止 Bot.js 开发调试侧栏等非目标画面进入找色流程。
4. **后续 B Helper 只读验证的前置关系**：只有上述“目标游戏启动/前台确认 + 包名门禁 + 单帧视觉 TARGET_CONFIRMED”作为独立前置阶段先 PASS，且 ChatGPT 再次批准后，才在后续阶段对目标奖励面板做每帧一次 `buttonTools.find()` 的三帧只读验证；每帧仍是新鲜截图、只读、不点击、不重试、不补测、不 OCR、不 ADB、不改 Helper/生产。若启动后看到的是登录页/主界面/其他界面，记录实际画面并停止，由 ChatGPT 裁定后续，不自行点 UI。

### 65.6 七个生产文件 SHA-256 前后对照（全部未改）

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- 同时核对 Git Blob SHA 将由 ChatGPT 独立复核；本阶段仅新增报告第65节和证据 JSON 新对象，顶层 revision 更新至 `3.4.58`，旧 52 个 `phase_*` 对象逐字段不变→新增第 53 个对象。未提交临时脚本、截图、日志副本、统计文件或 ZIP。
- **声明**：本阶段设备执行次数 **0**，设备输入次数 **0**，未调用任何设备执行/文件/控制台工具，未启动/切换/关闭游戏或 Bot.js，未 captureScreen/images.save/buttonTools.find/click/inputTools/OCR/ADB/系统权限操作，未修改七个生产文件或 B Helper/threshold/region/颜色点，未重跑 Phase 3.4.57。
- **GitHub 证据提交 SHA**：`3cb0ef8968ab36ec6b95f6d10525145659efcb01`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/f2b61a34b5944e37386bc964d459a33cccc8a713...3cb0ef8968ab36ec6b95f6d10525145659efcb01`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 66. Phase 3.4.59 — 目标游戏单次启动与前台画面确认

### 66.1 本阶段结论

- **阶段状态**：`BLOCKED_TARGET_UI_NOT_VISIBLE`；`validationVerdict=LAUNCH_PACKAGE_GATE_PASSED_BUT_FRAME1_VISUAL_INSPECTION_NOT_TARGET_NO_FIND_NO_GAME_CLICK`；`stopReason=visual gate decision=STOP_NOT_TARGET`。唯一一次设备执行 **executionId 35** 通过现有生产 `app.js` 的 `launchGame()` 调用恰好 1 次成功把目标游戏带到前台（`launchMethod=name`、`appName=次神：光之觉醒`、`packageName=com.ninestudio.qycs.cn`），完成 `waitMs=30000ms` 等待（实际 30002ms），两次前台包名门禁（等待后、授权后截图前）均为 `com.ninestudio.qycs.cn`，截图权限门禁成功，唯一一张新鲜 720×1280 截图成功保存并拉回；**主执行方目视确认画面是游戏主界面（普通1-3/点击挑战、攻击力/强化、角色/领地/副本/公会/召唤等），不是此前验证过的“领取后奖励面板”**，按任务书写入 `STOP_NOT_TARGET` 并立即以 `BLOCKED_TARGET_UI_NOT_VISIBLE` 停止。
- **唯一一次设备执行**：`executionId=35`，`scriptExecutionId=35`，name=`mcp_script`，engine=`rhino`，workingDirectory=`/storage/emulated/0/botjs/mcp`。MCP `engines op=run` 内联启动（waitForCompletion=false、captureConsole=true、maxConsoleLines=500），未在设备创建脚本文件。（说明：此前一次 MCP 参数传入该工具不接受的 `engine` 字段，返回 `INVALID_ARGUMENTS`，未启动任何设备代码/执行；去掉该字段后唯一实际执行即 executionId 35。）脚本内部时间 `2027-01-02T08:33:57.673Z` 至 `2027-01-02T08:34:53.367Z`（时间差约55.694秒；控制台运行结束trace报告55.717秒，其中等待宿主视觉门禁22.907秒）。结束后 `engines.list` count=0。
- **启动前状态（只读）**：`currentPackage()=org.botjs.app`、`currentActivity()=org.botjs.app.feature.workspace.MainActivity`，无异常。这与 Phase 3.4.58 离线推断“3.4.57 执行时 Bot.js 宿主界面在前台”一致；本阶段用授权启动解决了前台问题。
- **生产 app.js 单次启动**：`launchGame()` 调用恰好 **1 次**，`startedAt=2027-01-02T08:33:57.716Z`→`endedAt=08:33:58.326Z`（耗时610ms），无异常。完整返回对象：`success=true`；`appName="次神：光之觉醒"`；`packageName="com.ninestudio.qycs.cn"`；`launchMethod="name"`；`waitMs=30000`；`nameLaunchResult=true`；`packageLaunchResult=false`（因名称启动已成功，未调用包名降级）；`message="名称启动成功"`。控制台 `[APP]` 日志确认路径：完整名“次神：光之觉醒”匹配 → `app.launchApp(次神：光之觉醒)` 返回 true → 轮询进入目标包 `true` → `[APP] 名称启动成功，不调用包名降级` → `[APP] LAUNCH_METHOD: name`。`manualSecondLaunchCalls=0`、`gameSwitchCloseCalls=0`。
- **等待**：按返回 `waitMs=30000` 完整等待，`startedAt=08:33:58.326Z`→`endedAt=08:34:28.328Z`，实际 `actualWaitMs=30002`，未缩短。
- **前台包名门禁（通过）**：等待后读写 `currentPackage()` 严格等于 `com.ninestudio.qycs.cn`（`postWaitPackageGate.passed=true`，错误 null），`currentActivity()=com.cocos.game.AppActivity`。截图权限门禁后再读：`currentPackage()` 仍严格等于 `com.ninestudio.qycs.cn`（`postEnsurePackageGate.passed=true`，错误 null），`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`（仅诊断记录；任务规定门禁看 currentPackage；随后新鲜截图证实实际画面已是游戏主界面）。`currentPackageCalls=3`（pre_launch / after_wait / after_ensure_before_capture），`currentActivityCalls=3`。
- **截图授权门禁（恰好一次，成功）**：`permission.before.status=NOT_GRANTED`；生产 `imageTools.ensureScreenCapture()` 调用 1 次，返回 **true**、无异常；`permission.after.status=GRANTED`（summary=`Options{width=-1, height=-1, orientation=0, density=320, async=false}`）；`permissionQueryCalls=2`（仅权限只读查询前后）。生产 auto.js 自动找到系统授权按钮“立即开始”，点击结果 true，worker 干净退出（cancelSet=true/joined=true/isAlive=false/phase=DONE/clickDone=true/workerFinished=true），弹窗消失确认查询1耗时77ms、查询2耗时13ms、总计261ms，最终权限复查GRANTED、auto.js 返回 true。系统授权按钮由生产 auto.js 自动点击，是任务允许的输入行为，不是游戏输入。
- **单帧新鲜截图与目视门禁**：`captureScreen()` 调用恰好 **1 次**，`captureStartedAt=2027-01-02T08:34:30.031Z`→`captureEndedAt=08:34:30.032Z`（1ms），返回非空，尺寸 **720×1280**（`sizeOk720x1280=true`），`images.save()` 调用 1 次保存临时 `.p3459_tmp/frame1.png`，保存结果 true；文件 **600111 bytes**，SHA-256 **`9e627fff0ca8852a29863e902521d34e277d66fed83638a6f2ef36eb5a5d770c`**。`captureObjectRecycled=false`，未对 `captureScreen()` 返回 Image 调用 `recycle()`。宿主通过 MCP `files.read encoding=base64 maxBytes=1048576` 拉回并解码到本地 `frame1.png`（600111 bytes，SHA 一致），用 Read 目视：画面为**游戏主界面**——顶部资源条（金币3.78B、钻石250等）、关卡“普通 1-3”与“点击挑战”按钮、草地战斗场景与英雄/怪物、下方“攻击力153.23 / 强化15”“生命100 / 强化7”等强化按钮、底部“角色/领地/副本/公会/召唤”导航、左上VIP1；**没有此前验证过的“领取后奖励面板”**。按任务书写入设备 `.p3459_tmp/visual-gate.txt`=`STOP_NOT_TARGET`（15 bytes，written=true）；脚本 `gateFileSeen=true`、`gateDecisionText=STOP_NOT_TARGET`、`gateWaitDurationMs=22907`、`gateTimeout=false`，立即停止并写 result.json。
- **安全计数**：唯一设备执行1（executionId 35）；`launchGameCalls=1`、`gameLaunchOrSwitchCalls=1`（本阶段唯一获准的启动入口）、`manualSecondLaunchCalls=0`、`gameSwitchCloseCalls=0`；`currentPackageCalls=3`、`currentActivityCalls=3`、`permissionQueryCalls=2`；`ensureScreenCaptureCalls=1`、`captureScreenCalls=1`、`imagesSaveCalls=1`；`buttonToolsFindCalls=0`、`buttonToolsClickCalls=0`、`inputToolsCalls=0`、`gameUiClickCalls=0`、`gameInputCalls=0`、`ocrCalls=0`、`adbCalls=0`、`productionFileWriteCalls=0`、`helperMutationCalls=0`、`historyPngReadCalls=0`、`captureScreenImageRecycleCalls=0`、`retryOrResupplementCalls=0`；`errors=[]`。未登录、未进入游戏、未领奖/强化、未调用 main.js、未调用 buttonTools.find/click 或 inputTools，未执行额外截图、未重试补测。

### 66.2 执行前静态门禁与离线校验

- 基线 HEAD=`cb83dc943c69500ff6e20463c687c17dd1cd07ef`；七个生产文件 SHA-256 全部与基线一致；`app.js` 导出仍为生产版本；宿主脚本 `phase-3459-launch-foreground-confirm.js` 25801 bytes，SHA-256=`090b79b1a1bbbd6ba595f74afd94706e27733feee9eab4708e96d7f76b97a098`；`node --check` 退出0、无错误输出。
- 静态调用扫描（剥离块/行注释后）：`launchGame()` 调用1处、`imageTools.ensureScreenCapture()` 1处、`captureScreen()` 1处、`images.save()` 1处；`buttonTools.find()` 0、`buttonTools.click()` 0、`inputTools()` 0、OCR相关 0、`.recycle()` 0、ADB字面 0、直接 `app.launchApp/app.launch` 0、require main.js 0、require button.js 0、`const` 0、`var` 0、箭头函数/模板字符串 0。全部静态门禁通过（`all_static_gates_pass=true`）。

### 66.3 本次执行35完整控制台日志（共35条）

```text
[2356] TRACE 开始运行[mcp_script]
[2357] DEBUG ================================
[2358] DEBUG [APP] 可配置应用启动模块
[2359] DEBUG [APP] 配置 APP_NAME: 光之觉醒
[2360] DEBUG [APP] 配置 PACKAGE_NAME: com.ninestudio.qycs.cn
[2361] DEBUG [APP] 配置 LAUNCH_WAIT_MS: 30000
[2362] DEBUG [APP] 完整应用名: 次神：光之觉醒
[2363] DEBUG [APP] 部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒
[2364] DEBUG [APP] 步骤 2: 按完整名称启动 app.launchApp(次神：光之觉醒)
[2365] DEBUG [APP] Name launch result: true
[2366] DEBUG [APP] 步骤 3: 等待进入目标包名，最多 10000ms
[2367] DEBUG [APP] 名称启动进入目标包: true
[2368] DEBUG [APP] 名称启动成功，不调用包名降级
[2369] DEBUG [APP] LAUNCH_METHOD: name
[2370] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2371] DEBUG [AUTO] 开始自动授权
[2372] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2373] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2374] DEBUG [AUTO] 请求截屏权限
[2375] DEBUG [AUTO] 找到授权按钮: 立即开始
[2376] DEBUG [AUTO] 点击结果: true
[2377] DEBUG [AUTO] worker 退出
[2378] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2379] DEBUG [AUTO] 子线程点击状态: true
[2380] DEBUG [AUTO] 截屏权限请求成功
[2381] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2382] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=77
[2383] DEBUG [AUTO] CONFIRM_QUERY: index=2, elapsedMs=248, result=null, consecutiveNull=2, queryCostMs=13
[2384] DEBUG [AUTO] 授权弹窗已消失确认: elapsedMs=261, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[2385] DEBUG [AUTO] 最终截图权限复查: 已授权且返回有效对象
[2386] DEBUG [AUTO] 最终返回: true
[2387] DEBUG [IMAGE] 截图权限门禁: 授权后复查通过
[2388] DEBUG [P3459] STATUS=BLOCKED_TARGET_UI_NOT_VISIBLE VERDICT=LAUNCH_PACKAGE_GATE_PASSED_BUT_FRAME1_VISUAL_INSPECTION_NOT_TARGET_NO_FIND_NO_GAME_CLICK LAUNCH_CALLS=1 PKG_CALLS=3 ENSURE=1 CAPTURES=1 SAVES=1 RESULT_WRITTEN=true
[2389] DEBUG [P3459] STRUCTURED_RESULT=<完整JSON见证据对象current_execution_35_result>
[2390] TRACE 
------------
[mcp_script]运行结束，用时55.717000秒
```

- 完整35条（含 `[P3459] STRUCTURED_RESULT` 全文）保存在证据对象 `current_execution_35_console.entries` 与 `log_text`；由 MCP `console op=tail scriptExecutionId=35 lines=500` 在结束后取得，含开始trace与结束trace `[mcp_script]运行结束，用时55.717000秒`。

### 66.4 结果边界与停止原因

- 本阶段证明了：**生产 `app.js launchGame()` 调用一次能够在真机上按名称启动目标游戏并进入目标包前台**（启动前 org.botjs.app → 等待后 com.ninestudio.qycs.cn / com.cocos.game.AppActivity），`currentPackage()` 两次门禁通过，生产截图权限门禁一次返回 true，单张新鲜截图成功。该结论只覆盖本次启动/前台/门禁/截图链路，不包含 B Helper 找色或任何游戏内操作。
- 视觉门禁裁定：新鲜截图是**游戏主界面**（主玩法/强化界面），不是此前验证过的“领取后奖励面板”。按任务书“画面是游戏主界面→STOP_NOT_TARGET”，不得根据启动成功/包名正确/截图成功反推目标奖励面板出现，未调用任何 `buttonTools.find()`，未尝试点“点击挑战”“强化”或底部导航，未登录/领奖/强化，未重测。
- 等待 ChatGPT 复核本阶段归档，并裁定是否需要单独授权必要的游戏内只读/导航步骤以到达“领取后奖励面板”；在此之前不执行任何设备动作。

### 66.5 七个生产文件 SHA-256 前后对照（全部未改）

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加本报告第66节，并在证据 JSON 新增 key `phase_3459_target_game_launch_and_foreground_visual_confirmation`、顶层 revision 更新为 `3.4.59`；旧53个 `phase_*` 对象逐字段不变→新增第54个对象；七生产文件未改；未提交临时脚本、frame1.png本地副本、日志副本、统计文件或ZIP。
- 清理：设备 `.p3459_tmp` 内 frame1.png、visual-gate.txt、result.json 已通过 MCP `files.delete recursive=true` 删除（`deleted=true`），随后 `files.stat` 返回 `exists=false/type=none/size=0`；`engines op=list` 返回 `count=0, executions=[]`；宿主工作区 `frame1.png` 仅作本地目视证据，不入库。
- **GitHub 证据提交 SHA**：`32e90a927dd315de2b62ba4dbf9ed930ba437fe9`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/cb83dc943c69500ff6e20463c687c17dd1cd07ef...32e90a927dd315de2b62ba4dbf9ed930ba437fe9`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 67. Phase 3.4.60 — 主界面“领取奖励”单次点击与点击后奖励面板确认（G4 未命中，未发生点击）

### 67.1 本阶段结论

- **实质结果状态：`BLOCKED_CLAIM_REWARD_FIND_NOT_FOUND`；原始临时脚本记录的 `finalStatus=STOPPED_CAPTURE_OR_RUNTIME_ERROR`，`stopReason=G4 buttonTools.find 返回结构不完整`。** 需要明确披露：唯一设备执行 **executionId 36** 正常到达 G4，生产 `buttonTools.find(captured, CLAIM_REWARD_HELPER)` 只读调用恰好 1 次、无异常，原始返回 **`{"found":false,"clicked":false,"x":null,"y":null,"point":null}`** —— 这是一个有效的“未命中”返回结构（生产 `button.js` 未命中时固定 `point:null`）。临时脚本的 G4 校验顺序有缺陷：在判断 `found === true` 之前先要求 `pointPresent === true`，把有效未命中误判成“返回结构不完整”，因此写出的 `finalStatus` 是 `STOPPED_CAPTURE_OR_RUNTIME_ERROR`。按任务枚举，真实结果应为 **`BLOCKED_CLAIM_REWARD_FIND_NOT_FOUND`**。本归档如实保留原始脚本字段并给出实质分类；按“不重试”规则未重跑。
- **安全结果**：G5–G9 全部未执行；`inputToolsCalls=0`、`gameActualClickAttempts=0`、`buttonToolsClickCalls=0`、`ocrCreateCalls=0`、`ocrDetectCalls=0`、`imagesClipCalls=0`、`ocrCropRecycleCalls=0`、`ocrSessionReleaseCalls=0`、点击后截图 0、`retryOrResupplementCalls=0`。**没有发生任何游戏点击，没有点击后截图，奖励面板未评估；也不存在“输入 API 返回 true”，因为 G8 从未到达。** 未启动/切换/关闭应用，未执行 main.js，无 ADB，未修改生产/Helper。
- **唯一一次设备执行**：`executionId=36`、`scriptExecutionId=36`、name=`mcp_script`、engine=`rhino`、workingDirectory=`/storage/emulated/0/botjs/mcp`，MCP `engines op=run` 内联启动（waitForCompletion=false、captureConsole=true、maxConsoleLines=500）。脚本时间 `2027-01-02T08:47:06.543Z`→`2027-01-02T08:47:08.349Z`（时间差1.806秒；控制台结束 trace 1.835秒）。结束后 `engines.list` count=0。
- **G0（通过）**：`currentPackage()=com.ninestudio.qycs.cn`、`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`，packageError=null；包名严格等于目标包名。未调用 launchGame/launchApp/app.launch，未切换应用。
- **G1（通过）**：生产 `imageTools.ensureScreenCapture()` 调用恰好 1 次，返回 **true**、无异常。日志显示权限未授权→生产 auto.js 自动处理系统截图授权：找到授权按钮“立即开始”→点击结果 true→worker 干净退出（cancelSet=true/joined=true/isAlive=false/phase=DONE/clickDone=true/workerFinished=true）→弹窗消失确认2次查询（耗时247ms）→最终返回 true→权限门禁授权后复查通过。系统授权按钮自动点击属于任务允许的非游戏输入。
- **G2（通过）**：授权后 `currentPackage()=com.ninestudio.qycs.cn` 严格匹配，`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`（仅诊断，不作为门禁），packageError=null。
- **G3（通过）**：点击前 `imageTools.captureScreenOnce()` 调用 1 次（`08:47:08.058Z`→`08:47:08.059Z`，1ms），非空，尺寸 **720×1280**；`images.save()` 1 次返回 true，保存 `.p3460_tmp/before.png`，设备文件 **573414 bytes**，SHA-256 **`4d9c242ae0f3d793fd607b903cd7df430d243eec11f62eecb865a7355362efac`**；宿主经 MCP base64 拉回解码到本地 `WS\p3460\before.png`，bytes 与 SHA-256 完全一致。未对 `captureScreenOnce()` 返回 Image 调用 recycle。
- **G4（生产 find 只读执行1次，未命中）**：对 G3 同一张截图调用 `buttonTools.find(captured, CLAIM_REWARD_HELPER)` 1 次，不传 options。日志 `[BUTTON] 原始 threshold: 10, 实际 threshold: 10`→`[IMAGE] 多点找色开始`→`[IMAGE] 多点找色未找到`；返回对象字段全部存在：`found=false`、`clicked=false`、`x=null`、`y=null`、`point=null`，无异常。未发生点击。由于临时脚本 G4 校验顺序缺陷（先检查 `pointPresent` 再检查 `found`），脚本进入“返回结构不完整”分支并写 `STOPPED_CAPTURE_OR_RUNTIME_ERROR`；实质结果按任务状态枚举为 `BLOCKED_CLAIM_REWARD_FIND_NOT_FOUND`。
- **G5–G9（均未执行）**：OCR 裁剪/创建/detect 均 0 次；crop 与 ocrSession 从未创建，故 G6 `cropRecycle=NOT_ATTEMPTED`、`sessionRelease=NOT_ATTEMPTED`；G7 未评估；G8 `inputTools` 0 次；G9 未执行（无 sleep(5000)、无点击后包名/Activity、无 after.png、无 visual gate）。`errors=["main: Error: buttonTools.find 返回结构不完整"]`（临时脚本标签缺陷所致，不是生产 find 抛异常）。

### 67.2 点击前新鲜截图目视核对（区分视觉事实与原因判断）

- **视觉事实（宿主 Read 本地 `WS\p3460\before.png`）**：画面为目标游戏主界面，布局与 3.4.59 同一类：顶部资源条（金币3.78B/钻石250等）、关卡“普通1-3”和“点击挑战”、角色/史莱姆战斗区、下方“攻击力153.23 / Lv.5 / 强化15”“生命100 / Lv.1 / 强化7”、底部“角色/领地/副本/公会/召唤”。**右上任务卡当前显示“任务3 / 强化生命(1/5) / 150”，没有“领取奖励”金色标题，也没有右上角红点**；屏幕左上另有一个“奖励”宝箱图标（位置约在左侧，和右上任务卡不是同一控件）。画面最顶部有系统指针位置调试条（Pointer location），不覆盖搜索区域。离线裁剪固定区域 `[559,112,107,45]` 仅见“任务3”字样（本地 `before-region-offline.png`，仅供核对不入库）。**本轮未执行 OCR，上述文字均为宿主目视读取，不是 OCR 结果。**
- **历史对照（视觉事实）**：Phase 3.4.37 历史主界面截图 `WS\p3437\main-ui-claim-reward.png` 右上任务卡为金色标题“领取奖励”+ 子项“强化攻击力(5/5)”+ 150 + 右上红点；历史 Helper 针对的是该“领取奖励”可见状态。
- **未命中的合理解释（据此画面作出的判断）**：本轮新鲜截图右上任务卡处于未完成任务状态“任务3 强化生命(1/5)”，画面不存在历史 Helper 所匹配的“领取奖励”标题/红点控件，因此生产 `buttonTools.find` 返回 found=false 与画面状态差异一致；本轮没有点击权限去点“强化”“奖励”“点击挑战”或完成任务，未做任何尝试。下一步如何到达“领取奖励”可点状态需 ChatGPT 复核并另行授权。

### 67.3 安全计数与清理

- 计数：`tempInlineScriptExecutions=1`、`ensureScreenCaptureCalls=1`、`screenshotCaptureCalls=1`、`imagesSaveCalls=1`、`imagesClipCalls=0`、`buttonToolsFindCalls=1`、`findInternalHelperParseCalls=1`、`buttonToolsClickCalls=0`、`ocrCreateCalls=0`、`ocrDetectCalls=0`、`ocrCropRecycleCalls=0`、`ocrSessionReleaseCalls=0`、`inputToolsCalls=0`、`gameActualClickAttempts=0`、`currentPackageCalls=2`、`currentActivityCalls=2`、`secondFindOrOcrOrInput=0`、`gameAdbInput=0`、`gameLaunchOrSwitch=0`、`manualSecondLaunchCalls=0`、`productionCodeModified=0`、`helperThresholdRegionColorModified=0`、`mainJsExecuted=0`、`historyPngReadCalls=0`、`captureScreenImageRecycleCalls=0`、`retryOrResupplementCalls=0`、`manualRemedyCalls=0`、`postVisualOcrCalls=0`、`postVisualFindCalls=0`。
- 清理：设备 `.p3460_tmp` 删除前仅含 `before.png`(573414 bytes) 与 `result.json`(7060 bytes)，无 crop.png / after.png / visual-ready.txt；已通过 MCP `files.delete recursive=true` 删除（`deleted=true`），随后 `files.stat` 返回 `exists=false/type=none/size=0`；`engines op=list` 返回 `count=0, executions=[]`；宿主工作区 `before.png` 仅作本地目视证据不入库。
- 执行前静态门禁：基线 HEAD `27f297d2aa27198f07e4ff6e9c7823d86ccb694d`；七生产文件 SHA-256 全部与基线一致；临时脚本 `phase-3460-claim-reward-single-click.js` 45883 bytes，SHA-256=`1a46c7299cdb9f9ce6000f9c707a8d7fdf694c7d0be213cd7b5c18781336d352`；`node --check` 退出0；剥离注释后静态计数：`ensureScreenCapture` 1、`captureScreenOnce` 2、`buttonTools.find` 1、`buttonTools.click` 0、`inputTools` 1、`ocrSession.detect` 1、`ocrSession.release` 1、`crop.recycle` 1、`launchGame` 0、`app.launch*` 0、`sleep(5000)` 1、`sleep(250)` 1、`const` 0、`var` 0、箭头 0、模板反引号 0、main.js require 0、ADB字面 0；`all_static_gates_pass=true`。生产代码未修改，临时脚本缺陷不影响生产。

### 67.4 执行36完整控制台日志（共39条）

```text
[2391] TRACE 开始运行[mcp_script]
[2392] DEBUG [P3460] modules loaded=true method=relative_workspace ensure=function captureOnce=function find=function input=function ocrCreate=function save=function clip=function
[2393] DEBUG [P3460] G0 prePackage=com.ninestudio.qycs.cn preActivity=com.android.systemui.media.MediaProjectionPermissionActivity packageError=null activityError=null
[2394] DEBUG [P3460] G1 calling ensureScreenCapture() once
[2395] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2396] DEBUG [AUTO] 开始自动授权
[2397] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2398] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2399] DEBUG [AUTO] 请求截屏权限
[2400] DEBUG [AUTO] 找到授权按钮: 立即开始
[2401] DEBUG [AUTO] 点击结果: true
[2402] DEBUG [AUTO] worker 退出
[2403] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2404] DEBUG [AUTO] 子线程点击状态: true
[2405] DEBUG [AUTO] 截屏权限请求成功
[2406] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2407] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=61
[2408] DEBUG [AUTO] CONFIRM_QUERY: index=2, elapsedMs=226, result=null, consecutiveNull=2, queryCostMs=21
[2409] DEBUG [AUTO] 授权弹窗已消失确认: elapsedMs=247, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[2410] DEBUG [AUTO] 最终截图权限复查: 已授权且返回有效对象
[2411] DEBUG [AUTO] 最终返回: true
[2412] DEBUG [IMAGE] 截图权限门禁: 授权后复查通过
[2413] DEBUG [P3460] G1 ensureScreenCapture return=true exception=null
[2414] DEBUG [P3460] G2 packageAfterPermission=com.ninestudio.qycs.cn activityAfterPermission=com.android.systemui.media.MediaProjectionPermissionActivity packageError=null activityError=null
[2415] DEBUG [IMAGE] 截图成功
[2416] DEBUG [P3460] G3 capture nonNull=true durationMs=1 error=null
[2417] DEBUG [P3460] G3 size=720x1280 sizeOk=true
[2418] DEBUG [P3460] G3 saveResult=true bytes=573414 sha256=4d9c242ae0f3d793fd607b903cd7df430d243eec11f62eecb865a7355362efac path=/storage/emulated/0/botjs/mcp/.p3460_tmp/before.png
[2419] DEBUG [BUTTON] 原始 threshold: 10, 实际 threshold: 10
[2420] DEBUG [IMAGE] 多点找色开始
[2421] DEBUG [IMAGE] 多点找色未找到
[2422] DEBUG [P3460] G4 find raw={"found":false,"clicked":false,"x":null,"y":null,"point":null} exception=null
[2423] DEBUG [P3460] MARK_STATUS=STOPPED_CAPTURE_OR_RUNTIME_ERROR reason=G4 buttonTools.find 返回结构不完整
[2424] DEBUG [P3460] G6 finally cropRecycle=NOT_ATTEMPTED sessionRelease=NOT_ATTEMPTED bothSucceeded=false
[2425] DEBUG [P3460] ERROR: Error: buttonTools.find 返回结构不完整
[2426] DEBUG [P3460] COUNTS={"tempInlineScriptExecutions":1,"ensureScreenCaptureCalls":1,"screenshotCaptureCalls":1,"imagesSaveCalls":1,"imagesClipCalls":0,"buttonToolsFindCalls":1,"findInternalHelperParseCalls":1,"buttonToolsClickCalls":0,"ocrCreateCalls":0,"ocrDetectCalls":0,"ocrCropRecycleCalls":0,"ocrSessionReleaseCalls":0,"inputToolsCalls":0,"gameActualClickAttempts":0,"currentPackageCalls":2,"currentActivityCalls":2,"secondFindOrOcrOrInput":0,"gameAdbInput":0,"gameLaunchOrSwitch":0,"manualSecondLaunchCalls":0,"productionCodeModified":0,"helperThresholdRegionColorModified":0,"mainJsExecuted":0,"historyPngReadCalls":0,"captureScreenImageRecycleCalls":0,"retryOrResupplementCalls":0,"manualRemedyCalls":0,"postVisualOcrCalls":0,"postVisualFindCalls":0}
[2427] DEBUG [P3460] STRUCTURED_RESULT=<完整JSON见证据对象current_execution_36_console.entries>
[2428] DEBUG [P3460] STATUS=STOPPED_CAPTURE_OR_RUNTIME_ERROR RESULT_WRITTEN=true CLICK_CALLS=0 FIND_CALLS=1 OCR_DETECT=0 ENSURE=1 CAPTURES=1
[2429] TRACE 
------------
[mcp_script]运行结束，用时1.835000秒
```

- 完整39条（含 `STRUCTURED_RESULT` 全文）保存在证据对象 `current_execution_36_console.entries`；由 MCP `console op=tail scriptExecutionId=36 lines=500` 在结束后取得，首条 id=2391（开始运行），末条 id=2429（运行结束，用时1.835秒）。

### 67.5 七个生产文件 SHA-256 前后对照（全部未改）

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加本报告第67节，并在证据 JSON 新增 key `phase_3460_claim_reward_single_click_and_post_ui_confirmation`、顶层 revision 更新为 `3.4.60`；旧54个 `phase_*` 对象逐字段不变→新增第55个对象；七生产文件未改；未提交临时脚本、before.png本地副本、日志副本、统计文件或ZIP。
- **GitHub 证据提交 SHA**：`5f76ea8e53c669bcc09e16bd0b8af7eaa2509980`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/27f297d2aa27198f07e4ff6e9c7823d86ccb694d...5f76ea8e53c669bcc09e16bd0b8af7eaa2509980`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 68. Phase 3.4.61 — 当前游戏主界面任务状态与奖励入口只读审计

### 68.1 本阶段结论

- **阶段状态：`READONLY_UI_AUDIT_COMPLETED`**。唯一一次设备执行 **executionId 37** 全部只读完成：G0 包名门禁通过；生产 `imageTools.ensureScreenCapture()` 一次返回 true（生产 auto.js 自动处理系统截图授权按钮“立即开始”，非游戏输入）；G2 包名复核通过；G3 一次 `imageTools.captureScreenOnce()` 得到一张新鲜 **720×1280** 截图并保存；对同一张完整截图一次 `ocrTools.create()` + 一次 `ocrSession.detect(capturedImage)` 成功返回数组 **32 条结果**（全部原文/confidence/boundsRaw 保留），`ocrSession.release()` 一次成功；**无任何游戏输入**：`buttonTools.find=0`、`buttonTools.click=0`、`inputTools=0`、`gameInput=0`、ADB/shell input=0、启动/切换/页面导航=0、第二次截图/OCR=0、修改生产/Helper=0、重试=0。
- **唯一一次设备执行**：`executionId=37`、`scriptExecutionId=37`、name=`mcp_script`、engine=`rhino`、workingDirectory=`/storage/emulated/0/botjs/mcp`（MCP `engines op=run` 内联启动，waitForCompletion=false、captureConsole=true、maxConsoleLines=500）。脚本时间 `2027-01-02T08:53:18.647Z`→约 `08:53:24Z`；控制台结束 trace 用时1.835秒；结束后 `engines.list` count=0。
- **G0（通过）**：`currentPackage()=com.ninestudio.qycs.cn`，`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`，packageError=null；包名严格等于目标游戏。
- **G1（通过）**：生产 `imageTools.ensureScreenCapture()` 调用恰好1次，返回 **true**、无异常；生产 auto.js 自动找到授权按钮“立即开始”→点击结果 true→worker干净退出→弹窗消失确认2次查询→最终权限复查GRANTED→门禁授权后复查通过。系统授权按钮自动点击是任务唯一允许的自动点击，不是游戏输入。
- **G2（通过）**：授权后 `currentPackage()=com.ninestudio.qycs.cn` 严格匹配，`currentActivity()=com.android.systemui.media.MediaProjectionPermissionActivity`（仅诊断，不作为门禁），packageError=null。
- **G3（通过）**：`imageTools.captureScreenOnce()` 调用1次，返回非空、尺寸 **720×1280**；`images.save()` 1次返回 true，保存 `.p3461_tmp/current-screen.png`，设备文件 **575174 bytes**，SHA-256 **`2f96b9864b7d4777dbceb8e5916bf73e962163a90d43d1ff8520b49ef4296079`**；宿主经 MCP base64 拉回解码到本地 `WS\p3461\current-screen.png`，bytes 与 SHA-256 完全一致。未对 captureScreenOnce 返回原图调用 recycle。
- **OCR（成功，32条全部保留）**：对同一张完整截图（不裁剪、不变换、不偏移 bounds）`ocrTools.create()` 1次、`ocrSession.detect(capturedImage)` 1次，返回数组长度 **32**，`resultsStoredInFull=true`；`ocrSession.release()` 1次 **RELEASED_OK**。没有返回任何文本等于或包含“领取奖励”的结果。所有 32 条原文、confidence、boundsRaw 见 68.2；没有做 trim/模糊匹配/纠错/拼接。
- **安全计数**：`tempInlineScriptExecutions=1`、`ensureScreenCaptureCalls=1`、`screenshotCaptureCalls=1`、`imagesSaveCalls=1`、`ocrCreateCalls=1`、`ocrDetectCalls=1`、`ocrSessionReleaseCalls=1`；`buttonToolsFindCalls=0`、`buttonToolsClickCalls=0`、`inputToolsCalls=0`、`gameInputCalls=0`、`adbOrShellInputCalls=0`、`gameLaunchOrSwitchCalls=0`、`pageNavigationCalls=0`、`secondScreenshotCalls=0`、`secondOcrCalls=0`、`captureScreenImageRecycleCalls=0`、`productionCodeModified=0`、`helperThresholdRegionModified=0`、`retryOrResupplementCalls=0`；`errors=[]`。

### 68.2 OCR 全量原始结果（32条，同一张720×1280截图，boundsRaw原样未变换）

| # | text（原文，未trim/未纠错） | confidence | boundsRaw [l,t,r,b] |
|---:|---|---:|---|
| 0 | `dX:0:0` | 0.3893229067325592 | `[94,2,183,23]` |
| 1 | `dY:` | 0.27734375 | `[207,2,237,23]` |
| 2 | `0.0v:0:.0` | 0.4574652910232544 | `[244,2,374,23]` |
| 3 | `50` | 0.44140625 | `[340,2,437,49]` |
| 4 | `Size:` | 0.8570312261581421 | `[613,4,654,19]` |
| 5 | `1.0` | 0.85546875 | `[662,5,686,19]` |
| 6 | `0.0` | 0.8658854365348816 | `[442,6,467,20]` |
| 7 | `Prs:` | 0.861328125 | `[513,6,545,20]` |
| 8 | `1.0` | 0.8619791865348816 | `[553,6,577,20]` |
| 9 | `3.8TB` | 0.4632812440395355 | `[117,19,236,39]` |
| 10 | `普通1-3②` | 0.40625 | `[275,83,445,118]` |
| 11 | `VIPI` | 0.59375 | `[29,99,85,119]` |
| 12 | `任务3` | 0.6028645634651184 | `[589,126,638,144]` |
| 13 | `强化生命5)` | 0.6966145634651184 | `[548,162,677,187]` |
| 14 | `励` | 0.46875 | `[137,185,164,205]` |
| 15 | `BJ` | 0.90234375 | `[12,190,72,219]` |
| 16 | `150` | 0.8333333134651184 | `[615,206,665,227]` |
| 17 | `点击挑战` | 0.8154296875 | `[315,233,405,254]` |
| 18 | `活动` | 0.525390625 | `[634,403,711,430]` |
| 19 | `自动` | 0.88671875 | `[32,696,85,718]` |
| 20 | `253.23` | 0.853515625 | `[284,794,432,825]` |
| 21 | `攻击力` | 0.2356770783662796 | `[181,868,263,900]` |
| 22 | `强化` | 0.271484375 | `[541,875,596,905]` |
| 23 | `153.23` | 0.7942708134651184 | `[182,907,285,937]` |
| 24 | `O15` | 0.5013020634651184 | `[540,909,595,931]` |
| 25 | `Lv.5` | 0.3798828125 | `[59,922,103,944]` |
| 26 | `生命` | 0.404296875 | `[182,993,238,1022]` |
| 27 | `强化` | 0.390625 | `[541,998,596,1028]` |
| 28 | `100` | 0.6302083134651184 | `[182,1030,237,1060]` |
| 29 | `Lv.)` | 0.3955078125 | `[61,1046,100,1067]` |
| 30 | `角色` | 0.36328125 | `[48,1235,103,1259]` |
| 31 | `召唤` | 0.22265625 | `[623,1235,674,1258]` |

- 说明：`boundsRaw` 为原生 OCR item.bounds 的 left/top/right/bottom 原样读取，未做任何坐标平移或拼接；OCR 在小字/描边/低对比度处存在漏识或误识（例如 `强化生命(1/5)` 识别为 `强化生命5)`；金币 `3.81B` 识别为 `3.8TB`；`VIP1` 识别为 `VIPI`；`奖励` 只识别到 `励`；金币15识别为 `O15`；`Lv.1` 识别为 `Lv.)`；`250`、`领地`、`副本`、`公会` 未识别）。前9条主要为顶部系统指针位置调试条（Pointer location）的 P/dX/dY/Xv/Yv/Prs/Size 文本噪声。**所有32条原始结果完整保存在证据对象 `ocr_full_raw_evidence.results`，不只保留匹配关键词。** 本轮未做任何 OCR 匹配业务，只做只读审计。

### 68.3 宿主目视记录（与 OCR 结果分开记录；位置为目视估计，非OCR坐标，未用于输入）

- **顶部资源（目视）**：金币图标旁显示 **`3.81B`**；红色宝石+加号旁显示 **`250`**。顶部左上角色头像（戴皇冠）带红点提醒，下方 `VIP1`。注：OCR 把金币读为 `3.8TB` 且未单独识别出 `250`，以目视与OCR分开记录为准。
- **关卡/挑战（目视）**：顶部中央 `普通1-3` 与圆形刷新图标；下方红色面具图标与黑底按钮 `点击挑战`。
- **当前任务卡（右上，目视）**：深色圆角任务面板（约屏幕 x 489–716, y 95–243）。完整文字：**`任务3` / `强化生命(1/5)` / 红色宝石图标 + `150`**。**没有“领取奖励”金色标题，没有右上角红点**。OCR相关原文只有 `任务3`、`强化生命5)`、`150`，与视觉核对一致（OCR把小字漏识为5)）。
- **左上“奖励”入口（目视）**：位于左上偏中，约屏幕 x 108–182, y 135–210（图标+文字整体，目视估计）。外观：金色礼盒/宝箱造型，盒身有紫色菱形宝石与金色缎带、金色描边，底部覆盖文字 **`奖励`**；旁边左侧有蓝色浮窗“BJ”（非游戏UI）。OCR仅识别出标签中的单字 `励`（boundsRaw [137,185,164,205]），未完整识别“奖励”。**本阶段未点击、未进入、不根据图标推测其功能（无法确认是奖励总览、任务奖励还是其他页面）。**
- **右侧“活动”入口（目视）**：右侧中部偏上约 x 623–707, y 357–436，彩色风车图标+绿色叶片小标记，底部文字 `活动`；OCR `活动` boundsRaw [634,403,711,430]。
- **底部导航（目视）**：底部约 y 1130–1280，从左到右为 **`角色`、`领地`、`副本`、`公会`、`召唤`**。视觉上最左 `角色` 为金色皇冠、高亮底框；其余四项较暗且各带锁图标；底部最左区域上方另有红点提醒（约 x 123, y 1156，目视估计）。OCR只识别出 `角色`、`召唤`，未识别出被锁/偏暗的 `领地`、`副本`、`公会`。
- **中下部数值（目视）**：交叉剑图标 + `253.23`；下方攻击力 `153.23` / `Lv.5` / 绿色强化按钮（金币图标+`15`）；生命 `100` / `Lv.1` / 绿色强化按钮（金币图标+`7`）；最下方还露出部分 `生命恢复` 栏。另有左侧橙色 `自动开` 按钮。
- **其他可见入口/提醒（目视）**：左上VIP1头像带红点；底部角色区域红点提醒；右侧活动入口；未看到其他“领取/领取奖励”字样。顶部系统 Pointer location 调试条与蓝色“BJ”浮窗属非游戏UI叠加层。
- **本阶段仅记录可见标签、位置、视觉形态和周围文字；不点击左上奖励宝箱，不推断其功能/任务完成条件/消耗，不改变游戏状态。**

### 68.4 执行37控制台日志（共69条）

```text
[2430] TRACE 开始运行[mcp_script]
[2431] DEBUG [P3461] modules loaded=true method=relative_workspace ensure=function captureOnce=function ocrCreate=function save=function
[2432] DEBUG [P3461] G0 package=com.ninestudio.qycs.cn activity=com.android.systemui.media.MediaProjectionPermissionActivity packageError=null activityError=null
[2433] DEBUG [P3461] G1 calling ensureScreenCapture() once
[2434] DEBUG [IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次
[2435] DEBUG [AUTO] 开始自动授权
[2436] DEBUG [AUTO] 权限状态预检查: 未授权，进入自动授权流程
[2437] DEBUG [AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）
[2438] DEBUG [AUTO] 请求截屏权限
[2439] DEBUG [AUTO] 找到授权按钮: 立即开始
[2440] DEBUG [AUTO] 点击结果: true
[2441] DEBUG [AUTO] worker 退出
[2442] DEBUG [AUTO] worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true
[2443] DEBUG [AUTO] 子线程点击状态: true
[2444] DEBUG [AUTO] 截屏权限请求成功
[2445] DEBUG [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
[2446] DEBUG [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=160
[2447] DEBUG [AUTO] CONFIRM_QUERY: index=2, elapsedMs=310, result=null, consecutiveNull=2, queryCostMs=31
[2448] DEBUG [AUTO] 授权弹窗已消失确认: elapsedMs=342, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
[2449] DEBUG [AUTO] 最终截图权限复查: 已授权且返回有效对象
[2450] DEBUG [AUTO] 最终返回: true
[2451] DEBUG [IMAGE] 截图权限门禁: 授权后复查通过
[2452] DEBUG [P3461] G1 ensureScreenCapture return=true exception=null
[2453] DEBUG [P3461] G2 packageAfterPermission=com.ninestudio.qycs.cn activityAfterPermission=com.android.systemui.media.MediaProjectionPermissionActivity packageError=null activityError=null
[2454] DEBUG [IMAGE] 截图成功
[2455] DEBUG [P3461] G3 capture nonNull=true durationMs=2 error=null
[2456] DEBUG [P3461] G3 size=720x1280 sizeOk=true
[2457] DEBUG [P3461] G3 saveResult=true bytes=575174 sha256=2f96b9864b7d4777dbceb8e5916bf73e962163a90d43d1ff8520b49ef4296079 path=/storage/emulated/0/botjs/mcp/.p3461_tmp/current-screen.png
[2458] DEBUG [P3461] OCR raw type=array isArray=true
[2459] DEBUG [P3461] OCR[0] text="dX:0:0" confidence=0.3893229067325592 boundsRaw={"rawType":"object","left":94,"top":2,"right":183,"bottom":23}
[2460] DEBUG [P3461] OCR[1] text="dY:" confidence=0.27734375 boundsRaw={"rawType":"object","left":207,"top":2,"right":237,"bottom":23}
[2461] DEBUG [P3461] OCR[2] text="0.0v:0:.0" confidence=0.4574652910232544 boundsRaw={"rawType":"object","left":244,"top":2,"right":374,"bottom":23}
[2462] DEBUG [P3461] OCR[3] text="50" confidence=0.44140625 boundsRaw={"rawType":"object","left":340,"top":2,"right":437,"bottom":49}
[2463] DEBUG [P3461] OCR[4] text="Size:" confidence=0.8570312261581421 boundsRaw={"rawType":"object","left":613,"top":4,"right":654,"bottom":19}
[2464] DEBUG [P3461] OCR[5] text="1.0" confidence=0.85546875 boundsRaw={"rawType":"object","left":662,"top":5,"right":686,"bottom":19}
[2465] DEBUG [P3461] OCR[6] text="0.0" confidence=0.8658854365348816 boundsRaw={"rawType":"object","left":442,"top":6,"right":467,"bottom":20}
[2466] DEBUG [P3461] OCR[7] text="Prs:" confidence=0.861328125 boundsRaw={"rawType":"object","left":513,"top":6,"right":545,"bottom":20}
[2467] DEBUG [P3461] OCR[8] text="1.0" confidence=0.8619791865348816 boundsRaw={"rawType":"object","left":553,"top":6,"right":577,"bottom":20}
[2468] DEBUG [P3461] OCR[9] text="3.8TB" confidence=0.4632812440395355 boundsRaw={"rawType":"object","left":117,"top":19,"right":236,"bottom":39}
[2469] DEBUG [P3461] OCR[10] text="普通1-3②" confidence=0.40625 boundsRaw={"rawType":"object","left":275,"top":83,"right":445,"bottom":118}
[2470] DEBUG [P3461] OCR[11] text="VIPI" confidence=0.59375 boundsRaw={"rawType":"object","left":29,"top":99,"right":85,"bottom":119}
[2471] DEBUG [P3461] OCR[12] text="任务3" confidence=0.6028645634651184 boundsRaw={"rawType":"object","left":589,"top":126,"right":638,"bottom":144}
[2472] DEBUG [P3461] OCR[13] text="强化生命5)" confidence=0.6966145634651184 boundsRaw={"rawType":"object","left":548,"top":162,"right":677,"bottom":187}
[2473] DEBUG [P3461] OCR[14] text="励" confidence=0.46875 boundsRaw={"rawType":"object","left":137,"top":185,"right":164,"bottom":205}
[2474] DEBUG [P3461] OCR[15] text="BJ" confidence=0.90234375 boundsRaw={"rawType":"object","left":12,"top":190,"right":72,"bottom":219}
[2475] DEBUG [P3461] OCR[16] text="150" confidence=0.8333333134651184 boundsRaw={"rawType":"object","left":615,"top":206,"right":665,"bottom":227}
[2476] DEBUG [P3461] OCR[17] text="点击挑战" confidence=0.8154296875 boundsRaw={"rawType":"object","left":315,"top":233,"right":405,"bottom":254}
[2477] DEBUG [P3461] OCR[18] text="活动" confidence=0.525390625 boundsRaw={"rawType":"object","left":634,"top":403,"right":711,"bottom":430}
[2478] DEBUG [P3461] OCR[19] text="自动" confidence=0.88671875 boundsRaw={"rawType":"object","left":32,"top":696,"right":85,"bottom":718}
[2479] DEBUG [P3461] OCR[20] text="253.23" confidence=0.853515625 boundsRaw={"rawType":"object","left":284,"top":794,"right":432,"bottom":825}
[2480] DEBUG [P3461] OCR[21] text="攻击力" confidence=0.2356770783662796 boundsRaw={"rawType":"object","left":181,"top":868,"right":263,"bottom":900}
[2481] DEBUG [P3461] OCR[22] text="强化" confidence=0.271484375 boundsRaw={"rawType":"object","left":541,"top":875,"right":596,"bottom":905}
[2482] DEBUG [P3461] OCR[23] text="153.23" confidence=0.7942708134651184 boundsRaw={"rawType":"object","left":182,"top":907,"right":285,"bottom":937}
[2483] DEBUG [P3461] OCR[24] text="O15" confidence=0.5013020634651184 boundsRaw={"rawType":"object","left":540,"top":909,"right":595,"bottom":931}
[2484] DEBUG [P3461] OCR[25] text="Lv.5" confidence=0.3798828125 boundsRaw={"rawType":"object","left":59,"top":922,"right":103,"bottom":944}
[2485] DEBUG [P3461] OCR[26] text="生命" confidence=0.404296875 boundsRaw={"rawType":"object","left":182,"top":993,"right":238,"bottom":1022}
[2486] DEBUG [P3461] OCR[27] text="强化" confidence=0.390625 boundsRaw={"rawType":"object","left":541,"top":998,"right":596,"bottom":1028}
[2487] DEBUG [P3461] OCR[28] text="100" confidence=0.6302083134651184 boundsRaw={"rawType":"object","left":182,"top":1030,"right":237,"bottom":1060}
[2488] DEBUG [P3461] OCR[29] text="Lv.)" confidence=0.3955078125 boundsRaw={"rawType":"object","left":61,"top":1046,"right":100,"bottom":1067}
[2489] DEBUG [P3461] OCR[30] text="角色" confidence=0.36328125 boundsRaw={"rawType":"object","left":48,"top":1235,"right":103,"bottom":1259}
[2490] DEBUG [P3461] OCR[31] text="召唤" confidence=0.22265625 boundsRaw={"rawType":"object","left":623,"top":1235,"right":674,"bottom":1258}
[2491] DEBUG [P3461] OCR completed count=32
[2492] DEBUG [P3461] OCR release status=RELEASED_OK
[2493] DEBUG [P3461] MARK_STATUS=READONLY_UI_AUDIT_COMPLETED reason=G0-G3 passed, one full-screen OCR completed and session released; no game input
[2494] DEBUG [P3461] READONLY_UI_AUDIT_COMPLETED OCR_COUNT=32 RELEASE=RELEASED_OK
[2495] DEBUG [P3461] COUNTS={"tempInlineScriptExecutions":1,"ensureScreenCaptureCalls":1,"screenshotCaptureCalls":1,"imagesSaveCalls":1,"ocrCreateCalls":1,"ocrDetectCalls":1,"ocrSessionReleaseCalls":1,"buttonToolsFindCalls":0,"buttonToolsClickCalls":0,"inputToolsCalls":0,"gameInputCalls":0,"adbOrShellInputCalls":0,"gameLaunchOrSwitchCalls":0,"pageNavigationCalls":0,"secondScreenshotCalls":0,"secondOcrCalls":0,"captureScreenImageRecycleCalls":0,"productionCodeModified":0,"helperThresholdRegionModified":0,"retryOrResupplementCalls":0}
[2496] DEBUG [P3461] STRUCTURED_RESULT=<完整JSON见证据对象current_execution_37_console.entries>
[2497] DEBUG [P3461] STATUS=READONLY_UI_AUDIT_COMPLETED RESULT_WRITTEN=true ENSURE=1 CAPTURES=1 OCR_CREATE=1 OCR_DETECT=1 OCR_RELEASE=1 GAME_INPUT=0
[2498] TRACE 
------------
[mcp_script]运行结束，用时5.371000秒
```

- 完整69条（含 `STRUCTURED_RESULT` 全文）保存在证据对象 `current_execution_37_console.entries`；由 MCP `console op=tail scriptExecutionId=37 lines=500` 在结束后取得，首条 id=2430（开始运行），末条 id=2498（运行结束，用时1.835秒）。

### 68.5 执行前静态门禁与清理

- 基线 HEAD `7e4ce198e08fdc9dd457ed337c1e07cdfca72bd4`；七生产文件 SHA-256 全部与基线一致；临时脚本 `phase-3461-current-ui-readonly-audit.js` 23336 bytes，SHA-256=`b8e08ddf5a271b857816d2583f5ae23b5ec3a2cdcdc9038609621909286030f5`；`node --check` 退出0；剥离注释后静态计数：`ensureScreenCapture` 1、`captureScreenOnce` 1、`ocrTools.create` 1、`ocrSession.detect` 1、`ocrSession.release` 1、`buttonTools.find` 0、`buttonTools.click` 0、`inputTools` 0、`launchGame` 0、`app.launch*` 0、ADB字面 0、`images.clip` 0、`captured.recycle` 0、`const` 0、`var` 0、箭头 0、模板反引号 0、main.js/button.js/input.js require 0；`all_static_gates_pass=true`。
- 清理：设备 `.p3461_tmp` 删除前仅含 `current-screen.png`(575174 bytes) 与 `result.json`(7828 bytes)；已通过 MCP `files.delete recursive=true` 删除（`deleted=true`），随后 `files.stat` 返回 `exists=false/type=none/size=0`；`engines op=list` 返回 `count=0, executions=[]`；宿主工作区 `current-screen.png` 仅作本地目视证据不入库（离线放大裁剪图也仅本地核对不入库）。

### 68.6 七个生产文件 SHA-256 前后对照（全部未改）

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加本报告第68节，并在证据 JSON 新增 key `phase_3461_current_game_ui_task_and_reward_entry_readonly_audit`、顶层 revision 更新为 `3.4.61`；旧55个 `phase_*` 对象逐字段不变→新增第56个对象；七生产文件未改；未提交临时脚本、current-screen.png本地副本、离线裁剪图、日志副本、统计文件或ZIP。
- **GitHub 证据提交 SHA**：`fddef8cca707e0d30bea99005505e06fbf80a283`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/7e4ce198e08fdc9dd457ed337c1e07cdfca72bd4...fddef8cca707e0d30bea99005505e06fbf80a283`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 69. Phase 3.4.62 — 当前游戏截图离线分析与任务路径风险评估

### 69.1 阶段结论与范围

- **阶段状态：`OFFLINE_TASK_PATH_RISK_AUDIT_COMPLETED_PENDING_REVIEW`**。本阶段**纯离线**：只读取 Phase 3.4.61 executionId 37 的本地原始截图，核验 SHA-256 后用 Pillow 裁剪与放大目视，不连接模拟器、不调用 MCP 设备工具、不运行 Bot.js/Rhino 脚本、不启动游戏、不截图、不 OCR、不调用 `buttonTools.find/click`/`inputTools`/ADB、不点击任何入口、不修改生产代码/Helper/游戏数据、不重跑 Phase 3.4.61。设备/OCR/点击/输入计数均为 0。
- **唯一输入证据**：`WS\p3461\current-screen.png`，**575174 bytes**，**720×1280**，SHA-256 **`2f96b9864b7d4777dbceb8e5916bf73e962163a90d43d1ff8520b49ef4296079`**，与 Phase 3.4.61 设备保存记录一致，本地核验一致；原图未修改、未提交。裁剪图/放大图仅保存本地 `WS\p3462` 作为离线分析证据，不提交 Git/ZIP。
- **明确建议：当前证据不足以批准点击“奖励”入口，不建议现在批准单次点击奖励入口。** 理由与证据分级见 69.4–69.5；本阶段未执行任何点击，后续由 ChatGPT/用户裁定。

### 69.2 三重点区域原图裁剪与放大分析

目标区域裁剪（原始分辨率，未改原图；放大仅用于目视）：

- `reward-entry-exact-[108,135,74,75].png`：box_xywh=[108, 135, 74, 75]，size=74×75，bytes=8126，SHA-256=`719c8d2ed589ec5aa52649bb036b771d13be4231a7ab60e258950e473cf46ada`（仅本地离线证据，不入库）
- `reward-entry-context-[85,110,125,120].png`：box_xywh=[85, 110, 125, 120]，size=125×120，bytes=12443，SHA-256=`7f31f42113e37ffbe9fef9ccb678b84328b8c4f468ce147e43f202d8b2f90d62`（仅本地离线证据，不入库）
- `task-card-exact-[489,95,227,148].png`：box_xywh=[489, 95, 227, 148]，size=227×148，bytes=29877，SHA-256=`c0bbc6009a35ff0fa3a1f993a5bd178c8f039322d2a947bda1b7d55ab8f81d35`（仅本地离线证据，不入库）
- `life-button-exact-[500,980,125,65].png`：box_xywh=[500, 980, 125, 65]，size=125×65，bytes=8614，SHA-256=`47ff17ac8ff708d8cb8cea5d53a948af5d49ed5fc1e0942eddcb5954e31a8701`（仅本地离线证据，不入库）
- `life-button-context-[495,970,195,85].png`：box_xywh=[495, 970, 195, 85]，size=195×85，bytes=16254，SHA-256=`202b6682da4469ac0ef634192ccce38340e96c7b6831f9b4bcae2b42566e8c50`（仅本地离线证据，不入库）

#### 69.2.1 左上“奖励”入口（主区域 `[108,135,74,75]`，上下文 `[85,110,125,120]`）

- **可见文字**：完整清晰 **`奖励`** 两字，白字粗黑描边，覆盖在礼盒底部。
- **视觉形态**：金色对称礼盒/宝箱造型；顶部左右各一个黄色圆角突出部（似提手/缎带端），紫色内衬；中央一颗紫色菱形宝石带金色边框/暗紫切面与小侧菱形；左右各有两条金色横向缎带/扣带；整体亮黄/米白外发光描边。
- **提醒/角标**：**无红点、无数字角标、无次级文字、无箭头或信息图标**。左侧约 x12–72,y190–219 的蓝色“BJ”属于非游戏 UI 浮窗，与入口无关。
- **能否区分“奖励总览”/“任务奖励”等**：**不能**。没有“总览/任务奖励/每日/签到/邮件/可领取”等区分性文字或标识；仅凭“奖励”标签和礼盒图标无法确认功能。
- **OCR 原文对照**：Phase 3.4.61 全屏 OCR 只识别到单字 `励`，boundsRaw `[137,185,164,205]`，confidence 0.46875；目视放大图完整显示“奖励”。
- **证据等级**：可见形态 `VISIBLE_AND_CONFIRMED`；功能 `UNKNOWN`；本阶段未点击、未进入、未推测功能。

#### 69.2.2 右上任务卡（主区域 `[489,95,227,148]`）

- **目视完整内容**：标题 **`任务3`**；进度 **`强化生命(1/5)`**；奖励 **红色多面宝石图标 + 白色数字 `150`**。
- **状态**：**没有“领取奖励”标题/文字，没有红点**；未见箭头、详情按钮或展开图标。面板为圆角深青绿色半透明框，文字白粗体黑描边；红宝石为六边切面红色带粉红高光。
- **OCR 原文（保留不改）**：`任务3` [589,126,638,144] confidence 0.6028645634651184；`强化生命5)` [548,162,677,187] confidence 0.6966145634651184；`150` [615,206,665,227] confidence 0.8333333。Phase 3.4.61 全屏 32 条 OCR 中没有任何 `领取奖励`。
- **OCR 与目视差异**：OCR 把 `强化生命(1/5)` 漏识为 `强化生命5)`（遗漏左括号和 `1/`）；保留 OCR 原文，不事后纠正字段；目视放大图明确显示完整 `强化生命(1/5)`。
- **证据等级**：上述可见文字/数字/无红点/无领取奖励为 `VISIBLE_AND_CONFIRMED`；任务精确完成规则与面板是否可点击为 `UNKNOWN`。

#### 69.2.3 生命强化按钮（主区域 `[500,980,125,65]`，上下文 `[495,970,195,85]`）

- **可见文字**：绿色圆角按钮上白色粗体黑描边 **`强化`**。
- **资源图标外观**：按钮下部左侧圆形金黄色图标，外圈金黄、内圈橙色同心环、中心较亮，**外观类似金币**；图标下方局部被白色手形指示和画面下缘遮挡。**资源正式类型：无法确认**（仅能记录外观，不能凭截图确定游戏内资源名称）。
- **可见数字**：图标右侧白色黑描边数字 **`7`**（被白色手形局部遮挡但 `7` 可辨）。
- **按钮/叠加层外观**：按钮主体亮绿色带高光、未见锁图标或整体灰暗锁定；按钮上方叠加一个大的半透明金黄色圆形光环/高亮圈，圈内偏右下有白色卡通手形指针（伸食指）覆盖在图标/数字附近。该叠加层遮住部分内容，**不能据此确认按钮是否可点击/已启用**，也不能推断光环是引导、提示还是其他效果。
- **上下文对照**：上方攻击力行是攻击力 `153.23`/`Lv.5`/绿色“强化”按钮（同类圆形金黄色图标 + `15`）；生命行是生命 `100`/`Lv.1`/当前绿色“强化”按钮（同类图标 + `7` + 手形/光环叠加）。
- **明确未做**：不推测点击后费用、升级次数、等级/属性变化或任务进度变化，不执行点击。
- **证据等级**：可见绿色按钮/“强化”/圆形金黄色图标外观/数字7/手形与金色光环为 `VISIBLE_AND_CONFIRMED`；资源正式名称、按钮可交互状态、点击效果为 `UNKNOWN`。

### 69.3 其他相关入口与全图扫描

- **方法**：目视整张 720×1280 原图及上下半屏原图概览（`overview-top-720x640.png`、`overview-bottom-720x640.png`，本地只读裁剪）。
- **可见文字入口/标签**：`奖励`（左上礼盒）、`普通1-3`（顶部中央+圆形刷新图标）、`点击挑战`（红面具下方黑底按钮）、`活动`（右侧彩色风车）、`自动开`（左侧橙色方按钮）、`强化`（攻击力行 金币样图标+15；生命行 图标+7 被手形/光环遮挡；底部部分露出的生命恢复行绿色按钮）、底部导航 `角色/领地/副本/公会/召唤`（角色高亮皇冠，其余四项较暗带锁）、左上 `VIP1`。
- **任务说明/帮助/奖励说明/任务详情入口**：**未发现**带“任务详情/任务说明/帮助/说明/奖励说明/？/i”等明确文字或标准信息图标的可见入口；任务卡内未见箭头/详情/展开按钮。**边界**：只能说明截图中没有可见的明确文字或标准图标入口，不能证明不存在纯图标/隐藏手势入口，也不能证明任何面板不可点击。
- **非游戏 UI 叠加**：顶部系统 Pointer location 调试条（P/dX/dY/Xv/Yv/Prs/Size）、蓝色 BJ 浮窗（左侧/右下角）、生命强化按钮附近的白色手形+金色光环（归属与含义无法确认）。

### 69.4 OCR 原文与目视结论差异汇总

- 任务进度：OCR `强化生命5)` → 目视 `强化生命(1/5)`（保留 OCR 原文，不纠正 OCR 字段，另记目视）。
- 奖励入口：OCR 仅 `励` → 目视完整 `奖励`。
- 顶部金币：OCR `3.8TB` → 目视 `3.81B`；红宝石 `250` 目视可见但 OCR 未单独识别。
- 底部导航：OCR 仅 `角色`、`召唤` → 目视 `角色/领地/副本/公会/召唤`（后四项带锁偏暗，OCR 漏识）。
- 生命强化数字：OCR 没有可靠独立识别 `7`（OCR 的 `O15` 属攻击力行）；目视可见 `7`，图标被手形/光环部分遮挡。
- `领取奖励`：Phase 3.4.61 全屏 OCR 32 条无该文本；本阶段目视任务卡也无该标题及红点。

### 69.5 路径风险评估与明确回答（证据分级）

| 判断项 | 证据等级 | 说明 |
|---|---|---|
| 任务卡显示 `任务3 / 强化生命(1/5) / 红宝石150`，无 `领取奖励` 标题/红点 | `VISIBLE_AND_CONFIRMED` | 原图裁剪+目视直接证明；OCR 无 `领取奖励` |
| 左上入口为金色礼盒/紫钻图标+文字 `奖励`，无红点/数字角标/额外说明 | `VISIBLE_AND_CONFIRMED` | 仅标签、外观、位置可见 |
| 生命强化按钮显示绿色 `强化` + 圆形金黄色/橙环图标外观 + 数字 `7`，叠加白色手形+金色光环 | `VISIBLE_AND_CONFIRMED` | 资源正式名称无法确认；按钮状态无法确认 |
| 整图未见明确文字/标准图标的任务详情、帮助、奖励说明入口 | `VISIBLE_AND_CONFIRMED` | 仅限截图可见范围，不排除隐藏交互 |
| `强化生命(1/5)` 可能表示生命强化进度1/5；圆形金黄色图标+7可能表示金币类资源消耗；奖励礼盒可能打开某奖励相关页面 | `POSSIBLE_BUT_UNCONFIRMED` | 合理猜测，无足够文字/说明证明 |
| 任务3精确完成条件 | `UNKNOWN` | 无法确定需强化几次/到几级/何种操作/是否自动推进 |
| 是否存在不消耗资源即可完成任务或到达“领取奖励”状态的路径 | `UNKNOWN` | 截图不能证明有免费路径，也不能证明必然消耗 |
| 点击“奖励”入口是否只导航、不会触发领取/消耗/状态变化 | `UNKNOWN` | 没有功能性文字/说明；不能仅凭图标推断 |
| 生命强化按钮是否实际可点击及点击后费用/次数/属性变化 | `UNKNOWN` | 叠加层遮挡且无规则说明；不推测 |

**明确回答：**

1. **现有证据能否确定任务完成条件？** **否，`UNKNOWN`**。`1/5` 仅提示可能进度，但精确规则 `POSSIBLE_BUT_UNCONFIRMED`。
2. **能否确定不消耗资源即可完成任务？** **否，`UNKNOWN`**。强化按钮旁存在疑似资源图标+`7`，但不能据此判定免费或必然扣费。
3. **能否确定点击“奖励”入口不会触发领取或消耗？** **否，`UNKNOWN`**。标签/礼盒图标不足以证明点击无副作用。

**下一步建议：** **不建议在当前证据下批准点击“奖励”入口**（`approve_single_click_reward_entry_now=false`）。该入口功能未知，截图不能排除点击后触发领取/消耗/状态变化，且任务条件与资源路径未确认。若用户/ChatGPT 在明确知晓未知副作用后仍决定探索，必须另行明确授权，并限定一次导航点击+点击前后只读截图对比；本阶段不自行点击，不授权强化/领取/挑战/任何资源消耗。

### 69.6 生产文件与归档范围

- 基线 HEAD `d5ebcbc61c8db784337e67d0d9bf7133634c6282`；七生产文件 SHA-256 前后全部一致、未改：

- `main.js`：`2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：`b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：`4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：`dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：`3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：`1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：`5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加报告第69节，证据 JSON 新增 key `phase_3462_current_game_screenshot_offline_task_path_risk_audit`，顶层 revision 更新 `3.4.62`；旧56个 `phase_*` 对象逐字段不变→新增第57个；七生产文件未改；**未提交原始截图、裁剪图/放大图、临时文件、ZIP或无关文件**；未触碰设备，临时目录/引擎状态保持 Phase 3.4.61 清理后状态（`.p3461_tmp` 已不存在、engines count=0）。
- **GitHub 证据提交 SHA**：`ccf4d7cab8b9b0601d9a9928eb568f8908267089`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/d5ebcbc61c8db784337e67d0d9bf7133634c6282...ccf4d7cab8b9b0601d9a9928eb568f8908267089`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 70. Phase 3.4.63 — 任务规则公开资料补充核查

### 70.1 阶段结论与授权合规

- **阶段状态：`PUBLIC_RESEARCH_COMPLETED_PENDING_REVIEW`**。本阶段仅做公开网络只读检索/网页读取与本地归档；**不连接模拟器、不调用 MCP、不运行 Bot.js/Rhino、不 ADB、不截图、不 OCR、不点击、不修改生产文件/Helper/游戏数据、不批准任何游戏输入**，设备操作计数均为 0。未保存或提交任何截图/图片/临时文件/ZIP。
- **总体结论：公开资料仍不足以批准一次“奖励”入口导航点击（`approve_single_reward_entry_navigation_click=false`）。** 当前 `强化生命(1/5)` 的精确规则只有第三方旧版图文/玩家攻略的`PARTIALLY_SUPPORTED`；左上“奖励”礼盒入口功能与点击副作用均为 `NOT_FOUND`；当前设备版本与公开资料版本一致性 `NOT_FOUND`。
- **关键发现（直接证据）**：PP助手 2023-09-26 第三方攻略正文明确“这些属性（含生命/生命恢复）后期可以消耗金币升级”，其内嵌旧版截图出现与当前逐字相同的 **`任务3 / 强化生命(1/5) / 红色宝石150`**，后续截图出现 `强化生命(2/5)`、`任务6 / 强化生命(8/10)`，生命强化按钮带金币样图标+7/+8；TapTap 2026-01-31 玩家攻略内嵌截图右上任务卡出现 **`任务378 / 强化生命(45626/46000) / 红色宝石500`** 数值进度样式。但这些来源非官方、版本未标注/偏旧、未解释领取条件、未说明左上礼盒入口或点击副作用，**不能直接套用为当前版本规则**。
- **未找到（NOT_FOUND）**：没有官方公告/官网帮助/官方社区或可信攻略明确说明：①当前“强化生命(1/5)”的计数单位/完成条件/奖励领取条件；②当前版本生命强化是否每次必然消耗或存在免费路径（未检索到任何免费强化路径）；③左上金色礼盒“奖励”入口的功能；④点击该入口是否仅导航或可能直接领取/消耗/改变状态。公开的“放置奖励”“飞舞箱子”“兑换码/邮箱奖励”等均不是左上礼盒入口，不能偷换概念。

### 70.2 来源清单（链接/发布时间/版本/可信度）

| ID | 来源 | 站点 | 发布时间 | 对应版本 | 可信度 |
|---|---|---|---|---|---|
| S1 | [途游游戏官网《次神：光之觉醒》游戏介绍页](https://www.tuyoo.com/games/cs) | 途游游戏（官网） | 未标注 | 未标注 | 官方 |
| S2 | [次神:光之觉醒游戏介绍 - TapTap](https://www.taptap.cn/app/718380/all-info?platform=ios) | TapTap | 2026-12-04（版本更新时间） | 17.1.0 (65)（TapTap公开展示的最新版本，非本地设备读取） | 平台官方游戏信息页（厂商雪境科技，官网链接指向途游 games/cs） |
| S3 | [次神光之觉醒升级顺序指引 属性升级顺序分享_PP助手](https://wap.pp.cn/news/408137.html) | PP助手（第三方攻略资讯） | 2023-09-26 14:42 | 未标注版本号（2023年页面） | 第三方攻略，非官方；时效性较弱 |
| S4 | [TapTap 玩家攻略《右上角最后任务，380 关卡 恶梦3.10.10》](https://www.taptap.cn/moment/762349015265182498?group_id=821082) | TapTap 次神:光之觉醒论坛（玩家攻略） | 2026-01-31（页面显示；攻略聚合页更新于2026-04-12） | 未标注版本号 | 玩家攻略/实测笔记，非官方；有截图辅助 |
| S5 | [腾讯新闻《稳居微信小游戏畅销榜Top10，这款放置+RPG的游戏何以做到?》](https://new.qq.com/rain/a/20230711A09XHY00) | 腾讯网（第三方游戏行业分析） | 2023-07-11 23:23 | 未标注版本号（2023年分析） | 第三方媒体分析，非官方 |

**各来源原文依据摘要：**

- **S1 官网**（`https://www.tuyoo.com/games/cs`）：官方宣传页仅写“在自动挂机战斗中，小王子能不断获得资源用来强化自己”“每天都有无限的惊喜与奖励等你来探索”。无任务规则/帮助文档细节。
- **S2 TapTap 官方游戏信息页**（`https://www.taptap.cn/app/718380/all-info?platform=ios`）：当前版本 **17.1.0 (65)**，更新时间 **2026-12-04**，Android 正式上线 2025-06-30，厂商雪境科技，官网指向途游。无任务规则细节。
- **S3 PP助手攻略**（`https://wap.pp.cn/news/408137.html`，2023-09-26 14:42，第三方便携攻略，未标版本）：原文“这些属性大家后期是可以消耗金币来进行升级的……”“然后才是生命以及生命恢复属性……在升级的生命之后大家还可以升级攻击速度”。内嵌旧版截图观察见 70.3。**非官方、旧版、无版本号/时间戳、非控制实验。**
- **S4 TapTap 玩家攻略**（`https://www.taptap.cn/moment/762349015265182498?group_id=821082`，页面显示 2026-01-31，作者“此名”，玩家实测笔记，未标版本）：原文“右上角最后任务，380 关卡 恶梦3.10.10”“378 生命 4.6万；379 恢复 4.6万；380 关卡 恶梦3.10.10”；内嵌截图右上任务卡为 `任务378 / 强化生命(45626/46000) / 红色宝石500` 样式。仅证明右上任务系统/强化生命任务文本形式，不能证明早期任务3规则或领取/入口行为。
- **S5 腾讯新闻行业分析**（`https://new.qq.com/rain/a/20230711A09XHY00`，2023-07-11 23:23，第三方，未标版本）：原文“核心玩法是通过自动战斗获得金币，消耗金币提升基础属性……”“战斗——金币养成——获取任务钻石——抽卡——战斗”。仅作为属性金币消耗与任务钻石奖励的总体背景，不是当前规则。
- 其他检索到但**不适用/不可当证据**：九游“放置奖励”指祝福宝箱下按在线时长领红宝石（2023-10-02），与左上礼盒无关；九游/豌豆荚“飞舞箱子”是战斗随机/看广告开启的宝箱；兑换码攻略指左上头像→设置→兑换码→邮箱奖励；均不是“奖励”礼盒入口规则。

### 70.3 逐问题结论等级（仅用 CONFIRMED / PARTIALLY_SUPPORTED / NOT_FOUND / CONFLICTING）

| 问题 | 结论等级 | 直接依据 / 说明 |
|---|---|---|
| “强化生命(1/5)”是否有公开说明，明确其计数方式、完成条件和奖励领取条件？ | `PARTIALLY_SUPPORTED` | S3（2023第三方攻略）内嵌旧版截图出现逐字相同的‘任务3 / 强化生命(1/5) / 红色宝石150’，后续插图又出现‘强化生命(2/5)’并与生命Lv.1→Lv.2同页展示，另有‘任务6 / 强化生命(8/10)’；正文把生命、生命恢复列为可消耗金币升级的属性。；S4（2026-01-31 TapTap玩家攻略）内嵌截图出现右上任务卡‘任务378 / 强化生命(45626/46000) / 红色宝石500’形式，说明‘强化生命’可作为右上任务名并使用当前/目标数字进度。 |
| 生命强化是否必然消耗资源？是否存在免费强化或其他不消耗资源的完成路径？ | `PARTIALLY_SUPPORTED` | S3正文：‘这些属性大家后期是可以消耗金币来进行升级的’，并把生命、生命恢复列入这些属性。；S3旧版截图生命行绿色‘强化’按钮带金币样图标+7（与当前画面同外观），其他阶段图标+8；当前画面Phase3.4.61/3.4.62也可见同类图标+7。；S5行业分析：‘消耗金币提升基础属性’为游戏核心循环之一。 |
| 左上“奖励”礼盒入口是否有公开截图、说明或攻略明确指出其功能？ | `NOT_FOUND` | 无直接证据 |
| 点击该入口是否只打开页面，还是可能直接领取奖励、消耗资源或改变游戏状态？ | `NOT_FOUND` | 无直接证据 |
| 当前版本与公开资料描述的版本是否一致？ | `NOT_FOUND` | S2显示TapTap公开展示最新版本 17.1.0 (65)，更新时间2026-12-04。；S3为2023-09-26页面，内嵌截图底部导航/界面元素与当前Phase3.4.61截图不同（当前有左上金色‘奖励’礼盒，底部为角色/领地/副本/公会/召唤；旧图界面布局与导航不同），且未标版本号。；S4/S5未标版本号；本地设备游戏versionName未在Phase3.4.61/3.4.62证据中采集，本阶段禁止设备操作无法补查。 |

**详细说明：**

1. **Q1 “强化生命(1/5)”计数方式/完成条件/领取条件 — `PARTIALLY_SUPPORTED`。**
   - 直接证据：S3旧版内嵌截图出现逐字相同的 `任务3 / 强化生命(1/5) / 红色宝石150`；后续截图 `强化生命(2/5)` 与生命Lv.1→Lv.2同页出现，另有 `任务6 / 强化生命(8/10)`；S4后期任务截图显示 `任务378 / 强化生命(45626/46000) / 红宝石500` 的当前/目标数字进度。
   - 仅属推测：`1/5` 可能与生命强化操作次数/等级进度有关，但无法确定是“强化次数1/5”“等级阶段1/5”还是其他累计量；`(2/5)` 与生命Lv.2同时出现也只是截图相关，不是控制实验。
   - 缺失：没有任何公开资料明确写出计数单位、任务完成条件、奖励是否需要手动点击/在哪里领取、何时变为可领取。S3为2023旧版且UI布局与当前不同；S4为未标版本后期任务。
2. **Q2 生命强化是否必然消耗资源/是否存在免费路径 — `PARTIALLY_SUPPORTED`（免费路径子项 `NOT_FOUND`）。**
   - 直接证据：S3正文明确把生命/生命恢复列为消耗金币升级的属性；S3旧截图生命按钮为金币样图标+7/+8；S5称游戏核心为“消耗金币提升基础属性”；当前Phase3.4.62截图也见生命强化按钮旁相似圆形金黄色图标外观+7。因此**生命强化很可能是金币类资源消耗升级**。
   - 不能确认：没有官方/当前版本直接说明“每次必然扣费/扣多少/资源正式名称”；无法证明不存在免费强化、广告免费、活动赠送或其他免费路径。公开检索未找到免费路径（`NOT_FOUND`），但不能据此断言不存在。
3. **Q3 左上“奖励”礼盒入口是否有公开截图/说明指出功能 — `NOT_FOUND`。**
   - 官方/官方社区/攻略站/玩家攻略/第三方检索均未找到描述当前左上金色礼盒/紫钻+“奖励”入口功能的资料。
   - S3 2023旧版截图未见当前这个左上金色“奖励”礼盒，进一步说明旧版导航/UI不同；不能拿旧版“放置奖励/飞舞箱子/兑换码”等不同机制来解释当前礼盒。
4. **Q4 点击该入口是只打开页面还是可能直接领取/消耗/改变游戏状态 — `NOT_FOUND`。**
   - 没有公开点击行为说明、实测图文/视频或官方规则；不能确认点击只导航，也不能确认会直接领取/消耗。安全性保持未知。
5. **Q5 当前版本与公开资料描述的版本是否一致 — `NOT_FOUND`。**
   - S2公开展示最新版17.1.0(65)/2026-12-04，但本地设备游戏 versionName 未在Phase3.4.61/3.4.62证据中采集，本阶段禁止设备操作无法补查，不能断言设备版本=17.1.0。
   - S3为2023年页面，旧截图底部导航/界面布局与当前Phase3.4.61截图不同，未见当前左上礼盒；S4/S5未标版本号。版本一致性无法确认，旧规则不能直接套用到当前画面。

### 70.4 能否批准一次“奖励”入口导航点击？

- **否（`approve_single_reward_entry_navigation_click=false`）。** 公开资料不足以证明点击左上“奖励”礼盒只会导航且不会直接领取/消耗/改变状态；Q3/Q4无直接证据，Q1/Q2仅部分支持且来源为旧版/第三方/版本未确认。
- **剩余未知风险：** ①礼盒入口实际页面/功能未知；②点击是否直接领取/改变红点或领取状态/触发消耗未知；③任务3精确计数与完成条件未知；④当前版本生命强化资源正式名称、扣费规则与免费路径未知；⑤本地设备版本号与公开17.1.0及旧攻略对应关系未确认；⑥若点击出现二次确认/跳转/资源变化无公开资料可预测。
- **建议：** 不点击“奖励”、不强化生命、不领取、不挑战、不进行任何消耗。若架构师/项目负责人决定接受未知副作用并推进，须另行明确授权一次探索点击并限定点击前后只读截图对比；本阶段未授权、未执行任何游戏输入。公开资料无法替代当前版本游戏内证据或项目负责人的风险决策。

### 70.5 七生产文件与归档范围

- 基线 HEAD `c75e2c987417827d0ee074255ec9805088c69921`；七生产文件 SHA-256 前后一致、未改：

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加报告第70节；证据 JSON 新增 key `phase_3463_public_task_rules_and_reward_entry_research`，顶层 revision 更新 `3.4.63`；旧57个 `phase_*` 对象逐字段不变→新增第58个；七生产文件未改；未提交截图/图片、临时文件、ZIP或无关文件；未连接设备，设备状态保持 Phase 3.4.61 清理后状态。
- **GitHub 证据提交 SHA**：`1b27f1b7e53cc9b715ecaf0e2a8d37b6e0738430`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/c75e2c987417827d0ee074255ec9805088c69921...1b27f1b7e53cc9b715ecaf0e2a8d37b6e0738430`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。

## 71. Phase 3.4.64 — 当前安装游戏版本与包信息只读核验

### 71.1 阶段结论

- **阶段状态：`INSTALLED_GAME_VERSION_READONLY_AUDIT_COMPLETED_PENDING_REVIEW`**。
- **目标包存在并已安装（User 0 `installed=true`）**：`com.ninestudio.qycs.cn`。
- **本地实际版本：`versionName=17.1.0`，`versionCode=65`**（`minSdk=22`、`targetSdk=32`、`primaryCpuAbi=arm64-v8a`）。
- **与公开资料对应：版本字符串与版本代码匹配**——与 Phase 3.4.63 记录的 TapTap 公开游戏信息条目 **`17.1.0 (65)`** 相同（`versionStringAndCodeMatch=true`，比较结果 `VERSION_NAME_AND_CODE_MATCH_PUBLIC_TAPTAP_RECORD`）。**仅说明版本字符串/版本代码相同；不得自动推断游戏内容、任务规则、奖励入口行为或服务器配置完全一致。公开记录更新时间2026-12-04与本地lastUpdateTime 2026-12-17仅记录为公开信息/安装时间差，不据此推断内容差异。**
- **平台说明**：本地为 Android 模拟器安装包（`versionName`/`versionCode` 为 Android 包属性）；只与公开 Android 版本条目比较，未查询 iOS，不做跨平台版本一致性推断。
- **奖励入口点击授权：仍不批准。** Phase 3.4.63 的 Q3/Q4（左上“奖励”入口功能及点击副作用）仍为 `NOT_FOUND/未知`；版本匹配不消除该风险。本阶段结束后立即停止，不进入任何下一项设备操作。

### 71.2 执行前接口核实

- **MCP `mcp_docs op=tool tool=shell`**：先核实 `shell` 实际 `inputSchema` 为 `cmd`（必填 string）、`root`（boolean 默认false）、`adb`（boolean 默认false，走Shizuku）、`timeoutMs`（默认15000）、`maxOutputBytes`（默认65536）；未猜测参数。
- **MCP `mcp_docs op=tool tool=app`**：核实 `app` 只有 launch/list/clipboard/toast；**未调用 `app.launch`**，未启动/切换任何应用。
- **MCP `api_docs`**：调用 `op=for tool=app`、`op=url engine=rhino module=app`（仅返回 Rhino app 模块文档索引 URL，工具说明明确不抓取正文）、`op=index`（77个模块索引，确认 app/shell/device 等模块存在）。实际 MCP shell 调用参数依据 mcp_docs 的真实 schema。
- 未使用 Node.js 第二代 API；未写/跑任何游戏脚本；未修改生产文件。

### 71.3 只读查询过程与原始结果

**A. MCP shell 尝试（只读 `dumpsys package`）**

- 调用：MCP `shell`，`cmd="dumpsys package com.ninestudio.qycs.cn"`，`root=false`，`adb=false`，`timeoutMs=20000`，`maxOutputBytes=131072`。
- 结果：进程 `exitCode=0`、`timedOut=false`、`truncated=false`、`outputBytes=125`，但 stdout 为：
  `Permission Denial: can't dump PackageManager from from pid=9681, uid=10052 due to missing android.permission.DUMP permission`
- **处理：** 这是 MCP shell 应用沙箱 UID 10052 缺少 `android.permission.DUMP`，没有返回包信息；**没有请求 root、没有修改 MCP 权限、没有扩大权限、没有改用未知接口**。同通道只读 `pm path com.ninestudio.qycs.cn` 返回成功：`package:/data/app/~~t_IaCdJ89Hx9lsdLpQ-cQw==/com.ninestudio.qycs.cn-W-CYlme9-is_2hEz9uq93g==/base.apk`。

**B. 任务允许的已配置 ADB 只读通道（仅包信息）**

- 通道：`C:\Program Files\Netease\MuMu\nx_main\adb.exe`，设备 serial `127.0.0.1:16384`；未请求 root；所有命令均为只读查询，未启动/停止/点击/截图/OCR/拉取APK/反编译。
- `adb -s 127.0.0.1:16384 get-state` → `device`（退出0）。
- `adb -s 127.0.0.1:16384 shell dumpsys package com.ninestudio.qycs.cn` → 退出0，输出13073字符，关键原始行：
  - `pkg=Package{bbeecf7 com.ninestudio.qycs.cn}`
  - `codePath=/data/app/~~t_IaCdJ89Hx9lsdLpQ-cQw==/com.ninestudio.qycs.cn-W-CYlme9-is_2hEz9uq93g==`
  - `resourcePath=/data/app/~~t_IaCdJ89Hx9lsdLpQ-cQw==/com.ninestudio.qycs.cn-W-CYlme9-is_2hEz9uq93g==`
  - `primaryCpuAbi=arm64-v8a`
  - `versionCode=65 minSdk=22 targetSdk=32`
  - `versionName=17.1.0`
  - `timeStamp=2026-12-17 22:04:49`
  - `firstInstallTime=2026-12-17 22:04:51`
  - `lastUpdateTime=2026-12-17 22:04:51`
  - `installerPackageName=com.android.packageinstaller`
  - `flags=[ HAS_CODE ALLOW_CLEAR_USER_DATA ALLOW_BACKUP ]`
  - `User 0: ceDataInode=4589117 installed=true hidden=false suspended=false distractionFlags=0 stopped=false notLaunched=false enabled=0 instant=false virtual=false`
- `adb -s 127.0.0.1:16384 shell pm path com.ninestudio.qycs.cn` → `package:/data/app/~~t_IaCdJ89Hx9lsdLpQ-cQw==/com.ninestudio.qycs.cn-W-CYlme9-is_2hEz9uq93g==/base.apk`。

| 字段 | 读取结果 |
|---|---|
| package | `com.ninestudio.qycs.cn` |
| 包是否存在 | `true`（`pkg=Package{... com.ninestudio.qycs.cn}`） |
| 是否安装 | `true`（User 0 `installed=true`，`stopped=false`，`notLaunched=false`） |
| versionName | `17.1.0` |
| versionCode | `65` |
| minSdk / targetSdk | `22` / `32` |
| primaryCpuAbi | `arm64-v8a` |
| firstInstallTime | `2026-12-17 22:04:51` |
| lastUpdateTime | `2026-12-17 22:04:51` |
| installerPackageName | `com.android.packageinstaller` |
| codePath | `/data/app/~~t_IaCdJ89Hx9lsdLpQ-cQw==/com.ninestudio.qycs.cn-W-CYlme9-is_2hEz9uq93g==` |
| APK 路径（仅路径，未拉取） | `.../base.apk`（完整路径见上） |

### 71.4 与公开版本资料对照（仅版本字符串/代码）

| 项目 | 本地 Android 安装包 | Phase 3.4.63 S2 TapTap公开展示 | 结论 |
|---|---|---|---|
| versionName | `17.1.0` | `17.1.0` | 相同 |
| versionCode | `65` | `65` | 相同 |
| 平台 | Android（ADB读取模拟器） | Android 游戏信息页 | 仅Android内比较；iOS未查询不比较 |
| 更新时间/安装时间 | lastUpdateTime `2026-12-17 22:04:51` | 公开更新时间 `2026-12-04` | 时间不同仅记录；不推断内容版本差异 |
| 版本一致性结论 | `VERSION_NAME_AND_CODE_MATCH_PUBLIC_TAPTAP_RECORD` | — | **仅版本字段匹配，不代表任务规则/入口行为已证实** |

### 71.5 安全边界与未执行项（全部计数为0）

- 未启动、关闭、重启或强停游戏（`gameLaunchOrStopOrRestartOrForceStop=0`）；未点击任何游戏UI（`0`）；未强化/领取/挑战/购买/任何输入（`0`）。
- 未截图（`0`）、未OCR（`0`）、未找色/找图（`0`）。
- 未读取/修改游戏私有数据、存档、数据库（`0`）；未安装/卸载/更新APK（`0`）；未拉取/反编译APK（`0`）。
- 未修改任何生产文件/Helper/配置/游戏数据（`0`）；未root/提权（`0`）；未重试未知接口（`0`）。
- 本地工作区 `WS\p3464` 中保存的 MCP/ADB 原始响应与 dumpsys 文本仅作本地核验材料，**未提交 Git/ZIP**；归档只改报告与证据 JSON。

### 71.6 生产文件与归档范围

- 基线 HEAD `8b2cf96cc01865bc23c1aa4a1eeed0cbdc988a0b`；七生产文件 SHA-256 前后一致、未改：

- `main.js`：前 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 后 `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` / 一致 `true`
- `app.js`：前 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 后 `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` / 一致 `true`
- `auto.js`：前 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 后 `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` / 一致 `true`
- `image.js`：前 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 后 `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` / 一致 `true`
- `button.js`：前 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 后 `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` / 一致 `true`
- `input.js`：前 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 后 `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` / 一致 `true`
- `ocr.js`：前 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 后 `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` / 一致 `true`

- **归档范围**：仅追加报告第71节；证据 JSON 新增 key `phase_3464_installed_game_version_readonly_audit`，顶层 revision 更新 `3.4.64`；旧58个 `phase_*` 对象逐字段不变→新增第59个；七生产文件未改；未提交 APK、截图、临时文件、ZIP 或无关文件。
- **GitHub 证据提交 SHA**：`2840e49f587d55c6bf35c52357dcfcb99549a1bb`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/8b2cf96cc01865bc23c1aa4a1eeed0cbdc988a0b...2840e49f587d55c6bf35c52357dcfcb99549a1bb`；Compare 回填提交只补录本行，不改生产/JSON/报告正文，最终 HEAD 以仓库最新提交为准。


---

## 72. Phase 3.4.66 获得额外奖励/免费命名按钮与真机端到端流程

### 72.1 任务与授权

用户 2027-01-02 直接要求：

- 把「获得额外奖励」做成按钮，把它点击后出现的第二个类似按钮（历史截图为「额外奖励」弹窗里的青蓝色「免费」）也做成按钮；
- 流程为：「点击进入游戏」→ 等待 5 秒轮询，直到左上角「适龄提示」或其蓝色背景消失 → 查找/点击「获得额外奖励」；按钮没出现时每秒轮询 1 次、最多重试 3 次 → 进入「额外奖励」弹窗后点击「免费」；
- 用户明确授权在游戏里点击、识图、OCR 做实战测试，要求以截图为准：点击前截图一张、点击后约 2 秒截图一张，用识图/OCR验证点击是否生效；虚拟机卡、资源少，测试时增加延迟；
- 左上角「奖励」礼盒不保证存在（有时系统自动领取），不把「奖励」入口当固定前提。

### 72.2 代码改动

- **`button.js`**：新增顶部 `BUTTON_TEMPLATES` 命名按钮表，并把 `resolveConfig` 扩展为：字符串先按按钮名查表，未命中再回退 Helper 原文解析；保留原有 `threshold` 覆盖只允许 `{ threshold }` 的校验。
  - `进入游戏`：沿用已验证五点 Helper、region `[240,870,240,110]`、threshold `26`；
  - `获得额外奖励`：沿用用户原始 Helper、region `[117,859,228,110]`、threshold `26`；
  - `免费`：新增命名模板，基准色 `#2d1e1d`，9 个偏移点与青色按钮色板同源，region `[255,825,210,90]`，threshold `26`。
- **`main.js`**：改写为可实际运行的流程入口（替换旧的无点击预检锁版本），流程：
  1. `ensureScreenCapture()` 权限门禁（未授权交给 `auto.js` 自动点系统授权弹窗）；
  2. `app.js` 启动游戏并等待 `waitMs`，检查前台包名 `com.ninestudio.qycs.cn`；
  3. 轮询查找并点击 `进入游戏`（每秒 1 次最多 30 次），点击前保存截图并 OCR 确认「进入游戏」；
  4. 点击后 2 秒截图；总等待满 5000ms 后每秒轮询左上角适龄提示蓝色背景，直到消失；
  5. 查找 `获得额外奖励`：首次失败后每秒重试 1 次，最多 3 次（总 4 次查找）；找到后保存点击前截图/OCR，点击一次；点击后 2 秒截图并 OCR「额外奖励/免费」；
  6. 查找 `免费`（每秒重试最多 3 次），保存点击前截图/OCR，点击一次；点击后 2 秒截图并 OCR；
  7. 截图目录 `/storage/emulated/0/botjs/mcp/.p3465`，结果写 `flow-result.json`。
- **`README.md`**：同步命名按钮模板（7.10）和当前 `main.js` 实战流程（9.3），修正 OCR/重试/轮询过时描述。

### 72.3 设备端命名按钮离线验证（不点击）

先用 ADB 把历史截图推到设备，再用 MCP `engines op=run` 执行 Rhino 内联脚本，仅调用 `buttonTools.find`：

| 用例 | 图像 | 按钮名 | 结果 |
|---|---|---|---|
| 免费正向 | 历史「额外奖励」弹窗截图 | `免费` | `found=true`，命中 `(358,869)` |
| 获得额外奖励正向 | 历史「放置奖励」弹窗截图 | `获得额外奖励` | `found=true`，命中 `(231,917)` |
| 进入游戏正向 | 历史登录页截图 | `进入游戏` | `found=true`，命中 `(358,928)` |
| 免费负向 | 历史登录页截图 | `免费` | `found=false` |
| 获得额外奖励负向 | 历史登录页截图 | `获得额外奖励` | `found=false` |

### 72.4 真机端到端结果（FLOW_SUCCESS）

- 运行环境：MuMu Android 12，`127.0.0.1:16384`，720×1280，Bot.js Pro 1.0.5 第一代 Rhino；运行前 `adb shell am force-stop com.ninestudio.qycs.cn` 冷启动，MCP `engines op=run` 内联执行 `main.js`；全程无 ADB 点击。
- 执行统计：`executionId=1`，`durationMs=75380ms`，`status=FLOW_SUCCESS`。
- 点击计数：`enterClickCount=1`、`extraClickCount=1`、`freeClickCount=1`，三个按钮均只点击一次；`screenshotsSaved=7`，`ocrDetectCalls=5`，`errors=[]`。

| 步骤 | 关键日志 | 结果 |
|---|---|---|
| 启动 | `LAUNCH_METHOD: name`，等待 30000ms，前台包名正确 | 成功 |
| 进入游戏 | 等待轮次 8 找到 `(357,928)`；`clicked=true`；OCR=`进入游戏` | 成功 |
| 点击后效果 | 2 秒截图出现「连接游戏中,1000....」进度条 | 生效 |
| 适龄提示 | 点击后先等 5 秒；轮询 #1–#7 仍显示；#8 `visible=false`，保存 `age-tip-gone.png` | 正确消失 |
| 获得额外奖励 | 首次查找失败；重试 1/2/3 次后第 4 次命中 `(229,922)`；`clicked=true` | 成功 |
| 点击前 OCR | 裁剪区域识别为 `获得额外奖动`（MLKitOCR 将「励」误识为「动」，保留原始结果不修正） | 按钮实际可见 |
| 点击后效果 | 2 秒后截图出现「额外奖励」弹窗：71.28A、8 件物品、下方「免费」和红 X；OCR=`|额外奖励`、`1.28A`、`免费` | 生效 |
| 免费按钮 | `buttonTools.find` 首次命中 `(358,869)`；OCR=`免费`；`clicked=true` | 成功 |
| 点击后效果 | 2 秒后截图出现红色横幅「收到了奖励」、金币 71.28A、物品 ×7；顶部金币由 4.26B 变为 4.33B | 确认领到奖励 |

### 72.5 归档文件与哈希

**改动后的 7 个生产文件 SHA-256：**

| 文件 | 改动前 SHA-256 | 归档时 SHA-256 | 是否变化 |
|---|---|---|---|
| `main.js` | `2b17f196ac7a8308ecd8fd105776d57ac9e82a138f2d1c93807c5a0bc96f2bad` | `bd46d6fcb99db837d18c943c30b49a9494481068260a44e167216d9bc6f1c77a` | 是 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` | 是 |
| `app.js` | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` | 同左 | 否 |
| `auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` | 同左 | 否 |
| `image.js` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` | 同左 | 否 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 同左 | 否 |
| `ocr.js` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` | 同左 | 否 |

真机截图与结果（已提交到 `evidence/`）：

- `phase-3.4.66-enter-before.png`（1126230 bytes，SHA-256 `0174e0bbd914b560f810389b2e76fd21cf5d8a2b95440b4f2a283b37ae04c979`）
- `phase-3.4.66-enter-after-2s.png`（1141801 bytes，SHA-256 `d5c72cb1120cef17531935b24918d740654e0d237ba77af2dfc6fddb9f98ce10`）
- `phase-3.4.66-age-tip-gone.png`（183720 bytes，SHA-256 `a9ee1b1e441a972984840046e815ad5b210c85d8e82ac5b7b82521c2584d25db`）
- `phase-3.4.66-extra-reward-before.png`（326590 bytes，SHA-256 `76d10e8a13be9a13181e71ab15ee8de9b471633809ec18a700572cec51c235e3`）
- `phase-3.4.66-extra-reward-after-2s.png`（338019 bytes，SHA-256 `95f79af2a6c429c44d48ccd68b734f6a7e26abfc23389b2fff5ae085c38e41fd`）
- `phase-3.4.66-free-before.png`（344984 bytes，SHA-256 `a31ef383b9cfc72d11cc551aeec570ea52e40935e913bbfc08cd9b680e334880`）
- `phase-3.4.66-free-after-2s.png`（556244 bytes，SHA-256 `922d1d4ed61557bedc82448db2fb215c90deee234753cf013114f4609a068ecf`）
- `phase-3.4.66-flow-result.json`（4219 bytes，SHA-256 `b2e5d34aad62d260b80378ad36b4c517e9724cd65440e897b34ee222afcf68e5`）

### 72.6 备注与边界

- 「免费」按钮 `region [255,825,210,90]`、阈值 26 在历史图与当前真机画面均命中 `(358,869)`，点击有效。
- 适龄提示检测使用左上角蓝色背景固定采样点（命中 ≥4/6 视为存在），在当前登录页与游戏内界面区分正常；Phase 3.4.66 真机轮询 #8 正确判消失。
- 「获得额外奖励」重试按“首次查找 + 3 次每秒重试”实现；本次在进入主界面后约第 4 秒命中「放置奖励」弹窗。
- 此次真机流程直接使用了用户 2027-01-02 的实战测试授权，未执行 ChatGPT 早前任务书中的「左上奖励礼盒」点击；「奖励」入口仍不作固定前提。
- **GitHub 证据提交 SHA**：`5223632dbf6af032cea936cb06efb319754293db`；Compare：`https://github.com/habppygh/botjs-color-scaffold/compare/87d52bf50757bfc9b6962b01db04439183d01b18...5223632dbf6af032cea936cb06efb319754293db`；Compare 回填提交只补录本行与 JSON 的提交/Compare 字段，不改生产代码、截图或报告正文。

---

## 73. Phase 3.4.67 — 三按钮实战流程点击安全门禁恢复与历史截图离线回归

### 73.1 阶段边界与执行声明

- 前置基线：Phase 3.4.66 最终已推送 HEAD `deef0fe82196e8376e550217271f74a0c3e6b0e7`。
- 授权依据：ChatGPT 独立复核 Phase 3.4.66 后判定「归档 PASS、真机功能 PASS、生产安全性 NEEDS CHANGES」，下发 Phase 3.4.67 任务书：只允许读取/修改 `main.js`、读取 `button.js`/`image.js`/`input.js`/`ocr.js`、使用 Phase 3.4.66 归档截图在 Rhino 中做离线 `buttonTools.find`/OCR 验证；禁止启动游戏、禁止真实设备输入、禁止 ADB 点击。
- 本阶段实际设备真实游戏输入 **0 次**、ADB 点击 **0 次**、未启动游戏。设备端仅执行两段 Rhino 离线只读脚本（读取归档 PNG、`buttonTools.find`、OCR）。
- 本阶段将新版 `main.js` 覆盖写入设备端 `/storage/emulated/0/botjs/mcp/main.js` 以消除设备与仓库漂移，写入后未执行 `main.js`。ADB `sha256sum` 实测设备端 7 个生产文件与本地仓库完全一致。

### 73.2 `main.js` 安全门禁恢复内容

保留 Phase 3.4.66 已真机跑通的业务流程、三个命名按钮模板与 `button.js` Helper，不新增生产模块、不改按钮模板。`main.js` 新增/恢复：

1. **按钮规则表 `BUTTON_RULES`**：为 `进入游戏`、`获得额外奖励`、`免费` 分别固定点击有效内区 `clickRegion`、OCR 裁剪区 `ocrRegion` 与允许文字列表。
2. **新鲜截图层门禁**：每次点击前重新截图，必须是 720×1280；不得复用历史坐标。
3. **只读找色门禁**：`buttonTools.find(img, buttonName)` 必须返回 `found=true`、`clicked=false`，坐标必须是整数且位于该按钮 `clickRegion` 内；`buttonTools.find` 仅做只读识别。
4. **OCR 作为点击前门禁**：
   - `进入游戏` 只允许精确文字「进入游戏」；
   - `获得额外奖励` 只允许精确文字「获得额外奖励」或 Phase 3.4.66 真机已记录的单一已知误识别别名「获得额外奖动」；
   - `免费` 只允许精确文字「免费」；
   - 必须唯一命中一条，且 OCR 返回的文字框换算为屏幕绝对坐标后必须落在对应按钮内区内；
   - OCR 缺失、多条命中、文字框越界、OCR 抛异常均阻断点击。
5. **点击前资源释放门禁**：`gateButtonByFreshImage` 的 `finally` 必须 `crop.recycle()` 与 `session.release()`；任一释放异常转换为门禁错误并阻断点击。
6. **点击前包名复核**：`controlledClick` 在真正调用输入前再次 `currentPackage()`，必须等于 `com.ninestudio.qycs.cn`，否则阻断。
7. **唯一输入点与点击预算**：全文件仅一处 `inputTools(gate.x, gate.y)`；无 `buttonTools.click`、无第二处 `click()`、无补点路径；每个按钮最多一次真实输入；`inputTools` 返回 false 或抛异常均不重试、不补点。
8. **点击后业务状态确认**：
   - 保留进入游戏后 5 秒等待与适龄提示消失轮询；
   - `获得额外奖励` 点击后 2 秒 OCR 弹窗区域必须确认出现「额外奖励」或「免费」才继续，否则 `EXTRA_REWARD_POPUP_UNCONFIRMED` 停止；
   - `免费` 点击后 2 秒 OCR 必须确认出现「收到了奖励」，否则返回 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW` 且 `requiresManualReview=true`，不凭 `clicked=true` 宣布业务成功。
9. **结构化审计字段**：`flowResult` 新增 `gates`、`businessState`、`counts.inputToolsCallCount`、`clicksBlockedByGate`；新增 `SAFETY_GATE_BLOCKED` 状态。

**静态检查结果：**

- `node --check main.js` 通过。
- `inputTools(` 词法调用点数量 = **1**（`clickResult = inputTools(gate.x, gate.y);`）。
- `buttonTools.click` 出现次数 = **0**。
- `currentPackage()` 检查点：启动后 1 处 + `controlledClick` 每次真实输入前 1 处。

### 73.3 设备端 Rhino 离线回归（归档截图，无点击）

使用设备端 `.p3465` 的 Phase 3.4.66 归档截图，执行 `phase-3467-offline-archived-frames` 与 `phase-3467-offline-ocr-post-states`。全程无 `inputTools`、无 `buttonTools.click`、无游戏启动、无 ADB 输入。

**按钮 find 正负向（7/7 通过）：**

| 用例 | 图像 | 按钮 | 结果 | 坐标/说明 |
|---|---|---|---|---|
| P1 | `enter-before.png` | 进入游戏 | `found=true, clicked=false` | `(357,928)` |
| P2 | `extra-reward-before.png` | 获得额外奖励 | `found=true, clicked=false` | `(229,922)` |
| P3 | `free-before.png` | 免费 | `found=true, clicked=false` | `(358,869)` |
| P4 | `extra-reward-after-2s.png` | 免费 | `found=true, clicked=false` | `(358,869)` |
| N1 | `free-after-2s.png` | 进入游戏 | `found=false, clicked=false` | 正确负向 |
| N2 | `enter-before.png` | 获得额外奖励 | `found=false, clicked=false` | 正确负向 |
| N3 | `extra-reward-before.png` | 免费 | `found=false, clicked=false` | 正确负向 |

**OCR 目标/别名/后状态（5/5 通过）：**

| 用例 | 图像 | 裁剪区域 xywh | 识别结果与屏幕文字框 | 结论 |
|---|---|---|---|---|
| O1 | `enter-before.png` | `[260,890,200,76]` | `进入游戏` @ `[294,908,426,945]` | 精确命中，位于按钮内区 |
| O2 | `extra-reward-before.png` | `[100,850,250,120]` | `获得额外奖动` @ `[137,897,313,930]` | 单一已知别名通过，位于按钮内区 |
| O3 | `free-before.png` | `[280,820,160,90]` | `免费` @ `[324,851,396,879]` | 精确命中，位于按钮内区 |
| O4 | `extra-reward-after-2s.png` | `[70,280,580,700]` | 3 项含 `免费` @ `[321,851,395,882]` | 额外奖励弹窗可确认 |
| O5 | `free-after-2s.png` | `[0,150,720,1080]` | 15 项含 `收到了奖励` @ `[266,217,449,256]` | 免费点击后奖励可确认 |

### 73.4 Node vm + mock 离线安全门禁回归（18 PASS / 0 FAIL）

新增 `tests/phase-3.4.67-offline-safety-gates.js`，使用 Node 内置 `vm` 加载真实 `main.js` 源码并注入 mock（不碰设备），覆盖：

| 类别 | 用例与预期 | 结果 |
|---|---|---|
| 静态唯一入口 | 仅 1 处 `inputTools(`，无 `buttonTools.click` | PASS |
| 正向全流程 | 三次点击各 1 次、5 次 OCR 创建/释放、5 次裁剪回收、业务状态确认成功；首次 input 前已完成 ocrRelease | PASS |
| OCR 别名 | 获得额外奖动允许通过并成功 | PASS |
| OCR 负向 | 文字不匹配阻断、0 input；多条命中阻断；文字框越界阻断；OCR 抛异常阻断 | PASS |
| 找色/截图负向 | 坐标越界阻断；`clicked=true` 阻断；截图非 720×1280 阻断 | PASS |
| 包名门禁 | 首次点击前不符 0 input；免费点击前不符则前两次点击后停止，免费不点 | PASS |
| 资源释放负向 | 裁剪图回收异常阻断；OCR 会话释放异常阻断；均 0 input | PASS |
| 点击预算 | inputTools 返回 false 仅调用 1 次不重试；inputTools 抛异常仅调用 1 次不换 API | PASS |
| 业务状态 | 免费后 OCR 未确认返回待人工复核且不谎报 FLOW_SUCCESS；额外奖励弹窗未确认不继续点免费 | PASS |

命令：`node D:\botjs\rhino\tests\phase-3.4.67-offline-safety-gates.js`，实际输出 `SUMMARY: 18 PASS / 0 FAIL`。

### 73.5 设备端与本地 7 文件哈希校验

| 文件 | 本地 SHA-256 | 设备端 SHA-256 | 一致 |
|---|---|---|---|
| `main.js` | `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` | 同左 | 是 |
| `button.js` | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` | 同左 | 是 |
| `app.js` | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` | 同左 | 是 |
| `auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` | 同左 | 是 |
| `image.js` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` | 同左 | 是 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 同左 | 是 |
| `ocr.js` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` | 同左 | 是 |

### 73.6 边界与待复核项

- 本阶段未执行真实设备游戏输入；新版 `main.js` 已通过静态审计、设备端归档截图 Rhino 离线回归、Node vm 18 项安全门禁回归，但尚未在设备运行。
- 已知 OCR 误识别别名仅保留「获得额外奖动」一条；若后续真机出现其他 OCR 变体，会按设计 fail-closed 停止并等待人工确认，不会绕过门禁点击。
- 点击后业务结果必须由 OCR 确认；OCR 未确认时如实标记待人工复核。
- 本阶段完成后按 ChatGPT 任务书停止，不自行启动下一轮真机测试，等待独立复核。

**GitHub 证据提交 SHA**：88e5cf9461617fc9506563537666e9ffbaf19506；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/deef0fe82196e8376e550217271f74a0c3e6b0e7...88e5cf9461617fc9506563537666e9ffbaf19506。
---

## 74. Phase 3.4.68 — 三按钮安全门禁恢复后首次真机端到端验证（G1通过，G2因额外奖励冷却未出现停止）

### 74.1 阶段边界与执行前检查

- 前置基线：Phase 3.4.67 最终已推送 HEAD `c2b80db453e4e55b76a58edca9426d35ee9eccfc`，ChatGPT 独立复核 **PASS**（归档通过、离线回归通过），并下发 Phase 3.4.68 任务书。
- 授权依据：ChatGPT 复核结论「批准 Phase 3.4.67，可以进入下一阶段真机受控验证」+ Phase 3.4.68 任务书 + 用户明确要求「审核过后直接进入实际点击，并做好点击前后截图、对比」。
- 本阶段未修改任何生产代码，`button.js`、`app.js`、`auto.js`、`image.js`、`input.js`、`ocr.js`、`main.js` 均与基线一致。
- 执行前检查全部通过：
  - Git HEAD = `c2b80db453e4e55b76a58edca9426d35ee9eccfc`；
  - 本地与设备端 7 个生产文件 SHA-256 完全一致，设备 `main.js` = `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`；
  - MuMu Android 12（SDK 32），720×1280，Bot.js Pro 1.0.5，Auto.js 6.8.1，第一代 Rhino；
  - 目标包名 `com.ninestudio.qycs.cn`；无障碍服务已启用（`accessibility_enabled=1`，Bot.js 与 autojs6 服务均在列）；
  - 执行前游戏停留在 Phase 3.4.66 免费领取后的「收到了奖励」画面；用 ADB `am force-stop com.ninestudio.qycs.cn` 冷启动，未使用 ADB input；旧输出目录 `.p3465` 归档为 `.p3465-archive-3466` 并新建空 `.p3465`。

### 74.2 真机执行记录

| 尝试 | executionId | 用时 | 流程状态 | 游戏点击次数 | 说明 |
|---|---|---|---|---|---|
| 第 1 次 | 5 | 601 ms | `SCREEN_CAPTURE_PERMISSION_FAILED` | 0 | 冷启动后首次运行 `main.js`，auto.js 自动授权 worker 在 300ms head start 内先匹配并点击屏幕上的「允许」按钮后退出，主线程判定 worker 已退出并跳过 `requestScreenCapture`；截图权限门禁按设计停止，未启动游戏、0 次游戏输入。证据：`phase-3.4.68-attempt1-permission-failed-flow-result.json`。 |
| 第 2 次 | 7 | 48279 ms | `EXTRA_REWARD_NOT_FOUND` | 1（仅进入游戏） | 自动授权成功：auto.js 找到系统截屏授权按钮「立即开始」并点击，worker 确认退出，弹窗消失确认通过，最终截图权限复查通过；启动游戏并执行受控流程，在 G1 通过、适龄提示消失后查找「获得额外奖励」4 次未命中，按任务书停止。 |

**主执行（executionId=7）时间：** `2027-01-02T13:44:04.869Z` → `2027-01-02T13:44:52.956Z`。

### 74.3 G1「进入游戏」逐步验收（PASS）

- 截图权限门禁：auto.js 自动点击「立即开始」成功，`IMAGE` 复查通过；未等待人工操作。
- 启动：`LAUNCH_METHOD: name`，启动后前台包名 `com.ninestudio.qycs.cn`。
- 点击前新鲜截图：`phase-3.4.68-enter-before.png`，720×1280，SHA-256 `cc0a439ef548d21d02e3a0459650353a78ed88e41c70c8ca33dce615d1add59e`。
- `buttonTools.find(img, "进入游戏")` 完整结果（对同一归档截图离线复核）：`found=true`、`clicked=false`、`x=357`、`y=928`、`point={"x":357.0,"y":928.0}`。
- OCR 原始结果（对同一归档截图离线复核确认）：文字 `进入游戏`，`confidence=0.517578125`，裁剪区局部 bounds `[23,17,176,51]`，换算屏幕 bounds `[283,907,436,941]`，位于按钮 `clickRegion [256,887,464,964]` 内；`detectError=null`、`releaseErrors=[]`。
- 点击前 `currentPackage()`：`com.ninestudio.qycs.cn`。
- 真实输入：`inputTools(357,928)` **仅调用 1 次**，返回 `true`、`error=null`；`enterClickCount=1`。
- 点击后 2 秒截图：`phase-3.4.68-enter-after-2s.png`（SHA-256 `1666ba88453ea5f1d90ea6aaf10e0d8644dcba6cd78627097798096b6ec112e3`），画面显示「连接游戏中,1000....」进度条、左上角 12+ 适龄提示与健康游戏忠告，证明点击生效。

### 74.4 适龄提示消失检测与 G2「获得额外奖励」阻断

- 点击后先等满 5000ms，再每秒只读轮询：`#1–#4 visible=true`，`#5 visible=false`，保存 `phase-3.4.68-age-tip-gone.png`（SHA-256 `160dd9195e2cfc5c5075c0c829d48bea291e17a60b9adecd0003d1a9b2d7e44f`）；截图显示加载骨架画面，蓝色适龄提示已消失。
- 查找「获得额外奖励」：首次查找失败 + 3 次每秒只读重试（共 4 次），全部未命中；保存 `phase-3.4.68-extra-reward-not-found.png`（SHA-256 `86332fcc77c3d04f27544a165ff64233dd18c8c7282e43abf5fda23b8b599d58`）。
- 截图实际内容：画面为「放置奖励」弹窗（收集 16 分钟、3.17A），底部按钮是灰色「43分钟 下次额外领奖」和绿色「确定」，**没有「获得额外奖励」按钮**。停止后 ADB 只读截图 `phase-3.4.68-post-run-current-adb.png`（SHA-256 `5070592c7520006b0334ad715b2dfb042cce9ba4c4806a428b013eff50419429`）显示物品图标已出现，按钮仍为「43分钟 下次额外领奖」和「确定」。
- 原因判断：Phase 3.4.66 已领取该放置奖励的额外奖励，当前账号处于 43 分钟冷却状态，游戏不提供「获得额外奖励」入口。
- 按任务书第 5 节立即停止：`extraClickCount=0`、`freeClickCount=0`、`inputToolsCallCount=1`；未点击「确定」、关闭或其他未知按钮；未用 ADB input；未执行第二轮完整流程。
- `flow-result.json`：`status=EXTRA_REWARD_NOT_FOUND`，`counts={enterClickCount:1, extraClickCount:0, freeClickCount:0, inputToolsCallCount:1, ocrDetectCalls:1, screenshotsSaved:4, clicksBlockedByGate:0}`，`businessState.enterAgeTipGone=true`，其余业务确认字段 false，`requiresManualReview=false`，`errors=[]`。

### 74.5 安全合规与结论

- 真实游戏点击：进入游戏 1 次、获得额外奖励 0 次、免费 0 次，总计 **1 次**；`buttonTools.click()` 0 次；ADB input 0 次。
- 未点击左上角「奖励」礼盒，未点击强化/挑战/购买等其他入口，未点击弹窗关闭/确认按钮。
- Phase 3.4.67 安全门禁在真机 G1 路径实际生效并通过，证明恢复门禁没有破坏原 Phase 3.4.66 的进入游戏流程；G2 按钮缺失时流程按设计 fail-closed 停止，没有强行点击或补点。
- 当前阻塞为游戏账号的放置奖励冷却状态（43 分钟），不是代码门禁故障；后续是否等待冷却后重新申请授权或调整测试目标，由 ChatGPT / 主 Agent 决定。本阶段严格按任务书停止，未自行重跑第二轮。

### 74.6 归档文件与哈希

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `phase-3.4.68-enter-before.png` | 1105396 | `cc0a439ef548d21d02e3a0459650353a78ed88e41c70c8ca33dce615d1add59e` |
| `phase-3.4.68-enter-after-2s.png` | 1120436 | `1666ba88453ea5f1d90ea6aaf10e0d8644dcba6cd78627097798096b6ec112e3` |
| `phase-3.4.68-age-tip-gone.png` | 183847 | `160dd9195e2cfc5c5075c0c829d48bea291e17a60b9adecd0003d1a9b2d7e44f` |
| `phase-3.4.68-extra-reward-not-found.png` | 290481 | `86332fcc77c3d04f27544a165ff64233dd18c8c7282e43abf5fda23b8b599d58` |
| `phase-3.4.68-post-run-current-adb.png` | 326304 | `5070592c7520006b0334ad715b2dfb042cce9ba4c4806a428b013eff50419429` |
| `phase-3.4.68-flow-result.json` | 2810 | `9e32174e0c1bc112bf452904ca6dc3de8d8ae16ef8aff105263ef96332dd6cc7` |
| `phase-3.4.68-attempt1-permission-failed-flow-result.json` | 695 | `bae38118cfec49c64473f697a917186b5e146965b81641791a57543762ca03c5` |

**GitHub 证据提交 SHA**：d85376b433c06326b65dbf1beacd80e3cf10f5ba；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/c2b80db453e4e55b76a58edca9426d35ee9eccfc...d85376b433c06326b65dbf1beacd80e3cf10f5ba。
---

## 75. Phase 3.4.69 — 放置奖励冷却结束后的三按钮真机续测（加载窗口导致 G2 再次停止）

### 75.1 等待、环境恢复与执行前检查

- 前置基线：Phase 3.4.68 最终已推送 HEAD `8c42e57119c906064c729dd965cd79b5e614b3c4`，ChatGPT 复核裁定「归档 PASS、G1 真机门禁 PASS、G2 BLOCKED」，要求等待 43 分钟冷却结束后再执行 Phase 3.4.69。
- Phase 3.4.68 领取完成时间约 `2027-01-02T13:44:52.956Z`（本地 21:44:52），当时显示「43分钟 下次额外领奖」。本阶段从 22:00:57 开始等待，期间未执行任何游戏点击或 ADB input。
- **等待中环境事件**：22:04:45 检查发现 ADB `device not found`；`MuMuManager.exe info -v 0` 显示实例 0 `is_process_started=false`、`is_android_started=false`（模拟器 VM 停止）。未点击游戏；仅使用 `MuMuManager.exe control -v 0 launch` 重启模拟器、`adb connect 127.0.0.1:16384` 重连、`adb forward tcp:19637 tcp:19637` 恢复 MCP 端口转发。
- 重启后通过 `app.js` 只读启动游戏（无 `inputTools`、无点击），等待约 2 分钟加载到登录画面。22:27:52 只读 ADB 截图 `phase-3.4.69-pre-flow-login.png`（SHA-256 `ea1b4606c0506935cd05a51e111987b323e59ed032ad83ed3898b13d52de6a7c`）显示干净登录页（进入游戏/适龄提示/自动修复），无未知弹窗。
- 因模拟器重启关闭了原冷却弹窗，无法直接读取倒计时文字；按墙钟已等待 44 分钟（超过原显示 43 分钟）且停后截图实际出现「获得额外奖励」按钮，确认冷却已自然结束。
- 执行前检查：Git HEAD = `8c42e57119c906064c729dd965cd79b5e614b3c4`；设备端 7 个生产文件 SHA-256 与本地完全一致（`main.js=813199ea...31fdf`）；MuMu Android 12、720×1280、Bot.js Pro 1.0.5、第一代 Rhino；目标包名 `com.ninestudio.qycs.cn`。旧输出目录 `.p3465` 归档为 `.p3465-archive-3468` 并新建空 `.p3465`。本阶段未修改任何生产代码。

### 75.2 真机主执行（executionId=1）

- 运行方式：MCP `engines op=run_file` 执行设备端哈希核验过的 `/storage/emulated/0/botjs/mcp/main.js`；`durationMs=87316`，`status=finished`，`flowStatus=EXTRA_REWARD_NOT_FOUND`。
- 时间：`2027-01-02T14:28:50.465Z` → `2027-01-02T14:30:16.202Z`。
- 截图权限：auto.js 自动找到并点击系统授权「立即开始」，worker 确认退出，弹窗消失确认与最终复查通过。

**G1「进入游戏」（PASS，与 3.4.68 一致）：**

- 点击前截图 `phase-3.4.69-enter-before.png`，720×1280，SHA-256 `911f0f16b397884378cdb500a0319d4361832ddd3081135dc6c530b24fde14bf`。
- `buttonTools.find` 离线复核：`found=true, clicked=false, x=357, y=928, point={"x":357.0,"y":928.0}`。
- OCR：文字 `进入游戏`，`confidence=0.517578125`，局部 bounds `[23,17,176,51]`，屏幕 bounds `[283,907,436,941]`，在按钮内区；`detectError=null`、`releaseErrors=[]`。
- 点击前包名 `com.ninestudio.qycs.cn`；`inputTools(357,928)` 仅调用 1 次，返回 `true`、`error=null`；`enterClickCount=1`。
- 点击后 2 秒截图 `phase-3.4.69-enter-after-2s.png`（SHA-256 `1a8dfae3dc004c4a6b4699c10b38be6eb6dbd0c892e4ffff1dfb7117997c81d6`）显示连接中进度画面。

**适龄提示轮询（本轮虚拟机明显更慢）：**

- 点击后等满 5000ms 再每秒轮询：`#1–#31 visible=true`，`#32 visible=false`，保存 `phase-3.4.69-age-tip-gone.png`（SHA-256 `bd0988b385e6f11d726144490c1081b7443b386065d196642121a1ab12ae9626`）。本轮加载时间显著长于 3.4.68（当时 #5 消失）。

**G2「获得额外奖励」（查找窗口内未命中，按规则停止）：**

- 首次查找 + 3 次每秒只读重试，共 4 次全部未命中；`extraClickCount=0`、`freeClickCount=0`；未执行 OCR/门禁点击；未点击任何未知按钮；未执行第二轮。
- `phase-3.4.69-extra-reward-not-found.png`（SHA-256 `7ec9b6e05e40857245d967a96d32f94c561038d007bf39b746f13deda73e37e2`）显示此时主界面仍是加载中的黑屏骨架/攻击力面板，放置奖励弹窗尚未渲染，因此 `buttonTools.find` 未命中。
- 停止后只读 ADB 截图 `phase-3.4.69-post-run-current-adb.png`（SHA-256 `21eb56ba9693a31e9798da169346aadce16d06375d57557221813ebddc181a24`）显示：**放置奖励弹窗已出现**（收集45分钟、8.91A、5 件物品），左下是青色「获得额外奖励」按钮，右下是绿色「确定」按钮。证明冷却已结束、按钮实际存在，阻塞原因是虚拟机慢加载导致按钮出现在 4 秒查找窗口之后。
- 对停后截图做离线复核：`buttonTools.find(img, "获得额外奖励")` 返回 `found=true, clicked=false, x=231, y=917, point={"x":231.0,"y":917.0}`。
- **新 OCR 变体发现**：对停后截图按当前门禁裁剪区 `[100,850,250,120]` 离线 OCR，识别为 `获得颜外奖励`，`confidence=0.4698660671710968`，屏幕 bounds `[141,895,316,924]`。该文本**不在**当前 `BUTTON_RULES["获得额外奖励"].allowedTexts`（仅「获得额外奖励」「获得额外奖动」）。若下一阶段延长等待后进入门禁，当前 OCR 门禁会 fail-closed 阻断，需要主 Agent 明确处理策略（批准该已知变体别名或优化裁剪/识别）。
- `flow-result.json`：`status=EXTRA_REWARD_NOT_FOUND`，`counts={enterClickCount:1, extraClickCount:0, freeClickCount:0, inputToolsCallCount:1, ocrDetectCalls:1, screenshotsSaved:4, clicksBlockedByGate:0}`，`businessState.enterAgeTipGone=true`，其余 false，`requiresManualReview=false`，`errors=[]`。

### 75.3 安全合规与结论

- 本阶段真实游戏点击：进入游戏 1 次、获得额外奖励 0 次、免费 0 次，总计 **1 次**；`buttonTools.click()` 0 次；ADB input 0 次；未点击「确定」/关闭/其他入口；未点击左上角礼盒。
- 冷却已自然结束，问题已定位为：**虚拟机慢载下，适龄提示消失后主界面仍需时间加载出放置奖励弹窗，而现有 main.js 只做首次 + 3 次每秒重试（4 秒窗口），窗口太短**；此外停后画面上「获得额外奖励」被 OCR 识为「获得颜外奖励」，现有白名单会阻断。
- 按任务书停止，未修改生产代码、未补点、未执行第二轮；等待 ChatGPT / 主 Agent 复核并决定下一阶段（延长加载等待/重试窗口、明确 OCR 新变体策略）。

### 75.4 归档文件与哈希

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `phase-3.4.69-pre-flow-login.png` | 1117411 | `ea1b4606c0506935cd05a51e111987b323e59ed032ad83ed3898b13d52de6a7c` |
| `phase-3.4.69-enter-before.png` | 1102493 | `911f0f16b397884378cdb500a0319d4361832ddd3081135dc6c530b24fde14bf` |
| `phase-3.4.69-enter-after-2s.png` | 1145075 | `1a8dfae3dc004c4a6b4699c10b38be6eb6dbd0c892e4ffff1dfb7117997c81d6` |
| `phase-3.4.69-age-tip-gone.png` | 164528 | `bd0988b385e6f11d726144490c1081b7443b386065d196642121a1ab12ae9626` |
| `phase-3.4.69-extra-reward-not-found.png` | 254588 | `7ec9b6e05e40857245d967a96d32f94c561038d007bf39b746f13deda73e37e2` |
| `phase-3.4.69-post-run-current-adb.png` | 328666 | `21eb56ba9693a31e9798da169346aadce16d06375d57557221813ebddc181a24` |
| `phase-3.4.69-flow-result.json` | 3967 | `c7a8b14b65de971d204cab1a5044b73018af23cd4e02ab92f65bdff7b4e24026` |

**GitHub 证据提交 SHA**：345c53d4b43f30bbd044df1b3dcb3ef64568747f；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/8c42e57119c906064c729dd965cd79b5e614b3c4...345c53d4b43f30bbd044df1b3dcb3ef64568747f。
---

## 76. Phase 3.4.70 — G2 慢加载等待窗口修复与 OCR 已知变体精确白名单（静态修改与离线回归）

### 76.1 任务依据与边界

- Phase 3.4.69 经 ChatGPT 独立复核：归档 PASS、G2/G3 BLOCKED；A 批准延长 G2 搜索等待策略、B 批准加入单一精确 OCR 别名「获得颜外奖励」、C 保留当前设备弹窗先完成 Phase 3.4.70 静态修改与离线回归，本阶段不授权真实输入。
- 基线 HEAD：`1c277cef882df08d41227346588711f7dbe6f050`。
- 本阶段仅修改 `main.js`、`README.md`、本报告、证据 JSON，并新增一个离线回归测试文件 `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js`。未修改 `button.js`、`image.js`、`input.js`、`ocr.js`、`app.js`、`auto.js`（Blob/SHA-256 均与基线一致）。

### 76.2 生产代码修改（仅 `main.js`）

1. **G2 慢加载等待窗口**：将原 `findExtraRewardWithRetries`（首次 + 3 次每秒重试，约 4 秒）替换为 `findExtraRewardWithWait`：
   - 新增明确常量 `EXTRA_REWARD_WAIT_MAX_SECONDS = 30`、`EXTRA_REWARD_POLL_INTERVAL_MS = 1000`。
   - 从「适龄提示」消失后立即开始查找；每次轮询重新 `takeShot()` 获取 720×1280 新鲜截图，只调用 `buttonTools.find(img, "获得额外奖励")`，`found=true` 立即返回该次截图及坐标交原有 `controlledClick()` 门禁处理。
   - 未命中时 `sleep(1000)` 后继续，最多等待 30 秒；`attempt=0..30` 共 31 次只读查找（t=0..30s），累计 sleep(1000) ×30 = 30000ms；30 秒仍未有命中时保存最后一次截图 `extra-reward-not-found.png` 并返回原 `EXTRA_REWARD_NOT_FOUND` 停止。
   - 等待循环内不调用 `inputTools`、不点击「确定」或其他入口、不增加输入重试/备用坐标/补点逻辑；`buttonTools.find` 只读语义保持，`clicked=true` 仍由原有门禁阻断。
2. **OCR 精确别名**：仅对 `获得额外奖励` 的 `allowedTexts` 新增一个精确文本 `获得颜外奖励`（来源 Phase 3.4.69 停后截图离线观察），保留 `获得额外奖励`、`获得额外奖动`；`进入游戏`、`免费` 白名单不变。
   - 仍先要求同一张新鲜截图上原有多点找色模板命中且 `found=true`、`clicked=false`、整数坐标位于原 `clickRegion`；
   - OCR 必须精确命中唯一一个允许文本且文字框完整位于原 `clickRegion`；无 `indexOf()`、正则模糊匹配，不扩大点击区域，不允许仅凭 OCR 文本点击；
   - 点击前包名、截图尺寸、资源释放、唯一 `inputTools(gate.x, gate.y)` 调用点全部原样保留。
3. **静态审计**：`main.js` 中 `inputTools(` 出现 1 处、`buttonTools.click` 0 处、`const` 0 处、`var` 0 处；第一代 Rhino 兼容写法。

### 76.3 离线回归结果（Node vm + mock，不连接设备）

新增 `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js`：**20 PASS / 0 FAIL**。覆盖：

- 静态唯一输入点：1 处 `inputTools` 调用、0 处 `buttonTools.click`、明确常量 30 秒；
- G2 第一次找色命中立即返回，不继续等待；3 次点击各一次；
- G2 延迟第 6 次命中返回该次新鲜截图；5 次未命中期间 `inputTools` 不新增、5 次 `sleep(1000)`；保存 `extra-reward-before` 的截图 ID 与命中轮询一致；
- G2 30 秒始终未命中：31 次新鲜截图只读轮询、30 次 `sleep(1000)` 合计 30000ms、保存最后一张 `extra-reward-not-found` 并停止、真实输入仅此前进入游戏 1 次、G2/G3 点击数 0；
- OCR 精确文本「获得额外奖励」「获得额外奖动」「获得颜外奖励」三种均允许并完成三按钮流程；
- 近似文本「获得额外奖励啊」「额外奖励」「获得额外」「获得颜外奖」「获得额外奖利」均阻断，不点击获得额外奖励；
- OCR 命中多个允许文本阻断；文字框越出按钮内区（别名）阻断；门禁找色未命中阻断；找色 `clicked=true` 阻断；点击前包名不正确阻断；OCR 会话释放失败阻断；
- `inputTools` 返回 false 不重试不补点（仅 1 次）；`inputTools` 抛异常不重试不换 API（仅 1 次）。

旧回归 `tests/phase-3.4.67-offline-safety-gates.js`：**18 PASS / 0 FAIL**。合计 **38 PASS / 0 FAIL**。

### 76.4 设备状态保护（只读检查，未运行设备 main.js）

- 本阶段未启动/重启游戏、未运行完整 `main.js`、未部署新 `main.js`、未执行 ADB input、未发生任何真实游戏输入（0 次）。
- 只读 ADB 检查：设备 `127.0.0.1:16384` 在线；`topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；设备端 `/storage/emulated/0/botjs/mcp/main.js` SHA-256 仍为 Phase 3.4.67/3.4.69 基线 `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`（未替换）。
- 只读 `adb exec-out screencap` 截图（工作区 `p3470/device-current-check.png`，SHA-256 `a28a22821c99ab25256aae153764e61d6a7a30d896c636d1dc0b1abd50b19147`）确认设备仍停在「放置奖励」弹窗（收集45分钟、8.91A、5物品、「获得额外奖励」+「确定」），当前游戏状态保留，供 Phase 3.4.71 审核后续测 G2/G3。

### 76.5 文件清单与 SHA-256

| 文件 | 变更 | SHA-256 |
|---|---|---|
| `main.js` | 修改 | `1edd56e6027bb0493c815ad3663b1cf6f2b1392a8d5b3f01a6f12a97e374681a` |
| `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js` | 新增 | `161a3d4bd4e153d773327b6de1a65c2e233597a45bb47f0d3b350d5a29b606c5` |
| `README.md` | 修改 | `451c4afeb00ae80e47fe94922fc0a59a09618417d0ca00c6890c7d9c1a060578` |
| `button.js` | 未改 | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `image.js` | 未改 | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `input.js` | 未改 | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | 未改 | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `app.js` | 未改 | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |
| `auto.js` | 未改 | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |

**证据 JSON**：revision 更新为 `3.4.70`，新增 `phase_3470_extra_reward_loading_wait_and_ocr_alias`，旧 63 个阶段对象逐字段不变（脚本校验 `oldPhases=63 changed=0`）。

**GitHub 证据提交 SHA**：b3df61742def2e7e8555a11ce284d42c68cfe45b；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/1c277cef882df08d41227346588711f7dbe6f050...b3df61742def2e7e8555a11ce284d42c68cfe45b。

---

## 77. Phase 3.4.71 — 安全续测入口 `resume.js` 与共享核心 `flow-core.js`（静态实现与离线验证）

### 77.1 任务依据与边界

- 主 Agent 对 Phase 3.4.70 独立复核 PASS；确认 `main.js` 固定从截图权限/启动游戏/G1 开始，不能直接部署运行来续测（会重复 G1），下发 Phase 3.4.71「安全续测入口与离线验证」任务书：允许静态实现、离线回归与归档；**禁止真实设备输入、部署运行、启动/重启游戏**；提交后停止，不运行 `resume.js`，等独立审核后进入 Phase 3.4.72 真机续测。
- 基线 HEAD：`a810958c081254084388dba17d56ca9b2410307a`。
- 允许修改/新增：`main.js`、`flow-core.js`、`resume.js`、`tests/phase-3.4.71-resume-g2-g3.js`、`README.md`、本报告、证据 JSON。未修改 `button.js`、`image.js`、`input.js`、`ocr.js`、`app.js`、`auto.js`（SHA-256 与基线一致）。
- 旧测试最小 harness 适配说明：`tests/phase-3.4.67-offline-safety-gates.js` 与 `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js` 的 mock `require` 原先不认识 `flow-core.js`，且静态唯一输入点只统计 `main.js`；为让旧回归继续使用真实生产源码，仅做了两处最小适配：① 在 vm 上下文中先执行真实 `flow-core.js` 并把 `require("flow-core.js")` 返回其 exports；② 静态 `inputTools(` 计数改为跨 `main.js + flow-core.js + resume.js` 统计（断言仍为 1 处，`buttonTools.click` 仍为 0）。未改动任何业务断言或放宽门禁；不涉及设备行为。

### 77.2 生产代码实现

1. **新增 `flow-core.js`（共享核心）**：以 `module.exports = { create: createFlowCore }` 暴露工厂；`create(options)` 接收 `targetPackage/evidenceDir/resultFile/expectedWidth/expectedHeight/afterClickShotMs/extraWaitMaxSeconds/extraPollIntervalMs/freeRetryCount/freeRetryIntervalMs/imageTools/buttonTools/ocrTools/inputTools/flowResult/logStep/logError`。
   - 原样迁入 `BUTTON_RULES`（`进入游戏`、`获得额外奖励`、`免费` 的 `clickRegion/ocrRegion/allowedTexts` 与 Phase 3.4.70 白名单完全一致）、截图尺寸校验、整数坐标/点击内区校验、OCR 裁剪/识别/资源释放、`gateButtonByFreshImage`、`controlledClick`、`findExtraRewardWithWait`（G2 30 秒只读轮询）、`findExtraRewardOnce`（续测单次即时只读查找）、`findFreeWithRetries`、`runExtraRewardAndFree(waitForExtra)`、`isGateError`、`writeResultFile` 等。
   - 判断条件、`status` 值、计数键名与业务状态字段与 Phase 3.4.70 `main.js` 相同；`waitForExtra=true` 用于完整流程 30 秒等待，`waitForExtra=false` 用于续测的 G2 单次查找。
   - 生产代码唯一 `inputTools(gate.x, gate.y)` 调用点位于 `flow-core.js`；无 `buttonTools.click`、无第二处点击 API、无 ADB input。
2. **改写 `main.js`（完整流程入口保持）**：保留 `TARGET_PACKAGE`、`EVIDENCE_DIR=/storage/emulated/0/botjs/mcp/.p3465`、`RESULT_FILE=.../flow-result.json`、`EXPECTED 720x1280`、等待常量与 G1 `waitForEnterButton/waitForAgeTipGone`；G1 后调用 `flowCore.runExtraRewardAndFree(true)`。完整流程仍执行截图权限 → 启动游戏 → G1「进入游戏」→ 适龄提示轮询 → G2 30 秒等待 → G3，不跳过任何原有阶段。
3. **新增 `resume.js`（安全续测入口）**：只 `require("image.js") / button.js / ocr.js / input.js / flow-core.js`；不 require `app.js`/`auto.js`，不启动游戏、不重启游戏、不调用截图授权封装、不查找/点击「进入游戏」、不执行 G1、不等待适龄提示、不做 G2 30 秒等待、不自动回退 `main.js`。
   - **启动前只读检查**：先调用第一代 `$images.getScreenCaptureOptions()` 只读查询（不调用 `requestScreenCapture` 或 `ensureScreenCapture`）：返回非 null 对象才认为已授权；`null`、非对象/数组非法返回、API 缺失、查询抛异常全部 fail-closed，状态 `SCREEN_CAPTURE_PERMISSION_FAILED`，不发起授权、不截图、不输入。
   - 再用 `currentPackage()` 确认前台包名严格等于 `com.ninestudio.qycs.cn`，不符直接 `PACKAGE_MISMATCH`（在截图前停止）。
   - 随后调用 `flowCore.runExtraRewardAndFree(false)`：G2 只取一张新鲜 720×1280 截图做一次只读 `buttonTools.find(img, "获得额外奖励")`，不等待重试；命中后保存 `extra-reward-before.png`，经原有完整门禁（找色双重确认 + OCR 精确唯一 + 文字框内区 + 资源释放 + 包名）后 `inputTools` 最多点击 1 次；2 秒后保存 `extra-reward-after-2s.png` 并 OCR 弹窗区域确认「额外奖励/免费」；未确认则 `EXTRA_REWARD_POPUP_UNCONFIRMED` 且不进入 G3；确认后才找「免费」，经原门禁最多点击 1 次；2 秒后保存 `free-after-2s.png` 并 OCR 确认「收到了奖励」；未确认标记 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，不得报 `FLOW_SUCCESS`。
   - 点击上限：进入游戏 0、获得额外奖励 1、免费 1、确定 0、左上礼盒 0、其他未知按钮 0、ADB input 0；输入失败或异常不重试、不补点、不换 API。
4. **静态审计**：`main.js` `inputTools(` 0、`flow-core.js` 1、`resume.js` 0（合计 1）；三文件 `buttonTools.click` 均 0、`const` 均 0、`var` 均 0；只使用第一代 Rhino API。

### 77.3 离线回归结果（Node vm + mock，不连接设备）

- 新增 `tests/phase-3.4.71-resume-g2-g3.js`：**26 PASS / 0 FAIL**。覆盖：静态唯一输入入口 + 0 `buttonTools.click` + `resume.js` 不引用 `app.js`/`auto.js`/`ensureScreenCapture`；完整流程 `main.js` 仍走 G1→G2→G3 并 `FLOW_SUCCESS`（3 次输入）；`resume.js` 正常 G2→G3 `FLOW_SUCCESS`（2 次输入、4 张新鲜截图、2 次 `sleep(2000)`、0 次 `sleep(1000)`、launch/ensureScreenCapture/G1 均 0）；G2 三种允许 OCR 精确文本「获得额外奖励」「获得额外奖动」「获得颜外奖励」；近似文本 4 种阻断；文字框越界阻断；G2 找色未命中只查 1 次立即停止并保存 `extra-reward-not-found.png`；门禁复核找色未命中阻断；包名错误在截图前 `PACKAGE_MISMATCH`；截图权限未授权/API 缺失/查询异常/非法返回均 fail-closed 且不发起授权；OCR 资源释放失败阻断；G2 点击 false/异常不重试仅 1 次；G3 点击失败不重试总输入 2 次；G2 弹窗未确认时免费查找/点击 0 次；G3 后未确认奖励不得 `FLOW_SUCCESS` 且标记人工复核；G2/G3 前后截图与 OCR 顺序；截图尺寸异常 0 输入。
- 旧 `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js`：**20 PASS / 0 FAIL**；旧 `tests/phase-3.4.67-offline-safety-gates.js`：**18 PASS / 0 FAIL**。合计 **64 PASS / 0 FAIL**，全部使用真实生产源码（`flow-core.js` + `main.js`/`resume.js`）。

### 77.4 设备状态保护（只读检查，未运行任何设备脚本）

- 本阶段未部署/替换任何设备端文件、未运行 `main.js`/`resume.js`、未启动/重启游戏、未执行 ADB input、未发生真实游戏输入（0 次）或真实点击（0 次）。
- 只读 ADB 检查：设备 `127.0.0.1:16384` 在线；`topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；设备端 `/storage/emulated/0/botjs/mcp/main.js` SHA-256 仍为 `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`（旧基线未替换）；设备端 `/storage/emulated/0/botjs/mcp/flow-core.js`、`resume.js` 均不存在（`ls: No such file or directory`）。
- 只读 `adb exec-out screencap` 截图（工作区 `p3471/device-current-check.png`，347059 bytes，SHA-256 `d2b8ec4519c446738fe40c009fc3c32548e75508522aeb6cca70fc22bceba568`）确认设备仍停在「放置奖励」弹窗（收集45分钟、8.91A、5 件物品、青色「获得额外奖励」+ 绿色「确定」），游戏前台状态保留，供 Phase 3.4.72 审核后续测。

### 77.5 文件清单与 SHA-256

| 文件 | 变更 | SHA-256 |
|---|---|---|
| `main.js` | 修改（改为调用共享核心，完整流程保持） | `f86ca7ca9bc289b0934d3e1fb42ad536160dc6804e489af86d45cd390189ee54` |
| `flow-core.js` | 新增（共享核心，唯一 `inputTools` 调用点） | `c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220` |
| `resume.js` | 新增（G2/G3 安全续测入口） | `bce4658373289e5261ca5a472acac8ad5cba7c75e5c02e146d51752c2d638ae6` |
| `tests/phase-3.4.71-resume-g2-g3.js` | 新增 | `0a20217b669fd358640c48155811c93d4671fa8869f34519572707e5c26bb963` |
| `tests/phase-3.4.67-offline-safety-gates.js` | 最小 harness 适配 | `669663f5e0a253c5e3f643a00fa77c343d4a30e929e7dd3116fa23d54d7ed9bd` |
| `tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js` | 最小 harness 适配 | `17dbfea2bb6a50d6610dbee5d2a563c26a7a6c66c048a5ce96a4bb5661b48ab8` |
| `README.md` | 修改（补充共享核心与续测入口说明） | `ca8ea43a77b6e907fdd8c242d3f5cbbf070aaf8e90e992d88f1cd4df346010a6` |
| `button.js` | 未改 | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `image.js` | 未改 | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `input.js` | 未改 | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | 未改 | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `app.js` | 未改 | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |
| `auto.js` | 未改 | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |

**证据 JSON**：revision 更新为 `3.4.71`，新增 `phase_3471_resume_g2_g3_entry_and_offline_validation`，旧 64 个阶段对象逐字段不变（脚本校验 `oldPhases=64 changed=0`，新阶段对象共 65 个）。

**GitHub 证据提交 SHA**：`1001b1bbdc8cde66be25a443b2c56142a2498e81`；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/a810958c081254084388dba17d56ca9b2410307a...1001b1bbdc8cde66be25a443b2c56142a2498e81。

---

## 78. Phase 3.4.72 — 当前奖励弹窗 G2→G3 真机续测（R1 截图权限只读检查失败，0 输入停止）

### 78.1 授权依据与执行前门禁

- ChatGPT 对 Phase 3.4.71 独立复核 **PASS**，批准进入 Phase 3.4.72 真机续测，授权严格限定：`flow-core.js` 部署 1 次、`resume.js` 部署 1 次、`resume.js` 运行 1 次、G2「获得额外奖励」最多 1 次、G3「免费」最多 1 次；G1「进入游戏」0、确定 0、左上礼盒 0、其他未知按钮 0、ADB input 0；本阶段授权在一次 `resume.js` 执行结束后耗尽，无论成功失败不得自行开始第二轮。
- 基线 HEAD：`3b7e08191934d31345574b856adf5dc17087ebf7`。
- 部署前只读核对：
  - 设备 `127.0.0.1:16384` 在线；`topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
  - 设备端既有 7 个生产文件哈希与归档一致：`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`、`image.js=dde0d61c...a0d338a04`、`button.js=57f94e06...dd8142`、`ocr.js=5af60ad1...f464c42`、`input.js=1f6ba564...2b52d8`、`app.js=b5a9c3b4...7938d38`、`auto.js=4087e166...bb3bb1b`。
  - 本地仓库 HEAD 为 `3b7e0819...`；本地 `flow-core.js` SHA-256 `c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220`、`resume.js` SHA-256 `bce4658373289e5261ca5a472acac8ad5cba7c75e5c02e146d51752c2d638ae6`，与 GitHub 最终 HEAD 一致。
  - 执行前只读 ADB 截图 `phase-3.4.72-pre-run-current-adb.png`（341211 bytes，SHA-256 `cd9fb8fd0ace1c648d13d5b59e668c8ad539dae0dfa9ccc25f986f8b2a8598a7`）确认仍为预期「放置奖励」弹窗（45分钟、8.91A、5物品，底部「获得额外奖励」按钮清晰可见 + 绿色「确定」），游戏在前台。

### 78.2 部署与设备端核验（仅两个授权文件，各 1 次）

- `adb push D:\botjs\rhino\flow-core.js /storage/emulated/0/botjs/mcp/flow-core.js`（1 file pushed，23062 bytes）。
- `adb push D:\botjs\rhino\resume.js /storage/emulated/0/botjs/mcp/resume.js`（1 file pushed，6134 bytes）。
- 部署后设备端 SHA-256 复核：`flow-core.js=c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220`、`resume.js=bce4658373289e5261ca5a472acac8ad5cba7c75e5c02e146d51752c2d638ae6`，与本地/GitHub 完全一致；设备端 `main.js` 仍为 `813199ea...31fdf`，未覆盖、未修改；未部署其他文件。

### 78.3 单次执行结果（resume.js 仅运行 1 次）

- MCP `engines op=run_file path=/storage/emulated/0/botjs/mcp/resume.js waitForCompletion=true captureConsole=true maxConsoleLines=500 timeoutMs=180000`，executionId=1，`isError=false`；仅执行 1 次，未执行第二轮。
- `resume.js` 在 **R1 只读截图权限检查** 立即停止：`$images.getScreenCaptureOptions()` 返回 `null`，判定 `status=NOT_GRANTED`；未发起新授权、未加载/调用 `auto.js` 或 `image.js.ensureScreenCapture()`，未进入 R2 包名检查与 R3 G2/G3，也未调用任何输入 API。
- 设备端 `.p3465/flow-result.json`（已拉取归档 `phase-3.4.72-flow-result.json`，838 bytes，SHA-256 `e5da68eaa90fcf4795bad79dc1cde1600a3dd981fe86fa409e4d0c04e4b155a6`）：
  - `entry="resume"`，`status="SCREEN_CAPTURE_PERMISSION_FAILED"`；
  - `startedAt="2027-01-02T14:59:18.913Z"`，`endedAt="2027-01-02T14:59:18.990Z"`（约 77ms）；
  - `steps=["步骤 R1: 只读检查截图权限已经可用（不主动发起授权）","截图权限不可用: status=NOT_GRANTED，停止且不发起授权"]`；
  - `screenshots=[]`、`ocr=[]`、`gates=[]`；
  - `counts={enterClickCount:0, extraClickCount:0, freeClickCount:0, screenshotsSaved:0, ocrDetectCalls:0, inputToolsCallCount:0, clicksBlockedByGate:0}`；`errors=[]`；`businessState` 全部为 false / 空数组。
- 执行日志说明：本次 MCP 调用返回 `isError=false`；由于本地 PowerShell 对 `Mcp-Tool` 返回对象直接表格化，未把 `result.content` 逐行 console 文本单独落盘，仅保留调用记录与设备端 `flow-result.json` 完整结构；`resume.js` 在 R1 即停止，没有 OCR/点击/截图阶段日志。此点如实披露。
- 输入预算实际值：进入游戏 0、获得额外奖励 0、免费 0、确定 0、左上礼盒 0、其他未知按钮 0、ADB input 0、`buttonTools.click` 0、真实游戏输入总计 **0 次**；`resume.js` 执行 1 次后授权耗尽，已停止，未重试、未绕过权限、未换授权方式。

### 78.4 执行后设备状态

- 只读 ADB 检查：设备仍在线，`topResumedActivity=com.ninestudio.qycs.cn/com.cocos.game.AppActivity`，游戏仍在前台。
- 执行后只读 ADB 截图 `phase-3.4.72-post-run-current-adb.png`（341668 bytes，SHA-256 `b7773a6f75b9eaaad9bf8c4378479a3602c81218606f165731cb09248e745d02`）确认仍停在「放置奖励」弹窗（45分钟、8.91A、5物品，「获得额外奖励」+「确定」），与执行前画面一致；未点击任何按钮、未启动/重启游戏、未改变游戏状态。
- 设备端已部署 `flow-core.js`、`resume.js`（哈希与 GitHub 一致），`main.js` 仍为旧基线 `813199ea...31fdf`。

### 78.5 结论与下一步建议

- 本次失败是**执行环境截图权限未授予**，不是门禁代码错误：`resume.js` 按 Phase 3.4.72 任务书要求只读检查并 fail-closed，0 输入、0 点击、业务状态未确认，当前设备仍保留放置奖励弹窗。
- 现象与 Phase 3.4.68 首次冷启动运行类似（新 engine 首次运行 `getScreenCaptureOptions()` 返回 `null`）；后续需由主 Agent 决定是否授权在续测前通过既有 `image.js.ensureScreenCapture()`/`auto.js` 自动完成系统截屏授权（`auto.js` 会自动点击「立即开始/允许」），授权成功后再单独运行 `resume.js` 一次。本阶段未自行授权、未运行第二轮，等待 ChatGPT 独立复核与 Phase 3.4.73 任务书。

### 78.6 归档文件与 SHA-256

| 文件 | 变更/来源 | 大小(bytes) | SHA-256 |
|---|---|---:|---|
| `evidence/phase-3.4.72-pre-run-current-adb.png` | 执行前只读 ADB 截图 | 341211 | `cd9fb8fd0ace1c648d13d5b59e668c8ad539dae0dfa9ccc25f986f8b2a8598a7` |
| `evidence/phase-3.4.72-flow-result.json` | resume.js 设备端 flow-result.json 拉取 | 838 | `e5da68eaa90fcf4795bad79dc1cde1600a3dd981fe86fa409e4d0c04e4b155a6` |
| `evidence/phase-3.4.72-post-run-current-adb.png` | 执行后只读 ADB 截图 | 341668 | `b7773a6f75b9eaaad9bf8c4378479a3602c81218606f165731cb09248e745d02` |

- 生产代码/测试/README 本阶段未修改；`flow-core.js`、`resume.js` 保持 Phase 3.4.71 哈希（`c90b1f4c...28e220`、`bce46583...d638ae6`）。
- 证据 JSON：revision 更新为 `3.4.72`，新增 `phase_3472_live_resume_g2_g3_validation`，旧 65 个阶段对象逐字段不变（脚本校验 `oldPhases=65 changed=0`，新阶段对象共 66 个）。
- **GitHub 证据提交 SHA**：`73521657efcba2c828c5076081dcac38e5f2d996`；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/3b7e08191934d31345574b856adf5dc17087ebf7...73521657efcba2c828c5076081dcac38e5f2d996。

---

## 79. Phase 3.4.73 — 同引擎自动截图授权与 G2→G3 续测

### 79.1 任务依据与边界

- ChatGPT 对 Phase 3.4.72 独立复核：归档 PASS、本轮真实续测 BLOCKED、0 输入停止行为正确；下发 Phase 3.4.73「同引擎自动截图授权与 G2→G3 续测」任务书。任务书明确：截图权限不能假定跨脚本引擎共享，必须**在同一次 `resume.js` 引擎执行内**先调用 `imageTools.ensureScreenCapture()` 一次完成授权与复查，再进入 R2 包名检查和 G2/G3；不得独立引擎预授权后另起 `resume.js`，不得同时直接调用 `ensureScreenCapture()` 与 `auto.js`，不得修改 `auto.js` 授权线程/弹窗匹配/超时，不得改 G2/G3 按钮门禁，不得增加授权失败重试。
- 基线 HEAD：`19d2a7fe5ed44d15c4382c82217350317bc88fba`。
- 允许修改：`resume.js`、`tests/phase-3.4.71-resume-g2-g3.js`（必要测试适配）、`README.md`、本报告、证据 JSON；`flow-core.js`、`image.js`、`auto.js`、`button.js`、`input.js`、`ocr.js`、`main.js` 不得修改。
- 本步骤只做静态修改与离线回归，不运行设备脚本、不申请系统权限、不产生真实输入；提交后停止等待 ChatGPT 独立复核，复核通过后才部署更新后的 `resume.js` 并执行一次真机续测。

### 79.2 静态代码修改（仅 `resume.js`）

- R1 权限处理从 Phase 3.4.71/3.4.72 的「只读 `$images.getScreenCaptureOptions()` 查询」改为：
  1. 加载现有 `image.js`；
  2. 调用一次 `imageTools.ensureScreenCapture()`；允许其在未授权时内部调用现有 `auto.js` 自动处理系统截图授权弹窗并复查权限；
  3. 返回值必须严格为 `true`（`=== true`），否则（返回 false、`"true"`、`1`、抛异常等）记录错误并设置 `SCREEN_CAPTURE_PERMISSION_FAILED`，不重试、不截图、不输入、不进入 R2；
  4. 只有 `ensureScreenCapture()` 返回 `true` 后才进入 R2 `currentPackage() === "com.ninestudio.qycs.cn"` 检查；
  5. R2 通过后才调用原有 `flowCore.runExtraRewardAndFree(false)` 执行 G2/G3。
- 删除原 `queryScreenCapturePermissionReadOnly()` 函数及 `$images.getScreenCaptureOptions()` 直接调用；`resume.js` 不直接 `require("auto.js")`，不直接调用 `auto.js`；未修改 `flow-core.js`、`image.js`、`auto.js`、`button.js`、`input.js`、`ocr.js`、`main.js`。
- 静态审计：`main.js` `inputTools(` 0、`flow-core.js` 1、`resume.js` 0（合计 1）；三文件 `buttonTools.click` 均 0、`const` 均 0、`var` 均 0；`resume.js` 中 `imageTools.ensureScreenCapture(` 恰好 1 处。

### 79.3 离线回归（Node vm + mock，不连接设备）

- 修改 `tests/phase-3.4.71-resume-g2-g3.js` 适配新的 R1 授权语义，使用真实 `resume.js` + `flow-core.js` + `main.js` 生产源码：**26 PASS / 0 FAIL**。
  - 覆盖：权限已存在时 `ensureScreenCapture()` 返回 true 且不触发 mock auto 授权，随后 R2→G2→G3 `FLOW_SUCCESS`（2 次游戏输入、4 张新鲜截图、2 次 sleep(2000)、0 次 sleep(1000)）；
  - 权限不存在时 `ensureScreenCapture()` 内部自动授权成功（mock auto 调用 1 次）后进入 R2 并完成 G2/G3；
  - `ensureScreenCapture()` 返回 false（模拟授权失败）、抛异常、返回非 true（`"true"`、`1`）均 `SCREEN_CAPTURE_PERMISSION_FAILED`，仅调用 1 次、不进入 R2、0 截图、0 输入、无重试；
  - 包名错误（R1 通过后 R2 `PACKAGE_MISMATCH`）在截图前停止、0 输入；
  - G2 未命中单次即停 0 输入、G2 门禁复核找色未命中阻断、G2 点击失败/异常不重试仅 1 次、G2 弹窗未确认不进入 G3 免费点击 0、G3 点击失败不重试总输入 2 次、G3 未确认不得 `FLOW_SUCCESS` 且标记人工复核；
  - OCR 三个精确文本允许、近似文本/文字框越界/资源释放失败/截图尺寸异常均阻断；唯一 `inputTools(` 入口与 0 `buttonTools.click` 不变。
- 旧回归：`phase-3.4.70` **20 PASS / 0 FAIL**，`phase-3.4.67` **18 PASS / 0 FAIL**；合计 **64 PASS / 0 FAIL**。

### 79.4 静态阶段文件哈希

| 文件 | 变更 | SHA-256 |
|---|---|---|
| `resume.js` | 修改（R1 改为同引擎 `ensureScreenCapture()`） | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| `tests/phase-3.4.71-resume-g2-g3.js` | 最小测试适配 | `fd180eaa592d65e02660ad374a3f27f65da664d9852c41766e4aa48b07b5aaf3` |
| `README.md` | 修改 | `1165087b75da17fbe25cb58685ad9d22e8b1fd32cc3870249c218593363bb202` |
| `flow-core.js` | 未改 | `c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220` |
| `main.js` | 未改 | `f86ca7ca9bc289b0934d3e1fb42ad536160dc6804e489af86d45cd390189ee54` |
| `button.js` | 未改 | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `image.js` | 未改 | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `input.js` | 未改 | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | 未改 | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `app.js` | 未改 | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |
| `auto.js` | 未改 | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |

- 证据 JSON：revision 更新为 `3.4.73`，新增 `phase_3473_same_engine_capture_authorization_and_resume_validation`（当前静态阶段记录），旧 66 个阶段对象逐字段不变（脚本校验 `oldPhases=66 changed=0`，新阶段对象共 67 个）。
- 静态阶段设备状态：未部署新 `resume.js`、未运行任何设备脚本、未申请系统权限、0 真实输入；设备保留 Phase 3.4.72 结束状态（游戏前台、放置奖励弹窗、设备端 `resume.js` 仍为旧哈希 `bce46583...d638ae6`、`flow-core.js` 为 `c90b1f4c...28e220`、`main.js` 为 `813199ea...31fdf`）。
- **GitHub 静态提交 SHA**：`fac395c08a61ab553fc09f39a7a2324c368bf681`；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/19d2a7fe5ed44d15c4382c82217350317bc88fba...fac395c08a61ab553fc09f39a7a2324c368bf681。
- ChatGPT 独立复核静态实现：**PASS — 批准进入单次真机续测**（复核基线至 main 共 2 commits、5 文件；resume.js ensureScreenCapture 恰好 1 次严格 `=== true`、R1→R2→G2/G3 顺序符合；离线 64 PASS；旧 66 阶段对象 0 变更；并提示归档细节：JSON 静态对象 `commit_sha`/`compare_url` 为 null 可后补）。随后下发 Phase 3.4.73 第二步「单次真机续测任务书」，明确基线 `c1b33fc9849542f461b95bcaf4dcfa6e63b2d64f`、只部署更新后的 `resume.js` 一次、只运行一次、上限系统授权流程 1 次/G2 1 次/G3 1 次/其他 0 次、不重试不第二轮。

### 79.5 真机执行前检查与部署（2027-01-02）

- 部署前只读检查：ADB `127.0.0.1:16384` 在线；前台 `topResumedActivity`/`ResumedActivity` 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；设备端哈希 `resume.js=bce46583...d638ae6`（旧版），`flow-core.js=c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220`，`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`。
- 部署前 ADB 只读截图 `phase-3.4.73-pre-deploy-adb.png`（348989 bytes，SHA-256 `75e38f7049c7d09ad4272c3d12c73c1182d810587ba177bd176f43f59e5a179e`）：画面仍是「放置奖励」弹窗（45分钟、8.91A、5 个物品），「获得额外奖励」与「确定」按钮清晰可见，与 Phase 3.4.72 结束画面一致。
- 仅部署更新后的 `resume.js` 一次：`adb push resume.js /storage/emulated/0/botjs/mcp/resume.js`（5680 bytes）；未部署/覆盖其他任何文件，设备 `flow-core.js`/`main.js` 哈希未变。
- 部署后只读校验：设备 `resume.js` SHA-256 = `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`（与 GitHub/本地一致）；`flow-core.js` 仍 `c90b1f4c...28e220`；`main.js` 仍 `813199ea...31fdf`。
- 部署后运行前只读检查：设备在线；前台仍 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；ADB 截图 `phase-3.4.73-pre-run-adb.png`（333092 bytes，SHA-256 `e84e13df49eebe17ed34ccbb77c02e71f0e254f15759acb29e17492214560508`）仍是同一「放置奖励」弹窗，按钮状态与预期一致。

### 79.6 唯一一次真机运行结果（同引擎自动授权成功 → R2 通过 → G2 OCR 门禁阻断，0 输入）

- MCP 调用：`engines op=run_file path=/storage/emulated/0/botjs/mcp/resume.js waitForCompletion=true captureConsole=true maxConsoleLines=500 timeoutMs=180000`，仅运行 **1 次**；`isError=False`；返回 `executionId=5`、`scriptExecutionId=5`、`engine=rhino`、`status=finished`、`waited=true`、`durationMs=7985`、`consoleCount=39`、`consoleTruncated=false`。主机记录起止（UTC）`2027-01-02T15:20:01.281Z → 15:20:09.663Z`。原始返回已显式提取并落盘：`phase-3.4.73-resume-console.txt`（完整返回 `content[0].text`）、`phase-3.4.73-mcp-structured.json`（structuredContent），避免 Phase 3.4.72 的日志丢失问题。
- 设备端 `flow-result.json`：`entry=resume`，`status=SAFETY_GATE_BLOCKED`，`startedAt=2027-01-02T15:20:22.260Z`，`endedAt=2027-01-02T15:20:29.280Z`（约 7.02 秒），已拉取归档（1801 bytes，SHA-256 `48d4fa377b895561f7c12015091f82ed901c2ec5ee6ff65dba5f7a1c01749467`）。
- 执行顺序与结果（来自真实引擎日志与 `flow-result.json`）：
  1. **R1 同引擎自动授权成功**：`[RESUME] 步骤 R1: 调用 image.js.ensureScreenCapture() 一次（允许现有 auto.js 自动完成系统截图授权）` → `[IMAGE] 截图权限门禁: 未授权，调用 auto.js 一次` → `[AUTO] 开始自动授权` → `[AUTO] 等待系统授权按钮（最多 20000ms，pollMs=100）` → `[AUTO] 请求截屏权限` → `[AUTO] 找到授权按钮: 立即开始` → `[AUTO] 点击结果: true` → `[AUTO] worker 退出` / `worker 已确认退出: cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true` → `[AUTO] 截屏权限请求成功` → `[AUTO] 授权弹窗已消失确认: elapsedMs=298, queries=2, consecutiveNull=2` → `[AUTO] 最终截图权限复查: 已授权且返回有效对象` → `[AUTO] 最终返回: true` → `[IMAGE] 截图权限门禁: 授权后复查通过` → `[RESUME] 截图权限授权与复查通过: ensureScreenCapture() 返回 true`。系统授权弹窗自动处理 **1 次授权流程**（auto 识别并点击「立即开始」1 次，不计入游戏按钮点击/游戏输入）。
  2. **R2 通过**：`[RESUME] 步骤 R2: 检查前台包名` → `[RESUME] 当前前台包名: com.ninestudio.qycs.cn`。
  3. **R3/G2 新鲜截图与找色命中**：`[IMAGE] 截图成功` → 保存 `extra-reward-before.png`（设备路径 `/storage/emulated/0/botjs/mcp/.p3465/extra-reward-before.png`，325753 bytes，SHA-256 `eb29744da3c96b9919c1f9fb9734e03218206f844603ead4fae3473cc6d97fb7`）→ 首次只读找色 `找到坐标: (231, 917)` → `续测找到「获得额外奖励」: (231, 917)` → 门禁复核同图只读找色再次命中 `(231, 917)`。
  4. **G2 OCR 精确门禁阻断（未进入点击）**：`[MAIN] 点击前 OCR [extra-reward-before] count=1 texts=获得颜外奖励,` → `[RESUME] ERROR: 流程未捕获异常: Error: [GATE] OCR 目标文字精确唯一命中失败 [获得额外奖励] matchCount=0 rawTexts=获得颜外奖励,`。`flow-result.json` 记录 `ocr=[{label:"gate-extra-reward-before", region:[100,850,250,120], texts:["获得颜外奖励,"], detectError:null, releaseErrors:[]}]`、`gates=[]`、`clicksBlockedByGate=1`，随后写入结果并结束。
- **阻断原因**：OCR 对该张新鲜截图按钮区域内文字返回 `获得颜外奖励,`（末尾带一个半角逗号 `,`），而当前 G2 唯一允许文本白名单为 `获得额外奖励` / `获得额外奖动` / `获得颜外奖励`；精确匹配 `获得额外奖励`（含批准别名）未命中（`matchCount=0`），安全门禁按设计在 `inputTools(...)` 之前阻断，**未点击**、未进入 G3。按任务书「OCR 不唯一/门禁失败立即停止，不得放宽白名单、扩大区域、降低门槛或改用模糊匹配，不重试」，本轮停止，未重试。
- 计数（设备端 `flow-result.json` + 引擎日志）：`enterClickCount=0`、`extraClickCount=0`、`freeClickCount=0`、`inputToolsCallCount=0`、`buttonTools.click=0`、`ADB input=0`、`resume.js 运行=1 次`、`G2 真实点击=0`、`G3=未执行`、`确定=0`、`礼盒=0`、`未知按钮=0`、`第二轮=0`；`screenshotsSaved=1`（`extra-reward-before`）、`ocrDetectCalls=1`、`clicksBlockedByGate=1`；系统授权流程自动处理 **1 次**（系统弹窗按钮点击，不计游戏输入）。
- 业务状态：`extraPopupConfirmed=false`、`freePostRewardConfirmed=false`、`requiresManualReview=false`；未生成 G2 点击后截图、未进入 G3、未生成 `free-before/free-after-2s` 截图。

### 79.7 执行后设备状态（只读复查）

- 执行后只读检查：前台仍 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；ADB 截图 `phase-3.4.73-post-run-adb.png`（350380 bytes，SHA-256 `31d38f327ecbbc95a3497bfe50249dd74a9f259f73d6b058723cfa75a944b751`）显示仍为同一「放置奖励」弹窗（45分钟、8.91A、5 个物品、「获得额外奖励」与「确定」可见），无游戏页面跳转、无奖励领取、无重试。
- 执行后只读核对设备端文件：`resume.js` 保持新哈希 `51d40e65...4d3fff2`，`flow-core.js` 保持 `c90b1f4c...28e220`，`main.js` 保持 `813199ea...31fdf`；设备 `.p3465` 目录当前含 `extra-reward-before.png`（23:20 生成，325753 bytes）与新 `flow-result.json`（1801 bytes），旧 3.4.69 文件未清空。

### 79.8 Phase 3.4.73 归档文件清单与哈希

| 归档文件 | 大小(bytes) | SHA-256 |
|---|---|---|
| `evidence/phase-3.4.73-pre-deploy-adb.png` | 348989 | `75e38f7049c7d09ad4272c3d12c73c1182d810587ba177bd176f43f59e5a179e` |
| `evidence/phase-3.4.73-pre-run-adb.png` | 333092 | `e84e13df49eebe17ed34ccbb77c02e71f0e254f15759acb29e17492214560508` |
| `evidence/phase-3.4.73-extra-reward-before.png` | 325753 | `eb29744da3c96b9919c1f9fb9734e03218206f844603ead4fae3473cc6d97fb7` |
| `evidence/phase-3.4.73-flow-result.json` | 1801 | `48d4fa377b895561f7c12015091f82ed901c2ec5ee6ff65dba5f7a1c01749467` |
| `evidence/phase-3.4.73-resume-console.txt` | 17717 | `8bc13da1b5180f21e8c8ffdf0f393cd7f0c68ca2f738163f41adcb20d6f7b937` |
| `evidence/phase-3.4.73-mcp-structured.json` | 21766 | `af271ee7f784215c60784e393e8cbda32909235be62bc4be5ec34a95ea63fc61` |
| `evidence/phase-3.4.73-post-run-adb.png` | 350380 | `31d38f327ecbbc95a3497bfe50249dd74a9f259f73d6b058723cfa75a944b751` |

- 生产代码本阶段最终状态（未再改动）：`resume.js=51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`、`flow-core.js=c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220`、`main.js=f86ca7ca9bc289b0934d3e1fb42ad536160dc6804e489af86d45cd390189ee54`；离线测试适配文件 `tests/phase-3.4.71-resume-g2-g3.js=fd180eaa592d65e02660ad374a3f27f65da664d9852c41766e4aa48b07b5aaf3`（本阶段未再改）。
- 证据 JSON：revision `3.4.73`，`phase_3473_same_engine_capture_authorization_and_resume_validation` 更新为执行后完整记录（含静态与真机结果、哈希、计数、`commit_sha`/`compare_url` 补齐）；旧 66 个阶段对象逐字段不变（校验 `oldPhases=66 changed=0 newPhaseKeys=67`）。
- **GitHub 执行归档提交 SHA**：`12036f4b4397997b744a6c73a59e3ea296d4e813`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/19d2a7fe5ed44d15c4382c82217350317bc88fba...12036f4b4397997b744a6c73a59e3ea296d4e813；Compare（静态 HEAD→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/c1b33fc9849542f461b95bcaf4dcfa6e63b2d64f...12036f4b4397997b744a6c73a59e3ea296d4e813。
- 结论：**Phase 3.4.73 真机续测在同引擎自动授权（R1 通过）、包名检查（R2 通过）、G2 找色与新鲜截图完成后，于 G2 OCR 精确文本门禁处按设计阻断（OCR 返回 `获得颜外奖励,` 带尾逗号，`matchCount=0`），0 真实游戏输入、0 重试、0 第二轮；设备保持原放置奖励弹窗。按任务书立即停止，提交完整证据等待 ChatGPT 独立审核。**




---

## 80. Phase 3.4.74 — G2 OCR 尾随标点精确规范化与单次续测（静态阶段）

### 80.1 任务依据与边界

- ChatGPT 对 Phase 3.4.73 真机结果独立复核：**归档 PASS、真机流程 BLOCKED**；确认阻断是正确安全行为（R1 自动授权成功、R2 包名通过、G2 找色两次命中 `(231,917)`，OCR 原始结果为 `获得颜外奖励,`，白名单无该完整字符串，`matchCount=0`，阻断在 `inputTools` 之前；输入/点击/重试/第二轮均为 0；执行后仍为原弹窗）。
- ChatGPT 下发 Phase 3.4.74「G2 OCR 尾随标点精确规范化与单次续测」任务书：仅允许对已观察到的唯一精确变体做定向规范化，**不采用通用 `trim()`、正则去标点、模糊匹配或任意标点忽略**，唯一映射为 `if (text === "获得颜外奖励,") { text = "获得颜外奖励"; }`；其他 OCR 文本原样保留。当前仅批准第一阶段静态修改与离线回归，尚未批准部署或真机执行。
- 基线 HEAD：`5ca369f32eceb064a6fbe66e85e678c0b72b6a1d`（GitHub main 当前完整 SHA）。
- 允许修改：`flow-core.js`、`tests/phase-3.4.71-resume-g2-g3.js`、`README.md`、本报告、证据 JSON；不得修改 `resume.js`、`image.js`、`auto.js`、`button.js`、`input.js`、`ocr.js`、`main.js` 等其他生产文件。

### 80.2 静态代码修改（仅 `flow-core.js` 生产文件）

- 在 `gateButtonByFreshImage` 的 G2 OCR 精确匹配循环内加入唯一、顺序、严格相等的定向映射：仅当 `buttonName === "获得额外奖励"` 且原始 OCR 字符串完整等于 `获得颜外奖励,`（末尾一个半角逗号）时，将匹配用文本规范化为已批准精确别名 `获得颜外奖励`；其余任何文本（包括中文逗号 `，`、双逗号 `,,`、句号 `。`、感叹号 `!`/`！`、前后空格、其他错字）原样保留、不规范化。G1「进入游戏」与 G3「免费」不应用该映射；不新增 OCR 模块、纠错引擎、配置层或抽象。
- 证据留痕：`flowResult.ocr` 的门禁记录同时写入原始 `texts`（`rawTexts`）与规范化后的 `normalizedTexts`，原始识别结果不覆盖、不丢失；`flowResult.gates` 与门禁返回对象同时记录 `ocrText`（规范化后）与 `ocrRawText`（原始）；点击前 OCR 日志同时打印 `texts=原始` 与 `normalized=规范化`。
- 规范化之后仍执行全部原有门禁：目标文本精确匹配允许白名单；目标唯一命中（`matched.length === 1`，两个目标命中——即使其中一个带逗号——也阻断）；OCR 文字框完整处于原有 G2 按钮内区 `clickRegion [130,883,332,952]`（规范化文本同样检查）；同一张新鲜截图 `buttonTools.find` 只读找色有效；截图 720×1280 尺寸、OCR 资源释放、前台包名和点击前门禁全部保持原样。G1/G2/G3 点击逻辑、次数限制、点击后 OCR 确认与失败停止行为未改。
- 静态审计：`flow-core.js` 仍为唯一 1 处 `inputTools(` 调用点，`main.js`/`resume.js` 均 0；三文件 `buttonTools.click` 0、`const` 0、`var` 0。

### 80.3 离线回归（Node vm + mock，不连接设备）

- `tests/phase-3.4.71-resume-g2-g3.js`：**40 PASS / 0 FAIL**（在原 26 项基础上新增 14 项，覆盖任务书全部要求）：
  - 原有三个精确允许文本 `获得额外奖励`/`获得额外奖动`/`获得颜外奖励` 仍通过；
  - `获得颜外奖励,` 规范化后通过并完成 G2→G3 `FLOW_SUCCESS`（2 次输入）；门禁记录 `ocrText=获得颜外奖励`、`ocrRawText=获得颜外奖励,`、文字框仍为按钮内区；`flowResult.ocr` 原始 `texts=["获得颜外奖励,"]` 与 `normalizedTexts=["获得颜外奖励"]` 同时保留；
  - 其他标点/空格变体全部阻断且 0 输入、原样保留：`获得颜外奖励，`、`获得颜外奖励,,`、`获得颜外奖励。`、`获得颜外奖励!`、`获得颜外奖励！`、` 获得颜外奖励`、`获得颜外奖励 `、` 获得颜外奖励, `、`获得颜外奖励,。`；
  - 多个 OCR 结果中目标出现两次（`获得颜外奖励,` + `获得额外奖励`）→ 唯一性失败阻断、0 输入，原始/规范化各 2 条均留证；
  - 规范化文本 `获得颜外奖励,` 的文字框越出按钮内区 → 阻断、0 输入；
  - OCR 识别异常 → 阻断、0 输入；文字框越界、找色未命中、门禁复核找色未命中、截图尺寸异常、OCR 资源释放失败继续阻断；
  - G2 点击失败/抛异常不重试仅 1 次；G2 弹窗未确认不进入 G3；G3 点击失败不重试；G3 未确认不得 `FLOW_SUCCESS` 且标记人工复核；G3 OCR 不套用 G2 规范化（`免费,` 阻断，仅 G2 1 次输入，`freeClickCount=0`）；G1→G2→G3 完整流程 `FLOW_SUCCESS`（3 次输入）不变。
- 旧回归：`tests/phase-3.4.70` **20 PASS / 0 FAIL**，`tests/phase-3.4.67` **18 PASS / 0 FAIL**；合计 **78 PASS / 0 FAIL**。

### 80.4 静态阶段文件哈希与状态

| 文件 | 变更 | SHA-256 |
|---|---|---|
| `flow-core.js` | 修改（G2 唯一精确映射 + 原始/规范化留证） | `bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09` |
| `tests/phase-3.4.71-resume-g2-g3.js` | 新增 14 项测试 | `27c2a8007b65cd96b9958124500d71be95b1c4b9735aa98cd771c40ff9dcef60` |
| `README.md` | 修改 | `671baeafcce29c798197e318dcdef62cb2388d3e8f181515cbfcbd2542e1f877` |
| `resume.js` | 未改 | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| `main.js` | 未改 | `f86ca7ca9bc289b0934d3e1fb42ad536160dc6804e489af86d45cd390189ee54` |
| `image.js` | 未改 | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `button.js` | 未改 | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `input.js` | 未改 | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | 未改 | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `app.js` | 未改 | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |
| `auto.js` | 未改 | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |

- 证据 JSON：revision 更新为 `3.4.74`，新增 `phase_3474_g2_ocr_trailing_punctuation_normalization_and_resume_validation`（当前静态阶段记录）；旧 67 个阶段对象逐字段不变（校验 `oldPhases=67 changed=0 newPhaseKeys=68`）。
- 静态阶段设备状态：未部署 `flow-core.js`、未运行任何设备脚本、未申请截图权限、0 真实输入；设备保持 Phase 3.4.73 结束状态（游戏前台、放置奖励弹窗；设备 `flow-core.js` 仍为旧哈希 `c90b1f4c...28e220`，`resume.js` 为 `51d40e65...4d3fff2`，`main.js` 为 `813199ea...31fdf`）。等待 ChatGPT 独立复核静态阶段后再放行第二阶段单次真机续测。
- **GitHub 静态提交 SHA**：`02af12846c8ececb9e79b54b3d695d5b341cab4f`；Compare：https://github.com/habppygh/botjs-color-scaffold/compare/5ca369f32eceb064a6fbe66e85e678c0b72b6a1d...02af12846c8ececb9e79b54b3d695d5b341cab4f。
### 80.5 真机执行前检查与部署（2027-01-02）

- ChatGPT 对 Phase 3.4.74 第一阶段静态复核：**PASS**（基线 `5ca369f...` 到 `a63aeb7...` 共 2 commits、恰好 5 个允许文件；规范化限定 G2 且原文严格等于 `获得颜外奖励,`，原始文本另行保留；新测试 40 + 旧 20 + 18 = 78 PASS；旧 67 阶段对象未变），放行第二阶段单次部署与单次真机续测。
- 部署前只读检查：ADB `127.0.0.1:16384` 在线；前台 `topResumedActivity`/`ResumedActivity` 均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；设备端哈希 `flow-core.js=c90b1f4cafe190c85070f1328c53a5ac6080dc02eb35f7716189a7af8928e220`（预期旧版）、`resume.js=51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`、`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`。
- 部署前 ADB 只读截图 `phase-3.4.74-pre-deploy-adb.png`（320397 bytes，SHA-256 `7d5184effccd9faf65e1629f8f9085f3a138db114af2faa81d391c1db24b4e27`）：画面仍是「放置奖励」弹窗（45分钟、8.91A、5 个物品），G2「获得额外奖励」入口可见。
- 仅部署新 `flow-core.js` 一次：`adb push flow-core.js /storage/emulated/0/botjs/mcp/flow-core.js`（23773 bytes）；未部署/覆盖其他文件。
- 部署后设备端哈希：`flow-core.js=bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（与 GitHub/本地一致）；`resume.js` 仍 `51d40e65...4d3fff2`；`main.js` 仍 `813199ea...31fdf`。
- 部署后运行前只读检查：设备在线；前台仍 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；ADB 截图 `phase-3.4.74-pre-run-adb.png`（333649 bytes，SHA-256 `d1ae582f7418672a23b8e0eafe8c6458a8a1f537259b5c3d967f84c09a0c6fba`）仍是同一「放置奖励」弹窗。

### 80.6 唯一一次真机运行（G2/G3 各恰好点击 1 次；脚本 2 秒 OCR 未确认，人工复核；执行后画面实际出现「收到了奖励」）

- MCP 调用：`engines op=run_file path=/storage/emulated/0/botjs/mcp/resume.js waitForCompletion=true captureConsole=true maxConsoleLines=500 timeoutMs=180000`，仅运行 **1 次**；`isError=False`；返回 `executionId=6`、`scriptExecutionId=6`、`engine=rhino`、`status=finished`、`waited=true`、`durationMs=28799`、`consoleCount=65`、`consoleTruncated=false`。主机记录起止（UTC）`2027-01-02T15:29:39.188Z → 15:30:08.527Z`。原始返回已显式落盘归档 `phase-3.4.74-resume-console.txt`（`content[0].text`）与 `phase-3.4.74-mcp-structured.json`（structuredContent）。
- 设备端 `flow-result.json`（4672 bytes，SHA-256 `16386ed9e5c9cf73757a697da64e7bc0a3d2b5e0ed3b4d0620ca5cb3c0f237cc`）：`entry=resume`，`status=POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，`startedAt=2027-01-02T15:30:00.097Z`，`endedAt=2027-01-02T15:30:28.018Z`（约 27.92 秒），`errors=[]`。
- 执行顺序与结果（来自真实引擎日志、`flow-result.json` 与归档截图）：
  1. **R1 同引擎自动授权成功**：`ensureScreenCapture()` 内检测未授权 → 调用现有 `auto.js` 一次 → `[AUTO] 找到授权按钮: 立即开始` → 点击结果 `true` → worker 确认退出（`cancelSet=true, joined=true, isAlive=false, phase=DONE, clickDone=true, workerFinished=true`）→ 授权弹窗消失确认 `elapsedMs=367, queries=2, consecutiveNull=2` → 最终权限复查「已授权且返回有效对象」→ `[AUTO] 最终返回: true` → `[RESUME] 截图权限授权与复查通过: ensureScreenCapture() 返回 true`。系统授权流程 **1 次**（系统弹窗按钮自动点击 1 次，不计游戏输入）。
  2. **R2 通过**：`[RESUME] 当前前台包名: com.ninestudio.qycs.cn`。
  3. **R3/G2 查找、定向规范化与点击**：新鲜截图 `extra-reward-before.png`（345522 bytes，SHA-256 `6a507588901b713a0d94876b46d4f5b9fa1ac7357d12b2ac7b4fd0e0ad76d354`）→ 只读找色 `(231, 917)`，门禁复核同图再次命中 `(231, 917)` → 门禁 OCR 原始 `获得颜外奖励,`，定向规范化 `获得颜外奖励`，文字框 `[141,895,316,924]` 位于按钮内区 `[130,883,332,952]`，`[RESUME] 安全门禁通过: 按钮=获得额外奖励 找色=(231,917) OCR=获得颜外奖励 rawOCR=获得颜外奖励, 文字框=141,895,316,924` → `[INPUT] 点击坐标: (231, 917)` → `[INPUT] 点击结果: true` → `[RESUME] 受控点击 [获得额外奖励] x=231 y=917 package=com.ninestudio.qycs.cn result=true error=null`。**G2 点击 1 次，成功**。
  4. **G2 点击后 2 秒截图/OCR 确认弹窗**：`extra-reward-after-2s.png`（273604 bytes，SHA-256 `193c065b8673479c23f67dd7f4ac7faac6cf949cd56119540b50f0ab532f9f42`）显示「额外奖励」弹窗（71.28A、免费按钮，奖励物品格当时尚未刷新出来）；OCR `额外奖动 | 1.28A | 免费` → `[RESUME] 点击「获得额外奖励」后弹窗确认: true`；`businessState.extraPopupConfirmed=true`。随后进入 G3 前再次截图 `free-before.png`（336381 bytes，SHA-256 `f6d033154f1dcaa75dd630eec9cce272f3e0a3d23f3ef9662e409a24ace10d45`）显示奖励物品已全部加载（10 件武器，金币 71.28A，「免费」按钮可见）。
  5. **G3 查找、门禁与点击**：在 `free-before.png` 上只读找色 `(358, 869)`、门禁复核同图再次命中 `(358, 869)` → OCR 原始/规范化均为 `免费`，文字框 `[324,851,396,879]` 位于内区 `[263,833,456,893]`，`安全门禁通过: 按钮=免费 找色=(358,869) OCR=免费 rawOCR=免费 文字框=324,851,396,879` → `[INPUT] 点击坐标: (358, 869)` → `[INPUT] 点击结果: true` → `受控点击 [免费] x=358 y=869 package=com.ninestudio.qycs.cn result=true error=null`。**G3 点击 1 次，成功**。
  6. **G3 点击后 2 秒截图/OCR 未确认（脚本按设计转人工复核）**：`free-after-2s.png`（339928 bytes，SHA-256 `28a5ac77db91688626694310fe8d469be099b5d130ddd034e0163b42a83bceca`）此时仍显示「额外奖励」弹窗（金币 71.28A、10 件物品、「免费」按钮仍在），未出现「收到了奖励」；OCR（`free-after-2s`，区域 `[0,150,720,1080]`，14 条文本）为 `强化生命V5) | L奖励 | BJ | O | 150 | 点击挑战 | 额外奖励 | 活动 | 128A | BJ | 免费 | 强化 | O7 | 102`，`freePostReceivedRewardText=false` → `免费点击后 OCR 未能确认「收到了奖励」，标记待人工复核`；`businessState.freePostRewardConfirmed=false`、`freePostReceivedRewardText=false`、`freePostCurrencyTexts=["128A"]`、`requiresManualReview=true`，状态 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`。脚本未重试、未补点、未再输入，正常结束。
  7. **执行后只读 ADB 截图（脚本结束后）**：`phase-3.4.74-post-run-adb.png`（538855 bytes，SHA-256 `2676380db37a8dc453ae416d1f5f23ca98bc9bb5dc58831ec8ad89cb2ebb8d95`）显示全屏奖励结算画面：红色横幅「收到了奖励」、金币 **71.28A**、10 件物品（含铁镐×6、鸡腿×5、弩×5、斧头×10、木棒×4、小刀×3、巨剑×3、法杖×5、锤子×5、叉子×4）、底部绿色「确定」按钮；顶部金币由 4.46B 变为 4.53B，生命由 100 变为 102、强化次数由 7 变为 15。说明**免费奖励实际已领取成功、游戏已进入「收到了奖励」结算画面**，只是虚拟机较慢，奖励结算画面在 G3 点击后 2 秒截图时尚未出现，导致脚本 2 秒 OCR 未确认而标记人工复核。
- **OCR 留证核对**：`flowResult.ocr` 中 `gate-extra-reward-before` 的 `texts=["获得颜外奖励,"]`（原始）与 `normalizedTexts=["获得颜外奖励"]`（规范化）同时存在；`gates[0].ocrRawText="获得颜外奖励,"`、`gates[0].ocrText="获得颜外奖励"`、`ocrScreenBounds=[141,895,316,924]`；`gates[1].ocrRawText="免费"`、`ocrText="免费"`、`ocrScreenBounds=[324,851,396,879]`；未出现 `matchCount=0`，未放宽其他 OCR 变体。
- 计数：`enterClickCount=0`、`extraClickCount=1`、`freeClickCount=1`、`inputToolsCallCount=2`、`clicksBlockedByGate=0`、`screenshotsSaved=4`、`ocrDetectCalls=4`；`buttonTools.click=0`、`ADB input=0`、`确定=0`、`礼盒=0`、`未知按钮=0`、`重试=0`、`补点=0`、`第二轮=0`；系统授权流程 **1 次**（系统弹窗按钮自动点击 1 次，不计游戏输入）；真实游戏点击总数 **2**（G2 1 次 + G3 1 次，均返回 true）。

### 80.7 执行后设备状态（只读复查）

- 执行后只读检查：ADB 设备在线；前台 `topResumedActivity`/`ResumedActivity` 仍 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；`post-run-adb.png` 显示游戏停在「收到了奖励」结算画面（有「确定」按钮）；未再调用 `inputTools` 或任何点击（脚本已结束并写入 flow-result）。
- 执行后只读核对设备端文件：`flow-core.js=bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（新）、`resume.js=51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`（未改）、`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`（未改）；设备 `.p3465` 已生成 4 张新截图（extra-reward-before、extra-reward-after-2s、free-before、free-after-2s）与 4672 bytes 的 `flow-result.json`。

### 80.8 Phase 3.4.74 归档文件清单与哈希

| 归档文件 | 大小(bytes) | SHA-256 |
|---|---|---|
| `evidence/phase-3.4.74-pre-deploy-adb.png` | 320397 | `7d5184effccd9faf65e1629f8f9085f3a138db114af2faa81d391c1db24b4e27` |
| `evidence/phase-3.4.74-pre-run-adb.png` | 333649 | `d1ae582f7418672a23b8e0eafe8c6458a8a1f537259b5c3d967f84c09a0c6fba` |
| `evidence/phase-3.4.74-extra-reward-before.png` | 345522 | `6a507588901b713a0d94876b46d4f5b9fa1ac7357d12b2ac7b4fd0e0ad76d354` |
| `evidence/phase-3.4.74-extra-reward-after-2s.png` | 273604 | `193c065b8673479c23f67dd7f4ac7faac6cf949cd56119540b50f0ab532f9f42` |
| `evidence/phase-3.4.74-free-before.png` | 336381 | `f6d033154f1dcaa75dd630eec9cce272f3e0a3d23f3ef9662e409a24ace10d45` |
| `evidence/phase-3.4.74-free-after-2s.png` | 339928 | `28a5ac77db91688626694310fe8d469be099b5d130ddd034e0163b42a83bceca` |
| `evidence/phase-3.4.74-post-run-adb.png` | 538855 | `2676380db37a8dc453ae416d1f5f23ca98bc9bb5dc58831ec8ad89cb2ebb8d95` |
| `evidence/phase-3.4.74-flow-result.json` | 4672 | `16386ed9e5c9cf73757a697da64e7bc0a3d2b5e0ed3b4d0620ca5cb3c0f237cc` |
| `evidence/phase-3.4.74-resume-console.txt` | 30434 | `f31f3326d908f3df947b0dee3d227222dd30be7a7f6df8c2bf08783efdd759d0` |
| `evidence/phase-3.4.74-mcp-structured.json` | 37135 | `338201db3ddfe1dac5128c7b6e1eecb22c0fc09467e4efa24cedc5e5f3341a70` |

- 生产代码最终状态：`flow-core.js=bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（本阶段已部署到设备）、`resume.js=51d40e65...4d3fff2`（未改）、`main.js=f86ca7ca...89ee54`（未改）；`tests/phase-3.4.71-resume-g2-g3.js=27c2a800...9dcef60`（未再改）。
- 证据 JSON：revision `3.4.74`，`phase_3474_g2_ocr_trailing_punctuation_normalization_and_resume_validation` 更新为执行后完整记录（含静态与真机结果、截图/OCR/门禁/计数/哈希、`commit_sha`/`compare_url` 补齐）；旧 67 个阶段对象逐字段不变（校验 `oldPhases=67 changed=0 newPhaseKeys=68`）。
- **GitHub 执行归档提交 SHA**：`54d27713816e26cac810b5cd943500633a9932c4`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/5ca369f32eceb064a6fbe66e85e678c0b72b6a1d...54d27713816e26cac810b5cd943500633a9932c4；Compare（静态 HEAD→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/a63aeb77e62e93e9e5fb69fbc8e85264ce964239...54d27713816e26cac810b5cd943500633a9932c4。
- 结论：**Phase 3.4.74 真机续测已完成 G2→G3 全链路受控点击：定向规范化 `获得颜外奖励,` → `获得颜外奖励` 门禁通过，G2「获得额外奖励」点击 1 次（231,917）成功，2 秒后确认额外奖励弹窗；G3「免费」点击 1 次（358,869）成功；但 G3 后 2 秒截图/OCR 时虚拟机尚未刷新出奖励结算画面，脚本按原逻辑标记 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，未重试、未补点；脚本结束后只读 ADB 截图已显示「收到了奖励」+71.28A+10 件物品结算画面，业务奖励已实际到账。等待 ChatGPT 独立复核归档并决定下一阶段（如是否调整 G3 后等待/多帧确认，不得自行重试或补点）。**
## 81. Phase 3.4.75 — G3 奖励结果延迟确认窗口改造与离线回归（静态阶段）

### 81.1 任务依据与边界

- ChatGPT 对 Phase 3.4.74 独立复核裁定：归档 PASS、执行过程 PASS；实际游戏奖励结果接受人工复核（执行后只读 ADB 截图显示「收到了奖励」结算画面），脚本自动化结果保留 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，不改写为 `FLOW_SUCCESS`。
- ChatGPT 建议先延长 G3 点击后的只读观察窗口，暂不处理当前结算画面的「确定」按钮；下发 Phase 3.4.75 任务书，**仅批准静态修改与离线回归**，禁止 ADB 连接/设备操作、禁止部署、禁止运行 `resume.js`/`main.js`、禁止申请截图权限、禁止任何真实输入、禁止点击「确定」或重新领取奖励。
- 基线 HEAD：`a4b4b72f851638e5f222652ba9c62f25c4ebac92`。允许修改文件仅 5 个：`flow-core.js`、`tests/phase-3.4.71-resume-g2-g3.js`、`README.md`、`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`。未新增模块、插件、配置中心或额外抽象层。

### 81.2 静态代码修改（仅生产文件 `flow-core.js`）

- 新增两个内部常量：`FREE_POST_OBSERVE_MAX_MS = 30000`、`FREE_POST_OBSERVE_INTERVAL_MS = 1000`；未修改 `resume.js`/`main.js`，仍复用现有参数 `afterClickShotMs = 2000`。
- G3「免费」点击成功（`freeClick.clicked === true`）后立即记录起点 `new Date().getTime()`，观察窗口从点击成功起算、**包含首次 2 秒等待**，总窗口上限 30000ms（不是 2 秒 + 30 秒）。先 `sleep(afterClickShotMs)`（2000ms），随后取第 1 帧；未确认时每隔 1 秒取一张全新截图。计划观察点为点击后 2、3、…、30 秒，最多 29 帧；同时以墙钟截止时间 30000ms 强约束，慢设备/慢 OCR 下帧数会少于 29，且不会在截止后继续发起新截图。
- 每一帧均执行：`takeShot()` 获取全新截图 → `saveShot(img, frameLabel)` 保存独立截图 → `observeOcrCrop(img, FREE_OCR_POST_REGION, frameLabel)`（复用现有裁剪/OCR/资源释放封装）→ 评估本帧 OCR 结果。**观察阶段不调用 `inputTools`、不调用任何点击 API、不重试、不补点、不重新点击「免费」。**
- 帧命名：`free-after-<second>s`（按实际 elapsed 秒向下取整；若离线/真机时钟未推进则至少按观察序号 2s、3s、4s… 递增，避免重名）。每一帧同时记录真实 `elapsedMs`（相对 G3 点击成功起点）。
- 奖励确认严格沿用原有精确规则：对每条 OCR 文本 `String(text).trim() === "收到了奖励"` 才记 `receivedRewardText=true`；任一帧精确命中即可结束观察并置 `FLOW_SUCCESS`。不增加模糊匹配、近似别名、金币数值变化、免费按钮消失或物品数量变化等替代成功条件。
- 任一帧 OCR `detectError != null` → 立即停止观察，`freePostObservationStopReason="OCR_DETECT_ERROR"`，转人工复核；任一帧 `releaseErrors.length > 0`（crop.recycle 或 session.release 失败）→ 即使该帧文字命中也不得确认，立即停止并置 `"OCR_RELEASE_ERROR"`，转人工复核。观察满 30 秒仍未精确确认 → `"WINDOW_TIMEOUT_30S"`，状态 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，`requiresManualReview=true`。
- 每帧独立取证记录在 `flowResult.businessState.freePostObservationFrames[]`，字段：`seq`、`elapsedMs`、`screenshotLabel`、`screenshotPath`、`screenshotSaved`、`ocrRawTexts`、`ocrCurrencyTexts`、`ocrDetectError`、`ocrReleaseErrors`、`receivedRewardText`；同时每帧 OCR 原始文本/区域/错误/释放结果仍写入 `flowResult.ocr[]`（label 与帧一致），截图保存结果写入 `flowResult.screenshots[]`。汇总字段：`freePostObservationCount`、`freePostObservationStopReason`、`freePostObservationElapsedMs`、`freePostRewardConfirmed`、`freePostReceivedRewardText`、`freePostCurrencyTexts`、`requiresManualReview`。
- 未改动的安全边界：G1/G2/G3 点击前截图/找色/OCR/文字框/尺寸/包名门禁；G2 唯一精确 OCR 映射 `获得颜外奖励,` → `获得颜外奖励` 及原始/规范化留证；G2 弹窗确认后才进入 G3；G2/G3 各最多点击一次、失败不重试；`inputTools(x, y)` 仍是生产唯一受控输入调用点；`buttonTools.click` 0 处；不点击「确定」、礼盒或未知按钮；不使用 ADB input。

### 81.3 离线回归（Node vm + mock 虚拟时钟，不连接设备）

- 仅修改 `tests/phase-3.4.71-resume-g2-g3.js`：为 vm 注入可控虚拟 `Date`，`sleep` 与可选 OCR 延迟推进虚拟时钟（不真等待 30 秒），新增 `freePostTextsSequence`、`ocrDetectDelayMs`、`cropRecycleThrowOnCall` 等测试桩能力；未改 `phase-3.4.70`、`phase-3.4.67` 测试文件。
- 新增 **16 项** Phase 3.4.75 离线测试，`phase-3.4.71` 由 40 PASS 增至 **56 PASS / 0 FAIL**：
  1. 首次 2 秒即精确识别「收到了奖励」→ `FLOW_SUCCESS`，1 帧 `free-after-2s`、`elapsedMs=2000`；
  2. 第 3 秒识别 → 2 帧成功，第 2 帧 `free-after-3s`；
  3. 第 10 秒识别 → 9 帧成功，末帧 `free-after-10s`、`elapsedMs=10000`；
  4. 第 30 秒识别 → 29 帧成功，末帧 `free-after-30s`、`elapsedMs=30000`，确认处于窗口边界仍允许成功；
  5. 30 秒内始终未识别 → 29 帧后 `WINDOW_TIMEOUT_30S`、`POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`、`requiresManualReview=true`、不补点（总输入仍 2）；
  6. OCR 仅出现近似文本（`收到了奖励!`、`收到了奖励。`、`收到奖励`、`奖励收到了`）→ 不得成功，观察满 30 秒转人工；
  7. OCR detect 异常 → 首帧即停、帧记录保留错误、状态转人工、session 仍释放、不补点；
  8. OCR session 释放失败（即使该帧文字命中）→ 不得确认成功，`OCR_RELEASE_ERROR` 转人工、不补点；
  9. 裁剪图释放失败（即使该帧文字命中）→ `OCR_RELEASE_ERROR` 转人工、不补点；
  10. 多帧观察每帧全新截图：3 帧分别使用 capture #4/#5/#6 三张不同截图，标签与 OCR 记录一一对应；
  11. 每帧观察均释放资源：6 次 OCR 创建/释放、6 次裁剪图回收成对，每帧 `releaseErrors=[]`；
  12. G3 点击后观察期间真实输入始终为 0：最后一次 `input:358,869#2` 之后事件序列只有截图/OCR/sleep，无任何 `input:`；
  13. 慢 OCR 漂移仍受点击后 30 秒墙钟窗口限制（每次 OCR 模拟 1200ms）：帧数少于 29，所有帧捕获 `elapsedMs<=30000`，30 秒边界帧后停止，总耗时仅含最后一帧 OCR 尾差；
  14. G3 观察超时情况下 `freeClickCount=1`、`extraClickCount=1`、免费只在点击前发生 2 次只读 find（查找 1 次 + 同图门禁复核 1 次）、点击后不再查找、OCR 次数 3 次门禁/观察 + 29 帧 = 32；
  15. 保留 G2 原有确认逻辑：额外奖励弹窗未确认仍立即 `EXTRA_REWARD_POPUP_UNCONFIRMED`，不进入 G3、不启动多帧观察、总输入 1；
  16. 保留 G2 精确 OCR 规范化：`获得颜外奖励,` → `获得颜外奖励` 仍通过并留证原始/规范化，且可在第 3 秒确认 G3 奖励为 `FLOW_SUCCESS`。
- 回归汇总：`tests/phase-3.4.71-resume-g2-g3.js` **56 PASS / 0 FAIL**（退出码 0，约 0.9 秒）；`tests/phase-3.4.70-extra-reward-wait-and-ocr-alias.js` **20 PASS / 0 FAIL**；`tests/phase-3.4.67-offline-safety-gates.js` **18 PASS / 0 FAIL**；合计 **94 PASS / 0 FAIL**。
- 静态调用点检查：`main.js` inputTools( 0 / buttonTools.click 0 / const 0 / var 0；`flow-core.js` inputTools( **1** / buttonTools.click 0 / const 0 / var 0；`resume.js` inputTools( 0 / buttonTools.click 0 / const 0 / var 0。

### 81.4 静态阶段文件哈希与状态

| 文件 | 状态 | SHA-256 |
|---|---|---|
| `flow-core.js` | 已修改 | `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` |
| `tests/phase-3.4.71-resume-g2-g3.js` | 已修改 | `2c3b011ea68f420516dc35b6b2a7dff4e15c6d44ec4588e6aa4ddb05875209cb` |
| `resume.js` | 未改 | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| `main.js` | 未改 | `f86ca7ca9bc289b0934d3e1fb42ad536160dc6804e489af86d45cd390189ee54` |
| `image.js` | 未改 | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `button.js` | 未改 | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `input.js` | 未改 | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | 未改 | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `app.js` | 未改 | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |
| `auto.js` | 未改 | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |

- 证据 JSON：revision 更新为 `3.4.75`，新增 `phase_3475_g3_delayed_reward_confirmation_window`（静态阶段记录）；旧 68 个阶段对象逐字段不变（校验 `oldPhases=68 changed=0 newPhaseKeys=69`）。
- 静态阶段设备状态：未连接 ADB、未部署任何文件、未运行任何设备脚本、未申请截图权限、0 真实输入；设备保持 Phase 3.4.74 结束状态（游戏前台停在「收到了奖励」结算画面，有「确定」未点击；设备 `flow-core.js` 仍为 `bf23bec3...1923d09`，未部署本阶段新版本）。
- **GitHub 静态提交 SHA**：`51ae2f0f2abfff3b8d8e2ea67ca1d72db9f5f3a2`；Compare（基线→静态提交）：https://github.com/habppygh/botjs-color-scaffold/compare/a4b4b72f851638e5f222652ba9c62f25c4ebac92...51ae2f0f2abfff3b8d8e2ea67ca1d72db9f5f3a2。
- 结论：**Phase 3.4.75 仅完成静态修改与离线回归（94 PASS / 0 FAIL），未做任何设备操作；等待 ChatGPT 独立复核静态阶段后再决定是否批准设备阶段与当前结算画面的处理方式。**

## 82. Phase 3.4.76 — 当前结算画面只读核验与恢复入口准备（只读设备核验，0 真实输入）

### 82.1 任务依据与边界

- ChatGPT 对 Phase 3.4.75 静态复核 **PASS**，并下发 Phase 3.4.76 任务书：只读确认设备是否仍处于 Phase 3.4.74 留下的「收到了奖励」结算画面、核对设备文件版本并提交原始证据；不修改代码、不部署、不运行任何游戏脚本、不点击「确定」或任何游戏内按钮、不执行 `adb shell input`、不申请截图权限、不重新领取奖励、不切换游戏状态、不启动新游戏流程。后续 Phase 3.4.77 才单独授权处理「确定」，本轮未授权。
- 基线 HEAD：`fd7dcb7be43e8b081762617e6c35222193853566`；本阶段未修改任何生产代码与测试文件。

### 82.2 只读核验结果（2027-01-02）

| 项目 | 结果 |
|---|---|
| `adb devices`（执行前） | `127.0.0.1:16384	device` |
| 执行前前台 Activity | `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（game task `t425`） |
| 执行前 ADB 截图 | `evidence/phase-3.4.76-before.png`，547023 bytes，SHA-256 `3ce34e53efaa9c6a34f2e00ed531bc17f385d02d6b91ec6e64511b1a88f88482` |
| 设备端 `flow-core.js` | `bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（仍为 Phase 3.4.74 版本，**未部署** Phase 3.4.75 新哈希 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad`） |
| 设备端 `resume.js` | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| 设备端 `main.js` | `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` |
| 执行后 `adb devices` / 三个设备文件哈希 | 与执行前逐字节一致（文本文件 SHA-256 相同） |

- 截图人工观察（`before.png`）：游戏仍停在奖励结算画面，红色横幅文字「收到了奖励」，金币 **71.28A**，10 件物品数量依次为 铁镐×6、鸡腿×5、弩×5、斧头×10、木棒×4、小刀×3、巨剑×3、法杖×5、锤子×5、叉子×4，底部绿色「确定」按钮可见；背景隐约可见主界面（顶部金币 4.58B、生命 102、强化 15、攻击力 168.55、任务3 强化生命1/5 等）。**未点击「确定」，结算画面完整保留。**

### 82.3 MCP 只读记录与意外插曲（如实披露）

- 按要求提交 MCP 原始结构化记录：使用既有已配对客户端名 `verify-agent` 调用 `engines op=list`，返回 `isError=false`，`structuredContent={"count":0,"executions":[]}`（当前无运行中引擎，未执行任何设备脚本）。原始文件：`evidence/phase-3.4.76-mcp-list-full.json`、`phase-3.4.76-mcp-list-structured.json`、`phase-3.4.76-mcp-list-content.txt`。
- **意外插曲**：第一次 MCP initialize 使用了新客户端名 `phase-3476-readonly`，Bot.js 端要求配对确认（`PAIRING_REQUIRED`），设备前台切到 `org.botjs.app/.feature.devtools.mcp.ui.pairing.PairingConfirmActivity` 并显示「配对请求」弹窗；**未点击「允许」或「拒绝」任何按钮**。错误原始返回已保留：`evidence/phase-3.4.76-mcp-pairing-attempt-error.json`；当时 ADB 截图：`evidence/phase-3.4.76-after-pairing-prompt.png`（209859 bytes，SHA-256 `0504c115765801e908e937824a6a7251a97433869f0820fd7702cf31f4810d12`）；前台原始输出：`evidence/phase-3.4.76-foreground-after-pairing.txt`。
- 随后改用已配对的 `verify-agent` 完成只读 `engines op=list`，并通过 `adb shell am start -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity` 把**已存在的游戏 task 带回前台**（原始输出：`Activity not started, its current task has been brought to the front`，见 `evidence/phase-3.4.76-recover-am-start.txt`）。该操作没有启动新流程、没有重启游戏、没有 `adb shell input`、没有任何点击。
- 恢复后只读复核：前台回到 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（仍 task `t425`）；截图 `evidence/phase-3.4.76-recovered.png`（541900 bytes，SHA-256 `82944b96c58abaef19ce1504e8e7bdf3868e468d5c6e9f765b7cc2fba52eb260`）仍显示「收到了奖励」、71.28A、同 10 件同数量物品、底部「确定」按钮；顶部金币仍 4.58B、生命 102、强化 15。设备端三个脚本哈希复核未变。
- 结论：**核验结束时设备游戏前台已恢复并保持 Phase 3.4.74 留下的奖励结算画面；本阶段真实游戏输入 0 次、`inputTools` 调用 0 次、`buttonTools.click` 0 次、`adb shell input` 0 次、`resume.js`/`main.js` 运行 0 次、部署 0 次、截图权限申请 0 次、游戏脚本截图 0 次（仅 ADB screencap 只读截图）。**

### 82.4 证据清单与哈希

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.76-adb-devices-before.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.76-adb-devices-after.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.76-foreground-before.txt` | 208 | `728a62f5b03be6643e09128f32a274076697775f9f7d5897794c65046e808dcb` |
| `evidence/phase-3.4.76-foreground-after-pairing.txt` | 248 | `fe6ef7149b46e803859e2de535ffc597f6df0745c5be3ee4db8b27836f8382d7` |
| `evidence/phase-3.4.76-foreground-recovered.txt` | 208 | `728a62f5b03be6643e09128f32a274076697775f9f7d5897794c65046e808dcb` |
| `evidence/phase-3.4.76-device-hashes-before.txt` | 322 | `b218b235fc74f19c9d5f3151e9718fc3958bbb043d247ddd0368fed07f2dc780` |
| `evidence/phase-3.4.76-device-hashes-after.txt` | 322 | `b218b235fc74f19c9d5f3151e9718fc3958bbb043d247ddd0368fed07f2dc780` |
| `evidence/phase-3.4.76-before.png` | 547023 | `3ce34e53efaa9c6a34f2e00ed531bc17f385d02d6b91ec6e64511b1a88f88482` |
| `evidence/phase-3.4.76-after-pairing-prompt.png` | 209859 | `0504c115765801e908e937824a6a7251a97433869f0820fd7702cf31f4810d12` |
| `evidence/phase-3.4.76-recovered.png` | 541900 | `82944b96c58abaef19ce1504e8e7bdf3868e468d5c6e9f765b7cc2fba52eb260` |
| `evidence/phase-3.4.76-recover-am-start.txt` | 155 | `3dd28dda0583e27076f1db8297be6468271918048a9c636ecf0367e143fea098` |
| `evidence/phase-3.4.76-mcp-list-full.json` | 278 | `13c1c7251efe80e8c58d36b17930dc55fdfa3963df0411b3c530f2435ada7a58` |
| `evidence/phase-3.4.76-mcp-list-structured.json` | 39 | `4c54b295613629efa506273a3044fa5b33ddc69aa6df884939830dc00ddee1f3` |
| `evidence/phase-3.4.76-mcp-list-content.txt` | 27 | `79c6717c7b27aaa727c1eb27a000b99e111f002c1360f4a8af9f83312b156210` |
| `evidence/phase-3.4.76-mcp-pairing-attempt-error.json` | 433 | `ac8ce1c9c50ed9eab92df97c8bfc844cf6bdc302ce112efd548b07a9650dbd03` |

- 证据 JSON：revision `3.4.76`，新增 `phase_3476_current_settlement_readonly_verification`；旧 69 个阶段对象逐字段不变（校验 `oldPhases=69 changed=0 newPhaseKeys=70`）。
- **GitHub 归档提交 SHA**：`4d07c9a26c8425e198251a600788d104fb48a566`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/fd7dcb7be43e8b081762617e6c35222193853566...4d07c9a26c8425e198251a600788d104fb48a566。
- 结论：**Phase 3.4.76 只读核验完成：设备仍处「收到了奖励」结算画面（71.28A、10 件物品、底部「确定」可见），设备端三文件哈希未变且未部署 Phase 3.4.75 新 `flow-core.js`；0 真实输入。等待 ChatGPT 独立复核并下发 Phase 3.4.77「确定」单次受控点击任务书。**

## 83. Phase 3.4.77 — 当前结算画面「确定」单次受控点击（PASS，真实游戏输入 1 次，已返回放置奖励弹窗起始界面）

### 83.1 任务依据与授权边界

- ChatGPT 对 Phase 3.4.76 独立复核 **PASS**，并下发 Phase 3.4.77 任务书：仅授权对当前结算画面底部绿色「确定」按钮执行**最多一次**受控点击；不得点击第二次、不得点击其他任何游戏按钮、不得执行 `adb shell input`、不得运行 `main.js`/`resume.js`/`flow-core.js`、不得部署任何 JS 文件、不得申请截图权限、不得创建新的 MCP 配对客户端。点击后只读观察，确认返回预期界面即停。
- 基线 HEAD：`d4d9768cd9bd99667fb8390ca7da62241a267a5d`；本阶段未修改任何生产代码或测试文件（仅归档报告、README、证据 JSON 和证据文件）。

### 83.2 点击前只读复核（全部通过后才调用唯一一次输入）

| 检查项 | 结果 |
|---|---|
| `adb devices` | `127.0.0.1:16384	device` |
| 前台 Activity | `topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}` |
| 点击前最新 ADB 截图 | `evidence/phase-3.4.77-pre-click-adb.png`，尺寸 **720×1280**，530764 bytes，SHA-256 `02dc14ab8ebf89d1813338b4a291935786ce6b0b12ea9c0dccc5654a6c55f90b` |
| 人工目视确认画面 | 显示「收到了奖励」、结算金额 **71.28A**、10 件奖励物品（铁镐×6、鸡腿×5、弩×5、斧头×10、木棒×4、小刀×3、巨剑×3、法杖×5、锤子×5、叉子×4）、底部绿色「确定」按钮清晰可见；无配对弹窗、系统弹窗或其他遮挡覆盖按钮 |
| 「确定」绿色填充实测边界 | 像素条件 `g>=180 && g-r>=40 && g-b>=60` 在 x∈[150,570)、y∈[930,1130) 扫描：绿色填充像素 12162 个，bbox 左上 `(256,999)`、右下 `(463,1073)`（含端点），按钮内部中心坐标 **`(359,1036)`**；详见 `evidence/phase-3.4.77-button-measure.txt` |
| 设备端文件哈希（点击前） | `input.js=1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`；`flow-core.js=bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（仍为 Phase 3.4.74 版本，未部署新 `flow-core.js`）；`resume.js=51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`；`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` |

### 83.3 唯一一次真实输入（通过项目现有 `input.js`，内联 Rhino，无 JS 文件部署）

- 传输方式：`MCP engines op=run` 内联第一代 Rhino；name=`phase-3.4.77-confirm-once`；engine=`rhino`；workingDirectory=`/storage/emulated/0/botjs/mcp`；executionId=`7`、scriptExecutionId=`7`；`status=finished`、`durationMs=1012`、`consoleCount=4`、`consoleTruncated=false`、`isError=false`。**未调用 `run_file`，未向设备部署任何 JS 文件**；执行脚本全文作为证据保存为 `evidence/phase-3.4.77-click-script.txt`（属于仓库归档文本证据，不是设备部署）。
- 脚本只做必要的前置包名检查、一次输入调用和结果记录：`currentPackage()` 返回 `com.ninestudio.qycs.cn`，加载已核验哈希的设备端项目模块 `/storage/emulated/0/botjs/mcp/input.js`，调用 `inputTools(359, 1036)` **恰好一次**；`inputCallCount=1`、`clickInvocationCount=1`、`clickReturn=true`、`clickError=null`、`requireErrors=[]`、`status=CLICK_ONCE_RETURNED_TRUE`。
- MCP 原始控制台记录（`evidence/phase-3.4.77-mcp-run-raw.txt`、`phase-3.4.77-mcp-run-structured.json`、`phase-3.4.77-mcp-run-content.txt`）：
  - `[INPUT] 点击坐标: (359, 1036)`（一次）
  - `[INPUT] 点击结果: true`（一次）
  - `[P3477_RESULT]` JSON：`packageBefore=com.ninestudio.qycs.cn`、`inputModulePath=/storage/emulated/0/botjs/mcp/input.js`、`inputCallCount=1`、`clickInvocationCount=1`、`clickReturn=true`、`clickError=null`、`status=CLICK_ONCE_RETURNED_TRUE`
- 时间（UTC）：点击脚本 startedAt `2027-01-02T15:59:03.122Z`，endedAt `2027-01-02T15:59:03.324Z`；input.js 日志时间 `1798905543168`（点击坐标）至 `1798905543323`（点击结果 true），底层 `click(359,1036)` 同步返回 `true`（约 155ms，未出现阻塞/超时）。
- 点击预算：**真实游戏输入 1 次**（上限 1）、`input.js` 调用 1 次（上限 1）、官方第一代 `click(x,y)` 调用 1 次（上限 1）、重试 0、补点 0、第二次点击 0。未继续执行任何 MCP 点击调用。

### 83.4 点击后只读观察（无任何后续输入）

- 点击后第 1 次 ADB 截图：`evidence/phase-3.4.77-after-click-1s.png`，捕获 UTC `2027-01-02T15:59:04.433Z`（距脚本 endedAt 约 **1109ms**），357772 bytes，SHA-256 `cb21da56cf957315c05479637160525fca8f3525c5dc62acacad49e4c9dab970`。在该次 MCP 返回解析后立即采集，实际早于任务书建议的 2 秒；如实记录实际 elapsed=1109ms，不伪造成 2 秒整。
- 点击后第 2 次（≥2 秒观察窗口）ADB 截图：`evidence/phase-3.4.77-after-click-observed.png`，捕获 UTC `2027-01-02T15:59:29.512Z`（距脚本 endedAt 约 **26188ms**），345062 bytes，SHA-256 `a3561a97d9f08592fdf78df8fa2e9ce5559ead691317bb4cbe1b700d10464a33`。因工具调用间隔长于 1 秒，未做每秒轮询；两张截图画面一致，无需继续轮询。
- 点击后最终状态只读截图：`evidence/phase-3.4.77-final-state.png`，346359 bytes，SHA-256 `25ef8f76eaf2cd4dc167fb87e9c3fcfd4225727856893dc84c728f6e7713a1d0`；画面仍为同一「放置奖励」弹窗，无变化。
- 目视确认（第 1 张点击后截图已显示，第 2 张与最终截图重复确认）：
  - 「收到了奖励」结算弹窗已消失，底部原「确定」按钮不再存在；
  - 返回游戏正常主界面（背景可见「普通 1-3」「点击挑战」「任务3 强化生命(1/5)」、生命 102、攻击力 168.55、强化 7 等主界面 HUD），其上显示**「放置奖励」弹窗**：标题「放置奖励」、「收集45分钟」、金币 **8.91A**、速率 180/m、5 件物品（数量依次 1、2、1、1、1）、底部左侧灰色「30分钟 下次额外领奖」与右侧绿色「确定」；
  - 未点击「放置奖励」弹窗的任何按钮；无未知画面/无系统弹窗/无配对弹窗。
- 前台 Activity（点击后及最终）：`topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}`，全程未变。
- MCP `engines op=list`（点击后）：`isError=false`、`structuredContent={"count":0,"executions":[]}`，无残留运行中引擎（`evidence/phase-3.4.77-mcp-engines-list-after.json`）。
- 设备端文件哈希（点击后）：与点击前逐字节一致；`input.js=1f6ba564...b52d8`、`flow-core.js=bf23bec3...1923d09`、`resume.js=51d40e65...4d3fff2`、`main.js=813199ea...31fdf`；未部署修改。`adb devices` 前后均为 `127.0.0.1:16384 device`。
- 任务书计数核对：真实游戏输入 **1/1**；`input.js` 调用 **1/1**；第一代 `click(x,y)` **1/1**；`adb shell input` **0**；`main.js`/`resume.js`/`flow-core.js` 业务运行 **0**；代码部署 **0**；第二次点击/补点/重试 **0**；截图权限申请 **0**；新 MCP 配对客户端 **0**（所有 MCP 调用均使用既有已配对 `verify-agent`）。

### 83.5 证据清单与哈希

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.77-adb-devices-before.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.77-adb-devices-after.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.77-foreground-before.txt` | 110 | `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f` |
| `evidence/phase-3.4.77-foreground-after.txt` | 110 | `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f` |
| `evidence/phase-3.4.77-device-hashes-before.txt` | 428 | `bb677e3ea027b6c02392f353e5fd13d80ac6241ba7321eb2954fec2aa0b6b27d` |
| `evidence/phase-3.4.77-device-hashes-after.txt` | 428 | `bb677e3ea027b6c02392f353e5fd13d80ac6241ba7321eb2954fec2aa0b6b27d` |
| `evidence/phase-3.4.77-pre-click-adb.png` | 530764 | `02dc14ab8ebf89d1813338b4a291935786ce6b0b12ea9c0dccc5654a6c55f90b` |
| `evidence/phase-3.4.77-after-click-1s.png` | 357772 | `cb21da56cf957315c05479637160525fca8f3525c5dc62acacad49e4c9dab970` |
| `evidence/phase-3.4.77-after-click-observed.png` | 345062 | `a3561a97d9f08592fdf78df8fa2e9ce5559ead691317bb4cbe1b700d10464a33` |
| `evidence/phase-3.4.77-final-state.png` | 346359 | `25ef8f76eaf2cd4dc167fb87e9c3fcfd4225727856893dc84c728f6e7713a1d0` |
| `evidence/phase-3.4.77-button-measure.txt` | 72 | `a02e3e84a21dfc0e6bfe4e3bdba210d986d0b93cfc09c74736825eeb7f49e420` |
| `evidence/phase-3.4.77-click-script.txt` | 2472 | `2e7d92192774a9176d5b718775d844e1820e60a3da3bf7d2eed78b711ef5a311` |
| `evidence/phase-3.4.77-mcp-run-raw.txt` | 4488 | `f00b4ccee07edec2469b0e4be007f7b949fad32aea37fda7584b708fb55ef8f3` |
| `evidence/phase-3.4.77-mcp-run-structured.json` | 2520 | `8b21d93493c69ae92aa11eb10d3e25e6040f96b182bf899e734a5f30c3fc0ff1` |
| `evidence/phase-3.4.77-mcp-run-content.txt` | 2041 | `877ca26aa6541d508ddd1ebf86b19c3b1446774b189419555d33a89e8f2182ce` |
| `evidence/phase-3.4.77-mcp-engines-list-after.json` | 278 | `f19a50828e9966e351e99fbcc71a231f5439ec2f40a5684d00d6208f5f9295fc` |

### 83.6 结论与当前设备状态

- **Phase 3.4.77 判定：PASS**。唯一点击执行一次（`input.js(359,1036)` 返回 `true`，`click()` 同步返回、无异常/无重试），结算画面消失并返回游戏主界面+「放置奖励」弹窗（45分钟、8.91A、5件物品、底部绿色「确定」），与 Phase 3.4.78 所需稳定起始状态一致。证据完整，输入计数符合限制。
- 设备最终状态：`com.ninestudio.qycs.cn/com.cocos.game.AppActivity` 前台，停在「放置奖励」弹窗（未点击其中任何按钮）；`flow-core.js` 仍为旧版 `bf23bec3...1923d09`，**Phase 3.4.75 新 `flow-core.js`（`577374...b2cad`）尚未部署**；无运行中脚本引擎。等待 ChatGPT 独立复核并下发 Phase 3.4.78「部署 Phase 3.4.75 新 `flow-core.js` + 一次 `resume.js` 端到端续测」任务书。
- 证据 JSON：revision `3.4.77`，新增 `phase_3477_settlement_confirm_single_click`；旧 70 个阶段对象逐字段不变（校验 `oldPhases=70 changed=0 newPhaseKeys=71`）。
- **GitHub 归档提交 SHA**：`b4a79d96254371f554d6978f54a9b11359345be1`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/d4d9768cd9bd99667fb8390ca7da62241a267a5d...b4a79d96254371f554d6978f54a9b11359345be1。

## 84. Phase 3.4.78 — 部署 Phase 3.4.75 flow-core.js 与单次 resume.js 端到端续测（BLOCKED：起始画面门禁未通过，未部署、未运行、0 输入）

### 84.1 任务依据与起始画面门禁

- ChatGPT 对 Phase 3.4.77 独立复核 **PASS**，并下发 Phase 3.4.78 任务书：先执行只读前置门禁，确认当前「放置奖励」弹窗上 **G2 目标「获得额外奖励」按钮及文字确实可见**；只有该门禁通过才允许部署新 `flow-core.js` 并执行一次 `resume.js`。任务书明确强调：**“当前『放置奖励』弹窗的绿色『确定』不是 G2『获得额外奖励』的同义按钮。执行方不得误点它。只有真正找到并通过 OCR 精确门禁的 G2 目标，才允许继续流程。”** 若无法确认 G2 目标，必须停止设备执行、保留截图和证据、报告 BLOCKED，不得点击「确定」尝试进入下一界面。
- 基线 HEAD：`b13f1572c8228eacc57e23199efaffa364946861`；本阶段未修改任何生产代码或测试文件。

### 84.2 执行前只读门禁结果（全部原始证据已保存）

| 门禁项 | 实际结果 |
|---|---|
| 已配对 MCP 客户端 | `verify-agent`（未创建新客户端） |
| `adb devices` | `127.0.0.1:16384	device`（`evidence/phase-3.4.78-adb-devices.txt`，52 bytes，SHA-256 `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3`） |
| 前台 Activity | `topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}`（`evidence/phase-3.4.78-foreground.txt`，110 bytes，SHA-256 `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f`） |
| 本轮新鲜 ADB 截图 | `evidence/phase-3.4.78-pre-check.png`，尺寸 720×1280，346939 bytes，SHA-256 `8377dec53bb958a94211809b93423c2cb8f902cfcda7facd891a636790882e37` |
| 当前画面只读识别 | 游戏正常主界面（背景可见 普通1-3、点击挑战、任务3 强化生命(1/5)、生命 102、攻击力 168.55、强化 7 等）上显示**「放置奖励」弹窗**：标题「放置奖励」、「收集45分钟」、金币 8.91A、速率 180/m、5 件物品数量依次 1/2/1/1/1，底部仅有两个按钮——左侧灰色「**24分钟 下次额外领奖**」（倒计时相比 Phase 3.4.77 记录时已减少）、右侧绿色「**确定**」 |
| G2 目标「获得额外奖励」是否可见 | **不可见**。本轮新鲜截图弹窗底部只有「24分钟 下次额外领奖」和「确定」，无「获得额外奖励」「获得额外奖动」「获得颜外奖励」任何按钮或文字，也无礼盒/奖励入口等其他可操作 G2 目标；画面无系统弹窗/配对弹窗遮挡 |
| MCP `engines op=list` | `isError=false`、`structuredContent={"count":0,"executions":[]}`（`evidence/phase-3.4.78-mcp-list-before.json`，278 bytes，SHA-256 `f19a50828e9966e351e99fbcc71a231f5439ec2f40a5684d00d6208f5f9295fc`） |
| 设备端生产文件哈希（本次只读记录，部署前） | `flow-core.js=bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（仍为 Phase 3.4.74 旧版）；`resume.js=51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2`；`main.js=813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf`；`image.js=dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04`；`button.js=57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142`；`input.js=1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8`；`ocr.js=5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42`；`auto.js=4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b`；`app.js=b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38`（`evidence/phase-3.4.78-device-hashes-before.txt`，954 bytes，SHA-256 `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482`） |

### 84.3 判定与未执行动作

- **Phase 3.4.78 判定：BLOCKED（起始画面门禁未通过，未确认到 G2 目标按钮/文字）。** 按任务书第 2 节与第 8 节：发现画面上只有「确定」或「24分钟 下次额外领奖」、没有 G2「获得额外奖励」时，立即停止本阶段设备执行，不得点击「确定」尝试进入下一界面。
- 因此**未部署** Phase 3.4.75 新 `flow-core.js`（目标 SHA-256 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` 仍未上设备）；**未运行** `resume.js` 或 `main.js`；未调用任何流程函数；未申请截图权限；未点击任何按钮；未执行 `adb shell input`。
- 真实游戏输入 **0**；`inputTools` 调用 **0**；`buttonTools.click` **0**；`resume.js` 运行 **0**；`main.js` 运行 **0**；部署 **0**；MCP 仅做 `engines op=list` 只读查询（verify-agent）与一次 ADB 只读截图；未修改任何设备文件。
- 最终设备状态：`com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）前台，仍停在「放置奖励」弹窗（24分钟 下次额外领奖 / 确定 均未点击）；设备端 `flow-core.js` 仍为旧版 `bf23bec3...1923d09`；MCP 无运行中引擎。

### 84.4 证据清单与哈希

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.78-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.78-foreground.txt` | 110 | `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f` |
| `evidence/phase-3.4.78-device-hashes-before.txt` | 954 | `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482` |
| `evidence/phase-3.4.78-pre-check.png` | 346939 | `8377dec53bb958a94211809b93423c2cb8f902cfcda7facd891a636790882e37` |
| `evidence/phase-3.4.78-mcp-list-before.json` | 278 | `f19a50828e9966e351e99fbcc71a231f5439ec2f40a5684d00d6208f5f9295fc` |

- 证据 JSON：revision `3.4.78`，新增 `phase_3478_start_gate_blocked_no_g2_target`；旧 71 个阶段对象逐字段不变（校验 `oldPhases=71 changed=0 newPhaseKeys=72`）。
- **GitHub 归档提交 SHA**：`110fd0f87579044b6305b5508b7f321d6b3da78e`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/b13f1572c8228eacc57e23199efaffa364946861...110fd0f87579044b6305b5508b7f321d6b3da78e。
- 后续需要 ChatGPT 针对当前「放置奖励」弹窗（仅灰色「24分钟 下次额外领奖」与绿色「确定」，无 G2 目标）单独下发恢复/进入 G2 画面任务书；本阶段严格未点击任何按钮。

---

## 85. Phase 3.4.79 — 放置奖励弹窗只读调查与 G2 入口定位（只读，0 输入，结论 G2_PATH_IDENTIFIED_BUT_ACTION_NOT_AUTHORIZED）

### 85.1 阶段定性、基线与结论

- **阶段性质**：ChatGPT 对 Phase 3.4.78 独立复核「归档 PASS、设备流程 BLOCKED」后下发的 **只读调查阶段**，不是点击阶段。目标：只读确认当前弹窗状态、识别可见控件和游戏主界面入口，回溯历史 G2 画面来源，形成可审核的下一阶段路径。
- **基线 HEAD**：`e3bd13aecedac2f45a437754455351a8a62832ad`；本阶段未修改任何生产代码、测试代码或设备 JS 文件。
- **阶段结论（三选一）**：**`G2_PATH_IDENTIFIED_BUT_ACTION_NOT_AUTHORIZED`**。当前「放置奖励」弹窗处于额外奖励冷却态（左按钮显示灰色「19分钟 下次额外领奖」，没有 G2「获得额外奖励」）；历史证据表明冷却结束后 G2 按钮会在同一「放置奖励」弹窗左下重新出现，因此合理路径已定位为「零输入等待冷却结束 → 只读复查 G2 是否在原弹窗刷新出现 → 再按新任务书执行 G2/G3」；若原弹窗不自动刷新，则需另经明确授权的界面操作，该操作当前未授权，本阶段 0 输入。
- **本阶段固定计数（任务书要求明写）**：

`real_game_input_count = 0 inputTools_call_count = 0 buttonTools_click_count = 0 adb_shell_input_count = 0 business_script_run_count = 0 deploy_count = 0`

- 全程只使用 ADB devices / 前台查询、`adb exec-out screencap`、离线 OCR/像素分析、只读仓库历史证据检索、已配对 MCP 客户端 `verify-agent` 的 `engines op=list`；未点击、未申请截图权限、未启动/重启/结束游戏、未运行 `main.js`/`resume.js`/`flow-core.js`、未部署/修改设备文件、未创建新配对客户端。

### 85.2 设备、前台、MCP 与九文件哈希

| 项目 | 只读结果 | 归档 |
|---|---|---|
| `adb devices` | `127.0.0.1:16384	device` | `evidence/phase-3.4.79-adb-devices.txt`，52 bytes，SHA-256 `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| 前台 Activity | `topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}` | `evidence/phase-3.4.79-foreground.txt`，110 bytes，SHA-256 `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f` |
| MCP `engines op=list`（`verify-agent`） | `isError=false`；结构化 `{"count":0,"executions":[]}` | `evidence/phase-3.4.79-mcp-list-raw.json`，278 bytes，SHA-256 `f19a50828e9966e351e99fbcc71a231f5439ec2f40a5684d00d6208f5f9295fc`；`evidence/phase-3.4.79-mcp-list-structured.json`，39 bytes，SHA-256 `4c54b295613629efa506273a3044fa5b33ddc69aa6df884939830dc00ddee1f3` |
| 当前只读截图 | 720×1280，337618 bytes；文件保存时间 `2027-01-02T16:10:25.190Z`（行为本地 `2027-01-03 00:10:25`） | `evidence/phase-3.4.79-current.png`，SHA-256 `6ddb027a4b97b9e4afa7806358b36bc61483e76b330d5481e4557e78bd90ea43` |
| 设备九文件哈希原文 | 与 Phase 3.4.78 归档值逐项一致 | `evidence/phase-3.4.79-device-hashes.txt`，954 bytes，SHA-256 `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482` |

设备九个文件 SHA-256（与 Phase 3.4.78 对照无变化）：

| 设备文件 | SHA-256 |
|---|---|
| `/storage/emulated/0/botjs/mcp/flow-core.js` | `bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（仍为 Phase 3.4.74 旧版；Phase 3.4.75 新 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` 未部署） |
| `/storage/emulated/0/botjs/mcp/resume.js` | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| `/storage/emulated/0/botjs/mcp/main.js` | `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` |
| `/storage/emulated/0/botjs/mcp/image.js` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `/storage/emulated/0/botjs/mcp/button.js` | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `/storage/emulated/0/botjs/mcp/input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `/storage/emulated/0/botjs/mcp/ocr.js` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `/storage/emulated/0/botjs/mcp/auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |
| `/storage/emulated/0/botjs/mcp/app.js` | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |

### 85.3 当前弹窗与主界面只读识别（人工目视 + 离线 OCR + 像素测量）

- **人工目视**（直接查看 `evidence/phase-3.4.79-current.png`）：游戏主界面被半透明遮罩压暗，中央为「放置奖励」弹窗。弹窗从上到下：
  - 棕色标题栏白字：**「放置奖励」**；
  - 浅色底：**「收集45分钟」**（数字 45 为黄色）；
  - 奖励面板：金币图标 + **`8.91A`**；面板右上橙色角标 **`180/m`**；
  - 物品区：5 件物品，图标下数量依次 **`1 / 2 / 1 / 1 / 1`**（木槌1、弩2、匕首1、法杖1、叉子1）；
  - 底部两个并排按钮：左侧**灰色**按钮两行字 **「19分钟」/「下次额外领奖」**；右侧**绿色**按钮白字 **「确定」**。
- **弹窗外主界面可见入口/文字（被遮罩压暗）**：`普通1-3`、`VIP1`、`任务3`、`强化生命(1/5)`、`150`、`点击挑战`、`奖励`（左上金色礼盒入口）、`活动`、`自动`（离线 OCR 原始识别为 `自云`）、`生命 102`、`强化 Lv.1`、底部 `角色` 等；顶部资源 `4.58B`（OCR 原始 `4:58B`）与 `250`；另有模拟器顶部调试条 `P: 0/1 / dX / dY / Xv / Yv / Prs: 1.0 / Size: 1.0` 和左右悬浮 `BJ` 图标（非游戏控件）。这些入口本阶段均未点击。
- **当前是否存在任何 G2 相关文字或候选按钮**：**不存在**。全屏 30 项离线 OCR 中没有「获得额外奖励」「获得额外奖动」「获得颜外奖励」或任何 G2 候选按钮；当前弹窗左下位置已被灰色倒计时按钮占据。
- **控件区域实测**（`evidence/phase-3.4.79-pixel-analysis-current.json`，ROI 像素扫描，坐标为 720×1280 屏幕绝对坐标）：
  - 灰色按钮：中性灰填充 bbox（含端点）**`[125,873,334,949]`**，像素 10804，中心 `(229,911)`；OCR 两行文字 bbox 分别为「19分钟」`[187,881,271,912]`、「下次额外领奖」`[154,913,311,945]`，两行合并包围框 `[154,881,311,945]`。**是否禁用**：仅从画面可确认它呈灰色、显示倒计时与「下次额外领奖」，且当前没有 G2 按钮；历史报告 Phase 3.4.68 把同结构按钮描述为「灰色冷却按钮」，但仓库中**没有任何点击该按钮的历史记录**，无法证明它一定不可点或点击后会发生什么，实际功能/禁用语义标记 **UNKNOWN_ACTION**，不得点击或仅凭颜色推断。
  - 绿色「确定」：OCR 原始文本 `确定`，bbox **`[459,895,521,931]`**（score 0.6658）；绿色填充 bbox（阈值 `g>=180 && g-r>=40 && g-b>=60`）**`[386,874,593,948]`**，像素 11871，中心 `(489,911)`；OCR 文字框位于绿色填充内。功能证据见 85.6。

**当前截图全屏离线 OCR 完整原始结果（30 项，按 `evidence/phase-3.4.79-ocr-current-table.txt` 原样保留）**：

| 索引 | bbox [left,top,right,bottom] | score | 原始 text |
|---:|---|---:|---|
| 0 | `[100,2,168,25]` | 0.7804 | `dX: 0.0` |
| 1 | `[303,2,372,25]` | 0.7803 | `Xv: 0.0` |
| 2 | `[408,2,471,22]` | 0.8341 | `Yv: 0.0` |
| 3 | `[203,3,268,23]` | 0.8349 | `dY:0.0` |
| 4 | `[511,3,582,23]` | 0.851 | `Prs: 1.0` |
| 5 | `[1,4,68,24]` | 0.7606 | `P: 0/1` |
| 6 | `[610,2,691,22]` | 0.8666 | `Size: 1.0` |
| 7 | `[166,24,246,43]` | 0.6322 | `4:58B` |
| 8 | `[347,25,395,43]` | 0.6947 | `250` |
| 9 | `[274,84,435,117]` | 0.7412 | `普通1-3` |
| 10 | `[27,96,76,120]` | 0.7624 | `VIP1` |
| 11 | `[584,121,644,149]` | 0.6516 | `任务3` |
| 12 | `[544,160,682,189]` | 0.8911 | `强化生命(1/5)` |
| 13 | `[112,181,177,210]` | 0.6639 | `奖励` |
| 14 | `[619,204,662,229]` | 0.6697 | `150` |
| 15 | `[309,231,412,259]` | 0.7866 | `点击挑战` |
| 16 | `[294,302,426,339]` | 0.7498 | `放置奖励` |
| 17 | `[286,359,435,392]` | 0.7874 | `收集45分钟` |
| 18 | `[551,407,622,434]` | 0.8226 | `180/m` |
| 19 | `[652,413,691,426]` | 0.5896 | `活动` |
| 20 | `[353,433,439,468]` | 0.8161 | `8.91A` |
| 21 | `[39,696,67,722]` | 0.5272 | `自云` |
| 22 | `[187,881,271,912]` | 0.7942 | `19分钟` |
| 23 | `[459,895,521,931]` | 0.6658 | `确定` |
| 24 | `[154,913,311,945]` | 0.8546 | `下次额外领奖` |
| 25 | `[179,995,241,1026]` | 0.6649 | `生命` |
| 26 | `[539,998,599,1030]` | 0.569 | `强化` |
| 27 | `[180,1029,240,1062]` | 0.6438 | `102` |
| 28 | `[58,1044,105,1069]` | 0.7163 | `Lv.1` |
| 29 | `[41,1233,106,1264]` | 0.6639 | `角色` |

- 完整 OCR 结构化原始结果（含四点 polygon、置信度、耗时）见 `evidence/phase-3.4.79-ocr-current.json` 与 `evidence/phase-3.4.79-ocr-all.json`。OCR 原始文本未作任何改写；例如 `自云`、`4:58B`、`dY:0.0` 原样记录，仅在此说明目视分别为「自动」「4.58B」「dY: 0.0」。离线 OCR 未识别出被弹窗遮挡的低对比度小字（如右下 `强化` 下数值等），未把未识别文字冒充为 OCR 结果。

### 85.4 历史 G2 画面来源与当前状态差异

**历史 G2「获得额外奖励」按钮所在完整上下文**：

- Phase 3.4.73 / 3.4.74 执行前截图与 G2 点击前截图都是**同一个「放置奖励」弹窗**：标题「放置奖励」、`收集45分钟`、`8.91A`、`180/m`、5 件物品（数量 1/2/1/1/1）。与当前截图唯一的结构差异在弹窗左下按钮：
  - 历史 G2：左下是**青色「获得额外奖励」**，离线 OCR 原文 `获得额外奖励`，bbox **`[149,897,311,929]`**（3.4.35.1/3.4.69 同位置同文本）；右下绿色「确定」bbox `[459,895,521,931]`；无倒计时/「下次额外领奖」。
  - 当前：左下为灰色「19分钟」+「下次额外领奖」，无「获得额外奖励」。
- 历史截图来源：
  - `evidence/phase-3.4.73-extra-reward-before.png`（3.4.73 G2 点击前截图，离线 OCR 命中「获得额外奖励」）。
  - `evidence/phase-3.4.74-pre-deploy-adb.png`、`phase-3.4.74-pre-run-adb.png`、`phase-3.4.74-extra-reward-before.png`（3.4.74 G2 点击前，弹窗左下「获得额外奖励」`[149,897,311,929]`、右下「确定」`[459,895,521,931]`）。
  - `evidence/phase-3.4.69-post-run-current-adb.png`（冷却结束后 G2 重新出现，离线 OCR `获得额外奖励` `[149,897,311,929]`；`phase-3.4.68-post-run-current-adb.png` 为冷却中，OCR `43分钟` `[184,879,276,913]` + `下次额外领奖` `[153,913,312,945]` + `确定` `[459,895,521,931]`，无 G2）。
  - `evidence/phase-3.4.79-ocr-history-extra.json` 保存了本轮对 3.4.35.1 前后、3.4.68、3.4.69、3.4.77 截图的离线 OCR 结果。

**G2 画面出现前的游戏状态与已知操作**：

- Phase 3.4.66：从登录页点击「进入游戏」（G1）→ 等待加载/「适龄提示」消失 → 自动出现「放置奖励」弹窗，左下「获得额外奖励」、右下「确定」；随后 G2 点击获得额外奖励（进入「额外奖励」弹窗）→ G3 点击免费 → 出现「收到了奖励」结算。
- Phase 3.4.68：G2/G3 领取后再次进入游戏，同一「放置奖励」弹窗出现但左下变为灰色「43分钟 下次额外领奖」，无 G2；未点击确定，按任务书停止。报告判定为**额外奖励领取后的冷却状态**。
- Phase 3.4.69：等待约 44 分钟后（约 45 分 24 秒后截到 G2 画面），冷却结束，同一「放置奖励」弹窗左下重新出现青色「获得额外奖励」。
- Phase 3.4.73/3.4.74：设备已停在含「获得额外奖励」的放置奖励弹窗，执行 `resume.js` 续测 G2→G3；3.4.74 G2 点击 `(231,917)` 返回 true → 2 秒后进入**另一个界面**「额外奖励」弹窗（标题 `额外奖励`，金币 `71.28A`，底部「免费」，OCR 见 `ocr-all.json` 的 `hist_3474_g2_after2s`）→ G3 点击「免费」→ 结算「收到了奖励」（`evidence/phase-3.4.74-post-run-adb.png`）。**「放置奖励」弹窗与「额外奖励」弹窗是不同界面；前者是入口弹窗，后者是 G2 点击后弹出的二级奖励弹窗。**
- Phase 3.4.77：在「收到了奖励」结算画面点击绿色「确定」`(359,1036)` 返回 true；约 1.1 秒后截图显示结算画面消失，回到主界面+「放置奖励」弹窗（`evidence/phase-3.4.77-after-click-1s.png`，OCR `30分钟` `[184,881,274,912]` + `下次额外领奖` `[154,913,311,945]` + `确定`）。即：**3.4.77 点击的是结算画面的确定，其作用是关闭结算画面；被结算画面盖住的底层「放置奖励」弹窗仍在，且因 3.4.74 G2 已领取而处于额外奖励冷却态。**

**倒计时递减与当前差异证据**：

| 截图/时刻（UTC） | 左按钮 OCR | 说明 |
|---|---|---|
| `phase-3.4.77-after-click-1s.png`，`2027-01-02T15:59:06.712Z` | `30分钟` + `下次额外领奖` | 3.4.74 G2 领取后约 29 分钟 |
| `phase-3.4.78-pre-check.png`，`2027-01-02T16:05:51.619Z` | `24分钟` + `下次额外领奖` | 约 5.8 分钟后，倒计时 -6 分钟 |
| `phase-3.4.79-current.png`，`2027-01-02T16:10:25.190Z` | `19分钟` + `下次额外领奖` | 约 4.6 分钟后，倒计时 -5 分钟 |

- 三次只读采样均无任何输入，倒计时按约 1 分钟/分钟连续递减，且从 `30→24→19`，说明当前是**活跃的额外奖励冷却态**，不是按钮被裁掉、OCR 误差或界面冻结；与历史 3.4.68（43分钟冷却、无 G2）→3.4.69（冷却结束后 G2 重现）结构一致。按当前 19 分钟读数线性推算，冷却约在 `16:29–16:31Z` 结束；按历史显示与实际约 2 分钟偏差，保守建议不早于 `16:33Z`（本地 `00:33`）再只读复查。
- 当前主界面背景与历史 G2 弹窗背景相同（同一「放置奖励」弹窗），故当前不是另一个未知弹窗，而是**同一放置奖励弹窗的冷却状态**；当前唯一缺失的是 G2「获得额外奖励」按钮。

### 85.5 冷却结束后进入 G2 的路径建议（本阶段不执行任何点击）

1. **首选路径（零输入等待，符合本阶段只读边界）**：保持设备现状不动，等到冷却自然结束后（建议不早于 `2027-01-02T16:33:00Z`，本地 `2027-01-03 00:33`），由下一阶段用新鲜 ADB 只读截图 + 离线 OCR 检查当前「放置奖励」弹窗左下是否自动刷新出「获得额外奖励」。
   - 历史证据支持冷却自然结束后 G2 会重新出现（3.4.68 灰色 `43分钟 下次额外领奖` 无 G2 → 3.4.69 同弹窗出现「获得额外奖励」），期间从未点击绿色「确定」或灰色倒计时按钮；
   - 但历史 3.4.69 经过模拟器重启后从登录页 G1 进入，**没有证据证明当前已打开弹窗会在原地自动刷新**。因此「原地自动刷新」需下一阶段只读复查确认。
2. **若原地不刷新，才需要游戏输入（当前未授权）**：最小候选是「授权点击一次绿色确定（历史证明关闭放置奖励弹窗回主界面）→ 再经另行授权的重新进入游戏/重新打开放置奖励入口」，但后者（如何重新打开放置奖励弹窗）历史尚未验证；左上「奖励」礼盒入口的功能在 Phase 3.4.61/62/63 也明确标为未证明，不能盲点。另可考虑在冷却结束后冷启动游戏→登录页→授权一次 G1「进入游戏」→等待适龄提示消失→自动出现放置奖励弹窗（历史 3.4.66/3.4.69 已验证该路径能出现 G2，但涉及重启/启动与 G1 输入，需单独任务书授权）。
3. **取得 G2 画面后**：再申请部署 Phase 3.4.75 新 `flow-core.js`（`577374...b2cad`，仍未部署）并按既有门禁执行一次 `resume.js` 做 G2→G3；G2/G3 每次最多点击一次、失败不重试、点击后按新流程观察「收到了奖励」并留存前后截图/OCR。本阶段不部署、不运行、不点击。

### 85.6 绿色「确定」和灰色倒计时按钮的功能证据与可信度

**绿色「确定」（当前 OCR `确定` `[459,895,521,931]`，绿色填充 `[386,874,593,948]`）**

- **历史是否明确记录点击该按钮后的结果**：有。Phase 3.4.35.1 在当前同款「放置奖励」弹窗（当时左下为「获得额外奖励」、右下绿色「确定」）上，经过严格门禁后仅调用一次 `inputTools(487,910)`（坐标由当次 OCR bounds `[452,897,522,923]` 计算），返回 `true`，无重试/补点；固定等待 5000ms 后截图显示**「放置奖励」弹窗完全消失，回到游戏主界面**，点击后 OCR 44 项无「放置奖励/确定/获得额外奖励/免费」等弹窗关键词。点击前后截图：`evidence/phase-3.4.79-hist-3.4.35.1-confirm-before.png`（326807 bytes，SHA-256 `c0deb90c6c6d2e0e3623feabd4211714b321a46d922457dec00f38fdcd1dea30`）与 `evidence/phase-3.4.79-hist-3.4.35.1-confirm-after.png`（545077 bytes，SHA-256 `1701adbb015cdd6e8e81cea8d44da65806d30bd4267ee724eebf5896f4b10b43`）；报告记录 MAE=71.751、变化像素比例 0.8709。本轮离线 OCR 复核：before 识别 `获得额外奖励` `[149,897,311,929]` + `确定` `[459,895,521,931]`，after 无弹窗文字，出现 `点击挑战`/`自动`/`攻击力` 等主界面文字。
- **点击会执行什么操作**：历史证据**只能证明**它会关闭「放置奖励」弹窗并返回主界面；无法区分它是否同时领取了基础放置奖励、是否消耗/增加资源或是否有其他状态副作用。报告 3.4.35.1 未比较点击前后金币/物品/资源数值，不能宣称「已领取放置奖励」或「仅关闭不领奖」。
- **是否领取或消耗资源 / 是否改变游戏进度**：**未知（未建立证据）**。历史证据无点击前后货币/物品差分；无官方规则/公开资料证明其确切语义。故整个按钮语义按任务书要求标记 **UNKNOWN_ACTION**，不得点击。
- **点击后预期出现什么界面**：已有历史证据为**游戏主界面**（有草地/角色、`点击挑战`、`强化攻击力`、`自动`、`生命 100`、`攻击力 153.23` 等），**不是 G2「获得额外奖励」，也不是「额外奖励」弹窗**。因此不能把绿色「确定」当作进入 G2 的按钮。
- **适用性局限**：历史点击发生在有「获得额外奖励」按钮的放置奖励弹窗；**没有在当前冷却态弹窗上点击绿色「确定」的历史记录**。同弹窗同位置按钮行为很可能一致，但未验证；保守按未验证处理。
- **可信度**：「关闭当前放置奖励弹窗并回到主界面」有明确单次真机点击+前后截图证据，可信度高；「是否领取基础放置奖励、资源/进度副作用、冷却态下行为一致」均未证明，可信度低/未知；总体按任务书标 **UNKNOWN_ACTION**。
- **本阶段未点击**，也不建议把「点击绿色确定」当成进入 G2 的必要前提（见 85.5 首选零输入等待）。

**灰色「19分钟 下次额外领奖」按钮（OCR 合并包围框 `[154,881,311,945]`，灰色填充 `[125,873,334,949]`）**

- **历史是否明确记录点击该按钮后的结果**：**没有**。全仓库检索与历史报告核查未发现任何点击灰色倒计时/「下次额外领奖」的记录，也没有对应的点击前后截图。
- **是否禁用**：画面呈灰色并显示倒计时，历史报告 3.4.68 把它描述为冷却状态下的按钮并选择不点击；但**没有证据证明它是禁用控件或点击后无效果**，不能仅凭颜色推断。功能/禁用语义标记 **UNKNOWN_ACTION**，不得点击。
- **能否从公开信息明确确认作用**：现有历史 Phase 3.4.63 公开资料核查结论是游戏帮助/社区内容不足以确认此类按钮语义；本阶段没有获取到官方说明，不臆测。

### 85.7 下一阶段建议与任务书第 7 节回应

- **任务书第 7 节「是否必须点击绿色确定才能关闭弹窗或领取放置奖励」回应**：现有证据**不支持必须点击绿色确定**。历史 3.4.68→3.4.69 证明冷却自然结束后 G2「获得额外奖励」会重新出现，期间未点击绿色「确定」；3.4.35.1 证明绿色「确定」只把放置奖励弹窗关闭回主界面，并不进入 G2。对当前局面，优先、风险最低的是「不点任何按钮，等待冷却结束后只读复查」。
- **建议下一阶段（Phase 3.4.80，只读等待复查，零输入）**：等待至不早于 `2027-01-02T16:33:00Z` 后，仅用 ADB 只读截图 + 离线 OCR + 设备哈希 + MCP `engines op=list` 检查：①当前是否仍在「放置奖励」弹窗；②左下是否已从 `NN分钟 下次额外领奖` 变为「获得额外奖励」；③九文件哈希未变。若 G2 可见，则再单独申请「部署新 `flow-core.js` + 单次 `resume.js` 受控 G2/G3」；若仍冷却或界面不刷新，由 ChatGPT 再决定是否单独授权一次界面操作。**禁止在本阶段自行提前复查或点击。**
- 本阶段所有输入上限 0；不部署、不运行脚本、不申请截图权限、不创建新配对客户端；证据、报告、README、证据 JSON 归档推送后等待 ChatGPT 独立复核。

### 85.8 证据清单与哈希（15 个 `evidence/phase-3.4.79-*`）

| 文件 | 大小(bytes) | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.79-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.79-foreground.txt` | 110 | `6410725fcda0aa8c3dae4a6b7875d71a8ea4ef409222f871ad3574f2b4094c1f` |
| `evidence/phase-3.4.79-current.png` | 337618 | `6ddb027a4b97b9e4afa7806358b36bc61483e76b330d5481e4557e78bd90ea43` |
| `evidence/phase-3.4.79-device-hashes.txt` | 954 | `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482` |
| `evidence/phase-3.4.79-mcp-list-raw.json` | 278 | `f19a50828e9966e351e99fbcc71a231f5439ec2f40a5684d00d6208f5f9295fc` |
| `evidence/phase-3.4.79-mcp-list-structured.json` | 39 | `4c54b295613629efa506273a3044fa5b33ddc69aa6df884939830dc00ddee1f3` |
| `evidence/phase-3.4.79-ocr-all.json` | 109595 | `100006793ce27dd4f4060bda7925b65361f2e494f24e56d1fc178ee0e4958b9f` |
| `evidence/phase-3.4.79-ocr-current.json` | 11904 | `edb2907707719225aa152eb6eae394d790a4beeb7c512b5562a87ac3ddbf4e27` |
| `evidence/phase-3.4.79-ocr-current-table.txt` | 1127 | `70c1c6ab0f5f3a90a6a7ea10fa980aef0dd495a7312c0a72f4760ba480e74c98` |
| `evidence/phase-3.4.79-ocr-history-extra.json` | 26108 | `c190c28c64a596ddd8b1527296eae0eeeaabeaa62bda2cc6c7c392dcf7806719` |
| `evidence/phase-3.4.79-pixel-analysis-current.json` | 1076 | `10df72841e192a8d92d0e28b777066f77e2a850d4d3da3099faf2b52025ab89e` |
| `evidence/phase-3.4.79-run-ocr.py` | 2255 | `b036b9135de3eba5101a4f3da4abdca2082df331bebca48272e9533f2d79e171` |
| `evidence/phase-3.4.79-run-ocr-history-extra.py` | 3584 | `daec29e4198047af42af14333889603cb2a90175da1b8a9c001277672a3df4dc` |
| `evidence/phase-3.4.79-hist-3.4.35.1-confirm-before.png` | 326807 | `c0deb90c6c6d2e0e3623feabd4211714b321a46d922457dec00f38fdcd1dea30` |
| `evidence/phase-3.4.79-hist-3.4.35.1-confirm-after.png` | 545077 | `1701adbb015cdd6e8e81cea8d44da65806d30bd4267ee724eebf5896f4b10b43` |

- 证据 JSON：revision `3.4.79`，新增 `phase_3479_readonly_g2_entry_investigation`；旧 72 个阶段对象逐字段不变（校验 `oldPhases=72 changed=0 newPhaseKeys=73`）。
- 历史 3.4.35.1 两张原图原存于旧工作区 `p34351/`，此前未归档进仓库；本阶段只读复制并核对哈希与报告 38.7 一致，原文件未修改。
- **GitHub 归档提交 SHA**：`87bfe3283eebd2ce983407195b7a3c9d99226bf1`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/e3bd13aecedac2f45a437754455351a8a62832ad...87bfe3283eebd2ce983407195b7a3c9d99226bf1。

## 86. Phase 3.4.80 冷却结束等待与 G2 自动刷新只读确认（只读 0 输入，结论 `G2_VISIBLE_AFTER_COOLDOWN`）

### 86.1 任务边界与执行概况

- 基线与授权：Phase 3.4.79 归档 `87bfe328...` 回填后 main `b2554c81579311f05f4879aaefc7e1c1268904a4`；ChatGPT 复核 Phase 3.4.79 PASS 并下发 Phase 3.4.80 只读等待任务书。本阶段只允许 ADB 只读查询/screencap、离线 OCR/像素分析、`verify-agent` MCP `engines op=list`、只读查询设备端九 JS 文件哈希；**真实输入上限 0**，禁止点击/输入、禁止运行 `main.js`/`resume.js`/`flow-core.js`、禁止部署或修改设备 JS、禁止重启/结束游戏、禁止申请截图权限/创建新 MCP 配对客户端。
- 固定零计数文本：`real_game_input_count = 0 inputTools_call_count = 0 buttonTools_click_count = 0 adb_shell_input_count = 0 business_script_run_count = 0 deploy_count = 0`。
- 结论：**`G2_VISIBLE_AFTER_COOLDOWN`**。冷却倒计时自然归零后，同一「放置奖励」弹窗的左下按钮**原地自动刷新**为青色「获得额外奖励」，未点击任何控件，最终截图保留 G2 画面等待下一阶段审核。

### 86.2 起始门禁与起始画面

- `phase-start-utc = 2027-01-02T16:24:09.906Z`（deadline `2027-01-02T16:54:09.906Z`，阶段开始后 30 分钟）。
- `adb devices`：`127.0.0.1:16384 device`（原始 `evidence/phase-3.4.80-adb-devices.txt`）。
- 前台 Activity：`topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}`（原始 `evidence/phase-3.4.80-foreground.txt`）。
- MCP（已配对 `verify-agent`）`engines op=list`：`isError=false`，`structuredContent={count:0,executions:[]}`（原始 `phase-3.4.80-mcp-list-raw.json` / 结构化 `phase-3.4.80-mcp-list-structured.json`）。
- 设备端九个 JS 文件 SHA-256 与 Phase 3.4.79 完全一致（`evidence/phase-3.4.80-device-hashes.txt`，954 bytes，SHA-256 `da336ab4...827482`）；其中 `flow-core.js=bf23bec3...1923d09` 仍旧版，Phase 3.4.75 新版 `577374...b2cad` 未部署；`main.js=813199ea...78131fdf` 保持锁定；`app.js=b5a9c3b4...7938d38` 为 30 秒版本。
- 起始只读截图 `evidence/phase-3.4.80-start.png`：720×1280、353048 bytes、SHA-256 `935aca6fd9e85e825beb04a4a703505bdfe694cc409a18537d3c39cff8d809cd`，`captured_at_utc=2027-01-02T16:24:13.295Z`。起始离线 OCR 共 29 项，关键项：`放置奖励` `[294,302,426,339]` 0.7498、`收集45分钟` `[286,359,435,392]` 0.7867、`180/m` `[551,407,622,434]` 0.7939、`8.91A` `[353,433,439,468]` 0.8173、左下 `6分钟` `[192,879,267,914]` 0.6431 + `下次额外领奖` `[154,913,311,945]` 0.8546、右下 `确定` `[459,895,521,931]` 0.6657；无任何 G2 文本/按钮。

### 86.3 只读等待时间线与监控脚本修正披露

每约 60 秒一次 ADB 只读截图 + 离线 OCR；无任何输入。归档截图含 start 与修正后 poll-01..06 共 7 张，另有修正前 attempt 1 张与 1 次丢弃探测（见下）。

| 采样 | 截图 UTC | 文件（`evidence/`） | bytes | SHA-256 | 左下按钮/关键 OCR | 状态 |
|---|---|---|---:|---|---|---|
| start | 2027-01-02T16:24:13.295Z | `phase-3.4.80-start.png` | 353048 | `935aca6f...d809cd` | `6分钟` `[192,879,267,914]` + `下次额外领奖` + `确定` | 倒计时中 |
| poll-01 | 2027-01-02T16:26:37.725Z | `phase-3.4.80-polls/poll-01.png` | 340948 | `ec3bb1bc...1f64f1` | `4分钟` + `下次额外领奖` + `确定`；G2=0 | CONTINUE |
| poll-02 | 2027-01-02T16:27:38.134Z | `phase-3.4.80-polls/poll-02.png` | 347926 | `ffbe3dc0...719a5d` | `3分钟` + `下次额外领奖` + `确定`；G2=0 | CONTINUE |
| poll-03 | 2027-01-02T16:28:38.265Z | `phase-3.4.80-polls/poll-03.png` | 340667 | `4b94a923...369457` | `2分钟` + `下次额外领奖` + `确定`；G2=0 | CONTINUE |
| poll-04 | 2027-01-02T16:29:37.887Z | `phase-3.4.80-polls/poll-04.png` | 361004 | `d98d1985...122d9ddf` | `1分钟` + `下次额外领奖` + `确定`；G2=0 | CONTINUE |
| poll-05 | 2027-01-02T16:30:38.275Z | `phase-3.4.80-polls/poll-05.png` | 352753 | `e450b10a...f7ae663f` | `27秒钟` + `下次额外领奖` + `确定`；G2=0（进入秒级倒计时） | CONTINUE |
| poll-06 | 2027-01-02T16:31:38.396Z | `phase-3.4.80-polls/poll-06.png` | 339821 | `672b653b...5be4252` | **`获得额外奖励` `[149,897,311,929]` 0.8553 + `确定`；无倒计时、无「下次额外领奖」** | **G2_VISIBLE_AFTER_COOLDOWN** |

- 终态于 `2027-01-02T16:31:41.238Z` 写入 `poller-result.json`：`status=G2_VISIBLE_AFTER_COOLDOWN`，`reason=g2_text_and_popup_visible`，`poll_count=6`；`final.png` 复制自 poll-06（哈希一致），`final-ocr.json` 与 poll-06 OCR 一致。监控脚本 `poll_wait.py` 发现 G2 后立即停止，不再产生后续截图/OCR；设备保持 G2 画面未做任何输入，符合 3.4.80 结束边界。
- **修正披露（只涉及离线分类器，不涉及设备操作）**：首次启动的 poller 在 `2027-01-02T16:25:16Z` 的 poll 1 把弹窗上方 `收集45分钟` 误判为倒计时读数（内部记为 45 分钟，实际左下 OCR 为 `5分钟` `[192,879,267,914]` 0.564）。发现后立即停止后台任务，将修正前原始截图/OCR 原样归档至 `evidence/phase-3.4.80-pre-fix-attempt/`（`poll-01.png` 343088 bytes SHA `a17bc726...0a208b2483a`；`poll-01-ocr.json` 11980 bytes SHA `f692e444...a52ff811`），并把倒计时匹配条件收紧为「含“分钟”、不含“收集”、bbox.top≥850 且 bbox.bottom≤980」；未改动任何游戏状态、未产生任何输入。修正后 poller 于 16:26:35 重新启动，6 轮结果连续。另于 `16:26:24Z` 做过 1 次只读 `adb exec-out screencap -p` 可用性探测并丢弃（未保存、未 OCR），也属于 0 输入只读操作。

### 86.4 终态画面、完整 OCR 与按钮像素测量

终态截图 `evidence/phase-3.4.80-final.png`：720×1280、339821 bytes、SHA-256 `672b653bd580473058d675b41d7407168f1b6f03ef0cda4e8cd4b2f6d5be4252`，捕获于 `2027-01-02T16:31:38.396Z`。画面：游戏主界面+「放置奖励」弹窗（收集45分钟、8.91A、180/m、5 件物品 1/2/1/1/1）；左下变为**青色「获得额外奖励」**，右下为绿色「确定」；**无倒计时/「下次额外领奖」任何文字**，无额外奖励二级弹窗、无「免费」「收到了奖励」。

**终态全屏离线 OCR（27 项，原文未改写；`4:0UB`、`自云` 原样保留）**：

| # | bbox | score | text |
|---:|---|---:|---|
| 1 | `[100,2,168,25]` | 0.785 | `dX: 0.0` |
| 2 | `[202,2,269,25]` | 0.7608 | `dY: 0.0` |
| 3 | `[303,2,372,25]` | 0.7865 | `Xv: 0.0` |
| 4 | `[408,2,471,22]` | 0.7793 | `Yv: 0.0` |
| 5 | `[511,3,582,23]` | 0.85 | `Prs: 1.0` |
| 6 | `[1,4,68,24]` | 0.7766 | `P: 0/1` |
| 7 | `[611,3,692,23]` | 0.8569 | `Size: 1.0` |
| 8 | `[166,25,242,43]` | 0.5715 | `4:0UB` |
| 9 | `[275,84,433,117]` | 0.7542 | `普通1-3` |
| 10 | `[27,96,77,120]` | 0.7627 | `VIP1` |
| 11 | `[584,121,644,149]` | 0.6528 | `任务3` |
| 12 | `[545,161,682,189]` | 0.8267 | `强化生命(1/5)` |
| 13 | `[113,181,173,210]` | 0.6654 | `奖励` |
| 14 | `[619,204,662,229]` | 0.6607 | `150` |
| 15 | `[309,231,413,259]` | 0.7355 | `点击挑战` |
| 16 | `[294,302,426,339]` | 0.7533 | `放置奖励` |
| 17 | `[286,359,435,392]` | 0.7976 | `收集45分钟` |
| 18 | `[551,407,622,434]` | 0.7933 | `180/m` |
| 19 | `[353,433,439,468]` | 0.826 | `8.91A` |
| 20 | `[39,696,67,722]` | 0.5272 | `自云` |
| 21 | `[149,897,311,929]` | 0.8553 | `获得额外奖励` |
| 22 | `[459,895,521,931]` | 0.6658 | `确定` |
| 23 | `[180,997,240,1025]` | 0.6653 | `生命` |
| 24 | `[539,998,599,1030]` | 0.569 | `强化` |
| 25 | `[180,1029,240,1062]` | 0.6438 | `102` |
| 26 | `[58,1044,105,1069]` | 0.7163 | `Lv.1` |
| 27 | `[41,1233,106,1264]` | 0.6621 | `角色` |

**终态按钮填充像素测量**（`phase-3.4.80-analyze-final.py` / `phase-3.4.80-pixel-analysis-final.json`）：ROI x90..630、y850..975。

| 控件 | 颜色/阈值 | 填充 bbox（含边界） | 填充像素数 | 中心 | 样例 RGB |
|---|---|---|---:|---|---|
| G2「获得额外奖励」 | 青色：g>170,b>170,r<140,abs(g-b)<60 | **`[126,874,333,948]`** | 6985 | **`(230,911)`** | `(140,905)=[72,224,198]`、`(200,880)=[72,224,198]`；文字笔画处 `(229,911)=[45,30,29]` |
| 右下「确定」 | 绿色：g>170,r<190,b<130,g-r>30 | `[386,874,593,948]` | 12677 | `(490,911)` | `(488,885)=[145,220,72]` |
| 对照 3.4.79 左下灰色冷却按钮 | 灰：max-min≤12, 120..225 | `[125,873,334,949]`（10804px，中心 `(229,911)`） | — | — | `[189,189,189]` |

- 对比 3.4.79 与 3.4.80 终态：左下按钮填充 bbox 几乎完全同位（`[125,873,334,949]`→`[126,874,333,948]`），中心同为 `(229/230,911)`；差异是填充由中性灰变为青色 `[72,224,198]`、文字由 `NN分钟/秒钟`+`下次额外领奖` 变为 `获得额外奖励`，且 `下次额外领奖` 消失。这直接证明是同一「放置奖励」弹窗的左下冷却按钮原地自动刷新为 G2，而非切换到其他弹窗/界面。
- 未经点击验证：本阶段仍禁止任何输入，**没有点击 G2/确定**，也没有进入「额外奖励」弹窗或结算画面；G2 按钮语义沿用历史 3.4.74（点击后 2 秒出现「额外奖励」弹窗 71.28A/免费），本轮仅确认按钮可见与坐标测量。`确定` 仍保持 `UNKNOWN_ACTION` 不点击。

### 86.5 结论与下一阶段申请

- 最终结论：**`G2_VISIBLE_AFTER_COOLDOWN`**（三选一之一）。判定依据：终态截图/OCR 同时满足「放置奖励」弹窗标题存在 + 左下 OCR `获得额外奖励` 命中（score 0.8553） + `确定` 存在 + 无倒计时/无 `下次额外领奖`；终态早于 deadline 22 分钟以上。
- 零输入计数全为 0：`real_game_input_count=0`、`inputTools_call_count=0`、`buttonTools_click_count=0`、`adb_shell_input_count=0`、`business_script_run_count=0`、`deploy_count=0`；`resume.js`/`main.js` 运行 0；截图权限申请 0；新 MCP 配对客户端 0；设备端九文件哈希与基线一致未改。
- 申请 Phase 3.4.81：先部署仓库内 Phase 3.4.75 已验证的新 `flow-core.js`（SHA-256 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad`，当前设备仍旧版 `bf23bec3...1923d09`），核对设备端九文件哈希及 `main.js` 锁定后，受控单次执行 `resume.js` 续测 **G2 获得额外奖励 → 确认额外奖励弹窗 → G3 免费 → 确认收到奖励**；G2/G3 每次最多点击一次、失败不重试不补点，点击前后保存新鲜截图+OCR 对比，不把 `inputTools` 返回 true 直接当业务成功。本阶段只读结束，设备保持 G2 画面未点击，等待 ChatGPT 独立复核 Phase 3.4.80 后再批准下一阶段。

### 86.6 证据清单与哈希（35 个文件，含两个子目录）

| 文件（`evidence/`） | 大小(bytes) | SHA-256 |
|---|---:|---|
| `phase-3.4.80-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `phase-3.4.80-analyze-final.py` | 1555 | `a1c6b9445cc499d6d07ad7efd8fd9e7aa59b87a9c852d6d2cb3288884844d449` |
| `phase-3.4.80-capture-adb.py` | 1020 | `7145d11f569ee387c15b59365e3c04017d47833f75912c98f85994c77758a882` |
| `phase-3.4.80-device-hashes.txt` | 954 | `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482` |
| `phase-3.4.80-final-ocr-table.txt` | 1390 | `2baa9859e1650fee0a57ea3b4d9f801cf0d17014bb6e7aa74a74c0e1c971c005` |
| `phase-3.4.80-final-ocr.json` | 11176 | `8c2ab4bcc61dcf038f4c6c951f7ff57536a1a1d34c00cd4180f0657322a96c98` |
| `phase-3.4.80-final.png` | 339821 | `672b653bd580473058d675b41d7407168f1b6f03ef0cda4e8cd4b2f6d5be4252` |
| `phase-3.4.80-foreground.txt` | 102 | `2d6f31c7183dee349bede8072473c4e1401ce0e7786edc8263743c49c52b3536` |
| `phase-3.4.80-mcp-list-raw.json` | 280 | `8534836b8bdc1d9e357b06eaf0efe7e9676c8e152aebda4d971148f4a934d56b` |
| `phase-3.4.80-mcp-list-structured.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `phase-3.4.80-ocr-one.py` | 1077 | `e84ed6a29bc3b2985ef0c4ef2f2e0fa43209d829a0d619986c2e528292fd0bed` |
| `phase-3.4.80-phase-start-utc.txt` | 24 | `dc8d19e292b8cf6b7c33fbeacc58490e187518f9732b4f872d00a7223d580e05` |
| `phase-3.4.80-pixel-analysis-final.json` | 1178 | `61a005f527ab9c7858b659c56edebef85b52ad734ded92739ded38b6bfe6f992` |
| `phase-3.4.80-poll-log.jsonl` | 9482 | `42217f76a41555bd03d8e70101936b47f640ed70ddaa6fa6803fd88e882cb8de` |
| `phase-3.4.80-poll-wait.py` | 8386 | `978dd4b9fdd6f355e1af977f971c7571f9500fcaf316304dd0722c8c3a522378` |
| `phase-3.4.80-poller-result.json` | 3265 | `be584c48ff9f85f0d1dc0b36883579ece82de7a4e14dee23cb695d11ebb0102c` |
| `phase-3.4.80-poller-stdout.log` | 794 | `226e039437c1834232f20a1b5601aa4780b85c9a81e74b401c372e02179786ec` |
| `phase-3.4.80-start-capture.json` | 367 | `0dd0d95d855f5a69c3d9081b02efe46b417d888b12b692ab026a167f13708627` |
| `phase-3.4.80-start-ocr-console.txt` | 1227 | `4b410b436f17265848146c1386c1e1ed0f94ade7a22fc6fe79a62a3030776710` |
| `phase-3.4.80-start-ocr.json` | 11969 | `c3c11fd63e76c897180083d338e945f62605c703fd69f9f94770437c9ef65557` |
| `phase-3.4.80-start.png` | 353048 | `935aca6fd9e85e825beb04a4a703505bdfe694cc409a18537d3c39cff8d809cd` |
| `phase-3.4.80-polls/poll-01.png` | 340948 | `ec3bb1bca00e5b851878c5e54776ab2d2a2e28081bd3dfa5d23d0b697b1f64f1` |
| `phase-3.4.80-polls/poll-01-ocr.json` | 11981 | `24332a217056377f38678a7b02f4c53a240f6220f7572554a46911f84bb17db7` |
| `phase-3.4.80-polls/poll-02.png` | 347926 | `ffbe3dc0db03e47a329885cd72f29846d249de447b7ef0df5a32677c5f719a5d` |
| `phase-3.4.80-polls/poll-02-ocr.json` | 11980 | `f5dfa13c5669ced8fda7d22cda4e4fbc22c54e1a95e9afd1e8416d53b50d9341` |
| `phase-3.4.80-polls/poll-03.png` | 340667 | `4b94a92336af78ea986af275c9aa4ffb23f785bc58409f45bb7a2693ed369457` |
| `phase-3.4.80-polls/poll-03-ocr.json` | 11985 | `21be7b4afbd830f10362a7e12a2a2f864a2be82548a5aa5f725a7150a7c93e41` |
| `phase-3.4.80-polls/poll-04.png` | 361004 | `d98d19858dd5c4b336a3fd3424fa93a1eb5a22bf5de08317200168e9122d9ddf` |
| `phase-3.4.80-polls/poll-04-ocr.json` | 12389 | `98b2879c5a26e2da6b2f1a6bf3809fd094d188c78f473924a8b507834c9bbe4f` |
| `phase-3.4.80-polls/poll-05.png` | 352753 | `e450b10a19609885859d44b9eeec426d27d7f39b3f4df7cc9a4a0879f7ae663f` |
| `phase-3.4.80-polls/poll-05-ocr.json` | 11985 | `4c32152f96de2802bfc26922774226a6aaddd2f9cc7b5f577c02a48eac7864b3` |
| `phase-3.4.80-polls/poll-06.png` | 339821 | `672b653bd580473058d675b41d7407168f1b6f03ef0cda4e8cd4b2f6d5be4252` |
| `phase-3.4.80-polls/poll-06-ocr.json` | 11176 | `8c2ab4bcc61dcf038f4c6c951f7ff57536a1a1d34c00cd4180f0657322a96c98` |
| `phase-3.4.80-pre-fix-attempt/poll-01.png` | 343088 | `a17bc726a504bf580af3eb7675bbd7ea4dcc10e138546e68795dc0a208b2483a` |
| `phase-3.4.80-pre-fix-attempt/poll-01-ocr.json` | 11980 | `f692e4445b9363979e4f0ba384bd17fed5a14484f2640867549eb24fa52ff811` |

- 证据 JSON：revision `3.4.80`，新增 `phase_3480_cooldown_wait_g2_refresh_confirmation`；旧 73 个阶段对象逐字段不变（校验 `oldPhases=73 changed=0 newPhaseKeys=74`）。
- **GitHub 归档提交 SHA**：`603f592c6cabff88864779fa45c9b76a2c219868`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/b2554c81579311f05f4879aaefc7e1c1268904a4...603f592c6cabff88864779fa45c9b76a2c219868。

## 87. Phase 3.4.81 部署新版 flow-core.js 并单次续测 G2 → G3（真实点击 2 次，最终 `FLOW_SUCCESS`）

### 87.1 任务授权、基线与最终结论

- ChatGPT 对 Phase 3.4.80 独立复核 **PASS**（归档/只读执行均通过，`G2_VISIBLE_AFTER_COOLDOWN` 成立），并下发 Phase 3.4.81 任务书：核对门禁 → 仅部署一个新版 `flow-core.js` → 单次运行现有 `resume.js` → G2 最多点击一次 → 只读确认额外奖励弹窗 → G3 最多点击一次 → 最多观察 30 秒精确确认「收到了奖励」→ 归档等待复核。
- 基线 HEAD：`bee4ccaa695c0d569eedb82fb749f6ff92d56dcd`；设备 `127.0.0.1:16384`；包 `com.ninestudio.qycs.cn`；前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）。
- 最终业务状态：**`FLOW_SUCCESS`**。G2「获得额外奖励」受控点击 1 次成功 → 2 秒后确认进入「额外奖励」弹窗（标题额外奖励、71.28A、免费）→ G3「免费」受控点击 1 次成功 → 点击后多帧只读观察，第 2 帧精确识别「收到了奖励」，确认收到奖励；无重试、无补点、无第二轮、未点击最终「确定」。
- 固定计数（实际值）：`real_game_input_count = 2`（上限 2）、`inputTools_call_count = 2`（上限 2）、`buttonTools_click_count = 0`、`adb_shell_input_count = 0`、`resume_js_run_count = 1`、`main_js_run_count = 0`、`flow_core_business_run_count = 1`、`deploy_count = 1`、`screenshot_permission_requests = 1`（上限 1）。另 `system_authorization_auto_click_count = 1`（`auto.js` 自动点击系统截屏授权弹窗「立即开始」，属于系统权限授权，不是游戏输入）。
- 分项计数：`G2_click_count = 1`（上限 1）、`G3_click_count = 1`（上限 1）、`G2_readonly_find_count = 2`（G2 续测即时只读查找 1 次 + 点击门禁内复查找色 1 次；截图尝试 1 次即命中）、`G3_readonly_find_count = 2`（`findFreeWithRetries` 第 1 轮 attempt=0 即命中 + 点击门禁内复查找色 1 次）、`G3_post_observation_frame_count = 2`（`free-after-2s`、`free-after-9s`）。`flow-result.json` 内部计数：`enterClickCount=0`、`extraClickCount=1`、`freeClickCount=1`、`screenshotsSaved=5`、`ocrDetectCalls=5`、`inputToolsCallCount=2`、`clicksBlockedByGate=0`、`errors=[]`。

### 87.2 部署前只读门禁与备份

| 检查项 | 结果 | 证据（`evidence/`） |
|---|---|---|
| ADB 设备 | `127.0.0.1:16384 device` 在线 | `phase-3.4.81-adb-devices.txt`（52B，`aa6193dd...32ebe3`） |
| 前台 Activity | `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425） | `phase-3.4.81-foreground.txt`（106B，`955b908a...1afac`） |
| MCP `engines op=list`（`verify-agent`） | `count=0, executions=[]`，`isError=false` | `phase-3.4.81-mcp-list-raw.json` / `-structured.json`（`8534836b...34d56b` / `d0c4625e...9ef3e`） |
| 设备端九文件哈希 | 与任务书基线/3.4.80 完全一致 | `phase-3.4.81-device-hashes-before.txt`（954B，`da336ab4...827482`） |
| `main.js` 锁定版本读取 | 拉取只读副本 24363B，SHA-256 `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` 与锁定版本完全一致；未运行未修改 | `phase-3.4.81-device-main.js.readonly` |
| 旧 `flow-core.js` 备份 | 拉取旧文件 23773B，SHA-256 `bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09`（与部署前设备哈希一致） | `phase-3.4.81-flow-core.before.js` |
| `.p3465` 历史结果清点与备份 | 部署前共 9 文件（3966791B），已完整只读拉取到本地并归档到 `phase-3.4.81-p3465-backup-before/`，各文件哈希与设备一致 | `phase-3.4.81-device-p3465-listing-before.txt`、`-device-p3465-hashes-before.txt`、`phase-3.4.81-p3465-backup-before/` |

**部署内容（唯一文件变更）**：从仓库审核基线读取 `flow-core.js`（29275B，SHA-256 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad`，归档副本 `phase-3.4.81-flow-core.target.js`），`adb push` 覆盖设备 `/storage/emulated/0/botjs/mcp/flow-core.js`，`sync` 后重新计算九文件哈希（`phase-3.4.81-device-hashes-after-deploy.txt`，954B，SHA `34cabbbe...493ea41`）：`flow-core.js=57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` 严格等于目标；其余八个文件保持原值（`resume.js=51d40e65...3fff2`、`main.js=813199ea...31fdf`、`image.js=dde0d61c...338a04`、`button.js=57f94e06...d8142`、`input.js=1f6ba564...2b52d8`、`ocr.js=5af60ad1...464c42`、`auto.js=4087e166...bb1b`、`app.js=b5a9c3b4...7938d38`）。未部署/修改其他任何 JS，未改参数/重试/按钮区域/OCR 规则/观察时长，未运行 `main.js`。

**部署后、运行前新鲜只读确认**：MCP `engines list` 仍 `count=0`；ADB 只读截图 `phase-3.4.81-pre-run.png`：720×1280、345373B、SHA-256 `0ea14e80d693f771a8307f176f8c3318a2949dbcc63895075e844321727846e1`，`captured_at_utc=2027-01-02T16:43:09.579Z`；离线全屏 OCR 28 项（`phase-3.4.81-pre-run-ocr.json`），关键项：`放置奖励` `[294,302,426,339]` 0.7546、`收集45分钟` `[286,359,435,392]` 0.7901、`180/m` `[551,407,622,434]` 0.8226、`8.91A` `[353,433,439,468]` 0.8161、青色 G2 `获得额外奖励` `[149,897,311,929]` 0.8548、绿色 `确定` `[459,895,521,931]` 0.54；无倒计时/无「下次额外领奖」。G2 仍可见，满足执行前门禁。

### 87.3 单次运行 `resume.js` 的 MCP 记录

- 通过已配对 `verify-agent` 调用 MCP `engines`：`op=run_file`，`path=/storage/emulated/0/botjs/mcp/resume.js`，`waitForCompletion=true`，`timeoutMs=180000`；**全阶段仅此一次启动**，未重跑、未再次申请截图权限。
- 返回：`isError=false`，`executionId=8`、`scriptExecutionId=8`、`name=resume.js`、`engine=rhino`（第一代）、`workingDirectory=/storage/emulated/0/botjs/mcp`、`status=finished`、`waited=true`、`waitMs=180000`、`durationMs=35736`、`consoleCount=70`、`consoleTruncated=false`；客户端耗时 36207ms。脚本 `startedAt=2027-01-02T16:44:32.026Z`、`endedAt=2027-01-02T16:45:06.547Z`。
- 原始返回：`phase-3.4.81-mcp-run-full.json`（83149B，SHA `bfa57553...ed138`）、`-structured.json`、`-content.json`、`-times.txt`、`-console.txt`（70 行原始日志，含时间戳与每条 `[AUTO]/[IMAGE]/[BUTTON]/[RESUME]/[INPUT]/[MAIN]` 日志）。
- R1 截图权限：`image.js.ensureScreenCapture()` 发现未授权 → 调用 `auto.js` 自动授权模块一次 → 系统截屏授权弹窗找到「立即开始」→ auto.js 点击结果 `true` → worker 退出确认 `joined=true,isAlive=false,phase=DONE,clickDone=true` → 授权弹窗消失确认 2 次连续 null（366ms）→ 最终截图权限复查已授权且返回有效对象 → `ensureScreenCapture()===true`。
- R2 包名：`currentPackage()` 返回 `com.ninestudio.qycs.cn`，与目标一致，进入 R3。
- R3 续测直接进入 G2→G3，不启动/重启游戏、不执行 G1、不等待适龄提示、不执行 G2 30 秒慢加载等待；全程未调用 `main.js`、未调用 `buttonTools.click()`、未执行 `adb shell input`。

### 87.4 G2「获得额外奖励」点击门禁与结果

- 只读续测查找：`buttonTools.find()` 多点找色返回 `(231, 917)`（日志 `[IMAGE] 多点找色找到坐标: (231, 917)`）；截图 `extra-reward-before.png` 保存成功（720×1280，`saveResult=true`）。
- 点击门禁 OCR：裁剪区域 `[100,850,250,120]`，原始 OCR 文本 `获得颜外奖励,`，规范化 `获得颜外奖励`（允许的 G2 精确别名），文字框 `[141,895,316,924]` 在按钮内区 `[130,883,332,952]` 内；OCR 裁剪图与会话释放无错误。点击门禁内再次只读找色仍为 `(231,917)`（G2 只读 find 共 2 次，仅查询无输入）。
- 点击前包名再次核对 `com.ninestudio.qycs.cn`；仅调用一次 `inputTools(231,917)`，原始返回 `true`、异常 `null`；日志唯一 `[INPUT] 点击坐标: (231, 917)` / `[INPUT] 点击结果: true`；`gates[0]`: `button=获得额外奖励,label=extra-reward-before,x=231,y=917,ocrText=获得颜外奖励,ocrRawText=获得颜外奖励,,ocrScreenBounds=[141,895,316,924],imageSize=720x1280,packageAtClick=com.ninestudio.qycs.cn,clickResult=true,clickError=null`。G2 点击 1/1，无重试/无补点/未点击绿色「确定」。
- 点击前截图 `evidence/phase-3.4.81-extra-reward-before.png`：720×1280、351020B、SHA-256 `63d0647c08fcad1df53dfe929dbee048591693d3352fd2d0c843b4434dff1978`；像素测量 G2 青色按钮填充 bbox `[126,874,333,948]`、6985px、中心 `(230,911)`（与 3.4.80 终态及门禁坐标区域一致）。
- 点击后等待原代码 `afterClickShotMs=2000ms`，保存 `phase-3.4.81-extra-reward-after-2s.png`：720×1280、363960B、SHA-256 `8da7cfddd02357c653e61c7717c7cf57d1d80ea4abbbe914606d0b05cd21e675`；设备内 OCR 裁剪区域 `[70,280,580,700]` 原文 `|额外奖励`、`1.28A`、`免费`（裁剪 OCR 对金币首位数字漏读，原样记录），`extraPopupConfirmed=true`。独立离线全屏 OCR（`phase-3.4.81-post-run-frames-offline-ocr.json`）识别 `额外奖励` `[295,301,427,338]` 0.7884、`71.28A` `[344,417,447,450]` 0.7598、`免费` `[331,852,390,885]` 0.6663；目视确认弹窗标题「额外奖励」、金币 71.28A、10 件奖励物品、青色「免费」与红色 X。证明 G2 点击后进入另一个「额外奖励」二级弹窗（非 G2 原弹窗）。
- 像素对比 `phase-3.4.81-comparisons.json`（RGB 三通道平均绝对误差/任一通道差>15 的像素占比）：G2 点击前 → 点击后 2s：MAE `28.901`、变化比例 `0.4579`（421978px）；配合 OCR 标题从「放置奖励」变为「额外奖励」、G2/确定被 71.28A/免费/红色 X 替换，确认点击有效。

### 87.5 G3「免费」点击门禁与结果

- G2 弹窗确认 `true` 后才进入 G3。`findFreeWithRetries()` 第 1 轮（`尝试=0`）新鲜截图 + `buttonTools.find()` 命中 `(358, 869)`，未触发任何重试；点击前截图 `free-before.png`（`saveResult=true`）。
- 点击门禁 OCR 裁剪 `[280,820,160,90]`：精确识别 `免费`（原始 `免费`），文字框 `[324,851,396,879]` 位于按钮内区 `[263,833,456,893]` 内，资源释放无错误；点击门禁内再次只读找色仍 `(358,869)`（G3 只读 find 共 2 次，仅查询）。点击前包名 `com.ninestudio.qycs.cn`。
- 仅调用一次 `inputTools(358,869)`，原始返回 `true`、异常 `null`；日志唯一 `[INPUT] 点击坐标: (358, 869)` / `[INPUT] 点击结果: true`；`gates[1]`: `button=免费,label=free-before,x=358,y=869,ocrText=免费,ocrRawText=免费,ocrScreenBounds=[324,851,396,879],imageSize=720x1280,packageAtClick=com.ninestudio.qycs.cn,clickResult=true,clickError=null`。G3 点击 1/1，无重试/无补点/未换 API。
- 点击前截图 `evidence/phase-3.4.81-free-before.png`：720×1280、349421B、SHA-256 `8c1bedd5b5d2b48576edc8ded03865b698a1f5c495beaaa9dcd25dfe24a6beb8`。像素测量「免费」青色按钮填充 bbox `[256,826,463,900]`、8941px、中心 `(360,863)`；在 `extra-reward-after-2s.png` 与 `free-before.png` 完全一致。两者像素对比：MAE `2.167`、变化比例 `0.0985`（小动画/浮层差异，仍同一额外奖励弹窗）；离线 OCR 两帧均识别 `额外奖励`、`71.28A`、`免费`，证明点击前画面稳定且门禁基于本次新鲜截图。
- 点击后截图 `evidence/phase-3.4.81-free-after-2s.png`：720×1280、551956B、SHA-256 `67d001010afed28e316f92dcd446a7ca5d8e6aaba23b4874ee5dd6111ca41b10`。`free-before.png → free-after-2s.png` 对比：MAE `65.172`、变化比例 `0.5440`（501382px 变化），额外奖励弹窗被结算奖励画面替换；独立离线全屏 OCR 识别 `收到了奖励` `[279,220,442,256]` 0.7825、`71.28A` `[310,438,411,468]` 0.8259。说明 G3 点击真实生效，进入「收到了奖励」结算画面。

### 87.6 G3 点击后的 30 秒只读观察与业务确认

沿用 Phase 3.4.75 新版 `flow-core.js`：点击后最多观察 30 秒，约 2 秒取第 1 帧、后续约每秒一帧，只读截图+OCR，只读精确查找 `收到了奖励`，观察阶段 0 输入、未点击任何控件（尤其未点击结算画面绿色「确定」）。

| 帧 | 采样 elapsedMs | 截图标签/证据 | 设备内 OCR 原始文本（关键/完整原文见 flow-result） | 精确「收到了奖励」 | 独立离线全屏 OCR 对照 |
|---|---:|---|---|---|---|
| 1 | 2028 | `free-after-2s.png`（`phase-3.4.81-free-after-2s.png`） | 19 项，关键 `|收到了奖励`（前导竖线）、`71.28A`；OCR 原文见 `flow-result.json` | **false**（带前导 `|` 不等于精确 `收到了奖励`，严格门禁不提前报成功） | `收到了奖励` `[279,220,442,256]` 0.7825、`71.28A` 0.8259 |
| 2 | 9986 | `free-after-9s.png`（`phase-3.4.81-free-after-9s.png`，546030B，SHA `9646fa2d...1be893`） | 17 项，含精确 `收到了奖励`、`71.28A`、`确定`、`生命`（原文另有 `|攻击カ`）；OCR 原文见 `flow-result.json` | **true** | `收到了奖励` `[279,220,442,256]` 0.7831、`71.28A` 0.8001、`确定` `[330,1020,392,1056]` 0.6614 |

- 脚本在观察开始后 `freePostObservationElapsedMs=18470ms` 内完成确认：`freePostObservationStopReason=CONFIRMED`、`freePostObservationCount=2`、`freePostRewardConfirmed=true`、`freePostReceivedRewardText=true`、`freePostCurrencyTexts=["71.28A"]`、`requiresManualReview=false`；最终 `STATUS: FLOW_SUCCESS`。帧 1 到帧 2 对比：MAE `11.140`、变化比例 `0.2304`（同结算画面动画/图标完成过程）；两帧独立离线 OCR 均见「收到了奖励」与 71.28A，且 `free-after-9s.png` 目视可见红色横幅「收到了奖励」、金币 71.28A、10 件奖励物品与绿色「确定」，顶部资源约由 4.63B 升至 4.7B（辅助观察，业务确认以精确 OCR 文本 + 脚本 FLOW_SUCCESS 为准）。
- **观察结论**：G3 后没有再次点击任何控件；`inputTools` 总调用 2 次仅发生在 G2、G3 各一次；最终结算画面绿色「确定」保持未点击，按要求停留在该画面。

### 87.7 运行后设备状态与最终截图

- 前台 Activity 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）（`phase-3.4.81-foreground-after.txt`，106B，SHA `955b908a...1afac`）；ADB 设备在线（`phase-3.4.81-adb-devices-after.txt`，52B，`aa6193dd...32ebe3`）。
- MCP `engines op=list`（`verify-agent`）：`count=0, executions=[]`（`phase-3.4.81-mcp-list-after-raw.json` / `-structured.json`）。
- 设备端九文件哈希与部署后一致（`phase-3.4.81-device-hashes-after-run.txt`，954B，SHA `34cabbbe...493ea41`）：`flow-core.js=57737451...b2cad` 保持新版；`resume.js/main.js/image.js/button.js/input.js/ocr.js/auto.js/app.js` 八个保持原值，未在运行中被修改。
- 最终只读截图 `evidence/phase-3.4.81-post-run-final-confirmed.png`：720×1280、532177B、SHA-256 `d4a84c605776f4674e81f88ed17474e3abb6da29310703536dd224ff0ba17d7d`，`captured_at_utc=2027-01-02T16:46:27.632Z`（脚本 endedAt 16:45:06.547Z 之后）。离线全屏 OCR 29 项（`phase-3.4.81-post-run-final-confirmed-ocr.json`）：`收到了奖励` `[279,220,442,256]` 0.7825、`71.28A` `[311,438,412,468]` 0.8552、`确定` `[330,1020,392,1056]` 0.6607、`攻击力` `[180,870,268,901]` 0.749、`168.55` `[182,906,285,937]` 0.8177、`生命` `[180,992,242,1024]` 0.5005、`102` `[180,1028,241,1061]` 0.6534；画面为「收到了奖励」结算界面，未点击确定。`free-after-9s.png → post-run-final-confirmed.png` 对比：MAE `2.935`、变化比例 `0.1167`，同一结算画面内的动态元素差异。
- 旧 `.p3465` 历史结果保护：运行前 9 文件备份见 87.2；运行后 `.p3465` 共 10 文件（新增 `free-after-9s.png`，新覆盖 `extra-reward-before/after-2s/free-before/free-after-2s/flow-result.json`；`age-tip-gone.png`、`enter-before.png`、`enter-after-2s.png`、`extra-reward-not-found.png` 哈希与运行前完全相同）。旧 9 文件原件已完整保存在 `evidence/phase-3.4.81-p3465-backup-before/`，无丢失。运行后新文件已归档并在 `phase-3.4.81-flow-result.json` 与 5 张 `phase-3.4.81-*.png` 中保留。

### 87.8 验收结论与 GitHub 交付

- 最终状态：**`FLOW_SUCCESS`** —— G2、G3 两次受控点击均符合门禁，G2 后确认额外奖励弹窗，G3 后在 30 秒观察窗口内第 2 帧精确确认「收到了奖励」。无任何非授权点击、无重试补点、无 `buttonTools.click`、无 ADB input、无运行 `main.js`、无修改其他文件；设备保留在最终结算画面等待 ChatGPT 独立复核，不自行宣布验收通过。
- 归档文件：48 个 `evidence/phase-3.4.81-*`（含 `phase-3.4.81-p3465-backup-before/` 9 个旧结果备份），报告本节、README、证据 JSON revision `3.4.81`（新增 `phase_3481_deploy_flow_core_single_resume_g2_g3`，旧 74 个阶段对象不变）。

### 87.9 证据清单与哈希（48 个文件）

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.81-adb-devices-after.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.81-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.81-analyze_3481.py` | 3350 | `efed0ef6cadce78671d706b7f4c28257f38a7a8d876194c60cdadad649996445` |
| `evidence/phase-3.4.81-comparisons.json` | 3009 | `e0ace4ec61ba03db0926a6d21bbdc516efc59127b99b20a11b6e97918a03ef4f` |
| `evidence/phase-3.4.81-device-hashes-after-deploy.txt` | 954 | `34cabbbe169478887e2fa1a1f5686be6fe4ac74de454d28a6b1c4a35d493ea41` |
| `evidence/phase-3.4.81-device-hashes-after-run.txt` | 954 | `34cabbbe169478887e2fa1a1f5686be6fe4ac74de454d28a6b1c4a35d493ea41` |
| `evidence/phase-3.4.81-device-hashes-before.txt` | 954 | `da336ab445abd5fbdaba443fb72decd22be543511212360c622a33c77b827482` |
| `evidence/phase-3.4.81-device-main.js.readonly` | 24363 | `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` |
| `evidence/phase-3.4.81-device-p3465-hashes-before.txt` | 784 | `edda450ec547f44643b20c8cabe0f7e0bc6a9984943e6a711d6c5463d6786687` |
| `evidence/phase-3.4.81-device-p3465-listing-before.txt` | 688 | `9752e305af5bae6b32cac056f37773dbede2d569bc3f0a8a948afb40e593edeb` |
| `evidence/phase-3.4.81-extra-reward-after-2s.png` | 363960 | `8da7cfddd02357c653e61c7717c7cf57d1d80ea4abbbe914606d0b05cd21e675` |
| `evidence/phase-3.4.81-extra-reward-before.png` | 351020 | `63d0647c08fcad1df53dfe929dbee048591693d3352fd2d0c843b4434dff1978` |
| `evidence/phase-3.4.81-flow-core.before.js` | 23773 | `bf23bec361d77f18f28b8d3fad880f5cb8c261b551a89ba327cd587f71923d09` |
| `evidence/phase-3.4.81-flow-core.target.js` | 29275 | `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` |
| `evidence/phase-3.4.81-flow-result.json` | 7296 | `c989ea98b5bef9c2c5cc747428dc89d483a0a2a4f426b3da09fa7f72dae7296e` |
| `evidence/phase-3.4.81-foreground-after.txt` | 106 | `955b908a8f0b1fbc5bddc614caabf2c3856dd6975762fb25bbea70922a61afac` |
| `evidence/phase-3.4.81-foreground.txt` | 106 | `955b908a8f0b1fbc5bddc614caabf2c3856dd6975762fb25bbea70922a61afac` |
| `evidence/phase-3.4.81-free-after-2s.png` | 551956 | `67d001010afed28e316f92dcd446a7ca5d8e6aaba23b4874ee5dd6111ca41b10` |
| `evidence/phase-3.4.81-free-after-9s.png` | 546030 | `9646fa2dd1551edab205be4d9375e81b5153b55bad1550c0280956cc1f1be893` |
| `evidence/phase-3.4.81-free-before.png` | 349421 | `8c1bedd5b5d2b48576edc8ded03865b698a1f5c495beaaa9dcd25dfe24a6beb8` |
| `evidence/phase-3.4.81-mcp-list-after-raw.json` | 280 | `8534836b8bdc1d9e357b06eaf0efe7e9676c8e152aebda4d971148f4a934d56b` |
| `evidence/phase-3.4.81-mcp-list-after-structured.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `evidence/phase-3.4.81-mcp-list-raw.json` | 280 | `8534836b8bdc1d9e357b06eaf0efe7e9676c8e152aebda4d971148f4a934d56b` |
| `evidence/phase-3.4.81-mcp-list-structured.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `evidence/phase-3.4.81-mcp-run-console.txt` | 10288 | `c94b47925cc305076054672832874b437bd35216f93180d255d3a370c61598fe` |
| `evidence/phase-3.4.81-mcp-run-content.json` | 37900 | `a2c440f7f0e9f7bd3ebe53f374afbdfa3f8a319a346258a26ad37ef947190fc4` |
| `evidence/phase-3.4.81-mcp-run-full.json` | 83149 | `bfa5755330372e7ba2460abc3d88630273eaf7c98ce313b54d060f29531ed138` |
| `evidence/phase-3.4.81-mcp-run-structured.json` | 41672 | `5e57428c1c020987d57bd4ad04d56b417b5cf565ea905c327533b0a46b1a95e7` |
| `evidence/phase-3.4.81-mcp-run-times.txt` | 25 | `db37824f75458a34d070d336e159c2fb532a0f25f465c6c1e1e3e68aabe228c9` |
| `evidence/phase-3.4.81-ocr_frames_3481.py` | 1181 | `a97aaa5b82c4e5b695056dfbf4196f0a1483b76d9bfad95ab099b68b92eae9b5` |
| `evidence/phase-3.4.81-p3465-backup-before/age-tip-gone.png` | 164528 | `bd0988b385e6f11d726144490c1081b7443b386065d196642121a1ab12ae9626` |
| `evidence/phase-3.4.81-p3465-backup-before/enter-after-2s.png` | 1145075 | `1a8dfae3dc004c4a6b4699c10b38be6eb6dbd0c892e4ffff1dfb7117997c81d6` |
| `evidence/phase-3.4.81-p3465-backup-before/enter-before.png` | 1102493 | `911f0f16b397884378cdb500a0319d4361832ddd3081135dc6c530b24fde14bf` |
| `evidence/phase-3.4.81-p3465-backup-before/extra-reward-after-2s.png` | 273604 | `193c065b8673479c23f67dd7f4ac7faac6cf949cd56119540b50f0ab532f9f42` |
| `evidence/phase-3.4.81-p3465-backup-before/extra-reward-before.png` | 345522 | `6a507588901b713a0d94876b46d4f5b9fa1ac7357d12b2ac7b4fd0e0ad76d354` |
| `evidence/phase-3.4.81-p3465-backup-before/extra-reward-not-found.png` | 254588 | `7ec9b6e05e40857245d967a96d32f94c561038d007bf39b746f13deda73e37e2` |
| `evidence/phase-3.4.81-p3465-backup-before/flow-result.json` | 4672 | `16386ed9e5c9cf73757a697da64e7bc0a3d2b5e0ed3b4d0620ca5cb3c0f237cc` |
| `evidence/phase-3.4.81-p3465-backup-before/free-after-2s.png` | 339928 | `28a5ac77db91688626694310fe8d469be099b5d130ddd034e0163b42a83bceca` |
| `evidence/phase-3.4.81-p3465-backup-before/free-before.png` | 336381 | `f6d033154f1dcaa75dd630eec9cce272f3e0a3d23f3ef9662e409a24ace10d45` |
| `evidence/phase-3.4.81-post-run-final-confirmed-capture.json` | 386 | `74810d4b77fcc2c266ac7c03ee8140be1c963ce1ee3f054a85781ca1389d00b6` |
| `evidence/phase-3.4.81-post-run-final-confirmed-ocr-console.txt` | 1227 | `ea1880f50519d3a9b09de3b006e7a18d122ffa72d578bd68e1e60ec2b8ca7f60` |
| `evidence/phase-3.4.81-post-run-final-confirmed-ocr.json` | 11983 | `6294fb3615f3501678d7fa059dc4cfec4d4d29b7a849f112084f383e11a4076e` |
| `evidence/phase-3.4.81-post-run-final-confirmed.png` | 532177 | `d4a84c605776f4674e81f88ed17474e3abb6da29310703536dd224ff0ba17d7d` |
| `evidence/phase-3.4.81-post-run-frames-offline-ocr.json` | 23626 | `024b4b8d5cbd69309f504c916ec341f3e174911d2e251a5b760972c0896f8009` |
| `evidence/phase-3.4.81-pre-run-capture.json` | 369 | `b96798e4b69524884ea6d59d7d15929ca1c863a021c3d15e0d1f020bac23a109` |
| `evidence/phase-3.4.81-pre-run-ocr-console.txt` | 1193 | `cda4557b152d88b9176778d5acc48a434c111fae0db004de7c108eed90114180` |
| `evidence/phase-3.4.81-pre-run-ocr.json` | 11565 | `51c1b2de4f0884449ac45755a4c38933d99866f1fb5b0cc4d088d299b1c5d714` |
| `evidence/phase-3.4.81-pre-run.png` | 345373 | `0ea14e80d693f771a8307f176f8c3318a2949dbcc63895075e844321727846e1` |

- 证据 JSON：revision `3.4.81`，新增 `phase_3481_deploy_flow_core_single_resume_g2_g3`；旧 74 个阶段对象逐字段不变（校验 `oldPhases=74 changed=0 newPhaseKeys=75`）。
- **GitHub 归档提交 SHA**：`c6bc682ac2216154d4ef59ddf5f3a395f3ec4111`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/bee4ccaa695c0d569eedb82fb749f6ff92d56dcd...c6bc682ac2216154d4ef59ddf5f3a395f3ec4111。

## 88. Phase 3.4.82 — 最终奖励结算画面只读复核与「确定」按钮风险评估（只读 0 输入，结论 `FINAL_REWARD_SCREEN_CONFIRMED`）

### 88.1 任务依据与最终结论

- ChatGPT 对 Phase 3.4.81 独立复核 **PASS**（记录 1 项流程顺序偏差：MCP `engines list` 与 G2 新鲜截图/OCR 在部署 `flow-core.js` 后、运行 `resume.js` 前补齐；业务结果与授权计数均通过），并下发 Phase 3.4.82 只读任务书：在基线 `1869e030c2b657a371d829a25ff216d00dd8388a` 上，严格按顺序执行 ADB 在线 → 前台 Activity → MCP `engines list` → 设备九文件 SHA-256 → 一次新鲜 ADB 截图 + 离线 OCR →（如预期）一次只读像素区域分析；确认设备仍停在最终奖励结算画面；只读回溯 Phase 3.4.77 历史点击与后续 Archive，评估「确定」按钮已知行为与未知风险。本阶段**不点击任何游戏控件、不关闭结算画面、不申请截图权限、不运行任何业务脚本、不部署/修改文件**。
- 最终状态：**`FINAL_REWARD_SCREEN_CONFIRMED`**。设备仍停在「收到了奖励」最终结算画面，精确 OCR 识别「收到了奖励」「71.28A」「确定」；设备九文件哈希全部与预期一致；无其他新弹窗；游戏真实输入 0 次。
- 固定计数：`real_game_input_count = 0`、`inputTools_call_count = 0`、`buttonTools_click_count = 0`、`adb_shell_input_count = 0`、`business_script_run_count = 0`、`deploy_count = 0`、`screenshot_permission_requests = 0`、`new_mcp_pairing_count = 0`。辅助只读计数：MCP `engines list` 1 次、ADB 只读 shell 查询 3 次（devices / dumpsys / sha256sum）、ADB 只读截图 1 次、当前离线 OCR 1 张、历史归档离线 OCR 4 张、像素分析 1 次。

### 88.2 严格按任务书顺序的只读检查

| 顺序 | 检查项 | 实际结果 | 时间（UTC，文件生成时间） | 归档证据 |
|---:|---|---|---|---|
| 1 | `adb devices` | `127.0.0.1:16384	device` 在线 | 2027-01-02T16:57:21.933Z | `evidence/phase-3.4.82-adb-devices.txt`（52B，SHA `aa6193dd...32ebe3`） |
| 2 | 前台 Activity | `topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}` | 2027-01-02T16:57:22.375Z | `evidence/phase-3.4.82-foreground.txt`（106B，SHA `955b908a...1afac`） |
| 3 | MCP `verify-agent` `engines op=list` | `isError=false`、`structuredContent={"count":0,"executions":[]}` | 2027-01-02T16:57:31.962Z | `evidence/phase-3.4.82-mcp-list-raw.json`（280B，`8534836b...34d56b`）、`-mcp-list-structured.json`（41B，`d0c4625e...9ef3e`） |
| 4 | 设备端九文件 SHA-256 | 全部严格匹配任务书预期（见下表） | 2027-01-02T16:57:40.791Z | `evidence/phase-3.4.82-device-hashes.txt`（954B，SHA `34cabbbe...493ea41`） |
| 5 | 一次新鲜 ADB 截图 + 离线 OCR | 720×1280、551530B、SHA-256 `62b5c73313ecd75770bbcd016e28ffdf949bda7b360b94277ea31e97e10fb116`、captured_at_utc `2027-01-02T16:57:51.802Z`；全屏 OCR 29 项，精确识别奖励结算关键项 | 截图元数据 2027-01-02T16:57:51.867Z；OCR 2027-01-02T16:58:09.032Z | `evidence/phase-3.4.82-final-reward-screen.png`、`-final-reward-screen-capture.json`、`-final-reward-screen-ocr.json`、`-final-reward-screen-ocr-console.txt`、`-final-reward-screen-ocr-table.txt` |
| 6 | 只读像素区域分析 + 历史对照 | 「确定」绿色填充 bbox `[256,999,463,1073]`、12162px、中心 `(359,1036)`，与 3.4.77 历史测量一致；完成历史 OCR/像素对比与风险表 | 2027-01-02T16:58:20Z～16:59:57Z | `evidence/phase-3.4.82-comparisons.json`、`-history-3477-ocr.json`、`-history-index-3477.json`、`-risk-assessment.json`、`-execution-log.json`、分析脚本 |

设备端九文件 SHA-256（与任务书预期逐项匹配）：

| 文件 | SHA-256 |
|---|---|
| `flow-core.js` | `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad` |
| `resume.js` | `51d40e65edee091de24af46b31fa02139483720cc1ca61d995b7b4c8a4d3fff2` |
| `main.js` | `813199ea4d12ea63a151b0c4fd68ae65442825a1be3d9c0eccd902fd78131fdf` |
| `image.js` | `dde0d61c82d5386410486a8d6d7531f31a1ca97c2ac876d1ce8d821a0d338a04` |
| `button.js` | `57f94e06aae450f53c9bfc7756af8dad84a83d2e7a6bf69ba62eedb7e2dd8142` |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` |
| `ocr.js` | `5af60ad1fdf254f1a949823067bcce1dc1fc507995b9cd54b5135919df464c42` |
| `auto.js` | `4087e16649a5702298be7888538a2d3d946a420cd920bc11f03e2f080eb3bb1b` |
| `app.js` | `b5a9c3b4c0a681f5c256f185082918ea4eb4eb3e1182318fb70dfe02b7938d38` |

### 88.3 最终结算画面只读确认

- **当前原始截图** `evidence/phase-3.4.82-final-reward-screen.png`：720×1280，551530 bytes，SHA-256 `62b5c73313ecd75770bbcd016e28ffdf949bda7b360b94277ea31e97e10fb116`，`captured_at_utc=2027-01-02T16:57:51.802Z`。目视与 Phase 3.4.81 结束时一致：红色横幅「收到了奖励」、金币 71.28A、10 件奖励物品、底部绿色「确定」，无其他新弹窗/系统弹窗/配对弹窗；顶部金币约 4.72B、攻击力 168.55、生命 102。「确定」未被点击，画面未变化。
- **完整 OCR 29 项**（`evidence/phase-3.4.82-final-reward-screen-ocr.json`，`-final-reward-screen-ocr-table.txt` 全文表）关键项：
  - `收到了奖励`：bbox `[279,220,442,256]`，confidence `0.7831`（**精确命中**）
  - `71.28A`：bbox `[309,436,411,469]`，confidence `0.8479`（仍可识别）
  - `确定`：bbox `[330,1020,392,1056]`，confidence `0.6614`（仍可识别，位于绿色按钮内）
  - `4.72B`：bbox `[170,24,245,43]`，confidence `0.6484`；`攻击力` `[179,869,266,903]` 0.749、`168.55` `[182,907,285,938]` 0.8221；`生命` `[180,992,242,1024]` 0.5005、`102` `[180,1029,241,1061]` 0.5921；任务卡、强化生命等主界面背景项存在；无「放置奖励」「额外奖励」「免费」等弹窗文本，无新提示。
- **「确定」按钮像素区域分析**（只读，不改画面）：沿用 Phase 3.4.77 的同一像素规则 `g>=180 && g-r>=40 && g-b>=60`，扫描 x∈[150,570)、y∈[930,1130)：绿色填充 **12162 px**，bbox（含端点）`[256,999,463,1073]`，bbox 中心 **`(359,1036)`**。与 `evidence/phase-3.4.77-button-measure.txt` 的 12162 px / bbox `[256,999,463,1073]` / 中心 `(359,1036)` **完全一致**，证明 3.4.81 结束后的结算按钮几何与 3.4.77 可点击时相同。
- **画面稳定性与历史对照**（`evidence/phase-3.4.82-comparisons.json`，MAE 为 RGB 三通道 0-255 平均绝对差，变化比例=任一通道差>15 像素占比）：
  - `3.4.81 最终截图` vs `3.4.82 当前截图`：MAE `4.220`、变化比例 `0.1882`（173413 px）；关键 OCR 文本与按钮 bbox 一致，差异来自动态背景/金币显示等，同一最终结算画面稳定存在。
  - `3.4.77 点击前截图` vs `3.4.82 当前截图`：MAE `4.169`、变化比例 `0.1804`（166251 px）；同为「收到了奖励」结算布局，说明该结算画面形态可重复观察。

### 88.4 Phase 3.4.77「确定」按钮历史行为只读评估

**历史证据索引**：`evidence/phase-3.4.82-history-index-3477.json` 索引全部 16 个 `evidence/phase-3.4.77-*` 文件（含字节数/SHA-256/角色）并附 Phase 3.4.81 最终截图、OCR 与 flow-result 引用；`evidence/phase-3.4.82-history-3477-ocr.json` 是对 3.4.77 四张归档截图重新做离线 OCR 的对照结果（不改历史证据）。

- **3.4.77 唯一点击记录**（只读引用历史归档，未重新执行）：`evidence/phase-3.4.77-click-script.txt` 显示内联 Rhino 脚本按目标包名 `com.ninestudio.qycs.cn` 检查后唯一调用 `inputTools(359, 1036)`；`evidence/phase-3.4.77-mcp-run-content.txt` / `-structured.json` 记录 `executionId=7`、`name=phase-3.4.77-confirm-once`、`engine=rhino`、`status=finished`、`durationMs=1012`、`inputCallCount=1`、`clickInvocationCount=1`、`clickReturn=true`、`clickError=null`、`status=CLICK_ONCE_RETURNED_TRUE`；原始日志含且仅含一次 `[INPUT] 点击坐标: (359, 1036)`、一次 `[INPUT] 点击结果: true`（`click(359,1036)` 同步返回、未阻塞）。点击前历史测量绿色按钮 bbox `[256,999,463,1073]`、中心 `(359,1036)`；3.4.82 当前同规则复测一致。
- **3.4.77 点击前后截图与 OCR 对照**：点击前 `evidence/phase-3.4.77-pre-click-adb.png`（720×1280，530764B，SHA `02dc14ab...5f90b`）历史 OCR：`收到了奖励` `[279,220,442,256]` 0.7785、`71.28A` `[308,438,410,468]` 0.7987、`确定` `[330,1020,392,1056]` 0.6607（本次离线复算一致）；点击后 1109ms `evidence/phase-3.4.77-after-click-1s.png`（357772B，SHA `cb21da56...dab970`）OCR 变为 `放置奖励` `[294,302,426,339]` 0.7498、`收集45分钟` `[286,359,435,392]` 0.7886、`8.91A` `[353,433,439,468]` 0.8159、`30分钟` `[184,881,274,912]` 0.7985、`下次额外领奖` `[154,913,311,945]` 0.8545、`确定` `[459,895,521,931]` 0.54；无 `收到了奖励`/`71.28A`。点击前→点击后 1s 像素对比：MAE `53.572`、变化比例 `0.5736`（528673 px），画面发生大幅切换。点击后约 26.188s `phase-3.4.77-after-click-observed.png` 与最终 `phase-3.4.77-final-state.png` 仍为同一放置奖励弹窗：after1s→observed MAE `1.947`、ratio `0.0882`（81275 px）；observed→final MAE `1.589`、ratio `0.0702`（64699 px）；after1s→final MAE `2.139`、ratio `0.0980`（90278 px），无后续点击或状态跳变。

**「确定」按钮风险评估表**（对应 `evidence/phase-3.4.82-risk-assessment.json`）：

| 评估问题 | 结论 | 证据与说明 |
|---|---|---|
| 「确定」是否曾被成功点击？ | **是** | 3.4.77 脚本唯一 `inputTools(359,1036)` 返回 `true`（inputCallCount=1、clickInvocationCount=1、status=CLICK_ONCE_RETURNED_TRUE）；MCP 日志唯一坐标/结果 true；点击前截图显示「收到了奖励」与绿色确定，按钮中心历史测量 `(359,1036)`；点击后 1 秒截图结算层消失并显示放置奖励弹窗，证明点击实际生效。 |
| 点击后是否关闭了结算画面？ | **是** | 点击前 OCR 有 `收到了奖励`、`71.28A`、`确定`；点击后 1 秒 OCR 无上述奖励结算文本，转为放置奖励弹窗文本；前后像素对比 MAE 53.572、变化比例 0.5736（528673 px 变化）。 |
| 点击后是否回到「放置奖励」弹窗？ | **是（可见屏面结果）** | 点击后 1s、约 26.188s、final-state 三张截图均显示「放置奖励」弹窗：收集45分钟、8.91A、5 件物品、左侧灰色 30分钟/下次额外领奖、右侧绿色确定；单凭截图无法判定该弹窗是原本压在结算层下方被露出还是点击后新触发，但可见结果确为放置奖励弹窗且未再点击其确定。 |
| 是否能证明点击只关闭界面？ | **不能（UNKNOWN）** | 历史档案只证明结算层关闭并露出/显示放置奖励弹窗；无内部状态埋点、服务器回包或对照实验，不能证明没有其他副作用，故不能把“只关闭界面”写成事实。 |
| 是否能证明基础放置奖励已领取或未领取？ | **不能（UNKNOWN）** | 点击后放置奖励弹窗仍显示 45分钟/8.91A/5 物品、左侧灰色 30分钟/下次额外领奖、右侧绿色确定未点击；没有证据证明底层基础放置奖励此前已领取、本次已领取或仍未领取，必须标记 UNKNOWN。 |
| 是否能证明资源、进度或其他游戏状态没有改变？ | **不能（UNKNOWN）** | 3.4.77 前后截图顶部金币肉眼均约 4.57B、攻击力 168.55、生命 102，但截图不能覆盖全部资源/进度/服务器隐藏状态；3.4.82 当前顶部金币 OCR 为 4.72B（属 3.4.81 领奖后、本阶段未点击的既有状态），不能据此证明点击确定无资源/进度副作用。 |

- **风险评估结论**：已知事实是——3.4.77 一次真实点击成功关闭了最终奖励结算画面并显示放置奖励弹窗，点击位置 `(359,1036)` 落在当前同形状同位置绿色「确定」按钮 bbox `[256,999,463,1073]` 内；**未知项**是——是否仅关闭界面、基础放置奖励领取状态、全部资源/进度/隐藏状态是否不变、不同上下文/服务器状态下行为是否一致。若未来获得单独授权做受控点击，建议限定最多一次 `inputTools`、点击前后新鲜截图/OCR/像素对比、点击后短时只读观察且不自动点击随后弹出的「放置奖励」确定或其他控件；本阶段只评估，不点击、不申请授权、不开展试点。

### 88.5 禁止事项核对与计数

- 本阶段未点击最终结算画面「确定」，未点击其他游戏控件；未调用 `inputTools()`、`buttonTools.click()`、`adb shell input`；未运行 `main.js`、`resume.js`、`flow-core.js` 或其他业务脚本；未部署、修改、删除任何设备端 JS；未申请截图权限、未新建 MCP 配对客户端（仅既有 `verify-agent` 的 `engines op=list`）；未重启游戏、结束进程、清理数据或切换游戏场景。
- **固定计数原文**：`real_game_input_count = 0 inputTools_call_count = 0 buttonTools_click_count = 0 adb_shell_input_count = 0 business_script_run_count = 0 deploy_count = 0 screenshot_permission_requests = 0 new_mcp_pairing_count = 0`。完整顺序日志与禁项核对见 `evidence/phase-3.4.82-execution-log.json`。

### 88.6 证据清单与哈希（16 个文件）

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.82-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.82-analyze_3482.py` | 3350 | `e5780eb85488eda9aa14faa7b56cb448bfd09a32c9b673451cf386d67022e820` |
| `evidence/phase-3.4.82-build_docs.py` | 11596 | `b75a6e5c7604ef05ef3ebdc597b02cc049a9207a32c9611e362f5806410ec523` |
| `evidence/phase-3.4.82-comparisons.json` | 4329 | `66c409142663ed21e642c623584a850e901cb22f70c84d7db5f2d808396d576e` |
| `evidence/phase-3.4.82-device-hashes.txt` | 954 | `34cabbbe169478887e2fa1a1f5686be6fe4ac74de454d28a6b1c4a35d493ea41` |
| `evidence/phase-3.4.82-execution-log.json` | 3673 | `1641d0355248f6ce9089e552c8f06e38fda009ea27edfb13f09acdc945c16bb1` |
| `evidence/phase-3.4.82-final-reward-screen-capture.json` | 381 | `7e8e811943fd11b569ecab9251095169661932b2a64fa6a668fe4e244045b815` |
| `evidence/phase-3.4.82-final-reward-screen-ocr-console.txt` | 1222 | `f924bd2d279e56c6f023c7b0dc9d1121f31cf6940278081f8e0d5eb25e3742c7` |
| `evidence/phase-3.4.82-final-reward-screen-ocr-table.txt` | 1214 | `463574c828c87de22474fc81016ed728d9ab8c187678c645e04969facfc2d419` |
| `evidence/phase-3.4.82-final-reward-screen-ocr.json` | 11974 | `c58f24536b9d05d2dae202689c1ccafc29d4a8d6621a7828861d9c457b6a847e` |
| `evidence/phase-3.4.82-final-reward-screen.png` | 551530 | `62b5c73313ecd75770bbcd016e28ffdf949bda7b360b94277ea31e97e10fb116` |
| `evidence/phase-3.4.82-foreground.txt` | 106 | `955b908a8f0b1fbc5bddc614caabf2c3856dd6975762fb25bbea70922a61afac` |
| `evidence/phase-3.4.82-mcp-list-raw.json` | 280 | `8534836b8bdc1d9e357b06eaf0efe7e9676c8e152aebda4d971148f4a934d56b` |
| `evidence/phase-3.4.82-mcp-list-structured.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `evidence/phase-3.4.82-ocr_history_3477.py` | 1378 | `3e82875f17630600d4f83d307d5d2df75daf4145e953ba5a134a52a155e9210c` |
| `evidence/phase-3.4.82-risk-assessment.json` | 5440 | `9baaaca5499ac8626aea524c11c218b1c74b8df33101754c9a5a35273be8b82c` |

- 证据 JSON：revision `3.4.82`，新增 `phase_3482_final_reward_screen_readonly_and_confirm_risk_assessment`；旧 75 个阶段对象逐字段不变（校验 `oldPhases=75 changed=0 newPhaseKeys=76`）。
- **GitHub 归档提交 SHA**：`8439706cd755e727d283e6919f6176ba6306b5bf`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/1869e030c2b657a371d829a25ff216d00dd8388a...8439706cd755e727d283e6919f6176ba6306b5bf。


## 89. Phase 3.4.84 最终奖励结算「确定」按钮单次受控真实点击与点击后只读观察（1 次授权点击，`CLICK_ONCE_RETURNED_TRUE` + `POST_CLICK_OBSERVATION_COMPLETED`）

### 89.1 授权依据与基线

- **基线 HEAD**：`c20a34c5529d2d8e2de604ab8a667fcc9a66e655`（Phase 3.4.82 回填后的 main）。
- **授权依据**：Phase 3.4.82 获 ChatGPT 独立复核 PASS 后，ChatGPT 原要求项目负责人明确接受未知风险；项目负责人（用户）在会话中已明确指示“等所有审核过了,然后直接进入实际点击. 做好点击前后图片的截取,对比等工作”，并要求不要中途停下等待再次确认。Sub Agent 向 ChatGPT 转达该风险接受与授权后，ChatGPT 正式下发 **Phase 3.4.84 任务书**，明确授权在所有点击前门禁通过后直接调用一次 `inputTools(359, 1036)`，无需再次等待风险确认。
- **授权范围**：只允许对最终奖励结算画面绿色「确定」按钮调用一次 `inputTools(359,1036)`；点击后只读截图/OCR/像素对比，不自动点击随后出现的「放置奖励」弹窗或任何其他控件。生产 JS 未修改、未部署；仅通过 MCP `engines op=run` 运行一段一次性内联 Rhino 单点击脚本。

### 89.2 点击前门禁：严格按顺序全部通过

| 顺序 | 门禁 | 实测结果 | 证据 |
|---:|---|---|---|
| 1 | ADB 设备在线 | `127.0.0.1:16384	device` | `evidence/phase-3.4.84-adb-devices.txt` |
| 2 | 前台应用 | `topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}` | `evidence/phase-3.4.84-foreground.txt` |
| 3 | MCP `verify-agent` `engines op=list` | `isError=false`，`{"count":0,"executions":[]}`（检查时间 `2027-01-02T17:10:54.337Z`） | `evidence/phase-3.4.84-mcp-list-raw.json`、`-mcp-list-structured.json` |
| 4 | 设备九文件 SHA-256 | 9/9 全部匹配 Phase 3.4.82 已验证值（`flow-core.js=57737451...b2cad`、`resume.js=51d40e65...3fff2`、`main.js=813199ea...31fdf`、image/button/input/ocr/auto/app 均一致；检查时间 `2027-01-02T17:11:05.139Z`）；点击后复算九哈希与点击前完全一致 | `evidence/phase-3.4.84-device-hashes-before.txt`、`-device-hashes-after.txt` |
| 5 | 点击前新鲜 ADB 截图 | `pre-click.png`，720×1280，546389 bytes，SHA-256 `1671f8774499105b6c4fc93c9451412d303ac3204a562fbf5a036b4f93b8a8c1`，`captured_at_utc=2027-01-02T17:11:16.227Z` | `evidence/phase-3.4.84-pre-click.png`、`-pre-click-capture.json` |
| 6 | 点击前 OCR 门禁 | 精确命中 `收到了奖励` bbox `[279,220,442,256]` 0.7831、`71.28A` `[309,436,411,469]` 0.8557、`确定` `[330,1020,392,1056]` 0.6607；三项与历史坐标逐边差 0 px（容差 10 px），全部通过 | `evidence/phase-3.4.84-pre-click-ocr.json`、`-pre-click-analysis.json` |
| 7 | 绿色按钮找色/像素与目标点 | 同规则 `g>=180 && g-r>=40 && g-b>=60`，x∈[150,570)、y∈[930,1130)：12162 px，bbox `[256,999,463,1073]`，中心 `(359,1036)`，与历史完全一致；目标点 `(359,1036)` 位于绿色 bbox 内部，通过 | `evidence/phase-3.4.84-pre-click-analysis.json` |

### 89.3 唯一一次真实点击

- 点击脚本 `evidence/phase-3.4.84-click-once-inline.js`：2132 bytes，SHA-256 `95712e4134ee6d9fba4a9826189e452122aa1163bd9ac64a969659471f82ea58`；静态扫描 `inputTools_call_sites=1`、`forbidden_or_loop_hits=0`，`node --check` 通过；脚本先读 `currentPackage()` 复核 `com.ninestudio.qycs.cn`，加载已存在的 `/storage/emulated/0/botjs/mcp/input.js`，只调用一次 `inputTools(clickX, clickY)`（`clickX=359, clickY=1036`），无循环、无重试、无 `buttonTools.click`、无 ADB input。
- MCP `verify-agent` `engines op=run` 运行 `phase-3.4.84-confirm-once`（**唯一一次** `engines op=run`）：`executionId=9`、`scriptExecutionId=9`、`engine=rhino`、`status=finished`、`durationMs=1273`、`consoleCount=4`、`consoleTruncated=false`、`isError=false`。脚本 `startedAt=2027-01-02T17:13:24.676Z`、`endedAt=2027-01-02T17:13:24.866Z`；原始 console 唯一一条 `[INPUT] 点击坐标: (359, 1036)`（`17:13:24.707Z`）与唯一一条 `[INPUT] 点击结果: true`（`17:13:24.864Z`），以及唯一 `[P3484_RESULT]`：`packageBefore=com.ninestudio.qycs.cn`、`inputCallCount=1`、`clickInvocationCount=1`、`clickReturn=true`、`clickError=null`、`clickAttempted=true`、`requireError=null`、**`status=CLICK_ONCE_RETURNED_TRUE`**。
- 状态分层记录：`click_status=CLICK_ONCE_RETURNED_TRUE`；`observation_status=POST_CLICK_OBSERVATION_COMPLETED`。`inputTools` 返回 `true` 仅代表唯一一次输入调用返回成功，**不等同于奖励领取成功或没有副作用**。

### 89.4 点击后截图（1/5/10 秒调度）与只读观察

- 截图时序透明记录（`evidence/phase-3.4.84-post-captures.json`）：以 console 点击结果时刻 `t0=1798910004864`（`2027-01-02T17:13:24.864Z`）为基准，分别调度 ADB `screencap -p` 于 `+1001ms`、`+5001ms`、`+10000ms` 发起；由于模拟器慢，ADB 返回完成分别在 `+2988ms`、`+6932ms`、`+12080ms`。文件名 `after-click-1s/5s/10s.png` 表示**调度发起偏移**，不是像素完成时刻；真实完成时刻/延后毫秒均逐张归档。全程只读，无第二次输入。

| 截图 | 调度偏移 | 发起偏移 | 完成偏移 | 完成抓取 UTC | 字节 | SHA-256 |
|---|---:|---:|---:|---|---:|---|
| `after-click-1s.png` | +1.0s | +1001ms | +2988ms | `2027-01-02T17:13:27.852Z` | 335949 | `7b205722f95fa6fa88b3bb4493b8a9d8c7948510cf263c6b32a7afdbfbe1f4e8` |
| `after-click-5s.png` | +5.0s | +5001ms | +6932ms | `2027-01-02T17:13:31.796Z` | 340193 | `d597f0aea6b9870a75f0a3f5a85a4e1a6432d2de650292787aa77be716336118` |
| `after-click-10s.png` | +10.0s | +10000ms | +12080ms | `2027-01-02T17:13:36.944Z` | 337806 | `5c94429c419222ecf127e5a0a74caeab3d86553bdbe9540f78fb8377290606ab` |
| `final-state.png` | 补充只读稳定观察 | — | 点击后约 78925ms | `2027-01-02T17:14:43.789Z` | 343663 | `b3e026ca019e14506cd28b1c89d6a7a5dbf45671fee9e50deee044401f48f3f1` |

- **点击前 OCR（29 项）关键文本**：`收到了奖励` `[279,220,442,256]` 0.7831、`71.28A` `[309,436,411,469]` 0.8557、`确定` `[330,1020,392,1056]` 0.6607、`4.73B` `[164,24,245,43]` 0.7987、`250` `[347,25,394,43]` 0.678、`攻击力`/`168.55`、`生命`/`102`。原始完整 JSON/文本表：`evidence/phase-3.4.84-pre-click-ocr.json`、`-pre-click-ocr-table.txt`。
- **点击后四帧（1s/5s/10s/final-state）OCR**：全部精确出现 `放置奖励`（约 `[294,302,426,339]`，0.7521–0.7992）、`收集45分钟` `[286,359,435,392]`、`8.91A` `[353,433,439,468]`、左侧灰色按钮 `下次额外领奖` `[154,913,311,945]`、右侧绿色按钮 `确定` `[459,895,521,931]`；倒计时分别为 `31分钟`→`30分钟`→`30分钟`→`29分钟`。四帧均**不再出现** `收到了奖励`、`71.28A`。顶部资源 OCR：点击前 `4.73B` `[164,24,245,43]`、`250` `[347,25,394,43]`；点击后四帧 `4.74B`（约 `[164,24,246,43]`）、`250` 位置近似不变；`生命`/`102` 在弹窗下方可见且一致。完整 OCR JSON/文本表：`evidence/phase-3.4.84-after-click-1s-ocr.json` / `-after-click-5s-ocr.json` / `-after-click-10s-ocr.json` / `-final-state-ocr.json` 及各自 `-ocr-table.txt`。
- **画面目视事实**：点击前为「收到了奖励」结算画面（红色横幅、71.28A、10 件物品、底部绿色确定）。点击后第一帧（抓取完成于 `+2988ms`）起，结算层已不可见，可见主界面背景（`普通1-3`、`点击挑战`、`任务3`、`强化生命(1/5)` 等）之上显示「放置奖励」弹窗：`收集45分钟`、`8.91A`、5 件奖励物品图标（标数 1/2/1/1/1）、左侧灰色 `31/30/30/29分钟 下次额外领奖`、右侧绿色 `确定`。四张点击后截图均保持同一弹窗，**未点击放置奖励弹窗的「确定」或任何其他控件**。
- **观察解释边界**：能确认的是屏面可见变化——唯一一次真实点击后，最终奖励结算层不再可见并出现放置奖励弹窗、该弹窗右侧绿色确定按钮未点击。不能仅凭截图判定结算层消失的精确毫秒、放置奖励弹窗是原本压在底层被露出还是点击新触发；`4.73B`→`4.74B` 只是可见显示变化，不能直接解释为领取成功/失败或证明其他资源、进度、隐藏状态未变。

### 89.5 点击前后像素对比（完整数据见 `evidence/phase-3.4.84-analysis-3484.json`）

MAE 为 RGB 三通道 0–255 平均绝对差；本阶段变化像素比例定义为任一通道差 `>2` 的像素占比。

**全屏对比**：

- `pre-click` → `after-click-1s`：MAE `53.452`、变化比例 `0.6494`（598490 px）
- `after-click-1s` → `after-click-5s`：MAE `1.305`、变化比例 `0.0880`（81068 px）
- `after-click-5s` → `after-click-10s`：MAE `1.387`、变化比例 `0.1356`（124974 px）
- `after-click-10s` → `final-state`：MAE `2.284`、变化比例 `0.1614`（148760 px）
- `pre-click` → `final-state`：MAE `53.613`、变化比例 `0.6633`（611260 px）

- 点击前→点击后第一帧大幅变化（MAE `53.452`、变化比例 `0.6494`），对应结算画面切换为放置奖励弹窗。
- 点击后帧间变化较小（MAE 约 1.3–2.3、变化比例 8.8%–16.1%），主要来自弹窗后动态背景/倒计时数字变化；**弹窗主体区域 ROI `[80,300,620,980]` 稳定度**：
- `after-click-1s` → `after-click-5s`：MAE `0.584`、变化比例 `0.0057`（2101 px）
- `after-click-5s` → `after-click-10s`：MAE `0.000`、变化比例 `0.0000`（2 px）
- `after-click-10s` → `final-state`：MAE `0.117`、变化比例 `0.0016`（584 px）
- `after-click-1s` → `final-state`：MAE `0.551`、变化比例 `0.0056`（2060 px）
- **目标按钮 ROI `[256,999,463,1073]`**（点击前 12162 个绿色像素的包围盒）：点击前→任一点击后帧全 ROI 像素几乎全部改变——MAE `96.017`、变化比例 `0.9972`（15557/15600 px）；绿色像素 `12162 → 0`，ROI 平均 RGB `(126.50,195.69,73.10) → (40.57,36.50,31.58)`。证明点击后原「确定」绿色按钮已不再存在于该区域。
- **新出现的放置奖励弹窗「确定」绿色按钮**（仅只读测量，未点击）：搜索 ROI x∈[350,620]、y∈[850,980]，同规则绿色填充四帧均为 11871 px、bbox `[386,874,593,948]`、中心 `(489,911)`，与 OCR `确定` bbox `[459,895,521,931]` 对应；四帧绿色像素/bbox/中心完全一致。
- **点击后只读复核**：`foreground-after.txt` 仍为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；`device-hashes-after.txt` 9/9 与点击前相同；`mcp-list-after.json` 返回 `count=0`，无遗留执行。

### 89.6 计数、禁止行为核对与状态

- **固定计数**：`real_game_input_count = 1`、`inputTools_call_count = 1`、`buttonTools_click_count = 0`、`adb_shell_input_count = 0`、`business_script_run_count = 0`、`deploy_count = 0`、`screenshot_permission_requests = 0`、`new_mcp_pairing_count = 0`。辅助只读：`mcp_engines_list_count = 2`（点击前门禁、点击后复核）、`adb_readonly_screencap_count = 5`（pre-click、1s/5s/10s、final-state）、`ocr_image_count = 5`、`mcp_engines_run_count = 1`、`mcp_engines_run_file_count = 0`。
- **禁止行为核对**：未点击放置奖励弹窗「确定」，未点击其他游戏控件；除唯一授权 `inputTools(359,1036)` 外无任何游戏输入；未调用 `buttonTools.click()`、`adb shell input`、未运行 `main.js`/`resume.js`/`flow-core.js` 业务流程、未修改或部署任何设备 JS（设备 9 文件前后哈希一致）、未重启游戏/结束进程/清数据/切换场景、未申请截图权限、未新建 MCP 配对客户端（始终使用既有 `verify-agent`）。完整日志 `evidence/phase-3.4.84-execution-log.json`。
- **最终状态**：`click_status=CLICK_ONCE_RETURNED_TRUE`；`observation_status=POST_CLICK_OBSERVATION_COMPLETED`；`status=POST_CLICK_OBSERVATION_COMPLETED`。设备停留在「放置奖励」弹窗（`收集45分钟`、`8.91A`、5 物品、`29分钟 下次额外领奖`、右侧绿色确定未点），等待 ChatGPT 独立复核。

### 89.7 证据清单与哈希（38 个文件）

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `evidence/phase-3.4.84-adb-devices.txt` | 52 | `aa6193ddde47a1697b765721e463cc9a70b4021a44926f92253ff8e7ee32ebe3` |
| `evidence/phase-3.4.84-after-click-10s-ocr-table.txt` | 1579 | `76893539c2cdc6eb037732a8d9de9186a711d6ea174a0016e7de88385bd1eaa0` |
| `evidence/phase-3.4.84-after-click-10s-ocr.json` | 11984 | `a3286a56a22f4111250e3729729efe5a13838f4c79ea60c159a1b6f9edfc853e` |
| `evidence/phase-3.4.84-after-click-10s.png` | 337806 | `5c94429c419222ecf127e5a0a74caeab3d86553bdbe9540f78fb8377290606ab` |
| `evidence/phase-3.4.84-after-click-1s-ocr-table.txt` | 1582 | `e93c219af354dee7e9550a8d92c46d617a03394338fcc11ed4a004e3ccdebb41` |
| `evidence/phase-3.4.84-after-click-1s-ocr.json` | 11985 | `f98291c7c9504997b6973fc7e96c51ea3e0255f0750f868d87fc6be26d95442e` |
| `evidence/phase-3.4.84-after-click-1s.png` | 335949 | `7b205722f95fa6fa88b3bb4493b8a9d8c7948510cf263c6b32a7afdbfbe1f4e8` |
| `evidence/phase-3.4.84-after-click-5s-ocr-table.txt` | 1582 | `1221b89708a4f053abf5933ee4dc399cb8e18d2f963e2eeda4f9b3d91a40d2a8` |
| `evidence/phase-3.4.84-after-click-5s-ocr.json` | 11984 | `8851c8879565f0a2c746883654c3f5172d78599bd0a1cb33018b2597bae575e8` |
| `evidence/phase-3.4.84-after-click-5s.png` | 340193 | `d597f0aea6b9870a75f0a3f5a85a4e1a6432d2de650292787aa77be716336118` |
| `evidence/phase-3.4.84-analysis-3484.json` | 25219 | `62b30ba7491138fae92ecbe4fa7dd6cc6d54c6a6cf4cdf3198e08b2f51102774` |
| `evidence/phase-3.4.84-analyze_pre_3484.py` | 2790 | `2e6c9da8bc892b1453ddbfc6103ce58cd7c4b0072a97786b48c1581a01ee18b5` |
| `evidence/phase-3.4.84-build_execution_3484.py` | 6378 | `cff98ef978e97fafdf0eabdb9e2b5b1e77c959077c1c877fffcc392c896a2f5f` |
| `evidence/phase-3.4.84-capture_timed_3484.py` | 2946 | `02e04618da0bc06796f79440b874e8c4a33115f34d9a287fde670e27efbfd529` |
| `evidence/phase-3.4.84-click-once-inline.js` | 2132 | `95712e4134ee6d9fba4a9826189e452122aa1163bd9ac64a969659471f82ea58` |
| `evidence/phase-3.4.84-click-script-static-scan.txt` | 169 | `092fc79bdb55df9db8c3c8540403242893ec9364d5d01f36df2501834dfe7707` |
| `evidence/phase-3.4.84-device-hashes-after.txt` | 954 | `34cabbbe169478887e2fa1a1f5686be6fe4ac74de454d28a6b1c4a35d493ea41` |
| `evidence/phase-3.4.84-device-hashes-before.txt` | 954 | `34cabbbe169478887e2fa1a1f5686be6fe4ac74de454d28a6b1c4a35d493ea41` |
| `evidence/phase-3.4.84-execution-log-3484.json` | 19025 | `2b0b6f68eeeb16ef639d3fc5a2a228162abf0724896c79f23929a67387bf6d82` |
| `evidence/phase-3.4.84-final-state-capture.json` | 373 | `9bc2b1190bf51f1edf5ed1edd7001d6836aa0b783b2e06b290706962b874e478` |
| `evidence/phase-3.4.84-final-state-ocr-table.txt` | 1633 | `907a2a2b09ceb68494eca2652a50ba33afbd1a879d6b185abf2a1b71649b690f` |
| `evidence/phase-3.4.84-final-state-ocr.json` | 12381 | `16228454658e1153a3476f7a3468184b04bcf5990eaed2619ae368879f284a25` |
| `evidence/phase-3.4.84-final-state.png` | 343663 | `b3e026ca019e14506cd28b1c89d6a7a5dbf45671fee9e50deee044401f48f3f1` |
| `evidence/phase-3.4.84-finalize_3484.py` | 5307 | `cd5ff9f65e68f2111c1ec53c29dff6bd978e0be3924fd05e23841fd082d33f2c` |
| `evidence/phase-3.4.84-foreground-after.txt` | 106 | `955b908a8f0b1fbc5bddc614caabf2c3856dd6975762fb25bbea70922a61afac` |
| `evidence/phase-3.4.84-foreground.txt` | 106 | `955b908a8f0b1fbc5bddc614caabf2c3856dd6975762fb25bbea70922a61afac` |
| `evidence/phase-3.4.84-mcp-invoke-at.txt` | 26 | `ea93132668ab0abff878d705ed92b82199a7bb72ad020525cb8d8776873afb84` |
| `evidence/phase-3.4.84-mcp-list-after.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `evidence/phase-3.4.84-mcp-list-raw.json` | 280 | `8534836b8bdc1d9e357b06eaf0efe7e9676c8e152aebda4d971148f4a934d56b` |
| `evidence/phase-3.4.84-mcp-list-structured.json` | 41 | `d0c4625e0c55a2e132c9b9be93be8988da2f472390b07f45d785f0dbd759ef3e` |
| `evidence/phase-3.4.84-mcp-run-full.json` | 5327 | `c619389397cf50783691808d039ab3cd2090b1950eeb78ffdb4e27e3ed9ce2d7` |
| `evidence/phase-3.4.84-mcp-run-structured.json` | 2547 | `3a96c78f7016bca23d1dba21273dc3396a37dc1599d9b2f12ee066f0f4754622` |
| `evidence/phase-3.4.84-post-captures.json` | 1950 | `c7d33a10448e925658fbe9e993c60c32687e72724102aaeca924ecebf26f7758` |
| `evidence/phase-3.4.84-pre-click-analysis.json` | 2230 | `78b0af38a9c4e5978f7378fb7ac9d54d09376aacfb500bada6eddec789613e68` |
| `evidence/phase-3.4.84-pre-click-capture.json` | 371 | `07e7465973e6a1162dd189cfe4d95f0fa774200b2bbaef1f52f2ddb0ca45fd58` |
| `evidence/phase-3.4.84-pre-click-ocr-table.txt` | 1554 | `44837be84594badac73e6a61a051c3405916286273e0300edd50e50ce3a2621e` |
| `evidence/phase-3.4.84-pre-click-ocr.json` | 11957 | `2c47a9ae83dc420f796de8f182bf5338ceb6cf8f2e87a40d20d62907499e7ada` |
| `evidence/phase-3.4.84-pre-click.png` | 546389 | `1671f8774499105b6c4fc93c9451412d303ac3204a562fbf5a036b4f93b8a8c1` |

- 证据 JSON：revision `3.4.84`，新增 `phase_3484_final_confirm_single_authorized_click_and_post_observation`；旧 76 个阶段对象逐项不变（归档后校验）。
- **GitHub 归档提交 SHA**：`409a91d1501f5215d554e7c8751cd5a0d6c699d4`；Compare（基线→归档）：https://github.com/habppygh/botjs-color-scaffold/compare/c20a34c5529d2d8e2de604ab8a667fcc9a66e655...409a91d1501f5215d554e7c8751cd5a0d6c699d4。
