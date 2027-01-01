# Phase 2.8.1 静态审核报告：真实画面识别脚本执行门禁修正

- 阶段：Phase 2.8.1 · 真实画面识别脚本执行门禁修正
- 状态：仅修改测试脚本与静态审核报告，未运行设备，待 ChatGPT 审核
- 测试脚本提交：`f2e0cf88aa279d6bd4d553c7dfcd4740c8b38502`
- 基线：Phase 2.8 最终提交 `4d71038bd95a3eb80ffbc15fbf62e43e093b525d`
- 本报告随后单独提交

## 1. 修改文件范围

本阶段只修改以下两个文件：

| 文件 | 改动 |
|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | 增加严格前置门禁：截图无效、尺寸不符或读取尺寸异常时，记录失败原因、不调用 `findByName()`、输出 `FAILED` 并正常结束 |
| `reports/phase-2.8-static-review.md` | 更新为本阶段的审核报告 |

未修改所有其他文件，尤其是 `image.js`（保持 MD5 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`）；未修改 `main.js`、`auto.js`、`app.js`、`input.js`、`README.md` 及任何已有测试脚本。

## 2. 门禁修正说明

原 Phase 2.8 脚本中，截图检查只做 PASS/FAIL 计数，截图调用异常、截图对象无效或尺寸不符时仍会继续执行 `findByName()`。本阶段已修正为：

1. `require("image.js")` 并检查模块加载成功、`findByName` 存在且为 `function`。
2. 调用一次 `captureScreen()`。
3. 检查截图对象有效。
4. 读取截图 `getWidth()` / `getHeight()`，确认尺寸为 `720x1280`。
5. 只有前面全部检查通过，才调用一次 `imageTools.findByName(img, "登录按钮_绿")`。
6. 出现以下任一情况时：
   - `captureScreen()` 抛异常
   - 截图对象为 `null` / `undefined`
   - 读取尺寸抛异常
   - 截图尺寸不是 `720x1280`
   
   脚本会记录明确的失败原因，**不调用 `findByName()`**，输出失败标记 `PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`，并正常结束测试流程。

脚本使用变量 `moduleReady` 与 `screenshotReady` 控制门禁：只有 `moduleReady && screenshotReady` 为真时，才会进入搜索调用分支；搜索调用点只出现在该分支内。

## 3. 调用次数约束检查

| 操作 | 允许次数 | 脚本静态情况 |
|---|---|---|
| `captureScreen()` | 最多 1 次 | 代码中唯一调用点：`return captureScreen();`（函数内），无循环、无第二次调用 |
| `findByName()` | 最多 1 次 | 代码中唯一调用点：`return imageTools.findByName(img, templateName);`，位于门禁通过分支内，无循环、无重试 |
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

使用本地临时 vm 桩模拟 `require("image.js")`、`captureScreen()`、`log()`，并让 `image.js` 内部桩 `images.findMultiColors` 返回 `{x:300,y:500}`，对五种门禁场景进行逻辑验证。**这是本地 Node.js 桩测试，不是设备测试。**

| 场景 | 期望 | 实测 `findByName` 调用次数 | 结果 |
|---|---|---|---|
| 正常截图：720×1280 | 执行一次 `findByName()`，输出 SUCCESS | 1 | 通过（13 PASS / 0 FAIL，SUCCESS） |
| 截图返回 `null` | 不执行 `findByName()`，输出 FAILED | 0 | 通过（门禁生效，FAILED） |
| 截图尺寸错误：1080×1920 | 不执行 `findByName()`，输出 FAILED | 0 | 通过（门禁生效，FAILED） |
| `captureScreen()` 抛异常 | 不执行 `findByName()`，输出 FAILED | 0 | 通过（门禁生效，FAILED） |
| 读取尺寸 `getWidth()` 抛异常 | 不执行 `findByName()`，输出 FAILED | 0 | 通过（门禁生效，FAILED） |

- 五种场景全部通过门禁逻辑验证：`allScenariosOk=true`
- 正常场景：`[TEST] 通过: 13，失败: 0`，`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS`
- 所有异常/无效截图场景：`findByName` 调用次数均为 0，并输出 `[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`

## 5. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.8-live-screen-recognition.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 优先使用 `let` | 仅使用 `let`，未使用 `var` |
| 不使用箭头函数、模板字符串、`class`、展开运算符 | 未使用 |
| 不使用 `eval`、`Function` | 未使用 |
| 不使用 Node.js `fs`、`path`、`vm` | 脚本内未使用 |
| 不直接调用 `images.findMultiColors()` | 未直接调用 |
| 不替换原生 API | 未替换 |
| 不修改模板数据 | 未修改 |
| `image.js` 未修改 | 已确认，MD5 保持 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |
| 只新增/修改两个指定文件 | 已确认 |

## 6. 文件 MD5

| 文件 | 行数 | MD5 |
|---|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | 148 行 | `24C0C320EA7D7C10588CB55BBA0AE4B1` |
| `image.js`（未修改） | — | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

## 7. GitHub 提交与差异范围

- Phase 2.8 原始提交（保留）：`c119464aeeb39a71bb52f0ab8771da0820409698`（脚本）、`4d71038bd95a3eb80ffbc15fbf62e43e093b525d`（报告）
- Phase 2.8.1 测试脚本提交：`f2e0cf88aa279d6bd4d553c7dfcd4740c8b38502`
- 本报告提交：随后单独提交
- 差异范围：相对于 `4d71038bd95a3eb80ffbc15fbf62e43e093b525d`，只修改 `tests/phase-2.8-live-screen-recognition.js` 与 `reports/phase-2.8-static-review.md`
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
