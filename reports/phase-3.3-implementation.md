# Phase 3.3：进入游戏 → OCR 判断 → 条件按钮点击实现报告

## 1. 阶段范围与结论

- 基线 HEAD：`dfdf36b70a7b57f12abbf7e0be73a56a755eab4a`
- 本阶段代码 + 离线测试提交 SHA：`05499b6c8940a077f2c317fd033f144bc25ca30b`（short `05499b6`）
- Compare（基线 → 本阶段代码提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/dfdf36b70a7b57f12abbf7e0be73a56a755eab4a..05499b6c8940a077f2c317fd033f144bc25ca30b`
- 本报告随后单独提交；最终 `main` HEAD 以仓库最新提交为准。

结论摘要：

1. `ocr.js` 的 `detect(img)` 已从 Phase 3.1 占位实现改为真实调用官方 MLKitOCR 插件；只检查并返回原生数组，不构造新结构、不直接调用内置 `$ocr`、不自动 fallback、不做置信度过滤/文字纠错/坐标转换。
2. `main.js` 已串联完整业务流程：自动授权 → 启动游戏 → 检查启动结果 → 等待 `launchResult.waitMs` → 检查前台包名 → 点击「进入游戏」→ `sleep(5000)` → 重新截图并裁剪 `[290, 290, 140, 50]` → OCR → 关键词 OR 判断 → 命中才点击奖励按钮；失败路径按明确状态停止。
3. 两组用户原始 Helper 数据颜色、偏移点、region、原始 `threshold:[26]` 均未改动；第一组仅通过 `button.js` 的 `options` 覆盖实际 threshold 50，第二组不传 options，保持默认 threshold 26。
4. 新增 `tests/phase-3.3-offline-test.js`，仅使用 Node 内置 `fs/path/vm` 与 mock 执行：**25 PASS / 0 FAIL**。
5. 本阶段未运行真实设备流程：未运行 `main.js`、未点击真实游戏按钮、未执行真实设备输入、未启动游戏、未安装/更新 OCR 插件、未修改模拟器设置。真实设备输入次数 **0**。

## 2. 修改文件与原因

| 文件 | 操作 | 原因 | 大小 | MD5 |
|---|---|---|---|---|
| `ocr.js` | 修改 | 把 Phase 3.1 占位 `detect()` 改为真实 `nativeOcr.detect(img)`，加入原生数组校验和释放后禁用识别 | 2,686 B | `CDF9EE8FB217F223F8DD7E882DBA8156` |
| `main.js` | 修改 | 串联 Phase 3.3 完整业务流程、条件点击、状态日志和 `finally` 资源释放 | 9,269 B | `6832E0F5908DF813CC100E58E5D97375` |
| `README.md` | 修改 | 增加 MLKitOCR 插件准备、`ocr.js` 用法、`main.js` 业务流程和状态说明；更新文件列表与验证环境说明 | 30,083 B | `BF7491026A8A92070D9A04D4D393D7FF` |
| `tests/phase-3.3-offline-test.js` | 新增 | Phase 3.3 离线模拟验证，覆盖 OCR、按钮阈值、等待时间、OR 判断、失败停止和资源清理 | 29,840 B | `87C4E083519C9990D1D2FD3C0BC8F149` |

未修改文件（遵守本阶段修改范围）：

- `button.js`：未修改
- `image.js`：未修改
- `input.js`：未修改
- `app.js`：未修改
- `auto.js`：未修改
- 未新增 `action.js`
- 未引入 Node.js 运行时或 Bot.js 第二代 API；Node 仅用于本阶段允许的离线测试和语法检查

## 3. OCR 实际调用接口与 `ocr.js` 实现

### 3.1 插件加载与实例创建

`ocr.js` 的 `create()`：

1. 检查 `$plugins.load` 可用；
2. 调用 `$plugins.load("org.autojs.autojspro.plugin.mlkit.ocr")`；
3. 检查返回值为函数（构造函数）；
4. 调用 `new MLKitOCR()` 创建原生实例；
5. 返回会话对象，暴露 `detect(img)` 与 `release()`。

未直接使用内置 `$ocr`，也未实现自动降级。

### 3.2 `detect(img)` 实际接口

实际调用形式：

```js
let session = require("ocr.js").create();
let results = session.detect(crop);
```

实现行为：

- 检查会话是否已释放；已释放则抛出 `[OCR] OCR 会话已释放，不能继续识别`；
- 检查原生实例是否可用；
- 检查 `img` 不为空（`img == null` 抛出 `[OCR] img 不能为空`）；
- 直接调用 `nativeOcr.detect(img)`；
- 原生异常时包装为 `[OCR] MLKitOCR 识别失败: ...` 抛出；
- 使用 `Array.isArray(result)` 检查原生返回值；非数组（对象、`null`、字符串、数字、布尔等）抛出 `[OCR] MLKitOCR 返回值不是数组（实际类型: ...）`；
- 通过检查后，**原样返回原生数组引用**，不复制、不重排、不构造新对象。

`ocr.js` 不接收也不向原生 `detect()` 传递 `region`；裁剪由 `main.js` 先调用 `images.clip()` 完成。

### 3.3 `release()` 与释放后边界

- `release()` 先把 `released = true`，再置空 `nativeOcr`，然后调用原生实例 `release()`（若存在）；
- 重复调用 `release()` 直接返回，不重复调用原生释放；
- `release()` 后再次 `detect()` 会因 `released === true` 报错，不再访问原生实例；
- 原生 `release()` 抛异常时包装为 `[OCR]` 错误；由于 `released` 已置为 `true`，再次调用 `release()` 仍安全。

## 4. 两组按钮参数、阈值与业务流程

### 4.1 第一组「进入游戏」按钮

保持用户原始 Helper 数据原样：

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

- 原始数据内 `threshold:[26]` 保持不变；
- `main.js` 调用：
  `buttonTools.click(beforeImage, ENTER_GAME_HELPER, { threshold: ENTER_THRESHOLD_OVERRIDE })`，其中 `ENTER_THRESHOLD_OVERRIDE = 50`；
- 因此实际向 `button.js` 传入的是原始 Helper + `{ threshold: 50 }`；
- 未修改 `button.js`：其既有逻辑仍记录「原始 threshold: 26, 实际 threshold: 50」，解析后 `region`、颜色点仍使用原始数据；
- 只有 `enterResult.found === true` 且 `enterResult.clicked === true` 才继续；否则立即停止：
  - 未找到 → `ENTER_BUTTON_NOT_FOUND`；
  - 找到但点击结果非 `true` 或调用异常 → `ENTER_BUTTON_CLICK_FAILED`；
- 任一失败路径都不执行 `sleep(5000)`、不截图 OCR、不点击第二按钮；不循环搜索、不重试。

### 4.2 第二组奖励按钮

保持用户原始 Helper 数据原样：

```text
"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}
```

- 原始数据内 `threshold:[26]` 保持不变；
- `main.js` 调用：
  `buttonTools.click(afterImage, REWARD_HELPER)`，**不传 `options`**；
- 使用 `button.js` 默认行为，实际 threshold 保持 26，未提高阈值、未修改颜色数据；
- 只有 OCR 命中关键词才执行该调用；
- 只查找并点击一次，不循环搜索、不重复点击：
  - `found !== true` → `REWARD_BUTTON_NOT_FOUND`，记录未找到、不点击；
  - `found === true` 但 `clicked !== true`（或调用异常）→ `REWARD_BUTTON_CLICK_FAILED`；
  - 只有 `found === true` 且 `clicked === true` 才返回 `FLOW_SUCCESS`。

### 4.3 等待与 OCR 裁剪

- 「进入游戏」点击成功（`found === true` 且 `clicked === true`）后执行 `sleep(5000)`；`OCR_WAIT_MS = 5000`；
- 不修改 `app.js` 的 20000ms 启动等待，`main.js` 仍按 `launchResult.waitMs` 等待，并保留 `launchResult.success === true` 门禁和 `currentPackage() === launchResult.packageName` 前台包名检查；
- 5000ms 等待后重新调用 `captureScreen()`，然后执行：
  `images.clip(afterImage, 290, 290, 140, 50)`，即 `x=290, y=290, width=140, height=50`；
- 将裁剪图传入 `session.detect(crop)`。

### 4.4 关键词 OR 判断

`main.js` 遍历 OCR 返回数组的全部项：

- 记录每项 `text` 与 `confidence` 日志：`[MAIN] OCR[i] text=..., confidence=...`；
- 对每项 `text` 同时检查：
  - `text.indexOf("放置") >= 0`
  - `text.indexOf("奖励") >= 0`
- 任意一项命中任意一个关键词即 `keywordHit = true`；是 OR 条件，不要求两个词同时出现；
- 只看前几项或只看第一项的写法均未使用；空数组属于合法 OCR 结果，但因未命中关键词返回 `OCR_KEYWORD_NOT_FOUND`，不点击第二按钮。

### 4.5 最终状态

`main.js` 最终输出 `[MAIN] STATUS: <状态>`：

| 状态 | 触发条件 |
|---|---|
| `ENTER_BUTTON_NOT_FOUND` | 第一组按钮未找到（或进入游戏前截图为空/截图异常） |
| `ENTER_BUTTON_CLICK_FAILED` | 第一组按钮找到但点击结果非 `true`，或查找/点击异常 |
| `OCR_FAILED` | 重新截图失败、`images.clip` 异常/为空、OCR 加载/创建/识别异常、OCR 返回非数组 |
| `OCR_KEYWORD_NOT_FOUND` | OCR 返回合法数组，但所有项均不含「放置」或「奖励」；不点击第二按钮 |
| `REWARD_BUTTON_NOT_FOUND` | OCR 命中但第二组按钮未找到，不报告成功 |
| `REWARD_BUTTON_CLICK_FAILED` | OCR 命中但第二组按钮点击未严格返回 `true`，或查找/点击异常，不报告成功 |
| `FLOW_SUCCESS` | 第一组点击成功 + OCR 命中关键词 + 第二组按钮成功点击（`found === true && clicked === true`） |
| `AUTO_AUTH_FAILED` / `LAUNCH_FAILED` / `PACKAGE_MISMATCH` | 截图授权、应用启动、前台包名前置失败 |

未把“识别到关键词”直接算成整个流程成功；只有第二组按钮也成功点击才返回 `FLOW_SUCCESS`。

## 5. 图片和 OCR 释放方式

- `captureScreen()` 返回的 `beforeImage`、`afterImage`：**未调用 `recycle()`**，符合项目既有规则；
- `images.clip()` 返回的裁剪图：
  - 在 OCR 阶段 `try/finally` 中处理；
  - 无论 `images.clip` 之后是创建 OCR 失败、`detect` 抛异常、返回非数组、关键词处理，还是正常路径，`finally` 都会尝试 `crop.recycle()`；
  - `crop.recycle()` 自身抛异常时记录日志并继续执行 OCR 会话释放；
- OCR 会话：
  - `ocrSession = ocrTools.create()` 成功后，`finally` 中始终尝试 `ocrSession.release()`；
  - OCR detect 抛异常、返回非数组、正常未命中、正常命中均会释放；
  - `create()` 本身抛异常时没有会话可释放，已创建的 crop 仍会被 `recycle()`；
  - `ocrSession.release()` 自身抛异常时记录日志，不阻断清理流程；
  - 释放后不再访问该会话；
- 所有清理均使用 `try/catch` 包裹，避免某个释放异常跳过另一个资源回收。

## 6. 离线测试结果

- 测试文件：`tests/phase-3.3-offline-test.js`
- 运行命令：`node tests/phase-3.3-offline-test.js`
- 结果：**25 PASS / 0 FAIL**
- 语法检查：`node --check main.js`、`node --check ocr.js`、`node --check tests/phase-3.3-offline-test.js` 均通过
- 测试方式：Node 内置 `fs/path/vm` + 轻量 mock；不调用 Bot.js 设备 API、不执行 `engines.run_file`、不执行 ADB、不启动游戏、不运行 `main.js` 设备流程

覆盖清单：

| 要求 | 覆盖测试 |
|---|---|
| OCR 正常返回数组并原样返回 | O02、M01、M02 |
| OCR 返回非数组明确失败 | O04、M08 |
| OCR 原生异常明确失败 | O05、M09 |
| OCR 会话释放后不能继续识别 | O07 |
| OCR release 重复调用安全 | O06、O07 |
| 插件加载/导出/构造异常明确报错 | O08、O09 |
| 「放置」单独命中 | M01（仅含「放置」） |
| 「奖励」单独命中 | M02（仅含「奖励」） |
| 两个关键词都没有时不点击第二按钮 | M03、M13 |
| 进入游戏按钮找不到时停止 | M04 |
| 进入游戏点击失败时停止 | M05 |
| OCR 命中才允许第二按钮点击 | M01、M02、M03、M06 |
| 第二按钮找不到时不报告成功 | M06 |
| 第二按钮点击失败时不报告成功 | M07 |
| 异常路径尝试释放裁剪图与 OCR | M08、M09、M10、M11、M12 |
| 第一组实际传入 threshold 50 | M01（断言 `options.threshold === 50`） |
| 第一组 Helper 原始 threshold 仍为 26 | M01（断言原始 Helper 字符串包含 `threshold:[26]` 且完整等于用户数据） |
| 第二组 threshold 仍为 26 | M01（断言原始 Helper 包含 `threshold:[26]`、调用未传 options） |
| 等待时间 5000ms | M01（断言 `sleepCalls` 包含 5000） |
| 关键词是 OR 判断 | M01、M02（分别仅含一个关键词都能通过） |
| 前置启动/授权/包名保护 | M14、M15、M16 |

## 7. 执行边界声明

本阶段严格遵守只做静态实现和离线测试：

- 真实设备输入次数：**0**
- 未运行 `main.js`
- 未点击任何真实游戏按钮（包括「进入游戏」和第二组奖励按钮）
- 未执行任何真实设备输入（无 ADB tap/swipe/keyevent，无 `click()` 设备调用）
- 未启动游戏进行流程测试
- 未安装或更新 MLKitOCR 插件
- 未修改模拟器分辨率、帧率或设置
- 未新增 `action.js`
- 未修改用户两组 Helper 数据
- 未引入 Node.js 运行时或 Bot.js 第二代 API 到生产脚本；Node 仅用于离线测试与静态语法检查

后续真实设备流程测试等待 ChatGPT 审核本阶段 Compare 和完整文件并明确批准后单独执行。
