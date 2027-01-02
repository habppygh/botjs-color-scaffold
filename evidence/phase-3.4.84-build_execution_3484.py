import os, json, hashlib

ws = os.path.dirname(os.path.abspath(__file__))

def j(name):
    return json.load(open(os.path.join(ws, name), encoding='utf-8'))

sc = j('mcp-run-structured.json')
pre_cap = j('pre-click-capture.json')
pre_an = j('pre-click-analysis.json')
post_cap = j('post-captures.json')
analysis = j('analysis-3484.json')
fin_cap = j('final-state-capture.json')
result = None
for c in sc['console']:
    if c['text'].startswith('[P3484_RESULT] '):
        result = json.loads(c['text'][len('[P3484_RESULT] '):])

script_bytes = open(os.path.join(ws, 'click-once-inline.js'), 'rb').read()
log = {
    'phase': '3.4.84',
    'name': 'FINAL_REWARD_CONFIRM_SINGLE_AUTHORIZED_CLICK_AND_POST_OBSERVATION',
    'baseline_head': open(os.path.join(ws, 'baseline-head.txt'), encoding='utf-8').read().strip(),
    'authorization': 'ChatGPT Phase 3.4.84 task book after project owner explicit risk acceptance relayed 2027-01-02; one inputTools(359,1036) only',
    'status': 'POST_CLICK_OBSERVATION_COMPLETED',
    'click_status': result['status'],
    'observation_status': 'POST_CLICK_OBSERVATION_COMPLETED',
    'result_statuses_are_distinct': True,
    'click_result': result,
    'mcp_execution': {
        'executionId': sc['executionId'],
        'scriptExecutionId': sc['scriptExecutionId'],
        'name': sc['name'],
        'engine': sc['engine'],
        'status': sc['status'],
        'waited': sc['waited'],
        'waitMs': sc['waitMs'],
        'durationMs': sc['durationMs'],
        'consoleCount': sc['consoleCount'],
        'consoleTruncated': sc['consoleTruncated']
    },
    'click_script': {
        'name': 'phase-3.4.84-confirm-once',
        'transport': 'MCP engines op=run inline Rhino',
        'path_in_workspace': 'click-once-inline.js',
        'bytes': len(script_bytes),
        'sha256': hashlib.sha256(script_bytes).hexdigest(),
        'inputTools_call_sites_lexical': 1,
        'loop_or_retry_hits_lexical': 0,
        'authorized_coordinate': [359, 1036]
    },
    'pre_click_gates': {
        '1_adb_device_online': {'passed': True, 'value': '127.0.0.1:16384 device'},
        '2_foreground_activity': {'passed': True, 'value': 'com.ninestudio.qycs.cn/com.cocos.game.AppActivity', 'raw_file': 'foreground.txt'},
        '3_mcp_engines_list_empty': {'passed': True, 'value': {'count': 0, 'executions': []}},
        '4_nine_device_js_hashes_match': {'passed': True, 'device_hashes_file': 'device-hashes-before.txt', 'post_click_hashes_unchanged': True},
        '5_fresh_adb_screenshot': {'passed': True, 'captured_at_utc': pre_cap['captured_at_utc'], 'width': pre_cap['width'], 'height': pre_cap['height'], 'bytes': pre_cap['bytes'], 'sha256': pre_cap['sha256']},
        '6_ocr_texts_and_bounds': {'passed': pre_an['ocr_gate']['passed'], 'details': pre_an['ocr_gate']['results']},
        '7_green_button_pixel_and_target_inside': {'passed': pre_an['pixel_gate']['passed'], 'details': pre_an['pixel_gate']},
        'all_passed': pre_an['all_passed']
    },
    'post_click_captures': post_cap,
    'final_state_capture': fin_cap,
    'post_click_readonly_checks': {
        'foreground_still_target_file': 'foreground-after.txt',
        'device_hashes_after_file': 'device-hashes-after.txt',
        'device_hashes_unchanged': True,
        'mcp_engines_list_after_file': 'mcp-list-after.json',
        'mcp_engines_list_after_count': 0
    },
    'counts': {
        'real_game_input_count': 1,
        'inputTools_call_count': 1,
        'buttonTools_click_count': 0,
        'adb_shell_input_count': 0,
        'business_script_run_count': 0,
        'deploy_count': 0,
        'screenshot_permission_requests': 0,
        'new_mcp_pairing_count': 0,
        'mcp_engines_run_count': 1,
        'mcp_engines_run_file_count': 0,
        'mcp_engines_list_count': 2,
        'authorized_inline_click_script_run_count': 1,
        'adb_readonly_screencap_count': 5,
        'ocr_image_count': 5
    },
    'observations': {
        'pre_click_ocr_exact': {'收到了奖励': [279, 220, 442, 256], '71.28A': [309, 436, 411, 469], '确定': [330, 1020, 392, 1056], '4.73B': [164, 24, 245, 43], '250': [347, 25, 394, 43]},
        'post_click_ocr_present_all_frames': {'放置奖励': [294, 302, 426, 339], '收集45分钟': [286, 359, 435, 392], '8.91A': [353, 433, 439, 468], '确定': [459, 895, 521, 931], '下次额外领奖': [154, 913, 311, 945]},
        'post_click_ocr_absent_all_frames': ['收到了奖励', '71.28A'],
        'post_click_countdown_texts': {'after-click-1s': '31分钟', 'after-click-5s': '30分钟', 'after-click-10s': '30分钟', 'final-state': '29分钟'},
        'post_click_top_resources_ocr': {'4.74B': [164, 24, 246, 43], '250': [345, 20, 397, 46]},
        'pre_click_top_resources_ocr': {'4.73B': [164, 24, 245, 43], '250': [347, 25, 394, 43]},
        'note': 'OCR read 4.73B before and 4.74B after; this is an observed display change only, not evidence of reward credit or absence of side effects.'
    },
    'pixel_comparisons': analysis['full_frame_comparisons'],
    'target_button_roi_comparisons': analysis['target_button_roi_comparisons'],
    'modal_roi_comparisons': analysis['modal_roi_comparisons'],
    'green_region_checks': analysis['green_region_checks'],
    'limits': [
        'Click result true means only the inputTools invocation returned true; it does not prove reward credit or absence of side effects.',
        'The 1s/5s/10s labels refer to the scheduled ADB screencap invocation offsets from the click-result log time; actual completed capture times were later because the emulator is slow, and are recorded per capture.',
        'Screenshots show the final settlement layer is no longer visible by the first post-click frame and a 放置奖励 popup is visible with 8.91A and item icons; screenshot evidence alone cannot determine whether the popup was newly triggered or revealed beneath, nor prove base reward claim status or hidden state changes.',
        'No subsequent button was clicked; the 放置奖励 popup 确定 remained untouched.'
    ]
}
json.dump(log, open(os.path.join(ws, 'execution-log-3484.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(json.dumps({'status': log['status'], 'click_status': log['click_status'], 'counts': log['counts'], 'script_sha256': log['click_script']['sha256']}, ensure_ascii=False, indent=2))
