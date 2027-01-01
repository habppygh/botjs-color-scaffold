# Phase 2.8 静态审核报告：真实游戏画面识别验证准备

- 阶段：Phase 2.8 · 真实游戏画面识别验证准备
- 状态：仅静态准备完成，未运行设备，待 ChatGPT 审核
- 测试脚本提交：`c119464aeeb39a71bb52f0ab8771da0820409698`
- 基线：Phase 2.7 最终提交 `5810fdcc938693cb3f45d3731229eec6c4f1f852`
- 本报告随后单独提交

## 1. 新增文件与范围

本阶段只新增以下两个文件：

| 文件 | 说明 |
|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | 122 行，真实游戏画面识别验证脚本 |
| `reports/phase-2.8-static-review.md` | 本报告 |

未修改：

- `image.js`（保持 MD5 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`）
- `main.js`、`auto.js`、`app.js`、`input.js`
- `README.md`
- 任何已有测试脚本
- 未新增功能、未新增其他文件

## 2. 脚本完整检查流程

1. `require("image.js")` 加载模块。
2. 检查模块加载成功，检查 `findByName` 存在且为 `function`。
3. 调用一次 `captureScreen()` 获取当前屏幕图像。
4. 检查 `captureScreen()` 调用未抛异常、截图对象非 `null`/`undefined`。
5. 读取截图 `getWidth()` / `getHeight()`，检查尺寸必须为 `720x1280`。
6. 调用一次 `imageTools.findByName(img, "登录按钮_绿")`。
7. 记录实际识别结果、返回对象类型、对象标签、`x`/`y` 坐标及类型、异常信息。
8. 检查：
   - `findByName()` 调用未抛异常
   - 返回值为有效 Point 对象（非 `null` 且 `typeof` 为 `object`）
   - 返回对象包含 `x` 属性且为数字
   - 返回对象包含 `y` 属性且为数字
   - `x` 为有限整数
   - `y` 为有限整数
   - `x` 位于 `0~719` 屏幕范围
   - `y` 位于 `0~1279` 屏幕范围
9. 记录不调用 `img.recycle()`（按规则，`captureScreen()` 返回的图片不需要 `recycle()`）。
10. 输出测试统计及明确的 `SUCCESS` / `FAIL` 标记：
    - 成功：`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS`
    - 失败：`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION FAILED`

预期全部通过时为 **13 项通过 / 0 项失败**。

## 3. 调用次数与禁止操作确认（静态）

| 检查项 | 结果 |
|---|---|
| `captureScreen()` 只调用一次 | 代码中唯一调用点在第 52 行（`return captureScreen();`），无循环、无第二次调用 |
| `findByName()` 只调用一次 | 代码中唯一调用点在第 88 行（`return imageTools.findByName(img, templateName);`），无循环、无重试 |
| `img.recycle()` 未调用 | 脚本只记录不调用；无 `recycle()` 调用语句 |
| 没有点击或其他真实输入操作 | 未引用 `click()`、`input.js` 或任何输入接口 |
| 不启动游戏、不调用 `app.js` | 未 `require("app.js")`，未调用启动逻辑 |
| 不自动申请截图权限、不处理系统权限弹窗 | 未引用 `auto.js`，无权限处理逻辑 |
| 不执行 ADB、Root 或其他设备操作 | 脚本内无 ADB/Root 或设备设置操作 |
| 不重新设计颜色模板、不调整 threshold、不修改 region | 未修改 `image.js` 或模板数据 |
| 不循环搜索、不重复截图、不重试 | 无循环、无重试、无第二次 `captureScreen()` |
| 不增加多结果搜索、OCR 或其他新功能 | 未增加，仅调用现有 `findByName` |
| 只通过 `imageTools.findByName()` 执行搜索 | 未直接调用 `images.findMultiColors()` 或替换 API |
| `image.js` 未修改 | 已确认，MD5 保持 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

## 4. 静态检查结果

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
| 只新增两个指定文件，未修改任何已有 JS 文件 | 已确认 |

### 4.1 本地 Node.js vm 逻辑干跑（仅验证脚本逻辑，不是设备测试）

使用本地临时 vm 桩模拟 `require("image.js")`、`captureScreen()`、`log()`，并让 `image.js` 内部桩 `images.findMultiColors` 返回 `{x:300,y:500}`，对脚本进行逻辑干跑：

- 结果：**13 项通过 / 0 项失败**
- 成功标记：`[TEST] PHASE 2.8 LIVE SCREEN RECOGNITION SUCCESS`
- 桩统计：`captureScreen()` 调用 1 次；`images.findMultiColors` 桩调用 1 次；无 `recycle()` 调用
- 该干跑只在本地 Node.js 中执行，没有运行设备脚本、没有写入设备、没有真实截图。

## 5. 禁止操作确认（本阶段）

本阶段未执行任何设备操作：

- 未运行设备脚本
- 未写入设备
- 未启动游戏
- 未申请截图权限
- 未重新截图
- 未点击
- 未执行 ADB / Root
- 未修改模拟器设置
- 未修改 `image.js` 或其他 JS 文件

## 6. 文件 MD5 与 GitHub 提交

| 文件 | MD5 |
|---|---|
| `tests/phase-2.8-live-screen-recognition.js` | `98B323C39473C52486BD9DD73FE285DF` |
| `image.js`（基线，未修改） | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

- 测试脚本提交：`c119464aeeb39a71bb52f0ab8771da0820409698`
- 本报告提交：随后单独提交
- 当前差异范围：相对于 Phase 2.7 最终提交 `5810fdcc938693cb3f45d3731229eec6c4f1f852`，只新增 `tests/phase-2.8-live-screen-recognition.js` 和 `reports/phase-2.8-static-review.md`
- 最终 main HEAD SHA 在交付消息中给出，并以 GitHub main 为准
- 请 ChatGPT 静态审核，本阶段不授权设备执行；审核通过后再决定是否批准一次真实设备截图识别。
