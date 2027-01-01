# Phase 3.4.28 — 进入游戏按钮单次点击前安全门禁设计（静态审核，不执行设备点击；含 Phase 3.4.28.1 G2 授权调用语义修订）

- **阶段性质**：静态设计 + 静态审核交付；Phase 3.4.28.1 仅做 G2 截屏授权调用语义澄清与静态文档修订；**本阶段不执行设备脚本、不执行 ADB、不点击游戏、不修改生产代码、不新增文件、不创建 ZIP**。
- **阶段标的状态**：`DESIGN_ONLY_NOT_EXECUTED_STATIC_REVISION_ONLY`（等待 ChatGPT 静态审核；本报告 PASS / 修订完成不代表真实点击获授权）
- **本轮修订基线 HEAD**：`86b258337ef39476fbcd428844cb1a387acd90d6`（Phase 3.4.28 设计提交；原设计基线 `ebbd28ac06e8775e2273aff2a75f1867dec96231`）
- **仓库 / 分支**：`habppygh/botjs-color-scaffold` / `main`
- **设备基线**：MuMu / Android 12 / 720×1280；Bot.js 1.0.5 / 10005，第一代 Rhino
- **目标游戏**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`
- **目标按钮**：登录页「进入游戏」
- **本轮允许修改文件（仅两个；不新增其他文件）**：
  - `reports/phase-3.4.28-click-safety-design.md`（本文件）
  - `evidence/phase-3.4.28-click-safety-design.json`（结构化设计数据）
- **真实点击授权**：**未获授权**；本阶段仍是静态文档修订，不执行真实游戏点击。
- **沿用已验证结果**：Phase 3.4.25/3.4.27 五点 Helper 原文、threshold 26、Phase 3.4.27 OCR 裁剪区域 `[260,890,200,76]`、精确目标文本「进入游戏」、`boundsScreen = cropOrigin + boundsLocal`、Phase 3.4.27 报告 SHA-256 `587eb33de7589bca211c74059d394444ddbe192852308af393133ceb1d0a4145`。
- **不引入新生产抽象**：后续若获授权执行，只直接调用现有生产 `auto.js`、`button.js`、`input.js`、`ocr.js` 及内置 `captureScreen()/images.clip()/crop.recycle()`；不在本阶段创建新框架或修改生产代码。

---

## 1. 设计目标与硬边界

本设计回答一个问题：**在什么条件下，才允许对登录页「进入游戏」按钮调用一次点击 API；任何无法确认的情况都不点击。**

硬边界：

1. 只使用已经验证的生产模块与参数，不新增、不改写颜色/偏移/region/threshold/裁剪区域。
2. 点击前必须同时满足：目标包名前台 + 同一张新截图的五点找色命中 + 同一张截图按钮文字区域 OCR 精确识别「进入游戏」+ OCR 屏幕文字框完全位于按钮内区 + 裁剪图与 OCR 会话释放成功 + 点击前再次确认目标包名。
3. 单次执行最多调用一次点击 API；点击后不重试、不补点、不自动进入下一步。
4. 所有失败、异常、字段不明确、歧义均按 **fail-closed** 处理：不点击并终止。
5. 本阶段仅提交文档与 JSON；不做设备测试、不点击、不修改代码。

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
| **G2** | 系统截屏授权（单次调用、内部判断）与授权后包名复核 | G1 通过后调用现有 `auto.js` 默认导出函数 `autoGrant()` **恰好一次**；外部脚本不预判授权状态、不做外部前置判断，不自行调用 `$images.getScreenCaptureOptions()` 或 `requestScreenCapture()`；是否已有授权、是否需要系统弹窗、是否点击系统授权按钮全部由 `auto.js` 内部判断；仅当严格返回 `true` 时继续；调用返回后（无论内部走已授权跳过路径还是请求弹窗路径）必须再次 `currentPackage()` 检查目标包名（`currentActivity()` 仅诊断，陈旧 Activity 不误拦截）；`auto.js` 内部只可能点击系统截屏授权按钮，不是游戏输入 | 返回非 true / 抛异常 / 授权后复核包名不符 → `STOPPED_NO_CLICK_AUTH_OR_PACKAGE_GATE_FAILED`，不调用 `captureScreen()`、不找色/OCR、不点击游戏、不重试 `autoGrant()`，终止 |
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

> 以下为设计级伪代码，不是本阶段交付的可执行脚本；本阶段不执行任何设备命令或点击。实现时遵循变量只用 `let`、禁止 `const`、非必要不用 `var`。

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

---

## 11. 本阶段交付与提交边界

- **本阶段（Phase 3.4.28.1）为静态文档修订**：允许修改且仅修改两个既有设计文件：`reports/phase-3.4.28-click-safety-design.md`、`evidence/phase-3.4.28-click-safety-design.json`；**不新增文件、不新增测试脚本**。
- 不执行任何设备脚本/ADB 命令/游戏输入/点击；不做测试；不修改生产代码或系统设置；不打包 ZIP。
- 本轮修订基线 HEAD：`86b258337ef39476fbcd428844cb1a387acd90d6`（Phase 3.4.28 设计提交；原 Phase 3.4.28 设计基线为 `ebbd28ac06e8775e2273aff2a75f1867dec96231`）。
- 提交后在本阶段交付回报中提供：本轮基线与最终 HEAD、Compare、修改文件清单、两个修改文件 SHA-256。
- **阶段边界**：本修订通过静态审核只代表 G2 语义澄清与静态设计通过；**仍为静态修订，真实游戏点击未获授权**。是否执行真实点击必须由 ChatGPT 审核后另行任务书批准。
