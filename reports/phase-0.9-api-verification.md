# Phase 0.9 报告 · Rhino 应用 / 输入 / 图片 API 文档核实

- 阶段：Phase 0.9（静态核实）
- 结果：**完成**（文档核实完毕；所有结论来自 Bot.js 官方 Rhino 文档，无设备操作）
- 时间：2026-12-30
- 设备：未操作（仅通过 MCP `api_docs` 查询文档索引/URL，并用官方网页读取正文）

## 1. 查询了哪些 API

| 模块 | 查询的 API / 内容 | 官方页面 |
|---|---|---|
| app | `launchApp(appName)`、`launch(packageName)`、`launchPackage(packageName)`、`getPackageName(appName)`、`getAppName(packageName)`、`getInstalledApps([options])`、`ApplicationInfo` 字段 | https://docs.botjs.org/rhino/api/app.html |
| coordinatesBasedAutomation | `click(x,y)`、`press(x,y,duration)`、`longClick(x,y)`、`setScreenMetrics(width,height)`、`swipe`、`gesture`、`touchDown/Move/Up`、Root/RootAutomator | https://docs.botjs.org/rhino/api/coordinatesBasedAutomation.html |
| images | `images.read(path)`、`images.save`、`images.clip`、`images.findImage(img,template[,options])`、`images.findImageInRegion`、`images.findMultiColors(img,firstColor,colors[,options])`、`images.detectsMultiColors`、`Point`、`Image.recycle()` 回收规则 | https://docs.botjs.org/rhino/api/images.html |
| globals | `sleep(n)`、`currentPackage()`、`currentActivity()`、`waitForPackage(package[,period])`、`waitForActivity(activity[,period])` | https://docs.botjs.org/rhino/api/globals.html |
| auto/automator | 无障碍服务依赖、`auto.waitFor()`、`auto.service`、`auto.windows`、`auto.setWindowFilter`、`automator.takeScreenshot()` | https://docs.botjs.org/rhino/api/auto/automator.html |

MCP `api_docs` 调用记录（`engine=rhino`）：
- `op=engines`：`defaultEngine=rhino`，`rhino.recommended=true`，`node.recommended=false`。
- `op=index`：共 77 个页面，含 app / coordinatesBasedAutomation / images / globals / auto/automator 等。
- `op=url`：上述 5 个模块均返回对应官方 URL（与上表一致）。

## 2. 已确认的 API

### 应用与包名

| API | 已确认内容 |
|---|---|
| `app.launchApp(appName)` | 按应用名称启动；不存在返回 `false`，否则 `true`；对应多个应用只启动其中一个；高版本 Android 后台启动可能失效 |
| `app.launch(packageName)` / `app.launchPackage(packageName)` | 按包名启动；不存在返回 `false`，否则 `true` |
| `app.getPackageName(appName)` | **可按应用名称自动查包名**；找不到返回 `null`；多个匹配只返回其中一个 |
| `app.getAppName(packageName)` | 可按包名查应用显示名；找不到返回 `null` |
| `app.getInstalledApps([options])` | 返回 `Array<ApplicationInfo>`（当前用户已安装应用列表）；可传 `get` / `match` 选项 |

→ **用户问题「包名是自动查找还是需要手填」的答复**：官方**有**按应用名称自动查包名的 `app.getPackageName(appName)`，所以不是必须手填；但用户要的「只输入部分名字（光之觉醒）也能匹配完整名（次神：光之觉醒）」能否直接用 `getPackageName`/`launchApp` 实现，官方文档**没有承诺**，需走「已安装应用列表按名称包含匹配」路线。因此配置里仍建议保留 `PACKAGE_NAME` 作为降级值，同时允许只改 `APP_NAME`。

### 坐标点击

| API | 已确认内容 |
|---|---|
| `click(x, y)` | 模拟点击坐标 (x,y)，返回 boolean；点击执行完成（约 150ms）后脚本才继续；仅被其他事件中断时会失败；依赖无障碍服务 |
| `press(x, y, duration)` | 按住坐标 duration 毫秒，返回 boolean；>500ms 视为长按 |
| `longClick(x, y)` | 长按约 600ms，返回 boolean |
| `setScreenMetrics(width, height)` | 设置设计分辨率，自动放缩**本章节点击/长按/滑动类函数**的坐标；文档未说影响图片坐标 |

### 找图 / 多点找色

| API | 已确认内容 |
|---|---|
| `images.findImage(img, template[, options])` | 模板匹配；`options.threshold` 0~1 默认 **0.9**；`options.region` 可选；`options.level` 一般不改；找到返回 `Point`（`x`,`y`），找不到返回 `null` |
| `images.findImageInRegion(img, template, x, y[, width, height, threshold])` | 区域找图简便写法 |
| `images.findMultiColors(img, firstColor, colors[, options])` | 多点找色；`firstColor` 基准色（`"#RRGGBB"`），`colors` 为 `[[dx,dy,color],...]`；`options.region` 可选；`options.threshold` 0~255 默认 **4**；全部匹配时返回**基准点** `Point`，找不到返回 `null` |
| `images.read(path)` | 读取本地图片为 `Image`，失败返回 `null`；本地读取的 Image 用完必须 `recycle()` |
| `images.clip(img,x,y,w,h)` | 裁剪返回新 `Image`（需 `recycle()`） |
| `images.save(image,path[,format,quality])` | 保存为 png/jpg/webp，存在则覆盖 |
| `Image.recycle()` | `captureScreen()` 的图片**禁止**回收；`images.read` / `clip` 等生成的图片**必须**回收 |

### 等待与就绪

| API | 已确认内容 |
|---|---|
| `sleep(n)` | 全局函数，单位毫秒 |
| `currentPackage()` | 返回最近监测到的前台包名，依赖无障碍 |
| `currentActivity()` | 返回最近监测到的前台 Activity，依赖无障碍 |
| `waitForPackage(package[, period=200])` | 全局函数，等待指定包名出现在前台 |
| `waitForActivity(activity[, period=200])` | 全局函数，等待指定 Activity |
| 「应用完全加载/就绪」API | **没有查到**；以上 API 只判断前台包名/Activity，不代表画面渲染完成 |

## 3. 尚未确认的事项

1. `app.launchApp(appName)` 与 `app.getPackageName(appName)` 是否支持部分名称/模糊匹配、是否大小写敏感。
2. `app.launchApp` 返回 `true` 是「发起成功」还是「已到前台」。
3. `app.getInstalledApps()` 返回的 `ApplicationInfo` **字段名**（如何读应用显示名 `label`、如何读 `packageName`）；官方页面只写返回 `Array<ApplicationInfo>`，未给字段表。
4. `app.launch` 失败是否可能抛异常。
5. `click(x,y)` 是否可能抛异常、对游戏全屏界面/前台限制（文档只写依赖无障碍）。
6. `setScreenMetrics` 是否会影响 `images.pixel` 等图片坐标（文档未提；建议不调用以规避）。
7. `images.findImage` / `images.findMultiColors` 在 Bot.js Pro 1.0.4 本机默认 Rhino 下的实际运行支持与阈值表现（文档有签名，需 Phase 1.2/1.3 实测）。
8. 默认 Rhino 是否启用 ES6（`let`/`const`）：仍未找到 1.0.4 配置说明，沿用 `var`。

## 4. Rhino 与 Node API 的差异

- 本轮只核实 **Rhino** 官方 API（`engine=rhino`），没有查询 Node.js 文档，也不依赖 Node。
- 从 `api_docs op=engines` 返回：`rhino` 为 `recommended: true`、支持 inline 与 file 执行；`node` 为 `recommended: false`、只能 `script_run_file`。本阶段未比较两者 API 细节。

## 5. 对下一阶段（Phase 1.0 app.js 降级启动）的建议

1. **部分名称匹配的可行路线**：先用只读一行脚本实测 `app.getInstalledApps()` 返回对象的字段（打印 `Object.keys(apps[0])` 或 `JSON.stringify` 少量样本），确认能取到「显示名 + 包名」。若字段可用，则用纯第一代 API 做「名称包含 APP_NAME」筛选：唯一匹配 → 取完整名/包名 → 先 `app.launchApp(完整名)`，失败或未到前台 → `app.launch(包名)`；多个匹配则报歧义停止；无匹配也走包名降级。
2. 若 `getInstalledApps()` 字段不可用，则备选：只按 `getInstalledApps` 的包名 + `app.getAppName(pkg)` 逐个取显示名；或直接 `app.launchApp(APP_NAME)` 失败后降级 `app.launch(PACKAGE_NAME)`。
3. **等待参数**：`app.js` 顶部放 `var APP_NAME = "光之觉醒"; var PACKAGE_NAME = "com.ninestudio.qycs.cn"; var LAUNCH_WAIT_MS = 20000;`，启动结果把 `waitMs` 带给 `main.js`，`main.js` 用 `sleep(result.waitMs)`；不再使用 `waitForPackage` 作为「已就绪」判断（只能判断前台包名，可作为启动确认辅助）。
4. **点击**：最简封装 `input.js` → `function clickPoint(x, y) { ... }`（内部调 `click(x, y)`，返回 boolean，打日志）；测试用「颜色识别通过后才点一次（360, 925）→ 等待 → 截图验证」。不调用 `setScreenMetrics`。
5. **找图**：模板从已验收的 `evidence/round-05-login-pixel-test.png` 裁剪（如绿色按钮无文字区域，避开白字和动态背景），保存为 `images/login-button.png`；封装 `image.js` 的 `findImageOnScreen(templatePath, options)`（内部 `images.read` → `captureScreen` → `images.findImage` → 回收模板）。
6. **多点找色**：用登录界面按钮内部多个纯色点做特征数组（基准点 `#55B435` + 偏移点），封装 `image.js` 的 `findMultiColorsOnScreen(firstColor, colors, options)`；测试要覆盖找到返回坐标与找不到返回 `null`（可用错误颜色或错误区域做负向）。
7. **变量声明**：继续统一用 `var`；配置变量全部放各文件最顶部并写中文注释。

## 6. 执行纪律自查

- 是否执行设备操作：**否**（未调用 `engines.run_file`、未点击、未截图、未 ADB 操作）。
- 是否修改 JS（`main.js` / `app.js` / `auto.js`）：**否**。
- 是否安装依赖 / 修改模拟器：**否**。
- 本阶段只新增/修改文档与报告，并按 GitHub 提交说明提交。
- 本阶段未打包 ZIP。