# Phase 3.4.27 — 五点找色结果与 OCR 按钮语义交叉验证报告（只验证，不点击）

- **阶段结论**：**PASS（找色命中 + 按钮文字区域 OCR 完整精确识别「进入游戏」+ 文字屏幕边界与按钮位置相符；无游戏输入）**
- **执行日期**：2027-01-01（UTC+8）
- **仓库 / 分支**：`habppygh/botjs-color-scaffold` / `main`
- **阶段基线 HEAD**：`5c5c8d69d6a72bbe5ad50b90e9c7dd66a0347ea7`
- **证据提交**：`82563253729385bd51f65c464c0ee3f76fb7ff6a`（测试脚本 + 截图 + 结果 JSON）
- **基线→证据 Compare**：https://github.com/habppygh/botjs-color-scaffold/compare/5c5c8d69d6a72bbe5ad50b90e9c7dd66a0347ea7..82563253729385bd51f65c464c0ee3f76fb7ff6a
- **报告文件**：`reports/phase-3.4.27-ocr-cross-check.md`（随后续报告提交入库；最终 HEAD 与最终 Compare 在交付回报中提供）
- **设备**：MuMu 模拟器，Android 12 / SDK 32，720×1280，ADB 序列号 `127.0.0.1:16384`
- **Bot.js**：`org.botjs.app` 1.0.5 / 10005，第一代 Rhino
- **游戏包名 / Activity**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`
- **游戏输入次数**：0；**生产代码修改**：0；**重试**：0；**ZIP**：0

> **结论摘要**：唯一一次 `engines.run_file`（executionId 17）经生产 `auto.js` 自动点击系统截屏授权按钮后，`captureScreen()` 获取一张 720×1280 游戏登录页截图并保存。同一张 Image 经生产 `buttonTools.find()` 使用五点候选 Helper、Helper 原始 threshold 26（生产日志 `原始 26 / 实际 26`）命中 `(357, 928)`，`clicked=false`、无异常。随后对同一截图裁剪按钮文字区域 `[260,890,200,76]`，经生产 `ocr.js` 的 `create()` → `MLKitOCR.detect(crop)` → `release()`，返回 1 条结果：`text="进入游戏"`、`confidence=0.517578125`、局部 `bounds=Rect(23,17-176,51)`，映射到屏幕为 `[283,907,436,941]`，完整落在按钮区域内并与按钮文字位置相符。裁剪图 `crop.recycle()` 成功、OCR 会话 `release()` 成功；`captureScreen()` 原图未手动回收。

> **置信度如实说明**：任务书没有给出数值 confidence 阈值。本次是**单条 OCR 结果的完整精确文本「进入游戏」**，不是部分文字、跨项拼接、纠错或异常结果；原始 `confidence=0.517578125` 已原样记录（高于 0.5，属中等置信度，不是高置信度）。本报告没有把低置信度或部分文字解释为命中；若架构师设置更高数值阈值，可据原始值复核。

---

## 1. 执行前新鲜只读门禁（PASS）

执行 Phase 3.4.27 前通过 ADB 与 MCP 只读确认（原始输出）：

```text
=== ADB DEVICES ===
List of devices attached
127.0.0.1:16384	device
emulator-5554	device

=== TOP RESUMED ===
    topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
  ResumedActivity: ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
=== FOCUS ===
  mCurrentFocus=null
  mFocusedApp=null
  mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}
  mFocusedApp=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
=== PID ===
4631
=== SIZE ===
Physical size: 720x1280
=== BOTJS VERSION ===
    versionCode=10005 minSdk=24 targetSdk=33
    versionName=1.0.5
=== OCR PLUGIN ===
package:org.autojs.autojspro.plugin.mlkit.ocr
=== PRODUCTION HASHES (DEVICE) ===
aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2  auto.js
3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079  button.js
496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146  image.js
1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8  input.js
4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020  main.js
104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9  ocr.js
=== TARGET OUTPUT PRE-EXISTS ===
ls: /storage/emulated/0/botjs/mcp/phase-3.4.27-screen.png: No such file or directory
=== TARGET SCRIPT PRE-EXISTS ===
ls: /storage/emulated/0/botjs/mcp/phase-3.4.27-ocr-cross-check.js: No such file or directory
=== MCP ===
SID=030e8602-f396-4b6c-8bba-c34617f7c7af
{"count":0,"executions":[]}
```

| 检查项 | 实测结果 | 判定 |
|---|---|---|
| `topResumedActivity` | `ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}` | PASS |
| `ResumedActivity` | 同 `topResumedActivity` | PASS |
| `mCurrentFocus` | `Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}` | PASS |
| `mFocusedApp` | `ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}` | PASS |
| 游戏 PID | `4631` | PASS |
| 屏幕尺寸 | `Physical size: 720x1280` | PASS |
| Bot.js | versionCode `10005` / versionName `1.0.5` | PASS |
| OCR 插件安装 | `package:org.autojs.autojspro.plugin.mlkit.ocr` | PASS |
| `engines.list` | `{"count":0,"executions":[]}` | PASS |
| 目标截图预存在 | 不存在（`No such file or directory`） | PASS |
| 目标脚本预存在 | 不存在（`No such file or directory`） | PASS |

---

## 2. 设备环境与生产模块哈希

| 项目 | 实测值 |
|---|---|
| ADB 序列号 | `127.0.0.1:16384` |
| Android / SDK | Android 12 / SDK 32（MuMu 模拟器） |
| 屏幕 | 720×1280 |
| Bot.js | `org.botjs.app` 1.0.5 / 10005，第一代 Rhino |
| 游戏包名 / Activity | `com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity` |
| 游戏 PID（执行前/后） | `4631` / `4631` |
| OCR 插件包 | `org.autojs.autojspro.plugin.mlkit.ocr`（已安装） |

设备端生产模块 SHA-256（执行前、执行后复核，与本阶段基线一致）：

| 文件 | SHA-256 | 与本阶段基线一致 |
|---|---|---|
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 是 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 是 |
| `image.js` | `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146` | 是 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 是 |
| `main.js` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 是 |
| `ocr.js` | `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9` | 是 |

本阶段未修改任何生产模块或已有文件。

---

## 3. 测试脚本、固定 Helper 与固定 OCR 裁剪区域

### 3.1 测试脚本

- 仓库路径：`tests/phase-3.4.27-ocr-cross-check.js`
- 设备路径：`/storage/emulated/0/botjs/mcp/phase-3.4.27-ocr-cross-check.js`
- 大小：27,069 bytes
- SHA-256：`0423ccbae85235a0994eed64ceb0a69d7323e3c3287e02c0e1ace65ba499533f`
- 设备回读 SHA-256：同左（一致）
- `node --check`：PASS（退出码 0）
- 声明统计：`let=84`、`var=0`、`const=0`
- 可执行调用点数：`autoGrant()` 1、`captureScreen()` 1、`buttonTools.find()` 1（源码文本另含 1 处注释提及，共 2 处文本匹配）、`buttonTools.click()` 0、`input.js` 0、`images.save()` 1、`images.clip()` 1、`ocrTools.create()` 1、`ocrSession.detect()` 1、`ocrSession.release()` 1、`crop.recycle()` 1、`captured.recycle()` 0；无循环查找、无重试。

### 3.2 五点候选 Helper（与 Phase 3.4.25 逐字一致）

原样声明（与 Phase 3.4.25 `candidateTemplate.rawHelperString` 严格比较 `true`）：

```javascript
let ENTER_GAME_HELPER_5PT_CANDIDATE = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}';
```

- raw Helper 长度：145 字符
- raw Helper SHA-256：`43760b2bc52407c3887f2677b8ba969cb1067fc47087b391661b8d1cbb04072b`
- `region`：`[240, 870, 240, 110]`
- Helper 原始 `threshold`：`26`
- 调用方式：`buttonTools.find(captured, ENTER_GAME_HELPER_5PT_CANDIDATE)`，不传 options；生产日志确认 `原始 26 / 实际 26`。

### 3.3 固定 OCR 裁剪区域

- 固定区域（`images.clip` 参数 `x,y,w,h`）：`[260, 890, 200, 76]`
- 对应屏幕坐标范围：`left=260, top=890, right=460, bottom=966`
- 裁剪尺寸：200×76
- 选择依据：按钮文字「进入游戏」位于绿色按钮内部；该区域完整覆盖按钮文字及上下左右留白，不是只裁剪找色锚点 `(357,928)` 附近几像素。执行前在离线历史截图上裁剪预览已确认完整覆盖白色文字「进入游戏」（离线预览仅用于确定固定区域，不参与本次 OCR 判定）。
- 固定目标文本：`进入游戏`
- 精确命中规则：仅当单条 OCR `item.text === "进入游戏"` 时记为命中；不 trim、不子串匹配、不跨项拼接、不纠错、不把部分文字当命中。
- **坐标区分**：`ocr.detect(crop)` 返回的 `bounds` 是裁剪图**局部坐标**；脚本按 `screen = cropOrigin(260,890) + local` 映射出屏幕坐标。本报告和 JSON 均分别标明 `boundsLocal` 与 `boundsScreen`。

---

## 4. 唯一一次设备执行（MCP `engines.run_file`）

| 字段 | 值 |
|---|---|
| 工具 | MCP `engines` → `op=run_file` |
| 请求 | `{"op":"run_file","path":"phase-3.4.27-ocr-cross-check.js","timeoutMs":60000}` |
| 执行次数 | 1 次；重试 0 次 |
| JSON-RPC `isError` | `false` |
| `executionId` / `scriptExecutionId` | `17` / `17` |
| `name` | `phase-3.4.27-ocr-cross-check.js` |
| `engine` | `rhino` |
| `workingDirectory` | `/storage/emulated/0/botjs/mcp` |
| `status` / `waited` / `waitMs` | `finished` / `true` / `60000` |
| `durationMs` | `13858` |
| `resultReported` | `false`（脚本未调用 result API；最终状态由控制台日志给出） |
| `consoleCount` / `consoleTruncated` | `96` / `false` |
| 执行后 `engines.list` | `{"count":0,"executions":[]}`（无残留脚本） |
| 最终控制台状态 | `OCR_CROSS_CHECK_COMPLETED_TARGET_FOUND` |

---

## 5. 完整脚本日志（96 条）

```text
457 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.27-ocr-cross-check.js]
458 [P3427] START
459 [P3427] HELPER_RAW: "#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}
460 [P3427] HELPER_RAW_LENGTH: 145
461 [P3427] THRESHOLD_ORIGINAL_EXPECTED: 26
462 [P3427] EXPECTED_PACKAGE: com.ninestudio.qycs.cn
463 [P3427] EXPECTED_ACTIVITY: com.cocos.game.AppActivity
464 [P3427] OCR_TARGET_TEXT: 进入游戏
465 [P3427] OCR_CROP_REGION_XYWH: [260,890,200,76]
466 [P3427] OCR_CROP_SCREEN_COORDS: left=260, top=890, right=460, bottom=966
467 [P3427] BEFORE_AUTH_PACKAGE: com.ninestudio.qycs.cn
468 [P3427] BEFORE_AUTH_ACTIVITY: com.android.systemui.media.MediaProjectionPermissionActivity
469 [P3427] BEFORE_AUTH_PACKAGE_ERROR: none
470 [P3427] BEFORE_AUTH_ACTIVITY_ERROR: none
471 [P3427] PACKAGE_GATE_BEFORE_AUTH: TARGET_GAME
472 [P3427] ACTIVITY_DIAGNOSTIC_BEFORE_AUTH: com.android.systemui.media.MediaProjectionPermissionActivity | activityError=none | diagnostic only, not blocking
473 [P3427] AUTO_EXPORT_TYPE: function
474 [AUTO] 开始自动授权
475 [AUTO] 等待系统授权按钮（最多 20000ms）
476 [AUTO] 请求截屏权限
477 [AUTO] 找到授权按钮: 立即开始
478 [AUTO] 点击结果: true
479 [AUTO] 子线程点击状态: true
480 [AUTO] 截屏权限请求成功
481 [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
482 [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=117
483 [AUTO] CONFIRM_QUERY: index=2, elapsedMs=269, result=null, consecutiveNull=2, queryCostMs=124
484 [AUTO] 授权弹窗已消失确认: elapsedMs=394, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
485 [AUTO] 最终返回: true
486 [P3427] AUTH_RESULT: true
487 [P3427] AUTH_RESULT_TYPE: boolean
488 [P3427] AUTH_OK
489 [P3427] WAIT_AFTER_AUTH_MS: 1000
490 [P3427] AFTER_AUTH_PACKAGE: com.ninestudio.qycs.cn
491 [P3427] AFTER_AUTH_ACTIVITY: com.android.systemui.media.MediaProjectionPermissionActivity
492 [P3427] AFTER_AUTH_PACKAGE_ERROR: none
493 [P3427] AFTER_AUTH_ACTIVITY_ERROR: none
494 [P3427] PACKAGE_GATE_AFTER_AUTH: TARGET_GAME
495 [P3427] ACTIVITY_DIAGNOSTIC_AFTER_AUTH: com.android.systemui.media.MediaProjectionPermissionActivity | activityError=none | diagnostic only, not blocking
496 [P3427] CAPTURE_WIDTH: 720
497 [P3427] CAPTURE_HEIGHT: 1280
498 [P3427] CAPTURE_SCREEN_NON_NULL
499 [P3427] CAPTURE_DIMENSION_OK: 720x1280
500 [P3427] IMAGE_SAVE_RESULT: true
501 [P3427] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.27-screen.png
502 [P3427] SAVED_FILE_EXISTS: true
503 [P3427] SAVED_FILE_BYTES: 1091075
504 [P3427] BUTTON_EXPORT_FIND_TYPE: function
505 [P3427] FIND_CALL_START: original threshold 26
506 [BUTTON] 原始 threshold: 26, 实际 threshold: 26
507 [IMAGE] 多点找色开始
508 [IMAGE] 多点找色找到坐标: (357, 928)
509 [P3427] FIND_EXCEPTION: false
510 [P3427] FIND_ERROR: none
511 [P3427] FIND_RESULT_JSON: {"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}
512 [P3427] FIND_FOUND: true
513 [P3427] FIND_CLICKED: false
514 [P3427] FIND_X: 357
515 [P3427] FIND_Y: 928
516 [P3427] FIND_POINT_IS_NULL: false
517 [P3427] FIND_POINT_X: 357
518 [P3427] FIND_POINT_Y: 928
519 [P3427] FIND_CALLED: true
520 [P3427] OCR_BLOCK_START
521 [P3427] OCR_FIND_FOUND: true
522 [P3427] OCR_CROP_CLIP_OK: width=200, height=76
523 [P3427] OCR_CROP_REGION_CHECK: expected=200x76, actual=200x76, ok=true
524 [P3427] OCR_MODULE_CREATE_TYPE: function
525 [P3427] OCR_SESSION_CREATED: true
526 [P3427] OCR_DETECT_CALLED: true
527 [P3427] OCR_DETECT_EXCEPTION: false
528 [P3427] OCR_DETECT_ERROR_MESSAGE: none
529 [P3427] OCR_DETECT_DURATION_MS: 6760
530 [P3427] OCR_RESULT_IS_ARRAY: true
531 [P3427] OCR_RESULT_TYPE: object
532 [P3427] OCR_COUNT: 1
533 [P3427] OCR_ITEM: {"index":0,"text":"进入游戏","confidence":0.517578125,"boundsTextLocal":"Rect(23, 17 - 176, 51)","boundsLocal":{"left":23,"top":17,"right":176,"bottom":51},"boundsScreen":{"left":283,"top":907,"right":436,"bottom":941},"coordinateRule":"boundsScreen = cropOrigin + boundsLocal; local bounds are relative to crop image; screen bounds are mapped with crop origin (260,890)","rotation":0,"rotationConfidence":0}
534 [P3427] OCR_ALL_TEXTS_JSON: ["进入游戏"]
535 [P3427] OCR_TEXT_JOINED: 进入游戏
536 [P3427] OCR_TARGET_TEXT_EXACT: 进入游戏
537 [P3427] OCR_TARGET_EXACT_HIT: true
538 [P3427] OCR_TARGET_HIT_COUNT: 1
539 [P3427] OCR_TARGET_FIRST_INDEX: 0
540 [P3427] OCR_TARGET_FIRST_CONFIDENCE: 0.517578125
541 [P3427] OCR_TARGET_FIRST_BOUNDS_LOCAL_JSON: {"left":23,"top":17,"right":176,"bottom":51}
542 [P3427] OCR_TARGET_FIRST_BOUNDS_SCREEN_JSON: {"left":283,"top":907,"right":436,"bottom":941}
543 [P3427] OCR_RELEASE_OK: true
544 [P3427] CROP_RECYCLE_OK: true
545 [P3427] OCR_RESOURCE_STATE: cropCreated=true, cropRecycled=true, ocrSessionCreated=true, ocrSessionReleased=true, cropRecycleError=none, ocrReleaseError=none
546 [P3427] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; crop and OCR session handled in OCR block
547 [P3427] OCR_ATTEMPTED: true
548 [P3427] OCR_STATUS: OCR_CROSS_CHECK_COMPLETED_TARGET_FOUND
549 [P3427] FIND_WAS_FOUND: true
550 [P3427] SAVE_OK: true
551 [P3427] STATUS: OCR_CROSS_CHECK_COMPLETED_TARGET_FOUND
552 [P3427] END
```

---

## 6. 自动授权与前台门禁

| 步骤 | 实测结果 |
|---|---|
| 授权前 `currentPackage()` | `com.ninestudio.qycs.cn` → `PACKAGE_GATE_BEFORE_AUTH: TARGET_GAME` |
| 授权前 `currentActivity()`（仅诊断） | `com.android.systemui.media.MediaProjectionPermissionActivity`（不阻塞） |
| `auto.js` 自动授权 | 找到系统授权按钮 `立即开始`；点击结果 `true`；截屏权限请求成功；弹窗消失确认 2 次查询 / 394ms；最终严格返回 `true` |
| 授权后等待 | `sleep(1000)` |
| 授权后 `currentPackage()` | `com.ninestudio.qycs.cn` → `PACKAGE_GATE_AFTER_AUTH: TARGET_GAME` |
| 授权后 `currentActivity()`（仅诊断） | `com.android.systemui.media.MediaProjectionPermissionActivity`（不阻塞） |

> 自动点击的是 Android 系统截屏授权弹窗按钮「立即开始」，不是游戏按钮；游戏输入为 0。

---

## 7. 五点模板找色结果（生产 `buttonTools.find()`）

| 项目 | 实测值 |
|---|---|
| 调用次数 | 1（无重试、无循环） |
| options | 未传（使用 Helper 原始 threshold 26） |
| 生产日志 | `[BUTTON] 原始 threshold: 26, 实际 threshold: 26` |
| 是否抛异常 | 否（`FIND_EXCEPTION: false`，错误 `none`） |
| `found` | `true` |
| `clicked` | `false` |
| `x` / `y` | `357` / `928` |
| `point` 非空 | `true`（`point.x=357`、`point.y=928`） |
| 结果 JSON 日志 | `{"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}` |
| `buttonTools.click()` | 0 次 |
| 游戏输入 | 0 次 |

---

## 8. OCR 全部识别结果与语义/几何交叉验证

### 8.1 调用与资源

| 项目 | 实测值 |
|---|---|
| OCR 生产模块 | `ocr.js`（SHA-256 `104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9`） |
| 插件包 | `org.autojs.autojspro.plugin.mlkit.ocr` |
| 接口链 | `ocrTools.create()` → `ocrSession.detect(crop)` → `ocrSession.release()` |
| `images.clip()` 次数 | 1（同一张 `captured`，区域 `[260,890,200,76]`） |
| 裁剪尺寸检查 | 期望 `200x76`，实际 `200x76`，`ok=true` |
| `ocrTools.create()` 次数 / 是否创建 | 1 / `true` |
| `ocrSession.detect()` 次数 | 1（仅裁剪图 `crop`） |
| `detect` 是否异常 | 否（`OCR_DETECT_EXCEPTION: false`，错误 `none`） |
| `detect` 耗时 | `6760ms` |
| 返回是否数组 / 数量 | `true` / `1` |
| 唯一目标截图 | 仅 `captureScreen()` 1 次；未扩大区域、未第二次截图、未重试 |
| 截图保存 | `images.save()` 1 次返回 `true`；设备文件存在 1,091,075 bytes |

### 8.2 OCR 全部结果（共 1 条）

`OCR_ALL_TEXTS_JSON: ["进入游戏"]`；`OCR_TEXT_JOINED: 进入游戏`。

| 字段 | 值 |
|---|---|
| `index` | `0` |
| `text` | `进入游戏` |
| `confidence`（原始值） | `0.517578125` |
| `bounds` 局部字符串 | `Rect(23, 17 - 176, 51)` |
| `boundsLocal`（裁剪图局部坐标） | `left=23, top=17, right=176, bottom=51` |
| `boundsScreen`（屏幕绝对坐标，按 `+(260,890)` 映射） | `left=283, top=907, right=436, bottom=941` |
| OCR 文本像素框尺寸（屏幕） | `153 × 34` |
| `rotation` / `rotationConfidence` | `0` / `0` |
| 局部边界是否在裁剪图内 | `true`（`0≤left/top` 且 `right≤200, bottom≤76`） |
| 精确文本命中 `text === "进入游戏"` | `true` |
| 目标精确命中条数 | `1` |
| 目标首次命中索引 | `0` |
| 目标首次命中 confidence | `0.517578125` |

### 8.3 局部坐标与屏幕坐标

- 裁剪图 `[260,890,200,76]` 的局部坐标原点 `(0,0)` 对应屏幕 `(260,890)`。
- OCR 返回的 `Rect(23,17-176,51)` 是局部坐标；换算屏幕坐标：`left=260+23=283`、`top=890+17=907`、`right=260+176=436`、`bottom=890+51=941`。
- 报告中所有 `boundsScreen` 均明确为上述映射结果；未把局部坐标当屏幕坐标，也未反写任何生产模块。

### 8.4 文字区域与按钮位置相符验证

- 本次证据截图离线观察：绿色按钮像素启发式包围盒（xyxy）为 `[256, 887, 464, 964]`（仅离线几何参考，不是生产输出）。
- 历史 Phase 3.4.24 两帧 HSV 启发式按钮视觉 bbox（xyxy）为 `[255, 886, 464, 969]`。
- OCR 屏幕边界 `[283, 907, 436, 941]` 同时完全位于上述两个按钮包围盒内部：
  - 相对历史按钮框边距：左 `28`、上 `21`、右 `28`、下 `28` px；
  - 相对本次绿色像素框边距：左 `27`、上 `20`、右 `28`、下 `23` px。
- 语义交叉结果：找色命中 `(357,928)` 位于按钮内部；OCR 唯一结果完整精确文本「进入游戏」，其文字屏幕框完全位于绿色按钮内部且与按钮文字位置相符。未使用部分文字、未拼接多个项、未把低置信度或异常当命中。

---

## 9. 截图证据

| 属性 | 值 |
|---|---|
| 仓库路径 | `evidence/phase-3.4.27-screen.png` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.27-screen.png` |
| 设备 / 仓库大小 | 1,091,075 bytes / 1,091,075 bytes |
| SHA-256（设备与仓库一致） | `638c513c646453227191ac9813703eff96309737006ab9b9ca419f9ece47bc7c` |
| PNG 签名 | `89504e470d0a1a0a`（正确） |
| 可解码 | 是（Pillow `load()` 成功） |
| 格式 / 模式 | PNG / RGBA |
| 分辨率 | 720 × 1280 |
| `images.save()` 结果 | `true`；`SAVED_FILE_EXISTS: true`；`SAVED_FILE_BYTES: 1091075` |

人工查看 `evidence/phase-3.4.27-screen.png`：

- 完整 720×1280 PNG，画面为《次神：光之觉醒》登录页；
- 绿色「进入游戏」按钮与白色文字清晰可见；
- 无系统截屏授权弹窗，无模态遮罩；
- 左上角 MCP 运行面板、顶部调试条、右侧 BJ 按钮为常驻非模态调试浮层，与历史截图同类，未遮挡目标按钮。

---

## 10. 资源释放、执行后复核与边界

### 10.1 资源释放

- `crop` 由 `images.clip(captured, 260, 890, 200, 76)` 创建，尺寸 200×76；在 `finally` 中执行 `crop.recycle()` 成功：`CROP_RECYCLE_OK: true`。
- OCR 会话由 `ocrTools.create()` 创建；在 `finally` 中执行 `ocrSession.release()` 成功：`OCR_RELEASE_OK: true`。
- 资源状态日志：`[P3427] OCR_RESOURCE_STATE: cropCreated=true, cropRecycled=true, ocrSessionCreated=true, ocrSessionReleased=true, cropRecycleError=none, ocrReleaseError=none`。
- `captureScreen()` 返回的原始 Image 属于自动回收资源，**未手动 `recycle()`**（`captured.recycle` 源码调用点 0）；日志：`RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; crop and OCR session handled in OCR block`。
- 无其他可回收 Image 或 OCR 会话；`OCR` 仅执行 1 次 `detect`，未循环、未重试。
- 脚本正常结束：`STATUS: OCR_CROSS_CHECK_COMPLETED_TARGET_FOUND`，`END`；执行后 `engines.list` 为 `{"count":0,"executions":[]}`。

### 10.2 执行后只读 ADB 复核

```text
=== TOP RESUMED ===
    topResumedActivity=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
  ResumedActivity: ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
=== FOCUS ===
  mCurrentFocus=null
  mFocusedApp=null
  mCurrentFocus=Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}
  mFocusedApp=ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}
=== PID ===
4631
=== OUTPUT ===
-rw-rw---- 1 u0_a39 media_rw 1091075 2027-01-01 13:36 /storage/emulated/0/botjs/mcp/phase-3.4.27-screen.png
=== PRODUCTION HASHES ===
aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2  auto.js
3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079  button.js
496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146  image.js
1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8  input.js
4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020  main.js
104ec0835ed46b2e0a41aeca5af1a17ebb0a1d3a27f97067a4b062abe78992a9  ocr.js
```

- 游戏仍在前台：`topResumedActivity`、`ResumedActivity`、`mCurrentFocus`、`mFocusedApp` 均指向 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
- 游戏 PID 仍为 `4631`，未重启游戏或 Bot.js。
- 设备截图存在，1,091,075 bytes，SHA-256 与仓库本地一致。
- 生产模块 6 个 SHA-256 与基线/执行前一致；`engines.list` 为空。

---

## 11. 操作计数与边界

| 操作 | 次数 | 说明 |
|---|---:|---|
| MCP `initialize` | 2 | 执行前检查 1 次、执行 1 次，客户端名 `verify-agent` |
| MCP `engines(op=list)` | 2 | 执行前、执行后各 1 次，均 `count:0` |
| MCP `engines.run_file` | 1 | executionId `17`，无重试 |
| ADB 推送脚本 | 1 | 推送并回读 SHA-256 一致 |
| ADB 拉取截图 | 1 | 拉取到 `evidence/phase-3.4.27-screen.png` |
| ADB 只读检查 | 多次 | 仅 `devices/dumpsys/pidof/wm size/pm list/ls/sha256sum`，不改变设备状态 |
| `auto.js` 授权函数 | 1 | 自动点击系统授权按钮「立即开始」，严格返回 `true` |
| 系统授权弹窗自动点击 | 1 | 非游戏按钮点击 |
| 游戏按钮点击 / 游戏输入 / 按键滑动 | 0 | 无 |
| `captureScreen()` | 1 | 720×1280 非空；未第二次截图 |
| `buttonTools.find()` | 1 | 五点 Helper，原始 threshold 26；未重试 |
| `buttonTools.click()` | 0 | 静态与运行日志均无调用 |
| `input.js` | 0 | 无调用 |
| `images.save()` | 1 | 返回 `true`，设备文件 1,091,075 bytes |
| `images.clip()` | 1 | 200×76 裁剪图，已 `recycle()` |
| `ocr.js` `create()` | 1 | MLKitOCR 会话已创建并 `release()` |
| MLKitOCR `detect()` | 1 | 返回数组 1 项；无重试、无扩区 |
| `crop.recycle()` | 1 | 成功，无异常 |
| `ocrSession.release()` | 1 | 成功，无异常 |
| `captureScreen()` Image 手动 `recycle()` | 0 | 按规则禁止手动回收 |
| 游戏启动 / 停止 / 切换 | 0 | 无 |
| 重启 Bot.js 或游戏 | 0 | 无 |
| 修改系统设置 / 强制切换前台 | 0 | 无 |
| 生产代码 / 生产 Helper 修改 | 0 | 无 |
| 已有文件修改 | 0 | 无 |
| 重试 | 0 | 无 |
| ZIP 打包 | 0 | 无 |

---

## 12. 验收对照与阶段判定

| 验收标准 | 结果 | 证据 |
|---|---|---|
| 执行前 ADB 只读门禁通过 | PASS | `topResumedActivity`、`mCurrentFocus` 为游戏 AppActivity；PID 4631；`engines.list` 空 |
| 生产模块哈希与基线一致 | PASS | 6 个模块 SHA-256 执行前后均与基线一致 |
| 目标输出文件执行前不存在 | PASS | ADB `ls` 返回 `No such file or directory` |
| 脚本仅在目标包名放行，`currentActivity()` 仅诊断 | PASS | 授权前后 `currentPackage=com.ninestudio.qycs.cn`；包名门禁 `TARGET_GAME`；Activity 仅诊断 |
| 自动授权只点系统授权按钮 | PASS | auto.js 找到「立即开始」、点击结果 `true`、最终返回 `true`；游戏输入 0 |
| `captureScreen()` 只调用一次，同一截图用于找色/裁剪/保存 | PASS | `captureScreen` 1、`buttonTools.find` 1、`images.clip` 1、`images.save` 1，均使用同一 `captured` |
| 五点 Helper 与 Phase 3.4.25 原文完全一致 | PASS | raw Helper 严格相等 `true`；SHA-256 `43760b2b...` |
| 只调用一次生产 `buttonTools.find()`，原始 threshold 26 | PASS | `found=true`、`x=357`、`y=928`、`clicked=false`；生产日志 `原始 26 / 实际 26`；无异常 |
| 命中后裁剪按钮文字区域并经生产 `ocr.js` 识别一次 | PASS | `ocrTools.create()` 1、`ocrSession.detect(crop)` 1；`detectDurationMs=6760`；返回数组 1 项 |
| OCR 全部结果、文本、confidence、bounds 记录完整 | PASS | item0: `text="进入游戏"`、`confidence=0.517578125`、局部 `Rect(23,17-176,51)`、屏幕 `[283,907,436,941]`；`allTexts=["进入游戏"]` |
| 识别到完整目标文字「进入游戏」且未用部分文字/异常冒充 | PASS | 单条 item 精确 `text === "进入游戏"`；命中数 1；无拼接/无纠错/无部分文字命中 |
| 文字区域与按钮位置相符 | PASS | OCR 屏幕框 `[283,907,436,941]` 完全位于历史按钮框 `[255,886,464,969]` 与本次绿色框 `[256,887,464,964]` 内，边距均 ≥20px |
| 资源释放正确 | PASS | `CROP_RECYCLE_OK: true`、`OCR_RELEASE_OK: true`、错误均 `none`；`captureScreen` 原图未手动回收；执行后 `engines.list` 为空 |
| 截图有效且可辨识 | PASS | PNG 签名正确、Pillow 可解码、RGBA、720×1280；登录页与按钮文字清晰 |
| 游戏输入 0、生产代码修改 0、重试 0 | PASS | 控制台日志与 Git 基线→最终 diff 复核 |
| 最终 GitHub 仅新增四个文件 | PASS | 基线 `5c5c8d6...` 到最终 HEAD 仅新增测试脚本、截图、JSON、本报告；无已有文件修改（最终 Compare 在交付回报中复核） |

**阶段判定：PASS。** 依据任务书：找色命中且 OCR 完整精确识别「进入游戏」，文字区域与按钮位置相符，证据完整、资源释放正常、无重试、无游戏输入。**置信度原始值为 `0.517578125`，是否设置更高阈值由架构师审核；即便 PASS，也不代表真实游戏点击已获批准。**

---

## 13. 文件哈希与提交范围

### 13.1 四个新增文件

| 文件 | bytes | SHA-256 |
|---|---:|---|
| `tests/phase-3.4.27-ocr-cross-check.js` | 27,069 | `0423ccbae85235a0994eed64ceb0a69d7323e3c3287e02c0e1ace65ba499533f` |
| `evidence/phase-3.4.27-screen.png` | 1,091,075 | `638c513c646453227191ac9813703eff96309737006ab9b9ca419f9ece47bc7c` |
| `evidence/phase-3.4.27-result.json` | 90,683 | `093f4017de48362e3a7545c72850392669cf041e66b8959db0f6a206ca922250` |
| `reports/phase-3.4.27-ocr-cross-check.md`（本报告） | 见交付回报 | 见交付回报（提交后计算） |

### 13.2 Git 提交

- 基线 HEAD：`5c5c8d69d6a72bbe5ad50b90e9c7dd66a0347ea7`
- 证据提交：`82563253729385bd51f65c464c0ee3f76fb7ff6a`
- 证据 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/5c5c8d69d6a72bbe5ad50b90e9c7dd66a0347ea7..82563253729385bd51f65c464c0ee3f76fb7ff6a
- 报告随后续提交入库；最终 HEAD、最终 Compare 与报告文件 SHA-256 在交付回报中提供。
- 未修改生产文件、已有测试、历史 Helper 或既有证据；未打包 ZIP。

---

**阶段边界**：本阶段仅验证当前设备当前画面下五点模板定位与 OCR 按钮文字语义交叉验证；未验证跨帧/跨分辨率/跨设备泛化，未验证更高置信度阈值，未批准真实游戏按钮点击，也未把任何 OCR 或找色参数写入生产模块。
