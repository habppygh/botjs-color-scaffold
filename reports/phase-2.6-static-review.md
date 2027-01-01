# Phase 2.6 静态审核报告：findByName 命名模板搜索入口 Rhino 验证准备

- 阶段：Phase 2.6 · 命名模板搜索入口 Rhino 验证准备
- 状态：仅静态准备完成，未运行设备，待 ChatGPT 审核
- 测试脚本提交：`985b945a50812ecba7c1e665c2539e74ada5b242`
- 基线：Phase 2.5.2 最终提交 `f662124986bb19e106993d3ed5d41a98b05677b4`
- 本报告随后单独提交

## 1. 新增文件与范围

本阶段只新增以下两个文件：

| 文件 | 说明 |
|---|---|
| `tests/phase-2.6-rhino-validation.js` | 115 行，Rhino 离线验证脚本 |
| `reports/phase-2.6-static-review.md` | 本报告 |

未修改：

- `image.js`（保持 MD5 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`，即 Phase 2.5 版本）
- `README.md`
- 任何现有测试脚本
- `main.js`、`auto.js`、`app.js`、`input.js`
- 未增加新功能，未修改模板，未改变现有 API

## 2. 测试脚本参数与预期结果

### 2.1 模块加载与六个导出检查

脚本执行：

```js
let imageTools = require("image.js");
```

检查以下六个接口均为 `function`：

1. `findMultiColors`
2. `detectsMultiColors`
3. `detectsByName`
4. `findImage`
5. `findByName`
6. `parseHelperFormat`

同时检查模块加载成功。

### 2.2 读取历史截图

- 路径：`engines.myEngine().cwd() + "/phase-1.1-before-click.png"`
- 预期设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`
- 读取失败立即记录错误、输出失败标记并 `exit()`。
- 要求图片尺寸必须为 `720x1280`。
- 不重新截图，不替换文件。

### 2.3 执行一次命名模板搜索

调用：

```js
let point = imageTools.findByName(
    img,
    "登录按钮_绿"
);
```

- 使用模板名：`"登录按钮_绿"`
- 只执行一次搜索，不硬编码预期坐标（不要求必须是 `(262,924)`）。
- 预期结果：
  - 不发生异常
  - 返回值不是 `null`
  - 返回对象包含 `x`、`y` 坐标
  - `x`、`y` 都是数字
  - `x`、`y` 都是有限整数
  - `x` 位于 `0~719`，`y` 位于 `0~1279`（即 720×1280 屏幕范围内）
- 脚本记录：
  - 模块加载结果
  - 六个导出检查结果
  - 历史截图路径与尺寸
  - 模板名称与调用参数
  - 搜索返回值、返回值类型、对象标签
  - `x`、`y` 坐标及类型
  - 异常信息
  - 图片释放记录
  - PASS / FAIL 数量

### 2.4 资源释放

测试完成后调用：

```js
img.recycle();
```

并记录 `[TEST] 已调用 img.recycle()`。

脚本预期全部通过时为 **17 项通过 / 0 项失败**，成功标记为：

```text
[TEST] PHASE 2.6 RHINO VALIDATION TEST SUCCESS
```

失败标记为：

```text
[TEST] PHASE 2.6 RHINO VALIDATION TEST FAILED
```

## 3. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.6-rhino-validation.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 优先使用 `let` | 仅使用 `let`，未使用 `var` |
| 不使用箭头函数、模板字符串、`class`、展开运算符 | 未使用 |
| 不使用 `eval`、`Function` | 未使用 |
| 不使用 Node.js `fs`、`path`、`vm` | 脚本中未使用 |
| 不直接调用 `images.findMultiColors()` | 未直接调用，仅通过 `imageTools.findByName()` |
| 不替换原生 API | 未替换 |
| 不修改模板数据 | 未修改 |
| 只通过 `imageTools.findByName()` 执行搜索 | 已确认 |

### 3.1 本地 Node.js vm 逻辑干跑（仅验证脚本逻辑，不是设备测试）

使用本地临时 vm 桩模拟 `require("image.js")`、`engines.myEngine().cwd()`、`images.read()`、`log()`，并让 `image.js` 内部的桩 `images.findMultiColors` 返回 `{x:262,y:924}`，对脚本做逻辑干跑：

- 结果：**17 项通过 / 0 项失败**
- 成功标记：`[TEST] PHASE 2.6 RHINO VALIDATION TEST SUCCESS`
- 桩统计：底层 `findMultiColors` 桩调用 1 次；`img.recycle()` 调用 1 次
- 该干跑只在本地 Node.js 中执行，没有运行设备脚本、没有写入设备、没有访问真实截图。

## 4. 禁止操作确认

本阶段未执行任何设备操作：

- 未运行设备测试脚本
- 未写入设备
- 未启动游戏
- 未申请截图权限
- 未重新截图
- 未点击
- 未执行 ADB / Root
- 未修改模拟器设置
- 未修改 `image.js`

## 5. 文件 MD5 与 GitHub 提交

| 文件 | MD5 |
|---|---|
| `tests/phase-2.6-rhino-validation.js` | `A02F32700910F7F68DDC5A46A803B45A` |
| `image.js`（基线，未修改） | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

- 测试脚本提交：`985b945a50812ecba7c1e665c2539e74ada5b242`
- 本报告提交：随后单独提交
- 当前待审核内容：仅新增测试脚本与本报告，等待 ChatGPT 静态审核后再决定是否批准一次 Rhino 离线设备验证。
