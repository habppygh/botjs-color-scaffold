# Phase 3.4.28 — 进入游戏按钮单次点击前安全门禁设计（静态审核，不执行设备点击；含 Phase 3.4.28.1 G2 授权调用语义修订、Phase 3.4.28.2 授权线程生命周期静态审计、Phase 3.4.28.3 统一截图权限门禁与授权线程安全收尾方案设计、Phase 3.4.28.4 Rhino 第一代线程同步与安全收尾原语设备验证、Phase 3.4.28.5 统一截图权限门禁与授权线程安全收尾生产代码实现静态验证、Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复静态验证）

- **阶段性质**：静态设计 + 静态审核 + 静态审计 + 静态架构设计 + Phase 3.4.28.4 无输入线程原语设备验证 + Phase 3.4.28.5 生产代码实现与静态验证 + Phase 3.4.28.5.1 worker 异常创建路径统一收尾修复与静态验证；Phase 3.4.28.5.1 仅修改允许的 3 个文件（`auto.js`、本报告、证据 JSON）并执行本地语法/静态扫描/非设备静态模拟校验，**不执行设备脚本、不执行 ADB、不启动游戏、不调用真实 `requestScreenCapture()`/`autoGrant()`/`captureScreen()`、不触发或点击系统授权弹窗、不执行游戏输入、不创建 ZIP、不新建测试框架或新模块**。
- **阶段标的状态**：`PRODUCTION_IMPL_CLEANUP_FIX_STATIC_VERIFIED_PENDING_CHATGPT_REVIEW_NO_DEVICE_EXECUTION_REAL_CLICK_PROHIBITED`（Phase 3.4.28.5 初次提交审核结论为 NEEDS CHANGES；Phase 3.4.28.5.1 已修复 worker 异常创建/非法句柄路径的统一收尾并完成静态模拟验证，等待 ChatGPT 复核；未做设备执行/真机验证，**真实游戏点击继续禁止**）
- **历史阶段记录保留**：Phase 3.4.28.5 初次提交 `7de0194bff1665e87a3194fb0aa2e7f8baaacc47` 及其静态实现记录保留于第 15 节（ChatGPT 审核结论 NEEDS CHANGES 与 3.4.28.5.1 任务书见第 16 节）；Phase 3.4.28.4 阶段状态 `DEVICE_PROBE_T1_T9_PASS_PRODUCTION_UNCHANGED_REAL_CLICK_PROHIBITED`、基线 `8c8c3af4e1fb9a65b0b87741f723a14513809940` 与 T1–T9 全部记录保留于第 14 节；Phase 3.4.28.2 原状态与基线保留于第 12 节；Phase 3.4.28.3 原状态与设计基线保留于第 13 节；所有历史设计、审计、哈希与阶段结论均保留，不删除或覆盖。
- **当前修订基线 HEAD**：`7de0194bff1665e87a3194fb0aa2e7f8baaacc47`（Phase 3.4.28.5.1 修复基线，即 Phase 3.4.28.5 最终提交；Phase 3.4.28.5 实现基线 `e114065c945eb04915d7fb61b2d74cc6dc9e81c5`；Phase 3.4.28.4 设备验证基线 `8c8c3af4e1fb9a65b0b87741f723a14513809940`；Phase 3.4.28.3 设计基线 `e7ee695abf87eaa7a63db2d6438d88e1e8c0f079`；Phase 3.4.28.2 最终 HEAD `aa550a9eb8a410ea224fdfac3d446ede3c994082`；Phase 3.4.28.1 修订提交 `a2592ca85b0ce647b07404c0e8ac63c56faace63`；Phase 3.4.28 设计提交 `86b258337ef39476fbcd428844cb1a387acd90d6`；原设计基线 `ebbd28ac06e8775e2273aff2a75f1867dec96231`）
- **仓库 / 分支**：`habppygh/botjs-color-scaffold` / `main`
- **设备基线**：MuMu / Android 12 / 720×1280；Bot.js 1.0.5 / 10005，第一代 Rhino
- **目标游戏**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`
- **目标按钮**：登录页「进入游戏」
- **Phase 3.4.28.5.1 允许修改文件（仅三个；不新增其他文件）**：`auto.js`、`reports/phase-3.4.28-click-safety-design.md`（本文件）、`evidence/phase-3.4.28-click-safety-design.json`；禁止修改 `image.js`、`main.js`、`button.js`、`input.js`、`ocr.js`、`app.js`，禁止新增其他文件。Phase 3.4.28.5 初次提交的 5 文件记录保留于第 15 节。
- **真实点击授权**：**未获授权且当前明确禁止进入真实点击阶段**；Phase 3.4.28.5.1 只做 `auto.js` 异常创建路径统一收尾修复与静态验证，**不执行设备脚本/ADB/游戏启动/真实授权点击/游戏输入/真实游戏点击**。
- **沿用已验证结果**：Phase 3.4.25/3.4.27 五点 Helper 原文、threshold 26、Phase 3.4.27 OCR 裁剪区域 `[260,890,200,76]`、精确目标文本「进入游戏」、`boundsScreen = cropOrigin + boundsLocal`、Phase 3.4.27 报告 SHA-256 `587eb33de7589bca211c74059d394444ddbe192852308af393133ceb1d0a4145`。
- **Phase 3.4.28.5.1 不引入新生产抽象**：只调整 `auto.js` 的 `cleanupWorker()` 与 worker 句柄异常/`threads.start()` 异常路径；不重新设计状态机、不重写权限门禁、不改授权按钮匹配规则/findOnce 轮询间隔/点击顺序/正常 cleanup 顺序/弹窗确认/最终权限复查，不修改 `image.js`/`main.js`，不新增模块/线程/通用库/测试框架。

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
