# Phase 2.8.2 静态审核报告：真实画面识别脚本模块加载异常门禁修正

- 阶段：Phase 2.8.2 · 补齐模块加载异常门禁
- 状态：仅修改测试脚本与静态审核报告，未运行设备，待 ChatGPT 审核
- 测试脚本提交：`6c65736289c2cf9aa2dfbb23c5fabc6837787012`
- 基线：Phase 2.8.1 最终提交 `e05bdbaef568bb505e6d2f5e8048d29b2ac4a22b`
- 本报告随后单独提交

## 1. 修改文件范围

本阶段只修改以下两个文件：

| 文件 | 改动 |
|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | `imageTools` 初始化为 `null`；`require("image.js")` 增加 try/catch；加载失败记录异常并计 FAIL，不调用 `captureScreen()` 与 `findByName()`，正常输出汇总和 `FAILED` |
| `reports/phase-2.8-static-review.md` | 更新为本阶段的审核报告 |

未修改所有其他文件，尤其是 `image.js`（保持 MD5 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`）；未修改 `main.js`、`auto.js`、`app.js`、`input.js`、`README.md` 及任何已有测试脚本。

## 2. 模块加载门禁修正说明

修正后的执行顺序：

1. `let imageTools = null; let imageLoadError = null;`
2. 使用 `try { imageTools = require("image.js"); } catch (e) { imageLoadError = e; log("[TEST] 模块加载异常: " + e); }` 保护模块加载。
3. 计算：
   - `moduleLoaded = imageLoadError == null && imageTools != null`
   - `moduleReady = moduleLoaded && typeof imageTools.findByName === "function"`
4. 执行检查：
   - `模块加载：require('image.js') 成功`（失败时 `failCount++`）
   - `导出接口：findByName 存在且为 function`（失败时 `failCount++`）
5. 如果 `moduleReady` 为假：
   - 记录 `[TEST] 门禁未通过: 模块加载或 findByName 接口检查失败，不调用 captureScreen() 与 findByName()`
   - 记录 `[TEST] findByName 调用次数: 0`
   - 跳过截图与搜索，直接进入汇总
6. 如果 `moduleReady` 为真：
   - 调用一次 `captureScreen()`
   - 检查截图对象有效
   - 读取并检查尺寸 `720x1280`
   - 仅当 `moduleReady && screenshotReady` 时调用一次 `imageTools.findByName(img, "登录按钮_绿")`
7. 最终无论成功或失败都输出汇总：
   - 失败时：`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`
   - 全部通过时：`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS`

模块加载失败时不会再次加载，也没有重试逻辑；`require("image.js")` 仅出现一次且位于 try/catch 中。

## 3. 调用次数约束检查

| 操作 | 允许次数 | 脚本静态情况 |
|---|---|---|
| `captureScreen()` | 最多 1 次 | 代码中唯一调用点：`return captureScreen();`，且仅在 `moduleReady` 为真时执行，无循环、无重试 |
| `findByName()` | 最多 1 次 | 代码中唯一调用点：`return imageTools.findByName(img, templateName);`，位于 `moduleReady && screenshotReady` 分支内，无循环、无重试 |
| `click()` / `input()` | 0 次 | 未引用 `click()`、`input.js` 或任何输入接口 |
| `recycle()` | 0 次 | 脚本未调用 `recycle()`，只输出规则说明 |

其他确认：

- 未启动游戏、未调用 `app.js`
- 未自动申请截图权限、未处理系统权限弹窗（未引用 `auto.js`）
- 未执行 ADB、Root 或其他设备操作
- 未修改模板、颜色、`threshold`、`region`
- 未新增 API、循环搜索、重试或第二次截图
- 只通过 `imageTools.findByName()` 搜索，未直接调用 `images.findMultiColors()` 或替换原生 API

## 4. 本地 Node.js vm 桩测试（非设备测试）

使用本地临时 vm 桩模拟 `require("image.js")`、`captureScreen()`、`log()`，并让 `image.js` 内部桩 `images.findMultiColors` 返回 `{x:300,y:500}`，对六种门禁场景进行逻辑验证。**这是本地 Node.js 桩测试，不是设备测试。**

| 场景 | 预期 `findByName` 调用次数 | 预期结果 | 实测 `findByName` 调用次数 | 实测 `captureScreen` 调用次数 | 结果 |
|---|---|---|---|---|---|
| 正常加载、720×1280 | 1 | SUCCESS | 1 | 1 | 通过（13 PASS / 0 FAIL，SUCCESS） |
| 截图返回 `null` | 0 | FAILED | 0 | 1 | 通过（门禁生效，FAILED） |
| 截图尺寸错误：1080×1920 | 0 | FAILED | 0 | 1 | 通过（门禁生效，FAILED） |
| `captureScreen()` 抛异常 | 0 | FAILED | 0 | 1 | 通过（门禁生效，FAILED） |
| `getWidth()` 抛异常 | 0 | FAILED | 0 | 1 | 通过（门禁生效，FAILED） |
| `require("image.js")` 抛异常 | 0 | FAILED，正常完成汇总 | 0 | 0 | 通过（异常被捕获，未中断，输出 FAILED 汇总） |

- 六种场景全部通过：`allScenariosOk=true`
- 第六种场景确认：`require("image.js")` 异常被 try/catch 捕获，未抛到外层、未中断脚本，`findByName` 调用 0 次，`captureScreen` 调用 0 次，正常输出 `[TEST] 通过: 0，失败: 2` 和 `[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`
- 正常场景：`[TEST] 通过: 13，失败: 0`，`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS`

## 5. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.8-live-screen-recognition.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 优先使用 `let`，不使用 `var` | 仅使用 `let`，未使用 `var` |
| 不使用箭头函数、模板字符串、`class`、展开运算符 | 未使用 |
| 不使用 `eval`、`Function` | 未使用 |
| 不引入 Node.js API（`fs`、`path`、`vm` 等） | 脚本内未使用 |
| 不直接调用 `images.findMultiColors()` | 未直接调用 |
| 不替换原生 API | 未替换 |
| 不修改模板、颜色、`threshold`、`region` | 未修改 |
| `image.js` 未修改 | 已确认，MD5 保持 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |
| 只修改两个指定文件 | 已确认 |

## 6. 文件 MD5

| 文件 | 行数 | MD5 |
|---|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | 162 行 | `8334C5C2A227EE327AC59346038CBCDB` |
| `image.js`（未修改） | — | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

## 7. GitHub 提交与差异范围

- Phase 2.8.1 基线：`e05bdbaef568bb505e6d2f5e8048d29b2ac4a22b`
- Phase 2.8.2 测试脚本提交：`6c65736289c2cf9aa2dfbb23c5fabc6837787012`
- 本报告提交：随后单独提交
- 差异范围：相对于 `e05bdbaef568bb505e6d2f5e8048d29b2ac4a22b`，只修改 `tests/phase-2.8-live-screen-recognition.js` 与 `reports/phase-2.8-static-review.md`
- 最终 main HEAD SHA 在交付消息中给出，并以 GitHub main 为准

## 8. 禁止操作确认

- 未运行设备脚本：是
- 未写入设备：是
- 未启动游戏：是
- 未申请截图权限：是
- 未重新截图：是
- 未点击：是
- 未执行 ADB / Root：是
- 未修改模拟器设置：是
- 未修改 `image.js` 或其他 JS 文件：是
- 未新增功能：是
