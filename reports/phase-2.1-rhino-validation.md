# Phase 2.1 · 多点找色引擎 V1 · Rhino 真实环境验证

- 完成日期：2027-01-01
- 结果：**PASS**（41 项通过，0 项失败，无异常）
- 设备测试执行基线 Commit：`07bc172916d37da5c03568b00cf2fc314798f3f3`
- 说明：设备测试基于上述提交的 `image.js` 与测试脚本执行；本报告、原始日志与可读日志随后单独提交到 `main`，最终 HEAD 以 GitHub 仓库为准。

## 1. 设备测试授权

- 已获得 ChatGPT 明确授权（2027-01-01 审核回复「静态审核通过，批准设备测试」）。
- 授权范围严格限定为：将最新测试脚本放入 `/storage/emulated/0/botjs/mcp/`，确认同目录存在 `image.js` 和既有 `phase-1.1-before-click.png`，离线执行一次 Phase 2.1 测试脚本，并保存完整日志与结果。
- 执行过程遵守限制：未启动游戏、未申请截图权限、未重新截图、未点击游戏控件、未执行 ADB 输入或 Root 操作、未修改模拟器设置、未修改 `image.js`、未临时替换 API、未重复运行失败测试。
- 设备写入确认：`image.js` 写入 13364 字节（与本地提交版本一致），测试脚本写入 9254 字节（与本地提交版本一致）；既有 `phase-1.1-before-click.png` 存在，大小 1085233 字节。

## 2. Rhino 环境信息

- Bot.js Pro 1.0.4 / 第一代 Rhino 1.7.14（沿用项目已确认环境基线）。
- MuMu 模拟器：Android 12 / SDK 32，720×1280，density 320，竖屏。
- MCP 工作目录：`/storage/emulated/0/botjs/mcp`。
- 本次 MCP `run_file` 返回：`executionId=0`、`status=finished`、`engine="unknown"`（MCP 结构化字段如此）、`durationMs=4155`、`consoleCount=56`、`exception` 无。
- 脚本日志显示：`opencv initializing`、`opencv initialized: version 4.5.1`；`require("image.js")` 成功加载 4 个导出接口，`let` 与模块系统正常，脚本运行 0.901 秒结束。

## 3. 模块加载结果

| 检查项 | 结果 |
|---|---|
| `require("image.js")` 成功 | PASS |
| 导出接口 `findMultiColors` 存在（function） | PASS |
| 导出接口 `findImage` 存在（function） | PASS |
| 导出接口 `findByName` 存在（function） | PASS |
| 导出接口 `parseHelperFormat` 存在（function） | PASS |

## 4. 两种格式解析结果

设备实测结果与本地自检一致：

- 格式 1 解析结果：
  - `firstColor = "#0059c7"`
  - `colors = [[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]]`
  - `region = [399,859,185,142]`（`584-399=185`，`1001-859=142`）
  - `threshold = 26`（`0.9 → 26`）
  - `meta.source = "dm/449/909"`，`meta.extra = "1"`
- 格式 2 解析结果：
  - `firstColor = "#0059c7"`
  - `colors = [[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]]`
  - `region = [399,859,185,142]`
  - `threshold = 26`
  - `meta.format = "autojs"`
- 两种格式标准化结果一致性：PASS。
- 错误格式拒绝（乱码、region 超出 720×1280、非法颜色、颜色点为空、非字符串输入）：5 项全部 PASS（均抛出 `[IMAGE]` 错误）。

## 5. 真实截图识别结果

- 使用既有验证截图：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`（未重新截图、未替换）。
- 读取结果：图片尺寸 `720x1280`，PASS。

| 测试 | 参数 | 实际结果 | 判定 |
|---|---|---|---|
| 原始参数正向匹配 | `firstColor=0x55B435`，4 个偏移点 `[[1,0],[0,1],[-1,0],[0,-1]]` 同色，`threshold=0` | 找到，坐标 **`(262, 924)`** | PASS |
| 原始参数反向匹配 | `firstColor=0xFF00FF`，4 个偏移点同为 `0xFF00FF`，`threshold=0` | 返回 `null` | PASS |
| 命名模板读取 | `findByName(img, "登录按钮_绿")` | 找到，坐标 **`(262, 924)`**，与原始参数一致 | PASS |
| 不存在模板 | `findByName(img, "__不存在的模板__")` | 抛出 `[IMAGE] 不存在的颜色模板: __不存在的模板__` | PASS |

## 6. 参数检查结果

设备实测全部 PASS（均抛出明确 `[IMAGE]` 错误）：

- 非法基准颜色 `"#12345"`：PASS
- 空颜色点数组 `[]`：PASS
- `threshold=300`（超过 255）：PASS
- `region=[700,1200,100,100]`（超出 720×1280）：PASS
- `dx=Infinity` / `dx=-Infinity` / `dy=Infinity` / `dy=-Infinity`：4 项 PASS
- `dx=1.5` / `dy=1.5`：2 项 PASS
- `dx=-1` / `dy=-1` 正常通过参数校验：2 项 PASS

## 7. 图片资源释放情况

- `images.read(...)` 读取截图成功后检查尺寸，PASS。
- 测试结束前调用 `img.recycle()`，日志输出 `[TEST] 已调用 img.recycle()`，之后脚本正常结束，无异常。
- 未对 `captureScreen()` 对象调用 `recycle()`（本次未使用 `captureScreen()`）。

## 8. 最终统计与日志证据

- `[TEST] 通过: 41，失败: 0`
- `[TEST] PHASE 2.0 COLOR ENGINE TEST SUCCESS`
- MCP 返回：`status=finished`、`durationMs=4155`、`consoleCount=56`、无 exception。
- 完整原始返回：`evidence/phase-2.1-rhino-validation.raw.json`（MD5 `8B751D47CC766F0CB60BFB87A7063DA7`）
- 可读测试日志：`evidence/phase-2.1-rhino-validation.log`（MD5 `7CD3294D54281248A7EC95702A1F09BA`）

关键日志摘录：

```text
[TEST] PASS: 模块加载：require('image.js') 成功
[TEST] PASS: 导出接口：findMultiColors 存在
[TEST] PASS: 导出接口：findImage 存在
[TEST] PASS: 导出接口：findByName 存在
[TEST] PASS: 导出接口：parseHelperFormat 存在
...
opencv initializing
opencv initialized: version 4.5.1
[TEST] 截图路径: /storage/emulated/0/botjs/mcp/phase-1.1-before-click.png
[TEST] 截图尺寸: 720x1280
[TEST] PASS: 验证截图尺寸为 720x1280
[IMAGE] 多点找色找到坐标: (262, 924)
[TEST] PASS: 原始参数正向匹配：找到
[TEST] PASS: 原始参数正向匹配：坐标 (262,924)
[IMAGE] 多点找色未找到
[TEST] PASS: 原始参数反向匹配：返回 null
[IMAGE] 多点找色找到坐标: (262, 924)
[TEST] PASS: 命名模板读取：找到
[TEST] PASS: 命名模板读取：坐标与原始参数一致 (262,924)
...
[TEST] 已调用 img.recycle()
[TEST] 通过: 41，失败: 0
[TEST] PHASE 2.0 COLOR ENGINE TEST SUCCESS
```

## 9. GitHub Commit SHA

- 设备测试执行基线（`image.js` + `tests/phase-2.0-color-engine.js`）：`07bc172916d37da5c03568b00cf2fc314798f3f3`
- 本报告、原始日志与可读日志随后单独提交到 `main`；最终 HEAD 以 GitHub 仓库为准。
