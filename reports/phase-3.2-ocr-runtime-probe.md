# Phase 3.2：官方 MLKitOCR 插件安装与运行时返回结构探测报告

## 1. 阶段范围与结论

- 基线 HEAD：`79046b6e14a2f8c937ceb5bb0003b3ff998ea6ae`（short `79046b6`）
- 本阶段代码 + 原始证据提交 SHA：`da5ab1e4a9027795b318c076863d41e96c92c09c`
- Compare（基线 → 本阶段提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/79046b6..da5ab1e4a9027795b318c076863d41e96c92c09c`
- 本报告随后单独提交；最终 `main` HEAD 以仓库最新提交为准。

结论摘要：

1. 官方 MLKitOCR 插件 APK 已从官方文档指定蓝奏云链接下载并核验，包名 `org.autojs.autojspro.plugin.mlkit.ocr`，版本 `1.1`（versionCode `2`），ADB 安装成功。
2. 设备上按官方调用方式 `$plugins.load()` → `new MLKitOCR()` 成功；实例具有 `detect` 与 `release`。
3. 使用 `captureScreen()` 获取当前 720×1280 游戏画面，未点击游戏、未滑动、未按键、未改变游戏状态；仅由既有 `auto.js` 自动点击了系统截屏授权弹窗「立即开始」。
4. 全屏 OCR 成功：耗时 `7704ms`，返回 JS 数组长度 `31`，每项字段结构一致；真实识别到「放置奖励」「获得额外奖励,」等文本。
5. 裁剪区域 `[290, 290, 140, 50]` 经 `images.clip()` 生成 140×50 图像，`MLKitOCR.detect(crop)` 接受该裁剪 Image；耗时 `1502ms`，返回数组长度 `1`，识别文本为「放置奖励」，同时命中关键字「放置」「奖励」。
6. 裁剪图已在 `finally` 中 `crop.recycle()`；原始 `captureScreen()` 截图未手动 recycle；最后 `ocr.release()` 成功，之后未再使用实例。
7. 本阶段未修改任何生产模块（`button.js` / `ocr.js` / `image.js` / `input.js` / `main.js` / `app.js` / `auto.js` 均未改），未执行 Phase 3.3 业务流程。

## 2. 插件来源、APK 与安装

### 2.1 官方来源

- 官方文档页：`https://docs.botjs.org/rhino/api/plugins/mlkit.html`
- 文档给出的蓝奏云下载页：`https://wwayd.lanzouu.com/iRZv54f40zva`
- 提取密码：`i0a9`
- 蓝奏云页面元信息：文件大小 `10.8 M`，日期 `2026-11-07`，标注 `Android/HyperOS`
- 蓝奏云下载接口返回的最终文件名：`org.autojs.autojspro.plugin.mlkit.ocr.apk`

下载后的本地 APK 校验：

| 项目 | 实际值 |
|---|---|
| 文件名 | `org.autojs.autojspro.plugin.mlkit.ocr.apk` |
| 大小 | `11,295,030 bytes`（约 10.77 MiB） |
| SHA-256 | `715F53800BC486A9F79C24F57D7D7A7C1D0F976E4283C6EF3A720779A0693B1A` |
| 文件头 | `50 4B 03 04`（ZIP/APK） |

### 2.2 APK 离线核验（aapt）

- 包名：`org.autojs.autojspro.plugin.mlkit.ocr`
- 应用标签：`MLKit Bot.js 插件`
- versionName：`1.1`
- versionCode：`2`
- minSdkVersion：`21`，targetSdkVersion：`28`，compileSdkVersion：`32`
- 声明权限：`android.permission.READ_EXTERNAL_STORAGE`、`android.permission.INTERNET`、`android.permission.ACCESS_NETWORK_STATE`
- `native-code`：`arm64-v8a`、`armeabi-v7a`
- APK `lib/` 实际条目：
  - `lib/arm64-v8a/libmlkit_google_ocr_pipeline.so`
  - `lib/armeabi-v7a/libmlkit_google_ocr_pipeline.so`

### 2.3 设备与兼容性

- ADB 序列号：`127.0.0.1:16384`（MuMu 模拟器，设备型号 `SM-A5260` / `a52xq`）
- Android：`12`（SDK `32`）
- 屏幕：`720×1280`
- `ro.product.cpu.abi`：`x86_64`
- `ro.product.cpu.abilist`：`x86_64,arm64-v8a,x86,armeabi-v7a,armeabi`
- ARM 转译相关：`ro.enable.native.bridge.exec=1`，`ro.dalvik.vm.native.bridge=libnb.so`
- Bot.js 宿主包：`org.botjs.app`，versionName `1.0.5`，versionCode `10005`

兼容性说明（如实记录）：

- 官方文档声明 MLKitOCR 支持 Android 4.4+、32/64 位全平台；
- 但本 APK 实际仅包含 `arm64-v8a` 与 `armeabi-v7a` 原生库，没有 x86/x86_64 原生库；
- 本机 MuMu 虽为 x86_64 主 ABI，但 `abilist` 包含 `arm64-v8a` 且启用了 `libnb.so` 原生桥；本次安装、加载、构造、全屏 OCR、裁剪 OCR 均成功；
- 因此本报告只确认**当前 MuMu Android 12 x86_64 + ARM 转译环境**实测可用，未验证“无 ARM 转译的纯 x86_64 设备”兼容性；
- 未执行独立签名证书校验：本地 `apksigner` 缺少 JAVA_HOME 无法运行；来源核验依赖官方文档链接、蓝奏云返回的文件名、APK 包名/版本/aapt 信息及 SHA-256。没有使用来源不明 APK。

### 2.4 安装结果

- 命令：`adb -s 127.0.0.1:16384 install -r <APK路径>`
- 输出：`Performing Streamed Install` → `Success`
- 安装后 `pm list packages` 确认存在：`package:org.autojs.autojspro.plugin.mlkit.ocr`
- 安装后 `dumpsys package org.autojs.autojspro.plugin.mlkit.ocr` 确认：
  - versionName `1.1`，versionCode `2`，minSdk `21`，targetSdk `28`
  - codePath `/data/app/~~xU9ppm8Mft1JKVwLl__R-A==/org.autojs.autojspro.plugin.mlkit.ocr-yKpIs4Hq3cFkCsropwG1TA==`

## 3. 运行时探测执行记录

- 脚本：`tests/phase-3.2-ocr-runtime-probe.js`
- MD5：`76C831BC25DA004204812215A12FAB3C`
- 执行方式：Bot.js MCP `engines` → `op: run_file`，路径 `tests/phase-3.2-ocr-runtime-probe.js`
- 执行结果（MCP 原始记录）：
  - `executionId=5`，`scriptExecutionId=5`
  - `status=finished`
  - `durationMs=13094`（脚本内部汇总 `durationMs=12482`）
  - `consoleCount=26`，`consoleTruncated=false`
- 日志完整保存在：`evidence/phase-3.2-run.raw.json`
- 结构化原始探测结果：`evidence/phase-3.2-probe-result.json`

权限与输入边界：

- 探测开始前 `$images.getScreenCaptureOptions()` 返回非对象，判定当前引擎无截图权限；
- 调用项目既有 `require("auto.js")()`，日志显示：
  - 找到授权按钮：`立即开始`
  - 点击结果：`true`
  - `requestScreenCapture()` 成功
- 除自动点击系统截屏授权按钮外，未向游戏画面发送任何点击、滑动、按键事件；
- 未点击「进入游戏」或任何游戏按钮，未执行 Phase 3.3 流程，未改变游戏状态；
- `captureScreen()` 获取的原始截图只用于保存证据、全屏 OCR 和裁剪，未调用其 `recycle()`。

## 4. 插件加载、构造与实例结构

### 4.1 `$plugins.load()`

```text
PLUGIN_LOAD ok=true durationMs=43
resultType=function
objectTag=[object Function]
constructorName=MLKitOCR
error=null
```

- 返回类型：JavaScript `function`（`[object Function]`）
- 构造函数名：`MLKitOCR`
- 可枚举/自有键：`arguments, prototype, name, arity, length`
- `String(MLKitOCR)` 内容为：

```js
function MLKitOCR() {
    this.javaObject = plugin.create();
}
```

### 4.2 `new MLKitOCR()`

```text
PLUGIN_CONSTRUCT ok=true durationMs=24 error=null
```

- 实例 `typeof`：`object`
- `Object.prototype.toString`：`[object Object]`
- 构造类名：`MLKitOCR`
- 实例自有键：`["javaObject"]`

### 4.3 实例能力

```json
{
  "jsType": "object",
  "objectTag": "[object Object]",
  "className": "MLKitOCR",
  "ownKeys": ["javaObject"],
  "hasDetect": true,
  "hasRelease": true
}
```

- `typeof ocr.detect === "function"`：`true`
- `typeof ocr.release === "function"`：`true`

## 5. OCR 真实返回结构

### 5.1 截图捕获

```text
CAPTURE ok=true width=720 height=1280 saved=true
savedPath=/storage/emulated/0/botjs/mcp/tests/phase-3.2-capture.png
error=null
```

- `captureScreen()` 返回对象：`[object JavaObject]`
- Java 类名：`com.stardust.autojs.runtime.api.Images$CapturedImage`
- 宽高：`720×1280`
- 通过 `images.save(capture, path)` 保存原始截图，证据文件：`evidence/phase-3.2-capture.png`
- 截图画面：游戏内「放置奖励」弹窗（未做任何游戏点击）

### 5.2 全屏 OCR（`ocr.detect(capture)`）

```text
FULL_DETECT ok=true durationMs=7704
resultType=object
arrayLength=31
textEntryCount=31
keywordMatchCount=3
```

顶层返回对象结构：

| 项目 | 实际值 |
|---|---|
| JS 类型 | `object` |
| `Object.prototype.toString` | `[object Array]` |
| `Array.isArray(result)` | `true` |
| `className` | `Array` |
| `length` | `31` |
| 非索引额外属性 | `javaObject` |

`result.javaObject` 实际内容：

- 类型：Java 对象（`[object JavaObject]`）
- Java 类名：`com.google.mlkit.vision.text.Text`
- 可读取属性/方法：
  - `text`：字符串，长度 `155`
  - `textBlocks`：`java.util.Collections$UnmodifiableRandomAccessList`（JavaList）
  - 方法：`getText()`、`getTextBlocks()`、`getClass()`、`hashCode()`、`equals()` 等
- `result.javaObject.text` 实际全屏识别文本（以 `|` 代替换行）：

```text
P:0/1 dX: -43.9 dY: -137.8 Xv: 0.0 Yv: 0.0 Prs: 1.0 | VIPI | Lv.T | 角色 | 普通-30 | 100 | 点击挑战 | 放置奖励 | 收集720分钟 | 获得额外奖励, | 142.56A | 确定 | Size: 0.0 | BJ | 领取奖助 | 强化次击力55) | O150 | O7 | 180/m 活动
```

31 个结果项的结构一致性验证：

- 唯一字段集合数：`1`
- 全部 31 项的 `ownKeys` 均为：
  `javaObject, confidence, text, bounds, rotation, rotationConfidence`
- 全部 31 项的 `text` 类型为 `string`
- 全部 31 项的 `text` 与对应 `item.javaObject.getText()` 对比：不一致数 `0`
- 全部 31 项的 `bounds` 类名为 `android.graphics.Rect`，且 `left/top/right/bottom` 均为数值，不符合项数 `0`

每个结果项的实际字段说明：

| 字段 | JS 类型 / Java 类 | 实际可读内容示例 |
|---|---|---|
| `text` | JS `string` | 如 `"dY:"`、`"放置奖励"` |
| `confidence` | JS `number` | 如 `0.4361979067325592`、`0.763671875` |
| `bounds` | Java `android.graphics.Rect` | `Rect(199, 2 - 236, 24)`；对象可读取数值属性 `left`、`top`、`right`、`bottom`，方法含 `centerX()`、`centerY()`、`width()`、`height()` 等 |
| `rotation` | JS `number` | `0` |
| `rotationConfidence` | JS `number` | `0` |
| `javaObject` | Java `com.google.mlkit.vision.text.Text$Element` | 可用方法 `getText()`、`getConfidence()`、`getBoundingBox()`、`getCornerPoints()`、`getRecognizedLanguage()` 等；实测 `getText()` / `getConfidence()` / `getBoundingBox()` 与 JS 包装字段一致 |

第 21 项（0-based `item[20]`，目标文本）实测值：

- `text`: `"放置奖励"`
- `confidence`: `0.763671875`
- `bounds`: `Rect(297, 303 - 421, 335)`（`left=297, top=303, right=421, bottom=335`）
- `rotation`: `0`
- `rotationConfidence`: `0`
- `javaObject.getText()`: `"放置奖励"`
- `javaObject.getConfidence()`: `0.763671875`
- `javaObject.getBoundingBox()`: `Rect(297, 303 - 421, 335)`

全屏关键字匹配（仅依据真实返回文本）：

```json
[
  {"path":"item[20].text","keyword":"放置","text":"放置奖励"},
  {"path":"item[20].text","keyword":"奖励","text":"放置奖励"},
  {"path":"item[25].text","keyword":"奖励","text":"获得额外奖励,"}
]
```

### 5.3 裁剪区域 OCR（`images.clip` → `ocr.detect(crop)`）

裁剪与保存结果：

```text
CROP_CLIP ok=true width=140 height=50 saved=true recycled=true
error=null recycleError=null
```

- 裁剪区域：`[290, 290, 140, 50]`（原需求：左上 `(290, 290)`、右下 `(430, 340)`）
- `images.clip()` 返回对象：`[object JavaObject]`
- Java 类名：`com.stardust.autojs.core.image.ImageWrapper`
- 宽高：`140×50`
- 已保存裁剪图：`evidence/phase-3.2-crop.png`
- `crop.recycle()` 成功执行（`recycled=true`，无异常）

裁剪图 OCR 返回：

```text
CROP_DETECT ok=true durationMs=1502
resultType=object
arrayLength=1
textEntryCount=1
keywordMatchCount=2
```

- `ocr.detect(crop)` 接受 `images.clip()` 返回的 Image；
- 顶层仍为 `[object Array]`，`length=1`，非索引额外属性 `javaObject`；
- `result.javaObject` 仍为 `com.google.mlkit.vision.text.Text`，其 `text` 为 `"放置奖励"`；
- `item[0]` 字段集合与全屏结果完全一致：
  - `text`: `"放置奖励"`
  - `confidence`: `0.7431640625`
  - `bounds`: `Rect(7, 16 - 132, 45)`（裁剪图局部坐标：`left=7, top=16, right=132, bottom=45`）
  - `rotation`: `0`
  - `rotationConfidence`: `0`
  - `javaObject`: `com.google.mlkit.vision.text.Text$Element`；`getText()` = `"放置奖励"`，`getConfidence()` = `0.7431640625`，`getBoundingBox()` = `Rect(7, 16 - 132, 45)`

全屏与裁剪识别对比：

| 项目 | 全屏 `capture` | 裁剪 `crop [290,290,140,50]` |
|---|---|---|
| 返回数组长度 | 31 | 1 |
| 目标文本 | `item[20].text = "放置奖励"` | `item[0].text = "放置奖励"` |
| 目标 confidence | `0.763671875` | `0.7431640625` |
| 目标 bounds | `Rect(297, 303 - 421, 335)` | `Rect(7, 16 - 132, 45)`（局部坐标） |
| 字段结构 | `OCRResult` 六字段，`bounds` 为 Android `Rect` | 同左，结构一致 |
| 耗时 | `7704ms` | `1502ms` |

注：裁剪结果的 `bounds` 是相对于裁剪图左上角的局部坐标，不是屏幕绝对坐标；本阶段未把任何字段映射写入生产模块。

## 6. 关键字判断、释放与清理

### 6.1 关键字判断

```json
{
  "targetKeywords": ["放置", "奖励"],
  "fullKeywordHit": true,
  "cropKeywordHit": true,
  "cropRecognizedAnyText": true,
  "note": "真实识别文本命中关键字"
}
```

- 裁剪 OCR 返回的真实 `item[0].text` 为 `"放置奖励"`，同时包含关键字「放置」「奖励」；
- 全屏 OCR 也真实返回 `"放置奖励"` 与 `"获得额外奖励,"`；
- 未把空数组、异常或配置文本记为命中，未人为构造识别文本；
- 最终状态：`status=KEYWORDS_FOUND`。

### 6.2 释放

```text
RELEASE ok=true durationMs=16 error=null
usedAfterRelease=false
```

- `ocr.release()` 成功，耗时 `16ms`；
- 释放后未再调用 `detect()` 或任何实例方法；
- `crop.recycle()` 已在裁剪 `finally` 中执行；
- `captureScreen()` 原始截图未手动回收；
- 汇总结果文件写入成功：`/storage/emulated/0/botjs/mcp/tests/phase-3.2-probe-result.json`，已拉取为 `evidence/phase-3.2-probe-result.json`。

## 7. 关于 `$ocr` 的说明

- 本阶段探测脚本**没有直接访问或调用内置 `$ocr`**；
- 但官方插件 APK 内置的 Rhino 适配文件 `assets/plugin-mlkit/index-rhino.js` 内部使用 `$ocr.OCRResult` 包装结果对象（离线静态核对可见），这是官方插件自身实现细节；
- 本阶段未修改 `ocr.js`，未把 OCR 字段映射写入任何生产模块。

## 8. 失败项、未验证项与限制

1. **未修改生产模块**：`ocr.js` 的 `detect()` 仍保持 Phase 3.1 的“返回结构未核实，暂不可用”限制；Phase 3.3 业务接入需等待审核后再做。
2. **仅验证当前一帧画面**：本次画面为游戏内「放置奖励」弹窗；未验证多次冷启动、不同分辨率、不同弹窗、不同 OCR 区域或低置信度场景。
3. **架构范围限制**：APK 仅带 `arm64-v8a` / `armeabi-v7a` 原生库；本次在启用 ARM native bridge 的 MuMu x86_64 环境成功，未验证无 ARM 转译的设备。
4. **签名证书未独立校验**：本地 `apksigner` 因缺少 JAVA_HOME 未能运行；只记录官方来源、包名、版本、文件大小、SHA-256 与 aapt 信息，未使用来源不明 APK。
5. **未验证**：`ocr.detect()` 对本地 `images.read()` 图片、旋转图片、多语言/多行复杂布局、`region` 其它坐标、释放后异常行为等；本阶段未调用 `detect()` 测试释放后行为（按“释放后不再使用”要求未再访问实例）。
6. **系统授权点击说明**：唯一 UI 动作是 `auto.js` 自动点击系统截屏授权弹窗「立即开始」；没有对游戏画面做任何点击、滑动、按键或状态修改。

## 9. 交付物清单

| 文件 | 大小 | MD5 | 用途 |
|---|---:|---|---|
| `tests/phase-3.2-ocr-runtime-probe.js` | 33339 B | `76C831BC25DA004204812215A12FAB3C` | 设备 OCR 运行时探测脚本 |
| `evidence/phase-3.2-run.raw.json` | 35287 B | `F6135EBCBFB9674D861A4883725EE945` | MCP 原始运行记录（executionId=5） |
| `evidence/phase-3.2-probe-result.json` | 366336 B | `2A1DD630944DC1BD842536613C8B2EFD` | 完整结构化探测结果（真实返回字段/时序） |
| `evidence/phase-3.2-capture.png` | 311912 B | `4DDD8C361BB4BBC8EE80A1D02115D05A` | `captureScreen()` 原始全屏截图 |
| `evidence/phase-3.2-crop.png` | 7028 B | `175C5BEE43BF110ACFA98533812FE2FE` | `[290,290,140,50]` 裁剪图 |

本阶段未修改：`button.js`、`ocr.js`、`image.js`、`input.js`、`main.js`、`app.js`、`auto.js`。

本阶段没有执行游戏点击、滑动、按键，没有执行 Phase 3.3 流程。
