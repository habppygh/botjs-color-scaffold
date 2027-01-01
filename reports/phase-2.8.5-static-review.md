# Phase 2.8.5 静态审核报告：截图权限状态查询 API 静态准备

## 1. 阶段范围与结论

- 阶段：Phase 2.8.5 · 截图权限状态查询 API 静态准备
- 本阶段只新增两个文件，未运行任何设备脚本，未申请截图权限、未截图、未操作游戏、未修改任何业务代码。
- 新增测试脚本：`tests/phase-2.8.5-permission-status.js`（111 行）
- 新增本报告：`reports/phase-2.8.5-static-review.md`
- **明确声明：本阶段尚未在 Bot.js Pro 1.0.4 设备上验证。** 以下结果均为本地静态检查与 Node.js vm 桩测试。

## 2. 测试脚本用途与执行顺序

脚本用途：准备一个最小 Rhino 测试脚本，只读调用一次 `$images.getScreenCaptureOptions()`，用于后续（获 ChatGPT 明确批准后）在设备上验证 Bot.js Pro 1.0.4 第一代 Rhino 是否能正常调用该 API 并识别当前引擎的截图权限状态。

执行顺序：

1. 初始化测试统计 `passCount` / `failCount`。
2. 检查全局对象 `$images` 是否存在：`typeof $images !== "undefined" && $images != null`。
3. 仅在 `$images` 存在时检查 `typeof $images.getScreenCaptureOptions === "function"`（读取接口属性也包在 try/catch 中）。
4. 记录检查结果：
   - `全局对象 $images 存在`
   - `接口 $images.getScreenCaptureOptions 存在且为 function`
5. 只有前两项检查都通过（`apiReady` 为真），才调用一次 `$images.getScreenCaptureOptions()`，并记录 `apiCallCount++`；调用使用 try/catch 包裹。
6. 判断返回值：
   - `null`：记录 `[TEST] 当前引擎未申请截图权限`，此项检查 PASS（null 是官方定义的有效状态，不判 FAIL）。
   - `object`：记录 `[TEST] 返回了截图配置对象`，输出对象标签，并读取文档已明确的 `width`、`height`、`orientation`、`density`、`async` 五个字段的值与类型；此项检查 PASS。
   - 其他类型：记录 `[TEST] 异常返回类型: <typeof>` 与对象标签，此项检查 FAIL。
7. 若接口不可用或调用抛异常：不继续调用返回值判断，正常进入汇总并输出 FAILED，脚本不直接崩溃。
8. 最后输出 `getScreenCaptureOptions 调用次数`、`通过: X，失败: Y`，并根据 `failCount` 输出：
   - `PHASE 2.8.5 PERMISSION STATUS SUCCESS`
   - `PHASE 2.8.5 PERMISSION STATUS FAILED`

## 3. API 官方文档来源

- `images - 图片处理`：https://docs.botjs.org/rhino/api/images.html
  - `$images.getScreenCaptureOptions()`：获取当前截图配置选项；如果并未申请截图权限，则返回 `null`；返回对象字段 `width`、`height`、`orientation`、`density`、`async`。
- `ui/permission-guide - 权限引导`：https://docs.botjs.org/rhino/api/ui/permission-guide.html
  - 第 5 类“截图权限”：状态判断 `$images.getScreenCaptureOptions()`；申请权限 `$images.requestScreenCapture(options)`；取消权限 `$images.stopScreenCapture()`。
- 本阶段仅依据上述官方 Rhino 文档，不混用其他框架或其他版本 API。

## 4. 本地 Node.js vm 桩测试（六种场景，非设备测试）

测试方式：在本地用 Node.js `vm.runInNewContext` 运行仓库中的测试脚本，模拟 `$images`、`log`，并在测试桩中统计 `getScreenCaptureOptions` 调用次数，同时挂载会抛错的禁止 API 桩（`requestScreenCapture`、`captureScreen`、`$images.requestScreenCapture`、`$images.stopScreenCapture`、`$images.captureScreen`、`$automator.takeScreenshot`），统计 `forbiddenCalls`。

| 场景 | API 调用次数 | 禁止 API 调用次数 | 通过/失败 | 最终输出 | 是否抛到外层 |
|---|---|---|---|---|---|
| `$images` 不存在 | 0 | 0 | 0 PASS / 2 FAIL | FAILED | 否 |
| `getScreenCaptureOptions` 不存在 | 0 | 0 | 1 PASS / 1 FAIL | FAILED | 否 |
| API 返回 `null` | 1 | 0 | 4 PASS / 0 FAIL | SUCCESS | 否 |
| API 返回配置对象 `{width:720,height:1280,orientation:1,density:320,async:false}` | 1 | 0 | 4 PASS / 0 FAIL | SUCCESS | 否 |
| API 调用抛异常 | 1 | 0 | 2 PASS / 1 FAIL | FAILED | 否 |
| API 返回非 null、非 object 的异常类型（字符串 `"unexpected"`） | 1 | 0 | 3 PASS / 1 FAIL | FAILED | 否 |

详细确认：

- 正常路径（返回 null 与返回对象）：`getScreenCaptureOptions` 均只调用 1 次；返回 null 时日志包含 `当前引擎未申请截图权限`；返回对象时日志包含 `返回了截图配置对象` 以及 `width: 720`、`height: 1280`、`orientation: 1`、`density: 320`、`async: false` 五个字段记录。
- `$images` 不存在：脚本检查两项 FAIL，不调用 API，正常输出 FAILED。
- `getScreenCaptureOptions` 不存在：脚本第一项 PASS、第二项 FAIL，不调用 API，正常输出 FAILED。
- API 抛异常：异常被 try/catch 捕获，日志记录 `调用异常: Error: mock query failure`，正常输出 FAILED，不抛到外层。
- 异常返回类型：日志记录 `异常返回类型: string`，正常输出 FAILED，不抛到外层。
- 所有场景 `forbiddenCalls=0`，未调用任何权限申请或截图 API。
- 汇总：`[HARNESS] failures=0 allScenariosOk=true`，harness 退出码 0。

## 5. 语法与规范静态检查

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.8.5-permission-status.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 优先 `let`，非必要不用 `var` | 仅使用 `let`，未使用 `var` |
| 箭头函数、模板字符串、`class`、展开运算符 | 均未使用 |
| `eval`、`Function`、`require()` | 均未使用 |
| 引入 Node.js 运行时 API 或依赖 | 未引入（`vm` 仅在本地临时测试 harness 中使用，不在仓库脚本内） |
| 去掉注释后的可执行代码中是否出现 `requestScreenCapture` | 0 次 |
| 去掉注释后的可执行代码中是否出现 `stopScreenCapture` | 0 次 |
| 去掉注释后的可执行代码中是否出现 `captureScreen` | 0 次 |
| 去掉注释后的可执行代码中是否出现 `takeScreenshot` | 0 次 |
| 去掉注释后的可执行代码中是否出现 `shell` / `root` / `input` / `click` | 均 0 次 |
| 是否调用 `requestScreenCapture()` 或 `$images.requestScreenCapture()` | 否 |
| 是否调用 `$images.stopScreenCapture()` | 否 |
| 是否调用 `captureScreen()` 或 `$images.captureScreen()` | 否 |
| 是否调用 `$automator.takeScreenshot()` | 否 |
| 是否调用 ADB、Root、input 或任何点击操作 | 否 |
| 是否打印或保存设备隐私信息 | 否（仅输出布尔状态、对象字段与测试日志） |

说明：测试脚本顶部注释和说明中为了写明禁止事项出现了 API 名称（如“不调用 requestScreenCapture()”等），去掉注释后的可执行代码中上述禁止调用均为 0 次。

## 6. 文件 MD5 与范围

| 文件 | 状态 | 行数 | MD5 |
|---|---|---|---|
| `tests/phase-2.8.5-permission-status.js` | 新增 | 111 | `53CF305D050171975C02BB2CB8318A8E` |
| `reports/phase-2.8.5-static-review.md` | 新增 | — | 见提交后交付消息 |
| `image.js` | 未修改 | — | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |
| `main.js`、`auto.js`、`app.js`、`input.js` 及其他已有文件 | 未修改 | — | — |

## 7. Git 提交与差异范围

- 测试脚本提交：`c7841af25cecdd6c109786cee1f7d732e2f8e984`
- 本报告随后单独提交
- 相对基线 `bace506f96bfecaefd69af3cf9a820f08769cf1b`：仅新增 `tests/phase-2.8.5-permission-status.js` 与 `reports/phase-2.8.5-static-review.md`
- 当前最终 main HEAD 在交付消息中给出，并以 GitHub main 为准

## 8. 本阶段禁止事项确认

- 未运行任何设备脚本：是
- 未向设备写入文件：是
- 未申请截图权限、未触发系统授权窗口：是
- 未调用 `captureScreen()`、未截图：是
- 未操作游戏：是
- 未调用 ADB、Root、input 或任何点击：是
- 未修改 `image.js`、`main.js`、`auto.js`、`app.js`、`input.js` 或其他已有业务文件：是
- 只新增两个指定文件：是
- 尚未在 Bot.js Pro 1.0.4 设备上验证：是（已明确声明）
