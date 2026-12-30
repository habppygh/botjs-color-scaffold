# Phase 1.2 · 多点找色封装与离线实测报告

- 阶段：Phase 1.2
- 结果：**PASS**
- 时间：2026-12-30
- 环境：MuMu 模拟器（Bot.js Pro 1.0.4，engine=rhino）；本阶段只离线读取设备上已有 PNG，不申请截图权限、不启动游戏、不点击。

## 1. image.js 和 main.js 的文件大小和 MD5

| 文件 | 说明 | 大小 / MD5（本地=设备） |
|---|---|---|
| `image.js` | 新增多点找色封装：`module.exports = function(img, firstColor, colors, options)` 内调用官方 `images.findMultiColors(img, firstColor, colors, options)`，找到打日志并原样返回 Point，找不到打日志返回 null | 432 B / `EA84FFB87A11799777DE0B15CF700F84`（设备 `ea84ffb87a11799777de0b15cf700f84`） |
| `main.js` | 替换为 Phase 1.2 离线测试：`images.read` 读取截图 → 尺寸校验 → 正向 `findMultiColors` → 反向 `findMultiColors` → `img.recycle()` → 总结 | 2353 B / `724A0C1DA903FC7C0C1E02529BF8A655`（设备 `724a0c1da903fc7c0c1e02529bf8a655`） |

- ES5 `var` 写法；未自行实现颜色搜索算法；未改官方参数含义；未转换 Point 类型；找到返回 Point，找不到返回 null；未使用 findImage/OCR/其他识别。

## 2. app.js、auto.js、input.js 未修改的证明

| 文件 | MD5（设备 md5sum） | 与上一阶段对比 |
|---|---|---|
| `app.js` | `c9244484865d70de2df3bff1d6b57be9` | 未变（与 Phase 1.0 一致） |
| `auto.js` | `fcc53c761355a13e159bf834509dcfac` | 未变 |
| `input.js` | `e4c56bc213275d6f068b2726f1436794` | 未变（与 Phase 1.1 一致） |

- 未创建额外工具脚本，未引入 Node.js。

## 3. 测试图片路径、大小、分辨率和 MD5

- 设备路径：`/storage/emulated/0/botjs/mcp/phase-1.1-before-click.png`（脚本用 `engines.myEngine().cwd() + "/phase-1.1-before-click.png"`）
- 设备 `ls -l`：1085233 字节，2026-12-30 10:45（Phase 1.1 点击前截图，文件在设备上未被改动）
- 本地仓库 `evidence/phase-1.1-before-click.png`：1085233 B，720×1280 PNG，MD5 `0A7C5BD52998D67A66244887B062F215`
- 脚本读取结果：`images.read(path)` 非 null；`img.getWidth()=720`，`img.getHeight()=1280`，尺寸校验通过。

## 4. 正向测试的完整参数及返回是否为 null

- 调用：`findMultiColors(img, firstColor, colors, options)`（`image.js` → `images.findMultiColors`）
- 参数：
  - `firstColor = 0x55B435`
  - `colors = [[1, 0, 0x55B435], [0, 1, 0x55B435], [-1, 0, 0x55B435], [0, -1, 0x55B435]]`
  - `options = { threshold: 0 }`
- 返回：`Point(262, 924)`，**非 null**（`正向测试返回是否为 null: false`）
- 日志：
  ```
  [IMAGE] 多点找色开始
  [IMAGE] 找到坐标: (262, 924)
  [MAIN] 正向测试返回坐标: (262, 924)
  [MAIN] 正向测试返回是否为 null: false
  ```
- 说明：返回坐标 (262, 924) 是 API 在整张图中找到的符合该 5 点纯色组合的位置（在绿色按钮区域内；任务书不要求必须等于 (270,935)）。

## 5. 反向测试的完整参数及返回是否为 null

- 调用：`findMultiColors(img, negativeFirstColor, negativeColors, negativeOptions)`
- 参数：
  - `negativeFirstColor = 0xFF00FF`
  - `negativeColors = [[1, 0, 0xFF00FF]]`
  - `negativeOptions = { threshold: 0 }`
- 返回：`null`（`反向测试返回是否为 null: true`）
- 日志：
  ```
  [IMAGE] 多点找色开始
  [IMAGE] 未找到，返回 null
  [MAIN] 反向测试返回是否为 null: true
  ```
- 未因反向失败而调整 threshold 或更换颜色重试。

## 6. threshold 实际设置值

- 正向：`0`；反向：`0`（`options = { threshold: 0 }`，均按任务书原值传入官方 API）。

## 7. 图片是否正常释放

- **是**。测试结束前调用 `img.recycle()`，日志 `[MAIN] 已调用 img.recycle()`；脚本正常结束，无异常。
- 说明：此处 `img` 由 `images.read()` 从本地文件读取，属于「必须手动 recycle」的图片；本阶段未调用 `captureScreen()`，不存在对截图对象误回收。

## 8. MCP 执行 ID、引擎、耗时、状态和异常信息

- 调用：`engines` → `op=run_file, path=main.js, timeoutMs=60000`（仅 1 次）。
- 结果：`executionId=7`，`name=main.js`，`engine=rhino`，`status=finished`，`waited=true`，`durationMs=980`，`consoleCount=19`，`consoleTruncated=false`，无 `exception`。
- 原始记录：`evidence/phase-1.2-engines-run.raw.json`。

## 9. 完整关键日志

```
开始运行[/storage/emulated/0/botjs/mcp/main.js]
================================
Bot.js Color Scaffold
Phase 1.2 - Multi-Color Detection Test
================================
[MAIN] 测试图片: /storage/emulated/0/botjs/mcp/phase-1.1-before-click.png
[MAIN] 图片尺寸: 720x1280
[MAIN] 正向测试: firstColor=0x55B435, colors=[[1,0,#55B435],[0,1,#55B435],[-1,0,#55B435],[0,-1,#55B435]], threshold=0
[IMAGE] 多点找色开始
[IMAGE] 找到坐标: (262, 924)
[MAIN] 正向测试返回坐标: (262, 924)
[MAIN] 正向测试返回是否为 null: false
[MAIN] 反向测试: firstColor=0xFF00FF, colors=[[1,0,#FF00FF]], threshold=0
[IMAGE] 多点找色开始
[IMAGE] 未找到，返回 null
[MAIN] 反向测试返回是否为 null: true
[MAIN] 已调用 img.recycle()
[MAIN] PHASE 1.2 MULTI-COLOR TEST SUCCESS
================================
```

## 10. 是否严格只运行一次

- **是**。仅 1 次 `engines.run_file path=main.js`；离线读取已有 PNG，未重新申请截图权限，未点击任何控件（未用 click/press/longClick），未用 Shell/ADB 输入/RootAutomator，未重新启动或重置游戏，未改分辨率/DPI，未改 app.js/auto.js/input.js，未执行 `images.findImage()`，未二次运行或失败后换参重试，未打包 ZIP。

## 11. 验收表

| 项目 | PASS 标准 | 实测 | 判定 |
|---|---|---|---|
| 图片读取 | 成功读取原始 Phase 1.1 截图 | `images.read` 非 null | PASS |
| 图片尺寸 | 720×1280 | 720×1280 | PASS |
| 正向多点找色 | 返回非 null | 返回 Point(262, 924) | PASS |
| 反向多点找色 | 返回 null | null | PASS |
| 图片释放 | 正常执行 recycle() | 已调用 `img.recycle()`，无异常 | PASS |
| API | 使用官方 images.findMultiColors | image.js 直接调用 `images.findMultiColors` | PASS |
| 执行纪律 | 仅运行一次，无真实输入 | 仅 1 次、纯离线、无输入 | PASS |
| GitHub | 代码、报告、raw 日志完整 | 见提交 | PASS |

- 自我裁定：**PASS**