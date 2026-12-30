# 第 1 轮 · Phase 0.1 MCP API 核实结果（第一代 Rhino）

> 来源：Bot.js MCP `api_docs`（engine=rhino）+ 官方文档页面 https://docs.botjs.org/rhino/api/*.html
> 设备：Bot.js Pro 1.0.4 / MuMu 模拟器 / Android 12 / 720×1280 / 无障碍 running

## 0. api_docs op=engines 原始返回（摘要）

- `defaultEngine: rhino`，`engines[0]`：id=rhino, label=Rhino, **recommended: true**, executableByMcp: true, execution: { inline: true, file: true }, baseUrl `https://docs.botjs.org/rhino/api/`
- `engines[1]`：id=node, label=Node.js, recommended: false, executableByMcp: true, execution: { inline: false, file: true, hint: "Node.js 只能通过 script_run_file 执行" }

## 1. 查询 1：threads

- 文档：https://docs.botjs.org/rhino/api/threads.html （更新 12/21/2026；Stability: 1 - Experiment）
- `threads.start(action)`：`action` {Function} 要在新线程执行的函数；返回 **Thread**。官方示例：`var thread = threads.start(function(){ while(true){ log("子线程"); sleep(1000);} }); ... thread.interrupt();`
- `Thread.interrupt()`：中断线程运行。
- `Thread.join([timeout])`：timeout 毫秒；0 为一直等。
- `Thread.isAlive()` → boolean
- `Thread.waitFor()`：等待线程开始执行。
- 其他：`threads.shutDownAll()`、`threads.currentThread()`、`threads.atomic([initialValue])`、`threads.lock()`、`threads.disposable()`、`sync(func)`。
- 注意：官方写明「脚本主线程会等待所有子线程执行完成后才停止执行，因此如果子线程中有死循环，请在必要的时候调用 `exit()` 或 `threads.shutDownAll()`」。

## 2. 查询 2：无障碍选择器

文档：https://docs.botjs.org/rhino/api/auto/selector.html 、https://docs.botjs.org/rhino/api/auto/uiobject.html 、https://docs.botjs.org/rhino/api/auto/automator.html

- `textMatches(reg)`：`reg` {string} | {Regex}，为选择器附加「text 满足正则表达式 reg」条件；JS 正则写法 `textMatches(/\d+/)`，是全局函数（等价 `selector().textMatches(...)`）。
- `UiSelector.findOne()`：搜索直到屏幕上出现满足条件的控件为止；**找不到会阻塞，不会返回 null**。
- `UiSelector.findOne(timeout)`：`timeout` 毫秒，超时返回 `null`，否则返回 `UiObject`。
- `UiSelector.findOnce()`：只查一次，找到返回 UiObject，否则 `null`。
- `UiSelector.find()` → UiCollection（只查一次）；`exists()` → boolean；`waitFor()` 阻塞等待出现。
- `UiObject.click()` → boolean：若返回 false（控件 clickable=false 等），文档建议用 `clickCenter()` 代替。
- `UiObject.clickCenter()` → boolean：用坐标点击控件中点，相当于 `click(uiObj.bounds().centerX(), uiObject.bounds().centerY())`。
- `UiObject.bounds()` → Rect，含 `centerX()` / `centerY()`。
- 坐标点击：`click(x, y)` → boolean（无障碍实现，等待点击完成才继续）；`longClick(x, y)`、`press(x, y, duration)`、`swipe(...)`、`gesture(...)`。
- `auto([mode])`、`auto.waitFor()`（阻塞直到无障碍服务启动）、`auto.service`（无障碍服务对象，未启动返回 null）。
- 窗口：`auto.windows`（所有窗口，含弹窗/悬浮窗）、`auto.root`、`auto.setWindowFilter(filter)`；**选择器默认只在当前活跃窗口搜索**，需要搜所有窗口时用 `auto.setWindowFilter(function(w){ return true; })`。
- ⚠️ 未确认（需实测）：`textMatches(...).findOne(ms)` 能否命中系统 MediaProjection 授权弹窗窗口里的「立即开始」按钮；`auto.service` 在该弹窗窗口上能否执行 click。

## 3. 查询 3：脚本文件调用（module / engines / globals）

- `module` 文档：https://docs.botjs.org/rhino/api/modules.html （更新 12/29/2026）
  - 文件和模块一一对应；官方示例 `var circle = require('circle.js');` —— **require 加载同一目录下的 circle.js**（不带 `./` 亦可）。
  - `circle.js` 用 `module.exports = circle;` 或 `module.exports = function(...){}` 导出。
- `engines` 文档：https://docs.botjs.org/rhino/api/engines.html
  - `engines.myEngine().cwd()`：返回脚本执行目录（「对于一个脚本文件而言为这个脚本所在的文件夹」）。
  - `engines.execScriptFile(path[, config])` → ScriptExecution：在新的脚本环境中运行脚本文件；官方示例 `engines.execScriptFile("/sdcard/脚本/1.js");`
  - `engines.execScript(name, script[, config])` → ScriptExecution。
  - 同目录运行示例：`var e = engines.execScriptFile("./receiver.js");`
- `globals` 文档：https://docs.botjs.org/rhino/api/globals.html
  - `sleep(n)`、`currentPackage()`、`toast(message)`、`toastLog(message)`、`exit()`、`requiresApi(api)`、`requiresAutojsVersion(version)`、`context` 等。
  - 「一些模块中的函数为了使用方便也可以直接全局使用」，例如 timers 的 setTimeout；images 文档也写明 ×`images.requestScreenCapture` / `images.captureScreen` 可作全局函数使用。
- ⚠️ 未确认：Bot.js 1.0.4 的 Rhino 对 `require("./auto.js")`（带 `./`）与 `require("auto.js")` 是否都支持，需实测；`engines.execScriptFile` 相对路径解析需实测。

## 4. 查询 4：images 截图

文档：https://docs.botjs.org/rhino/api/images.html

- `images.requestScreenCapture([landscape])` → 返回 boolean 是否请求成功；`landscape` {boolean}；**若已有截图权限则抛出异常**；「截图权限无法在脚本引擎之间共享」；「建议在本软件界面运行该函数，在其他软件界面运行时容易出现一闪而过的黑屏」。该函数也可作全局函数 `requestScreenCapture()` 使用。
- `$images.requestScreenCapture(options)`：`options` {width=-1, height=-1, orientation=0, async=false}；orientation -1 当前 / 0 自动 / 1 竖屏 / 2 横屏。
- `$images.getScreenCaptureOptions()`：未申请截图权限返回 `null`，否则返回 {width,height,orientation,density,async}。
- `$images.stopScreenCapture()`：释放截图权限。
- `images.captureScreen()` → Image（不需要也不能 recycle；无权限时抛 SecurityException；不会返回 null；官方提醒 requestScreenCapture 成功后需等待几百 ms 才能截到）。
- `images.captureScreen(path)`：截屏并**以 PNG 格式保存到 path**，无返回值（也可作全局 `captureScreen(path)`）。
- `Image.saveTo(path)`：保存图片到路径 path。
- `images.save(image, path[, format="png", quality=100])`：保存图片。
- 官方示例：`if(!requestScreenCapture()){ toastLog("请求截图失败"); exit(); } for(...){ captureScreen("/sdcard/screen_capture_" + i + ".png"); sleep(1000); }`
- 注意：官方示例路径为 `/sdcard/...`；我们设备上工作目录是 `/storage/emulated/0/botjs/mcp`（= /sdcard/botjs/mcp），脚本若由 `engines.run_file` 运行只能在工作目录内。

## 5. 结论（给架构师）

- 第一代 Rhino 的线程 `threads.start`、选择器 `textMatches/findOne(timeout)/click/clickCenter`、模块 `require('xx.js') + module.exports`、截图 `requestScreenCapture()/captureScreen(path)/images.save` 都有官方文档依据。
- 待实测确认的 3 点：（1）系统截屏授权弹窗的按钮能否被默认选择器找到（可能要先 `auto.setWindowFilter(function(w){return true;})`）；（2）`require` 带不带 `./` 在 1.0.4 的实际表现；（3）`captureScreen(path)` 直接保存 PNG 还是用 `captureScreen()` + `images.save`。