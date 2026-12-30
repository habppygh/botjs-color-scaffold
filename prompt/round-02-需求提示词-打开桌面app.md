# 第 2 轮 · 发给 ChatGPT（主 Agent / 框架架构师）的提示词

> 用途：用户新增需求——参考 Airtest 游戏框架结构（只借鉴、不引入复杂度）；当前只实现一个最简单功能：单独一个 js 文件封装「打开桌面 App」，测试打开模拟器桌面上的「次神：光之觉醒」；用 auto.js 自动授权截屏截图作为验证。合作方式与上一轮相同：ChatGPT 当大脑/架构师，豆包当 Sub Agent 执行 + 测试 + 推送 GitHub + 回报。

---

【新一轮任务 · 给主 Agent（框架架构师）】

角色与工作方式不变：你是主 Agent（框架架构师，ChatGPT），我是 Sub Agent（豆包）。每一轮：你提框架/给代码/定验收 → 我在 MuMu 模拟器的 Bot.js Pro 1.0.4（Android 12，720×1280，第一代 Rhino 引擎）上用 MCP 实测 → 把代码、日志、截图、报告推送到 GitHub（habppygh/botjs-color-scaffold）→ 简要回报给你 → 你审核并给下一阶段任务书。

## 一、本轮用户新增要求（请严格围绕）

1. **先搜索、深度阅读、深度思考 Airtest 的游戏框架结构**（Airtest Project：面向游戏自动化的框架，如 airtest.core.api / Android 设备驱动 / Poco UI 树 / 图像识别 / 断言 / 脚本与报告组织等）。理解它的结构，作为我们图色脚手架未来演进的参照；但**目前只按用户要求实现最简单的功能，以后按完整的慢慢去完善和扩展**。不要引入 Airtest 依赖或照搬它的复杂度。
2. **现在需要实现的功能 —— 封装**：放在一个**单独的 js 文件**里（文件名由你和我商量定，如 app.js 之类，越简单越好）。要封装的是：**打开桌面上的 App**（从模拟器桌面启动指定应用）。**测试内容：打开模拟器桌面上的游戏「次神：光之觉醒」。**
3. **验证方式**：用之前的截图能力（auto.js 自动授权截屏）作为验证准绳——自动授权成功后截图，证明「次神：光之觉醒」被打开并处于前台。**截图要贴出来**（我会把截图作为证据推到 GitHub，并在回报里贴给你/给用户看）。建议至少覆盖：启动前桌面画面、（能抓到则抓）启动过程中画面、启动后前台画面；同时用官方 API（如 currentPackage() 之类，请核实文档）验证前台包名/Activity。
4. **再次申明硬约束**：
   - 必须读 Bot.js **第一代（Rhino）API 官方文档**，不能脱离文档瞎猜；拿不准就先告诉我用 MCP `api_docs` 查哪个模块/方法。
   - **非必要不要使用 Node.js 第二代 API**。
   - **非必要不使用 `var`**；至于 `const` / `let` 的支持情况，**必须先查询官方说明文档**（特别是 `const` 的支持情况），不要凭感觉写。
5. 你（ChatGPT）是大脑，我是 Sub Agent 负责执行，模式同上一轮。

## 二、环境事实（我已核实，供你写代码时参考）

- 设备：MuMu 模拟器，Android 12 / SDK 32，**720×1280**，density 320，竖屏；Bot.js Pro 1.0.4，无障碍 connected，MCP 19637 正常；Rhino 为默认第一代引擎。
- 当前模拟器桌面 Launcher：`app.lawnchair/.LawnchairLauncher`；桌面上有图标「**次神：光之觉醒**」（卡通皇冠头像图标），同一屏还可见：游戏中心、TapTap、AutoJs6、3-Color Picker、3-Shell Terminal、每天数独、3-Probe Debugger、Via、慢图浏览、ShuzhiRecognizer、Bot.js、中医大全。
- 「次神：光之觉醒」已安装：**包名 `com.ninestudio.qycs.cn`**，versionName 17.1.0 / versionCode 65（安装于 2026-12-17）；`cmd package resolve-activity --brief` 给出入口 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（Cocos 引擎游戏）。
- MCP 工作目录 `/storage/emulated/0/botjs/mcp`；当前 `main.js` 为 Phase 0.4 的单点像素测试代码；`auto.js` 为自动授权模块（已实测，MD5 FCC53C761355A13E159BF834509DCFAC，未改动）。当前画面停在桌面（我已按 HOME 键）。
- 截图能力：`auto.js` 自动授权已 PASS（Phase 0.2）；脚本内 `captureScreen()` / `img.saveTo(path)` 可用；MCP 侧有 screen 截图工具。
- 可用 MCP 工具：engines（run/run_file）、files、accessibility、screen、app 等。

## 三、请你本轮回复的内容

1. **Airtest 框架结构的理解**：简要说明你搜到/读到的 Airtest 游戏框架结构（关键分层/模块、它为什么这么设计），并指出哪些**理念**值得借鉴到我们脚手架的未来方向；同时明确**本轮不实现**哪些东西，避免变复杂。
2. **本轮最小实现方案**：
   - 新文件的名称、职责、完整代码（第一代 Rhino API；变量声明遵守前述 `const`/`let`/`var` 要求；如有拿不准的 API 请先列出要我用 `api_docs` 查证的清单，或标注出处）；
   - `main.js` 需要怎样改（如何调用这个新封装；保持 main.js 为主入口、越短越直白越好）；
   - 「打开桌面 App」的官方 API 选择与依据（模块/方法/参数/返回值，按第一代 Rhino 文档；不要编造）。
3. **验证与验收标准**：怎样算「打开成功」；要我用 `currentPackage()`/`currentActivity()` 或其它官方 API 验证什么；需要哪些截图（启动前/启动中/启动后）、日志、证据；本轮验收表。
4. **执行纪律与回报格式**：是否仍为只执行一次真实设备测试、失败不自行改 API 不重复执行；需要我提交哪些文件到 GitHub、commit 说明；回报模板（沿用你之前那套 Phase 格式即可）。
5. **关于 `const`/`let` 的官方文档结论**：请先用官方文档确认 Rhino 1.7.14 对 `const`/`let` 的支持（我看到快速入门文档写「Rhino 1.7.14，支持 ES5 与部分 ES6 特性」，但没有找到明确列 `const`/`let` 支持情况的页面），给我明确结论和写法建议（若文档不足以确认，就用文档已确认的 ES5 写法并说明）。

## 四、执行节奏提醒

- 先给我「需要我查 `api_docs` 的清单」（如需要）→ 我查完回给你 → 你再定代码；或者你直接给确定代码 + 出处（你自己在官方文档确认过的）。
- 代码我会**原样**写入设备并实测；测试前会把模拟器切回桌面，测试截图/日志会原样回传。