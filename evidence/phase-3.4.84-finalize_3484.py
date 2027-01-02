import os, json, hashlib
from PIL import Image

ws = os.path.dirname(os.path.abspath(__file__))

def load_ocr(name):
    return json.load(open(os.path.join(ws, name + '-ocr.json'), encoding='utf-8'))

def text_items(ocr, wanted):
    out = []
    for x in ocr['items']:
        for w in wanted:
            if x['text'] == w:
                out.append({'text': x['text'], 'bbox': x['bbox'], 'score': x['score']})
    return out

def find_first(ocr, text):
    for x in ocr['items']:
        if x['text'] == text:
            return {'bbox': x['bbox'], 'score': x['score']}
    return None

def has_any(ocr, needles):
    return [x['text'] for x in ocr['items'] if any(n in x['text'] for n in needles)]

names = ['pre-click', 'after-click-1s', 'after-click-5s', 'after-click-10s', 'final-state']
oc = {n: load_ocr(n) for n in names}
ocr_summary = {}
for n in names:
    o = oc[n]
    ocr_summary[n] = {
        'count': o['count'],
        'elapsedSec': o['elapsedSec'],
        'key_texts': text_items(o, ['收到了奖励', '71.28A', '确定', '放置奖励', '收集45分钟', '8.91A', '下次额外领奖', '4.73B', '4.74B', '250', '攻击力', '168.55', '生命', '102', '点击挑战', '普通1-3']),
        'countdown_texts': [x for x in o['items'] if '分钟' in x['text'] and ('下次额外领奖' not in x['text']) and ('收集' not in x['text'])],
        'reward_related_substrings': has_any(o, ['奖励', '71.28A', '8.91A']),
        'all_texts': [x['text'] for x in o['items']]
    }

imgs = {n: Image.open(os.path.join(ws, n + '.png')).convert('RGB') for n in names}
files = {}
for n in names:
    b = open(os.path.join(ws, n + '.png'), 'rb').read()
    files[n] = {'width': imgs[n].width, 'height': imgs[n].height, 'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest()}

def compare(a, b, roi=None):
    ia = imgs[a]; ib = imgs[b]
    if roi is None:
        x0, y0, x1, y1 = 0, 0, ia.width - 1, ia.height - 1
    else:
        x0, y0, x1, y1 = roi
    pa = ia.load(); pb = ib.load()
    total = 0; changed = 0; s = 0
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            ra, ga, ba = pa[x, y]; rb, gb, bb = pb[x, y]
            da = abs(ra - rb); dg = abs(ga - gb); db = abs(ba - bb)
            s += da + dg + db
            if da > 2 or dg > 2 or db > 2:
                changed += 1
            total += 1
    return {'a': a, 'b': b, 'roi_inclusive': None if roi is None else list(roi), 'pixels': total, 'mae_rgb_channels_0_255': round(s / (total * 3), 3), 'changed_pixel_ratio_threshold_gt2_any_channel': round(changed / total, 4), 'changed_pixels': changed}

pairs = [('pre-click', 'after-click-1s'), ('after-click-1s', 'after-click-5s'), ('after-click-5s', 'after-click-10s'), ('after-click-10s', 'final-state'), ('pre-click', 'final-state')]
comps = [compare(a, b) for a, b in pairs]
target_roi = (256, 999, 463, 1073)
target_roi_comps = [compare(a, b, target_roi) for a, b in [('pre-click', 'after-click-1s'), ('pre-click', 'after-click-5s'), ('pre-click', 'after-click-10s'), ('pre-click', 'final-state')]]

def green_mask(im, roi, rule='g>=180 && g-r>=40 && g-b>=60'):
    x0, y0, x1, y1 = roi
    px = im.load(); xs = []; ys = []; count = 0; sr = 0; sg = 0; sb = 0
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            r, g, b = px[x, y]
            sr += r; sg += g; sb += b
            if g >= 180 and (g - r) >= 40 and (g - b) >= 60:
                count += 1; xs.append(x); ys.append(y)
    total = (x1 - x0 + 1) * (y1 - y0 + 1)
    out = {'roi_inclusive': list(roi), 'rule': rule, 'total_pixels': total, 'mean_rgb': [round(sr / total, 2), round(sg / total, 2), round(sb / total, 2)], 'green_pixels': count}
    if count:
        bbox = [min(xs), min(ys), max(xs), max(ys)]
        out['green_bbox_inclusive'] = bbox
        out['green_bbox_center'] = [int((bbox[0] + bbox[2]) / 2), int((bbox[1] + bbox[3]) / 2)]
    else:
        out['green_bbox_inclusive'] = None
        out['green_bbox_center'] = None
    return out

green = {}
for n in names:
    green[n + '_target_roi'] = green_mask(imgs[n], target_roi)
new_roi = (350, 850, 620, 980)
for n in ['after-click-1s', 'after-click-5s', 'after-click-10s', 'final-state']:
    green[n + '_placement_confirm_search_roi'] = green_mask(imgs[n], new_roi)

modal_roi = (80, 300, 620, 980)
modal_roi_comps = [compare(a, b, modal_roi) for a, b in [('after-click-1s', 'after-click-5s'), ('after-click-5s', 'after-click-10s'), ('after-click-10s', 'final-state'), ('after-click-1s', 'final-state')]]

out = {'files': files, 'ocr_summary': ocr_summary, 'full_frame_comparisons': comps, 'target_button_roi_comparisons': target_roi_comps, 'modal_roi_comparisons': modal_roi_comps, 'green_region_checks': green}
json.dump(out, open(os.path.join(ws, 'analysis-3484.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

for n in names:
    lines = []
    for i, x in enumerate(oc[n]['items']):
        lines.append('%02d bbox=%s score=%.4f text=%s' % (i, x['bbox'], x['score'], x['text']))
    open(os.path.join(ws, n + '-ocr-table.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')

print(json.dumps({'files': files, 'full_frame_comparisons': comps, 'target_button_roi_comparisons': target_roi_comps, 'green': green}, ensure_ascii=False, indent=2))
