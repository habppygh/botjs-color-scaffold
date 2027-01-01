# Phase 2.8.7 静态审核报告：截图权限申请流程静态准备

## 1. 阶段范围与结论

- 阶段：Phase 2.8.7 · 截图权限申请流程静态准备
- 本阶段只新增两个文件，只写代码与做本地静态检查、本地 Node.js vm 桩测试。
- **明确声明：本阶段未运行设备、未向设备写入脚本、未调用权限申请 API、未申请权限、未触发系统授权弹窗、未截图、未操作游戏、未修改任何现有业务代码。**
- 新增测试脚本：`tests/phase-2.8.7-request-permission.js`（171 行）
- 新增本报告：`reports/phase-2.8.7-static-review.md`
- 本地 vm 桩测试只验证脚本控制逻辑，**不是 Rhino 设备实测**；`$images.requestScreenCapture` 在设备宿主 1.0.5 上是否可用、是否会弹窗及返回值行为，需要后续获 ChatGPT 明确批准后单独验证。

## 2. 官方 API 文档地址与参数依据

| 官方页面 | 链接 | 本阶段依据 |
|---|---|---|
| images - 图片处理 | https://docs.botjs.org/rhino/api/images.html | `$images.getScreenCaptureOptions()`：获取当前截图配置选项；未申请截图权限时返回 `null`。`$images.requestScreenCapture(options)`：向系统申请屏幕截图权限，返回是否请求成功；`options` 支持 `width`（默认 -1）、`height`（默认 -1）、`orientation`（默认 0；1 = ORIENTATION_PORTRAIT 竖屏，2 = ORIENTATION_LANDSCAPE 横屏，-1 = 当前方向）、`async`（默认 false）；已有截图权限时再次申请会抛出异常；截图权限无法在脚本引擎之间共享。 |
| ui/permission-guide - 权限引导 | https://docs.botjs.org/rhino/api/ui/permission-guide.html | 第 5 类“截图权限”：状态判断 `$images.getScreenCaptureOptions()`，申请权限 `$images.requestScreenCapture(options)`，取消权限 `$images.stopScreenCapture()`。 |

### 申请参数与选择理由

脚本申请时使用：

```js
let options = {
    orientation: 1,
    async: false
};
```

- `orientation: 1`：官方定义为 ORIENTATION_PORTRAIT（竖屏截图）。当前设备屏幕为 720×1280、rotation 0（竖屏），采用竖屏参数。
- `async: false`：官方定义为非异步截图，保持后续可使用 `captureScreen()` 的常规截图路径；不采用 `async: true` 的 `screen_capture` 事件路线。
- 不指定 `width`、`height`：使用官方默认值 `-1`（自动设置为设备屏幕宽度/高度），符合本阶段“最小申请参数”要求。

## 3. 脚本执行流程

1. 初始化 `passCount` / `failCount`。
2. API 检查（属性读取使用 try/catch）：
   - `$images` 是否存在；
   - `$images.getScreenCaptureOptions` 是否为 function；
   - `$images.requestScreenCapture` 是否为 function。
   - 检查项分别记为 `全局对象 $images 存在`、`接口 $images.getScreenCaptureOptions 存在且为 function`、`接口 $images.requestScreenCapture 存在且为 function`。
   - 只有三个检查全部通过（`apiReady`）才继续；否则记录门禁未通过，不查询、不申请，输出 `PHASE 2.8.7 FAILED`。
3. 查询权限状态：
   - 调用一次 `$images.getScreenCaptureOptions()`，try/catch 包裹，记录 `statusQueryCalls`。
   - 返回 `null`：记录“查询结果: null（当前引擎未申请截图权限）”，允许进入申请流程。
   - 返回 `object`：记录“查询结果: object（当前引擎已有截图权限）”，跳过申请，最终状态 `PHASE 2.8.7 ALREADY_GRANTED`。
   - 调用异常：记录“查询结果: 异常”，不申请权限，最终状态 `PHASE 2.8.7 FAILED`。
   - 其他返回类型：记录异常返回类型与标签，“查询结果: 异常”，不申请权限，最终状态 `PHASE 2.8.7 FAILED`。
4. 申请权限（仅当 API 检查通过且查询结果严格为 `null`）：
   - 调用一次 `$images.requestScreenCapture({orientation: 1, async: false})`，try/catch 包裹，记录 `requestCalls`；无重试。
   - 返回 `true`：记录“申请 API 返回 true（请求成功）”，最终状态 `PHASE 2.8.7 REQUEST_SUCCESS`。
   - 返回 `false`：记录“申请 API 返回 false（请求失败）”，该检查 FAIL，最终状态 `PHASE 2.8.7 REQUEST_FAILED`。
   - 抛出异常：捕获并记录异常，该检查 FAIL，不重试，最终状态 `PHASE 2.8.7 REQUEST_FAILED`。
   - 返回非 boolean 的其他类型：记录异常返回类型与标签，该检查 FAIL，最终状态 `PHASE 2.8.7 REQUEST_FAILED`。
5. 汇总输出（任何路径都输出）：
   - `状态查询 API 调用次数: <statusQueryCalls>`
   - `权限申请 API 调用次数: <requestCalls>`
   - `查询结果: <null | object | 异常 | 未执行（API 检查未通过）>`
   - `申请结果: <true | false | 异常 | 未申请>`
   - `通过: X，失败: Y`
   - 最终状态：`PHASE 2.8.7 ALREADY_GRANTED` / `PHASE 2.8.7 REQUEST_SUCCESS` / `PHASE 2.8.7 REQUEST_FAILED` / `PHASE 2.8.7 FAILED`

## 4. 本地 Node.js vm 桩测试结果（非 Rhino 设备实测）

测试方式：使用本地 Node.js `vm.runInNewContext` 运行仓库脚本，模拟 `$images`、`log`，统计状态查询调用次数 `queryCalls`、权限申请调用次数 `requestCalls`，并挂载禁止 API 桩（全局 `requestScreenCapture`、`captureScreen`、`$automator.takeScreenshot`、`shell`、`input`、`click`、`$images.stopScreenCapture`、`$images.captureScreen`）统计 `forbiddenCalls`。所有场景均未把异常抛到外层（`threw=null`），所有场景 `forbiddenCalls=0`，所有场景申请调用次数 `requestCalls <= 1`。

### 4.1 任务书要求的九种场景

| 序号 | 场景 | 状态查询调用次数 | 权限申请调用次数 | 禁止 API 调用次数 | PASS / FAIL | 最终状态 |
|---|---|---|---|---|---|---|
| 1 | `$images` 不存在 | 0 | 0 | 0 | 0 PASS / 3 FAIL | `PHASE 2.8.7 FAILED` |
| 2 | 状态查询 API 不存在 | 0 | 0 | 0 | 2 PASS / 1 FAIL | `PHASE 2.8.7 FAILED` |
| 3 | 申请 API 不存在 | 0 | 0 | 0 | 2 PASS / 1 FAIL | `PHASE 2.8.7 FAILED` |
| 4 | 状态查询抛异常 | 1 | 0 | 0 | 3 PASS / 1 FAIL | `PHASE 2.8.7 FAILED` |
| 5 | 状态返回 object | 1 | 0 | 0 | 5 PASS / 0 FAIL | `PHASE 2.8.7 ALREADY_GRANTED` |
| 6 | 状态返回 null，申请返回 true | 1 | 1 | 0 | 6 PASS / 0 FAIL | `PHASE 2.8.7 REQUEST_SUCCESS` |
| 7 | 状态返回 null，申请返回 false | 1 | 1 | 0 | 5 PASS / 1 FAIL | `PHASE 2.8.7 REQUEST_FAILED` |
| 8 | 状态返回 null，申请抛异常 | 1 | 1 | 0 | 5 PASS / 1 FAIL | `PHASE 2.8.7 REQUEST_FAILED` |
| 9 | 状态返回异常类型（字符串 `"invalid"`） | 1 | 0 | 0 | 4 PASS / 1 FAIL | `PHASE 2.8.7 FAILED` |

### 4.2 补充场景（申请返回非 boolean 异常类型）

| 序号 | 场景 | 状态查询调用次数 | 权限申请调用次数 | 禁止 API 调用次数 | PASS / FAIL | 最终状态 |
|---|---|---|---|---|---|---|
| 10 | 状态返回 null，申请返回字符串 `"unexpected"` | 1 | 1 | 0 | 5 PASS / 1 FAIL | `PHASE 2.8.7 REQUEST_FAILED` |

### 4.3 关键行为确认

- 场景 1–3：API 检查不通过时 `queryCalls=0`、`requestCalls=0`，不会提前查询或申请；正常输出 FAILED，不崩溃。
- 场景 4：状态查询异常被 try/catch 捕获，`requestCalls=0`，不申请；日志记录 `$images.getScreenCaptureOptions() 调用异常: Error: mock query failure`。
- 场景 5：返回 object 时 `requestCalls=0`，日志包含“已有截图权限，跳过申请”，最终 `ALREADY_GRANTED`。
- 场景 6：null + true 时 `queryCalls=1`、`requestCalls=1`，最终 `REQUEST_SUCCESS`。
- 场景 7：null + false 时 `requestCalls=1`，申请返回 false 判 FAIL，最终 `REQUEST_FAILED`。
- 场景 8：null + 申请抛异常时异常被捕获，`requestCalls=1` 无重试，最终 `REQUEST_FAILED`。
- 场景 9：状态返回异常类型时不申请（`requestCalls=0`），最终 FAILED。
- 场景 10（补充）：申请返回非 boolean 类型时记录异常返回类型，判 FAIL，最终 `REQUEST_FAILED`。
- 所有场景均输出汇总行：状态查询 API 调用次数、权限申请 API 调用次数、查询结果、申请结果、通过/失败数量、最终状态。
- Harness 汇总：`scenarios=10 failures=0 allScenariosOk=true`，退出码 0。

## 5. 静态检查结果

| 检查项 | 结果 |
|---|---|
| `node --check tests/phase-2.8.7-request-permission.js` | 通过（exit 0） |
| 禁止 `const` | 未使用 |
| 优先 `let`，非必要不用 `var` | 未使用 `var`，变量使用 `let` |
| 箭头函数、模板字符串、`class`、展开运算符、`eval`、`Function` | 均未使用 |
| 引入 Node.js 运行时 API 或依赖 | 未引入（`vm` 仅在本地临时 harness 中使用，仓库脚本内不使用） |
| 允许使用的 API | 仅 `$images.getScreenCaptureOptions()`（可执行调用点：脚本第 76 行，1 处）与 `$images.requestScreenCapture(options)`（可执行调用点：脚本第 107 行，1 处） |
| `$images.stopScreenCapture()` | 可执行代码中 0 次（仅注释/说明文字提及） |
| 全局 `requestScreenCapture()` | 可执行代码中调用 0 次（仅 `$images.requestScreenCapture` 的允许调用） |
| `captureScreen()` / `$images.captureScreen()` | 可执行代码中 0 次 |
| `$automator.takeScreenshot()` | 可执行代码中 0 次 |
| ADB、Root、shell、input、click | 可执行代码中均 0 次 |
| 自动点击 / 自动确认 / 自动处理系统授权弹窗逻辑 | 无 |
| 是否截图 | 否（脚本不含任何截图 API） |
| 是否启动游戏或操作设备输入 | 否 |
| 是否修改现有业务代码 | 否（`image.js` MD5 保持 `AAE74D0E8FBEBD6B88CB7132FB2EF7EE`） |

说明：静态关键字扫描前先去除注释；脚本的说明注释和日志字符串中为了描述规则可能出现禁止 API 的名称，可执行代码中不存在对应调用。

## 6. 文件 MD5 与 Git 提交

| 文件 | 状态 | 行数 | MD5 |
|---|---|---|---|
| `tests/phase-2.8.7-request-permission.js` | 新增 | 171 | `086097E00D697EFF37C5627941436254` |
| `reports/phase-2.8.7-static-review.md` | 新增 | — | 见交付消息 |
| `image.js` | 未修改 | — | `AAE74D0E8FBEBD6B88CB7132FB2EF7EE` |

- 基线：`6af355959f7b529fe3ff7b1b4c44856a2d267011`（Phase 2.8.6 实测报告）
- 第一次提交（测试脚本）：`8bf43e609619e9ebd9d1d0ec6e45ba98373baaaa`
- 第二次提交（本报告）：随后单独提交
- Compare（基线到最终 HEAD）：仅有 `tests/phase-2.8.7-request-permission.js`（A）与 `reports/phase-2.8.7-static-review.md`（A）两个新增文件；无任何修改/删除已有文件。
- 最终 HEAD 与报告 MD5 在交付消息中提供，并以 GitHub main 为准。

## 7. 禁止事项与审批边界确认

- 未运行设备脚本：是
- 未向设备写入文件：是
- 未调用 `$images.requestScreenCapture(options)`：是
- 未调用全局 `requestScreenCapture()`：是
- 未调用 `$images.getScreenCaptureOptions()` 于设备（仅本地 VM 桩）：是
- 未申请权限、未触发系统授权弹窗、未截图：是
- 未调用 `$images.stopScreenCapture()`、`captureScreen()`、`$images.captureScreen()`、`$automator.takeScreenshot()`：是
- 未调用 ADB、Root、shell、input、click：是
- 未编写自动点击、自动确认或自动处理系统授权弹窗逻辑：是
- 未修改 `image.js`、`main.js`、`auto.js`、`app.js`、`input.js` 或其他现有业务文件：是
- 本阶段仅静态准备；后续如获批准进行设备申请测试，系统授权弹窗必须由用户本人处理，脚本不会替用户点击。
