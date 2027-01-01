# Phase 2.2 · 多点比色 API 核实报告

- 阶段目标：查清 Bot.js 第一代 Rhino 是否支持多点比色，以及相关 API 的参数和返回规则。本阶段只做官方文档核实，不写功能代码，不运行设备脚本。
- 核实对象：`images.detectsMultiColors`、`images.detectsColor`、`images.findMultiColors`
- 查询时间：2027-01-01 08:55:57 +08:00（Asia/Shanghai）
- 文档页面：<https://docs.botjs.org/rhino/api/images.html>
- 页面标题：`images - 图片处理与截图、找图找色功能详解 | Bot.js Pro 文档`
- 页面标注更新：12/21/2026（页脚：最后更新于 12/21/26, 10:44:50 PM）；页面 Stability: 2 - Stable；未显示独立文档版本号
- 查询方式与关键词：当前执行环境 MCP `api_docs`（`op=engines`、`op=index engine=rhino q=image`、`op=url engine=rhino module=images`），随后读取官方页面正文；重点关键词 `images.detectsMultiColors`、`images.detectsColor`、`images.findMultiColors`
- MCP 原始返回留档：`evidence/phase-2.2-api-docs-mcp.json`

---

## 一、结论摘要

| 问题 | 结论 | 依据等级 |
|---|---|---|
| 官方 Rhino 文档是否有 `images.detectsMultiColors` | 有，页面完整列出签名、参数、返回值和示例 | 官方文档明确支持 |
| 是否能做“固定起始坐标 + 多点颜色”比色 | 能。函数接收起始点 `(x, y)`、首点颜色、其余点的相对偏移与颜色，返回 `boolean` | 官方文档明确支持 |
| 是否能指定每个偏移点的颜色 | 能。`colors` 每项为 `[x, y, color]`，坐标相对第一个点 | 官方文档明确支持 |
| 是否有统一颜色容差 | 有。`options.threshold`，范围 0~255，默认 4，作用于比色 | 官方文档明确支持 |
| 是否有 `algorithm` 参数 | `detectsMultiColors` 文档未列出 `algorithm`；只有 `detectsColor` 列出 | 官方文档明确支持（未列出） |
| 是否能只判断一个固定位置 | 能。`x, y` 就是起始位置，不是在整张图搜索第一个点 | 官方文档明确支持 |
| 未匹配时返回什么 | 文档标注返回 `{boolean}`；按布尔语义未匹配为 `false`，但文档没有额外写“未匹配返回 false”文字 | 返回类型明确；false 情况为语义推导 |
| 是否明确写了支持 Bot.js Pro 1.0.4 第一代 Rhino | 文档位于 Rhino API 分类（`api_docs` 默认 `rhino`、推荐 `rhino`），页面未标注版本限制；但页面正文没有出现“Bot.js Pro 1.0.4”或“第一代 Rhino”字样，也没有本机 1.0.4 实机调用证据 | 官方 Rhino 文档列出；1.0.4 具体版本兼容性文档未单独说明 |

**一句话结论**：官方 Rhino 文档中确实存在 `images.detectsMultiColors(img, x, y, firstColor, colors, options)`，能力上正好对应“固定坐标多点比色”。本阶段只确认到文档层面；按任务要求，不写实现、不跑设备，是否进入 Phase 2.3 实现由主 Agent（ChatGPT）决定。

---

## 二、查询记录

### 2.1 MCP `api_docs` 返回

1. `op=engines`

   ```json
   {"ok":true,"op":"engines","defaultEngine":"rhino","engines":[{"id":"rhino","label":"Rhino","recommended":true,"executableByMcp":true,"execution":{"inline":true,"file":true},"baseUrl":"https://docs.botjs.org/rhino/api/","docsHome":"https://docs.botjs.org/rhino/","searchHint":"site:docs.botjs.org/rhino <API 名称>"},{"id":"node","label":"Node.js","recommended":false,"executableByMcp":true,"execution":{"inline":false,"file":true,"hint":"Node.js 只能通过 script_run_file 执行；inline 会报 StringScriptSource cannot be cast"},"baseUrl":"https://docs.botjs.org/nodejs/api/modules/","docsHome":"https://docs.botjs.org/nodejs/","searchHint":"site:docs.botjs.org/nodejs <API 名称>"}]}
   ```

2. `op=index engine=rhino q=image`

   ```json
   {"ok":true,"op":"index","defaultEngine":"rhino","engine":{"id":"rhino","label":"Rhino","recommended":true,"executableByMcp":true,"execution":{"inline":true,"file":true},"baseUrl":"https://docs.botjs.org/rhino/api/","docsHome":"https://docs.botjs.org/rhino/","searchHint":"site:docs.botjs.org/rhino <API 名称>"},"count":1,"pages":[{"module":"images","title":"images - 图片处理","url":"https://docs.botjs.org/rhino/api/images.html"}]}
   ```

3. `op=url engine=rhino module=images`

   ```json
   {"ok":true,"op":"url","engine":{"id":"rhino","label":"Rhino","recommended":true,"executableByMcp":true,"execution":{"inline":true,"file":true},"baseUrl":"https://docs.botjs.org/rhino/api/","docsHome":"https://docs.botjs.org/rhino/","searchHint":"site:docs.botjs.org/rhino <API 名称>"},"module":"images","title":"images - 图片处理","url":"https://docs.botjs.org/rhino/api/images.html"}
   ```

### 2.2 官方页面正文

- 通过 `web_fetch` 读取 `https://docs.botjs.org/rhino/api/images.html` 全文（共约 12214 token）。
- 页面在“找图找色”部分依次列出：`images.findColor`、`images.findMultiColors`、`images.detectsColor`、`images.detectsMultiColors`、`images.findImage` 等。
- 页面内对 `images.matchTemplate` 的 `transparentMask` 有明确 `[Pro 8.0新增]` 标注；本次核实的三个 API 标题和正文中没有出现类似版本新增标注。

---

## 三、三个 API 的官方文档内容

### 3.1 `images.detectsMultiColors`（重点）

官方标题：`images.detectsMultiColors(img, x, y, firstColor, colors, options)`

#### 参数

| 参数 | 文档类型 | 含义 | 是否必填 |
|---|---|---|---|
| `img` | `{Image}` | 目标图片 | 是 |
| `x` | `{number}` | 第一个点的 x 坐标 | 是 |
| `y` | `{number}` | 第一个点的 y 坐标 | 是 |
| `firstColor` | `{number} \| {string}` | 第一个点的颜色 | 是 |
| `colors` | `{Array}` | 表示剩下的点相对于第一个点的位置和颜色的数组，每个元素为 `[x, y, color]` | 是 |
| `options` | `{Object}` | 选项，包括 `region` 和 `threshold` | 否 |

`options` 细节：

- `region` `{Array}`：找色区域，是两个或四个元素的数组。`(region[0], region[1])` 表示找色区域左上角；`region[2] * region[3]` 表示宽高。如果只有两个元素，则区域为 `(region[0], region[1])` 到图片右下角。不指定时区域为整张图片。
- `threshold` `{number}`：比色时颜色相似度临界值，范围 `0 ~ 255`（越小越相似，`0` 为颜色相等，`255` 为任何颜色都能匹配），默认 `4`。换算关系：`similarity = (255 - threshold) / 255`。

#### 颜色参数支持

- `firstColor`：官方明确写 `{number} | {string}`，整数或字符串均可。
- `colors` 内每个元素的 `color`：官方只写“颜色”，没有在 `colors` 项下单独标注 `{number}|{string}`；官方示例中为十六进制字符串（如 `"#123456"`、`"#ff0000"`）。因此“数组内颜色支持数字还是字符串”只能确认示例层面支持字符串，数字形式未在 `colors` 子项单独声明。

#### `algorithm`

文档中 `detectsMultiColors` 的 `options` 只列出 `region`、`threshold`，**没有 `algorithm` 参数**。不要把 `detectsColor` 的 `algorithm` 套用到该 API。

#### 返回值

- 官方标注：`返回 {boolean}`
- 官方说明：“多点比色，返回 img 在起始位置 (x, y) 处的多个点的颜色是否匹配。”
- 未匹配时：文档没有单独写“未匹配返回 false”的文字，按 `{boolean}` 类型语义应为 `false`。

#### 官方示例

```js
log(images.detectsMultiColors(img, 100, 200, "#000000", [[3, 4, "#123456"], [8, 10, "#ff0000"]]));
```

#### 官方原文摘录

> `images.detectsMultiColors(img, x, y, firstColor, colors, options)`
>
> - `img` {Image} 目标图片
> - `x` {number} 第一个点的x坐标
> - `y` {number} 第一个点的y坐标
> - `firstColor` {number} | {string} 第一个点的颜色
> - `colors` {Array} 表示剩下的点相对于第一个点的位置和颜色的数组，数组的每个元素为[x, y, color]
> - `options` {Object} 选项，包括：
>     - `region` {Array} 找色区域。是一个两个或四个元素的数组。……
>     - `threshold` {number} 比色时颜色相似度的临界值，范围为0 ~ 255（越小越相似，0为颜色相等，255为任何颜色都能匹配）。默认为4。threshold和浮点数相似度(0.0~1.0)的换算为 similarity = (255 - threshold) / 255.
> - 返回 {boolean}
>
> 多点比色，返回img在起始位置(x, y)处的多个点的颜色是否匹配。

---

### 3.2 `images.detectsColor`

官方标题：`images.detectsColor(image, color, x, y[, threshold = 16, algorithm = "diff"])`

| 参数 | 文档类型 | 含义 | 默认值 |
|---|---|---|---|
| `image` | `{Image}` | 图片 | 必填 |
| `color` | `{number} \| {string}` | 要检测的颜色 | 必填 |
| `x` | `{number}` | 要检测的位置横坐标 | 必填 |
| `y` | `{number}` | 要检测的位置纵坐标 | 必填 |
| `threshold` | `{number}` | 颜色相似度临界值 | 默认 `16`，范围 `0 ~ 255` |
| `algorithm` | `{string}` | 颜色匹配算法 | 默认 `"diff"` |

`algorithm` 可选值（官方文档）：

- `"equal"`：相等匹配，只有与给定颜色 `color` 完全相等时才匹配。
- `"diff"`：差值匹配。与给定颜色的 R、G、B 差的绝对值之和小于 threshold 时匹配。
- `"rgb"`：rgb 欧拉距离相似度。与给定颜色 color 的 rgb 欧拉距离小于等于 threshold 时匹配。
- `"rgb+"`：加权 rgb 欧拉距离匹配（LAB Delta E）。
- `"hs"`：hs 欧拉距离匹配。hs 为 HSV 空间的色调值。

返回值与未匹配情况：

- 正文说明：“返回图片 image 在位置 (x, y) 处是否匹配到颜色 color。用于检测图片中某个位置是否是特定颜色。”
- 文档该节没有单独写 `- 返回 {boolean}` 行，但官方示例把它直接放进 `if(images.detectsColor(...))` 作为条件使用；据此可判断为布尔返回值，未匹配时为 `false`（该判断属于示例推导，不是文档显式类型行）。

官方示例（节选核心行）：

```js
if(images.detectsColor(img, "#fed9a8", x, y)){
  // 是的话则已经是点赞过的了，不做任何动作
}else{
  // 否则点击点赞按钮
  like.click();
}
```

---

### 3.3 `images.findMultiColors`

官方标题：`images.findMultiColors(img, firstColor, colors[, options])`

| 参数 | 文档类型 | 含义 | 默认值/备注 |
|---|---|---|---|
| `img` | `{Image}` | 要找色的图片 | 必填 |
| `firstColor` | `{number} \| {string}` | 第一个点的颜色 | 必填 |
| `colors` | `{Array}` | 剩下的点相对于第一个点的位置和颜色的数组，每个元素为 `[x, y, color]` | 必填 |
| `options` | `{Object}` | 选项，包括 `region`、`threshold` | 可选 |

`options`：

- `region` `{Array}`：同上，两元素或四元素数组；不指定时为整张图片。
- `threshold` `{number}`：范围 `0 ~ 255`，默认 `4`；换算关系 `similarity = (255 - threshold) / 255`。

返回值：

- 找到返回 `Point`（找到的第一个符合位置 `(x0, y0)`）；整张图片都找不到时返回 `null`。
- 过程：先在图片中找到 `firstColor` 的位置 `(x0, y0)`；再逐项检查 `(x + x0, y + y0)` 是否匹配颜色；全部匹配才返回 `(x0, y0)`。

官方示例：

```js
var p = images.findMultiColors(img, "#123456", [[10, 20, "#ffffff"], [30, 40, "#000000"]], {
  region: [0, 960, 1080, 960]
});
```

与 `detectsMultiColors` 的关键区别：

- `findMultiColors` 是“搜索”：在全图/区域内找第一个满足多点颜色的位置，返回 `Point` 或 `null`。
- `detectsMultiColors` 是“定点判断”：直接判断起始坐标 `(x, y)` 处是否满足，返回 `boolean`。

---

## 四、设计问题逐条回答

待核实的设计示意（仅分析用，不执行）：

```js
let matched = imageTools.detectsMultiColors(
    img,
    360,
    640,
    0x55B435,
    [
        [1, 0, 0x55B435],
        [0, 1, 0x55B435]
    ],
    10
);
```

### 4.1 原生 API 能否直接完成指定坐标的多点比色？

**能。** 官方 `images.detectsMultiColors(img, x, y, firstColor, colors, options)` 直接接收起始坐标 `(x, y)`，判断该位置及偏移点颜色是否匹配，返回 `boolean`。属于官方文档明确支持。

### 4.2 是否能指定每个偏移点的颜色？

**能。** `colors` 是数组，每项 `[x, y, color]`，其中 `x, y` 是相对第一个点的偏移，`color` 是该点颜色。官方示例：`[[3, 4, "#123456"], [8, 10, "#ff0000"]]`。

### 4.3 是否支持统一颜色容差？

**支持统一 `options.threshold`**，范围 `0 ~ 255`，默认 `4`，整次比色共用同一个阈值。官方文档没有“每个点单独 threshold”的参数。

### 4.4 是否能只判断一个固定位置，而不是在整个屏幕搜索？

**能。** `x, y` 是“第一个点的坐标”，函数直接判断 `(x, y)` 处；它不是 `findMultiColors` 那种全图搜索返回坐标。官方说明为“返回 img 在起始位置 (x, y) 处的多个点的颜色是否匹配”。

需要说明的文档空白：

- 官方为 `detectsMultiColors` 也列出了 `region` 选项，但没有说明 `region` 与固定起始坐标 `x, y` 如何交互（是裁剪范围、坐标原点偏移还是其他约束）。如果只是固定点判断，最稳妥的做法是不指定 `region`，直接传绝对坐标 `x, y`；这一点属于文档未说明，后续若实机验证需重点确认。

### 4.5 设计示意里的传参方式与官方签名是否一致？

设计示意中的调用：

`imageTools.detectsMultiColors(img, 360, 640, 0x55B435, [[1,0,0x55B435], [0,1,0x55B435]], 10)`

与官方签名的前 5 个参数顺序一致：

1. `img`
2. `x = 360`
3. `y = 640`
4. `firstColor = 0x55B435`
5. `colors = [[1,0,0x55B435], [0,1,0x55B435]]`

但第 6 个参数官方要求是 `{Object}` 选项（如 `{ threshold: 10 }`），**不是直接传数字 `10`**。设计示意只是待核实草案，若后续实现，应按官方签名传 `{ threshold: 10 }`，并以 ChatGPT 确认的实现方案为准。

另：`colors` 子项里的颜色类型官方没有单独标注数字/字符串；`firstColor` 明确支持数字。设计示意里数组内写 `0x55B435`（数字）是否能被引擎接受，文档未明确，需要后续确认或统一转成字符串/数字中官方明确支持的形式。

### 4.6 原生 API 是否有必要封装成 `imageTools.detectsMultiColors()`？

**从“能力”角度不是必须**：原生 `images.detectsMultiColors` 已经覆盖固定坐标、多点颜色、统一容差、布尔返回。

**从“项目一致性”角度可以薄封装**：如果后续要做，价值主要是：

- 统一校验参数（坐标、颜色格式、threshold、偏移数组）；
- 与项目现有命名模板 `COLOR_TEMPLATES` / `findByName` 对接；
- 统一 `[IMAGE]` 日志、错误提示；
- 把项目内部 `colors` 形式转换为原生签名要求的形式。

不建议重写一套颜色匹配算法替代原生 API。是否封装、怎么封装，留到 Phase 2.3 由 ChatGPT 决定；本阶段不修改 `image.js`。

### 4.7 如果原生 API 不存在，能否用 `images.pixel()` + `images.detectsColor()` 组合实现？

原生 `images.detectsMultiColors` 在官方 Rhino 文档中**存在**，因此不需要走降级组合方案。

作为理论备选（仅推导，不实现）：也可以用 `images.detectsColor(img, color, x + dx, y + dy, threshold, "diff")` 逐点判断，再对所有点结果取逻辑与。但 `images.pixel()` 只返回 ARGB 数值，官方没有给出与 `detectsMultiColors` 完全一致的相似度公式，自己用像素值计算会引入额外差异，不如直接使用原生 `detectsMultiColors`。该组合属于“根据已有 API 推导的可能方案”，不是官方推荐方案。

---

## 五、证据分层（按要求区分）

### 5.1 官方文档明确支持

1. `images.detectsMultiColors` 存在于 `docs.botjs.org/rhino/api/images.html`，签名为 `images.detectsMultiColors(img, x, y, firstColor, colors, options)`。
2. `x`、`y` 是第一个点的坐标；`colors` 每项 `[x, y, color]` 相对第一个点偏移。
3. `firstColor` 支持 `{number} | {string}`；官方示例中 `colors` 内使用字符串颜色。
4. `options.threshold` 范围 0~255、默认 4；`options.region` 可选。
5. 返回类型为 `{boolean}`，用于判断起始位置 `(x, y)` 处多个点颜色是否匹配。
6. `images.detectsColor` 支持固定点颜色判断，`threshold` 默认 16（0~255），`algorithm` 默认 `"diff"`，可选 `"equal"`、`"diff"`、`"rgb"`、`"rgb+"`、`"hs"`。
7. `images.findMultiColors` 是搜索型多点找色，找到返回 `Point`，找不到返回 `null`，`threshold` 默认 4，`region` 可选。
8. `api_docs op=engines` 返回默认引擎为 `rhino`、`rhino` 被标记为 `recommended: true`、`executableByMcp: true`；`op=url engine=rhino module=images` 指向的正是上述页面。

### 5.2 官方文档没有说明

1. 页面没有出现“Bot.js Pro 1.0.4”或“第一代 Rhino”的具体版本声明；不能仅凭文档页面证明 1.0.4 安装包一定实现了 `detectsMultiColors` 和 `detectsColor`。
2. `detectsMultiColors` 的 `region` 与固定坐标 `x, y` 如何交互，文档未说明。
3. `detectsMultiColors` 的 `colors` 子项颜色是否支持数字，文档未在子项类型中单独标注，只有示例字符串。
4. `detectsMultiColors` 文档只写返回 `{boolean}`，没有单独文字写“未匹配返回 false”。
5. `detectsColor` 文档没有单独写 `返回 {boolean}` 类型行，只有正文描述和 `if` 示例。
6. `detectsMultiColors` 是否接受设计示意中的“第 6 参数直接传数字 10”没有依据；官方签名要求第 6 参数是 `{Object}`，应传 `{ threshold: 10 }`。
7. `detectsMultiColors` 的 options 未列出 `algorithm`，不要假定它支持 `algorithm`。

### 5.3 根据已有 API 推导的可能方案

1. 若后续要封装固定点比色，可直接调用原生 `images.detectsMultiColors(img, x, y, firstColor, [[dx, dy, color], ...], { threshold: t })`；这只做了“薄封装/参数整理”，不是新算法。
2. 若需要判断容差匹配，原生 `detectsMultiColors` 只有统一 `threshold`；若要每个点不同 tolerance，文档没有直接参数，需要多次调用或等主 Agent 决定其他方案（本阶段不建议自行扩展）。
3. 若将来遇到某个环境不支持 `detectsMultiColors`，可用 `images.detectsColor` 对首点和各偏移点逐点调用并取逻辑与，作为降级思路；但阈值算法是否完全一致需另行验证，不能直接宣称等价。
4. `images.findMultiColors` 与本项目已有 `image.js` 的 `findMultiColors` 语义有差异：原生签名是 `(img, firstColor, colors, options)`，`colors` 相对第一个点；本项目当前封装是接收命名模板或 `colors` 偏移列表。后续接入原生 API 时，需要由 ChatGPT 决定如何映射，不能在 Phase 2.2 擅自改 `image.js`。

---

## 六、阶段边界与停止点

按 ChatGPT 任务书要求，本阶段已遵守：

- 未修改 `image.js`。
- 未新增正式功能。
- 未运行设备脚本。
- 未申请截图权限。
- 未启动游戏。
- 未做任何真实设备输入。
- 未为了验证 API 而临时写脚本调用。

当前只取得官方文档依据；文档没有明确写出“Bot.js Pro 1.0.4 第一代 Rhino”这一版本兼容声明。按任务书第六条完成标准：

> 如果文档无法确认第一代 Rhino 支持情况，先停下来交报告，由我决定是否需要进一步验证，不得自行尝试其他版本 API。

因此报告在此停止，等待 ChatGPT 审核并决定 Phase 2.3 是进入实现，还是先设计只读文档/实机验证授权。未自行尝试 Node.js（第二代 API）或其他版本 API。
