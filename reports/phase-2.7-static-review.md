# Phase 2.7 静态审核报告：README 文档与设备验证状态同步

- 阶段：Phase 2.7 · README 文档与设备验证状态同步
- 状态：仅文档修改完成，未修改任何 JS 文件，未执行设备操作
- README 修改提交：`404dc24f0643ac36b90568719474e20262826f9d`
- 基线：Phase 2.6.1 最终提交 `abf532141c5ae9ac0a89f8983c4bfa467b7f2bbe`
- 本报告随后单独提交

## 1. 修改文件范围

本阶段只修改/新增以下两个文件：

| 文件 | 改动 |
|---|---|
| `README.md` | 同步已通过设备验证的能力状态与使用说明 |
| `reports/phase-2.7-static-review.md` | 本报告 |

未修改任何 JS 文件（`image.js`、`main.js`、`auto.js`、`app.js`、`input.js` 及所有测试脚本均未修改）；未新增功能；未执行设备测试。

## 2. README 修改内容

### 2.1 第一节：现在能做什么

- 将 `findByName` 标注为「Phase 2.6.1 已通过设备实测」。
- 将 `detectsByName` 从「Phase 2.5 静态实现」改为「已通过 Phase 2.5.2 设备实测」。
- 保留原有能力列表结构，未扩大能力声明。

### 2.2 第七节开头

原文中的过时描述：

```text
Phase 2.5 新增的命名模板定点比色 detectsByName 目前只完成静态实现与本地 Node.js vm 桩测试，待设备验证。
```

已修正为真实状态：

- `detectsByName` 已在 Phase 2.5.2 通过 Rhino 设备实测。
- 补充 Phase 2.6.1 已验证 `findByName` 命名模板搜索可在第一代 Rhino 中返回有效坐标。

### 2.3 第七节 7.2：findByName

保留原有使用示例，补充设备验证说明：

- Phase 2.6.1 已在 Bot.js Pro 1.0.4 第一代 Rhino 实测通过（17 项通过 / 0 失败）。
- 实测使用既有历史截图 `phase-1.1-before-click.png`，返回有效 `Point`。
- 本次实际返回 `(262, 924)`，明确注明只是这张历史截图的结果，不是固定坐标。
- 保留说明：返回原生 `Point` 或 `null`，不自动点击；模板名不存在会抛出错误。

### 2.4 第七节 7.9：detectsByName

补充说明：

- Phase 2.5.2 已在 Bot.js Pro 1.0.4 第一代 Rhino 实测通过（11 项通过 / 0 失败）。
- 返回原生 `boolean`。
- 与 `findByName` 的区别：`detectsByName` 需要调用方提供坐标，只判断该位置是否匹配；`findByName` 在模板的 `region` 内搜索匹配位置，返回 `Point` 或 `null`。

原有示例和「这是定点比色不是搜索、坐标由调用方提供、颜色点/基准色/`threshold` 来自模板、不执行点击操作」说明保留。

### 2.5 第十节：目前验证过的环境

更新设备验证能力列表：

- 定点多点比色封装 `detectsMultiColors`：Phase 2.4.1 设备验证通过，16 项通过 / 0 失败。
- 命名模板定点比色 `detectsByName`：Phase 2.5.2 Rhino 设备实测通过，11 项通过 / 0 失败（返回原生 `boolean`）。
- 命名模板搜索 `findByName`：Phase 2.6.1 Rhino 设备实测通过，17 项通过 / 0 失败（使用历史 PNG 返回有效 `Point`）。

已删除原有的过时描述：「Phase 2.5 命名模板定点比色 detectsByName 已完成静态实现与本地 Node.js vm 桩测试，尚待设备验证」。

## 3. 文档准确性检查

| 检查项 | 结果 |
|---|---|
| README 中不再出现过时的「detectsByName 待设备验证」描述 | 已检查，无匹配 |
| README 中不再出现「静态实现 / 尚待设备验证 / 只完成静态」等过时状态 | 已检查，无匹配 |
| Phase 2.5.2 阶段编号、接口名称及结果准确 | 通过（`detectsByName`，11 PASS / 0 FAIL） |
| Phase 2.6.1 阶段编号、接口名称及结果准确 | 通过（`findByName`，17 PASS / 0 FAIL） |
| `findByName` 与 `detectsByName` 功能区别描述正确 | 通过（前者在模板 `region` 内搜索返回 Point/null；后者由调用方提供坐标、返回 boolean） |
| 示例代码与当前 `image.js` 导出接口一致 | 通过（`findByName`、`detectsByName` 均为当前 `image.js` 导出接口） |
| 未声称支持多结果搜索 | 已确认，README 无此声明 |
| 未声称支持多分辨率适配 | 已确认，README 仍写明按 720×1280 验证 |
| 未声称支持自动 OCR | 已确认，README 无此声明 |
| 未扩大 Bot.js Rhino API 兼容性结论 | 已确认，仅记录已实测能力 |
| 未把 `(262,924)` 描述为固定坐标 | 已确认，7.2 明确注明只是本次历史截图结果 |
| 未把静态审核或 Node.js vm 桩测试写成真实设备验证 | 已确认，第十节只列设备验证结果，未写静态/桩测试为设备验证 |
| 保持 README 现有结构和简洁风格，未重写整份文档 | 通过，仅做局部增补与状态修正 |

## 4. 静态检查结果

| 检查项 | 结果 |
|---|---|
| README 检索过时关键词（待设备、静态实现、静态准备、Node.js vm、尚待、只完成静态） | 无匹配 |
| README 中 Phase 2.5.2 / Phase 2.6.1 表述准确 | 通过 |
| 修改文件差异仅包含 `README.md` | 通过（提交 `404dc24` 仅修改 README.md，9 行新增 / 4 行删除） |
| 不修改任何 JS 文件 | 已确认 |
| 不新增不必要文件 | 已确认（除本报告外无新增文件） |

README 修改提交的差异摘要：

```text
README.md | 13 +++++++++----
1 file changed, 9 insertions(+), 4 deletions(-)
```

## 5. 文件 MD5 与 GitHub 提交

| 文件 | MD5 |
|---|---|
| `README.md`（修改后） | `F5461FD3A5299A3C73329B80480920FE` |

- README 修改提交：`404dc24f0643ac36b90568719474e20262826f9d`
- 本报告随后单独提交
- 最终 main HEAD SHA 在交付消息中给出，并以 GitHub main 为准

## 6. 禁止操作确认

- 未运行设备脚本：是
- 未写入设备：是
- 未启动游戏：是
- 未申请截图权限：是
- 未重新截图：是
- 未点击：是
- 未执行 ADB / Root：是
- 未修改 `image.js` 或其他 JS 文件：是
- 未新增功能：是
