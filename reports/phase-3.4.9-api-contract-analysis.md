# Phase 3.4.9：多点找色原生 API 参数契约核查与授权截图时序分析报告

## 1. 结论摘要

**阶段判定：NEEDS ANALYSIS（静态分析阶段，不判 PASS）**；该判定为 Sub Agent 交付结论，最终裁定由 ChatGPT 审核。

本阶段只做静态核查，未连接设备、未执行任何设备脚本、未修改生产代码或 Helper。仅新增任务书允许的 3 个文件。

**核心结论：**

1. **官方 `images.findMultiColors` 文档参数契约（Bot.js Pro Rhino 官方文档，2026-12-21 更新）：**
   - `img`：`{Image}` 要找色的图片；
   - `firstColor`：`{number} | {string}` 第一个点的颜色；官方示例直接传 `"#123456"` 字符串；
   - `colors`：`{Array}`，每个元素为 `[x, y, color]`，表示相对第一个点的位置和颜色；官方未对 `colors[i][0]`、`colors[i][1]`、`colors[i][2]` 单独标注类型（标 `OFFICIAL_DOC_NOT_SPECIFIED`），但官方示例中偏移颜色直接使用 `"#ffffff"`、`"#000000"` 这样的 `#RRGGBB` 字符串；
   - `options.region`：`{Array}`，2 个或 4 个元素；4 个元素时 `(region[0], region[1])` 为左上角、`region[2]*region[3]` 为宽高；2 个元素时从 `(region[0], region[1])` 到图片右下角；不指定为整张图片。该节未单独写明单位“px/像素”（标 `OFFICIAL_DOC_NOT_SPECIFIED`），但语义为图片坐标；
   - `options.threshold`：`{number}`，范围 `0 ~ 255`，默认 `4`；越小越相似，0 为颜色相等，255 为任意颜色都匹配；`similarity = (255 - threshold) / 255`；
   - 返回值：匹配成功返回 `(x0, y0)`，整张图片找不到返回 `null`；该节未单独给出 `{Point}` 正式返回类型标注（`OFFICIAL_DOC_NOT_SPECIFIED`）；Point 章节定义 `Point.x`、`Point.y`；`button.js` 使用 `point.x`、`point.y` 符合行为描述。
   - **颜色转换方法：** 官方该节没有规定颜色转换方法，也没有要求先把 `#RRGGBB` 转成整数；官方示例直接传 `#RRGGBB` 字符串。该项标 `OFFICIAL_DOC_NOT_SPECIFIED`（无规定转换）。
2. **MCP 官方文档查询：** 已通过 MCP `api_docs` 查询任务书列出的六项关键词（`op=index` + `q`），并保存全部原始 SSE 响应；当前 `api_docs` 索引只匹配页面/模块标题，不索引方法/参数名，六项均返回 `count=0`。随后通过 `api_docs {op:'url', module:'images'}` 与 `api_docs {op:'for', tool:'images'}` 获得官方页面 URL `https://docs.botjs.org/rhino/api/images.html`；因 `api_docs` 只返回 URL 元数据、不返回页面正文，已通过静态 HTTPS 抓取该官方页面，并将 `images.findMultiColors` 章节原始 HTML 与原文完整保存在 `evidence/phase-3.4.9-api-docs.raw.json`。
3. **`#92dd48` 原生异常：** 官方文档示例支持 `#RRGGBB` 字符串且未要求转换，**官方资料不足以解释**为何本次原生 `images.findMultiColors` 对第一个偏移颜色 `#92dd48` 抛出 `IllegalArgumentException: illegal color: #92dd48`；该项不能猜测，标记 `OFFICIAL_DOC_NOT_SPECIFIED` / 原因未确定。
4. **代码数据流：** **是，当前 `image.js` 只验证颜色字符串（并做小写/补 `#` 的文本规范化），没有把颜色转成数字，随后把原始字符串直接交给原生 `images.findMultiColors()`。** 本次传入原生的是 `"#55b335"`、首个偏移颜色 `"#92dd48"` 等字符串。
5. **`image.js` 是否缺少必要颜色转换：** 依据官方文档，**未发现官方要求颜色转换的条款**，官方示例直接传 `#RRGGBB` 字符串；因此不能仅凭官方文档判定 `image.js` 缺少必要转换。但官方文档与当前原生运行行为不一致，根因未明，不能自行把字符串转整数或修改 `image.js`。
6. **授权弹窗时序：** `auto.js` 当前在 `btn.click()` 返回 true、`requestScreenCapture()` 返回 true、`worker.join(3000)` 后直接返回 true，**没有确认系统授权弹窗已经从窗口/屏幕消失**。Phase 3.4.8 中 auto 返回后仅约 **37ms** 就调用 `captureScreen()`，截图仍包含系统授权弹窗；Phase 3.4.7 中 auto 返回后约 **20.9 秒**（启动游戏并等待 20 秒）才截图，截图为干净游戏登录画面。建议后续获批修改时，在 auto 返回前用现有文本选择器做**有限时间轮询确认弹窗已消失**（例如最多 3000ms），超时返回 false 阻止上层截图；本阶段不修改 `auto.js`。

**操作边界：** 未执行 `engines.run_file`、未运行 `main.js`、未运行任何设备脚本、未调用 `images.findMultiColors`、未申请截图权限、无 ADB 命令/ADB 输入、未修改系统设置、未修改生产代码/已有文件、未打 ZIP。

---

## 2. 基线与执行范围

- 仓库：`habppygh/botjs-color-scaffold`，分支 `main`
- 基线 HEAD：`fd73a62ad6a034ff601bd48b16539d3933054a38`
- 阶段性质：静态分析；**不连接设备、不执行设备测试**
- 只读对象：`main.js`、`button.js`、`image.js`、`auto.js`、Phase 3.4.7 / 3.4.8 报告与原始日志/截图
- 允许新增文件（已新增）：
  - `evidence/phase-3.4.9-api-docs.raw.json`
  - `evidence/phase-3.4.9-result.json`
  - `reports/phase-3.4.9-api-contract-analysis.md`（本报告）

### 2.1 源码基线哈希（执行前核对，未修改）

| 文件 | Bytes | MD5 | SHA-256 |
|---|---:|---|---|
| `main.js` | 9269 | `6832e0f5908df813cc100e58e5d97375` | `4a45b8e6f00f55f577431026356345f0c7f9ae6072def5b31ff14425f4bd7020` |
| `button.js` | 5161 | `689cc55456fa35b8da9ff54f31defff8` | `3de4a094a34384f0e291517a75f8466a383badae480f3226d66aa158feb50079` |
| `image.js` | 15476 | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | `2e5c8899317a28ba91344b4b2691b72ebc4e30e54a81744d0bc6086f61d8213f` |
| `auto.js` | 2865 | `c97cce8673c9369d2e05a6e4181c3c87` | `a8cb20ae97fa98dd5e1c38d3fb6f93541d3d3dc5e2e5c2d658049c882e2bd5f9` |

---

## 3. 官方 API 参数契约核查

### 3.1 MCP `api_docs` 查询与原文留存

`api_docs` 实际 schema：`op`（`engines` / `index` / `url` / `for`）、`engine`（`rhino` / `node`）、`module`、`tool`、`q`（`index` 过滤关键字，maxLength 64）。任务书六项查询全部通过 `op=index, engine=rhino, q=<查询词>` 调用：

1. `images.findMultiColors`
2. `images.findMultiColors 参数类型`
3. `images.findMultiColors colors 参数格式`
4. `images.findMultiColors firstColor 参数格式`
5. `images.findMultiColors threshold region`
6. `images.findMultiColors 颜色字符串 #RRGGBB`

**实际返回：** 六项均 `HTTP 200`、`isError=false`、`ok=true`、`op=index`、`count=0`、`pages=[]`。说明当前 `api_docs` 的 `index` 仅按页面/模块标题过滤，不检索单个 API 方法或参数名。所有六项原始 SSE 响应逐字保存在 `evidence/phase-3.4.9-api-docs.raw.json` 的 `mcp.apiDocsCalls`。

随后调用：
- `api_docs {op:'url', engine:'rhino', module:'images'}` → `module: images`、`title: images - 图片处理`、`url: https://docs.botjs.org/rhino/api/images.html`；
- `api_docs {op:'for', engine:'rhino', tool:'images'}` → 同样返回该页面；
- `api_docs {op:'engines'}` → `rhino` 为推荐引擎，文档基址 `https://docs.botjs.org/rhino/api/`。

由于 `api_docs` **只返回文档索引/URL 元数据，不返回页面正文**，本阶段按 `api_docs` 返回的官方 URL 对官方页面进行了静态 HTTPS GET（`web_fetch` 与 `Invoke-WebRequest`），并保存：
- 官方页面标题：`images - 图片处理与截图、找图找色功能详解 | Bot.js Pro 文档`
- 页面 HTML 字符数：286030；字节数：309493；SHA-256：`82f36ecd27f5b0f853ad4bca12dfb8e16f8855d8be3d02f15352e02343567612`
- `officialDocumentation.primarySection.rawHtml`：`images.findMultiColors` 章节**原始 HTML 原样切片**（4079 字符）；
- `officialDocumentation.primarySection.plainText`：该章节转换后的原文；
- `supportingSections`：`Image`、`Point`、`images.captureScreen()`、`images.requestScreenCapture([landscape])` 原文；
- `mcp.apiDocsCalls`：全部 MCP 原始 SSE 响应。

### 3.2 官方 `images.findMultiColors` 原文（原文要点）

官方页面 `https://docs.botjs.org/rhino/api/images.html` 的 `images.findMultiColors(img, firstColor, colors[, options])` 章节原文：

> - `img` {Image} 要找色的图片
> - `firstColor` {number} | {string} 第一个点的颜色
> - `colors` {Array} 表示剩下的点相对于第一个点的位置和颜色的数组，数组的每个元素为[x, y, color]
> - `options` {Object} 选项，包括：
>   - `region` {Array} 找色区域。是一个两个或四个元素的数组。(region[0], region[1])表示找色区域的左上角；region[2]*region[3]表示找色区域的宽高。如果只有region只有两个元素，则找色区域为(region[0], region[1])到图片右下角。如果不指定region选项，则找色区域为整张图片。
>   - `threshold` {number} 找色时颜色相似度的临界值，范围为0 ~ 255（越小越相似，0为颜色相等，255为任何颜色都能匹配）。默认为4。threshold和浮点数相似度(0.0~1.0)的换算为 similarity = (255 - threshold) / 255.
>
> 多点找色，类似于按键精灵的多点找色，其过程如下：
> 1. 在图片img中找到颜色firstColor的位置(x0, y0)
> 2. 对于数组colors的每个元素[x, y, color]，检查图片img在位置(x + x0, y + y0)上的像素是否是颜色color，是的话返回(x0, y0)，否则继续寻找firstColor的位置，重新执行第1步
> 3. 整张图片都找不到时返回`null`
>
> 例如，对于代码`images.findMultiColors(img, "#123456", [[10, 20, "#ffffff"], [30, 40, "#000000"]])`，假设图片在(100, 200)的位置的颜色为#123456, 这时如果(110, 220)的位置的颜色为#fffff且(130, 240)的位置的颜色为#000000，则函数返回点(100, 200)。
>
> 如果要指定找色区域，则在options中指定，例如:
> ```js
> var p = images.findMultiColors(img, "#123456", [[10, 20, "#ffffff"], [30, 40, "#000000"]], {
>   region: [0, 960, 1080, 960]
> });
> ```

### 3.3 参数契约逐项核对表

| 参数 | 官方文档类型/说明 | 契约结论 | 文档未说明项 |
|---|---|---|---|
| `img` | `{Image}` 要找色的图片 | 必须为 Image 对象（支持截图/读取/网络图片） | 无（本项明确） |
| `firstColor` | `{number} \| {string}` 第一个点的颜色；示例 `"#123456"` | 明确支持 number 或 string；`#RRGGBB` 字符串直接可用 | 无（类型明确）；number 具体进制/范围该节未展开 |
| `colors` | `{Array}`，元素为 `[x, y, color]` | 数组，每个元素为三元组；非空不是该节明确要求 | 空数组行为：`OFFICIAL_DOC_NOT_SPECIFIED` |
| `colors[i][0]`（dx/x） | 未单独标注类型；说明为相对位置 x，算法使用 `x + x0`，示例整数 10/30 | 语义为横坐标偏移，示例为整数 | 单独 JS 类型/是否允许小数：`OFFICIAL_DOC_NOT_SPECIFIED` |
| `colors[i][1]`（dy/y） | 未单独标注类型；说明为相对位置 y，算法使用 `y + y0`，示例整数 20/40 | 语义为纵坐标偏移，示例为整数 | 单独 JS 类型/是否允许小数：`OFFICIAL_DOC_NOT_SPECIFIED` |
| `colors[i][2]`（color） | 未单独标注类型；元素为 `[x,y,color]`；示例 `"#ffffff"`、`"#000000"` | 官方示例直接使用 `#RRGGBB` 字符串；**不能假定与 `firstColor` 类型声明完全相同** | 单独类型声明：`OFFICIAL_DOC_NOT_SPECIFIED` |
| `options.region` | `{Array}`：2 或 4 元素；4 元素为左上角 x,y + 宽高；2 元素到右下角；不指定为整图 | 我们使用 `[240,870,240,110]`（4 元素 x=240,y=870,w=240,h=110）结构符合 | 该节未单独写单位“px/像素”：`OFFICIAL_DOC_NOT_SPECIFIED`（坐标语义为图片坐标） |
| `options.threshold` | `{number}`，0~255，默认 4；越小越相似；0 相等，255 任意匹配；`similarity=(255-threshold)/255` | 必须是 0~255 数字；我们实际传 50，合法 | 无（明确） |
| 返回值 | 匹配返回 `(x0,y0)`；整图找不到返回 `null`；Point 章节定义 `Point.x`/`Point.y` | 行为为匹配起始点坐标对象或 `null`；`point.x`/`point.y` 可用 | 该节未单独写正式 `{Point}` 返回类型标注：`OFFICIAL_DOC_NOT_SPECIFIED` |

### 3.4 颜色参数关键结论

- **`firstColor`：** 官方明确 `{number} | {string}`，示例使用 `"#123456"` 字符串；因此 `#RRGGBB` 字符串在官方文档层面是直接支持的合法形式。
- **`colors[i][2]`：** 官方没有单独标注类型（`OFFICIAL_DOC_NOT_SPECIFIED`），不能假定与 `firstColor` 的类型规则完全相同；但官方示例确实把偏移颜色写成 `"#ffffff"` / `"#000000"` 字符串并直接传入。
- **是否要求十进制整数/十六进制整数：** 官方该节没有要求把颜色转成十进制整数或十六进制整数；`firstColor` 允许 number 或 string；该节没有解释 number 的进制/范围表示；示例直接使用 `#RRGGBB` 字符串。
- **官方规定的颜色转换方法：** 该节 `OFFICIAL_DOC_NOT_SPECIFIED`——未规定任何转换方法，示例也没有转换步骤，直接传字符串。
- **`#92dd48` 为何触发原生异常：** **官方资料不足以确定原因（`OFFICIAL_DOC_NOT_SPECIFIED` / 未确定）。** 官方文档的示例明确使用 `#RRGGBB` 字符串且未要求转换；本次异常信息为 `java.lang.IllegalArgumentException: illegal color: #92dd48`，发生在原生调用阶段、指向 Helper 第一个偏移颜色点 `[2,-27,"#92dd48"]`。不能仅凭异常断言 `#92dd48` 本身非法，也不能据此断言是颜色值、字符串类型、原生实现缺陷或桥接问题。需要 ChatGPT 基于本核查决定下一步，不能猜测或擅自转换。

---

## 4. 当前代码数据流核对

### 4.1 完整数据流（源码静态核对）

1. **`main.js:12`**：`let ENTER_THRESHOLD_OVERRIDE = 50;`
2. **`main.js:15`**：`ENTER_GAME_HELPER` 保存原始 Helper 字符串：
   `"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}`
   （任务书原始数据，颜色、偏移、region、原始 threshold 保持原样）。
3. **`main.js:129`**：`buttonTools.click(beforeImage, ENTER_GAME_HELPER, { threshold: ENTER_THRESHOLD_OVERRIDE })`
4. **`button.js:70-82` `resolveConfig(data)`**：当 `typeof data === "string"` 时调用 `imageTools.parseHelperFormat(data)`；然后 `validateButtonConfig(config)` 检查结构。
5. **`image.js:472-496` `parseHelperFormat(text)`**：对字符串做 `trim()`，去掉末尾可选 `;`；检测到首字符为双引号 `"`，进入格式 2 → `parseFormat2(source)`。
6. **`image.js:361-469` `parseFormat2(text)`**：
   - 第 362-368 行：提取首段双引号字符串作为 `firstColor`，调用 `normalizeHexColor(headMatch[1], "基准颜色")`；
   - 第 411-422 行：逐项匹配 `[dx, dy, "color"]`，每项构造 `[parseInt(dx, 10), parseInt(dy, 10), normalizeHexColor(color, "偏移点颜色")]`；
   - 第 439 行：`validateColorPoints(colors)`；
   - 第 441-458 行：解析 `options` 中的 `region`（4 整数）与 `threshold`（`Number(...)`）；
   - 返回 `{ firstColor, colors, region, threshold, meta:{format:"autojs"} }`。
7. **`button.js:120-136` `findButton()`**：`resolveThreshold()` 得到原始 26、实际覆盖 50；随后调用：
   ```js
   imageTools.findMultiColors(img, config.firstColor, config.colors, {
       region: config.region,
       threshold: thresholds.actual
   });
   ```
8. **`image.js:183-199` `findMultiColors()`**：仅做 `img != null` 检查、`validateFirstColor(firstColor)`、`validateColorPoints(colors)`、`validateOptions(options)`，打印日志后**原样调用**原生 API：
   ```js
   let point = images.findMultiColors(
       img,
       firstColor,
       colors,
       options
   );
   ```
   没有颜色转换、没有整数化、没有调用任何颜色转换函数。

### 4.2 解析后的实际值

| 字段 | 解析结果（实际传入原生的值） |
|---|---|
| `firstColor` | `"#55b335"`（字符串） |
| `colors` | `[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]]`（dx/dy 为整数，颜色为小写 `#rrggbb` 字符串） |
| `options` | `{ region: [240,870,240,110], threshold: 50 }` |

调用链最终进入原生 `images.findMultiColors(img, "#55b335", [...8个偏移点...], {region:[240,870,240,110], threshold:50})`；原始 threshold 26 被 `main.js` / 探测脚本的 `options.threshold = 50` 覆盖为 50（与 Phase 3.4.8 日志一致）。

### 4.3 校验函数分别做了什么

- **`isValidColor`（`image.js:36-49`）**：数字要求有限整数且 `0 <= color <= 0xFFFFFF`；字符串要求匹配 `/^#?[0-9a-fA-F]{6}$/`。**只校验合法性，不转换类型**。
- **`normalizeHexColor`（`image.js:52-68`）**：字符串 `trim()`、允许并确保 `#` 前缀、转小写，返回 `"#" + 小写6位`。**只做文本规范化，不转数字**；本次 `#92dd48` 原本已是小写且带 `#`，规范化前后值相同。
- **`validateColorPoints`（`image.js:137-161`）**：`colors` 非空数组；每项长度为 3 的数组；`dx`/`dy` 为有限整数；`item[2]` 通过 `isValidColor`。**不改写颜色**。
- **`validateFirstColor`（`image.js:130-134`）**：仅 `isValidColor(firstColor)`；不改写。
- **`validateOptions`（`image.js:164-180`）**：若传 `options`，检查 `region` 4 个整数且在 720x1280 内；`threshold` 为 0~255 数字；不改写颜色。

### 4.4 明确回答任务书问题

**问题：当前 `image.js` 是否只是验证了颜色字符串，却把原字符串直接交给原生 API？**

**回答：是。** `image.js` 对颜色只做格式验证与 `normalizeHexColor` 的文本规范化（trim、`#`、小写），没有做任何数字/整数/ARGB 颜色转换；`findMultiColors()` 将 `firstColor`、`colors`、`options` 原样传给原生 `images.findMultiColors()`。本次原生实际收到 `firstColor = "#55b335"`、首个偏移颜色 `"#92dd48"`（字符串）。

**补充判断：**
- `firstColor` 官方明确 `number | string`，示例用 `"#123456"`；#92dd48 为合法六位十六进制字符串格式，`isValidColor` 通过，且官方示例表明字符串可直接传入。
- `colors[i][2]` 官方未单独标注类型（`OFFICIAL_DOC_NOT_SPECIFIED`），不能用 `firstColor` 的类型声明直接推断其完整类型契约；但官方示例也使用 `#RRGGBB` 字符串。
- 因此 **依据官方文档，不能判定 `image.js` 缺少必须的颜色转换**；但**运行时原生拒绝 `#92dd48`** 与官方示例契约存在未解差异；在 ChatGPT 决定前，不能自行修改 `image.js`、不能把颜色字符串转为整数、不能改 Helper。

---

## 5. 授权弹窗时序分析

### 5.1 `auto.js` 当前完整实现流程

`auto.js` 关键逻辑（源码行号）：

1. 第 15 行：`auto.waitFor()` 等待无障碍服务。
2. 第 18-20 行：`auto.setWindowFilter(function(w){ return true; })` 搜索所有窗口（包括系统弹窗）。
3. 第 23-33 行：若 `$images.getScreenCaptureOptions()` 返回非空对象，认为已有截图权限，直接 `return true`。
4. 第 40-69 行：`threads.start` 启动子线程：
   - `textMatches(/允许|立即开始|统一/).findOne(AUTH_WAIT_MS)`（`AUTH_WAIT_MS = 20000`）；
   - 找到后 `btn.click()`；失败再 `btn.clickCenter()`；
   - `clickDone = clicked === true`，记录 `clickError`（若有），子线程结束。
5. 第 72 行：主线程 `sleep(300)`。
6. 第 77 行：主线程 `let granted = requestScreenCapture();`（触发并等待系统授权弹窗处理结果）。
7. 第 80 行：`worker.join(3000);` 只等待子线程收尾。
8. 第 82-95 行：记录 `clickError` / `clickDone` 日志；若 `!granted` 返回 false；否则直接打印 `[AUTO] 截屏权限请求成功` 并 `return true`。

**当前返回条件的问题：** 只要 `granted === true` 就返回 true；`clickError` 仅记录日志，`clickDone` 仅记录日志，**既不要求 `clickDone===true`，也不确认系统授权弹窗已经消失**。

### 5.2 任务书要求时序图（当前实现）

```text
requestScreenCapture()
        ↓
系统授权弹窗
        ↓
auto.js 找到按钮（立即开始）
        ↓
btn.click() 返回 true
        ↓
requestScreenCapture() 返回 granted = true
        ↓
worker.join(3000)（只等待子线程结束）
        ↓
auto.js 返回 true  ← 当前缺少：确认系统授权弹窗已消失
        ↓
captureScreen()
        ↓
images.save()
```

### 5.3 Phase 3.4.7 证据时序（干净截图）

来源：`reports/phase-3.4.7-screen-capture.md`、工作区 `p347/console-exec1.json` 原始 35 条日志、截图 `evidence/phase-3.4.7-botjs.png`。

| 时间（本地 +08:00） | 日志 |
|---|---|
| 11:27:42.620 | 开始运行 `phase-3.4.7-screen-capture.js` |
| 11:29:55.409 | `[AUTO] 等待系统授权按钮（最多 20000ms）`（此时无障碍已修复后继续） |
| 11:29:55.708 | `[AUTO] 请求截屏权限` |
| 11:29:56.370 | `[AUTO] 找到授权按钮: 立即开始` |
| 11:29:56.373 | `[AUTO] 点击结果: true` |
| 11:29:56.557 | `[AUTO] 子线程点击状态: true` |
| 11:29:56.558 | `[AUTO] 截屏权限请求成功` |
| 11:29:56.558 | `[P347] SCREEN_CAPTURE_PERMISSION_GRANTED` |
| 11:29:57.349 | `[P347] LAUNCH_RESULT: success=true, waitMs=20000` |
| 11:30:17.458 | `[P347] CAPTURE_SCREEN_NON_NULL` |
| 11:30:19.238 | `[P347] IMAGE_SAVE_RESULT: true` |

**时间间隔：**
- 点击结果日志 → 权限请求成功：约 **185ms**；
- 权限请求成功/auto 返回 → `CAPTURE_SCREEN_NON_NULL`：约 **20,900ms（20.9 秒）**（中间启动游戏并等待约 20 秒）；
- `CAPTURE_SCREEN_NON_NULL` → 保存成功：约 **1,780ms**。

**截图：** `evidence/phase-3.4.7-botjs.png` 为有效 720x1280 真实游戏登录画面，含可辨认“进入游戏”按钮，**无系统授权弹窗**（`containsSystemPermissionDialog=false`）。该阶段自动授权成功后等待了约 20.9 秒才截图，系统有充足时间关闭弹窗并刷新画面；结果与“等待弹窗消失再截图”一致，**但该阶段不是控制变量的时序实验**，不能据此断定任意等待多少毫秒一定安全。

### 5.4 Phase 3.4.8 证据时序（截图仍含弹窗）

来源：`evidence/phase-3.4.8-button-find.raw.json` 原始 20 条日志、`reports/phase-3.4.8-button-find.md`、截图 `evidence/phase-3.4.8-screen.png`。

| 时间（本地 +08:00） | 日志 |
|---|---|
| 11:38:23.495 | 开始运行 `phase-3.4.8-button-find.js` |
| 11:38:23.811 | `[AUTO] 请求截屏权限` |
| 11:38:24.443 | `[AUTO] 找到授权按钮: 立即开始` |
| 11:38:24.450 | `[AUTO] 点击结果: true` |
| 11:38:24.584 | `[AUTO] 子线程点击状态: true` |
| 11:38:24.585 | `[AUTO] 截屏权限请求成功` |
| 11:38:24.585 | `[P348] SCREEN_CAPTURE_PERMISSION_GRANTED` |
| 11:38:24.618 | `[P348] BUTTON_FIND_FUNCTION_OK` |
| 11:38:24.622 | `[P348] CAPTURE_SCREEN_NON_NULL` |
| 11:38:24.946 | `[P348] IMAGE_SAVE_RESULT: true` |
| 11:38:24.966 | `[P348] FIND_ERROR ... illegal color: #92dd48` |

**时间间隔：**
- 请求截屏权限 → 找到授权按钮：**632ms**；
- 找到授权按钮 → 点击结果：**7ms**；
- 点击结果 → 权限请求成功：**135ms**；
- 权限请求成功/auto 返回 → `CAPTURE_SCREEN_NON_NULL`：**37ms**；
- 点击结果 → `CAPTURE_SCREEN_NON_NULL`：**172ms**；
- `CAPTURE_SCREEN_NON_NULL` → 保存成功：**324ms**。

**截图：** `evidence/phase-3.4.8-screen.png` 为有效 720x1280 PNG、非黑屏，但画面中央仍覆盖系统权限弹窗“要开始使用Bot.js录制或投射内容吗？”（含“取消”“立即开始”），后方游戏登录画面被暗色遮罩压暗；`containsSystemPermissionDialog=true`、`cleanGameLoginScreen=false`。截图保存紧跟在 auto 返回之后（37ms 后记录 captureScreen 非空），**没有等待或确认弹窗消失**。

### 5.5 对比与缺失的状态确认

| 项目 | Phase 3.4.7 | Phase 3.4.8 |
|---|---|---|
| auto 返回 → `CAPTURE_SCREEN_NON_NULL` | 20,900ms（先启动游戏 + 等待 20s） | 37ms（几乎紧接着） |
| 点击日志 → `CAPTURE_SCREEN_NON_NULL` | 约 21,085ms | 172ms |
| 截图中系统授权弹窗 | 无（干净登录画面） | 有（中央弹窗覆盖） |

当前流程缺少的状态确认：

1. **缺少点击后系统弹窗已消失的确认**：`btn.click() === true` 只代表控件点击调用返回成功；不代表系统窗口已经关闭或画面已刷新。
2. **缺少权限申请后的画面状态确认**：`requestScreenCapture() === true` 只代表权限请求成功，不保证截图合成中弹窗已经消失。
3. **`worker.join(3000)` 不是弹窗消失检查**：它只等子线程收尾，子线程在 `btn.click()` 记录结果后即结束。
4. **auto 返回条件过宽**：只要 `granted` 为 true 就返回 true，`clickDone`/`clickError` 未参与最终判定，也没有二次查询授权按钮是否存在。
5. Phase 3.4.8 实测证明：点击返回 true、权限请求成功日志均出现的情况下，37ms 后调用 `captureScreen()` 的图像仍包含系统授权弹窗。

### 5.6 最小修正建议（本阶段不修改 `auto.js`）

> 以下仅为建议，待 ChatGPT 审核批准后再修改 `auto.js` 并安排设备验证；本阶段未改任何代码。

- **目标：** 授权完成后确认系统弹窗已经消失，再返回 true 给调用方进行截图；保留 auto.js 自动点击系统授权按钮的行为，不要求用户手动点击。
- **最小实现思路（不引入新模块、不增加复杂状态机、不无限等待）：**
  1. 保持现有 `threads.start` 子线程查找/点击授权按钮和 `requestScreenCapture()` 主线程流程；
  2. 在 `requestScreenCapture()` 返回且 `worker.join(3000)` 完成后，仅在 `granted === true && clickDone === true && clickError == null` 时继续；
  3. 使用现有同一文本选择器做**有限时间轮询**（例如最多 3000ms，`sleep(100)` 或 `sleep(200)` 每次检查）：
     `textMatches(/允许|立即开始|统一/).findOnce() == null`
     可同时检查弹窗标题文本（如“要开始使用Bot.js录制或投射内容吗”/“录制或投射内容”）是否 `findOnce()==null`；确认按钮/弹窗节点已不存在；
  4. 轮询前可 `sleep(100)` 让无障碍节点刷新，再判断；确认消失后打印确认日志，再 `return true`；
  5. 若轮询超过上限仍未消失，打印明确错误日志并 `return false`（让上层不要截图/继续），禁止无限等待；
  6. 不改变 `main.js` 等调用方的截图职责边界；不要求用户手动操作。
- **建议上限：** 3000ms 足够覆盖 3.4.8 观察到的 172ms 仍有弹窗的时间窗口，同时保证失败可退出；实际阈值由 ChatGPT 决定。
- **风险提示：** `findOnce()` 受无障碍节点刷新延迟影响；轮询前短 sleep + 超时返回 false 可降低误判。此方案比单纯 `sleep(几百ms)` 更直接验证系统状态。

---

## 6. 官方文档未说明项汇总（`OFFICIAL_DOC_NOT_SPECIFIED`）

1. `colors[i][0]`（dx/x）单独 JS 类型与是否允许小数：官方未单独标注类型；仅描述为相对位置并与 x0 相加，示例整数。
2. `colors[i][1]`（dy/y）单独 JS 类型与是否允许小数：同上。
3. `colors[i][2]`（偏移颜色）单独类型：官方未单独写 `{number}|{string}`；示例使用字符串 `#RRGGBB`；不能假定与 `firstColor` 完全相同。
4. `options.region` 单位文字“px/像素”：该节未单独写明；结构为 Array（2/4 元素）及坐标语义已明确。
5. `images.findMultiColors` 正式返回类型注解：该节文字为返回 `(x0,y0)` 或 `null`；未单独写 `{Point}`；Point 章节仅文字描述 Point.x/y 坐标。
6. 官方规定的颜色转换方法：该节未规定，示例直接传 `#RRGGBB` 字符串；无转换要求。
7. 原生 `IllegalArgumentException: illegal color: #92dd48` 的原因：官方文档不足以解释，原因未确定，不能猜测。

---

## 7. 未确定问题（需 ChatGPT 裁决）

1. 官方文档支持 `#RRGGBB` 字符串直接使用且未要求转换，但本次原生 `images.findMultiColors` 对首个偏移颜色 `#92dd48` 抛出 `illegal color`：是原生实现对偏移颜色字符串的处理缺陷、对某些颜色参数存在未文档化要求，还是其他调用参数/桥接问题？官方页面无法确认。
2. `colors[i][2]` 的正式类型契约：官方未单独声明，是否应视作与 `firstColor` 相同的 `string|number`，还是仅示例字符串可用？
3. 是否批准修改 `auto.js` 增加“授权后有限轮询确认弹窗消失”的最小修正；以及批准后如何做独立设备验证？
4. 在颜色契约和授权状态确认问题解决前，是否继续禁止真实游戏按钮点击与完整 `main.js` 流程（按项目裁定目前继续禁止）。

---

## 8. 验收标准核对

| 验收项 | 结果 | 说明 |
|---|---|---|
| 获取并保留 Bot.js 对应版本的官方 `images.findMultiColors` 文档 | **是** | MCP `api_docs` 查询原始 SSE 全量保存；按返回官方 URL 抓取页面，保留原始 HTML 章节 + 原文，页面 SHA-256 记录在 raw JSON |
| 明确区分 `firstColor` 与偏移颜色点类型要求 | **是** | firstColor `{number}\|{string}` 明确；colors[i][2] 未单独标注，标 `OFFICIAL_DOC_NOT_SPECIFIED`，示例字符串 |
| 解释 `#92dd48` 触发异常或明确官方资料不足 | **是（官方资料不足）** | 明确标记 `OFFICIAL_DOC_NOT_SPECIFIED` / 原因未确定，不猜测，不断言颜色本身非法 |
| 找出 `image.js` 是否缺少必要颜色转换 | **是（判定为不能据官方文档认定缺失）** | 官方无转换要求且示例直传；image.js 只做字符串验证/规范化并直传原生；官方与运行时差异未解 |
| 解释 `auto.js` 当前授权完成判断不足 | **是** | click 返回 true 仅控件点击成功；requestScreenCapture true 仅权限成功；worker.join 仅等子线程；无弹窗消失确认；3.4.8 37ms 后截图仍含弹窗 |
| 提出不增加复杂结构的最小修正方案 | **是** | 保留自动点击；授权后有限轮询检查同一授权按钮消失（例如最多 3000ms），确认后返回 true，超时 false；不新增模块/状态机/无限等待/手动点击 |
| 仅新增规定 3 个文件，无设备执行、无生产代码修改 | **是** | 见第 9/10 节；无 `run_file`、无设备脚本、无 ADB、无代码修改、无 ZIP |

**阶段判定：NEEDS ANALYSIS**（官方文档不足以确认 `#92dd48` 原生异常原因与偏移颜色单独类型声明；待 ChatGPT 审核并决定下一步）。

---

## 9. 操作计数与边界确认

| 项目 | 计数/结果 |
|---|---|
| 连接设备执行设备操作 | 0（本阶段静态分析，未向设备发送执行/输入命令） |
| `engines.run_file` | 0 |
| 运行 `main.js` / 任何设备脚本 | 0 / 0 |
| 调用 `images.findMultiColors`（原生） | 0 |
| 申请/重新申请截图权限 | 0 |
| ADB 命令 / ADB input | 0 / 0（未调用 ADB；设备状态沿用 3.4.8 后状态，本阶段未触碰） |
| 修改系统设置 | 0 |
| 修改 `image.js` / `button.js` / `auto.js` / `main.js` | 0 / 0 / 0 / 0 |
| 修改已有文件 / Helper | 0 / 0 |
| 新增仓库文件 | 3（见第 10 节） |
| 打包 ZIP | 否 |
| MCP `api_docs` 调用 | 共 24 次（含工具 schema/参数校验探测及最终归档 9 次；全部只读文档查询，无设备执行） |
| MCP `tools/list` 调用 | 1 |
| 官方页面静态 HTTPS GET | 2（web_fetch + PowerShell `Invoke-WebRequest`，仅静态获取文档） |

**说明：** MCP 调用仅使用 `api_docs` 的 `engines/index/url/for` 只读查询以及 `tools/list` 获取 schema；没有调用 `engines` 执行操作、没有调用 `images`/`screen`/`input`/`accessibility` 等设备工具。静态抓取仅访问官方文档站 `https://docs.botjs.org/rhino/api/images.html`。

---

## 10. 新增交付文件

| 文件 | 说明 |
|---|---|
| `evidence/phase-3.4.9-api-docs.raw.json` | MCP `api_docs` 查询原始 SSE 响应（六项关键词 + url/for/engines）、工具 schema、官方页面元信息与 SHA-256、`images.findMultiColors` 原始 HTML 切片与原文、Image/Point/captureScreen/requestScreenCapture 相关原文 |
| `evidence/phase-3.4.9-result.json` | 结构化结果：NEEDS_ANALYSIS、参数契约表、代码数据流、授权时序分析、最小修正建议、未确定问题、操作计数 |
| `reports/phase-3.4.9-api-contract-analysis.md` | 本报告 |

未修改任何生产代码或已有文件；未打 ZIP。
