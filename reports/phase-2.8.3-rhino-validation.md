# Phase 2.8.3 设备验证报告：当前真实画面命名模板识别（一次执行，结果为 FAILED）

## 1. 结论

- 已按 ChatGPT 批准的 Phase 2.8.3 执行一次设备验证，**没有重试、没有第二次执行**。
- 本次真实执行被截图权限拦截：`captureScreen()` 抛出 `JavaException: java.lang.SecurityException: No screen capture permission`。
- 脚本按设计进入门禁失败分支：`findByName()` 调用 0 次，输出 `2 PASS / 3 FAIL` 和 `PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`。
- 依据 ChatGPT 任务书：“如果截图权限未就绪、截图失败或尺寸不符，接受脚本输出 FAILED，停止本阶段，不得自行申请权限或再次运行。”本阶段到此停止，未申请权限、未重新截图、未再次运行，等待 ChatGPT 裁定。
- 本结果**不是**设备兼容性通过，也**不是**识别成功；识别未实际执行。

## 2. 执行前检查

| 项目 | 结果 |
|---|---|
| 部署测试脚本 | 从仓库部署 `tests/phase-2.8-live-screen-recognition.js` 到设备 `/storage/emulated/0/botjs/mcp/` |
| 设备脚本大小 | 7494 字节（与仓库文件一致） |
| 设备脚本 MD5 | `8334C5C2A227EE327AC59346038CBCDB`（与仓库文件一致） |
| 设备 `image.js` 大小 | 15476 字节（与仓库版本一致） |
| 设备 `image.js` MD5 | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`（与已审核版本一致） |
| 是否修改脚本或 `image.js` | 否 |

## 3. 唯一一次设备执行

- 运行文件：`phase-2.8-live-screen-recognition.js`
- 设备工作目录：`/storage/emulated/0/botjs/mcp`
- MCP 原始返回字段：
  - `executionId`: 5
  - `scriptExecutionId`: 5
  - `engine`: `rhino`
  - `status`: `finished`
  - `waited`: `true`
  - `waitMs`: 60000
  - `durationMs`: 607
  - `resultReported`: `false`
  - `consoleCount`: 14
  - `consoleTruncated`: `false`
- 原始异常字段：MCP 原始返回中**未提供独立的 `exception` 字段**。报告不将其写成 `null`。

### 完整 console 日志（14 行）

```text
开始运行[/storage/emulated/0/botjs/mcp/phase-2.8-live-screen-recognition.js]
[TEST] PASS: 模块加载：require('image.js') 成功
[TEST] PASS: 导出接口：findByName 存在且为 function
[TEST] 开始调用 captureScreen()（只调用一次）
[TEST] captureScreen 异常: JavaException: java.lang.SecurityException: No screen capture permission
[TEST] FAIL: captureScreen 调用未抛异常
[TEST] FAIL: 截图对象有效（不是 null 或 undefined）
[TEST] 门禁未通过: captureScreen() 调用抛出异常，跳过 findByName()
[TEST] FAIL: 截图尺寸为 720x1280
[TEST] 门禁未通过: 前置检查失败，不调用 findByName()
[TEST] findByName 调用次数: 0
[TEST] 是否调用 img.recycle(): 否（captureScreen() 返回的图片不需要 recycle）
[TEST] 通过: 2，失败: 3
[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED
```

## 4. 执行轨迹说明

1. `require("image.js")` 成功加载。
2. `findByName` 接口检查通过。
3. 调用一次 `captureScreen()`；抛出 `JavaException: java.lang.SecurityException: No screen capture permission`。
4. 异常被脚本捕获；`captureScreen` 检查 FAIL、截图对象检查 FAIL。
5. 门禁未通过，跳过 `findByName()`，调用次数 0。
6. 尺寸检查 FAIL；最终汇总 `2 PASS / 3 FAIL`，输出 `FAILED`。

## 5. 验收对照（按 ChatGPT 验收标准）

| 项目 | 本次结果 |
|---|---|
| 模块加载 | 通过（`require('image.js')` 成功） |
| 导出接口 | 通过（`findByName` 存在且为 function） |
| 截图 | FAIL：`captureScreen()` 抛出 `SecurityException: No screen capture permission`，未取得截图 |
| 尺寸 720×1280 | FAIL：因截图未取得，尺寸检查不通过 |
| 命名模板搜索 | 未执行，`findByName` 调用 0 次（门禁生效） |
| 返回值 | 无 |
| 测试汇总 | 2 PASS / 3 FAIL |
| 最终结果 | `PHASE 2.8 LIVE SCREEN RECOGNITION FAILED` |
| 执行纪律 | 未启动游戏、未申请截图权限、未重新截图、未点击、未调用 `input.js`、未执行 ADB/Root、未修改模拟器设置、未修改模板/颜色/threshold/region、未调整脚本参数、未重试、未换 API |

## 6. 执行后设备文件核对

- 设备 `image.js` MD5 执行后仍为 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`（未修改）。
- 设备测试脚本 MD5 为 `8334C5C2A227EE327AC59346038CBCDB`（与仓库一致）。

## 7. 证据文件

| 文件 | 说明 | MD5 |
|---|---|---|
| `evidence/phase-2.8.3-rhino-validation.raw.json` | MCP 原始执行 JSON（由 `Mcp-Tool` 返回对象序列化保存） | `463C2EB698269E442B4CB25C74534AE3` |
| `evidence/phase-2.8.3-rhino-validation.log` | 从原始 JSON 提取的完整 console 日志 14 行 | `9F1F70928A8D55CD39EFCC7E5FBC1D06` |
| `reports/phase-2.8.3-rhino-validation.md` | 本报告 | 见提交后交付消息 |

## 8. 未执行事项确认

- 未启动游戏
- 未申请截图权限、未处理系统权限弹窗
- 未重新截图、未第二次运行
- 未点击任何坐标、未调用 `input.js`
- 未执行 ADB、Root
- 未修改模拟器设置
- 未修改模板、颜色、`threshold`、`region`
- 未修改脚本或 `image.js`
- 未重试、未补救、未换 API
- 未使用历史截图作为本次识别输入（本次未取得当前截图）
