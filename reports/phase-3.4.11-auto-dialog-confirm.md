# Phase 3.4.11：截图授权弹窗消失确认——有限轮询修正与独立设备验证报告

## 1. 结论摘要

**验证结果：PASS 条件全部满足（本阶段只修改 `auto.js`，最终裁定由 ChatGPT 审核）。**

- 已按任务书修改 `auto.js`：保留原自动授权流程，只在 `granted === true`、点击线程无异常、`clickDone === true` 后，使用 `textMatches(/允许|立即开始|统一/).findOnce()` 做有限轮询确认授权弹窗消失。
- 唯一一次 `engines.run_file()` 已成功完成：`executionId=4`、`scriptExecutionId=4`、`status=finished`、`durationMs=3720`、`consoleCount=17`、`consoleTruncated=false`、`isError=false`。
- **真实系统截屏授权弹窗流程已验证**：
  - 自动找到授权按钮 **“立即开始”**；
  - `btn.click()` 返回 **true**，`clickDone=true`，无 `clickError`；
  - `requestScreenCapture()` 返回 **true**（日志 `[AUTO] 截屏权限请求成功`）；未走“已有截图权限，跳过申请”分支；
  - 授权按钮消失确认：
    - 第 1 次 `findOnce()` → **null**，`consecutiveNull=1`，`queryCostMs=324`；
    - 第 2 次 `findOnce()` → **null**，`consecutiveNull=2`，`queryCostMs=16`；
    - 连续两次 null 达成，确认弹窗已消失；
  - 确认耗时 **498ms**（日志 `elapsedMs=498, queries=2, consecutiveNull=2`，上限 3000ms、间隔约 150ms）；
  - `auto.js` 最终返回 **true**；测试脚本 `[P3411] AUTO_RETURN_VALUE: true`、`[P3411] STATUS: AUTO_RETURNED_TRUE`。
- 执行后 `engines.list` 为 `count=0`，无残留脚本；设备上的 `auto.js` 与测试脚本哈希与本地一致。
- 未启动游戏、未点击任何游戏按钮、未运行 OCR、未调用 `button.find()/button.click()`、未运行 `main.js`、未使用 ADB 输入、未修改无障碍设置、未重启 Bot.js、未重试 `run_file`、未打 ZIP。

---

## 2. 修改前 `auto.js` 与修改后差异

### 2.1 哈希

| 项目 | 大小 | MD5 | SHA-256 |
|---|---:|---|---|
| 修改前 `auto.js`（基线 f7cc838） | 2865 bytes | `c97cce8673c9369d2e05a6e4181c3c87` | `a8cb20ae97fa98dd5e1c38d3fb6f93541d3d3dc5e2e5c2d658049c882e2bd5f9` |
| 修改后 `auto.js` | 5459 bytes | `551d7f2a5db4171273f30808a1dc8010` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` |
| 设备 `/storage/emulated/0/botjs/mcp/auto.js` | 5459 bytes | `551d7f2a5db4171273f30808a1dc8010` | `aa4a65a8f3fbf908fb6210f266192b39e9b57bfd053c478efb8ad1a48522beb2` |

### 2.2 唯一修改的生产文件

- **修改：`auto.js`**
- 未修改：`main.js`、`image.js`、`button.js`、`ocr.js`、`input.js` 及其他任何生产代码。

### 2.3 修改内容说明

保留原有流程：
- `auto.waitFor()`
- `auto.setWindowFilter(function (w) { return true; })`
- `$images.getScreenCaptureOptions()` 已有权限检查（保留原行为，新增最终返回日志）
- 子线程 `textMatches(/允许|立即开始|统一/).findOne(AUTH_WAIT_MS=20000)`
- 优先 `btn.click()`，失败时 `btn.clickCenter()`
- 主线程 `sleep(300)` 后 `requestScreenCapture()`
- `worker.join(3000)`

新增确认逻辑（只在授权申请成功后执行）：
- 顶部新增 `let` 常量：`CONFIRM_TIMEOUT_MS = 3000`、`CONFIRM_INTERVAL_MS = 150`、`CONFIRM_REQUIRED_NULL_COUNT = 2`；
- 在 `granted === true`、`clickError == null`、`clickDone === true` 之后进入确认；
- 使用 `textMatches(/允许|立即开始|统一/).findOnce()`；
- 每次查询间隔约 150ms，最多等待 3000ms；
- 必须连续两次查询返回 `null` 才确认弹窗消失；
- 再次找到授权按钮时连续 null 计数清零；
- 超时未确认则记录错误并返回 `false`；
- 不使用 `findOne()` 做消失确认，不增加新模块/配置中心/状态机，不无限循环；
- 记录 `CONFIRM_QUERY`（index、elapsedMs、result、consecutiveNull、queryCostMs）以及最终确认耗时和最终返回值。
- 代码仅使用 `let`，未使用 `const` 或 `var`。

### 2.4 修改前后完整 diff

```diff
diff --git a/auto.js b/auto.js
index c73d13f..6def61a 100644
--- a/auto.js
+++ b/auto.js
@@ -6,6 +6,9 @@
  */
 
 let AUTH_WAIT_MS = 20000;
+let CONFIRM_TIMEOUT_MS = 3000;
+let CONFIRM_INTERVAL_MS = 150;
+let CONFIRM_REQUIRED_NULL_COUNT = 2;
 
 module.exports = function () {
 
@@ -25,6 +28,7 @@ module.exports = function () {
             let existing = $images.getScreenCaptureOptions();
             if (existing !== null && typeof existing === "object") {
                 log("[AUTO] 当前引擎已有截图权限，跳过申请");
+                log("[AUTO] 最终返回: true");
                 return true;
             }
         } catch (e) {
@@ -81,16 +85,70 @@ module.exports = function () {
 
     if (clickError != null) {
         log("[AUTO] ERROR: 授权点击线程异常: " + clickError);
+        log("[AUTO] 最终返回: false");
+        return false;
     }
 
     log("[AUTO] 子线程点击状态: " + clickDone);
 
     if (!granted) {
         log("[AUTO] ERROR: 截屏权限请求失败");
+        log("[AUTO] 最终返回: false");
+        return false;
+    }
+
+    if (!clickDone) {
+        log("[AUTO] ERROR: 授权按钮点击未成功");
+        log("[AUTO] 最终返回: false");
         return false;
     }
 
     log("[AUTO] 截屏权限请求成功");
+    log("[AUTO] 授权弹窗消失确认开始: maxWaitMs=" + CONFIRM_TIMEOUT_MS + ", intervalMs=" + CONFIRM_INTERVAL_MS + ", requiredConsecutiveNull=" + CONFIRM_REQUIRED_NULL_COUNT);
+
+    let confirmStart = Date.now();
+    let confirmQueryIndex = 0;
+    let consecutiveNull = 0;
+    let dialogGone = false;
+
+    while ((Date.now() - confirmStart) <= CONFIRM_TIMEOUT_MS) {
+        confirmQueryIndex = confirmQueryIndex + 1;
+        let queryStart = Date.now();
+        let elapsedMs = queryStart - confirmStart;
+        let currentBtn = textMatches(/允许|立即开始|统一/).findOnce();
+        let queryCostMs = Date.now() - queryStart;
+
+        if (currentBtn == null) {
+            consecutiveNull = consecutiveNull + 1;
+            log("[AUTO] CONFIRM_QUERY: index=" + confirmQueryIndex + ", elapsedMs=" + elapsedMs + ", result=null, consecutiveNull=" + consecutiveNull + ", queryCostMs=" + queryCostMs);
+            if (consecutiveNull >= CONFIRM_REQUIRED_NULL_COUNT) {
+                dialogGone = true;
+                break;
+            }
+        } else {
+            consecutiveNull = 0;
+            let btnText = "";
+            try {
+                btnText = currentBtn.text();
+            } catch (eText) {
+                btnText = "<text_error>";
+            }
+            log("[AUTO] CONFIRM_QUERY: index=" + confirmQueryIndex + ", elapsedMs=" + elapsedMs + ", result=FOUND, text=" + btnText + ", consecutiveNull=0, queryCostMs=" + queryCostMs);
+        }
+
+        if ((Date.now() - confirmStart) + CONFIRM_INTERVAL_MS > CONFIRM_TIMEOUT_MS) {
+            break;
+        }
+        sleep(CONFIRM_INTERVAL_MS);
+    }
+
+    let confirmElapsedMs = Date.now() - confirmStart;
+    if (!dialogGone) {
+        log("[AUTO] ERROR: 授权弹窗消失确认超时: elapsedMs=" + confirmElapsedMs + ", queries=" + confirmQueryIndex + ", consecutiveNull=" + consecutiveNull + ", finalReturn=false");
+        return false;
+    }
 
+    log("[AUTO] 授权弹窗已消失确认: elapsedMs=" + confirmElapsedMs + ", queries=" + confirmQueryIndex + ", consecutiveNull=" + consecutiveNull + ", requiredConsecutiveNull=" + CONFIRM_REQUIRED_NULL_COUNT);
+    log("[AUTO] 最终返回: true");
     return true;
 };
```

---

## 3. 设备版本、执行环境与部署检查

| 项目 | 值 |
|---|---|
| Bot.js | Bot.js Pro 1.0.5 / Rhino 第一代 |
| Android | Android 12 / SDK32 |
| 模拟器 | MuMu 720×1280 |
| 无障碍设置（只读检查，未修改） | `enabled_accessibility_services = org.autojs.autojs6/org.autojs.autojs.core.accessibility.AccessibilityServiceUsher:org.botjs.app/com.google.android.accessibility.selecttospeak.SelectToSpeakService`；`accessibility_enabled = 1` |
| 执行前 `engines.list` | `count=0`、`executions=[]` |
| 测试脚本 | `tests/phase-3.4.11-auto-dialog-confirm.js`，639 bytes，MD5 `9daf11f95b4cdbf3d0be754a9c31f986`，SHA-256 `d2ac72f51db8ceffbd33f1c6132ef01467aaeefaa0b846909024fe2e5b9f0a20` |
| 部署校验 | 设备 `/storage/emulated/0/botjs/mcp/auto.js` 与 `/storage/emulated/0/botjs/mcp/phase-3.4.11-auto-dialog-confirm.js` 的 `ls -l`、`md5sum`、`sha256sum` 均与本地一致 |
| 测试脚本内容 | 只 `require("auto.js")` 并调用一次，记录 `[P3411] START`、`AUTO_RETURN_VALUE`、`STATUS`、`END`；不运行 `main.js` |

---

## 4. 唯一一次执行与真实授权弹窗验证

### 4.1 执行摘要

- MCP 会话：`5d248514-8f36-4dad-be05-45de16d8d569`
- 请求：`tools/call engines {"op":"run_file","path":"phase-3.4.11-auto-dialog-confirm.js"}`
- 响应：HTTP 200；`isError=false`；SSE 1 个 data 事件；完整原始 SSE 与解析响应保存于 `evidence/phase-3.4.11-runtime.raw.json` 的 `execution.rawSseResponse` / `execution.parsedResponse`。
- 执行摘要：`executionId=4`、`scriptExecutionId=4`、`name=phase-3.4.11-auto-dialog-confirm.js`、`engine=rhino`、`workingDirectory=/storage/emulated/0/botjs/mcp`、`status=finished`、`waited=true`、`waitMs=60000`、`durationMs=3720`、`resultReported=false`、`consoleCount=17`、`consoleTruncated=false`。
- 未出现 `[AUTO] 当前引擎已有截图权限，跳过申请`，说明**本轮不是已有权限跳过路径**；实际出现 `请求截屏权限`、`找到授权按钮: 立即开始`、`点击结果: true`、`截屏权限请求成功`，真实走过了系统授权弹窗流程。

### 4.2 授权按钮自动点击日志（关键行）

| id | 本地时间（+08:00） | 日志 |
|---:|---|---|
| 80 | 11:56:33.467 | `[AUTO] 开始自动授权` |
| 81 | 11:56:33.480 | `[AUTO] 等待系统授权按钮（最多 20000ms）` |
| 82 | 11:56:33.777 | `[AUTO] 请求截屏权限` |
| 83 | 11:56:34.990 | `[AUTO] 找到授权按钮: 立即开始` |
| 84 | 11:56:35.002 | `[AUTO] 点击结果: true` |
| 85 | 11:56:35.668 | `[AUTO] 子线程点击状态: true` |
| 86 | 11:56:35.669 | `[AUTO] 截屏权限请求成功` |

- 自动找到按钮“立即开始”：**成功**；
- `btn.click()` 返回 **true**（未走 `clickCenter` 回退）；
- 点击线程无异常（无 `clickError` 日志）；
- `requestScreenCapture()` 返回 **true**（通过 `if (!granted)` 并打印“截屏权限请求成功”）。

### 4.3 `findOnce()` 每次查询结果及时间、连续两次 null 的确认过程

确认开始日志（id 87，11:56:35.670）：
```text
[AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2
```

| 查询序号 | 日志时间（+08:00） | 内部 elapsedMs | 查询耗时 queryCostMs | 结果 | consecutiveNull |
|---:|---|---:|---:|---|---:|
| 1 | 11:56:35.997 | 0 | 324 | **null** | 1 |
| 2 | 11:56:36.168 | 481 | 16 | **null** | 2 |

确认完成日志（id 90，11:56:36.170）：
```text
[AUTO] 授权弹窗已消失确认: elapsedMs=498, queries=2, consecutiveNull=2, requiredConsecutiveNull=2
```

说明：
- 第 1 次 `findOnce()` 返回 `null`，连续 null 计数 = 1；
- 间隔约 150ms 后第 2 次 `findOnce()` 返回 `null`，连续 null 计数 = 2，达到 `requiredConsecutiveNull=2`，确认授权弹窗已消失；
- 实际只用了 2 次查询、确认耗时 **498ms**，小于 3000ms 上限，未超时；
- “再次找到授权按钮时清零连续 null 计数”逻辑已写入，但本次实际流程中两次均为 null，未触发清零分支；
- 未使用 `findOne()` 做消失确认；
- **边界说明：** `findOnce()` 可重复轮询及系统授权弹窗消失时序没有官方 API 保证；以上仅是 Bot.js Pro 1.0.5 / Rhino 第一代 / MuMu 720×1280 / Android 12 本次设备实测结果，不写成官方保证。

### 4.4 最终返回值

| id | 时间（+08:00） | 日志 |
|---:|---|---|
| 91 | 11:56:36.170 | `[AUTO] 最终返回: true` |
| 92 | 11:56:36.171 | `[P3411] AUTO_RETURN_VALUE: true` |
| 93 | 11:56:36.172 | `[P3411] STATUS: AUTO_RETURNED_TRUE` |
| 94 | 11:56:36.172 | `[P3411] END` |

- `auto.js` 最终返回：**true**；
- 测试脚本收到返回值：**true**；状态：`AUTO_RETURNED_TRUE`。

### 4.5 耗时记录

| 区间 | 耗时 |
|---|---:|
| 请求截屏权限日志 → 找到授权按钮日志 | 1213ms |
| 找到授权按钮日志 → 点击结果日志 | 12ms |
| 点击结果日志 → 权限请求成功日志 | 667ms |
| 确认开始日志 → 第 1 次查询日志 | 327ms |
| 第 1 次查询日志 → 第 2 次查询日志 | 171ms |
| **授权弹窗消失确认内部耗时（auto.js 记录）** | **498ms** |
| auto 开始日志 → 最终返回日志 | 2703ms |
| 引擎整体执行耗时 `durationMs` | 3720ms |

---

## 5. 唯一一次执行的完整日志与原始响应

完整原始 SSE 响应（17879 bytes）及解析后的 17 条 console 对象保存在 `evidence/phase-3.4.11-runtime.raw.json` 的 `execution.rawSseResponse` / `execution.parsedResponse`。全部 17 条控制台日志如下：

| id | 本地时间（+08:00） | 完整日志文本 |
|---:|---|---|
| 78 | 11:56:33.420 | `开始运行[/storage/emulated/0/botjs/mcp/phase-3.4.11-auto-dialog-confirm.js]` |
| 79 | 11:56:33.438 | `[P3411] START` |
| 80 | 11:56:33.467 | `[AUTO] 开始自动授权` |
| 81 | 11:56:33.480 | `[AUTO] 等待系统授权按钮（最多 20000ms）` |
| 82 | 11:56:33.777 | `[AUTO] 请求截屏权限` |
| 83 | 11:56:34.990 | `[AUTO] 找到授权按钮: 立即开始` |
| 84 | 11:56:35.002 | `[AUTO] 点击结果: true` |
| 85 | 11:56:35.668 | `[AUTO] 子线程点击状态: true` |
| 86 | 11:56:35.669 | `[AUTO] 截屏权限请求成功` |
| 87 | 11:56:35.670 | `[AUTO] 授权弹窗消失确认开始: maxWaitMs=3000, intervalMs=150, requiredConsecutiveNull=2` |
| 88 | 11:56:35.997 | `[AUTO] CONFIRM_QUERY: index=1, elapsedMs=0, result=null, consecutiveNull=1, queryCostMs=324` |
| 89 | 11:56:36.168 | `[AUTO] CONFIRM_QUERY: index=2, elapsedMs=481, result=null, consecutiveNull=2, queryCostMs=16` |
| 90 | 11:56:36.170 | `[AUTO] 授权弹窗已消失确认: elapsedMs=498, queries=2, consecutiveNull=2, requiredConsecutiveNull=2` |
| 91 | 11:56:36.170 | `[AUTO] 最终返回: true` |
| 92 | 11:56:36.171 | `[P3411] AUTO_RETURN_VALUE: true` |
| 93 | 11:56:36.172 | `[P3411] STATUS: AUTO_RETURNED_TRUE` |
| 94 | 11:56:36.172 | `[P3411] END` |

---

## 6. 执行前后 `engines.list` 与残留检查

| 项目 | 执行前 | 执行后 |
|---|---|---|
| `engines.list` | `{"count":0,"executions":[]}` | `{"count":0,"executions":[]}` |
| 残留执行 | 0 | 0 |

- 设备上 `auto.js` 与测试脚本执行后 SHA-256 仍分别为 `aa4a65a8...` 与 `d2ac72f5...`，与部署时一致；
- 执行后无残留脚本，仅执行一次 `run_file`，无重试。

---

## 7. 验收标准核对

| PASS 条件 | 结果 | 证据 |
|---|---|---|
| 自动点击授权按钮成功 | **通过** | `[AUTO] 找到授权按钮: 立即开始`；`点击结果: true`；`子线程点击状态: true`；无 clickError |
| `requestScreenCapture()` 返回 true | **通过** | `[AUTO] 截屏权限请求成功`；未进入 `if (!granted)` 分支；未走已有权限跳过分支 |
| 两次连续 `findOnce()` 返回 null | **通过** | 查询 1 null → consecutiveNull=1；查询 2 null → consecutiveNull=2；`授权弹窗已消失确认: elapsedMs=498, queries=2, consecutiveNull=2` |
| `auto.js` 最终返回 true | **通过** | `[AUTO] 最终返回: true`；`[P3411] AUTO_RETURN_VALUE: true`；`STATUS: AUTO_RETURNED_TRUE` |
| 授权消失确认有明确耗时记录 | **通过** | `elapsedMs=498`（auto.js 内部记录），并记录各次查询耗时与日志时间 |
| 只有一次 `run_file`，执行结束无残留 | **通过** | `executionId=4`；执行前/后 `engines.list count=0` |
| 没有游戏输入和其他未授权操作 | **通过** | 见第 8 节操作计数 |

**BLOCKED 条件检查：** 未发生（按钮点击成功、权限申请成功、连续两次 null 确认成功、未超时、无意外弹窗、真实授权流程已由日志证明）。

---

## 8. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---:|
| `engines.run_file` | **1**（executionId=4，scriptExecutionId=4，finished） |
| 第二次 `engines.run_file` 尝试 | 0 |
| `engines.list` 只读检查 | 2（执行前/后均 count=0） |
| `auto.js` 调用 | 1 |
| 内部 `requestScreenCapture()`（经 auto.js） | 1 |
| 确认轮询 `findOnce()` 调用 | 2 |
| `captureScreen()` | 0 |
| 运行 `main.js` | 0 |
| 启动/操作游戏 | 0 |
| `button.find()` / `button.click()` | 0 / 0 |
| OCR | 0 |
| ADB 输入 | 0 |
| ADB push 文件 | 2（`auto.js`、测试脚本） |
| 修改系统设置/无障碍设置 | 0 / 0 |
| 重启 Bot.js | 0 |
| 修改生产代码文件数 | 1（仅 `auto.js`） |
| 修改其他生产代码（main.js/image.js/button.js/ocr.js/input.js） | 0 |
| 打包 ZIP | 否 |

---

## 9. 未完成事项 / 遗留问题

1. **多点找色 `#92dd48` 原生异常仍未解决**：Phase 3.4.10 五组直接调用未复现；本阶段未修改 `image.js`/`button.js`/`main.js`，该问题保持开放，等待 ChatGPT 后续安排。
2. 本阶段仅验证 `auto.js` 授权弹窗消失确认；未运行 `main.js`，未进行真实游戏按钮点击或完整流程验证。
3. `findOnce()` 重复轮询与系统授权弹窗消失确认仅为本次设备实测结果；官方文档未明确保证重复调用或系统弹窗时序。不同设备/系统版本的时序适配需后续按需评估。
4. 授权确认参数（3000ms 上限、150ms 间隔、连续两次 null）本次实测通过，未做参数调整或重试。

---

## 10. 新增/修改交付文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `auto.js` | **修改** | 增加授权后有限轮询确认逻辑（只使用 `let`） |
| `tests/phase-3.4.11-auto-dialog-confirm.js` | 新增 | 只调用 `auto.js` 的独立设备验证脚本 |
| `evidence/phase-3.4.11-runtime.raw.json` | 新增 | 完整原始 SSE 响应、17 条日志、修改前后 diff、部署哈希、执行前后 engines.list |
| `evidence/phase-3.4.11-result.json` | 新增 | 结构化验证结果、逐项验收、耗时、操作计数、遗留问题 |
| `reports/phase-3.4.11-auto-dialog-confirm.md` | 新增 | 本报告 |

除 `auto.js` 外未修改任何生产代码或已有文件；未打 ZIP。
