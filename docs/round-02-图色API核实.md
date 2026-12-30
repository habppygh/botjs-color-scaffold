# Phase 0.3 · 第一代 Rhino 图色 API 核实报告

> 本阶段只查官方文档（MCP `api_docs` + docs.botjs.org/rhino 正文），未改 `main.js` / `auto.js`，未新建 JS 文件，未执行 `engines.run_file`，未操作设备、未申请权限、未截图。

## 1. 运行环境

- Bot.js 版本：Bot.js Pro 1.0.4（`device op=info`：host.versionName=1.0.4, versionCode=10004）
- 引擎：`rhino`（`api_docs op=engines`：defaultEngine=rhino，recommended=true，第一代 API）
- 官方文档地址：
  - images：https://docs.botjs.org/rhino/api/images.html （页面更新 12/29/2026）
  - colors：https://docs.botjs.org/rhino/api/colors.html （页面更新 12/29/2026）
  - 入口：`api_docs op=url engine=rhino module=images` → 上述 images URL；`module=colors` → 上述 colors URL

## 2. 像素读取 API

- API 名称：`images.pixel(image, x, y)`（模块方法）；同功能实例方法 `Image.pixel(x, y)`
- 完整签名：
  - `images.pixel(image, x, y)`
  - `Image.pixel(x, y)`
- 参数说明：
  - `image` {Image} 图片（如 `captureScreen()` 返回的 Image）
  - `x` {number} 要获取的像素的横坐标
  - `y` {number} 要获取的像素的纵坐标
- 返回值：图片在点 (x, y) 处的像素的 ARGB 值，格式 `0xAARRGGBB`，是一个 32 位整数（整数，非字符串/非对象）
- 坐标规则：以图片左上角为原点；x 轴沿图片上侧边（横向），y 轴沿图片左侧边（纵向）；即图片内部坐标（相对该 Image 自身，不是屏幕绝对坐标；对 `captureScreen()` 的全屏截图来说两者一致）
- 颜色格式：`0xAARRGGBB`（32 位整数，A=透明度、R=红、G=绿、B=蓝）
- 官方示例（images 文档 captureScreen 示例）：
  ```js
  var img = captureScreen();
  var color = images.pixel(img, 100, 100);
  toastLog(colors.toString(color));
  ```
- 越界行为：官方文档未说明（未确认）。

## 3. 颜色查找 API

- API 名称：`images.findColor(image, color, options)`（也可直接全局调用 `findColor(image, color, options)`）
- 完整签名：`images.findColor(image, color, options)`
- 参数说明：
  - `image` {Image} 图片
  - `color` {number} | {string} 要寻找的颜色的 RGB 值：整数按 `0xRRGGBB` 解释（A 通道被忽略）；字符串按 `"#RRGGBB"` 解释
  - `options` {Object} 选项：
    - `region` {Array} 找色区域：2 个元素 `[x, y]` = 左上角到图片右下角；4 个元素 `[x, y, width, height]` = 左上角 + 宽高；不指定则整张图片
    - `threshold` {number} 找色相似度临界值，0~255（越小越相似，0=颜色相等，255=都能匹配），默认 4；`similarity = (255 - threshold) / 255`
- 返回值：找到时返回 `Point` 对象（`point.x`、`point.y`）；找不到时返回 `null`
- 未找到时的结果：`null`
- 容差支持：支持，`options.threshold`（0~255，默认 4）
- 搜索区域支持：支持，`options.region`（2 或 4 个元素）
- 官方示例：
  ```js
  requestScreenCapture();
  while(true){
      var img = captureScreen();
      var point = findColor(img, "#ff0000");
      if(point){
          toastLog("找到红色，坐标为(" + point.x + ", " + point.y + ")");
      }
  }
  ```
  ```js
  var img = images.read("/sdcard/1.png");
  var point = findColor(img, "#00ff00", { region: [400, 500, 300, 200], threshold: 4 });
  if(point){ toastLog("找到啦:" + point); } else { toastLog("没找到"); }
  ```
- 官方文档中实际提供的同族找色 API（仅供备选，不扩展使用）：
  - `images.findColorInRegion(img, color, x, y[, width, height, threshold])` → 等价于带 region/threshold 的 findColor
  - `images.findColorEquals(img, color[, x, y, width, height])` → 完全相等才匹配，返回 Point 或 null
  - `images.findAllPointsForColor(img, color, options)` → 所有匹配点 Point 数组，找不到返回 null
  - `images.detectsColor(image, color, x, y[, threshold = 16, algorithm = "diff"])` → boolean；algorithm 可选 "equal" / "diff" / "rgb" / "rgb+" / "hs"
  - `images.findMultiColors(img, firstColor, colors[, options])` → 多点找色，返回 Point 或 null
  - `ColorMapping.findColor(color[, options])`（`$colors.mapping`，仅能用截图 Image 初始化）→ 同一张图多次找色用，返回 Point 或 null
- 说明：Rhino 文档里该函数直接「返回找到的点Point，找不到时返回null」，没有 Promise/异步说明；文档未出现 `findColorSync` 名称（Node 文档才有同步/异步区分）。

## 4. colors 模块

- 颜色表示方式（文档原文两种）：
  - 字符串 `"#AARRGGBB"` 或 `"#RRGGBB"`（AA=Alpha，RR=红，GG=绿，BB=蓝），如 `"#ffffff"`、`"#7F000000"`
  - 16 进制 32 位整数 `0xAARRGGBB`，如 `0xFF112233` 表示 `"#112233"`
- 颜色转换方法：
  - `colors.toString(color)` → {string}，格式 `"#AARRGGBB"`；`color` {number} 整数 RGB 颜色值
  - `colors.parseColor(colorStr)` → {number} 整数值；`colorStr` {string}，如 `"#112233"`
  - `colors.rgb(red, green, blue)` → {number}，Alpha 为 255（不透明）
  - `colors.argb(alpha, red, green, blue)` → {number}
- 颜色通道提取方法：
  - `colors.red(color)` → {number} 0~255；`color` {number | string}
  - `colors.green(color)` → {number} 0~255
  - `colors.blue(color)` → {number} 0~255
  - `colors.alpha(color)` → {number} 0~255
- 颜色比较方法：**colors 模块官方文档未提供**颜色比较/相似度比较方法（colors 页只列出 toString/red/green/blue/alpha/rgb/argb/parseColor 和颜色常量）。需要「是否匹配某颜色」时，官方提供的是 images 模块的 `images.detectsColor(image, color, x, y[, threshold = 16, algorithm = "diff"])` → boolean，或 `images.findColor`（找得到=匹配），或自行用 colors 通道值比较。
- 完整签名：见上各条
- 返回值：见上各条（toString→string；red/green/blue/alpha→number 0~255；rgb/argb/parseColor→number 整数颜色值）
- 官方示例：colors 文档中 rgb/argb 等只有签名说明，未给出独立示例代码；images 文档示例中使用了 `colors.toString(color)`。
- 内置颜色常量：colors.BLACK `#FF000000`、DKGRAY `#FF444444`、GRAY `#FF888888`、LTGRAY `#FFCCCCCC`、WHITE `#FFFFFFFF`、RED `#FFFF0000`、GREEN `#FF00FF00`、BLUE `#FF0000FF`、YELLOW `#FFFFFF00`、CYAN `#FF00FFFF`、MAGENTA `#FFFF00FF`、TRANSPARENT `#00000000`

## 5. Image 对象

- `captureScreen()` 返回类型：{Image}（`images.captureScreen()` 或全局 `captureScreen()`；官方：返回 Image，不会返回 null，无权限时抛 SecurityException；`captureScreen(path)` 则直接存 PNG 无返回值）
- 像素读取方法：实例方法 `Image.pixel(x, y)` → `0xAARRGGBB`（与 `images.pixel(image, x, y)` 同语义）；或模块方法 `images.pixel(img, x, y)`
- 颜色查找方法：**Image 实例没有 findColor 方法**（官方 Image 小节只列出 getWidth/getHeight/getBitmap/pixel/saveTo/recycle 等）；找色用模块方法 `images.findColor(img, color, options)`（或全局 `findColor(img, ...)`），把 Image 作为第一个参数传入
- 图片尺寸读取方法：`Image.getWidth()` → 像素宽度；`Image.getHeight()` → 像素高度；另有 `Image.getBitmap()` → Bitmap
- 资源释放要求：
  - `captureScreen()` 返回的 Image：官方明确 **不需要也不建议** 手动 `recycle()`（可能复用同一 Image 实例；手动回收会导致异常）
  - 本地文件读取（images.read）、网络加载、图像处理生成的 Image：**必须** `Image.recycle()` 释放
  - `captureScreen(path)` 直接保存 PNG，不返回 Image，不涉及回收

## 6. 最简实现建议

- 获取截图的方式：`var img = captureScreen();`（已有 auto.js 自动授权 → requestScreenCapture() 成功后的会话内）
- 读取坐标颜色的方式：`var c = images.pixel(img, x, y);`（或 `img.pixel(x, y)`），得到 `0xAARRGGBB` 整数；需要打印时 `colors.toString(c)` 或 `colors.red/green/blue(c)` 拆通道
- 颜色比较的方式（两种都是官方 API）：
  1. 让官方做比较：`var ok = images.detectsColor(img, "#ff0000", x, y, 16, "diff");` → boolean（threshold 默认 16，只支持颜色字符串 `"#RRGGBB"` 或 0xRRGGBB 整数，A 通道忽略）
  2. 自己读像素再比：`var c = images.pixel(img, x, y);` 与 `colors.parseColor("#ff0000")` / `colors.rgb(r,g,b)` 比较，或比较 `colors.red/green/blue` 通道差值
- 判断结果的方式：`detectsColor` 返回 boolean 直接输出；或 `images.findColor(img, color, {region:[x,y,1,1], threshold:4})` 非 null 即匹配；输出 `true / false`（`log`）

## 7. 未确认事项

- API：`images.pixel` / `Image.pixel` 坐标越界（负数、x>=宽、y>=高）时的行为
  - 原因：官方文档没有写越界处理
  - 需要进一步查询的内容：无文档可查；若实现必须处理，建议实现阶段由架构师决定是否先用 `getWidth()/getHeight()` 做边界判断（或实现阶段实测）
- API：全局 `pixel(x, y)` / 全局 `pixel(img, x, y)` 是否存在
  - 原因：文档只写 images.findColor 等「该函数也可以作为全局函数使用」，没有对 pixel 写这句
  - 需要进一步查询的内容：代码里统一用 `images.pixel(img, x, y)`，不依赖全局 pixel
- API：`colors` 模块是否还有未列在页面内的比较/相似度函数
  - 原因：官方 colors 页只列出 8 个函数 + 常量，无比较方法
  - 需要进一步查询的内容：如需严格确认可查设备内置源码（本轮按架构师要求未上机、未读源码）
- 说明：本阶段所有结论均来自官方文档，**未做设备实测**（符合 Phase 0.3 要求）。