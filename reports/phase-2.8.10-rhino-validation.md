# Phase 2.8.10 设备实测报告：自动授权幂等性

日期：2027-01-01（UTC+8）
阶段状态：**设备实测通过（6 PASS / 0 FAIL）**
执行脚本：`tests/phase-2.8.10-auto-auth-idempotent.js`（GitHub HEAD `c9ec9761f5c8eb5bc589d2251fde8ebcc9c77d6c` 版本，未修改）
部署路径：`/storage/emulated/0/botjs/mcp/tests/phase-2.8.10-auto-auth-idempotent.js`

---

## 1. 执行前核对

- 本地脚本 MD5：`5E762C9F34FB52B183C3F3E0DA37A889`（与 ChatGPT 批准版本一致）；
- 设备文件大小：5075 B；
- 设备 `adb shell md5sum`：`5e762c9f34fb52b183c3f3e0da37a889  /storage/emulated/0/botjs/mcp/tests/phase-2.8.10-auto-auth-idempotent.js`，与 GitHub 审核版本一致；
- 引擎：`rhino`（第一代 Rhino）；
- 设备宿主：`org.botjs.app` versionName **1.0.5**，versionCode **10005**；
- 设备：Samsung SM-A5260（a52xq），Android 12 / SDK 32，720×1280，densityDpi 320，rotation 0，无障碍 running=true；
- 未修改 `auto.js`、`main.js`、`app.js`、`input.js`、`image.js` 等生产代码。

---

## 2. 设备执行结果

只执行一次（未手动点击、未重复运行、未额外调用授权 API）：

| 字段 | 值 |
|---|---|
| executionId | 11 |
| scriptExecutionId | 11 |
| engine | rhino |
| status | finished |
| durationMs | 1922 |
| consoleCount | 23 |
| consoleTruncated | false |
| resultReported | false |

### 完整执行链路关键日志

```text
[TEST] 开始 Phase 2.8.10.1 auto.js 授权幂等性验证
[TEST] PASS: 模块加载：require('auto.js') 成功且为 function
[TEST] 第一次调用 auto.js
[AUTO] 开始自动授权
[AUTO] 等待系统授权按钮（最多 20000ms）
[AUTO] 请求截屏权限
[AUTO] 找到授权按钮: 立即开始
[AUTO] 点击结果: true
[AUTO] 子线程点击状态: true
[AUTO] 截屏权限请求成功
[TEST] PASS: 第一次授权返回严格 true
[TEST] PASS: 第一次调用后 getScreenCaptureOptions 返回 object
[TEST] 第二次调用 auto.js
[AUTO] 开始自动授权
[AUTO] 当前引擎已有截图权限，跳过申请
[TEST] PASS: 第二次调用返回严格 true
[TEST] PASS: 第二次调用后 getScreenCaptureOptions 返回 object
[TEST] 已调用 img.recycle()
[TEST] 幂等验证截图尺寸: 720x1280
[TEST] PASS: 截图非 null 且尺寸为 720x1280
[TEST] 通过: 6，失败: 0
[TEST] PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS
```

关键判定：

- 第一次调用：自动触发系统授权弹窗，自动找到并点击「立即开始」（`点击结果: true`），`requestScreenCapture` 成功；
- 第二次调用：命中已有权限分支，输出 `[AUTO] 当前引擎已有截图权限，跳过申请`，**没有出现第二次 `[AUTO] 请求截屏权限`**，未重复触发系统授权；
- 两次调用均严格返回 `true`；
- 两次调用后权限状态均为 `object`；
- 实际截图成功：`720x1280`，`images.read` 读取非 null，并已调用 `img.recycle()`；
- 全程没有卡住，没有人工点击，没有 ADB 点击解阻。

---

## 3. 测试汇总

| 检查项 | 结果 |
|---|---|
| 模块加载成功且为 function | PASS |
| 第一次授权严格返回 true | PASS |
| 第一次调用后 getScreenCaptureOptions 返回 object | PASS |
| 第二次调用严格返回 true | PASS |
| 第二次调用后 getScreenCaptureOptions 返回 object | PASS |
| 截图非 null 且尺寸 720x1280 | PASS |
| 图片释放 img.recycle() | 已调用 |
| PASS / FAIL | **6 PASS / 0 FAIL** |
| 最终标记 | **PHASE 2.8.10 AUTO_AUTH_IDEMPOTENT_SUCCESS** |

---

## 4. 证据文件

| 文件 | 说明 | 大小 | MD5 |
|---|---|---|---|
| `evidence/phase-2.8.10-rhino-validation.raw.json` | executionId=11 原始 MCP 返回 | 12341 B | `222CD48994B3A318756F51677D28912A` |
| `evidence/phase-2.8.10-rhino-validation.log` | executionId=11 可读日志 | 3776 B | `0B27F0E95797A25702EEA98B026144FC` |
| `evidence/phase-2.8.10-device-info.raw.json` | 执行前设备与宿主信息 | 698 B | `A6749D8AD8BD1C508DC6483D1A73797B` |
| `evidence/phase-2.8.10-idempotent-shot.png` | 幂等验证实际截图 720×1280（系统弹窗退场动画略暗） | 794091 B | `45704419744FC5E4C39472D98D71074E` |

---

## 5. 结论

Phase 2.8.10 设备实测通过：`auto.js` 在同一 Rhino 引擎内第一次可自动完成系统截图授权，第二次能复用已有权限且不重复申请，两次后截图可读并正确释放图片。生产代码未改动，测试脚本与静态报告保持审核版本。
