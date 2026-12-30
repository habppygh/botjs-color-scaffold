# Bot.js 图色游戏脚手架（第一代 Rhino 最小版）

这是一个给 **Bot.js Pro（第一代 Rhino 引擎）** 用的最小图色游戏脚手架。  
目标很简单：**能启动游戏、能截图、能找颜色、能找图、能点坐标**，而且每个文件都很短，方便你直接改。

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
- 模板找图：拿一张小图（模板）到大图里找它在哪里
- 按坐标点击一次

**现在不能做 / 没做：**

- 不依赖 Node.js 第二代 API，全部走第一代 Rhino API
- 不做自动识别文字、OCR、自动打怪、自动任务
- 不做「游戏是否加载完成」的自动轮询（目前就是固定等待 `LAUNCH_WAIT_MS`）
- 不做多分辨率自动适配（本脚手架按 720×1280 的 MuMu 模拟器验证）
- 换游戏时 `APP_NAME`、`PACKAGE_NAME`、模板图、颜色、坐标需要你自己改（都很集中，见下面说明）

---

## 2. 需要准备什么

1. **Bot.js Pro**（本项目在 1.0.4 上验证过）
2. **MuMu 模拟器 / 安卓设备**（本项目验证环境：MuMu 模拟器，Android 12，720×1280）
3. **开启 Bot.js 的无障碍服务**（点击坐标、读取前台包名和 Activity 都靠它）
4. 目标游戏，例如「次神：光之觉醒」
5. 如果用 Bot.js 的 MCP 工作目录跑脚本，把 `main.js`、`auto.js`、`app.js`、`input.js`、`image.js` 放在同一个目录（例如 `/storage/emulated/0/botjs/mcp/`）

---

## 3. 五个 JS 文件分别干什么

| 文件 | 作用 | 你什么时候需要改它 |
|---|---|---|
| `main.js` | **总入口**：串起「授权 → 截图 → 启动 → 等待 → 截图 → 读状态」的完整流程，也是你看写法的地方 | 想改主流程时 |
| `auto.js` | 自动点掉系统截图授权弹窗，拿到截图权限 | 一般不用改 |
| `app.js` | 启动游戏：顶部配置应用名/包名/等待时间；先按名字启动，失败再按包名降级 | **换游戏时改这里** |
| `input.js` | 坐标点击：调用官方 `click(x, y)`，只负责点，不负责找坐标 | 一般不用改 |
| `image.js` | 图像识别：封装 `findMultiColors`（多点找色）和 `findImage`（模板找图） | 一般不用改 |

---

## 4. 第一次运行怎么授权

1. 在 Bot.js Pro 里开启 **无障碍服务**（保持 running / connected）。
2. 打开包含 `main.js` 的脚本目录，运行 `main.js`。
3. 第一次运行会弹出系统的「录制或投放」截图授权弹窗：
   - `auto.js` 会自动找「允许 / 立即开始 / 统一」按钮并点掉；
   - 如果没自动点掉，检查无障碍是否开启、Bot.js 是否有「显示在其他应用上层」权限；
   - 个别系统需要在弹窗里手动点一次「立即开始」，之后脚本会继续。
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

## 7. Image 图片释放规则（很重要）

| 图片来源 | 要不要 `recycle()` |
|---|---|
| `captureScreen()` 返回的图片 | **不要**，系统自动管理 |
| `captureScreen(path)` 保存的文件 | 不是 Image 对象，不用处理 |
| `images.read(path)` 读进来的图片 | **必须**用完调用 `.recycle()` |
| `images.clip()` 裁剪出来的图片 | **必须**用完调用 `.recycle()` |

一句话：**自己 `read` 或 `clip` 出来的图片要 `recycle()`；`captureScreen()` 出来的千万别 `recycle()`。**

---

## 8. 常见失败情况和排查

| 现象 | 可能原因 | 怎么处理 |
|---|---|---|
| 卡在截图授权 / 没有自动点 | 无障碍没开、没给悬浮窗权限、弹窗按钮文字不是「允许/立即开始/统一」 | 检查 Bot.js 无障碍是否连接；给悬浮窗权限；手动点一次授权弹窗 |
| `[APP] ERROR: 找不到包名对应的应用` | `PACKAGE_NAME` 写错或游戏没装 | 用 `adb shell pm list packages` 查正确包名 |
| `[APP] ERROR: 完整应用名不包含配置的 APP_NAME` | `APP_NAME` 和真实应用名对不上 | 改成应用名里真实包含的字，如「光之觉醒」 |
| 启动后截图是黑屏 | 等待时间不够，游戏还没渲染出来 | 把 `app.js` 的 `LAUNCH_WAIT_MS` 调大，比如 30000 |
| 启动成功但前台包名不对 | 启动后被别的应用盖住或包名填错 | 看 `[MAIN] Final package` 日志，确认 `app.js` 的 `PACKAGE_NAME` 和前台包名一致 |
| `findImage` 返回 null | 模板截图和当前画面不一致（分辨率不同、按钮动画、被悬浮窗挡住、模板裁得太大或太小） | 用同一台设备重新截一张干净图裁剪模板；先确保模板区域没有会变化的东西；必要时把 `threshold` 从 0.9 略降（如 0.8）再试 |
| `findMultiColors` 返回 null | 颜色写错、坐标偏移写错、颜色有轻微变化 | 先用 `images.pixel` 确认基准点实际颜色，再把阈值从 0 适当调大，比如 4 或 8 |
| 像素颜色和预想不一样 | 截到的是别的画面，或坐标不对 | 先把截图保存下来用看图工具确认坐标（截图左上角是 0,0） |
| 报错提到 recycled / 图片异常 | 对 `images.read` / `images.clip` 的图片忘了回收，或者错误回收了 `captureScreen()` 的图片 | 按第 7 节规则处理 |
| 点击没反应 | 游戏不在前台、坐标不对、无障碍掉线 | 看日志确认 `currentPackage()`；用截图确认坐标；确认无障碍 connected |

---

## 9. 目前验证过的环境

- 设备：MuMu 模拟器，Android 12 / SDK 32，720×1280，density 320，竖屏
- 引擎：Bot.js Pro 1.0.4，第一代 Rhino（engine=rhino）
- 已实测通过：自动截图授权、按名称/部分名称启动游戏、包名降级逻辑（静态审核）、截图保存、单点像素识别、坐标点击一次（真实触发「进入游戏」按钮）、多点找色正向/反向、模板找图匹配
- 变量统一使用 `let`（已在 Bot.js Pro 1.0.4 默认 Rhino 引擎实测 `let` 的顶层、函数内、块级作用域、for 循环和重新赋值均正常；官方文档说明 Rhino 1.7.14 仅支持部分 ES6 特性，其他 ES6 语法未逐一验证），未使用 Node.js 第二代 API

---

## 10. var / let 使用边界（重要）

- `var` 属于 ES5；`let`、`const` 属于 ES6（ES2015）。
- Bot.js Pro 第一代 Rhino 1.7.14 官方只支持 ES5 和**部分 ES6**。本机实测 `let` 的基本声明、块级作用域、同名遮蔽、`for (let i...)` 基本语法、重新赋值和模块内使用均正常。
- 但 Rhino 1.7.14 的 `let` 不完整：官方兼容性表中 TDZ（暂时性死区）测试为 No，`for` 循环每轮独立闭包绑定测试为 No，不能按现代浏览器的完整 ES6 语义来用。
- 选择规则：
  - **适合用 let**：普通局部变量、配置变量、简单块级临时变量、循环变量（且循环体内不创建依赖每轮独立变量的闭包/异步回调）。
  - **适合/必须用 var**：需要兼容纯 ES5 环境；需要函数作用域或变量提升；需要 `for` 循环闭包捕获每轮变量（传统做法：`var` + 立即执行函数）；需要顶层 `var` 挂到全局对象上。
  - **不要依赖**：`let` 的 TDZ 报错；`for (let i...)` 中闭包自动捕获每轮不同的 `i`。
  - `const` 在 Rhino 1.7.14 语义不完整，本脚手架不使用。
- 本脚手架五个 JS 已按以上边界排查：没有 TDZ 依赖、没有 `for` 循环闭包捕获、没有重复声明、没有依赖全局对象属性；除 `let` 外没有使用箭头函数、模板字符串、`class`、展开运算符等 ES6+ 语法。因此按“非必要不用 var、优先 `let`”统一使用 `let`。

---

## 11. 一句话总结

**换游戏：改 `app.js` 顶部三项配置 → 按新游戏需要准备模板图/颜色/坐标 → 照着第 6 节示范拼你自己的 `main.js` 就行。**