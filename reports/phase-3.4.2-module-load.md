# Phase 3.4.2：Rhino 设备模块加载独立验证报告

## 1. 执行结论

**最终结果：BLOCKED（未执行探测脚本）。**

阻断原因：执行前只读预检发现旧的 `tests/ocr-diag.js` 仍处于 `running`（`executionId=4`）。按 ChatGPT 追加授权仅调用了一次 `MCP engines op=stop executionId=4`，虽然返回 `stopped: true`，但随后立即和等待 3 秒后两次 `engines op=list` 均仍显示该执行 `state=running`。按照 ChatGPT 明确的停止条件，本阶段立即停止，未继续同步 `button.js`，未部署探测脚本，也未调用 `engines.run_file`。

- 探测 `run_file` 执行次数：**0 次**
- 真实屏幕输入次数：**0 次**
- 设备文件同步次数：**0 次**（未同步 `button.js`，未修改 `image.js`、`input.js` 或其他设备文件）
- 探测脚本实际执行路径：**无（未执行）**
- `buttonTools.find` / `buttonTools.click` 类型：**未到达，未取得**
- 最终状态：`BLOCKED`（不是 PASS）

## 2. 基线与提交信息

- 基线 HEAD：`1fd3c289cd2ab3ff9dfd7299ede7b89e593f589d`（Phase 3.4.1 报告提交）
- Phase 3.4.1 代码提交：`d8bfab6e9b19dd0f17c4908de0eb163df3993212`
- 本阶段探测脚本/证据提交 SHA：`4909ebbe6a4edbf30858b3163186227ea89e4544`（short `4909ebb`）
- Compare（基线 → 本阶段证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/1fd3c289cd2ab3ff9dfd7299ede7b89e593f589d..4909ebbe6a4edbf30858b3163186227ea89e4544`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 执行文件实际路径与 run_file 相对路径规则确认

### 3.1 MCP 官方文档查询

- 通过 MCP `mcp_docs op=tool tool=engines`、`mcp_docs op=workflow`、`mcp_docs op=search` 等查询：MCP 工具手册说明了 `engines.run_file` 的参数 `path` 和“脚本文件在 Bot.js 脚本引擎中执行”，但没有在 MCP 工具手册中进一步写明 `path` 相对路径的解析细节。
- 通过 MCP `api_docs op=url engine=rhino module=engines` 取得的官方 Rhino API 文档页面为：
  `https://docs.botjs.org/rhino/api/engines.html`
- 该官方 `engines - 脚本引擎` 文档明确说明：
  - `engines.myEngine().cwd()` 获取脚本所在目录；
  - 对于脚本文件而言，`ScriptEngine.cwd()` 返回“这个脚本所在的文件夹”；
  - `config.path` 指定的路径用于 `require` 时寻找模块文件；
  - 示例中同目录脚本使用 `./receiver.js`。

### 3.2 本阶段选择的方案

为确保从 MCP 根目录加载 `button.js` 且不依赖 `tests` 子目录的相对路径解析，本阶段选用最简单方案：

- 探测脚本内容保存于仓库：`tests/phase-3.4.2-module-load.js`；
- 计划部署到设备 MCP 根目录：`/storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js`；
- 脚本中使用 `let buttonTools = require("./button.js");`，因为脚本位于 MCP 根目录，`cwd()` 为 MCP 根目录，`./button.js` 直接指向同目录的 `/storage/emulated/0/botjs/mcp/button.js`。

### 3.3 实际执行路径

**无。** 因旧脚本停止条件未满足，本阶段在部署和执行探测脚本之前已判定 BLOCKED；探测脚本没有部署到设备，也没有通过 `engines.run_file` 执行。

## 4. 设备与宿主预检

| 项目 | 实际值 |
|---|---|
| ADB 序列号 | `127.0.0.1:16384` |
| 连接状态 | `device` |
| Android 版本 / SDK | `12` / `32` |
| 分辨率 / 密度 | `720×1280` / `320` |
| 设备型号 | `SM-A5260` |
| Bot.js 包 | `org.botjs.app` |
| Bot.js versionName / versionCode | `1.0.5` / `10005` |
| 引擎 | 第一代 Rhino（沿用已核准 MCP 配置；本阶段未实际运行脚本） |
| MCP 工作目录 | `/storage/emulated/0/botjs/mcp`（存在） |
| 旧脚本执行 | `executionId=4`，`/storage/emulated/0/botjs/mcp/tests/ocr-diag.js`，`state=running` |

### 4.1 三个模块 MD5 核对

| 文件 | 设备 MD5 | GitHub 基线 MD5 | 结果 |
|---|---|---|---|
| `button.js` | `9653aade4b774dee636a9e4563495935` | `689cc55456fa35b8da9ff54f31defff8` | **不一致（设备仍为旧版）** |
| `image.js` | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | `aae74d0e8fbebd6b88cb7132fb2ef7ee` | 一致 |
| `input.js` | `4277d8065fc64ca1f6d142d604cb6908` | `4277d8065fc64ca1f6d142d604cb6908` | 一致 |

设备 `button.js` 为 Phase 3.1/3.4 旧版本；按授权原本应只同步 GitHub 基线提交 `d8bfab6e...` 中的完整 `button.js`，但在同步之前，旧脚本停止条件已失败并触发立即停止，因此**没有执行同步**，设备文件保持原状。

### 4.2 旧脚本清理与停止条件

| 步骤 | MCP 响应 |
|---|---|
| 停止前 `engines op=list` | `{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}` |
| `engines op=stop`，`executionId=4` | `{"executionId":4,"stopped":true}` |
| 停止后立即 `engines op=list` | 仍为 `count=1`，`executionId=4`，`state=running` |
| 等待 3 秒后再次 `engines op=list` | 仍为 `count=1`，`executionId=4`，`state=running` |

- 仅尝试停止 `executionId=4`，没有停止其他执行。
- ChatGPT 追加授权中的停止条件为：`executionId=4` 停止失败，或停止后仍有脚本处于 `running`，立即停止本阶段，判定 BLOCKED。
- 实际结果满足“停止后仍有脚本处于 `running`”，因此立即停止本阶段，没有继续探测、同步或重试。

## 5. Rhino 执行结果和完整日志

**未执行，因此没有 Rhino 探测脚本执行日志、没有 `run_file` 返回、没有 `find` / `click` 类型结果、没有 `MODULE_LOAD_SUCCESS` 日志。**

本阶段唯一 MCP 写操作是经追加授权的 `engines op=stop executionId=4`；其余为只读查询（`engines op=list`、`mcp_docs`、`api_docs`）和 ADB 只读预检。探测脚本执行次数 0。完整可用原始记录见 `evidence/phase-3.4.2-module-load.raw.json`，结构化结果见 `evidence/phase-3.4.2-result.json`。

## 6. 是否发生任何屏幕输入

**否，真实屏幕输入次数：0。**

未运行 `main.js`，未运行游戏或启动游戏进程，未调用 `auto.js`，未调用 `captureScreen()` / `requestScreenCapture()`，未调用 `click()` / `press()` / `swipe()` 或任何输入 API，未使用 ADB `tap` / `swipe` / `keyevent`，未修改生产代码、Helper、threshold 或 OCR 参数；未安装/卸载/更新插件。除 MCP 停止旧脚本尝试外，未对设备做任何文件修改或执行操作。

## 7. 交付文件

| 文件 | 状态 | 说明 |
|---|---|---|
| `tests/phase-3.4.2-module-load.js` | 新增 | 未部署、未执行的探测脚本（为 MCP 根目录执行准备的 `require("./button.js")` 版本） |
| `evidence/phase-3.4.2-module-load.raw.json` | 新增 | 预检、停止旧脚本与复查列表的原始响应记录；`runFileResponse` 为 `null` |
| `evidence/phase-3.4.2-result.json` | 新增 | 结构化 BLOCKED 结果、MD5、设备预检与动作清单 |
| `reports/phase-3.4.2-module-load.md` | 新增 | 本报告，随后单独提交 |

## 8. 尚未解决的问题与建议下一步

1. **`executionId=4` 的旧 `ocr-diag.js` 仍处于 `running` 状态**：`engines op=stop` 返回 `stopped: true`，但 `engines op=list` 持续显示 running。需要 ChatGPT 决定后续恢复方案（例如是否允许强制重启 Bot.js 宿主/模拟器或其他受控清理）；本阶段未擅自采取进一步设备操作。
2. **设备 `button.js` 仍是旧 MD5**，尚未同步到 Phase 3.4.1 代码提交版本；需获得后续授权后，仅同步该文件并复核 MD5。
3. **Bot.js Rhino 模块加载验证尚未执行**：原始 `Module "image.js" not found.` 问题是否由显式相对路径修复，仍未经设备运行时确认。
4. **Phase 3.4 黑屏风险仍未排除**，本阶段未做任何截图或设备界面观察。
