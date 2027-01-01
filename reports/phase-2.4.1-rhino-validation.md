# Phase 2.4.1 · 定点多点比色封装 · Rhino 离线验证实测报告

- 日期：2027-01-01
- 实测结果：**PASS**（16 项通过，0 项失败，无异常）
- 结束标记：`[TEST] PHASE 2.4.1 RHINO VALIDATION TEST SUCCESS`
- 测试脚本执行基线：`03122d4b0760bf49ad7e27a716e25751b1b917eb`（`tests/phase-2.4.1-rhino-validation.js`）
- image.js 实现基线：`5bc2094e767ea963e9cc4f3ea97a99f732f0a1ac`
- 静态审核报告提交：`f37339ad7a6ef6ca4daf602cee7c216a8a914709`
- 说明：本次只执行一次；本报告与原始日志/可读日志随后单独提交，最终 GitHub HEAD 以 `main` 为准。

---

## 1. 授权与执行范围

- ChatGPT 已审核 Phase 2.4.1 静态准备：**PASS**，并明确批准执行一次离线设备验证。
- 授权对象：`tests/phase-2.4.1-rhino-validation.js`，测试对象为既有历史截图 `/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`。
- 实际只执行一次 `engines run_file`；未重复运行、未修改参数后重试、未更换 API、未手动补救。

### 1.1 部署说明（如实记录）

- 执行前检查设备发现：设备端原有 `image.js` 为旧版 Phase 2.0 文件，大小 13364 字节，不包含 Phase 2.4 新增的 `detectsMultiColors`。
- 为执行本次已审核的 Phase 2.4 封装验证，将仓库中已通过审核的 `image.js`（14743 字节，本地 MD5 `8E011BE688FCFFB49F476E396DB4F8E0`，对应提交 `5bc2094e767ea963e9cc4f3ea97a99f732f0a1ac`）**原样写入**设备 MCP 工作目录；设备 `files stat` 确认写入后大小 14743 字节，与本地一致。
- 该操作只是部署已审核的代码版本，**没有修改 `image.js` 源码内容**，也没有修改测试脚本参数。
- 设备端 `phase-1.1-before-click.png` 保持原样：执行前/后 stat 均为 1085233 字节，mtime 1798598704000 未变；未替换历史 PNG。
- `phase-2.4.1-rhino-validation.js` 写入设备 MCP 工作目录，大小 5448 字节，与本地一致（本地 MD5 `B6369D92323C5600CA501692EA4D7E48`）。

## 2. Bot.js 版本及 Rhino 引擎信息

- Bot.js Pro 1.0.4 / 第一代 Rhino 1.7.14（沿用项目已确认环境基线）。
- MuMu 模拟器：Android 12 / SDK 32，720×1280，density 320，竖屏。
- MCP 工作目录：`/storage/emulated/0/botjs/mcp`
- 本次 MCP `run_file` 结构化返回：
  - `executionId`: `2`
  - `scriptExecutionId`: `2`
  - `name`: `phase-2.4.1-rhino-validation.js`
  - `workingDirectory`: `/storage/emulated/0/botjs/mcp`
  - `status`: `finished`
  - `engine`: `rhino`
  - `waited`: `true`
  - `waitMs`: `60000`
  - `durationMs`: `1295`
  - `consoleCount`: `34`
  - `consoleTruncated`: `false`
  - `exception`: 无（`null`）
  - `resultReported`: `false`

## 3. 五个导出接口检查结果

| 检查项 | 结果 |
|---|---|
| `require("image.js")` 成功 | PASS |
| `findMultiColors` 存在（function） | PASS |
| `detectsMultiColors` 存在（function） | PASS |
| `findImage` 存在（function） | PASS |
| `findByName` 存在（function） | PASS |
| `parseHelperFormat` 存在（function） | PASS |

对应日志：

```text
[TEST] PASS: 模块加载：require('image.js') 成功
[TEST] PASS: 导出接口：findMultiColors 存在
[TEST] PASS: 导出接口：detectsMultiColors 存在
[TEST] PASS: 导出接口：findImage 存在
[TEST] PASS: 导出接口：findByName 存在
[TEST] PASS: 导出接口：parseHelperFormat 存在
```

## 4. 历史 PNG 读取结果及图片尺寸

- 设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- `images.read` 读取成功，未返回 `null`。
- 日志：`[TEST] 图片尺寸: 720x1280`；检查 `[TEST] PASS: 历史截图尺寸为 720x1280`。
- 设备端执行前/后 `files stat`：大小 1085233 字节，mtime 1798598704000（未变）。
- 本地仓库留档 `evidence/phase-1.1-before-click.png`：1085233 字节，MD5 `0A7C5BD52998D67A66244887B062F215`。
- 证据边界：设备端仅用 `files stat` 确认文件存在、大小和 mtime，未在设备端重新计算 PNG 的 MD5；未重新截图、未替换图片。

## 5. 三组封装调用测试结果

三组测试全部通过 `imageTools.detectsMultiColors(...)` 封装入口调用，未直接调用 `images.detectsMultiColors(...)`，未临时替换 `images.detectsMultiColors`。

### 5.1 正向匹配（threshold=0）

调用参数：

```js
imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    [
        [1, 0, "#55B435"],
        [0, 1, "#55B435"],
        [-1, 0, "#55B435"],
        [0, -1, "#55B435"]
    ],
    { threshold: 0 }
)
```

日志：

```text
[TEST] 正向调用参数: imageTools.detectsMultiColors(img, 262, 924, "#55B435", positiveColors, { threshold: 0 })
[IMAGE] 多点比色开始: (262, 924)
[IMAGE] 多点比色结果: true
[TEST] 正向匹配 threshold=0 返回值: true，类型: boolean
[TEST] PASS: 正向匹配：调用未抛异常
[TEST] PASS: 正向匹配：返回值为 JavaScript boolean
[TEST] PASS: 正向匹配：返回 true
```

结果：无异常；返回值 `true`；返回类型 `boolean`；PASS。

### 5.2 反向匹配（threshold=0）

调用参数：

```js
imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#FF00FF",
    [
        [1, 0, "#FF00FF"],
        [0, 1, "#FF00FF"],
        [-1, 0, "#FF00FF"],
        [0, -1, "#FF00FF"]
    ],
    { threshold: 0 }
)
```

日志：

```text
[TEST] 反向调用参数: imageTools.detectsMultiColors(img, 262, 924, "#FF00FF", negativeColors, { threshold: 0 })
[IMAGE] 多点比色开始: (262, 924)
[IMAGE] 多点比色结果: false
[TEST] 反向匹配 threshold=0 返回值: false，类型: boolean
[TEST] PASS: 反向匹配：调用未抛异常
[TEST] PASS: 反向匹配：返回值为 JavaScript boolean
[TEST] PASS: 反向匹配：返回 false
```

结果：无异常；返回值 `false`；返回类型 `boolean`；PASS。

### 5.3 threshold 验证（正向样本 threshold=10）

调用参数：

```js
imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    [
        [1, 0, "#55B435"],
        [0, 1, "#55B435"],
        [-1, 0, "#55B435"],
        [0, -1, "#55B435"]
    ],
    { threshold: 10 }
)
```

日志：

```text
[TEST] threshold 调用参数: imageTools.detectsMultiColors(img, 262, 924, "#55B435", positiveColors, { threshold: 10 })
[IMAGE] 多点比色开始: (262, 924)
[IMAGE] 多点比色结果: true
[TEST] threshold 正向匹配 threshold=10 返回值: true，类型: boolean
[TEST] PASS: threshold 验证：调用未抛异常
[TEST] PASS: threshold 验证：返回值为 JavaScript boolean
[TEST] PASS: threshold 验证：返回 true
```

结果：无异常；返回值 `true`；返回类型 `boolean`；PASS。

## 6. 最终 PASS/FAIL 数量

```text
[TEST] 通过: 16，失败: 0
[TEST] PHASE 2.4.1 RHINO VALIDATION TEST SUCCESS
```

16 项构成：模块加载 1 项 + 五个导出接口 5 项 + 图片尺寸 1 项 + 正向 3 项 + 反向 3 项 + threshold 3 项。

## 7. 异常情况

- 三组封装调用均未抛异常，`safeCall()` 未捕获到任何异常。
- MCP 结构化返回 `exception` 为 `null`，无脚本异常记录。
- `status=finished`，`consoleTruncated=false`，未超时。

## 8. 是否调用 img.recycle()

- 是。历史截图读取成功后，三组测试全部完成并执行 `img.recycle()`，日志输出 `[TEST] 已调用 img.recycle()`。
- 未使用 `captureScreen()`，不涉及截图对象回收。

## 9. 是否遵守本次设备测试授权边界

严格遵守以下边界：

- 只运行一次 `phase-2.4.1-rhino-validation.js`，未运行其他测试脚本。
- 未修改测试脚本，未修改测试参数。
- 未修改 `image.js` 源码内容；仅将仓库中已审核的 Phase 2.4 `image.js` 原样部署到设备（见 1.1 说明）。
- 未替换历史 PNG，未重新截图。
- 未启动游戏。
- 未申请截图权限。
- 未点击任何坐标。
- 未执行 ADB 或 Root 操作。
- 未修改模拟器设置。
- 未因失败更换 API、调整参数、再次运行或手动补救。
- 未接入正式游戏流程。

## 10. 测试脚本 MD5、历史 PNG 信息及本次证据哈希

- 测试脚本：`tests/phase-2.4.1-rhino-validation.js`
  - 本地 MD5：`B6369D92323C5600CA501692EA4D7E48`
  - 本地大小：5448 字节；设备写入大小：5448 字节（一致）
- `image.js`：
  - MD5：`8E011BE688FCFFB49F476E396DB4F8E0`
  - 大小：14743 字节；设备写入大小：14743 字节（一致）
- 历史 PNG：
  - 设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
  - 设备端大小：1085233 字节（mtime 1798598704000，执行前后未变）
  - 本地留档 MD5：`0A7C5BD52998D67A66244887B062F215`
- 原始 MCP 返回：`evidence/phase-2.4.1-rhino-validation.raw.json`
  - 大小：40275 字节
  - MD5：`9FC6CE14CFAC5AC3A98BD1D80F2FBFB0`
- 可读日志：`evidence/phase-2.4.1-rhino-validation.log`
  - 大小：1885 字节
  - 行数：34 行
  - MD5：`3F34089321ED3585EF1E028C0D9FD681`

## 11. GitHub 提交 SHA

- Phase 2.4 实现提交（image.js / 测试 / README）：`5bc2094e767ea963e9cc4f3ea97a99f732f0a1ac`
- Phase 2.4.1 测试脚本提交：`03122d4b0760bf49ad7e27a716e25751b1b917eb`
- Phase 2.4.1 静态审核报告提交：`f37339ad7a6ef6ca4daf602cee7c216a8a914709`
- 本实测报告与原始日志/可读日志随后单独提交；最终 HEAD 以 GitHub `main` 为准。

## 12. 结论

三组测试结果全部符合预期，MCP 执行正常，证据完整；`imageTools.detectsMultiColors(...)` 封装在 Bot.js Pro 1.0.4 第一代 Rhino 环境中通过封装入口调用原生多点比色 API，实测结果满足 Phase 2.4.1 的 PASS 条件。等待 ChatGPT 最终审核，未自行开始下一阶段，未接入正式游戏流程。
