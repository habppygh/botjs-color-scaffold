# Phase 1.3 · 模板找图封装与离线实测报告

- 阶段：Phase 1.3
- 结果：**PASS**
- 时间：2026-12-30
- 环境：MuMu 模拟器（Bot.js Pro 1.0.4，engine=rhino）；本阶段纯离线读取已有 PNG，未申请截图权限、未重新截图、未启动游戏、未点击。

## 1. image.js、main.js 文件大小和 MD5

| 文件 | 说明 | 大小 / MD5（本地=设备） |
|---|---|---|
| `image.js` | 保留 Phase 1.2 多点找色 `findMultiColors`，新增模板找图 `findImage(img, template, options)`（直接调用官方 `images.findImage`，原样返回 Point/null），导出 `{findMultiColors, findImage}` | 925 B / `C6D4D152717DD692B8CEE0F61BD5A54B`（设备 `c6d4d152717dd692b8cee0f61bd5a54b`） |
| `main.js` | 替换为 Phase 1.3 离线测试：`images.read` → 尺寸校验 → `images.clip(256,889,208,74)` → `saveTo` 模板 → `imageTools.findImage(img, template, {threshold:0.9})` 一次 → `template.recycle()` / `img.recycle()` | 2516 B / `FDFA43A5DF7CBCB57B97A8F0CB75399E`（设备 `fdfa43a5df7cbcb57b97a8f0cb75399e`） |

- ES5 `var`；未自行实现图像匹配；未转换 Point 类型；找到原样返回 Point，找不到返回 null；未创建额外 JS 工具文件、未用 Node.js。

## 2. app.js、auto.js、input.js 未修改的证明

| 文件 | 设备 md5sum | 结论 |
|---|---|---|
| `app.js` | `c9244484865d70de2df3bff1d6b57be9` | 未变（与 Phase 1.0 一致） |
| `auto.js` | `fcc53c761355a13e159bf834509dcfac` | 未变 |
| `input.js` | `e4c56bc213275d6f068b2726f1436794` | 未变（与 Phase 1.1 一致） |

- 多点找色功能保留在 `image.js` 中（`findMultiColors` 函数代码与 Phase 1.2 相同，仅调整了日志文字），导出为对象属性，供后面调用 `imageTools.findMultiColors(...)` / `imageTools.findImage(...)`。

## 3. 原始图片路径、大小、分辨率和 MD5

- 设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`（脚本用 `cwd() + "/phase-1.1-before-click.png"`）
- 大小：1085233 B；分辨率：720×1280 PNG；MD5：`0A7C5BD52998D67A66244887B062F215`
- `images.read` 返回非 null；`img.getWidth()=720`、`img.getHeight()=1280` 校验通过。

## 4. 模板裁剪坐标及宽高

- `images.clip(img, 256, 889, 208, 74)`：左上角 (256, 889)，宽 208，高 74（按任务书固定值，未移动/扩大）。
- 实测返回模板非 null，`template.getWidth()=208`、`template.getHeight()=74`。

## 5. 模板 PNG 大小、分辨率和 MD5

- 设备保存路径：`/storage/emulated/0/botjs/mcp/phase-1.3-login-button-template.png`（`template.saveTo(templatePath)`）
- 本地 `evidence/phase-1.3-login-button-template.png`：12543 B，208×74 PNG，MD5 `0A202D3739902F61BD7CA2372B65355D`
- 画面为绿色「进入游戏」按钮局部（含按钮文字与边缘）。

## 6. images.findImage() 实际参数、threshold 实际值

- 封装调用：`imageTools.findImage(img, template, options)` → 内部 `images.findImage(img, template, options)`（仅调用一次）。
- 实际参数：
  - `img`：`images.read` 读取的 720×1280 原截图
  - `template`：`images.clip(img, 256, 889, 208, 74)` 生成的 208×74 模板
  - `options = { threshold: 0.9 }`
- threshold 实际值：`0.9`（未调整、未重试）。

## 7. 返回是否为 null，以及 Point 坐标

- 返回值：**非 null**，`Point(256, 888)`（`x=256`，`y=888`）。
- 日志：`[IMAGE] 模板找到坐标: (256, 888)` / `[MAIN] 模板匹配返回坐标: (256, 888)` / `模板匹配返回是否为 null: false`。
- 说明：裁剪起点是 (256,889)，API 返回 (256,888)，按任务书不要求等于 (256,889)，以 API 实际行为为准；未为了坐标好看而调参反复匹配。

## 8. template.recycle()、img.recycle() 是否正常执行

- **均正常执行**：日志 `[MAIN] 已调用 template.recycle()`、`[MAIN] 已调用 img.recycle()`；脚本正常结束、无异常。
- 释放顺序：先 `template.recycle()` 再 `img.recycle()`（两者分别为 `images.clip`、`images.read` 创建的需手动回收对象；未对 null 调用）。

## 9. MCP executionId、engine、durationMs、status、exception

- 调用：`engines` → `op=run_file, path=main.js, timeoutMs=60000`（仅 1 次）。
- 结果：`executionId=8`，`name=main.js`，`engine=rhino`，`durationMs=1393`，`status=finished`，`consoleCount=19`，`consoleTruncated=false`，无 `exception`。
- 原始记录：`evidence/phase-1.3-engines-run.raw.json`。

## 10. 完整关键日志

```
开始运行[/storage/emulated/0/botjs/mcp/main.js]
================================
Bot.js Color Scaffold
Phase 1.3 - Template Match Test
================================
[MAIN] 原始截图: /storage/emulated/0/botjs/mcp/phase-1.1-before-click.png
[MAIN] 原始图片尺寸: 720x1280
[MAIN] 模板裁剪区域: x=256, y=889, w=208, h=74
[MAIN] 模板尺寸: 208x74
[MAIN] 模板已保存: /storage/emulated/0/botjs/mcp/phase-1.3-login-button-template.png
[MAIN] 调用 image.findImage(img, template, {threshold:0.9})
[IMAGE] 模板找图开始
[IMAGE] 模板找到坐标: (256, 888)
[MAIN] 模板匹配返回坐标: (256, 888)
[MAIN] 模板匹配返回是否为 null: false
[MAIN] 已调用 template.recycle()
[MAIN] 已调用 img.recycle()
[MAIN] PHASE 1.3 TEMPLATE MATCH TEST SUCCESS
================================
```

## 11. 是否严格只运行一次

- **是**。仅 1 次 `engines.run_file path=main.js`、仅 1 次 `images.findImage` 调用；纯离线读图/裁剪/保存/匹配；未启动游戏；未点击任何控件；未用 click/press/longClick；未用 Shell/ADB 输入/RootAutomator；未重新截图；未改分辨率/DPI；未调整模板区域或 threshold 重试；未执行其他识别算法测试；未改 app.js/auto.js/input.js；未打包 ZIP。

## 12. 验收表

| 项目 | PASS 标准 | 实测 | 判定 |
|---|---|---|---|
| 多点找色功能 | 原功能保留 | `image.js` 保留 `findMultiColors` 并导出 | PASS |
| 原始图片读取 | 成功 | `images.read` 非 null，720×1280 | PASS |
| 模板裁剪 | 208×74 | `images.clip(256,889,208,74)` → 208×74 | PASS |
| 模板保存 | PNG 成功 | 12543 B PNG，208×74，已提交 | PASS |
| 模板匹配 | 返回非 null | Point(256, 888) | PASS |
| threshold | 0.9 | 0.9 | PASS |
| 图片释放 | 两个对象均正常 recycle | `template.recycle()`、`img.recycle()` 均执行，无异常 | PASS |
| 执行纪律 | 一次运行、无真实输入 | 仅 1 次、纯离线、无输入 | PASS |
| GitHub | 代码、模板、报告、raw 完整 | 见本次提交 | PASS |

- 自我裁定：**PASS**