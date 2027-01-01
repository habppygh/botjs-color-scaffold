# Phase 2.6.1 实测报告：命名模板搜索 findByName 的 Rhino 离线验证

- 阶段：Phase 2.6.1 · findByName Rhino 离线设备实测
- 状态：按授权执行一次，测试通过（17 项通过 / 0 项失败）
- 测试脚本：`tests/phase-2.6-rhino-validation.js`（提交 `985b945a50812ecba7c1e665c2539e74ada5b242`，未修改）
- 证据文件提交（原始 JSON 与日志）：`079a9aebd2ba62b60f490d021b4a9ad5dfb8ee18`
- 本报告随后单独提交；最终 main HEAD SHA 以交付消息和 GitHub 为准

## 1. 设备及执行环境

- 设备：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏（沿用此前已核实的设备环境记录）
- Bot.js Pro：1.0.4
- 引擎：第一代 Rhino 1.7.14（本次 MCP 返回 `engine=rhino`）
- MCP 工作目录：`/storage/emulated/0/botjs/mcp`
- 执行方式：按授权通过 MCP `engines` 的 `run_file` 执行一次，未重试

## 2. 执行前文件检查

| 文件 | 设备实际路径 | 执行前大小 | 执行前 MD5 | 说明 |
|---|---|---|---|---|
| `image.js` | `/storage/emulated/0/botjs/mcp/image.js` | 15476 字节 | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` | 与要求的 Phase 2.5 基线 MD5 完全一致，未替换、未修改；mtime=1798766191000 |
| `phase-2.6-rhino-validation.js` | `/storage/emulated/0/botjs/mcp/phase-2.6-rhino-validation.js` | 5267 字节 | `A02F32700910F7F68DDC5A46A803B45A` | 执行前设备不存在该文件；将 GitHub 审核版测试脚本原样部署到设备，读回 MD5 与审核版本一致，未改动脚本内容；mtime=1798766438000 |
| `phase-1.1-before-click.png` | `/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png` | 1085233 字节 | 未重新计算（历史文件） | 执行前 size=1085233，mtime=1798598704000；既有历史截图，未替换 |

历史 PNG 执行前后对比：

| 时点 | 大小 | mtime |
|---|---|---|
| 执行前 | 1085233 字节 | 1798598704000 |
| 执行后 | 1085233 字节 | 1798598704000 |

结论：大小和 mtime 均未变化，未重新截图、未替换 PNG。

## 3. MCP 执行信息

| 字段 | 值 |
|---|---|
| executionId | 4 |
| scriptExecutionId | 4 |
| name | `phase-2.6-rhino-validation.js` |
| engine | `rhino` |
| workingDirectory | `/storage/emulated/0/botjs/mcp` |
| status | `finished` |
| waited | `true` |
| waitMs | 60000 |
| durationMs | 944 |
| resultReported | `false` |
| consoleCount | 32 |
| consoleTruncated | `false` |
| exception | 原始 MCP JSON 未提供该字段（原始 `structuredContent` 没有独立的 `exception` 字段，不补写为 null） |

原始返回已完整保存到 `evidence/phase-2.6.1-rhino-validation.raw.json`；32 条控制台日志已逐行提取到 `evidence/phase-2.6.1-rhino-validation.log`。

## 4. 实际测试结果

### 4.1 模块加载与六个导出接口

日志逐项 PASS：

- 模块加载：`require('image.js')` 成功
- `findMultiColors` 存在且为 `function`
- `detectsMultiColors` 存在且为 `function`
- `detectsByName` 存在且为 `function`
- `findImage` 存在且为 `function`
- `findByName` 存在且为 `function`
- `parseHelperFormat` 存在且为 `function`

### 4.2 图片读取与尺寸

- 历史截图路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- 图片尺寸：`720x1280`
- 检查 `历史截图尺寸为 720x1280`：PASS

### 4.3 findByName 实际调用与返回

实际调用参数：

```text
imageTools.findByName(img, "登录按钮_绿")
```

执行日志关键行：

```text
[TEST] 模板名称: 登录按钮_绿
[TEST] 调用参数: imageTools.findByName(img, "登录按钮_绿")
[IMAGE] 多点找色开始
[IMAGE] 多点找色找到坐标: (262, 924)
[TEST] 命名模板搜索 返回值: {262.0, 924.0}
[TEST] 命名模板搜索 返回值类型: object
[TEST] 命名模板搜索 对象标签: [object JavaObject]
[TEST] 返回坐标 x: 262，类型: number
[TEST] 返回坐标 y: 924，类型: number
[TEST] PASS: 命名模板搜索：调用未抛异常
[TEST] PASS: 命名模板搜索：返回值不是 null
[TEST] PASS: 命名模板搜索：返回对象类型为 object
[TEST] PASS: 命名模板搜索：返回对象包含 x 属性且为数字
[TEST] PASS: 命名模板搜索：返回对象包含 y 属性且为数字
[TEST] PASS: 命名模板搜索：x 为有限整数
[TEST] PASS: 命名模板搜索：y 为有限整数
[TEST] PASS: 命名模板搜索：x 位于 0~719 屏幕范围
[TEST] PASS: 命名模板搜索：y 位于 0~1279 屏幕范围
```

实际结果：

- `findByName()` 实际调用参数：`img`、模板名 `"登录按钮_绿"`
- 实际返回值：`{262.0, 924.0}`（日志输出，原生 Point 对象）
- 返回值类型：`object`；对象标签：`[object JavaObject]`
- 实际坐标：`x=262`（类型 `number`），`y=924`（类型 `number`）
- 坐标性质：`x`、`y` 均为有限整数；`x` 位于 `0~719`，`y` 位于 `0~1279`
- 是否发生异常：未发生异常（原始 MCP JSON 未提供独立 `exception` 字段）
- 说明：本次实测返回坐标恰好为 `(262,924)`，但脚本未硬编码该坐标，仅验证合法性。

### 4.4 图片释放与汇总

```text
[TEST] 已调用 img.recycle()
[TEST] 通过: 17，失败: 0
[TEST] PHASE 2.6 RHINO VALIDATION TEST SUCCESS
```

- 是否调用 `img.recycle()`：是，已记录
- 最终 PASS 数量：17
- 最终 FAIL 数量：0
- 成功标记：`[TEST] PHASE 2.6 RHINO VALIDATION TEST SUCCESS`

## 5. 纪律确认

- 只运行一次：是（MCP `executionId=4`、`scriptExecutionId=4`）
- 未启动游戏：是
- 未申请截图权限：是
- 未重新截图、未替换历史 PNG：是（大小和 mtime 执行前后均未变化）
- 未点击任何坐标：是
- 未执行 ADB 或 Root：是
- 未修改模拟器设置：是
- 未修改 `image.js`、模板或测试脚本：是（设备 `image.js` 执行前后 MD5 均为 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`；测试脚本与 GitHub 审核版本 MD5 一致；模板未改）
- 未修改 API、参数或测试条件：是
- 未重试、未手动补救：是（测试一次通过）

## 6. 证据文件与 MD5

| 文件 | 大小 | MD5 |
|---|---|---|
| `evidence/phase-2.6.1-rhino-validation.raw.json` | 37249 字节 | `944F30BFFFFD993625AFC9D90CABBA50` |
| `evidence/phase-2.6.1-rhino-validation.log` | 1701 字节（32 行） | `2C794A013C906B65681C0A72254ED66F` |
| `tests/phase-2.6-rhino-validation.js`（未修改） | 115 行 | `A02F32700910F7F68DDC5A46A803B45A` |

说明：本报告文件自身的 MD5 无法在文件内部自引用，已在交付消息中一并给出。

## 7. GitHub 提交

- 证据文件提交（raw JSON、可读日志）：`079a9aebd2ba62b60f490d021b4a9ad5dfb8ee18`
- 本报告随后单独提交；最终 main HEAD SHA 在交付消息中给出，并以 GitHub main 为准
- 请 ChatGPT 审核 Phase 2.6.1 实测结果与证据。
