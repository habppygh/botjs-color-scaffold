# Phase 2.5.1 静态审核报告：detectsByName 的 Rhino 验证准备

- 阶段：Phase 2.5.1 · 命名模板定点比色 Rhino 验证准备
- 状态：仅静态准备完成，未运行设备，待 ChatGPT 审核
- 测试脚本提交：`b748b3a32406d808bd0eecdf8965077b2d1aff7e`
- 基线：Phase 2.5 静态实现提交 `0d28cfe8295b6384f4cb08250751ce62163683b7`，报告提交 `d2984299c47d0ebcc27b8bb97bf562ccd5b69704`
- 本报告随后单独提交

## 1. 新增文件与范围

本阶段只新增以下两个文件，未修改 `image.js`、`README.md` 或任何现有测试脚本：

| 文件 | 说明 |
|---|---|
| `tests/phase-2.5.1-rhino-validation.js` | 102 行，Rhino 离线验证脚本 |
| `reports/phase-2.5.1-static-review.md` | 本报告 |

`image.js` 保持 Phase 2.5 提交内容不变（MD5 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`）；`README.md` 未修改；`tests/phase-2.4-detects-multicolors.js`、`tests/phase-2.5-named-point-color.js` 等现有测试脚本均未修改；未修改 `main.js`、`auto.js`、`app.js`、`input.js`。

## 2. 测试脚本参数与预期结果

### 2.1 模块加载与导出检查

脚本先执行 `let imageTools = require("image.js");`，检查模块加载成功，并检查以下六个导出均存在且类型为 `function`：

1. `findMultiColors`
2. `detectsMultiColors`
3. `detectsByName`
4. `findImage`
5. `findByName`
6. `parseHelperFormat`

对应检查项：模块加载 1 项 + 六个导出 6 项。

### 2.2 历史 PNG 文件要求

- 读取路径：`engines.myEngine().cwd() + "/phase-1.1-before-click.png"`
- 预期设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- 要求：必须是既有历史截图，不得用其他截图冒充，不得重新截图。
- 检查：图片尺寸必须为 `720x1280`。
- 读取失败时记录 `[TEST] ERROR: 读取历史截图失败`，输出失败标记并 `exit()`。

### 2.3 正向测试（只执行一次）

调用：

```js
imageTools.detectsByName(
    img,
    262,
    924,
    "登录按钮_绿"
);
```

- 调用参数：`img`、`x=262`、`y=924`、`name="登录按钮_绿"`
- 预期结果：
  - 无异常
  - 返回值为 JavaScript `boolean`
  - 返回 `true`
- 脚本记录调用参数、返回值、返回类型、异常信息。
- 不执行反向测试；不修改模板数据；不修改 `image.js`。

### 2.4 图片释放与汇总

- 测试结束后调用 `img.recycle()`，并记录 `[TEST] 已调用 img.recycle()`。
- 输出通过/失败统计；预期全部通过时为 11 项通过、0 项失败。
- 成功标记：`[TEST] PHASE 2.5.1 RHINO VALIDATION TEST SUCCESS`
- 失败标记：`[TEST] PHASE 2.5.1 RHINO VALIDATION TEST FAILED`

## 3. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.5.1-rhino-validation.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 非必要不用 `var`，尽量使用 `let` | 仅使用 `let`，未使用 `var` |
| 不使用箭头函数、模板字符串、`class`、展开运算符 | 未使用 |
| 不使用 `eval`、`Function` | 未使用 |
| 不在 Rhino 脚本中使用 Node.js `fs` / `path` / `vm` | 未使用 |
| 不直接调用 `images.detectsMultiColors()` | 未直接调用 |
| 不替换任何原生 API | 未替换 |
| 不修改模板数据 | 未修改 |
| 不修改 `image.js` | 未修改 |
| 只通过 `require("image.js")` 与 `imageTools.detectsByName(...)` 调用 | 已确认 |

### 3.1 本地 Node.js vm 干跑（仅验证脚本逻辑，不是设备测试）

使用本地临时 vm 桩模拟 `require("image.js")`、`engines.myEngine().cwd()`、`images.read()` 和 `log()`，对测试脚本做逻辑干跑：

- 结果：**11 项通过 / 0 项失败**
- 成功标记：`[TEST] PHASE 2.5.1 RHINO VALIDATION TEST SUCCESS`
- 桩统计：底层 `detectsMultiColors` 桩调用 1 次；`img.recycle()` 调用 1 次
- 该干跑只在本地 Node.js 中执行，没有运行设备脚本、没有写入设备、没有访问真实截图。

## 4. 禁止操作确认

本阶段未执行任何设备操作：

- 未运行设备测试脚本
- 未写入设备
- 未启动游戏
- 未申请截图权限
- 未重新截图
- 未点击
- 未执行 ADB 或 Root
- 未修改模拟器设置

## 5. 文件 MD5 与 GitHub 提交

| 文件 | MD5 |
|---|---|
| `tests/phase-2.5.1-rhino-validation.js` | `E4CC68836D46A1D8445F6F4FB9105E67` |
| `image.js`（未修改） | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

- 测试脚本提交：`b748b3a32406d808bd0eecdf8965077b2d1aff7e`
- 本报告提交：随后单独提交
- 当前待审核内容：仅新增测试脚本与本报告，等待 ChatGPT 静态审核后再决定是否批准一次 Rhino 离线设备验证。
