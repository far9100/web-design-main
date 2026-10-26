"""分層卡圖的清單 card-layers.js（index.html 載入，js/tcg/render.js 照它疊卡圖）。
掃 images/cards/<id>/ 和 images/cards/characters/<卡名>/：有 base.png（擴大底圖）、layers.json、background.png、role.png 的卡才列進去。

  python reference/make-card-manifest.py

CARD_LAYERS[id] = { dir, pad, layers: [[檔名, 深度], …] }，由遠到近；對局的卡 id 是英文（furina），其他角色牌是卡名。
pad：底圖四邊各比卡片多出卡寬、卡高的多少（reference/make-card-base.py 的 PAD）。
深度：背景 1、角色 -0.75；傾斜時位移 = 深度 × (-3.5%, 2.6%) 卡寬、卡高（css/tcg/card.css 的 .card__layer）。
"""
import glob
import json
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
PAD = .2
DEPTH = {'background': 1, 'middle': .35, 'role': -.75, 'front': -1.4}

entries = {}
for folder in sorted(glob.glob(os.path.join(CARDS, '*', '')) + glob.glob(os.path.join(CARDS, 'characters', '*', ''))):
    need = ['base.png', 'layers.json', 'background.png', 'role.png']
    if not all(os.path.exists(os.path.join(folder, f)) for f in need):
        continue
    specs = json.load(open(os.path.join(folder, 'layers.json'), encoding='utf8'))['layers']
    layers = [['background', 1]] + [[l['name'], l.get('depth', DEPTH.get(l['name'], 0))] for l in specs]
    if not all(os.path.exists(os.path.join(folder, name + '.png')) for name, _ in layers):
        continue
    # 每層都要和底圖一樣大（舊做法留下的、和卡片一樣大的圖不算，交給 render.js 的舊版固定四層）
    size = Image.open(os.path.join(folder, 'base.png')).size
    if any(Image.open(os.path.join(folder, name + '.png')).size != size for name, _ in layers):
        continue
    rel = os.path.relpath(folder, ROOT).replace('\\', '/').rstrip('/')
    entries[os.path.basename(rel)] = {'dir': rel, 'pad': PAD, 'layers': layers}

text = ('// 分層卡圖的清單：python reference/make-card-manifest.py 產生，不要手改\n'
        '// CARD_LAYERS[id] = { dir, pad, layers: [[檔名, 深度], …] }（由遠到近），寫法見 reference/make-card-manifest.py\n'
        'window.CARD_LAYERS = ' + json.dumps(entries, ensure_ascii=False, indent=1) + ';\n')
open(os.path.join(ROOT, 'card-layers.js'), 'w', encoding='utf8').write(text)
print(len(entries), '張卡 → card-layers.js')
