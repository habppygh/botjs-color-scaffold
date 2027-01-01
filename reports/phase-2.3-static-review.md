# Phase 2.3 · detectsMultiColors · Rhino 1.0.4 离线兼容性验证 · 静态准备审核报告

- 日期：2027-01-01
- 阶段：Phase 2.3 静态准备（未执行设备脚本）
- 基线：Phase 2.2 HEAD `bcc7a87d4e6c06f1e75ef38e995179be436058d8`
- 测试脚本提交 Commit：`92a25909d7fd28ca569c623c3626721d1a1a8be4`
- 说明：本报告在测试脚本提交之后单独提交；最终 GitHub HEAD 以 `main` 为准。

---

## 1. 测试脚本路径

- 本地路径：`tests/phase-2.3-detects-multicolors.js`
- 行数：132 行
- MD5：`A678424728362480BFEB508BB1E81575`
- 设备运行时要求：与既有 `phase-1.1-before-click.png` 放在同一 MCP 工作目录（`/storage/emulated/0/botjs/mcp/`）。

## 2. 测试使用的历史 PNG 路径

- 设备端路径（测试脚本通过 `engines.myEngine().cwd()` 拼接）：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- 本地仓库留档：`evidence/phase-1.1-before-click.png`
  - 大小：1085233 字节
  - MD5：`0A7C5BD52998D67A66244887B062F215`
- 该文件为此前 Phase 2.1 已确认存在的历史截图；测试脚本只读该文件，不重新截图、不替换图片。

## 3. 测试调用参数

统一约定（按 ChatGPT Phase 2.3 任务书）：

- `firstColor` 使用官方明确支持的字符串格式。
- `colors` 子项的 `color` 统一使用官方示例采用的字符串格式，不测试数字颜色。
- 不传 `region`。
- 不传 `algorithm`。
- 起始坐标：`(262, 924)`（历史验证过的登录按钮附近绿色样本点）。
- 偏移点：

```js
let colors = [
    [1, 0, "#55B435"],
    [0, 1, "#55B435"],
    [-1, 0, "#55B435"],
    [0, -1, "#55B435"]
];
```

### 3.1 正向测试

```js
let matched = images.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    colors,
    { threshold: 0 }
);
```

- 预期：调用不抛异常；`typeof matched === "boolean"`；`matched === true`。

### 3.2 反向测试

```js
let mismatchColors = [
    [1, 0, "#FF00FF"],
    [0, 1, "#FF00FF"],
    [-1, 0, "#FF00FF"],
    [0, -1, "#FF00FF"]
];

let negative = images.detectsMultiColors(
    img,
    262,
    924,
    "#FF00FF",
    mismatchColors,
    { threshold: 0 }
);
```

- 使用明显不匹配的洋红色 `#FF00FF`。
- 预期：调用不抛异常；`typeof negative === "boolean"`；`negative === false`。

### 3.3 threshold 选项验证

```js
let thresholdCheck = images.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    colors,
    { threshold: 10 }
);
```

- 同一正向样本传 `{ threshold: 10 }`，验证 `options` 对象中的 `threshold` 能正常传入且不破坏调用。
- 预期：调用不抛异常；`typeof thresholdCheck === "boolean"`；`thresholdCheck === true`。

## 4. 正向、反向测试预期汇总

| 测试 | 颜色与参数 | 预期返回值 | 预期类型 |
|---|---|---|---|
| 正向匹配 | `firstColor="#55B435"`，4 个偏移点同为 `"#55B435"`，`{threshold: 0}` | `true` | `boolean` |
| 反向匹配 | `firstColor="#FF00FF"`，4 个偏移点同为 `"#FF00FF"`，`{threshold: 0}` | `false` | `boolean` |
| threshold 选项 | `firstColor="#55B435"`，同正向偏移点，`{threshold: 10}` | `true` | `boolean` |

## 5. 返回类型检查方式

- 先记录输出：`[TEST] <测试名> 返回值: <value>，类型: <typeof value>`。
- 再分别断言：
  - `typeof result === "boolean"`
  - 正向与 threshold 选项断言 `result === true`
  - 反向断言 `result === false`
- 所有调用通过 `safeCall()` 包裹 `try/catch`：若有异常记录 `[TEST] <测试名> 异常: <e>`，不重试、不换 API、不补救。

## 6. 图片资源释放方式

- 使用 `images.read(imgPath)` 读取历史 PNG；若返回 `null`，记录错误并输出失败标记后退出。
- 读取成功后，所有检查执行完毕统一调用 `img.recycle()`，并输出 `[TEST] 已调用 img.recycle()`。
- 所有 API 调用异常均被捕获记录，流程仍会继续到 `img.recycle()`，避免图片资源未释放。
- 本脚本不调用 `captureScreen()`，不涉及截图对象回收问题。

## 7. 静态检查结果

| 检查项 | 方法 | 结果 |
|---|---|---|
| 语法检查 | `node --check tests/phase-2.3-detects-multicolors.js` | 退出码 `0`，通过 |
| 变量规范 | 检索测试脚本中 `const` / `var` | 0 处匹配，全部使用 `let`，通过 |
| 只读取历史 PNG | 检索 `images.*` 调用 | 仅出现 `images.read` 与 `images.detectsMultiColors`，通过 |
| 禁止 API/设备操作检查 | 检索 `requestScreenCapture`、`captureScreen`、`launchApp`、`click(`、`shell(`、`Root`、`adb` | 0 处匹配，通过 |
| image.js 未被修改 | `image.js` MD5 与 Phase 2.2 基线核对 | MD5 仍为 `9B568D7540E0135725671604B9465E10`，通过 |
| 测试项数 | 静态统计 `check(` 调用 | API 存在时共 11 项检查（图片尺寸 1 + API 存在 1 + 正向 3 + 反向 3 + threshold 3） |

说明：若设备上 `typeof images.detectsMultiColors !== "function"`，脚本会记录类型、判定 API 存在性检查失败，并跳过后续调用（不做重试或替换 API），最终输出失败标记。

## 8. 设备脚本执行声明

- **明确说明：本阶段没有执行设备脚本。**
- 未向设备写入测试脚本。
- 未启动游戏。
- 未申请截图权限。
- 未重新截图。
- 未点击任何游戏控件。
- 未执行 ADB 输入或 Root 操作。
- 未修改模拟器设置。
- 未修改 `image.js`，未开发封装，未扩展功能。
- 等待 ChatGPT 审核本静态准备报告并单独明确批准后，才进行 Phase 2.3 设备验证。

## 9. GitHub Commit SHA

- 测试脚本提交：`92a25909d7fd28ca569c623c3626721d1a1a8be4`（`Phase 2.3: add detectsMultiColors compatibility test script`）
- 本报告随后单独提交；最终 HEAD 以 GitHub `main` 为准。
