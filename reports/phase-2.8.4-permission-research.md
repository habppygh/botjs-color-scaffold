# Phase 2.8.4 权限机制研究报告：Bot.js 第一代 Rhino 截图权限官方文档核实

## 1. 阶段范围与结论摘要

- 阶段：Phase 2.8.4 · Bot.js 第一代 Rhino 截图权限机制官方文档核实
- 本阶段仅做静态文档研究：**未运行任何设备脚本、未调用 captureScreen()、未申请截图权限、未处理系统权限弹窗、未启动游戏、未执行 ADB/Root、未修改任何业务代码（main.js / auto.js / image.js 均未修改）**。
- 研究方式：
  1. 通过本机 Bot.js MCP `api_docs` 工具查询官方 Rhino 文档索引、引擎信息、模块页面与链接；
  2. 通过官方文档网站 `docs.botjs.org` 的 Rhino 页面正文核实各 API 的原始签名、参数、返回值与说明。
- 说明：MCP `api_docs` 的 `op=url` 只返回页面模块名、标题和官方链接，不返回正文；正文依据为 MCP 返回的同一官方链接页面。MCP 查询原始结果已保存在 `evidence/phase-2.8.4-api-docs-mcp.json`。

**核心结论：**

1. 本次设备报错 `java.lang.SecurityException: No screen capture permission` 的直接原因，是当前脚本引擎没有系统屏幕截图权限。
2. 官方 Rhino 文档确实存在截图权限申请 API：全局函数 `requestScreenCapture` 与 `$images.requestScreenCapture(options)`；并提供了权限状态查询 `$images.getScreenCaptureOptions()` 和释放权限 `$images.stopScreenCapture()`。
3. 官方文档明确说明：第一次调用申请函数会弹出系统截图权限请求；同一脚本引擎已有权限时再次申请会抛出异常；截图权限无法在脚本引擎之间共享。
4. 官方文档把这些 API 归属于 Rhino 文档（`/rhino/api/`），并标注 `requestScreenCapture` 可作为全局函数使用；但文档正文没有标注 API 引入版本，也没有明确写出“Bot.js Pro 1.0.4”。因此“属于第一代 Rhino 官方 API”已证实，“在 Bot.js Pro 1.0.4 实机上可调用成功”不能由文档静态阶段证明，需要后续授权设备验证。
5. 本报告只给研究结论与下一步建议，**未编写或修改任何权限处理代码**。

## 2. MCP api_docs 查询记录

查询工具：`api_docs`（Bot.js MCP，本机 `http://127.0.0.1:19637/mcp`）

| 查询 | 参数 | 结果摘要 |
|---|---|---|
| 引擎信息 | `op=engines, engine=rhino` | 返回 `rhino` 引擎，label `Rhino`，recommended `true`，文档基址 `https://docs.botjs.org/rhino/api/` |
| 权限模块索引 | `op=index, engine=rhino, q=permission` | 命中 1 页：`ui/permission-guide`《权限引导》`https://docs.botjs.org/rhino/api/ui/permission-guide.html` |
| capture 索引 | `op=index, engine=rhino, q=capture` | 命中 0 页（模块索引按模块名/标题匹配，不检索函数名正文） |
| screen 索引 | `op=index, engine=rhino, q=screen` | 命中 0 页 |
| 全量索引 | `op=index, engine=rhino` | 返回 77 个 Rhino 文档页面，包含 `images`、`globals`、`app`、`input` 等 |
| screen 工具映射 | `op=for, engine=rhino, tool=screen` | 映射 2 页：`device`、`images` |
| 指定页面 | `op=url, engine=rhino, module=...` | 分别返回 `globals`、`images`、`auto/automator`、`auto/introduction`、`ui/permission-guide`、`settings`、`device` 的官方标题与链接（不含正文） |

MCP 原始结果文件：`evidence/phase-2.8.4-api-docs-mcp.json`（13 条查询及返回）。

## 3. 官方文档页面与链接

| 页面 | 官方链接 | 与本阶段相关的主题 |
|---|---|---|
| images - 图片处理 | https://docs.botjs.org/rhino/api/images.html | 屏幕截图 7 种方式、`requestScreenCapture`、`$images.requestScreenCapture`、`getScreenCaptureOptions`、`stopScreenCapture`、`captureScreen`、`Image.recycle()` |
| globals - 全局变量与函数 | https://docs.botjs.org/rhino/api/globals.html | 全局函数说明、`runtime.requestPermissions` 仅额外申请 `access_fine_location` 与 `record_audio` |
| auto/automator - 无障碍 | https://docs.botjs.org/rhino/api/auto/automator.html | `automator.takeScreenshot()` 的权限与限制 |
| auto/introduction - 入门介绍 | https://docs.botjs.org/rhino/api/auto/introduction.html | 游戏脚本应参考 `images` 等；控件操作依赖无障碍/HID/ADB |
| ui/permission-guide - 权限引导 | https://docs.botjs.org/rhino/api/ui/permission-guide.html | 第 5 类“截图权限”：状态判断、申请、取消 API |
| settings - 设置 | https://docs.botjs.org/rhino/api/settings.html | `$settings.setEnabled` 的 key 列表（不含截图权限开关） |
| device - 设备 | https://docs.botjs.org/rhino/api/device.html | 未发现截图权限申请 API |

## 4. 官方 API 原始签名与说明（逐项核实）

以下标题与签名按官方页面原文记录，不自行改写。

### 4.1 `images.requestScreenCapture([landscape])`

- 文档出处：`images - 图片处理` → `images.requestScreenCapture([landscape])`
- 参数：
  - `landscape` {boolean} 布尔值，表示将要执行的截屏是否为横屏。如果 landscape 为 false，则表示竖屏截图；true 为横屏截图。
- 说明原文要点：
  - “向系统申请屏幕截图权限，返回是否请求成功。”
  - “第一次使用该函数会弹出截图权限请求，建议选择‘总是允许’。（某些系统没有总是允许选项）”
  - “这个函数只是申请截图权限，并不会真正执行截图，真正的截图函数是 `captureScreen()`。”
  - “该函数在截图脚本中只需执行一次，而无需每次调用 `captureScreen()` 都调用一次；若已有截图权限，则抛出异常。”
  - “如果不指定 landscape 值，则截图方向由当前设备屏幕方向决定，因此务必注意执行该函数时的屏幕”
  - “截图权限无法在脚本引擎之间共享。”
  - “建议在本软件界面运行该函数，在其他软件界面运行时容易出现一闪而过的黑屏现象；另外，某些定制 ROM 或者高版本 Android 不允许在后台弹出界面，在后台运行此函数时可能会一直阻塞。”
  - “该函数也可以作为全局函数使用。”
- 文档示例：

```js
// 请求截图
if(!requestScreenCapture()){
  toastLog("请求截图失败");
  exit();
}
// 连续截图10张图片(间隔1秒)并保存到存储卡目录
for(var i = 0; i < 10; i++){
  captureScreen("/sdcard/screen_capture_" + i + ".png");
  sleep(1000);
}
```

（说明：以上为官方示例原文，仅作证据记录；其中 `var` 写法与本项目代码规范无关，本阶段未采用该示例到项目脚本。）

### 4.2 `$images.requestScreenCapture(options)`

- 文档出处：`images - 图片处理` → `$images.requestScreenCapture(options)`
- 参数：
  - `options` {object} 申请截图选项
  - `width` {number} 截图宽度，默认为 -1，即自动设置为设备屏幕宽度
  - `height` {number} 截图高度，默认为 -1，即自动设置为设备屏幕高度
  - `orientation` {number} 截图方向，默认为 0
    - -1：ORIENTATION_CURRENT，检测当前屏幕方向，用该方向作为申请截图的屏幕方向
    - 0：ORIENTATION_AUTO，自动适应截图方向（转屏时自动切换方向）
    - 1：ORIENTATION_PORTRAIT，竖屏截图
    - 2：ORIENTATION_LANDSCAPE，横屏截图
  - `async` {boolean} 是否为异步截图。默认为 false
- 说明原文要点：
  - “向系统申请屏幕截图权限，返回是否请求成功。对于 width 和 height 参数，系统只会匹配相邻的合适的宽高。截图宽高不一定和指定的宽高完全一致。”
  - 当 `async` 为 true 时，申请截图将为异步截图，无法通过 `captureScreen()` 截图，而是通过事件 `screen_capture` 来监听截图。
  - 页面示例：`requestScreenCapture({orientation: 0});`
- 说明：文档示例在 options 章节写的是 `requestScreenCapture({orientation: 0});`（全局调用形态），而小节标题写的是 `$images.requestScreenCapture(options)`；两种写法均在官方页面出现。

### 4.3 `$images.getScreenCaptureOptions()`

- 文档出处：`images - 图片处理` → `$images.getScreenCaptureOptions()`
- 返回值：{object} | null
- 说明原文要点：
  - “获取当前截图配置选项。如果并未申请截图权限，则返回 `null`。”
  - 返回对象字段：`width`、`height`、`orientation`（0/1/2）、`density`、`async`。
- 官方权限引导页将 `$images.getScreenCaptureOptions()` 列为截图权限的“状态判断”API。

### 4.4 `$images.stopScreenCapture()`

- 文档出处：`images - 图片处理` → `$images.stopScreenCapture()`
- 说明原文要点：“释放截图权限。如果并未申请截图权限，则此函数没有任何作用。”
- 官方权限引导页将其列为截图权限的“取消权限”API。

### 4.5 `images.captureScreen()` 与 `images.captureScreen(path)`

- `images.captureScreen()`
  - 返回 {Image}：截取当前屏幕并返回一个 Image 对象，此对象不需要 `Image.recycle()` 手动回收。
  - “没有截图权限时执行该函数会抛出 SecurityException。”
  - “该函数不会返回 null，两次调用可能返回相同的 Image 对象。”
  - “另外在 requestScreenCapture() 执行成功后需要一定时间后才有截图可用，因此如果立即调用 captureScreen()，会等待一定时间后（一般为几百 ms）才返回截图。”
  - “该函数也可以作为全局函数使用。”
- `images.captureScreen(path)`
  - `path` {string} 截图保存路径
  - 截取当前屏幕并以 PNG 格式保存到 path 中；文件不存在会被创建，存在会被覆盖。
  - “该函数不会返回任何值。该函数也可以作为全局函数使用。”
- 回收规则：`images.captureScreen()` 返回的 Image 属于自动回收资源，禁止手动 `recycle()`；只有本地读取、网络加载、图像处理生成、非 `images.captureScreen()` 的其他方式截图才必须手动回收。
- 与本次故障关系：本次脚本调用 `captureScreen()` 抛出 `SecurityException: No screen capture permission`，与“没有截图权限时执行会抛出 SecurityException”的文档说明一致；异常被脚本捕获后进入门禁，未调用 `findByName()`。

### 4.6 官方“屏幕截图的 7 种方式”与 `automator.takeScreenshot()`

- `images` 页面列出 7 种截图方式：
  1. 系统截图权限（推荐，速度极快，稳定性极高，需要截屏权限）
  2. 无障碍服务（慢，稳定性高，需要无障碍权限，Android 11+）
  3. HID 数字助理
  4. HID 截图键
  5. ADB shellHttp
  6. ADB Shizuku
  7. ROOT 权限
- `auto/automator` 页面中 `automator.takeScreenshot()`：
  - 返回 {Image}
  - “使用无障碍权限截图，返回一个 Image 对象。”
  - “相比起 images 模块申请截图权限截图，该函数不需要额外权限，但是有以下限制：截图频率限制。系统限制截图最多一秒一次，否则抛出异常；需要 Android 11 及以上版本”
  - 示例：`$auto.waitFor(); var capture = $automator.takeScreenshot(); $images.save(capture, "../capture.png");`
- `ui/permission-guide` 也提示：在 Android 11+ 设备上可通过 `$automator.takeScreenshot()` 使用无障碍直接截图，但频率有限（约每秒 1 次）。
- 本阶段只记录该备选官方事实，**不采用、不改代码、不申请无障碍权限**；是否改用该方案由 ChatGPT 后续决定。

### 4.7 `runtime.requestPermissions(permissions)` 的边界

- 文档出处：`globals - 全局变量与函数` → `runtime.requestPermissions(permissions)`
- 原文要点：动态申请安卓权限，`permissions` 为权限字符串数组；尽管安卓有很多权限，但必须写入 Manifest 才能动态申请；目前 Bot.js 只能额外申请两个权限：`access_fine_location`（GPS 权限）和 `record_audio`（录音权限）。
- 结论：文档没有把屏幕截图权限列入 `runtime.requestPermissions` 可申请范围；截图权限的官方入口是 `images.requestScreenCapture` / `$images.requestScreenCapture(options)`。

### 4.8 `settings` 模块没有截图权限开关

- 文档出处：`settings - 设置`
- `$settings.setEnabled(key, value)` 当前 key 包括：`stop_all_on_volume_up`、`not_show_console`、`foreground_service`。
- 结论：官方 settings 文档未提供截图权限开关；截图权限由 `images` 模块的申请/查询/释放 API 管理，并描述为“向系统申请屏幕截图权限”。

## 5. 问题逐项回答（已证实 / 未证实 / 文档未说明）

| 问题 | 结论 | 状态与依据 |
|---|---|---|
| `captureScreen()` 官方定义、调用条件、权限要求 | 截取当前屏幕并返回 Image；无权限时抛出 `SecurityException`；返回的 Image 不需要 recycle；可作为全局函数 | **已证实**（images 页面） |
| 是否存在截图权限申请 API | 存在：`requestScreenCapture([landscape])` 与 `$images.requestScreenCapture(options)` | **已证实**（images 页面、权限引导页面） |
| 准确 API 名称及完整签名 | 见第 4.1–4.4 节原文签名；另有 `$images.getScreenCaptureOptions()`、`$images.stopScreenCapture()` | **已证实**（images 页面等） |
| 是否支持第一代 Rhino | 这些页面位于官方 Rhino 文档 `/rhino/api/`，MCP `api_docs engine=rhino` 返回对应页面；`requestScreenCapture` 文档注明也可作为全局函数使用 | **已证实为 Rhino 官方文档归属**；Bot.js Pro 1.0.4 实机调用结果**未证实** |
| 是否适用于 Bot.js Pro 1.0.4 | 文档正文没有标注 Bot.js 版本号或 API 引入版本；不能仅凭静态文档断言 1.0.4 一定支持 | **文档未说明 / 未证实**（需要后续设备验证） |
| 返回值及失败行为 | 申请函数返回是否请求成功；已有截图权限时再次调用抛出异常；无权限时 `captureScreen()` 抛出 `SecurityException`；截图失败/权限被拒的具体异常类型文档未逐条说明 | **部分已证实**：返回是否成功、已有权限抛异常、无权限 `SecurityException` 已证实；用户点“拒绝”后的确切返回值/异常类型**文档未单独说明** |
| 是否会触发 Android 系统授权弹窗 | 会。“第一次使用该函数会弹出截图权限请求，建议选择‘总是允许’。（某些系统没有总是允许选项）” | **已证实**（images 页面） |
| 授权是否跨脚本执行持久有效 | 文档明确：“该函数在截图脚本中只需执行一次，无需每次调用 `captureScreen()` 都调用一次；若已有截图权限，则抛出异常。”“截图权限无法在脚本引擎之间共享。” | **文档明确同一引擎内只需申请一次、引擎之间不共享**；跨脚本执行/重启后系统是否保留授权、有效期多久**文档未明确说明** |
| 是否要求每次脚本启动时申请 | 文档未写“每次脚本启动必须无条件申请”；但文档说明权限不能在脚本引擎之间共享，且已有权限时再申请会抛异常。因此不能盲目每次调用，也不能假定新引擎一定有权限 | **部分已证实，需按状态判断**；建议先 `$images.getScreenCaptureOptions()` 检查，返回 `null` 再申请；文档没有给出跨执行自动继承的承诺 |
| 权限被拒绝、撤销或失效后的官方处理方式 | 官方只说明：`getScreenCaptureOptions()` 未申请时返回 `null`；`stopScreenCapture()` 释放权限；无权限时 `captureScreen()` 抛 `SecurityException`；权限引导页建议检查状态并引导用户授权。未给出“撤销/过期后自动恢复”的专门流程或重试策略 | **部分已证实；撤销/过期处理细节文档未说明** |
| Bot.js 自身截图权限管理 vs Android 系统权限 | 文档措辞为“向系统申请屏幕截图权限”，首次弹出系统截图权限请求；权限引导页用 `$images.getScreenCaptureOptions()` 判断、`$images.requestScreenCapture(options)` 申请、`$images.stopScreenCapture()` 取消；`settings` 模块无截图权限开关。可判断为 Android 系统级屏幕截图授权、Bot.js 通过 images API 暴露并附加“不能跨脚本引擎共享”的引擎范围限制 | **已证实文档措辞与 API 归属**；“是否为同一权限”按文档表述理解为系统截屏授权，文档未出现第二个 Bot.js 独立权限开关 |

## 6. 对 Bot.js Pro 1.0.4 第一代 Rhino 的兼容性结论

- 可以确认：
  - 官方 `api_docs` 将 `rhino` 作为推荐引擎，并返回 `images`、`globals`、`ui/permission-guide` 等 Rhino 页面；
  - 官方 Rhino `images` 页面明确记录 `requestScreenCapture([landscape])`、`$images.requestScreenCapture(options)`、`$images.getScreenCaptureOptions()`、`$images.stopScreenCapture()`、`captureScreen()`；
  - 本次设备实际运行在 `rhino` 引擎，已实测 `captureScreen()` 在无权限时抛出 `SecurityException: No screen capture permission`，与官方文档一致。
- 不能确认（文档未说明）：
  - 文档没有标注各 API 的最低 Bot.js 版本；不能静态证明 Bot.js Pro 1.0.4 上 `$images.requestScreenCapture(options)` 或 `$images.getScreenCaptureOptions()` 的实机返回值与弹窗行为；
  - 不能静态证明 1.0.4 的 `requestScreenCapture` 与系统 ROM（MuMu 模拟器 Android 12）弹窗、授权持久性、“总是允许”选项完全兼容。
- 因此下一步如需验证，只能申请单独的、有限次数的设备阶段授权（例如先只读调用 `$images.getScreenCaptureOptions()` 判断当前是否为 `null`，再由 ChatGPT 决定是否批准一次申请权限操作），本阶段未执行任何设备脚本。

## 7. 下一步权限处理建议（仅建议，未实施）

1. **优先走官方推荐方案：系统截图权限**
   - 先判断当前引擎是否已有权限：`$images.getScreenCaptureOptions()` 是否为 `null`；
   - 只有返回 `null` 时，才在合适界面申请一次 `$images.requestScreenCapture(options)`（或全局 `requestScreenCapture(...)`）；已有权限时不要再调用申请，因为文档明确“若已有截图权限，则抛出异常”；
   - 申请会触发系统授权弹窗，建议在 Bot.js 软件界面发起，并按文档示例处理失败（返回失败/异常时停止，不继续 `captureScreen()`）；
   - 申请成功后按文档提示等待一段时间再 `captureScreen()`；不要对 `captureScreen()` 返回的 Image 调用 `recycle()`。
2. **是否引入无障碍截图备选**
   - 官方文档提供 `automator.takeScreenshot()`：不需要额外截图权限，但要求 Android 11+、最多每秒一次，依赖无障碍服务；本机为 Android 12 但该方案与本项目当前“系统截图权限 + images 图色”的最简路线不同，是否采用由 ChatGPT 决定，不建议擅自切换。
3. **不建议的方向**
   - 不要用 `runtime.requestPermissions` 申请截图权限（文档只支持 GPS/录音两个额外权限）；
   - 不要把 `settings` 模块当作截图权限开关（无此 key）；
   - 不要相信“权限跨脚本引擎共享”的说法（文档明确不能共享）；
   - 不要在未确认权限状态时反复调用 `requestScreenCapture()`，避免“已有权限抛异常”；
   - 不要对 `captureScreen()` 返回的 Image 调用 `recycle()`。
4. **后续设备验证的最小切分建议（待 ChatGPT 批准）**
   - 阶段 A：仅验证权限状态查询 API 是否可用（只读，不申请、不截图）；
   - 阶段 B：批准后执行一次申请权限流程，人工确认系统弹窗，记录返回值与 `getScreenCaptureOptions()`；
   - 阶段 C：权限就绪后重跑 Phase 2.8 的真实截图 + `findByName("登录按钮_绿")` 验证，仍保持一次执行、不重试。

## 8. 本阶段禁止事项确认

- 未运行任何设备脚本：是
- 未调用 `captureScreen()`：是
- 未申请截图权限、未处理 Android 系统权限弹窗：是
- 未启动游戏：是
- 未调用 ADB、Root：是
- 未修改 `main.js`、`auto.js`、`image.js`：是
- 未新增权限处理代码：是
- 未尝试其他截图 API：是
- 未进行第二次 Phase 2.8.3 测试：是
- 未修改任何业务代码或项目配置：是

## 9. 本阶段交付文件

| 文件 | 说明 |
|---|---|
| `evidence/phase-2.8.4-api-docs-mcp.json` | MCP api_docs 查询原始结果（13 条查询） |
| `reports/phase-2.8.4-permission-research.md` | 本报告 |

Git 提交与 Compare 文件清单将在提交后通过交付消息提供；当前阶段无业务代码变更。
