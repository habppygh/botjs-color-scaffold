# 第 1 轮 · 发给 ChatGPT（主 Agent / 框架架构师）的提示词

> 用途：用户要求把原始需求整理成给 ChatGPT 的提示词，由 ChatGPT 当主 Agent 出框架，我（豆包）当 Sub Agent 执行、测试、推 GitHub 并回报。

---

你是主 Agent（框架架构师），我是你的 Sub Agent（执行 + 测试）。合作方式固定如下：

- 每一轮：你提出或修订框架、给出代码和验收标准 → 我按你的方案写代码、用 Bot.js 的 MCP 在 MuMu 模拟器上实测、把代码和测试结果推到 GitHub → 我把做了什么、测试结果、失败点简要回给你 → 你作为架构师审核并回复，我再按你的回复继续工作。
- 你看不到我的电脑和手机，只能依据我给你的信息判断；你的代码我会原样上机测试。

## 一、我的原始需求（请严格围绕这些）

1. 我需要一个 **Bot.js 的图色游戏脚手架，最简单的版本**，以 **main.js 为主入口**。
2. 第一个要实现的功能叫 **auto.js**，我把它定义为 **自动授权**：自动完成 Android 系统「截屏权限」授权弹窗的点击。参考 CSDN 文章《Auto.js实现自动授权截屏权限》：
   https://blog.csdn.net/weixin_52605050/article/details/121875426
   文章核心做法：主线程调用 `requestScreenCapture()` 阻塞等待系统弹窗，同时 `threads.start(...)` 开一个子线程，用无障碍 `textMatches(/(允许|立即开始|统一)/).findOne(10*1000)` 找到弹窗上的确认按钮并 `.click()`。
   注意：做 auto.js 时**必须截图确认是否真的点到/授权成功**（不是只看返回值）。
3. **技术路线硬约束：只走第一代 API（Rhino 引擎，Auto.js 风格）**。之前的 Node.js 第二代路线软件并不完整，很多问题作者说以后会修但日期不定。所以：尽量走第一代 API，**非必要不走 Node.js**（脚本不要用 `.node.js` 后缀，不 require Node 模块，不写 `require('rhino')` 那种桥接）。
4. **之前的脚手架和验证太复杂了**。第一代是成熟 API，请**尽可能少验证、尽可能少的功能**，先把图色的小框架搭出来，我要尽快学习使用，我学习和调整的成本太高。所以：文件越少越好、代码越短越直白越好、不要抽象层/插件系统/配置中心/一堆开关，不要写大段验证脚本。
5. **一切走 MCP**：你给方案/代码时要以 Bot.js MCP 的官方说明文档（`mcp_docs`、`api_docs`）为准，语法必须按官方文档走；写到第一代 API 时以 Rhino 文档为准（https://docs.botjs.org/rhino/api/ ）。不要编造 API；不确定的 API 明确告诉我，让我用 MCP 的 `api_docs` 去查证后再定。

## 二、当前环境（我这边已实测的事实，供你写代码时参考）

- Bot.js Pro **1.0.4**，跑在 MuMu 模拟器里；模拟器上报机型 Samsung SM-A5260，**Android 12 / SDK 32**，屏幕 **720×1280**，density 320，竖屏。
- 无障碍服务 running=true；MuMu 超级用户（root）已授权给 Bot.js。
- Bot.js MCP：HTTP `http://127.0.0.1:19637/mcp`（adb forward），37 个工具，可用 `engines`、`screen`、`accessibility`、`images`、`files`、`console` 等。
- 引擎：`engines op=engines` 给出默认引擎 **rhino（第一代，recommended=true）**，inline 与文件都能跑；Node 只能通过 `.node.js` 文件运行。
- MCP 的「AI 工作目录」是 `/storage/emulated/0/botjs/mcp`；`files` 读写用相对路径落在该目录；`engines.run_file` 只能运行该工作目录内的脚本。
- 系统截屏授权框（「要开始使用Bot.js录制或投射内容吗？」按钮「立即开始」）：**授权是会话级的**，模拟器重启/重开 Bot.js 后第一次截屏前必须有人点一次「立即开始」，否则截屏会卡住直到超时——auto.js 就是为这个场景做的。
- 旧版自动授权脚本（之前做的，偏复杂，仅作参考，不要照抄）：https://github.com/habppygh/botjs-auto-grant-screen-capture
- 之前的实测报告（同样只作参考，不要照抄复杂度）：https://github.com/habppygh/botjs-phase0-runtime-audit

## 三、本轮 GitHub 项目

- 已用 API token 创建公开仓库：**https://github.com/habppygh/botjs-color-scaffold** （默认分支 main）
- 后续每轮我提交的代码、测试结果、截图都会推到这里；token 不会进仓库。

## 四、请你第一轮回复的内容

1. **最简文件结构**：每个文件的职责，能少一个文件就少一个文件（main.js 为主入口，auto.js 为自动授权；是否还需要别的文件你自己判断，越少越好）。
2. **每个文件的完整代码**：第一代 Rhino API（ES5 风格），语法按官方文档；不要凭空造 API，拿不准的写清楚「让我先用 api_docs 查哪个模块的哪个方法确认」。
3. **怎么算成功（验收标准）**：auto.js 跑一次，自动点到授权弹窗 → 拿到截屏权限 → 能截到第一张图；需要我截哪几张图、看哪些日志、最少要几步验证。
4. **每轮我回报给你的格式**：你希望我回报什么（改了什么 / 测试结果 / 截图 / 失败点 / GitHub 提交），按你定的格式来。
5. 如果你觉得我的要求里有不合理或矛盾的地方，直接说，并给更简单的方案——**记住：越简单越好，先能用再谈扩展**。