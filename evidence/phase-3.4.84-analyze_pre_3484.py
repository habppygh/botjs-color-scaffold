import json, sys, os
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))
ocr = json.load(open(os.path.join(ws, 'pre-click-ocr.json'), encoding='utf-8'))
im = Image.open(os.path.join(ws, 'pre-click.png')).convert('RGB')

expected_ocr = {
    '收到了奖励': [279, 220, 442, 256],
    '71.28A': [309, 436, 411, 469],
    '确定': [330, 1020, 392, 1056],
}
ocr_results = {}
ocr_ok = True
for text, exp in expected_ocr.items():
    matches = [x for x in ocr['items'] if x['text'] == text]
    if len(matches) == 1:
        m = matches[0]
        diffs = [abs(m['bbox'][i] - exp[i]) for i in range(4)]
        ok = max(diffs) <= 10
        ocr_results[text] = {'match_count': 1, 'score': m['score'], 'bbox': m['bbox'], 'expected_bbox': exp, 'max_edge_diff_px': max(diffs), 'passed': ok}
        if not ok:
            ocr_ok = False
    else:
        ocr_results[text] = {'match_count': len(matches), 'passed': False}
        ocr_ok = False

px = im.load()
xs = []
ys = []
count = 0
for y in range(930, 1130):
    for x in range(150, 570):
        r, g, b = px[x, y]
        if g >= 180 and (g - r) >= 40 and (g - b) >= 60:
            count += 1
            xs.append(x)
            ys.append(y)
bbox = [min(xs), min(ys), max(xs), max(ys)] if count else None
center = [int((bbox[0] + bbox[2]) / 2), int((bbox[1] + bbox[3]) / 2)] if count else None
expected_bbox = [256, 999, 463, 1073]
expected_center = [359, 1036]
target = [359, 1036]
edge_diffs = [abs(bbox[i] - expected_bbox[i]) for i in range(4)] if bbox else None
center_diff = [abs(center[i] - expected_center[i]) for i in range(2)] if center else None
inside = bool(bbox and bbox[0] <= target[0] <= bbox[2] and bbox[1] <= target[1] <= bbox[3])
pixel_ok = bool(count > 0 and max(edge_diffs) <= 10 and max(center_diff) <= 10 and inside)

out = {
    'image': {'width': im.width, 'height': im.height},
    'ocr_gate': {'expected': expected_ocr, 'results': ocr_results, 'passed': ocr_ok},
    'pixel_gate': {
        'roi_inclusive': [150, 930, 569, 1129],
        'rule': 'g>=180 && g-r>=40 && g-b>=60',
        'pixels': count,
        'bbox_inclusive': bbox,
        'bbox_center': center,
        'expected_bbox_inclusive': expected_bbox,
        'expected_center': expected_center,
        'bbox_edge_diffs_px': edge_diffs,
        'center_diffs_px': center_diff,
        'bbox_edge_tolerance_px': 10,
        'center_tolerance_px': 10,
        'target_coordinate': target,
        'target_inside_green_bbox': inside,
        'passed': pixel_ok,
    },
    'all_passed': bool(ocr_ok and pixel_ok),
}
json.dump(out, open(os.path.join(ws, 'pre-click-analysis.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(json.dumps(out, ensure_ascii=False, indent=2))
sys.exit(0 if out['all_passed'] else 2)
