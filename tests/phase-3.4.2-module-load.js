/**
 * Phase 3.4.2：Rhino 设备模块加载独立探测脚本
 *
 * 计划实际部署路径：
 *   /storage/emulated/0/botjs/mcp/phase-3.4.2-module-load.js
 *
 * 依据 Bot.js 官方 Rhino engines 文档：脚本文件执行时 ScriptEngine.cwd()
 * 为脚本所在目录；因此将本脚本放在 MCP 根目录，并使用 ./button.js
 * 从同一目录加载 button.js，避免 tests 子目录带来的相对路径歧义。
 *
 * 注意：本阶段因预检旧脚本未能停止而 BLOCKED；本文件未部署、未执行。
 */

log("[P342] START");

let buttonTools = require("./button.js");

log("[P342] button module loaded");
log("[P342] find type: " + typeof buttonTools.find);
log("[P342] click type: " + typeof buttonTools.click);

if (typeof buttonTools.find !== "function") {
    throw new Error("button.find is not a function");
}

if (typeof buttonTools.click !== "function") {
    throw new Error("button.click is not a function");
}

log("[P342] STATUS: MODULE_LOAD_SUCCESS");
