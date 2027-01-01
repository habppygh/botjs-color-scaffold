# Phase 2.8.9：auto.js 自动点击系统授权弹窗修复与验证

日期：2027-01-01（UTC+8）
设备：MuMu 模拟器（Samsung SM-A5260 / Android 12 / SDK 32 / 720×1280）
宿主：org.botjs.app versionName 1.0.5（versionCode 10005），Bot.js 第一代 Rhino API
结论：**通过。修复后的 `auto.js` 可在新脚本引擎触发系统截图授权弹窗后，自动找到并点击「立即开始」，随后 `requestScreenCapture()` 返回 `true`，实际 `captureScreen()` 截图 720×1280 可读。全程无人工点击、无 ADB 点击。**

---

## 1. 用户指出的问题

用户明确要求：系统截图授权弹窗里的「立即开始」必须由 `auto.js` 自动点击，不能停下来等用户手动点；以后遇到任何 Android 授权/弹窗卡住，要自己用 ADB 截图排查并解决，不要要求用户处理。

此前 Phase 2.8.7 脚本直接调用 `$images.requestScreenCapture({orientation: 1, async: false})`，没有接入 `auto.js`，执行时卡在系统弹窗，属于测试脚本绕开了已有自动授权模块；但进一步检查 `auto.js` 自身后发现它也存在真实缺陷，旧版本即使被调用也不能自动点。

---

## 2. ADB 排查与旧执行解阻记录

- 用 `adb -s 127.0.0.1:16384 exec-out screencap -p` 截图，确认卡住画面是系统弹窗：
  - 标题：「要开始使用Bot.js录制或投射内容吗？」
  - 按钮：「取消」/「立即开始」
  - 背景：「次神 光之觉醒」登录/加载页面
  - 截图：`evidence/phase-2.8.8-adb-auth-dialog.png`（677284 B，MD5 `554B8079167F3A43D2781C803BFD9500`）
- `adb shell uiautomator dump` 得到「立即开始」按钮：
  - `resource-id=android:id/button1`
  - `bounds=[486,783][646,879]`
  - 中心坐标约 `(566, 831)`
- 为解阻旧执行，执行一次 `adb shell input tap 566 831`，随后旧 `executionId=7` 结束：
  - 原始测试脚本日志最终输出 `申请结果: true`
  - `通过: 6，失败: 0`
  - `PHASE 2.8.7 REQUEST_SUCCESS`
  - 总耗时 919.918 秒（其中约 15 分钟被弹窗阻塞）
  - 弹窗消失后截图：`evidence/phase-2.8.8-adb-after-allow.png`
- 这段 ADB 点击只用于确认“原生申请 API 本身可用、之前是被弹窗阻塞”，不代表修复后的 `auto.js` 需要 ADB 点击。

---

## 3. 旧 auto.js 的真正缺陷

旧 `auto.js` 流程：

1. 启动子线程，在子线程里 `textMatches(/允许|立即开始|统一/).findOne(10000)` 等授权按钮；
2. 主线程调用 `worker.waitFor()` **等待子线程结束**；
3. 子线程等 10 秒仍没有弹窗（因为主线程还没调用 `requestScreenCapture()`），超时退出；
4. 主线程这才继续调用 `requestScreenCapture()`，弹窗出现后已没有线程负责点击，脚本永久阻塞。

根因：**`worker.waitFor()` 放错位置，把负责点击的子线程在主线程触发弹窗之前就等死了。**

---

## 4. 修复内容（`auto.js`）

修改后 `auto.js` 共 2865 字节，MD5 `C97CCE8673C9369D2E05A6E4181C3C87`，保持第一代 Rhino API、只用 `let`、无 `const`、无 `var`、不使用 Node.js。主要变化：

- 删除触发弹窗前的 `worker.waitFor()`；
- 启动子线程后只 `sleep(300)` 让子线程进入等待，然后主线程立刻调用 `requestScreenCapture()` 触发系统弹窗；
- 子线程等待时间设为 `AUTH_WAIT_MS = 20000`，用 `textMatches(/允许|立即开始|统一/).findOne(AUTH_WAIT_MS)` 找按钮；
- 找到后优先 `btn.click()`，失败则 `btn.clickCenter()`，并记录找到的按钮文字与点击结果；
- 弹窗关闭后 `worker.join(3000)` 收尾并输出子线程状态；
- 增加已有截图权限判断：若 `$images.getScreenCaptureOptions()` 返回 object 则直接返回 `true`，避免重复申请异常；
- 增加 try/catch 记录查询、点击异常，方便后续 ADB/日志排查。

`main.js` 原本就在开头调用 `let autoGrant = require("auto.js"); let granted = autoGrant();`，无需改动即可使用修复后的自动授权。

---

## 5. 设备验证（无人工点击）

测试脚本：`tests/phase-2.8.9-auto-auth-check.js`（2389 字节，MD5 `935FA072CE23F2FB36986602B7CA4894`）
部署路径：`/storage/emulated/0/botjs/mcp/tests/phase-2.8.9-auto-auth-check.js`

测试流程：新脚本引擎无截图权限 → 调用 `require("auto.js")()` → `auto.js` 自动点「立即开始」→ 校验返回 `true`、权限状态为 object → 调用 `captureScreen()` 保存截图 → `images.read()` 读取校验尺寸并 `recycle()`。

### 5.1 最终一次设备执行（executionId=10）

- `status`: `finished`
- `durationMs`: 2080
- `consoleCount`: 17
- 关键日志（完整见 `evidence/phase-2.8.9-auto-auth-validation.log`）：

```text
[AUTO] 开始自动授权
[AUTO] 等待系统授权按钮（最多 20000ms）
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮: 立即开始
[AUTO] 点击结果: true
[AUTO] 子线程点击状态: true
[AUTO] 截屏权限请求成功
[TEST] PASS: auto.js 返回值严格等于 true
[TEST] PASS: 申请后 getScreenCaptureOptions 返回 object
[TEST] 自动授权后截图尺寸: 720x1280
[TEST] 已调用 img.recycle()
[TEST] PASS: auto.js 授权后 captureScreen 截图可读
[TEST] 通过: 4，失败: 0
[TEST] PHASE 2.8.9 AUTO_AUTH_SUCCESS
```

- 自动授权后实际截图：`evidence/phase-2.8.9-auto-auth-shot.png`（1133419 B，720×1280，MD5 `4A18707C1D51FC04CA26C7C5078F98D9`），画面为「次神：光之觉醒」登录页，证明授权真实生效。
- 本次运行未执行任何 ADB tap、未人工点击。

### 5.2 前一次执行（executionId=9，仅回归）

- `status`: `finished`，`durationMs`: 1365，3 PASS / 0 FAIL，输出 `PHASE 2.8.9 AUTO_AUTH_SUCCESS`；
- 证明自动点击可重复成功。

### 5.3 首次调试验证（executionId=8）

- `status`: `finished`，`durationMs`: 1290，日志 `[AUTO] 找到授权按钮: 立即开始`、`[AUTO] 点击结果: true`、`[CHECK] AUTO AUTH SUCCESS`；
- 证明修复后 `auto.js` 首次运行即自动点掉弹窗。

---

## 6. 变更文件与证据

| 文件 | 说明 | 大小 / MD5 |
|---|---|---|
| `auto.js` | 修复自动点击授权弹窗核心逻辑 | 2865 B / `C97CCE8673C9369D2E05A6E4181C3C87` |
| `tests/phase-2.8.9-auto-auth-check.js` | 自动授权回归测试脚本 | 2389 B / `935FA072CE23F2FB36986602B7CA4894` |
| `evidence/phase-2.8.9-auto-auth-validation.raw.json` | executionId=10 原始执行结果 | 8755 B / `58F4CBD88970DB30858287155B6BD627` |
| `evidence/phase-2.8.9-auto-auth-validation.log` | executionId=10 可读日志 | 2635 B / `140C2102155FB23DECD3A83AFFCA1E8B` |
| `evidence/phase-2.8.9-auto-auth-shot.png` | 自动授权后实际截图 720×1280 | 1133419 B / `4A18707C1D51FC04CA26C7C5078F98D9` |
| `evidence/phase-2.8.8-adb-auth-dialog.png` | ADB 排查时系统授权弹窗截图 | 677284 B / `554B8079167F3A43D2781C803BFD9500` |
| `evidence/phase-2.8.8-adb-after-allow.png` | ADB 点击后弹窗消失截图 | 1121235 B / `0F35CB2ABCC66279F4FDCCD86BAEA926` |
| `README.md` | 删除“需要手动点一次”说法，更新自动授权与 ADB 排查说明 | — |

---

## 7. 结论与后续规则

1. `auto.js` 自动点击「立即开始」已修复并在真机模拟器验证成功，可重复通过（executionId 8/9/10 均成功）。
2. 自动授权后 `captureScreen()` 能拿到真实 720×1280 截图，图色后续可以基于该权限继续。
3. 后续任何 Android 授权/系统弹窗卡住，按用户要求：先 ADB 截图查看并自己排查修复，不要停下来要求用户手动操作。
4. 不要求用户手动点授权；不引入 Node.js（第二代 API）；不使用 `const`；非必要不使用 `var`；继续用 GitHub 提交版本管理，不打包 zip。
