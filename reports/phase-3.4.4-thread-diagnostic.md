# Phase 3.4.4：`ocr-diag.js` 实际内容与脚本线程只读核查报告

## 1. 结论摘要

本阶段仅执行只读核查，**PASS（诊断完成且证据完整）**；该 PASS 只代表本阶段只读诊断工作完整，不代表旧执行问题已解决。

关键结论：

1. **旧脚本真实内容**：`/storage/emulated/0/botjs/mcp/tests/ocr-diag.js` 存在，大小 `1655` 字节，MD5 `f55b4dbbf9fe714789b7c8a6c0bf5c09`，修改时间 `2027-01-01 10:28:55.000000000 +0800`，Change 时间 `2027-01-01 10:29:18.530629733 +0800`。脚本是一次线性 OCR 诊断：读取 `ocr-screen-test.png`，若 `$ocr` 存在则尝试旧 OCR API，若 `$plugins` 存在则加载 MLKitOCR 插件并 `new MLKitOCR()`、`detect`、`release`；各段有 `try/catch`，最后 `img.recycle()` 并 `log end`。**没有 `while(true)` 或无限递归**，唯一循环有上限 `i < 40`。
2. **持续消耗 CPU 的线程**：在 PID `2137`（`org.botjs.app:script`）中，**TID `4271`、线程名 `ts/ocr-diag.js]`、状态 `R`（running）**在两次采样中持续处于运行态，8.21 秒内 CPU 增加 `794 ticks` = 7.94 秒，约 **96.7% 单核占用**，占进程内所有线程 CPU 增量的 **95.78%（794/829）**。
3. **与 executionId=4 的对应**：`engines op=list` 唯一登记执行是 `executionId=4`、路径 `/storage/emulated/0/botjs/mcp/tests/ocr-diag.js`、状态 `running`；TID `4271` 线程名包含 `ocr-diag.js`，其推算启动时间约 `10:29:18.06`，与脚本文件 Change 时间 `10:29:18.53` 高度吻合，并且它是唯一 `R` 状态且占满约一核的线程。这是强名称 + 强时间 + 唯一活动线程对应；但 MCP 与 `/proc` 没有直接返回 `executionId -> TID` 字段，因此严格说是**高度对应的间接映射，不是引擎内部显式映射**。
4. **是否有足够证据认为旧执行仍在工作**：**有足够只读证据认为旧执行仍在实际运行并持续占用约一个 CPU 核**，不能当作无害的陈旧登记直接忽略。当前 `engines.list` 的 `running` 并非仅有静态登记支撑，同时存在活跃的 Rhino/脚本线程对应。
5. **仍无法确认**：没有读取线程栈（避免额外权限/提权），无法确定 TID `4271` 当前具体卡在 `ocr-diag.js` 的哪一行或哪个调用（是 `$ocr.detect`、`new MLKitOCR()`、`mlOcr.detect()`、插件加载还是 Rhino/底层内部逻辑）；没有引擎内部显式 `executionId=4 -> TID 4271` 字段；没有 OCRDIAG 日志可定位执行进度。

- 是否运行脚本：**否，0 次**
- 是否屏幕输入/截图/OCR/点击：**否，0 次**
- 是否设备文件修改/同步：**否，0 次**
- 是否重启/强杀/清数据：**否**

## 2. 基线与提交信息

- 基线 HEAD：`b813c361ec34463826bec104218cca873c67e30c`（Phase 3.4.3 报告提交）
- 本阶段证据提交 SHA：`08ed626ef9bb26410a1e097313af87dcef1272ef`（short `08ed626`）
- Compare（基线 → 证据提交）：
  `https://github.com/habppygh/botjs-color-scaffold/compare/b813c361ec34463826bec104218cca873c67e30c..08ed626ef9bb26410a1e097313af87dcef1272ef`
- 本报告随后单独提交；最终报告 HEAD 以仓库最新 `main` 提交为准（交付回报中同步给出最终 HEAD）。

## 3. 旧脚本 `ocr-diag.js` 实际内容

### 3.1 文件元数据

| 项目 | 值 |
|---|---|
| 路径 | `/storage/emulated/0/botjs/mcp/tests/ocr-diag.js` |
| 是否存在 | 是 |
| 大小 | `1655` 字节 |
| MD5 | `f55b4dbbf9fe714789b7c8a6c0bf5c09` |
| 权限/属主 | `-rw-rw---- u0_a39 media_rw` |
| Modify | `2027-01-01 10:28:55.000000000 +0800` |
| Change | `2027-01-01 10:29:18.530629733 +0800` |

完整原始输出及 43 行脚本全文已保存在 `evidence/phase-3.4.4-thread-diagnostic.raw.json` 的 `ocrDiag.lsStatMd5RawLines` 与 `ocrDiag.contentRaw`。

### 3.2 脚本实际做什么

脚本内容概括（非改写执行，仅静态阅读）：

1. `let tag = "[OCRDIAG]";`
2. `log(tag + " start");`
3. 输出 `typeof $ocr`、`typeof $plugins`。
4. 调用 `images.read("/storage/emulated/0/botjs/mcp/tests/ocr-screen-test.png")` 读取固定测试图片。
5. 若图片为 null，输出 `image read failed`；否则：
   - 输出图片宽高；
   - **分支 A**：若 `typeof $ocr !== "undefined"`，在 `try/catch` 中：
     - `let ocr = $ocr.create({ models: "slim" });`
     - `let result = ocr.detect(img);`
     - 输出结果数量，并循环最多 40 项输出 `text/confidence/bounds`；
     - `ocr.release();` 并输出 release ok；
     - 异常输出 `$ocr error: ...`。
   - **分支 B**：若 `typeof $plugins !== "undefined"`，在 `try/catch` 中：
     - `let MLKitOCR = $plugins.load("org.autojs.autojspro.plugin.mlkit.ocr");`
     - `let mlOcr = new MLKitOCR();`
     - `let mlResult = mlOcr.detect(img);`
     - 输出检测数量；
     - `mlOcr.release();` 并输出 release ok；
     - 异常输出 `plugin error: ...`。
   - `img.recycle();` 并输出 `recycled`。
6. `log(tag + " end");`

### 3.3 静态结构分析

- 脚本没有 `while(true)`、无限递归或其他显式死循环；
- 唯一循环为 `for (let i = 0; i < result.length && i < 40; i++)`，有明确上限；
- 两个 OCR 分支均有 `try/catch`，按源码逻辑异常应被捕获并输出日志后继续到 `img.recycle()` 与 `log(tag + " end")`；
- 但实际运行是否进入某个分支、是否在某次调用内部未返回，仅凭源码不能确定；
- 脚本可能长期阻塞/忙等的调用点包括：`images.read`、`$ocr.create`、`ocr.detect`、`$plugins.load`、`new MLKitOCR()`、`mlOcr.detect()`、`mlOcr.release()`、`ocr.release()`，或 Rhino/插件内部执行；
- 注意：Phase 3.4.3 保存的 logcat 缓冲区中没有检索到 `OCRDIAG` 文字（`log()` 可能不会写入 logcat 缓冲区或当前阶段之前没有产生该标记）；本阶段未重新抓取 logcat。

## 4. MCP `engines op=list` 唯一一次查询

本阶段只调用了一次 `MCP engines op=list`，未调用 `stop`、`stop_all`、`run_file`：

```json
{"count":1,"executions":[{"executionId":4,"name":"/storage/emulated/0/botjs/mcp/tests/ocr-diag.js","state":"running"}]}
```

- 唯一登记执行：`executionId=4`；
- 名称与旧脚本路径一致；
- 状态仍为 `running`；
- 未返回 `engine`、`path`、`startedAt`、`uptimeMs` 等额外字段。

## 5. 脚本进程线程检查

### 5.1 `ps -T -p 2137`

命令：`adb -s 127.0.0.1:16384 shell 'ps -T -p 2137'`

- 共列出 `67` 个线程；
- **TID `4271`**：`USER=u0_a52`、`PID=2137`、`TID=4271`、`PPID=1095`、`WCHAN=0`、**`S=R`**、`CMD=ts/ocr-diag.js]`；
- 其余线程大多为 `S` 状态（Binder、RenderThread、MLHandler、DefaultDispatch 等）；
- 该线程名长度为 15 字符，显示为 `ts/ocr-diag.js]`（是包含 `ocr-diag.js` 的线程名截断显示）。

### 5.2 `/proc/2137/task/` 两次采样

采样时间：

| 采样 | 设备时间 | uptime |
|---|---|---|
| 样本 1 | `2027-01-01 11:16:40 +0800` | `4199.61` 秒 |
| 样本 2 | `2027-01-01 11:16:48 +0800` | `4207.82` 秒 |

- 采样间隔：约 `8.21` 秒；
- 两次均读取到 `67` 个线程；
- 全部线程的 `wchan` 读取均返回 `0`，未出现权限错误；未读取线程栈（避免额外权限/提权）；
- 7 个线程 CPU 时间有非零增量，总计 `829 ticks`（`CLK_TCK=100`，合计约 `8.29` CPU 秒）：

| TID | 线程名 | 状态（样本1→样本2） | utime 增量 | stime 增量 | 总增量 ticks | 占进程线程 CPU 增量比例 |
|---|---|---|---|---|---|---|
| **4271** | **`ts/ocr-diag.js]`** | **R → R** | **394** | **400** | **794** | **95.78%（794/829）** |
| 2805 | `RenderThread` | S → S | 14 | 6 | 20 | 2.41% |
| 2137 | `otjs.app:script` | S → S | 4 | 3 | 7 | 0.84% |
| 2369 | `Thread-1` | S → S | 3 | 1 | 4 | 0.48% |
| 3402 | `Binder:2137_A` | S → S | 1 | 1 | 2 | 0.24% |
| 2908 | `Binder:2137_1` | S → S | 1 | 0 | 1 | 0.12% |
| 4972 | `DefaultDispatch` | S → S | 1 | 0 | 1 | 0.12% |

其余 60 个线程两次采样 `utime+stime` 无变化。

### 5.3 TID 4271 详情

`/proc/2137/task/4271/stat` 与 `/proc/2137/task/4271/status` 只读结果：

- `Name: ts/ocr-diag.js]`
- `State: R (running)`
- `Pid: 4271`，`Tgid: 2137`，`PPid: 1095`
- `Uid/Gid: 10052`
- `state = R`
- 样本 2 `utime=126888`、`stime=134490`（合计 `261378` ticks = `2613.78` CPU 秒；包括该线程生命周期累计值）
- `starttime = 135788` ticks（`CLK_TCK=100` → `1357.88` 秒）
- 推算线程启动时间：
  - 样本 2 设备时间 `11:16:48 +0800` − uptime `4207.82s` = 系统启动约 `10:06:40.18`；
  - `10:06:40.18 + 1357.88s` = **`10:29:18.06`**；
  - 与 `ocr-diag.js` 的 `Change: 10:29:18.530629733` 相差约 `0.5` 秒以内。
- 两次采样均处于 `R` 状态；`wchan=0`；`ps -T` 同样显示 `S=R`、`WCHAN=0`。
- CPU 消耗：`794 ticks / 8.21s = 7.94s CPU / 8.21s wall ≈ 96.7% 单核占用`。

## 6. 能否将这些线程与 `executionId=4` 对应

### 支持对应的证据

1. `engines op=list` 只登记了一个运行中的执行：`executionId=4`，路径 `/storage/emulated/0/botjs/mcp/tests/ocr-diag.js`；
2. PID `2137` 内唯一高占用且处于 `R` 状态的线程是 TID `4271`，其线程名 `ts/ocr-diag.js]` 明确包含 `ocr-diag.js` 文件名；
3. TID `4271` 的 starttime 换算启动时间约 `10:29:18.06`，与旧脚本文件 Change 时间 `10:29:18.53` 高度吻合；
4. 其他 66 个线程中仅 6 个有少量 CPU 增量，合计 35 ticks，而 TID `4271` 单独消耗 794 ticks，明显是长期活跃脚本线程。

### 对应关系的限制

- `MCP engines.list` 未返回 `tid` 或 `threadId` 字段；
- `/proc/2137/task/4271/` 也不包含 `executionId` 字段；
- 因此这是**强名称 + 强启动时间 + 唯一活动线程对应**，不是引擎内部直接给出的 `executionId=4 -> TID 4271` 显式绑定。严格表述应为“高度对应/强烈指向”，不是 100% API 级直接映射。

## 7. 是否有足够证据认为旧执行仍在工作

**有足够证据认为旧执行仍在实际运行并持续工作/消耗 CPU。**

- `engines.list` 持续显示唯一执行 `executionId=4` 为 `running`；
- 仅 Sampled 8.21 秒内，线程 TID `4271`（名称包含 `ocr-diag.js`）持续 `R` 状态并消耗 7.94 秒 CPU，占整个脚本进程线程 CPU 增量的 95.78%，约一个完整 CPU 核；
- 该线程启动时间与 `ocr-diag.js` 文件写入/变更时间高度吻合。

因此，不能再以“只是 `engines.list` 陈旧记录、可能无害”来处理；旧执行有活跃运行时承载。由于没有线程栈，仍无法确认它是在正常长任务中、在 OCR 插件/原生层阻塞/忙等，还是在 Rhino/脚本层发生死循环或异常未退出。

## 8. 尚未确认的事项

1. **具体卡点未知**：没有读取 TID `4271` 的线程栈或 Rhino 调用栈（读取内核栈通常需额外权限；本阶段未尝试、未提权、未改变设备状态），无法确定当前停留在 `ocr-diag.js` 的哪一行或哪个 API。
2. **没有直接 ID 映射**：缺少引擎内部 `executionId=4 -> TID 4271` 字段，只能强对应。
3. **没有 OCRDIAG 日志定位**：现有 logcat 原始缓冲区未出现 OCRDIAG 标记，无法判断脚本执行到哪一步。
4. 无法判断该线程是否可能自行恢复，还是需要 ChatGPT 后续批准的受控清理/重启；本阶段严格未做任何清理或重启。

## 9. 本阶段全部设备操作（全部只读）

1. `adb -s 127.0.0.1:16384 shell "ls -l ...; stat ...; md5sum ... ocr-diag.js"` 读取旧脚本元数据/MD5；
2. `adb -s 127.0.0.1:16384 shell "cat .../ocr-diag.js"` 读取旧脚本全文（43 行）；
3. `MCP engines op=list` **仅一次**；
4. `adb -s 127.0.0.1:16384 shell 'ps -T -p 2137'`；
5. 两次读取 `/proc/2137/task/*` 的 `comm/stat/wchan`，间隔约 8.21 秒，并读取设备 uptime/date；
6. 读取 `/proc/2137/task/4271/stat` 与 `/proc/2137/task/4271/status`。

**未执行**：`engines.stop`、`engines.stop_all`、`engines.run_file`；未运行任何 Rhino/Node 脚本；未部署/同步任何文件；未修改/删除任何设备文件；未重启或强杀 Bot.js/模拟器；未清缓存/数据；未启动/停止/切换游戏；未截图/OCR/点击/滑动/按键/ADB input；未安装或更新插件。

## 10. 交付文件（仅新增 3 个）

| 文件 | 状态 | 说明 |
|---|---|---|
| `evidence/phase-3.4.4-thread-diagnostic.raw.json` | 新增 | `ocr-diag.js` 元数据与全文、唯一一次 `engines.list` 原始响应、`ps -T` 原始输出、两次 67 线程原始采样、TID 4271 详情及计算汇总 |
| `evidence/phase-3.4.4-result.json` | 新增 | 结构化诊断结论（verdict=PASS、旧执行仍在工作的证据与限制、未确认项） |
| `reports/phase-3.4.4-thread-diagnostic.md` | 新增 | 本报告（随后单独提交） |

未修改任何生产代码、其他报告或既有证据；不打 ZIP。
