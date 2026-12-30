# Phase 1.4.2 · var / let 边界确认、全面排查与综合测试

- 时间：2026-12-30
- 引擎：Bot.js Pro 1.0.4 / 第一代 Rhino（默认 `rhino`）
- 设备：MuMu 模拟器，Android 12 / SDK 32，720×1280
- 结论：**PASS**

## 1. 向 ChatGPT 确认的 var / let 边界

- `var` 属于 ES5；`let`、`const` 属于 ES6（ES2015）。
- Bot.js Pro 第一代 Rhino 1.7.14 官方仅支持 ES5 和部分 ES6；Rhino 官方兼容性表：
  - `let` 基本声明、块级作用域、内外层同名隔离、`for (let i...)` 基本语法：支持
  - TDZ（暂时性死区）：不支持标准语义（No）
  - `for` 每轮独立闭包绑定 / `for-in` 每轮独立绑定：不支持完整标准行为（No）
  - `const`：基本声明支持，但完整块级作用域/重新赋值保护测试未通过，语义不完整。
- 选择规则：
  - **适合用 let**：普通局部变量、配置变量、简单块级临时变量、循环变量（循环体内不创建依赖每轮独立变量的闭包或异步回调）。
  - **适合/必须用 var**：兼容纯 ES5 环境；需要函数作用域或变量提升；需要在循环中创建闭包捕获每轮变量（`var` + IIFE）；需要顶层 `var` 挂到全局对象。
  - 不要依赖 `let` 的 TDZ 报错，也不要在 `for (let i...)` 中创建闭包依赖每轮独立的 `i`。
  - 不使用 `const`。

## 2. 脚本全面排查结果

排查文件：`main.js`、`auto.js`、`app.js`、`input.js`、`image.js`、`README.md`。

| 检查项 | 结果 |
|---|---|
| 剩余 `var` | 0（五个 JS 与 README 均为 0） |
| `const` | 0 |
| 箭头函数 / 模板字符串 / class / 展开运算符 | 未使用（README 的样式文本除外，不在 JS 中） |
| TDZ 依赖（声明前访问） | 无；所有 `let` 均先声明后使用 |
| `for` 循环闭包捕获 | 无；五个 JS 中没有 `for` 循环内创建闭包，循环只用于普通索引遍历/等待 |
| 同作用域重复声明 | 无；`node --check` 全部通过 |
| 依赖顶层 `let` 挂到全局对象 | 无；模块内通过 `require` 导出函数/对象 |
| 语法检查 | `node --check main.js auto.js app.js input.js image.js` 全部通过 |

结论：当前五个 JS 只使用了 Rhino 1.7.14 已实测支持的简单 `let` 语义，没有触碰 TDZ、循环闭包、`const` 等不完整 ES6 语义；符合“非必要不用 var，优先 let”的约定。

## 3. 本轮修改

- `README.md`：新增「10. var / let 使用边界（重要）」章节，记录 ES5/ES6 边界、Rhino 1.7.14 的 `let` 限制与选择规则，并把原「一句话总结」顺延为第 11 节。
- 五个 JS 代码：在上一轮已全部使用 `let`（commit `2c3773e`），本轮排查后无需回退为 `var`。
- 未修改 `auto.js`/`app.js`/`input.js`/`image.js` 的功能逻辑。

## 4. 综合测试结果（全部 PASS）

### 测试 A：模块加载 + 离线图色综合测试（`let_full_test.js`）

- 模块：`auto.js`、`app.js`、`input.js`、`image.js` 均可 `require`，导出类型正确。
- 固定截图 `phase-1.1-before-click.png`（720×1280）：
  - `images.pixel(270,935)` = `#ff55b435`
  - `images.detectsColor(img, 0x55B435, 270, 935, 0, "diff")` = `true`
  - `findMultiColors` 正向：`(262, 924)` 非 null；反向：null
  - `findImage`（模板 208×74，threshold 0.9）：`(256, 888)` 非 null
  - 图片 `recycle()`：`template.recycle()`、`img.recycle()` 均执行
- 结果：`LET FULL OFFLINE TEST SUCCESS`；`status=finished`，`engine=rhino`，无异常。
- 原始记录：`evidence/let-full-offline.raw.json`

### 测试 B：`main.js` 完整整合流程（let 版）

- 执行前 `adb keyevent 3` 回桌面，确认 Launcher；单次运行 `engines.run_file path=main.js`。
- 流程全部通过：
  - 自动授权截图：`[AUTO] 截屏权限请求成功`
  - 保存启动前截图：`phase-1.4-before.png`
  - 名称启动：`APP_NAME=光之觉醒` 匹配 `次神：光之觉醒`，`LAUNCH_METHOD: name`
  - 按 `waitMs=20000` 等待
  - 保存启动后截图：`phase-1.4-after.png`，读取尺寸 `720x1280`
  - 最终前台：`com.ninestudio.qycs.cn` / `com.cocos.game.AppActivity`
  - `img.recycle()` 已调用
  - 结果：`PHASE 1.4 FINAL FLOW SUCCESS`
- 执行记录：`status=finished`，`engine=rhino`，`durationMs=25810`，`consoleCount=35`，无异常。
- 拉回截图：`evidence/let-full-test-before.png`、`evidence/let-full-test-after.png`（启动后画面为游戏加载插画，前台仍在游戏）。
- 原始记录：`evidence/let-full-main.raw.json`

### 测试 C：`input.js` let 版真实点击

- 回到桌面后在空白角落 `(5, 1275)` 调用 `input.js` 点击一次。
- 日志：`[INPUT] 点击结果: true`；点击前/后前台包名均为 `app.lawnchair`，未误触其他应用。
- 结果：`LET INPUT TEST SUCCESS`；`status=finished`，`engine=rhino`，无异常。
- 原始记录：`evidence/let-full-input.raw.json`

## 5. 最终结论

- `let` 在当前 Bot.js Pro 1.0.4 默认 Rhino 引擎中可用，但只限于基础声明、块级作用域等简单语义；不能把现代 ES6 的 TDZ、循环闭包行为当成可靠能力。
- 现有脚本全部使用 `let`，经排查不依赖 TDZ、循环闭包、`const`，因此安全；如以后需要循环闭包捕获每轮变量，应改用 `var` + IIFE（或把循环体抽成带参数的函数），不要依赖 `for (let ...)` 的闭包行为。
