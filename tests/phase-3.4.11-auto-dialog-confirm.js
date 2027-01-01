/**
 * Phase 3.4.11
 * 截图授权弹窗消失确认：独立设备验证
 * 只调用 auto.js，不运行 main.js，不操作游戏。
 */

log("[P3411] START");

let autoGrant = require("auto.js");
let autoReturn = null;
let autoError = null;

try {
    autoReturn = autoGrant();
} catch (e) {
    autoError = e;
    log("[P3411] AUTO_ERROR: " + String(e));
}

log("[P3411] AUTO_RETURN_VALUE: " + autoReturn);

if (autoError != null) {
    log("[P3411] STATUS: AUTO_ERROR");
} else if (autoReturn === true) {
    log("[P3411] STATUS: AUTO_RETURNED_TRUE");
} else {
    log("[P3411] STATUS: AUTO_RETURNED_FALSE");
}

log("[P3411] END");
