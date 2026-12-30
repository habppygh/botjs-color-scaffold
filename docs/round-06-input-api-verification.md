# Phase 0.9 · Rhino 应用 / 输入 / 图片 API 官方文档核实

> 来源：Bot.js MCP `api_docs`（engine=rhino，op=index / op=url）给出的官方页面 + 官方文档正文
> 文档基准：Bot.js Pro 1.0.4 / 第一代 Rhino（默认引擎 `rhino`，`recommended: true`）
> 本阶段只查文档，未运行脚本、未操作设备、未修改任何 JS。

查询到的官方页面：

| 模块 | 标题 | URL |
|---|---|---|
| app | app - 应用 | https://docs.botjs.org/rhino/api/app.html |
| coordinatesBasedAutomation | 自动化 - 坐标操作 | https://docs.botjs.org/rhino/api/coordinatesBasedAutomation.html |
| images | images - 图片处理 | https://docs.botjs.org/rhino/api/images.html |
| globals | globals - 全局变量与函数 | https://docs.botjs.org/rhino/api/globals.html |
| auto/automator | automator - 无障碍 | https://docs.botjs.org/rhino/api/auto/automator.html |

---

## A. 应用名称与包名（app 模块）

### app.launchApp(appName)

- 参数：`appName` {string} 应用名称
- 行为：通过应用名称启动应用。如果该名称对应的应用不存在，则返回 `false`；否则返回 `true`。如果该名称对应多个应用，则只启动其中某一个。
- 也可作为全局函数：`launchApp("微信")`
- 注意事项（原文）：
  - 高版本 Android（如 Android 10）中，后台启动应用可能会失效，包括 `launchApp`、`requestScreenCapture` 等函数。
  - 某些定制系统即使在低版本 Android 上也可能有同样问题。
  - 可尝试授予「后台打开界面」「后台弹窗」「显示在其他应用上层（悬浮窗）」权限。
  - 官方给出「稳定后台启动方案」：在短暂前台 UI 界面里调用启动函数再 `ui.finish()`（本阶段不采用，只记录）。
- ❓ **部分名称匹配**：文档**没有**说明支持部分名称/模糊匹配（只写「应用名称」）；示例都是完整名称如 `"微信"`。**未确认** `launchApp("光之觉醒")` 能否匹配「次神：光之觉醒」。
- ❓ 大小写敏感：文档未说明，**未确认**。
- ❓ 返回 `true` 含义：文档只说「应用不存在返回 false，否则返回 true」，没有说明 true 代表「已成功切到前台」还是「只代表发起启动」；结合上方「后台启动可能失效」的注意事项，**不能**把 true 直接当作已打开。**未确认**。

### app.launch(packageName) / app.launchPackage(packageName)

- 参数：`packageName` {string} 应用包名
- 行为：通过包名启动。包名对应的应用不存在返回 `false`，否则返回 `true`。
- `app.launchPackage(packageName)` 相当于 `app.launch(packageName)`。
- 可作全局函数：`launch("com.tencent.mm")`。
- 官方示例：`var packageName = getPackageName("微信"); launch(packageName);`
- ❓ 失败是否抛异常：文档只写了返回 `false`，**未提异常**；异常行为**未确认**。

### app.getPackageName(appName)

- 参数：`appName` {string} 应用名称
- 返回：该名称对应已安装应用的包名；找不到返回 `null`；名称对应多个应用时只返回其中某一个的包名。
- 示例：`getPackageName("QQ")` → `"com.tencent.mobileqq"`。
- 可作全局函数。
- ❓ 是否支持部分名称/匹配规则：文档未说明，**未确认**。
- 结论：**官方有「按应用名称查包名」的 API**，但能否用部分名称（如「光之觉醒」）匹配完整名，文档没有承诺。多个匹配时只返回其中一个，不能用来发现歧义。

### app.getAppName(packageName)

- 参数：`packageName` {string}
- 返回：包名对应的应用名称；找不到返回 `null`。
- 示例：`getAppName("com.tencent.mobileqq")` → `"QQ"`。
- 可用于把包名还原为显示名（日志/校验），但同样未说明部分匹配。

### app.getInstalledApps([options])

- 参数：`options` {Object}：
  - `get`: 指定返回的应用信息附带内容（activities / configurations / gids / instrumentation / intent_filters / meta_data（默认）/ permissions / providers / receivers / services / shared_library_files / signatures(弃用) / signing_certificates / uri_permission_patterns / disabled_components / disabled_until_used_components / uninstalled_packages）
  - `match`: 指定匹配范围（uninstalled_packages / disabled_components / disabled_until_used_components / system_only / factory_only / apex）
- 返回：`Array<ApplicationInfo>` 当前用户安装的所有应用列表；没有应用返回空数组。
- 官方示例：
  ```js
  let apps = app.getInstalledApps({
    get: ['meta_data'],
    match: ['system_only']
  });
  console.log(apps);
  ```
- ❓ **ApplicationInfo 的字段**：文档只写返回 `Array<ApplicationInfo>`，**没有列出**哪个字段是应用显示名称、哪个字段是包名，也没有给出读取 label 的示例。**未确认**。
- 文档没有说明是否需要额外权限。

### ApplicationInfo 的官方读取方式

- app 页面及本次查询的官方 Rhino 文档中，**未找到** ApplicationInfo 的字段说明或获取应用显示名称的官方示例。
- 因此：`getInstalledApps()` 返回对象如何读应用显示名称（`label`？`appName`？`packageName`？）→ **未确认**，需下一阶段在设备上用一条只读 `console.log` 实测返回对象的字段（或改用 `app.getAppName(pkg)` 逐个取名称）。
- 替代思路：若 `getInstalledApps()` 至少能拿到 `packageName`，再对每个包名调用 `app.getAppName(pkg)` 取得显示名，就能用纯官方第一代 API 做「名称包含」匹配；但需要实测确认 `ApplicationInfo.packageName` 是否存在。

---

## B. 坐标点击（coordinatesBasedAutomation 模块）

该页开头写明：「这个函数（`setScreenMetrics`）会影响本章节的所有点击、长按、滑动等函数。」以及「使用无障碍实现触控和手势模拟」小节写明：「本节中的方法依赖无障碍服务运行。」

### click(x, y)

- 参数：`x` {number} 要点击的坐标的 x 值；`y` {number} 要点击的坐标的 y 值
- 行为：模拟点击坐标 (x, y)，返回是否点击成功（boolean）。只有在点击执行完成后脚本才继续执行。
- 失败条件（原文）：「一般而言，只有点击过程(大约150毫秒)中被其他事件中断(例如用户自行点击)才会点击失败。」
- 连续快速点击：官方提示连续点击可能慢，可用 `press()` 代替。
- 文档未明确写：是否抛异常、对游戏全屏界面是否有限制、是否有前台窗口限制（**未确认**；文档只说依赖无障碍服务）。
- 坐标原点/单位：本节示例与 `setScreenMetrics` 说明均按屏幕像素坐标使用（`x`、`y` 为屏幕像素；坐标系原点未在该页单独写明，但 `setScreenMetrics(width,height)` 的说明为「屏幕宽度/高度，单位像素」，并按设备分辨率自动放缩）。

### press(x, y, duration)

- 参数：`x`、`y` 坐标；`duration` {number} 按住时长，**单位毫秒**。
- 行为：模拟按住坐标 (x, y)，返回是否成功（boolean）；按住操作执行完成才继续。
- 原文：按住时间过短会被系统认为是点击；**时长超过 500 毫秒，则认为是长按**。
- 示例：`press(500, 1000, 1);`

### longClick(x, y)

- 模拟长按，返回 boolean；长按执行完成（大约 600 毫秒）才继续。

### setScreenMetrics(width, height)

- 参数：`width` 屏幕宽度（像素）、`height` 屏幕高度（像素）。
- 行为：设置脚本坐标点击所适合的屏幕宽高；运行时屏幕宽度不一致会自动放缩坐标。例：`setScreenMetrics(1080, 1920); click(800, 200);` 在 540×960 上实际点击 (400, 100)。
- 作用范围：原文明确只影响「本章节的所有点击、长按、滑动等函数」。
- 与图片坐标的关系：images 页面中 `images.pixel` 写明「坐标系以图片左上角为原点」，未提及受 `setScreenMetrics` 影响；文档没有写 `setScreenMetrics` 会影响 `images.pixel` / 找色坐标 → **按文档划分只影响点击类坐标**，但交叉影响**未明确说明**。为规避风险，本脚手架不调用 `setScreenMetrics`，直接用 720×1280 物理像素。

### 其他（同页，记录备查）

- `swipe(x1,y1,x2,y2,duration)`、`gesture(duration,[x1,y1],...)`、`touchDown/touchMove/touchUp` 均为无障碍坐标操作，返回 boolean。
- Root 系（`Tap`、`Swipe`、`RootAutomator`、`RootAutomator2`）需要 root / adb（Shizuku）权限，官方推荐优先无障碍；本脚手架不使用。

---

## C. 找图（images 模块）

### images.read(path)

- 参数：`path` {string} 图片路径
- 返回：`Image` 对象；文件不存在或无法解码返回 `null`。
- 注意：本地文件读取的 Image **必须手动 `recycle()`**。

### images.save(image, path[, format="png", quality=100])

- 支持格式：png / jpeg / jpg / webp；quality 0~100。
- 行为：保存到 path；文件不存在会创建，**存在会被覆盖**。
- 返回：文档未写返回值。

### images.clip(img, x, y, w, h)

- 参数：原图、左上角 (x,y)、宽 w、高 h。
- 返回：裁剪出的新 `Image`（需手动 `recycle()`）。

### images.findImage(img, template[, options])

- 参数：
  - `img` {Image} 大图（如截图）
  - `template` {Image} 小图（模板）
  - `options` {Object}：
    - `threshold` {number} 图片相似度，取值 0~1，**默认 0.9**
    - `region` {Array} 找图区域（`[x, y]` 或 `[x, y, w, h]`）
    - `level` {number} 一般不必修改
- 返回：找到返回位置坐标 `Point`（有 `x`、`y` 字段），找不到返回 `null`。
- 也可作全局函数 `findImage(...)`。
- 官方示例：
  ```js
  var img = images.read("/sdcard/大图.png");
  var templ = images.read("/sdcard/小图.png");
  var p = findImage(img, templ);
  if (p) { toastLog("找到啦:" + p); } else { toastLog("没找到"); }
  ```
- 注意：`images.findImage` 返回的 Point 是模板左上角在**大图中的坐标**（用于点击时通常需要加模板宽高的一半得到中心点）。

### images.findImageInRegion(img, template, x, y[, width, height, threshold])

- 等价于 `images.findImage(img, template, {region:[x,y,width,height], threshold})`。

### Image 回收规则（images 页面 ⚠️ 总览）

| Image 来源 | 是否需要手动 recycle() |
|---|---|
| `images.captureScreen()` | ❌ 禁止（自动回收，可能返回同一实例） |
| 本地文件读取（`images.read`） | ✅ 必须 |
| 网络图片 | ✅ 必须 |
| 图像处理生成的新 Image（`images.clip` / `resize` / `copy` 等） | ✅ 必须 |

---

## D. 多点找色（images 模块）

### images.findMultiColors(img, firstColor, colors[, options])

- 参数：
  - `img` {Image} 要找色的图片
  - `firstColor` {number} | {string} 第一个点（基准点）的颜色，字符串格式 `"#RRGGBB"`
  - `colors` {Array} 其他点相对基准点的位置和颜色，元素格式 `[x, y, color]`
  - `options` {Object}：
    - `region` {Array} 找色区域（`[x, y]` 或 `[x, y, w, h]`）
    - `threshold` {number} 颜色相似度临界值，范围 0~255（越小越相似，0 为颜色相等，255 为任何颜色都匹配），**默认 4**；与浮点相似度换算：`similarity = (255 - threshold) / 255`
- 行为（原文三步）：
  1. 在图中找 `firstColor` 的位置 (x0, y0)
  2. 对 `colors` 每个 `[x, y, color]`，检查 (x+x0, y+y0) 是否颜色匹配；全部匹配则返回 (x0, y0)，否则继续找下一个 `firstColor` 位置
  3. 整张图找不到返回 `null`
- 返回：找到返回**基准点**的 `Point`（不是最后一个采样点）；找不到返回 `null`。
- 示例：
  ```js
  var p = images.findMultiColors(img, "#123456",
    [[10, 20, "#ffffff"], [30, 40, "#000000"]],
    { region: [0, 960, 1080, 960] });
  ```
- 配套（本阶段不封装，记录）：`images.detectsMultiColors(img, x, y, firstColor, colors, options)` 返回 boolean（判断某点是否匹配多点）。

### Point

- `findColor`、`findImage` 等返回的点对象，字段 `Point.x`、`Point.y`（横/纵坐标）。

---

## E. 等待与就绪状态

### sleep(n)

- 参数：`n` {number} 毫秒数；暂停运行 n 毫秒（1 秒 = 1000 毫秒）。全局函数。

### currentPackage()

- 返回 {string}：最近一次监测到的正在运行应用的包名，一般可认为就是当前正在运行应用的包名。
- 依赖无障碍服务；服务未启动会抛异常。

### currentActivity()

- 返回 {string}：最近一次监测到的正在运行 Activity 名称。
- 依赖无障碍服务；服务未启动会抛异常。

### waitForPackage(package[, period = 200])

- 全局函数：等待指定的应用出现（当前界面为指定包名）；period 为轮询间隔毫秒。
- 说明这是官方提供的「等待包名出现」函数（只保证前台包名，不保证画面渲染完成）。

### waitForActivity(activity[, period = 200])

- 全局函数：等待指定 Activity 出现，period 轮询间隔毫秒。

### 「应用是否已完整打开/加载就绪」API

- 在本次查询的 app、globals、coordinatesBasedAutomation、images、auto/automator 官方页面中，**没有查到**任何「应用已完全启动 / 渲染完成 / 游戏可操作」的状态 API 或返回值。
- `currentPackage()` / `currentActivity()` / `waitForPackage()` 只能判断前台包名/Activity，不代表游戏资源加载完成（Phase 0.6.1 已实测本游戏 launch 后约 2 秒仍是黑屏，要 30 秒才渲染出登录界面）。
- 结论：官方**没有**通用的「完全就绪」API；现阶段按用户要求用可配置的 `sleep(LAUNCH_WAIT_MS)`（默认 20000ms）等待，后续再叠加图色/找图轮询作为「画面就绪」判断。

---

## F. 变量声明（var / let / const）

- 本轮未查到 Bot.js 1.0.4 默认 Rhino 是否开启 ES6 模式的官方说明；沿用上一轮结论：为兼容性统一用 `var`（官方文档示例也大量使用 `var`），配置常量统一放各文件最顶部。
- 第一代 Rhino 文档页面本身同时出现 `let`、`const` 示例（如 `getInstalledApps` 示例用 `let`），但无法从文档确认 1.0.4 默认配置下的运行支持；**未在本阶段实测**。

---

## G. 官方文档中未明确 / 未确认事项汇总

1. `app.launchApp` / `app.getPackageName` 是否支持部分名称（如「光之觉醒」）→ 未说明。
2. `app.launchApp` 返回 `true` 是否代表已成功切到前台 → 未说明，不能当作已打开。
3. `app.getInstalledApps` 返回的 `ApplicationInfo` 有哪些字段（应用显示名、包名如何读取）→ 未列出。
4. `app.launch(packageName)` 失败时是否可能抛异常 → 未说明。
5. `click(x, y)` 是否可能抛异常、是否对游戏全屏界面/前台窗口有限制 → 未说明（只写依赖无障碍服务）。
6. `setScreenMetrics` 是否影响 `images.pixel` 等图片坐标 → 文档只写影响本章节点击类函数，未提图片坐标；为稳妥不调用。
7. 官方无「应用完全加载/就绪」API。
8. `images.findImage` / `images.findMultiColors` 在本机 1.0.4 Rhino 的实际运行支持与 `threshold` 行为 → 文档有签名，但需 Phase 1.2/1.3 实测。