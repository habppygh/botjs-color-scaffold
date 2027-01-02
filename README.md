# Bot.js 图色游戏脚手架（第一代 Rhino 最小版）

GitHub 仓库：https://github.com/habppygh/botjs-color-scaffold

这是一个给 **Bot.js Pro（第一代 Rhino 引擎）** 用的最小图色游戏脚手架。  
目标很简单：**能启动游戏、能截图、能找颜色、能找图、能点坐标、能 OCR 文字，并按命名按钮完成真实业务流程**，而且每个文件都很短，方便你直接改。

---

## 1. 这个项目能做什么、不能做什么

**现在能用：**

- 自动处理系统截图授权弹窗
- 按应用名称启动游戏（支持只写一部分名字，如「光之觉醒」）
- 名称启动失败时，降级用包名启动
- 启动后等待一段时间让游戏加载（默认 20000 毫秒，可改）
- 截图并保存成 PNG
- 读取某个坐标的像素颜色、判断某点是不是指定颜色
- 多点找色：按「基准颜色 + 周围几个点的相对位置和颜色」找坐标
- 多点找色引擎 V1：命名颜色模板查找（`findByName`，Phase 2.6.1 已通过设备实测）、综合图色助手格式 1 / 格式 2 解析导入（已通过 Phase 2.1 设备实测）
- 定点多点比色：判断指定坐标及偏移点颜色是否匹配（`detectsMultiColors`，已通过 Phase 2.4.1 设备验证）
- 命名模板定点比色：按 `COLOR_TEMPLATES` 模板名在指定坐标做多点比色（`detectsByName`，已通过 Phase 2.5.2 设备实测）
- 模板找图：拿一张小图（模板）到大图里找它在哪里
- 按坐标点击一次
- 按钮级封装：`button.js` 提供 `find` / `click`，支持 Helper 字符串、**命名按钮模板**（`进入游戏`、`获得额外奖励`、`免费`）和 `options.threshold` 覆盖
- OCR 会话封装：`ocr.js` 加载官方 MLKitOCR 插件，`detect(crop)` 原样返回原生数组，`release()` 幂等释放（Phase 3.2 设备运行时探测通过）
- 实战业务链：`main.js` 已实现并真机跑通「启动游戏 → 点击进入游戏 → 等 5 秒 → 轮询等待左上角适龄提示蓝色背景消失 → 只读轮询最多 30 秒查找/点击获得额外奖励（每秒新截图；Phase 3.4.70 慢加载等待）→ 查找/点击免费」，关键点击前后自动截图并写 OCR/结果证据

**现在不能做 / 没做：**

- 不依赖 Node.js 第二代 API，全部走第一代 Rhino API
- 不做 OCR 置信度过滤、文字纠错、坐标换算或自动降级到内置 `$ocr`
- 不做「启动加载完成」的自动等待优化（启动后按 `LAUNCH_WAIT_MS` 固定等待，再轮询「进入游戏」按钮）
- 不做多分辨率自动适配（本脚手架按 720×1280 的 MuMu 模拟器验证）
- 换游戏时 `APP_NAME`、`PACKAGE_NAME`、模板图、颜色、坐标需要你自己改（都很集中，见下面说明）

---

## 2. 需要准备什么

1. **Bot.js Pro**（第一代 Rhino 引擎；历史图色验证在 1.0.4，Phase 2.8.6 起的截图权限状态查询、自动授权和实际截图验证在宿主 1.0.5 / versionCode 10005 上完成）
2. **MuMu 模拟器 / 安卓设备**（本项目验证环境：MuMu 模拟器，Android 12，720×1280）
3. **开启 Bot.js 的无障碍服务**（点击坐标、读取前台包名和 Activity 都靠它）
4. 目标游戏，例如「次神：光之觉醒」
5. **MLKitOCR 插件**（完整业务链的 OCR 必需）：按 Bot.js 官方文档 `https://docs.botjs.org/rhino/api/plugins/mlkit.html` 安装官方插件，包名 `org.autojs.autojspro.plugin.mlkit.ocr`。本项目的 Phase 3.2 运行时探测已在该包 versionName 1.1 / versionCode 2 上通过；该 APK 的 native 库只有 ARM（arm64-v8a / armeabi-v7a），在 MuMu x86_64 + ARM 转译环境可用，纯 x86_64 且无 ARM 转译的设备尚未验证。
6. 如果用 Bot.js 的 MCP 工作目录跑脚本，把 `main.js`、`auto.js`、`app.js`、`input.js`、`image.js`、`button.js`、`ocr.js` 放在同一个目录（例如 `/storage/emulated/0/botjs/mcp/`）

---

## 3. 九个 JS 文件分别干什么

| 文件 | 作用 | 你什么时候需要改它 |
|---|---|---|
| `main.js` | **总入口**：串起「自动授权 → 启动 → 点击进入游戏 → 等 5 秒并轮询适龄提示消失 → 只读等待/点击获得额外奖励 → 点击免费」的完整实战流程，并保存点击前后截图/OCR 证据；门禁与 G2/G3 逻辑委托共享核心 `flow-core.js` | 想改主流程时 |
| `flow-core.js` | **共享核心（Phase 3.4.71）**：按钮规则、截图/坐标/OCR 安全门禁、`controlledClick`、G2 查找与 G3「免费」流程；生产代码唯一 `inputTools(gate.x, gate.y)` 调用点 | 改门禁/共享业务逻辑时 |
| `resume.js` | **安全续测入口（Phase 3.4.71）**：设备已停在放置奖励弹窗时只续做 G2「获得额外奖励」→ G3「免费」；不启动游戏、不发起授权、不执行 G1、不做 G2 30 秒等待 | 需要从当前弹窗续测时 |
| `auto.js` | 自动点掉系统截图授权弹窗，拿到截图权限 | 一般不用改 |
| `app.js` | 启动游戏：顶部配置应用名/包名/等待时间；先按名字启动，失败再按包名降级 | **换游戏时改这里** |
| `input.js` | 坐标点击：调用官方 `click(x, y)`，只负责点，不负责找坐标 | 一般不用改 |
| `image.js` | 图像识别：多点找色 `findMultiColors`、定点多点比色 `detectsMultiColors`、按名称找色 `findByName`、按模板名定点比色 `detectsByName`、综合图色助手格式解析 `parseHelperFormat`、模板找图 `findImage` | 新增按钮颜色模板、改颜色参数时改这里 |
| `button.js` | 按钮级封装：`find(img, data, options)` / `click(img, data, options)`，支持 Helper 字符串和**命名按钮模板**（`进入游戏`、`获得额外奖励`、`免费`），找不到不点击 | 新增/调整按钮时改这里 |
| `ocr.js` | OCR 会话封装：`create()` 加载官方 MLKitOCR 插件，`detect(crop)` 返回原生识别数组，`release()` 释放会话 | 一般不用改 |

---

## 4. 第一次运行怎么授权

1. 在 Bot.js Pro 里开启 **无障碍服务**（保持 running / connected）。
2. 打开包含 `main.js` 的脚本目录，运行 `main.js`。
3. 第一次运行会弹出系统的「录制或投放」截图授权弹窗：
   - `auto.js` 会自动找到「立即开始 / 允许 / 统一」按钮并点击，无需人工点；
   - 如果没自动点掉，先用 ADB 截图查看当前弹窗是什么，再修脚本；不要停下来等用户手动点；
4. 授权成功后，`main.js` 会继续启动游戏、等待加载、截图。

> 运行 `main.js` 时如果游戏已经在运行，它也可能会直接检查当前前台。为了看到完整启动过程，可以先回到模拟器桌面再运行。

---

## 5. 换游戏时改哪里

只改 **`app.js` 最上面** 这三行：

```js
let APP_NAME = "光之觉醒";                  // 应用名，可只写一部分
let PACKAGE_NAME = "com.ninestudio.qycs.cn"; // 包名（用于查完整名和失败降级）
let LAUNCH_WAIT_MS = 20000;                  // 启动后等多久（毫秒）
```

说明：

- `APP_NAME` 可以只写一部分。比如写「光之觉醒」，程序会先用 `PACKAGE_NAME` 查到完整名「次神：光之觉醒」，再检查完整名里包不包含「光之觉醒」。
- `PACKAGE_NAME` 目前需要你**手填**。查看方法：电脑执行 `adb shell pm list packages | findstr 关键词`，或手机设置 → 应用信息里看包名。
- 以后换游戏，通常还要换你的**坐标、颜色、模板图**（找图模板要按新游戏重新截图裁剪）。
- `LAUNCH_WAIT_MS` 按游戏加载速度改：画面出来得慢就调大，比如 30000；快就调小。
- 改完 `app.js` 不用改 `main.js`，`main.js` 会自动拿 `app.js` 返回的等待时间。

---

## 6. 复制就能用的示范代码

> 下面每段示范都默认脚本和 `auto.js`、`image.js`、`input.js` 在同一个目录。  
> 运行前请确认 Bot.js 无障碍服务已开启。

### 6.1 截图

```js
// 先自动处理截图权限
let autoGrant = require("auto.js");
if (!autoGrant()) {
    log("截图权限申请失败");
    exit();
}

// 方式一：拿到内存里的 Image 对象（用来读像素、找色、找图都方便）
// 注意：captureScreen() 返回的 Image 不要调用 recycle()
let img = captureScreen();

// 方式二：直接保存成 PNG 文件（不需要再创建 Image，也不需要 recycle）
let dir = engines.myEngine().cwd();
captureScreen(dir + "/screen.png");
```

### 6.2 读取一个像素的颜色

```js
let autoGrant = require("auto.js");
if (!autoGrant()) exit();

let img = captureScreen(); // 不要 recycle 它

let color = images.pixel(img, 360, 640);
log("像素颜色: " + colors.toString(color));
```

### 6.3 判断某个坐标是不是指定颜色

```js
let autoGrant = require("auto.js");
if (!autoGrant()) exit();

let img = captureScreen(); // 不要 recycle 它

// images.detectsColor(图片, 目标颜色, x, y, 阈值, 匹配算法)
// threshold=0 表示必须完全相等；"diff" 为差值匹配
let matched = images.detectsColor(img, 0x55B435, 270, 935, 0, "diff");
log("颜色是否匹配: " + matched);
```

### 6.4 多点找色

```js
let autoGrant = require("auto.js");
if (!autoGrant()) exit();

let imageTools = require("image.js"); // 里面有 findMultiColors 和 findImage

// 先截图（captureScreen 返回的 Image 不需要 recycle）
let img = captureScreen();

// 基准点颜色 #55B435，再检查它右边、下边、左边、上边是不是同样颜色
let p = imageTools.findMultiColors(
    img,
    0x55B435,
    [
        [1, 0, 0x55B435],
        [0, 1, 0x55B435],
        [-1, 0, 0x55B435],
        [0, -1, 0x55B435]
    ],
    { threshold: 0 }
);

if (p != null) {
    log("找到多点颜色，坐标: (" + p.x + ", " + p.y + ")");
} else {
    log("没有找到");
}
```

说明：`findMultiColors` 返回的是**基准点**的位置，不是最后一个点的位置；返回 `null` 表示没找到。
`colors` 里的每一项是 `[相对基准点的 x 偏移, 相对基准点的 y 偏移, 颜色]`。

### 6.5 模板找图

准备模板：把 `evidence/phase-1.3-login-button-template.png` 复制到手机脚本目录，改名为 `login-button.png`（或者你自己的截图裁剪后放同目录）。

```js
let autoGrant = require("auto.js");
if (!autoGrant()) exit();

let imageTools = require("image.js");
let dir = engines.myEngine().cwd();

let img = captureScreen(); // 大图，不要 recycle

// 读取模板：images.read() 读的图片用完必须 recycle()
let template = images.read(dir + "/login-button.png");
if (template == null) {
    log("模板图片读取失败");
    exit();
}

let p = imageTools.findImage(img, template, { threshold: 0.9 });

if (p != null) {
    log("找到模板，左上角坐标: (" + p.x + ", " + p.y + ")");
} else {
    log("没有找到模板");
}

template.recycle(); // 必须释放
```

### 6.6 点击一个坐标

```js
let input = require("input.js");

// 点击屏幕坐标 (360, 925)，返回官方 click() 的结果（boolean）
let ok = input(360, 925);
log("点击结果: " + ok);
```

### 6.7 找到按钮后点击按钮中心

模板找图返回的是模板**左上角**坐标，要点按钮中心，就加上模板宽高的一半：

```js
let autoGrant = require("auto.js");
if (!autoGrant()) exit();

let imageTools = require("image.js");
let input = require("input.js");
let dir = engines.myEngine().cwd();

let img = captureScreen(); // 不要 recycle
let template = images.read(dir + "/login-button.png");
if (template == null) {
    log("模板读取失败");
    exit();
}

let p = imageTools.findImage(img, template, { threshold: 0.9 });

if (p != null) {
    let centerX = p.x + template.getWidth() / 2;
    let centerY = p.y + template.getHeight() / 2;
    log("找到按钮，点击中心: (" + centerX + ", " + centerY + ")");
    input(centerX, centerY); // 点击一次
} else {
    log("没找到按钮，不点击");
}

template.recycle(); // 必须释放
```

### 6.8 离线读一张已有图片（不重新截图）

```js
let dir = engines.myEngine().cwd();
let img = images.read(dir + "/screen.png"); // images.read 的图片必须 recycle

if (img == null) {
    log("图片读取失败");
    exit();
}

log("图片尺寸: " + img.getWidth() + "x" + img.getHeight());

let color = images.pixel(img, 270, 935);
log("像素颜色: " + colors.toString(color));

img.recycle(); // 必须释放
```

---

## 7. 多点找色引擎 V1（Phase 2.0）

> 这一节是 Phase 2.0 新加的多点找色封装，已在 Phase 2.1 通过设备实测。Phase 2.4 新增的定点多点比色封装已在 Phase 2.4.1 通过设备验证；Phase 2.5 新增的命名模板定点比色 `detectsByName` 已在 Phase 2.5.2 通过 Rhino 设备实测；Phase 2.6.1 已验证 `findByName` 命名模板搜索可在第一代 Rhino 中返回有效坐标。

### 7.1 怎么增加一个命名颜色模板

打开 `image.js` 最上面的 `COLOR_TEMPLATES`，照着已有格式加一项即可：

```js
let COLOR_TEMPLATES = {
    "登录按钮_绿": {
        firstColor: "#55b435",
        colors: [
            [1, 0, "#55b435"],
            [0, 1, "#55b435"],
            [-1, 0, "#55b435"],
            [0, -1, "#55b435"]
        ],
        region: [0, 0, 720, 1280],
        threshold: 0
    },
    "关闭按钮": {
        firstColor: "#ff3333",
        colors: [
            [10, 0, "#ffffff"],
            [0, 10, "#000000"],
            [10, 10, "#ffff00"]
        ],
        region: [0, 0, 720, 1280],
        threshold: 10
    }
};
```

- `firstColor`：基准点颜色，写 `#rrggbb` 或 `0xRRGGBB` 都可以（模板里建议统一写 `#rrggbb`）。
- `colors`：每个元素是 `[相对基准点的 x 偏移, y 偏移, 颜色]`，不能为空。
- `region`：`[x, y, width, height]`，四个整数，不能超出 720×1280。
- `threshold`：0～255 的数字，越小越严格；本阶段不会自动改它。
- `"关闭按钮"` 只是演示数据，换成你自己的真实颜色点就行。

### 7.2 按名称查找

```js
let imageTools = require("image.js");
let img = captureScreen(); // 不要 recycle

let p = imageTools.findByName(img, "登录按钮_绿");

if (p != null) {
    log("找到，基准点坐标: (" + p.x + ", " + p.y + ")");
} else {
    log("没找到");
}
```

- 返回原生 `Point` 或 `null`，不自动点击。
- 模板名字不存在会直接 `throw Error`（明确报错），不会静默返回 `null`。
- 设备验证：Phase 2.6.1 已在 Bot.js Pro 1.0.4 第一代 Rhino 实测通过（17 项通过 / 0 失败）；实测使用既有历史截图 `phase-1.1-before-click.png`，返回有效 `Point`（本次实际返回 `(262, 924)`，只是这张历史截图的结果，不是固定坐标）。

### 7.3 直接传入颜色参数（原始入口）

```js
let p = imageTools.findMultiColors(
    img,
    "#0059c7",
    [
        [58, 16, "#ffffff"],
        [5, 38, "#0059c7"],
        [85, 42, "#f1f0fa"]
    ],
    {
        region: [399, 859, 185, 142],
        threshold: 26
    }
);
```

- 也兼容之前验证过的数字颜色写法（如 `0x55B435`）。
- `options.region` 可以省略（省略就是整图搜索）；传了就必须是合法 region。
- `threshold` 按你传的原值使用，不会擅自修改。

### 7.4 导入综合图色助手格式 1（大漠格式）

```js
let text1 = 'new array("dm/449/909","399,859,584,1001","0059c7","58|16|ffffff,5|38|0059c7,85|42|f1f0fa",0.9,1)';
let config1 = imageTools.parseHelperFormat(text1);
```

得到的标准化结果：

```js
{
    firstColor: "#0059c7",
    colors: [
        [58, 16, "#ffffff"],
        [5, 38, "#0059c7"],
        [85, 42, "#f1f0fa"]
    ],
    region: [399, 859, 185, 142],
    threshold: 26,
    meta: { format: "dm", source: "dm/449/909", extra: "1" }
}
```

- **region 换算**：`"399,859,584,1001"` 是左上角 `(399, 859)` 和右下角 `(584, 1001)`，所以宽 = `584 - 399 = 185`，高 = `1001 - 859 = 142`，转成 `[399, 859, 185, 142]`。
- **threshold 换算**：`0.9` 是相似度，`threshold = round(255 - 0.9 × 255) = 26`。
- 最后的 `1` 放在 `meta.extra` 里保留，不作为 Bot.js 参数。
- `dm/449/909` 放在 `meta.source` 里保留，不参与找色。

### 7.5 导入综合图色助手格式 2（Auto.js 风格）

```js
let text2 = '"#0059c7",[[58,16,"#ffffff"],[5,38,"#0059c7"],[85,42,"#f1f0fa"]],{region:[399,859,185,142],threshold:[26]}';
let config2 = imageTools.parseHelperFormat(text2);
```

得到和格式 1 一样的 `firstColor`、`colors`、`region`、`threshold`（`meta.format` 为 `"autojs"`）。

- `region` 已经是 `[x, y, width, height]`，直接使用，不再换算。
- `threshold:[26]` 会转成数字 `26`。
- 所有颜色统一成 `#rrggbb`（小写、带 `#`）。

### 7.6 把解析结果直接拿去识别

```js
let config = imageTools.parseHelperFormat(text1);

let p = imageTools.findMultiColors(
    img,
    config.firstColor,
    config.colors,
    { region: config.region, threshold: config.threshold }
);
```

也可以把 `config` 里的颜色、偏移点、region、threshold 复制进 `COLOR_TEMPLATES`，以后直接：

```js
let p = imageTools.findByName(img, "你的模板名");
```

### 7.7 返回值、失败和图片释放

- 找到：返回原生 `Point`（`p.x`、`p.y` 是基准点坐标）；没找到：返回 `null`。
- 模板名不存在、颜色/偏移坐标/region/threshold 不合法、格式不支持：直接 `throw Error`，错误信息以 `[IMAGE]` 开头，不会返回半成品配置。
- 本阶段不承诺兼容综合图色助手所有平台输出和所有自定义格式，只支持上面两种格式。
- 本阶段不使用 `eval()` / `Function()` 执行输入字符串。
- 图片释放规则不变：`captureScreen()` 不要 `recycle()`；`images.read()` / `images.clip()` 读/裁剪出来的图片用完必须 `.recycle()`（下面第 8 节）。

### 7.8 定点多点比色：detectsMultiColors（Phase 2.4）

`detectsMultiColors` 用来判断**指定坐标**及其周围偏移点的颜色是否匹配，返回原生布尔值 `true` / `false`。它不会搜索整张图，也不会返回坐标或自动点击。

和搜索型多点找色区分：

| 函数 | 功能 | 返回值 |
|---|---|---|
| `findMultiColors` | 在图像中搜索符合条件的位置 | `Point` / `null` |
| `detectsMultiColors` | 判断指定坐标是否符合多点颜色条件 | `boolean` |

固定坐标多点比色示例：

```js
let imageTools = require("image.js");
let img = captureScreen(); // 不要 recycle

let matched = imageTools.detectsMultiColors(
    img,
    262,
    924,
    "#55B435",
    [
        [1, 0, "#55B435"],
        [0, 1, "#55B435"],
        [-1, 0, "#55B435"],
        [0, -1, "#55B435"]
    ],
    {
        threshold: 0
    }
);

if (matched) {
    log("指定位置颜色匹配");
} else {
    log("指定位置颜色不匹配");
}
```

参数与校验：

- `img`：不能为空。
- `x`、`y`：起始点坐标，必须是有限整数，且位于 720×1280 屏幕范围内（`0 <= x < 720`，`0 <= y < 1280`）。
- `firstColor`：基准点颜色，使用现有颜色校验。
- `colors`：偏移点数组，每项 `[dx, dy, color]`，使用现有偏移点校验，不能为空。
- `options`：可选；支持 `threshold`（0~255）和 `region`，使用现有选项校验。
- 参数不合法会抛出以 `[IMAGE]` 开头的错误；不修改传入的 `colors` / `options`；返回原生 `boolean`，不做转换。

### 7.9 命名模板定点比色：detectsByName（Phase 2.5）

```js
let imageTools = require("image.js");
let img = captureScreen(); // 不要 recycle

let matched = imageTools.detectsByName(
    img,
    262,
    924,
    "登录按钮_绿"
);

if (matched) {
    log("检测到登录按钮");
}
```

说明：

- 这是定点比色，不是搜索。
- 坐标由调用方提供。
- 颜色点、基准色和 `threshold` 来自模板。
- 不执行点击操作。
- 设备验证：Phase 2.5.2 已在 Bot.js Pro 1.0.4 第一代 Rhino 实测通过（11 项通过 / 0 失败），返回原生 `boolean`。
- 与 `findByName` 的区别：`detectsByName` 需要调用方提供坐标，只判断该位置是否匹配；`findByName` 在模板的 `region` 内搜索匹配位置，返回 `Point` 或 `null`。

### 7.10 命名按钮模板（`button.js`）

`button.js` 顶部有 `BUTTON_TEMPLATES`，直接按按钮名字查找/点击，不用每次重复粘贴 Helper 字符串：

```js
let buttonTools = require("button.js");
let img = captureScreen(); // 不要 recycle

let info = buttonTools.find(img, "获得额外奖励");
if (info.found) {
    let result = buttonTools.click(img, "免费"); // 找不到不会点击
    log("免费点击结果: " + result.clicked);
}
```

当前内置（720×1280 已验证）：

| 按钮名 | 命中位置（实测） | 说明 |
|---|---|---|
| `进入游戏` | `(357, 928)` | 登录页绿色按钮 |
| `获得额外奖励` | `(231, 917)` / 真机 `(229, 922)` | 「放置奖励」弹窗左下青色按钮 |
| `免费` | `(358, 869)` | 「额外奖励」弹窗下方青色按钮（Phase 3.4.66 新增） |

- 第三个参数依然只允许 `{ threshold: ... }` 覆盖；不传就用模板原始 `threshold: 26`。
- 模板名不存在时，会回退按 Helper 字符串解析；仍不合法则抛出 `[BUTTON]` 开头的明确错误。

---

## 8. Image 图片释放规则（很重要）

| 图片来源 | 要不要 `recycle()` |
|---|---|
| `captureScreen()` 返回的图片 | **不要**，系统自动管理 |
| `captureScreen(path)` 保存的文件 | 不是 Image 对象，不用处理 |
| `images.read(path)` 读进来的图片 | **必须**用完调用 `.recycle()` |
| `images.clip()` 裁剪出来的图片 | **必须**用完调用 `.recycle()` |

一句话：**自己 `read` 或 `clip` 出来的图片要 `recycle()`；`captureScreen()` 出来的千万别 `recycle()`。**

---

## 9. OCR 与完整业务流程（Phase 3.3）

### 9.1 准备 MLKitOCR 插件

OCR 使用 Bot.js 官方 **MLKitOCR** 插件，不从项目内置 `$ocr` 自动降级：

- 官方文档与下载：`https://docs.botjs.org/rhino/api/plugins/mlkit.html`
- 插件包名：`org.autojs.autojspro.plugin.mlkit.ocr`
- 本项目 Phase 3.2 已验证版本：versionName `1.1` / versionCode `2`
- 设备与架构说明见第 2 节第 5 条；Phase 3.3 仅完成静态实现与离线测试，后续 Phase 3.4.66 已在真机跑通完整业务流程，Phase 3.4.67 已恢复点击安全门禁并通过离线回归。

### 9.2 OCR 会话基本用法

`ocr.js` 的接口保持最小：

```js
let ocrTools = require("ocr.js");
let afterImage = captureScreen(); // captureScreen() 返回的图片不要 recycle
let crop = images.clip(afterImage, 290, 290, 140, 50);
let session = null;

try {
    session = ocrTools.create();
    let results = session.detect(crop); // 返回原生 OCRResult 数组

    for (let i = 0; i < results.length; i++) {
        log("OCR[" + i + "] text=" + results[i].text + ", confidence=" + results[i].confidence);
    }
} finally {
    if (crop != null) {
        crop.recycle(); // images.clip 返回的图片必须释放
    }
    if (session != null) {
        session.release(); // 会话释放，幂等
    }
}
```

约定与边界：

- `detect(img)` 直接调用 `nativeOcr.detect(img)`，原样返回原生数组，不构造新结构。
- 原生返回非数组或抛异常时明确报 `[OCR]` 错误，不伪装成功。
- 已释放的会话不能继续 `detect()`；`release()` 可重复调用。
- `region` 不传给 MLKitOCR 的 `detect()`，而是调用方先用 `images.clip()` 裁剪再传入。
- 设备实测的返回数组每项包含 `text`、`confidence`、`bounds`（`android.graphics.Rect`）、`rotation`、`rotationConfidence`、`javaObject`；对裁剪图识别时 `bounds` 是裁剪图局部坐标。
- 不增加置信度过滤、文字纠错、坐标转换，也不直接调用内置 `$ocr`。

### 9.3 `main.js` 当前实战流程（Phase 3.4.66 真机跑通，Phase 3.4.67 已补安全门禁，Phase 3.4.70 已延长 G2 等待并加入精确别名，Phase 3.4.71 已拆分共享核心并新增续测入口）

`main.js` 现在按以下顺序跑真实流程（720×1280）：

1. 调用 `image.js` 的 `ensureScreenCapture()`：已授权直接继续；未授权自动调用 `auto.js` 点掉系统截图授权弹窗并复查。
2. 调用 `app.js` 启动游戏，等待 `launchResult.waitMs`；检查前台包名是 `com.ninestudio.qycs.cn`。
3. 轮询查找命名按钮 `进入游戏`（每秒 1 次，最多 30 次），保存 `enter-before.png`；通过安全门禁后调用 `inputTools` 点击一次。
4. 点击后 2 秒保存 `enter-after-2s.png`；总等待满 5000ms 后，每秒截图检查左上角适龄提示蓝色背景是否消失（最多 90 次），消失时保存 `age-tip-gone.png`。
5. 查找 `获得额外奖励`：适龄提示消失后立即开始，每秒用一张新鲜截图只读调用 `buttonTools.find` 轮询，最多等待 30 秒（Phase 3.4.70；等待循环不调用 `inputTools`）；30 秒仍未找到则保存最后一次截图 `extra-reward-not-found.png` 并停止。找到则立即返回该次截图并保存 `extra-reward-before.png`，通过安全门禁后调用 `inputTools` 点击一次。
6. 点击后等 2 秒保存 `extra-reward-after-2s.png`，OCR 弹窗区域确认「额外奖励 / 免费」出现后才继续。
7. 查找命名按钮 `免费`（每秒重试，最多 3 次），保存 `free-before.png`，通过安全门禁后调用 `inputTools` 点击一次；2 秒后保存 `free-after-2s.png` 并 OCR 检查是否出现「收到了奖励」；OCR 未确认时标记 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW` 待人工复核，不凭 `clicked=true` 直接宣布成功。
8. 截图目录默认 `/storage/emulated/0/botjs/mcp/.p3465`，结构化结果写入同目录 `flow-result.json`；`finally` 中释放 OCR 会话，捕获的 `captureScreen()` 图片不 `recycle()`，`images.clip()` 裁剪图片立即 `recycle()`。

**Phase 3.4.67 安全门禁（每个按钮统一走 `controlledClick`）：**

- 使用本次新鲜截图，尺寸必须 720×1280；
- `buttonTools.find()` 只读定位必须 `found=true`、`clicked=false`，坐标必须是整数且落在该按钮有效内区；
- 点击前对同一张截图做 OCR：`进入游戏` 只允许精确「进入游戏」；`获得额外奖励` 只允许精确「获得额外奖励」或已知两个精确误识别别名「获得额外奖动」（Phase 3.4.66）、「获得颜外奖励」（Phase 3.4.69 真机停后截图离线观察，Phase 3.4.70 纳入白名单）；`免费` 只允许精确「免费」；目标必须唯一命中且文字框在按钮内区；
- OCR 裁剪图与 OCR 会话必须在点击前释放，任何释放异常都阻断点击；
- 真正调用 `inputTools(x, y)` 前再次检查 `currentPackage()` 是否等于目标包名；
- `inputTools` 是唯一真实输入调用点；每个按钮最多点击一次，返回 false 或抛异常都不补点、不重试。

Phase 3.4.66 真机结果：`FLOW_SUCCESS`，`enterClickCount=1`、`extraClickCount=1`、`freeClickCount=1`；点击「免费」后 2 秒截图出现「收到了奖励」、金币 71.28A、物品 ×7，货币由 4.26B 变为 4.33B。Phase 3.4.67 未执行设备输入（0 次），仅用归档截图做离线正负向和 Node vm 门禁回归，18 PASS / 0 FAIL。

**Phase 3.4.71 共享核心 `flow-core.js` 与安全续测入口 `resume.js`：**

- `flow-core.js`：把按钮规则 `BUTTON_RULES`、截图尺寸/坐标/OCR 门禁、`controlledClick`、G2 等待与 G3「免费」流程抽成共享核心，通过 `create(...)` 注入 `image/button/ocr/input` 模块；生产代码仍只有核心内唯一一处 `inputTools(gate.x, gate.y)` 调用，`buttonTools.click` 仍为 0 处。
- `main.js`：完整流程入口保持不变，仍从截图权限 → 启动游戏 → G1「进入游戏」→ 适龄提示消失 → G2 30 秒只读等待 → G3 跑完整链路；内部改调 `flow-core.js`，按钮判断条件与原有行为不变。
- `resume.js`：专用续测入口，设备已停在放置奖励弹窗时只做 G2「获得额外奖励」→ G3「免费」；不加载 `app.js`、不启动/重启游戏、不调用截图授权封装或 `auto.js`、不执行 G1、不等待适龄提示、不做 G2 30 秒等待、不自动回退 `main.js`。
- 续测入口在**同一引擎**内先调用一次 `imageTools.ensureScreenCapture()`：已授权时直接返回 `true`（不触发 auto）；未授权时由它内部调用现有 `auto.js` 自动点击系统截屏授权弹窗并复查权限；只有严格返回 `true` 才继续，返回 false/异常/非 true（如字符串/数字）一律 `SCREEN_CAPTURE_PERMISSION_FAILED` 停止且不重试、不截图、不输入（Phase 3.4.73）。随后用 `currentPackage()` 确认前台包名；G2 只做一次新鲜截图只读 `buttonTools.find` 即时查找（未命中不等待、0 输入），弹窗确认后才查找 G3「免费」，点击上限为「获得额外奖励」1 次 + 「免费」1 次（进入游戏 0 次、确定 0 次、其他未知按钮 0 次）。
- 离线回归：新增 `tests/phase-3.4.71-resume-g2-g3.js` 最早 26 PASS / 0 FAIL，旧 `phase-3.4.70` 回归 20 PASS / 0 FAIL、`phase-3.4.67` 回归 18 PASS / 0 FAIL；Phase 3.4.74 适配后 `phase-3.4.71` 回归为 **40 PASS / 0 FAIL**（合计 **78 PASS / 0 FAIL**；旧测试仅做最小 harness 适配以加载真实 `flow-core.js`，断言未放宽）。
- **Phase 3.4.74 G2 OCR 尾随半角逗号定向规范化（静态阶段）**：`flow-core.js` 的 G2 门禁仅对完整等于 `获得颜外奖励,` 的原始 OCR 做唯一精确映射 `获得颜外奖励,` → `获得颜外奖励`（仅 `buttonName === "获得额外奖励"` 生效，不用于 G1/G3），其余文本一律原样保留；`flowResult.ocr` 同时记录 `texts`（原始）与 `normalizedTexts`（规范化后），门禁记录保留 `ocrText`（规范化）与 `ocrRawText`（原始）；规范化后仍必须精确唯一命中（`matchCount===1`）、文字框在原有按钮内区、同一张新鲜截图找色有效、尺寸/资源释放/包名门禁不变；`获得颜外奖励，`、`获得颜外奖励,,`、`获得颜外奖励。`、`获得颜外奖励!`、带前后空格等变体全部阻断，两个目标命中即阻断。离线回归 40+20+18=78 PASS / 0 FAIL，旧 66 个阶段对象不变，尚未部署/真机执行，等待独立复核。

**Phase 3.4.75 G3 奖励延迟确认窗口（静态阶段，仅 `flow-core.js` 生产改动）：**

- 真机 Phase 3.4.74 暴露：G3「免费」点击后 2 秒截图/OCR 时虚拟机尚未刷新出奖励结算画面，脚本按原 2 秒单帧逻辑标记 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，执行后只读 ADB 截图实际已显示「收到了奖励」。按 ChatGPT Phase 3.4.75 任务书，先只做静态修改与离线回归，不操作设备、不点结算画面「确定」。
- `flow-core.js`：G3 点击成功后从点击成功时刻起算，最多 **30 秒**只读观察（包含首次 2 秒等待，不是 2+30 秒）。首次仍在 2 秒后取第 1 帧；未确认则每隔 1 秒重新 `takeShot()` 取全新截图并 `observeOcrCrop()` 做 OCR，最多 29 帧（2s..30s），同时用墙钟 30 秒截止时间约束慢 OCR/慢设备。每一帧独立保存为 `free-after-<second>s` 并记录 `seq / elapsedMs / screenshotPath / screenshotSaved / ocrRawTexts / ocrCurrencyTexts / ocrDetectError / ocrReleaseErrors / receivedRewardText` 到 `businessState.freePostObservationFrames[]`，同时继续写入 `flowResult.ocr[]` 与 `flowResult.screenshots[]`；不再只保留最后一帧。
- 奖励确认仍只允许 `String(text).trim() === "收到了奖励"` 精确命中，不增加模糊匹配、近似别名或金币/物品/按钮消失等替代成功条件；任一帧 OCR detect 异常或 crop/session 资源释放失败立即停止观察转人工复核；满 30 秒未确认则 `WINDOW_TIMEOUT_30S` + `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`。观察阶段不产生任何输入、不重新点击「免费」、不点击「确定」，`inputTools(x,y)` 仍唯一一处且只在 `flow-core.js`。
- 离线回归（Node vm + 虚拟时钟，不碰设备）：`tests/phase-3.4.71-resume-g2-g3.js` 新增 16 项，变更为 **56 PASS / 0 FAIL**；旧 `phase-3.4.70` **20 PASS / 0 FAIL**、旧 `phase-3.4.67` **18 PASS / 0 FAIL**；合计 **94 PASS / 0 FAIL**。覆盖 2/3/10/30 秒精确确认成功、30 秒超时人工复核、近似文本不得成功、detect 异常/ session 释放失败/裁剪图释放失败立即转人工、多帧全新截图与逐帧释放资源、观察期间 0 输入、G3 仍只点 1 次、慢 OCR 仍受 30 秒墙钟约束、G2 确认逻辑与 OCR 规范化保持不变。测试文件哈希 `2c3b011ea68f420516dc35b6b2a7dff4e15c6d44ec4588e6aa4ddb05875209cb`，`flow-core.js` 哈希 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad`。
- 本阶段为纯静态阶段：未连接 ADB、未部署任何文件、未运行 `resume.js`/`main.js`、未申请截图权限、0 真实输入；设备仍保持 Phase 3.4.74 结束状态（停在「收到了奖励」结算画面，「确定」未点击），等待 ChatGPT 独立复核静态阶段后再决定设备阶段。

**Phase 3.4.76 当前结算画面只读核验（只读设备核验，0 真实输入）：**

- 2027-01-02 只读核验：ADB `127.0.0.1:16384` 在线；执行前/恢复后前台均为 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`；ADB 截图 `evidence/phase-3.4.76-before.png` / `phase-3.4.76-recovered.png` 显示游戏仍停在「收到了奖励」结算画面（71.28A、10 件物品、底部绿色「确定」可见），未点击「确定」。
- 设备端文件哈希未变：`flow-core.js=bf23bec3...1923d09`（仍是 Phase 3.4.74 版本，未部署 Phase 3.4.75 新 `flow-core.js`）、`resume.js=51d40e65...4d3fff2`、`main.js=813199ea...31fdf`。MCP `engines op=list`（已配对客户端 `verify-agent`）返回 `isError=false`、`structuredContent={count:0,executions:[]}`，未运行任何游戏脚本。
- 意外插曲：首次 MCP initialize 使用新客户端名 `phase-3476-readonly` 触发 Bot.js「配对请求」弹窗并占据前台（未点允许/拒绝），原始错误与截图已留证；随后用已配对客户端完成只读列表，并用 `adb shell am start -n com.ninestudio.qycs.cn/com.cocos.game.AppActivity` 将既有游戏 task 带回前台（输出 `Activity not started, its current task has been brought to the front`），未重启游戏、未使用 `adb shell input`、无任何点击。恢复后前台与结算画面核对一致。
- 本阶段真实游戏输入 0、`inputTools` 0、`buttonTools.click` 0、`adb shell input` 0、`resume.js`/`main.js` 运行 0、部署 0、截图权限申请 0；证据 15 个文件归档 `evidence/phase-3.4.76-*`，报告第 82 节与证据 JSON `phase_3476_current_settlement_readonly_verification` 已更新。

**Phase 3.4.77 当前结算画面「确定」单次受控点击（真机 PASS，真实游戏输入 1 次）：**

- ChatGPT 复核 Phase 3.4.76 PASS 并下发 Phase 3.4.77，最多一次真实输入。点击前只读确认：ADB `127.0.0.1:16384` 在线；前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）；最新 ADB 截图 `evidence/phase-3.4.77-pre-click-adb.png` 为 720×1280、SHA-256 `02dc14ab...55f90b`；仍显示「收到了奖励」、71.28A、10 件奖励物品（各数量与 Phase 3.4.76 一致）、底部绿色「确定」清晰可见且无弹窗遮挡。
- 按钮边界从该新鲜截图实测：绿色填充 bbox `[256,999,463,1073]`、中心 `(359,1036)`。通过 MCP `engines op=run` 内联第一代 Rhino 执行 `phase-3.4.77-confirm-once`（未部署任何 JS 文件，未调用 run_file/主流程），脚本仅做 `currentPackage()` 检查 → `require("/storage/emulated/0/botjs/mcp/input.js")`（设备端 input.js 哈希 `1f6ba564...b52d8`）→ **恰好一次** `inputTools(359,1036)` → 记录结果。MCP：executionId=7、status=finished、durationMs=1012、consoleCount=4、consoleTruncated=false、isError=false；控制台仅一条 `[INPUT] 点击坐标: (359, 1036)` 与一条 `[INPUT] 点击结果: true`，脚本结果 `inputCallCount=1`、`clickInvocationCount=1`、`clickReturn=true`、`clickError=null`、`requireErrors=[]`、`status=CLICK_ONCE_RETURNED_TRUE`。
- 点击后只读 ADB 截图（实际捕获时间为实际耗时，不伪造 2 秒整）：`evidence/phase-3.4.77-after-click-1s.png`（距脚本 endedAt 约 1109ms，357772 bytes，SHA-256 `cb21da56...dab970`）和 `evidence/phase-3.4.77-after-click-observed.png`（距 endedAt 约 26188ms，345062 bytes，SHA-256 `a3561a97...464a33`）；`evidence/phase-3.4.77-final-state.png`（346359 bytes，SHA-256 `25ef8f76...13a1d0`）。目视确认「收到了奖励」结算弹窗消失，返回游戏主界面并出现「放置奖励」弹窗：收集45分钟、金币 8.91A、速率 180/m、5 件物品数量 1/2/1/1/1、底部灰色「30分钟 下次额外领奖」与绿色「确定」。未点击该弹窗任何按钮。
- 点击前后前台 Activity 均为 AppActivity(t425)，设备端 `input.js/flow-core.js/resume.js/main.js` 哈希逐字节未变（`flow-core.js` 仍为旧版 `bf23bec3...1923d09`，Phase 3.4.75 新 `577374...b2cad` 仍未部署）；MCP `engines op=list` 点击后 `count=0,executions=[]`。计数：真实游戏输入 1/1、`input.js` 1/1、第一代 `click` 1/1、`adb shell input` 0、`main.js`/`resume.js`/`flow-core.js` 业务运行 0、部署 0、重试/补点/第二次点击 0、截图权限申请 0、新 MCP 配对客户端 0（全程使用已配对 `verify-agent`）。
- 归档：16 个 `evidence/phase-3.4.77-*` 证据、报告第 83 节、证据 JSON revision `3.4.77`（新增 `phase_3477_settlement_confirm_single_click`，旧 70 个阶段对象逐字段不变）；**当前设备停在「放置奖励」弹窗（45分钟/8.91A/5件物品），是 Phase 3.4.78 部署新 `flow-core.js` 并运行一次 `resume.js` 的稳定起始状态。**

**Phase 3.4.78 部署 Phase 3.4.75 `flow-core.js` 并单次 `resume.js` 端到端续测（BLOCKED：起始画面门禁未通过，未部署/未运行/0 输入）：**

- ChatGPT 复核 Phase 3.4.77 PASS（指出点击后截图时序偏差但无伪造；观察时序偏差不改变唯一点击 PASS）并下发 Phase 3.4.78。任务书要求先只读确认当前「放置奖励」弹窗存在 G2 目标按钮「获得额外奖励」，否则必须 BLOCKED，不得把绿色「确定」当 G2 目标、不得点击「确定」。
- 2027-01-02 只读门禁：ADB `127.0.0.1:16384` 在线；前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）；新鲜 ADB 截图 `evidence/phase-3.4.78-pre-check.png` 720×1280、346939 bytes、SHA-256 `8377dec5...9882e37`；画面为游戏主界面上的「放置奖励」弹窗（收集45分钟、8.91A、180/m、5 件物品 1/2/1/1/1），底部只有灰色「24分钟 下次额外领奖」和绿色「确定」，**没有「获得额外奖励」按钮/文字，也无其他 G2 目标**。MCP `engines op=list`（verify-agent）`isError=false, count=0, executions=[]`；设备端 `flow-core.js=bf23bec3...1923d09` 仍旧版，`resume.js=51d40e65...4d3fff2`、`main.js=813199ea...31fdf`、`image.js/button.js/input.js/ocr.js/auto.js/app.js` 均与仓库已审核哈希一致（原始哈希 `evidence/phase-3.4.78-device-hashes-before.txt`）。
- 按任务书判定 **BLOCKED**：未部署 Phase 3.4.75 新 `flow-core.js`（`577374...b2cad` 仍未上设备）、未运行 `resume.js`/`main.js`、未申请截图权限、未点击任何按钮、未执行 `adb shell input`；0 真实输入、0 部署。设备保持「放置奖励」弹窗未动。证据 5 个 `evidence/phase-3.4.78-*`、报告第 84 节、证据 JSON revision `3.4.78`（新增 `phase_3478_start_gate_blocked_no_g2_target`，旧 71 个阶段对象不变）。

**Phase 3.4.79 放置奖励弹窗只读调查与 G2 入口定位（只读，0 输入，结论 `G2_PATH_IDENTIFIED_BUT_ACTION_NOT_AUTHORIZED`）：**

- 全程只用 ADB 只读查询/截图、离线 OCR/像素分析、仓库历史证据检索和 `verify-agent` 的 MCP `engines op=list`；`real_game_input_count = 0 inputTools_call_count = 0 buttonTools_click_count = 0 adb_shell_input_count = 0 business_script_run_count = 0 deploy_count = 0`，未部署、未运行任何业务脚本、未申请截图权限。
- 当前只读截图 `evidence/phase-3.4.79-current.png`（720×1280，337618 bytes，SHA-256 `6ddb027a...bd90ea43`，保存于 `2027-01-02T16:10:25.190Z`）显示主界面上的「放置奖励」弹窗：收集45分钟、8.91A、180/m、5 件物品（1/2/1/1/1）；左下灰色按钮 OCR「19分钟」`[187,881,271,912]` +「下次额外领奖」`[154,913,311,945]`（灰填充 bbox `[125,873,334,949]`），右下绿色「确定」`[459,895,521,931]`（绿填充 `[386,874,593,948]`）；**没有任何 G2「获得额外奖励」文字/候选按钮**。全屏 OCR 30 项原始文本+坐标归档于 `evidence/phase-3.4.79-ocr-current-table.txt` / `-ocr-current.json` / `-ocr-all.json`。
- 历史对照：3.4.73/3.4.74 G2 画面就是同一「放置奖励」弹窗，但左下是青色「获得额外奖励」`[149,897,311,929]`、无倒计时；3.4.68 在 G2/G3 领取后出现灰色「43分钟 下次额外领奖」无 G2，3.4.69 冷却结束后同一弹窗重现「获得额外奖励」。倒计时在 3.4.77（15:59:06Z 30分钟）→3.4.78（16:05:51Z 24分钟）→3.4.79（16:10:25Z 19分钟）期间按分钟递减，证明当前是额外奖励活跃冷却态。
- 按钮语义：绿色「确定」历史仅在 3.4.35.1 被点击一次（`inputTools(487,910)` 返回 true），5 秒后「放置奖励」弹窗关闭回主界面（前后截图 `phase-3.4.79-hist-3.4.35.1-confirm-before/after.png`，MAE 71.751），**不会进入 G2**；是否同时领取基础奖励/消耗资源/改变进度未证明，冷却态下行为也未实测，按任务书标 `UNKNOWN_ACTION`。灰色倒计时按钮无任何历史点击证据，功能/禁用语义未知 = `UNKNOWN_ACTION`。两者均未点击。
- 路径建议：优先零输入等待冷却结束（按 16:10:25Z 的 19分钟读数与外推，保守建议不早于 `16:33Z`）后只读复查当前弹窗左下是否自动刷新出「获得额外奖励」；历史证据不支持「必须点击绿色确定才能进 G2」。若原弹窗不自动刷新，再由 ChatGPT 单独决定/授权一次界面操作或重新进入流程，之后才部署 Phase 3.4.75 新 `flow-core.js` 并受控执行 G2→G3。
- 设备端九文件哈希与 Phase 3.4.78 完全一致（`flow-core.js=bf23bec3...1923d09` 仍旧版、新 `577374...b2cad` 仍未部署；`resume.js` / `main.js` / 其余六文件未变）；MCP `engines list` count=0。证据 15 个 `evidence/phase-3.4.79-*`、报告第 85 节、证据 JSON revision `3.4.79`（新增 `phase_3479_readonly_g2_entry_investigation`，旧 72 个阶段对象不变）。

**Phase 3.4.80 冷却结束等待与 G2 自动刷新只读确认（只读，0 输入，结论 `G2_VISIBLE_AFTER_COOLDOWN`）：**

- 全程只用 ADB 只读查询/screencap、离线 OCR/像素分析与 `verify-agent` 的 MCP `engines op=list`；`real_game_input_count = 0 inputTools_call_count = 0 buttonTools_click_count = 0 adb_shell_input_count = 0 business_script_run_count = 0 deploy_count = 0`，未部署、未运行任何业务脚本、未申请截图权限、未重启/关闭游戏。
- 阶段开始 `2027-01-02T16:24:09.906Z`；起始截图 `evidence/phase-3.4.80-start.png`（353048 bytes，SHA-256 `935aca6f...d809cd`，`16:24:13.295Z`）确认为原「放置奖励」弹窗（收集45分钟/8.91A/180/m/5物品），左下灰色倒计时 `6分钟` `[192,879,267,914]` + `下次额外领奖`，右下绿色 `确定`，无 G2。设备九文件哈希与 3.4.79 一致（`flow-core.js=bf23bec3...1923d09` 仍旧版，新 `577374...b2cad` 未部署）；MCP `engines list` count=0。
- 只读等待每约 60 秒一次 ADB 截图+离线 OCR（监控脚本首次启动把上方 `收集45分钟` 误当倒计时读数；已停止并隔离原始样本至 `evidence/phase-3.4.80-pre-fix-attempt/`，仅修正离线分类器排除“收集”与限定左下按钮区域后重启，未改游戏状态/无输入）：poll-01 `16:26:37Z` `4分钟` → poll-02 `16:27:38Z` `3分钟` → poll-03 `16:28:38Z` `2分钟` → poll-04 `16:29:37Z` `1分钟` → poll-05 `16:30:38Z` `27秒钟` → **poll-06 `16:31:38Z` 左下自动刷新为青色 `获得额外奖励` `[149,897,311,929]` 0.8553 + `确定`，无倒计时/`下次额外领奖`**。终态 `2027-01-02T16:31:41.238Z` 记录 `G2_VISIBLE_AFTER_COOLDOWN`（`poller-result.json`），poller 立即停止。
- 终态截图 `evidence/phase-3.4.80-final.png`（720×1280，339821 bytes，SHA-256 `672b653b...5be4252`，`16:31:38.396Z`）；全屏离线 OCR 27 项归档于 `-final-ocr.json` / `-final-ocr-table.txt`。像素测量：G2 青色按钮填充 bbox `[126,874,333,948]`、6985px、中心 `(230,911)`，样例 RGB `[72,224,198]`；`确定` 绿色填充 `[386,874,593,948]`、中心 `(490,911)`。与 3.4.79 灰色冷却按钮填充 `[125,873,334,949]`、中心 `(229,911)` 同位，证明是同一「放置奖励」弹窗左下按钮原地自动刷新为 G2，而非其他界面。本阶段未点击任何控件，设备保留 G2 画面等待下一阶段审核。
- 归档 35 个文件（含 `phase-3.4.80-polls/` 六个轮询截图+OCR、`phase-3.4.80-pre-fix-attempt/` 修正前样本）、报告第 86 节、证据 JSON revision `3.4.80`（新增 `phase_3480_cooldown_wait_g2_refresh_confirmation`，旧 73 个阶段对象不变）。下一步申请 Phase 3.4.81：部署 Phase 3.4.75 新 `flow-core.js` 并受控单次 `resume.js` 续测 G2→确认额外奖励弹窗→G3 免费→确认收到奖励，G2/G3 每次最多点击一次、不重试不补点、点击前后留存新鲜截图/OCR 对比。

**Phase 3.4.81 部署新版 `flow-core.js` 并单次续测 G2 → G3（真实点击 2 次，最终 `FLOW_SUCCESS`）：**

- 基线 HEAD `bee4ccaa695c0d569eedb82fb749f6ff92d56dcd`。执行前只读核对 ADB 在线、前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）、设备九文件哈希与 3.4.80 一致、`main.js` 只读副本 24363B SHA-256 `813199ea...78131fdf` 保持锁定版、旧 `.p3465` 9 个历史文件完整备份；仅部署新版 `flow-core.js` 一个文件（29275B，SHA-256 `57737451565db67ee0be87281c426746c13c1c4329b8354d5fe83a44914b2cad`），部署后九哈希确认其余八个不变。部署后、运行前补做 MCP `engines list`（`count=0`）与新鲜只读截图 `evidence/phase-3.4.81-pre-run.png`（720×1280、345373B、SHA `0ea14e80...7846e1`）：`放置奖励`、`获得额外奖励` `[149,897,311,929]` 0.8548、`确定`、无倒计时，G2 可见。
- 通过已配对 `verify-agent` 调 MCP `engines op=run_file` **只运行一次** `resume.js`：`isError=false`、`executionId=8`、`status=finished`、`durationMs=35736`、`consoleCount=70`、`consoleTruncated=false`；脚本 `2027-01-02T16:44:32.026Z → 16:45:06.547Z`，最终 **`FLOW_SUCCESS`**、`errors=[]`。R1 `ensureScreenCapture()` 未授权 → `auto.js` 自动授权点击一次系统截屏弹窗「立即开始」返回 true，权限复查通过（`screenshot_permission_requests=1`，系统授权不算游戏输入）；R2 前台包名核对通过；未运行 `main.js`、未调用 `buttonTools.click()`、未用 ADB input。
- **G2「获得额外奖励」**：`buttonTools.find()` 命中 `(231,917)`，点击前截图 `evidence/phase-3.4.81-extra-reward-before.png`（351020B，SHA `63d0647c...dff1978`）；OCR 裁剪 `[100,850,250,120]` 原始 `获得颜外奖励,` 规范化通过，文字框 `[141,895,316,924]` 在按钮内区，资源释放无错；门禁复查找色仍 `(231,917)`；`inputTools(231,917)` 唯一一次返回 `true`（G2 点击 1/1）。等待 2 秒后截图 `evidence/phase-3.4.81-extra-reward-after-2s.png`（363960B，SHA `8da7cfdd...21e675`）：设备内 OCR 裁剪原文 `|额外奖励`、`1.28A`、`免费`，`extraPopupConfirmed=true`；独立离线全屏 OCR 识别 `额外奖励` `[295,301,427,338]` 0.7884、`71.28A` `[344,417,447,450]` 0.7598、`免费` `[331,852,390,885]` 0.6663；目视确认进入「额外奖励」二级弹窗（标题额外奖励、71.28A、10 物品、青色免费、红色 X）。点击前后像素对比 MAE 28.901、变化比例 0.4579，确认点击生效。
- **G3「免费」**：`findFreeWithRetries()` 第 1 轮 `attempt=0` 即命中 `(358,869)`（无重试）；点击前截图 `evidence/phase-3.4.81-free-before.png`（349421B，SHA `8c1bedd5...a6beb8`）；OCR 裁剪 `[280,820,160,90]` 精确 `免费`，框 `[324,851,396,879]` 在按钮内区，释放无错；门禁复查找色仍 `(358,869)`；`inputTools(358,869)` 唯一一次返回 `true`（G3 点击 1/1，无重试/无补点）。G3 后只读观察零输入、未点「确定」。
- **观察确认**：第 1 帧 `free-after-2s.png`（elapsed 2028ms，551956B，SHA `67d00101...c41b10`）设备内裁剪 OCR 原文为 `|收到了奖励`（带前导竖线，不满足精确匹配，`receivedRewardText=false`；独立离线全屏 OCR 已识别 `收到了奖励` `[279,220,442,256]` 0.7825、`71.28A` 0.8259）；第 2 帧 `free-after-9s.png`（elapsed 9986ms，546030B，SHA `9646fa2d...1be893`）设备内 OCR 精确命中 `收到了奖励`，`receivedRewardText=true`、`71.28A`、`确定`；总观察耗时 18470ms，`stopReason=CONFIRMED`，`freePostRewardConfirmed=true`。业务判定以 G3 后精确 OCR「收到了奖励」为准，不把 `inputTools` 返回 true 直接等同业务成功。G3 点击前后像素对比 MAE 65.172、变化比例 0.5440；最终只读截图 `evidence/phase-3.4.81-post-run-final-confirmed.png`（720×1280、532177B、SHA `d4a84c60...a17d7d`，`16:46:27.632Z`）全屏 OCR 29 项含 `收到了奖励` `[279,220,442,256]` 0.7825、`71.28A` `[311,438,412,468]` 0.8552、`确定` `[330,1020,392,1056]` 0.6607，设备停留结算画面，未点击「确定」。
- **计数**：`real_game_input_count = 2`（上限 2）、`inputTools_call_count = 2`（上限 2）、`buttonTools_click_count = 0`、`adb_shell_input_count = 0`、`resume_js_run_count = 1`、`main_js_run_count = 0`、`flow_core_business_run_count = 1`、`deploy_count = 1`、`screenshot_permission_requests = 1`；`G2_click_count=1`、`G3_click_count=1`、`G2_readonly_find_count=2`、`G3_readonly_find_count=2`、`G3_post_observation_frame_count=2`。`flow-result.json` 计数：`enterClickCount=0,extraClickCount=1,freeClickCount=1,screenshotsSaved=5,ocrDetectCalls=5,inputToolsCallCount=2,clicksBlockedByGate=0`。运行后设备九哈希与部署后一致、`flow-core.js=577374...b2cad`，其他八文件未变；旧 `.p3465` 9 文件已完整归档备份到 `evidence/phase-3.4.81-p3465-backup-before/`。归档 48 个 `evidence/phase-3.4.81-*` 文件、报告第 87 节、证据 JSON revision `3.4.81`（新增 `phase_3481_deploy_flow_core_single_resume_g2_g3`，旧 74 个阶段对象不变）。下一步等待 ChatGPT 独立复核。

**Phase 3.4.82 最终奖励结算画面只读复核与「确定」按钮风险评估（只读 0 输入，结论 `FINAL_REWARD_SCREEN_CONFIRMED`）：**

- 基线 HEAD `1869e030c2b657a371d829a25ff216d00dd8388a`。严格按任务书顺序只读执行：ADB `127.0.0.1:16384 device` 在线 → 前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）→ MCP `verify-agent` `engines op=list` 返回 `isError=false, count=0, executions=[]` → 设备九文件 SHA-256 全部匹配预期（`flow-core.js=57737451...b2cad`、`resume.js=51d40e65...3fff2`、`main.js=813199ea...31fdf`、image/button/input/ocr/auto/app 均一致）→ 一次新鲜 ADB 截图 + 离线全屏 OCR → 只读像素区域分析与历史对照。全程未点击任何控件、未调用 inputTools/buttonTools.click/ADB input、未运行业务脚本、未部署修改文件、未申请截图权限、未新建配对客户端。
- 当前最终结算截图 `evidence/phase-3.4.82-final-reward-screen.png`（720×1280，551530B，SHA `62b5c73313ecd75770bbcd016e28ffdf949bda7b360b94277ea31e97e10fb116`，`2027-01-02T16:57:51.802Z`）全屏 OCR 29 项：精确 `收到了奖励` `[279,220,442,256]` 0.7831、`71.28A` `[309,436,411,469]` 0.8479、`确定` `[330,1020,392,1056]` 0.6614；`4.72B`、攻击力 168.55、生命 102；无其他新弹窗/系统弹窗/配对弹窗，画面仍为「收到了奖励」结算界面，绿色「确定」未点击。与 3.4.81 最终截图像素对比 MAE 4.220、变化比例 0.1882（173413px），关键 OCR 与按钮几何一致。
- 用 Phase 3.4.77 同一像素规则 `g>=180 && g-r>=40 && g-b>=60`（x150..569,y930..1129）复测当前「确定」绿色填充：12162 px、bbox `[256,999,463,1073]`、中心 `(359,1036)`，与历史 `phase-3.4.77-button-measure.txt` 完全一致。
- **3.4.77 历史只读评估**：历史内联 Rhino 脚本唯一 `inputTools(359,1036)` 返回 true（`inputCallCount=1, clickInvocationCount=1, status=CLICK_ONCE_RETURNED_TRUE`，MCP executionId=7）；点击前 OCR 为 `收到了奖励`/`71.28A`/`确定`，点击后 1109ms 截图 OCR 为 `放置奖励`/`收集45分钟`/`8.91A`/`30分钟`/`下次额外领奖`/`确定`，无收到奖励/71.28A；前后像素 MAE 53.572、变化比例 0.5736（528673px）；25.079s 后及最终截图仍为同一放置奖励弹窗（after1s→final MAE 2.139、ratio 0.0980），未再点击。评估结论：**「确定」曾被成功点击=是；点击后关闭结算画面=是；点击后显示放置奖励弹窗=是（仅凭截图无法区分原本压在底层还是点击触发）；能证明只关闭界面=不能（UNKNOWN）；能证明基础放置奖励已领取/未领取=不能（UNKNOWN）；能证明资源/进度或其他状态未变=不能（UNKNOWN）**。已知风险边界与未知项详见 `evidence/phase-3.4.82-risk-assessment.json`；本阶段不授权、不执行点击。
- 固定计数：`real_game_input_count=0, inputTools_call_count=0, buttonTools_click_count=0, adb_shell_input_count=0, business_script_run_count=0, deploy_count=0, screenshot_permission_requests=0, new_mcp_pairing_count=0`。归档 16 个 `evidence/phase-3.4.82-*` 文件（含设备/前台/MCP/九哈希/新鲜截图/完整 OCR JSON+文本表/像素分析/历史索引与 OCR 对照/风险表/执行日志），报告第 88 节、README、证据 JSON revision `3.4.82`（新增 `phase_3482_final_reward_screen_readonly_and_confirm_risk_assessment`，旧 75 个阶段对象不变）。下一步等待 ChatGPT 独立复核。

**Phase 3.4.84 最终奖励结算「确定」按钮单次受控真实点击与点击后只读观察（1 次授权点击，`CLICK_ONCE_RETURNED_TRUE` + `POST_CLICK_OBSERVATION_COMPLETED`）：**

- 基线 HEAD `c20a34c5529d2d8e2de604ab8a667fcc9a66e655`。ChatGPT 下发 Phase 3.4.84 任务书，明确授权门禁通过后直接调用一次 `inputTools(359,1036)`（项目负责人已明确接受未知风险并要求审核通过后直接实际点击）。点击前严格按顺序全部门禁通过：ADB `127.0.0.1:16384 device` 在线 → 前台 `com.ninestudio.qycs.cn/com.cocos.game.AppActivity`（t425）→ MCP `verify-agent` `engines op=list` 返回 `isError=false, count=0, executions=[]` → 设备九文件 SHA-256 9/9 与 Phase 3.4.82 一致（`flow-core.js=57737451...b2cad`、`main.js=813199ea...31fdf` 等）→ 新鲜 ADB 截图 `phase-3.4.84-pre-click.png`（720×1280，546389B，SHA `1671f8774499105b6c4fc93c9451412d303ac3204a562fbf5a036b4f93b8a8c1`，`2027-01-02T17:11:16.227Z`）→ OCR 精确 `收到了奖励` `[279,220,442,256]` 0.7831、`71.28A` `[309,436,411,469]` 0.8557、`确定` `[330,1020,392,1056]` 0.6607（逐边差 0 px）→ 绿色按钮同规则 12162 px、bbox `[256,999,463,1073]`、中心 `(359,1036)` 且目标点位于 bbox 内。
- 通过既有 `verify-agent` MCP `engines op=run` 仅运行一次一次性内联 Rhino 脚本 `phase-3.4.84-confirm-once`（脚本 `phase-3.4.84-click-once-inline.js`，2132B，SHA `95712e4134ee6d9fba4a9826189e452122aa1163bd9ac64a969659471f82ea58`，词法扫描唯一 `inputTools(` 调用、无循环/重试）：`executionId=9`、`status=finished`、`durationMs=1273`、`consoleCount=4`、`isError=false`；唯一 `[INPUT] 点击坐标: (359, 1036)`、唯一 `[INPUT] 点击结果: true`，`inputCallCount=1, clickInvocationCount=1, clickReturn=true, clickError=null, status=CLICK_ONCE_RETURNED_TRUE`。仅此 1 次真实游戏输入，无 `buttonTools.click`、无 ADB input、无按钮重试/补点、无生产脚本运行或部署。
- **点击后只读截图**：以点击结果时刻 `2027-01-02T17:13:24.864Z` 为 t0，ADB 截图分别在 `+1.001s/+5.001s/+10.000s` 发起，因模拟器慢，实际完成于 `+2.988s/+6.932s/+12.080s`（文件名为发起调度偏移，真实时间均写入 `phase-3.4.84-post-captures.json`）。截图 `after-click-1s.png`（335949B，SHA `7b205722...f4e8`）、`after-click-5s.png`（340193B，SHA `d597f0ae...6118`）、`after-click-10s.png`（337806B，SHA `5c94429c...06ab`）、补充只读 `final-state.png`（343663B，SHA `b3e026ca...f3f1`，点击后约 78925ms）。
- **观察事实**：点击前为「收到了奖励」+71.28A+10 物品+绿色确定；点击后第一帧起四帧 OCR 均无 `收到了奖励`/`71.28A`，均出现 `放置奖励` `[294,302,426,339]`、`收集45分钟` `[286,359,435,392]`、`8.91A` `[353,433,439,468]`、`下次额外领奖` `[154,913,311,945]`、`确定` `[459,895,521,931]`，倒计时 `31→30→30→29分钟`；画面为放置奖励弹窗（5 件物品、左侧灰色下次额外领奖、右侧绿色确定），**未点击该确定或任何其他控件**。顶部 OCR `4.73B→4.74B`、`250` 不变、生命 102；数值显示变化只作观察，不推断领取成功/失败或隐藏状态无变化。
- **像素对比**：点击前→点击后 1s 全屏 MAE `53.452`、变化比例 `0.6494`（598490px）；1s→5s MAE `1.305`/`0.0880`；5s→10s MAE `1.387`/`0.1356`；10s→final MAE `2.284`/`0.1614`。目标按钮 ROI `[256,999,463,1073]` 点击前→任一点击后帧 MAE `96.017`、变化比例 `0.9972`（15557/15600px），绿色像素 `12162→0`、平均 RGB `(126.50,195.69,73.10)→(40.57,36.50,31.58)`，证明原「确定」按钮已不在该区域。新放置奖励弹窗绿色确定同规则四帧稳定：11871 px、bbox `[386,874,593,948]`、中心 `(489,911)`，未点击。弹窗主体 ROI `[80,300,620,980]` 帧间 MAE `0.000–0.584`，稳定。
- **计数**：`real_game_input_count=1, inputTools_call_count=1, buttonTools_click_count=0, adb_shell_input_count=0, business_script_run_count=0, deploy_count=0, screenshot_permission_requests=0, new_mcp_pairing_count=0`。点击后九文件哈希与点击前一致、前台仍为目标游戏、MCP `engines list` `count=0`。状态：`click_status=CLICK_ONCE_RETURNED_TRUE`、`observation_status=POST_CLICK_OBSERVATION_COMPLETED`（`inputTools` 返回 true 不等于奖励领取成功/无副作用）。归档 38 个 `evidence/phase-3.4.84-*` 文件、报告第 89 节、README、证据 JSON revision `3.4.84`（新增 `phase_3484_final_confirm_single_authorized_click_and_post_observation`，旧 76 个阶段对象不变）。设备停留在放置奖励弹窗等待 ChatGPT 独立复核。

---

## 10. 常见失败情况和排查

| 现象 | 可能原因 | 怎么处理 |
|---|---|---|
| 卡在截图授权 / 没有自动点 | 无障碍没开、没给悬浮窗权限、弹窗按钮文字不是「允许/立即开始/统一」 | 先用 `adb exec-out screencap -p` 截图看当前弹窗；检查 Bot.js 无障碍和悬浮窗权限；修 `auto.js`，不要要求用户手动点 |
| `[APP] ERROR: 找不到包名对应的应用` | `PACKAGE_NAME` 写错或游戏没装 | 用 `adb shell pm list packages` 查正确包名 |
| `[APP] ERROR: 完整应用名不包含配置的 APP_NAME` | `APP_NAME` 和真实应用名对不上 | 改成应用名里真实包含的字，如「光之觉醒」 |
| 启动后截图是黑屏 | 等待时间不够，游戏还没渲染出来 | 把 `app.js` 的 `LAUNCH_WAIT_MS` 调大，比如 30000 |
| 启动成功但前台包名不对 | 启动后被别的应用盖住或包名填错 | 看 `[MAIN] Final package` 日志，确认 `app.js` 的 `PACKAGE_NAME` 和前台包名一致 |
| `findImage` 返回 null | 模板截图和当前画面不一致（分辨率不同、按钮动画、被悬浮窗挡住、模板裁得太大或太小） | 用同一台设备重新截一张干净图裁剪模板；先确保模板区域没有会变化的东西；必要时把 `threshold` 从 0.9 略降（如 0.8）再试 |
| `findMultiColors` 返回 null | 颜色写错、坐标偏移写错、颜色有轻微变化 | 先用 `images.pixel` 确认基准点实际颜色，再把阈值从 0 适当调大，比如 4 或 8 |
| 像素颜色和预想不一样 | 截到的是别的画面，或坐标不对 | 先把截图保存下来用看图工具确认坐标（截图左上角是 0,0） |
| 报错提到 recycled / 图片异常 | 对 `images.read` / `images.clip` 的图片忘了回收，或者错误回收了 `captureScreen()` 的图片 | 按第 8 节规则处理 |
| 点击没反应 | 游戏不在前台、坐标不对、无障碍掉线 | 看日志确认 `currentPackage()`；用截图确认坐标；确认无障碍 connected |

---

## 11. 目前验证过的环境

- 设备：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏
- 引擎：Bot.js Pro 第一代 Rhino（engine=rhino）；历史图色验证在 1.0.4；Phase 2.8.6–2.8.9 的截图权限状态查询、自动授权和实际截图验证实际运行在宿主 1.0.5（versionCode 10005），不能把 1.0.5 的结果写成 1.0.4 实测
- 已实测通过：自动截图授权（Phase 2.8.9，宿主 1.0.5）、按名称/部分名称启动游戏、包名降级逻辑（静态审核）、截图保存、单点像素识别、坐标点击一次（真实触发「进入游戏」按钮）、多点找色正向/反向、模板找图匹配、原生 `images.detectsMultiColors` 兼容性（Phase 2.3）
- 定点多点比色封装 `detectsMultiColors`：Phase 2.4.1 设备验证通过，16 项通过 / 0 失败
- 命名模板定点比色 `detectsByName`：Phase 2.5.2 Rhino 设备实测通过，11 项通过 / 0 失败（返回原生 `boolean`）
- 命名模板搜索 `findByName`：Phase 2.6.1 Rhino 设备实测通过，17 项通过 / 0 失败（使用历史 PNG 返回有效 `Point`）
- 官方 MLKitOCR 插件：Phase 3.2 在 MuMu 模拟器（Android 12 / SDK 32，720×1280，宿主 1.0.5 / 10005，x86_64 + ARM 转译）完成运行时探测，插件 versionName 1.1 / versionCode 2；全屏与裁剪图识别均返回原生数组，裁剪 `[290,290,140,50]` 实测识别到「放置奖励」
- Phase 3.3 完整业务流程：已完成 `ocr.js` 真实 `detect()`、`main.js` 流程串联、`button.js` 现有封装复用、`README.md` 和离线测试（25 PASS / 0 FAIL）；Phase 3.4.66 已在真机端到端跑通（`FLOW_SUCCESS`，进入游戏/获得额外奖励/免费各点击 1 次并保存前后截图与 OCR）；Phase 3.4.67 恢复每次点击前的截图尺寸、只读找色、OCR 精确文字/文字框、资源释放与包名门禁并通过 18 项 Node vm 离线回归；Phase 3.4.68 真机验证 G1「进入游戏」门禁通过并唯一输入 1 次，G2 因当前账号放置奖励处于「43分钟 下次额外领奖」冷却状态未出现「获得额外奖励」按钮而按规则停止；Phase 3.4.69 等待冷却结束后续测：G1 再次通过并唯一输入 1 次，适龄提示轮询 #1–#31 可见、#32 消失（虚拟机慢载），随后 4 次每秒查找发生在主界面黑屏加载窗口内未命中并停止；停后 ADB 截图显示放置奖励弹窗已出现「获得额外奖励」按钮（离线 find 命中 231,917），且离线 OCR 新识出变体「获得颜外奖励」（不在当前白名单）。待主 Agent 复核并批准延长等待/OCR 变体策略后再继续 G2/G3；Phase 3.4.70 已按主 Agent 批准的方案将 G2 等待窗口改为适龄提示消失后最多 30 秒每秒新鲜截图只读轮询（等待循环不输入、超时保存最后截图并停止），并将精确别名「获得颜外奖励」加入 `获得额外奖励` 的 `allowedTexts`（仍要求同张截图多点找色命中、文字框位于按钮内区与全部原门禁通过）；新增 20 项 Node vm 离线回归（20 PASS / 0 FAIL），3.4.67 旧回归 18 PASS / 0 FAIL；本阶段未运行设备 main.js、未产生任何真实游戏输入，设备保持放置奖励弹窗；Phase 3.4.71 已新增共享核心 `flow-core.js` 与安全续测入口 `resume.js`（完整流程仍走 main.js，续测只做 G2→G3），离线回归合计 64 PASS / 0 FAIL；Phase 3.4.72 单次运行 `resume.js` 时新 engine 的截图权限只读检查返回 `NOT_GRANTED`，按门禁在 R1 fail-closed 停止，0 输入/0 点击，设备仍停在放置奖励弹窗；Phase 3.4.73 已按主 Agent 任务书将 `resume.js` R1 改为同引擎调用 `imageTools.ensureScreenCapture()` 一次（未授权时由现有 `auto.js` 自动完成系统截屏授权并复查，严格返回 true 才进入 R2 包名检查与 G2/G3），离线回归 64 PASS / 0 FAIL（26+20+18）；ChatGPT 复核静态 PASS 后已部署更新后的 `resume.js` 一次（设备端哈希 `51d40e65...4d3fff2` 与仓库一致）并真机运行一次：同引擎 `auto.js` 自动授权成功（找到「立即开始」并点击 1 次、授权后复查通过、`ensureScreenCapture() === true`）→ R2 包名 `com.ninestudio.qycs.cn` 通过 → G2 新鲜截图保存 `extra-reward-before.png`、只读找色命中 `(231,917)` 两次 → OCR 在该按钮区域识别为 `获得颜外奖励,`（带半角逗号），精确白名单（`获得额外奖励`/`获得额外奖动`/`获得颜外奖励`）`matchCount=0`，安全门禁在 `inputTools` 前阻断，`SAFETY_GATE_BLOCKED`，0 真实游戏输入/0 点击/0 重试/0 第二轮；设备仍停在原放置奖励弹窗，完整证据已归档待 ChatGPT 独立审核；ChatGPT 独立复核归档 PASS、真机流程 BLOCKED，并下发 Phase 3.4.74 仅允许对 G2 OCR 精确变体 `获得颜外奖励,` 做唯一定向规范化，静态修改与 78 PASS / 0 FAIL 离线回归完成并经 ChatGPT 复核 PASS 后，仅部署新 `flow-core.js` 一次（设备端哈希 `bf23bec3...1923d09` 与仓库一致）并真机运行 `resume.js` 一次：R1 同引擎自动授权成功（系统授权流程 1 次）→ R2 包名通过 → G2 OCR 原始 `获得颜外奖励,` 规范化为 `获得颜外奖励`、文字框 `[141,895,316,924]` 通过门禁 → G2「获得额外奖励」点击 `(231,917)` 1 次成功 → 2 秒后确认额外奖励弹窗（71.28A，OCR `额外奖动|1.28A|免费`）→ G3「免费」OCR 通过门禁并点击 `(358,869)` 1 次成功；G3 后 2 秒截图/OCR 时虚拟机尚未刷新出奖励结算画面（仍显示额外奖励弹窗），脚本按原逻辑标记 `POST_FREE_REWARD_UNCONFIRMED_MANUAL_REVIEW`，未重试未补点；脚本结束后只读 ADB 截图显示「收到了奖励」+71.28A+10 件物品结算画面（顶部金币 4.46B→4.53B），说明奖励实际已到账。真实游戏输入 G2 1 次 + G3 1 次共 2 次，确定/礼盒/未知按钮/ADB input/重试/第二轮均为 0；完整证据已归档待 ChatGPT 独立审核
- 变量统一使用 `let`（已在 Bot.js Pro 1.0.4 默认 Rhino 引擎实测 `let` 的顶层、函数内、块级作用域、for 循环和重新赋值均正常；官方文档说明 Rhino 1.7.14 仅支持部分 ES6 特性，其他 ES6 语法未逐一验证），未使用 Node.js 第二代 API

---

## 12. var / let 使用边界（重要）

- `var` 属于 ES5；`let`、`const` 属于 ES6（ES2015）。
- Bot.js Pro 第一代 Rhino 1.7.14 官方只支持 ES5 和**部分 ES6**。本机实测 `let` 的基本声明、块级作用域、同名遮蔽、`for (let i...)` 基本语法、重新赋值和模块内使用均正常。
- 但 Rhino 1.7.14 的 `let` 不完整：官方兼容性表中 TDZ（暂时性死区）测试为 No，`for` 循环每轮独立闭包绑定测试为 No，不能按现代浏览器的完整 ES6 语义来用。
- 选择规则：
  - **适合用 let**：普通局部变量、配置变量、简单块级临时变量、循环变量（且循环体内不创建依赖每轮独立变量的闭包/异步回调）。
  - **适合/必须用 var**：需要兼容纯 ES5 环境；需要函数作用域或变量提升；需要 `for` 循环闭包捕获每轮变量（传统做法：`var` + 立即执行函数）；需要顶层 `var` 挂到全局对象上。
  - **不要依赖**：`let` 的 TDZ 报错；`for (let i...)` 中闭包自动捕获每轮不同的 `i`。
  - `const` 在 Rhino 1.7.14 语义不完整，本脚手架不使用。
- 本脚手架所有 JS 文件已按以上边界排查：没有 TDZ 依赖、没有 `for` 循环闭包捕获、没有重复声明、没有依赖全局对象属性；除 `let` 外没有使用箭头函数、模板字符串、`class`、展开运算符等 ES6+ 语法。因此按“非必要不用 var、优先 `let`”统一使用 `let`。

---

## 13. 一句话总结

**换游戏：改 `app.js` 顶部三项配置 → 按新游戏需要准备模板图/颜色/坐标 → 照着第 6 节示范和第 9 节 OCR 流程拼你自己的 `main.js` 就行。**