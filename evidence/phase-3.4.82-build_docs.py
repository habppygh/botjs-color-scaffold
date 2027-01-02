import os, json, hashlib
ws = os.path.dirname(os.path.abspath(__file__))
repo = r"D:\botjs\rhino"
ev = os.path.join(repo, "evidence")

def meta(path):
    b = open(path, "rb").read()
    return {"path": path.replace("\\", "/"), "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}

roles = {
    "phase-3.4.77-adb-devices-before.txt": "ADB online before click",
    "phase-3.4.77-foreground-before.txt": "foreground before click",
    "phase-3.4.77-device-hashes-before.txt": "device hashes before click",
    "phase-3.4.77-pre-click-adb.png": "pre-click screenshot showing received reward 71.28A and confirm button",
    "phase-3.4.77-button-measure.txt": "historical green confirm button pixel measurement: pixels 12162 bbox 256 999 463 1073 center 359 1036",
    "phase-3.4.77-click-script.txt": "inline Rhino click script: inputTools(359,1036) once",
    "phase-3.4.77-mcp-run-raw.txt": "raw MCP engines op=run response",
    "phase-3.4.77-mcp-run-content.txt": "MCP console content: [INPUT] (359,1036), result true, CLICK_ONCE_RETURNED_TRUE",
    "phase-3.4.77-mcp-run-structured.json": "structured MCP execution record executionId 7",
    "phase-3.4.77-after-click-1s.png": "screenshot ~1.1s after click: placement reward popup revealed/displayed",
    "phase-3.4.77-after-click-observed.png": "screenshot ~26.2s after click: placement reward popup remains",
    "phase-3.4.77-final-state.png": "final state after click: placement reward popup remains, confirm not clicked",
    "phase-3.4.77-device-hashes-after.txt": "device hashes after click",
    "phase-3.4.77-adb-devices-after.txt": "ADB online after click",
    "phase-3.4.77-foreground-after.txt": "foreground after click",
    "phase-3.4.77-mcp-engines-list-after.json": "MCP engines list after click"
}
hist = []
for name in sorted(roles):
    p = os.path.join(ev, name)
    m = meta(p)
    m["file"] = "evidence/" + name
    m["role"] = roles[name]
    hist.append(m)
# include 3.4.81 final references
extra = {}
for name in ("phase-3.4.81-post-run-final-confirmed.png", "phase-3.4.81-post-run-final-confirmed-ocr.json", "phase-3.4.81-flow-result.json"):
    m = meta(os.path.join(ev, name))
    m["file"] = "evidence/" + name
    extra[name] = m
with open(os.path.join(ws, "history-index-3477.json"), "w", encoding="utf-8") as f:
    json.dump({"phase_3_4_77_evidence_index": hist, "phase_3_4_81_final_references": extra}, f, ensure_ascii=False, indent=2)

comp = json.load(open(os.path.join(ws, "comparisons-3482.json"), encoding="utf-8"))
risk = {
    "phase": "3.4.82",
    "target_button": "最终奖励结算画面绿色「确定」",
    "current_ocr_confirm_bounds": [330, 1020, 392, 1056],
    "current_green_button_bbox_inclusive": [256, 999, 463, 1073],
    "current_green_button_bbox_center": [359, 1036],
    "current_green_button_pixels": 12162,
    "current_green_button_pixel_rule": "g>=180 && g-r>=40 && g-b>=60 in x150..569 y930..1129",
    "historical_click": {"phase": "3.4.77", "x": 359, "y": 1036, "inputTools_call_count": 1, "inputTools_return": True, "status": "CLICK_ONCE_RETURNED_TRUE"},
    "assessment_table": [
        {
            "question": "「确定」是否曾被成功点击？",
            "answer": "YES",
            "status": "PROVEN_BY_HISTORICAL_ARCHIVE",
            "evidence": ["evidence/phase-3.4.77-pre-click-adb.png", "evidence/phase-3.4.77-button-measure.txt", "evidence/phase-3.4.77-click-script.txt", "evidence/phase-3.4.77-mcp-run-content.txt", "evidence/phase-3.4.77-after-click-1s.png"],
            "basis": "3.4.77 点击脚本唯一调用 inputTools(359,1036)，MCP 原始日志记录 [INPUT] 点击坐标 (359,1036) 与点击结果 true，status=CLICK_ONCE_RETURNED_TRUE；点击前截图为收到了奖励结算画面，绿色确定按钮历史测量 bbox [256,999,463,1073] 中心 (359,1036)；点击后约 1 秒截图结算层消失并显示放置奖励弹窗，证明点击实际生效。"
        },
        {
            "question": "点击后是否关闭了结算画面？",
            "answer": "YES",
            "status": "PROVEN_BY_HISTORICAL_ARCHIVE",
            "evidence": ["evidence/phase-3.4.77-pre-click-adb.png", "evidence/phase-3.4.77-after-click-1s.png", "evidence/phase-3.4.82-comparisons.json"],
            "basis": "点击前离线 OCR 含 收到了奖励 [279,220,442,256]、71.28A、确定；点击后 1 秒 OCR 无 收到了奖励/71.28A，转为 放置奖励/收集45分钟/8.91A/30分钟/下次额外领奖/确定；前后像素对比 MAE=53.572，变化比例=0.5736（528673 px）。"
        },
        {
            "question": "点击后是否回到「放置奖励」弹窗？",
            "answer": "YES",
            "status": "OBSERVED_IN_HISTORICAL_SCREENSHOTS",
            "evidence": ["evidence/phase-3.4.77-after-click-1s.png", "evidence/phase-3.4.77-after-click-observed.png", "evidence/phase-3.4.77-final-state.png"],
            "basis": "点击后 1 秒、约 26.2 秒及最终截图均显示「放置奖励」弹窗（收集45分钟、8.91A、5 件物品、左侧 30分钟/下次额外领奖、右侧绿色确定）。单凭截图无法区分该弹窗是原本压在结算层下方被露出，还是点击后新触发，但可见结果确为放置奖励弹窗且未再点击其确定。"
        },
        {
            "question": "是否能证明点击只关闭界面？",
            "answer": "CANNOT_PROVE",
            "status": "UNKNOWN",
            "evidence": ["evidence/phase-3.4.77-after-click-1s.png", "evidence/phase-3.4.77-mcp-run-content.txt"],
            "basis": "历史档案只证明点击后结算层消失并显示放置奖励弹窗；没有内部状态埋点、服务器回包或对照实验，不能证明没有其他副作用，因此不能证明“只关闭界面”。"
        },
        {
            "question": "是否能证明基础放置奖励已领取或未领取？",
            "answer": "UNKNOWN",
            "status": "UNKNOWN",
            "evidence": ["evidence/phase-3.4.77-after-click-1s.png", "evidence/phase-3.4.77-final-state.png"],
            "basis": "点击后放置奖励弹窗仍显示 45分钟/8.91A/5 物品、左侧灰色 30分钟/下次额外领奖、右侧绿色确定；只能确认弹窗处于该显示状态，无法据此证明底层基础放置奖励此前已领取、本次被领取或尚未领取。"
        },
        {
            "question": "是否能证明资源、进度或其他游戏状态没有改变？",
            "answer": "UNKNOWN",
            "status": "UNKNOWN",
            "evidence": ["evidence/phase-3.4.77-pre-click-adb.png", "evidence/phase-3.4.77-after-click-1s.png", "evidence/phase-3.4.81-post-run-final-confirmed.png"],
            "basis": "3.4.77 点击前后截图顶部金币肉眼均为约 4.57B、攻击力 168.55、生命 102，但仅有屏幕像素，无法覆盖全部资源/进度/服务器状态；3.4.82 当前截图顶部金币 OCR 为 4.72B，属于 3.4.81 领奖之后、本次未点击的既有状态；不能据此证明点击确定对资源、进度或其他状态无影响。"
        }
    ],
    "overall_risk_conclusion": {
        "known": "历史一次真实点击成功关闭最终奖励结算画面，并显示放置奖励弹窗；可见点击位置落在当前同一绿色确定按钮 bbox 内。",
        "unknown": ["是否仅关闭界面", "基础放置奖励领取状态", "全部资源/进度/隐藏状态是否不变", "不同上下文或服务器状态下是否行为一致"],
        "recommendation_for_future_decision": "如后续单独授权受控点击，应限定最多一次 inputTools、点击前新鲜截图/OCR/像素确认、点击后 1-2 秒截图对比并只读观察，不自动点击随后出现的放置奖励确定或其他控件；本次仅评估，不授权或执行点击。"
    }
}
with open(os.path.join(ws, "risk-assessment-3482.json"), "w", encoding="utf-8") as f:
    json.dump(risk, f, ensure_ascii=False, indent=2)

log = {
    "phase": "3.4.82",
    "baseline_head": "1869e030c2b657a371d829a25ff216d00dd8388a",
    "mode": "READONLY_FINAL_REWARD_SCREEN_AND_CONFIRM_RISK_ASSESSMENT",
    "steps_in_strict_order": [
        {"order": 1, "action": "ADB devices", "result": "127.0.0.1:16384 device online", "evidence": "evidence/phase-3.4.82-adb-devices.txt", "file_mtime_utc": "2027-01-02T16:57:21.9330887Z"},
        {"order": 2, "action": "dumpsys activity activities foreground query", "result": "topResumedActivity=ActivityRecord{3c7e683 u0 com.ninestudio.qycs.cn/com.cocos.game.AppActivity t425}", "evidence": "evidence/phase-3.4.82-foreground.txt", "file_mtime_utc": "2027-01-02T16:57:22.3758758Z"},
        {"order": 3, "action": "MCP verify-agent engines op=list", "result": "isError=false, count=0, executions=[]", "evidence": ["evidence/phase-3.4.82-mcp-list-raw.json", "evidence/phase-3.4.82-mcp-list-structured.json"], "file_mtime_utc": "2027-01-02T16:57:31.9625117Z"},
        {"order": 4, "action": "adb shell sha256sum on nine device JS files", "result": "all nine hashes match expected values", "evidence": "evidence/phase-3.4.82-device-hashes.txt", "file_mtime_utc": "2027-01-02T16:57:40.7917900Z"},
        {"order": 5, "action": "one fresh ADB screencap + offline RapidOCR full-screen OCR", "result": "720x1280, 551530 bytes, sha256 62b5c73313ecd75770bbcd016e28ffdf949bda7b360b94277ea31e97e10fb116, captured_at_utc 2027-01-02T16:57:51.802Z; OCR 29 items including exact 收到了奖励 / 71.28A / 确定", "evidence": ["evidence/phase-3.4.82-final-reward-screen.png", "evidence/phase-3.4.82-final-reward-screen-capture.json", "evidence/phase-3.4.82-final-reward-screen-ocr.json", "evidence/phase-3.4.82-final-reward-screen-ocr-table.txt"]},
        {"order": 6, "action": "read-only pixel region analysis and historical comparison; offline OCR of archived 3.4.77 screenshots", "result": "confirm green bbox [256,999,463,1073], bbox center (359,1036), pixels 12162 under historical rule g>=180 && g-r>=40 && g-b>=60; historical 3.4.77 measurement identical bbox/center/pixels; comparisons and risk table written", "evidence": ["evidence/phase-3.4.82-comparisons.json", "evidence/phase-3.4.82-history-3477-ocr.json", "evidence/phase-3.4.82-history-index-3477.json", "evidence/phase-3.4.82-risk-assessment.json"]}
    ],
    "counts": {
        "real_game_input_count": 0,
        "inputTools_call_count": 0,
        "buttonTools_click_count": 0,
        "adb_shell_input_count": 0,
        "business_script_run_count": 0,
        "deploy_count": 0,
        "screenshot_permission_requests": 0,
        "new_mcp_pairing_count": 0,
        "mcp_engines_list_calls": 1,
        "adb_readonly_shell_queries": 3,
        "adb_readonly_screencaps": 1,
        "offline_ocr_current_screen_runs": 1,
        "offline_ocr_history_images": 4,
        "pixel_analysis_runs": 1
    },
    "prohibited_actions_check": {
        "confirm_button_clicked": False,
        "other_game_controls_clicked": False,
        "inputTools_used": False,
        "buttonTools_click_used": False,
        "adb_input_used": False,
        "business_scripts_run": False,
        "device_js_modified_or_deployed": False,
        "screenshot_permission_requested": False,
        "new_mcp_pairing_client_created": False,
        "game_restarted_or_killed_or_data_cleared_or_scene_changed": False
    },
    "final_status": "FINAL_REWARD_SCREEN_CONFIRMED"
}
with open(os.path.join(ws, "execution-log-3482.json"), "w", encoding="utf-8") as f:
    json.dump(log, f, ensure_ascii=False, indent=2)
print("history_files", len(hist), "risk_rows", len(risk["assessment_table"]))
