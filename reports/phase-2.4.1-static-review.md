# Phase 2.4.1 · 定点多点比色封装 · Rhino 离线验证准备 · 静态审核报告

- 日期：2027-01-01
- 阶段：Phase 2.4.1 静态准备（未执行设备脚本）
- 基线：Phase 2.4 HEAD `588d230aaba45661e9ce869d7aac3f8200ebbe22`
- 测试脚本提交 SHA：`03122d4b0760bf49ad7e27a716e25751b1b917eb`
- 说明：本报告随后单独提交；最终 GitHub HEAD 以 `main` 为准。

---

## 1. 测试脚本路径及 MD5

- 路径：`tests/phase-2.4.1-rhino-validation.js`
- 行数：147 行
- MD5：`B6369D92323C5600CA501692EA4D7E48`
- 设备运行要求：与 `image.js`、`phase-1.1-before-click.png` 放在同一 MCP 工作目录（`/storage/emulated/0/botjs/mcp/`）。

历史截图：

- 设备运行路径（由 `engines.myEngine().cwd()` 拼接）：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- 本地仓库留档：`evidence/phase-1.1-before-click.png`（1085233 字节，MD5 `0A7C5BD52998D67A66244887B062F215`）
- 本次仅静态准备，未向设备写入脚本、未读取设备文件、未重新截图。

`image.js` 未修改，MD5 仍为 `8E011BE688FCFFB49F476E396DB4F8E0`。

## 2. 测试参数与预期结果

### 2.1 初始化检查

| 检查 | 预期 |
|---|---|
| `require("image.js")` 成功 | 模块对象非空 |
| 五个导出接口存在 | `findMultiColors`、`detectsMultiColors`、`findImage`、`findByName`、`parseHelperFormat` 均为 `function` |
| 读取 `phase-1.1-before-click.png` 成功 | 图片非空，尺寸 `720x1280` |
| 读取失败时 | 记录错误并 `exit()` 停止，不继续执行 |

### 2.2 三组封装调用测试

测试统一调用 `imageTools.detectsMultiColors(...)`，不直接调用 `images.detectsMultiColors(...)`，不替换原生 API。

**1. 正向匹配**

```js
let matched = imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    [
        [1, 0, "#55B435"],
        [0, 1, "#55B435"],
        [-1, 0, "#55B435"],
        [0, -1, "#55B435"]
    ],
    {
        threshold: 0
    }
);
```

预期：调用无异常；返回值类型为 `boolean`；返回 `true`。

**2. 反向匹配**

- 坐标仍为 `(262, 924)`。
- 偏移点仍为 `[[1,0],[0,1],[-1,0],[0,-1]]`。
- `firstColor` 与所有偏移点颜色全部换成 `"#FF00FF"`。
- `options` 仍为 `{ threshold: 0 }`。

```js
let matched = imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#FF00FF",
    [
        [1, 0, "#FF00FF"],
        [0, 1, "#FF00FF"],
        [-1, 0, "#FF00FF"],
        [0, -1, "#FF00FF"]
    ],
    {
        threshold: 0
    }
);
```

预期：调用无异常；返回值类型为 `boolean`；返回 `false`。

**3. threshold 验证**

- 坐标、颜色、偏移点与正向样本相同。
- `options` 改为 `{ threshold: 10 }`。

```js
let matched = imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    [
        [1, 0, "#55B435"],
        [0, 1, "#55B435"],
        [-1, 0, "#55B435"],
        [0, -1, "#55B435"]
    ],
    {
        threshold: 10
    }
);
```

预期：调用无异常；返回值类型为 `boolean`；返回 `true`。

### 2.3 脚本日志设计

每组测试都会记录：

- 调用参数日志（明确写出 `imageTools.detectsMultiColors(img, 262, 924, ...)`）；
- 返回值及 `typeof` 类型；
- 异常信息（若抛异常，由 `safeCall()` 的 `try/catch` 记录）；
- 逐项 `[TEST] PASS/FAIL` 断言；
- 结束时 `img.recycle()` 记录及最终通过/失败统计。

预期全部正常时的检查数：`16` 项（模块加载 1 + 五个导出 5 + 图片尺寸 1 + 正向 3 + 反向 3 + threshold 3）。全部通过时输出：

```text
[TEST] 通过: 16，失败: 0
[TEST] PHASE 2.4.1 RHINO VALIDATION TEST SUCCESS
```

## 3. 静态检查结果

| 检查项 | 方法 | 结果 |
|---|---|---|
| 语法检查 | `node --check tests/phase-2.4.1-rhino-validation.js` | 退出码 `0`，通过 |
| 使用 `const` | 检索 `const` | 0 处，通过 |
| 使用 `var` | 检索 `var` | 0 处，脚本全部使用 `let`，通过 |
| `eval()` / `Function()` | 大小写敏感检索 | 0 处，通过 |
| 箭头函数、模板字符串、`class`、展开运算符 | 大小写敏感检索 | 实际代码 0 处（仅文件头注释含省略号 `...`），通过 |
| Node.js 运行时 API | 检查脚本内容 | 未引入 `require` 除 `"image.js"` 外的模块，无 Node.js API，通过 |
| 是否直接调用原生 API | 检索 `images.detectsMultiColors(` | 0 处，仅使用封装 `imageTools.detectsMultiColors(...)`，通过 |
| 是否临时替换原生 API | 检索 `images.detectsMultiColors =` | 0 处，通过 |
| 图片相关调用 | 检索 `images.*` | 代码中仅 `images.read(imgPath)` 读取历史截图，通过 |
| 设备/输入类 API | 检索 `requestScreenCapture`、`captureScreen`、`launchApp`、`click(`、`shell(`、`Root`、`adb` | 0 处，通过 |
| image.js 未修改 | MD5 核对 | 仍为 `8E011BE688FCFFB49F476E396DB4F8E0`，通过 |

说明：脚本头注释中的 `imageTools.detectsMultiColors(...)` 与“不临时替换 images.detectsMultiColors”属于说明文字，不构成调用；实际代码只在三组测试中调用封装函数，并在结束时调用 `img.recycle()`。

## 4. 禁止操作确认

本阶段严格遵守静态准备边界：

- **未运行任何设备脚本。**
- 未向设备写入测试脚本。
- 未启动游戏。
- 未申请截图权限。
- 未重新截图、未替换历史 PNG。
- 未点击任何游戏控件。
- 未执行 ADB 或 Root 操作。
- 未修改模拟器设置。
- 未修改 `image.js`。
- 未接入正式游戏流程。
- 未复用 Phase 2.4 的桩测试作为设备测试；本脚本不替换 `images.detectsMultiColors`，三组测试均通过 `imageTools.detectsMultiColors(...)` 封装入口调用。
- 未因任何失败更换 API、修改参数或重试（本阶段未执行，故无失败重试行为）。
- 等待 ChatGPT 审核本静态准备报告并单独明确批准后，才进行 Phase 2.4.1 离线设备验证。

## 5. GitHub Commit SHA

- 测试脚本提交：`03122d4b0760bf49ad7e27a716e25751b1b917eb`（`Phase 2.4.1: add wrapper Rhino validation test script`）
- 本报告随后单独提交；最终 HEAD 以 GitHub `main` 为准。
