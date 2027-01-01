# Phase 2.5.2 实测报告：命名模板定点比色 detectsByName 的 Rhino 离线验证

- 阶段：Phase 2.5.2 · 命名模板定点比色 Rhino 离线实测
- 状态：按授权执行一次，测试通过（11 项通过 / 0 项失败）
- 测试脚本：`tests/phase-2.5.1-rhino-validation.js`（提交 `b748b3a32406d808bd0eecdf8965077b2d1aff7e`，未修改）
- 证据文件提交（原始 JSON 与日志）：`298c049840fd4a16add54322c79693f35c23502f`
- 本报告随后单独提交；最终 main HEAD SHA 以交付消息和 GitHub 为准

## 1. 设备及执行环境

- 设备：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏（沿用此前已核实的设备环境记录）
- Bot.js Pro：1.0.4
- 引擎：第一代 Rhino 1.7.14（本次 MCP 返回 `engine=rhino`）
- MCP 工作目录：`/storage/emulated/0/botjs/mcp`
- 执行方式：按授权通过 MCP `engines` 的 `run_file` 执行一次，未重试

## 2. MCP 执行信息

| 字段 | 值 |
|---|---|
| executionId | 3 |
| scriptExecutionId | 3 |
| name | `phase-2.5.1-rhino-validation.js` |
| engine | `rhino` |
| workingDirectory | `/storage/emulated/0/botjs/mcp` |
| status | `finished` |
| waited | `true` |
| waitMs | 60000 |
| durationMs | 1023 |
| resultReported | `false` |
| consoleCount | 21 |
| consoleTruncated | `false` |
| exception | 原始 MCP JSON 未提供该字段（原始 `structuredContent` 没有独立的 `exception` 字段，不补写为 null） |

原始返回已完整保存到 `evidence/phase-2.5.2-rhino-validation.raw.json`；21 条控制台日志已逐行提取到 `evidence/phase-2.5.2-rhino-validation.log`。

## 3. 执行前检查

### 3.1 设备部署路径、大小与 MD5

| 文件 | 设备实际路径 | 设备大小 | 设备 MD5 | 本地来源 / MD5 | 说明 |
|---|---|---|---|---|---|
| `image.js` | `/storage/emulated/0/botjs/mcp/image.js` | 15476 字节 | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` | 仓库 Phase 2.5 版本（提交 `0d28cfe8295b6384f4cb08250751ce62163683b7`），本地 MD5 同为 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` | 执行前发现设备原 `image.js` 为旧版 Phase 2.4（14743 字节，MD5 `8E011BE688FCFFB49F476E396DB4F8E0`）。为满足授权要求的“设备内为 Phase 2.5 版本，MD5 应为 AAE...”，将仓库已审核的 Phase 2.5 `image.js` 原样部署到设备；未修改源码内容 |
| `phase-2.5.1-rhino-validation.js` | `/storage/emulated/0/botjs/mcp/phase-2.5.1-rhino-validation.js` | 4030 字节 | `E4CC68836D46A1D8445F6F4FB9105E67` | 仓库 `tests/phase-2.5.1-rhino-validation.js`，本地 MD5 同为 `E4CC68836D46A1D8445F6F4FB9105E67` | 原样写入设备，未修改脚本或测试参数 |
| `phase-1.1-before-click.png` | `/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png` | 1085233 字节 | 未重新计算（沿用历史文件） | 既有历史截图 | 执行前 stat：size=1085233，mtime=1798598704000；执行后复查：size=1085233，mtime=1798598704000，未变化 |

### 3.2 历史截图确认

- 脚本读取路径：`engines.myEngine().cwd() + "/phase-1.1-before-click.png"`，日志输出为 `/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`。
- 确认使用的是既有历史截图，未重新截图，未替换 PNG。
- 日志显示图片尺寸为 `720x1280`，对应检查 PASS。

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

### 4.3 命名模板定点比色调用

日志记录的实际调用参数：

```text
imageTools.detectsByName(img, 262, 924, "登录按钮_绿")
```

执行日志关键行：

```text
[TEST] 调用参数: imageTools.detectsByName(img, 262, 924, "登录按钮_绿")
[IMAGE] 多点比色开始: (262, 924)
[IMAGE] 多点比色结果: true
[TEST] 正向命名模板比色 返回值: true，类型: boolean
[TEST] PASS: 正向命名模板比色：调用未抛异常
[TEST] PASS: 正向命名模板比色：返回值为 JavaScript boolean
[TEST] PASS: 正向命名模板比色：返回 true
```

结果：

- 实际调用参数：`img`、`x=262`、`y=924`、`name="登录按钮_绿"`
- `detectsByName()` 返回值：`true`
- 返回值的 JavaScript 类型：`boolean`
- 是否发生异常：未发生异常（脚本未捕获到异常，原始 MCP JSON 未提供独立 `exception` 字段）
- 日志中的名称模板比色开始/结果与返回值一致

### 4.4 图片释放与汇总

```text
[TEST] 已调用 img.recycle()
[TEST] 通过: 11，失败: 0
[TEST] PHASE 2.5.1 RHINO VALIDATION TEST SUCCESS
```

- 是否调用 `img.recycle()`：是，已记录
- 最终 PASS 数量：11
- 最终 FAIL 数量：0
- 成功标记：`[TEST] PHASE 2.5.1 RHINO VALIDATION TEST SUCCESS`

## 5. 纪律确认

- 只执行一次测试：是（MCP `executionId=3`、`scriptExecutionId=3`）
- 未启动游戏：是
- 未申请截图权限：是
- 未重新截图：是（只读取既有历史 PNG，文件大小和 mtime 未变）
- 未点击：是
- 未执行 ADB / Root：是
- 未修改模拟器设置：是
- 未修改源码、模板或测试参数：是（仓库文件未改；设备上的 `image.js` 是仓库已审核 Phase 2.5 版本原样部署，用于满足执行前版本检查；模板数据未改；测试脚本内容与仓库一致）
- 未重试、未手动补救：是
- 未因失败更换 API 或修改参数：是（本次测试通过）

## 6. 证据文件与 MD5

| 文件 | 大小 | MD5 |
|---|---|---|
| `evidence/phase-2.5.2-rhino-validation.raw.json` | 25121 字节 | `0514FC8DA6FC9AFDC223D0F7DCF08C4E` |
| `evidence/phase-2.5.2-rhino-validation.log` | 1120 字节（21 行） | `BF55D447796E3CAA220D08AD4DDCCE53` |
| `tests/phase-2.5.1-rhino-validation.js`（未修改） | 102 行 | `E4CC68836D46A1D8445F6F4FB9105E67` |

## 7. GitHub 提交

- 证据文件提交（raw JSON、可读日志）：`298c049840fd4a16add54322c79693f35c23502f`
- 本报告随后单独提交；最终 main HEAD SHA 在交付消息中给出，并以 GitHub main 为准
- 请 ChatGPT 审核 Phase 2.5.2 实测结果与证据。
