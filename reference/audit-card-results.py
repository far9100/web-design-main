"""檢查 ChatGPT 生回來的圖是不是真的是那張卡的（worker 曾經把上一個對話的圖存成下一則的結果）。

  python reference/audit-card-results.py [--since 小時:分] [--fix]

每張生回來的圖（src/expand_gen.png、src/*_key.png、src/background_gen.png）縮小成灰階，和每張卡的原卡圖比：
expand 圖比原卡圖放在中間的樣子，其他圖比 base.png（純色幕的地方不算）。最像的不是自己那張卡 → 錯了。
--fix：錯的圖改名成 *_wrong.png，並印出要重做的工作 id（下載檔名）存到 reference/.redo.json
"""
import glob
import json
import os
import sys
import time
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
since = None
if '--since' in sys.argv:
    hh, mm = sys.argv[sys.argv.index('--since') + 1].split(':')
    t = time.localtime()
    since = time.mktime((t.tm_year, t.tm_mon, t.tm_mday, int(hh), int(mm), 0, 0, 0, -1))
SZ = (21, 36)                                         # 比對用的縮小尺寸（寬、高）


def sig(img, mask=None):
    g = np.asarray(img.convert('L').resize(SZ, Image.BILINEAR), np.float32)
    g = (g - g.mean()) / (g.std() + 1e-3)
    return g


def keymask(img):
    a = np.asarray(img.convert('RGB').resize(SZ, Image.BILINEAR), np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    screen = ((g - np.maximum(r, b)) > 60) | ((np.minimum(r, b) - g) > 60) | ((b - np.maximum(r, g)) > 60)
    return ~screen


# 每張卡的參考：底圖（沒有就用原卡圖放中間）
refs = {}
for folder in glob.glob(os.path.join(CARDS, '*', '')) + glob.glob(os.path.join(CARDS, 'characters', '*', '')):
    folder = folder.rstrip('\\/')
    name = os.path.basename(folder)
    orig = folder + '.png'
    if not os.path.exists(orig):
        continue
    base = os.path.join(folder, 'base.png')
    o = Image.open(orig).convert('RGB')
    pad = Image.new('RGB', (round(o.width * 1.4), round(o.height * 1.4)), (128, 128, 128))
    pad.paste(o, ((pad.width - o.width) // 2, (pad.height - o.height) // 2))
    refs[folder] = {'pad': sig(pad), 'base': sig(Image.open(base)) if os.path.exists(base) else sig(pad), 'name': name}

wrong, checked = [], 0
for folder, ref in refs.items():
    for f in glob.glob(os.path.join(folder, 'src', '*.png')):
        b = os.path.basename(f)
        if not (b == 'expand_gen.png' or b.endswith('_key.png') or b == 'background_gen.png'):
            continue
        if since and os.path.getmtime(f) < since:
            continue
        im = Image.open(f)
        s = sig(im)
        if b == 'expand_gen.png':
            # 擴大圖：只比中間（原卡圖那塊）
            m = np.zeros(SZ[::-1], bool)
            m[round(SZ[1] * .15):round(SZ[1] * .85), round(SZ[0] * .15):round(SZ[0] * .85)] = True
            key = 'pad'
        else:
            m = keymask(im) if b != 'background_gen.png' else np.ones(SZ[::-1], bool)
            key = 'base'
        if m.sum() < 20:
            continue
        scores = {fo: float(np.abs(s - r[key])[m].mean()) for fo, r in refs.items()}
        best = min(scores, key=scores.get)
        checked += 1
        if best != folder and scores[folder] - scores[best] > .08:
            wrong.append((folder, b, refs[best]['name'], round(scores[folder], 3), round(scores[best], 3)))

print(f'檢查 {checked} 張，可能錯了 {len(wrong)} 張')
for folder, b, other, s_own, s_best in wrong:
    print(f'  {os.path.basename(folder)}/{b} 比較像 {other}（{s_own} vs {s_best}）')
if '--fix' in sys.argv:
    redo = []
    listing = {e['name']: e for e in json.load(open(os.path.join(CARDS, 'characters', '清單.json'), encoding='utf8'))}
    for folder, b, *_ in wrong:
        name = os.path.basename(folder)
        pfx = listing[name]['entry_page_id'] if name in listing else name
        layer = 'expand' if b == 'expand_gen.png' else 'background' if b == 'background_gen.png' else b[:-8]
        redo.append(f'{pfx}_{layer}.png')
        os.replace(os.path.join(folder, 'src', b), os.path.join(folder, 'src', b[:-4] + '_wrong.png'))
    json.dump(redo, open(os.path.join(ROOT, 'reference', '.redo.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('要重做：', redo)
