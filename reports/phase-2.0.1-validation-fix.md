# Phase 2.0.1 · 多点找色引擎 V1 参数校验补强

- 完成日期：2027-01-01
- 环境基线：Bot.js Pro 1.0.4 / 第一代 Rhino 1.7.14，固定分辨率 720×1280
- 仓库：`habppygh/botjs-color-scaffold`，分支 `main`
- 实现提交 SHA：`be63685068096dbeb238bf2719085297417f88e7`
- 报告说明：上述 SHA 为「image.js + 测试脚本」提交；本报告随后单独提交到 `main`。

## 1. 修复原因

Phase 2.0 审核指出：`image.js` 的 `validateColorPoints()` 原先只用 `Math.floor(item[0]) !== item[0]` 判断偏移坐标是否为整数；但 JavaScript 中 `Math.floor(Infinity) === Infinity`、`Math.floor(-Infinity) === -Infinity`，因此 `dx` / `dy` 为 `Infinity` 或 `-Infinity` 时会通过校验，属于参数校验边界漏洞。

## 2. 修改位置

仅修改 `image.js` 的 `validateColorPoints()` 中 dx/dy 校验：

- dx：`typeof item[0] !== "number" || !isFinite(item[0]) || Math.floor(item[0]) !== item[0]`
  - 报错：`[IMAGE] 第 N 个偏移点的 dx 必须是有限整数`
- dy：`typeof item[1] !== "number" || !isFinite(item[1]) || Math.floor(item[1]) !== item[1]`
  - 报错：`[IMAGE] 第 N 个偏移点的 dy 必须是有限整数`
- 负数偏移（如 `-1`）仍正常通过；合法偏移坐标行为不变；未改导出接口，未增加功能，未重构其他代码。
- README 未修改（按任务书要求）。

## 3. 新增测试及结果

在 `tests/phase-2.0-color-engine.js` 参数检查部分新增 8 项测试，并在本机用本地 Node 逻辑自检验证（非设备执行）：

| 测试输入 | 预期结果 | 本地逻辑自检实际结果 |
|---|---|---|
| `dx = Infinity` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dx 必须是有限整数` |
| `dx = -Infinity` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dx 必须是有限整数` |
| `dy = Infinity` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dy 必须是有限整数` |
| `dy = -Infinity` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dy 必须是有限整数` |
| `dx = 1.5` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dx 必须是有限整数` |
| `dy = 1.5` | 抛出错误 | PASS：`[IMAGE] 第 1 个偏移点的 dy 必须是有限整数` |
| `dx = -1` | 正常通过参数校验 | PASS：格式 1 解析得到 `[[-1,0,"#55b435"]]` |
| `dy = -1` | 正常通过参数校验 | PASS：格式 1 解析得到 `[[0,-1,"#55b435"]]` |

说明：
- `Infinity` / `-Infinity` / `1.5` 这 6 项直接调用 `imageTools.findMultiColors(...)`，在参数校验阶段就抛出错误，不会进入真实图像识别 API。
- `dx = -1` / `dy = -1` 通过 `imageTools.parseHelperFormat(...)` 的格式 1 解析验证（解析过程复用 `validateColorPoints()`），不触发真实图像识别 API；测试脚本同时用 `passes()` 包装，确保校验通过且结果偏移值等于 `-1`。
- 测试脚本中新增 `passes(fn)` 小辅助函数，用于断言「不抛错且结果符合预期」。

## 4. 静态检查结果

1. 语法检查：
   - `node --check image.js`：通过
   - `node --check tests/phase-2.0-color-engine.js`：通过
2. 禁用语法扫描（区分大小写，检查 `image.js` 与测试脚本）：
   - `\bvar\b`：0 处
   - `\bconst\b`：0 处
   - `\beval\s*\(`：0 处
   - `\bFunction\s*\(`：0 处
   - `=>`：0 处
   - 模板字符串反引号：0 处
   - `\bclass\b`：0 处
3. 导出接口：仍为 `findMultiColors`、`findImage`、`findByName`、`parseHelperFormat`，未改变。
4. 修改范围：本阶段只修改 `image.js`、`tests/phase-2.0-color-engine.js`，并新增本报告；`main.js`、`auto.js`、`app.js`、`input.js`、第 2.0 节 README 未改。
5. 文件 MD5：

| 文件 | MD5 |
|---|---|
| `image.js` | `9B568D7540E0135725671604B9465E10` |
| `tests/phase-2.0-color-engine.js` | `102FAD18B1DF494B43CDCA472AE342C6` |

## 5. 未执行设备脚本声明

- 本阶段**没有执行设备脚本**。
- 未申请截图授权、未启动游戏、未做设备截图、未点击游戏控件、未执行 ADB 输入或 Root 操作、未修改模拟器设置。
- 以上测试结果均为本地静态检查与本地 Node 逻辑自检，不代表 Rhino 设备实测结果。

## 6. GitHub Commit SHA

- 实现提交（`image.js`、`tests/phase-2.0-color-engine.js`）：`be63685068096dbeb238bf2719085297417f88e7`
- 提交信息：`Phase 2.0.1: reject non-finite color offsets`
- 本报告随后单独提交到 `main`；最终 `main` 最新 HEAD 以 GitHub 仓库为准。
