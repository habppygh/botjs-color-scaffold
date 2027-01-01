# Phase 2.0 · 多点找色引擎 V1（命名模板 + 综合图色助手格式导入）

- 完成日期：2027-01-01
- 环境基线：Bot.js Pro 1.0.4 / 第一代 Rhino 1.7.14，固定分辨率 720×1280
- 仓库：`habppygh/botjs-color-scaffold`，分支 `main`
- 实现提交 SHA：`f04ffb51421e06f5883cfe009525c7cda98d5870`
- 报告说明：上述 SHA 为「代码 + 测试脚本 + README」提交；本报告随后单独提交到 `main`。

## 1. 修改文件列表

| 文件 | 类型 | 说明 |
|---|---|---|
| `image.js` | 修改 | 新增 `COLOR_TEMPLATES`、`findByName`、`parseHelperFormat` 及参数检查；保留 `findMultiColors`、`findImage` |
| `README.md` | 修改 | 新增第 7 节「多点找色引擎 V1（Phase 2.0）」，更新能做什么、文件职责表和章节编号 |
| `tests/phase-2.0-color-engine.js` | 新增 | 按任务书准备测试脚本，**本阶段未执行** |
| `reports/phase-2.0-color-engine.md` | 新增 | 本报告 |

未修改：`main.js`、`auto.js`、`app.js`、`input.js`（仍为上一轮 `let` 版，MD5 见第 5 节）。
未引入第三方依赖，未使用 Node.js 第二代 API。

## 2. 每个函数的职责

### 配置常量
- `SCREEN_WIDTH = 720`、`SCREEN_HEIGHT = 1280`：校验 `region` 不超出当前固定分辨率。
- `COLOR_TEMPLATES`：命名颜色模板配置区。目前有真实登录按钮样本 `"登录按钮_绿"`（基准色 `#55b435`，上下左右各 1 像素同色，`region:[0,0,720,1280]`，`threshold:0`）。以后新增模板只加一个对象。

### 参数检查函数
- `isValidColor(color)`：判断颜色是否合法；允许 `0x000000`～`0xFFFFFF` 整数，或 `#RRGGBB`、`RRGGBB` 字符串。
- `normalizeHexColor(color, fieldName)`：把解析出的字符串颜色统一成小写 `#rrggbb`；不合法抛出 `[IMAGE]` 错误。
- `parseIntStrict(text, fieldName)`：严格解析整数文本（可选负号 + 数字），拒绝小数、空字符串和杂字符。
- `validateRegion(region)`：检查 `region` 必须是四个整数 `[x,y,width,height]`，`x,y>=0`、`width,height>0` 且 `x+width<=720`、`y+height<=1280`。
- `validateThreshold(threshold)`：检查 `threshold` 是 0～255 的数字。
- `validateFirstColor(firstColor)`：检查基准颜色合法。
- `validateColorPoints(colors)`：检查 `colors` 非空，每项为 `[整数 dx, 整数 dy, 合法颜色]`。
- `validateOptions(options)`：检查 `findMultiColors` 的 `options`；`region`、`threshold` 可省略，但传了必须合法。

### 识别函数
- `findMultiColors(img, firstColor, colors, options)`：底层统一入口。检查 `img`、颜色、颜色点、`options` 后调用官方 `images.findMultiColors`，返回原生 `Point` 或 `null`；不修改坐标、不修改 `threshold`、不自动点击。
- `findByName(img, name)`：按名称查找 `COLOR_TEMPLATES`；模板不存在直接抛出 `[IMAGE] 不存在的颜色模板: xxx`；校验模板后调用 `findMultiColors`（传入模板自己的 `region` 和 `threshold`）。
- `findImage(img, template, options)`：保留上一轮模板找图实现，未改逻辑。

### 解析函数
- `parseFormat1(text)`：解析格式 1 `new array(...)` 大漠格式；不使用 `eval` / `Function`，用正则 + 字符串切分 + 严格整数解析；`x2,y2` 转 `width,height`，相似度转 `threshold`，最后参数和 `dm/...` 放入 `meta`。
- `parseFormat2(text)`：解析格式 2 Auto.js 风格格式；用括号配对切出颜色数组和 options，用正则逐项解析偏移点，`threshold:[26]` 转数字 `26`；不使用 `eval` / `Function`。
- `parseHelperFormat(text)`：公开入口；按输入形态分发给 `parseFormat1` 或 `parseFormat2`；空输入、非字符串、不支持的格式直接抛 `[IMAGE]` 错误，不返回半成品配置。

### 导出接口
`findMultiColors`、`findImage`、`findByName`、`parseHelperFormat`。

## 3. 两种格式的解析结果

### 格式 1 输入

```text
new array("dm/449/909","399,859,584,1001","0059c7","58|16|ffffff,5|38|0059c7,85|42|f1f0fa",0.9,1)
```

解析结果（本地 Node 逻辑自检实际输出）：

```json
{
  "firstColor": "#0059c7",
  "colors": [
    [58, 16, "#ffffff"],
    [5, 38, "#0059c7"],
    [85, 42, "#f1f0fa"]
  ],
  "region": [399, 859, 185, 142],
  "threshold": 26,
  "meta": {
    "format": "dm",
    "source": "dm/449/909",
    "extra": "1"
  }
}
```

### 格式 2 输入

```text
"#0059c7",[[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]],{region:[399,859,185,142],threshold:[26]}
```

解析结果（本地 Node 逻辑自检实际输出）：

```json
{
  "firstColor": "#0059c7",
  "colors": [
    [58, 16, "#ffffff"],
    [5, 38, "#0059c7"],
    [85, 42, "#f1f0fa"]
  ],
  "region": [399, 859, 185, 142],
  "threshold": 26,
  "meta": {
    "format": "autojs"
  }
}
```

两种格式的 `firstColor`、`colors`、`region`、`threshold` 完全一致（仅 `meta` 保留来源差异）。

## 4. region 和 threshold 的换算示例

### region
- 格式 1：`"399,859,584,1001"` 表示左上角 `(399,859)`、右下角 `(584,1001)`。
  - `width = 584 - 399 = 185`
  - `height = 1001 - 859 = 142`
  - 结果：`[399, 859, 185, 142]`
- 格式 2：`[399,859,185,142]` 已经是 `[x, y, width, height]`，直接使用；校验 `399+185=584<=720`、`859+142=1001<=1280`。

### threshold
- 格式 1：`0.9` 为相似度，`threshold = round(255 - 0.9 × 255) = round(25.5) = 26`。
  - 注：实现特意用 `255 - similarity * 255`，避免 JS 中 `255 * (1 - 0.9)` 出现 `25.499999999999996` 被四舍五入成 `25` 的浮点误差。
- 格式 2：`threshold:[26]` 转成数字 `26`。
- 格式 1 最后的 `1` 只保存在 `meta.extra`，不传给 Bot.js；`dm/449/909` 保存在 `meta.source`。

## 5. 静态检查结果

1. 语法检查：`node --check` 检查 `main.js`、`auto.js`、`app.js`、`input.js`、`image.js`、`tests/phase-2.0-color-engine.js`，全部通过。
2. 禁用语法扫描（区分大小写）：
   - `\bvar\b`：0 处
   - `\bconst\b`：0 处
   - `\beval\s*\(`：0 处
   - `\bFunction\s*\(`：0 处
   - `=>`：0 处
   - 模板字符串反引号：0 处
   - `\bclass\b`：0 处
   - `...`：仅出现在 `image.js` 注释里的示例文本（第 16、223、294 行），代码中无展开运算符
3. 修改范围检查：实现提交 `f04ffb5` 只改动/新增 `image.js`、`README.md`、`tests/phase-2.0-color-engine.js`，`main.js`、`auto.js`、`app.js`、`input.js` 未改。
4. 本地 Node 逻辑自检（不涉及设备、不执行设备脚本）：
   - 格式 1、格式 2 解析输出与第 3 节一致；
   - 错误格式（乱码、region 越界、非法颜色、空颜色点、非字符串）全部抛出 `[IMAGE]` 错误；
   - mock `images.findMultiColors` 调用 `findByName({}, "登录按钮_绿")`，收到 `firstColor="#55b435"`、4 个偏移点、`options={region:[0,0,720,1280],threshold:0}`，返回 `(262,924)`；
   - 非法基准颜色、空颜色点、threshold=300、region 越界、模板不存在，全部抛出明确错误。
5. 五个核心 JS 文件 MD5：

| 文件 | MD5 |
|---|---|
| `main.js` | `E377886E54A662546D160ACB3FCEEC48` |
| `auto.js` | `82D2DFF7BBFC40FA54FDBCAFAAD9A1CB` |
| `app.js` | `62F19E4577B624DCA40A01B61783DD37` |
| `input.js` | `4277D8065FC64CA1F6D142D604CB6908` |
| `image.js` | `1FA8DBE1E1BFE176AD1795BEEE9A0AA0` |

测试脚本 MD5：`A9011DDFD5F0DC90A6E3788440CDDCAB`（`tests/phase-2.0-color-engine.js`）。

## 6. 未执行设备测试声明

- 本阶段**只编写测试脚本，没有在模拟器/设备上运行设备脚本**。
- 未申请截图权限、未启动游戏、未点击游戏控件、未执行 ADB 输入或 Root 操作、未修改模拟器设置。
- 测试脚本沿用项目此前已验证存在的截图 `phase-1.1-before-click.png`（设备 MCP 目录 `/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`），未用其他截图冒充、未重新截图替换。
- 以上检查均为本地静态检查与本地 Node 逻辑自检，不代表设备实测结果；设备运行需后续单独获得明确授权。

## 7. GitHub Commit SHA

- 实现提交（`image.js`、`tests/phase-2.0-color-engine.js`、`README.md`）：`f04ffb51421e06f5883cfe009525c7cda98d5870`
- 提交信息：`Phase 2.0: add reusable multi-color engine and helper format parser`
- 本报告随后单独提交到 `main`；最终 `main` 最新 HEAD 以 GitHub 仓库为准。
