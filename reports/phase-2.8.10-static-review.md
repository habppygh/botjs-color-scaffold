# Phase 2.8.10.1 静态审核报告：授权幂等性测试失败门禁修正

日期：2027-01-01（UTC+8）
依据：ChatGPT 对 Phase 2.8.10 静态准备的 NEEDS CHANGES 裁定及 Phase 2.8.10.1 任务书
阶段状态：**静态修正完成，等待 ChatGPT 重新审核；尚未批准设备执行，未运行设备脚本**

---

## 1. 本阶段修正的问题

ChatGPT 指出原 Phase 2.8.10 测试脚本存在三个控制流程问题：

1. 第一次 `autoAuth()` 失败后仍会执行第二次调用，可能重复触发授权申请；
2. 模块加载检查使用 `autoAuth == null`，当返回值不是函数时仍可能进入调用分支；
3. `autoAuth()` 调用没有 try/catch，异常时无法输出统一汇总和最终失败标记。

本轮只修改测试脚本和本静态报告，不修改任何生产代码；README 本轮不改。

---

## 2. 修改文件

| 文件 | 变更 | 大小 | MD5 |
|---|---|---|---|
| `tests/phase-2.8.10-auto-auth-idempotent.js` | 按 2.8.10.1 要求重写门禁与异常收尾 | 5075 B | `5E762C9F34FB52B183C3F3E0DA37A889` |
| `reports/phase-2.8.10-static-review.md` | 更新为 2.8.10.1 静态审核报告 | 本文件 | — |

未修改：`auto.js`、`main.js`、`app.js`、`input.js`、`image.js`、`README.md`。

---

## 3. 控制流程（对照 2.8.10.1 要求）

文件：`tests/phase-2.8.10-auto-auth-idempotent.js`

### 3.1 模块加载门禁

- 第 32–36 行：`require("auto.js")` 放在 try/catch 中；
- 第 38 行：`let moduleOk = typeof autoAuth === "function";`
- 第 40–42 行：如果不是函数，记录加载失败/返回值非函数；
- 第 44 行：检查“模块加载：require('auto.js') 成功且为 function”；
- 第 46 行：`if (moduleOk)` 才允许进入授权调用流程；模块不是函数时不会调用 `autoAuth()`。

### 3.2 第一次调用门禁

- 第 52–57 行：第一次 `autoAuth()` 放在 try/catch 中，异常记录到 `firstError`；
- 第 59 行：严格检查 `firstError == null && firstResult === true`；
- 第 64–70 行：只读查询 `$images.getScreenCaptureOptions()`，同样放在 try/catch 中；
- 第 72 行：检查返回值严格为 object（非 null 且 `typeof === "object"`）；
- 第 74 行：`firstGateOk = firstError == null && firstResult === true && firstOptionsError == null && optionsAfterFirstObject`；
- 第 76–78 行：`if (!firstGateOk)` 时只记录“第一次授权门禁未通过，停止后续授权”，不进入 else 分支，因此**不会执行第二次 `autoAuth()`**。

### 3.3 第二次调用门禁

- 第 84–89 行：第二次 `autoAuth()` 放在 try/catch 中，异常记录到 `secondError`；
- 第 91 行：严格检查 `secondError == null && secondResult === true`；
- 第 96–102 行：只读查询 `$images.getScreenCaptureOptions()`，放在 try/catch 中；
- 第 104 行：检查返回值严格为 object；
- 第 106 行：`secondGateOk = secondError == null && secondResult === true && secondOptionsError == null && optionsAfterSecondObject`；
- 第 108–110 行：`if (!secondGateOk)` 时只记录“第二次授权门禁未通过，停止截图”，不进入截图分支；
- 脚本没有第三次 `autoAuth()` 调用。

### 3.4 截图与图片释放

- 只有 `firstGateOk === true` 且 `secondGateOk === true` 才进入截图分支（第 111–138 行）；
- `captureScreen("/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-idempotent-shot.png")`；
- `images.read(shotPath)` 后若 `img != null`，用 try/finally 保证无论取宽高是否异常都执行 `img.recycle()`（第 128–131 行）；
- 校验宽严格等于 720、高严格等于 1280；异常记录到 `captureError`，检查项失败但不会中断最终汇总。

### 3.5 统一收尾

- 第 142 行：始终输出 `[TEST] 通过: X，失败: Y`；
- 第 144–148 行：只有 `passCount === 6 && failCount === 0` 输出 `[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS`，否则输出 `[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_FAILED`；
- 模块加载失败、第一次失败、第二次失败、截图异常都会走到统一汇总与 FAILED 标记。

---

## 4. 静态检查结果

执行目录：`D:\botjs\rhino`

| 检查项 | 命令/方式 | 结果 |
|---|---|---|
| 语法检查 | `node --check tests/phase-2.8.10-auto-auth-idempotent.js` | exit 0，PASS |
| 没有 `const` / `var` | 正则 `\b(const|var)\b` | NONE，PASS |
| 没有 Node.js API | 正则 `\bprocess\.|\bBuffer\b|require\("fs"\)|require\("path"\)` | NONE，PASS |
| `autoAuth()` 最多两次 | `Select-String -Pattern 'autoAuth\(\)'` | 仅 2 处：第 53 行、第 85 行，PASS |
| 第二次仅在第一次通过后到达 | 代码结构第 46、74、76、78 行 | 嵌套在 `moduleOk` 和 `firstGateOk` 的 else 分支内，PASS |
| 不出现直接权限申请/释放 API | 正则 `\brequestScreenCapture\b|stopScreenCapture` | NONE，PASS |
| 无绕过 auto.js 的权限申请 | 同上 | NONE，PASS |
| `images.read()` 非空图片释放 | 第 117 行读取；第 128–131 行 try/finally 内 `img.recycle()` | PASS |
| 统一成功/失败标记 | 第 144–148 行 | SUCCESS/FAILED 二选一，PASS |
| 生产代码未修改 | `git diff --name-only`（提交前核对） | 仅 `tests/phase-2.8.10-auto-auth-idempotent.js` 和本报告，PASS |

---

## 5. 当前阶段边界

- 本阶段**尚未运行**任何设备脚本，**尚未部署**到设备，**尚未调用**权限申请 API 或截图 API。
- 未修改 `auto.js` 等任何生产代码。
- 等待 ChatGPT 重新审核 Phase 2.8.10.1；只有审核通过并批准后，才按任务书在设备上执行一次 Phase 2.8.10 测试脚本。
- 若设备阶段卡住：按用户要求自行使用 ADB 截图排查，不要求用户手动点授权；不盲目重复申请/连续重跑；修复生产代码需另开阶段重新审核。
