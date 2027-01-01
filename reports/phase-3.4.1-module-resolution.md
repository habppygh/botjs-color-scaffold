# Phase 3.4.1：模块依赖路径静态修正与离线回归报告

## 1. 执行结论

本阶段按任务书完成了 **静态修正** 与 **本机 Node 离线回归**，**没有执行任何设备测试**。

- `button.js` 的两个本地依赖已从裸模块名修正为显式相对路径：`./image.js`、`./input.js`。
- 按钮查找、点击、阈值覆盖、严格 `true` 判定和异常包装逻辑未改动。
- 新增离线测试：`tests/phase-3.4.1-offline-test.js`，结果 **13 PASS / 0 FAIL**。
- 已修正 `evidence/phase-3.4-result.json` 的 `reportCommit` 元数据；未改写原始执行日志或 Phase 3.4 的失败事实。
- **未修改其他生产代码**；未新增生产模块或额外抽象层。
- **是否执行设备测试：否。**

> 注意：本报告中的离线测试通过，仅证明静态依赖关系和封装逻辑符合预期；**不能声称已经证明 Bot.js Rhino 设备运行时加载成功**。

## 2. 基线与提交信息

- 基线 HEAD：`c7c7479f26b56a3dbe03e67818b253eca0097f04`（Phase 3.4 报告提交）
- 本阶段代码/测试/证据元数据提交 SHA：`d8bfab6e9b19dd0f17c4908de0eb163df3993212`（short `d8bfab6`）
- Compare（基线 → 代码提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/c7c7479f26b56a3dbe03e67818b253eca0097f04..d8bfab6e9b19dd0f17c4908de0eb163df3993212`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 修改前后的模块引用

### 3.1 修改前（Phase 3.1 至 Phase 3.4 基线）

`button.js` 顶层：

```js
let imageTools = require("image.js");
let inputTools = require("input.js");
```

### 3.2 修改后（Phase 3.4.1）

`button.js` 顶层：

```js
let imageTools = require("./image.js");
let inputTools = require("./input.js");
```

### 3.3 修改范围

- 只修改 `button.js` 中上述两行路径字符串。
- 未改变模块导出接口（仍导出 `find`、`click`）。
- 未改变按钮查找、点击、阈值覆盖、严格 `true` 判定、异常包装逻辑。
- 未修改 `main.js` 中 `require("button.js")`，本阶段不批量改写其他模块引用。
- 未修改 `image.js`、`input.js`、`ocr.js`、`app.js`、`auto.js`、`main.js` 的功能。
- 未引入新模块或额外抽象层；未引入 Node.js 作为生产运行时。

## 4. 修改原因及官方文档依据

### 4.1 直接触发原因

Phase 3.4 唯一一次真实设备流程中，`main.js` 已成功加载 `button.js`，但在 `button.js` 顶层依赖加载阶段抛出：

```text
[MAIN] ERROR: 未捕获异常: Error: Module "image.js" not found.
```

当时设备上 `/storage/emulated/0/botjs/mcp/image.js` 确实存在，文件大小 `15476 B`、MD5 `aae74d0e8fbebd6b88cb7132fb2ef7ee`，与 HEAD 一致且 shell 可读；原始日志没有完整堆栈，因此不能断言 Rhino 模块解析器的确切内部原因。

### 4.2 官方文档依据

依据 ChatGPT Phase 3.4.1 任务书引用的 Bot.js 官方文档方向：

- Bot.js 模块文档给出了同目录模块使用 `require('circle.js')` 的示例；
- Bot.js Pro 项目指南则明确建议项目内模块使用相对路径，例如 `require('./sum.js')`；
- 官方文档也提醒 Rhino 引擎的模块系统存在一些已知 Bug。

因此，在设备文件已核对存在且 MD5 一致的前提下，将 `button.js` 两个本地依赖改为显式相对路径 `./image.js`、`./input.js`，是本阶段最小、最合理的静态修正方向。

> 说明：本阶段未重新联网抓取并独立核对上述文档 URL；上述依据来自 Phase 3.4.1 任务书引用。本阶段严格未做设备路径试错，也未尝试其他模块路径写法。

## 5. 离线回归测试

### 5.1 执行方式与结果

本机执行：

```powershell
node tests/phase-3.4.1-offline-test.js
node --check button.js
node --check tests/phase-3.4.1-offline-test.js
```

结果：

- `tests/phase-3.4.1-offline-test.js`：**13 PASS / 0 FAIL**，退出码 `0`
- `node --check button.js`：通过
- `node --check tests/phase-3.4.1-offline-test.js`：通过

测试使用本机 Node 的 `fs`、`path`、`vm` 加载生产 `button.js`，只向它提供 `./image.js` 和 `./input.js` 两个 mock 模块；**不是设备实测**。

### 5.2 测试覆盖项

| 编号 | 验证内容 | 结果 |
|---|---|---|
| R01 | `button.js` 依赖路径为显式 `require("./image.js")`、`require("./input.js")`，且不存在裸 `require("image.js")` / `require("input.js")` | PASS |
| R02 | 运行时只请求 `./image.js`、`./input.js`，顺序正确 | PASS |
| R03 | `button.js` 仍导出 `find`、`click` 两个函数 | PASS |
| R04 | Helper 字符串仍通过 `imageTools.parseHelperFormat` 解析，且原样传入 | PASS |
| R05 | 找到按钮时仍调用 `imageTools.findMultiColors`，颜色/偏移点/`region`/原始 `threshold=26` 不变，对象不被修改 | PASS |
| R06 | 第二组 Helper 字符串、9 个偏移点、`region [117,859,228,110]`、`threshold=26` 原样传递 | PASS |
| R07 | 显式覆盖 `threshold=50` 只作用于本次调用，原始配置仍为 `26`，日志仍记录原始/实际阈值 | PASS |
| R08 | 点击仍调用 `inputTools(x, y)`，输入返回严格 `true` 时 `clicked=true` | PASS |
| R09 | 未找到按钮时不调用 `inputTools`，返回 `found=false`、`clicked=false` | PASS |
| R10 | 输入返回 `1`、`"true"`、`{}`、`false`、`null`、`undefined` 时 `clicked` 均保持 `false` | PASS |
| R11 | `options` 含非法额外字段时仍抛 `[BUTTON]` 错误且不查找/不点击 | PASS |
| R12 | 点击与解析异常仍按原行为包装为 `[BUTTON]` 错误 | PASS |
| R13 | `button.js` 不含 `const`、Node.js 生产依赖或硬编码 Helper 数据 | PASS |

### 5.3 未修改的数据

以下执行参数与 Helper 数据在 Phase 3.4.1 中均未修改：

- 第一组 Helper 原始字符串：`"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}`
- 第二组 Helper 原始字符串：`"#2a3d3e",[[0,1,"#2a3e40"],[-88,-33,"#82fede"],[86,-27,"#48e0c6"],[87,21,"#3ad4b6"],[-98,23,"#3ad4b6"],[-89,9,"#25a8b2"],[-72,33,"#114576"],[-25,29,"#3ad4b6"],[52,38,"#114576"]],{region:[117,859,228,110],threshold:[26]}`
- 第一组测试调用 `options.threshold=50`（仅调用覆盖，不改 Helper 原始 threshold 26）
- 第二组调用不传 `options`，默认使用原始 `threshold=26`
- OCR 裁剪区域 `[290, 290, 140, 50]`、OCR 关键词 OR `放置`/`奖励`、等待 5000ms、启动等待 20000ms 均未修改。

## 6. 证据元数据修正

已修正 `evidence/phase-3.4-result.json`：

```text
修改前： "reportCommit": "e627b2822f6c3ed04e469fe14b7765a2e7fae7ca"
修改后： "reportCommit": "c7c7479f26b56a3dbe03e67818b253eca0097f04"
```

- 仅修正 `reportCommit` 字段。
- 未改写 `evidence/phase-3.4-run.raw.json` 原始执行日志。
- 未改变 Phase 3.4 的 `MAIN_ERROR` 失败事实、执行次数、输入次数或其他字段。
- 未修改 Phase 3.4 报告正文。

## 7. 是否修改其他生产代码

**否。** 本阶段生产代码仅修改 `button.js` 的两行 `require` 路径字符串。`main.js`、`image.js`、`input.js`、`ocr.js`、`app.js`、`auto.js` 均未修改。

## 8. 是否执行设备测试

**否。** 本阶段严格遵守任务书禁令：

- 未运行 `main.js`；
- 未运行任何 Rhino 设备脚本；
- 未连接或操作模拟器；
- 未执行任何 ADB 命令；
- 未启动或停止游戏；
- 未执行任何屏幕点击、滑动、按键；
- 未安装、卸载或更新插件；
- 未修改 OCR、游戏启动、等待时间或 Helper 数据；
- 未通过其他模块路径写法进行设备试错；
- 设备操作次数：**0 次**。

## 9. 尚未解决的问题与风险

1. **Rhino 设备运行时加载仍未经本阶段验证**：显式相对路径是否能在 Bot.js Rhino 设备环境中消除 `Module "image.js" not found.`，需要 ChatGPT 审核并批准后续独立模块加载验证后才能确认。
2. **Phase 3.4 黑屏风险仍未解决或排除**：上一阶段执行期间持续黑屏，未看到登录页或「进入游戏」按钮；本阶段未做任何设备操作，因此未验证该现象。
3. **模块错误的确切内部原因尚未定因**：原始日志没有完整堆栈；本阶段仅按官方文档的相对路径建议做最小静态修正。
4. 本阶段仅通过 Node mock 离线测试，不能替代 Bot.js Rhino 设备运行时验证，也不能预先认定完整业务链已可运行。

## 10. 阶段交付文件

| 文件 | 状态 | 说明 |
|---|---|---|
| `button.js` | 修改 | 仅两个本地 `require` 改为 `./image.js`、`./input.js` |
| `tests/phase-3.4.1-offline-test.js` | 新增 | 13 PASS / 0 FAIL 的本机 Node 离线测试 |
| `reports/phase-3.4.1-module-resolution.md` | 新增 | 本报告，随后单独提交 |
| `evidence/phase-3.4-result.json` | 修改 | 仅修正 `reportCommit` 为 `c7c7479f26b56a3dbe03e67818b253eca0097f04` |
