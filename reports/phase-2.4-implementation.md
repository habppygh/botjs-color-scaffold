# Phase 2.4 · 多点比色封装 · 最小实现报告

- 日期：2027-01-01
- 阶段：Phase 2.4 静态实现（未运行设备脚本）
- 代码/测试/README 提交 SHA：`5bc2094e767ea963e9cc4f3ea97a99f732f0a1ac`
- 说明：本报告随后单独提交；最终 GitHub HEAD 以 `main` 为准。

---

## 1. 新增接口及参数说明

在 `image.js` 新增并导出：

```js
imageTools.detectsMultiColors(img, x, y, firstColor, colors, options)
```

内部实现函数签名：

```js
function detectsMultiColors(img, x, y, firstColor, colors, options)
```

| 参数 | 类型 | 说明 | 是否必填 |
|---|---|---|---|
| `img` | Image | 要判断的图片，不能为空 | 是 |
| `x` | number | 起始点横坐标，有限整数，范围 `0 <= x < 720` | 是 |
| `y` | number | 起始点纵坐标，有限整数，范围 `0 <= y < 1280` | 是 |
| `firstColor` | number \| string | 起始点颜色，使用现有着色校验逻辑 | 是 |
| `colors` | Array | 偏移点数组，每项 `[dx, dy, color]`，使用现有偏移点校验逻辑 | 是 |
| `options` | Object | 可选，支持 `threshold` 和 `region`，使用现有选项校验逻辑 | 否 |

导出接口变化：`module.exports` 新增 `detectsMultiColors: detectsMultiColors`；原有 `findMultiColors`、`findImage`、`findByName`、`parseHelperFormat` 四个导出保持不变。

### 与 `findMultiColors` 的区别

| 函数 | 功能 | 返回值 |
|---|---|---|
| `findMultiColors` | 在图像中搜索符合条件的位置 | `Point` / `null` |
| `detectsMultiColors` | 判断指定坐标是否符合多点颜色条件 | `boolean` |

没有把两个函数合并，也没有改变 `findMultiColors` 的行为。

## 2. 参数校验规则

校验顺序（全部在调用原生 API 之前完成）：

1. `img == null`：抛出 `[IMAGE] img 不能为空`。
2. `validatePoint(x, y)`：
   - `x`、`y` 必须是 `number`、有限数（`isFinite`）、整数（`Math.floor(v) === v`）；
   - 非数字字符串（如 `"262"`）、小数、`Infinity`、`-Infinity` 均拒绝；
   - 范围必须满足 `0 <= x < 720` 且 `0 <= y < 1280`；`-1`、`x=720`、`y=1280` 等超出范围均拒绝。
3. `validateFirstColor(firstColor)`：复用现有着色校验，非法颜色抛出 `[IMAGE]` 错误。
4. `validateColorPoints(colors)`：复用现有偏移点校验，空数组、格式错误、非有限整数偏移、非法颜色均抛出 `[IMAGE]` 错误。
5. `validateOptions(options)`：复用现有选项校验；`options` 非对象、`threshold` 超出 `0~255` 或非数字、`region` 不合法均抛出 `[IMAGE]` 错误；支持 `threshold` 与官方文档列出的 `region`。

其他规则：

- 所有错误信息以 `[IMAGE]` 开头。
- 不修改用户传入的 `colors`、`options` 对象；校验只读，不重新赋值、不追加字段。
- 不自动点击，不做任何输入操作。
- 不新增颜色格式转换；字符串颜色按已实测格式使用，现有数字颜色校验逻辑保持原样。

## 3. 原生 API 调用方式

参数校验通过后，直接调用已经实测通过的原生 API：

```js
let matched = images.detectsMultiColors(
    img,
    x,
    y,
    firstColor,
    colors,
    options
);

log("[IMAGE] 多点比色结果: " + matched);

return matched;
```

- 返回原生布尔值 `true` / `false`，不转换成其他结果。
- 调用前记录日志 `[IMAGE] 多点比色开始: (x, y)`，调用后记录 `[IMAGE] 多点比色结果: ...`。
- 使用 `images.detectsMultiColors` 动态属性调用，便于测试脚本临时替换桩函数做隔离验证。

## 4. 测试脚本与测试结果

### 4.1 测试脚本

- 路径：`tests/phase-2.4-detects-multicolors.js`
- 设计原则：
  - 先临时将 `images.detectsMultiColors` 替换为桩函数并确认替换成功；
  - 若无法替换，记录失败并**跳过所有封装调用测试**，不冒险触发真实图像识别 API；
  - 所有参数校验测试检查两点：抛出以 `[IMAGE]` 开头的错误 + 原生桩调用次数没有增加；
  - 合法参数传递测试使用桩函数，不调用真实原生识别，只检查参数原样传入、对象未被修改、返回值透传；
  - 测试结束在 `finally` 中恢复 `images.detectsMultiColors` 并检查已恢复。

### 4.2 测试覆盖项

- 模块与导出：
  - `require("image.js")` 成功；
  - `detectsMultiColors` 存在且为 `function`；
  - 原有四个导出接口均存在。
- 参数拒绝测试（25 个非法用例，每个检查“抛出 `[IMAGE]` 错误”和“未调用原生 API”）：
  - `img` 为 `null`、`undefined`；
  - `x`、`y` 非整数（`1.5`、`924.5`）；
  - `x`、`y` 非数字字符串（`"262"`、`"924"`）；
  - `x`、`y` 为 `Infinity`、`-Infinity`；
  - `x`、`y` 超出屏幕范围（`-1`、`x=720`、`y=1280`）；
  - 非法基准颜色（`"#12345"`、`0x1000000`）；
  - 空颜色点数组 `[]`；
  - 非法偏移点（格式 `[1,0]`、`dx=1.5`、`dy=Infinity`、非法颜色 `"#12345"`）；
  - 非法 `threshold`（`300`、`-1`、`"10"`）；
  - 非对象 `options`。
- 合法参数透传测试（使用桩函数）：
  - 合法调用不抛异常；
  - 原生返回 `true` 时封装返回 `true`；原生返回 `false` 时封装返回 `false`；
  - `img`、`x`、`y`、`firstColor`、`colors`、`options` 均原样传给原生 API；
  - `colors`、`options` 调用后未被修改；
  - 含 `region: [0, 0, 720, 1280]` 的合法 `options` 可接受并原样透传。

### 4.3 本地 Node 桩环境自检结果

> 说明：以下为本地 Node `vm` 桩环境逻辑自检，仅用于静态实现阶段验证逻辑，不是设备测试，也没有调用真实图像识别 API；该临时桩脚本不在仓库内，不随项目提交。

- 回归检查：`7/7 PASS`
  - `parseHelperFormat` 格式 1 正常
  - `parseHelperFormat` 格式 2 正常
  - `findMultiColors` 正常调用底层
  - `findByName` 命名模板正常
  - `findImage` 正常调用底层
  - 原有四个导出保持
  - 新导出 `detectsMultiColors` 存在
- Phase 2.4 测试脚本结果：
  - `[TEST] 通过: 75，失败: 0`
  - `[TEST] PHASE 2.4 DETECTS MULTICOLORS TEST SUCCESS`
- 隔离验证关键结果：
  - 参数校验阶段原生桩调用次数：`0`
  - 整个测试过程中真实原生 API 调用次数：`0`（`realNativeCalled=0`）
  - 测试结束后 `images.detectsMultiColors` 已恢复为原始对象：`true`

## 5. 静态语法与规范检查结果

| 检查项 | 结果 |
|---|---|
| `node --check image.js` | 退出码 `0`，通过 |
| `node --check tests/phase-2.4-detects-multicolors.js` | 退出码 `0`，通过 |
| 使用 `const` | 0 处 |
| 使用 `var` | 0 处（`image.js` 与测试脚本均为 0） |
| `eval()` / `Function()` | 未使用 |
| 箭头函数、模板字符串、`class`、展开运算符 | 代码中未使用（`image.js` 中仅原有注释含省略号文本） |
| 引入 Node.js 运行时 API 或依赖 | 项目文件未引入；测试脚本仅使用 Rhino/JS 语法 |
| `main.js`、`auto.js`、`app.js`、`input.js` | 未修改，MD5 与基线一致 |
| 是否运行设备脚本 | **否** |

未修改文件哈希核对：

- `main.js`：`E377886E54A662546D160ACB3FCEEC48`
- `auto.js`：`82D2DFF7BBFC40FA54FDBCAFAAD9A1CB`
- `app.js`：`62F19E4577B624DCA40A01B61783DD37`
- `input.js`：`4277D8065FC64CA1F6D142D604CB6908`

## 6. 修改文件清单

| 文件 | 操作 | MD5 |
|---|---|---|
| `image.js` | 修改：新增 `validatePoint`、`detectsMultiColors`、导出 `detectsMultiColors`；更新文件头注释和 `validateOptions` 注释 | `8E011BE688FCFFB49F476E396DB4F8E0` |
| `tests/phase-2.4-detects-multicolors.js` | 新增：Phase 2.4 静态实现测试脚本 | `E06DA89F37435E88A4933EABE50358A8` |
| `README.md` | 小幅更新：新增 `detectsMultiColors` 用途说明、固定坐标示例、搜索型与定点型区别；更新阶段状态 | `19DC6A3A11DDEDE947E041AD05D42675` |
| `reports/phase-2.4-implementation.md` | 新增：本报告 | 随后提交 |

未修改 `main.js`、`auto.js`、`app.js`、`input.js`。

## 7. 阶段纪律确认

- 本阶段只做代码实现与静态验证，未运行设备脚本。
- 未启动游戏、未申请截图权限、未截图、未点击、未执行 ADB 或 Root 操作、未修改模拟器设置。
- 未把 `detectsMultiColors` 接入正式游戏流程。
- 未扩展多结果找色、多目标批量比色、多分辨率适配、独立颜色容差、自动点击、状态机、性能优化或复杂配置结构。
- 等待 ChatGPT 审核 Phase 2.4 实现，之后再按安排进行离线设备验证。

## 8. GitHub Commit SHA

- Phase 2.4 实现提交（`image.js`、`tests/phase-2.4-detects-multicolors.js`、`README.md`）：`5bc2094e767ea963e9cc4f3ea97a99f732f0a1ac`
- 本报告随后单独提交；最终 HEAD 以 GitHub `main` 为准。
