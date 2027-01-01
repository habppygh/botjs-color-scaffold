# Phase 2.8.10 静态审核报告：自动授权幂等性与主流程接入验证

日期：2027-01-01（UTC+8）
依据：ChatGPT Phase 2.8.10 任务书（Phase 2.8.9 已裁定 PASS）
阶段状态：**静态准备完成，等待 ChatGPT 审核；尚未在设备执行**

---

## 1. 本阶段改动范围

只允许新增/修改的文件：

| 文件 | 变更 | 大小 | MD5 |
|---|---|---|---|
| `tests/phase-2.8.10-auto-auth-idempotent.js` | 新增幂等性测试脚本 | 2855 B | `D3E90CC891970A80EB6E5CC92F4E76DD` |
| `reports/phase-2.8.10-static-review.md` | 本静态审核报告 | 4803 B（编辑前） | — |
| `README.md` | 仅修正 1.0.4 / 1.0.5 版本边界描述 | — | `F431482655FE1E1FF3310D23BBA7F78A` |

未修改生产代码：`auto.js`、`main.js`、`app.js`、`input.js`、`image.js` 均保持 Phase 2.8.9 提交版本（HEAD `624c78c9e5b5702cfb32a844ba1174b95170f55a`）不变。

README 修改内容：

- 准备条件中把“本项目在 1.0.4 上验证过”改为版本边界说明：历史图色验证在 1.0.4；Phase 2.8.6 起的截图权限状态查询、自动授权和实际截图验证在宿主 1.0.5（versionCode 10005）上完成。
- “目前验证过的环境”中把引擎版本拆开写明 1.0.4 历史验证与 1.0.5 截图链路验证，并注明不能把 1.0.5 结果写成 1.0.4 实测。
- “已实测通过”里自动截图授权标注为 Phase 2.8.9、宿主 1.0.5。

---

## 2. 测试脚本流程（对照任务书）

文件：`tests/phase-2.8.10-auto-auth-idempotent.js`
部署目标（获批准后）：`/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-auto-auth-idempotent.js`

流程：

1. `require("auto.js")` 加载模块并检查为 function。
2. 第一次调用 `autoAuth()`（脚本第 43 行），检查返回值严格等于 `true`；随后只读调用 `$images.getScreenCaptureOptions()`，检查返回 object。
3. 第二次调用 `autoAuth()`（脚本第 52 行），检查返回值严格等于 `true`；随后只读调用 `$images.getScreenCaptureOptions()`，检查返回 object。
4. 调用 `captureScreen("/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-idempotent-shot.png")` 截图一次，`images.read(shotPath)` 读取，检查 `img != null`、宽严格等于 720、高严格等于 1280；随后调用 `img.recycle()`。
5. 统一 PASS/FAIL 汇总，全部通过输出 `[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS`，否则输出 `AUTO_AUTH_IDEMPOTENT_FAILED`。

预期设备日志关键点（获批准后验证）：

- 第一次调用：`[AUTO] 请求截屏权限` → `[AUTO] 找到授权按钮: 立即开始` → `[AUTO] 点击结果: true` → `[AUTO] 截屏权限请求成功`（无人工点击）；
- 第二次调用：`[AUTO] 当前引擎已有截图权限，跳过申请`，不应出现第二次 `[AUTO] 请求截屏权限`；
- 测试汇总：6 项检查全部 PASS（模块加载、第一次返回 true、第一次后权限 object、第二次返回 true、第二次后权限 object、截图 720x1280 可读），`[TEST] 通过: 6，失败: 0`。

---

## 3. 静态检查结果

执行目录：`D:\botjs\rhino`

| 检查项 | 命令/方式 | 结果 |
|---|---|---|
| 语法检查 | `node --check tests/phase-2.8.10-auto-auth-idempotent.js` | exit 0，PASS |
| 没有 `const` / `var` | `Select-String -Pattern '\b(const|var)\b'` | NONE（PASS） |
| 只调用两次 `autoAuth()` | 检索 `autoAuth\(\)` | 仅第 43、52 行两次，PASS |
| 没有直接第二次申请截图权限 | 检索 `requestScreenCapture|stopScreenCapture` | 0 处，PASS |
| 没有绕过 auto.js | 检索 `$images.requestScreenCapture` / `requestScreenCapture` | 0 处，PASS |
| 没有 Node.js API | 检索 `require(` / `process.` / `Buffer` / `fs.` / `path.` | 仅第 31 行 `require("auto.js")`，无 Node.js API，PASS |
| `images.read()` 图片释放 | 检索 `images.read` / `.recycle()` | `let img = images.read(shotPath)`（第 65 行）后在同一非空分支调用 `img.recycle()`（第 77 行），PASS |
| README 版本边界 | 检查 1.0.4 / 1.0.5 说明 | 已区分历史 1.0.4 与 Phase 2.8.6–2.8.9 宿主 1.0.5，PASS |
| 生产代码未改动 | `git diff --name-only`（提交前核对） | 仅 README.md 已修改，其余生产 JS 无改动，PASS |

---

## 4. 当前阶段边界

- 本阶段**尚未运行**任何设备脚本，**尚未调用**权限申请 API 或截图 API。
- 未在设备上部署 Phase 2.8.10 脚本。
- 未修改 `auto.js` 的点击算法或生产代码。
- 等待 ChatGPT 审核静态报告；只有审核通过并批准后，才按任务书在设备上执行一次 Phase 2.8.10 脚本。
- 若设备阶段卡住：按用户要求自行使用 ADB 截图排查，不要求用户手动点授权；不盲目重复申请/连续重跑，修复生产代码需另开阶段重新审核。
