# Round 06：重启模拟器后完整验证（自动授权 + 启动光之觉醒 + 多点找色点击）

## 目标

模拟器重启后验证以下完整链路：

1. `auto.js` 自动申请截图权限并自动点击系统授权弹窗「立即开始」；
2. `app.js` 按部分名称「光之觉醒」启动「次神：光之觉醒」；
3. 启动后等待 20 秒（`LAUNCH_WAIT_MS = 20000`）；
4. 使用用户提供的第一代 Rhino 图色数据做多点找色并点击；
5. `input.js` 执行点击，并确认点击后画面变化。

## 设备与脚本

- 设备序列号：`127.0.0.1:16384`（MuMu，Android 12，720×1280）
- 脚本：`tests/round-06-open-game-multicolor-click.js`
- 引擎：Rhino（Bot.js 第一代 API）
- 脚本 MD5：`FCB2F33EDE82BC4A9D171A61A3B16746`
- 设备路径：`/storage/emulated/0/botjs/mcp/tests/round-06-open-game-multicolor-click.js`

## 图色数据适配

用户原始数据：

```text
"#55b335",[[2,-27,"#92dd48"],[-87,-32,"#caf069"],[88,22,"#8fcf48"],[-80,36,"#127410"],[49,0,"#51ab32"],[50,72,"#89323a"],[-154,35,"#bfb361"],[-112,-43,"#827542"]],{region:[240,870,240,110],threshold:[26]}
```

- 基准色、8 个偏移点颜色、偏移量和 `region` 均原样保留，仅将 Auto.js 风格数据手工转换为项目 `imageTools.findMultiColors` 可接收的对象；
- 实测 `threshold = 26` 时，原生 `images.findMultiColors` 返回 `null`。离线逐帧分析发现：基准点和按钮内部 6 个偏移点可稳定命中，但两个背景偏移点 `(50,72,"#89323a")`、`(-112,-43,"#827542")` 随登录页背景动画变化，阈值 26 下持续不匹配；
- 在设备 Rhino 引擎对同一截图做阈值扫描（0、10、20、26、30、40、50、60、80、90、100、120）：阈值 26 及以下返回 `null`，阈值 50 首次命中 `(358,928)`，该坐标位于「进入游戏」按钮内部；
- 因此将测试脚本 `threshold` 交由 26 调整为 50，其余用户数据保持不变。该调整是为了适配 Bot.js 原生更严格的多点找色判定和当前登录页背景动画。

## 实测结果

调用 `engines op=run_file path=tests/round-06-open-game-multicolor-click.js timeoutMs=120000`，运行前对游戏执行 `am force-stop` 模拟冷启动。

- `executionId = 3`，`status = finished`，`durationMs = 37197`
- 自动授权：`找到授权按钮: 立即开始` → `点击结果: true` → `截屏权限请求成功`
- 启动游戏：`部分名称匹配成功: 光之觉醒 -> 次神：光之觉醒` → `Name launch result: true` → `名称启动进入目标包: true` → `LAUNCH_METHOD: name`
- 等待：`等待游戏加载 20000ms` → `等待结束`
- 多点找色：
  - 第 1 次（等待 20 秒后 0ms）：未找到；
  - 第 2 次（额外 3000ms）：未找到；
  - 第 3 次（额外 6000ms）：未找到；
  - 第 4 次（额外 9000ms）：命中坐标 `(345, 934)`；
- 点击：`[INPUT] 点击坐标: (345, 934)` → `[INPUT] 点击结果: true`
- 点击后：`当前前台包名: com.ninestudio.qycs.cn`，结果为 `ROUND6_SUCCESS`
- 点击后截图显示登录页已切换为「连接游戏中,1000......」进度画面，确认点击生效。

## 证据文件

- `evidence/round-06-before-click.png`
- `evidence/round-06-after-click.png`
- `evidence/round-06-run.raw.json`

## 备注

- 本轮只修改了测试脚本的 `threshold`（26 → 50），未修改 `auto.js`、`app.js`、`input.js`、`image.js` 生产模块。
