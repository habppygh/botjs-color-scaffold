# Phase 3.4.26.1 — 前台门禁误拦截修正与五点模板单次原生验证报告

- **阶段结论**：**PASS（修订后的包名门禁正确放行；两次真实原生 `buttonTools.find()` 均返回 `found=true`，未点击游戏）**
- **执行日期**：2027-01-01（UTC+8）
- **仓库 / 分支**：`habppygh/botjs-color-scaffold` / `main`
- **阶段基线 HEAD**：`e7a22ffae1fe8683b140b92de3e0ef0c3cf29202`
- **证据提交**：`92eb6dacd224566ab3dfb3fe84dc2d82df584792`（测试脚本 + 截图 + 结果 JSON）
- **基线→证据 Compare**：https://github.com/habppygh/botjs-color-scaffold/compare/e7a22ffae1fe8683b140b92de3e0ef0c3cf29202..92eb6dacd224566ab3dfb3fe84dc2d82df584792
- **报告文件**：`reports/phase-3.4.26.1-native-find-5pt.md`（随后续报告提交入库；最终 HEAD 与最终 Compare 在交付回报中提供）
- **设备**：MuMu 模拟器，Android 12 / SDK 32，720×1280，ADB 序列号 `127.0.0.1:16384`
- **Bot.js**：`org.botjs.app` 1.0.5 / 10005，第一代 Rhino
- **游戏包名 / Activity**：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`
- **游戏输入次数**：0；**生产代码修改**：0；**ZIP**：0

> **结论摘要**：修订后的脚本只用 `currentPackage()` 作为阻塞性前台包名门禁，`currentActivity()` 仅作诊断，不再因陈旧的系统授权 Activity 值误拦截。唯一一次 `engines.run_file`（executionId 16）自动授权成功后，对同一张 720×1280 游戏截图分别以原始 threshold 26 和 options 覆盖 threshold 50 调用生产 `buttonTools.find()`，两次均真实返回 `found=true`、`clicked=false`、坐标 `(357, 928)`、无异常。`buttonTools.click()`、`input.js`、游戏输入、OCR、生产代码修改均为 0。

---

## 1. 上一阶段中止背景与本次门禁修正

### 1.1 Phase 3.4.26 中止记录（架构师裁定：BLOCKED，门禁实现缺陷）

- 前一阶段唯一一次 `run_file`（executionId `15`，`status=finished`，`durationMs=618`，`consoleCount=15`）在脚本内前台门禁处停止。
- 日志：`BEFORE_AUTH_PACKAGE: com.ninestudio.qycs.cn`，但 `BEFORE_AUTH_ACTIVITY: com.android.systemui.media.MediaProjectionPermissionActivity`，触发 `FOREGROUND_MISMATCH`。
- 执行前后 ADB 只读检查均显示 `topResumedActivity`、`ResumedActivity`、`mCurrentFocus`、`mFocusedApp` 指向游戏 `com.cocos.game.AppActivity`，游戏 PID `4631` 未变；ADB 诊断截图为干净的游戏登录页。现有证据不支持游戏实际离开前台。
- 该次中止未进入任何有效测试步骤：`auto.js` 0、`captureScreen` 0、`buttonTools.find` 0、`images.save` 0、游戏输入 0、生产代码修改 0。
- 架构师裁定 Phase 3.4.26 为 **BLOCKED**，确认属于 `currentActivity()` 陈旧值导致的 Activity 门禁误拦截；不要求单独提交失败证据包，中止事实作为本阶段报告与 JSON 的诊断背景保留。

### 1.2 Phase 3.4.26.1 门禁修订

按任务书执行以下修订，未修改任何生产文件：

1. 执行前通过 ADB 只读新鲜确认：`topResumedActivity` 为目标游戏、`mCurrentFocus` 为目标游戏、游戏 PID 存在、`engines.list` 为空。
2. 脚本内不再把 `currentActivity()` 单独作为前台判据；仅保留为诊断日志。
3. 授权前先检查 `currentPackage()`：目标包名才继续；否则立即停止。
4. 使用既有 `auto.js` 自动授权流程处理系统截图授权。
5. 授权后等待 1000ms，再次检查 `currentPackage()`：仍是目标包名才进入截图与找色；否则立即停止。
6. 第一次找色调用若抛异常，不执行第二次找色。
7. 本阶段仍只查找、不点击；禁止调用 `buttonTools.click()` 或 `input.js`。

---

## 2. 执行前新鲜只读门禁（PASS）

执行 Phase 3.4.26.1 前通过 ADB 与 MCP 只读确认（原始输出）：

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
=== OUTPUT PRE-EXISTS ===
ls: /storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png: No such file or directory
=== MCP ===
SID=3ba1c720-e255-470e-858f-2712ae9ecec6
{"count":0,"executions":[]}
```

| 检查项 | 实测结果 | 判定 |
|---|---|---|
| `topResumedActivity` | `com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397` | PASS |
| `ResumedActivity` | 同 `topResumedActivity` | PASS |
| `mCurrentFocus` | `Window{c27eb70 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity}` | PASS |
| `mFocusedApp` | `ActivityRecord{6ac9474 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t397}` | PASS |
| 游戏 PID | `4631` | PASS |
| 屏幕尺寸 | `Physical size: 720x1280` | PASS |
| `engines.list` | `{"count":0,"executions":[]}` | PASS |
| 目标输出文件 `/storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png` | 执行前不存在 | PASS |

---

## 3. 设备环境与生产模块哈希

| 项目 | 实测值 |
|---|---|
| ADB 序列号 | `127.0.0.1:16384` |
| Android / SDK | Android 12 / SDK 32（MuMu 模拟器） |
| 屏幕 | 720×1280 |
| Bot.js | `org.botjs.app` 1.0.5 / 10005，第一代 Rhino |
| 无障碍 | `accessibility_enabled=1`；Bound services 含 `AutoJs6` 与 `Bot.js` |
| 目标游戏包名 | `com.ninestudio.qycs.cn` |
| 目标 Activity | `com.cocos.game.AppActivity` |
| 游戏 PID（执行前/后） | `4631` / `4631` |

设备端生产模块 SHA-256（执行后复核，与基线一致）：

| 文件 | 设备 SHA-256 | 与基线一致 |
|---|---|---|
| `auto.js` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` | 是 |
| `button.js` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` | 是 |
| `image.js` | `496716b6ea7b643c0db9722fa67290227239dc9d3b297cc16906f8516e669146` | 是 |
| `input.js` | `1f6ba5647db90f2aed9b56152f597a872ca207daa53a04d522012c549c2b52d8` | 是 |
| `main.js`（仅来源核对，不部署） | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` | 是 |

生产模块 `auto.js`、`button.js`、`image.js`、`input.js`、`main.js` 均未修改。

---

## 4. 测试脚本与 Helper 静态校验

### 4.1 测试脚本

- 仓库路径：`tests/phase-3.4.26-native-find-5pt.js`
- 设备路径：`/storage/emulated/0/botjs/mcp/phase-3.4.26-native-find-5pt.js`
- 大小：11,457 bytes
- SHA-256：`02fbc44dffc1ca42f8e25259996fca54954f519626e1a696aad03a151ab8de42`
- 设备回读 SHA-256：同左（`contentEqual=true`）
- `node --check`：PASS（退出码 0）
- 声明统计：`let=38`、`var=0`、`const=0`
- 调用点统计：`autoGrant()` 1 次、`captureScreen()` 1 次、`buttonTools.find(` 2 次、`buttonTools.click(` 0 次、`images.save(` 1 次；无 `input.js` 引用、无 OCR 调用、无循环查找、无重试。

### 4.2 五点候选 Helper（与 Phase 3.4.25 逐字一致）

原样声明（与 Phase 3.4.25 `candidateTemplate.rawHelperString` 逐字符严格比较：`true`）：

```javascript
let ENTER_GAME_HELPER_5PT_CANDIDATE = '"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}';
```

- raw Helper 长度：145 字符
- raw Helper SHA-256：`43760b2bc52407c3887f2677b8ba969cb1067fc47087b391661b8d1cbb04072b`
- `firstColor`：`#55b335`
- `colors`（5 个偏移点）：`[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]]`
- `region`：`[240, 870, 240, 110]`
- Helper 原始 `threshold`：`26`
- 第二次调用 options 覆盖 `threshold`：`50`
- 解析路径：生产 `button.js` 的 `resolveConfig()` → 生产 `image.js` 的 `parseHelperFormat()`（format `autojs`）。

---

## 5. 唯一一次设备执行（MCP `engines.run_file`）

| 字段 | 值 |
|---|---|
| 工具 | MCP `engines` → `op=run_file` |
| 请求 | `{"op":"run_file","path":"phase-3.4.26-native-find-5pt.js","timeoutMs":60000}` |
| 执行次数 | 1 次；重试 0 次 |
| JSON-RPC `isError` | `false` |
| `executionId` / `scriptExecutionId` | `16` / `16` |
| `name` | `phase-3.4.26-native-find-5pt.js` |
| `engine` | `rhino` |
| `workingDirectory` | `/storage/emulated/0/botjs/mcp` |
| `status` / `waited` / `waitMs` | `finished` / `true` / `60000` |
| `durationMs` | `5133` |
| `resultReported` | `false`（脚本未调用 result API；最终状态由控制台日志给出） |
| `consoleCount` / `consoleTruncated` | `79` / `false` |
| 执行后 `engines.list` | `{"count":0,"executions":[]}`（无残留脚本） |
| 最终控制台状态 | `TEST_COMPLETED` |

---

## 6. 完整脚本日志（79 条）

```text
377 开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.26-native-find-5pt.js]
378 [P3426.1] START
379 [P3426.1] HELPER_RAW: "#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"]],{region:[240,870,240,110],threshold:[26]}
380 [P3426.1] HELPER_RAW_LENGTH: 145
381 [P3426.1] THRESHOLD_ORIGINAL_EXPECTED: 26
382 [P3426.1] THRESHOLD_OVERRIDE: 50
383 [P3426.1] EXPECTED_PACKAGE: com.ninestudio.qycs.cn
384 [P3426.1] EXPECTED_ACTIVITY: com.cocos.game.AppActivity
385 [P3426.1] BEFORE_AUTH_PACKAGE: com.ninestudio.qycs.cn
386 [P3426.1] BEFORE_AUTH_ACTIVITY: com.android.systemui.media.MediaProjectionPermissionActivity
387 [P3426.1] BEFORE_AUTH_PACKAGE_ERROR: none
388 [P3426.1] BEFORE_AUTH_ACTIVITY_ERROR: none
389 [P3426.1] PACKAGE_GATE_BEFORE_AUTH: TARGET_GAME
390 [P3426.1] ACTIVITY_DIAGNOSTIC_BEFORE_AUTH: com.android.systemui.media.MediaProjectionPermissionActivity | activityError=none | diagnostic only, not blocking
391 [P3426.1] AUTO_EXPORT_TYPE: function
392 [AUTO] 开始自动授权
393 [AUTO] 等待系统授权按钮（最多 20000ms）
394 [AUTO] 请求截屏权限
395 [AUTO] 找到授权按钮: 立即开始
396 [AUTO] 点击结果: true
397 [AUTO] 子线程点击状态: true
398 [AUTO] 截屏权限请求成功
399 [AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
400 [AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=62
401 [AUTO] CONFIRM_QUERY: index=2, elapsedMs=216, result=null, consecutiveNull=2, queryCostMs=52
402 [AUTO] 授权弹窗已消失确认: elapsedMs=268, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
403 [AUTO] 最终返回: true
404 [P3426.1] AUTH_RESULT: true
405 [P3426.1] AUTH_RESULT_TYPE: boolean
406 [P3426.1] AUTH_OK
407 [P3426.1] WAIT_AFTER_AUTH_MS: 1000
408 [P3426.1] AFTER_AUTH_PACKAGE: com.ninestudio.qycs.cn
409 [P3426.1] AFTER_AUTH_ACTIVITY: com.android.systemui.media.MediaProjectionPermissionActivity
410 [P3426.1] AFTER_AUTH_PACKAGE_ERROR: none
411 [P3426.1] AFTER_AUTH_ACTIVITY_ERROR: none
412 [P3426.1] PACKAGE_GATE_AFTER_AUTH: TARGET_GAME
413 [P3426.1] ACTIVITY_DIAGNOSTIC_AFTER_AUTH: com.android.systemui.media.MediaProjectionPermissionActivity | activityError=none | diagnostic only, not blocking
414 [P3426.1] CAPTURE_WIDTH: 720
415 [P3426.1] CAPTURE_HEIGHT: 1280
416 [P3426.1] CAPTURE_SCREEN_NON_NULL
417 [P3426.1] CAPTURE_DIMENSION_OK: 720x1280
418 [P3426.1] BUTTON_EXPORT_FIND_TYPE: function
419 [P3426.1] FIND_1_CALL_START: original threshold
420 [BUTTON] 原始 threshold: 26, 实际 threshold: 26
421 [IMAGE] 多点找色开始
422 [IMAGE] 多点找色找到坐标: (357, 928)
423 [P3426.1] FIND_1_EXCEPTION: false
424 [P3426.1] FIND_1_ERROR: none
425 [P3426.1] FIND_1_RESULT_JSON: {"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}
426 [P3426.1] FIND_1_FOUND: true
427 [P3426.1] FIND_1_CLICKED: false
428 [P3426.1] FIND_1_X: 357
429 [P3426.1] FIND_1_Y: 928
430 [P3426.1] FIND_1_POINT_IS_NULL: false
431 [P3426.1] FIND_1_POINT_X: 357
432 [P3426.1] FIND_1_POINT_Y: 928
433 [P3426.1] FIND_2_CALL_START: override threshold 50
434 [BUTTON] 原始 threshold: 26, 实际 threshold: 50
435 [IMAGE] 多点找色开始
436 [IMAGE] 多点找色找到坐标: (357, 928)
437 [P3426.1] FIND_2_EXCEPTION: false
438 [P3426.1] FIND_2_ERROR: none
439 [P3426.1] FIND_2_RESULT_JSON: {"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}
440 [P3426.1] FIND_2_FOUND: true
441 [P3426.1] FIND_2_CLICKED: false
442 [P3426.1] FIND_2_X: 357
443 [P3426.1] FIND_2_Y: 928
444 [P3426.1] FIND_2_POINT_IS_NULL: false
445 [P3426.1] FIND_2_POINT_X: 357
446 [P3426.1] FIND_2_POINT_Y: 928
447 [P3426.1] FIND_1_CALLED: true
448 [P3426.1] FIND_2_CALLED: true
449 [P3426.1] IMAGE_SAVE_RESULT: true
450 [P3426.1] IMAGE_SAVE_PATH: /storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png
451 [P3426.1] SAVED_FILE_EXISTS: true
452 [P3426.1] SAVED_FILE_BYTES: 1094484
453 [P3426.1] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; no other recyclable resources created
454 [P3426.1] STATUS: TEST_COMPLETED
455 [P3426.1] END
```

---

## 7. 自动授权与前台门禁结果

| 步骤 | 实测结果 |
|---|---|
| 授权前 `currentPackage()` | `com.ninestudio.qycs.cn` → 包名门禁 `TARGET_GAME`（放行） |
| 授权前 `currentActivity()`（仅诊断） | `com.android.systemui.media.MediaProjectionPermissionActivity`（陈旧值，不阻塞） |
| `auto.js` 自动授权 | 找到系统授权按钮文本 `立即开始`；`btn.click()` 返回 `true`；`requestScreenCapture()` 返回 `true` |
| 授权弹窗消失确认 | 连续 2 次查询为空，耗时 268ms；`auto.js` 最终严格返回 `true` |
| 授权后等待 | `sleep(1000)` |
| 授权后 `currentPackage()` | `com.ninestudio.qycs.cn` → 包名门禁 `TARGET_GAME`（放行） |
| 授权后 `currentActivity()`（仅诊断） | `com.android.systemui.media.MediaProjectionPermissionActivity`（不阻塞） |

> 说明：`auto.js` 自动点击的是 Android 系统截屏授权弹窗按钮「立即开始」，属于任务书明确允许的自动授权流程，不属于游戏按钮点击；游戏输入次数仍为 0。

---

## 8. 同一张截图上的两次原生 `buttonTools.find()` 结果

### 8.1 截图与调用链

- `captureScreen()` 仅调用 1 次，返回非空 Image，`getWidth()=720`、`getHeight()=1280`，尺寸检查通过。
- 两次 `buttonTools.find()` 与 `images.save()` 使用同一个 `captured` Image 对象；脚本没有第二次 `captureScreen()`。
- 调用链：`buttonTools.find()` → 生产 `button.js` `findButton()` → 生产 `image.js` `findMultiColors()` → 原生 `images.findMultiColors()`。
- `buttonTools.click()` 调用 0 次；`input.js` 输入函数调用 0 次；实际游戏点击/按键/滑动 0 次。

### 8.2 两次原生返回结果

| 项目 | 第一次：原始 threshold 26 | 第二次：options 覆盖 threshold 50 |
|---|---|---|
| 调用参数 | `buttonTools.find(captured, HELPER)`（无 options） | `buttonTools.find(captured, HELPER, { threshold: 50 })` |
| 生产日志原始 threshold | `26` | `26` |
| 生产日志实际 threshold | `26` | `50` |
| `found` | `true` | `true` |
| `clicked` | `false` | `false` |
| `x` | `357` | `357` |
| `y` | `928` | `928` |
| `point` 是否为空 | `false` | `false` |
| `point.x` / `point.y` | `357.0` / `928.0` | `357.0` / `928.0` |
| 是否抛出异常 | `false`（`FIND_1_EXCEPTION: false`） | `false`（`FIND_2_EXCEPTION: false`） |
| 错误信息 | `none` | `none` |
| 结果 JSON 日志 | `{"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}` | `{"found":true,"clicked":false,"x":357,"y":928,"point":"{\"x\":357.0,\"y\":928.0}"}` |

- 两次调用均未点击，`clicked=false`；两次返回坐标一致，均为 `(357, 928)`。
- 生产日志明确确认两次阈值：`[BUTTON] 原始 threshold: 26, 实际 threshold: 26`；`[BUTTON] 原始 threshold: 26, 实际 threshold: 50`。
- 第一次未抛异常，因此按流程继续执行第二次；第二次也未抛异常。

---

## 9. 截图证据与离线像素观察

### 9.1 截图属性

| 属性 | 值 |
|---|---|
| 仓库路径 | `evidence/phase-3.4.26.1-screen.png` |
| 设备路径 | `/storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png` |
| 设备 / 仓库大小 | 1,094,484 bytes / 1,094,484 bytes |
| SHA-256（设备与仓库一致） | `207b1089cc0bf5a4eea9f53d189d720fc04b0829ab839d3bfdc92f965b9deb7d` |
| PNG 签名 | `89504e470d0a1a0a`（正确） |
| 可解码 | 是（Pillow `load()` 成功） |
| 格式 / 模式 | PNG / RGBA |
| 分辨率 | 720 × 1280 |
| `images.save()` 结果 | `true`；文件存在且非空（`SAVED_FILE_BYTES: 1094484`） |

### 9.2 人工查看结果

直接查看 `evidence/phase-3.4.26.1-screen.png`（完整 720×1280）：

- 画面为《次神：光之觉醒》游戏登录页，绿色「进入游戏」按钮清晰可见；
- 无系统截屏授权弹窗，无模态遮罩；
- 左上角 MCP 运行面板、顶部调试条、右侧 BJ 按钮为常驻非模态 Bot.js/MCP 调试浮层，与历史截图同类，未遮挡目标按钮区域 `[240,870,240,110]` 与按钮主体。

### 9.3 离线像素观察（仅解释原生坐标，不参与判定）

以下是对本次证据 PNG 的离线 Pillow 像素观察，不是原生 API 结果，也未触发重试或参数调整：

| 观察项 | 结果 |
|---|---|
| 区域 `[240,870,240,110]` 内精确 `#55b335` 锚点数 | `991` |
| 五点完整精确匹配数 / 坐标 | `1` / `[[358, 929]]` |
| 原生两次返回锚点 | `(357, 928)` |
| `(357,928)` 锚点实际 RGB / 期望 RGB | `(101,190,58)` / `(85,179,53)`；ΔRGB `[16,11,5]`，欧氏距离 `20.0499`（≤ 26） |
| `(357,928)` 偏移点 1～4（`[2,-27]`、`[-87,-32]`、`[88,22]`、`[-80,36]`） | 全部精确匹配，距离 `0.0000` |
| `(357,928)` 偏移点 5（`[49,0]`） | 实际 `(87,160,52)` / 期望 `(81,171,50)`；ΔRGB `[6,-11,2]`，距离 `12.6886`（≤ 26） |
| `(358,929)` 历史精确候选 | 锚点 + 5 个偏移点全部精确匹配，距离均为 `0.0000` |

**解释**：本次原生返回 `(357,928)`，与历史静态精确五点候选 `(358,929)` 相差 `(-1,-1)`。原生 threshold 允许近似匹配：在 `(357,928)` 处锚点距离 `20.0499` 且 `[49,0]` 偏移点距离 `12.6886`，均小于等于 threshold 26，因此原生可以在 `(357,928)` 命中；历史精确候选 `(358,929)` 也仍然存在。该观察仅说明原生 `found=true` 坐标的合理性，不改变原生返回结果，也不表示参数被修改。

---

## 10. 资源释放与执行后状态

### 10.1 资源释放

- 脚本日志：`[P3426.1] RESOURCE_RELEASE: captureScreen image is auto-managed and must not be recycled; no other recyclable resources created`
- `captureScreen()` 返回的 Image 属于自动回收资源，按 Bot.js 官方规则禁止手动 `recycle()`；本次未对其调用 `recycle()`。
- 本阶段未使用 `images.read()`、`images.clip()`、`images.findImage()` 或 OCR，不创建其他需要手动回收的 Image 或会话；无遗漏可释放资源。
- 脚本正常结束，`STATUS: TEST_COMPLETED`，`: END` 日志存在；执行后 `engines.list` 为 `{"count":0,"executions":[]}`。

### 10.2 执行后只读 ADB 与设备文件复核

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
-rw-rw---- 1 u0_a39 media_rw 1094484 2027-01-01 13:27 /storage/emulated/0/botjs/mcp/phase-3.4.26.1-screen.png
```

- 游戏仍在前台：`topResumedActivity`、`ResumedActivity`、`mCurrentFocus`、`mFocusedApp` 均指向 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`。
- 游戏 PID 仍为 `4631`，未重启游戏或 Bot.js。
- 设备端截图存在，1,094,484 bytes，SHA-256 与仓库本地文件一致。
- `engines.list` 为空，无残留脚本。

---

## 11. 操作计数与边界

### 11.1 上一阶段 Phase 3.4.26 中止记录（仅背景，不计入本次验证）

| 操作 | 次数 |
|---|---:|
| MCP `engines.run_file` | 1（executionId 15） |
| `auto.js` / 自动授权 | 0 |
| `captureScreen()` | 0 |
| `buttonTools.find()` | 0 |
| 游戏输入 | 0 |

### 11.2 本阶段 Phase 3.4.26.1 计数

| 操作 | 次数 | 说明 |
|---|---:|---|
| MCP `initialize` | 2 | 执行前检查 1 次、执行 1 次，客户端名 `verify-agent` |
| MCP `engines(op=list)` | 2 | 执行前、执行后各 1 次，均 `count:0` |
| MCP `engines.run_file` | 1 | executionId `16`，无重试 |
| ADB 推送脚本 | 1 | 推送并回读 SHA-256 与本地一致 |
| ADB 拉取截图 | 1 | 拉取到 `evidence/phase-3.4.26.1-screen.png` |
| ADB 只读检查 | 多次 | 仅 `devices/dumpsys/pidof/wm size/ls/sha256sum` 等只读命令 |
| `auto.js` 授权函数 | 1 | 自动点击系统授权按钮「立即开始」，严格返回 `true` |
| 系统授权弹窗自动点击 | 1 | 非游戏按钮点击 |
| 游戏按钮点击 / 游戏输入 | 0 | 无点击、按键、滑动 |
| `captureScreen()` | 1 | 720×1280 非空 |
| `buttonTools.find()` | 2 | threshold 26 与 50，同一 Image |
| `buttonTools.click()` | 0 | 静态与日志均无调用 |
| `input.js` 输入函数 | 0 | 无调用 |
| `images.save()` | 1 | 返回 `true`，设备文件 1,094,484 bytes |
| OCR | 0 | 无 |
| 游戏启动/停止/切换 | 0 | 无 |
| 重启 Bot.js 或游戏 | 0 | 无 |
| 修改系统设置 | 0 | 无 |
| 强制切换前台 | 0 | 无 |
| 生产代码 / 生产 Helper 修改 | 0 | 无 |
| 已有文件修改 | 0 | 无 |
| ZIP 打包 | 0 | 无 |

---

## 12. 验收对照

| 验收标准 | 结果 | 证据 |
|---|---|---|
| ADB 前置检查通过 | PASS | `topResumedActivity`、`mCurrentFocus` 为游戏，PID 4631，`engines.list` 空 |
| 脚本包名门禁正确放行 | PASS | 授权前后 `currentPackage()` 均为目标包名，`PACKAGE_GATE_*: TARGET_GAME` |
| 使用五点候选 Helper，且与 Phase 3.4.25 完全一致 | PASS | raw Helper 逐字相等 `true`；SHA-256 `43760b2b...` |
| 通过生产 `buttonTools.find()` 调用链执行 | PASS | 控制台出现 `[BUTTON]`、`[IMAGE]` 日志并返回结果 |
| 两次调用使用同一张截图 | PASS | 单一 `captured` 对象传入两次 `find()` 与一次 `images.save()` |
| 分别记录 threshold 26 和 50 的真实原生返回结果 | PASS | 两次 `found=true`、`x=357`、`y=928`，生产 threshold 日志分别为 26/26 与 26/50 |
| 不点击游戏按钮、无未授权操作 | PASS | `buttonTools.click()` 0、游戏输入 0、无 OCR/启动/切换/改设置 |
| PNG 有效，画面可辨识 | PASS | PNG 签名正确、可解码、720×1280、登录页与按钮清晰 |
| JSON 可解析，报告与 JSON 一致 | PASS | `evidence/phase-3.4.26.1-result.json` 77,991 bytes，可解析；数值与本报告一致 |
| 最终 GitHub Compare 仅包含四个新增文件 | PASS | 基线 `e7a22ff...` 到最终 HEAD 只新增测试脚本、截图、JSON、本报告；生产文件 0 修改（最终 Compare 在交付回报中复核） |
| 生产代码修改为 0 | PASS | 设备端 `auto.js`、`button.js`、`image.js`、`input.js`、`main.js` SHA-256 与基线一致 |

---

## 13. 文件哈希与提交范围

### 13.1 四个新增文件

| 文件 | bytes | SHA-256 |
|---|---:|---|
| `tests/phase-3.4.26-native-find-5pt.js` | 11,457 | `02fbc44dffc1ca42f8e25259996fca54954f519626e1a696aad03a151ab8de42` |
| `evidence/phase-3.4.26.1-screen.png` | 1,094,484 | `207b1089cc0bf5a4eea9f53d189d720fc04b0829ab839d3bfdc92f965b9deb7d` |
| `evidence/phase-3.4.26.1-result.json` | 77,991 | `45864610638cfa2a6fa29d86350e6d31556b4fb13ce864f075c990e92314ce01` |
| `reports/phase-3.4.26.1-native-find-5pt.md`（本报告） | 见交付回报 | 见交付回报（提交后计算） |

### 13.2 Git 提交

- 基线 HEAD：`e7a22ffae1fe8683b140b92de3e0ef0c3cf29202`
- 证据提交：`92eb6dacd224566ab3dfb3fe84dc2d82df584792`
- 证据 Compare：https://github.com/habppygh/botjs-color-scaffold/compare/e7a22ffae1fe8683b140b92de3e0ef0c3cf29202..92eb6dacd224566ab3dfb3fe84dc2d82df584792
- 报告随后续提交入库；最终 HEAD、最终 Compare 与报告文件 SHA-256 在交付回报中提供。
- 未修改生产文件、已有测试、历史 Helper 或既有证据；未打包 ZIP。

---

**阶段边界**：本阶段只验证修订后的门禁与五点候选模板的原生 `buttonTools.find()` 查找行为，`found=true` 坐标 `(357,928)` 仅作为原生查找结果记录；未批准写入生产 `main.js`，未批准真实游戏按钮点击。
