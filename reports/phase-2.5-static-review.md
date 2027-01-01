# Phase 2.5 静态实现报告：命名模板定点比色 detectsByName

- 阶段：Phase 2.5 · 命名模板定点比色入口
- 状态：静态实现与本地 Node.js vm 桩测试完成，待 ChatGPT 审核
- 实现提交：`0d28cfe8295b6384f4cb08250751ce62163683b7`
- 基线：Phase 2.5 任务书；上一个阶段提交为 Phase 2.4.1 的 `e0a189e56e04afe13b09b885188508f32d833a5e`
- 约束确认：本阶段只做静态代码修改和本地桩测试，未运行设备脚本、未写入设备、未启动游戏、未申请截图权限、未重新截图、未点击、未执行 ADB/Root、未修改模拟器设置、未接入正式游戏流程、未修改 `main.js` / `auto.js` / `app.js` / `input.js`。

## 1. 修改文件与具体差异

本次提交（`0d28cfe8295b6384f4cb08250751ce62163683b7`）包含以下文件：

| 文件 | 改动 |
|---|---|
| `image.js` | 新增 `detectsByName(img, x, y, name)` 函数（第 238 行起）；在 `module.exports` 增加 `detectsByName: detectsByName`（第 516 行）；顶部注释补充 Phase 2.5 |
| `README.md` | 新增 7.9 节 `detectsByName` 简短示例与四条说明（第 467 行起）；同步更新 Phase 2.4.1 已通过设备验证的状态和 `image.js` 接口列表 |
| `tests/phase-2.5-named-point-color.js` | 新增本地 Node.js vm 桩测试脚本（368 行） |
| `reports/phase-2.5-static-review.md` | 本报告（随后单独提交） |

`image.js` 新增逻辑：

```js
// 按模板名做定点多点比色（使用模板的 firstColor、colors、threshold；不使用 region）
function detectsByName(img, x, y, name) {
    if (typeof name !== "string" || name.length === 0) {
        throw new Error("[IMAGE] 模板名称不能为空");
    }

    if (!Object.prototype.hasOwnProperty.call(COLOR_TEMPLATES, name)) {
        throw new Error("[IMAGE] 不存在的颜色模板: " + name);
    }

    let template = COLOR_TEMPLATES[name];

    return detectsMultiColors(
        img,
        x,
        y,
        template.firstColor,
        template.colors,
        {
            threshold: template.threshold
        }
    );
}
```

要点：

- 只复用现有 `detectsMultiColors()`，没有复制颜色校验或多点比色逻辑。
- 只传 `template.firstColor`、`template.colors`、`{ threshold: template.threshold }`；不传递模板的 `region`。
- 返回 `detectsMultiColors()` 的原生 `boolean`，不做转换。
- 不修改 `COLOR_TEMPLATES` 及任何现有模板数据；不修改传入的坐标、颜色数组或对象。
- 未引入 `eval`、`Function`、箭头函数、模板字符串、`class`、展开运算符或 Node.js 运行时 API。
- 未修改 `main.js`、`auto.js`、`app.js`、`input.js`。

`README.md` 7.9 节示例：

```js
let imageTools = require("image.js");
let img = captureScreen(); // 不要 recycle

let matched = imageTools.detectsByName(
    img,
    262,
    924,
    "登录按钮_绿"
);

if (matched) {
    log("检测到登录按钮");
}
```

并明确说明：这是定点比色不是搜索；坐标由调用方提供；颜色点、基准色和 `threshold` 来自模板；不执行点击操作。

## 2. 本地 Node.js vm 桩测试结果

执行命令：

```text
node --check image.js
node --check tests/phase-2.5-named-point-color.js
node tests/phase-2.5-named-point-color.js
```

结果：

- `image.js` 语法检查：exit 0（通过）
- `tests/phase-2.5-named-point-color.js` 语法检查：exit 0（通过）
- Phase 2.5 测试：**102 项通过 / 0 项失败**
- 成功标记：`[TEST] PHASE 2.5 NAMED POINT COLOR TEST SUCCESS`

测试脚本使用 `vm.createContext()` 加载真实 `image.js`，并把 `images.detectsMultiColors`、`images.findMultiColors`、`images.findImage` 替换为记录参数的桩函数；没有调用真实截图或识别 API。

### 2.1 测试覆盖明细

| 类别 | 覆盖内容 | 结果 |
|---|---|---|
| 导出检查 | 模块加载成功；`detectsByName` 存在且为 `function`；原有五个导出仍存在 | PASS |
| 模板数据检查 | `登录按钮_绿` 存在，`firstColor="#55b435"`，四个偏移点与预期一致，`threshold=0` | PASS |
| 正常调用 | 用 `登录按钮_绿` 在 `(262,924)` 调用，正常无异常 | PASS |
| 参数透传 | `img` 原样传递；坐标 `(262,924)` 原样传递；`firstColor` 与模板一致；`colors` 与模板一致；`options` 只包含 `threshold` 且与模板一致；不传 `region` | PASS |
| 返回值 | 底层返回 `true` 时包装函数返回 `true`；底层返回 `false` 时返回 `false` | PASS |
| 日志 | 包含 `[IMAGE] 多点比色开始: (262, 924)` 与 `[IMAGE] 多点比色结果: true` | PASS |
| 空/非法模板名 | 空字符串、`null`、`undefined`、数字均抛出 `[IMAGE]` 错误；不存在的模板名抛出 `[IMAGE]` 错误且错误信息包含模板名；以上均未触发原生 API | PASS |
| 非法图片/坐标 | 图片为 `null`；`x=-1`、`x=720`、`y=-1`、`y=1280`、`x=1.5`、`y="924"`、`x=Infinity` 均由现有校验抛出 `[IMAGE]` 错误；均未触发原生 API | PASS |
| 非法颜色参数 | 现有 `detectsMultiColors` 校验入口拒绝非法基准色、空颜色点数组、非法偏移点颜色、非法偏移点格式；均未触发原生 API | PASS |
| 非法 threshold | 现有 `detectsMultiColors` 校验入口拒绝 `300`、`-1`、字符串 `"10"`；均未触发原生 API | PASS |
| 不修改数据 | 传入的 `colors`、`options` 未被修改；模板 `colors`、`threshold` 未被修改；全部测试前后 `COLOR_TEMPLATES` 快照一致 | PASS |

说明：现有唯一模板 `登录按钮_绿` 的数据合法，且任务书要求不修改现有模板数据，因此“非法颜色参数”和“非法 threshold”的拒绝路径通过现有 `detectsMultiColors` 校验入口直接验证；`detectsByName` 正常路径直接调用 `detectsMultiColors`，其非法图片/坐标路径已在 `detectsByName` 入口验证。

## 3. 旧接口回归结果

### 3.1 Phase 2.5 测试脚本内的回归

| 旧接口 | 检查内容 | 结果 |
|---|---|---|
| `findByName` | 正常调用返回底层 Point；到底层 `findMultiColors` 的参数 `firstColor`、`colors`、`region`、`threshold` 与模板一致；不存在模板仍抛出 `[IMAGE]` 错误 | PASS |
| `findMultiColors` | 正常调用未抛异常并返回底层 Point；底层调用一次 | PASS |
| `findImage` | 正常调用返回底层 Point；`img`、`template`、`options` 原样传递 | PASS |
| `parseHelperFormat` | 格式 1 的基准色、颜色点数量、region、threshold、meta 正确；格式 2 同上；非法格式抛出 `[IMAGE]` 错误 | PASS |
| `detectsMultiColors` | 正常调用返回 true；非法颜色/threshold 仍被拒绝；传入参数未被修改 | PASS |

### 3.2 Phase 2.4 旧测试脚本本地桩回归

使用本地临时 Node.js vm 测试器加载当前 `image.js`，运行旧 `tests/phase-2.4-detects-multicolors.js`：

- 旧测试脚本：**75 项通过 / 0 项失败**，`PHASE 2.4 DETECTS MULTICOLORS TEST SUCCESS`
- 旧接口回归检查：**7/7 通过**
- 真实原生 API 调用次数：**0**
- 临时桩恢复检查：**true**

## 4. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check image.js` | 通过（exit 0） |
| `node --check tests/phase-2.5-named-point-color.js` | 通过（exit 0） |
| 禁止 `const` | `image.js` 与 `tests/phase-2.5-named-point-color.js` 均未使用 |
| 非必要不用 `var`，尽量使用 `let` | 两文件均只使用 `let`，未使用 `var` |
| 不使用 `eval`、`Function` | `image.js` 未使用；测试脚本使用 Node.js `vm` 加载，不进入 Bot.js 运行代码 |
| 不使用箭头函数、模板字符串、`class`、展开运算符 | `image.js` 与测试脚本均未使用这些语法 |
| `image.js` 不引入 Node.js 运行时 API | 未引入；测试脚本中的 `fs` / `path` / `vm` 仅用于本地测试 |
| 未修改 `main.js`、`auto.js`、`app.js`、`input.js` | 已确认 |
| 未修改任何现有模板数据 | 已确认，`COLOR_TEMPLATES` 前后快照一致 |

## 5. 文件 MD5

| 文件 | MD5 |
|---|---|
| `image.js` | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |
| `README.md` | `23CB491D251926225B036499F4F5F167` |
| `tests/phase-2.5-named-point-color.js` | `8FF64F16958CAD4F42CF3F4A9EBCBC2F` |

## 6. GitHub 交付与设备操作确认

- 实现提交：`0d28cfe8295b6384f4cb08250751ce62163683b7`（`image.js`、`README.md`、`tests/phase-2.5-named-point-color.js`）
- 本报告提交：随后单独提交
- 设备操作：**本阶段未执行任何设备操作**（未运行设备脚本、未写入设备、未启动游戏、未申请截图权限、未重新截图、未点击、未执行 ADB 或 Root、未修改模拟器设置、未接入正式游戏流程）
- 请 ChatGPT 先做静态审核，不要自行进行 Rhino 设备测试。
