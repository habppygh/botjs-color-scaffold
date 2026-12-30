# Phase 1.4.1 · 最终通用性修正报告（纯静态，未运行设备）

- 阶段：Phase 1.4.1
- 结果：**完成（静态修正，未进行任何设备测试）**
- 时间：2026-12-30

## 1. 修改前后差异

仅修改 `main.js`：

```diff
-var TARGET_PACKAGE = "com.ninestudio.qycs.cn";
-var TARGET_ACTIVITY = "com.cocos.game.AppActivity";
-
 var dir = engines.myEngine().cwd();
```

```diff
 var finalSuccess = launchResult.success === true &&
-    finalPackage === TARGET_PACKAGE &&
-    finalActivity === TARGET_ACTIVITY &&
+    finalPackage === launchResult.packageName &&
     width > 0 && height > 0;
```

- 删除了 `main.js` 中写死的游戏包名 `TARGET_PACKAGE` 和游戏 Activity `TARGET_ACTIVITY`。
- 最终包名验证改为 `finalPackage === launchResult.packageName`（使用 `app.js` 返回的包名）。
- `currentActivity()` 仍正常读取并输出日志（`[MAIN] Final activity: ...`），但不再参与成功判定，不写死任何游戏 Activity。
- 其余流程未动：`auto.js` 授权、启动前截图、`app.js` 启动、`launchResult.waitMs` 等待、`captureScreen(afterPath)`、`images.read(afterPath)`、尺寸 > 0 检查、`img.recycle()`。

## 2. 修改后的最终成功条件

```js
var finalSuccess = launchResult.success === true &&
    finalPackage === launchResult.packageName &&
    width > 0 && height > 0;
```

- 保留了 `launchResult.success === true` 检查、包名检查、截图读取成功检查（`img == null` 时提前 exit）和宽高 > 0 检查。
- 未放松截图读取和包名检查。

## 3. 五个 JS 文件 MD5（本阶段结束时）

| 文件 | 大小 | MD5 | 本阶段是否修改 |
|---|---|---|---|
| `main.js` | 2411 B | `E773290A8E2BFBAEF6BE6872E74629EC` | **已修改**（按任务书仅改通用性两处 + 删除常量） |
| `auto.js` | 1563 B | `FCC53C761355A13E159BF834509DCFAC` | 未修改 |
| `app.js` | 5257 B | `C9244484865D70DE2DF3BFF1D6B57BE9` | 未修改 |
| `input.js` | 258 B | `E4C56BC213275D6F068B2726F1436794` | 未修改 |
| `image.js` | 925 B | `C6D4D152717DD692B8CEE0F61BD5A54B` | 未修改 |

- 未修改设备上的脚本（本阶段不运行设备）。

## 4. README.md 未修改的证明

- `README.md`：12461 B，MD5 `189FD79498F1FA0200A06AC5E3BC07D5`。
- `git status --short` 中只有 ` M main.js`（没有 `README.md`），说明 README.md 未被修改。
- README 中「换游戏只改 `app.js` 顶部三项配置」现在与代码一致：`main.js` 不再包含任何具体游戏名称、包名或 Activity；换游戏只改 `app.js` 的 `APP_NAME` / `PACKAGE_NAME` / `LAUNCH_WAIT_MS`，`main.js` 用 `launchResult.packageName` 验证前台包名。

## 5. 静态检查结果

| 检查项 | 检查方式 | 结果 |
|---|---|---|
| `main.js` 不再出现固定目标包名 | `Select-String main.js -Pattern 'com\.ninestudio\|AppActivity\|TARGET_PACKAGE\|TARGET_ACTIVITY'` | 无匹配（0 行） |
| `main.js` 不再出现固定目标 Activity | 同上 | 无匹配 |
| `main.js` 仍使用 `launchResult.waitMs` | 搜索 `launchResult\.waitMs` | 第 36、37 行：日志 + `sleep(launchResult.waitMs)` |
| `main.js` 仍正确调用 `img.recycle()` | 搜索 `img\.recycle` | 第 65、66 行：`img.recycle(); log(...)` |
| `captureScreen(path)` 结果没有被错误 recycle | 检查代码第 42 行 | `captureScreen(afterPath);` 为独立语句，未赋值给 Image 变量，未调用 recycle；仅回收 `images.read(afterPath)` 得到的 `img` |
| `app.js` 三个用户配置项保持不变 | 查看 `app.js` 顶部 | `APP_NAME = "光之觉醒"`、`PACKAGE_NAME = "com.ninestudio.qycs.cn"`、`LAUNCH_WAIT_MS = 20000` 均在，MD5 与 Phase 1.0 一致 |
| README 换游戏说明与实际代码一致 | 对比 README 第 5 节与 main.js | 一致：换游戏只改 app.js 顶部三项，main.js 用 `launchResult.packageName` |
| 语法检查 | `node --check main.js`（仅本地语法检查，不在设备运行） | 通过，无报错 |
| 变更范围 | `git status --short` + 文件 MD5 | 仅 `main.js` 修改，新增本报告；`auto.js`/`app.js`/`input.js`/`image.js`/`README.md` 未改 |
| 未新增 JS 文件/依赖 | 目录检查 | 未新增 JS 文件，未引入任何依赖 |

## 6. 本阶段没有运行设备测试

- **本阶段为纯静态修正，未运行任何设备测试**：未调用 `engines.run_file`，未启动游戏，未申请截图权限，未点击任何控件，未使用 Shell/ADB 输入/RootAutomator，未修改模拟器设置，未打包 ZIP。
- 未对 `main.js` 的新版本做真机执行验证（按任务书「只修改代码，不进行设备测试」）。之前的 Phase 1.4 真机整合测试结论（executionId=9 等）仍然有效，但对应的是修改前的 `main.js`（MD5 `99D6C2DEBC4AC7AD474D5C5B0EC42C23`）；本次修改只删除了两处写死的游戏相关常量并改为使用 `launchResult.packageName`，逻辑由静态检查覆盖。

## 7. 验收与提交

| 项目 | PASS 标准 | 结果 |
|---|---|---|
| 通用包名验证 | 使用 `launchResult.packageName` | 是（第 70 行） |
| Activity 检查 | 不再写死游戏 Activity | 已删除 `TARGET_ACTIVITY`，仅日志输出 `finalActivity` |
| 截图验证 | 保持图片读取和尺寸检查 | 保持 `images.read` + `width > 0 && height > 0` |
| 资源释放 | 保持正确的 recycle 规则 | 只 `img.recycle()`，不回收 `captureScreen(path)` |
| 配置一致性 | README 换游戏说明与代码一致 | 一致 |
| 变更范围 | 仅修改指定文件 | 仅 `main.js` + 新增本报告 |
| 执行纪律 | 完全静态，不运行设备 | 未运行任何设备操作 |
| GitHub | 修改及报告提交完整 | 提交 `Phase 1.4.1: remove game-specific checks from main flow` |

- 自我裁定：**PASS（静态修正完成）**