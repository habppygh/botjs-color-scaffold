# Phase 3.4.20 — 历史 Phase 3.1 离线测试契约同步报告

## 结论

**PASS**：四个离线测试套件全部通过，退出码全部为 0；生产代码零修改；历史 Phase 3.1 原有 23 个测试全部保留，未删除、未跳过、未放宽断言；修改范围严格限定在 `tests/phase-3.1-offline-test.js`。

## 基线与范围

- 仓库：`habppygh/botjs-color-scaffold`，分支 `main`
- 基线 HEAD：`49942c0e12b249bf3385998a674871c53173a3dc`（Phase 3.4.19 最终提交，审核 PASS）
- 本阶段性质：本地静态离线测试维护
- 修改文件：仅 `tests/phase-3.1-offline-test.js`
- 新增文件：`evidence/phase-3.4.20-result.json`、`reports/phase-3.4.20-legacy-test-sync.md`
- 生产代码（`image.js`、`button.js`、`ocr.js`、`main.js`、`auto.js`、`input.js`、`app.js`）：零修改
- 其他测试文件（`phase-2.5-named-point-color.js`、`phase-3.3-offline-test.js`、`phase-3.4.1-offline-test.js`）：零修改
- 本阶段未进行设备执行、MCP 调用、ADB 操作、截图、点击、OCR、游戏启动/切换/停止、系统设置修改、Bot.js 重启或 ZIP 打包

## 修改内容

### 1. B01–B13：同步离线模块加载器的相对路径依赖

`createRuntime()` 内的 `localRequire(request)` 现在既接受原有 bare 模块名，也接受当前生产 `button.js` 使用的显式相对路径：

- `image.js` / `./image.js` → `loadModule("image.js")`
- `input.js` / `./input.js` → `loadModule("input.js")`
- `button.js` / `./button.js` → `loadModule("button.js")`
- `ocr.js` / `./ocr.js` → `loadModule("ocr.js")`

未改动任何 B01–B13 测试名称、测试主体或断言；未修改生产 `button.js` 恢复 bare require。B01–B13 的模块加载、Helper 解析、index 解析、点击结果、异常处理等原有意图全部保留。

### 2. O08：按当前 `ocr.js` 原生返回值契约更新

旧测试基于 Phase 3.3 之前的旧 OCR 骨架，断言“返回结构尚未核实，暂不可用”。现按当前 `ocr.js`（Phase 3.3 实测后的真实契约）与 `tests/phase-3.3-offline-test.js` 更新：

- 有效 `img` 调用 `session.detect(fakeImg)` 时，会调用原生 `detect` 一次；
- 模拟原生 `detect` 返回 `undefined`（非数组），当前实现明确抛出 `[OCR] MLKitOCR 返回值不是数组（实际类型: undefined）`；
- 测试断言不伪造 OCR 成功结果、不把返回值伪造成数组，且原生 `detect` 调用次数为 1。

### 3. O09：按当前 `ocr.js` 参数校验与错误包装契约更新

旧测试基于已不存在的 `region` / `keywords` 参数校验。现按当前 `session.detect(img)` 实际实现更新：

- `session.detect(null)` 抛出 `[OCR] img 不能为空`；
- `session.detect(undefined)` 抛出 `[OCR] img 不能为空`；
- 空 `img` 时原生 `detect` 不被调用（调用次数为 0）；
- 有效 `img` 时原生 `detect` 抛异常，当前实现包装为 `[OCR] MLKitOCR 识别失败: ...`，且原生 `detect` 调用次数为 1；
- 未伪造 OCR 返回值数组，未调用真实设备或真实插件。

## 离线测试结果

四个套件均在仓库根目录通过 Node 本地执行，修改后退出码均为 0。

| 套件 | 修改前 | 修改后 | 修改后退出码 |
|---|---:|---:|---:|
| `tests/phase-2.5-named-point-color.js` | 108 PASS / 0 FAIL | 108 PASS / 0 FAIL | 0 |
| `tests/phase-3.1-offline-test.js` | 10 PASS / 13 FAIL | 23 PASS / 0 FAIL | 0 |
| `tests/phase-3.3-offline-test.js` | 25 PASS / 0 FAIL | 25 PASS / 0 FAIL | 0 |
| `tests/phase-3.4.1-offline-test.js` | 13 PASS / 0 FAIL | 13 PASS / 0 FAIL | 0 |
| **合计** | **156 PASS / 13 FAIL** | **169 PASS / 0 FAIL** | 全部 0 |

说明：

- 修改前基线对应 HEAD `49942c0e12b249bf3385998a674871c53173a3dc`；其中 Phase 3.1 套件为既有 10 PASS / 13 FAIL。
- Phase 3.1 测试数量保持 23 个（B01–B13 共 13 个，O01–O10 共 10 个），未删除或整体跳过任何测试。
- 代码风格检查：`tests/phase-3.1-offline-test.js` 含 86 个 `let`、0 个 `const`、0 个 `var`；`node --check` 通过。
- 证据 JSON：`evidence/phase-3.4.20-result.json`，`validationOutcome=PASS`，含修改前后完整输出、git diff、哈希与范围校验。

## 证据提交

- 基线：`49942c0e12b249bf3385998a674871c53173a3dc`
- 证据提交：`bd7cc609d2a5fb48e78104a698da52e19c6f353d`（含 `tests/phase-3.1-offline-test.js` 与 `evidence/phase-3.4.20-result.json`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/49942c0e12b249bf3385998a674871c53173a3dc..bd7cc609d2a5fb48e78104a698da52e19c6f353d`
